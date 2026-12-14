'use strict';
/* El mundo: el mapa en el que está el personaje (Calanieve, la Costa o las cuevas marinas), por dónde se puede andar,
   el agua animada y la Bruma. Cada mapa lo genera su propio archivo (mapa_costa.js, mapa_pueblo.js, mapa_cuevas.js);
   aquí se elige cuál se usa. */

// Un punto del mundo (x, y) en baldosas se ve en u = (x − y) · 16, v = (x + y) · 8, y en el suelo del mapa en
// (u + OX, v). MW × MH es el tamaño en píxeles del suelo del mapa que se usa ahora: cambian al cambiar de mapa.
let MW = 2000, MH = 1000, OX = 1000;
const REJ = 4;
function proy(x, y) { return [(x - y) * 16, (x + y) * 8]; }
function desproy(u, v) { return [(u / 16 + v / 8) / 2, (v / 8 - u / 16) / 2]; }

function hash2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function ruido1(x, s) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return hash2(i, 77, s) * (1 - u) + hash2(i + 1, 77, s) * u;
}
function ruido2(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function suave(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
// Tres campos de ruido a un cuarto de resolución, para pintar suelos grandes deprisa.
function camposRuido(w, h, semillas, f) {
  const QW = w / 4 + 2, QH = h / 4 + 2;
  return semillas.map(s => {
    const F = new Float32Array(QW * QH);
    for (let j = 0; j < QH; j++) {
      for (let i = 0; i < QW; i++) F[j * QW + i] = f(i * 4, j * 4, s);
    }
    return F;
  });
}

const COL = {
  mar: hex('#163150'), marClaro: hex('#2f6d8c'), espuma: hex('#a9d4e2'), mojada: hex('#8c7656'),
  arenaO: hex('#bba06e'), arena: hex('#d3ba86'), arenaC: hex('#e2cf9f'),
  hierbaO: hex('#3d5c2c'), hierba: hex('#527636'), hierbaC: hex('#668c42'),
  tierraC: hex('#9a7a50'), tierra: hex('#86663e'), tierraO: hex('#6a4e30'),
};

// ---------------------------------------------------------------- mapas
// Cada mapa se genera la primera vez que hace falta y se guarda para las siguientes visitas.
const Mapas = {
  gen: {}, hechos: {}, semillas: {},
  // semilla: para los mapas que se arman al azar (las cuevas), la función que da su semilla de ahora; si cambia, el
  // mapa se vuelve a generar.
  registrar(id, fn, semilla) { this.gen[id] = fn; if (semilla) this.semillas[id] = semilla; },
  semilla(id) { return this.semillas[id] ? this.semillas[id]() : 0; },
  listo(id) { const m = this.hechos[id]; return !!m && m.semilla === this.semilla(id); },
  preparar(id) {
    const s = this.semilla(id);
    let m = this.hechos[id];
    if (m && m.semilla === s) return m;
    const antes = [MW, MH, OX];
    m = this.gen[id](s);
    [MW, MH, OX] = antes;
    m.id = id;
    m.semilla = s;
    this.hechos[id] = m;
    return m;
  },
  // Partida nueva: balizas apagadas, Bruma en su sitio y sin enemigos ni objetos guardados.
  reiniciar() { for (const m of Object.values(this.hechos)) { m.enemigos = null; m.objetos = null; if (m.reiniciar) m.reiniciar(); } },
};

// Lo que cada mapa trae y Mundo copia al usarlo.
const CAMPOS_MAPA = ['nombre', 'suelo', 'minimapa', 'rejilla', 'RW', 'RH', 'orillaU', 'decor', 'balizas', 'nidos', 'chispas',
  'jirones', 'npcs', 'luces', 'humos', 'salidas', 'entradas', 'inicio', 'carteles', 'seguro', 'bruma', 'nieve', 'faro', 'baul', 'muelle',
  'oscuro', 'cofres'];

const Mundo = {
  id: null, mapa: null, nombre: '', suelo: null, minimapa: null, rejilla: null, RW: 0, RH: 0, orillaU: null,
  decor: [], solidos: [], balizas: [], nidos: [], chispas: [], jirones: [], npcs: [], luces: [], humos: [], salidas: [], entradas: {},
  inicio: null, carteles: [], seguro: false, bruma: false, nieve: false, faro: null, baul: null, muelle: null, oscuro: false, cofres: [],
  // Hasta dónde llega la Bruma: lo guarda cada mapa (en Calanieve no hay).
  get limiteBruma() { return this.mapa && this.mapa.bruma ? this.mapa.limiteBruma : 1e9; },
  set limiteBruma(v) { if (this.mapa) this.mapa.limiteBruma = v; },
  get limiteBrumaObjetivo() { return this.mapa && this.mapa.bruma ? this.mapa.limiteBrumaObjetivo : 1e9; },
  set limiteBrumaObjetivo(v) { if (this.mapa) this.mapa.limiteBrumaObjetivo = v; },

  usar(id) {
    const m = Mapas.preparar(id);
    this.id = id; this.mapa = m;
    MW = m.MW; MH = m.MH; OX = m.OX;
    // lo que un mapa no trae (los cofres, fuera de las cuevas) se queda vacío
    for (const k of CAMPOS_MAPA) this[k] = m[k] !== undefined ? m[k] : Array.isArray(this[k]) ? [] : null;
    // lo que choca, aparte (en el bosque hay cientos de árboles que no chocan)
    this.solidos = m.decor.filter(o => o.radio);
    return m;
  },

  // ---------------------------------------------------------------- por dónde se puede andar
  // 0 bloqueado, 1 agua poco profunda, 2 arena, 3 hierba o nieve, 4 madera, 5 camino o adoquines
  terreno(x, y) {
    const u = (x - y) * 16, v = (x + y) * 8, cx = Math.floor((u + OX) / REJ), cy = Math.floor(v / REJ);
    if (cx < 0 || cy < 0 || cx >= this.RW || cy >= this.RH) return 0;
    return this.rejilla[cy * this.RW + cx];
  },
  libre(x, y, r, ignorar) {
    if (!this.terreno(x, y)) return false;
    for (const o of this.solidos) {
      if (o === ignorar) continue;
      const dx = x - o.x, dy = y - o.y, rr = r + o.radio;
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  },
  // Intenta mover; si choca, resbala por el eje más parecido.
  mover(e, dx, dy, r) {
    if (!dx && !dy) return false;
    if (this.libre(e.x + dx, e.y + dy, r)) { e.x += dx; e.y += dy; return true; }
    const L = Math.hypot(dx, dy), s = Math.SQRT1_2;
    const ejes = [[1, 0], [0, 1], [-1, 0], [0, -1], [s, -s], [-s, s], [s, s], [-s, -s]]
      .map(([ax, ay]) => [ax, ay, dx * ax + dy * ay]).filter(a => a[2] > L * 0.25).sort((a, b) => b[2] - a[2]);
    for (const [ax, ay, p] of ejes) {
      if (this.libre(e.x + ax * p, e.y + ay * p, r)) { e.x += ax * p; e.y += ay * p; return true; }
    }
    return false;
  },
  enArena(x, y) { return this.terreno(x, y) === 2; },
  // Celdas de la rejilla dentro de un polígono del suelo (en píxeles u, v): para muros, casas y montañas.
  marcar(R, RW, RH, pts, valor) {
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const [u, v] of pts) { u0 = Math.min(u0, u); v0 = Math.min(v0, v); u1 = Math.max(u1, u); v1 = Math.max(v1, v); }
    for (let cy = Math.max(0, Math.floor(v0 / REJ)); cy <= Math.min(RH - 1, Math.floor(v1 / REJ)); cy++) {
      for (let cx = Math.max(0, Math.floor((u0 + OX) / REJ)); cx <= Math.min(RW - 1, Math.floor((u1 + OX) / REJ)); cx++) {
        const pu = cx * REJ + 2 - OX, pv = cy * REJ + 2;
        let dentro = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [ui, vi] = pts[i], [uj, vj] = pts[j];
          if ((vi > pv) !== (vj > pv) && pu < (uj - ui) * (pv - vi) / (vj - vi) + ui) dentro = !dentro;
        }
        if (dentro) R[cy * RW + cx] = valor;
      }
    }
  },

  // ---------------------------------------------------------------- agua animada y Bruma
  intensidadBruma(u) { return this.bruma ? suave(this.limiteBruma - 40, this.limiteBruma + 90, u) : 0; },
  actualizar(dt) {
    if (this.limiteBruma < this.limiteBrumaObjetivo) this.limiteBruma = Math.min(this.limiteBrumaObjetivo, this.limiteBruma + dt * 220);
    const t = Juego.tiempo;
    for (const j of this.jirones) {
      // los de los bordes se mecen en su sitio; los demás derivan y vuelven a empezar
      if (j.modo === 'mece') { j.u = j.u0 + Math.sin(t * 0.07 + j.fase) * j.amp; j.v = j.v0 + Math.sin(t * 0.2 + j.fase) * 6; continue; }
      j.u += j.vel * dt * j.k;
      if (j.u > j.u1) j.u = j.este ? Math.max(this.limiteBruma, j.u0) : j.u0;
      if (j.sube) j.v += Math.sin(t * 0.2 + j.fase) * dt * 3;
    }
  },

  // Agua: destellos y la espuma que sube y baja por la orilla. camX/camY en píxeles del suelo.
  dibujarAgua(ctx, camX, camY, W, H, t) {
    ctx.fillStyle = '#8fc0d8';
    for (const [gx, gy, f, v] of this.chispas) {
      const sx = gx - camX, sy = gy - camY;
      if (sx < -2 || sy < -2 || sx > W || sy > H) continue;
      const s = Math.sin(t * v + f);
      if (s > 0.93) { ctx.fillStyle = '#d8eef6'; ctx.fillRect(sx, sy, 2, 1); ctx.fillStyle = '#8fc0d8'; }
      else if (s > 0.8) ctx.fillRect(sx, sy, 1, 1);
    }
    const x0 = Math.max(0, Math.floor(camX)), x1 = Math.min(MW - 1, Math.ceil(camX + W));
    for (let gx = x0; gx <= x1; gx++) {
      const o = this.orillaU[gx];
      if (o < 0) continue;
      const ola = Math.sin(t * 1.25 + gx * 0.013 + Math.sin(gx * 0.05) * 1.5);
      const y = Math.round(o - 2 + ola * 4) - camY;
      if (y < -4 || y > H + 4) continue;
      if (hash2(gx, Math.floor(t * 2 + gx * 0.01), 5) > 0.12) {
        ctx.fillStyle = '#e8f6fa';
        ctx.fillRect(gx - camX, y, 1, 1);
      }
      if ((gx + Math.floor(t * 8)) % 7 < 4) {
        ctx.fillStyle = 'rgba(169,212,226,0.55)';
        ctx.fillRect(gx - camX, y - 3, 1, 1);
      }
    }
  },
  dibujarBruma(ctx, camX, camY, W, H, t) {
    const X = (u) => u + OX - camX, Y = (v) => v - camY;
    const niebla = (x0, y0, x1, y1, a0, a1, vertical) => {
      const g = vertical ? ctx.createLinearGradient(0, y0, 0, y1) : ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, `rgba(16,8,28,${a0})`);
      g.addColorStop(1, `rgba(16,8,28,${a1})`);
      ctx.fillStyle = g;
      ctx.fillRect(Math.floor(Math.min(x0, x1)), Math.floor(Math.min(y0, y1)), Math.ceil(Math.abs(x1 - x0)), Math.ceil(Math.abs(y1 - y0)));
    };
    // bordes del mapa: más allá de la luz, todo es Bruma
    const u0 = -OX, u1 = MW - OX, b = 150;
    if (X(u0 + b - 10) > 0) niebla(X(u0), 0, X(u0 + b), H, 0.95, 0, false);
    if (X(u1 - b + 10) < W) niebla(X(u1 - b), 0, X(u1), H, 0, 0.95, false);
    if (Y(MH - b + 10) < H) niebla(0, Y(MH - b), W, Y(MH), 0, 0.95, true);
    // en el bosque, también arriba (en la Costa, arriba está el mar)
    const arriba = this.mapa && this.mapa.arriba;
    if (arriba && Y(b - 10) > 0) niebla(0, Y(0), W, Y(b), 0.95, 0, true);
    ctx.fillStyle = 'rgb(16,8,28)';
    if (arriba && Y(0) > 0) ctx.fillRect(0, 0, W, Math.ceil(Y(0)));
    if (X(u0) > 0) ctx.fillRect(0, 0, Math.ceil(X(u0)), H);
    if (X(u1) < W) ctx.fillRect(Math.floor(X(u1)), 0, W, H);
    if (Y(MH) < H) ctx.fillRect(0, Math.floor(Y(MH)), W, H);
    // zona de Bruma al este de la Costa: tinte morado
    const lb = this.limiteBruma;
    if (this.bruma && lb < 980 && X(lb - 40) < W) {
      const g = ctx.createLinearGradient(X(lb - 40), 0, X(lb + 90), 0);
      g.addColorStop(0, 'rgba(46,14,70,0)');
      g.addColorStop(1, 'rgba(46,14,70,0.3)');
      ctx.fillStyle = g;
      ctx.fillRect(Math.floor(Math.max(0, X(lb - 40))), 0, W, H);
    }
    // jirones
    const tex = Props.jirones();
    for (const j of this.jirones) {
      if (j.este && j.u < lb - 20) continue;
      // los que tapan un camino cerrado (el del bosque, en Calanieve) se van al abrirse
      if (j.cierre && Juego.caminoAbierto(j.cierre)) continue;
      const tx = tex[j.tex], x = X(j.u) - tx.width / 2, y = Y(j.v) - tx.height / 2;
      if (x > W || y > H || x + tx.width < 0 || y + tx.height < 0) continue;
      ctx.globalAlpha = (0.55 + 0.25 * Math.sin(t * 0.5 + j.fase)) * (this.oscuro ? 0.5 : 1) * (this.mapa && this.mapa.despejada ? 0.45 : 1);
      ctx.drawImage(tx, Math.round(x), Math.round(y));
    }
    ctx.globalAlpha = 1;
  },
};

// ---------------------------------------------------------------- piezas de decorado que comparten los mapas
const Props = {
  _baliza: null, _jirones: null,
  baliza(encendida) {
    if (!this._baliza) this._baliza = [sprite(SPR.baliza, PAL.balizaApagada), sprite(SPR.baliza, PAL.balizaEncendida)];
    return this._baliza[encendida ? 1 : 0];
  },
  // Jirones de niebla: manchas punteadas que se mueven despacio.
  jirones() {
    if (this._jirones) return this._jirones;
    this._jirones = [];
    for (const [w, h] of [[70, 26], [110, 36], [150, 46]]) {
      const P = new Px(w, h), rng = generadorSemilla(w);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2), r = dx * dx + dy * dy;
          const n = ruido2(x / 9, y / 5, w) * 0.6 + rng() * 0.4;
          if (r < 1 && n > 0.35 + r * 0.5) P.set(x, y, r < 0.45 && n > 0.62 ? [88, 62, 112, 150] : [58, 34, 84, 120]);
        }
      }
      this._jirones.push(P.lienzo());
    }
    return this._jirones;
  },
  roca(s, rng, estilo) {
    const w = Math.ceil(s * 2.4) + 6, h = Math.ceil(s * 1.6) + 6, P = new Px(w, h);
    const cx = w / 2, cy = h - Math.ceil(s * 0.35) - 3;
    const j = () => (rng() - 0.5) * s * 0.22;
    const cuerpo = estilo === 'mojada' ? hex('#4e4a58') : hex('#6c6874');
    const cima = estilo === 'mojada' ? hex('#7a7684') : estilo === 'musgo' ? hex('#6f8a52') : estilo === 'nieve' ? hex('#dfe6ee') : hex('#98949e');
    P.poligono([[cx - s + j(), cy], [cx - s * 0.6, cy - s * 0.75 + j()], [cx + s * 0.2 + j(), cy - s * 0.95],
      [cx + s, cy - s * 0.35 + j()], [cx + s * 0.8, cy + s * 0.25], [cx - s * 0.5, cy + s * 0.3]], cuerpo);
    P.poligono([[cx - s * 0.7, cy - s * 0.15], [cx - s * 0.45, cy - s * 0.62], [cx + s * 0.15, cy - s * 0.78],
      [cx + s * 0.45, cy - s * 0.42], [cx, cy - s * 0.12]], cima);
    if (estilo === 'musgo') P.set(cx - s * 0.2, cy - s * 0.5, hex('#8aa86a'));
    P.contorno(hex('#2a2630'));
    return [P.lienzo(), Math.floor(cx), Math.floor(cy + s * 0.3)];
  },
  barco() {
    const P = new Px(58, 36), x = 26, y = 26, c = (h) => hex(h);
    P.poligono([[x - 22, y + 3], [x - 15, y - 5], [x + 15, y - 20], [x + 25, y - 21], [x + 19, y - 10], [x - 10, y + 5]], c('#6a4428'));
    P.poligono([[x - 15, y - 1], [x - 11, y - 5], [x + 15, y - 17], [x + 20, y - 17], [x + 15, y - 10], [x - 8, y + 1]], c('#3a2414'));
    for (let k = -9; k < 16; k += 5) P.linea(x + k, y - k * 0.5 - 6, x + k + 1, y - k * 0.5, c('#8a5a34'));
    P.linea(x - 20, y + 2, x + 23, y - 20, c('#9a6a3e'));
    P.linea(x + 3, y - 7, x + 9, y - 23, c('#5a3a22'), 2);
    P.set(x + 9, y - 24, c('#7a5232')); P.set(x + 10, y - 24, c('#7a5232'));
    P.contorno(c('#2a180c'));
    return [P.lienzo(), x, y + 4];
  },
  caja() {
    const P = new Px(14, 15), c = (h) => hex(h);
    P.poligono([[1, 4], [7, 7.5], [7, 14], [1, 10.5]], c('#7d5834'));
    P.poligono([[7, 7.5], [13, 4], [13, 10.5], [7, 14]], c('#5e4026'));
    P.poligono([[1, 4], [7, 0.5], [13, 4], [7, 7.5]], c('#a0764a'));
    P.linea(2, 7, 6, 9, c('#5e4026')); P.linea(8, 9, 12, 7, c('#4a3020'));
    P.contorno(c('#2a180c'));
    return [P.lienzo(), 7, 14];
  },
  // Un farol de contrabandista dejado en el suelo (el cristal brilla con los brillos del decorado).
  farolillo() {
    const P = new Px(9, 15), c = hex;
    P.set(4, 0, c('#5a5f6b')); P.set(3, 1, c('#5a5f6b')); P.set(5, 1, c('#5a5f6b'));
    P.rect(2, 2, 6, 3, c('#5a5f6b'));
    P.rect(2, 4, 6, 11, c('#3a3e48'));
    P.rect(3, 5, 5, 10, c('#ffd79a'));
    P.set(3, 5, c('#fff6d2')); P.set(3, 6, c('#fff6d2'));
    P.rect(1, 12, 7, 13, c('#2a2c34'));
    P.contorno(c('#1a1420'));
    return [P.lienzo(), 4, 13];
  },
  barril() {
    const P = new Px(12, 15), c = (h) => hex(h);
    P.rect(2, 3, 9, 12, c('#7d5834'));
    P.elipse(6, 12.5, 4, 1.6, c('#7d5834'));
    P.elipse(6, 3, 4, 1.6, c('#a0764a'));
    P.linea(2, 6, 9, 6, c('#3a3e48')); P.linea(2, 10, 9, 10, c('#3a3e48'));
    P.linea(3, 4, 3, 12, c('#5e4026'));
    P.contorno(c('#2a180c'));
    return [P.lienzo(), 6, 14];
  },
  mata(rng) {
    const s = 5 + Math.floor(rng() * 4), P = new Px(s * 3 + 4, s * 2 + 4), cx = P.w / 2, cy = P.h - 3;
    const o = hex('#2f4a22'), m = hex('#4a6e30'), c = hex('#668c42');
    P.elipse(cx, cy - s * 0.55, s * 1.3, s * 0.75, o);
    P.elipse(cx - s * 0.5, cy - s * 0.85, s * 0.75, s * 0.6, m);
    P.elipse(cx + s * 0.55, cy - s * 0.75, s * 0.7, s * 0.55, m);
    P.elipse(cx, cy - s * 1.05, s * 0.6, s * 0.45, c);
    P.contorno(hex('#1a2614'));
    return [P.lienzo(), Math.floor(cx), cy];
  },
};
