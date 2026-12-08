"""Export the manual's pixel art (font, weapon and skill icons) to a JS data file for the prototype."""
import os as _os
AQUI = _os.path.dirname(_os.path.abspath(__file__))  # carpeta de los scripts
IMAGENES = _os.path.join(AQUI, '..', 'imagenes', '')  # donde se guardan las imágenes
import sys, io, contextlib, json
sys.path.insert(0, AQUI)
with contextlib.redirect_stdout(io.StringIO()):
    import px, icons, hud
from px import add_outline

CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'


def encode(img):
    img = img.convert('RGBA')
    w, h = img.size
    pal, idx, out = [], {}, []
    pix = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = pix[x, y]
            if a == 0:
                out.append('.')
                continue
            key = (r, g, b, a)
            if key not in idx:
                idx[key] = len(pal)
                pal.append('#%02x%02x%02x' % (r, g, b) + ('' if a == 255 else '%02x' % a))
            out.append(CHARS[idx[key]])
    assert len(pal) <= len(CHARS)
    return {'w': w, 'h': h, 'p': pal, 'd': ''.join(out)}


armas = {
    'espada': icons.sword(), 'daga': icons.dagger(), 'hacha': icons.axe(), 'arpon': icons.harpoon(),
    'ballesta': icons.crossbow(), 'ancla': icons.anchor(), 'maza': icons.mace(), 'trabuco': icons.blunderbuss(),
    'farol': icons.lantern(), 'escudo': icons.shield(),
}
P = hud.P
habil = {
    'remolino': add_outline(hud.icon_whirl()), 'rayo': add_outline(hud.icon_beam()),
    'gancho': add_outline(hud.icon_hook()), 'escudoLuz': add_outline(hud.icon_lshield()),
    'pocion': add_outline(hud.icon_potion(P('#c0202c'), P('#ff7a7a'))),
}
glyphs = dict(px.GLYPHS)
glyphs.update({
    '?': [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
    '¿': ["..#..", ".....", "..#..", ".#...", "#....", "#...#", ".###."],
    '¡': ["..#..", ".....", "..#..", "..#..", "..#..", "..#..", "..#.."],
    "'": ["..#..", "..#..", ".#...", ".....", ".....", ".....", "....."],
    '"': [".#.#.", ".#.#.", ".....", ".....", ".....", ".....", "....."],
    '×': [".....", ".....", "#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
    '<': ["...#.", "..#..", ".#...", "#....", ".#...", "..#..", "...#."],
    '>': [".#...", "..#..", "...#.", "....#", "...#.", "..#..", ".#..."],
    '=': [".....", ".....", "#####", ".....", "#####", ".....", "....."],
    '#': [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
})
data = {
    'fuente': {'g': {k: ''.join(v) for k, v in glyphs.items()}, 'acento': ''.join(px.ACUTE), 'tilde': ''.join(px.TILDE),
               'acentuadas': px.ACCENTED},
    'armas': {k: encode(v) for k, v in armas.items()},
    'habilidades': {k: encode(v) for k, v in habil.items()},
}
js = ('// Generado a partir del arte del manual (fuente 5x7 e iconos). No editar a mano.\n'
      'const ARTE = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
open(_os.path.join(AQUI, '..', '..', 'prototipo', 'js', 'arte.js'), 'w', encoding='utf-8').write(js)
print(len(js), {k: (v['w'], v['h'], len(v['p'])) for k, v in data['armas'].items()})
print({k: (v['w'], v['h'], len(v['p'])) for k, v in data['habilidades'].items()})
