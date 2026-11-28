#!/usr/bin/env python3
"""세계 지리 계통 원본(data-src/world.txt)을 만든다.

자료: countries-states-cities-database (dr5hn, ODbL) 의 countries.json, states.json
  tools/geo/get-data.sh 로 tools/geo/raw/ 에 내려받는다.
도시: tools/geo/cities.txt (직접 고른 인구 100만 명 이상 도시)

구조 (기획서 '초기 데이터 후보 · 세계 지리'):
  세계 → 6대주 → (나라가 20개를 넘는 대륙만) 유엔 소지역 → 국가 → 최상위 행정구역 + 주요 도시
  국가 안의 카드가 20장을 넘으면 지방 단위로 나눈다. 몇 나라는 널리 쓰는 지방 구분을 직접 넣었고,
  나머지는 행정구역의 위치(위도·경도)로 자동으로 나눠 방위 이름(북부, 남동부 …)을 붙인다.
  최상위 행정구역이 기초자치단체인 나라(슬로베니아, 북마케도니아, 아제르바이잔, 아이슬란드)는 통계 지역으로 바꾼다.

실행: python3 tools/geo/make_world.py
"""
import json
import math
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAW = HERE / "raw"
OUT = HERE.parent.parent / "data-src" / "world.txt"
MAX = 20

# 유엔 회원국 193개 + 옵서버 2개(바티칸, 팔레스타인)
UN = """AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM
CG CD CR CI HR CU CY CZ KP DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR
IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP
NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA KR RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK
SD SR SE CH SY TJ TH TL TG TO TT TN TR TM TV UG UA AE GB TZ US UY UZ VU VE VN YE ZM ZW""".split()
OBSERVERS = {"VA", "PS"}
UN += sorted(OBSERVERS)

CONT = {  # 유엔 지역·소지역 → 6대주
    "Asia": "아시아", "Europe": "유럽", "Africa": "아프리카", "Oceania": "오세아니아",
}
CONT_EN = {"아시아": "Asia", "유럽": "Europe", "아프리카": "Africa", "북아메리카": "North America",
           "남아메리카": "South America", "오세아니아": "Oceania"}
SUB_KO = {
    "Eastern Asia": "동아시아", "South-Eastern Asia": "동남아시아", "Southern Asia": "남아시아",
    "Central Asia": "중앙아시아", "Western Asia": "서아시아",
    "Northern Europe": "북유럽", "Western Europe": "서유럽", "Eastern Europe": "동유럽", "Southern Europe": "남유럽",
    "Northern Africa": "북아프리카", "Western Africa": "서아프리카", "Middle Africa": "중앙아프리카",
    "Eastern Africa": "동아프리카", "Southern Africa": "남아프리카",
    "Northern America": "북부 아메리카", "Central America": "중앙아메리카", "Caribbean": "카리브",
    "South America": "남아메리카", "Australia and New Zealand": "오스트레일리아·뉴질랜드",
    "Melanesia": "멜라네시아", "Micronesia": "미크로네시아", "Polynesia": "폴리네시아",
}
COUNTRY_KO = {  # 자료의 한국어 이름을 흔히 쓰는 이름으로 고친다
    "TR": "튀르키예", "KP": "북한", "CG": "콩고 공화국", "CD": "콩고 민주 공화국", "VA": "바티칸",
    "US": "미국", "GB": "영국", "CZ": "체코", "FM": "미크로네시아 연방", "CV": "카보베르데",
}
BAD_TYPES = {"geographical unit", "geographical entity", "geographical region", "military postal region"}
EXCLUDE_SUBS = {"CN-TW", "TN-D1", "TN-D2", "TN-D3", "TN-D4", "TN-D5"}  # TN-D*: 행정구역이 아닌 광역 개발 구역  # 유엔 회원국 기준이라 국가로 넣지 않는 지역은 어느 나라의 행정구역으로도 넣지 않는다

# ---- 이름 고침
SUB_KO = SUB_KO
NAME_FIX = {
    "KR": {"11": "서울특별시", "26": "부산광역시", "27": "대구광역시", "28": "인천광역시", "30": "대전광역시",
           "31": "울산광역시", "50": "세종특별자치시", "41": "경기도", "42": "강원특별자치도", "43": "충청북도",
           "44": "충청남도", "45": "전북특별자치도", "47": "경상북도", "48": "경상남도", "49": "제주특별자치도",
           "12": "전남광주통합특별시"},
    "JP": dict(zip([f"{i:02d}" for i in range(1, 48)], """홋카이도 아오모리현 이와테현 미야기현 아키타현 야마가타현 후쿠시마현
        이바라키현 도치기현 군마현 사이타마현 지바현 도쿄도 가나가와현 니가타현 도야마현 이시카와현 후쿠이현 야마나시현 나가노현
        기후현 시즈오카현 아이치현 미에현 시가현 교토부 오사카부 효고현 나라현 와카야마현 돗토리현 시마네현 오카야마현 히로시마현
        야마구치현 도쿠시마현 가가와현 에히메현 고치현 후쿠오카현 사가현 나가사키현 구마모토현 오이타현 미야자키현 가고시마현
        오키나와현""".split())),
    "CN": {"AH": "안후이성", "BJ": "베이징시", "CQ": "충칭시", "FJ": "푸젠성", "GS": "간쑤성", "GD": "광둥성",
           "GX": "광시 좡족 자치구", "GZ": "구이저우성", "HI": "하이난성", "HE": "허베이성", "HL": "헤이룽장성",
           "HA": "허난성", "HK": "홍콩", "HB": "후베이성", "HN": "후난성", "NM": "네이멍구 자치구", "JS": "장쑤성",
           "JX": "장시성", "JL": "지린성", "LN": "랴오닝성", "MO": "마카오", "NX": "닝샤 후이족 자치구", "QH": "칭하이성",
           "SN": "산시성(陝西)", "SD": "산둥성", "SH": "상하이시", "SX": "산시성(山西)", "SC": "쓰촨성", "TJ": "톈진시",
           "XZ": "시짱 자치구", "XJ": "신장 위구르 자치구", "YN": "윈난성", "ZJ": "저장성"},
    "GR": {"69": "아토스산"}, "ME": {"25": "제타"}, "HR": {"21": "자그레브"}, "LU": {"GR": "그레벤마허", "LU": "룩셈부르크 주"},
    "LV": {"059": "마도나"}, "DZ": {"53": "인살라"}, "AO": {"CUB": "콴두", "CBG": "쿠방구"},
    "ET": {"55": "중앙에티오피아", "56": "남에티오피아"}, "KI": {"L": "라인 제도"},
}
# 최상위 단위가 행정구역을 묶은 광역 구역이라 그 아래(주)를 쓰는 나라
USE_SECOND_LEVEL = {"TN"}
# 행정구역이 없는 나라
FALLBACK = {"VA": [("바티칸 시국", "Vatican City", "바티칸의 국토 전체인 도시")]}
DIR_EN = {"북부": "North", "남부": "South", "동부": "East", "서부": "West", "중부": "Central",
          "북동부": "Northeast", "북서부": "Northwest", "남동부": "Southeast", "남서부": "Southwest",
          "중동부": "Central East", "중서부": "Central West", "중북부": "Central North", "중남부": "Central South"}


def dir_en(ko):
    return " ".join(DIR_EN.get(w, w) for w in ko.split())
MT_KO = {"Eastern Region": "동부 지역", "Gozo Region": "고조 지역", "Northern Region": "북부 지역",
         "Port Region": "항구 지역", "Southern Region": "남부 지역", "Western Region": "서부 지역"}

# 최상위 행정구역 대신 쓰는 통계 지역 (한국명, 영문명)
REPLACE = {
    "SI": [("포무르스카", "Mura"), ("포드라브스카", "Drava"), ("코로슈카", "Carinthia"), ("사빈스카", "Savinja"),
           ("자사브스카", "Central Sava"), ("포사브스카", "Lower Sava"), ("남동 슬로베니아", "Southeast Slovenia"),
           ("중앙 슬로베니아", "Central Slovenia"), ("고렌스카", "Upper Carniola"),
           ("프리모르스카-노트란스카", "Littoral–Inner Carniola"), ("고리슈카", "Gorizia"), ("오발노-크라슈카", "Coastal–Karst")],
    "MK": [("바르다르 지역", "Vardar"), ("동부 지역", "Eastern"), ("남서부 지역", "Southwestern"),
           ("남동부 지역", "Southeastern"), ("펠라고니야 지역", "Pelagonia"), ("폴로그 지역", "Polog"),
           ("북동부 지역", "Northeastern"), ("스코페 지역", "Skopje")],
    "AZ": [("바쿠", "Baku"), ("압셰론-히지", "Absheron-Khizi"), ("다글리크시르반", "Daghlig Shirvan"),
           ("간자-다시카산", "Ganja-Dashkasan"), ("카라바흐", "Karabakh"), ("가자흐-토부즈", "Gazakh-Tovuz"),
           ("구바-하치마즈", "Guba-Khachmaz"), ("렌코란-아스타라", "Lankaran-Astara"), ("중앙 아란", "Central Aran"),
           ("밀-무간", "Mil-Mughan"), ("셰키-자가탈라", "Shaki-Zagatala"), ("동잔게주르", "East Zangezur"),
           ("나히체반", "Nakhchivan"), ("시르반-살랸", "Shirvan-Salyan")],
    "IS": [("수도권", "Capital Region"), ("남부 반도", "Southern Peninsula"), ("서부", "Western Region"),
           ("웨스트피오르", "Westfjords"), ("북서부", "Northwestern Region"), ("북동부", "Northeastern Region"),
           ("동부", "Eastern Region"), ("남부", "Southern Region")],
}
REPLACE_INFO = {"SI": "통계 지역", "MK": "통계 지역", "AZ": "경제 지역", "IS": "지역"}

# 널리 쓰는 지방 구분 (지방 한국명, 영문명, 행정구역 코드들)
REGIONS = {
    "CN": [("화북", "North China", "BJ TJ HE SX NM"), ("둥베이", "Northeast China", "LN JL HL"),
           ("화둥", "East China", "SH JS ZJ AH FJ JX SD"), ("화중", "Central China", "HA HB HN"),
           ("화난", "South China", "GD GX HI HK MO"), ("시난", "Southwest China", "CQ SC GZ YN XZ"),
           ("시베이", "Northwest China", "SN GS QH NX XJ")],
    "JP": [("홋카이도·도호쿠", "Hokkaido and Tohoku", "01 02 03 04 05 06 07"),
           ("간토", "Kanto", "08 09 10 11 12 13 14"), ("주부", "Chubu", "15 16 17 18 19 20 21 22 23"),
           ("긴키", "Kinki", "24 25 26 27 28 29 30"), ("주고쿠·시코쿠", "Chugoku and Shikoku", "31 32 33 34 35 36 37 38 39"),
           ("규슈·오키나와", "Kyushu and Okinawa", "40 41 42 43 44 45 46 47")],
    "US": [("북동부", "Northeast", "CT ME MA NH RI VT NJ NY PA"),
           ("중서부", "Midwest", "IL IN MI OH WI IA KS MN MO NE ND SD"),
           ("남부", "South", "DE FL GA MD NC SC VA DC WV AL KY MS TN AR LA OK TX"),
           ("서부", "West", "AZ CO ID MT NV NM UT WY AK CA HI OR WA"),
           ("해외 영토", "Territories", "AS GU MP PR UM VI")],
    "BR": [("북부", "North", "AC AP AM PA RO RR TO"), ("북동부", "Northeast", "AL BA CE MA PB PE PI RN SE"),
           ("중서부", "Central-West", "DF GO MT MS"), ("남동부", "Southeast", "ES MG RJ SP"), ("남부", "South", "PR RS SC")],
    "RU": [("중앙 연방관구", "Central", "BEL BRY VLA VOR IVA KLU KOS KRS LIP MOS MOW ORL RYA SMO TAM TVE TUL YAR"),
           ("북서 연방관구", "Northwestern", "KR KO ARK NEN VLG KGD LEN SPE MUR NGR PSK"),
           ("남부 연방관구", "Southern", "AD KL KDA AST VGG ROS"),
           ("북캅카스 연방관구", "North Caucasian", "DA IN KB KC SE CE STA"),
           ("볼가 연방관구", "Volga", "BA ME MO TA UD CU PER KIR NIZ ORE PNZ SAM SAR ULY"),
           ("우랄 연방관구", "Ural", "KGN SVE TYU KHM YAN CHE"),
           ("시베리아 연방관구", "Siberian", "AL TY KK ALT KYA IRK KEM NVS OMS TOM"),
           ("극동 연방관구", "Far Eastern", "BU SA ZAB KAM PRI KHA AMU MAG SAK YEV CHU")],
    "IN": [("북부", "North", "JK LA HP PB CH UK HR DL RJ"), ("중부", "Central", "UP MP CT"),
           ("동부", "East", "BR JH OR WB AN"), ("북동부", "Northeast", "AS AR MN ML MZ NL SK TR"),
           ("서부", "West", "GJ MH GA DH"), ("남부", "South", "AP TG KA KL TN PY LD")],
}

TYPE_KO = {"republic": "공화국", "administrative territory": "지방", "administrative region": "주", "state": "주",
           "province": "주", "region": "지역", "city": "시", "municipality": "시", "autonomous city": "시",
           "capital city": "시", "district": "구", "county": "군", "prefecture": "현", "oblast": "주"}


def norm(s):
    return unicodedata.normalize("NFC", s or "").strip()


def ko_of(x):
    t = x.get("translations")
    return norm(t.get("ko")) if isinstance(t, dict) and t.get("ko") else None


def load():
    countries = {c["iso2"]: c for c in json.loads((RAW / "countries.json").read_text(encoding="utf-8"))}
    states = json.loads((RAW / "states.json").read_text(encoding="utf-8"))
    return countries, states


def read_cities():
    out = []
    for raw in (HERE / "cities.txt").read_text(encoding="utf-8").splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        cc, sub, ko, en = [p.strip() for p in raw.split("|")]
        out.append({"cc": cc, "sub": sub, "ko": ko, "en": en})
    return out


# ---- 위치로 나누기: 긴 축을 따라 고르게 2~3등분, 방위 이름을 붙인다
def split_geo(items, names=("",)):
    """items: [{'lat','lon',...}] → [(방위 이름, items)] (각 묶음 20장 이하)"""
    if len(items) <= MAX:
        return [("", items)]
    k = math.ceil(len(items) / MAX)
    parts = 2 if k == 2 else 3
    lat0 = sum(i["lat"] for i in items) / len(items)
    xs = [i["lon"] * math.cos(math.radians(lat0)) for i in items]
    ys = [i["lat"] for i in items]
    ns = (max(ys) - min(ys)) >= (max(xs) - min(xs))
    key = (lambda i: -i["lat"]) if ns else (lambda i: i["lon"])
    order = sorted(items, key=key)
    # 행정구역과 그 도시가 갈라지지 않도록 같은 위치는 한 덩어리로 자른다
    chunks = []
    size = len(order) / parts
    cur = []
    for idx, it in enumerate(order):
        cur.append(it)
        last = idx == len(order) - 1
        nxt = None if last else order[idx + 1]
        if not last and len(chunks) < parts - 1 and len(cur) >= size * 0.85 and (nxt["lat"], nxt["lon"]) != (it["lat"], it["lon"]):
            chunks.append(cur)
            cur = []
    chunks.append(cur)
    if ns:
        labels = ["북부", "남부"] if len(chunks) == 2 else ["북부", "중부", "남부"]
    else:
        labels = ["서부", "동부"] if len(chunks) == 2 else ["서부", "중부", "동부"]
    out = []
    for lab, ch in zip(labels, chunks):
        for sub, items2 in split_geo(ch):
            out.append((combine(lab, sub), items2))
    return out


def combine(a, b):
    if not b:
        return a
    # 북부 + 서부 → 북서부, 중부 + 동부 → 중동부 …
    if a.endswith("부") and b.endswith("부") and len(a) == 2 and len(b) == 2:
        if a[0] in "북남" and b[0] in "동서":
            return a[0] + b[0] + "부"
        if a[0] in "동서" and b[0] in "북남":
            return b[0] + a[0] + "부"
        return a[0] + b
    return f"{a} {b}"


def main():
    countries, states = load()
    cities = read_cities()
    lines = []
    W = lines.append
    W("# 무한뽑기 계통 원본: 세계 지리 (tools/geo/make_world.py 로 만든 파일이다. 직접 고치지 말 것)")
    W("#")
    W("# 자료: 국가·최상위 행정구역과 그 한국어 이름은 countries-states-cities-database(dr5hn, ODbL)를 따랐고,")
    W("#   몇 나라(한국·일본·중국 등)의 이름은 직접 고쳤다. 도시는 tools/geo/cities.txt 에서 직접 골랐다.")
    W("#   타이완은 유엔 회원국 기준에 따라 국가로 넣지 않았고, 어느 나라의 행정구역으로도 넣지 않았다.")
    W("")
    W("@id world")
    W("@name 세계 지리")
    W("@en World Geography")
    W("@order 3")
    W("@style world")
    W("@desc 세계의 대륙과 나라, 나라마다 가장 큰 행정구역과 인구 100만 명이 넘는 도시. 유엔 회원국과 옵서버 국가 195개를 담았다.")
    W("@flavor 지도 위의 선은 사람이 그었다. 그 선 안쪽마다 이름이 있고, 그 이름마다 사람이 산다.")
    W("@book 한가운데 ‘세계’에서 6대주로 갈라지고, 대륙은 유엔 지리 구분의 소지역으로 한 번 더 나뉜다. 나라 아래에는 그 나라의 최상위 행정구역과 인구 100만 명이 넘는 도시가 달린다. 행정구역이 많은 나라는 위치에 따라 북부·남부처럼 다시 나눴다.")
    W("@size large")
    W("@start 동아시아 | 한국·중국·일본·몽골과 그 행정구역, 큰 도시 | 동아시아")
    W("@start 북아메리카 | 북부 아메리카, 중앙아메리카, 카리브의 나라들 | 북아메리카")
    W("@start 남아메리카 | 남아메리카의 나라들과 그 행정구역, 큰 도시 | 남아메리카")
    W("")
    # 대륙 → 소지역 → 국가
    by_cont = {}
    for cc in UN:
        c = countries[cc]
        reg, sub = c["region"], c["subregion"]
        if reg == "Americas":
            cont = "남아메리카" if sub == "South America" else "북아메리카"
        else:
            cont = CONT[reg]
        by_cont.setdefault(cont, {}).setdefault(sub, []).append(cc)

    stats = {"countries": 0, "subs": 0, "cities": 0, "groups": 0, "noko": []}

    def country_block(cc, ind):
        c = countries[cc]
        cname = COUNTRY_KO.get(cc) or ko_of(c) or c["name"]
        info = "유엔 옵서버 국가" if cc in OBSERVERS else f"{SUB_KO.get(c['subregion'], '')}의 나라".strip()
        # 카드 목록
        items = []
        if cc in FALLBACK:
            for ko, en, inf in FALLBACK[cc]:
                items.append({"ko": ko, "en": en, "info": inf, "kind": "city", "code": None, "lat": 0, "lon": 0})
        elif cc in REPLACE:
            for ko, en in REPLACE[cc]:
                items.append({"ko": ko, "en": en, "info": f"{cname}의 {REPLACE_INFO[cc]}", "kind": "region",
                              "code": None, "lat": 0, "lon": 0})
        else:
            subs = [x for x in states if x["country_code"] == cc and not x["parent_id"]
                    and x["type"] not in BAD_TYPES and f"{cc}-{x['iso2']}" not in EXCLUDE_SUBS]
            if cc in USE_SECOND_LEVEL:  # 최상위가 묶음 단위인 나라는 그 아래 단위를 쓴다
                tops = {str(x["id"]) for x in states if x["country_code"] == cc and not x["parent_id"]}
                subs = [x for x in states if x["country_code"] == cc and str(x["parent_id"]) in tops]
            for x in subs:
                code = x["iso2"]
                ko = NAME_FIX.get(cc, {}).get(code) or (MT_KO.get(x["name"]) if cc == "MT" else None) or ko_of(x)
                if not ko:
                    ko = x["name"]
                    stats["noko"].append(f"{cc}-{code} {x['name']}")
                items.append({"ko": ko, "en": norm(x["name"]), "info": f"{cname}의 최상위 행정구역", "kind": "region",
                              "code": code, "type": x["type"] or "",
                              "lat": float(x["latitude"] or 0), "lon": float(x["longitude"] or 0)})
            # 같은 이름이 둘이면 종류를 붙여 가린다 (러시아의 알타이 공화국·알타이 지방 등)
            seen = {}
            for it in items:
                seen.setdefault(it["ko"], []).append(it)
            for name, same in seen.items():
                if len(same) > 1:
                    for it in same:
                        t = TYPE_KO.get(it["type"], it["type"])
                        it["ko"] = f"{name} {t}".strip()
        names = {it["ko"] for it in items}
        bycode = {it["code"]: it for it in items if it["code"]}
        for ct in cities:
            if ct["cc"] != cc:
                continue
            if ct["ko"] in names:
                continue  # 같은 이름의 행정구역이 있으면 뺀다 (기획서)
            host = bycode.get(ct["sub"])
            if host is None:
                raise SystemExit(f"cities.txt: {cc} | {ct['sub']} 행정구역을 찾지 못함 ({ct['ko']})")
            items.append({"ko": ct["ko"], "en": ct["en"], "info": f"{cname}의 인구 100만 명이 넘는 도시", "kind": "city",
                          "code": ct["sub"], "lat": host["lat"], "lon": host["lon"]})
            names.add(ct["ko"])
            stats["cities"] += 1
        stats["countries"] += 1
        stats["subs"] += sum(1 for it in items if it["kind"] == "region")
        pad = "  " * ind
        W(f"{pad}+ {cname} | {c['name']} | {info} @country")
        stats["groups"] += 1

        def card(it, p):
            W(f"{p}- {it['ko']} | {it['en']} | {it['info']} @{it['kind']}")

        def sort_items(xs):
            return sorted(xs, key=lambda it: (it["kind"] != "region", it["ko"]))

        if len(items) <= MAX:
            for it in sort_items(items):
                card(it, pad + "  ")
            return
        # 지방으로 나누기
        groups = []
        if cc in REGIONS:
            for rko, ren, codes in REGIONS[cc]:
                cs = codes.split()
                mem = [it for it in items if it["code"] in cs]
                for sub, part in split_geo(mem):
                    groups.append((combine(rko, sub) if sub else rko, ren + (f" ({dir_en(sub)})" if sub else ""), part))
            left = [it for it in items if not any(it in g[2] for g in groups)]
            if left:
                raise SystemExit(f"{cc}: 지방 구분에 빠진 행정구역 {[x['code'] for x in left]}")
        else:
            for sub, part in split_geo(items):
                groups.append((sub, dir_en(sub), part))
        if len(groups) > MAX:
            raise SystemExit(f"{cc}: 지방 그룹이 {len(groups)}개로 20개를 넘는다")
        for gname, gen, part in groups:
            stats["groups"] += 1
            auto = cc not in REGIONS
            W(f"{pad}  + {cname} {gname} | {c['name']} - {gen} | "
              f"{cname}의 {gname} 지방{' (위치로 자동 구분)' if auto else ''} @region")
            for it in sort_items(part):
                card(it, pad + "    ")

    W("+ 세계 | World | 지구의 모든 대륙과 나라 @globe")
    stats["groups"] += 1
    for cont in ["아시아", "유럽", "아프리카", "북아메리카", "남아메리카", "오세아니아"]:
        subs = by_cont[cont]
        n = sum(len(v) for v in subs.values())
        W(f"  + {cont} | {CONT_EN[cont]} | 6대주의 하나, 나라 {n}개 @globe")
        stats["groups"] += 1
        if n <= MAX:
            for sub in subs:
                for cc in sorted(subs[sub], key=lambda x: COUNTRY_KO.get(x) or ko_of(countries[x]) or x):
                    country_block(cc, 2)
            continue
        for sub, ccs in subs.items():
            W(f"    + {SUB_KO[sub]} | {sub} | 유엔 지리 구분의 소지역, 나라 {len(ccs)}개 @globe")
            stats["groups"] += 1
            if len(ccs) > MAX:
                raise SystemExit(f"{sub}: 나라가 20개를 넘는다")
            for cc in sorted(ccs, key=lambda x: COUNTRY_KO.get(x) or ko_of(countries[x]) or x):
                country_block(cc, 3)

    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"world.txt: 나라 {stats['countries']}개, 행정구역 {stats['subs']}개, 도시 {stats['cities']}개, 그룹 약 {stats['groups']}개")
    if stats["noko"]:
        print(f"한국어 이름이 없어 영문명을 쓴 행정구역 {len(stats['noko'])}개:", ", ".join(stats["noko"][:60]))


if __name__ == "__main__":
    main()
