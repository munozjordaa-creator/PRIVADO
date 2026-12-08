import os as _os
AQUI = _os.path.dirname(_os.path.abspath(__file__))  # carpeta de los scripts
IMAGENES = _os.path.join(AQUI, '..', 'imagenes', '')  # donde se guardan las imágenes
import sys
from PIL import Image, ImageDraw
sys.path.insert(0, AQUI)
from px import draw_text, draw_text_centered, text_width, hexc, add_outline, upscale

OUT = IMAGENES
P = lambda h: hexc(h, 255)

SKIN, SKIN_S, SKIN_L = P('#d9a27a'), P('#b57b57'), P('#eab991')
HAIR, HAIR_L, FADE = P('#2a1c15'), P('#4a3428'), P('#7a5a46')
BEARD, BEARD_L = P('#2a1c15'), P('#45302a')
LIP = P('#a85a48')


class Spr:
    def __init__(self, w=40, h=56):
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        self.p = self.im.load()
        self.d = ImageDraw.Draw(self.im)
        self.w, self.h = w, h

    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.p[x, y] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def hline(self, x0, x1, y, c):
        self.rect(x0, y, x1, y, c)

    def vline(self, x, y0, y1, c):
        self.rect(x, y0, x, y1, c)


def head(s, glasses):
    # ears
    s.rect(13, 10, 13, 12, SKIN_S)
    s.rect(26, 10, 26, 12, SKIN_S)
    # face
    s.rect(14, 6, 25, 15, SKIN)
    s.rect(15, 5, 24, 5, SKIN)
    s.rect(15, 16, 24, 16, SKIN)
    s.vline(25, 7, 15, SKIN_S)
    s.vline(14, 8, 12, SKIN_L)
    # hair: short on top with a small quiff, faded sides
    s.rect(15, 2, 24, 6, HAIR)
    s.rect(14, 4, 25, 6, HAIR)
    s.rect(17, 1, 23, 2, HAIR)
    s.hline(18, 22, 1, HAIR_L)
    s.hline(17, 21, 3, HAIR_L)
    s.rect(14, 7, 14, 10, FADE)
    s.rect(25, 7, 25, 10, FADE)
    s.px(15, 7, FADE)
    s.px(24, 7, FADE)
    # eyebrows
    s.hline(16, 18, 8, HAIR)
    s.hline(21, 23, 8, HAIR)
    if glasses:
        g, gl = P('#121216'), P('#6a7c98')
        s.hline(15, 24, 9, g)
        s.rect(15, 10, 18, 11, g)
        s.rect(21, 10, 24, 11, g)
        s.hline(19, 20, 10, g)
        s.px(16, 10, gl)
        s.px(22, 10, gl)
    else:
        s.rect(17, 10, 17, 11, P('#1a1420'))
        s.rect(22, 10, 22, 11, P('#1a1420'))
        s.px(16, 10, P('#f3eee6'))
        s.px(23, 10, P('#f3eee6'))
    # nose
    s.px(19, 12, SKIN_S)
    s.px(20, 12, SKIN_S)
    # beard + moustache
    s.rect(14, 11, 15, 15, BEARD)
    s.rect(24, 11, 25, 15, BEARD)
    s.hline(16, 23, 13, BEARD)
    s.hline(17, 22, 13, BEARD_L)
    s.rect(14, 15, 25, 16, BEARD)
    s.hline(15, 24, 17, BEARD)
    s.hline(16, 23, 18, BEARD)
    s.hline(17, 22, 19, BEARD)
    s.hline(16, 17, 14, BEARD)
    s.hline(22, 23, 14, BEARD)
    s.hline(18, 21, 14, LIP)
    s.px(17, 16, BEARD_L)
    s.px(21, 17, BEARD_L)
    s.px(19, 16, BEARD_L)


def body_set(s):
    RED, RED_S = P('#c23b2c'), P('#8e2a20')
    GRN, WHT = P('#2f7a46'), P('#f2ece0')
    CAPE, CAPE_S, CAPE_L = P('#2f5a34'), P('#21422a'), P('#3f7144')
    FUR, FUR_S, FUR_L = P('#6f8c62'), P('#536d4b'), P('#93ad84')
    # cape behind
    s.d.polygon([(10, 18), (29, 18), (35, 50), (4, 50)], fill=CAPE)
    for x in (6, 9, 30, 33):
        s.vline(x, 30, 49, CAPE_L if x < 20 else CAPE_S)
    s.hline(4, 35, 50, CAPE_S)
    # fur collar
    s.d.ellipse([9, 15, 30, 22], fill=FUR)
    for x in range(10, 30, 2):
        s.px(x, 16, FUR_L)
        s.px(x + 1, 21, FUR_S)
    # arms (sweater sleeves)
    for x0 in (7, 29):
        s.rect(x0, 19, x0 + 3, 32, RED)
        s.vline(x0 + 3, 19, 32, RED_S)
        s.rect(x0, 26, x0 + 3, 27, GRN)
        s.px(x0 + 1, 26, WHT)
        s.px(x0 + 3, 27, WHT)
        s.hline(x0, x0 + 3, 32, RED_S)
    # torso
    s.rect(11, 19, 28, 34, RED)
    s.rect(12, 18, 27, 18, RED)
    s.vline(28, 19, 34, RED_S)
    s.vline(27, 20, 34, RED_S)
    s.hline(16, 23, 18, RED_S)
    # band with zigzag
    s.rect(11, 21, 28, 23, GRN)
    for x in range(11, 29):
        if x % 2 == 0:
            s.px(x, 22, WHT)
    # snowflakes
    for cx in (15, 20, 25):
        for dx, dy in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)):
            s.px(cx + dx, 27 + dy, WHT)
        s.px(cx - 1, 25, WHT)
        s.px(cx + 1, 29, WHT)
    s.rect(11, 31, 28, 32, GRN)
    for x in range(12, 28, 3):
        s.px(x, 31, WHT)
    for x in range(11, 29):
        s.px(x, 34, RED_S if x % 2 else RED)
    # harness straps + pouch
    LEA, LEA_S, MET = P('#7a4a2a'), P('#4f2f19'), P('#b8bcc4')
    for x in (13, 25):
        s.vline(x, 18, 33, LEA)
        s.vline(x + 1, 18, 33, LEA_S)
    s.rect(12, 23, 15, 27, P('#6b4022'))
    s.hline(12, 15, 23, LEA_S)
    s.px(13, 25, MET)
    s.px(26, 20, MET)
    s.px(13, 20, MET)
    # fingerless gloves
    GLV, GLV_L = P('#4a2f1c'), P('#6b4428')
    for x0 in (7, 29):
        s.rect(x0, 33, x0 + 3, 35, GLV)
        s.hline(x0, x0 + 3, 33, GLV_L)
        s.hline(x0, x0 + 3, 36, SKIN)
        s.px(x0 + 3, 36, SKIN_S)
    # trousers
    PNT, PNT_S = P('#5b5f3a'), P('#40432a')
    s.rect(13, 36, 26, 39, PNT)
    s.rect(13, 40, 18, 49, PNT)
    s.rect(21, 40, 26, 49, PNT)
    s.vline(18, 40, 49, PNT_S)
    s.vline(26, 36, 49, PNT_S)
    s.rect(13, 42, 14, 45, PNT_S)
    s.rect(25, 42, 26, 45, PNT_S)
    # belt, buckle, pouches, radio beacon
    s.rect(11, 34, 28, 35, P('#3f2716'))
    s.rect(19, 34, 20, 35, MET)
    s.rect(11, 35, 14, 38, P('#6b4022'))
    s.hline(11, 14, 35, LEA_S)
    s.rect(23, 34, 27, 38, P('#8f949c'))
    s.hline(23, 27, 34, P('#c9ced6'))
    s.px(24, 36, P('#3ee06b'))
    s.px(25, 36, P('#ff4a3a'))
    s.px(26, 36, P('#4aa8ff'))
    # boots
    BT, BT_L, SOLE = P('#3a2a20'), P('#55402f'), P('#1f1712')
    s.rect(12, 49, 18, 52, BT)
    s.rect(21, 49, 27, 52, BT)
    s.hline(12, 18, 49, BT_L)
    s.hline(21, 27, 49, BT_L)
    s.hline(12, 18, 53, SOLE)
    s.hline(21, 27, 53, SOLE)
    # sword in the right hand
    ST, ST_S, GOLD = P('#d6dbe2'), P('#8a909a'), P('#d8b04a')
    s.hline(28, 34, 37, GOLD)
    s.rect(30, 38, 31, 50, ST)
    s.vline(31, 38, 50, ST_S)
    s.px(30, 51, ST)
    s.rect(30, 33, 31, 36, P('#5a3a22'))


def body_start(s):
    LIN, LIN_S, LIN_L = P('#d8c9a3'), P('#ad9b74'), P('#e8dcbc')
    # arms: short linen sleeves, bare forearms
    for x0 in (7, 29):
        s.rect(x0, 19, x0 + 3, 25, LIN)
        s.vline(x0 + 3, 19, 25, LIN_S)
        s.hline(x0, x0 + 3, 25, LIN_S)
        s.rect(x0, 26, x0 + 3, 36, SKIN)
        s.vline(x0 + 3, 26, 36, SKIN_S)
    # shirt
    s.rect(11, 19, 28, 35, LIN)
    s.rect(12, 18, 27, 18, LIN)
    s.vline(28, 19, 35, LIN_S)
    s.vline(27, 21, 35, LIN_S)
    s.vline(12, 20, 33, LIN_L)
    # v-neck with laces
    s.rect(18, 18, 21, 19, SKIN)
    s.rect(19, 20, 20, 22, SKIN)
    s.px(19, 21, P('#8a6a4a'))
    s.px(20, 22, P('#8a6a4a'))
    # patch
    s.rect(23, 27, 25, 29, P('#b8a47c'))
    s.px(23, 27, P('#8a7858'))
    s.px(25, 29, P('#8a7858'))
    # rope belt
    s.hline(11, 28, 34, P('#a08050'))
    s.px(16, 35, P('#a08050'))
    s.px(16, 36, P('#a08050'))
    # trousers
    TR, TR_S = P('#6b4a2e'), P('#4a321e')
    s.rect(13, 36, 26, 39, TR)
    s.rect(13, 40, 18, 49, TR)
    s.rect(21, 40, 26, 49, TR)
    s.vline(18, 40, 49, TR_S)
    s.vline(26, 36, 49, TR_S)
    s.rect(14, 43, 15, 44, P('#86633f'))
    # worn boots
    BT, BT_L, SOLE = P('#5a4030'), P('#735440'), P('#2a1d14')
    s.rect(12, 49, 18, 52, BT)
    s.rect(21, 49, 27, 52, BT)
    s.hline(12, 18, 49, BT_L)
    s.hline(21, 27, 49, BT_L)
    s.px(16, 51, P('#3e2c20'))
    s.hline(12, 18, 53, SOLE)
    s.hline(21, 27, 53, SOLE)
    # rusty machete in the right hand
    BL, BL_S, RUST = P('#a39a90'), P('#6f6760'), P('#a0522d')
    s.rect(30, 33, 31, 36, P('#5a3a22'))
    s.rect(30, 37, 31, 45, BL)
    s.rect(30, 44, 32, 48, BL)
    s.vline(32, 44, 48, BL_S)
    s.px(31, 49, BL)
    s.px(30, 40, RUST)
    s.px(31, 46, RUST)
    s.px(32, 47, RUST)


def make(kind):
    s = Spr()
    if kind == 'set':
        body_set(s)
    else:
        body_start(s)
    head(s, glasses=(kind == 'set'))
    return add_outline(s.im)


start = make('start')
full = make('set')
start.save(OUT + 'pj_inicial_small.png')
full.save(OUT + 'pj_guardian_small.png')

# ---------- character sheet ----------
CW, CH = 224, 160
sheet = Image.new('RGBA', (CW, CH), P('#1c1828'))
sd = ImageDraw.Draw(sheet)
# soft vertical gradient
for y in range(CH):
    t = y / CH
    c = (int(28 + 14 * t), int(24 + 10 * t), int(40 + 16 * t), 255)
    sd.line([(0, y), (CW, y)], fill=c)
cards = [(4, 'start', 'EQUIPO INICIAL', 'NIVEL 1 · COMÚN', hexc('#9d9d9d'), hexc('#5d5a66')),
         (116, 'set', 'GUARDIÁN DEL FARO', 'CONJUNTO COMPLETO', hexc('#3fcf6a'), hexc('#c9a46a'))]
for x0, kind, t1, t2, c2, border in cards:
    x1 = x0 + 103
    sd.rectangle([x0, 4, x1, 155], fill=P('#262036'), outline=border + (255,))
    sd.line([(x0 + 1, 5), (x1 - 1, 5)], fill=P('#3a3150'))
    cx = (x0 + x1) // 2
    if kind == 'set':
        for (sx, sy) in ((cx - 40, 24), (cx + 38, 40), (cx - 34, 104), (cx + 41, 98)):
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                sheet.putpixel((sx + dx, sy + dy), P('#fff3c4') if (dx, dy) == (0, 0) else P('#e8c66a'))
    # ground shadow
    sd.ellipse([cx - 30, 118, cx + 30, 126], fill=P('#16121f'))
    spr = upscale(make(kind), 2)
    sheet.alpha_composite(spr, (cx - spr.width // 2, 12))
    draw_text_centered(sheet, cx, 131, t1, hexc('#fff4dc'))
    draw_text_centered(sheet, cx, 145, t2, c2)

sheet = sheet.convert('RGB')
sheet.save(OUT + 'personaje_small.png')
upscale(sheet, 6).save(OUT + 'personaje.png')
print('ok', sheet.size)
