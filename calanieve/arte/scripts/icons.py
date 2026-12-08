import os as _os
AQUI = _os.path.dirname(_os.path.abspath(__file__))  # carpeta de los scripts
IMAGENES = _os.path.join(AQUI, '..', 'imagenes', '')  # donde se guardan las imágenes
import sys, math
from PIL import Image, ImageDraw
sys.path.insert(0, AQUI)
from px import draw_text_centered, text_width, hexc, add_outline, upscale

OUT = IMAGENES
P = lambda h: hexc(h, 255)

ST_L, ST_M, ST_D = P('#eef1f5'), P('#b9c0ca'), P('#7a818d')
WOOD, WOOD_D = P('#8a5a32'), P('#5a3a22')
GOLD, GOLD_D = P('#e8c050'), P('#a07c2a')
IRON, IRON_D = P('#5a5f6b'), P('#3a3e48')
LEA, LEA_D, LEA_L = P('#7a4a2a'), P('#4f2f19'), P('#9a6a42')


def canvas():
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im), im.load()


def sword(blade=(ST_L, ST_M, ST_D), guard=GOLD):
    im, d, p = canvas()
    d.line([(8, 15), (19, 4)], fill=blade[1], width=3)
    d.line([(8, 14), (19, 3)], fill=blade[0], width=1)
    d.line([(9, 16), (20, 5)], fill=blade[2], width=1)
    p[20, 3] = blade[0]
    p[21, 2] = blade[0]
    d.line([(4, 13), (10, 19)], fill=guard, width=2)
    d.line([(6, 17), (3, 20)], fill=WOOD, width=2)
    p[2, 21] = guard
    p[3, 21] = guard
    p[2, 20] = guard
    return add_outline(im)


def dagger():
    im, d, p = canvas()
    d.line([(10, 13), (17, 6)], fill=ST_M, width=2)
    d.line([(10, 12), (17, 5)], fill=ST_L, width=1)
    p[18, 5] = ST_L
    p[19, 4] = ST_L
    d.line([(7, 10), (12, 15)], fill=GOLD, width=2)
    d.line([(9, 14), (6, 17)], fill=LEA, width=2)
    p[5, 18] = GOLD
    return add_outline(im)


def axe():
    im, d, p = canvas()
    d.line([(4, 21), (16, 7)], fill=WOOD, width=2)
    d.line([(5, 21), (17, 7)], fill=WOOD_D, width=1)
    d.polygon([(12, 6), (16, 2), (22, 7), (21, 13), (16, 10)], fill=ST_M)
    d.line([(16, 2), (22, 7)], fill=ST_L)
    d.line([(22, 7), (21, 13)], fill=ST_L)
    d.line([(12, 6), (16, 10)], fill=ST_D)
    return add_outline(im)


def anchor():
    im, d, p = canvas()
    IRON, IRON_HI = P('#8d939f'), P('#c3c8d0')
    d.ellipse([9, 1, 14, 6], outline=IRON, width=2)
    d.rectangle([11, 6, 12, 19], fill=IRON)
    d.line([(11, 6), (11, 19)], fill=IRON_HI)
    d.rectangle([7, 7, 16, 8], fill=IRON)
    d.arc([4, 9, 19, 21], 20, 160, fill=IRON, width=2)
    d.polygon([(3, 12), (6, 14), (4, 16)], fill=IRON)
    d.polygon([(20, 12), (17, 14), (19, 16)], fill=IRON)
    p[8, 7] = IRON_HI
    return add_outline(im)


def harpoon():
    im, d, p = canvas()
    d.line([(3, 21), (17, 7)], fill=WOOD, width=2)
    d.line([(4, 21), (18, 7)], fill=WOOD_D, width=1)
    d.polygon([(16, 6), (22, 1), (19, 9)], fill=ST_M)
    d.line([(17, 6), (22, 1)], fill=ST_L)
    p[15, 6] = ST_M
    p[14, 5] = ST_M
    p[19, 10] = ST_M
    p[20, 11] = ST_M
    for (x, y) in ((5, 16), (6, 17), (7, 16), (8, 17), (9, 16)):
        p[x, y] = P('#c9a46a')
    return add_outline(im)


def crossbow():
    im, d, p = canvas()
    d.rectangle([10, 7, 13, 21], fill=WOOD)
    d.line([(13, 7), (13, 21)], fill=WOOD_D)
    d.arc([2, 3, 21, 15], 200, 340, fill=ST_M, width=2)
    d.line([(4, 7), (11, 11)], fill=P('#e8e0cc'))
    d.line([(19, 7), (12, 11)], fill=P('#e8e0cc'))
    d.line([(11, 2), (11, 11)], fill=IRON)
    p[11, 1] = ST_L
    p[10, 2] = ST_L
    p[12, 2] = ST_L
    d.rectangle([9, 15, 10, 17], fill=IRON_D)
    return add_outline(im)


def blunderbuss():
    im, d, p = canvas()
    d.polygon([(2, 15), (8, 13), (10, 17), (4, 21)], fill=WOOD)
    d.line([(3, 20), (9, 17)], fill=WOOD_D)
    d.line([(8, 15), (18, 7)], fill=P('#b08a3a'), width=3)
    d.line([(8, 14), (17, 7)], fill=P('#e0c070'))
    d.polygon([(16, 6), (21, 2), (23, 7), (19, 10)], fill=P('#b08a3a'))
    d.line([(21, 2), (23, 7)], fill=P('#e0c070'))
    p[21, 4] = IRON_D
    p[21, 5] = IRON_D
    d.arc([8, 14, 13, 20], 0, 180, fill=IRON)
    return add_outline(im)


def mace():
    im, d, p = canvas()
    d.line([(4, 21), (13, 12)], fill=WOOD, width=2)
    d.line([(5, 21), (14, 12)], fill=WOOD_D, width=1)
    p[3, 22] = GOLD
    p[4, 22] = GOLD
    d.ellipse([11, 4, 20, 13], fill=ST_M)
    d.ellipse([12, 5, 16, 8], fill=ST_L)
    d.arc([11, 4, 20, 13], 0, 90, fill=ST_D)
    for (x, y) in ((15, 2), (15, 3), (21, 8), (22, 8), (9, 8), (10, 8), (19, 4), (20, 3), (20, 12), (21, 13), (11, 5), (10, 4)):
        p[x, y] = ST_D if (x, y) not in ((15, 2), (22, 8), (9, 8), (20, 3), (21, 13), (10, 4)) else ST_L
    return add_outline(im)


def lantern(glow=True):
    im, d, p = canvas()
    d.arc([8, 0, 15, 7], 180, 360, fill=IRON, width=1)
    d.polygon([(7, 5), (16, 5), (18, 8), (5, 8)], fill=IRON)
    d.rectangle([6, 9, 17, 18], fill=P('#ffd45a'))
    d.rectangle([9, 11, 14, 16], fill=P('#fff3b0'))
    for x in (6, 11, 12, 17):
        d.line([(x, 9), (x, 18)], fill=IRON_D)
    d.rectangle([5, 19, 18, 21], fill=IRON)
    d.line([(5, 8), (18, 8)], fill=IRON_D)
    return add_outline(im)


def shield():
    im, d, p = canvas()
    d.polygon([(4, 2), (19, 2), (19, 12), (11, 21), (4, 12)], fill=WOOD)
    for x in (8, 12, 16):
        d.line([(x, 3), (x, 16 if x != 12 else 19)], fill=WOOD_D)
    d.line([(4, 2), (19, 2)], fill=P('#9aa0aa'))
    d.line([(4, 2), (4, 12)], fill=P('#9aa0aa'))
    d.line([(19, 2), (19, 12)], fill=IRON)
    d.line([(4, 12), (11, 20)], fill=P('#9aa0aa'))
    d.line([(19, 12), (12, 20)], fill=IRON)
    d.ellipse([9, 7, 14, 12], fill=ST_M)
    p[10, 8] = ST_L
    p[11, 8] = ST_L
    return add_outline(im)


# ---------- set pieces ----------
def glasses():
    im, d, p = canvas()
    d.line([(1, 9), (22, 9)], fill=P('#141418'))
    d.rounded_rectangle([2, 9, 10, 15], radius=2, fill=P('#141418'))
    d.rounded_rectangle([13, 9, 21, 15], radius=2, fill=P('#141418'))
    d.line([(10, 10), (13, 10)], fill=P('#141418'))
    p[4, 11] = P('#6a7c98')
    p[5, 11] = P('#6a7c98')
    p[15, 11] = P('#6a7c98')
    p[16, 11] = P('#6a7c98')
    p[4, 12] = P('#3a4558')
    p[15, 12] = P('#3a4558')
    return add_outline(im, (200, 200, 210, 255))


def glove():
    im, d, p = canvas()
    SK, SK_S = P('#d9a27a'), P('#b57b57')
    d.rectangle([6, 11, 17, 21], fill=LEA)
    for i, x in enumerate((6, 9, 12, 15)):
        top = 5 if i in (1, 2) else 6
        d.rectangle([x, top + 2, x + 1, 11], fill=LEA)
        d.rectangle([x, top, x + 1, top + 1], fill=SK)
        p[x + 1, top + 1] = SK_S
        d.line([(x, top + 2), (x + 1, top + 2)], fill=LEA_L)
    d.polygon([(17, 14), (21, 11), (22, 13), (18, 18)], fill=LEA)
    p[21, 10] = SK
    p[22, 11] = SK
    d.line([(6, 18), (17, 18)], fill=LEA_D)
    d.line([(6, 12), (17, 12)], fill=LEA_L)
    for x in (8, 11, 14):
        p[x, 15] = P('#c9ced6')
    return add_outline(im)


def cape():
    im, d, p = canvas()
    G, G_L, G_D = P('#2f5a34'), P('#3f7144'), P('#21422a')
    FUR, FUR_L, FUR_D = P('#7f9670'), P('#a3b893'), P('#4a5c40')
    d.polygon([(6, 6), (17, 6), (21, 20), (17, 22), (12, 21), (7, 22), (2, 20)], fill=G)
    for (x0, x1) in ((8, 6), (11, 11), (14, 16), (16, 19)):
        d.line([(x0 + 1, 10), (x1, 20)], fill=G_L)
    d.line([(17, 6), (21, 20)], fill=G_D)
    d.line([(3, 20), (7, 22)], fill=G_D)
    d.line([(12, 21), (17, 22)], fill=G_D)
    d.ellipse([4, 2, 19, 9], fill=FUR)
    d.ellipse([8, 4, 15, 7], fill=FUR_D)
    for x in range(5, 19, 2):
        p[x, 3] = FUR_L
    for x in range(6, 18, 3):
        p[x, 8] = FUR_D
    p[11, 9] = GOLD
    p[12, 9] = GOLD
    p[11, 10] = GOLD_D
    p[12, 10] = GOLD_D
    return add_outline(im)


def harness():
    im, d, p = canvas()
    d.line([(5, 2), (11, 20)], fill=LEA, width=3)
    d.line([(18, 2), (12, 20)], fill=LEA, width=3)
    d.line([(6, 2), (12, 20)], fill=LEA_D)
    d.rectangle([9, 9, 14, 13], fill=P('#b8bcc4'))
    d.rectangle([10, 10, 13, 12], fill=LEA_D)
    d.rectangle([2, 12, 7, 18], fill=P('#6b4022'))
    d.line([(2, 12), (7, 12)], fill=LEA_D)
    p[4, 14] = P('#c9ced6')
    d.rectangle([16, 13, 21, 19], fill=P('#6b4022'))
    d.line([(16, 13), (21, 13)], fill=LEA_D)
    p[18, 15] = P('#c9ced6')
    return add_outline(im)


def belt():
    im, d, p = canvas()
    d.rectangle([0, 11, 23, 15], fill=P('#4a2e1a'))
    d.line([(0, 11), (23, 11)], fill=LEA_L)
    d.rectangle([3, 10, 7, 16], outline=P('#c9ced6'))
    d.rectangle([12, 6, 21, 18], fill=P('#8f949c'))
    d.line([(12, 6), (21, 6)], fill=P('#c9ced6'))
    d.rectangle([13, 8, 20, 12], fill=P('#2a2d33'))
    p[14, 10] = P('#3ee06b')
    p[16, 10] = P('#ff4a3a')
    p[18, 10] = P('#4aa8ff')
    d.line([(19, 5), (20, 1)], fill=IRON_D)
    p[20, 1] = P('#ff4a3a')
    for x in (14, 16, 18):
        p[x, 15] = IRON_D
    return add_outline(im)


def sweater():
    im, d, p = canvas()
    RED, RED_S, GRN, WHT = P('#c23b2c'), P('#8e2a20'), P('#2f7a46'), P('#f2ece0')
    d.polygon([(7, 3), (16, 3), (22, 8), (21, 17), (18, 17), (18, 21), (5, 21), (5, 17), (2, 17), (1, 8)], fill=RED)
    d.rectangle([9, 2, 14, 3], fill=RED_S)
    d.rectangle([5, 7, 18, 9], fill=GRN)
    d.rectangle([2, 12, 5, 13], fill=GRN)
    d.rectangle([18, 12, 21, 13], fill=GRN)
    for x in range(5, 19, 2):
        p[x, 8] = WHT
    for cx in (8, 15):
        for dx, dy in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):
            p[cx + dx, 14 + dy] = WHT
    p[11, 12] = WHT
    p[12, 16] = WHT
    d.rectangle([5, 19, 18, 21], fill=GRN)
    for x in range(6, 18, 3):
        p[x, 20] = WHT
    d.line([(18, 4), (22, 8)], fill=RED_S)
    return add_outline(im)


# ---------- sheet helpers ----------
BG = P('#1c1828')


def frame(sheet, x, y, border, inner, thick=2):
    d = ImageDraw.Draw(sheet)
    d.rectangle([x, y, x + 31, y + 31], fill=inner)
    for t in range(thick):
        d.rectangle([x + t, y + t, x + 31 - t, y + 31 - t], outline=border)
    d.point([(x, y), (x + 31, y), (x, y + 31), (x + 31, y + 31)], fill=BG)


def mix(a, b, t):
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)


def grid_sheet(items, cols, cell_w, row_h, top, name, two_lines=False):
    rows = math.ceil(len(items) / cols)
    W = cols * cell_w
    H = top + rows * row_h + 4
    sheet = Image.new('RGBA', (W, H), BG)
    for i, it in enumerate(items):
        r, c = divmod(i, cols)
        cx = c * cell_w + cell_w // 2
        y = top + r * row_h
        border, inner = it['border'], it['inner']
        frame(sheet, cx - 16, y, border, inner, it.get('thick', 2))
        if it.get('fx'):
            it['fx'](sheet, cx - 16, y)
        sheet.alpha_composite(it['icon'], (cx - 12, y + 4))
        lines = it['label'].split('\n')
        for k, line in enumerate(lines):
            draw_text_centered(sheet, cx, y + 37 + 10 * k, line, it.get('label_col', hexc('#fff4dc')),
                               outline=it.get('label_outline'))
        if two_lines:
            draw_text_centered(sheet, cx, y + 37 + 10 * len(lines), it['sub'], it.get('sub_col', hexc('#9d9d9d')))
    sheet = sheet.convert('RGB')
    sheet.save(OUT + name + '_small.png')
    upscale(sheet, 1344 // W).save(OUT + name + '.png')
    print(name, sheet.size, 1344 // W)


NEUTRAL_B, NEUTRAL_I = P('#6d6880'), P('#2a2438')

# weapons
weapons = [('ESPADA', sword()), ('DAGA', dagger()), ('HACHA', axe()), ('MAZA', mace()), ('ANCLA', anchor()),
           ('ARPÓN', harpoon()), ('BALLESTA', crossbow()), ('TRABUCO', blunderbuss()), ('FAROL', lantern()),
           ('ESCUDO', shield())]
grid_sheet([dict(icon=i, label=l, border=NEUTRAL_B, inner=NEUTRAL_I) for l, i in weapons],
           5, 67, 52, 8, 'armas')

# rarities: same sword, different frames
RAR = [('COMÚN', '#9d9d9d'), ('MÁGICO', '#4f8df7'), ('RARO', '#ecdf45'), ('ÉPICO', '#a35cf0'),
       ('LEGENDARIO', '#ff8a1f'), ('DE CONJUNTO', '#3fcf6a'), ('CORRUPTO', '#7a3fb0'), ('RADIANTE', '#ffd75e')]


def sparkles(color, pts):
    def fx(sheet, x, y):
        for (sx, sy) in pts:
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                sheet.putpixel((x + sx + dx, y + sy + dy), P(color) if (dx, dy) != (0, 0) else P('#ffffff'))
    return fx


def smoke(sheet, x, y):
    for (sx, sy) in ((5, 22), (7, 25), (24, 6), (26, 9), (4, 8), (25, 24), (22, 26)):
        sheet.putpixel((x + sx, y + sy), P('#7a3fb0'))
        sheet.putpixel((x + sx + 1, y + sy), P('#4a2a6a'))


def rays(sheet, x, y):
    d = ImageDraw.Draw(sheet)
    cx, cy = x + 16, y + 16
    for k in range(0, 360, 30):
        a = math.radians(k)
        for r in range(9, 14):
            px_, py_ = int(cx + r * math.cos(a)), int(cy + r * math.sin(a))
            if x + 2 < px_ < x + 29 and y + 2 < py_ < y + 29:
                d.point((px_, py_), fill=P('#fff1b0') if r % 2 else P('#ffd75e'))


items = []
for name, col in RAR:
    c = hexc(col)
    inner = mix(hexc('#221d30'), c, 0.16)
    it = dict(label=name, border=c + (255,), inner=inner, label_col=c, icon=sword())
    if name == 'ÉPICO':
        it['fx'] = sparkles('#c9a0ff', [(6, 6), (25, 24)])
    if name == 'LEGENDARIO':
        it['fx'] = sparkles('#ffc27a', [(6, 6), (25, 7), (24, 25)])
        it['thick'] = 3
    if name == 'CORRUPTO':
        it['border'] = P('#0e0a12')
        it['inner'] = P('#2a1838')
        it['icon'] = sword(blade=(P('#9a7ab8'), P('#4a3058'), P('#24182e')), guard=P('#6a2a8a'))
        it['fx'] = smoke
        it['label_col'] = hexc('#120c18')
        it['label_outline'] = hexc('#a66ad8')
    if name == 'RADIANTE':
        it['inner'] = P('#5a4a26')
        it['fx'] = rays
        it['thick'] = 3
        it['icon'] = sword(blade=(P('#ffffff'), P('#fff0b8'), P('#e0b84a')), guard=P('#fff3c4'))
        it['label_col'] = hexc('#fff6d2')
        it['label_outline'] = hexc('#a8660a')
    if name == 'DE CONJUNTO':
        it['fx'] = sparkles('#9af0b0', [(6, 25)])
    items.append(it)
grid_sheet(items, 4, 84, 52, 8, 'rarezas')

# set pieces
SETC = hexc('#3fcf6a')
set_items = [('GAFAS DE SOL', 'NIVEL 25', glasses()), ('GUANTES SIN DEDOS', 'NIVEL 28', glove()),
             ('CAPA VERDE', 'NIVEL 32', cape()), ('ARNÉS DE CUERO', 'NIVEL 36', harness()),
             ('CINTURÓN CON\nRADIOBALIZA', 'NIVEL 40', belt()), ('JERSEY', 'NIVEL 45', sweater())]
grid_sheet([dict(icon=i, label=l, sub=s_, border=SETC + (255,), inner=mix(hexc('#221d30'), SETC, 0.14),
                 sub_col=SETC) for l, s_, i in set_items],
           3, 112, 70, 8, 'conjunto', two_lines=True)
