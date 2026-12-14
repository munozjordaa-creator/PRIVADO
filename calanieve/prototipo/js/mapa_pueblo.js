'use strict';
/* Calanieve: el pueblo pesquero entre las montañas nevadas y el mar, bajo la luz del faro. Aquí no hay combates:
   se compra, se vende, se recolocan los atributos y se habla con los vecinos. Todo se pinta píxel a píxel. */

// Dónde está cada cosa, en píxeles del suelo (u, v): las montañas arriba a la izquierda, el mar arriba a la derecha
// con el faro en su cabo, la plaza en el centro y, a la derecha, el camino que lleva a la Costa.
const PUEBLO = {
  plaza: { u: 40, v: 392, ru: 150, rv: 74 },
  faro: { u: -95, v: 172 },
  muelle: { u0: 30, u1: 305, v: 232 },
  pantalan: { u: 262, largo: 6 },
  monte: [[-760, 452], [-640, 360], [-520, 268], [-410, 186], [-310, 110], [-230, 44], [-188, 4], [-176, -12]],
  salida: { u: 708, v: 372 },
  // Calles empedradas (ancho en píxeles) y el camino de tierra hacia la Costa.
  calles: [
    [[[-66, 232], [-44, 276], [-8, 330], [36, 382]], 15],
    [[[62, 330], [104, 290], [120, 262]], 16],
    [[[-96, 400], [-186, 410]], 15],
    [[[170, 404], [238, 404]], 15],
    [[[86, 452], [112, 500], [126, 548]], 14],
    [[[-12, 454], [-74, 520], [-130, 574]], 13],
    [[[-150, 420], [-258, 446], [-340, 492], [-400, 534]], 12],
    [[[180, 424], [300, 444], [390, 436]], 16],
  ],
  camino: [[380, 438], [470, 432], [560, 410], [640, 386], [720, 366]],
  // el Camino Real, que sale entre los pinos hacia el Bosque de Robledo (tapado por la Bruma hasta salvar la Costa)
  caminoBosque: [[420, 436], [470, 492], [532, 556], [600, 616], [660, 664], [720, 700]],
  salidaBosque: { u: 708, v: 696 },
  edificios: [
    { id: 'herreria', u: -250, v: 362, lado: 4, alto: 32, techo: 30, cumbrera: 'x', muro: 'piedra', tejas: '#4a3e46', semilla: 3,
      forja: { pared: 'der', s: 1.6 }, ventanas: [{ pared: 'izq', s: 1.1 }, { pared: 'izq', s: 2.9 }, { pared: 'der', s: 3.25 }],
      chimenea: { dx: 0.7, dy: -0.55, alto: 26 }, cartel: { pared: 'der', s: 2.75, icono: 'yunque' } },
    { id: 'taberna', u: 302, v: 352, lado: 5, alto: 38, techo: 34, cumbrera: 'x', muro: 'madera', tejas: '#6a3a30', semilla: 5,
      puerta: { pared: 'izq', s: 3.6 }, ventanas: [{ pared: 'izq', s: 1.0 }, { pared: 'izq', s: 2.2 }, { pared: 'izq', s: 4.5 },
        { pared: 'der', s: 1.2 }, { pared: 'der', s: 3.4 }, { pared: 'izq', s: 1.6, arriba: true }, { pared: 'izq', s: 3.9, arriba: true }],
      chimenea: { dx: -1.2, dy: -0.5, alto: 22 }, cartel: { pared: 'izq', s: 2.95, icono: 'jarra' } },
    { id: 'taller', u: 160, v: 548, lado: 3, alto: 28, techo: 30, cumbrera: 'y', muro: 'encalado', tejas: '#3e4a5e', semilla: 9,
      puerta: { pared: 'izq', s: 1.5 }, ventanas: [{ pared: 'izq', s: 0.6 }, { pared: 'izq', s: 2.4 }, { pared: 'der', s: 1.5 }],
      chimenea: { dx: -0.4, dy: 0.7, alto: 18 }, cartel: { pared: 'izq', s: 2.15, icono: 'hilo' } },
    { id: 'casa', u: -440, v: 528, lado: 3, alto: 26, techo: 26, cumbrera: 'y', muro: 'madera', tejas: '#5a3a2e', semilla: 11,
      puerta: { pared: 'izq', s: 1.5 }, ventanas: [{ pared: 'der', s: 0.9 }, { pared: 'der', s: 2.1 }], chimenea: { dx: -0.5, dy: -0.6, alto: 16 } },
    { id: 'casa', u: -150, v: 588, lado: 3, alto: 26, techo: 28, cumbrera: 'x', muro: 'encalado', tejas: '#6a3a30', semilla: 13,
      puerta: { pared: 'izq', s: 2.1 }, ventanas: [{ pared: 'izq', s: 0.8 }, { pared: 'der', s: 1.5 }] },
    { id: 'casa', u: 430, v: 548, lado: 3, alto: 24, techo: 26, cumbrera: 'x', muro: 'piedra', tejas: '#3e4a5e', semilla: 17,
      puerta: { pared: 'izq', s: 1.0 }, ventanas: [{ pared: 'izq', s: 2.2 }, { pared: 'der', s: 1.6 }], chimenea: { dx: 0.6, dy: -0.5, alto: 16 } },
    { id: 'casa', u: -330, v: 252, lado: 3, alto: 24, techo: 26, cumbrera: 'y', muro: 'piedra', tejas: '#5a3a2e', semilla: 19,
      puerta: { pared: 'izq', s: 1.5 }, ventanas: [{ pared: 'der', s: 1.5 }] },
    { id: 'casa', u: 500, v: 292, lado: 3, alto: 26, techo: 26, cumbrera: 'y', muro: 'encalado', tejas: '#6a3a30', semilla: 23,
      puerta: { pared: 'izq', s: 1.5 }, ventanas: [{ pared: 'izq', s: 0.55 }, { pared: 'der', s: 1.4 }], chimenea: { dx: -0.5, dy: 0.6, alto: 16 } },
  ],
};

Mapas.registrar('calanieve', () => {
  MW = 1440; MH = 800; OX = 720;
  const m = Object.assign({
    nombre: 'Calanieve', lema: 'El pueblo del faro. Aquí no entra la Bruma', MW, MH, OX, RW: MW / REJ, RH: MH / REJ,
    seguro: true, bruma: false, nieve: true,
    orillaU: new Float32Array(MW), pieU: new Float32Array(MW), orU: new Float32Array(MW),
    decor: [], balizas: [], nidos: [], chispas: [], jirones: [], npcs: [], luces: [], humos: [], salidas: [], entradas: {}, carteles: [],
    limiteBruma: 1e9, limiteBrumaObjetivo: 1e9, faro: null, baul: null, huellas: [],
  }, GenPueblo);
  m.generar();
  return m;
});

// Colores del pueblo de noche, con la luz de la luna sobre la nieve.
const COLP = {
  nieve: hex('#98a4bc'), nieveC: hex('#aab6cc'), nieveO: hex('#8692ac'), brillo: hex('#dfe8f4'),
  hierba: hex('#4a5a50'), hierbaO: hex('#3c4a44'),
  piedra: [hex('#66626e'), hex('#76727e'), hex('#5a5664')], junta: hex('#36323e'), piedraNieve: hex('#aeb8ca'),
  muelle: [hex('#6e6866'), hex('#7c7672'), hex('#625c5c')], bordillo: hex('#9a96a0'),
  roca: hex('#56525e'), rocaC: hex('#6c6874'), arena: hex('#a8987a'), arenaO: hex('#8a7c64'),
  tierra: hex('#6a5646'), tierraO: hex('#54443a'), tierraC: hex('#7c6650'),
};

const GenPueblo = {
  col(u) { return Math.max(0, Math.min(MW - 1, Math.round(u + OX))); },
  // La orilla: el cabo del faro sale hacia el mar, el muelle tiene el borde recto y a la izquierda el mar muere
  // contra la montaña.
  orillaCalc(u) {
    let v = 198 + 12 * Math.sin(u / 95) + 9 * Math.sin(u / 41 + 2) + 10 * (ruido1(u / 50, 13) - 0.5);
    const c = (u - PUEBLO.faro.u) / 88;
    if (Math.abs(c) < 1) v -= 76 * Math.pow(1 - c * c, 1.5);
    const M = PUEBLO.muelle, k = suave(M.u0 - 34, M.u0, u) * (1 - suave(M.u1, M.u1 + 34, u));
    v = v * (1 - k) + M.v * k;
    v += 46 * suave(330, 720, u) - 150 * suave(-200, -290, u);
    return v;
  },
  pieCalc(u) {
    const M = PUEBLO.monte;
    let v = M[M.length - 1][1];
    for (let i = 1; i < M.length; i++) {
      if (u <= M[i][0]) { const [a, va] = M[i - 1], [b, vb] = M[i]; v = va + (vb - va) * (u - a) / (b - a); break; }
    }
    return v + 14 * (ruido1(u / 38, 17) - 0.5) + 5 * Math.sin(u / 19);
  },
  orilla(u) { return this.orU[this.col(u)]; },
  pie(u) { return this.pieU[this.col(u)]; },
  punto(u, v) { return desproy(u, v); },

  generar() {
    for (let gx = 0; gx < MW; gx++) {
      const u = gx - OX;
      this.orU[gx] = this.orillaCalc(u);
      this.pieU[gx] = this.pieCalc(u);
      // espuma de las olas solo donde hay mar de verdad
      this.orillaU[gx] = this.orU[gx] > this.pieU[gx] + 6 ? this.orU[gx] : -1;
    }
    this.prepararCalles();
    this.generarSuelo();
    this.generarRejilla();
    this.colocarDecorado();
    this.generarAgua();
    this.minimapa = crearLienzo(MW / 20, MH / 20);
    const m = this.minimapa.getContext('2d');
    m.imageSmoothingEnabled = true;
    m.drawImage(this.suelo, 0, 0, MW, MH, 0, 0, MW / 20, MH / 20);
  },
  // Lo de Calanieve no cambia al empezar una partida nueva.
  reiniciar() {},

  // ---------------------------------------------------------------- calles
  prepararCalles() {
    this.tramos = [];
    const tramo = (a, b, ancho, tipo) => {
      const m = ancho + 3;
      this.tramos.push({ a, b, ancho, tipo, u0: Math.min(a[0], b[0]) - m, u1: Math.max(a[0], b[0]) + m, v0: Math.min(a[1], b[1]) - m, v1: Math.max(a[1], b[1]) + m });
    };
    for (const [pts, ancho] of PUEBLO.calles) for (let i = 1; i < pts.length; i++) tramo(pts[i - 1], pts[i], ancho, 'calle');
    const C = PUEBLO.camino;
    for (let i = 1; i < C.length; i++) tramo(C[i - 1], C[i], 14, 'tierra');
    const CB = PUEBLO.caminoBosque;
    for (let i = 1; i < CB.length; i++) tramo(CB[i - 1], CB[i], 13, 'tierra');
  },
  // La calle más cercana a un punto: [distancia, tramo] (o null si no hay ninguna cerca).
  calle(u, v) {
    let mejor = null, md = Infinity;
    for (const t of this.tramos) {
      if (u < t.u0 || u > t.u1 || v < t.v0 || v > t.v1) continue;
      const [ax, ay] = t.a, [bx, by] = t.b, dx = bx - ax, dy = by - ay;
      const k = Math.max(0, Math.min(1, ((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy)));
      const d = Math.hypot(u - ax - dx * k, (v - ay - dy * k) * 1.6) - t.ancho;
      if (d < md) { md = d; mejor = t; }
    }
    return mejor ? [md, mejor] : null;
  },
  enPlaza(u, v) { const P = PUEBLO.plaza, a = (u - P.u) / P.ru, b = (v - P.v) / P.rv; return a * a + b * b; },
  enMuelle(u, v) { const M = PUEBLO.muelle; return u > M.u0 - 12 && u < M.u1 + 12 && v < M.v + 58 - 0.12 * Math.abs(u - (M.u0 + M.u1) / 2); },

  // ---------------------------------------------------------------- suelo
  generarSuelo() {
    const QW = MW / 4 + 2, C = COLP;
    const [N1, N2, N3] = camposRuido(MW, MH, [41, 43, 47], (gx, gy, s) => 0.62 * ruido2(gx / 40, gy / 20, s) + 0.38 * ruido2(gx / 14, gy / 7, s + 1));
    const P = new Px(MW, MH), d = P.d;
    const adoquin = (u, v, k, pal, nevado) => {
      const a = (u / 32 + v / 16) * k, b = (v / 16 - u / 32) * k, ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
      if (fa < 0.13 || fb < 0.13) return C.junta;
      const h = hash2(ia, ib, 7);
      if (h > 1 - nevado) return C.piedraNieve;
      const c = pal[Math.floor(hash2(ia, ib, 3) * 3)];
      return fa < 0.3 && fb > 0.3 ? mezcla(c, C.brillo, 0.12) : c;
    };
    for (let gy = 0; gy < MH; gy++) {
      const j = gy >> 2, fy = (gy & 3) / 4;
      for (let gx = 0; gx < MW; gx++) {
        const i = gx >> 2, fx = (gx & 3) / 4, k0 = j * QW + i, k1 = k0 + QW;
        let a = N1[k0] + (N1[k0 + 1] - N1[k0]) * fx, c = N1[k1] + (N1[k1 + 1] - N1[k1]) * fx;
        const n1 = a + (c - a) * fy;
        a = N2[k0] + (N2[k0 + 1] - N2[k0]) * fx; c = N2[k1] + (N2[k1 + 1] - N2[k1]) * fx;
        const n2 = a + (c - a) * fy;
        a = N3[k0] + (N3[k0 + 1] - N3[k0]) * fx; c = N3[k1] + (N3[k1 + 1] - N3[k1]) * fx;
        const n3 = a + (c - a) * fy;
        const u = gx - OX, v = gy, rnd = hash2(gx, gy, 101), D = v - this.orU[gx];
        let col;
        if (v < this.pieU[gx] + 3) col = C.roca;  // la montaña se pinta después
        else if (D < 0) {
          const p = Math.min(1, -D / 75), m = 0.86 + 0.2 * n2, K = COL;
          col = [(K.marClaro[0] + (K.mar[0] - K.marClaro[0]) * p) * m, (K.marClaro[1] + (K.mar[1] - K.marClaro[1]) * p) * m,
            (K.marClaro[2] + (K.mar[2] - K.marClaro[2]) * p) * m];
          const fase = ((-D + 7 * (n2 - 0.5)) % 15 + 15) % 15;
          if (D < -4 && -D < 26 + 30 * n1 && fase < 1 && n1 > 0.42) col = mezcla(col, K.espuma, 0.5);
          const ola = ((v + 5 * Math.sin(u / 47) + 12 * n2) % 21 + 21) % 21;
          if (-D > 40 && ola < 1 && n1 > 0.52 && rnd > 0.25) col = mezcla(col, K.espuma, 0.28);
          if (D > -3) col = mezcla(col, K.espuma, 0.4);
          // sombra fría bajo la montaña
          col = mezcla(col, [12, 18, 34], 0.5 * (1 - suave(0, 70, v - this.pieU[gx])));
        } else {
          // nieve, con un tramado suave, y alguna mancha de hierba donde se ha derretido
          const nivel = Math.max(0, Math.min(2, Math.floor((n2 - 0.3) * 5 + BAYER4[(gy & 3) * 4 + (gx & 3)] / 16)));
          col = nivel === 2 ? C.nieveC : nivel === 0 ? C.nieveO : C.nieve;
          const hb = suave(0.26, 0.2, n3 + 0.04 * (rnd - 0.5));
          if (hb > 0 && D > 30) col = mezcla(col, rnd > 0.5 ? C.hierba : C.hierbaO, hb * 0.7);
          if (rnd > 0.997) col = C.brillo;
          // la orilla: roca mojada, y arena en la playa del este
          const borde = 8 + 5 * n2;
          if (D < borde) {
            const playa = suave(300, 380, u);
            const roca = mezcla(rnd > 0.5 ? C.roca : C.rocaC, [40, 44, 60], 0.25 * (1 - D / borde));
            const arena = D < 4 ? C.arenaO : C.arena;
            col = mezcla(roca, arena, playa);
          }
          // el muelle de piedra, con su bordillo junto al agua
          if (this.enMuelle(u, v) && D >= 0) {
            col = D < 2 ? C.junta : D < 5 ? C.bordillo : adoquin(u, v, 2, C.muelle, 0.06);
          }
          // calles empedradas y el camino de tierra
          const ca = D > 6 ? this.calle(u, v) : null;
          const pl = this.enPlaza(u, v);
          if (pl < 1) {
            const r = Math.sqrt(pl), borde2 = r > 0.93;
            col = borde2 && rnd > 0.4 ? C.piedraNieve : adoquin(u, v, 3, C.piedra, 0.1 + 0.3 * suave(0.75, 1, r));
            // un anillo de piedras claras alrededor de la baliza
            const dr = Math.hypot((u - PUEBLO.plaza.u) / 16, (v - PUEBLO.plaza.v + 6) / 8);
            if (dr > 2.0 && dr < 2.45) col = mezcla(C.bordillo, C.brillo, 0.15 * rnd);
          } else if (ca && ca[0] < 0) {
            const t = ca[1], dentro = -ca[0];
            if (t.tipo === 'calle') col = dentro < 2.5 && rnd > 0.45 ? C.piedraNieve : adoquin(u, v, 3, C.piedra, 0.12 + (dentro < 4 ? 0.3 : 0));
            else {
              const tc = n1 > 0.56 ? C.tierraC : n1 < 0.42 ? C.tierraO : C.tierra;
              col = dentro < 3 ? mezcla(tc, C.nieve, 0.6) : (Math.abs(dentro - t.ancho * 0.55) < 1.5 && rnd > 0.3 ? mezcla(tc, C.nieveC, 0.7) : tc);
            }
          }
        }
        const o = (gy * MW + gx) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    this.pintarMontanas(P);
    this.sombras(P);
    this.pantalan(P);
    this.suelo = P.lienzo();
  },

  // Montañas nevadas: una cordillera lejana, azulada, y delante unos picos con su cara iluminada a la izquierda.
  pintarMontanas(P) {
    const d = P.d, dentro = (x, y) => y < this.pieU[Math.max(0, Math.min(MW - 1, x))] + 3;
    for (let gx = 0; gx < MW; gx++) {
      const pie = this.pieU[gx];
      for (let gy = 0; gy < Math.min(MH, pie + 3); gy++) {
        const u = gx - OX, alto = pie - gy, n = ruido2(gx / 22, gy / 9, 61), r = hash2(gx, gy, 63);
        const veta = ruido2(gx / 6 + gy / 14, gy / 30, 67);
        let col;
        if (alto < 10 + 8 * n) col = mezcla(hex('#4a4656'), hex('#3a3646'), r * 0.6);
        else if (n * 0.7 + veta * 0.5 + alto / 400 > 0.72) col = mezcla(hex('#9aa8c0'), hex('#b4c0d4'), r * 0.4);
        else col = mezcla(hex('#4e4a5e'), hex('#5c586c'), r * 0.5);
        col = mezcla(col, hex('#1e2438'), 0.35 + 0.15 * suave(0, 220, alto));
        if (u > -260) col = mezcla(col, hex('#22222e'), 0.25);
        const o = (gy * MW + gx) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    // picos de delante: cara izquierda con luz de luna, cara derecha en sombra, nieve arriba
    const picos = [[-760, 60, 110], [-640, 20, 120], [-520, -20, 110], [-700, 150, 120], [-590, 92, 110], [-470, 40, 120],
      [-560, 200, 80], [-370, 8, 100], [-280, -10, 80], [-660, 290, 70], [-430, 128, 70], [-330, 70, 60]];
    for (const [pu, pv, ab] of picos) {
      const gx0 = pu + OX, bl = [gx0 - ab, this.pieU[Math.max(0, gx0 - ab)] + 4], br = [gx0 + ab, this.pieU[Math.min(MW - 1, gx0 + ab)] + 4];
      const bm = [gx0 + ab * 0.12, this.pieU[Math.min(MW - 1, gx0)] + 4];
      const nivelNieve = (x, y) => pv + (bm[1] - pv) * (0.42 + 0.16 * ruido1(x / 9, pu) + 0.06 * Math.sin(x / 3));
      const cara = (lado) => (x, y) => {
        if (!dentro(x, y)) return null;
        const nieve = y < nivelNieve(x, y), r = hash2(x, y, pu);
        const veta = ruido2(x / 4 + y / 10, y / 14, pu + 3) > 0.62;
        if (lado) return nieve ? (veta ? hex('#b8c6da') : r > 0.9 ? hex('#eef3fa') : hex('#d8e1ec')) : (veta ? hex('#7a7688') : hex('#696577'));
        return nieve ? (veta ? hex('#8090aa') : hex('#99a8c0')) : (veta ? hex('#3e3a4c') : hex('#4a4658'));
      };
      P.relleno([[gx0, pv], bl, bm], cara(true));
      P.relleno([[gx0, pv], bm, br], cara(false));
    }
  },

  // Las casas, el faro y los pinos dejan una sombra suave hacia abajo a la derecha (la luna está arriba a la izquierda).
  sombras(P) {
    const oscurecer = (pts, f) => P.relleno(pts, (x, y) => {
      if (x < 0 || y < 0 || x >= MW || y >= MH) return null;
      const i = (y * MW + x) * 4, dd = P.d;
      dd[i] *= f; dd[i + 1] *= f; dd[i + 2] *= f * 1.05;
      return null;
    });
    for (const e of PUEBLO.edificios) {
      const [cx, cy] = desproy(e.u, e.v), L = e.lado / 2, s = 1.3 + e.alto / 40;
      const q = (dx, dy) => { const [u, v] = proy(cx + dx, cy + dy); return [u + OX, v]; };
      oscurecer([q(-L, L), q(L, L), q(L + s, L), q(L + s, -L), q(L, -L)], 0.78);
    }
  },

  // Pantalán de madera del muelle, hacia el mar (arriba a la derecha).
  pantalan(P) {
    const M = PUEBLO.muelle, [x0, y0] = desproy(PUEBLO.pantalan.u, M.v + 4), largo = PUEBLO.pantalan.largo, ancho = 0.75;
    this.muelleMadera = { x0, y0, largo, ancho };
    const esq = (dx, dy) => { const [u, v] = proy(x0 + dx, y0 + dy); return [u + OX, v]; };
    for (let i = 1; i <= 6; i++) {
      for (const s of [-1, 1]) {
        const [px, py] = esq(-largo * i / 6, s * ancho * 0.85);
        P.rect(Math.round(px) - 1, Math.round(py), Math.round(px), Math.round(py) + 7, hex('#2a1c14'));
      }
    }
    const A = esq(0, -ancho), B = esq(-largo, -ancho), Cc = esq(-largo, ancho), D = esq(0, ancho);
    P.poligono([D, Cc, [Cc[0], Cc[1] + 2], [D[0], D[1] + 2]], hex('#3e281a'));
    P.poligono([A, B, Cc, D], hex('#6a4a30'));
    for (let i = 0; i < 26; i += 2) {
      const t = -largo * i / 26, p = esq(t, -ancho), q = esq(t, ancho);
      P.linea(p[0], p[1], q[0], q[1], hex('#4e3624'));
    }
    // nieve sobre las tablas
    const r = generadorSemilla(5);
    for (let n = 0; n < 60; n++) {
      const [px, py] = esq(-r() * largo, (r() * 2 - 1) * ancho * 0.9);
      P.set(px, py, hex('#b8c4d6'));
    }
    P.linea(A[0], A[1], B[0], B[1], hex('#8a6a48'));
  },

  // ---------------------------------------------------------------- por dónde se puede andar
  // 0 bloqueado, 2 arena, 3 nieve, 4 madera, 5 empedrado o camino
  generarRejilla() {
    const RW = this.RW, RH = this.RH, R = new Uint8Array(RW * RH), S = PUEBLO.salida;
    for (let cy = 0; cy < RH; cy++) {
      const v = cy * REJ + 2;
      for (let cx = 0; cx < RW; cx++) {
        const u = cx * REJ + 2 - OX, gx = cx * REJ + 2;
        let c = 3;
        const salida = (Math.abs(v - S.v) < 30 && u > 600) || (Math.abs(v - PUEBLO.salidaBosque.v) < 26 && u > 600);
        if ((Math.abs(u) > 690 && !salida) || u > 716 || v > 776) c = 0;
        else if (v < this.pieU[gx] + 8) c = 0;
        else if (v < this.orU[gx] + 4) c = 0;
        else if (this.enPlaza(u, v) < 1 || this.enMuelle(u, v)) c = 5;
        else {
          const ca = this.calle(u, v);
          if (ca && ca[0] < 0) c = 5;
          else if (v - this.orU[gx] < 12 && u > 320) c = 2;
        }
        R[cy * RW + cx] = c;
      }
    }
    // casas: su planta (un poco más grande, para no meterse en la pared)
    for (const e of PUEBLO.edificios) {
      const [cx, cy] = desproy(e.u, e.v), L = e.lado / 2 + 0.22;
      const q = (dx, dy) => proy(cx + dx, cy + dy);
      Mundo.marcar(R, RW, RH, [q(-L, -L), q(L, -L), q(L, L), q(-L, L)], 0);
    }
    // el pantalán es de madera
    const m = this.muelleMadera;
    for (let i = 0; i <= 50; i++) {
      for (let k = -3; k <= 3; k++) {
        const [u, v] = proy(m.x0 - m.largo * i / 50, m.y0 + m.ancho * k / 4.2);
        const cx = Math.floor((u + OX) / REJ), cy = Math.floor(v / REJ);
        if (cx >= 0 && cy >= 0 && cx < RW && cy < RH) R[cy * RW + cx] = 4;
      }
    }
    this.rejilla = R;
  },
  terreno(x, y) { return Mundo.terreno.call(this, x, y); },

  // ---------------------------------------------------------------- decorado, vecinos y luces
  colocarDecorado() {
    const rng = generadorSemilla(2024), P = this;
    const ocupado = [];
    const libre = (x, y, r) => ocupado.every(([ox, oy, orr]) => Math.hypot(x - ox, y - oy) > r + orr);
    const marcar = (x, y, r) => ocupado.push([x, y, r]);
    const poner = (tipo, u, v, [cv, ax, ay], radio = 0, extra = {}) => {
      const [x, y] = desproy(u, v), o = Object.assign({ tipo, x, y, cv, ax, ay, radio }, extra);
      this.decor.push(o);
      marcar(x, y, Math.max(radio, 0.6));
      return o;
    };
    const luz = (x, y, r, color, k = 0) => this.luces.push({ x, y, r, color, k, fase: rng() * 6 });

    // casas
    for (const e of PUEBLO.edificios) {
      const [cx, cy] = desproy(e.u, e.v), casa = crearCasa(e);
      const o = { tipo: 'edificio', id: e.id, x: cx, y: cy, cv: casa.cv, ax: casa.ax, ay: casa.ay, radio: 0, brillos: casa.brillos };
      this.decor.push(o);
      marcar(cx, cy, e.lado * 0.72 + 0.6);
      for (const [dx, dy, r, color, k] of casa.luces) luz(cx + dx, cy + dy, r, color, k);
      if (casa.humo) this.humos.push({ x: cx + casa.humo[0], y: cy + casa.humo[1], z: casa.humo[2], grande: e.id === 'herreria' });
      if (e.id !== 'casa') this[e.id] = { x: cx, y: cy, lado: e.lado };
    }

    // el faro del abuelo, con el baúl en la puerta
    {
      const F = PUEBLO.faro, faro = crearFaro();
      const o = poner('faro', F.u, F.v, [faro.cv, faro.ax, faro.ay], 1.05, { brillos: faro.brillos });
      this.faro = { x: o.x, y: o.y, z: faro.z };
      luz(o.x + 0.8, o.y + 0.8, 60, '#ffcf7a', 0.5);
      const b = poner('baul', F.u + 34, F.v + 40, PropsPueblo.baul(), 0.42);
      this.baul = { x: b.x, y: b.y };
      this.casaChispa = desproy(F.u + 64, F.v + 50);
      this.inicio = (() => { const [x, y] = desproy(F.u + 26, F.v + 66); return { x, y }; })();
      this.entradas.inicio = Object.assign({ dir: [0.3, 1] }, this.inicio);
    }

    // la baliza de la plaza: siempre encendida (Calanieve está dentro de la luz del faro)
    {
      const [x, y] = desproy(PUEBLO.plaza.u, PUEBLO.plaza.v - 6);
      this.balizas.push({ x, y, encendida: true, progreso: 0, brillo: 1, nombre: 'Baliza de Calanieve', fija: true });
      this.decor.push({ tipo: 'baliza', x, y, radio: 0.42, baliza: this.balizas[0] });
      marcar(x, y, 1.6);
      this.entradas.baliza = { x: x + 1.2, y: y + 0.7, dir: [0.4, 1] };
    }

    // farolas alrededor de la plaza y por las calles
    for (const [u, v] of [[-78, 352], [158, 352], [-78, 438], [158, 438], [-36, 250], [118, 300], [380, 456], [100, 520], [-300, 470]]) {
      const o = poner('farola', u, v, PropsPueblo.farola(), 0.22, { brillos: [[0, -25, 12, '#ffd79a', 1]] });
      luz(o.x, o.y, 46, '#ffc870', 1);
    }

    // mercado del puerto: dos puestos, cajas de pescado y redes
    poner('puesto', 74, 266, PropsPueblo.puesto('#a83a2e', 'pescado'), 0.6);
    poner('puesto', 196, 268, PropsPueblo.puesto('#3a6a8a', 'tarros'), 0.6);
    poner('caja', 30, 276, Props.caja(), 0.35);
    poner('caja', 42, 284, Props.caja(), 0.35);
    poner('barril', 246, 290, Props.barril(), 0.35);
    poner('redes', 290, 280, PropsPueblo.redes(), 0.4);
    // barcas amarradas
    poner('barca', 236, 194, PropsPueblo.barca(rng, '#6a3a2a'), 0);
    poner('barca', 112, 204, PropsPueblo.barca(rng, '#2f4e6a'), 0);
    poner('barca', 396, 156, PropsPueblo.barca(rng, '#5a5a3a'), 0);

    // la herrería: yunque, leña y el fuego de la forja
    {
      const h = this.herreria, [u, v] = proy(h.x, h.y);
      const y = poner('yunque', u + 82, v + 46, PropsPueblo.yunque(), 0.35);
      this.yunque = { x: y.x, y: y.y };
      poner('lena', u - 92, v + 30, PropsPueblo.lena(), 0.5);
      poner('barril', u + 96, v + 18, Props.barril(), 0.35);
    }
    // la taberna: bancos y barriles
    {
      const h = this.taberna, [u, v] = proy(h.x, h.y);
      poner('banco', u - 70, v + 50, PropsPueblo.banco(), 0.35);
      poner('barril', u - 98, v + 30, Props.barril(), 0.35);
      poner('barril', u - 86, v + 36, Props.barril(), 0.35);
    }
    // el muñeco de nieve que hizo la abuela (con su bufanda)
    poner('munyeco', 214, 600, PropsPueblo.munyeco(), 0.35);
    poner('banco', -40, 470, PropsPueblo.banco(), 0.35);
    poner('lena', -470, 586, PropsPueblo.lena(), 0.45);

    // cartel del camino de la Costa y la salida
    {
      const S = PUEBLO.salida, cv = sprite(SPR.cartel, PAL.cartel);
      const o = poner('cartel', 606, 412, [cv, Math.floor(cv.width / 2), cv.height - 2], 0.3);
      this.carteles.push({ x: o.x, y: o.y, texto: 'La Costa' });
      const [sx, sy] = desproy(S.u, S.v), [ex, ey] = desproy(S.u - 70, S.v + 18);
      this.salidas.push({ x: sx, y: sy, r: 1.5, destino: 'costa', entrada: 'pueblo', nombre: 'La Costa' });
      this.entradas.costa = { x: ex, y: ey, dir: [-1, 0.2] };
    }
    // cartel y salida del Camino Real, con jirones de Bruma que lo tapan hasta que el faro recupera fuerza
    {
      const S = PUEBLO.salidaBosque, cv = sprite(SPR.cartel, PAL.cartel);
      const o = poner('cartel', 600, 650, [cv, Math.floor(cv.width / 2), cv.height - 2], 0.3);
      this.carteles.push({ x: o.x, y: o.y, texto: 'Bosque de Robledo' });
      const [sx, sy] = desproy(S.u, S.v), [ex, ey] = desproy(S.u - 66, S.v - 34);
      this.salidas.push({ x: sx, y: sy, r: 1.4, destino: 'bosque', entrada: 'pueblo', nombre: 'Bosque de Robledo' });
      this.entradas.bosque = { x: ex, y: ey, dir: [-1, -0.6] };
      for (let n = 0; n < 9; n++) {
        const u = S.u - 60 + rng() * 90, v = S.v - 40 + rng() * 70;
        this.jirones.push({ u, v, tex: Math.floor(rng() * 3), vel: 4, fase: rng() * 6, modo: 'mece', u0: u, v0: v, amp: 14, cierre: 'bosque' });
      }
    }

    // vecinos: cada uno junto a su sitio
    const vecino = (id, u, v) => {
      const [x, y] = desproy(u, v), n = { id, x, y, t: rng() * 3, volteado: false };
      this.npcs.push(n);
      this.decor.push({ tipo: 'npc', npc: n, x, y, radio: 0.3 });
      marcar(x, y, 0.8);
    };
    {
      const h = this.herreria, [u, v] = proy(h.x, h.y);
      vecino('herrero', u + 71, v + 42);  // detrás del yunque, con el martillo encima
    }
    {
      const h = this.taberna, [u, v] = proy(h.x, h.y);
      vecino('tabernero', u - 52, v + 50);
    }
    {
      const h = this.taller, [u, v] = proy(h.x, h.y);
      vecino('abuela', u - 46, v + 32);
    }
    vecino('tendera', 136, 280);
    {
      const m = this.muelleMadera, [u, v] = proy(m.x0 - m.largo + 0.8, m.y0);
      vecino('pescador', u, v);
    }

    // rocas nevadas al pie de la montaña y en la orilla
    for (let k = 0, n = 0; k < 26 && n < 900; n++) {
      const u = -700 + rng() * 1400, v = rng() < 0.6 ? this.pie(u) + 10 + rng() * 40 : this.orilla(u) + 6 + rng() * 14;
      const [x, y] = desproy(u, v);
      if (v > 770 || !libre(x, y, 1.2) || !this.terreno(x, y) || this.calle(u, v) && this.calle(u, v)[0] < 8 || this.enPlaza(u, v) < 1.3 || this.enMuelle(u, v)) continue;
      const s = 4 + Math.floor(rng() * 6), [cv, ax, ay] = Props.roca(s, rng, 'nieve');
      this.decor.push({ tipo: 'roca', x, y, cv, ax, ay, radio: s / 18 });
      marcar(x, y, s / 18);
      k++;
    }

    // pinos: bosquecillos al pie de la montaña, abajo y junto al camino
    const bosques = [[-560, 420, 150, 60, 14], [-660, 600, 120, 120, 12], [-320, 700, 220, 60, 12], [120, 720, 260, 50, 12],
      [560, 620, 140, 120, 12], [600, 470, 100, 40, 5], [-250, 160, 70, 30, 4], [420, 250, 60, 30, 3], [-560, 280, 60, 30, 4]];
    for (const [bu, bv, ru, rv, n] of bosques) {
      for (let k = 0, intentos = 0; k < n && intentos < n * 40; intentos++) {
        const a = rng() * 6.283, r = Math.sqrt(rng()), u = bu + Math.cos(a) * ru * r, v = bv + Math.sin(a) * rv * r;
        if (v > 790 || v < this.pie(u) + 14 || v < this.orilla(u) + 16) continue;
        const [x, y] = desproy(u, v);
        if (!libre(x, y, 0.9) || this.enPlaza(u, v) < 1.4) continue;
        const ca = this.calle(u, v);
        if (ca && ca[0] < 12) continue;
        const s = 0.85 + rng() * 0.6, [cv, ax, ay] = PropsPueblo.pino(rng, s);
        this.decor.push({ tipo: 'pino', x, y, cv, ax, ay, radio: v > 760 ? 0 : 0.32 * s });
        marcar(x, y, 0.5 * s);
        k++;
      }
    }
    for (const o of this.decor) o.clave = (o.x + o.y) * 8;
  },

  generarAgua() {
    const rng = generadorSemilla(19);
    for (let n = 0; n < 700; n++) {
      const gx = Math.floor(rng() * MW), top = this.pieU[gx] + 10, bot = this.orU[gx] - 8;
      if (bot <= top) continue;
      const gy = Math.floor(top + rng() * (bot - top));
      this.chispas.push([gx, gy, rng() * 6.28, 0.6 + rng() * 1.4]);
    }
  },
};

// ---------------------------------------------------------------- casas
// Planta cuadrada de lado L (baldosas) y tejado a dos aguas nevado. La luna ilumina la pared izquierda.
// Devuelve el lienzo con el ancla en el centro de la planta, los brillos de ventanas y forja, las luces que dejan
// en el suelo y la boca de la chimenea.
function crearCasa(o) {
  const L = o.lado, L2 = L / 2, A = o.alto, T = o.techo, V = 0.32, D = L2 + V, rx = o.cumbrera !== 'y';
  const extra = o.chimenea ? o.chimenea.alto + 8 : 6;
  const w = Math.ceil(64 * D) + 8, ay = Math.ceil(8 * D + A + T) + extra, h = ay + Math.ceil(Math.max(8 * L, 16 * D - A)) + 4;
  const ax = Math.floor(w / 2), P = new Px(w, h), rng = generadorSemilla(o.semilla || 7);
  const G = (dx, dy, z = 0) => [ax + (dx - dy) * 16, ay + (dx + dy) * 8 - z];
  const M = {
    piedra: { base: ['#6e6a74', '#7a7680', '#62606c'], junta: '#3e3a46' },
    madera: { base: ['#6a4a34', '#765440', '#5e4230'], junta: '#3a2618' },
    encalado: { base: ['#d2ccc0', '#c8c2b6', '#d8d2c6'], junta: '#a8a094', viga: '#4a3424' },
  }[o.muro];
  const sombra = (c, luz) => luz ? c : [c[0] * 0.62, c[1] * 0.64, c[2] * 0.76, 255];
  const brillos = [], luces = [];
  const huecos = { izq: [], der: [] };
  for (const v of o.ventanas || []) huecos[v.pared].push({ tipo: 'ventana', s: v.s, a: 0.24, h0: v.arriba ? A - 13 : 11, h1: v.arriba ? A - 4 : 21 });
  if (o.puerta) huecos[o.puerta.pared].push({ tipo: 'puerta', s: o.puerta.s, a: 0.34, h0: 0, h1: 17 });
  if (o.forja) huecos[o.forja.pared].push({ tipo: 'forja', s: o.forja.s, a: 0.62, h0: 0, h1: 19 });

  // textura de una pared en el punto (s a lo largo, en baldosas; z de altura, en píxeles)
  const textura = (pared, luz) => (s, z) => {
    for (const hq of huecos[pared]) {
      const ds = Math.abs(s - hq.s), px = ds * 16, ancho = hq.a * 16;
      if (px > ancho + 1 || z < hq.h0 - 1 || z > hq.h1 + 1) continue;
      const marco = px > ancho - 1 || z > hq.h1 - 1 || (hq.tipo === 'ventana' && z < hq.h0 + 1);
      if (hq.tipo === 'ventana') {
        if (z < hq.h0) return hex(o.sinNieve ? '#4a3020' : '#c8d2e0');   // nieve en el alféizar (o el alféizar de madera)
        if (marco) return hex('#3a2618');
        if (Math.abs(px) < 0.6 || Math.abs(z - (hq.h0 + hq.h1) / 2) < 0.6) return hex('#4a3020');
        if (o.oscuras) return hex(rng() > 0.8 ? '#2a2018' : '#141010');   // abandonada: sin luz dentro
        return z > (hq.h0 + hq.h1) / 2 + 2 && s < hq.s ? hex('#fff0b0') : hex(rng() > 0.85 ? '#ffe07a' : '#f2c050');
      }
      if (hq.tipo === 'puerta') {
        if (marco) return hex('#2e1e12');
        if (Math.abs(s - hq.s - 0.2) < 0.04 && Math.abs(z - 9) < 1) return hex('#e8c050');
        return Math.floor(px) % 3 === 0 ? hex('#3a2618') : hex('#5a3a24');
      }
      if (hq.tipo === 'forja') {
        const arco = z > hq.h1 - 4 * (1 - (px / ancho) * (px / ancho));
        if (arco) continue;
        if (marco || px > ancho - 2) return hex('#8a8690');
        if (z < 5) return hex(rng() > 0.5 ? '#ff9a3a' : '#ffd060');
        if (z < 8) return hex(rng() > 0.6 ? '#c84a1a' : '#5a1e10');
        return hex(z > 14 ? '#1a0e0a' : '#2e140c');
      }
    }
    if (z < 1.5 + 2 * hash2(Math.floor(s * 16), 3, o.semilla)) return sombra(hex(o.sinNieve ? '#3e5a2c' : '#c4cede'), luz);  // nieve (o hierba) al pie
    const B = M.base.map(hex), J = hex(M.junta);
    let c;
    if (o.muro === 'piedra') {
      const fila = Math.floor(z / 5), off = (fila % 2) * 0.17, k = s * 3 + off;
      c = (Math.floor(z) % 5 === 0 || k % 1 < 0.1) ? J : B[Math.floor(hash2(Math.floor(k), fila, 5) * 3)];
    } else if (o.muro === 'madera') {
      const fila = Math.floor(z / 4);
      c = Math.floor(z) % 4 === 0 ? J : B[Math.floor(hash2(fila, Math.floor(s * 1.3), 7) * 3)];
      if (s < 0.1 || s > L - 0.1) c = hex('#4a3020');
    } else {
      const V2 = hex(M.viga);
      if (z < 6) c = Math.floor(z) % 3 === 0 ? hex('#5a5662') : hex('#76727e');
      else if (z > A) c = Math.abs(s - L / 2) < 0.07 || z > A + T - 4 ? V2 : B[Math.floor(hash2(Math.floor(s * 8), Math.floor(z / 3), 9) * 3)];
      else if (s < 0.12 || s > L - 0.12 || z > A - 3 || Math.abs(z - A * 0.55) < 1.2) c = V2;
      else {
        const panel = Math.floor(s / 1), f = s - panel;
        c = Math.abs(f * (A * 0.55 - 6) - (z - 6)) < 1.1 && z < A * 0.55 ? V2 : B[Math.floor(hash2(Math.floor(s * 8), Math.floor(z / 3), 9) * 3)];
      }
    }
    return sombra(c, luz);
  };
  // pared izquierda (y = +L/2) y derecha (x = +L/2), con su hastial si la cumbrera va hacia ese lado
  const paredIzq = textura('izq', true), paredDer = textura('der', false);
  const fIzq = (x, y) => { const s = (x - ax) / 16 + L, z = ay + 8 * s - y; return paredIzq(s, z); };
  const fDer = (x, y) => { const s = (x - ax) / 16, z = ay + 8 * (L - s) - y; return paredDer(s, z); };
  // tejado nevado: t va de 0 en el alero a 1 en la cumbrera
  // tejado sin nieve (en el bosque): hileras de tablillas; si la casa está abandonada, con agujeros
  const tejasMadera = (luz, tejas) => (x, y, t, s) => {
    const fila = Math.floor(t * 10), base = hex(tejas), k = Math.floor(s * 5 + (fila & 1) * 0.5);
    if (o.roto && ruido2(s * 1.6, t * 2.4, o.semilla + 5) > 0.72 && t > 0.15 && t < 0.9) {
      return hash2(x, y, 33) > 0.8 ? hex('#4a3420') : hex('#140e0c');
    }
    if (Math.floor(t * 100) % 10 === 0) return sombra(mezcla(base, [0, 0, 0], 0.45), luz);
    const v = hash2(k, fila, 34);
    return sombra(mezcla(base, v > 0.5 ? [120, 90, 60] : [20, 14, 10], v > 0.5 ? 0.18 * (v - 0.5) * 2 : 0.25 * (0.5 - v) * 2), luz);
  };
  const nieveTejado = (luz, tejas) => o.sinNieve ? tejasMadera(luz, tejas) : (x, y, t, s) => {
    const r = hash2(x, y, 31), n = ruido2(s * 2.2, t * 3, o.semilla);
    if (n > 0.8 && t > 0.3 && t < 0.78) {
      const fila = Math.floor(t * 9);
      return sombra(Math.floor(t * 90) % 10 === 0 ? hex('#2a2024') : mezcla(hex(tejas), [0, 0, 0], fila % 2 ? 0.15 : 0), luz);
    }
    if (t < 0.06) return sombra(hex('#e6edf6'), luz);
    return sombra(r > 0.93 ? hex('#eef3fa') : mezcla(hex('#cbd5e3'), hex('#b4c0d2'), 0.4 * ruido2(x / 5, y / 3, 3)), luz);
  };
  const techoX = (luz) => { const f = nieveTejado(luz, o.tejas); return (x, y) => {
    const dy = (y - ay + A + T - (x - ax) / 2) / (16 + T / D), t = 1 - dy / D, dx = (x - ax) / 16 + dy;
    return f(x, y, t, dx); }; };
  const techoY = (luz) => { const f = nieveTejado(luz, o.tejas); return (x, y) => {
    const dx = (y - ay + A + T + (x - ax) / 2) / (16 + T / D), t = 1 - dx / D, dy = dx - (x - ax) / 16;
    return f(x, y, t, dy); }; };

  if (rx) {
    P.poligono([G(-D, 0, A + T), G(D, 0, A + T), G(D, -D, A), G(-D, -D, A)], hex(o.sinNieve ? '#3a2c22' : '#8a96ac'));
    P.relleno([G(L2, L2), G(L2, -L2), G(L2, -L2, A), G(L2, 0, A + T), G(L2, L2, A)], fDer);
    P.relleno([G(-L2, L2), G(L2, L2), G(L2, L2, A), G(-L2, L2, A)], fIzq);
  } else {
    P.poligono([G(0, -D, A + T), G(0, D, A + T), G(-D, D, A), G(-D, -D, A)], hex(o.sinNieve ? '#5a4434' : '#dfe6ef'));
    P.relleno([G(L2, L2), G(L2, -L2), G(L2, -L2, A), G(L2, L2, A)], fDer);
    P.relleno([G(-L2, L2), G(L2, L2), G(L2, L2, A), G(0, L2, A + T), G(-L2, L2, A)], fIzq);
  }
  // chimenea, detrás de la cumbrera
  let humo = null;
  if (o.chimenea) {
    const c = o.chimenea, s = 0.26, zb = A + T * 0.45, zt = A + T + c.alto - 8;
    const x0 = c.dx - s, x1 = c.dx + s, y0 = c.dy - s, y1 = c.dy + s;
    const ladrillo = (luz) => (x, y) => sombra(Math.floor(y) % 4 === 0 ? hex('#4a3a3a') : hex((x + Math.floor(y / 4)) % 6 < 3 ? '#7a5a4e' : '#6a4a40'), luz);
    P.relleno([G(x0, y1, zb), G(x1, y1, zb), G(x1, y1, zt), G(x0, y1, zt)], ladrillo(true));
    P.relleno([G(x1, y1, zb), G(x1, y0, zb), G(x1, y0, zt), G(x1, y1, zt)], ladrillo(false));
    P.poligono([G(x0, y0, zt), G(x1, y0, zt), G(x1, y1, zt), G(x0, y1, zt)], hex(o.sinNieve ? '#4a3a3a' : '#d8e1ec'));
    const m = G(c.dx, c.dy, zt);
    P.rect(Math.round(m[0]) - 2, Math.round(m[1]) - 1, Math.round(m[0]) + 2, Math.round(m[1]), hex('#1a1216'));
    humo = [c.dx, c.dy, zt + 2];
  }
  // faldón delantero del tejado, con alero, carámbanos y el canto de la cumbrera
  if (rx) {
    const E1 = G(-D, D, A), E2 = G(D, D, A);
    P.relleno([E1, E2, G(D, 0, A + T), G(-D, 0, A + T)], techoX(true));
    P.linea(E1[0], E1[1] + 1, E2[0], E2[1] + 1, hex('#2a2430'));
    P.linea(E2[0], E2[1], ...G(D, 0, A + T), hex(o.sinNieve ? '#7a6048' : '#e6edf6'));
    P.linea(E2[0] + 1, E2[1] + 1, G(D, 0, A + T)[0] + 1, G(D, 0, A + T)[1] + 1, hex('#3a3440'));
    P.linea(...G(D, 0, A + T), ...G(D, -D, A), hex(o.sinNieve ? '#4a3a2c' : '#7a869c'));
    P.linea(...G(-D, 0, A + T), ...G(D, 0, A + T), hex(o.sinNieve ? '#8a6c50' : '#f2f6fb'));
    for (let k = 0; k <= 1; k += 1 / (32 * D)) {
      if (o.sinNieve || rng() < 0.55) continue;
      const x = E1[0] + (E2[0] - E1[0]) * k, y = E1[1] + (E2[1] - E1[1]) * k + 2, l = 1 + Math.floor(rng() * 3);
      for (let q = 0; q < l; q++) P.set(x, y + q, hex(q === l - 1 ? '#ffffff' : '#c8d8ea'));
    }
  } else {
    const E1 = G(D, -D, A), E2 = G(D, D, A);
    P.relleno([E1, E2, G(0, D, A + T), G(0, -D, A + T)], techoY(false));
    P.linea(E1[0], E1[1] + 1, E2[0], E2[1] + 1, hex('#1e1a24'));
    P.linea(E2[0], E2[1], ...G(0, D, A + T), hex(o.sinNieve ? '#7a6048' : '#dfe6ef'));
    P.linea(E2[0] - 1, E2[1] + 1, G(0, D, A + T)[0] - 1, G(0, D, A + T)[1] + 1, hex('#3a3440'));
    P.linea(...G(-D, D, A), ...G(0, D, A + T), hex(o.sinNieve ? '#8a6c50' : '#f2f6fb'));
    P.linea(...G(-D, D, A), G(-D, D, A)[0], G(-D, D, A)[1] + 1, hex('#3a3440'));
    P.linea(...G(0, -D, A + T), ...G(0, D, A + T), hex(o.sinNieve ? '#6a5240' : '#c6d0de'));
    for (let k = 0; k <= 1; k += 1 / (32 * D)) {
      if (o.sinNieve || rng() < 0.55) continue;
      const x = E1[0] + (E2[0] - E1[0]) * k, y = E1[1] + (E2[1] - E1[1]) * k + 2, l = 1 + Math.floor(rng() * 3);
      for (let q = 0; q < l; q++) P.set(x, y + q, hex(q === l - 1 ? '#e8f0fa' : '#9eb0c6'));
    }
  }
  // cartel colgado de su brazo de hierro
  if (o.cartel) {
    const c = o.cartel, z = A - 8;
    const [bx, by] = c.pared === 'izq' ? [ax + (c.s - L) * 16, ay + 8 * c.s - z] : [ax + c.s * 16, ay + 8 * (L - c.s) - z];
    const dir = c.pared === 'izq' ? -1 : 1, ex = bx + dir * 7, ey = by + 3;
    P.linea(bx, by, ex, ey, hex('#2a2430'));
    P.set(ex, ey + 1, hex('#2a2430'));
    const sx = Math.round(ex - 6), sy = Math.round(ey + 2);
    P.rect(sx, sy, sx + 12, sy + 8, hex('#5a3a22'));
    P.rect(sx + 1, sy + 1, sx + 11, sy + 7, hex('#8a5a32'));
    P.linea(sx, sy, sx + 12, sy, hex('#c8d2e0'));
    const ic = ICONOS_CARTEL[c.icono];
    ic.forEach((fila, j) => { for (let i = 0; i < fila.length; i++) if (fila[i] !== '.') P.set(sx + 2 + i, sy + 2 + j, hex(ICONOS_CARTEL.pal[fila[i]])); });
  }
  // brillos de ventanas, puerta y forja; y las luces que dejan en el suelo
  for (const pared of ['izq', 'der']) {
    for (const hq of huecos[pared]) {
      if (hq.tipo === 'puerta' || (o.oscuras && hq.tipo === 'ventana')) continue;
      const z = (hq.h0 + hq.h1) / 2, [sx, sy] = pared === 'izq' ? [(hq.s - L) * 16, 8 * hq.s - z] : [hq.s * 16, 8 * (L - hq.s) - z];
      const forja = hq.tipo === 'forja';
      brillos.push([sx, sy, forja ? 22 : 9, forja ? '#ff8a3a' : '#ffd070', forja ? 3 : 0.4]);
      if (hq.h0 > 15) continue;
      const [lx, ly] = pared === 'izq' ? [-L2 + hq.s, L2 + 0.7] : [L2 + 0.7, L2 - hq.s];
      luces.push([lx, ly, forja ? 54 : 26, forja ? '#ff8a3a' : '#ffc870', forja ? 3 : 0.4]);
    }
  }
  return { cv: P.lienzo(), ax, ay, brillos, luces, humo };
}

// Iconos de los carteles de las tiendas (9×5).
const ICONOS_CARTEL = {
  pal: { k: '#1a1216', m: '#c8ccd4', y: '#e8c050', w: '#f2ece0', r: '#c23b2c', b: '#5f9bff', s: '#9aa2ae' },
  yunque: ['kkkkkkk..', '.kkkkkkkk', '...kkk...', '..kkkkk..', '.........'],
  jarra: ['.wwwww...', '.yyyyykk.', '.yyyyy.k.', '.yyyyykk.', '.yyyyy...'],
  hilo: ['.kkkkk...', '..rrr....', '..rrr.s..', '..rrr..s.', '.kkkkk..s'],
  pez: ['....bb...', 'b.bbbbb..', 'bbbbbbkb.', 'b.bbbbb..', '....bb...'],
};

// El faro del abuelo: torre blanca con dos franjas rojas, la galería de hierro y la linterna encendida.
function crearFaro() {
  const zTorre = 124, w = 56, h = zTorre + 62, P = new Px(w, h), ax = 28, ay = h - 12;
  const c = (hx) => hex(hx);
  // basamento de piedra
  for (let y = -6; y <= 10; y++) {
    for (let x = -24; x <= 24; x++) {
      const e = (x / 24) * (x / 24) + ((y - 2) / 10) * ((y - 2) / 10);
      if (e > 1) continue;
      const lado = x < -6 ? 1 : x > 8 ? 0.62 : 0.82, r = hash2(x, y, 9);
      P.set(ax + x, ay + y, mezcla(c('#6c6874'), c('#3a3646'), 1 - lado + r * 0.1));
    }
  }
  for (let x = -24; x <= 24; x++) {
    const yb = 2 - 10 * Math.sqrt(Math.max(0, 1 - (x / 24) * (x / 24)));
    if ((x + 24) % 6 === 0) P.set(ax + x, ay + yb + 4, c('#2e2a36'));
    P.set(ax + x, ay + yb, c('#b8c4d6'));
  }
  // la torre, más estrecha arriba, con luz a la izquierda
  for (let z = 0; z < zTorre; z++) {
    const r = 14 - 5 * z / zTorre, y = ay - z;
    for (let x = Math.floor(-r); x <= Math.ceil(r); x++) {
      const k = x / r;
      if (Math.abs(k) > 1) continue;
      const banda = (z > 36 && z < 50) || (z > 80 && z < 94);
      const luz = 0.55 + 0.45 * Math.max(0, Math.min(1, 0.65 - k * 0.8));
      let col = banda ? c('#b0342a') : c('#e8e4dc');
      if (z < 4) col = c('#c8d2e0');
      col = [col[0] * luz, col[1] * luz, col[2] * (luz * 0.9 + 0.1), 255];
      P.set(ax + x, y, col);
    }
  }
  // puerta, ventanucos y la galería
  P.rect(ax - 4, ay - 16, ax + 2, ay - 1, c('#3a2618'));
  P.rect(ax - 3, ay - 15, ax + 1, ay - 1, c('#5a3a24'));
  P.set(ax + 0, ay - 8, c('#e8c050'));
  for (const z of [62, 106]) { P.rect(ax - 2, ay - z - 4, ax, ay - z, c('#2a2430')); P.set(ax - 2, ay - z - 4, c('#ffd070')); }
  const zg = ay - zTorre;
  for (let x = -15; x <= 15; x++) {
    const dy = 4 * Math.sqrt(Math.max(0, 1 - (x / 15) * (x / 15)));
    for (let y = -Math.floor(dy); y <= Math.ceil(dy); y++) P.set(ax + x, zg + y, c(y > dy - 2 ? '#2a2430' : '#4a4656'));
  }
  // linterna: cristal encendido con barrotes y cúpula roja
  for (let z = 1; z <= 13; z++) {
    for (let x = -7; x <= 7; x++) {
      const barra = (x + 7) % 4 === 0 || z === 1 || z === 13;
      P.set(ax + x, zg - z, barra ? c('#2a2430') : c(z > 9 && x < 0 ? '#fff6d2' : '#ffe07a'));
    }
  }
  for (let z = 0; z <= 9; z++) {
    const r = 9 * Math.sqrt(Math.max(0, 1 - (z / 9) * (z / 9)));
    for (let x = Math.floor(-r); x <= Math.ceil(r); x++) P.set(ax + x, zg - 14 - z, c(x < -2 ? '#c84a3a' : x > 3 ? '#6a2420' : '#a8382c'));
  }
  P.set(ax, zg - 24, c('#e8c050')); P.set(ax, zg - 25, c('#e8c050'));
  // barandilla de la galería
  for (let x = -15; x <= 15; x += 3) P.linea(ax + x, zg - 1, ax + x, zg - 5, c('#2a2430'));
  P.linea(ax - 15, zg - 5, ax + 15, zg - 5, c('#2a2430'));
  P.contorno(c('#1a1420'));
  return { cv: P.lienzo(), ax, ay, z: zTorre + 7, brillos: [[0, -zTorre - 7, 34, '#ffe07a', 0.6], [-1, -8, 8, '#ffc870', 0.4]] };
}

// ---------------------------------------------------------------- piezas del pueblo
const PropsPueblo = {
  // Pino nevado: pisos de ramas oscuras con nieve en el borde de cada uno.
  pino(rng, s = 1) {
    const H = Math.round(30 * s + rng() * 6), W = Math.round(H * 0.66), P = new Px(W + 4, H + 6);
    const cx = Math.floor((W + 4) / 2), base = H + 3;
    P.rect(cx - 1, base - 6, cx + 1, base, hex('#3a2618'));
    P.set(cx - 1, base - 6, hex('#5a3a22'));
    const pisos = 4;
    for (let k = 0; k < pisos; k++) {
      const yb = base - 5 - k * (H - 8) / pisos, alto = (H - 6) / pisos * 1.55, ancho = (W / 2) * (1 - k * 0.19) + 1;
      P.relleno([[cx - ancho, yb], [cx + ancho, yb], [cx + 0.5, yb - alto]], (x, y) => {
        const lado = (x - cx) / ancho, abajo = (y - (yb - alto)) / alto, r = hash2(x, y, 41 + k);
        if (abajo > 0.8 && r > 0.25) return hex(lado < 0.25 ? '#d8e2ee' : '#9aa8c0');
        if (abajo < 0.25 && lado < 0 && r > 0.5) return hex('#c8d4e4');
        return hex(lado < -0.3 ? '#2f5040' : lado < 0.3 ? '#24443a' : '#1a3430');
      });
    }
    P.contorno(hex('#141a20'));
    return [P.lienzo(), cx, base];
  },
  farola() {
    const P = new Px(11, 32), c = hex;
    P.rect(4, 10, 5, 29, c('#2e3038'));
    P.set(4, 10, c('#5a5f6b'));
    P.rect(3, 28, 6, 30, c('#3e424c'));
    P.rect(2, 2, 7, 8, c('#2e3038'));
    P.rect(3, 3, 6, 7, c('#ffe07a'));
    P.set(3, 3, c('#fff6d2')); P.set(4, 3, c('#fff6d2'));
    P.rect(1, 1, 8, 1, c('#d8e1ec'));
    P.set(4, 0, c('#2e3038')); P.set(5, 0, c('#2e3038'));
    P.contorno(hex('#141018'));
    return [P.lienzo(), 5, 30];
  },
  // El baúl del abuelo: madera con flejes de hierro y nieve en la tapa.
  baul() {
    const P = new Px(20, 16), c = hex;
    P.poligono([[1, 6], [10, 10.5], [10, 15], [1, 10.5]], c('#6a4428'));
    P.poligono([[10, 10.5], [19, 6], [19, 10.5], [10, 15]], c('#4a2e1a'));
    P.poligono([[1, 6], [10, 1.5], [19, 6], [10, 10.5]], c('#8a5a34'));
    P.poligono([[3, 5.5], [10, 2.2], [17, 5.5], [10, 9]], c('#c8d4e4'));
    P.linea(4, 7, 4, 12, c('#5a5f6b')); P.linea(16, 7, 16, 12, c('#3e424c'));
    P.rect(9, 11, 10, 13, c('#e8c050'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 10, 13];
  },
  puesto(toldo, genero) {
    const P = new Px(36, 34), c = hex, T = c(toldo), B = c('#e8dcc4');
    P.linea(5, 12, 5, 31, c('#3a2618')); P.linea(30, 12, 30, 27, c('#3a2618'));
    P.poligono([[3, 22], [18, 29], [33, 22], [18, 15]], c('#7a5232'));
    P.poligono([[3, 22], [18, 29], [18, 32], [3, 25]], c('#5a3a22'));
    P.poligono([[18, 29], [33, 22], [33, 25], [18, 32]], c('#46301c'));
    if (genero === 'pescado') {
      for (const [x, y] of [[10, 21], [15, 23], [20, 21], [24, 23], [14, 19]]) { P.rect(x, y, x + 3, y, c('#b8c4d4')); P.set(x + 4, y, c('#8a96a8')); P.set(x, y, c('#1a1420')); }
    } else {
      for (const [x, y] of [[9, 19], [14, 21], [19, 19], [24, 21]]) { P.rect(x, y, x + 2, y + 3, c('#7a4a8a')); P.rect(x, y, x + 2, y, c('#e8dcc4')); }
    }
    // toldo a rayas, con nieve encima
    P.relleno([[1, 10], [18, 2], [35, 10], [18, 16]], (x, y) => Math.floor((x - y * 0.5 + 40) / 4) % 2 ? T : B);
    P.linea(1, 10, 18, 2, c('#e6edf6')); P.linea(18, 2, 35, 10, c('#e6edf6'));
    for (let x = 2; x < 35; x += 3) P.set(x, 10 + (x < 18 ? (x - 1) * 6 / 17 : (35 - x) * 6 / 17), x % 2 ? T : B);
    P.contorno(c('#1a1216'));
    return [P.lienzo(), 18, 30];
  },
  munyeco() {
    const P = new Px(16, 24), c = hex;
    P.elipse(8, 18, 6, 5, c('#d8e2ee')); P.elipse(8, 9.5, 4.5, 4, c('#e6edf6'));
    P.elipse(6.5, 8.5, 1.2, 1.2, c('#f8fbff'));
    P.set(6, 9, c('#1a1420')); P.set(9, 9, c('#1a1420')); P.set(10, 11, c('#ff8a3a')); P.set(11, 11, c('#e07a2a'));
    P.rect(4, 13, 12, 14, c('#c23b2c')); P.rect(10, 15, 11, 17, c('#c23b2c'));
    P.set(8, 17, c('#1a1420')); P.set(8, 20, c('#1a1420'));
    P.linea(2, 14, 0, 11, c('#5a3a22')); P.linea(14, 14, 15, 11, c('#5a3a22'));
    P.rect(5, 3, 11, 5, c('#2a2430')); P.rect(4, 5, 12, 5, c('#2a2430'));
    P.contorno(c('#3a4458'));
    return [P.lienzo(), 8, 22];
  },
  yunque() {
    const P = new Px(18, 15), c = hex;
    P.rect(5, 8, 12, 13, c('#5a3a22')); P.rect(5, 8, 7, 13, c('#7a5232'));
    P.rect(3, 3, 15, 5, c('#3e424c')); P.rect(0, 3, 3, 4, c('#3e424c')); P.rect(6, 6, 12, 7, c('#2e3038'));
    P.linea(3, 3, 15, 3, c('#8d939f'));
    P.contorno(c('#141018'));
    return [P.lienzo(), 9, 13];
  },
  lena() {
    const P = new Px(22, 14), c = hex;
    for (const [x, y] of [[3, 10], [8, 10], [13, 10], [18, 10], [5.5, 6], [10.5, 6], [15.5, 6], [8, 2.5], [13, 2.5]]) {
      P.elipse(x, y, 2.6, 2.4, c('#6a4428')); P.elipse(x, y, 1.4, 1.3, c('#b08a5a')); P.set(x, y, c('#8a6a44'));
    }
    P.linea(6, 1, 15, 1, c('#d8e1ec'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 11, 12];
  },
  redes() {
    const P = new Px(26, 26), c = hex;
    P.linea(2, 4, 2, 24, c('#3a2618')); P.linea(23, 4, 23, 24, c('#3a2618'));
    P.linea(1, 4, 24, 4, c('#5a3a22'));
    for (let y = 5; y < 20; y++) for (let x = 3; x < 23; x++) if ((x + y) % 3 === 0 || (x - y + 30) % 3 === 0) P.set(x, y + Math.round(Math.sin(x / 4) * 1.5), c('#8a9a8a'));
    P.set(10, 12, c('#e8c050')); P.set(16, 15, c('#e8c050'));
    P.contorno(c('#1a1216'));
    return [P.lienzo(), 13, 24];
  },
  barca(rng, color) {
    const P = new Px(42, 40), c = hex, x = 20, y = 32;
    P.poligono([[x - 17, y - 2], [x + 17, y - 2], [x + 12, y + 4], [x - 13, y + 4]], c(color));
    P.linea(x - 17, y - 2, x + 17, y - 2, c('#e8dcc4'));
    P.poligono([[x - 13, y - 1], [x + 13, y - 1], [x + 10, y + 1], [x - 10, y + 1]], c('#3a2618'));
    P.linea(x - 14, y + 2, x + 13, y + 2, mezcla(c(color), [0, 0, 0], 0.35));
    P.linea(x + 1, y - 3, x + 1, y - 27, c('#5a3a22'));
    P.poligono([[x + 2, y - 26], [x + 2, y - 7], [x + 13, y - 8]], c('#d8cfb8'));
    P.linea(x + 2, y - 26, x + 13, y - 8, c('#a89a80'));
    P.contorno(c('#1a1216'));
    for (let k = -18; k <= 18; k += 2) if (rng() > 0.3) P.set(x + k, y + 6, c('#7ab0c8'));
    return [P.lienzo(), x, y + 4];
  },
  banco() {
    const P = new Px(20, 12), c = hex;
    P.poligono([[1, 6], [9, 2], [19, 7], [11, 11]], c('#8a5a34'));
    P.linea(1, 6, 9, 2, c('#d8e1ec'));
    P.linea(3, 7, 3, 10, c('#3a2618')); P.linea(17, 8, 17, 11, c('#3a2618')); P.linea(10, 10, 10, 11, c('#3a2618'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 10, 10];
  },
};
