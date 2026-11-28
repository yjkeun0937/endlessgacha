#!/usr/bin/env python3
"""v0.14: 공공데이터포털의 행정동 정보(CSV) → data-src/korea.txt (한국 행정구역 계통).

실행: python3 tools/make_korea.py [CSV 경로]
CSV 기본값: tools/korea/admdong-20261001.csv (2026년 10월 1일 기준, 사용자가 data.go.kr에서 받아 준 파일)

구조: 대한민국 › 광역자치단체 16곳 › 시·군·구(시 아래 일반구) › 읍·면·동.
- 행정동 코드는 2자리(시·도), 5자리(시·군·구, 끝자리가 0이 아니면 앞 4자리+0 의 시에 딸린 일반구), 8자리(읍·면·동).
- 같은 코드가 두 줄 있는 경우(연결번호가 같은 줄)는 하나로 친다. 코드가 빈 줄(‘영통구로 이전’ 같은 이력)은 뺀다.
- 세종특별자치시는 기초자치단체가 없어 5자리 ‘세종시’ 단계를 건너뛰고 읍·면·동을 바로 단다.
- 한 그룹은 20장까지라, 넘치면 나눈다: 서울은 한강 이북·이남, 경기도는 북부(경기도북부청 관할 10개 시·군)·남부,
  그 밖의 시·도는 구·시·군 종류별로, 시·군·구는 읍·면과 동으로, 그래도 넘치면 가나다순으로 고르게 나눈다.
- 이름이 겹치면 겹치는 것끼리 구별될 때까지 상위 행정구역을 괄호에 붙인다: 중구(부산시), 남구(포항시), 중앙동(동남구).
"""
import csv
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "tools" / "korea" / "admdong-20261001.csv"
OUT = ROOT / "data-src" / "korea.txt"
MAX = 20

# 시·도: (짧은 이름 — 이름이 겹칠 때 괄호에 쓴다, 영문명, 영문 짧은 이름)
SIDO = {
    "서울특별시": ("서울시", "Seoul", "Seoul"),
    "전남광주통합특별시": ("광주특별시", "Jeonnam-Gwangju Integrated Special City", "Jeonnam-Gwangju"),
    "부산광역시": ("부산시", "Busan", "Busan"),
    "대구광역시": ("대구시", "Daegu", "Daegu"),
    "인천광역시": ("인천시", "Incheon", "Incheon"),
    "대전광역시": ("대전시", "Daejeon", "Daejeon"),
    "울산광역시": ("울산시", "Ulsan", "Ulsan"),
    "세종특별자치시": ("세종시", "Sejong", "Sejong"),
    "경기도": ("경기도", "Gyeonggi-do", "Gyeonggi"),
    "강원특별자치도": ("강원도", "Gangwon State", "Gangwon"),
    "충청북도": ("충청북도", "Chungcheongbuk-do", "Chungbuk"),
    "충청남도": ("충청남도", "Chungcheongnam-do", "Chungnam"),
    "전북특별자치도": ("전북도", "Jeonbuk State", "Jeonbuk"),
    "경상북도": ("경상북도", "Gyeongsangbuk-do", "Gyeongbuk"),
    "경상남도": ("경상남도", "Gyeongsangnam-do", "Gyeongnam"),
    "제주특별자치도": ("제주도", "Jeju Province", "Jeju"),
}
SIDO_KIND = [("통합특별시", "통합특별시"), ("특별자치시", "특별자치시"), ("특별자치도", "특별자치도"),
             ("특별시", "특별시"), ("광역시", "광역시"), ("도", "도")]
SEOUL_NORTH = {"종로구", "중구", "용산구", "성동구", "광진구", "동대문구", "중랑구", "성북구", "강북구", "도봉구",
               "노원구", "은평구", "서대문구", "마포구"}
GYEONGGI_NORTH = {"고양시", "의정부시", "남양주시", "파주시", "구리시", "포천시", "양주시", "동두천시", "가평군", "연천군"}


# ---------------------------------------------------------------- 로마자 표기 (국어의 로마자 표기법을 단순하게)
CHO = ["g", "kk", "n", "d", "tt", "r", "m", "b", "pp", "s", "ss", "", "j", "jj", "ch", "k", "t", "p", "h"]
JUNG = ["a", "ae", "ya", "yae", "eo", "e", "yeo", "ye", "o", "wa", "wae", "oe", "yo", "u", "wo", "we", "wi", "yu",
        "eu", "ui", "i"]
# 받침: (대표음, 뒤에 모음이 오면 넘어가는 소리(남는 받침, 다음 첫소리))
JONG = [None, ("K", ("", "g")), ("K", ("", "kk")), ("K", ("k", "s")), ("N", ("", "n")), ("N", ("n", "j")),
        ("N", ("n", "")), ("T", ("", "d")), ("L", ("", "r")), ("K", ("l", "g")), ("M", ("l", "m")),
        ("L", ("l", "b")), ("L", ("l", "s")), ("L", ("l", "t")), ("P", ("l", "p")), ("L", ("l", "")),
        ("M", ("", "m")), ("P", ("", "b")), ("P", ("p", "s")), ("T", ("", "s")), ("T", ("", "ss")),
        ("NG", ("ng", "")), ("T", ("", "j")), ("T", ("", "ch")), ("K", ("", "k")), ("T", ("", "t")),
        ("P", ("", "p")), ("T", ("", ""))]
REP = {"K": "k", "N": "n", "T": "t", "L": "l", "M": "m", "P": "p", "NG": "ng"}


def roman(word):
    syl = []
    for ch in word:
        o = ord(ch) - 0xAC00
        if not 0 <= o < 11172:
            continue
        syl.append([o // 588, (o % 588) // 28, o % 28])
    out = []
    for i, (c, v, f) in enumerate(syl):
        ini = CHO[c] if c != 5 or i else "r"
        if i and syl[i - 1][2]:  # 앞 받침과의 소리 이음은 앞에서 처리한 결과를 쓴다
            ini = syl[i - 1][3]
        fin = ""
        nxt = syl[i + 1][0] if i + 1 < len(syl) else None
        nx_ini = CHO[nxt] if nxt is not None else None
        if f:
            rep, (keep, carry) = JONG[f]
            fin = REP[rep]
            if nxt == 11:  # ㅇ: 받침이 넘어간다
                fin, nx_ini = (keep, carry) if f != 21 else ("ng", "")
            elif nxt == 2:  # ㄴ
                fin = {"K": "ng", "T": "n", "P": "m", "L": "l"}.get(rep, fin)
                if rep == "L":
                    nx_ini = "l"
            elif nxt == 6:  # ㅁ
                fin = {"K": "ng", "T": "n", "P": "m"}.get(rep, fin)
            elif nxt == 5:  # ㄹ
                if rep in ("N", "L"):
                    fin, nx_ini = "l", "l"
                else:
                    fin = {"K": "ng", "T": "n", "P": "m"}.get(rep, fin)
                    nx_ini = "n"
            elif f == 27 and nxt in (0, 3, 12):  # ㅎ + ㄱ·ㄷ·ㅈ
                fin, nx_ini = "", {0: "k", 3: "t", 12: "ch"}[nxt]
        syl[i].append(nx_ini)
        out.append(ini + JUNG[v] + fin)
    s = "".join(out)
    return s[:1].upper() + s[1:]


UNIT_EN = {"동": "dong", "읍": "eup", "면": "myeon", "구": "gu", "시": "si", "군": "gun"}


def rom_admin(name):
    """행정구역 이름의 로마자: 본이름-단위. 단위 사이에는 소리 이음을 쓰지 않는다 (예: 종로1·2·3·4가동 → Jongno 1.2.3.4-ga-dong)."""
    unit = name[-1] if len(name) > 1 and name[-1] in UNIT_EN else ""
    body = name[:-1] if unit else name
    m = re.fullmatch(r"([가-힣]+?)([0-9][0-9·,]*)(가)?", body)
    if m:
        s = roman(m[1]) + " " + m[2].replace("·", ".").replace(",", ".") + ("-ga" if m[3] else "")
    else:
        s = roman(body)
    return s + ("-" + UNIT_EN[unit] if unit else "")


# ---------------------------------------------------------------- 자료 읽기
def load(path):
    rows = list(csv.DictReader(path.open(encoding="utf-8-sig")))
    seen = {}
    for r in rows:
        code = r["행정동코드"].strip()
        if not code:
            continue
        name = re.sub(r"\s+", "", r["행정동명"].strip())  # ‘미사 1동’처럼 띄어 쓴 이름을 붙인다
        if code in seen and seen[code] != name:
            sys.exit(f"코드 {code}의 이름이 둘이다: {seen[code]}, {name}")
        seen[code] = name
    return seen


def node(name, en, info, kind, children=None):
    return {"n": name, "e": en, "i": info, "k": kind, "ch": children}


def counts(items, order):
    c = Counter(items)
    return "·".join(f"{t} {c[t]}곳" for t in order if c[t])


def stem(n):  # 범어1동 → 범어 (범위 표시에 쓰는 앞부분)
    return re.match(r"[가-힣]+?(?=[0-9(]|[동읍면시군구]?$|[동읍면시군구]?\()", n)[0] if re.match(r"[가-힣]", n) else n


def chunk_ranges(items, key):
    """가나다순으로 정렬해 20장 이하가 되게 고르게 나눈다. 범위는 첫 글자로 적되,
    이웃한 묶음의 경계 글자가 같으면 서로 달라질 때까지 글자를 늘린다 (범물~ / 범어~)."""
    items = sorted(items, key=key)
    k = math.ceil(len(items) / MAX)
    size = math.ceil(len(items) / k)
    parts = [items[i:i + size] for i in range(0, len(items), size)]
    ends = [[stem(key(p[0])), stem(key(p[-1]))] for p in parts]
    lab = [[e[0][:1], e[1][:1]] for e in ends]
    for j in range(1, len(parts)):
        a, b = ends[j - 1][1], ends[j][0]
        if lab[j - 1][1] == lab[j][0] and a != b:
            n = 1
            while a[:n] == b[:n] and n < max(len(a), len(b)):
                n += 1
            lab[j - 1][1], lab[j][0] = a[:n], b[:n]
    return [(lab[j][0], lab[j][1], p) for j, p in enumerate(parts)]


def main():
    names = load(CSV)
    sido = {c: n for c, n in names.items() if len(c) == 2}
    units = {c: n for c, n in names.items() if len(c) == 5}
    dongs = {c: n for c, n in names.items() if len(c) == 8}
    for n in sido.values():
        if n not in SIDO:
            sys.exit(f"모르는 시·도: {n}")

    # 시·군·구 / 일반구 / 읍·면·동 정리
    U = {}  # code → dict
    for c, n in sorted(units.items()):
        sd = sido[c[:2]]
        parent = c[:4] + "0" if c[4] != "0" and (c[:4] + "0") in units else None
        U[c] = {"code": c, "name": n, "sido": sd, "parent": parent, "subs": [], "dongs": []}
    for c, u in U.items():
        if u["parent"]:
            U[u["parent"]]["subs"].append(c)
    D = {}
    for c, n in sorted(dongs.items()):
        if c[:5] not in U:
            sys.exit(f"읍·면·동 {n}({c})의 시·군·구가 없다")
        D[c] = {"code": c, "name": n, "unit": c[:5]}
        U[c[:5]]["dongs"].append(c)
    for c, u in U.items():
        if u["subs"] and u["dongs"]:
            sys.exit(f"{u['name']}에 일반구와 읍·면·동이 함께 있다")
        if not u["subs"] and not u["dongs"]:
            sys.exit(f"{u['name']}에 아무것도 없다")

    def utype(u):
        n = u["name"]
        if u["parent"]:
            return "일반구"
        if u["sido"] == "세종특별자치시":
            return "-"
        if n.endswith("구"):
            return "자치구"
        if n.endswith("군"):
            return "군"
        if u["sido"] == "제주특별자치도":
            return "행정시"
        return "시"

    for u in U.values():
        u["type"] = utype(u)

    def chain(c):  # 이름 앞에 붙일 수 있는 상위 이름들 (먼 것부터)
        u = U[c]
        out = [(SIDO[u["sido"]][0], SIDO[u["sido"]][2])]
        if u["parent"]:
            p = U[u["parent"]]
            out.append((p["name"], rom_admin(p["name"])))
        return out

    def qualify(items, label_of, chain_of, min_k=lambda it: 1):
        """겹치는 이름에 상위 이름을 붙인다. 겹치는 것끼리 다 달라질 때까지 한 단계씩 늘린다.
        min_k: 처음 붙일 단계 수 (괄호 안의 상위 이름이 그 자체로 겹치는 이름이면 그 상위까지 붙이도록)."""
        by = defaultdict(list)
        for it in items:
            by[label_of(it)].append(it)
        res = {}
        for nm, its in by.items():
            if len(its) == 1:
                res[its[0]] = (nm, None)
                continue
            k = {it: min_k(it) for it in its}
            while True:
                q = {it: tuple(chain_of(it)[-k[it]:]) for it in its}
                cnt = Counter(q.values())
                bad = [it for it in its if cnt[q[it]] > 1]
                if not bad:
                    break
                for it in bad:
                    if k[it] >= len(chain_of(it)):
                        sys.exit(f"{nm}: 상위 이름을 다 붙여도 구별되지 않는다")
                    k[it] += 1
            for it in its:
                res[it] = (nm, q[it])
        return res

    uq = qualify([c for c, u in U.items() if u["type"] != "-"], lambda c: U[c]["name"], chain)

    def dchain(c):
        u = U[D[c]["unit"]]
        if u["type"] == "-":
            return [(SIDO[u["sido"]][0], SIDO[u["sido"]][2])]
        return chain(u["code"]) + [(u["name"], rom_admin(u["name"]))]

    def dmin(c):  # 붙일 시·군·구 이름이 겹치는 이름(중구 등)이면 그 시·도까지 붙인다: 회현동(서울시 중구)
        u = D[c]["unit"]
        q = uq.get(u, (None, None))[1]
        return 1 + (len(q) if q else 0)

    dq = qualify(list(D), lambda c: D[c]["name"], dchain, dmin)

    def show(nm, q):
        return nm if not q else f"{nm}({' '.join(x[0] for x in q)})"

    def show_en(nm, q):
        e = rom_admin(nm)
        return e if not q else f"{e} ({', '.join(x[1] for x in reversed(q))})"

    for c, (nm, q) in uq.items():
        U[c]["label"], U[c]["en"] = show(nm, q), show_en(nm, q)
        U[c]["plain"] = f"{' '.join(x[0] for x in q)} {nm}" if q else nm  # 나눈 묶음 이름에 쓴다: 대구시 동구 (공~신)
    for c, (nm, q) in dq.items():
        D[c]["label"], D[c]["en"] = show(nm, q), show_en(nm, q)

    # ------------------------------------------------------------ 나무 만들기
    def dtype(n):
        return {"동": "동", "읍": "읍", "면": "면"}[n[-1]]

    def place(c):  # 읍·면·동 카드 설명에 쓰는 전체 주소
        u = U[D[c]["unit"]]
        parts = [u["sido"]]
        if u["parent"]:
            parts.append(U[u["parent"]]["name"])
        if u["type"] != "-":
            parts.append(u["name"])
        return " ".join(parts)

    def dong_card(c):
        d = D[c]
        t = dtype(d["name"])
        kind = {"동": "kr_dong", "읍": "kr_eup", "면": "kr_myeon"}[t]
        info = f"{place(c)}의 {'행정동' if t == '동' else t}"
        return node(d["label"], d["en"], info, kind)

    def split_named(label, en, members, mk, base, kind_of):
        """members 를 20장 이하로 나눈 그룹들. mk(m) → 카드 노드, base: 설명 앞부분(‘진주시의 동’ 같은 말)."""
        if len(members) <= MAX:
            return None
        out = []
        parts = chunk_ranges(members, lambda m: mk(m)["n"])
        for j, (a, b, p) in enumerate(parts, 1):
            kids = [mk(m) for m in p]
            out.append(node(f"{label} ({a}~{b})", f"{en} {j}",
                            f"{base} 가운데 이름이 ‘{a}’부터 ‘{b}’까지인 곳(가나다순)",
                            kind_of(kids), kids))
        return out

    def majority_kind(kids):
        return Counter(k["k"] for k in kids).most_common(1)[0][0]

    def dong_children(label, en, codes, owner):
        """시·군·구(또는 세종시) 아래 읍·면·동. 20장을 넘으면 읍·면과 동으로, 그래도 넘으면 가나다순으로 나눈다."""
        if len(codes) <= MAX:
            return [dong_card(c) for c in codes]
        em = [c for c in codes if dtype(D[c]["name"]) in "읍면"]
        dg = [c for c in codes if dtype(D[c]["name"]) == "동"]
        if em and dg:
            out = []
            for sub, what, ew, kind in ((em, "읍·면", "Eup-Myeon", "kr_myeon"), (dg, "동", "Dong", "kr_dong")):
                lab, sen = f"{label} {what}", f"{en} {ew}"
                ch = split_named(lab, sen, sub, dong_card, f"{owner}의 {what}", majority_kind) or [dong_card(c) for c in sub]
                out.append(node(lab, sen, f"{owner}의 {what} {len(sub)}곳", kind, ch))
            return out
        what = "동" if dg else "읍·면"
        return split_named(label, en, codes, dong_card, f"{owner}의 {what}", majority_kind)

    UNIT_KIND = {"자치구": "kr_gu", "일반구": "kr_gu", "시": "kr_si", "행정시": "kr_si", "군": "kr_gun"}

    def unit_node(c):
        u = U[c]
        if u["subs"]:
            kids = [unit_node(s) for s in u["subs"]]
            info = f"{u['sido']}의 시, 일반구 {len(kids)}곳"
            return node(u["label"], u["en"], info, "kr_si", kids)
        cnt = counts([dtype(D[d]["name"]) for d in u["dongs"]], "읍면동")
        owner = f"{u['sido']} {U[u['parent']]['name'] + ' ' if u['parent'] else ''}{u['name']}"
        where = f"{u['sido']} {U[u['parent']]['name']}" if u["parent"] else u["sido"]
        info = f"{where}의 {u['type']}, {cnt}"
        return node(u["label"], u["en"], info, UNIT_KIND[u["type"]],
                    dong_children(u["plain"], u["en"], u["dongs"], owner))

    root_kids = []
    for sc, sn in sorted(sido.items()):
        short, en, en_s = SIDO[sn]
        kw = next(k for suf, k in SIDO_KIND if sn.endswith(suf))
        kind = "kr_do" if kw in ("도", "특별자치도") else "kr_metro"
        top = [c for c, u in U.items() if c[:2] == sc and not u["parent"]]
        if sn == "세종특별자치시":
            codes = [d for c in top for d in U[c]["dongs"]]
            info = f"{kw}, {counts([dtype(D[d]['name']) for d in codes], '읍면동')}"
            root_kids.append(node(sn, en, info, kind, dong_children("세종시", "Sejong", codes, sn)))
            continue
        tcount = counts([U[c]["type"] for c in top], ["시", "행정시", "자치구", "군"])
        info = f"{kw}, {tcount}"
        nodes = {c: unit_node(c) for c in top}
        if len(top) <= MAX:
            kids = [nodes[c] for c in top]
        elif sn == "서울특별시":
            n_ = [c for c in top if U[c]["name"] in SEOUL_NORTH]
            s_ = [c for c in top if U[c]["name"] not in SEOUL_NORTH]
            kids = [node("서울 강북", "Seoul Gangbuk", f"한강 이북의 자치구 {len(n_)}곳", "kr_gu", [nodes[c] for c in n_]),
                    node("서울 강남", "Seoul Gangnam", f"한강 이남의 자치구 {len(s_)}곳", "kr_gu", [nodes[c] for c in s_])]
        elif sn == "경기도":
            n_ = [c for c in top if U[c]["name"] in GYEONGGI_NORTH]
            s_ = [c for c in top if U[c]["name"] not in GYEONGGI_NORTH]
            assert len(n_) == len(GYEONGGI_NORTH)
            kids = [node("경기 북부", "Northern Gyeonggi", f"경기도 북부(경기도북부청 관할)의 시·군 {len(n_)}곳", "kr_si",
                         [nodes[c] for c in n_])]
            kids += split_named("경기 남부", "Southern Gyeonggi", s_, lambda c: nodes[c], "경기도 남부의 시·군", majority_kind)
        else:  # 종류별로 나눈다
            kids = []
            short2 = {"전남광주통합특별시": "전남광주", "경상북도": "경북"}.get(sn, short)
            for t, tn, ten, k in (("자치구", "구", "Gu", "kr_gu"), ("시", "시", "Si", "kr_si"), ("군", "군", "Gun", "kr_gun")):
                mem = [c for c in top if U[c]["type"] == t]
                if not mem:
                    continue
                if len(mem) > MAX:
                    sys.exit(f"{sn}의 {t}이 {MAX}곳을 넘는다")
                kids.append(node(f"{short2} {tn}", f"{en_s} {ten}", f"{sn}의 {t} {len(mem)}곳", k, [nodes[c] for c in mem]))
        root_kids.append(node(sn, en, info, kind, kids))

    root = node("대한민국", "Republic of Korea", f"광역자치단체 {len(root_kids)}곳", "kr_nation", root_kids)

    # ------------------------------------------------------------ 검사와 쓰기
    allnames, n_groups, n_cards = Counter(), 0, 0

    def walk(nd, depth, lines):
        nonlocal n_groups, n_cards
        allnames[nd["n"]] += 1
        is_g = nd["ch"] is not None
        if is_g:
            n_groups += 1
            if len(nd["ch"]) > MAX:
                sys.exit(f"{nd['n']}: {len(nd['ch'])}장")
        if depth:
            n_cards += 1
        lines.append(f"{'  ' * depth}{'+' if is_g else '-'} {nd['n']} | {nd['e']} | {nd['i']} @{nd['k']}")
        for ch in nd["ch"] or []:
            walk(ch, depth + 1, lines)

    lines = []
    walk(root, 0, lines)
    dup = [n for n, k in allnames.items() if k > 1]
    if dup:
        sys.exit(f"이름이 겹친다: {dup[:10]}")
    n_dong = len(D)
    tc = Counter(dtype(d["name"]) for d in D.values())
    head = f"""# 무한뽑기 계통 원본: 한국 행정구역 (tools/make_korea.py 로 만든 파일이다. 직접 고치지 말 것)
#
# 자료: 공공데이터포털(data.go.kr)의 행정동 정보, 2026년 10월 1일 기준 (tools/korea/admdong-20261001.csv).
#   시·도 {len(sido)}곳, 시·군·구와 일반구 {len([u for u in U.values() if u['type'] != '-'])}곳, 읍 {tc['읍']}·면 {tc['면']}·동 {tc['동']} (모두 {n_dong}곳).
#   영문명은 국어의 로마자 표기법을 기계적으로 따른 것이라, 공식 영문 표기와 다른 곳이 있을 수 있다.

@id korea
@name 한국 행정구역
@en Administrative Divisions of Korea
@order 8
@style world
@desc 대한민국의 광역자치단체 {len(sido)}곳과 그 아래 시·군·구, 읍·면·동 {n_dong:,}곳. 2026년 10월 1일 기준 행정동 자료를 따랐다.
@flavor 편지 한 통이 집을 찾아가려면 이름이 몇 겹 필요하다. 시와 구와 동, 군과 읍과 면. 그 겹마다 사람들이 산다.
@book 한가운데 ‘대한민국’에서 광역자치단체 {len(sido)}곳으로 갈라지고, 그 아래에 시·군·구(시 아래에는 일반구), 맨 바깥에 읍·면·동이 달린다. 세종특별자치시는 시·군·구가 없어 읍·면·동이 바로 달린다. 한 묶음이 20장을 넘으면 서울은 한강 이북·이남으로, 경기도는 북부·남부로, 그 밖의 시·도는 구·시·군으로, 시·군·구는 읍·면과 동으로 나눴고, 그래도 넘치면 가나다순으로 고르게 나눴다. 이름이 같은 곳은 ‘중구(부산시)’, ‘고성군(경상남도)’처럼 서로 구별될 때까지 상위 행정구역 이름을 괄호 안에 붙였다.
@size large
@start 서울특별시 | 서울의 자치구 25곳과 행정동 427곳 | 서울특별시
@start 부산·울산 | 부산광역시와 울산광역시의 구·군과 읍·면·동 | 부산광역시, 울산광역시
@start 강원·제주 | 강원특별자치도와 제주특별자치도의 시·군과 읍·면·동 | 강원특별자치도, 제주특별자치도

"""
    OUT.write_text(head + "\n".join(lines) + "\n", encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}: 그룹 {n_groups}개, 카드 {n_cards}장 (읍·면·동 {n_dong}곳)")


if __name__ == "__main__":
    main()
