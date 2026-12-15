"""Los tres temas del Bosque de Robledo, hechos para el juego: «Bajo los robles» (paseo), «Colmillos en la espesura»
(peleas) y «Lobo Viejo» (la Bestia). Uso: python3 componer.py [nombre] → escribe nombre.wav."""
import sys
import numpy as np
from sinte import (SR, Mezcla, cuerda, spiccato, pizzicato, metal, flauta, coro, aullido, taiko, tambor_marco, borde, sonaja,
                   limitar, guardar_wav, rng)


def grupos(acordes):
    """Une los compases seguidos con el mismo acorde: [(primer compás, cuántos, acorde)]."""
    out = []
    for i, a in enumerate(acordes):
        if out and out[-1][2] == a:
            out[-1][1] += 1
        else:
            out.append([i + 1, 1, a])
    return out


def bajo_los_robles():
    bpm, comp = 76, 32
    b = 60 / bpm
    t = lambda c, x=0.0: ((c - 1) * 4 + x) * b
    M = Mezcla(comp * 4 * b, cola=7)
    M.pista('bajos', pan=-0.1, rev=0.22, vol=0.75)
    M.pista('cellos', pan=-0.35, rev=0.35, vol=0.62)
    M.pista('violas', pan=0.3, rev=0.4, vol=0.34)
    M.pista('violines', pan=0.5, rev=0.6, vol=0.16)
    M.pista('flauta', pan=0.18, rev=0.5, vol=0.5)
    M.pista('solo', pan=-0.18, rev=0.45, vol=0.62)
    M.pista('tambor', pan=0.0, rev=0.25, vol=0.85)
    M.pista('pizz', pan=0.35, rev=0.35, vol=0.35)
    acordes = ('Dm Dm C C Bb Bb A A  Dm Dm C C Bb Bb A A  Gm Dm Bb C Gm Dm A A  Dm C Bb A Dm C Bb A').split()
    VOZ = {'Dm': [50, 53, 57], 'C': [48, 52, 55], 'Bb': [46, 50, 53], 'A': [45, 49, 52], 'Gm': [43, 46, 50]}
    RAIZ = {'Dm': 38, 'C': 36, 'Bb': 34, 'A': 33, 'Gm': 31}
    ALTA = {'Dm': [69, 74], 'C': [67, 72], 'Bb': [65, 70], 'A': [64, 69], 'Gm': [62, 67]}
    fuerza = lambda c: 0.75 if c <= 4 else 0.55 + 0.45 * min(1, (33 - c) / 5) if c >= 29 else 1.0
    for c, L, a in grupos(acordes):
        dur = L * 4 * b - 0.08
        v = fuerza(c)
        M.poner('bajos', t(c), cuerda(RAIZ[a], dur, 0.9 * v, ataque=0.5, salida=1.2, brillo=1.3, voces=2))
        for k, m in enumerate(VOZ[a]):
            M.poner('cellos', t(c) + 0.03 * k, cuerda(m, dur, 0.55 * v, ataque=0.6, salida=1.3, brillo=1.25))
            if c > 2:
                M.poner('violas', t(c) + 0.05 * k, cuerda(m + 12, dur, 0.4 * v, ataque=0.9, salida=1.4, brillo=1.35))
        if c > 2:
            for m in ALTA[a][:1 if c < 9 else 2]:
                M.poner('violines', t(c) + 0.1, cuerda(m, dur, 0.4 * v, ataque=1.4, salida=1.6, brillo=1.5, vib=0.003))
    # un pizzicato suave que marca el paso en la segunda mitad
    for c in range(17, 29):
        a = acordes[c - 1]
        for x, m in ((0, RAIZ[a] + 12), (2, VOZ[a][2])):
            M.poner('pizz', t(c, x), pizzicato(m, 0.6))
    # la flauta (compases 9-16 y 25-28)
    fl = [(9, 0, 69, 2), (9, 2, 74, 1), (9, 3, 72, 1), (10, 0, 69, 3), (10, 3, 67, .5), (10, 3.5, 65, .5),
          (11, 0, 64, 1.5), (11, 1.5, 65, .5), (11, 2, 67, 1), (11, 3, 64, 1), (12, 0, 60, 3.5),
          (13, 0, 62, 1), (13, 1, 65, 1), (13, 2, 70, 1.5), (13, 3.5, 69, .5), (14, 0, 67, 2), (14, 2, 65, 1), (14, 3, 62, 1),
          (15, 0, 64, 1.5), (15, 1.5, 65, .5), (15, 2, 64, 1), (15, 3, 61, 1), (16, 0, 64, 3.5),
          (25, 0, 77, 1), (25, 1, 76, .5), (25, 1.5, 74, .5), (25, 2, 69, 2), (26, 0, 67, 1), (26, 1, 69, .5), (26, 1.5, 67, .5), (26, 2, 64, 2),
          (27, 0, 65, 1), (27, 1, 67, 1), (27, 2, 69, 1), (27, 3, 70, 1), (28, 0, 69, 3.5)]
    for c, x, m, d in fl:
        M.poner('flauta', t(c, x), flauta(m, d * b * 0.96, 0.75 + 0.1 * rng.uniform(-1, 1)))
    # el violonchelo solo (compases 17-24)
    so = [(17, 0, 62, 2), (17, 2, 58, 1), (17, 3, 60, 1), (18, 0, 62, 1.5), (18, 1.5, 64, .5), (18, 2, 65, 2),
          (19, 0, 65, 1), (19, 1, 62, 1), (19, 2, 58, 2), (20, 0, 60, 1), (20, 1, 64, 1), (20, 2, 67, 1.5), (20, 3.5, 65, .5),
          (21, 0, 62, 2), (21, 2, 67, 1), (21, 3, 65, 1), (22, 0, 65, 1), (22, 1, 64, 1), (22, 2, 62, 2),
          (23, 0, 61, 2), (23, 2, 64, 2), (24, 0, 57, 3.6)]
    for c, x, m, d in so:
        M.poner('solo', t(c, x), cuerda(m, d * b * 0.97, 0.8, ataque=0.12, salida=0.5, brillo=1.05, voces=1, vib=0.006))
    # el pandero: un latido que entra en el compás 5 y se va antes de volver a empezar
    for c in range(5, 31):
        golpes = [(0, 0.8), (1.5, 0.3), (2, 0.55)]
        if 17 <= c <= 24:
            golpes += [(3.5, 0.3)]
        if c >= 29:
            golpes = [(0, 0.5)]
        for x, v in golpes:
            M.poner('tambor', t(c, x), tambor_marco(v * (0.9 + 0.1 * rng.uniform(-1, 1))), jitter=0.004)
    return M.render(rt60=2.6, mojado=1.0, brillo_rev=4500)


def colmillos():
    bpm, comp = 132, 32
    b = 60 / bpm
    s16 = b / 4
    t = lambda c, x=0.0: ((c - 1) * 4 + x) * b
    M = Mezcla(comp * 4 * b, cola=4)
    M.pista('taiko', pan=0.0, rev=0.16, vol=0.75, lo=45)
    M.pista('toms', pan=0.2, rev=0.16, vol=0.6)
    M.pista('borde', pan=0.25, rev=0.12, vol=0.38)
    M.pista('sonaja', pan=-0.35, rev=0.1, vol=0.16)
    M.pista('spic', pan=-0.25, rev=0.2, vol=0.8)
    M.pista('spic2', pan=0.3, rev=0.22, vol=0.5)
    M.pista('bajos', pan=0.0, rev=0.2, vol=0.42)
    M.pista('violines', pan=0.45, rev=0.45, vol=0.3)
    M.pista('trompas', pan=0.1, rev=0.35, vol=0.62)
    acordes = ('Dm Dm Bb C Dm Dm Bb A  Dm Bb C A Dm Bb Gm A  Gm Gm Dm Dm Bb C Dm A  Dm Bb C A Dm Bb A A').split()
    RAIZ = {'Dm': 50, 'Bb': 46, 'C': 48, 'A': 45, 'Gm': 43}
    TERCERA = {'Dm': 3, 'Bb': 4, 'C': 4, 'A': 4, 'Gm': 3}
    ALTA = {'Dm': [69, 77], 'Bb': [65, 74], 'C': [67, 76], 'A': [64, 73], 'Gm': [67, 74]}
    rotura = lambda c: 25 <= c <= 28
    for c, L, a in grupos(acordes):
        dur = L * 4 * b - 0.05
        M.poner('bajos', t(c), cuerda(RAIZ[a] - 12, dur, 0.85, ataque=0.08, salida=0.4, brillo=1.2, voces=2))
        if 9 <= c <= 16 or c >= 25:
            for m in ALTA[a]:
                M.poner('violines', t(c), cuerda(m, dur, 0.5, ataque=0.5, salida=0.6, brillo=1.4))
    pat = [0, 0, 12, 0, 7, 0, None, 0]
    acento = [1.0, 0.55, 0.85, 0.75, 0.9, 0.55, 0.8, 0.6]
    for c in range(1, comp + 1):
        a = acordes[c - 1]
        if not rotura(c):
            for i, d in enumerate(pat):
                m = RAIZ[a] + (TERCERA[a] if d is None else d)
                M.poner('spic', t(c, i / 2), spiccato(m, acento[i]), jitter=0.003)
                if c > 4:
                    M.poner('spic2', t(c, i / 2), spiccato(m + 12, acento[i] * 0.8), jitter=0.003)
        else:
            # la rotura: golpes de cuerda largos en el uno
            M.poner('spic', t(c), cuerda(RAIZ[a], 1.2, 0.9, ataque=0.02, salida=0.6, brillo=1.0))
        # tambores (en semicorcheas)
        grande = [(0, 1.0), (6, 0.7), (8, 0.85)] + ([(14, 0.7)] if c % 4 == 0 else [])
        if rotura(c):
            grande = [(0, 1.0)] + ([(10, 0.6), (12, 0.8)] if c == 28 else [])
        for s, v in grande:
            M.poner('taiko', t(c) + s * s16, taiko(v, f0=165, f1=64, cuerpo_s=0.3), jitter=0.004)
        if c > 2 and not rotura(c):
            for s, v in ((4, 0.5), (12, 0.6)):
                M.poner('borde', t(c) + s * s16, borde(v), jitter=0.004)
            for s in range(16):
                M.poner('sonaja', t(c) + s * s16, sonaja(0.5 if s % 2 == 0 else 0.25), jitter=0.004)
        if c % 8 == 0:
            for s in range(8, 16):
                M.poner('toms', t(c) + s * s16, taiko(0.35 + 0.08 * (s - 8), f0=260 - 8 * s, f1=120 - 3 * s, cuerpo_s=0.16, nombre='tom'), jitter=0.003)
        elif c > 2 and not rotura(c):
            for s, v in ((10, 0.45), (13, 0.35)):
                M.poner('toms', t(c) + s * s16, taiko(v, f0=230, f1=110, cuerpo_s=0.15, nombre='tom'), jitter=0.004)
    # las trompas (compases 17-24), con la octava de abajo para dar cuerpo
    tr = [(17, 0, 62, 1.5), (17, 1.5, 67, .5), (17, 2, 70, 2), (18, 0, 69, 1), (18, 1, 67, 1), (18, 2, 65, 1), (18, 3, 62, 1),
          (19, 0, 65, 1.5), (19, 1.5, 64, .5), (19, 2, 62, 1), (19, 3, 57, 1), (20, 0, 62, 3.8),
          (21, 0, 65, 1.5), (21, 1.5, 70, .5), (21, 2, 74, 2), (22, 0, 72, 1), (22, 1, 70, 1), (22, 2, 69, 1), (22, 3, 67, 1),
          (23, 0, 69, 2), (23, 2, 65, 1), (23, 3, 62, 1), (24, 0, 64, 2), (24, 2, 61, 1), (24, 3, 57, 1)]
    for c, x, m, d in tr:
        M.poner('trompas', t(c, x), metal(m, d * b * 0.92, 0.85))
        M.poner('trompas', t(c, x), metal(m - 12, d * b * 0.92, 0.45))
    return M.render(rt60=1.7, mojado=1.0, brillo_rev=5000)


def lobo_viejo():
    bpm, comp = 116, 36
    b = 60 / bpm
    s16 = b / 4
    t = lambda c, x=0.0: ((c - 1) * 4 + x) * b
    M = Mezcla(comp * 4 * b, cola=5)
    M.pista('taiko', pan=0.0, rev=0.2, vol=0.95)
    M.pista('toms', pan=-0.2, rev=0.18, vol=0.5)
    M.pista('borde', pan=0.3, rev=0.15, vol=0.28)
    M.pista('trem', pan=-0.3, rev=0.35, vol=0.5)
    M.pista('trem2', pan=0.35, rev=0.4, vol=0.3)
    M.pista('spic', pan=-0.15, rev=0.22, vol=0.55)
    M.pista('bajos', pan=0.0, rev=0.22, vol=0.65)
    M.pista('metales', pan=0.15, rev=0.35, vol=0.42)
    M.pista('trompas', pan=0.05, rev=0.4, vol=0.55)
    M.pista('coro', pan=0.0, rev=0.6, vol=0.38)
    M.pista('aullido', pan=-0.4, rev=0.8, vol=0.32)
    acordes = ('Em Em  Em C Am B Em C F B  Am Em F E Am Em C B  Em G D C Em F B B  Am Em F E Am Em C B  Em B').split()
    VOZ = {'Em': [52, 55, 59], 'C': [48, 52, 55], 'Am': [45, 52, 57, 60], 'B': [47, 51, 54], 'F': [53, 57, 60], 'G': [55, 59, 62],
           'D': [50, 54, 57], 'E': [52, 56, 59]}
    RAIZ = {'Em': 40, 'C': 36, 'Am': 45, 'B': 35, 'F': 41, 'G': 43, 'D': 38, 'E': 40}
    TERCERA = {'Em': 3, 'C': 4, 'Am': 3, 'B': 4, 'F': 4, 'G': 4, 'D': 4, 'E': 4}
    CORO = {'Em': [64, 67, 71], 'G': [62, 67, 71], 'D': [62, 66, 69], 'C': [60, 64, 67], 'F': [60, 65, 69], 'B': [63, 66, 71]}
    seccion = lambda c: 'intro' if c <= 2 else 'A' if c <= 10 else 'B' if c <= 18 else 'C' if c <= 26 else 'D' if c <= 34 else 'fin'
    for c, L, a in grupos(acordes):
        dur = L * 4 * b - 0.05
        sec = seccion(c)
        vb = 0.7 if sec == 'intro' else 1.0
        M.poner('bajos', t(c), cuerda(RAIZ[a] - 12 if RAIZ[a] > 40 else RAIZ[a], dur, 0.9 * vb, ataque=0.1, salida=0.5, brillo=1.15, voces=2))
        for k, m in enumerate(VOZ[a]):
            M.poner('trem', t(c), cuerda(m - 12 if m > 55 else m, dur, (0.5 if sec == 'intro' else 0.6), ataque=0.3 if sec != 'intro' else 2.5,
                                          salida=0.5, brillo=1.1, tremolo=0.75))
            if sec in ('C', 'D'):
                M.poner('trem2', t(c), cuerda(m + 12, dur, 0.5, ataque=0.4, salida=0.6, brillo=1.25, tremolo=0.7))
        if sec == 'C':
            for m in CORO.get(a, CORO['Em']):
                M.poner('coro', t(c), coro(m, dur, 0.7, vocal='a' if c < 23 else 'o'))
    # el aullido: al empezar, al entrar el coro y antes de volver a empezar
    for c, m in ((1, 71), (19, 69), (35, 71)):
        M.poner('aullido', t(c, 0.5), aullido(m, 0.9))
    for c in range(1, comp + 1):
        a = acordes[c - 1]
        sec = seccion(c)
        # metales: un golpe en el uno de cada compás (A, C y D) y acordes largos al empezar cada parte
        if sec in ('A', 'C', 'D', 'fin'):
            for m in VOZ[a]:
                M.poner('metales', t(c), metal(m, 0.32 * (2 if c % 2 == 0 else 1), 0.75))
        if c in (3, 19, 27):
            for m in VOZ[a]:
                M.poner('metales', t(c), metal(m + 12, 4 * b * 1.9, 0.5, ataque=0.5, salida=0.8))
        # cuerdas saltadas graves (A y D), frigias sobre mi menor
        if sec in ('A', 'D'):
            pat = [0, 0, 1, 0, 3, 0, 7, 0] if a == 'Em' else [0, 0, 12, 0, 7, 0, TERCERA[a], 0]
            for i, d in enumerate(pat):
                M.poner('spic', t(c, i / 2), spiccato(RAIZ[a] + 12 + d, [1, .55, .85, .6, .9, .55, .8, .6][i]), jitter=0.003)
        # el galope: 3+3+2
        if sec == 'intro':
            golpes = [(0, 1.0)] if c == 1 else [(0, 1.0), (10, 0.7), (12, 0.9)]
            for s, v in golpes:
                M.poner('taiko', t(c) + s * s16, taiko(v, f0=140, f1=46, cuerpo_s=0.45))
            continue
        for s, v in ((0, 1.0), (6, 0.75), (12, 0.85)):
            M.poner('taiko', t(c) + s * s16, taiko(v, f0=140, f1=46, cuerpo_s=0.42), jitter=0.004)
        for s, v in ((3, 0.3), (9, 0.38), (10, 0.28), (15, 0.42)):
            M.poner('toms', t(c) + s * s16, taiko(v, f0=240, f1=115, cuerpo_s=0.15, nombre='tom'), jitter=0.004)
        if sec in ('C', 'D'):
            for s in (4, 12):
                M.poner('borde', t(c) + s * s16, borde(0.5), jitter=0.004)
        if c in (10, 18, 26, 34, 36):
            for s in range(8, 16):
                M.poner('toms', t(c) + s * s16, taiko(0.4 + 0.07 * (s - 8), f0=280 - 9 * s, f1=125 - 3 * s, cuerpo_s=0.15, nombre='tom'), jitter=0.003)
    # el tema de las trompas (B y, una octava más arriba, D)
    tema = [(0, 0, 64, 1), (0, 1, 69, 1), (0, 2, 72, 1.5), (0, 3.5, 71, .5), (1, 0, 71, 2), (1, 2, 67, 1), (1, 3, 64, 1),
            (2, 0, 65, 1), (2, 1, 69, 1), (2, 2, 72, 1), (2, 3, 69, 1), (3, 0, 68, 3), (3, 3, 64, 1),
            (4, 0, 69, 1), (4, 1, 72, 1), (4, 2, 76, 1.5), (4, 3.5, 74, .5), (5, 0, 71, 1), (5, 1, 67, 1), (5, 2, 64, 2),
            (6, 0, 67, 1), (6, 1, 64, 1), (6, 2, 60, 1), (6, 3, 64, 1), (7, 0, 66, 2), (7, 2, 63, 1), (7, 3, 59, 1)]
    for c0, oct_, v in ((11, -12, 0.8), (27, 0, 0.9)):
        for dc, x, m, d in tema:
            M.poner('trompas', t(c0 + dc, x), metal(m + oct_ + 12 if oct_ == 0 else m, d * b * 0.92, v))
            M.poner('trompas', t(c0 + dc, x), metal(m - 12 + (12 if oct_ == 0 else 0), d * b * 0.92, v * 0.5))
    return M.render(rt60=2.0, mojado=1.0, brillo_rev=4800)


if __name__ == '__main__':
    nombre = sys.argv[1]
    x = {'bosque': bajo_los_robles, 'bosque_pelea': colmillos, 'bestia': lobo_viejo}[nombre]()
    x = x / np.max(np.abs(x)) * 0.97
    guardar_wav(nombre + '.wav', x)
    print(nombre, x.shape[1] / SR, 's')
