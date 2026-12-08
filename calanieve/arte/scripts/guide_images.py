"""Style-guide images: colour palette and size/scale reference."""
import os as _os
AQUI = _os.path.dirname(_os.path.abspath(__file__))  # carpeta de los scripts
IMAGENES = _os.path.join(AQUI, '..', 'imagenes', '')  # donde se guardan las imágenes
import sys, io, contextlib
from PIL import Image, ImageDraw

GDD = IMAGENES
sys.path.insert(0, AQUI)
import px
from px import draw_text, draw_text_centered, text_width, hexc, upscale

px.GLYPHS['×'] = [".....", ".....", "#...#", ".#.#.", "..#..", ".#.#.", "#...#"]

BG = hexc('#1c1828', 255)
GOLD = hexc('#e8c050')
WHITE = hexc('#fff4dc')
MUTED = hexc('#b8b0c8')

# ------------------------------------------------------------------ palette
GROUPS = [
    ('LUZ DEL FARO', ['FFD75E', 'E8C050', 'FFF3C4']),
    ('BRUMA NEGRA', ['2A1840', '7A3FB0', 'FFB0F4']),
    ('MAR', ['163150', '2F6D8C', 'A9D4E2']),
    ('COSTA', ['D3BA86', '527636', '6C6874']),
    ('PERSONAJE', ['C23B2C', '2F7A46', '2F5A34', 'D9A27A']),
    ('INTERFAZ', ['1C1828', '8A6A32', '1A1420']),
    ('RAREZAS', ['9D9D9D', '4F8DF7', 'ECDF45', 'A35CF0', 'FF8A1F', '3FCF6A', '120C18', 'FFF6D2']),
]
W = 448
ROW = 30
H = 10 + ROW * len(GROUPS) + 2
pal = Image.new('RGBA', (W, H), BG)
pd = ImageDraw.Draw(pal)
for r, (label, colors) in enumerate(GROUPS):
    y = 8 + r * ROW
    draw_text(pal, 10, y + 4, label, GOLD)
    for k, hx in enumerate(colors):
        x = 104 + k * 42
        pd.rectangle([x, y, x + 37, y + 13], fill=hexc('#' + hx, 255))
        pd.rectangle([x - 1, y - 1, x + 38, y + 14], outline=hexc('#4a4458', 255))
        draw_text(pal, x + 1, y + 18, hx, MUTED)
pal = pal.convert('RGB')
pal.save(GDD + 'paleta_small.png')
upscale(pal, 3).save(GDD + 'paleta.png')

# ------------------------------------------------------------------ scale reference
with contextlib.redirect_stdout(io.StringIO()):
    import hud
    import bosses

FLOOR_Y = 60
H2 = FLOOR_Y + 58
sc = Image.new('RGBA', (W, H2), BG)
sd = ImageDraw.Draw(sc)
SAND, SAND2, LINE = hexc('#d3ba86', 255), hexc('#c4a874', 255), hexc('#9c8458', 255)


def tile(cx, cy, fill, outline):
    pts = [(cx, cy - 8), (cx + 16, cy), (cx, cy + 8), (cx - 16, cy)]
    sd.polygon(pts, fill=fill)
    sd.line(pts + [pts[0]], fill=outline)


for j in range(4):
    for i in range(-1, 15):
        cx = 16 + i * 32 + (16 if j % 2 else 0)
        cy = FLOOR_Y + j * 8
        tile(cx, cy, SAND if (i + j) % 2 else SAND2, LINE)
# fade the floor edges into the background
fade = Image.new('RGBA', sc.size, (0, 0, 0, 0))
fd = ImageDraw.Draw(fade)
for x in range(W):
    edge = min(x, W - 1 - x)
    a = max(0, 255 - edge * 12)
    fd.line([(x, FLOOR_Y - 9), (x, FLOOR_Y + 33)], fill=BG[:3] + (a,))
for y in range(FLOOR_Y - 9, FLOOR_Y + 34):
    edge = min(y - (FLOOR_Y - 9), FLOOR_Y + 33 - y)
    a = max(0, 255 - edge * 40)
    fd.line([(0, y), (W, y)], fill=BG[:3] + (a,))
sc.alpha_composite(fade)
# highlighted tile
HX, HY = 48, FLOOR_Y + 8
tile(HX, HY, hexc('#e8d3a0', 255), hexc('#ffd75e', 255))


def stand(spr, fx, fy):
    sh = Image.new('RGBA', sc.size, (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([fx - spr.width // 2 + 2, fy - 3, fx + spr.width // 2 - 2, fy + 3],
                               fill=(20, 12, 28, 110))
    sc.alpha_composite(sh)
    sc.alpha_composite(spr, (fx - spr.width // 2, fy - spr.height + 1))


FEET = FLOOR_Y + 14
stand(hud.make(hud.PLAYER, hud.PLAYER_PAL), 124, FEET)
stand(hud.make(hud.CRAB, hud.CRAB_PAL), 190, FEET)
stand(hud.make(hud.DROWNED, hud.DROWNED_PAL), 250, FEET)
stand(bosses.colossus(), 356, FEET + 2)

LABELS = [(HX, 'BALDOSA', '32×16'), (124, 'PERSONAJE', '20×30'), (190, 'CANGREJO', '15×11'),
          (250, 'AHOGADO', '12×20'), (356, 'JEFE', '48×48 A 96×96')]
for (x, name, size) in LABELS:
    draw_text_centered(sc, x, FLOOR_Y + 36, name, WHITE)
    draw_text_centered(sc, x, FLOOR_Y + 46, size, GOLD)
sc = sc.convert('RGB')
sc.save(GDD + 'escala_small.png')
upscale(sc, 3).save(GDD + 'escala.png')
print('ok', pal.size, sc.size)
