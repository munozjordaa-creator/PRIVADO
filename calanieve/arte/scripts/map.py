import os as _os
AQUI = _os.path.dirname(_os.path.abspath(__file__))  # carpeta de los scripts
IMAGENES = _os.path.join(AQUI, '..', 'imagenes', '')  # donde se guardan las imágenes
import math, random, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, AQUI)
from px import draw_text, draw_text_centered, text_width, hexc, sprite_from_ascii, upscale

W, H = 336, 210
random.seed(11)


def value_noise(w, h, cell, seed):
    r = np.random.default_rng(seed)
    g = r.random((h // cell + 3, w // cell + 3))
    ys = np.arange(h) / cell
    xs = np.arange(w) / cell
    y0 = np.floor(ys).astype(int)
    x0 = np.floor(xs).astype(int)
    fy = ys - y0
    fx = xs - x0
    fy = fy * fy * (3 - 2 * fy)
    fx = fx * fx * (3 - 2 * fx)
    a = g[y0][:, x0]
    b = g[y0][:, x0 + 1]
    c = g[y0 + 1][:, x0]
    d = g[y0 + 1][:, x0 + 1]
    t = a + (b - a) * fx[None, :]
    u = c + (d - c) * fx[None, :]
    return t + (u - t) * fy[:, None]


def fbm(seed):
    return (value_noise(W, H, 32, seed) * 0.5 + value_noise(W, H, 12, seed + 1) * 0.3
            + value_noise(W, H, 5, seed + 2) * 0.2)


N1 = fbm(1)
N2 = fbm(10)
N3 = fbm(20)
NF = value_noise(W, H, 3, 99)

Y, X = np.mgrid[0:H, 0:W]

# ---------------- coastline & island ----------------
ys = np.arange(H)
coast = (114 + 9 * np.sin(ys / 21.0) + 5 * np.sin(ys / 8.3 + 1.3)
         + 9 * np.exp(-((ys - 113) / 6.5) ** 2)          # bay for the port
         - 9 * np.exp(-((ys - 103) / 3.6) ** 2)           # headland for the lighthouse
         - 6 * np.exp(-((ys - 58) / 4.0) ** 2))          # cape with the wreck cave
coast_px = coast[:, None] + (N1 - 0.5) * 8
land = X > coast_px
isl = (((X - 50) / 23.0) ** 2 + ((Y - 76) / 13.0) ** 2) < 1 + (N2 - 0.5) * 0.9
land = land | isl


def dilate(m, k):
    out = m.copy()
    for _ in range(k):
        p = np.pad(out, 1)
        out = out | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return out


near1 = dilate(land, 2) & ~land
near2 = dilate(land, 6) & ~land
near3 = dilate(land, 12) & ~land
beach = land & dilate(~land, 2)

# ---------------- biomes ----------------
mtn_edge = 60 + 9 * np.sin(X / 19.0 + 1.0) + (N2 - 0.5) * 16 + np.clip((X - 290) / 3.0, 0, 14)
mountain = land & ~isl & (Y < mtn_edge) & (X > coast_px + 26)
forest = land & ~isl & ~mountain & ((((X - 206) / 54.0) ** 2 + ((Y - 114) / 34.0) ** 2) < 1 + (N3 - 0.5) * 0.7)
marsh = land & ~isl & ~mountain & ((((X - 290) / 52.0) ** 2 + ((Y - 182) / 34.0) ** 2) < 1 + (N1 - 0.5) * 0.8)
forest = forest & ~marsh

img = np.zeros((H, W, 3), dtype=np.uint8)


def C(h):
    return np.array(hexc(h), dtype=np.float32)


# sea
sea_deep, sea_mid, sea_sh, sea_foam = C('#1b3a66'), C('#24528a'), C('#3576ad'), C('#9fd0ee')
img[...] = sea_deep
img[near3] = sea_mid
img[near2] = sea_sh
img[near1] = C('#56a0cf')
# grass base with variation
g1, g2, g3 = C('#77ad4f'), C('#62994a'), C('#8bc05d')
gv = N3 + (NF - 0.5) * 0.35
grass_col = np.where((gv > 0.62)[..., None], g3, np.where((gv < 0.42)[..., None], g2, g1))
img[land] = grass_col[land]
# forest floor
ff = np.where(((NF > 0.55))[..., None], C('#2f6534'), C('#3a7339'))
img[forest] = ff[forest]
# mountains base rock
mr = np.where((N1 + (NF - 0.5) * 0.3 > 0.5)[..., None], C('#8d8a8f'), C('#7b7880'))
img[mountain] = mr[mountain]
# marsh: water puddles and marsh grass
mw = (N2 + (NF - 0.5) * 0.5) > 0.56
marsh_col = np.where(mw[..., None], C('#476b63'), np.where((NF > 0.5)[..., None], C('#7c8d47'), C('#6b7c3e')))
img[marsh] = marsh_col[marsh]
# island: dark, rocky
isl_col = np.where((NF > 0.5)[..., None], C('#4d4a55'), C('#3e3a46'))
img[isl] = isl_col[isl]
# beaches (not on the island, which gets black rocks)
img[beach & ~isl & ~mountain] = C('#e3cf94')
img[beach & isl] = C('#2a2630')

out = Image.fromarray(img, 'RGB').convert('RGBA').copy()
pix = out.load()
d = ImageDraw.Draw(out)

# waves
rng = random.Random(5)
for _ in range(260):
    x = rng.randrange(2, W - 4)
    y = rng.randrange(2, H - 2)
    if not land[y, x] and not land[y, min(W - 1, x + 3)] and not near1[y, x]:
        col = hexc('#3d6fa6') if not near2[y, x] else hexc('#7fbbe3')
        for k in range(3):
            if not land[y, x + k]:
                pix[x + k, y] = col + (255,)
        if x + 3 < W and y - 1 >= 0 and not land[y - 1, x + 3]:
            pix[x + 3, y - 1] = col + (255,)

# ---------------- key positions ----------------
CALA = (int(coast[113] + 5), 113)
ROBLEDO = (212, 126)
PENA = (246, 48)
JUNCAL = (286, 168)
LIGHT = (int(coast[103] + 3), 101)
FARO_NEGRO = (50, 72)

ROADS = [
    [CALA, (150, 118), (168, 121), (186, 122), (200, 125), ROBLEDO],
    [ROBLEDO, (217, 112), (222, 98), (228, 84), (236, 70), (241, 58), PENA],
    [ROBLEDO, (226, 136), (242, 146), (258, 154), (272, 162), JUNCAL],
    [CALA, (136, 104), (132, 92), (130, 80), (128, 68), (127, 62)],
]


def line_pts(a, b):
    (x0, y0), (x1, y1) = a, b
    pts = []
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
        pts.append((x0, y0))
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy
    return pts


road_pts = []
for r in ROADS:
    for a, b in zip(r, r[1:]):
        road_pts += line_pts(a, b)
road_set = set(road_pts)
road_mask = np.zeros((H, W), bool)
for (x, y) in road_pts:
    road_mask[y, x] = True
road_near = dilate(road_mask, 2)

for i, (x, y) in enumerate(road_pts):
    if i % 4 == 3:
        continue
    pix[x, y] = hexc('#e2c48a', 255)
    if y + 1 < H and (x, y + 1) not in road_set:
        pix[x, y + 1] = hexc('#8e6c3e', 255)

# ---------------- sprites ----------------
TREE = ["..aab..",
        ".aabbc.",
        "aabbbcc",
        "abbbbcc",
        "bbbbccd",
        ".bccdd.",
        "..dtd..",
        "...t..."]
TREE_P = {'a': hexc('#7dbb55', 255), 'b': hexc('#4b934a', 255), 'c': hexc('#357a3f', 255),
          'd': hexc('#215433', 255), 't': hexc('#5a3a22', 255)}
tree = sprite_from_ascii(TREE, TREE_P)
PINE = ["...a...",
        "..aab..",
        "..abc..",
        ".aabcc.",
        ".abbcd.",
        "aabbccd",
        "...t..."]
PINE_P = {'a': hexc('#4f9a5a', 255), 'b': hexc('#2f7445', 255), 'c': hexc('#235c38', 255),
          'd': hexc('#173f28', 255), 't': hexc('#4a3020', 255)}
pine = sprite_from_ascii(PINE, PINE_P)


def mountain_sprite(w, h, seed):
    r = random.Random(seed)
    im = Image.new('RGBA', (w, h + 1), (0, 0, 0, 0))
    p = im.load()
    cx = w // 2
    snow_rows = int(h * 0.42)
    jag = [r.randint(-1, 2) for _ in range(w)]
    for y in range(h):
        half = (y + 1) / h * (w / 2)
        for x in range(w):
            if abs(x - cx + 0.5) <= half:
                left = x < cx
                col = '#b2afb6' if left else '#6e6b76'
                if left and (x + y) % 5 == 0:
                    col = '#c4c1c8'
                if not left and (x * 3 + y) % 7 == 0:
                    col = '#5d5a66'
                if y < snow_rows + jag[x]:
                    col = '#f4f6fb' if left else '#c6d0e4'
                p[x, y] = hexc(col, 255)
    # dark outline on the right ridge + base
    for y in range(h):
        half = (y + 1) / h * (w / 2)
        xr = int(cx + half - 0.5)
        if 0 <= xr < w:
            p[xr, y] = hexc('#3f3c48', 255)
        xl = int(math.ceil(cx - half - 0.5))
        if 0 <= xl < w and p[xl, y][3]:
            p[xl, y] = hexc('#4a4754', 255)
    return im


sprites = []  # (y_base, image, x, y)


def far_from(pt, x, y, r):
    return (x - pt[0]) ** 2 + (y - pt[1]) ** 2 > r * r


TOWNS = [CALA, ROBLEDO, PENA, JUNCAL]

# mountains
for gy in range(-6, 96, 9):
    for gx in range(120, W + 8, 12):
        x = gx + rng.randint(-4, 4) + (6 if (gy // 9) % 2 else 0)
        y = gy + rng.randint(-2, 3)
        w = rng.choice([15, 17, 19, 21, 23])
        h = int(w * rng.uniform(0.62, 0.78))
        bx, by = x, y + h
        if 0 <= bx < W and 0 <= by < H and mountain[min(H - 1, by), min(W - 1, bx)]:
            if far_from(PENA, bx, by - 3, 13) and not road_near[min(H - 1, by - 2), bx]:
                sprites.append((by, mountain_sprite(w, h, x * 7 + y), x - w // 2, y))
# pines at the mountain foot
for _ in range(140):
    x = rng.randrange(130, W - 3)
    y = rng.randrange(20, 110)
    if land[y, x] and not mountain[y, x] and mountain[max(0, y - 6), x] and not forest[y, x] \
            and not road_near[y, x] and far_from(PENA, x, y, 10):
        sprites.append((y + 7, pine, x - 3, y))
# forest trees
for gy in range(60, 170, 5):
    for gx in range(140, 280, 5):
        x = gx + rng.randint(-2, 2) + (2 if (gy // 5) % 2 else 0)
        y = gy + rng.randint(-1, 1)
        if 0 <= x < W and 0 <= y + 7 < H and forest[y + 6, x] and not road_near[y + 6, x] \
                and far_from(ROBLEDO, x, y + 5, 9):
            sprites.append((y + 8, tree, x - 3, y))
# scattered trees on meadows
for _ in range(70):
    x = rng.randrange(125, W - 4)
    y = rng.randrange(60, 200)
    if land[y, x] and not forest[y, x] and not marsh[y, x] and not mountain[y, x] and not beach[y, x] \
            and not road_near[y, x] and far_from(CALA, x, y, 12) and far_from(LIGHT, x, y, 8):
        sprites.append((y + 8, tree, x - 3, y))
# marsh reeds
for _ in range(240):
    x = rng.randrange(230, W - 2)
    y = rng.randrange(140, H - 4)
    if marsh[y, x] and not mw[y, x] and far_from(JUNCAL, x, y, 8) and not road_near[y, x]:
        for k in range(3):
            pix[x, y + k] = hexc('#b7b556' if k == 0 else '#8c9440', 255)
        if rng.random() < 0.5:
            pix[x + 1, y + 1] = hexc('#a1a04c', 255)

sprites.sort(key=lambda s: s[0])
for _, im, x, y in sprites:
    out.alpha_composite(im, (x, y))

# ---------------- bruma overlay ----------------
arr = np.array(out).astype(np.float32)
dl = np.sqrt((X - LIGHT[0]) ** 2 + (Y - LIGHT[1]) ** 2)
r0, r1 = 31.0, 38.0
t = np.clip((dl - r0) / (r1 - r0), 0, 1) * 0.46
di = np.sqrt(((X - FARO_NEGRO[0]) / 1.2) ** 2 + (Y - FARO_NEGRO[1]) ** 2)
t = np.maximum(t, np.clip(1 - di / 46.0, 0, 1) * 0.72)
fog = (N2 + (NF - 0.5) * 0.4)
t = np.clip(t + np.where(t > 0.3, (fog - 0.5) * 0.25, 0), 0, 0.8)
target = C('#24142f')
arr[..., :3] = arr[..., :3] * (1 - t[..., None]) + target * t[..., None]
# dithered fog wisps
wisp = (t > 0.3) & ((X + Y) % 3 == 0) & (fog > 0.58)
arr[wisp, :3] = arr[wisp, :3] * 0.55 + C('#3a2350') * 0.45
# warm light inside the beam radius
glow = np.clip(1 - dl / r0, 0, 1) * 0.22
arr[..., :3] = arr[..., :3] * (1 - glow[..., None]) + C('#ffe6a0') * glow[..., None]
out = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').copy()
pix = out.load()
d = ImageDraw.Draw(out)

# light radius ring (dotted)
for k in range(0, 360, 4):
    a = math.radians(k)
    x = int(round(LIGHT[0] + r0 * math.cos(a)))
    y = int(round(LIGHT[1] + r0 * math.sin(a)))
    if 0 <= x < W and 0 <= y < H:
        pix[x, y] = hexc('#ffe9a8', 255)

# ---------------- icons ----------------
P = lambda h: hexc(h, 255)
HOUSE = ["..r..",
         ".rrR.",
         "rrrRR",
         "wwdwW",
         "wwdwW"]
HOUSE_P = {'r': P('#d24a33'), 'R': P('#8f2d21'), 'w': P('#f3ead8'), 'W': P('#c7bca8'), 'd': P('#5a3a22')}
house = sprite_from_ascii(HOUSE, HOUSE_P)
WOOD_P = dict(HOUSE_P, r=P('#9a6a3c'), R=P('#6b4628'))
house_wood = sprite_from_ascii(HOUSE, WOOD_P)
GREY_P = dict(HOUSE_P, r=P('#7d8796'), R=P('#4f5764'))
house_grey = sprite_from_ascii(HOUSE, GREY_P)
TOWER = [".r.", "rrR", "www", "wdw", "www", "www", "wdw", "www"]
tower = sprite_from_ascii(TOWER, HOUSE_P)


def outlined(im):
    from px import add_outline
    return add_outline(im, (26, 20, 32, 255))


house, house_wood, house_grey, tower = map(outlined, (house, house_wood, house_grey, tower))


def town(cx, cy, layout, im):
    for dx, dy in layout:
        out.alpha_composite(im, (cx + dx - 3, cy + dy - 3))


# Calanieve: houses + church tower around the bay
town(CALA[0], CALA[1], [(0, -2), (7, 0), (2, 5), (9, 6), (-4, 4)], house)
out.alpha_composite(tower, (CALA[0] + 12, CALA[1] - 10))
town(ROBLEDO[0], ROBLEDO[1], [(-4, -1), (3, 0), (-1, 5)], house_wood)
town(PENA[0], PENA[1], [(-4, 0), (3, -1), (0, 5)], house)
# Juncal: houses on stilts
for dx, dy in [(-4, 0), (3, -1), (0, 5)]:
    x, y = JUNCAL[0] + dx, JUNCAL[1] + dy
    out.alpha_composite(house_wood, (x - 3, y - 3))
    pix[x - 2, y + 4] = P('#3a2a1a')
    pix[x + 2, y + 4] = P('#3a2a1a')

# lighthouse with beams
LH = ["..Y..",
      ".YyY.",
      ".kyk.",
      "kkkkk",
      ".www.",
      ".rrr.",
      ".www.",
      ".rrr.",
      "wwwww",
      "rrrrr",
      "wwwww"]
LH_P = {'Y': P('#fff3b0'), 'y': P('#ffd84a'), 'k': P('#2a2430'), 'w': P('#f5f1e8'), 'r': P('#c8402c')}
lh = outlined(sprite_from_ascii(LH, LH_P))
beam = Image.new('RGBA', (W, H), (0, 0, 0, 0))
bd = ImageDraw.Draw(beam)
lx, ly = LIGHT[0], LIGHT[1] - 9
for ang in range(0, 360, 45):
    for rr in (3, 4, 5) if ang % 90 == 0 else (3, 4):
        bx = int(round(lx + rr * math.cos(math.radians(ang))))
        by = int(round(ly + rr * math.sin(math.radians(ang))))
        bd.point((bx, by), fill=(255, 240, 170, 255 if rr < 5 else 170))
out.alpha_composite(beam)
out.alpha_composite(lh, (LIGHT[0] - 3, LIGHT[1] - 12))

# black lighthouse with dark rays
FN = ["..p..",
      ".pPp.",
      ".kPk.",
      "kkkkk",
      ".kgk.",
      ".kkk.",
      ".kgk.",
      ".kkk.",
      "kkgkk",
      "kkkkk",
      "kkgkk",
      "kkkkk"]
FN_P = {'p': P('#b07ad8'), 'P': P('#6c2fa0'), 'k': P('#141018'), 'g': P('#4a3a5c')}
fn = add = None
from px import add_outline
fn = add_outline(sprite_from_ascii(FN, FN_P), (190, 140, 230, 255))
rays = Image.new('RGBA', (W, H), (0, 0, 0, 0))
rd = ImageDraw.Draw(rays)
fx, fy = FARO_NEGRO[0], FARO_NEGRO[1] - 11
for yy in range(fy - 10, fy + 11):
    for xx in range(fx - 10, fx + 11):
        dd = math.hypot(xx - fx, yy - fy)
        if 5 <= dd <= 10 and (xx + yy) % 2 == 0:
            rd.point((xx, yy), fill=(150, 80, 200, int(200 * (1 - (dd - 5) / 6))))
out.alpha_composite(rays)
out.alpha_composite(fn, (FARO_NEGRO[0] - 3, FARO_NEGRO[1] - 13))

SKULL = [".wwwww.",
         "wwwwwww",
         "wkkwkkw",
         "wkkwkkw",
         "wwwkwww",
         ".wwwww.",
         ".w.w.w."]
skull = add_outline(sprite_from_ascii(SKULL, {'w': P('#f1ece2'), 'k': P('#2a1c2c')}), (160, 30, 40, 255))
BOSSES = [(129, 66), (196, 106), (282, 30), (302, 181), (FARO_NEGRO[0] + 12, FARO_NEGRO[1] - 2)]
for (x, y) in BOSSES:
    out.alpha_composite(skull, (x - 4, y - 4))

BAL = [".kkk.",
       "kgpgk",
       "kgpgk",
       ".kkk.",
       "..g..",
       "..g..",
       ".ggg."]
bal = add_outline(sprite_from_ascii(BAL, {'k': P('#3b3442'), 'g': P('#a8a4b0'), 'p': P('#6a5a80')}), (26, 20, 32, 255))
for (x, y) in [(172, 118), (227, 88), (250, 147), (130, 80)]:
    out.alpha_composite(bal, (x - 3, y - 7))

BOAT = ["...w...",
        "..ww...",
        ".www...",
        "bbbbbbb",
        ".bbbbb."]
boat = add_outline(sprite_from_ascii(BOAT, {'w': P('#f3ead8'), 'b': P('#7a4a2a')}), (26, 20, 32, 255))
# boat route (dashed)
route = [(CALA[0] - 6, CALA[1] + 1), (110, 108), (94, 100), (80, 91), (68, 84)]
rp = []
for a, b in zip(route, route[1:]):
    rp += line_pts(a, b)
for i, (x, y) in enumerate(rp):
    if (i // 3) % 2 == 0:
        pix[x, y] = P('#eef6ff')
out.alpha_composite(boat, (86, 89))
for k in range(5):
    pix[CALA[0] - 7 - k, CALA[1] + 3] = P('#6b4628')

# ---------------- labels ----------------
GOLD, WHITE, INK = hexc('#f6d36b'), hexc('#fff4dc'), hexc('#1a1420')


def label(x, y, text, col):
    draw_text(out, x, y, text, col, outline=INK)


label(184, 6, 'CUMBRES BLANCAS', GOLD)
label(158, 140, 'BOSQUE DE ROBLEDO', GOLD)
label(254, 198, 'LAS MARISMAS', GOLD)
label(136, 168, 'LA COSTA', GOLD)
label(6, 44, 'ISLA DEL FARO NEGRO', GOLD)
label(CALA[0] + 6, CALA[1] + 8, 'CALANIEVE', WHITE)
label(ROBLEDO[0] + 8, ROBLEDO[1] - 3, 'ROBLEDO', WHITE)
label(PENA[0] + 9, PENA[1] - 3, 'PEÑABLANCA', WHITE)
label(JUNCAL[0] - 18, JUNCAL[1] - 13, 'JUNCAL', WHITE)

# title banner
d = ImageDraw.Draw(out)
tw = text_width('REGIÓN DE CALANIEVE')
d.rectangle([3, 4, 3 + tw + 9, 17], fill=hexc('#2a1f35', 255), outline=hexc('#c9a46a', 255))
draw_text(out, 8, 8, 'REGIÓN DE CALANIEVE', GOLD)

# legend
lx0, ly0, lx1, ly1 = 4, 128, 106, 205
d.rectangle([lx0, ly0, lx1, ly1], fill=hexc('#241b2e', 255), outline=hexc('#c9a46a', 255))
rows = ['PUEBLO', 'JEFE', 'BALIZA', 'CAMINO', 'RUTA EN BARCO', 'LUZ DEL FARO', 'BRUMA NEGRA']
for i, txt in enumerate(rows):
    y = ly0 + 6 + i * 10
    draw_text(out, lx0 + 18, y, txt, WHITE)
    ix, iy = lx0 + 6, y
    if i == 0:
        out.alpha_composite(house, (ix - 1, iy - 1))
    elif i == 1:
        out.alpha_composite(skull, (ix - 1, iy - 1))
    elif i == 2:
        out.alpha_composite(bal, (ix, iy - 1))
    elif i == 3:
        for k in range(8):
            if k % 4 != 3:
                pix[ix + k, iy + 3] = P('#e2c48a')
                pix[ix + k, iy + 4] = P('#8e6c3e')
    elif i == 4:
        for k in range(9):
            if (k // 3) % 2 == 0:
                pix[ix + k, iy + 3] = P('#eef6ff')
    elif i == 5:
        d.ellipse([ix, iy, ix + 7, iy + 7], fill=hexc('#ffe6a0', 255), outline=hexc('#fff6d0', 255))
    elif i == 6:
        for yy in range(8):
            for xx in range(8):
                pix[ix + xx, iy + yy] = P('#3a2350') if (xx + yy) % 2 else P('#24142f')

# frame
d.rectangle([0, 0, W - 1, H - 1], outline=hexc('#1a1420', 255))
d.rectangle([1, 1, W - 2, H - 2], outline=hexc('#c9a46a', 255))

out = out.convert('RGB')
out.save(IMAGENES + 'map_small.png')
upscale(out, 4).save(IMAGENES + 'mapa.png')
print('ok', out.size)
