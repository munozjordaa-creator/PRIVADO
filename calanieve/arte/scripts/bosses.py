"""Boss lineup: five cards, 448 logical px wide, x3."""
import os as _os
AQUI = _os.path.dirname(_os.path.abspath(__file__))  # carpeta de los scripts
IMAGENES = _os.path.join(AQUI, '..', 'imagenes', '')  # donde se guardan las imágenes
import sys, math
import numpy as np
from PIL import Image, ImageDraw

GDD = IMAGENES
sys.path.insert(0, AQUI)
from px import draw_text_centered, hexc, add_outline, upscale


def P(h, a=255):
    return hexc(h, a)


GLOW = P('#ffb0f4')
CW, CH = 72, 62


def canvas():
    im = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


# ------------------------------------------------------------------ Capitán Ahogado
def captain():
    im, d = canvas()
    COAT, COAT_D, COAT_L, TRIM = P('#22304e'), P('#151d33'), P('#34466c'), P('#c9a040')
    SKIN, SKIN_D = P('#8fb3a0'), P('#62857a')
    # boots
    d.rectangle([28, 52, 32, 59], fill=P('#16121a'))
    d.rectangle([38, 52, 42, 59], fill=P('#16121a'))
    # coat with ragged hem
    hem = [(20, 54), (23, 51), (26, 56), (29, 52), (32, 57), (35, 52), (38, 56), (41, 51), (44, 55), (47, 52), (50, 55)]
    d.polygon([(27, 22), (43, 22), (52, 55)] + hem[::-1][1:-1] + [(18, 55)], fill=COAT)
    d.polygon([(33, 24), (37, 24), (37, 52), (33, 52)], fill=P('#d8d0bc'))  # shirt
    d.line([(32, 24), (29, 54)], fill=TRIM)
    d.line([(38, 24), (41, 54)], fill=TRIM)
    for y in range(28, 50, 5):
        d.point([(31, y), (39, y)], fill=TRIM)
    d.line([(44, 26), (50, 54)], fill=COAT_D)
    d.line([(26, 26), (21, 52)], fill=COAT_L)
    d.rectangle([30, 38, 40, 40], fill=P('#4a2e1a'))  # belt
    d.rectangle([34, 38, 36, 40], fill=TRIM)
    # seaweed hanging from the coat
    for (x, y0, n) in ((24, 40, 9), (45, 36, 12), (30, 44, 8)):
        for k in range(n):
            d.point((x + (1 if (k // 2) % 2 else 0), y0 + k), fill=P('#3f7a3a'))
    # left arm with hook
    d.polygon([(27, 23), (22, 25), (14, 36), (18, 38), (25, 30)], fill=COAT)
    d.line([(13, 37), (17, 39)], fill=TRIM)
    d.line([(14, 39), (12, 43)], fill=P('#b9c0ca'))
    d.arc([7, 40, 14, 47], 300, 200, fill=P('#b9c0ca'))
    # right arm raising the cutlass
    d.polygon([(43, 23), (48, 25), (55, 18), (52, 15), (46, 20)], fill=COAT)
    d.ellipse([52, 12, 57, 17], fill=SKIN)
    d.line([(55, 13), (66, 2)], fill=P('#c9ced6'), width=2)
    d.line([(56, 14), (67, 4)], fill=P('#8a5a3a'))
    d.line([(51, 11), (58, 17)], fill=TRIM, width=1)
    # head
    d.ellipse([28, 8, 42, 23], fill=SKIN)
    d.ellipse([28, 15, 42, 25], fill=P('#3a4a44'))  # beard
    d.rectangle([32, 17, 38, 19], fill=SKIN_D)
    d.line([(33, 18), (37, 18)], fill=P('#1a1a20'))
    d.point([(31, 14), (39, 14)], fill=GLOW)
    d.point([(32, 14), (38, 14)], fill=P('#ffffff'))
    # tricorn hat
    d.polygon([(22, 10), (27, 3), (35, 1), (43, 3), (48, 10), (40, 8), (35, 9), (30, 8)], fill=P('#121018'))
    d.line([(22, 10), (30, 8), (35, 9), (40, 8), (48, 10)], fill=TRIM)
    d.point([(34, 4), (36, 4), (35, 5), (34, 6), (36, 6)], fill=P('#e8e0cc'))  # skull
    out = add_outline(im)
    dd = ImageDraw.Draw(out)
    for (x, y) in ((22, 58), (47, 57), (12, 49), (33, 60)):
        dd.point((x, y), fill=P('#7ec8e8'))
    return out


# ------------------------------------------------------------------ Bestia de Robledo
def beast():
    im, d = canvas()
    FUR, FUR_D, FUR_L, VEIN = P('#2e2834'), P('#1a161e'), P('#4a4256'), P('#b05cff')
    # far legs
    d.polygon([(22, 40), (28, 40), (27, 57), (21, 57)], fill=FUR_D)
    d.polygon([(52, 38), (58, 40), (60, 56), (55, 57)], fill=FUR_D)
    # tail
    d.polygon([(56, 28), (64, 18), (70, 12), (69, 20), (63, 28), (58, 34)], fill=FUR)
    d.line([(60, 24), (68, 14)], fill=FUR_L)
    # body
    d.ellipse([20, 20, 62, 46], fill=FUR)
    d.ellipse([24, 22, 56, 32], fill=FUR_L)
    # neck & head
    d.polygon([(28, 22), (16, 10), (8, 14), (6, 24), (14, 34), (30, 40)], fill=FUR)
    d.polygon([(0, 22), (8, 18), (14, 22), (12, 30), (2, 28)], fill=FUR)  # snout
    d.polygon([(12, 12), (13, 2), (18, 9)], fill=FUR)  # ear
    d.polygon([(17, 10), (21, 1), (23, 12)], fill=FUR_D)  # ear
    d.point([(14, 6), (14, 7), (20, 5)], fill=P('#6a3a50'))
    # mane spikes along neck and back
    for (x, y) in ((22, 12), (26, 15), (30, 17), (35, 18), (40, 19), (45, 19), (50, 20)):
        d.polygon([(x - 2, y + 5), (x, y), (x + 3, y + 5)], fill=FUR_D)
    # open jaw with teeth
    d.polygon([(1, 27), (12, 29), (11, 33), (3, 31)], fill=P('#5a1a24'))
    d.point([(3, 27), (5, 28), (7, 28), (9, 29), (4, 30), (8, 31)], fill=P('#f2ece0'))
    d.point((0, 22), fill=P('#0e0a10'))
    # eye
    d.point([(11, 17), (12, 17)], fill=P('#ff4a3a'))
    d.point((12, 16), fill=P('#ffd0a0'))
    # near legs with claws: front leg straight, hind leg with a bent hock
    d.polygon([(13, 36), (22, 36), (20, 56), (13, 56)], fill=FUR)
    d.line([(13, 38), (13, 56)], fill=FUR_L)
    d.ellipse([40, 26, 58, 46], fill=FUR)
    d.polygon([(44, 40), (54, 40), (50, 48), (52, 56), (45, 56), (44, 48)], fill=FUR)
    d.line([(44, 44), (44, 56)], fill=FUR_L)
    for (x0, x1) in ((12, 21), (44, 53)):
        d.rectangle([x0, 56, x1, 58], fill=FUR_D)
        d.point([(x0, 59), (x0 + 4, 59), (x1, 59)], fill=P('#e8e0cc'))
    # corrupted veins
    d.line([(30, 30), (36, 34), (44, 31), (50, 36)], fill=VEIN)
    d.line([(18, 26), (24, 30)], fill=VEIN)
    d.line([(46, 26), (52, 28)], fill=VEIN)
    return add_outline(im)


# ------------------------------------------------------------------ Coloso de las Minas
def colossus():
    im, d = canvas()
    ROCK, ROCK_D, ROCK_L = P('#6c6874'), P('#46424e'), P('#928e9a')
    ICE, ICE_L, CORE = P('#8fcfe6'), P('#d8f4ff'), P('#4aa8ff')
    # legs
    d.polygon([(22, 44), (32, 44), (33, 59), (20, 59)], fill=ROCK_D)
    d.polygon([(40, 44), (50, 44), (52, 59), (39, 59)], fill=ROCK_D)
    # arms (behind shoulders) and fists
    d.polygon([(10, 24), (18, 24), (17, 44), (8, 44)], fill=ROCK_D)
    d.polygon([(54, 24), (62, 24), (64, 44), (55, 44)], fill=ROCK_D)
    d.ellipse([3, 40, 19, 55], fill=ROCK)
    d.ellipse([53, 40, 69, 55], fill=ROCK)
    d.line([(6, 47), (16, 47)], fill=ROCK_D)
    d.line([(56, 47), (66, 47)], fill=ROCK_D)
    # torso
    d.polygon([(18, 16), (54, 16), (58, 30), (50, 48), (22, 48), (14, 30)], fill=ROCK)
    d.polygon([(20, 18), (52, 18), (48, 24), (24, 24)], fill=ROCK_L)
    for seg in (((20, 30), (26, 36), (24, 44)), ((52, 28), (46, 34), (48, 44)), ((30, 42), (36, 46), (42, 42))):
        d.line(seg, fill=ROCK_D)
    # glowing core
    d.polygon([(36, 26), (41, 31), (36, 38), (31, 31)], fill=CORE)
    d.polygon([(36, 29), (38, 31), (36, 34), (34, 31)], fill=P('#dff2ff'))
    # shoulders with ice crystals
    d.ellipse([6, 12, 26, 30], fill=ROCK)
    d.ellipse([46, 12, 66, 30], fill=ROCK)
    d.ellipse([9, 14, 20, 21], fill=ROCK_L)
    d.ellipse([49, 14, 60, 21], fill=ROCK_L)
    for (x, y, h) in ((10, 14, 9), (15, 13, 12), (20, 15, 7), (52, 15, 8), (57, 13, 12), (62, 14, 9)):
        d.polygon([(x - 2, y), (x, y - h), (x + 2, y)], fill=ICE)
        d.line([(x, y - h + 1), (x, y - 1)], fill=ICE_L)
    # head
    d.polygon([(29, 4), (43, 4), (46, 14), (26, 14)], fill=ROCK)
    d.line([(29, 4), (43, 4)], fill=ROCK_L)
    d.line([(30, 9), (34, 9)], fill=CORE)
    d.line([(38, 9), (42, 9)], fill=CORE)
    return add_outline(im)


# ------------------------------------------------------------------ Madre Niebla
def witch():
    im, d = canvas()
    ROBE, ROBE_D, ROBE_L = P('#3a412a'), P('#252a1a'), P('#525a3a')
    HAIR, HAND = P('#b0aca6'), P('#9ab08a')
    # staff
    d.line([(52, 12), (55, 58)], fill=P('#5a4630'), width=2)
    d.rectangle([48, 3, 57, 13], outline=P('#3a3e48'))
    d.rectangle([49, 4, 56, 12], fill=P('#4a2a6a'))
    d.rectangle([51, 6, 54, 10], fill=P('#b07ad8'))
    d.line([(52, 0), (52, 3)], fill=P('#3a3e48'))
    # robe
    d.polygon([(28, 14), (44, 14), (52, 50), (46, 56), (40, 52), (34, 57), (28, 52), (22, 56), (18, 50)], fill=ROBE)
    d.line([(36, 22), (35, 54)], fill=ROBE_D)
    d.line([(30, 24), (25, 52)], fill=ROBE_L)
    d.line([(42, 24), (47, 50)], fill=ROBE_D)
    # hair falling from the hood
    for x in (28, 30, 42, 44):
        d.line([(x, 14), (x - (1 if x < 36 else -1), 30)], fill=HAIR)
    # hood
    d.polygon([(26, 16), (28, 6), (36, 1), (44, 6), (46, 16), (42, 22), (30, 22)], fill=ROBE)
    d.ellipse([30, 8, 42, 21], fill=P('#121016'))
    d.point([(33, 13), (34, 13), (38, 13), (39, 13)], fill=P('#9aff7a'))
    d.line([(34, 18), (38, 18)], fill=P('#2a2a22'))
    # arms
    d.polygon([(44, 22), (50, 30), (52, 26), (47, 20)], fill=ROBE)
    d.line([(51, 25), (54, 25)], fill=HAND)
    d.line([(51, 27), (54, 27)], fill=HAND)
    d.polygon([(28, 22), (20, 30), (16, 30), (24, 20)], fill=ROBE)
    for k in range(4):
        d.line([(16, 30), (11 + k, 26 + k * 2)], fill=HAND)
    out = add_outline(im)
    # the mist she is made of (drawn after the outline)
    mist = Image.new('RGBA', out.size, (0, 0, 0, 0))
    md = ImageDraw.Draw(mist)
    for (x, y, r, a) in ((22, 54, 10, 120), (36, 58, 12, 140), (50, 54, 9, 110), (10, 26, 6, 90), (60, 8, 6, 90),
                         (14, 46, 7, 80), (58, 40, 6, 80)):
        md.ellipse([x - r, y - r // 2, x + r, y + r // 2], fill=(150, 130, 180, a))
    out.alpha_composite(mist)
    return out


# ------------------------------------------------------------------ Farero Negro
def black_keeper():
    im, d = canvas()
    COAT, COAT_L, COAT_D = P('#1c1824'), P('#342e40'), P('#0e0b12')
    # harpoon (behind)
    d.line([(16, 58), (26, 6)], fill=P('#3a3e48'), width=2)
    d.polygon([(25, 8), (28, 0), (29, 9)], fill=P('#7a818d'))
    # coat
    hem = [(22, 56), (26, 52), (30, 57), (34, 53), (38, 58), (42, 53), (46, 57), (50, 52)]
    d.polygon([(30, 16), (42, 16), (52, 56)] + hem[::-1] + [(20, 56)], fill=COAT)
    d.line([(36, 20), (37, 56)], fill=COAT_D)
    d.line([(31, 20), (25, 54)], fill=COAT_L)
    d.line([(44, 22), (49, 52)], fill=COAT_D)
    for y in (26, 32, 38):
        d.point((35, y), fill=P('#5a5266'))
    # hood
    d.polygon([(28, 18), (29, 7), (36, 2), (43, 7), (44, 18), (40, 22), (32, 22)], fill=COAT)
    d.line([(29, 7), (36, 2)], fill=COAT_L)
    d.ellipse([31, 8, 41, 20], fill=P('#050407'))
    d.point([(38, 13), (39, 13)], fill=P('#d08aff'))
    d.point((38, 12), fill=P('#ffffff'))
    # right arm holding the harpoon
    d.polygon([(30, 20), (24, 28), (22, 34), (26, 34), (31, 26)], fill=COAT)
    d.rectangle([21, 32, 25, 35], fill=P('#5a5266'))
    # left arm raising the black lantern
    d.polygon([(42, 20), (50, 14), (54, 8), (57, 10), (52, 18), (45, 26)], fill=COAT)
    d.arc([53, 0, 60, 6], 180, 360, fill=P('#3a3e48'))
    d.polygon([(52, 4), (61, 4), (62, 6), (51, 6)], fill=P('#3a3e48'))
    d.rectangle([52, 7, 61, 16], fill=P('#2a1238'))
    d.rectangle([55, 9, 58, 14], fill=P('#7a3fb0'))
    d.point([(56, 11), (57, 11)], fill=P('#e0b0ff'))
    d.line([(52, 7), (52, 16)], fill=P('#3a3e48'))
    d.line([(61, 7), (61, 16)], fill=P('#3a3e48'))
    d.rectangle([51, 17, 62, 18], fill=P('#3a3e48'))
    out = add_outline(im)
    # rays of darkness from the lantern
    rays = Image.new('RGBA', out.size, (0, 0, 0, 0))
    rd = ImageDraw.Draw(rays)
    cx, cy = 56.5, 11.5
    for k in range(0, 360, 30):
        a = math.radians(k + 15)
        for r in range(9, 16):
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            if 0 <= x < CW and 0 <= y < CH:
                rd.point((int(x), int(y)), fill=(140, 70, 200, 200 - (r - 9) * 25))
    out.alpha_composite(rays, (0, 0))
    # dark mist at the feet
    mist = Image.new('RGBA', out.size, (0, 0, 0, 0))
    ImageDraw.Draw(mist).ellipse([14, 54, 58, 62], fill=(60, 30, 90, 150))
    # aura of darkness around the figure
    a = np.array(out)[:, :, 3] > 0
    ring = np.zeros_like(a)
    for oy in range(-2, 3):
        for ox in range(-2, 3):
            if abs(ox) + abs(oy) <= 2:
                ring |= np.roll(np.roll(a, oy, 0), ox, 1)
    ring &= ~a
    aura = np.zeros(a.shape + (4,), np.uint8)
    aura[ring] = (150, 80, 220, 120)
    base = Image.new('RGBA', out.size, (0, 0, 0, 0))
    base.alpha_composite(mist)
    base.alpha_composite(Image.fromarray(aura, 'RGBA'))
    base.alpha_composite(out)
    return base


BOSSES = [
    ('CAPITÁN\nAHOGADO', 'LA COSTA', '#4f8df7', captain),
    ('BESTIA DE\nROBLEDO', 'EL BOSQUE', '#3fcf6a', beast),
    ('COLOSO DE\nLAS MINAS', 'LAS CUMBRES', '#a8e0f0', colossus),
    ('MADRE\nNIEBLA', 'LAS MARISMAS', '#c2c86a', witch),
    ('FARERO\nNEGRO', 'LA ISLA', '#a35cf0', black_keeper),
]

W, H = 448, 122
sheet = Image.new('RGBA', (W, H), P('#1c1828'))
sd = ImageDraw.Draw(sheet)
CARD = 84
for i, (name, region, c, fn) in enumerate(BOSSES):
    x0 = 4 + i * (CARD + 5)
    cc = hexc(c)
    inner = tuple(int(0.86 * a + 0.14 * b) for a, b in zip(hexc('#221d30'), cc)) + (255,)
    sd.rectangle([x0, 4, x0 + CARD - 1, H - 5], fill=inner)
    sd.rectangle([x0, 4, x0 + CARD - 1, H - 5], outline=cc + (255,))
    sd.rectangle([x0 + 1, 5, x0 + CARD - 2, H - 6], outline=tuple(int(v * 0.45) for v in cc) + (255,))
    spr = fn()
    sh = Image.new('RGBA', sheet.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([x0 + 16, 66, x0 + CARD - 16, 72], fill=(0, 0, 0, 90))
    sheet.alpha_composite(sh)
    sheet.alpha_composite(spr, (x0 + (CARD - CW) // 2, 9))
    for k, line in enumerate(name.split('\n')):
        draw_text_centered(sheet, x0 + CARD // 2, 78 + 10 * k, line, hexc('#fff4dc'))
    draw_text_centered(sheet, x0 + CARD // 2, 100, region, cc)

sheet = sheet.convert('RGB')
sheet.save(GDD + 'jefes_small.png')
upscale(sheet, 3).save(GDD + 'jefes.png')
print(sheet.size)
