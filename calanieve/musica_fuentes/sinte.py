"""Sintetizador sencillo para la música del bosque (hecha para el juego): instrumentos aditivos, tambores, reverberación
por convolución y un mezclador estéreo. Todo con numpy."""
import numpy as np

SR = 44100
rng = np.random.default_rng(20261214)


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def filtrar(x, lo=None, hi=None, orden=2):
    """Filtro suave por FFT (paso alto en lo y paso bajo en hi), sin fase."""
    n = len(x)
    X = np.fft.rfft(x)
    fr = np.fft.rfftfreq(n, 1 / SR)
    H = np.ones_like(fr)
    if hi:
        H /= 1 + (fr / hi) ** (2 * orden)
    if lo:
        H /= 1 + (lo / np.maximum(fr, 1e-3)) ** (2 * orden)
    return np.fft.irfft(X * H, n=n)


def envolvente(n, a, d, s, r, nota):
    """Ataque, caída, sostenido y salida (en segundos); nota: cuánto se mantiene antes de soltar. n: muestras totales."""
    t = np.arange(n) / SR
    e = np.empty(n)
    a = max(a, 0.002)
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / max(d, 1e-3)))
    fin = nota
    suelta = t >= fin
    if suelta.any():
        v0 = e[np.argmax(suelta)] if suelta.any() else s
        e = np.where(suelta, v0 * np.exp(-(t - fin) / max(r / 4.6, 1e-3)), e)
    # sin chasquidos: los últimos 5 ms bajan a cero
    k = min(n, int(0.005 * SR))
    e[-k:] *= np.linspace(1, 0, k)
    return e


def fase_de(f, n, vib=0.0, vel_vib=5.2, retraso=0.3, deriva=0.0, glis=None):
    """Fase acumulada de una nota con vibrato (que entra tras «retraso»), una deriva lenta y un glissando opcional."""
    t = np.arange(n) / SR
    rampa = np.clip((t - retraso) / 0.4, 0, 1)
    inst = np.full(n, f, dtype=float)
    if glis is not None:
        inst = glis(t)
    if vib:
        inst = inst * (1 + vib * rampa * np.sin(2 * np.pi * vel_vib * t + rng.uniform(0, 6.28)))
    if deriva:
        inst = inst * (1 + deriva * np.sin(2 * np.pi * rng.uniform(0.1, 0.3) * t + rng.uniform(0, 6.28)))
    return 2 * np.pi * np.cumsum(inst) / SR


def aditiva(f, n, amp_k, fase, techo=9000, kmax=32):
    out = np.zeros(n)
    k = 1
    while k * f < min(techo, SR * 0.45) and k <= kmax:
        a = amp_k(k)
        if np.isscalar(a):
            if a > 1e-4:
                out += a * np.sin(k * fase + rng.uniform(0, 6.28))
        else:
            out += a * np.sin(k * fase + rng.uniform(0, 6.28))
        k += 1
    return out


def cuerpo(fk):
    """La caja de un instrumento de cuerda: realza un poco los graves de madera y la zona de 2-3 kHz."""
    return 1 + 0.6 * np.exp(-((fk - 280) / 160) ** 2) + 0.35 * np.exp(-((fk - 2600) / 900) ** 2)


# ---------------------------------------------------------------- instrumentos
def cuerda(m, dur, vel=1.0, ataque=0.22, salida=0.5, brillo=1.2, voces=3, vib=0.0045, tremolo=0.0):
    """Sección de cuerda frotada (violonchelos, violas o violines): varias voces algo desafinadas."""
    f = mtof(m)
    n = int((dur + salida + 0.05) * SR)
    out = np.zeros(n)
    for v in range(voces):
        fv = f * 2 ** (rng.uniform(-7, 7) / 1200)
        fase = fase_de(fv, n, vib=vib, retraso=0.25, deriva=0.0008)
        out += aditiva(fv, n, lambda k: cuerpo(k * fv) * k ** -brillo, fase, techo=7000)
    out /= voces
    e = envolvente(n, ataque, 0.6, 0.85, salida, dur)
    if tremolo:
        t = np.arange(n) / SR
        e = e * (1 - tremolo + tremolo * np.abs(np.sin(np.pi * 13 * t + rng.uniform(0, 3))))
    # el arco al empezar: un poco de soplo
    ruido = filtrar(rng.standard_normal(n) * np.exp(-np.arange(n) / (0.06 * SR)), lo=1500, hi=5000) * 0.04
    return (out * e + ruido) * vel


def spiccato(m, vel=1.0, dur=0.16, brillo=1.1):
    """Cuerda saltada: notas cortas y secas."""
    f = mtof(m)
    n = int((dur + 0.18) * SR)
    out = np.zeros(n)
    for v in range(2):
        fv = f * 2 ** (rng.uniform(-6, 6) / 1200)
        fase = fase_de(fv, n)
        out += aditiva(fv, n, lambda k: cuerpo(k * fv) * k ** -brillo, fase, techo=7000)
    t = np.arange(n) / SR
    e = np.minimum(t / 0.006, 1) * np.exp(-t / (dur * 0.45))
    e[-int(0.004 * SR):] *= np.linspace(1, 0, int(0.004 * SR))
    rasco = filtrar(rng.standard_normal(n) * np.exp(-t / 0.012), lo=1800, hi=6000) * 0.15
    return (out * e / 2 + rasco) * vel


def pizzicato(m, vel=1.0):
    f = mtof(m)
    n = int(1.2 * SR)
    t = np.arange(n) / SR
    fase = fase_de(f, n)
    out = aditiva(f, n, lambda k: cuerpo(k * f) * k ** -1.6 * np.exp(-t * (2 + k * 1.2)), fase, techo=5000)
    e = np.minimum(t / 0.003, 1)
    e[-200:] *= np.linspace(1, 0, 200)
    return out * e * vel


def metal(m, dur, vel=1.0, ataque=0.07, salida=0.35):
    """Trompa: más brillante cuanto más fuerte suena, con una pequeña subida de afinación al atacar."""
    f = mtof(m)
    n = int((dur + salida + 0.05) * SR)
    e = envolvente(n, ataque, 0.4, 0.8, salida, dur)
    p = 2.6 - 1.3 * e * vel
    t = np.arange(n) / SR
    glis = lambda tt: f * (1 - 0.018 * np.exp(-tt / 0.04))
    out = np.zeros(n)
    for v in range(2):
        fv = 2 ** (rng.uniform(-4, 4) / 1200)
        fase = fase_de(f * fv, n, vib=0.003, retraso=0.35, glis=lambda tt: glis(tt) * fv)
        out += aditiva(f, n, lambda k: np.power(float(k), -p) * (1 + 0.5 * np.exp(-((k * f - 1100) / 500) ** 2)), fase, techo=6000)
    return out / 2 * e * vel


def flauta(m, dur, vel=1.0, ataque=0.07, salida=0.25):
    f = mtof(m)
    n = int((dur + salida + 0.05) * SR)
    fase = fase_de(f, n, vib=0.006, vel_vib=4.8, retraso=0.28)
    arm = {1: 1.0, 2: 0.3, 3: 0.12, 4: 0.05, 5: 0.02}
    out = aditiva(f, n, lambda k: arm.get(k, 0), fase)
    e = envolvente(n, ataque, 0.3, 0.85, salida, dur)
    t = np.arange(n) / SR
    soplo = filtrar(rng.standard_normal(n), lo=f * 1.2, hi=f * 4) * 0.05 * e
    chiff = filtrar(rng.standard_normal(n) * np.exp(-t / 0.025), lo=1500, hi=7000) * 0.06
    return (out * e + soplo + chiff) * vel


VOCALES = {'a': [(700, 1.0, 130), (1150, 0.55, 150), (2600, 0.25, 220)], 'u': [(320, 1.0, 100), (800, 0.35, 120), (2400, 0.08, 200)],
           'o': [(450, 1.0, 110), (850, 0.5, 130), (2500, 0.12, 200)]}


def coro(m, dur, vel=1.0, vocal='a', voces=4, ataque=0.5, salida=0.9):
    f = mtof(m)
    n = int((dur + salida + 0.05) * SR)
    out = np.zeros(n)
    form = VOCALES[vocal]
    for v in range(voces):
        fv = f * 2 ** (rng.uniform(-10, 10) / 1200)
        fase = fase_de(fv, n, vib=0.005, vel_vib=rng.uniform(4.6, 5.6), retraso=0.2, deriva=0.001)
        amp = lambda k: k ** -0.7 * sum(g * np.exp(-((k * fv - F) / B) ** 2) for F, g, B in form) + 0.01 * k ** -1
        out += aditiva(fv, n, amp, fase, techo=5000)
    e = envolvente(n, ataque, 0.8, 0.9, salida, dur)
    return out / voces * e * vel


def aullido(m, vel=1.0):
    """Un aullido de lobo: sube una sexta, se sostiene temblando y cae."""
    f = mtof(m)
    dur = 3.2
    n = int(dur * SR)
    t = np.arange(n) / SR
    def glis(tt):
        sube = f * 2 ** ((8 / 12) * np.clip(tt / 0.55, 0, 1) ** 0.7)
        cae = 2 ** (-(10 / 12) * np.clip((tt - 1.9) / 1.2, 0, 1) ** 1.5)
        return sube * cae
    fase = fase_de(f, n, vib=0.012, vel_vib=5.5, retraso=0.6, glis=glis)
    form = VOCALES['u']
    fi = glis(t)
    out = np.zeros(n)
    for k in range(1, 8):
        a = sum(g * np.exp(-((k * fi - F) / (B * 2)) ** 2) for F, g, B in form) * k ** -1.2
        out += a * np.sin(k * fase)
    e = np.clip(t / 0.25, 0, 1) * np.clip((dur - t) / 0.9, 0, 1)
    soplo = filtrar(rng.standard_normal(n), lo=500, hi=3000) * 0.04
    return (out + soplo) * e * vel


def taiko(vel=1.0, f0=150, f1=52, cuerpo_s=0.38, nombre='grande'):
    dur = 1.4 if nombre == 'grande' else 0.8
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.045)
    fase = 2 * np.pi * np.cumsum(f) / SR
    golpe = np.sin(fase) * np.exp(-t / cuerpo_s) + 0.45 * np.sin(1.59 * fase + 0.4) * np.exp(-t / (cuerpo_s * 0.35))
    golpe += 0.25 * np.sin(2.31 * fase + 1.1) * np.exp(-t / (cuerpo_s * 0.2))
    palo = filtrar(rng.standard_normal(n) * np.exp(-t / 0.012), lo=200, hi=2500) * 0.5
    e = np.minimum(t / 0.0015, 1)
    e[-300:] *= np.linspace(1, 0, 300)
    return (golpe + palo) * e * vel


def tambor_marco(vel=1.0):
    """Pandero grave, apagado (para el tema tranquilo)."""
    n = int(0.9 * SR)
    t = np.arange(n) / SR
    f = 58 + 40 * np.exp(-t / 0.03)
    fase = 2 * np.pi * np.cumsum(f) / SR
    golpe = np.sin(fase) * np.exp(-t / 0.22) + 0.3 * np.sin(2.2 * fase) * np.exp(-t / 0.06)
    piel = filtrar(rng.standard_normal(n) * np.exp(-t / 0.02), lo=150, hi=1200) * 0.35
    e = np.minimum(t / 0.002, 1)
    e[-300:] *= np.linspace(1, 0, 300)
    return (golpe + piel) * e * vel


def borde(vel=1.0):
    """El golpe seco en el borde del tambor."""
    n = int(0.25 * SR)
    t = np.arange(n) / SR
    x = filtrar(rng.standard_normal(n) * np.exp(-t / 0.018), lo=700, hi=4500) + 0.5 * np.sin(2 * np.pi * 820 * t) * np.exp(-t / 0.03)
    x[-100:] *= np.linspace(1, 0, 100)
    return x * vel


def sonaja(vel=1.0):
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    x = filtrar(rng.standard_normal(n) * np.exp(-t / 0.03) * np.minimum(t / 0.004, 1), lo=4000, hi=11000)
    x[-100:] *= np.linspace(1, 0, 100)
    return x * vel


# ---------------------------------------------------------------- mezcla
class Mezcla:
    def __init__(self, segundos, cola=5.0):
        self.L = int(segundos * SR)
        self.n = self.L + int(cola * SR)
        self.pistas = {}

    def pista(self, nombre, pan=0.0, rev=0.25, vol=1.0, lo=None, hi=None):
        self.pistas[nombre] = dict(x=np.zeros(self.n), pan=pan, rev=rev, vol=vol, lo=lo, hi=hi)

    def poner(self, nombre, t, señal, jitter=0.006):
        i = int(max(0, t + rng.uniform(-jitter, jitter)) * SR)
        x = self.pistas[nombre]['x']
        j = min(self.n, i + len(señal))
        if i < self.n:
            x[i:j] += señal[: j - i]

    def render(self, rt60=2.0, mojado=1.0, brillo_rev=5000):
        Lc = np.zeros(self.n)
        Rc = np.zeros(self.n)
        envio = np.zeros((2, self.n))
        for p in self.pistas.values():
            x = p['x'] * p['vol']
            if p['lo'] or p['hi']:
                x = filtrar(x, lo=p['lo'], hi=p['hi'])
            a = (p['pan'] + 1) * np.pi / 4
            l, r = np.cos(a) * x, np.sin(a) * x
            Lc += l
            Rc += r
            envio[0] += l * p['rev']
            envio[1] += r * p['rev']
        # reverberación: ruido que se apaga (más deprisa en los agudos), distinto en cada oído
        m = int(rt60 * 1.5 * SR)
        t = np.arange(m) / SR
        ir = []
        for c in range(2):
            ruido = rng.standard_normal(m)
            oscuro = filtrar(ruido, hi=brillo_rev) * np.exp(-6.9 * t / rt60)
            claro = filtrar(ruido, lo=brillo_rev) * np.exp(-6.9 * t / (rt60 * 0.45))
            h = (oscuro + 0.5 * claro) * np.minimum(t / 0.01, 1)
            h = np.concatenate([np.zeros(int(0.018 * SR)), h])
            ir.append(h / np.sqrt(np.sum(h ** 2)))
        N = 1 << int(np.ceil(np.log2(self.n + len(ir[0]))))
        for c, seco in enumerate((Lc, Rc)):
            mo = np.fft.irfft(np.fft.rfft(envio[c], N) * np.fft.rfft(ir[c], N), N)[: self.n]
            seco += mo * mojado * 0.9
        x = np.stack([Lc, Rc])
        # el bucle sin costuras: lo que suena después del final (colas y ecos) se suma al principio
        cola = self.n - self.L
        x[:, :cola] += x[:, self.L:self.L + cola]
        x = x[:, :self.L]
        x -= x.mean(axis=1, keepdims=True)
        return x


def limitar(x, techo=0.89):
    """Limitador suave: por encima de «techo», la onda se dobla sin cortarse."""
    a = np.abs(x)
    sobre = a > techo
    y = x.copy()
    y[sobre] = np.sign(x[sobre]) * (techo + (1 - techo) * np.tanh((a[sobre] - techo) / (1 - techo)))
    return y


def guardar_wav(ruta, x):
    import wave
    x = np.clip(x, -1, 1)
    datos = (x.T * 32767).astype('<i2').tobytes()
    with wave.open(ruta, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(datos)
