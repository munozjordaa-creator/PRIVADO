"""Mockup of the in-game screen: isometric coast fight + HUD. 448x252 logical, x3."""
import os as _os
AQUI = _os.path.dirname(_os.path.abspath(__file__))  # carpeta de los scripts
IMAGENES = _os.path.join(AQUI, '..', 'imagenes', '')  # donde se guardan las imágenes
import sys, math
import numpy as np
from PIL import Image, ImageDraw

GDD = IMAGENES
sys.path.insert(0, AQUI)
from px import draw_text, draw_text_centered, text_width, hexc, add_outline, upscale, sprite_from_ascii

W, H = 448, 252
SCALE = 3


def P(h, a=255):
    return hexc(h, a)


def col(h):
    return np.array(hexc(h), float)


# ---------------------------------------------------------------- noise
def value_noise(w, h, cell, seed):
    r = np.random.default_rng(seed)
    g = r.random((h // cell + 3, w // cell + 3))
    ys = np.arange(h) / cell
    xs = np.arange(w) / cell
    y0 = np.floor(ys).astype(int)
    x0 = np.floor(xs).astype(int)
    fy = ys - y0
    fx = xs - x0
    fy = (fy * fy * (3 - 2 * fy))[:, None]
    fx = (fx * fx * (3 - 2 * fx))[None, :]
    a = g[y0][:, x0]
    b = g[y0][:, x0 + 1]
    c = g[y0 + 1][:, x0]
    d = g[y0 + 1][:, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def iso_noise(cell, seed):
    return value_noise(W, H * 2, cell, seed)[::2]


def fbm(seed):
    return iso_noise(40, seed) * 0.5 + iso_noise(14, seed + 1) * 0.3 + iso_noise(5, seed + 2) * 0.2


Y, X = np.mgrid[0:H, 0:W].astype(float)
N1, N2, N3 = fbm(3), fbm(11), fbm(23)
rnd = np.random.default_rng(5).random((H, W))
rng = np.random.default_rng(42)

# ---------------------------------------------------------------- terrain
shore = 205 - 0.5 * X + 12 * (N1 - 0.5) + 3 * np.sin(X / 11.0)
D = Y - shore  # < 0 sea, > 0 land

sea_deep, sea_shallow, foam = col('#163150'), col('#2f6d8c'), col('#a9d4e2')
wet = col('#8c7656')
sand_d, sand, sand_l = col('#bba06e'), col('#d3ba86'), col('#e2cf9f')
grass_d, grass, grass_l = col('#3d5c2c'), col('#527636'), col('#668c42')

depth = np.clip(-D / 70.0, 0, 1)[..., None]
seac = (sea_shallow * (1 - depth) + sea_deep * depth) * (0.9 + 0.2 * N2[..., None])
sandc = np.where((N2 > 0.56)[..., None], sand_l, np.where((N2 < 0.42)[..., None], sand_d, sand))
grassc = np.where((N3 > 0.58)[..., None], grass_l, np.where((N3 < 0.42)[..., None], grass_d, grass))
gmix = np.clip((D - 50 - 18 * (N3 - 0.5)) / 6, 0, 1)
landc = sandc * (1 - gmix[..., None]) + grassc * gmix[..., None]
landc = np.where(((D >= 0) & (D < 7 + 3 * N2))[..., None], wet * (0.94 + 0.12 * N2[..., None]), landc)
out = np.where((D < 0)[..., None], seac, landc)

# speckles: pebbles on sand, blades on grass
out[(D > 8) & (gmix < 0.5) & (rnd > 0.982)] = sand_d * 0.82
out[(gmix > 0.6) & (rnd < 0.035)] = grass_l * 1.12
out[(gmix > 0.6) & (rnd > 0.975)] = grass_d * 0.85
# waves and shore foam
phase = (-D + 7 * (N2 - 0.5)) % 15
wm = (D < -3) & (phase < 1.0) & (N1 > 0.42)
out[wm] = out[wm] * 0.45 + foam * 0.55
sf = (D >= -2.2) & (D < 0)
out[sf] = foam * 0.92

world = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
d = ImageDraw.Draw(world)


def shore_y(x):
    return 205 - 0.5 * x


# ---------------------------------------------------------------- props
def draw_pier(A, B, w=(6, -3)):
    ax, ay = A
    bx, by = B
    wx, wy = w
    n = 5
    for i in range(n + 1):
        t = i / n
        cx, cy = ax + (bx - ax) * t, ay + (by - ay) * t
        for s in (-1, 1):
            qx, qy = cx + s * wx * 0.8, cy + s * wy * 0.8
            d.line([(qx, qy), (qx, qy + 7)], fill=P('#2e1e12'), width=2)
    # side face (front edge, facing the viewer)
    side = [(ax - wx, ay - wy), (bx - wx, by - wy), (bx - wx, by - wy + 2), (ax - wx, ay - wy + 2)]
    d.polygon(side, fill=P('#4a3020'))
    top = [(ax + wx, ay + wy), (bx + wx, by + wy), (bx - wx, by - wy), (ax - wx, ay - wy)]
    d.polygon(top, fill=P('#7d5834'))
    L = math.hypot(bx - ax, by - ay)
    steps = int(L / 2.0)
    for i in range(steps):
        if i % 2:
            continue
        t = i / steps
        cx, cy = ax + (bx - ax) * t, ay + (by - ay) * t
        d.line([(cx + wx, cy + wy), (cx - wx, cy - wy)], fill=P('#5e4026'))
    d.line([(ax + wx, ay + wy), (bx + wx, by + wy)], fill=P('#a0764a'))
    # mooring post with rope at the end
    d.rectangle([bx - 1, by - 6, bx + 1, by], fill=P('#4a3020'))
    d.point([(bx - 1, by - 6), (bx, by - 6)], fill=P('#8a6a44'))


def draw_rock(x, y, s):
    pts = [(x - s, y), (x - s * 0.6, y - s * 0.75), (x + s * 0.2, y - s * 0.95), (x + s, y - s * 0.35),
           (x + s * 0.8, y + s * 0.25), (x - s * 0.5, y + s * 0.3)]
    d.polygon(pts, fill=P('#6c6874'), outline=P('#2a2630'))
    top = [(x - s * 0.7, y - s * 0.15), (x - s * 0.45, y - s * 0.62), (x + s * 0.15, y - s * 0.78),
           (x + s * 0.45, y - s * 0.42), (x, y - s * 0.12)]
    d.polygon(top, fill=P('#98949e'))


def draw_wreck(x, y):
    hull = [(x - 22, y + 3), (x - 15, y - 5), (x + 15, y - 20), (x + 25, y - 21), (x + 19, y - 10), (x - 10, y + 5)]
    d.polygon(hull, fill=P('#6a4428'), outline=P('#2a180c'))
    inner = [(x - 15, y - 1), (x - 11, y - 5), (x + 15, y - 17), (x + 20, y - 17), (x + 15, y - 10), (x - 8, y + 1)]
    d.polygon(inner, fill=P('#3a2414'))
    for k in range(-9, 16, 5):
        d.line([(x + k, y - k * 0.5 - 6), (x + k + 1, y - k * 0.5)], fill=P('#8a5a34'))
    d.line([(x - 20, y + 2), (x + 23, y - 20)], fill=P('#9a6a3e'))
    d.line([(x + 3, y - 7), (x + 9, y - 23)], fill=P('#5a3a22'), width=2)
    d.point([(x + 9, y - 24), (x + 10, y - 24)], fill=P('#7a5232'))


def draw_tuft(x, y, c):
    d.point([(x, y), (x - 1, y - 1), (x + 1, y - 1), (x, y - 2)], fill=c)


def draw_weed(x, y):
    d.line([(x, y), (x + 2, y - 1), (x + 4, y)], fill=P('#2f5a2c'))
    d.point((x + 1, y + 1), fill=P('#3f6e36'))


draw_pier((108, 158), (44, 126))
draw_wreck(84, 194)
for (x, y, s) in ((150, 120, 6), (160, 124, 4), (212, 66, 5), (318, 112, 7), (330, 116, 4), (382, 150, 9),
                  (64, 150, 4), (270, 46, 5), (420, 88, 6), (360, 40, 4)):
    draw_rock(x, y, s)
for _ in range(220):
    x, y = int(rng.integers(2, W - 2)), int(rng.integers(3, H - 1))
    if gmix[y, x] > 0.8:
        draw_tuft(x, y, P('#7aa24e') if rng.random() > 0.4 else P('#2f4a22'))
for _ in range(40):
    x, y = int(rng.integers(2, W - 6)), int(rng.integers(3, H - 2))
    if 0 <= D[y, x] < 9:
        draw_weed(x, y)

# ---------------------------------------------------------------- sprites
PLAYER = [
    "........HHH.........",
    ".......HhhhH........",
    "......dhhhhhd.......",
    "......dsssssd.......",
    "......gqgggqg.......",
    "......sggSggs.......",
    "......bsssssb.......",
    "......bbBBBbb.......",
    "......bbbSbbb.......",
    ".......bbbbb........",
    "....ffffbbbffff.....",
    "...cfFfffFfffFffc...",
    "..cCrrrlrrrrlrrrCc..",
    "..cCnwnlnwnwlnwrrrls",
    "..cCrrwrlmmlrwrRRRlS",
    "..cCrRrwrrrrwrRCc...",
    "..cCrnwnwnwnwnnCcc..",
    ".ccClLLyLLM123MCcc..",
    ".ccCsppppPppppPCcc..",
    ".cyyyppppPppppPCccc.",
    ".cMmCpppPPppppPCccc.",
    "cMmcCpppPCpppPCCccc.",
    "MmccCpppPCpppPCCcccc",
    "mcccCpppPCpppPCCcccc",
    ".CccCpppPCpppPCCcccC",
    "..CcCpppP.pppP.CccC.",
    ".....pppP.pppP......",
    ".....KKKK.KKKK......",
    ".....kkkk.kkkk......",
    "....kkkkk.kkkkk.....",
]
PLAYER_PAL = {
    'H': P('#7a4a2a'), 'h': P('#4a2c1a'), 'd': P('#33201a'), 's': P('#d9a27a'), 'S': P('#b57b57'),
    'g': P('#141418'), 'q': P('#7a8ca8'), 'b': P('#5a3520'), 'B': P('#3e2416'),
    'f': P('#8a9c76'), 'F': P('#5c7050'), 'r': P('#c23b2c'), 'R': P('#8e2a20'), 'w': P('#f2ece0'),
    'n': P('#2f7a46'), 'c': P('#2f5a34'), 'C': P('#21422a'), 'l': P('#7a4a2a'), 'L': P('#4f2f19'),
    'm': P('#e4e8ee'), 'M': P('#8a919c'), 'p': P('#5f6440'), 'P': P('#454a2e'), 'k': P('#3a2618'),
    'K': P('#5a3a22'), 'y': P('#e8c050'), '1': P('#2a6a3a'), '2': P('#ff4a3a'), '3': P('#4aa8ff'),
}

CRAB = [
    "AA...........AA",
    "A.A.........A.A",
    ".AA..e...e..AA.",
    "...A.l...l.A...",
    "....sssssss....",
    "...sSSSSSSSs...",
    "..sSSsSSSsSSs..",
    "..sSSSSSSSSSs..",
    "...sssssssss...",
    "..l.l.l.l.l.l..",
    ".l.l.......l.l.",
]
CRAB_PAL = {'A': P('#8a52a6'), 's': P('#5e3c76'), 'S': P('#3a2448'), 'l': P('#2a1a36'), 'e': P('#ffb0f4')}

DROWNED = [
    "....hhhh....",
    "...hhhhhh...",
    "..hvssssh...",
    "..vseSSes...",
    "...sssSss...",
    "...sSkkSs...",
    "....ssss....",
    "..bwbwbwbw..",
    ".sbwbwbwbws.",
    "ssbwbwbwbwss",
    "s.wbwbwbwb.s",
    "v.bwbwbwbw.v",
    "s.wbwbwbwb.s",
    "..dddddddd..",
    "..dddd.ddd..",
    "..ddd..ddd..",
    "..ddd..ddd..",
    "..ddd..ddd..",
    "..ssS..sSs..",
]
DROWNED_PAL = {'h': P('#22302e'), 'v': P('#3f7a3a'), 's': P('#8fb3a0'), 'S': P('#62857a'), 'k': P('#1a1a20'),
               'e': P('#ffb0f4'), 'b': P('#2c3e5a'), 'w': P('#9aa6b6'), 'd': P('#2a2a36')}


def make(rows, pal):
    spr = sprite_from_ascii(rows, pal)
    pad = Image.new('RGBA', (spr.width + 2, spr.height + 2), (0, 0, 0, 0))
    pad.alpha_composite(spr, (1, 1))
    return add_outline(pad)


EMISSIVE = []  # (x, y, rgba, glow)


def place(img, rows, pal, fx, fy, emissive=('e',), cut=None):
    """Paste sprite with feet at (fx, fy). Returns its top-left. cut: hide rows below this screen y."""
    spr = make(rows, pal)
    x0, y0 = fx - spr.width // 2, fy - spr.height + 1
    if cut is not None:
        a = np.array(spr)
        a[max(0, cut - y0):, :, 3] = 0
        spr = Image.fromarray(a, 'RGBA')
    sh = Image.new('RGBA', world.size, (0, 0, 0, 0))
    if cut is None:
        ImageDraw.Draw(sh).ellipse([fx - spr.width // 2 + 1, fy - 2, fx + spr.width // 2 - 1, fy + 2],
                                   fill=(10, 6, 16, 110))
        img.alpha_composite(sh)
    img.alpha_composite(spr, (x0, y0))
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in emissive and (cut is None or y0 + 1 + j < cut):
                EMISSIVE.append((x0 + 1 + i, y0 + 1 + j, pal[ch]))
    return x0, y0, spr


PLAYER_FEET = (196, 152)
CRAB_A, CRAB_B, CRAB_C = (248, 121), (288, 93), (262, 162)
_dx = 222
_col = D[:, _dx]
DROWN_W = (_dx, int(np.argmin(np.abs(_col + 8))))
ELITE = (326, 82)

actors = [
    ('crab', CRAB_B), ('drown_w', DROWN_W), ('elite', ELITE), ('crab', CRAB_A), ('player', PLAYER_FEET),
    ('crab', CRAB_C),
]
actors.sort(key=lambda a: a[1][1])

# loot on the ground (drawn before actors)
LOOT = {
    'ring': (116, 176), 'sword': (238, 196), 'boots': (318, 150), 'coins': (112, 214),
}
rx, ry = LOOT['ring']
d.point([(rx - 1, ry - 1), (rx, ry - 2), (rx + 1, ry - 1), (rx - 1, ry), (rx + 1, ry), (rx, ry + 1)], fill=P('#e8c050'))
d.point((rx, ry - 3), fill=P('#ff5a3a'))
sx, sy = LOOT['sword']
d.line([(sx - 5, sy + 2), (sx + 4, sy - 2)], fill=P('#d8dde4'))
d.line([(sx - 3, sy - 1), (sx - 2, sy + 2)], fill=P('#e8c050'))
d.point((sx - 6, sy + 3), fill=P('#5a3a22'))
bx_, by_ = LOOT['boots']
d.rectangle([bx_ - 3, by_ - 3, bx_ - 1, by_], fill=P('#5a3a22'))
d.rectangle([bx_ - 3, by_ - 1, bx_ + 1, by_], fill=P('#5a3a22'))
d.rectangle([bx_ + 1, by_ - 4, bx_ + 3, by_ - 1], fill=P('#6a4428'))
d.rectangle([bx_ + 1, by_ - 2, bx_ + 5, by_ - 1], fill=P('#6a4428'))
cx_, cy_ = LOOT['coins']
for (ox, oy) in ((0, 0), (2, 0), (1, -1), (-2, 1), (3, 1), (0, 1)):
    d.point((cx_ + ox, cy_ + oy), fill=P('#f2d23c') if (ox + oy) % 2 else P('#b8901e'))

positions = {}
for kind, (fx, fy) in actors:
    if kind == 'player':
        positions['player'] = place(world, PLAYER, PLAYER_PAL, fx, fy, emissive=('2', '3'))
    elif kind == 'crab':
        positions.setdefault('crabs', []).append(place(world, CRAB, CRAB_PAL, fx, fy))
    elif kind == 'drown_w':
        # emerging from the water: only the upper body shows
        positions['drown_w'] = place(world, DROWNED, DROWNED_PAL, fx, fy, cut=fy - 9)
        wd = ImageDraw.Draw(world)
        wd.ellipse([fx - 9, fy - 12, fx + 9, fy - 6], outline=P('#a9d4e2'))
        wd.line([(fx - 12, fy - 9), (fx - 10, fy - 9)], fill=P('#a9d4e2'))
        wd.line([(fx + 10, fy - 8), (fx + 13, fy - 8)], fill=P('#a9d4e2'))
    elif kind == 'elite':
        positions['elite'] = place(world, DROWNED, DROWNED_PAL, fx, fy)

# ---------------------------------------------------------------- lighting
arr = np.array(world.convert('RGB'), float)
lx, ly = PLAYER_FEET[0], PLAYER_FEET[1] - 12
dist = np.hypot(X - lx, (Y - ly) * 1.5)
lp = np.clip((122 - dist) / (122 - 34), 0, 1)
lp = lp * lp * (3 - 2 * lp)

px0, py0 = positions['player'][0], positions['player'][1]
BEAM = (px0 + 22, py0 + 15, ELITE[0] - 3, ELITE[1] - 15)


def seg_dist(x0, y0, x1, y1):
    vx, vy = x1 - x0, y1 - y0
    t = np.clip(((X - x0) * vx + (Y - y0) * vy) / (vx * vx + vy * vy), 0, 1)
    return np.hypot(X - (x0 + t * vx), Y - (y0 + t * vy))


db = seg_dist(*BEAM)
lb = 0.7 * np.exp(-(db / 16.0) ** 2)
lpil = 0.45 * np.exp(-(np.hypot(X - rx, (Y - ry) * 1.5) / 14) ** 2)
L = np.minimum(0.36 + 0.7 * lp + lb + lpil, 1.12)
warm = np.stack([1 + 0.10 * lp + 0.12 * lb, 1 + 0.03 * lp + 0.06 * lb, 1 - 0.08 * lp - 0.1 * lb], -1)
arr = arr * L[..., None] * warm
fogn = iso_noise(26, 91) * 0.6 + iso_noise(9, 92) * 0.4
fog_amt = np.clip((1 - np.minimum(L, 1)) * 1.05 + 0.10 * (D < 0), 0, 0.82) * (0.5 + 0.75 * fogn)
fog_amt = np.clip(fog_amt, 0, 0.85)
arr = arr * (1 - fog_amt[..., None]) + col('#2a1840') * fog_amt[..., None]

# beam: additive light
core = np.clip(1.6 - db, 0, 1)
g1 = np.exp(-(db / 2.4) ** 2)
g2 = 0.35 * np.exp(-(db / 7.0) ** 2)
arr += (core[..., None] * np.array([255, 255, 245]) + g1[..., None] * np.array([255, 205, 95]) * 0.85
        + g2[..., None] * np.array([255, 150, 50]))
for (cx, cy, r, k) in ((BEAM[0], BEAM[1], 6.0, 1.0), (BEAM[2], BEAM[3], 7.0, 0.6)):
    rr = np.hypot(X - cx, Y - cy)
    arr += (np.exp(-(rr / r) ** 2) * k)[..., None] * np.array([255, 215, 120])

# legendary light pillar
pil = np.clip(1.2 - np.abs(X - rx) / 2.4, 0, 1) * np.clip((Y - (ry - 52)) / 52, 0, 1) * (Y <= ry)
arr += (pil * 1.1)[..., None] * np.array([255, 140, 40])

frame = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
fd = ImageDraw.Draw(frame)

# emissive pixels (eyes, radiobaliza lights) with a small halo
halo = Image.new('RGBA', frame.size, (0, 0, 0, 0))
hd = ImageDraw.Draw(halo)
for (x, y, c) in EMISSIVE:
    hd.ellipse([x - 2, y - 2, x + 2, y + 2], fill=c[:3] + (70,))
frame.alpha_composite(halo)
for (x, y, c) in EMISSIVE:
    fd.point((x, y), fill=c)

# elite: shadow-shield aura
ex0, ey0, espr = positions['elite']
a = np.array(espr)[:, :, 3] > 0
pad = np.pad(a, 2)
ring = np.zeros_like(pad)
for oy in range(-2, 3):
    for ox in range(-2, 3):
        if abs(ox) + abs(oy) <= 2:
            ring |= np.roll(np.roll(pad, oy, 0), ox, 1)
ring &= ~pad
aura = np.zeros(ring.shape + (4,), np.uint8)
aura[ring] = (176, 92, 255, 150)
frame.alpha_composite(Image.fromarray(aura, 'RGBA'), (ex0 - 2, ey0 - 2))

# hit sparks along the beam
for (hx, hy) in ((CRAB_A[0], CRAB_A[1] - 7), (CRAB_B[0], CRAB_B[1] - 7)):
    for (ox, oy) in ((0, -3), (3, 0), (-3, 1), (2, 3), (-2, -2), (0, 4)):
        fd.point((hx + ox, hy + oy), fill=P('#fff3c4'))

# rain (storm difficulty)
rr_ = np.random.default_rng(9)
rain = Image.new('RGBA', frame.size, (0, 0, 0, 0))
rdd = ImageDraw.Draw(rain)
for _ in range(170):
    x, y = int(rr_.integers(0, W + 20)), int(rr_.integers(-6, H))
    rdd.line([(x, y), (x - 2, y + 5)], fill=(170, 190, 220, 70))
frame.alpha_composite(rain)

# ---------------------------------------------------------------- tiny font for numbers
TINY = {
    '0': ["111", "101", "101", "101", "111"], '1': ["010", "110", "010", "010", "111"],
    '2': ["111", "001", "111", "100", "111"], '3': ["111", "001", "011", "001", "111"],
    '4': ["101", "101", "111", "001", "001"], '5': ["111", "100", "111", "001", "111"],
    '6': ["111", "100", "111", "101", "111"], '7': ["111", "001", "010", "010", "010"],
    '8': ["111", "101", "111", "101", "111"], '9': ["111", "101", "111", "001", "111"],
}


def tiny(img, x, y, s, c, outline=None):
    pts = []
    for ch in s:
        for j, row in enumerate(TINY[ch]):
            for i, v in enumerate(row):
                if v == '1':
                    pts.append((x + i, y + j))
        x += 4
    dr = ImageDraw.Draw(img)
    if outline:
        sp = set(pts)
        for (px_, py_) in pts:
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1):
                    if (px_ + ox, py_ + oy) not in sp:
                        dr.point((px_ + ox, py_ + oy), fill=outline)
    dr.point(pts, fill=c)


# enemy health bars and damage numbers
def hpbar(cx, top, frac, w=14):
    fd.rectangle([cx - w // 2 - 1, top - 1, cx + w // 2, top + 2], fill=P('#120a12'))
    fd.rectangle([cx - w // 2, top, cx - w // 2 + int((w - 1) * frac), top + 1], fill=P('#e0343c'))


hpbar(CRAB_A[0], CRAB_A[1] - 16, 0.35)
hpbar(CRAB_B[0], CRAB_B[1] - 16, 0.55)
hpbar(CRAB_C[0], CRAB_C[1] - 16, 1.0)
hpbar(ELITE[0], ELITE[1] - 26, 0.7, w=20)
hpbar(DROWN_W[0], DROWN_W[1] - 25, 1.0)
tiny(frame, CRAB_A[0] - 2, CRAB_A[1] - 27, '312', P('#ffe07a'), outline=P('#2a1606'))
tiny(frame, CRAB_B[0] - 2, CRAB_B[1] - 27, '298', P('#ffe07a'), outline=P('#2a1606'))
tiny(frame, ELITE[0] - 7, ELITE[1] - 38, '1450', P('#ff9a3a'), outline=P('#2a1606'))


# ---------------------------------------------------------------- loot labels
def loot_label(cx, y, text, c):
    w = text_width(text)
    fd.rectangle([cx - w // 2 - 3, y - 2, cx + w - w // 2 + 2, y + 8], fill=(10, 8, 14, 205))
    draw_text_centered(frame, cx, y, text, c)


loot_label(LOOT['ring'][0], LOOT['ring'][1] - 13, 'ANILLO DEL NÁUFRAGO', hexc('#ff8a1f'))
loot_label(LOOT['sword'][0], LOOT['sword'][1] - 14, 'FILO DE LA MAREA', hexc('#ecdf45'))
loot_label(LOOT['boots'][0], LOOT['boots'][1] - 15, 'BOTAS VELOCES', hexc('#4f8df7'))
loot_label(LOOT['coins'][0], LOOT['coins'][1] - 13, '85 DOBLONES', hexc('#f2e2b0'))

# ---------------------------------------------------------------- HUD
GOLD, BRONZE, BRONZE_D = P('#e8c050'), P('#8a6a32'), P('#4a3a1e')
IRON, IRON_L, IRON_D = P('#5a5f6b'), P('#8d939f'), P('#2e3038')
PANEL = (16, 12, 22, 215)
hud = ImageDraw.Draw(frame)

# mission (top left)
hud.rectangle([4, 4, 154, 37], fill=PANEL)
hud.rectangle([4, 4, 154, 37], outline=BRONZE)
draw_text(frame, 9, 8, 'MISIÓN', hexc('#e8c050'))
draw_text(frame, 9, 18, 'CAZA CANGREJOS DE BRUMA', hexc('#f4ecd8'))
draw_text(frame, 9, 27, '14/20', hexc('#8fd88a'))

# minimap (top right)
MX0, MY0, MS = 370, 4, 74
mm = np.zeros((MS, MS, 3))
my, mx = np.mgrid[0:MS, 0:MS].astype(float)
mshore = 52 - 0.5 * mx + 3 * np.sin(mx / 5.0)
mD = my - mshore
mm[:] = col('#557a3a')
mm[mD < 14] = col('#cdb482')
mm[mD < 0] = col('#24507a')
mm[(mD >= -1.2) & (mD < 0)] = col('#a9d4e2')
pcx, pcy = MS // 2, MS // 2 + 4
pdist = np.hypot(mx - pcx, (my - pcy) * 1.3)
light_far = np.hypot(mx + 30, (my - MS - 18) * 1.0)  # lighthouse light from the south-west
clear = np.clip((26 - pdist) / 10, 0, 1)
lit = np.clip((62 - light_far) / 4, 0, 1)
fogm = np.clip(1 - np.maximum(clear, lit), 0, 1) * 0.7
mm = mm * (1 - fogm[..., None]) + col('#2a1840') * fogm[..., None]
mm = mm * (1 + 0.25 * lit[..., None] * np.array([1, 0.8, 0.3]))
edge = (light_far > 60) & (light_far < 62.2)
mm[edge] = col('#ffd75e')
mini = Image.fromarray(np.clip(mm, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
md = ImageDraw.Draw(mini)
for (ex, ey) in ((pcx + 9, pcy - 6), (pcx + 15, pcy - 11), (pcx + 23, pcy - 16), (pcx - 7, pcy + 5), (pcx + 7, pcy - 17)):
    md.rectangle([ex, ey, ex + 1, ey + 1], fill=P('#ff4040'))
md.polygon([(pcx, pcy - 3), (pcx + 2, pcy + 2), (pcx, pcy + 1), (pcx - 2, pcy + 2)], fill=P('#ffffff'))
for (bx2, by2, on) in ((pcx + 22, pcy - 30, True), (pcx - 20, pcy - 24, False)):
    c = P('#ffd75e') if on else P('#8a8496')
    md.rectangle([bx2 - 1, by2 - 2, bx2 + 1, by2 + 2], fill=c)
    md.point([(bx2 - 2, by2 - 3), (bx2 + 2, by2 - 3), (bx2, by2 - 4)], fill=c)
frame.alpha_composite(mini, (MX0, MY0))
hud.rectangle([MX0 - 1, MY0 - 1, MX0 + MS, MY0 + MS], outline=BRONZE)
hud.rectangle([MX0 - 2, MY0 - 2, MX0 + MS + 1, MY0 + MS + 1], outline=BRONZE_D)
for (qx, qy) in ((MX0 - 2, MY0 - 2), (MX0 + MS - 2, MY0 - 2), (MX0 - 2, MY0 + MS - 2), (MX0 + MS - 2, MY0 + MS - 2)):
    hud.rectangle([qx, qy, qx + 3, qy + 3], fill=GOLD)

# radiobaliza next to the minimap: green off, red and blue on
RX0, RY0 = MX0 - 16, MY0 + 6
hud.line([(RX0 + 8, RY0 - 4), (RX0 + 8, RY0)], fill=IRON_L)
hud.point((RX0 + 8, RY0 - 5), fill=P('#ff4a3a'))
hud.rectangle([RX0, RY0, RX0 + 11, RY0 + 34], fill=P('#8f949c'))
hud.rectangle([RX0, RY0, RX0 + 11, RY0 + 34], outline=P('#1a1620'))
hud.line([(RX0 + 1, RY0 + 1), (RX0 + 10, RY0 + 1)], fill=P('#c9ced6'))
hud.rectangle([RX0 + 2, RY0 + 4, RX0 + 9, RY0 + 31], fill=P('#24262c'))
glow = Image.new('RGBA', frame.size, (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
for k, (cc, on) in enumerate((('#3ee06b', False), ('#ff4a3a', True), ('#4aa8ff', True))):
    cy = RY0 + 8 + k * 9
    c = P(cc)
    if on:
        gd.ellipse([RX0 + 1, cy - 4, RX0 + 10, cy + 5], fill=c[:3] + (90,))
    else:
        c = tuple(int(v * 0.35) for v in c[:3]) + (255,)
    gd.rectangle([RX0 + 4, cy - 1, RX0 + 7, cy + 2], fill=c)
    if on:
        gd.point((RX0 + 4, cy - 1), fill=P('#ffffff'))
frame.alpha_composite(glow)


# lanterns: life (bottom left) and Luz (bottom right)
def lantern(x, y, liquid, liquid_hi, liquid_dk, frac):
    dr = ImageDraw.Draw(frame)
    dr.arc([x + 13, y, x + 26, y + 11], 180, 360, fill=IRON_L, width=2)
    dr.polygon([(x + 9, y + 6), (x + 30, y + 6), (x + 35, y + 12), (x + 4, y + 12)], fill=IRON)
    dr.line([(x + 9, y + 6), (x + 30, y + 6)], fill=IRON_L)
    dr.line([(x + 4, y + 12), (x + 35, y + 12)], fill=IRON_D)
    gx0, gy0, gx1, gy1 = x + 6, y + 13, x + 33, y + 45
    dr.rectangle([gx0, gy0, gx1, gy1], fill=(20, 16, 26, 235))
    top = gy1 - int((gy1 - gy0) * frac)
    dr.rectangle([gx0, top, gx1, gy1], fill=liquid)
    dr.rectangle([gx0, top + 1, gx0 + 2, gy1], fill=liquid_dk)
    for xx in range(gx0, gx1 + 1):
        dr.point((xx, top + (1 if (xx // 3) % 2 else 0)), fill=liquid_hi)
    for (bx3, by3) in ((gx0 + 7, gy1 - 6), (gx0 + 16, gy1 - 12), (gx0 + 22, gy1 - 4)):
        if by3 > top + 2:
            dr.point((bx3, by3), fill=liquid_hi)
    for bx3 in (gx0, gx0 + 9, gx0 + 18, gx1):
        dr.line([(bx3, gy0), (bx3, gy1)], fill=IRON)
    dr.line([(gx0 + 3, gy0 + 3), (gx0 + 3, gy0 + 12)], fill=(255, 255, 255, 110))
    dr.polygon([(x + 3, y + 46), (x + 36, y + 46), (x + 33, y + 52), (x + 6, y + 52)], fill=IRON)
    dr.line([(x + 3, y + 46), (x + 36, y + 46)], fill=IRON_L)
    dr.rectangle([x + 3, y + 12, x + 36, y + 52], outline=None)


lantern(4, 196, P('#c0202c'), P('#ff6a6a'), P('#7a1018'), 0.62)
lantern(W - 44, 196, P('#e0a420'), P('#fff0a0'), P('#9a6a10'), 0.8)


# skill bar + potions + experience
def new16():
    im = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def icon_whirl():
    im, dr = new16()
    for a0 in (0, 120, 240):
        dr.arc([1, 1, 14, 14], a0, a0 + 80, fill=P('#eef1f6'), width=2)
        dr.arc([4, 4, 11, 11], a0 + 60, a0 + 130, fill=P('#9aa2ae'), width=1)
    dr.point([(7, 7), (8, 8), (7, 8), (8, 7)], fill=P('#ffffff'))
    return im


def icon_charge():
    im, dr = new16()
    for k, c in ((0, '#ffc08a'), (5, '#ff7a3a')):
        dr.line([(3 + k, 3), (8 + k, 8), (3 + k, 13)], fill=P(c), width=2)
    dr.line([(0, 6), (2, 6)], fill=P('#d8d8d8'))
    dr.line([(0, 10), (2, 10)], fill=P('#d8d8d8'))
    return im


def icon_beam():
    im, dr = new16()
    dr.line([(2, 13), (13, 2)], fill=P('#ffb84a'), width=4)
    dr.line([(2, 13), (13, 2)], fill=P('#ffe9a0'), width=2)
    dr.line([(3, 12), (12, 3)], fill=P('#ffffff'), width=1)
    dr.point([(1, 13), (3, 13), (2, 12), (2, 14), (2, 13)], fill=P('#ffffff'))
    return im


def icon_lshield():
    im, dr = new16()
    dr.ellipse([1, 1, 14, 14], outline=P('#ffd75e'))
    dr.ellipse([2, 2, 13, 13], outline=P('#a07a2a'))
    dr.polygon([(5, 4), (10, 4), (10, 9), (8, 12), (7, 12), (5, 9)], fill=P('#ffe9a0'))
    dr.line([(7, 5), (7, 10)], fill=P('#c9901a'))
    dr.line([(8, 5), (8, 10)], fill=P('#c9901a'))
    return im


def icon_flare():
    im, dr = new16()
    dr.line([(3, 14), (8, 9)], fill=P('#c23b2c'), width=2)
    dr.polygon([(8, 10), (7, 6), (9, 2), (11, 5), (13, 3), (13, 8), (10, 11)], fill=P('#ff8a1f'))
    dr.polygon([(9, 9), (9, 6), (10, 4), (11, 7), (12, 6), (11, 9)], fill=P('#ffe07a'))
    dr.point([(14, 1), (6, 4), (15, 6), (12, 0)], fill=P('#ffd75e'))
    return im


HOOK = [
    "......m.........",
    "..m...m...m.....",
    ".m....m....m....",
    ".m....m....m....",
    "..m...m...m.....",
    "...mm.m.mm......",
    ".....mmm........",
    "......m.........",
    "......m.........",
    "......m.........",
    ".....mMm........",
    "......c.........",
    ".....c..........",
    "....c...........",
    "...c............",
    "..c.............",
]


def icon_hook():
    return sprite_from_ascii(HOOK, {'m': P('#dfe3ea'), 'M': P('#8a919c'), 'c': P('#c9a46a')})


def icon_potion(liq, hi):
    im, dr = new16()
    dr.rectangle([6, 0, 9, 2], fill=P('#8a5a32'))
    dr.rectangle([6, 3, 9, 5], fill=P('#c8d8e8'))
    dr.ellipse([2, 4, 13, 15], fill=P('#c8d8e8'))
    dr.ellipse([3, 6, 12, 14], fill=liq)
    dr.line([(4, 7), (11, 7)], fill=hi)
    dr.point([(5, 9), (5, 10)], fill=P('#ffffff'))
    return im


BRANCH = {'acero': P('#3c2226'), 'luz': P('#3c3420'), 'art': P('#1f3532')}
# four skills at a time (decided with the author): Remolino, Rayo de Luz, Escudo de Luz and Gancho
skills = [('acero', icon_whirl()), ('luz', icon_beam()), ('luz', icon_lshield()), ('art', icon_hook())]
NS = len(skills)
BW = NS * 22 + 54  # skills + separator + two potion slots
BX0 = 224 - BW // 2
BY0 = 221
hud.rectangle([BX0, BY0, BX0 + BW, BY0 + 24], fill=PANEL)
hud.rectangle([BX0, BY0, BX0 + BW, BY0 + 24], outline=BRONZE)
for i, (br, ic) in enumerate(skills):
    sx2, sy2 = BX0 + 4 + i * 22, BY0 + 2
    hud.rectangle([sx2, sy2, sx2 + 19, sy2 + 19], fill=BRANCH[br])
    border = P('#ffd75e') if i == 1 else P('#5a5270')  # the beam is being cast
    hud.rectangle([sx2, sy2, sx2 + 19, sy2 + 19], outline=border)
    frame.alpha_composite(add_outline(ic), (sx2 + 2, sy2 + 2))
    if i == 2:  # cooling down
        cd = Image.new('RGBA', (18, 11), (8, 6, 12, 170))
        frame.alpha_composite(cd, (sx2 + 1, sy2 + 1))
        hud.line([(sx2 + 1, sy2 + 11), (sx2 + 18, sy2 + 11)], fill=P('#b0a8c0'))
    tiny(frame, sx2 + 2, sy2 + 13, str(i + 1), P('#e8e0d0'), outline=P('#100c14'))
sep = BX0 + 4 + NS * 22 + 1
hud.line([(sep, BY0 + 3), (sep, BY0 + 21)], fill=BRONZE_D)
for j, (liq, hi, n) in enumerate(((P('#c0202c'), P('#ff7a7a'), '4'), (P('#e0a420'), P('#fff0a0'), '2'))):
    sx2, sy2 = BX0 + 4 + NS * 22 + 6 + j * 22, BY0 + 2
    hud.rectangle([sx2, sy2, sx2 + 19, sy2 + 19], fill=P('#24202e'))
    hud.rectangle([sx2, sy2, sx2 + 19, sy2 + 19], outline=P('#5a5270'))
    frame.alpha_composite(add_outline(icon_potion(liq, hi)), (sx2 + 2, sy2 + 2))
    tiny(frame, sx2 + 14, sy2 + 13, n, P('#ffffff'), outline=P('#100c14'))
# experience bar
hud.rectangle([BX0, BY0 + 26, BX0 + BW, BY0 + 29], fill=P('#120e18'))
hud.rectangle([BX0 + 1, BY0 + 27, BX0 + 1 + int((BW - 2) * 0.62), BY0 + 28], fill=P('#d8b440'))
for k in range(1, 10):
    xx = BX0 + int(BW * k / 10)
    hud.point([(xx, BY0 + 27), (xx, BY0 + 28)], fill=P('#120e18'))

frame = frame.convert('RGB')
frame.save(GDD + 'interfaz_small.png')
upscale(frame, SCALE).save(GDD + 'interfaz.png')
print('ok', frame.size, 'beam', BEAM)
