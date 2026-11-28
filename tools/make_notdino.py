"""v0.8: 공룡 계통에 ‘공룡이 아닌 고대 파충류’ 그룹을 만들어 넣는다.

tools/notdino/genera.txt 를 읽어 시대로 묶고, 한 그룹이 20장을 넘으면 가나다순으로 고르게 나눈다.
결과는 data-src/dinosaurs.txt 의 표시 줄(# >>> 공룡이 아닌 고대 파충류 … # <<<) 사이에 쓴다.

    python3 tools/make_notdino.py
"""
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "notdino" / "genera.txt"
DST = ROOT / "data-src" / "dinosaurs.txt"
BEGIN = "  # >>> 공룡이 아닌 고대 파충류 (tools/make_notdino.py 가 만든다. 직접 고치지 말 것)"
END = "  # <<< 공룡이 아닌 고대 파충류"
MAX = 20

PERIOD = {"Triassic": (0, "트라이아스기"), "Jurassic": (1, "쥐라기"), "Cretaceous": (2, "백악기")}
QUAL = {"Early": (0, "전기"), "Middle": (1, "중기"), "Late": (2, "후기")}

PLACE = {
    "United Kingdom": "영국", "United States": "미국", "New Zealand": "뉴질랜드", "South Africa": "남아프리카 공화국",
    "Czech Republic": "체코", "South Korea": "한국", "North Korea": "북한", "North America": "북아메리카",
    "South America": "남아메리카", "Argentina": "아르헨티나", "Morocco": "모로코", "Romania": "루마니아",
    "Germany": "독일", "China": "중국", "Brazil": "브라질", "Kazakhstan": "카자흐스탄", "Jordan": "요르단",
    "Greenland": "그린란드", "Austria": "오스트리아", "Australia": "오스트레일리아", "Tajikistan": "타지키스탄",
    "Uzbekistan": "우즈베키스탄", "Hungary": "헝가리", "Russia": "러시아", "Cuba": "쿠바", "India": "인도",
    "Italy": "이탈리아", "Switzerland": "스위스", "Canada": "캐나다", "France": "프랑스", "Chile": "칠레",
    "Spain": "스페인", "Angola": "앙골라", "Thailand": "타이", "Mongolia": "몽골", "Lebanon": "레바논",
    "Mexico": "멕시코", "Japan": "일본", "Portugal": "포르투갈", "Tanzania": "탄자니아", "Uruguay": "우루과이",
    "Colombia": "콜롬비아", "Netherlands": "네덜란드", "Norway": "노르웨이", "Ukraine": "우크라이나",
    "Antarctica": "남극", "Luxembourg": "룩셈부르크", "Israel": "이스라엘", "Croatia": "크로아티아",
    "Slovenia": "슬로베니아", "Nigeria": "나이지리아", "Niger": "니제르", "Belgium": "벨기에", "Sweden": "스웨덴",
    "Europe": "유럽", "Asia": "아시아",
}

def parse_age(s):
    """'Early Cretaceous? to Late Cretaceous' → [(시작 번호, 시작 글), (끝 번호, 끝 글)]"""
    toks = re.findall(r"Early|Middle|Late|Triassic|Jurassic|Cretaceous", s)
    eps, pend = [], []
    for t in toks:
        if t in QUAL:
            pend.append(t)
        else:
            for q in pend or ["Middle"]:
                eps.append((t, q if pend else None))
            pend = []
    if not eps:
        sys.exit(f"시대를 읽지 못했다: {s}")
    def idx(e):
        return PERIOD[e[0]][0] * 3 + (QUAL[e[1]][0] if e[1] else 1)
    def ko(e):
        return PERIOD[e[0]][1] + (" " + QUAL[e[1]][1] if e[1] else "")
    a, b = eps[0], eps[-1]
    if idx(a) == idx(b):
        text = ko(a)
    elif a[0] == b[0] and a[1] and b[1]:
        text = f"{PERIOD[a[0]][1]} {QUAL[a[1]][1]}~{QUAL[b[1]][1]}"
    else:
        text = f"{ko(a)}~{ko(b)}"
    return idx(a), text


def parse_place(s):
    s = re.sub(r"\([^)]*\)", " ", s).replace("?", " ").replace(",", " ")
    words = s.split()
    out, i = [], 0
    while i < len(words):
        for n in (2, 1):
            key = " ".join(words[i:i + n])
            if key in PLACE:
                if PLACE[key] not in out:
                    out.append(PLACE[key])
                i += n
                break
        else:
            sys.exit(f"산지를 읽지 못했다: {words[i]!r} ({s})")
    if len(out) > 3:
        return "·".join(out[:3]) + " 등"
    return "·".join(out)


def read():
    sec = None
    data = {k: [] for k in ("pterosaur", "plesiosaur", "ichthyosaur", "mosasaur", "mosasauroid", "other")}
    seen = set()
    for ln, raw in enumerate(SRC.read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        m = re.fullmatch(r"\[(\w+)\]", line)
        if m:
            sec = m.group(1)
            continue
        p = [x.strip() for x in line.split("|")]
        if len(p) < 4 or not p[3]:
            sys.exit(f"genera.txt:{ln}: 칸이 모자란다: {raw}")
        if p[0] in seen:
            sys.exit(f"genera.txt:{ln}: 속 이름이 겹친다: {p[0]}")
        seen.add(p[0])
        ei, age = parse_age(p[1])
        data[sec].append({"en": p[0], "ko": p[3], "ep": ei, "age": age, "place": parse_place(p[2]),
                          "kind": p[4] if len(p) > 4 and p[4] else None})
    return data


def chunks(items, label, en, info_head):
    """20장 넘으면 가나다순으로 고르게 나눈다. [(이름, 영문, 설명, 항목들)]"""
    items = sorted(items, key=lambda x: x["ko"])
    if len(items) <= MAX:
        return None, items
    n = math.ceil(len(items) / MAX)
    size = math.ceil(len(items) / n)
    out = []
    for k in range(n):
        part = items[k * size:(k + 1) * size]
        a, b = part[0]["ko"][0], part[-1]["ko"][0]
        out.append((f"{label} ({a}~{b})", f"{en} {k + 1}",
                    f"{info_head} 가운데 이름이 ‘{a}’부터 ‘{b}’까지인 속(가나다순)", part))
    return out, None


def emit(lines, depth, name, en, info, kind, items, sec_kind):
    ind = "  " * depth
    lines.append(f"{ind}+ {name} | {en} | {info} @{kind}")
    sub, leaf = chunks(items, name, en, info.split(",")[0])
    if sub:
        for nm, e, inf, part in sub:
            lines.append(f"{ind}  + {nm} | {e} | {inf} @{kind}")
            for it in part:
                card(lines, depth + 2, it, kind)
    else:
        for it in leaf:
            card(lines, depth + 1, it, kind)


def card(lines, depth, it, kind):
    k = it["kind"] or kind
    lines.append(f"{'  ' * depth}- {it['ko']} | {it['en']} | {it['age']} {it['place']} @{k}")


def build():
    d = read()
    L = []
    L.append("  + 공룡이 아닌 고대 파충류 | Non-dinosaur Reptiles | 공룡과 같은 시대에 살았지만 공룡이 아닌 파충류 @pterodactyl")

    # 익룡: 시대로 나눈다
    pt = d["pterosaur"]
    L.append("    + 익룡 | Pterosaurs | 날개막으로 하늘을 난 파충류, 공룡과 가까운 친척이지만 공룡은 아니다 @pterodactyl")
    for nm, en, info, kind, lo, hi in (
            ("트라이아스기 익룡", "Triassic Pterosaurs", "트라이아스기 후기에 나타난 가장 이른 익룡", "pterosaur", 0, 2),
            ("쥐라기 전기·중기 익룡", "Early-Middle Jurassic Pterosaurs", "쥐라기 전기와 중기에 처음 나타난 익룡", "pterosaur", 3, 4),
            ("쥐라기 후기 익룡", "Late Jurassic Pterosaurs", "쥐라기 후기에 처음 나타난 익룡", "pterosaur", 5, 5),
            ("백악기 전기 익룡", "Early Cretaceous Pterosaurs", "백악기 전기에 처음 나타난 익룡", "pterodactyl", 6, 6),
            ("백악기 후기 익룡", "Late Cretaceous Pterosaurs", "백악기 후기에 처음 나타난 익룡", "pterodactyl", 8, 8)):
        emit(L, 3, nm, en, info, kind, [x for x in pt if lo <= x["ep"] <= hi], "pterosaur")

    ps = d["plesiosaur"]
    L.append("    + 수장룡 | Plesiosaurs | 네 개의 지느러미발로 바다를 헤엄친 파충류, 목이 긴 무리와 머리가 큰 무리가 있다 @plesiosaur")
    for nm, en, info, lo, hi in (
            ("트라이아스기 후기·쥐라기 전기 수장룡", "Rhaetian-Early Jurassic Plesiosaurs", "트라이아스기 후기와 쥐라기 전기에 처음 나타난 수장룡", 0, 3),
            ("쥐라기 중기 수장룡", "Middle Jurassic Plesiosaurs", "쥐라기 중기에 처음 나타난 수장룡", 4, 4),
            ("쥐라기 후기 수장룡", "Late Jurassic Plesiosaurs", "쥐라기 후기에 처음 나타난 수장룡", 5, 5),
            ("백악기 전기 수장룡", "Early Cretaceous Plesiosaurs", "백악기 전기에 처음 나타난 수장룡", 6, 6),
            ("백악기 후기 수장룡", "Late Cretaceous Plesiosaurs", "백악기 후기에 처음 나타난 수장룡", 8, 8)):
        emit(L, 3, nm, en, info, "plesiosaur", [x for x in ps if lo <= x["ep"] <= hi], "plesiosaur")

    ic = d["ichthyosaur"]
    near = [x for x in ic if x["kind"] == "ichthyoform"]
    true = [x for x in ic if x["kind"] != "ichthyoform"]
    L.append("    + 어룡 | Ichthyosaurs | 돌고래처럼 생긴 몸으로 바다에 산 파충류 @ichthyosaur")
    for nm, en, info, lo, hi in (
            ("트라이아스기 전기 어룡", "Early Triassic Ichthyosaurs", "트라이아스기 전기에 처음 나타난 어룡", 0, 0),
            ("트라이아스기 중기 어룡", "Middle Triassic Ichthyosaurs", "트라이아스기 중기에 처음 나타난 어룡", 1, 1),
            ("트라이아스기 후기 어룡", "Late Triassic Ichthyosaurs", "트라이아스기 후기에 처음 나타난 어룡", 2, 2),
            ("쥐라기 전기 어룡", "Early Jurassic Ichthyosaurs", "쥐라기 전기에 처음 나타난 어룡", 3, 3),
            ("쥐라기 중기·후기 어룡", "Middle-Late Jurassic Ichthyosaurs", "쥐라기 중기와 후기에 처음 나타난 어룡", 4, 5),
            ("백악기 어룡", "Cretaceous Ichthyosaurs", "백악기에 처음 나타난 마지막 어룡", 6, 8)):
        emit(L, 3, nm, en, info, "ichthyosaur", [x for x in true if lo <= x["ep"] <= hi], "ichthyosaur")
    emit(L, 3, "어룡에 가까운 무리", "Ichthyosaur Relatives", "어룡과 한 갈래이지만 어룡은 아닌 트라이아스기 전기·중기의 파충류",
         "ichthyoform", near, "ichthyosaur")

    L.append("    + 모사사우루스류 | Mosasauroids | 백악기 바다에 산 도마뱀 무리, 뱀·도마뱀과 가깝다 @mosasaur")
    emit(L, 3, "모사사우루스과", "Mosasauridae", "백악기 후기 바다를 지배한 거대한 바다 도마뱀", "mosasaur", d["mosasaur"], "mosasaur")
    emit(L, 3, "그 밖의 모사사우루스상과", "Other Mosasauroids", "모사사우루스과에 들지 않는 작은 바다 도마뱀",
         "mosasauroid", d["mosasauroid"], "mosasauroid")

    ot = d["other"]
    L.append("    + 그 밖의 고대 파충류 | Other Ancient Reptiles | 공룡 시대의 다른 파충류 가운데 이름난 속 @nothosaur")
    emit(L, 3, "트라이아스기 바다 파충류", "Triassic Marine Reptiles", "노토사우루스류·판치류처럼 트라이아스기 바다와 물가에 산 파충류",
         "nothosaur", [x for x in ot if x["kind"] in ("nothosaur", "placodont")], "nothosaur")
    emit(L, 3, "초기 지배파충류와 악어 무리", "Early Archosaurs and Crocodile Kin", "공룡과 가까운 초기 지배파충류와 악어 쪽 무리",
         "croc", [x for x in ot if x["kind"] == "croc"], "croc")

    total = sum(len(v) for v in d.values())
    return L, total, {k: len(v) for k, v in d.items()}


def main():
    L, total, counts = build()
    text = DST.read_text(encoding="utf-8")
    block = BEGIN + "\n" + "\n".join(L) + "\n" + END + "\n"
    if BEGIN in text:
        pre = text.split(BEGIN)[0]
        post = text.split(END + "\n", 1)[1]
        text = pre + block + post
    else:
        text = text.rstrip("\n") + "\n\n" + block
    DST.write_text(text, encoding="utf-8")
    print(f"공룡이 아닌 고대 파충류: {total}속 {counts}")


if __name__ == "__main__":
    main()
