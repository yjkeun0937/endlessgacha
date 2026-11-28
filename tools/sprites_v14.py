"""v0.14: 한국 행정구역 계통의 임시 그림.

sprites.py 와 같은 방식: 128×128에 도형으로 그린 뒤 32×32로 줄인다. 이름의 해시로 조금씩 다르게.
- kr_nation 대한민국(바다 위의 반도), kr_metro 특별시·광역시(밤의 고층 건물), kr_do 도(산이 있는 땅)
- kr_si 시(낮의 도시), kr_gu 구(구청 건물), kr_gun 군(산과 들), kr_dong 동(아파트 단지),
  kr_eup 읍(낮은 건물과 길), kr_myeon 면(논과 기와집)
"""
import math

from sprites_v12 import E, P, L, R, S, shade


def _bg(d, top, bottom):
    for k in range(8):
        t = k / 7
        d.rectangle((0, k * 16, S, k * 16 + 16), fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)))


def _mountains(d, r, base, col, n=3, hmin=26, hmax=52):
    x = r.uniform(-20, 10)
    for _ in range(n):
        w = r.uniform(44, 70)
        h = r.uniform(hmin, hmax)
        c = shade(col, r.uniform(0.85, 1.1))
        P(d, [(x, base), (x + w / 2, base - h), (x + w, base)], c)
        P(d, [(x + w / 2, base - h), (x + w / 2 + w * 0.12, base - h * 0.7), (x + w / 2 - w * 0.12, base - h * 0.7)],
          shade(c, 1.25))
        x += w * r.uniform(0.5, 0.8)


def draw_nation(d, r, name):
    _bg(d, (120, 180, 230), (90, 150, 210))
    land = (130, 190, 110)
    # 한반도를 닮은 세로로 긴 땅
    pts = [(56, 14), (74, 12), (88, 24), (84, 40), (92, 58), (86, 78), (80, 96), (66, 112), (50, 110), (44, 96),
           (52, 84), (46, 66), (52, 50), (44, 34)]
    P(d, pts, land)
    L(d, pts + [pts[0]], shade(land, 0.7), 3)
    E(d, 40, 118, 7, 4, land)  # 남쪽 섬
    E(d, 104, 52, 3, 3, land)  # 동쪽 섬
    pts = []
    for k in range(10):  # 수도 별
        a = -1.5708 + k * 0.6283
        rr = 8 if k % 2 == 0 else 3.4
        pts.append((60 + math.cos(a) * rr, 52 + math.sin(a) * rr))
    P(d, pts, (220, 60, 60))


def draw_metro(d, r, name):
    _bg(d, (30, 34, 70), (70, 60, 110))
    for _ in range(14):
        E(d, r.uniform(4, S - 4), r.uniform(4, 50), 1.2, 1.2, (230, 230, 255))
    x = 4
    while x < S - 4:
        w = r.randint(12, 22)
        h = r.randint(40, 100)
        col = r.choice([(60, 70, 110), (80, 80, 130), (50, 60, 100), (90, 90, 140)])
        d.rectangle((x, S - 8 - h, x + w, S - 8), fill=col)
        if r.random() < 0.3:  # 뾰족한 탑
            P(d, [(x + w / 2 - 2, S - 8 - h), (x + w / 2, S - 20 - h), (x + w / 2 + 2, S - 8 - h)], col)
        for wy in range(S - 4 - h, S - 14, 8):
            for wx in range(x + 3, x + w - 3, 5):
                if r.random() < 0.55:
                    d.rectangle((wx, wy, wx + 2, wy + 3), fill=(255, 220, 120))
        x += w + r.randint(1, 3)
    d.rectangle((0, S - 9, S, S), fill=(40, 40, 60))


def draw_do(d, r, name):
    _bg(d, (200, 226, 244), (224, 238, 230))
    _mountains(d, r, 96, r.choice([(90, 150, 100), (110, 160, 90), (80, 140, 110)]), 4)
    d.rectangle((0, 94, S, S), fill=(150, 196, 110))
    L(d, [(0, 118), (40, 108), (90, 114), (128, 102)], (110, 170, 220), 6)  # 강
    for _ in range(3):
        x, y = r.uniform(14, 110), r.uniform(98, 106)
        R(d, x - 5, y - 4, x + 5, y + 4, (240, 236, 226), 1)
        P(d, [(x - 7, y - 4), (x, y - 10), (x + 7, y - 4)], (180, 80, 60))


def draw_si(d, r, name):
    sky = r.choice([(206, 228, 248), (250, 226, 196), (222, 216, 244), (214, 238, 230)])
    _bg(d, sky, shade(sky, 1.05))
    E(d, 100, 26, 11, 11, (255, 236, 160))
    _mountains(d, r, 92, (150, 180, 160), 3, 20, 36)
    x = 6
    while x < S - 6:
        w = r.randint(11, 20)
        h = r.randint(26, 72)
        col = r.choice([(120, 140, 170), (150, 160, 180), (110, 120, 150), (170, 170, 190)])
        d.rectangle((x, S - 14 - h, x + w, S - 14), fill=col)
        for wy in range(S - 10 - h, S - 20, 8):
            d.rectangle((x + 3, wy, x + w - 3, wy + 2), fill=shade(col, 1.25))
        x += w + r.randint(2, 6)
    d.rectangle((0, S - 15, S, S), fill=(120, 130, 120))
    L(d, [(0, S - 7), (S, S - 7)], (230, 230, 220), 2)


def draw_gu(d, r, name):
    sky = r.choice([(214, 232, 248), (236, 230, 216), (226, 236, 222)])
    _bg(d, sky, shade(sky, 1.04))
    wall = r.choice([(236, 232, 222), (226, 222, 214), (240, 228, 210)])
    R(d, 18, 46, 110, 110, wall, 2)  # 구청 건물
    R(d, 46, 30, 82, 48, shade(wall, 0.95), 2)
    for k in range(5):  # 기둥
        R(d, 26 + k * 18, 62, 32 + k * 18, 104, shade(wall, 0.85), 1)
    R(d, 56, 84, 72, 110, (120, 90, 70), 1)  # 문
    for k in range(4):
        d.rectangle((24 + k * 22, 52, 36 + k * 22, 57), fill=(120, 160, 200))
    L(d, [(64, 30), (64, 8)], (120, 120, 120), 2)  # 깃대
    P(d, [(64, 8), (84, 12), (64, 17)], r.choice([(220, 70, 60), (60, 110, 200), (60, 160, 110)]))
    d.rectangle((0, 110, S, S), fill=(170, 170, 160))


def draw_gun(d, r, name):
    _bg(d, (196, 224, 244), (226, 240, 236))
    _mountains(d, r, 82, r.choice([(80, 140, 90), (100, 150, 80), (70, 130, 100)]), 4, 30, 60)
    d.rectangle((0, 80, S, S), fill=(160, 200, 110))
    for k in range(4):  # 밭고랑
        L(d, [(0, 92 + k * 9), (S, 88 + k * 9)], (130, 176, 90), 3)
    x = r.uniform(70, 100)
    R(d, x - 10, 88, x + 10, 104, (244, 238, 224), 1)
    P(d, [(x - 14, 90), (x, 78), (x + 14, 90)], (90, 90, 110))


def draw_dong(d, r, name):
    sky = r.choice([(210, 230, 248), (240, 224, 210), (226, 222, 244), (214, 238, 232)])
    _bg(d, sky, shade(sky, 1.05))
    n = r.randint(2, 3)
    w = (S - 16) / n
    for k in range(n):  # 아파트 동
        x0 = 8 + k * w + 3
        x1 = x0 + w - 6
        h = r.randint(60, 96)
        col = r.choice([(244, 240, 232), (236, 232, 240), (240, 236, 222), (230, 238, 236)])
        d.rectangle((x0, S - 12 - h, x1, S - 12), fill=col)
        d.rectangle((x0, S - 12 - h, x1, S - 6 - h), fill=r.choice([(220, 120, 90), (110, 150, 200), (120, 170, 120)]))
        for wy in range(int(S - h), S - 16, 8):
            for wx in range(int(x0 + 4), int(x1 - 4), 7):
                d.rectangle((wx, wy, wx + 4, wy + 4), fill=(150, 180, 210))
    d.rectangle((0, S - 13, S, S), fill=(140, 180, 120))
    for k in range(5):
        E(d, 10 + k * 26, S - 14, 7, 6, (90, 150, 90))


def draw_eup(d, r, name):
    _bg(d, (214, 232, 246), (236, 240, 230))
    _mountains(d, r, 78, (140, 176, 140), 3, 18, 34)
    d.rectangle((0, 76, S, S), fill=(196, 206, 170))
    P(d, [(50, S), (78, S), (70, 76), (60, 76)], (170, 170, 160))  # 길
    for k in range(4):
        x = r.choice([8, 26, 82, 100]) + r.uniform(-4, 4)
        y = r.uniform(82, 100)
        w, h = r.uniform(16, 22), r.uniform(14, 26)
        col = r.choice([(240, 232, 216), (230, 226, 236), (236, 236, 226), (240, 222, 204)])
        d.rectangle((x, y - h, x + w, y), fill=col)
        d.rectangle((x, y - h - 4, x + w, y - h), fill=r.choice([(170, 80, 70), (80, 110, 150), (110, 120, 110)]))
        d.rectangle((x + 4, y - h + 5, x + w - 4, y - h + 9), fill=(140, 170, 200))


def draw_myeon(d, r, name):
    _bg(d, (204, 228, 246), (230, 240, 236))
    _mountains(d, r, 70, r.choice([(90, 146, 96), (110, 156, 90)]), 3, 22, 40)
    paddy = r.choice([(150, 200, 90), (196, 196, 80), (130, 186, 100)])
    d.rectangle((0, 68, S, S), fill=paddy)
    for k in range(5):  # 논두렁
        L(d, [(0, 76 + k * 12), (S, 72 + k * 12)], shade(paddy, 0.8), 2)
    L(d, [(40, 68), (24, S)], shade(paddy, 0.8), 2)
    L(d, [(90, 68), (104, S)], shade(paddy, 0.8), 2)
    x, y = r.uniform(50, 78), 76  # 기와집
    R(d, x - 14, y - 12, x + 14, y + 4, (240, 230, 210), 1)
    P(d, [(x - 22, y - 10), (x - 16, y - 20), (x + 16, y - 20), (x + 22, y - 10)], (70, 76, 90))
    d.rectangle((x - 4, y - 8, x + 4, y + 4), fill=(140, 100, 70))


KR = {
    "kr_nation": draw_nation, "kr_metro": draw_metro, "kr_do": draw_do, "kr_si": draw_si, "kr_gu": draw_gu,
    "kr_gun": draw_gun, "kr_dong": draw_dong, "kr_eup": draw_eup, "kr_myeon": draw_myeon,
}
