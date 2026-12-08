'use strict';
/* El mapa de prueba: la costa de Calanieve, generada píxel a píxel como en las imágenes del manual. */

// El suelo mide MW × MH píxeles proyectados. Un punto del mundo (x, y) en baldosas se ve en
// u = (x − y) · 16, v = (x + y) · 8, y en el suelo en (u + OX, v).
const MW = 2000, MH = 1000, OX = 1000, REJ = 4;
const LIM_U = 925, LIM_V = 925;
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
function suave(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

const COL = {
  mar: hex('#163150'), marClaro: hex('#2f6d8c'), espuma: hex('#a9d4e2'), mojada: hex('#8c7656'),
  arenaO: hex('#bba06e'), arena: hex('#d3ba86'), arenaC: hex('#e2cf9f'),
  hierbaO: hex('#3d5c2c'), hierba: hex('#527636'), hierbaC: hex('#668c42'),
  tierraC: hex('#9a7a50'), tierra: hex('#86663e'), tierraO: hex('#6a4e30'),
};

const Mundo = {
  suelo: null, minimapa: null, rejilla: null, RW: MW / REJ, RH: MH / REJ,
  orillaU: new Float32Array(MW), praderaU: new Float32Array(MW),
  decor: [], balizas: [], nidos: [], chispas: [], jirones: [],
  limiteBruma: 330, limiteBrumaObjetivo: 330,
  inicio: null,

  orillaCalc(u) { return 255 + 38 * Math.sin(u / 230) + 22 * Math.sin(u / 97 + 1.3) + 16 * (ruido1(u / 60, 7) - 0.5); },
  praderaCalc(u) { return 300 + 55 * Math.sin(u / 300 + 2) + 35 * (ruido1(u / 80, 9) - 0.5); },
  caminoU(v) { return -430 + 60 * Math.sin(v / 140) + 25 * Math.sin(v / 53 + 1); },
  col(u) { return Math.max(0, Math.min(MW - 1, Math.round(u + OX))); },
  orilla(u) { return this.orillaU[this.col(u)]; },
  // Punto del mundo a partir de una posición horizontal u y una distancia D a la orilla (en píxeles).
  puntoCosta(u, D) { return desproy(u, this.orilla(u) + D); },

  generar() {
    for (let gx = 0; gx < MW; gx++) {
      const u = gx - OX;
      this.orillaU[gx] = this.orillaCalc(u);
      this.praderaU[gx] = this.praderaCalc(u);
    }
    this.generarSuelo();
    this.generarRejilla();
    this.colocarDecorado();
    this.generarAgua();
    this.generarBruma();
    this.minimapa = crearLienzo(100, 50);
    const m = this.minimapa.getContext('2d');
    m.imageSmoothingEnabled = true;
    m.drawImage(this.suelo, 0, 0, MW, MH, 0, 0, 100, 50);
  },

  // ---------------------------------------------------------------- suelo
  generarSuelo() {
    const QW = MW / 4 + 2, QH = MH / 4 + 2;
    const campos = [3, 11, 23].map(s => {
      const F = new Float32Array(QW * QH);
      for (let j = 0; j < QH; j++) {
        for (let i = 0; i < QW; i++) {
          const gx = i * 4, gy = j * 4;
          F[j * QW + i] = 0.62 * ruido2(gx / 40, gy / 20, s) + 0.38 * ruido2(gx / 14, gy / 7, s + 1);
        }
      }
      return F;
    });
    const [N1, N2, N3] = campos;
    const P = new Px(MW, MH), d = P.d, C = COL;
    for (let gy = 0; gy < MH; gy++) {
      const j = gy >> 2, fy = (gy & 3) / 4, cu = this.caminoU(gy) + OX;
      for (let gx = 0; gx < MW; gx++) {
        const i = gx >> 2, fx = (gx & 3) / 4, k0 = j * QW + i, k1 = k0 + QW;
        let a = N1[k0] + (N1[k0 + 1] - N1[k0]) * fx, c = N1[k1] + (N1[k1 + 1] - N1[k1]) * fx;
        const n1 = a + (c - a) * fy;
        a = N2[k0] + (N2[k0 + 1] - N2[k0]) * fx; c = N2[k1] + (N2[k1 + 1] - N2[k1]) * fx;
        const n2 = a + (c - a) * fy;
        a = N3[k0] + (N3[k0 + 1] - N3[k0]) * fx; c = N3[k1] + (N3[k1 + 1] - N3[k1]) * fx;
        const n3 = a + (c - a) * fy;
        const rnd = hash2(gx, gy, 99), D = gy - this.orillaU[gx];
        let r, g, b;
        if (D < 0) {
          const p = Math.min(1, -D / 75), m = 0.9 + 0.2 * n2;
          r = (C.marClaro[0] + (C.mar[0] - C.marClaro[0]) * p) * m;
          g = (C.marClaro[1] + (C.mar[1] - C.marClaro[1]) * p) * m;
          b = (C.marClaro[2] + (C.mar[2] - C.marClaro[2]) * p) * m;
          const fase = ((-D + 7 * (n2 - 0.5)) % 15 + 15) % 15;
          if (D < -4 && fase < 1 && n1 > 0.42) {
            r = r * 0.45 + C.espuma[0] * 0.55; g = g * 0.45 + C.espuma[1] * 0.55; b = b * 0.45 + C.espuma[2] * 0.55;
          }
          if (D > -3) { r = r * 0.6 + C.espuma[0] * 0.4; g = g * 0.6 + C.espuma[1] * 0.4; b = b * 0.6 + C.espuma[2] * 0.4; }
        } else {
          const pr = this.praderaU[gx] + 18 * (n3 - 0.5);
          let gm = (D - pr) / 6;
          gm = gm < 0 ? 0 : gm > 1 ? 1 : gm;
          const a2 = n2 + 0.1 * (rnd - 0.5), a3 = n3 + 0.1 * (rnd - 0.5);
          const sc = a2 > 0.56 ? C.arenaC : a2 < 0.42 ? C.arenaO : C.arena;
          const hc = a3 > 0.58 ? C.hierbaC : a3 < 0.42 ? C.hierbaO : C.hierba;
          r = sc[0] * (1 - gm) + hc[0] * gm; g = sc[1] * (1 - gm) + hc[1] * gm; b = sc[2] * (1 - gm) + hc[2] * gm;
          if (D < 7 + 3 * n2) {
            const m = 0.94 + 0.12 * n2;
            r = C.mojada[0] * m; g = C.mojada[1] * m; b = C.mojada[2] * m;
          } else if (D > 8 && gm < 0.5 && rnd > 0.982) {
            r = C.arenaO[0] * 0.82; g = C.arenaO[1] * 0.82; b = C.arenaO[2] * 0.82;
          } else if (gm > 0.6 && rnd < 0.035) {
            r = C.hierbaC[0] * 1.12; g = C.hierbaC[1] * 1.12; b = C.hierbaC[2] * 1.12;
          } else if (gm > 0.6 && rnd > 0.975) {
            r = C.hierbaO[0] * 0.85; g = C.hierbaO[1] * 0.85; b = C.hierbaO[2] * 0.85;
          }
          // camino de tierra hacia Calanieve
          const dp = Math.abs(gx - cu), ancho = 9 + 3 * n3;
          if (D > 55 + 20 * n1 && dp < ancho) {
            const t = n1 + 0.15 * (rnd - 0.5), tc = t > 0.55 ? C.tierraC : t < 0.42 ? C.tierraO : C.tierra;
            let tr = tc[0], tg = tc[1], tb = tc[2];
            if (dp > 3.2 && dp < 4.8) { tr *= 0.86; tg *= 0.86; tb *= 0.86; }
            const borde = dp > ancho - 1.6 ? 0.5 : 1;
            r = r * (1 - borde) + tr * borde; g = g * (1 - borde) + tg * borde; b = b * (1 - borde) + tb * borde;
          }
        }
        const o = (gy * MW + gx) * 4;
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
      }
    }
    this.estampar(P);
    this.pantalan(P);
    this.suelo = P.lienzo();
  },

  // Matas, algas, conchas, estrellas de mar y troncos pintados sobre el suelo.
  estampar(P) {
    const rng = generadorSemilla(1234), C = (h) => hex(h);
    const punto = () => {
      const u = -LIM_U + rng() * LIM_U * 2, gx = this.col(u);
      return [gx, u];
    };
    for (let n = 0; n < 1100; n++) {
      const [gx] = punto(), D = this.praderaU[gx] + 12 + rng() * 640, gy = Math.round(this.orillaU[gx] + D);
      if (gy >= MH - 2) continue;
      const c = rng() > 0.4 ? C('#7aa24e') : C('#2f4a22');
      P.set(gx, gy, c); P.set(gx - 1, gy - 1, c); P.set(gx + 1, gy - 1, c); P.set(gx, gy - 2, c);
    }
    for (let n = 0; n < 160; n++) {
      const [gx] = punto(), D = this.praderaU[gx] + 20 + rng() * 600, gy = Math.round(this.orillaU[gx] + D);
      if (gy >= MH - 2) continue;
      P.set(gx, gy, rng() > 0.5 ? C('#e8d070') : C('#d8809a'));
      P.set(gx, gy + 1, C('#3d5c2c'));
    }
    for (let n = 0; n < 150; n++) {
      const [gx] = punto(), gy = Math.round(this.orillaU[gx] + 1 + rng() * 8);
      const a = C('#2f5a2c'), b = C('#3f6e36');
      P.linea(gx, gy, gx + 2, gy - 1, a); P.linea(gx + 2, gy - 1, gx + 4, gy, a); P.set(gx + 1, gy + 1, b);
    }
    for (let n = 0; n < 110; n++) {
      const [gx] = punto(), D = 12 + rng() * (this.praderaU[gx] - 40), gy = Math.round(this.orillaU[gx] + D);
      P.set(gx, gy, C('#f2ece0')); if (rng() > 0.5) P.set(gx + 1, gy, C('#d8b8a0'));
    }
    for (let n = 0; n < 14; n++) {
      const [gx] = punto(), gy = Math.round(this.orillaU[gx] + 14 + rng() * 120), c = C('#e07a3a');
      P.set(gx, gy, C('#ffb070')); P.set(gx - 1, gy, c); P.set(gx + 1, gy, c); P.set(gx, gy - 1, c); P.set(gx, gy + 1, c);
      P.set(gx - 2, gy + 1, c); P.set(gx + 2, gy + 1, c);
    }
    for (let n = 0; n < 16; n++) {
      const [gx] = punto(), gy = Math.round(this.orillaU[gx] + 10 + rng() * 150), L = 6 + rng() * 9;
      const dx = rng() > 0.5 ? 1 : -1;
      P.linea(gx, gy + 1, gx + L * dx, gy + 1 - L * 0.5, C('#5a4026'), 2);
      P.linea(gx, gy, gx + L * dx, gy - L * 0.5, C('#8a6a44'), 1);
    }
  },

  // Un muelle de madera que entra en el mar (se puede caminar por él).
  pantalan(P) {
    const u0 = -555, [x0, y0] = this.puntoCosta(u0, 6), largo = 9.5, ancho = 0.85;
    this.muelle = { x0, y0, largo, ancho };
    const esq = (dx, dy) => { const [u, v] = proy(x0 + dx, y0 + dy); return [u + OX, v]; };
    // postes en el agua
    for (let i = 0; i <= 6; i++) {
      for (const s of [-1, 1]) {
        const [px, py] = esq(-largo * i / 6, s * ancho * 0.85);
        P.rect(Math.round(px) - 1, Math.round(py), Math.round(px), Math.round(py) + 7, hex('#2e1e12'));
      }
    }
    const A = esq(0, -ancho), B = esq(-largo, -ancho), Cc = esq(-largo, ancho), D = esq(0, ancho);
    P.poligono([D, Cc, [Cc[0], Cc[1] + 2], [D[0], D[1] + 2]], hex('#4a3020'));
    P.poligono([A, B, Cc, D], hex('#7d5834'));
    for (let i = 0; i < 30; i++) {
      if (i % 2) continue;
      const t = -largo * i / 30, p = esq(t, -ancho), q = esq(t, ancho);
      P.linea(p[0], p[1], q[0], q[1], hex('#5e4026'));
    }
    P.linea(A[0], A[1], B[0], B[1], hex('#a0764a'));
    const [mx, my] = esq(-largo + 0.4, 0);
    P.rect(Math.round(mx) - 1, Math.round(my) - 6, Math.round(mx) + 1, Math.round(my), hex('#4a3020'));
    P.set(mx - 1, my - 6, hex('#8a6a44')); P.set(mx, my - 6, hex('#8a6a44'));
  },

  // ---------------------------------------------------------------- por dónde se puede andar
  // 0 bloqueado, 1 agua poco profunda, 2 arena, 3 hierba, 4 madera, 5 camino
  generarRejilla() {
    const RW = this.RW, RH = this.RH, R = new Uint8Array(RW * RH);
    for (let cy = 0; cy < RH; cy++) {
      const v = cy * REJ + 2, cu = this.caminoU(v);
      for (let cx = 0; cx < RW; cx++) {
        const u = cx * REJ + 2 - OX;
        let c = 0;
        if (Math.abs(u) <= LIM_U && v <= LIM_V) {
          const gx = cx * REJ + 2, D = v - this.orillaU[gx];
          if (D < -22) c = 0;
          else if (D < 0) c = 1;
          else if (D > this.praderaU[gx] + 6) c = 3;
          else c = 2;
          if (c >= 2 && D > 60 && Math.abs(u - cu) < 9) c = 5;
        }
        R[cy * RW + cx] = c;
      }
    }
    const m = this.muelle;
    for (let i = 0; i <= 60; i++) {
      for (let k = -4; k <= 4; k++) {
        const [u, v] = proy(m.x0 - m.largo * i / 60, m.y0 + m.ancho * k / 4.6);
        const cx = Math.floor((u + OX) / REJ), cy = Math.floor(v / REJ);
        if (cx >= 0 && cy >= 0 && cx < RW && cy < RH) R[cy * RW + cx] = 4;
      }
    }
    this.rejilla = R;
  },
  terreno(x, y) {
    const u = (x - y) * 16, v = (x + y) * 8, cx = Math.floor((u + OX) / REJ), cy = Math.floor(v / REJ);
    if (cx < 0 || cy < 0 || cx >= this.RW || cy >= this.RH) return 0;
    return this.rejilla[cy * this.RW + cx];
  },
  libre(x, y, r, ignorar) {
    if (!this.terreno(x, y)) return false;
    for (const o of this.decor) {
      if (!o.radio || o === ignorar) continue;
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
  enArena(x, y) { const t = this.terreno(x, y); return t === 2; },

  // ---------------------------------------------------------------- decorado
  colocarDecorado() {
    const rng = generadorSemilla(77);
    const ocupado = [];
    const lejos = (x, y, r) => ocupado.every(([ox, oy, orr]) => Math.hypot(x - ox, y - oy) > r + orr);
    const marcar = (x, y, r) => ocupado.push([x, y, r]);
    const pt = this.puntoCosta.bind(this);

    // balizas: la primera está encendida y es donde empiezas
    [[-700, 105, true], [25, 140, false], [715, 130, false]].forEach(([u, D, on], i) => {
      const [x, y] = pt(u, D);
      this.balizas.push({ x, y, encendida: on, progreso: 0, brillo: on ? 1 : 0, nombre: ['Baliza del muelle', 'Baliza del naufragio', 'Baliza de la Bruma'][i] });
      marcar(x, y, 2.6);
    });
    this.balizas.forEach(b => this.decor.push({ tipo: 'baliza', x: b.x, y: b.y, radio: 0.42, baliza: b }));
    this.inicio = { x: this.balizas[0].x + 1.4, y: this.balizas[0].y + 0.6 };

    // nidos de cangrejos de bruma (niveles por zona, como en la Costa: 1 a 10)
    const nidos = [
      [-500, 120], [-450, 225], [-355, 115], [-215, 190], [-70, 85], [110, 205], [205, 95], [300, 175],
      [430, 95], [515, 200], [615, 75], [800, 190], [870, 95],
    ];
    for (const [u, D] of nidos) {
      const [x, y] = pt(u, D);
      const zona = u < -320 ? 0 : u < 330 ? 1 : 2;
      this.nidos.push({ x, y, zona, u, vivos: 0, espera: 0, elite: this.nidos.length === 0 ? 0 : [0.1, 0.25, 0.4][zona] });
      marcar(x, y, 2.4);
    }

    // el barco varado
    {
      const [x, y] = pt(-150, 62);
      const [cv, ax, ay] = this.spriteBarco();
      this.decor.push({ tipo: 'barco', x, y, cv, ax, ay, radio: 0 });
      for (const [du, dv, r] of [[-12, -1, 0.75], [1, -7, 0.75], [14, -14, 0.7]]) {
        const [dx, dy] = desproy(du, dv);
        this.decor.push({ tipo: 'choque', x: x + dx, y: y + dy, radio: r });
      }
      marcar(x, y, 2.6);
    }

    // cajas y un barril junto al muelle
    {
      const m = this.muelle;
      for (const [dx, dy, t] of [[1.6, -1.6, 'caja'], [2.3, -0.9, 'caja'], [1.4, 1.5, 'barril']]) {
        const x = m.x0 + dx, y = m.y0 + dy, [cv, ax, ay] = t === 'caja' ? this.spriteCaja() : this.spriteBarril();
        this.decor.push({ tipo: t, x, y, cv, ax, ay, radio: 0.4 });
        marcar(x, y, 0.8);
      }
    }

    // cartel del camino a Calanieve
    {
      const v = 880, u = this.caminoU(v) + 26, [x, y] = desproy(u, v);
      const cv = sprite(SPR.cartel, PAL.cartel);
      this.cartel = { x, y };
      this.decor.push({ tipo: 'cartel', x, y, cv, ax: Math.floor(cv.width / 2), ay: cv.height - 2, radio: 0.35 });
    }

    // rocas: en la orilla, en la arena y en la hierba
    const rocas = (n, Dmin, Dmax, estilo, smin, smax) => {
      for (let k = 0, intentos = 0; k < n && intentos < n * 30; intentos++) {
        const u = -LIM_U + 30 + rng() * (LIM_U * 2 - 60), D = Dmin(u) + rng() * (Dmax(u) - Dmin(u));
        const [x, y] = pt(u, D), s = Math.round(smin + rng() * (smax - smin)), r = s / 18;
        if (!lejos(x, y, r + 0.9)) continue;
        if (Math.abs(u - this.caminoU(this.orilla(u) + D)) < 20) continue;
        const [cv, ax, ay] = this.spriteRoca(s, rng, estilo);
        this.decor.push({ tipo: 'roca', x, y, cv, ax, ay, radio: D < -22 ? 0 : r });
        marcar(x, y, r);
        k++;
      }
    };
    rocas(16, () => -40, () => 6, 'mojada', 5, 11);
    rocas(18, () => 28, u => this.praderaU[this.col(u)] - 20, 'seca', 4, 9);
    rocas(14, u => this.praderaU[this.col(u)] + 30, () => 620, 'musgo', 5, 10);

    // matorrales en la hierba (no estorban)
    for (let k = 0, intentos = 0; k < 34 && intentos < 900; intentos++) {
      const u = -LIM_U + 20 + rng() * (LIM_U * 2 - 40), D = this.praderaU[this.col(u)] + 25 + rng() * 600;
      const [x, y] = pt(u, D);
      if (!lejos(x, y, 0.8) || !this.terreno(x, y)) continue;
      const [cv, ax, ay] = this.spriteMata(rng);
      this.decor.push({ tipo: 'mata', x, y, cv, ax, ay, radio: 0 });
      k++;
    }

    // sprites de las balizas y orden de dibujo
    this.spriteBaliza = [sprite(SPR.baliza, PAL.balizaApagada), sprite(SPR.baliza, PAL.balizaEncendida)];
    for (const o of this.decor) o.clave = (o.x + o.y) * 8;
  },

  spriteRoca(s, rng, estilo) {
    const w = Math.ceil(s * 2.4) + 6, h = Math.ceil(s * 1.6) + 6, P = new Px(w, h);
    const cx = w / 2, cy = h - Math.ceil(s * 0.35) - 3;
    const j = () => (rng() - 0.5) * s * 0.22;
    const cuerpo = estilo === 'mojada' ? hex('#4e4a58') : hex('#6c6874');
    const cima = estilo === 'mojada' ? hex('#7a7684') : estilo === 'musgo' ? hex('#6f8a52') : hex('#98949e');
    P.poligono([[cx - s + j(), cy], [cx - s * 0.6, cy - s * 0.75 + j()], [cx + s * 0.2 + j(), cy - s * 0.95],
      [cx + s, cy - s * 0.35 + j()], [cx + s * 0.8, cy + s * 0.25], [cx - s * 0.5, cy + s * 0.3]], cuerpo);
    P.poligono([[cx - s * 0.7, cy - s * 0.15], [cx - s * 0.45, cy - s * 0.62], [cx + s * 0.15, cy - s * 0.78],
      [cx + s * 0.45, cy - s * 0.42], [cx, cy - s * 0.12]], cima);
    if (estilo === 'musgo') P.set(cx - s * 0.2, cy - s * 0.5, hex('#8aa86a'));
    P.contorno(hex('#2a2630'));
    return [P.lienzo(), Math.floor(cx), Math.floor(cy + s * 0.3)];
  },
  spriteBarco() {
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
  spriteCaja() {
    const P = new Px(14, 15), c = (h) => hex(h);
    P.poligono([[1, 4], [7, 7.5], [7, 14], [1, 10.5]], c('#7d5834'));
    P.poligono([[7, 7.5], [13, 4], [13, 10.5], [7, 14]], c('#5e4026'));
    P.poligono([[1, 4], [7, 0.5], [13, 4], [7, 7.5]], c('#a0764a'));
    P.linea(2, 7, 6, 9, c('#5e4026')); P.linea(8, 9, 12, 7, c('#4a3020'));
    P.contorno(c('#2a180c'));
    return [P.lienzo(), 7, 14];
  },
  spriteBarril() {
    const P = new Px(12, 15), c = (h) => hex(h);
    P.rect(2, 3, 9, 12, c('#7d5834'));
    P.elipse(6, 12.5, 4, 1.6, c('#7d5834'));
    P.elipse(6, 3, 4, 1.6, c('#a0764a'));
    P.linea(2, 6, 9, 6, c('#3a3e48')); P.linea(2, 10, 9, 10, c('#3a3e48'));
    P.linea(3, 4, 3, 12, c('#5e4026'));
    P.contorno(c('#2a180c'));
    return [P.lienzo(), 6, 14];
  },
  spriteMata(rng) {
    const s = 5 + Math.floor(rng() * 4), P = new Px(s * 3 + 4, s * 2 + 4), cx = P.w / 2, cy = P.h - 3;
    const o = hex('#2f4a22'), m = hex('#4a6e30'), c = hex('#668c42');
    P.elipse(cx, cy - s * 0.55, s * 1.3, s * 0.75, o);
    P.elipse(cx - s * 0.5, cy - s * 0.85, s * 0.75, s * 0.6, m);
    P.elipse(cx + s * 0.55, cy - s * 0.75, s * 0.7, s * 0.55, m);
    P.elipse(cx, cy - s * 1.05, s * 0.6, s * 0.45, c);
    P.contorno(hex('#1a2614'));
    return [P.lienzo(), Math.floor(cx), cy];
  },

  // ---------------------------------------------------------------- agua animada y Bruma
  generarAgua() {
    const rng = generadorSemilla(9);
    for (let n = 0; n < 1600; n++) {
      const gx = Math.floor(rng() * MW), gy = Math.floor(rng() * (this.orillaU[gx] - 8));
      if (gy < 0) continue;
      this.chispas.push([gx, gy, rng() * 6.28, 0.6 + rng() * 1.4]);
    }
  },
  generarBruma() {
    // jirones de niebla: manchas punteadas que se mueven despacio
    this.texJiron = [];
    for (const [w, h] of [[70, 26], [110, 36], [150, 46]]) {
      const P = new Px(w, h), rng = generadorSemilla(w);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const dx = (x - w / 2) / (w / 2), dy = (y - h / 2) / (h / 2), r = dx * dx + dy * dy;
          const n = ruido2(x / 9, y / 5, w) * 0.6 + rng() * 0.4;
          if (r < 1 && n > 0.35 + r * 0.5) P.set(x, y, r < 0.45 && n > 0.62 ? [88, 62, 112, 150] : [58, 34, 84, 120]);
        }
      }
      this.texJiron.push(P.lienzo());
    }
    const rng = generadorSemilla(31);
    for (let n = 0; n < 46; n++) {
      const borde = n < 14 ? 'izq' : n < 26 ? 'abajo' : 'este';
      let u, v;
      if (borde === 'izq') { u = -1000 + rng() * 160; v = rng() * 1000; }
      else if (borde === 'abajo') { u = -1000 + rng() * 2000; v = 870 + rng() * 140; }
      else { u = 300 + rng() * 720; v = 150 + rng() * 820; }
      this.jirones.push({ u, v, tex: Math.floor(rng() * 3), vel: 4 + rng() * 8, borde, fase: rng() * 6 });
    }
  },
  intensidadBruma(u) { return suave(this.limiteBruma - 40, this.limiteBruma + 90, u); },
  actualizar(dt) {
    if (this.limiteBruma < this.limiteBrumaObjetivo) this.limiteBruma = Math.min(this.limiteBrumaObjetivo, this.limiteBruma + dt * 220);
    for (const j of this.jirones) {
      j.u += j.vel * dt * (j.borde === 'abajo' ? 1 : 0.4);
      if (j.borde === 'abajo' && j.u > 1060) j.u = -1060;
      if (j.borde !== 'abajo') j.v += Math.sin(Juego.tiempo * 0.2 + j.fase) * dt * 3;
      if (j.borde === 'este' && j.u > 1060) j.u = Math.max(this.limiteBruma, 300);
    }
  },

  // Agua: destellos y la espuma que sube y baja por la arena. camX/camY en píxeles del suelo.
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
      const o = this.orillaU[gx], ola = Math.sin(t * 1.25 + gx * 0.013 + Math.sin(gx * 0.05) * 1.5);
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
    // bordes del mapa
    if (X(-860) > 0) niebla(X(-1000), 0, X(-850), H, 0.95, 0, false);
    if (X(860) < W) niebla(X(850), 0, X(1000), H, 0, 0.95, false);
    if (Y(860) < H) niebla(0, Y(850), W, Y(1000), 0, 0.95, true);
    if (X(-1000) > 0) { ctx.fillStyle = 'rgb(16,8,28)'; ctx.fillRect(0, 0, Math.ceil(X(-1000)), H); }
    if (X(1000) < W) { ctx.fillStyle = 'rgb(16,8,28)'; ctx.fillRect(Math.floor(X(1000)), 0, W, H); }
    if (Y(1000) < H) { ctx.fillStyle = 'rgb(16,8,28)'; ctx.fillRect(0, Math.floor(Y(1000)), W, H); }
    // zona de Bruma al este: tinte morado
    const lb = this.limiteBruma;
    if (lb < 980 && X(lb - 40) < W) {
      const g = ctx.createLinearGradient(X(lb - 40), 0, X(lb + 90), 0);
      g.addColorStop(0, 'rgba(46,14,70,0)');
      g.addColorStop(1, 'rgba(46,14,70,0.3)');
      ctx.fillStyle = g;
      ctx.fillRect(Math.floor(Math.max(0, X(lb - 40))), 0, W, H);
    }
    // jirones
    for (const j of this.jirones) {
      if (j.borde === 'este' && j.u < lb - 20) continue;
      const tex = this.texJiron[j.tex], x = X(j.u) - tex.width / 2, y = Y(j.v) - tex.height / 2;
      if (x > W || y > H || x + tex.width < 0 || y + tex.height < 0) continue;
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 0.5 + j.fase);
      ctx.drawImage(tex, Math.round(x), Math.round(y));
    }
    ctx.globalAlpha = 1;
  },
};
