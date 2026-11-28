"""v0.12: 작은 계통 ‘동계 올림픽 종목’, ‘하계 올림픽 종목’ 원본(data-src/winter.txt, summer.txt)을 만든다.

    python3 tools/make_olympics.py

- 동계: 2026 밀라노·코르티나 대회 메달 종목 116개(8개 경기, 16개 세부 종목).
- 하계: 2024 파리 대회 메달 종목 329개(32개 경기). 2028 LA 대회는 아직 열리지 않아 종목이 바뀔 수 있으므로
  가장 최근에 열린 대회를 기준으로 했다.
- 카드 이름은 ‘세부 종목 + 성별 + 종목’ (예: 쇼트트랙 남자 1000m). 같은 이름(남자 단식 등)이 여러 경기에 있어 앞에 경기를 붙인다.
- 한 그룹은 20장 이하. 하계는 경기가 32개라 경기 성격으로 8묶음을 먼저 나눴다.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MW = [("남자", "Men's"), ("여자", "Women's")]


def both(items):
    """[(한, 영)] → 남자·여자 각각"""
    return [(f"{g} {k}", f"{ge} {e}") for g, ge in MW for k, e in items]


def mixed(*items):
    return [(f"혼성 {k}", f"Mixed {e}") for k, e in items]


# 노드: ("+", 이름, 영문, 설명, 그림, [자식...]) / ("-", 접두어, 영문 접두어, [(이름, 영문)], 그림)
def G(n, e, i, kind, *kids):
    return ("+", n, e, i, kind, list(kids))


def C(pre, epre, items, kind=None):
    return ("-", pre, epre, items, kind)


def write(path, head, root, games):
    out = [head.rstrip("\n"), ""]
    count = [0]

    def walk(node, depth, kind_up, full_name):
        ind = "  " * depth
        if node[0] == "+":
            _, n, e, i, kind, kids = node
            kind = kind or kind_up
            out.append(f"{ind}+ {n} | {e} | {i} @{kind}")
            for k in kids:
                walk(k, depth + 1, kind, n)
        else:
            _, pre, epre, items, kind = node
            kind = kind or kind_up
            for k, e in items:
                count[0] += 1
                out.append(f"{ind}- {pre} {k} | {epre} {e} | {games} {full_name} 메달 종목 @{kind}")

    walk(root, 0, None, "")
    path.write_text("\n".join(out) + "\n", encoding="utf-8")
    return count[0]


# ---------------------------------------------------------------- 동계 2026
def winter():
    W5 = lambda pre, epre: [("개인", "Individual"), ("스프린트", "Sprint"), ("추적", "Pursuit"), ("매스스타트", "Mass Start"), ("계주", "Relay")]
    root = G("동계 올림픽", "Winter Olympics", "2026 밀라노·코르티나 동계 올림픽의 메달 종목 116개", "w_snow",
             G("바이애슬론", "Biathlon", "크로스컨트리 스키와 사격을 겨루는 경기", "w_snow",
               C("바이애슬론", "Biathlon", both(W5(0, 0)) + mixed(("계주", "Relay")))),
             G("봅슬레이·스켈레톤", "Bobsleigh and Skeleton", "얼음 트랙을 썰매로 내려오는 경기(국제봅슬레이스켈레톤연맹)", "w_sled",
               G("봅슬레이", "Bobsleigh", "여럿이 타는 썰매", "w_sled",
                 C("봅슬레이", "Bobsleigh", [("남자 2인승", "Two-man"), ("남자 4인승", "Four-man"), ("여자 2인승", "Two-woman"), ("여자 모노봅", "Women's Monobob")])),
               G("스켈레톤", "Skeleton", "엎드려 머리부터 내려오는 썰매", "w_sled",
                 C("스켈레톤", "Skeleton", [("남자", "Men's"), ("여자", "Women's"), ("혼성 단체", "Mixed Team")]))),
             G("컬링", "Curling", "얼음 위로 스톤을 밀어 표적에 넣는 경기", "w_ice",
               C("컬링", "Curling", [("남자", "Men's"), ("여자", "Women's"), ("믹스더블", "Mixed Doubles")])),
             G("아이스하키", "Ice Hockey", "스틱으로 퍽을 다루는 얼음 위 단체 경기", "w_ice",
               C("아이스하키", "Ice Hockey", [("남자", "Men's"), ("여자", "Women's")])),
             G("루지", "Luge", "누워서 발부터 내려오는 썰매", "w_sled",
               C("루지", "Luge", [("남자 싱글", "Men's Singles"), ("여자 싱글", "Women's Singles"), ("남자 더블", "Men's Doubles"), ("여자 더블", "Women's Doubles"), ("팀 계주", "Team Relay")])),
             G("스케이팅", "Skating", "스케이트를 신고 얼음 위에서 겨루는 경기", "w_ice",
               G("피겨 스케이팅", "Figure Skating", "음악에 맞춰 기술과 표현을 겨룬다", "w_ice",
                 C("피겨", "Figure Skating", [("남자 싱글", "Men's Singles"), ("여자 싱글", "Women's Singles"), ("페어", "Pairs"), ("아이스댄스", "Ice Dance"), ("단체전", "Team Event")])),
               G("쇼트트랙", "Short Track Speed Skating", "111.12m 짧은 트랙에서 여럿이 함께 달린다", "w_ice",
                 C("쇼트트랙", "Short Track", both([("500m", "500m"), ("1000m", "1000m"), ("1500m", "1500m")]) +
                   [("남자 5000m 계주", "Men's 5000m Relay"), ("여자 3000m 계주", "Women's 3000m Relay")] + mixed(("2000m 계주", "2000m Relay")))),
               G("스피드 스케이팅", "Speed Skating", "400m 트랙에서 기록을 겨룬다", "w_ice",
                 C("스피드", "Speed Skating",
                   [(f"남자 {x}", f"Men's {x}") for x in ("500m", "1000m", "1500m", "5000m", "10000m")] + [("남자 매스스타트", "Men's Mass Start"), ("남자 팀추월", "Men's Team Pursuit")] +
                   [(f"여자 {x}", f"Women's {x}") for x in ("500m", "1000m", "1500m", "3000m", "5000m")] + [("여자 매스스타트", "Women's Mass Start"), ("여자 팀추월", "Women's Team Pursuit")]))),
             G("스키", "Skiing", "눈 위에서 스키·스노보드로 겨루는 경기(국제스키스노보드연맹)", "w_snow",
               G("알파인 스키", "Alpine Skiing", "기문을 지나며 산을 내려온다", "w_snow",
                 C("알파인", "Alpine", both([("활강", "Downhill"), ("슈퍼대회전", "Super-G"), ("대회전", "Giant Slalom"), ("회전", "Slalom"), ("팀 복합", "Team Combined")]))),
               G("크로스컨트리 스키", "Cross-country Skiing", "눈 덮인 들판을 오래 달린다", "w_snow",
                 C("크로스컨트리", "Cross-country", both([("스프린트", "Sprint"), ("팀 스프린트", "Team Sprint"), ("10km", "10km"), ("20km 스키애슬론", "20km Skiathlon"), ("50km 매스스타트", "50km Mass Start"), ("4×7.5km 계주", "4x7.5km Relay")]))),
               G("프리스타일 스키", "Freestyle Skiing", "공중 기술과 장애물 코스를 겨룬다", "w_snow",
                 C("프리스타일", "Freestyle", both([("모굴", "Moguls"), ("듀얼 모굴", "Dual Moguls"), ("에어리얼", "Aerials"), ("스키크로스", "Ski Cross"), ("하프파이프", "Halfpipe"), ("슬로프스타일", "Slopestyle"), ("빅에어", "Big Air")]) + mixed(("단체 에어리얼", "Team Aerials")))),
               G("노르딕 복합", "Nordic Combined", "스키점프와 크로스컨트리를 함께 겨룬다(남자만)", "w_snow",
                 C("노르딕 복합", "Nordic Combined", [("남자 개인 노멀힐", "Men's Individual Normal Hill"), ("남자 개인 라지힐", "Men's Individual Large Hill"), ("남자 팀 스프린트 라지힐", "Men's Team Sprint Large Hill")])),
               G("스키점프", "Ski Jumping", "도약대에서 날아 거리와 자세를 겨룬다", "w_snow",
                 C("스키점프", "Ski Jumping", both([("노멀힐", "Normal Hill"), ("라지힐", "Large Hill")]) + [("남자 슈퍼팀", "Men's Super Team")] + mixed(("단체", "Team")))),
               G("스노보드", "Snowboard", "보드 하나로 속도와 기술을 겨룬다", "w_snow",
                 C("스노보드", "Snowboard", both([("평행 대회전", "Parallel Giant Slalom"), ("스노보드크로스", "Snowboard Cross"), ("하프파이프", "Halfpipe"), ("슬로프스타일", "Slopestyle"), ("빅에어", "Big Air")]) + mixed(("단체 스노보드크로스", "Team Snowboard Cross"))))),
             G("산악스키", "Ski Mountaineering", "스키를 신고 산을 오르내리는 경기, 2026년 첫 정식 종목", "w_snow",
               C("산악스키", "Ski Mountaineering", both([("스프린트", "Sprint")]) + mixed(("계주", "Relay")))),
             )
    head = """# 무한뽑기 계통 원본: 동계 올림픽 종목 (v0.12, 작은 계통) — tools/make_olympics.py 가 만든다. 직접 고치지 말 것.
#
# 2026 밀라노·코르티나 동계 올림픽 메달 종목 116개 = 8개 경기(IOC 기준) → 16개 세부 종목 → 종목.
# 크로스컨트리 남녀 같은 거리, 노르딕 복합 팀 스프린트 등 2026 변경 사항은 알려진 자료로 적어 확인이 필요하다.

@id winter
@name 동계 올림픽
@en Winter Olympics
@order 6
@style space
@size small
@desc 2026 밀라노·코르티나 동계 올림픽의 메달 종목 116개. 경기 → 세부 종목 → 종목으로 나눴다.
@flavor 눈과 얼음 위에서 0.01초와 1점을 다툰다. 메달 하나마다 4년이 걸린다.
@book 한가운데 ‘동계 올림픽’에서 국제올림픽위원회가 정한 8개 경기(바이애슬론, 봅슬레이·스켈레톤, 컬링, 아이스하키, 루지, 스케이팅, 스키, 산악스키)로 갈라진다. 스케이팅·스키·봅슬레이는 그 아래 세부 종목으로 한 번 더 나뉜다. 카드 이름은 세부 종목, 성별, 종목 순서다.
"""
    n = write(ROOT / "data-src" / "winter.txt", head, root, "2026 밀라노·코르티나 동계 올림픽")
    assert n == 116, n
    return n


# ---------------------------------------------------------------- 하계 2024
def summer():
    track = [("100m", "100m"), ("200m", "200m"), ("400m", "400m"), ("800m", "800m"), ("1500m", "1500m"), ("5000m", "5000m"), ("10000m", "10000m")]
    field = [("마라톤", "Marathon"), ("20km 경보", "20km Race Walk"), ("높이뛰기", "High Jump"), ("장대높이뛰기", "Pole Vault"), ("멀리뛰기", "Long Jump"), ("세단뛰기", "Triple Jump"),
             ("포환던지기", "Shot Put"), ("원반던지기", "Discus Throw"), ("해머던지기", "Hammer Throw"), ("창던지기", "Javelin Throw")]
    relays = [("400m 허들", "400m Hurdles"), ("3000m 장애물", "3000m Steeplechase"), ("4×100m 계주", "4x100m Relay"), ("4×400m 계주", "4x400m Relay")]
    M = lambda xs: [(f"남자 {k}", f"Men's {e}") for k, e in xs]
    Wm = lambda xs: [(f"여자 {k}", f"Women's {e}") for k, e in xs]
    athletics = G("육상", "Athletics", "달리기·뛰기·던지기", "s_run",
                  G("육상 남자 트랙", "Athletics Men's Track", "남자 트랙 경기", None, C("육상", "Athletics", M(track + [("110m 허들", "110m Hurdles")] + relays))),
                  G("육상 남자 도로·필드", "Athletics Men's Road and Field", "남자 도로 경기·필드 경기·10종 경기", None, C("육상", "Athletics", M(field + [("10종 경기", "Decathlon")]))),
                  G("육상 여자 트랙", "Athletics Women's Track", "여자 트랙 경기", None, C("육상", "Athletics", Wm(track + [("100m 허들", "100m Hurdles")] + relays))),
                  G("육상 여자 도로·필드", "Athletics Women's Road and Field", "여자 도로 경기·필드 경기·7종 경기", None, C("육상", "Athletics", Wm(field + [("7종 경기", "Heptathlon")]))),
                  C("육상", "Athletics", mixed(("4×400m 계주", "4x400m Relay"), ("경보 마라톤 계주", "Marathon Race Walk Relay"))))
    sw = lambda pre, epre, dists: both([(f"{d}m", f"{d}m") for d in dists])
    swim = G("수영", "Aquatics", "경영·다이빙·아티스틱 스위밍·수구·마라톤 수영", "s_water",
             G("경영", "Swimming", "영법과 거리별 기록 경기", None,
               G("경영 자유형", "Freestyle", "자유형과 계영", None, C("경영", "Swimming", both([(f"자유형 {d}m", f"{d}m Freestyle") for d in (50, 100, 200, 400, 800, 1500)] + [("4×100m 계영", "4x100m Freestyle Relay"), ("4×200m 계영", "4x200m Freestyle Relay")]))),
               G("경영 배영", "Backstroke", "배영", None, C("경영", "Swimming", both([("배영 100m", "100m Backstroke"), ("배영 200m", "200m Backstroke")]))),
               G("경영 평영", "Breaststroke", "평영", None, C("경영", "Swimming", both([("평영 100m", "100m Breaststroke"), ("평영 200m", "200m Breaststroke")]))),
               G("경영 접영", "Butterfly", "접영", None, C("경영", "Swimming", both([("접영 100m", "100m Butterfly"), ("접영 200m", "200m Butterfly")]))),
               G("경영 개인혼영", "Individual Medley", "네 영법을 혼자 잇는다", None, C("경영", "Swimming", both([("개인혼영 200m", "200m Individual Medley"), ("개인혼영 400m", "400m Individual Medley")]))),
               G("경영 혼계영", "Medley Relay", "네 영법을 넷이 잇는다", None, C("경영", "Swimming", both([("4×100m 혼계영", "4x100m Medley Relay")]) + mixed(("4×100m 혼계영", "4x100m Medley Relay"))))),
             G("다이빙", "Diving", "공중 동작과 입수를 겨룬다", None, C("다이빙", "Diving", both([("3m 스프링보드", "3m Springboard"), ("10m 플랫폼", "10m Platform"), ("싱크로 3m 스프링보드", "Synchronised 3m Springboard"), ("싱크로 10m 플랫폼", "Synchronised 10m Platform")]))),
             C("아티스틱 스위밍", "Artistic Swimming", [("팀", "Team"), ("듀엣", "Duet")]),
             C("수구", "Water Polo", [("남자", "Men's"), ("여자", "Women's")]),
             C("마라톤 수영", "Marathon Swimming", both([("10km", "10km")])))
    sports1 = G("육상·수영과 복합 경기", "Athletics, Aquatics and Multi-sport", "기록을 다투는 기본 종목과 여러 종목을 잇는 경기", "s_run",
                athletics, swim,
                G("트라이애슬론", "Triathlon", "수영·사이클·달리기", "s_run", C("트라이애슬론", "Triathlon", [("남자", "Men's"), ("여자", "Women's"), ("혼성 계주", "Mixed Relay")])),
                G("근대5종", "Modern Pentathlon", "펜싱·수영·승마·사격·달리기", "s_run", C("근대5종", "Modern Pentathlon", [("남자", "Men's"), ("여자", "Women's")])))
    cyc_track = both([("스프린트", "Sprint"), ("팀 스프린트", "Team Sprint"), ("경륜", "Keirin"), ("단체 추발", "Team Pursuit"), ("옴니엄", "Omnium"), ("매디슨", "Madison")])
    sports2 = G("자전거와 물 위 경기", "Cycling and Water Sports", "자전거, 노와 돛으로 겨루는 경기", "s_wheel",
                G("사이클", "Cycling", "도로·트랙·BMX·산악자전거", "s_wheel",
                  G("트랙 사이클", "Track Cycling", "경기장 트랙의 사이클", None, C("트랙 사이클", "Track Cycling", cyc_track)),
                  C("도로 사이클", "Road Cycling", both([("개인도로", "Road Race"), ("개인독주", "Time Trial")])),
                  C("BMX", "BMX", both([("레이싱", "Racing"), ("프리스타일", "Freestyle")])),
                  C("산악자전거", "Mountain Bike", both([("크로스컨트리", "Cross-country")]))),
                G("조정", "Rowing", "노를 저어 기록을 겨룬다", "s_water",
                  C("조정", "Rowing", both([("싱글스컬", "Single Sculls"), ("더블스컬", "Double Sculls"), ("쿼드러플스컬", "Quadruple Sculls"), ("무타 페어", "Pair"), ("무타 포", "Four"), ("에이트", "Eight"), ("경량급 더블스컬", "Lightweight Double Sculls")]))),
                G("카누", "Canoeing", "카누·카약의 슬라럼과 스프린트", "s_water",
                  C("카누 슬라럼", "Canoe Slalom", both([("C-1", "C-1"), ("K-1", "K-1"), ("카약 크로스", "Kayak Cross")])),
                  C("카누 스프린트", "Canoe Sprint", [("남자 C-1 1000m", "Men's C-1 1000m"), ("남자 C-2 500m", "Men's C-2 500m"), ("남자 K-1 1000m", "Men's K-1 1000m"), ("남자 K-2 500m", "Men's K-2 500m"), ("남자 K-4 500m", "Men's K-4 500m"),
                                                    ("여자 C-1 200m", "Women's C-1 200m"), ("여자 C-2 500m", "Women's C-2 500m"), ("여자 K-1 500m", "Women's K-1 500m"), ("여자 K-2 500m", "Women's K-2 500m"), ("여자 K-4 500m", "Women's K-4 500m")])),
                G("요트", "Sailing", "바람과 돛으로 겨루는 경기", "s_water",
                  C("요트", "Sailing", both([("윈드서핑 iQFOiL", "iQFOiL"), ("카이트 포뮬러 카이트", "Formula Kite")]) +
                    [("남자 ILCA 7", "Men's ILCA 7"), ("여자 ILCA 6", "Women's ILCA 6"), ("남자 49er", "Men's 49er"), ("여자 49erFX", "Women's 49erFX"), ("혼성 470", "Mixed 470"), ("혼성 나크라 17", "Mixed Nacra 17")])))
    kg = lambda pre, epre, sex, sexe, ws: [(f"{sex} {w}kg", f"{sexe} {w}kg") for w in ws]
    sports3 = G("투기", "Combat Sports", "상대와 직접 맞서는 경기", "s_fight",
                G("복싱", "Boxing", "체급별 주먹 경기", None, C("복싱", "Boxing", kg(0, 0, "남자", "Men's", ["51", "57", "63.5", "71", "80", "92", "+92"]) + kg(0, 0, "여자", "Women's", ["50", "54", "57", "60", "66", "75"]))),
                G("레슬링", "Wrestling", "자유형과 그레코로만형", None,
                  C("레슬링 자유형", "Wrestling Freestyle", kg(0, 0, "남자", "Men's", ["57", "65", "74", "86", "97", "125"]) + kg(0, 0, "여자", "Women's", ["50", "53", "57", "62", "68", "76"])),
                  C("레슬링 그레코로만형", "Wrestling Greco-Roman", kg(0, 0, "남자", "Men's", ["60", "67", "77", "87", "97", "130"]))),
                G("유도", "Judo", "메치고 누르는 무도", None, C("유도", "Judo", kg(0, 0, "남자", "Men's", ["-60", "-66", "-73", "-81", "-90", "-100", "+100"]) + kg(0, 0, "여자", "Women's", ["-48", "-52", "-57", "-63", "-70", "-78", "+78"]) + mixed(("단체", "Team")))),
                G("태권도", "Taekwondo", "발차기 중심의 한국 무도", None, C("태권도", "Taekwondo", kg(0, 0, "남자", "Men's", ["-58", "-68", "-80", "+80"]) + kg(0, 0, "여자", "Women's", ["-49", "-57", "-67", "+67"]))),
                G("펜싱", "Fencing", "칼로 찌르고 베는 경기", None, C("펜싱", "Fencing", both([(f"{w} {t}", f"{we} {te}") for w, we in (("에페", "Épée"), ("플뢰레", "Foil"), ("사브르", "Sabre")) for t, te in (("개인", "Individual"), ("단체", "Team"))]))))
    MWo = [("남자", "Men's"), ("여자", "Women's")]
    sports4 = G("구기", "Ball Sports", "공을 다루는 단체·개인 경기", "s_ball",
                G("축구", "Football", "", None, C("축구", "Football", MWo)),
                G("농구", "Basketball", "농구와 3×3 농구", None, C("농구", "Basketball", MWo), C("3×3 농구", "3x3 Basketball", MWo)),
                G("배구", "Volleyball", "실내 배구와 비치발리볼", None, C("배구", "Volleyball", MWo), C("비치발리볼", "Beach Volleyball", MWo)),
                G("핸드볼", "Handball", "", None, C("핸드볼", "Handball", MWo)),
                G("하키", "Hockey", "필드하키", None, C("하키", "Hockey", MWo)),
                G("럭비", "Rugby Sevens", "7인제 럭비", None, C("럭비 7인제", "Rugby Sevens", MWo)),
                G("골프", "Golf", "", None, C("골프", "Golf", [("남자 개인", "Men's Individual"), ("여자 개인", "Women's Individual")])))
    sports5 = G("라켓 경기", "Racket Sports", "라켓으로 공·셔틀콕을 치는 경기", "s_ball",
                G("테니스", "Tennis", "", None, C("테니스", "Tennis", both([("단식", "Singles"), ("복식", "Doubles")]) + [("혼합 복식", "Mixed Doubles")])),
                G("탁구", "Table Tennis", "", None, C("탁구", "Table Tennis", both([("단식", "Singles"), ("단체", "Team")]) + [("혼합 복식", "Mixed Doubles")])),
                G("배드민턴", "Badminton", "", None, C("배드민턴", "Badminton", both([("단식", "Singles"), ("복식", "Doubles")]) + [("혼합 복식", "Mixed Doubles")])))
    sports6 = G("표적·역도", "Target Sports and Weightlifting", "과녁을 맞히거나 무게를 드는 경기", "s_target",
                G("양궁", "Archery", "", None, C("양궁", "Archery", both([("개인", "Individual"), ("단체", "Team")]) + mixed(("단체", "Team")))),
                G("사격", "Shooting", "소총·권총·산탄총", None, C("사격", "Shooting", both([("10m 공기소총", "10m Air Rifle"), ("50m 소총 3자세", "50m Rifle 3 Positions"), ("10m 공기권총", "10m Air Pistol"), ("트랩", "Trap"), ("스키트", "Skeet")]) +
                                                              [("남자 25m 속사권총", "Men's 25m Rapid Fire Pistol"), ("여자 25m 권총", "Women's 25m Pistol")] + mixed(("10m 공기소총 단체", "10m Air Rifle Team"), ("10m 공기권총 단체", "10m Air Pistol Team"), ("스키트 단체", "Skeet Team")))),
                G("역도", "Weightlifting", "", None, C("역도", "Weightlifting", kg(0, 0, "남자", "Men's", ["61", "73", "89", "102", "+102"]) + kg(0, 0, "여자", "Women's", ["49", "59", "71", "81", "+81"]))))
    sports7 = G("체조·승마", "Gymnastics and Equestrian", "몸과 말의 기술을 겨루는 채점 경기", "s_gym",
                G("체조", "Gymnastics", "기계체조·리듬체조·트램펄린", None,
                  G("기계체조 남자", "Artistic Gymnastics Men", "남자 기계체조", None, C("기계체조", "Artistic Gymnastics", [(f"남자 {k}", f"Men's {e}") for k, e in (("단체", "Team"), ("개인종합", "All-around"), ("마루", "Floor"), ("안마", "Pommel Horse"), ("링", "Rings"), ("도마", "Vault"), ("평행봉", "Parallel Bars"), ("철봉", "Horizontal Bar"))])),
                  G("기계체조 여자", "Artistic Gymnastics Women", "여자 기계체조", None, C("기계체조", "Artistic Gymnastics", [(f"여자 {k}", f"Women's {e}") for k, e in (("단체", "Team"), ("개인종합", "All-around"), ("도마", "Vault"), ("이단 평행봉", "Uneven Bars"), ("평균대", "Balance Beam"), ("마루", "Floor"))])),
                  C("리듬체조", "Rhythmic Gymnastics", [("개인종합", "Individual All-around"), ("단체종합", "Group All-around")]),
                  C("트램펄린", "Trampoline", MWo)),
                G("승마", "Equestrian", "말과 함께하는 경기", None, C("승마", "Equestrian", [(f"{k} {t}", f"{e} {te}") for k, e in (("마장마술", "Dressage"), ("종합마술", "Eventing"), ("장애물", "Jumping")) for t, te in (("개인", "Individual"), ("단체", "Team"))])))
    sports8 = G("어반·자연 스포츠", "Urban and Nature Sports", "도쿄 2020·파리 2024에 새로 들어온 젊은 종목", "s_gym",
                G("스케이트보드", "Skateboarding", "", "s_wheel", C("스케이트보드", "Skateboarding", both([("파크", "Park"), ("스트리트", "Street")]))),
                G("스포츠클라이밍", "Sport Climbing", "", None, C("스포츠클라이밍", "Sport Climbing", both([("볼더링·리드", "Boulder and Lead"), ("스피드", "Speed")]))),
                G("서핑", "Surfing", "", "s_water", C("서핑", "Surfing", MWo)),
                G("브레이킹", "Breaking", "", None, C("브레이킹", "Breaking", [("비보이", "B-Boys"), ("비걸", "B-Girls")])))
    root = G("하계 올림픽", "Summer Olympics", "2024 파리 하계 올림픽의 메달 종목 329개", "s_run",
             sports1, sports2, sports3, sports4, sports5, sports6, sports7, sports8)
    head = """# 무한뽑기 계통 원본: 하계 올림픽 종목 (v0.12, 작은 계통) — tools/make_olympics.py 가 만든다. 직접 고치지 말 것.
#
# 2024 파리 하계 올림픽 메달 종목 329개 = 32개 경기. 경기가 많아 성격으로 8묶음을 먼저 나눴다(이 묶음은 IOC 구분이 아니다).
# 2028 LA 대회(351개 이상 예정)는 아직 열리지 않아 종목이 바뀔 수 있으므로 넣지 않았다.

@id summer
@name 하계 올림픽
@en Summer Olympics
@order 7
@style space
@size small
@desc 2024 파리 하계 올림픽의 메달 종목 329개. 경기 성격 → 경기 → (세부 종목) → 종목으로 나눴다.
@flavor 더 빨리, 더 높이, 더 힘차게 — 함께.
@book 한가운데 ‘하계 올림픽’에서 8묶음(육상·수영과 복합 경기, 자전거와 물 위 경기, 투기, 구기, 라켓 경기, 표적·역도, 체조·승마, 어반·자연 스포츠)으로 갈라지고, 그 아래에 32개 경기가 달린다. 육상·경영·사이클·체조처럼 종목이 많은 경기는 한 번 더 나눴다. 카드 이름은 경기(세부 종목), 성별, 종목 순서다.
"""
    n = write(ROOT / "data-src" / "summer.txt", head, root, "2024 파리 하계 올림픽")
    assert n == 329, n
    return n


if __name__ == "__main__":
    print("동계", winter(), "하계", summer())
