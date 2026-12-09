'use strict';
/* Utilidades de pixel art: colores, un lienzo de píxeles sin suavizado, sprites y la fuente 5×7 del manual. */

const CHARS_ARTE = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const _colores = new Map();
function hex(h) {
  let c = _colores.get(h);
  if (!c) {
    const n = h.replace('#', '');
    c = [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16),
      n.length > 6 ? parseInt(n.slice(6, 8), 16) : 255];
    _colores.set(h, c);
  }
  return c;
}
function mezcla(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 255]; }
function crearLienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const CONTORNO = hex('#1a1420');

// Lienzo de píxeles: todo se pinta píxel a píxel, sin antialias, como en los scripts del manual.
class Px {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  set(x, y, c) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const d = this.d, i = (y * this.w + x) * 4, a = c[3] === undefined ? 255 : c[3];
    if (a >= 255) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; return; }
    if (a <= 0) return;
    const t = a / 255, da = d[i + 3] / 255, oa = t + da * (1 - t);
    d[i] = (c[0] * t + d[i] * da * (1 - t)) / oa;
    d[i + 1] = (c[1] * t + d[i + 1] * da * (1 - t)) / oa;
    d[i + 2] = (c[2] * t + d[i + 2] * da * (1 - t)) / oa;
    d[i + 3] = oa * 255;
  }
  alfa(x, y) { return (x < 0 || y < 0 || x >= this.w || y >= this.h) ? 0 : this.d[(y * this.w + x) * 4 + 3]; }
  rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c); }
  linea(x0, y0, x1, y1, c, g = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      if (g <= 1) this.set(x0, y0, c);
      else { const o = Math.floor((g - 1) / 2); this.rect(x0 - o, y0 - o, x0 - o + g - 1, y0 - o + g - 1, c); }
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  poligono(pts, c) { this.relleno(pts, () => c); }
  // Polígono en el que cada píxel toma el color que diga f(x, y) (o ninguno): para paredes y tejados con textura.
  relleno(pts, f) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        const px = x + 0.5, py = y + 0.5;
        let dentro = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
          if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) dentro = !dentro;
        }
        if (dentro) { const c = f(x, y); if (c) this.set(x, y, c); }
      }
    }
  }
  elipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    }
  }
  contorno(c = CONTORNO, diag = false) {
    const w = this.w, h = this.h, a = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = this.d[i * 4 + 3] > 0 ? 1 : 0;
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[y * w + x] === 1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (a[y * w + x]) continue;
        if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1) ||
          (diag && (op(x - 1, y - 1) || op(x + 1, y - 1) || op(x - 1, y + 1) || op(x + 1, y + 1)))) this.set(x, y, c);
      }
    }
    return this;
  }
  lienzo() {
    const cv = crearLienzo(this.w, this.h), cx = cv.getContext('2d'), im = cx.createImageData(this.w, this.h);
    im.data.set(this.d);
    cx.putImageData(im, 0, 0);
    return cv;
  }
}

// ---------------------------------------------------------------- sprites
// Construye un sprite a partir de filas de caracteres, con 1 píxel de margen y contorno oscuro.
function pxAscii(filas, pal, mapa) {
  const w = Math.max(...filas.map(f => f.length)), h = filas.length, p = new Px(w + 2, h + 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < filas[y].length; x++) {
      const k = filas[y][x], col = pal[k];
      if (col) p.set(x + 1, y + 1, mapa ? mapa(hex(col), k) : hex(col));
    }
  }
  return p;
}
function sprite(filas, pal, mapa, contorno = CONTORNO) {
  const p = pxAscii(filas, pal, mapa);
  if (contorno) p.contorno(contorno);
  return p.lienzo();
}
// Iconos exportados del arte del manual (ya traen su contorno).
function spriteArte(e, mapa) {
  const p = new Px(e.w, e.h), pal = e.p.map(hex);
  for (let i = 0; i < e.d.length; i++) {
    const ch = e.d[i];
    if (ch === '.') continue;
    const col = pal[CHARS_ARTE.indexOf(ch)];
    p.set(i % e.w, Math.floor(i / e.w), mapa ? mapa(col) : col);
  }
  return p.lienzo();
}
function voltear(cv) {
  const c = crearLienzo(cv.width, cv.height), x = c.getContext('2d');
  x.translate(cv.width, 0);
  x.scale(-1, 1);
  x.drawImage(cv, 0, 0);
  return c;
}
// Une filas de varias piezas (por ejemplo pinzas + cuerpo + patas) en un solo dibujo.
function unirFilas(...piezas) { return [].concat(...piezas); }
// Desplaza un rango de filas hacia arriba o abajo (para el paso y la respiración).
function moverFilas(filas, desde, hasta, dy, x0 = 0, x1 = 999) {
  const out = filas.map(f => f.split(''));
  const ancho = filas[0].length, alto = filas.length;
  const copia = filas.map(f => f.split(''));
  for (let y = desde; y <= hasta; y++) for (let x = x0; x <= Math.min(x1, ancho - 1); x++) out[y][x] = '.';
  for (let y = desde; y <= hasta; y++) {
    const ny = y + dy;
    if (ny < 0 || ny >= alto) continue;
    for (let x = x0; x <= Math.min(x1, ancho - 1); x++) if (copia[y][x] !== '.') out[ny][x] = copia[y][x];
  }
  return out.map(f => f.join(''));
}

// Sombra elíptica bajo los personajes.
const _sombras = new Map();
function sombra(rx) {
  let c = _sombras.get(rx);
  if (!c) {
    const p = new Px(rx * 2 + 2, Math.max(4, Math.round(rx * 0.7)) + 2);
    p.elipse(p.w / 2, p.h / 2, rx, p.h / 2 - 1, [10, 6, 16, 120]);
    c = p.lienzo();
    _sombras.set(rx, c);
  }
  return c;
}

// Brillo suave para luces (se pinta en modo 'lighter').
const _brillos = new Map();
function brillo(r, color) {
  const k = r + color;
  let c = _brillos.get(k);
  if (!c) {
    c = crearLienzo(r * 2, r);
    // el degradado se mide con la escala vertical ya puesta: su centro (r, r) cae en (r, r / 2)
    const x = c.getContext('2d'), g = x.createRadialGradient(r, r, 0, r, r, r);
    const col = hex(color);
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},0.55)`);
    g.addColorStop(0.45, `rgba(${col[0]},${col[1]},${col[2]},0.18)`);
    g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    x.setTransform(1, 0, 0, 0.5, 0, 0);
    x.fillStyle = g;
    x.fillRect(0, 0, r * 2, r * 2);
    _brillos.set(k, c);
  }
  return c;
}

// ---------------------------------------------------------------- fuente 5×7 del manual
const Fuente = {
  _glifos: new Map(),
  _cache: new Map(),
  glifo(ch) {
    let g = this._glifos.get(ch);
    if (g) return g;
    g = [];
    const F = ARTE.fuente, base = F.acentuadas[ch] || (ch === 'Ü' ? 'U' : ch), filas = F.g[base];
    if (filas) {
      for (let i = 0; i < 35; i++) if (filas[i] === '#') g.push([i % 5, Math.floor(i / 5)]);
      if (F.acentuadas[ch]) {
        const m = ch === 'Ñ' ? F.tilde : F.acento;
        for (let i = 0; i < 10; i++) if (m[i] === '#') g.push([i % 5, Math.floor(i / 5) - 3]);
      }
      if (ch === 'Ü') g.push([1, -2], [3, -2]);
    }
    this._glifos.set(ch, g);
    return g;
  },
  ancho(t, e = 1) {
    let w = 0;
    for (const ch of String(t).toUpperCase()) w += ch === ' ' ? 4 : 6;
    return Math.max(0, w - 1) * e;
  },
  render(t, color, borde, e) {
    const k = t + '|' + color + '|' + borde + '|' + e;
    let c = this._cache.get(k);
    if (c) return c;
    const T = t.toUpperCase(), w = this.ancho(T) + 2, h = 12, p = new Px(w, h), col = hex(color);
    let x = 1;
    for (const ch of T) {
      if (ch === ' ') { x += 4; continue; }
      for (const [dx, dy] of this.glifo(ch)) p.set(x + dx, 4 + dy, col);
      x += 6;
    }
    if (borde) p.contorno(hex(borde), true);
    c = p.lienzo();
    if (e > 1) {
      const s = crearLienzo(w * e, h * e), sx = s.getContext('2d');
      sx.imageSmoothingEnabled = false;
      sx.drawImage(c, 0, 0, w * e, h * e);
      c = s;
    }
    if (this._cache.size > 600) {
      let n = 0;
      for (const key of this._cache.keys()) { this._cache.delete(key); if (++n > 200) break; }
    }
    this._cache.set(k, c);
    return c;
  },
  // Pinta el texto con la parte alta de las mayúsculas en y. alin: 'i', 'c' o 'd'.
  dibujar(ctx, t, x, y, color, borde = null, e = 1, alin = 'i') {
    if (t === undefined || t === null || t === '') return 0;
    t = String(t);
    const c = this.render(t, color, borde, e), w = this.ancho(t) * e;
    const X = alin === 'c' ? x - Math.floor(w / 2) : alin === 'd' ? x - w : x;
    ctx.drawImage(c, Math.round(X - e), Math.round(y - 4 * e));
    return w;
  },
  envolver(t, ancho) {
    const lineas = [];
    let a = '';
    for (const p of String(t).split(' ')) {
      const b = a ? a + ' ' + p : p;
      if (this.ancho(b) > ancho && a) { lineas.push(a); a = p; } else a = b;
    }
    if (a) lineas.push(a);
    return lineas;
  },
};

// Cifras pequeñas de 3×5 para contadores (de la maqueta del manual).
const Mini = {
  G: {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
    '/': '001001010100100', '+': '000010111010000', '-': '000000111000000', '.': '000000000000010', ',': '000000000010100',
    '%': '101001010100101', 's': '011100010001110',
  },
  _cache: new Map(),
  ancho(t) { return Math.max(0, String(t).length * 4 - 1); },
  dibujar(ctx, t, x, y, color, borde = '#100c14', alin = 'i') {
    t = String(t);
    const k = t + color + borde;
    let c = this._cache.get(k);
    if (!c) {
      const p = new Px(this.ancho(t) + 2, 7), col = hex(color);
      let cx = 1;
      for (const ch of t) {
        const g = this.G[ch];
        if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') p.set(cx + i % 3, 1 + Math.floor(i / 3), col);
        cx += 4;
      }
      if (borde) p.contorno(hex(borde), true);
      c = p.lienzo();
      if (this._cache.size > 300) this._cache.clear();
      this._cache.set(k, c);
    }
    const w = this.ancho(t), X = alin === 'c' ? x - Math.floor(w / 2) : alin === 'd' ? x - w : x;
    ctx.drawImage(c, Math.round(X - 1), Math.round(y - 1));
    return w;
  },
};

// Número con coma decimal, al estilo español.
function decimal(v, d = 1) { return v.toFixed(d).replace('.', ','); }
