"""v0.6: 우주·세계 지리·공룡 계통의 임시 32×32 그림.

sprites.py 와 같은 방식으로 128×128에 도형으로 그린 뒤 32×32로 줄인다.
이름의 해시로 색·모양을 조금씩 바꿔 같은 종류도 카드마다 다르게 보이게 한다.
"""
import math

S = 128


def E(d, cx, cy, rx, ry, fill):
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=fill)


def P(d, pts, fill):
    d.polygon(pts, fill=fill)


def L(d, pts, fill, w):
    d.line(pts, fill=fill, width=w, joint="curve")


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


SPACE_BG = (22, 26, 48)


def space_bg(d, r, stars=14):
    d.rectangle((0, 0, S, S), fill=SPACE_BG)
    for _ in range(stars):
        x, y = r.uniform(4, S - 4), r.uniform(4, S - 4)
        v = r.randint(140, 230)
        E(d, x, y, 1.6, 1.6, (v, v, v + 20 if v < 235 else 255))


def glow(d, cx, cy, rad, col, steps=5):
    for k in range(steps, 0, -1):
        t = k / steps
        E(d, cx, cy, rad * (0.6 + 0.6 * t), rad * (0.6 + 0.6 * t), mix(SPACE_BG, col, 0.35 * (1 - t) + 0.1))
    E(d, cx, cy, rad * 0.6, rad * 0.6, col)


STAR_COL = {"star_blue": (150, 185, 255), "star_white": (240, 244, 255), "star_yellow": (255, 230, 140),
            "star_orange": (255, 176, 92), "star_red": (240, 96, 70), "star": (255, 240, 200)}


def draw_star(kind):
    def f(d, r, name):
        space_bg(d, r)
        col = STAR_COL.get(kind, (255, 240, 200))
        rad = {"star_red": 16, "star_orange": 20}.get(kind, 22) + r.uniform(-3, 3)
        glow(d, 64, 64, rad * 1.6, col)
        # 십자 빛살
        L(d, [(64 - rad * 2.2, 64), (64 + rad * 2.2, 64)], mix(col, (255, 255, 255), 0.4), 3)
        L(d, [(64, 64 - rad * 2.2), (64, 64 + rad * 2.2)], mix(col, (255, 255, 255), 0.4), 3)
    return f


def draw_sun(d, r, name):
    d.rectangle((0, 0, S, S), fill=SPACE_BG)
    glow(d, 64, 64, 46, (255, 210, 90))
    for k in range(5):
        E(d, 64 + r.uniform(-22, 22), 64 + r.uniform(-22, 22), 4, 3, (236, 160, 40))


PLANET_LOOK = {
    "mercury": ((160, 150, 140), None), "venus": ((230, 200, 140), None), "earth": ((60, 120, 210), (70, 160, 80)),
    "mars": ((200, 90, 50), None), "jupiter": ((210, 170, 120), "bands"), "saturn": ((230, 200, 140), "ring"),
    "uranus": ((150, 220, 230), None), "neptune": ((70, 110, 230), None),
}


def draw_planet(d, r, name):
    space_bg(d, r, 10)
    low = name.lower()
    base, extra = None, None
    for k, v in PLANET_LOOK.items():
        if k in low:
            base, extra = v
    if base is None:
        base = (r.randint(90, 230), r.randint(90, 210), r.randint(90, 230))
        extra = r.choice([None, "bands", "ring"])
    rad = 34
    if extra == "ring":
        d.ellipse((64 - 58, 64 - 14, 64 + 58, 64 + 14), outline=(220, 210, 180), width=6)
    E(d, 64, 64, rad, rad, base)
    if extra == "bands":
        for k in range(-2, 3):
            y = 64 + k * 11
            half = math.sqrt(max(0, rad * rad - (y - 64) ** 2))
            L(d, [(64 - half + 2, y), (64 + half - 2, y)], shade(base, 0.8), 5)
    elif isinstance(extra, tuple):
        for _ in range(4):
            E(d, 64 + r.uniform(-16, 16), 64 + r.uniform(-16, 16), r.uniform(6, 12), r.uniform(5, 9), extra)
    if extra == "ring":
        d.arc((64 - 58, 64 - 14, 64 + 58, 64 + 14), 0, 180, fill=(220, 210, 180), width=6)
    E(d, 64 + 14, 64 + 10, 4, 4, shade(base, 0.92))


def draw_moon(d, r, name):
    space_bg(d, r, 10)
    g = r.randint(130, 210)
    base = (g, g - r.randint(0, 20), g - r.randint(0, 30))
    rad = r.uniform(26, 36)
    E(d, 64, 64, rad, rad, base)
    for _ in range(6):
        E(d, 64 + r.uniform(-rad * 0.6, rad * 0.6), 64 + r.uniform(-rad * 0.6, rad * 0.6), r.uniform(3, 7), r.uniform(3, 7),
          shade(base, 0.78))


def draw_ring(d, r, name):
    space_bg(d, r, 8)
    col = (r.randint(180, 230), r.randint(170, 210), r.randint(140, 190))
    for k in range(4):
        d.ellipse((10 + k * 8, 44 + k * 4, S - 10 - k * 8, S - 44 - k * 4), outline=shade(col, 1 - k * 0.12), width=4)


def draw_asteroid(d, r, name):
    space_bg(d, r, 10)
    g = r.randint(110, 170)
    base = (g, g - 10, g - 25)
    pts = []
    n = 11
    for k in range(n):
        a = k / n * 6.283
        rr = r.uniform(24, 38)
        pts.append((64 + math.cos(a) * rr * 1.15, 64 + math.sin(a) * rr * 0.85))
    P(d, pts, base)
    for _ in range(5):
        E(d, 64 + r.uniform(-20, 20), 64 + r.uniform(-14, 14), r.uniform(3, 6), r.uniform(2, 5), shade(base, 0.75))


def draw_comet(d, r, name):
    space_bg(d, r, 10)
    a = r.uniform(0.5, 1.0)
    hx, hy = 40, 88
    for k in range(10):
        t = k / 10
        E(d, hx + math.cos(-a) * 80 * t, hy + math.sin(-a) * 80 * t, 6 + 14 * t, 6 + 14 * t,
          mix((180, 220, 255), SPACE_BG, t * 0.9))
    E(d, hx, hy, 9, 9, (240, 250, 255))


def draw_dwarf(d, r, name):
    space_bg(d, r, 10)
    base = (r.randint(170, 220), r.randint(140, 190), r.randint(120, 170))
    E(d, 64, 64, 28, 28, base)
    E(d, 56, 60, 12, 10, mix(base, (255, 245, 230), 0.5))


def draw_giant(d, r, name):
    space_bg(d, r, 8)
    glow(d, 64, 64, 40, (255, 150, 80))


def draw_supergiant(d, r, name):
    space_bg(d, r, 6)
    low = name.lower()
    col = (140, 180, 255) if any(w in low for w in ("rigel", "deneb", "alnitak", "alnilam", "mintaka", "saiph", "aludra",
                                                    "pistol", "eta car", "p cyg", "aspidiske", "polaris")) else (255, 110, 70)
    glow(d, 64, 64, 50, col, 6)


def draw_whitedwarf(d, r, name):
    space_bg(d, r)
    glow(d, 64, 64, 12, (235, 245, 255))


def draw_browndwarf(d, r, name):
    space_bg(d, r, 10)
    base = (r.randint(120, 160), r.randint(60, 90), r.randint(50, 80))
    E(d, 64, 64, 26, 26, base)
    for k in range(-1, 2):
        L(d, [(44, 64 + k * 10), (84, 64 + k * 10)], shade(base, 1.2), 4)


def draw_neutron(d, r, name):
    space_bg(d, r)
    a = r.uniform(-0.6, 0.6)
    for s in (1, -1):
        P(d, [(64, 64), (64 + s * 70 * math.cos(a - 0.15 + 1.57), 64 + s * 70 * math.sin(a - 0.15 + 1.57)),
              (64 + s * 70 * math.cos(a + 0.15 + 1.57), 64 + s * 70 * math.sin(a + 0.15 + 1.57))], (120, 170, 255))
    glow(d, 64, 64, 10, (220, 235, 255))


def draw_blackhole(d, r, name):
    space_bg(d, r)
    d.ellipse((10, 46, S - 10, S - 46), fill=(255, 160, 60))
    d.ellipse((24, 52, S - 24, S - 52), fill=(255, 220, 140))
    E(d, 64, 64, 22, 22, (0, 0, 0))
    d.arc((40, 40, 88, 88), 180, 360, fill=(255, 180, 80), width=5)


def draw_cluster(d, r, name):
    space_bg(d, r, 6)
    for _ in range(14):
        x, y = 64 + r.gauss(0, 22), 64 + r.gauss(0, 22)
        E(d, x, y, r.uniform(2.5, 5), r.uniform(2.5, 5), r.choice([(170, 200, 255), (230, 236, 255), (255, 240, 200)]))


def draw_globular(d, r, name):
    space_bg(d, r, 4)
    glow(d, 64, 64, 24, (255, 236, 190))
    for _ in range(60):
        rr = abs(r.gauss(0, 18))
        a = r.uniform(0, 6.283)
        E(d, 64 + rr * math.cos(a), 64 + rr * math.sin(a), 1.8, 1.8, (255, 240, 210))


def draw_nebula(d, r, name):
    space_bg(d, r, 8)
    cols = [(230, 90, 120), (240, 140, 90), (110, 140, 240), (150, 90, 200), (90, 200, 190)]
    c1, c2 = r.sample(cols, 2)
    for _ in range(9):
        E(d, 64 + r.gauss(0, 20), 64 + r.gauss(0, 18), r.uniform(14, 28), r.uniform(10, 22), mix(SPACE_BG, r.choice([c1, c2]), 0.7))
    for _ in range(4):
        E(d, 64 + r.gauss(0, 18), 64 + r.gauss(0, 16), 2.5, 2.5, (255, 255, 255))


def draw_pnebula(d, r, name):
    space_bg(d, r, 6)
    c = r.choice([(110, 200, 220), (120, 220, 160), (230, 120, 150), (150, 140, 240)])
    E(d, 64, 64, 40, 32, mix(SPACE_BG, c, 0.55))
    E(d, 64, 64, 30, 24, mix(SPACE_BG, (255, 170, 120), 0.6))
    E(d, 64, 64, 20, 16, mix(SPACE_BG, c, 0.35))
    E(d, 64, 64, 3, 3, (255, 255, 255))


def draw_darknebula(d, r, name):
    d.rectangle((0, 0, S, S), fill=(70, 60, 90))
    for _ in range(40):
        E(d, r.uniform(0, S), r.uniform(0, S), 1.5, 1.5, (230, 220, 240))
    pts = []
    for k in range(12):
        a = k / 12 * 6.283
        rr = r.uniform(22, 44)
        pts.append((64 + math.cos(a) * rr, 64 + math.sin(a) * rr))
    P(d, pts, (16, 12, 20))


def draw_snr(d, r, name):
    space_bg(d, r, 6)
    for k in range(18):
        a = k / 18 * 6.283 + r.uniform(-0.1, 0.1)
        rr = r.uniform(30, 44)
        L(d, [(64 + math.cos(a) * rr * 0.6, 64 + math.sin(a) * rr * 0.6), (64 + math.cos(a) * rr, 64 + math.sin(a) * rr)],
          r.choice([(240, 120, 90), (110, 200, 240), (250, 200, 120)]), 4)
    E(d, 64, 64, 4, 4, (220, 235, 255))


def draw_exoplanet(d, r, name):
    space_bg(d, r, 8)
    glow(d, 24, 26, 14, r.choice([(255, 220, 140), (255, 150, 90), (240, 100, 70)]))
    base = (r.randint(60, 230), r.randint(70, 210), r.randint(80, 230))
    E(d, 72, 74, 30, 30, base)
    d.pieslice((42, 44, 102, 104), 20, 200, fill=shade(base, 0.6))


def spiral(d, r, cx, cy, size, col, arms=2, tilt=1.0):
    for arm in range(arms):
        off = arm * 6.283 / arms
        pts = []
        for k in range(30):
            t = k / 30
            a = off + t * 5.5
            rr = size * t
            pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr * tilt))
        L(d, pts, col, 6)


def draw_galaxy(d, r, name):
    space_bg(d, r, 10)
    tilt = r.uniform(0.45, 1.0)
    col = r.choice([(170, 190, 255), (200, 210, 255), (230, 220, 255)])
    spiral(d, r, 64, 64, 50, col, 2, tilt)
    glow(d, 64, 64, 12, (255, 240, 200))


def draw_elliptical(d, r, name):
    space_bg(d, r, 10)
    for k in range(6, 0, -1):
        E(d, 64, 64, 8 * k * 1.2, 8 * k * r.uniform(0.7, 0.9), mix(SPACE_BG, (255, 225, 180), 1 - k / 7))


def draw_irregular(d, r, name):
    space_bg(d, r, 10)
    for _ in range(10):
        E(d, 64 + r.gauss(0, 18), 64 + r.gauss(0, 14), r.uniform(6, 14), r.uniform(5, 11),
          mix(SPACE_BG, r.choice([(170, 200, 255), (255, 200, 220), (220, 220, 255)]), 0.7))


def draw_dwarfgalaxy(d, r, name):
    space_bg(d, r, 10)
    for _ in range(40):
        rr = abs(r.gauss(0, 16))
        a = r.uniform(0, 6.283)
        E(d, 64 + rr * math.cos(a), 64 + rr * math.sin(a) * 0.8, 1.8, 1.8, (230, 225, 210))


def draw_gcluster(d, r, name):
    space_bg(d, r, 6)
    for _ in range(9):
        x, y = 64 + r.gauss(0, 26), 64 + r.gauss(0, 24)
        if r.random() < 0.5:
            E(d, x, y, r.uniform(4, 8), r.uniform(3, 5), (255, 225, 180))
        else:
            spiral(d, r, x, y, 9, (190, 205, 255), 2, 0.7)
    d.arc((20, 20, 108, 108), 200, 320, fill=(150, 190, 255), width=3)


def draw_quasar(d, r, name):
    space_bg(d, r)
    a = r.uniform(-0.8, 0.8)
    for s in (1, -1):
        L(d, [(64, 64), (64 + s * 62 * math.cos(a), 64 + s * 62 * math.sin(a))], (150, 190, 255), 6)
    d.ellipse((30, 54, 98, 74), fill=(255, 170, 90))
    glow(d, 64, 64, 12, (255, 255, 240))


def draw_cosmos(d, r, name):
    for y in range(0, S, 4):
        for x in range(0, S, 4):
            v = r.random()
            col = mix((60, 90, 200), (240, 150, 80), v) if v > 0.55 or v < 0.2 else mix((80, 120, 220), (230, 200, 120), v)
            d.rectangle((x, y, x + 4, y + 4), fill=col)


# ---------------------------------------------------------------- 세계 지리
SEA = (196, 224, 244)


def blob(d, r, cx, cy, rad, col, n=14, jag=0.35):
    pts = []
    for k in range(n):
        a = k / n * 6.283
        rr = rad * r.uniform(1 - jag, 1 + jag * 0.5)
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    P(d, pts, col)
    return pts


def land_col(r):
    return r.choice([(140, 196, 120), (186, 206, 120), (214, 196, 140), (160, 200, 150), (200, 180, 130), (170, 210, 170)])


def draw_globe(d, r, name):
    d.rectangle((0, 0, S, S), fill=(250, 250, 247))
    E(d, 64, 64, 54, 54, (110, 170, 230))
    for _ in range(4):
        blob(d, r, 64 + r.uniform(-30, 30), 64 + r.uniform(-30, 30), r.uniform(12, 22), (120, 190, 110), 10, 0.4)
    d.ellipse((10, 10, S - 10, S - 10), outline=(70, 120, 190), width=4)
    d.arc((40, 10, 88, S - 10), 90, 270, fill=(70, 120, 190), width=2)
    L(d, [(10, 64), (S - 10, 64)], (70, 120, 190), 2)


def draw_country(d, r, name):
    d.rectangle((0, 0, S, S), fill=SEA)
    col = land_col(r)
    blob(d, r, 64, 66, 44, col, 18, 0.3)
    # 수도 표시 별
    cx, cy = 64 + r.uniform(-14, 14), 64 + r.uniform(-14, 14)
    pts = []
    for k in range(10):
        a = -1.5708 + k * 0.6283
        rr = 10 if k % 2 == 0 else 4.2
        pts.append((cx + math.cos(a) * rr, cy + math.sin(a) * rr))
    P(d, pts, (220, 60, 60))


def draw_region(d, r, name):
    d.rectangle((0, 0, S, S), fill=(232, 236, 226))
    col = land_col(r)
    pts = blob(d, r, 64, 64, 46, col, 16, 0.25)
    d.line(pts + [pts[0]], fill=shade(col, 0.6), width=4)
    # 경계선 몇 개
    for _ in range(2):
        a = r.uniform(0, 3.14)
        L(d, [(64 - math.cos(a) * 40, 64 - math.sin(a) * 40), (64 + math.cos(a) * 40, 64 + math.sin(a) * 40)],
          shade(col, 0.75), 2)


def draw_city(d, r, name):
    sky = r.choice([(210, 228, 248), (250, 220, 190), (220, 214, 240)])
    d.rectangle((0, 0, S, S), fill=sky)
    E(d, 96, 30, 12, 12, (255, 240, 170))
    x = 6
    while x < S - 6:
        w = r.randint(10, 20)
        h = r.randint(30, 86)
        col = r.choice([(80, 96, 130), (100, 110, 140), (70, 80, 110), (120, 120, 150)])
        d.rectangle((x, S - 10 - h, x + w, S - 10), fill=col)
        for wy in range(S - 6 - h, S - 16, 9):
            d.rectangle((x + 3, wy, x + 6, wy + 4), fill=(250, 230, 150))
        x += w + r.randint(1, 4)
    d.rectangle((0, S - 12, S, S), fill=(110, 120, 110))


# ---------------------------------------------------------------- 공룡
def dino_col(r):
    return r.choice([(110, 150, 90), (150, 120, 80), (90, 130, 140), (170, 140, 90), (120, 100, 140), (160, 100, 80),
                     (100, 120, 70), (140, 150, 110)])


def ground(d):
    d.rectangle((0, 0, S, S), fill=(246, 242, 230))
    d.rectangle((0, 112, S, S), fill=(214, 200, 168))


def eye(d, x, y):
    E(d, x, y, 2.8, 2.8, (20, 18, 16))


def biped(d, r, *, head=1.0, neck=0.0, arms=1.0, tail=1.0, col=None, crest=None, beak=False, feathers=False,
          sail=False, claw=False, sickle=False, legs=1.0):
    col = col or dino_col(r)
    dark = shade(col, 0.72)
    # 꼬리
    L(d, [(70, 62), (100, 58), (124, 50 - 8 * tail)], col, int(12 * tail))
    # 다리
    for i, x in enumerate((62, 72)):
        c = dark if i else col
        L(d, [(x, 70), (x - 4, 92), (x + 2, 110)], c, 9)
        L(d, [(x + 2, 110), (x - 8, 112)], c, 5)
        if sickle and i == 0:
            L(d, [(x - 4, 108), (x - 10, 102)], (60, 50, 40), 3)
    # 몸통
    E(d, 66, 64, 22, 14, col)
    if sail:
        P(d, [(48, 56), (58, 26), (74, 24), (84, 54)], shade(col, 1.15))
    if feathers:
        for k in range(6):
            E(d, 52 + k * 6, 52, 5, 4, shade(col, 1.2))
    # 목·머리
    nx, ny = 46 - neck * 6, 46 - neck * 16
    L(d, [(52, 58), (nx, ny)], col, int(10 + 2 * head))
    hx, hy = nx - 8 * head, ny - 4
    E(d, hx, hy, 12 * head, 8 * head, col)
    if beak:
        P(d, [(hx - 10 * head, hy - 3), (hx - 20 * head, hy + 2), (hx - 8 * head, hy + 5)], (220, 190, 110))
    else:
        E(d, hx - 9 * head, hy + 2, 8 * head, 5 * head, col)
    if crest == "double":
        for k in (0, 6):
            P(d, [(hx - 8 + k, hy - 6), (hx - 4 + k, hy - 18), (hx + k, hy - 6)], (220, 90, 70))
    elif crest == "round":
        E(d, hx + 2, hy - 9, 7, 6, (220, 120, 80))
    elif crest == "horn":
        P(d, [(hx - 6, hy - 6), (hx - 2, hy - 16), (hx + 1, hy - 6)], dark)
    eye(d, hx - 2, hy - 2)
    # 팔
    L(d, [(54, 64), (48, 72 + 6 * arms), (44, 72 + 8 * arms)], dark, int(4 + 2 * arms))
    if claw:
        for k in range(3):
            L(d, [(44, 80 + 8 * arms - 8), (36 - k * 3, 92 + k * 3)], (240, 230, 210), 3)


def draw_theropod(d, r, name):
    ground(d)
    biped(d, r, head=1.35, arms=0.5, crest=r.choice([None, None, "horn", "double"]))


def draw_smalltheropod(d, r, name):
    ground(d)
    biped(d, r, head=0.8, neck=0.4, arms=1.1, feathers=r.random() < 0.6)


def draw_raptor(d, r, name):
    ground(d)
    biped(d, r, head=0.9, neck=0.3, arms=1.2, feathers=True, sickle=True)


def draw_spino(d, r, name):
    ground(d)
    biped(d, r, head=1.1, arms=0.9, sail=True)


def draw_ornithomimid(d, r, name):
    ground(d)
    biped(d, r, head=0.65, neck=1.4, arms=1.1, beak=True, feathers=True)


def draw_therizino(d, r, name):
    ground(d)
    biped(d, r, head=0.6, neck=1.2, arms=1.4, beak=True, feathers=True, claw=True)


def draw_oviraptor(d, r, name):
    ground(d)
    biped(d, r, head=0.8, neck=0.8, arms=1.0, beak=True, crest="round", feathers=True)


def draw_bird(d, r, name):
    d.rectangle((0, 0, S, S), fill=(226, 236, 246))
    col = dino_col(r)
    E(d, 64, 66, 26, 16, col)
    P(d, [(50, 60), (80, 22), (96, 34), (78, 64)], shade(col, 1.15))
    P(d, [(86, 66), (120, 56), (118, 74)], shade(col, 0.85))
    E(d, 38, 54, 11, 10, col)
    P(d, [(28, 52), (14, 56), (28, 58)], (220, 190, 110))
    eye(d, 36, 51)
    L(d, [(60, 80), (58, 104)], (200, 160, 80), 4)
    L(d, [(70, 80), (72, 104)], (200, 160, 80), 4)


def quad(d, r, *, col=None, neck=0.0, head=1.0, tail=1.0, body=(66, 70, 30, 18), legs=18):
    col = col or dino_col(r)
    dark = shade(col, 0.72)
    bx, by, brx, bry = body
    L(d, [(bx + brx - 6, by - 2), (bx + brx + 22, by + 4), (124, by - 4 - 6 * tail)], col, int(10 * tail + 2))
    for i, x in enumerate((bx - brx + 10, bx - brx + 22, bx + brx - 20, bx + brx - 8)):
        d.rounded_rectangle((x - 5, by + bry - 6, x + 5, by + bry + legs), radius=3, fill=dark if i in (1, 2) else col)
    E(d, bx, by, brx, bry, col)
    nx, ny = bx - brx + 6 - neck * 18, by - 6 - neck * 30
    L(d, [(bx - brx + 10, by - 4), (nx, ny)], col, int(10 + neck * 2))
    E(d, nx - 4, ny - 2, 9 * head, 7 * head, col)
    eye(d, nx - 6, ny - 4)
    return col, dark, (nx, ny)


def draw_sauropod(d, r, name):
    ground(d)
    quad(d, r, neck=1.6, head=0.8, tail=1.3, body=(74, 72, 32, 20), legs=22)


def draw_prosauropod(d, r, name):
    ground(d)
    quad(d, r, neck=0.9, head=0.8, tail=1.1, body=(70, 72, 26, 15), legs=18)


def draw_stegosaur(d, r, name):
    ground(d)
    col, dark, _ = quad(d, r, neck=0.1, head=0.7, body=(66, 76, 30, 18), legs=16)
    plate = r.choice([(200, 110, 80), (220, 160, 80), (160, 120, 90)])
    for k in range(6):
        x = 44 + k * 9
        h = 16 - abs(k - 2.5) * 3
        P(d, [(x - 5, 62), (x, 62 - h - 6), (x + 5, 62)], plate)
    for k in range(2):
        L(d, [(112 + k * 4, 70), (118 + k * 6, 60)], (230, 220, 200), 3)


def draw_ankylosaur(d, r, name):
    ground(d)
    col, dark, _ = quad(d, r, neck=0.0, head=0.9, body=(66, 80, 32, 16), legs=12)
    for k in range(7):
        E(d, 42 + k * 8, 70, 4, 3, shade(col, 1.25))
    if "nodo" not in name.lower():
        E(d, 122, 72, 7, 6, dark)


def draw_ceratopsian(d, r, name):
    ground(d)
    col, dark, (nx, ny) = quad(d, r, neck=0.0, head=1.3, body=(72, 74, 30, 18), legs=16)
    frill = shade(col, 1.2)
    E(d, nx + 6, ny - 8, 16, 18, frill)
    E(d, nx - 4, ny - 2, 12, 9, col)
    eye(d, nx - 4, ny - 5)
    n = r.choice([1, 3, 3, 2])
    for k in range(n):
        P(d, [(nx - 10 + k * 6, ny - 6), (nx - 16 + k * 6, ny - 22), (nx - 6 + k * 6, ny - 6)], (240, 230, 200))
    P(d, [(nx - 16, ny), (nx - 24, ny + 4), (nx - 14, ny + 6)], (220, 190, 110))


def draw_pachy(d, r, name):
    ground(d)
    col = dino_col(r)
    biped(d, r, head=1.0, neck=0.2, arms=0.7, col=col)
    E(d, 30, 36, 11, 9, shade(col, 1.25))


def draw_ornithopod(d, r, name):
    ground(d)
    biped(d, r, head=0.85, neck=0.5, arms=0.9, beak=True)


def draw_hadrosaur(d, r, name):
    ground(d)
    col = dino_col(r)
    biped(d, r, head=1.1, neck=0.6, arms=1.0, beak=True, col=col)
    low = name.lower()
    if any(w in low for w in ("lambeo", "paras", "coryth", "hypacro", "olorot", "tsintao", "charono", "amuro", "velafr",
                              "sahali", "arenys", "magnap", "nippono", "aralo")):
        L(d, [(30, 26), (44, 14), (64, 8)], shade(col, 1.25), 7)


EXTRA = {
    "cosmos": draw_cosmos, "galaxy": draw_galaxy, "elliptical": draw_elliptical, "irregular": draw_irregular,
    "dwarfgalaxy": draw_dwarfgalaxy, "sun": draw_sun, "planet": draw_planet, "moon": draw_moon, "ring": draw_ring,
    "asteroid": draw_asteroid, "comet": draw_comet, "dwarf": draw_dwarf, "giant": draw_giant,
    "supergiant": draw_supergiant, "whitedwarf": draw_whitedwarf, "browndwarf": draw_browndwarf,
    "neutron": draw_neutron, "blackhole": draw_blackhole, "cluster": draw_cluster, "globular": draw_globular,
    "nebula": draw_nebula, "pnebula": draw_pnebula, "darknebula": draw_darknebula, "snr": draw_snr,
    "exoplanet": draw_exoplanet, "gcluster": draw_gcluster, "quasar": draw_quasar,
    "globe": draw_globe, "country": draw_country, "region": draw_region, "city": draw_city,
    "theropod": draw_theropod, "smalltheropod": draw_smalltheropod, "raptor": draw_raptor, "spino": draw_spino,
    "ornithomimid": draw_ornithomimid, "therizino": draw_therizino, "oviraptor": draw_oviraptor, "bird": draw_bird,
    "sauropod": draw_sauropod, "prosauropod": draw_prosauropod, "stegosaur": draw_stegosaur,
    "ankylosaur": draw_ankylosaur, "ceratopsian": draw_ceratopsian, "pachy": draw_pachy,
    "ornithopod": draw_ornithopod, "hadrosaur": draw_hadrosaur,
}
for _k in ("star", "star_blue", "star_white", "star_yellow", "star_orange", "star_red"):
    EXTRA[_k] = draw_star(_k)


# ---------------------------------------------------------------- v0.8 공룡이 아닌 고대 파충류
def sky(d):
    d.rectangle((0, 0, S, S), fill=(222, 234, 246))
    E(d, 98, 30, 14, 5, (244, 248, 252))
    E(d, 30, 100, 18, 5, (240, 246, 252))


def sea(d, r):
    for k in range(8):
        d.rectangle((0, k * 16, S, k * 16 + 16), fill=mix((150, 200, 220), (40, 80, 120), k / 7))
    for _ in range(5):
        x, y = r.uniform(10, 118), r.uniform(10, 118)
        E(d, x, y, 2, 2, (200, 230, 240))


def sea_col(r):
    return r.choice([(90, 110, 130), (120, 130, 110), (130, 110, 90), (80, 120, 120), (110, 100, 130), (140, 130, 100)])


def wing(d, r, tail):
    col = r.choice([(150, 110, 90), (120, 120, 150), (170, 140, 100), (110, 130, 110), (160, 100, 90)])
    mem = shade(col, 1.2)
    # 날개막
    P(d, [(64, 62), (8, 34), (20, 58), (40, 70)], mem)
    P(d, [(64, 62), (120, 34), (108, 58), (88, 70)], shade(mem, 0.9))
    L(d, [(64, 62), (8, 34)], shade(col, 0.7), 3)
    L(d, [(64, 62), (120, 34)], shade(col, 0.7), 3)
    E(d, 64, 66, 9, 14, col)
    if tail:
        L(d, [(64, 78), (66, 102), (62, 116)], col, 3)
        P(d, [(58, 114), (62, 106), (68, 116)], (200, 90, 70))
    return col


def draw_pterosaur(d, r, name):
    sky(d)
    col = wing(d, r, True)
    E(d, 64, 46, 8, 7, col)
    P(d, [(58, 46), (40, 50), (58, 50)], shade(col, 0.8))
    eye(d, 62, 44)


def draw_pterodactyl(d, r, name):
    sky(d)
    col = wing(d, r, False)
    E(d, 64, 46, 8, 7, col)
    P(d, [(58, 44), (28, 50), (58, 50)], (220, 200, 150))
    crest = r.choice(["back", "tall", None, "back"])
    if crest == "back":
        P(d, [(66, 42), (96, 30), (70, 48)], (210, 110, 80))
    elif crest == "tall":
        P(d, [(60, 40), (66, 14), (72, 42)], (220, 120, 90))
    eye(d, 63, 44)


def flipper(d, x, y, dx, dy, col):
    P(d, [(x, y - 3), (x + dx, y + dy), (x + dx * 0.6, y + dy + 6), (x, y + 4)], col)


def draw_plesiosaur(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    E(d, 74, 76, 26, 13, col)
    L(d, [(98, 78), (122, 84)], col, 7)
    L(d, [(54, 72), (36, 52), (24, 30)], col, 7)
    E(d, 22, 26, 8, 5, col)
    eye(d, 20, 24)
    for x, dx in ((62, -16), (88, 16)):
        flipper(d, x, 84, dx, 14, dark)


def draw_pliosaur(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    E(d, 72, 70, 30, 15, col)
    L(d, [(100, 72), (124, 78)], col, 6)
    E(d, 34, 64, 18, 10, col)
    P(d, [(20, 64), (6, 66), (20, 70)], col)
    L(d, [(10, 67), (30, 68)], (240, 236, 220), 2)
    eye(d, 30, 59)
    for x, dx in ((58, -18), (90, 18)):
        flipper(d, x, 80, dx, 16, dark)


def draw_ichthyosaur(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    E(d, 64, 64, 34, 14, col)
    P(d, [(30, 60), (6, 64), (30, 68)], col)
    P(d, [(94, 60), (124, 40), (114, 64), (124, 88), (94, 68)], col)
    P(d, [(60, 52), (70, 34), (78, 52)], dark)
    flipper(d, 48, 72, -10, 14, dark)
    E(d, 40, 60, 5, 5, (240, 240, 230))
    eye(d, 40, 60)


def draw_ichthyoform(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    E(d, 64, 66, 30, 11, col)
    L(d, [(92, 66), (124, 70)], col, 6)
    P(d, [(36, 62), (18, 66), (36, 70)], col)
    for k in range(5):
        P(d, [(48 + k * 9, 56), (52 + k * 9, 50), (56 + k * 9, 56)], dark)
    for x in (52, 80):
        flipper(d, x, 74, -8, 12, dark)
    eye(d, 40, 63)


def draw_mosasaur(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    L(d, [(30, 60), (70, 64), (100, 70), (124, 64)], col, 18)
    P(d, [(108, 64), (126, 46), (122, 72)], dark)
    E(d, 26, 58, 16, 9, col)
    P(d, [(14, 58), (4, 60), (14, 64)], col)
    L(d, [(6, 62), (28, 64)], (240, 236, 220), 2)
    eye(d, 24, 54)
    for x, dx in ((46, -12), (82, -12)):
        flipper(d, x, 70, dx, 14, dark)


def draw_mosasauroid(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    L(d, [(36, 64), (70, 66), (100, 70), (124, 62)], col, 10)
    E(d, 30, 62, 10, 6, col)
    eye(d, 28, 60)
    for x in (48, 84):
        L(d, [(x, 68), (x - 6, 80), (x - 12, 82)], dark, 4)


def draw_nothosaur(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    E(d, 70, 70, 22, 10, col)
    L(d, [(90, 72), (124, 80)], col, 6)
    L(d, [(52, 68), (30, 54)], col, 6)
    E(d, 22, 50, 10, 5, col)
    eye(d, 22, 48)
    for x in (58, 84):
        L(d, [(x, 76), (x - 8, 90)], dark, 5)


def draw_placodont(d, r, name):
    sea(d, r)
    col = sea_col(r)
    dark = shade(col, 0.75)
    E(d, 66, 70, 30, 18, shade(col, 1.15))
    for k in range(5):
        E(d, 46 + k * 10, 64, 4, 3, shade(col, 0.85))
    L(d, [(94, 74), (122, 82)], col, 6)
    E(d, 30, 70, 11, 8, col)
    eye(d, 28, 67)
    for x in (52, 82):
        L(d, [(x, 84), (x - 6, 98)], dark, 6)


def draw_croc(d, r, name):
    ground(d)
    col = r.choice([(100, 120, 80), (120, 110, 80), (90, 100, 90), (130, 120, 90)])
    dark = shade(col, 0.72)
    L(d, [(84, 84), (110, 86), (126, 80)], col, 10)
    E(d, 64, 84, 26, 10, col)
    for k in range(6):
        E(d, 46 + k * 7, 76, 3, 2, shade(col, 0.8))
    E(d, 36, 82, 10, 7, col)
    P(d, [(30, 78), (4, 84), (30, 88)], col)
    L(d, [(6, 85), (30, 86)], (240, 236, 220), 2)
    eye(d, 36, 77)
    for x in (48, 58, 74, 84):
        L(d, [(x, 90), (x - 3, 104)], dark, 5)


EXTRA.update({
    "pterosaur": draw_pterosaur, "pterodactyl": draw_pterodactyl, "plesiosaur": draw_plesiosaur,
    "pliosaur": draw_pliosaur, "ichthyosaur": draw_ichthyosaur, "ichthyoform": draw_ichthyoform,
    "mosasaur": draw_mosasaur, "mosasauroid": draw_mosasauroid, "nothosaur": draw_nothosaur,
    "placodont": draw_placodont, "croc": draw_croc,
})

# v0.12: 별자리·반려동물·원소·올림픽 종목
from sprites_v12 import V12  # noqa: E402
EXTRA.update(V12)

# v0.14: 한국 행정구역
from sprites_v14 import KR  # noqa: E402
EXTRA.update(KR)
