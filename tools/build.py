#!/usr/bin/env python3
"""무한뽑기 빌드 도구.

data-src/*.txt (계통 원본) →
  data/lineages.json          계통 목록
  data/<계통 id>.json          계통 데이터(그룹·카드)
  assets/sprites/<시트>-{256,32,16}.png   계통 단위 32×32 카드 그림 시트
  assets/fonts/*.woff2        쓰인 글자만 남긴 서브셋 글꼴

실행: python3 tools/build.py [--font-src 디렉터리]
글꼴 원본(Pretendard OTF)은 기본으로 tools/font-src/ 에서 찾는다.
"""
import argparse
import hashlib
import json
import math
import random
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data-src"
OUT_DATA = ROOT / "data"
OUT_SPRITES = ROOT / "assets" / "sprites"
OUT_FONTS = ROOT / "assets" / "fonts"

MAX_GROUP = 20

# v0.9: 계통 이름 길이 규칙. 도감 계통 버튼에서 이름이 오른쪽 위 다이아 수 자리를 침범하지 않도록,
# 글자 폭 합(한글·한자 등 1, 영문·숫자·공백·문장부호 0.55)이 NAME_MAX_EM 이하여야 한다. 넘으면 빌드를 멈춘다.
NAME_MAX_EM = 8.0


# v0.12: 계통 크기. 작은 계통 100~500장(시작 계통 없이 전체로 시작), 큰 계통 1,000~5,000장(시작 계통 2~4개,
# 시작 계통은 200~500장). 범위를 벗어나면 경고만 한다.
SIZE_RANGE = {"small": (100, 500), "large": (1000, 5000)}
START_RANGE = (200, 500)


def start_subset(groups, cards, sel):
    """시작 계통에 드는 카드와 그룹 (js/core/game.js 의 startLineage 와 같은 규칙).
    고른 그룹이 하나면 그 그룹이 뿌리, 여럿이면 가장 가까운 공통 조상이 뿌리이고,
    뿌리에서 고른 그룹까지 가는 길의 그룹에는 길에 놓인 자식의 연결 카드만 넣는다."""
    def anc(gi):
        out = []
        while gi >= 0:
            out.append(gi)
            gi = groups[gi]["parent"]
        return out
    if len(sel) == 1:
        root = sel[0]
    else:
        common = set(anc(sel[0]))
        for g in sel[1:]:
            common &= set(anc(g))
        root = max(common, key=lambda g: groups[g]["depth"])
    full = set()
    kids = {}
    for gi, g in enumerate(groups):
        kids.setdefault(g["parent"], []).append(gi)
    stack = list(sel)
    while stack:
        g = stack.pop()
        full.add(g)
        stack += kids.get(g, [])
    path = set()
    for g in sel:
        if g == root:
            continue
        for a in anc(g)[1:]:
            path.add(a)
            if a == root:
                break
    path -= full
    inc = full | path
    cis = [ci for ci, c in enumerate(cards) if c["g"] in full or (c["g"] in path and c["c"] in inc)]
    return root, sorted(inc), cis


def name_em(s):
    return sum(0.55 if ord(ch) < 0x1100 else 1.0 for ch in s)
RARITY_SHARE = {3: 0.03, 2: 0.10}  # 나머지는 1성

# 테스트용 복제 계통: (원본 id, 새 id, 이름 접미어, 영문 접미어). v0.6에서 우주·세계 지리·공룡이 들어와 없앴다.
CLONES = []

KIND_KO = {
    "dog": "개", "cat": "고양이", "horse": "말", "donkey": "당나귀·노새", "cow": "소",
    "buffalo": "소족 가축", "pig": "돼지", "sheep": "양", "goat": "염소", "chicken": "닭",
    "duck": "오리", "goose": "거위", "turkey": "칠면조", "quail": "가금", "pigeon": "비둘기",
    "rabbit": "토끼", "camel": "낙타", "llama": "낙타과", "reindeer": "사슴과", "bee": "곤충",
    "silkworm": "곤충", "rodent": "작은 반려동물", "ferret": "작은 반려동물", "fish": "관상어",
    # v0.12 반려동물: 품종이 아니라 종이라 카드 글을 달리 쓴다(PET_SPECIES)
    "tropfish": "관상어", "parrot": "앵무새", "finch": "반려 새", "lizard": "도마뱀", "snake": "뱀",
    "turtle": "거북", "frog": "개구리", "newt": "도롱뇽 무리", "bug": "무척추동물",
}
PET_SPECIES = {"tropfish", "parrot", "finch", "lizard", "snake", "turtle", "frog", "newt", "bug"}


# v0.8: 공룡 계통의 ‘공룡이 아닌 고대 파충류’ 카드 글에 쓰는 이름 (그림 종류 → 이름)
NOT_DINO = {
    "pterosaur": "익룡", "pterodactyl": "익룡", "plesiosaur": "수장룡", "pliosaur": "수장룡",
    "ichthyosaur": "어룡", "ichthyoform": "어룡에 가까운 파충류", "mosasaur": "모사사우루스류",
    "mosasauroid": "모사사우루스류의 작은 바다 도마뱀", "nothosaur": "바다 파충류", "placodont": "판치류 바다 파충류",
    "croc": "고대 파충류",
}


# ---------------------------------------------------------------- 원본 읽기
LINE_RE = re.compile(r"^(?P<ind> *)(?P<mark>[+-]) (?P<body>.+)$")


def parse_source(path):
    meta = {}
    root = None
    stack = []  # (depth, node)
    for ln, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.rstrip()
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if line.startswith("@"):
            k, _, v = line[1:].partition(" ")
            if k == "start":  # v0.12: 큰 계통의 시작 계통 (여러 줄)
                meta.setdefault("starts", []).append(v.strip())
            else:
                meta[k] = v.strip()
            continue
        m = LINE_RE.match(line)
        if not m:
            sys.exit(f"{path.name}:{ln}: 형식 오류: {raw}")
        ind = len(m["ind"])
        if ind % 2:
            sys.exit(f"{path.name}:{ln}: 들여쓰기는 2칸 단위여야 한다")
        depth = ind // 2
        body = m["body"]
        kind = None
        km = re.search(r"\s@(\w+)\s*$", body)
        if km:
            kind = km.group(1)
            body = body[: km.start()]
        parts = [p.strip() for p in body.split("|")]
        while len(parts) < 3:
            parts.append("")
        node = {"name": parts[0], "en": parts[1], "info": parts[2], "kind": kind,
                "group": m["mark"] == "+", "children": [], "line": ln}
        while stack and stack[-1][0] >= depth:
            stack.pop()
        if not stack:
            if root is not None or not node["group"]:
                sys.exit(f"{path.name}:{ln}: 시조 그룹은 하나여야 한다")
            root = node
        else:
            parent = stack[-1][1]
            if not parent["group"]:
                sys.exit(f"{path.name}:{ln}: 일반 카드 아래에 항목을 둘 수 없다")
            node["kind"] = node["kind"] or parent["kind"]
            parent["children"].append(node)
        stack.append((depth, node))
    return meta, root


def slug(s):
    s = re.sub(r"[^0-9A-Za-z]+", "-", s.lower()).strip("-")
    return s or "x"


# ---------------------------------------------------------------- 계통 데이터 만들기
def build_lineage(meta, root):
    groups, cards = [], []
    if name_em(meta.get("name", "")) > NAME_MAX_EM:
        sys.exit(f"계통 이름 '{meta.get('name')}'이 너무 길다: 폭 {name_em(meta['name']):.2f} > {NAME_MAX_EM} (한글 8자까지)")

    def add_group(node, parent_gi, conn_ci, depth, path):
        gi = len(groups)
        g = {"n": node["name"], "e": node["en"], "i": node["info"], "parent": parent_gi,
             "conn": conn_ci, "depth": depth, "cards": [], "kind": node["kind"]}
        groups.append(g)
        if len(node["children"]) > MAX_GROUP:
            sys.exit(f"그룹 '{node['name']}'의 카드가 {len(node['children'])}장으로 {MAX_GROUP}장을 넘는다")
        if not node["children"]:
            sys.exit(f"그룹 '{node['name']}'에 카드가 없다")
        for ch in node["children"]:
            ci = len(cards)
            c = {"n": ch["name"], "e": ch["en"], "i": ch["info"], "g": gi, "c": -1,
                 "s": 0 if ch["group"] else 1, "kind": ch["kind"], "path": path + [node["name"]]}
            cards.append(c)
            g["cards"].append(ci)
            if ch["group"]:
                c["c"] = add_group(ch, gi, ci, depth + 1, path + [node["name"]])
        return gi

    add_group(root, -1, -1, 0, [])

    # 카드 키(저장용): 영문명 기반, 계통 안에서 유일
    seen = {}
    for c in cards:
        k = slug(c["e"] or c["n"])
        if k in seen:
            seen[k] += 1
            k = f"{k}-{seen[k]}"
        else:
            seen[k] = 0
        c["k"] = k

    # 태생 성급: 일반 카드 중 3%를 3성, 10%를 2성, 나머지를 1성 (계통 id로 고정한 난수)
    normal = [i for i, c in enumerate(cards) if c["c"] < 0]
    rng = random.Random("rarity:" + meta["id"])
    order = normal[:]
    rng.shuffle(order)
    n3 = round(len(normal) * RARITY_SHARE[3])
    n2 = round(len(normal) * RARITY_SHARE[2])
    for j, ci in enumerate(order):
        cards[ci]["s"] = 3 if j < n3 else 2 if j < n3 + n2 else 1

    # 카드 글 (시제품: 원본 데이터로 만든 짧은 문장)
    style = meta.get("style", "livestock")
    for c in cards:
        kind_ko = KIND_KO.get(c["kind"], "가축")
        gname = groups[c["g"]]["n"]
        if c["c"] >= 0:
            child = groups[c["c"]]
            c["t"] = [
                f"‘{child['n']}’ 그룹의 카드를 모두 모으면 얻는 연결 카드.",
                f"{child['i']}." if child["i"] else "",
                f"‘{child['n']}’ 그룹에는 카드 {len(child['cards'])}장이 있다.",
            ]
        else:
            origin = c["i"]
            if style == "livestock" and c["kind"] in PET_SPECIES:
                sent = f"{origin}에 사는 {kind_ko}. 반려동물로 기른다." if origin else f"반려동물로 기르는 {kind_ko}."
            elif style == "livestock":
                sent = f"{gname}에 속하는 {kind_ko} 품종." if not origin else f"{origin} 원산의 {kind_ko} 품종."
            elif style == "dino" and c["kind"] in NOT_DINO:
                sent = f"{origin}에 살았던 {NOT_DINO[c['kind']]}. 공룡은 아니다."
            elif style == "dino":
                sent = f"{origin}에 살았던 {gname}의 공룡." if origin else f"{gname}의 공룡."
            else:  # space, world: 정보 칸이 곧 설명 문장
                sent = f"{origin}." if origin else f"‘{gname}’ 그룹의 카드."
            c["t"] = [
                sent,
                "분류: " + " › ".join(c["path"]) + ".",
                f"영문명은 {c['e']}. 이 카드는 태생 {c['s']}성이며, 같은 카드를 다시 뽑으면 조각이 된다.",
            ]
        del c["path"]

    size = meta.get("size", "large")
    if size not in SIZE_RANGE:
        sys.exit(f"{meta['id']}: @size 는 small 또는 large: {size}")
    lo, hi = SIZE_RANGE[size]
    if not lo <= len(cards) <= hi:
        print(f"  경고: {meta['id']}: {'작은' if size == 'small' else '큰'} 계통 카드 수 {len(cards)}장이 {lo}~{hi}장 밖이다")
    starts = []
    for line in meta.get("starts", []):
        parts = [x.strip() for x in line.split("|")]
        if len(parts) != 3:
            sys.exit(f"{meta['id']}: @start 형식은 '이름 | 설명 | 그룹, 그룹': {line}")
        sel = []
        for gname in [x.strip() for x in parts[2].split(",") if x.strip()]:
            hits = [gi for gi, g in enumerate(groups) if g["n"] == gname]
            if len(hits) != 1:
                sys.exit(f"{meta['id']}: @start 그룹 '{gname}'을 하나로 찾지 못했다({len(hits)}개)")
            sel.append(hits[0])
        root, inc, cis = start_subset(groups, cards, sel)
        if not START_RANGE[0] <= len(cis) <= START_RANGE[1]:
            print(f"  경고: {meta['id']}: 시작 계통 '{parts[0]}' {len(cis)}장이 {START_RANGE[0]}~{START_RANGE[1]}장 밖이다")
        if name_em(parts[0]) > NAME_MAX_EM:
            sys.exit(f"{meta['id']}: 시작 계통 이름 '{parts[0]}'이 너무 길다")
        starts.append({"n": parts[0], "i": parts[1], "g": sel, "cards": len(cis), "groups": len(inc)})
    if size == "small" and starts:
        sys.exit(f"{meta['id']}: 작은 계통에는 시작 계통을 두지 않는다")
    return {
        "id": meta["id"], "name": meta["name"], "en": meta.get("en", ""),
        "desc": meta.get("desc", ""), "flavor": meta.get("flavor", ""), "book": meta.get("book", ""),
        "order": int(meta.get("order", 99)), "size": size, "starts": starts,
        "groups": groups, "cards": cards,
    }


def clone_lineage(base, new_id, suffix, en_suffix):
    d = json.loads(json.dumps(base, ensure_ascii=False))
    d["id"] = new_id
    d["name"] = base["name"] + suffix
    d["en"] = base["en"] + en_suffix
    d["desc"] = f"시험용 복제 계통. ‘{base['name']}’ 계통을 그대로 복제하고 모든 이름 뒤에 ‘{suffix.strip()}’를 붙였다."
    d["flavor"] = base["flavor"]
    for g in d["groups"]:
        g["n"] += suffix
        g["e"] += en_suffix
    for c in d["cards"]:
        c["n"] += suffix
        c["e"] += en_suffix
        if c["c"] >= 0:
            c["t"] = [t.replace("’ 그룹", suffix + "’ 그룹") for t in c["t"]]
    d["clone_of"] = base["id"]
    return d


# ---------------------------------------------------------------- 32×32 그림
def build_sprites(lineage, name):
    sys.path.insert(0, str(Path(__file__).parent))
    from sprites import draw_card  # noqa: E402
    from PIL import Image

    cards = lineage["cards"]
    cols = 32
    rows = math.ceil(len(cards) / cols)
    sheet = Image.new("RGB", (cols * 32, rows * 32), (250, 250, 247))
    for i, c in enumerate(cards):
        kind = c["kind"] or "dog"
        if c["c"] >= 0:
            kind = lineage["groups"][c["c"]]["kind"] or kind
        img = draw_card(kind, c["e"] or c["n"], c["c"] >= 0)
        sheet.paste(img, ((i % cols) * 32, (i // cols) * 32))
        c["p"] = i
    OUT_SPRITES.mkdir(parents=True, exist_ok=True)
    sizes = {}
    for ncol in (256, 32, 16):
        q = sheet.quantize(colors=ncol, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        p = OUT_SPRITES / f"{name}-{ncol}.png"
        q.save(p, optimize=True)
        sizes[ncol] = p.stat().st_size
    return {"sheet": name, "cols": cols, "rows": rows, "bytes": sizes}


# ---------------------------------------------------------------- 서브셋 글꼴
def collect_chars(texts):
    chars = set(chr(c) for c in range(0x20, 0x7F))
    for t in texts:
        chars.update(t)
    # UI 문자열: js/, index.html 안의 모든 글자
    for p in list((ROOT / "js").rglob("*.js")) + [ROOT / "index.html"]:
        if p.exists():
            chars.update(p.read_text(encoding="utf-8"))
    chars.update("0123456789,./·…×→←↑↓▶■□○●◆◇★☆%+-—–‘’“”")
    return "".join(sorted(c for c in chars if ord(c) >= 0x20))


def build_fonts(chars, font_src):
    from fontTools import subset
    OUT_FONTS.mkdir(parents=True, exist_ok=True)
    result = {}
    for weight, fname in ((400, "Pretendard-Regular.otf"), (700, "Pretendard-Bold.otf"),
                          (800, "Pretendard-ExtraBold.otf")):
        src = Path(font_src) / fname
        if not src.exists():
            print(f"  글꼴 원본 없음: {src} (건너뜀)")
            continue
        out = OUT_FONTS / f"pretendard-{weight}.subset.woff2"
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["*"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        f = subset.load_font(str(src), opts)
        s = subset.Subsetter(opts)
        s.populate(text=chars)
        s.subset(f)
        subset.save_font(f, str(out), opts)
        result[weight] = out.stat().st_size
    return result


# ---------------------------------------------------------------- 실행
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--font-src", default=str(ROOT / "tools" / "font-src"))
    ap.add_argument("--no-fonts", action="store_true")
    args = ap.parse_args()

    OUT_DATA.mkdir(parents=True, exist_ok=True)
    built = {}
    for src in sorted(SRC.glob("*.txt")):
        meta, root = parse_source(src)
        lin = build_lineage(meta, root)
        info = build_sprites(lin, lin["id"])
        lin["sprite"] = {"sheet": info["sheet"], "cols": info["cols"], "rows": info["rows"]}
        built[lin["id"]] = lin
        n_norm = sum(1 for c in lin["cards"] if c["c"] < 0)
        for stt in lin["starts"]:
            print(f"  시작 계통 {stt['n']}: 카드 {stt['cards']}장, 그룹 {stt['groups']}개")
        print(f"{lin['id']}: 그룹 {len(lin['groups'])}개, 일반 카드 {n_norm}장, "
              f"연결 카드 {len(lin['cards']) - n_norm}장, 최대 깊이 {max(g['depth'] for g in lin['groups'])}, "
              f"그림 시트 {info['bytes']}")

    for base_id, new_id, suf, en_suf in CLONES:
        built[new_id] = clone_lineage(built[base_id], new_id, suf, en_suf)

    index = []
    for lid, lin in sorted(built.items(), key=lambda kv: (kv[1].get("order", 99), kv[0])):
        for c in lin["cards"]:
            c.pop("kind", None)
        for g in lin["groups"]:
            g.pop("kind", None)
        (OUT_DATA / f"{lid}.json").write_text(json.dumps(lin, ensure_ascii=False, separators=(",", ":")),
                                              encoding="utf-8")
        n_norm = sum(1 for c in lin["cards"] if c["c"] < 0)
        index.append({"id": lid, "name": lin["name"], "en": lin["en"], "desc": lin["desc"],
                      "flavor": lin["flavor"], "book": lin.get("book", ""), "size": lin.get("size", "large"), "cards": len(lin["cards"]), "normal": n_norm,
                      "groups": len(lin["groups"])})
    (OUT_DATA / "lineages.json").write_text(json.dumps({"lineages": index}, ensure_ascii=False, indent=1),
                                            encoding="utf-8")

    if not args.no_fonts:
        texts = []
        for lin in built.values():
            texts += [lin["name"], lin["en"], lin["desc"], lin["flavor"], lin.get("book", "")]
            texts += [x for stt in lin.get("starts", []) for x in (stt["n"], stt["i"])]
            for g in lin["groups"]:
                texts += [g["n"], g["e"], g["i"]]
            for c in lin["cards"]:
                texts += [c["n"], c["e"], c["i"]] + c["t"]
        chars = collect_chars(texts)
        sizes = build_fonts(chars, args.font_src)
        print(f"서브셋 글꼴: 글자 {len(chars)}자, {sizes}")


if __name__ == "__main__":
    main()
