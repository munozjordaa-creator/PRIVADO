"""Pixel-art helpers: 5x7 bitmap font, outlines, scaling."""
import numpy as np
from PIL import Image, ImageDraw

GLYPHS = {
    'A': [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    'B': ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
    'C': [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
    'D': ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
    'E': ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    'F': ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
    'G': [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
    'H': ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    'I': [".###.", "..#..", "..#..", "..#..", "..#..", "..#..", ".###."],
    'J': ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
    'K': ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
    'L': ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
    'M': ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
    'N': ["#...#", "#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#"],
    'O': [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    'P': ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
    'Q': [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
    'R': ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
    'S': [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
    'T': ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
    'U': ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    'V': ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
    'W': ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#."],
    'X': ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
    'Y': ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
    'Z': ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
    '0': [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
    '1': ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
    '2': [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
    '3': ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
    '4': ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
    '5': ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
    '6': ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
    '7': ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
    '8': [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
    '9': [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
    '-': [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
    '.': [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
    ':': [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
    '+': [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
    '%': ["##...", "##..#", "...#.", "..#..", ".#...", "#..##", "...##"],
    '(': ["...#.", "..#..", ".#...", ".#...", ".#...", "..#..", "...#."],
    ')': [".#...", "..#..", "...#.", "...#.", "...#.", "..#..", ".#..."],
    ',': [".....", ".....", ".....", ".....", ".##..", "..#..", ".#..."],
    '/': [".....", "....#", "...#.", "..#..", ".#...", "#....", "....."],
    '!': ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
    '·': [".....", ".....", ".....", "..#..", ".....", ".....", "....."],
}
ACCENTED = {'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U', 'Ñ': 'N'}
ACUTE = ["...#.", "..#.."]
TILDE = [".##.#", "#.##."]


def text_width(text):
    w = 0
    for ch in text.upper():
        w += 4 if ch == ' ' else 6
    return max(0, w - 1)


def _glyph_pixels(ch):
    """Yield (dx, dy) for lit pixels of one character; dy may be negative (accents)."""
    base = ACCENTED.get(ch, ch)
    rows = GLYPHS.get(base)
    if rows is None:
        return
    for dy, row in enumerate(rows):
        for dx, c in enumerate(row):
            if c == '#':
                yield dx, dy
    if ch in ACCENTED:
        mark = TILDE if ch == 'Ñ' else ACUTE
        for i, row in enumerate(mark):
            for dx, c in enumerate(row):
                if c == '#':
                    yield dx, i - 3


def draw_text(img, x, y, text, color, outline=None, shadow=None):
    """Draw uppercase pixel text with its cap top at y. Optional 1px outline or drop shadow."""
    pix = img.load()
    W, H = img.size
    pts = []
    cx = x
    for ch in text.upper():
        if ch == ' ':
            cx += 4
            continue
        for dx, dy in _glyph_pixels(ch):
            pts.append((cx + dx, y + dy))
        cx += 6

    def put(px_, py_, col):
        if 0 <= px_ < W and 0 <= py_ < H:
            if len(col) == 3 and img.mode == 'RGBA':
                col = col + (255,)
            pix[px_, py_] = col

    if outline is not None:
        s = set(pts)
        for (px_, py_) in pts:
            for ox in (-1, 0, 1):
                for oy in (-1, 0, 1):
                    q = (px_ + ox, py_ + oy)
                    if q not in s:
                        put(q[0], q[1], outline)
    if shadow is not None:
        for (px_, py_) in pts:
            put(px_ + 1, py_ + 1, shadow)
    for (px_, py_) in pts:
        put(px_, py_, color)
    return cx - x - 1


def draw_text_centered(img, cx, y, text, color, outline=None, shadow=None):
    w = text_width(text)
    return draw_text(img, cx - w // 2, y, text, color, outline, shadow)


def hexc(h, a=None):
    h = h.lstrip('#')
    t = tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
    return t + (a,) if a is not None else t


def add_outline(img, color=(26, 20, 32, 255), diagonal=False):
    a = np.array(img.convert('RGBA'))
    alpha = a[:, :, 3] > 0
    p = np.pad(alpha, 1)
    n = p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    if diagonal:
        n = n | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
    edge = n & ~alpha
    a[edge] = color
    return Image.fromarray(a, 'RGBA').copy()


def upscale(img, s):
    return img.resize((img.width * s, img.height * s), Image.NEAREST)


def paste(dst, src, x, y):
    dst.alpha_composite(src, (x, y)) if dst.mode == 'RGBA' else dst.paste(src, (x, y), src)


def sprite_from_ascii(rows, palette):
    """rows: list of strings; palette: dict char -> RGBA. '.' or ' ' transparent."""
    h = len(rows)
    w = max(len(r) for r in rows)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    pix = img.load()
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c in palette:
                pix[x, y] = palette[c]
    return img


def panel(draw, x0, y0, x1, y1, fill, border, inner=None):
    """Retro UI panel with 1px border and optional inner highlight."""
    draw.rectangle([x0, y0, x1, y1], fill=fill)
    draw.rectangle([x0, y0, x1, y1], outline=border)
    if inner is not None:
        draw.line([x0 + 1, y0 + 1, x1 - 1, y0 + 1], fill=inner)
