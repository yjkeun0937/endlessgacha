"""시제품용 32×32 카드 그림 생성기.

v0.1에서는 공개 사진을 내려받을 수 없어, 동물 종류별 옆모습을 도형으로 그린 임시 그림을 쓴다.
128×128에 그린 뒤 32×32로 줄인다. 같은 이름은 언제나 같은 그림이 나온다(이름의 해시로 색과 모양을 고름).
"""
import hashlib
import random

from PIL import Image, ImageDraw

S = 128  # 작업 캔버스

COATS = {
    "black": (43, 36, 32), "brown": (96, 62, 38), "chestnut": (140, 84, 40), "tan": (196, 140, 80),
    "cream": (230, 206, 160), "white": (244, 241, 234), "gray": (150, 150, 150), "blue": (110, 116, 130),
    "red": (178, 86, 44), "gold": (214, 160, 84), "silver": (192, 194, 198), "pink": (236, 170, 160),
}
HINTS = [
    ("white", "white"), ("black", "black"), ("red", "red"), ("blue", "blue"), ("golden", "gold"),
    ("gold", "gold"), ("grey", "gray"), ("gray", "gray"), ("silver", "silver"), ("brown", "brown"),
    ("chocolate", "brown"), ("havana", "brown"), ("fawn", "tan"), ("cream", "cream"), ("orange", "gold"),
    ("buff", "cream"), ("bronze", "brown"), ("cinnamon", "chestnut"), ("blackface", "white"),
]


def _rng(name):
    h = hashlib.sha1(name.encode("utf-8")).hexdigest()
    return random.Random(int(h[:12], 16))


def _coat(name, r, choices):
    low = name.lower()
    for word, col in HINTS:
        if word in low:
            return COATS[col]
    return COATS[r.choice(choices)]


def _shade(c, k):
    return tuple(max(0, min(255, int(v * k))) for v in c)


def E(d, cx, cy, rx, ry, fill):
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=fill)


def R(d, x0, y0, x1, y1, fill, r=4):
    d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=fill)


def P(d, pts, fill):
    d.polygon(pts, fill=fill)


def L(d, pts, fill, w):
    d.line(pts, fill=fill, width=w, joint="curve")


# ---------------------------------------------------------------- 네발짐승
def quadruped(d, r, name, *, body, head, legs, coat, second=None, pattern="solid", ear="up",
              tail="down", snout=1.0, fluffy=False, neck=0.0, horns=None, mane=None, hump=0,
              ears_long=0, antler=False, udder=False, eye=True):
    bx, by, brx, bry = body
    hx, hy, hr = head
    leg_len, leg_w = legs
    dark = _shade(coat, 0.72)
    # 꼬리
    tx = bx + brx - 4
    if tail == "up":
        L(d, [(tx, by - bry + 6), (tx + 14, by - bry - 10), (tx + 6, by - bry - 22)], coat, 9)
    elif tail == "curl":
        d.arc((tx - 6, by - bry - 22, tx + 18, by - bry + 2), 200, 520, fill=coat, width=9)
    elif tail == "long":
        L(d, [(tx, by - 4), (tx + 18, by + 10), (tx + 16, by + bry + 14)], dark, 8)
    elif tail == "tuft":
        L(d, [(tx, by - 6), (tx + 10, by + 12)], dark, 4)
        E(d, tx + 11, by + 16, 5, 7, dark)
    elif tail == "bob":
        E(d, tx + 4, by - bry + 8, 7, 6, coat)
    elif tail == "fluff":
        E(d, tx + 6, by - bry + 4, 10, 8, (250, 250, 250))
    else:
        L(d, [(tx, by - bry + 8), (tx + 12, by + 6), (tx + 10, by + bry)], coat, 7)
    # 다리 (뒤쪽 다리는 어둡게)
    ly = by + bry - 6
    for i, lx in enumerate((bx - brx + 14, bx - brx + 26, bx + brx - 26, bx + brx - 14)):
        col = dark if i in (1, 2) else coat
        R(d, lx - leg_w / 2, ly, lx + leg_w / 2, ly + leg_len, col, r=3)
        if pattern in ("socks", "piebald") and second is not None:
            R(d, lx - leg_w / 2, ly + leg_len - 8, lx + leg_w / 2, ly + leg_len, second, r=3)
    # 몸통
    if udder:
        E(d, bx + brx - 22, by + bry - 2, 10, 7, COATS["pink"])
    if fluffy:
        for k in range(14):
            a = k / 14 * 6.283
            import math
            E(d, bx + math.cos(a) * brx * 0.82, by + math.sin(a) * bry * 0.78, bry * 0.42, bry * 0.42, coat)
    E(d, bx, by, brx, bry, coat)
    if hump:
        for k in range(hump):
            E(d, bx - 10 + k * 22, by - bry + 2, 14, 14, coat)
    if pattern == "saddle" and second is not None:
        E(d, bx + 6, by - bry * 0.35, brx * 0.7, bry * 0.55, second)
    elif pattern == "spots" and second is not None:
        for _ in range(7):
            E(d, bx + r.uniform(-brx * 0.7, brx * 0.7), by + r.uniform(-bry * 0.6, bry * 0.5),
              r.uniform(4, 7), r.uniform(4, 6), second)
    elif pattern == "piebald" and second is not None:
        for _ in range(3):
            E(d, bx + r.uniform(-brx * 0.6, brx * 0.6), by + r.uniform(-bry * 0.5, bry * 0.3),
              r.uniform(9, 15), r.uniform(7, 12), second)
    elif pattern == "chest" and second is not None:
        E(d, bx - brx + 14, by + 4, 12, bry * 0.7, second)
    elif pattern == "belt" and second is not None:
        R(d, bx - 8, by - bry + 1, bx + 10, by + bry - 1, second, r=6)
    # 목
    if neck:
        P(d, [(bx - brx + 10, by - bry + 8), (bx - brx + 30, by - 4), (hx + 8, hy + hr * 0.3),
              (hx - 2, hy - hr * 0.2)], coat)
    if mane:
        L(d, [(hx + 6, hy - hr * 0.6), (bx - brx + 30, by - bry + 2)], mane, 7)
    # 머리
    E(d, hx, hy, hr, hr * 0.9, coat)
    # 주둥이
    E(d, hx - hr * 0.75 * snout, hy + hr * 0.3, hr * 0.62 * snout, hr * 0.45, coat)
    E(d, hx - hr * 1.25 * snout, hy + hr * 0.18, 3, 3, (30, 26, 24))  # 코
    if pattern == "mask" and second is not None:
        E(d, hx - 2, hy - 2, hr * 0.7, hr * 0.5, second)
    # 귀
    if ears_long:
        R(d, hx - 2, hy - hr - ears_long, hx + 6, hy - hr * 0.3, coat, r=4)
        R(d, hx + 6, hy - hr - ears_long + 4, hx + 14, hy - hr * 0.3, dark, r=4)
    elif ear == "up":
        P(d, [(hx - 2, hy - hr * 0.5), (hx + 2, hy - hr * 1.6), (hx + 10, hy - hr * 0.6)], dark)
    elif ear == "flop":
        E(d, hx + hr * 0.45, hy + 2, hr * 0.33, hr * 0.62, dark)
    elif ear == "side":
        E(d, hx + hr * 0.55, hy - hr * 0.55, hr * 0.42, hr * 0.22, dark)
    if horns == "short":
        L(d, [(hx + 2, hy - hr * 0.8), (hx - 4, hy - hr * 1.4)], (235, 225, 200), 4)
    elif horns == "long":
        L(d, [(hx + 2, hy - hr * 0.8), (hx + 16, hy - hr * 1.5), (hx + 26, hy - hr * 1.1)], (235, 225, 200), 4)
    elif horns == "curve":
        d.arc((hx - 4, hy - hr * 1.7, hx + 26, hy + 2), 200, 330, fill=(90, 80, 70), width=6)
    elif horns == "back":
        L(d, [(hx + 2, hy - hr * 0.8), (hx + 12, hy - hr * 1.7), (hx + 24, hy - hr * 1.5)], (110, 100, 86), 4)
    if antler:
        col = (200, 180, 140)
        L(d, [(hx + 4, hy - hr * 0.8), (hx + 10, hy - hr * 2.4)], col, 3)
        L(d, [(hx + 8, hy - hr * 1.6), (hx - 2, hy - hr * 2.2)], col, 3)
        L(d, [(hx + 9, hy - hr * 2.0), (hx + 20, hy - hr * 2.5)], col, 3)
    if eye:
        E(d, hx - hr * 0.25, hy - hr * 0.2, 2.5, 2.5, (20, 18, 16))


def draw_dog(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["black", "brown", "chestnut", "tan", "cream", "white", "gray", "gold", "red"])
    second = COATS[r.choice(["white", "black", "tan", "brown"])]
    pattern = r.choice(["solid", "solid", "chest", "saddle", "piebald", "socks"])
    if "dalmatian" in low:
        coat, second, pattern = COATS["white"], COATS["black"], "spots"
    short = any(w in low for w in ("dachs", "basset", "corgi", "drever", "skye", "dandie", "sealyham"))
    small = any(w in low for w in ("toy", "chihuahua", "pomeranian", "papillon", "maltese", "pug",
                                   "miniature", "yorkshire", "griffon", "chin", "pekingese", "shih"))
    spitz = any(w in low for w in ("spitz", "husky", "malamute", "laika", "akita", "shiba", "jindo",
                                   "samoyed", "elkhound", "hokkaido", "kai", "kishu", "shikoku", "chow",
                                   "keeshond", "volpino", "eurasian", "buhund", "vallhund", "lapp"))
    fluffy = any(w in low for w in ("collie", "sheepdog", "komondor", "puli", "bichon", "poodle", "chow",
                                    "samoyed", "bergamasco", "newfoundland", "bernese", "afghan", "maltese",
                                    "pomeranian", "long-haired", "rough", "bolonka", "havanese", "lhasa"))
    sight = any(w in low for w in ("greyhound", "whippet", "sighthound", "saluki", "borzoi", "azawakh",
                                   "sloughi", "wolfhound", "deerhound", "galgo", "afghan"))
    big = any(w in low for w in ("mastiff", "dane", "bernard", "newfoundland", "leonberger", "kangal",
                                 "caucasian", "rottweiler", "bordeaux", "molossoid", "tosa", "boxer"))
    leg = 14 if short else 34 if sight else 24
    body = (68, 64, 30 if not sight else 26, 15 if not big else 18)
    head_r = 13 if not big else 15
    ear = "up" if spitz or r.random() < 0.4 else "flop"
    if "hound" in low or "spaniel" in low or "beagle" in low or "setter" in low or "retriever" in low:
        ear = "flop"
    tail = "curl" if spitz else r.choice(["down", "up"])
    if small:
        body = (68, 70, 24, 13)
        leg = 16
    quadruped(d, r, name, body=body, head=(36, body[1] - body[3] - 4, head_r), legs=(leg, 7),
              coat=coat, second=second, pattern=pattern, ear=ear, tail=tail,
              snout=0.6 if ("pug" in low or "bulldog" in low or "shih" in low or "pekingese" in low) else
              1.3 if sight else 1.0, fluffy=fluffy)


def draw_cat(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["black", "brown", "cream", "white", "gray", "blue", "gold", "silver"])
    second = COATS[r.choice(["white", "black", "brown", "cream"])]
    pattern = r.choice(["solid", "chest", "spots", "mask", "piebald"])
    if any(w in low for w in ("siamese", "himalayan", "birman", "balinese", "ragdoll", "thai", "tonkinese",
                              "snowshoe", "javanese")):
        coat, second, pattern = COATS["cream"], COATS["brown"], "mask"
    if any(w in low for w in ("bengal", "ocicat", "savannah", "toyger", "mau", "sokoke", "pixie")):
        coat, second, pattern = COATS["gold"], COATS["black"], "spots"
    fluffy = any(w in low for w in ("longhair", "persian", "maine", "forest", "siberian", "ragdoll",
                                    "angora", "birman", "somali", "nebelung", "himalayan", "muffin",
                                    "balinese", "cymric", "tiffany", "kurilian"))
    hairless = any(w in low for w in ("sphynx", "donskoy", "peterbald"))
    if hairless:
        coat, pattern = COATS["pink"], "solid"
    tail = "bob" if any(w in low for w in ("bobtail", "manx", "cymric", "pixie")) else "up"
    leg = 12 if "munchkin" in low else 20
    quadruped(d, r, name, body=(70, 72, 28, 15), head=(38, 54, 15), legs=(leg, 7), coat=coat,
              second=second, pattern=pattern, ear="side" if "fold" in low else "up", tail=tail,
              snout=0.45, fluffy=fluffy)


def draw_horse(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["brown", "chestnut", "black", "gray", "tan", "white", "cream"])
    second = COATS[r.choice(["white", "black", "cream"])]
    pattern = r.choice(["solid", "solid", "socks", "piebald"])
    if "appaloosa" in low or "knabstrup" in low:
        coat, second, pattern = COATS["white"], COATS["brown"], "spots"
    if "paint" in low or "pinto" in low:
        pattern = "piebald"
    pony = any(w in low for w in ("pony", "falabella", "miniature", "shetland", "jeju", "icelandic",
                                  "fjord", "mongolian", "hokkaido", "kiso", "caspian"))
    draft = any(w in low for w in ("clydesdale", "shire", "suffolk", "percheron", "boulonnais", "ardennes",
                                   "brabant", "jutland", "noriker", "haflinger", "black forest"))
    leg = 22 if pony else 32
    body = (72, 60, 32 if not draft else 34, 15 if not draft else 18)
    quadruped(d, r, name, body=body, head=(28, 28, 11), legs=(leg, 7 if not draft else 9), coat=coat,
              second=second, pattern=pattern, ear="up", tail="long", snout=1.5, neck=1,
              mane=_shade(coat, 0.5) if coat != COATS["white"] else (210, 200, 180))


def draw_donkey(d, r, name):
    low = name.lower()
    coat = COATS["gray"] if "mule" not in low and "hinny" not in low else COATS["brown"]
    if "poitou" in low or "mammoth" in low or "catalan" in low:
        coat = COATS["brown"] if r.random() < 0.6 else COATS["black"]
    quadruped(d, r, name, body=(72, 64, 30, 15), head=(30, 34, 11), legs=(26, 7), coat=coat,
              second=COATS["white"], pattern="solid", ear="up", tail="tuft", snout=1.4, neck=1,
              ears_long=18, mane=_shade(coat, 0.5))


def draw_cow(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["black", "brown", "chestnut", "tan", "white", "red", "cream", "gray"])
    second = COATS["white"]
    pattern = r.choice(["solid", "solid", "piebald", "belt", "chest"])
    if "holstein" in low:
        coat, second, pattern = COATS["white"], COATS["black"], "piebald"
    if "galloway" in low and "belted" in low:
        pattern = "belt"
    if "hanwoo" in low or "japanese brown" in low:
        coat, pattern = COATS["tan"], "solid"
    if "angus" in low or "korean black" in low or "japanese black" in low:
        coat, pattern = COATS["black"], "solid"
    if "chikso" in low:
        coat, second, pattern = COATS["brown"], COATS["black"], "spots"
    horns = "long" if any(w in low for w in ("longhorn", "watusi", "highland", "chianina")) else \
        r.choice(["short", "short", None])
    hump = 1 if any(w in low for w in ("brahman", "nelore", "gir", "sahiwal", "sindhi", "boran", "zebu",
                                       "afrikaner", "brangus", "braford", "gertrudis")) else 0
    fluffy = "highland" in low or "yak" in low
    quadruped(d, r, name, body=(72, 64, 34, 18), head=(34, 50, 13), legs=(20, 8), coat=coat,
              second=second, pattern=pattern, ear="side", tail="tuft", snout=0.9, horns=horns,
              hump=hump, fluffy=fluffy, udder=("dairy" in low or "holstein" in low or "jersey" in low))


def draw_buffalo(d, r, name):
    low = name.lower()
    coat = COATS["blue"] if "yak" not in low else COATS["black"]
    if "bali" in low:
        coat = COATS["chestnut"]
    horns = "curve" if "yak" not in low else "short"
    quadruped(d, r, name, body=(72, 64, 34, 18), head=(34, 54, 13), legs=(20, 8), coat=coat,
              second=COATS["white"], pattern="socks" if "bali" in low or "gayal" in low else "solid",
              ear="side", tail="tuft", snout=0.9, horns=horns, fluffy="yak" in low)


def draw_pig(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["pink", "pink", "pink", "black", "red", "chestnut"])
    second = COATS[r.choice(["black", "white", "pink"])]
    pattern = r.choice(["solid", "solid", "spots", "belt"])
    if "saddle" in low or "hampshire" in low:
        coat, second, pattern = COATS["black"], COATS["white"], "belt"
    if "spot" in low:
        coat, second, pattern = COATS["pink"], COATS["black"], "spots"
    if any(w in low for w in ("berkshire", "jeju", "korean", "meishan", "large black", "pot-bellied",
                              "iberian", "ossabaw")):
        coat, pattern = COATS["black"], "solid"
    if "duroc" in low or "tamworth" in low or "red" in low:
        coat, pattern = COATS["red"], "solid"
    if "mangalica" in low:
        coat, pattern = COATS["cream"], "solid"
    quadruped(d, r, name, body=(68, 70, 34, 20), head=(36, 64, 14), legs=(14, 8), coat=coat,
              second=second, pattern=pattern, ear="flop", tail="curl", snout=0.8,
              fluffy="mangalica" in low)
    d.ellipse((10, 60, 22, 76), fill=_shade(coat, 0.85))


def draw_sheep(d, r, name):
    low = name.lower()
    wool = COATS["white"] if r.random() < 0.8 else COATS["cream"]
    face = COATS["black"] if any(w in low for w in ("suffolk", "hampshire", "blackface", "blacknose",
                                                    "dorper", "karakul")) else COATS["cream"]
    if "jacob" in low or "soay" in low or "racka" in low or "karakul" in low or "icelandic" in low:
        wool = COATS[r.choice(["brown", "black", "gray"])] if "jacob" not in low else wool
    horns = "curve" if any(w in low for w in ("jacob", "racka", "soay", "dorset", "merino", "blackface",
                                              "mongolian", "icelandic")) else None
    quadruped(d, r, name, body=(70, 64, 32, 19), head=(34, 54, 11), legs=(20, 6), coat=wool,
              second=face, pattern="socks", ear="side", tail="bob", snout=0.9, horns=horns, fluffy=True)
    E(d, 34, 56, 10, 9, face)
    E(d, 26, 60, 7, 6, face)
    E(d, 30, 51, 2.5, 2.5, (20, 18, 16))
    if "jacob" in low:
        for _ in range(4):
            E(d, 70 + r.uniform(-20, 20), 64 + r.uniform(-10, 10), 7, 6, COATS["brown"])


def draw_goat(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["white", "brown", "black", "tan", "gray", "cream"])
    if "saanen" in low:
        coat = COATS["white"]
    second = COATS[r.choice(["white", "black", "brown"])]
    pattern = r.choice(["solid", "solid", "saddle", "piebald"])
    if "blackneck" in low:
        coat, second, pattern = COATS["white"], COATS["black"], "chest"
    quadruped(d, r, name, body=(72, 64, 28, 14), head=(34, 42, 11), legs=(26, 6), coat=coat,
              second=second, pattern=pattern, ear="flop" if "nubian" in low else "side", tail="up",
              snout=1.1, horns="back", fluffy=("angora" in low or "cashmere" in low))
    L(d, [(24, 50), (26, 58)], _shade(coat, 0.6), 4)  # 수염


def draw_camel(d, r, name):
    low = name.lower()
    coat = COATS["tan"] if r.random() < 0.7 else COATS["cream"]
    hump = 2 if "bactrian" in low else 1
    quadruped(d, r, name, body=(74, 62, 30, 14), head=(26, 26, 9), legs=(34, 6), coat=coat,
              second=coat, pattern="solid", ear="side", tail="tuft", snout=1.6, neck=1, hump=hump)


def draw_llama(d, r, name):
    coat = COATS[r.choice(["white", "cream", "brown", "black", "tan"])]
    quadruped(d, r, name, body=(74, 66, 26, 15), head=(38, 18, 9), legs=(26, 7), coat=coat,
              second=coat, pattern="solid", ear="up", tail="bob", snout=1.0, fluffy=True)
    R(d, 32, 18, 46, 66, coat, r=6)


def draw_reindeer(d, r, name):
    quadruped(d, r, name, body=(72, 66, 30, 15), head=(34, 44, 11), legs=(28, 7), coat=COATS["brown"],
              second=COATS["white"], pattern="chest", ear="side", tail="bob", snout=1.2, antler=True)


def draw_rabbit(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["white", "brown", "gray", "black", "cream", "tan", "silver"])
    second = COATS["white"] if coat != COATS["white"] else COATS["black"]
    pattern = r.choice(["solid", "solid", "piebald", "chest"])
    if "dutch" in low:
        coat, second, pattern = COATS["black"], COATS["white"], "belt"
    if "himalayan" in low or "californian" in low:
        coat, pattern = COATS["white"], "mask"
        second = COATS["black"]
    if "new zealand white" in low or "hotot" in low or "hermelin" in low:
        coat, pattern = COATS["white"], "solid"
    lop = "lop" in low
    fluffy = "angora" in low or "lionhead" in low or "wooly" in low or "fuzzy" in low
    E(d, 96, 74, 9, 8, (250, 250, 250))
    E(d, 74, 76, 30, 22, coat)
    if fluffy:
        for k in range(10):
            E(d, 74 + 26 * __import__("math").cos(k * 0.63), 76 + 18 * __import__("math").sin(k * 0.63),
              10, 10, coat)
    if pattern == "piebald":
        E(d, 80, 70, 12, 9, second)
    if pattern == "belt":
        R(d, 62, 54, 76, 98, second, r=6)
    E(d, 70, 98, 10, 4, _shade(coat, 0.8))
    E(d, 44, 66, 15, 14, coat)
    if lop:
        E(d, 54, 74, 6, 16, _shade(coat, 0.8))
    else:
        R(d, 46, 24, 56, 60, coat, r=5)
        R(d, 57, 28, 66, 62, _shade(coat, 0.8), r=5)
    if pattern == "mask":
        E(d, 32, 70, 6, 5, second)
    E(d, 40, 62, 2.5, 2.5, (20, 18, 16))
    E(d, 31, 70, 2.5, 2, (200, 110, 120))


def draw_rodent(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["gold", "cream", "gray", "brown", "white", "tan", "black"])
    guinea = "guinea" in low or "skinny" in low
    if "skinny" in low:
        coat = COATS["pink"]
    E(d, 66, 76, 34 if guinea else 28, 22 if guinea else 20, coat)
    if "abyssinian" in low or "peruvian" in low:
        for k in range(8):
            E(d, 50 + k * 6, 60 + (k % 2) * 4, 7, 7, _shade(coat, 0.9))
    if not guinea and "hamster" not in low:
        L(d, [(92, 82), (110, 92), (118, 86)], _shade(coat, 0.8), 3)  # 꼬리
    if "chinchilla" in low or "degu" in low:
        coat2 = _shade(coat, 0.8)
        L(d, [(92, 78), (112, 70)], coat2, 8)
    E(d, 40, 70, 15, 14, coat)
    E(d, 46, 56, 6, 6, (230, 170, 170))
    E(d, 34, 66, 2.5, 2.5, (20, 18, 16))
    E(d, 26, 72, 2.5, 2, (200, 110, 120))
    E(d, 56, 96, 5, 3, (230, 170, 170))
    E(d, 80, 96, 5, 3, (230, 170, 170))


def draw_ferret(d, r, name):
    coat = COATS["cream"]
    R(d, 30, 60, 108, 82, coat, r=11)
    E(d, 30, 66, 13, 11, coat)
    E(d, 30, 64, 9, 4, COATS["brown"])
    L(d, [(104, 70), (120, 60)], COATS["brown"], 6)
    for x in (44, 92):
        R(d, x - 3, 78, x + 3, 92, COATS["brown"], r=2)
    E(d, 26, 63, 2, 2, (20, 18, 16))


# ---------------------------------------------------------------- 새
def bird(d, r, *, body, head, coat, bill, comb=None, tail=None, neck=0, leg=(232, 180, 40), legl=16,
         speck=None, wattle=None, crest=None):
    bx, by, brx, bry = body
    hx, hy, hr = head
    for x in (bx - 8, bx + 6):
        L(d, [(x, by + bry - 4), (x, by + bry + legl)], leg, 4)
        L(d, [(x, by + bry + legl), (x - 7, by + bry + legl)], leg, 3)
    if tail == "up":
        P(d, [(bx + brx - 10, by - 4), (bx + brx + 16, by - bry - 20), (bx + brx + 12, by + 4)], coat)
        P(d, [(bx + brx - 10, by), (bx + brx + 22, by - bry - 6), (bx + brx + 8, by + 8)], _shade(coat, 0.75))
    elif tail == "fan":
        for k in range(7):
            a = -1.2 + k * 0.4
            import math
            L(d, [(bx + brx - 8, by - 4), (bx + brx - 8 + 34 * math.cos(a), by - 4 + 34 * math.sin(a))],
              _shade(coat, 0.8 + 0.05 * (k % 2)), 10)
    elif tail == "flat":
        P(d, [(bx + brx - 6, by - 6), (bx + brx + 14, by - 10), (bx + brx - 2, by + 6)], _shade(coat, 0.8))
    E(d, bx, by, brx, bry, coat)
    if speck:
        for _ in range(16):
            E(d, bx + r.uniform(-brx * 0.8, brx * 0.8), by + r.uniform(-bry * 0.7, bry * 0.7), 2.5, 2.5, speck)
    if neck:
        R(d, hx - 6, hy, hx + 7, by - bry * 0.3, coat, r=6)
    E(d, hx, hy, hr, hr, coat)
    if comb:
        for k in range(3):
            E(d, hx - 4 + k * 5, hy - hr - 1, 4, 5, comb)
    if crest:
        E(d, hx + 2, hy - hr, hr * 0.8, hr * 0.6, crest)
    if wattle:
        E(d, hx - hr * 0.6, hy + hr * 0.9, 3.5, 5, wattle)
    if bill == "flat":
        R(d, hx - hr - 12, hy - 2, hx - hr + 4, hy + 4, (240, 150, 40), r=3)
    else:
        P(d, [(hx - hr + 2, hy - 3), (hx - hr - 8, hy + 1), (hx - hr + 2, hy + 4)], (230, 180, 60))
    E(d, hx - 2, hy - 2, 2.5, 2.5, (20, 18, 16))


def draw_chicken(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["white", "red", "brown", "black", "gold", "cream", "gray"])
    speck = COATS["black"] if r.random() < 0.3 else None
    if "rhode" in low:
        coat = (150, 50, 30)
    if any(w in low for w in ("ogye", "cemani", "australorp", "java", "jersey giant")):
        coat, speck = COATS["black"], None
    if "silkie" in low:
        coat = COATS["white"]
    if "plymouth" in low or "dominique" in low or "marans" in low:
        coat, speck = COATS["gray"], COATS["black"]
    crest = coat if any(w in low for w in ("polish", "houdan", "spitzhauben", "silkie")) else None
    bird(d, r, body=(66, 72, 30, 22), head=(40, 44, 11), coat=coat, bill="cone",
         comb=(210, 40, 40), tail="up", neck=1, wattle=(210, 40, 40), speck=speck, crest=crest,
         legl=18 if "shamo" not in low and "aseel" not in low and "malay" not in low else 26,
         leg=(60, 60, 60) if ("ogye" in low or "cemani" in low or "silkie" in low) else (232, 180, 40))
    if "onagadori" in low:
        L(d, [(96, 60), (118, 90), (124, 124)], _shade(coat, 0.6), 6)


def draw_duck(d, r, name):
    low = name.lower()
    coat = _coat(name, r, ["white", "brown", "gray", "cream", "black"])
    if "rouen" in low or "saxony" in low:
        coat = COATS["brown"]
    if "cayuga" in low:
        coat = COATS["black"]
    if "khaki" in low:
        coat = COATS["tan"]
    runner = "runner" in low
    bird(d, r, body=(66, 74 if not runner else 70, 32 if not runner else 18, 18 if not runner else 28),
         head=(38, 44 if not runner else 26, 11), coat=coat, bill="flat", tail="flat", neck=1,
         leg=(240, 150, 40), legl=10)
    if "rouen" in low or "saxony" in low:
        E(d, 38, 44, 11, 11, (40, 110, 70))
    if "muscovy" in low:
        E(d, 34, 46, 6, 5, (210, 40, 40))
    if "crested" in low:
        E(d, 40, 32, 8, 6, coat)


def draw_goose(d, r, name):
    low = name.lower()
    coat = COATS["white"] if r.random() < 0.6 else COATS["gray"]
    if "toulouse" in low or "african" in low or "landes" in low or "pilgrim" in low:
        coat = COATS["gray"]
    if "buff" in low:
        coat = COATS["cream"]
    bird(d, r, body=(70, 80, 32, 20), head=(34, 26, 10), coat=coat, bill="cone", tail="flat",
         neck=1, leg=(240, 150, 40), legl=10)
    if "chinese" in low or "african" in low:
        E(d, 26, 20, 5, 5, (60, 50, 40))
    if "sebastopol" in low:
        for k in range(5):
            E(d, 76 + k * 7, 72 + (k % 2) * 6, 8, 10, (250, 250, 250))


def draw_turkey(d, r, name):
    low = name.lower()
    coat = COATS["white"] if "white" in low or "royal" in low else COATS["brown"]
    if "black" in low:
        coat = COATS["black"]
    if "bourbon" in low:
        coat = COATS["chestnut"]
    if "narragansett" in low:
        coat = COATS["gray"]
    bird(d, r, body=(64, 76, 28, 22), head=(38, 44, 8), coat=coat, bill="cone", tail="fan",
         neck=1, wattle=(210, 40, 40), legl=16, leg=(200, 120, 110))
    E(d, 38, 44, 8, 8, (200, 70, 80))


def draw_quail(d, r, name):
    low = name.lower()
    if "peafowl" in low:
        bird(d, r, body=(60, 74, 24, 18), head=(38, 40, 8), coat=(30, 80, 170), bill="cone", tail="fan",
             neck=1, crest=(30, 80, 170), legl=18, leg=(150, 150, 150))
        for k in range(5):
            E(d, 96 + k * 4, 50 + k * 8, 3, 3, (60, 170, 80))
        return
    if "guinea" in low:
        bird(d, r, body=(66, 74, 30, 22), head=(40, 48, 8), coat=(70, 70, 80), bill="cone", tail=None,
             speck=(240, 240, 240), legl=16, leg=(200, 120, 80), crest=(220, 200, 160))
        return
    bird(d, r, body=(66, 78, 28, 20), head=(42, 60, 10), coat=COATS["tan"], bill="cone", tail=None,
         speck=COATS["brown"], legl=10, leg=(200, 150, 110))


def draw_pigeon(d, r, name):
    low = name.lower()
    coat = COATS["gray"] if r.random() < 0.6 else COATS["white"]
    if "maltese" in low or "king" in low:
        coat = COATS["white"]
    tail = "fan" if "fantail" in low or "peacock" in low else "flat"
    bird(d, r, body=(66, 72, 30, 20), head=(42, 46, 10), coat=coat, bill="cone", tail=tail,
         legl=12, leg=(210, 90, 90))
    if coat == COATS["gray"]:
        E(d, 46, 58, 10, 7, (90, 140, 120))
    if "pouter" in low:
        E(d, 48, 60, 16, 14, coat)
    if "jacobin" in low or "frill" in low:
        E(d, 44, 46, 14, 14, coat)


# ---------------------------------------------------------------- 그 밖
def draw_fish(d, r, name):
    low = name.lower()
    d.rectangle((0, 0, S, S), fill=(222, 238, 248))
    koi = "koi" in low or "kohaku" in low or "sanshoku" in low or "utsuri" in low
    main = (240, 120, 40) if not koi else (250, 250, 245)
    if "shubunkin" in low:
        main = (150, 160, 190)
    fancy = not koi and any(w in low for w in ("oranda", "ranchu", "ryukin", "telescope", "bubble",
                                               "celestial", "pearl"))
    if fancy:
        P(d, [(86, 64), (122, 36), (112, 64), (122, 96)], (250, 160, 80))
        E(d, 64, 64, 30, 24, main)
    else:
        P(d, [(92, 64), (120, 44), (114, 64), (120, 84)], main)
        E(d, 60, 64, 36, 16, main)
    if koi:
        for _ in range(3):
            E(d, 60 + r.uniform(-20, 20), 60 + r.uniform(-6, 6), 9, 6, (220, 40, 30))
        if "showa" in low or "utsuri" in low or "taisho" in low:
            for _ in range(3):
                E(d, 60 + r.uniform(-22, 22), 62 + r.uniform(-6, 6), 6, 5, (30, 30, 30))
    if "oranda" in low or "ranchu" in low:
        E(d, 40, 54, 12, 10, (250, 170, 90))
    eye_r = 6 if ("telescope" in low or "celestial" in low) else 3
    E(d, 36, 60, eye_r, eye_r, (30, 26, 24))
    if "bubble" in low:
        E(d, 38, 72, 9, 7, (255, 220, 180))
    if "pearl" in low:
        for k in range(12):
            E(d, 52 + (k % 4) * 8, 56 + (k // 4) * 7, 2, 2, (255, 230, 200))


def draw_bee(d, r, name):
    low = name.lower()
    E(d, 58, 46, 16, 10, (210, 230, 250))
    E(d, 76, 44, 14, 9, (210, 230, 250))
    E(d, 74, 70, 28, 18, (230, 170, 40))
    for x in (64, 78, 92):
        R(d, x - 3, 54, x + 3, 86, (40, 30, 20), r=2)
    E(d, 40, 70, 12, 12, (40, 30, 20))
    if "asian" in low:
        E(d, 74, 70, 26, 14, (200, 140, 50))


def draw_silkworm(d, r, name):
    d.rectangle((0, 0, S, S), fill=(234, 244, 226))
    P(d, [(10, 100), (64, 70), (122, 100), (64, 116)], (110, 170, 80))
    for k in range(8):
        E(d, 30 + k * 9, 82 - (k % 2) * 2, 8, 9, (245, 242, 232))
    E(d, 24, 80, 7, 7, (230, 224, 210))
    E(d, 22, 78, 1.8, 1.8, (40, 40, 40))


DRAW = {
    "dog": draw_dog, "cat": draw_cat, "horse": draw_horse, "donkey": draw_donkey, "cow": draw_cow,
    "buffalo": draw_buffalo, "pig": draw_pig, "sheep": draw_sheep, "goat": draw_goat,
    "camel": draw_camel, "llama": draw_llama, "reindeer": draw_reindeer, "rabbit": draw_rabbit,
    "rodent": draw_rodent, "ferret": draw_ferret, "chicken": draw_chicken, "duck": draw_duck,
    "goose": draw_goose, "turkey": draw_turkey, "quail": draw_quail, "pigeon": draw_pigeon,
    "fish": draw_fish, "bee": draw_bee, "silkworm": draw_silkworm,
    "tropfish": draw_fish,  # v0.12 열대어·해수어도 같은 물고기 그림
}
from sprites_extra import EXTRA  # noqa: E402  v0.6: 우주·세계 지리·공룡
DRAW.update(EXTRA)

BG = (250, 250, 247)


def draw_card(kind, name, connection=False):
    r = _rng(kind + ":" + name)
    img = Image.new("RGB", (S, S), BG)
    d = ImageDraw.Draw(img)
    if connection:
        # 연결 카드: 묶음을 나타내도록 옅은 원 배경 위에 그린다
        d.ellipse((6, 6, S - 6, S - 6), fill=(232, 236, 246))
    DRAW.get(kind, draw_dog)(d, r, name)
    if connection:
        d.ellipse((S - 40, S - 40, S - 6, S - 6), fill=(70, 110, 210))
        d.rectangle((S - 30, S - 25, S - 16, S - 21), fill=(255, 255, 255))
        d.rectangle((S - 25, S - 30, S - 21, S - 16), fill=(255, 255, 255))
    return img.resize((32, 32), Image.Resampling.BOX)
