"""v0.12: 별자리, 반려동물(새·파충류·양서류·무척추동물), 원소, 올림픽 종목의 임시 그림.

sprites.py 와 같은 방식: 128×128에 도형으로 그린 뒤 32×32로 줄인다. 이름의 해시로 조금씩 다르게.
"""
import math

S = 128


def E(d, cx, cy, rx, ry, fill):
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=fill)


def P(d, pts, fill):
    d.polygon(pts, fill=fill)


def L(d, pts, fill, w):
    d.line(pts, fill=fill, width=w, joint="curve")


def R(d, x0, y0, x1, y1, fill, r=6):
    d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=fill)


def shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def eye(d, x, y, r=3):
    E(d, x, y, r, r, (24, 20, 18))


# ---------------------------------------------------------------- 별자리
def _sky(d, r, top, bottom, stars=18):
    for k in range(8):
        t = k / 7
        d.rectangle((0, k * 16, S, k * 16 + 16), fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))
    for _ in range(stars):
        v = r.randint(110, 180)
        E(d, r.uniform(4, S - 4), r.uniform(4, S - 4), 1.2, 1.2, (v, v, v + 30))


def _figure(d, r, line, star, n):
    pts = []
    x, y = r.uniform(24, 48), r.uniform(24, 104)
    for _ in range(n):
        pts.append((x, y))
        x = min(112, max(16, x + r.uniform(8, 26)))
        y = min(112, max(16, y + r.uniform(-30, 30)))
    L(d, pts, line, 3)
    if n > 4 and r.random() < 0.6:  # 가지 하나
        a = pts[r.randrange(1, n - 1)]
        b = (min(116, max(12, a[0] + r.uniform(-20, 20))), min(116, max(12, a[1] + r.uniform(-34, 34))))
        L(d, [a, b], line, 3)
        pts.append(b)
    for p in pts:
        E(d, p[0], p[1], 5, 5, star)
        E(d, p[0], p[1], 2.5, 2.5, (255, 255, 255))


def draw_constellation(d, r, name):
    _sky(d, r, (14, 20, 50), (40, 52, 96))
    _figure(d, r, (120, 160, 230), (230, 236, 255), r.randint(4, 7))


def draw_mansion(d, r, name):
    # 동양의 별자리: 옛 성도처럼 누런 바탕에 붉은 선과 점
    d.rectangle((0, 0, S, S), fill=(236, 222, 186))
    for _ in range(10):
        E(d, r.uniform(6, S - 6), r.uniform(6, S - 6), 1.4, 1.4, (190, 170, 130))
    _figure(d, r, (170, 60, 40), (190, 50, 30), r.randint(3, 6))


# ---------------------------------------------------------------- 반려동물
def _pet_bg(d, col=(236, 242, 230)):
    d.rectangle((0, 0, S, S), fill=col)


def draw_parrot(d, r, name):
    _pet_bg(d, (232, 240, 236))
    L(d, [(30, 104), (104, 104)], (120, 90, 60), 6)  # 횃대
    body = r.choice([(70, 180, 80), (60, 120, 220), (240, 200, 60), (230, 70, 60), (150, 150, 150), (250, 250, 240)])
    wing = shade(body, 0.75)
    P(d, [(62, 92), (80, 124), (70, 124)], shade(body, 0.6))  # 꼬리
    E(d, 66, 76, 18, 26, body)
    P(d, [(56, 62), (80, 70), (74, 100), (58, 96)], wing)
    E(d, 60, 44, 15, 15, body if r.random() < 0.6 else r.choice([(250, 230, 120), (240, 240, 240), (240, 140, 60)]))
    P(d, [(46, 42), (38, 50), (46, 56)], (60, 50, 50))  # 굽은 부리
    if r.random() < 0.3:
        P(d, [(60, 30), (70, 14), (72, 34)], (250, 220, 80))  # 볏
    eye(d, 56, 40)


def draw_finch(d, r, name):
    _pet_bg(d, (236, 238, 226))
    L(d, [(24, 98), (108, 98)], (120, 90, 60), 5)
    body = r.choice([(250, 220, 60), (200, 200, 200), (150, 110, 80), (90, 90, 100), (240, 240, 236)])
    P(d, [(80, 76), (110, 70), (84, 86)], shade(body, 0.7))
    E(d, 64, 78, 22, 16, body)
    E(d, 44, 66, 12, 12, body)
    P(d, [(34, 64), (26, 68), (34, 72)], (240, 110, 60))
    if r.random() < 0.5:
        E(d, 46, 74, 5, 4, (240, 120, 80))
    eye(d, 42, 63, 2.5)


def draw_lizard(d, r, name):
    _pet_bg(d, (238, 226, 196))
    col = r.choice([(214, 180, 80), (120, 160, 80), (180, 120, 70), (100, 140, 110), (200, 140, 90)])
    L(d, [(84, 78), (104, 86), (120, 74)], col, 8)  # 꼬리
    E(d, 64, 76, 26, 12, col)
    E(d, 34, 70, 14, 10, col)
    for x in (48, 78):
        L(d, [(x, 84), (x - 6, 98)], shade(col, 0.7), 5)
    for _ in range(8):
        E(d, 64 + r.uniform(-20, 20), 74 + r.uniform(-6, 6), 3, 3, shade(col, 0.65))
    eye(d, 30, 66, 3)


def draw_snake(d, r, name):
    _pet_bg(d, (232, 226, 206))
    col = r.choice([(214, 150, 80), (180, 60, 50), (90, 140, 70), (120, 110, 90), (230, 200, 120)])
    pts = [(20, 60), (44, 86), (68, 62), (92, 88), (114, 70)]
    L(d, pts, col, 14)
    for p in pts[1:]:
        E(d, p[0], p[1], 4, 3, shade(col, 0.6))
    E(d, 20, 60, 11, 9, col)
    eye(d, 16, 57, 2.5)
    L(d, [(9, 62), (2, 64)], (200, 40, 40), 2)


def draw_turtle(d, r, name):
    _pet_bg(d, (226, 236, 222))
    shell = r.choice([(110, 120, 60), (150, 120, 70), (90, 100, 80), (170, 140, 80)])
    skin = (150, 160, 110)
    for x in (44, 84):
        E(d, x, 92, 8, 7, skin)
    E(d, 24, 78, 11, 9, skin)
    d.pieslice((28, 40, 104, 116), 180, 360, fill=shell)
    for x, y in ((48, 64), (66, 58), (84, 64), (66, 72)):
        E(d, x, y, 7, 6, shade(shell, 1.2))
    eye(d, 20, 75, 2.5)


def draw_frog(d, r, name):
    _pet_bg(d, (222, 238, 220))
    col = r.choice([(110, 180, 70), (60, 130, 220), (230, 110, 50), (90, 170, 90), (200, 200, 90), (240, 190, 200)])
    E(d, 64, 82, 32, 20, col)
    E(d, 46, 58, 9, 9, col)
    E(d, 82, 58, 9, 9, col)
    eye(d, 46, 57, 4)
    eye(d, 82, 57, 4)
    for x in (34, 94):
        E(d, x, 100, 10, 5, shade(col, 0.8))
    if r.random() < 0.4:
        for _ in range(6):
            E(d, 64 + r.uniform(-24, 24), 82 + r.uniform(-12, 12), 4, 4, (30, 30, 30))


def draw_newt(d, r, name):
    _pet_bg(d, (220, 232, 236))
    col = r.choice([(240, 170, 190), (40, 40, 40), (200, 120, 60), (90, 80, 70)])
    L(d, [(86, 72), (122, 80)], col, 9)
    E(d, 62, 72, 26, 11, col)
    E(d, 32, 68, 13, 10, col)
    if "axolotl" in name.lower():
        for k in range(3):
            L(d, [(30, 60), (22 - k * 2, 46 + k * 4)], (230, 80, 120), 3)
    for x in (48, 76):
        L(d, [(x, 80), (x - 4, 92)], shade(col, 0.8), 5)
    if r.random() < 0.5:
        for _ in range(6):
            E(d, 62 + r.uniform(-20, 20), 72 + r.uniform(-5, 5), 3, 3, (240, 200, 60))
    eye(d, 28, 66, 2.5)


def draw_bug(d, r, name):
    _pet_bg(d, (236, 230, 214))
    low = name.lower()
    if "shrimp" in low or "crab" in low:
        col = (220, 80, 60) if "cherry" in low or "crab" in low else (200, 200, 190)
        E(d, 64, 70, 26, 14, col)
        for k in range(4):
            L(d, [(50 + k * 8, 80), (46 + k * 8, 96)], shade(col, 0.8), 3)
        L(d, [(40, 64), (14, 44)], shade(col, 0.8), 2)
        eye(d, 40, 64, 2.5)
        return
    if "snail" in low:
        E(d, 70, 64, 22, 22, (200, 160, 80))
        E(d, 70, 64, 10, 10, (170, 120, 60))
        E(d, 56, 88, 34, 8, (220, 200, 170))
        L(d, [(30, 86), (24, 70)], (220, 200, 170), 4)
        return
    if "tarantula" in low or "scorpion" in low:
        col = (60, 50, 44)
        for k in range(4):
            L(d, [(58, 70), (24, 50 + k * 14)], col, 4)
            L(d, [(70, 70), (104, 50 + k * 14)], col, 4)
        E(d, 64, 70, 16, 12, col)
        E(d, 64, 88, 12, 12, (180, 70, 40) if "red" in low else col)
        return
    col = r.choice([(60, 40, 30), (90, 60, 30), (40, 40, 40)])
    E(d, 64, 76, 22, 28, col)
    L(d, [(64, 50), (64, 102)], shade(col, 1.6), 2)
    E(d, 64, 44, 10, 8, col)
    L(d, [(60, 38), (50, 16)], col, 5)
    for k in range(3):
        L(d, [(46, 66 + k * 12), (32, 60 + k * 14)], col, 3)
        L(d, [(82, 66 + k * 12), (96, 60 + k * 14)], col, 3)


# ---------------------------------------------------------------- 원소
EL_COLORS = {
    "alkali": (240, 140, 90), "alkaline": (245, 190, 90), "trans": (220, 170, 170), "lanth": (240, 170, 220),
    "actin": (220, 140, 200), "post": (170, 190, 210), "metalloid": (180, 200, 140), "nonmetal": (140, 210, 160),
    "halogen": (150, 220, 220), "noble": (170, 170, 240),
}


def _element(cat):
    def draw(d, r, name):
        col = EL_COLORS[cat]
        d.rectangle((0, 0, S, S), fill=(248, 248, 244))
        R(d, 12, 12, 116, 116, col, r=14)
        R(d, 20, 20, 108, 108, shade(col, 1.12), r=10)
        a = r.uniform(0, math.pi)
        for k in range(3):
            t = a + k * math.pi / 3
            pts = [(64 + 38 * math.cos(s) * math.cos(t) - 14 * math.sin(s) * math.sin(t),
                    64 + 38 * math.cos(s) * math.sin(t) + 14 * math.sin(s) * math.cos(t))
                   for s in [i * math.pi / 12 for i in range(25)]]
            L(d, pts, shade(col, 0.55), 3)
        E(d, 64, 64, 8, 8, shade(col, 0.45))
    return draw


# ---------------------------------------------------------------- 올림픽 종목 (그림 문자처럼)
SPORT = {
    "w_snow": ((210, 230, 250), (40, 90, 170)), "w_ice": ((220, 240, 250), (30, 130, 180)),
    "w_sled": ((226, 234, 246), (110, 80, 170)), "s_run": ((250, 236, 220), (210, 90, 40)),
    "s_water": ((220, 238, 250), (20, 120, 200)), "s_wheel": ((238, 240, 228), (90, 140, 60)),
    "s_fight": ((248, 228, 226), (190, 40, 50)), "s_ball": ((236, 244, 226), (60, 150, 70)),
    "s_target": ((246, 240, 222), (180, 130, 30)), "s_gym": ((240, 232, 248), (130, 70, 180)),
}


def _sport(kind):
    bg, fg = SPORT[kind]

    def draw(d, r, name):
        d.rectangle((0, 0, S, S), fill=bg)
        E(d, 64, 64, 50, 50, shade(bg, 0.94))
        hx, hy = r.uniform(52, 76), r.uniform(26, 34)
        E(d, hx, hy, 9, 9, fg)  # 머리
        lean = r.uniform(-14, 14)
        hip = (64 + lean * 0.4, 74)
        L(d, [(hx, hy + 10), hip], fg, 9)  # 몸
        for s in (-1, 1):  # 팔·다리
            L(d, [(hx + lean * 0.2, hy + 18), (64 + s * r.uniform(18, 30), hy + 18 + r.uniform(-14, 18))], fg, 7)
            L(d, [hip, (64 + s * r.uniform(10, 26), 104 + r.uniform(-6, 4))], fg, 8)
        if kind in ("w_snow", "w_ice", "w_sled"):
            L(d, [(24, 112), (104, 106)], shade(fg, 0.8), 4)  # 스키·날·썰매
        elif kind == "s_water":
            for k in range(3):
                L(d, [(14 + k * 36, 110), (30 + k * 36, 104), (46 + k * 36, 110)], fg, 3)
        elif kind == "s_wheel":
            E(d, 36, 104, 12, 12, shade(bg, 0.8))
            E(d, 92, 104, 12, 12, shade(bg, 0.8))
        elif kind == "s_ball":
            E(d, r.choice([24, 104]), r.uniform(40, 60), 9, 9, (240, 240, 236))
        elif kind == "s_target":
            for k, c in enumerate(((240, 240, 236), (220, 60, 50), (240, 200, 60))):
                E(d, 106, 38, 14 - k * 5, 14 - k * 5, c)
    return draw


V12 = {
    "constellation": draw_constellation, "mansion": draw_mansion,
    "parrot": draw_parrot, "finch": draw_finch, "lizard": draw_lizard, "snake": draw_snake,
    "turtle": draw_turtle, "frog": draw_frog, "newt": draw_newt, "bug": draw_bug,
}
V12.update({f"el_{k}": _element(k) for k in EL_COLORS})
V12.update({k: _sport(k) for k in SPORT})
