'use strict';
/* El Bosque de Robledo (fase 3a): un robledal viejo que cruza el Camino Real, de Calanieve a las puertas de Robledo.
   Junto al camino acechan los lobos de sombra; al norte, los bandidos ocupan el aserradero abandonado, junto al
   arroyo; al sur, las arañas gigantes tejen sus telas en las ruinas, donde vive Doña Ochopatas; y al este, en el
   cementerio viejo, la Bruma es más espesa. El camino cruza el arroyo por un puente de piedra.
   Se genera píxel a píxel, como la Costa: el suelo, la espesura y el arroyo se pintan en una imagen, y los árboles,
   las casas y las ruinas son piezas de decorado que se ordenan con los personajes. */

// Dónde está cada cosa, en píxeles del suelo (u, v). El Camino Real entra por abajo a la izquierda (desde Calanieve) y
// acaba a la derecha, en la empalizada de Robledo.
const BOSQUE = {
  camino: [[-944, 842], [-820, 796], [-660, 748], [-500, 704], [-350, 656], [-210, 604], [-80, 562], [40, 534], [180, 510],
    [340, 490], [500, 478], [660, 472], [800, 466], [884, 463]],
  // sendas de tierra: al aserradero (norte), a las ruinas (sur) y al cementerio (norte, ya en la Bruma)
  sendas: [
    [[-262, 624], [-254, 530], [-226, 446], [-178, 372], [-120, 352]],
    [[300, 492], [296, 570], [278, 636], [262, 690]],
    [[606, 474], [620, 410], [640, 364]],
  ],
  aserradero: { du: -118, v: 300 },   // su u: a esa distancia del arroyo (la noria va en el agua)
  ruinas: { u: 262, v: 792 },
  cementerio: { u: 672, v: 296 },
  campamento: { u: -430, v: 752 },
  puerta: { u: 900, v: 463 },
  limiteBruma: 380,
  // nidos: u, v (o 'asr' y su sitio respecto al aserradero), tipo, niveles y cuántos salen
  nidos: [
    [-700, 640, 'lobo', [10, 10], [3, 4]], [-610, 852, 'lobo', [10, 10], [3, 4]], [-500, 572, 'lobo', [10, 11], [3, 4]],
    [-312, 540, 'bandido', [10, 11], [2, 3]], [-410, 430, 'lobo', [11, 11], [3, 4]],
    ['asr', -96, 34, 'bandido', [11, 12], [3, 3]], ['asr', -10, -84, 'bandido', [11, 12], [2, 3]], ['asr', -160, -40, 'bandido', [12, 12], [3, 3]],
    [178, 700, 'arana', [12, 12], [3, 4]], [400, 770, 'arana', [12, 13], [3, 4]], [170, 884, 'arana', [12, 13], [3, 4]],
    [470, 626, 'lobo', [12, 13], [3, 4]],
    [534, 336, 'lobo', [13, 13], [3, 4]], [770, 232, 'arana', [13, 14], [3, 4]], [806, 380, 'lobo', [13, 14], [3, 4]],
    [744, 584, 'bandido', [14, 14], [2, 3]],
  ],
};

// Distancia de un punto (u, v) a una línea quebrada, medida como en el mundo (v cuenta el doble): unos 22 por baldosa.
function distCamino(pts, u, v) {
  let md = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const dx = bx - ax, dy = (by - ay) * 2, px = u - ax, py = (v - ay) * 2;
    const k = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(px - dx * k, py - dy * k);
    if (d < md) md = d;
  }
  return md;
}

const COLB = {
  espesura: [hex('#131e14'), hex('#18261a'), hex('#1e2e1e')],
  hoja: [hex('#26381f'), hex('#2e4626'), hex('#3a5630')],
  hierba: [hex('#34502a'), hex('#3e5e2e'), hex('#4a6c34')],
  hojarasca: [hex('#4a3c28'), hex('#58472e'), hex('#6a5636')],
  musgo: hex('#4a6a30'), sol: hex('#6e8c44'),
  piedra: [hex('#6a665c'), hex('#7a7668'), hex('#5c584f')], junta: hex('#36332c'),
  tierra: [hex('#6a5232'), hex('#7a5e3c'), hex('#5a442a')],
  agua: hex('#14303a'), aguaM: hex('#1e4248'), aguaC: hex('#2e5a5a'), espuma: hex('#8ab4b0'), barro: hex('#3a3022'),
  tablas: [hex('#6a4a2e'), hex('#7a5636'), hex('#5a3e26')],
};

Mapas.registrar('bosque', () => {
  MW = 2000; MH = 1000; OX = 1000;
  const m = Object.assign({
    nombre: 'Bosque de Robledo', lema: 'Lobos, bandidos y arañas · niveles 10 a 14', MW, MH, OX, RW: MW / REJ, RH: MH / REJ,
    seguro: false, bruma: true, arriba: true, orillaU: new Float32Array(MW).fill(-1), arroyoV: new Float32Array(MH),
    decor: [], balizas: [], nidos: [], chispas: [], jirones: [], npcs: [], luces: [], humos: [], salidas: [], entradas: {}, carteles: [],
    limiteBruma: BOSQUE.limiteBruma, limiteBrumaObjetivo: BOSQUE.limiteBruma, faro: null,
    colorPolvo: ['#58472e', '#6a5636', '#3e5e2e'], ambiente: 'bosque',
  }, GenBosque);
  m.generar();
  return m;
});

const GenBosque = {
  arroyoCalc(v) { return 30 + 0.1 * v + 40 * Math.sin(v / 130 + 0.5) + 14 * Math.sin(v / 51 + 2) + 8 * (ruido1(v / 30, 61) - 0.5); },
  arroyo(v) { return this.arroyoV[Math.max(0, Math.min(MH - 1, Math.round(v)))]; },
  // Dónde se puede andar: el camino y sus orillas, las sendas, los claros y algún calvero al azar. Más de 0: abierto.
  abiertoCalc(u, v) {
    const B = BOSQUE;
    let o = (68 - distCamino(B.camino, u, v)) / 32;
    for (const s of B.sendas) o = Math.max(o, (44 - distCamino(s, u, v)) / 22);
    for (const s of this.veredas) if (u > s.u0 && u < s.u1 && v > s.v0 && v < s.v1) o = Math.max(o, (34 - distCamino(s, u, v)) / 16);
    for (const [cu, cv, ru, rv] of this.claros) {
      const du = (u - cu) / ru, dv = (v - cv) / rv;
      if (du > 1.4 || du < -1.4 || dv > 1.4 || dv < -1.4) continue;
      o = Math.max(o, (1 - Math.hypot(du, dv)) * 2.4);
    }
    const n = ruido2(u / 120, v / 60, 501) + 0.5 * ruido2(u / 40, v / 20, 502) - 1.1;
    o = Math.max(o, n * 3);
    o += (ruido2(u / 16, v / 8, 503) - 0.5) * 0.45;
    // detrás de la empalizada de Robledo ya no se pasa
    const [wx, wy] = desproy(u, v);
    if (wx > this.muro.x - 6 && wy < this.muro.y + 0.35) o = Math.min(o, (wy - this.muro.y - 0.35) * 1.5);
    return Math.min(o, Math.min(944 - Math.abs(u), v - 112, 926 - v) / 26);
  },

  generar() {
    for (let gy = 0; gy < MH; gy++) this.arroyoV[gy] = this.arroyoCalc(gy);
    const B = BOSQUE, a = B.aserradero;
    a.u = this.arroyo(a.v) + a.du;
    // la empalizada corre a lo largo de x por la puerta (de arriba a la izquierda a abajo a la derecha)
    const [mx, my] = desproy(B.puerta.u, B.puerta.v);
    this.muro = { x: mx, y: my };
    this.claros = [
      [-860, 808, 170, 80], [B.campamento.u, B.campamento.v, 110, 56], [a.u - 40, a.v + 30, 210, 100], [B.ruinas.u, B.ruinas.v, 220, 112],
      [B.cementerio.u, B.cementerio.v, 220, 110], [820, 486, 120, 62],
      [-640, 520, 110, 55], [-120, 770, 150, 70], [500, 690, 120, 60], [-560, 410, 100, 50], [400, 340, 100, 50], [820, 680, 110, 55],
    ];
    for (const n of B.nidos) {
      const [u, v] = n[0] === 'asr' ? [a.u + n[1], a.v + n[2]] : n;
      this.claros.push([u, v, 96, 50]);
    }
    this.trazarVeredas();
    this.campos();
    this.generarSuelo();
    this.generarRejilla();
    this.colocarDecorado();
    this.generarAgua();
    this.generarBruma();
    this.minimapa = crearLienzo(100, 50);
    const mm = this.minimapa.getContext('2d');
    mm.imageSmoothingEnabled = true;
    mm.drawImage(this.suelo, 0, 0, MW, MH, 0, 0, 100, 50);
  },
  // Partida nueva: solo la baliza del Camino Real está encendida y la Bruma cubre el cementerio y la puerta de Robledo.
  reiniciar() {
    this.balizas.forEach((b, i) => { b.encendida = i === 0; b.progreso = 0; b.brillo = i === 0 ? 1 : 0; });
    this.limiteBruma = this.limiteBrumaObjetivo = BOSQUE.limiteBruma;
  },

  // Cada claro, unido al camino o a una senda por una vereda (del lado del arroyo en que está): así no queda ningún
  // nido ni calvero encerrado en la espesura.
  trazarVeredas() {
    const B = BOSQUE, rng = generadorSemilla(515), red = [];
    for (const L of [B.camino, ...B.sendas]) {
      for (let i = 1; i < L.length; i++) {
        const [ax, ay] = L[i - 1], [bx, by] = L[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 8);
        for (let k = 0; k <= n; k++) { const u = ax + (bx - ax) * k / n, v = ay + (by - ay) * k / n; red.push([u, v, Math.sign(u - this.arroyo(v))]); }
      }
    }
    this.veredas = [];
    for (const [cu, cv] of this.claros) {
      const lado = Math.sign(cu - this.arroyo(cv));
      let mejor = null, md = Infinity;
      for (const [u, v, l] of red) {
        if (l !== lado) continue;
        const d = Math.hypot(u - cu, (v - cv) * 2);
        if (d < md) { md = d; mejor = [u, v]; }
      }
      if (!mejor || md < 70) continue;
      const mu = (cu + mejor[0]) / 2 + (rng() - 0.5) * 40, mv = (cv + mejor[1]) / 2 + (rng() - 0.5) * 20;
      const ver = [[cu, cv], [mu, mv], mejor], us = ver.map(q => q[0]), vs = ver.map(q => q[1]);
      // su caja, para no medir distancias a las veredas que quedan lejos
      Object.assign(ver, { u0: Math.min(...us) - 40, u1: Math.max(...us) + 40, v0: Math.min(...vs) - 20, v1: Math.max(...vs) + 20 });
      this.veredas.push(ver);
    }
  },

  // ---------------------------------------------------------------- campos (en la rejilla de 4 × 4 píxeles)
  campos() {
    const RW = this.RW, RH = this.RH, B = BOSQUE;
    this.abiertoR = new Float32Array(RW * RH);
    this.caminoR = new Float32Array(RW * RH);
    this.sendaR = new Float32Array(RW * RH);
    this.veredaR = new Float32Array(RW * RH);
    for (let cy = 0; cy < RH; cy++) {
      const v = cy * REJ + 2;
      for (let cx = 0; cx < RW; cx++) {
        const u = cx * REJ + 2 - OX, k = cy * RW + cx;
        this.abiertoR[k] = this.abiertoCalc(u, v);
        this.caminoR[k] = distCamino(B.camino, u, v);
        let ds = Infinity;
        for (const s of B.sendas) ds = Math.min(ds, distCamino(s, u, v));
        this.sendaR[k] = ds;
        let dv = Infinity;
        for (const s of this.veredas) if (u > s.u0 && u < s.u1 && v > s.v0 && v < s.v1) dv = Math.min(dv, distCamino(s, u, v));
        this.veredaR[k] = dv;
      }
    }
  },
  // Un campo de la rejilla en un píxel del suelo, interpolado.
  muestra(F, gx, gy) {
    const RW = this.RW, RH = this.RH;
    let fx = (gx - 2) / REJ, fy = (gy - 2) / REJ;
    fx = Math.max(0, Math.min(RW - 1.001, fx)); fy = Math.max(0, Math.min(RH - 1.001, fy));
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, k = j * RW + i;
    const a = F[k] + (F[k + 1] - F[k]) * tx, b = F[k + RW] + (F[k + RW + 1] - F[k + RW]) * tx;
    return a + (b - a) * ty;
  },
  abierto(u, v) { return this.muestra(this.abiertoR, u + OX, v); },
  // El puente de piedra: donde el camino cruza el arroyo.
  enPuente(u, v, dc) { return dc < 30 && Math.abs(u - this.arroyo(v)) < 40; },

  // ---------------------------------------------------------------- suelo
  generarSuelo() {
    const QW = MW / 4 + 2;
    const [N1, N2, N3, N4] = camposRuido(MW, MH, [601, 602, 603, 604], (gx, gy, s) => {
      if (s === 601) return ruido2(gx / 7, gy / 4, s) * 0.6 + ruido2(gx / 18, gy / 9, s + 10) * 0.4;
      if (s === 602) return ruido2(gx / 40, gy / 20, s);
      if (s === 603) return ruido2(gx / 60, gy / 30, s) * 0.7 + ruido2(gx / 12, gy / 6, s + 10) * 0.3;
      return ruido2(gx / 24, gy / 12, s);
    });
    const P = new Px(MW, MH), d = P.d, C = COLB;
    const lerp = (F, k0, k1, fx, fy) => { const a = F[k0] + (F[k0 + 1] - F[k0]) * fx, c = F[k1] + (F[k1 + 1] - F[k1]) * fx; return a + (c - a) * fy; };
    for (let gy = 0; gy < MH; gy++) {
      const j = gy >> 2, fy = (gy & 3) / 4, ua = this.arroyoV[gy];
      for (let gx = 0; gx < MW; gx++) {
        const i = gx >> 2, fx = (gx & 3) / 4, k0 = j * QW + i, k1 = k0 + QW;
        const n1 = lerp(N1, k0, k1, fx, fy), n2 = lerp(N2, k0, k1, fx, fy), n3 = lerp(N3, k0, k1, fx, fy), n4 = lerp(N4, k0, k1, fx, fy);
        const u = gx - OX, rnd = hash2(gx, gy, 607);
        const O = this.muestra(this.abiertoR, gx, gy), dc = this.muestra(this.caminoR, gx, gy), ds = this.muestra(this.sendaR, gx, gy);
        const da = Math.abs(u - ua), ancho = 12 + 3 * n4;
        let col;
        if (da < ancho + 7 && !this.enPuente(u, gy, dc)) {
          // el arroyo: más oscuro en el centro, con corrientes claras y la orilla de barro
          if (da < ancho) {
            const p = da / ancho, fase = (gy + 6 * n1 + (u - ua) * 0.3) % 9;
            col = p < 0.45 ? C.agua : p < 0.8 ? C.aguaM : C.aguaC;
            if (fase < 1 && n2 > 0.4 && p < 0.85) col = C.aguaC;
            if (p > 0.9 && rnd > 0.5) col = C.espuma;
          } else col = rnd > 0.85 ? C.piedra[1] : rnd > 0.7 ? C.hojarasca[0] : C.barro;
        } else if (O < 0) {
          // la espesura: matorral cerrado, con matas de hojas más claras; en el borde, más oscura
          const h = n1 * 0.75 + n3 * 0.25 + (rnd - 0.5) * 0.1;
          col = h > 0.68 ? C.hoja[2] : h > 0.58 ? C.hoja[1] : h > 0.47 ? C.hoja[0] : h > 0.34 ? C.espesura[2] : C.espesura[1];
          if (O > -0.12) col = O > -0.05 ? C.espesura[0] : mezcla(col, C.espesura[0], 0.5);
        } else {
          // el suelo del bosque: hierba en los claros, hojarasca bajo los árboles y manchas de sol
          const sombra = Math.min(1, O / 0.9), h2 = n3 + 0.1 * (rnd - 0.5);
          const hierba = h2 > 0.58 ? C.hierba[2] : h2 < 0.42 ? C.hierba[0] : C.hierba[1];
          const hoja = h2 > 0.58 ? C.hojarasca[2] : h2 < 0.42 ? C.hojarasca[0] : C.hojarasca[1];
          const t = Math.max(0, Math.min(1, (sombra - 0.25 + (n2 - 0.5) * 0.9) * 1.6));
          col = mezcla(hoja, hierba, t);
          if (n4 > 0.66 && t > 0.3) col = mezcla(col, C.sol, Math.min(0.6, (n4 - 0.66) * 4));
          else if (rnd > 0.985 && t > 0.5) col = C.musgo;
          if (O < 0.08) col = mezcla(col, C.espesura[0], 0.45);
          // las veredas que abren los animales: hierba pisada y algo de tierra
          const dvr = this.muestra(this.veredaR, gx, gy);
          if (dvr < 9 + 3 * n4) col = mezcla(col, C.tierra[2], dvr < 5 ? 0.45 : 0.25);
          // las sendas de tierra
          const as = 14 + 4 * (n1 - 0.5);
          if (ds < as + 3) {
            const tc = C.tierra[n1 > 0.58 ? 1 : n1 < 0.42 ? 2 : 0];
            col = ds < as ? (rnd > 0.97 ? C.piedra[0] : tc) : mezcla(col, tc, 0.5);
          }
          // el Camino Real: adoquines viejos con hierba entre las juntas y las rodadas de los carros
          const ac = 25 + 6 * (n1 - 0.5);
          if (dc < ac + 5) {
            const fila = Math.floor(gy / 4), off = (fila & 1) * 3, colu = Math.floor((gx + off) / 6);
            const junta = (gy & 3) === 0 || (gx + off) % 6 === 0, pi = hash2(colu, fila, 609);
            let p = C.piedra[pi > 0.66 ? 1 : pi > 0.33 ? 0 : 2];
            if (Math.abs(dc - 9) < 1.6) p = mezcla(p, C.junta, 0.3);
            if (junta) p = n2 > 0.55 && dc > 12 ? C.hierba[0] : C.junta;
            if (dc < ac) col = (n3 > 0.68 && pi > 0.5) || (dc > ac - 4 && rnd > 0.75) ? (rnd > 0.5 ? C.hierba[1] : C.tierra[2]) : p;
            else if (pi > 0.8 && !junta) col = p;
          }
        }
        const o = (gy * MW + gx) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    this.puente(P);
    this.estampar(P);
    this.suelo = P.lienzo();
  },

  // El puente de piedra sobre el arroyo: tablero de losas y un pretil bajo a cada lado.
  puente(P) {
    const B = BOSQUE;
    // dónde cruza el camino el arroyo
    let mejor = null, md = Infinity;
    for (let v = 480; v < 600; v++) {
      const u = this.arroyo(v), d = distCamino(B.camino, u, v);
      if (d < md) { md = d; mejor = [u, v]; }
    }
    this.cruce = { u: mejor[0], v: mejor[1] };
    const [cu, cv] = mejor;
    for (let gy = Math.round(cv - 30); gy <= cv + 30; gy++) {
      for (let gx = Math.round(cu - 44 + OX); gx <= cu + 44 + OX; gx++) {
        const u = gx - OX, dc = distCamino(B.camino, u, gy), du = Math.abs(u - this.arroyo(gy));
        if (du > 36 || dc > 30) continue;
        let c;
        if (dc > 25) c = dc > 28 ? hex('#3e3a34') : hex('#9a968a');
        else {
          const fila = Math.floor(gy / 3), off = (fila & 1) * 4, junta = gy % 3 === 0 || (gx + off) % 8 === 0;
          c = junta ? hex('#4a463e') : hex(hash2(Math.floor((gx + off) / 8), fila, 611) > 0.5 ? '#86827a' : '#78746a');
        }
        if (du > 30) c = mezcla(c, hex('#36332c'), 0.4);
        P.set(gx, gy, c);
      }
    }
  },

  // Helechos, flores, setas, hojas caídas, piedras y los agujeros que va dejando Bartolo, pintados sobre el suelo.
  estampar(P) {
    const rng = generadorSemilla(4321), C = hex;
    const punto = (Omin = 0.05) => {
      for (let k = 0; k < 20; k++) {
        const gx = Math.floor(rng() * MW), gy = 112 + Math.floor(rng() * (MH - 200)), u = gx - OX;
        if (this.abierto(u, gy) < Omin || Math.abs(u - this.arroyo(gy)) < 24) continue;
        if (this.muestra(this.caminoR, gx, gy) < 34 || this.muestra(this.sendaR, gx, gy) < 18) continue;
        return [gx, gy];
      }
      return null;
    };
    // helechos
    for (let n = 0; n < 900; n++) {
      const p = punto(0.02);
      if (!p) continue;
      const [gx, gy] = p, a = C(rng() > 0.5 ? '#4e7a34' : '#3e6a2c'), b = C('#2a4a22');
      P.linea(gx, gy, gx - 3, gy - 2, a); P.linea(gx, gy, gx + 3, gy - 2, a); P.linea(gx, gy, gx, gy - 3, a);
      P.set(gx - 2, gy - 1, b); P.set(gx + 2, gy - 1, b);
    }
    // flores pequeñas en los claros
    for (let n = 0; n < 260; n++) {
      const p = punto(0.6);
      if (!p) continue;
      const [gx, gy] = p;
      P.set(gx, gy, C(['#e8e0c0', '#e8c050', '#c8a0e0'][Math.floor(rng() * 3)]));
      P.set(gx, gy + 1, C('#2f4a22'));
    }
    // setas: rojas con motas blancas y pardas
    for (let n = 0; n < 90; n++) {
      const p = punto(0.05);
      if (!p) continue;
      const [gx, gy] = p, roja = rng() > 0.45;
      P.set(gx, gy, C('#e8dcc4')); P.set(gx, gy - 1, C('#e8dcc4'));
      const cap = C(roja ? '#c23b2c' : '#8a5a32');
      P.rect(gx - 1, gy - 3, gx + 1, gy - 2, cap); P.set(gx - 2, gy - 2, cap); P.set(gx + 2, gy - 2, cap);
      if (roja) { P.set(gx - 1, gy - 3, C('#f2ece0')); P.set(gx + 1, gy - 2, C('#f2ece0')); }
    }
    // hojas caídas
    for (let n = 0; n < 1400; n++) {
      const p = punto(0);
      if (!p) continue;
      const [gx, gy] = p;
      P.set(gx, gy, C(['#8a5a2a', '#a07030', '#6a4422', '#b08a3a'][Math.floor(rng() * 4)]));
      if (rng() > 0.6) P.set(gx + 1, gy, C('#5a3a1e'));
    }
    // ramitas
    for (let n = 0; n < 160; n++) {
      const p = punto(0);
      if (!p) continue;
      const [gx, gy] = p, L = 3 + rng() * 6, dx = rng() > 0.5 ? 1 : -1;
      P.linea(gx, gy, gx + L * dx, gy - L * 0.4, C('#4a3420'));
    }
    // los agujeros de Bartolo junto a su campamento: busca un tesoro por todas partes
    const K = BOSQUE.campamento;
    for (let n = 0; n < 7; n++) {
      const gx = Math.round(K.u + OX - 90 + rng() * 180), gy = Math.round(K.v - 30 + rng() * 60);
      if (Math.abs(gx - OX - K.u) < 34 && Math.abs(gy - K.v) < 16) continue;
      P.elipse(gx + 4, gy + 1, 5, 2.2, C('#7a5e3c'));
      P.elipse(gx, gy, 4, 1.8, C('#1e160e'));
      P.elipse(gx - 0.5, gy - 0.5, 2.5, 1, C('#0e0a06'));
    }
  },

  // ---------------------------------------------------------------- por dónde se puede andar
  // 0 bloqueado (espesura, agua honda, casas y muros), 1 agua poco honda, 3 suelo del bosque, 4 madera, 5 camino
  generarRejilla() {
    const RW = this.RW, RH = this.RH, R = new Uint8Array(RW * RH), P = BOSQUE.puerta;
    for (let cy = 0; cy < RH; cy++) {
      const v = cy * REJ + 2, ua = this.arroyoV[Math.min(MH - 1, v)];
      for (let cx = 0; cx < RW; cx++) {
        const u = cx * REJ + 2 - OX, k = cy * RW + cx;
        let c = this.abiertoR[k] > 0 ? 3 : 0;
        if (c && (this.caminoR[k] < 26 || this.sendaR[k] < 14)) c = 5;
        const da = Math.abs(u - ua);
        if (da < 19 && !this.enPuente(u, v, this.caminoR[k])) c = da < 13 ? 0 : (c ? 1 : 0);
        if (this.enPuente(u, v, this.caminoR[k]) && this.caminoR[k] < 24) c = 5;
        // la empalizada de Robledo cierra el este
        const [wx, wy] = desproy(u, v);
        if (wx > this.muro.x - 6 && wy < this.muro.y + 0.35) c = 0;
        R[k] = c;
      }
    }
    this.rejilla = R;
  },
  terreno(x, y) { return Mundo.terreno.call(this, x, y); },

  // ---------------------------------------------------------------- decorado
  colocarDecorado() {
    const rng = generadorSemilla(808), B = BOSQUE;
    const ocupado = [];
    const lejos = (x, y, r) => ocupado.every(([ox, oy, orr]) => Math.hypot(x - ox, y - oy) > r + orr);
    const marcar = (x, y, r) => ocupado.push([x, y, r]);
    const poner = (tipo, u, v, [cv, ax, ay], radio = 0, extra = {}) => {
      const [x, y] = desproy(u, v), o = Object.assign({ tipo, x, y, cv, ax, ay, radio }, extra);
      this.decor.push(o);
      return o;
    };
    const luz = (x, y, r, color, k = 0) => this.luces.push({ x, y, r, color, k, fase: rng() * 6 });
    const cartel = (u, v, texto) => {
      const cv = sprite(SPR.cartel, PAL.cartel), o = poner('cartel', u, v, [cv, Math.floor(cv.width / 2), cv.height - 2], 0.3);
      this.carteles.push({ x: o.x, y: o.y, texto });
      marcar(o.x, o.y, 0.8);
    };

    // balizas: la del Camino Real ya está encendida (hasta ahí llega la luz del faro)
    const a = B.aserradero;
    [[-790, 776, 'Baliza del Camino Real'], [a.u - 150, a.v + 64, 'Baliza del aserradero'], [B.ruinas.u + 10, B.ruinas.v - 108, 'Baliza de las ruinas'],
      [B.cementerio.u - 34, B.cementerio.v + 72, 'Baliza del cementerio']].forEach(([u, v, nombre], i) => {
      const [x, y] = desproy(u, v);
      this.balizas.push({ x, y, encendida: i === 0, progreso: 0, brillo: i === 0 ? 1 : 0, nombre, despeja: i === 3 });
      this.decor.push({ tipo: 'baliza', x, y, radio: 0.42, baliza: this.balizas[i] });
      marcar(x, y, 2.4);
    });
    this.inicio = { x: this.balizas[0].x + 1.4, y: this.balizas[0].y + 0.6 };

    // nidos: lobos junto al camino y en el cementerio, bandidos en el aserradero, arañas en las ruinas
    for (const n of B.nidos) {
      const [u, v, tipo, nivel, cantidad] = n[0] === 'asr' ? [a.u + n[1], a.v + n[2], n[3], n[4], n[5]] : n;
      const [x, y] = desproy(u, v), zona = u < -250 ? 0 : u < B.limiteBruma ? 1 : 2;
      this.nidos.push({ x, y, zona, u, tipo, nivel, cantidad, vivos: 0, espera: 0, elite: [0.1, 0.25, 0.4][zona] });
      marcar(x, y, 2.2);
    }

    this.aserradero(rng, poner, marcar, luz);
    this.ruinas(rng, poner, marcar);
    this.cementerio(rng, poner, marcar, luz);
    this.campamento(rng, poner, marcar, luz);
    this.empalizada(rng, poner, marcar, luz);

    // carteles en los cruces
    cartel(-900, 818, 'Calanieve');
    cartel(-292, 600, 'Aserradero');
    cartel(330, 520, 'Ruinas');
    cartel(574, 450, 'Cementerio viejo');
    cartel(842, 432, 'Robledo');

    // salida hacia Calanieve, al principio del camino
    {
      const [sx, sy] = desproy(-934, 838), [ex, ey] = desproy(-874, 816);
      this.salidas.push({ x: sx, y: sy, r: 1.2, destino: 'calanieve', entrada: 'bosque', nombre: 'Calanieve' });
      this.entradas.pueblo = { x: ex, y: ey, dir: [1, -0.4] };
      // y la puerta de Robledo, al final (se abre cuando la baliza del cementerio despeja la Bruma)
      const M = this.muro;
      this.salidas.push({ x: M.x, y: M.y + 0.9, r: 1.2, destino: 'robledo', entrada: 'bosque', nombre: 'Robledo' });
      this.entradas.robledo = { x: M.x - 0.6, y: M.y + 2.4, dir: [-0.5, 1] };
    }

    // árboles: robles y algún abedul en el borde de la espesura (sin choque) y sueltos por el bosque (con choque)
    const M = this.muro;
    const arbol = (u, v, choca) => {
      const [x, y] = desproy(u, v), k = Math.floor(rng() * 1e6);
      // delante de la empalizada no, que la taparía
      if (x > M.x - 7.5 && x < M.x + 7 && y > M.y - 1.5 && y < M.y + 4.5) return false;
      if (choca && (!lejos(x, y, 0.9) || this.terreno(x, y) < 3)) return false;
      const [cv, ax, ay] = PropsBosque.arbol(k);
      this.decor.push({ tipo: 'arbol', x, y, cv, ax, ay, radio: choca ? 0.32 : 0, tapa: true });
      if (choca) marcar(x, y, 0.7);
      return true;
    };
    for (let v = 40; v < MH + 60; v += 13) {
      for (let u = -1010 + (Math.floor(v / 13) % 2) * 13; u < 1010; u += 26) {
        const uu = u + (rng() - 0.5) * 16, vv = v + (rng() - 0.5) * 8;
        const O = this.abierto(uu, Math.max(0, Math.min(MH - 1, vv)));
        if (Math.abs(uu - this.arroyo(vv)) < 30) continue;
        // la copa sube unos 40 píxeles: si taparía el camino o un claro, el árbol sale menos (y no tapa al personaje)
        const tapa = Math.max(this.abierto(uu, Math.max(0, vv - 22)), this.abierto(uu, Math.max(0, vv - 42))) > 0.15;
        if (O < 0) {
          // en la espesura: muchos cerca del borde y menos al fondo
          const p = tapa ? 0.18 : O > -0.6 ? 0.75 : O > -1.5 ? 0.35 : 0.18;
          if (rng() < p) arbol(uu, vv, false);
        } else if (O < 0.55 && !tapa && rng() < 0.07) {
          if (distCamino(B.camino, uu, vv) > 42 && distCamino(B.sendas[0], uu, vv) > 26 && distCamino(B.sendas[1], uu, vv) > 26
            && distCamino(B.sendas[2], uu, vv) > 26) arbol(uu, vv, true);
        }
      }
    }

    // tocones, troncos caídos, rocas con musgo y matas
    const sitio = (Omin, sep) => {
      for (let k = 0; k < 30; k++) {
        const u = -900 + rng() * 1800, v = 130 + rng() * 780, [x, y] = desproy(u, v);
        if (this.abierto(u, v) < Omin || this.terreno(x, y) < 3 || !lejos(x, y, sep)) continue;
        if (distCamino(B.camino, u, v) < 40 || Math.abs(u - this.arroyo(v)) < 34) continue;
        return [u, v, x, y];
      }
      return null;
    };
    for (let n = 0; n < 26; n++) {
      const s = sitio(0.15, 1);
      if (!s) continue;
      const [u, v, x, y] = s, [cv, ax, ay] = PropsBosque.tocon(rng);
      poner('tocon', u, v, [cv, ax, ay], 0.3);
      marcar(x, y, 0.6);
    }
    for (let n = 0; n < 12; n++) {
      const s = sitio(0.3, 2.2);
      if (!s) continue;
      const [u, v, x, y] = s, eje = rng() > 0.5 ? 'x' : 'y', L = 2 + Math.floor(rng() * 2);
      const [cv, ax, ay] = PropsBosque.tronco(rng, L, eje);
      poner('tronco', u, v, [cv, ax, ay], 0);
      for (let q = -L / 2 + 0.35; q <= L / 2 - 0.3; q += 0.55) {
        this.decor.push({ tipo: 'choque', x: x + (eje === 'x' ? q : 0), y: y + (eje === 'y' ? q : 0), radio: 0.32 });
      }
      marcar(x, y, L / 2 + 0.4);
    }
    for (let n = 0; n < 22; n++) {
      const s = sitio(0.1, 1);
      if (!s) continue;
      const [u, v, x, y] = s, sz = 4 + Math.floor(rng() * 6), [cv, ax, ay] = Props.roca(sz, rng, 'musgo');
      poner('roca', u, v, [cv, ax, ay], sz / 18);
      marcar(x, y, sz / 18 + 0.3);
    }
    for (let n = 0; n < 60; n++) {
      const s = sitio(0, 0.6);
      if (!s) continue;
      const [u, v] = s, [cv, ax, ay] = Props.mata(rng);
      poner('mata', u, v, [cv, ax, ay], 0);
    }
    for (const o of this.decor) o.clave = (o.x + o.y) * 8;
  },

  // El aserradero abandonado: una nave de madera sin luz, con la noria en el arroyo, pilas de troncos y la sierra.
  aserradero(rng, poner, marcar, luz) {
    const a = BOSQUE.aserradero, [cx, cy] = desproy(a.u, a.v), L = 4;
    const casa = crearCasa({ id: 'aserradero', u: a.u, v: a.v, lado: L, alto: 30, techo: 26, cumbrera: 'x', muro: 'madera', tejas: '#4a3a2e',
      semilla: 31, sinNieve: true, oscuras: true, roto: true, puerta: { pared: 'izq', s: 2.2 },
      ventanas: [{ pared: 'izq', s: 0.8 }, { pared: 'izq', s: 3.5 }, { pared: 'der', s: 1.2 }, { pared: 'der', s: 3 }] });
    this.decor.push({ tipo: 'edificio', id: 'aserradero', x: cx, y: cy, cv: casa.cv, ax: casa.ax, ay: casa.ay, radio: 0, tapa: true });
    const q = (dx, dy) => proy(cx + dx, cy + dy), l = L / 2 + 0.22;
    Mundo.marcar(this.rejilla, this.RW, this.RH, [q(-l, -l), q(l, -l), q(l, l), q(-l, l)], 0);
    marcar(cx, cy, L * 0.72 + 0.6);
    // la noria, en el agua a la derecha de la nave
    {
      const u = this.arroyo(a.v - 10), [cv, ax, ay] = PropsBosque.noria();
      poner('noria', u, a.v - 10, [cv, ax, ay], 0);
    }
    // pilas de troncos, tablones, la sierra grande y un carro roto en el patio
    const patio = [[-70, 52, 'pila'], [-150, 10, 'pila'], [-8, 70, 'sierra'], [-118, 74, 'tablones'], [-196, 46, 'carro'], [44, 52, 'tablones']];
    for (const [du, dv, t] of patio) {
      const u = a.u + du, v = a.v + dv, [x, y] = desproy(u, v);
      const pieza = t === 'pila' ? PropsBosque.pilaTroncos(rng) : t === 'sierra' ? PropsBosque.sierra() : t === 'carro' ? PropsBosque.carro() : PropsBosque.tablones(rng);
      poner(t, u, v, pieza, t === 'tablones' ? 0 : 0.55);
      if (t === 'pila' || t === 'carro') this.decor.push({ tipo: 'choque', x: x + 0.5, y: y - 0.5, radio: 0.5 });
      marcar(x, y, 1);
    }
    // un farol de bandido junto a su fuego, en el patio
    {
      const u = a.u - 110, v = a.v + 30, [cv, ax, ay] = Props.farolillo();
      const o = poner('farol', u, v, [cv, ax, ay], 0.2, { brillos: [[0, -7, 8, '#ffd79a', 1]] });
      luz(o.x, o.y, 38, '#ffc870', 1);
    }
  },

  // Las ruinas: los muros rotos de una vieja capilla del bosque, con columnas caídas y telarañas por todas partes.
  // Los muros del fondo son altos y los de delante, bajos, para ver lo que pasa dentro.
  ruinas(rng, poner, marcar) {
    const R = BOSQUE.ruinas, [cx, cy] = desproy(R.u, R.v), x0 = cx - 3.6, x1 = cx + 3.6, y0 = cy - 3, y1 = cy + 3;
    this.ruina = { x: cx, y: cy };
    const tramo = (xa, ya, xb, yb, alto, huecos) => {
      const L = Math.hypot(xb - xa, yb - ya), n = Math.round(L / 0.9), eje = Math.abs(xb - xa) > Math.abs(yb - ya) ? 'x' : 'y';
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, tm = (t0 + t1) / 2;
        if (huecos.some(([h0, h1]) => tm > h0 && tm < h1)) continue;
        const x = xa + (xb - xa) * tm, y = ya + (yb - ya) * tm, z = alto[0] + rng() * (alto[1] - alto[0]);
        const [cv, ax, ay] = PropsBosque.muro(eje, L / n, z, rng);
        this.decor.push({ tipo: 'muro', x, y, cv, ax, ay, radio: 0, tapa: z > 18 });
        const e = 0.3, hx = eje === 'x' ? L / n / 2 + 0.05 : e, hy = eje === 'y' ? L / n / 2 + 0.05 : e;
        const q = (dx, dy) => proy(x + dx, y + dy);
        Mundo.marcar(this.rejilla, this.RW, this.RH, [q(-hx, -hy), q(hx, -hy), q(hx, hy), q(-hx, hy)], 0);
      }
    };
    // muros del fondo (altos) y de delante (bajos), con la entrada arriba a la izquierda y una brecha abajo
    tramo(x0, y0, x1, y0, [18, 34], [[0.62, 0.78]]);
    tramo(x0, y0, x0, y1, [16, 30], [[0.3, 0.6]]);
    tramo(x1, y0, x1, y1, [6, 14], [[0.55, 0.75]]);
    tramo(x0, y1, x1, y1, [5, 12], [[0.15, 0.3]]);
    marcar(cx, cy, 4.6);
    // columnas (una entera y otras rotas) y piedras caídas
    for (const [dx, dy, alto] of [[-1.6, -1.2, 34], [1.6, -1.2, 14], [-1.6, 1.4, 9], [1.7, 1.3, 22]]) {
      const [cv, ax, ay] = PropsBosque.columna(alto, rng);
      this.decor.push({ tipo: 'columna', x: cx + dx, y: cy + dy, cv, ax, ay, radio: 0.3, tapa: alto > 18 });
    }
    for (let n = 0; n < 14; n++) {
      const x = x0 - 1.5 + rng() * (x1 - x0 + 3), y = y0 - 1.5 + rng() * (y1 - y0 + 3);
      if (Math.abs(x - cx) < 1.2 && Math.abs(y - cy) < 1.2) continue;
      const s = 3 + Math.floor(rng() * 3), [cv, ax, ay] = Props.roca(s, rng, 'seca');
      this.decor.push({ tipo: 'roca', x, y, cv, ax, ay, radio: 0 });
    }
    // telarañas pintadas en el suelo, dentro y alrededor
    for (let n = 0; n < 9; n++) {
      const x = cx + (rng() - 0.5) * 9, y = cy + (rng() - 0.5) * 8, [cv, ax, ay] = PropsBosque.telarana(rng);
      this.decor.push({ tipo: 'tela', x, y, cv, ax, ay, radio: 0, suelo: true });
    }
  },

  // El cementerio viejo: lápidas y cruces torcidas, un árbol seco y una cripta cerrada al fondo.
  cementerio(rng, poner, marcar, luz) {
    const C = BOSQUE.cementerio, [cx, cy] = desproy(C.u, C.v);
    for (let i = -3; i <= 3; i++) {
      for (let j = -2; j <= 2; j++) {
        if (rng() < 0.3) continue;
        const x = cx + i * 1.15 + (rng() - 0.5) * 0.3, y = cy + j * 1.3 + (rng() - 0.5) * 0.3;
        if (Math.abs(i) <= 1 && j === -2) continue;   // la cripta
        if (Math.hypot(x - this.balizas[3].x, y - this.balizas[3].y) < 1.6) continue;
        const [cv, ax, ay] = rng() < 0.35 ? PropsBosque.cruz(rng) : PropsBosque.lapida(rng);
        this.decor.push({ tipo: 'lapida', x, y, cv, ax, ay, radio: 0.22 });
      }
    }
    {
      const [cv, ax, ay] = PropsBosque.cripta(), x = cx - 0.4, y = cy - 3.4;
      this.decor.push({ tipo: 'cripta', x, y, cv, ax, ay, radio: 0, tapa: true });
      const q = (dx, dy) => proy(x + dx, y + dy);
      Mundo.marcar(this.rejilla, this.RW, this.RH, [q(-1.1, -1.1), q(1.1, -1.1), q(1.1, 1.1), q(-1.1, 1.1)], 0);
      // de la puerta sale un resplandor morado: allí dentro la Bruma es más espesa
      this.luces.push({ x: x + 0.6, y: y + 1.4, r: 30, color: '#a35cf0', k: 0.6, fase: 0 });
    }
    {
      const [cv, ax, ay] = PropsBosque.arbolSeco(rng), x = cx + 4.2, y = cy - 1.2;
      this.decor.push({ tipo: 'arbol', x, y, cv, ax, ay, radio: 0.3, tapa: true });
    }
    marcar(cx, cy, 4.2);
  },

  // El campamento de Bartolo Buenaventura: su tienda, una hoguera, la mochila y la pala clavada en el suelo.
  campamento(rng, poner, marcar, luz) {
    const K = BOSQUE.campamento, [cx, cy] = desproy(K.u, K.v);
    const t = poner('tienda', K.u + 30, K.v - 10, PropsBosque.tienda(), 0);
    const q = (dx, dy) => proy(t.x + dx, t.y + dy);
    Mundo.marcar(this.rejilla, this.RW, this.RH, [q(-1, -0.8), q(0.9, -0.8), q(0.9, 0.8), q(-1, 0.8)], 0);
    const h = poner('hoguera', K.u - 18, K.v + 12, PropsBosque.hoguera(), 0.35, { brillos: [[0, -4, 12, '#ffb84a', 3]] });
    luz(h.x, h.y, 56, '#ff9a3a', 3);
    this.humos.push({ x: h.x, y: h.y, z: 8 });
    this.hoguera = { x: h.x, y: h.y };
    poner('pala', K.u + 6, K.v + 26, PropsBosque.pala(), 0);
    poner('mochila', K.u + 52, K.v + 14, PropsBosque.mochila(), 0.25);
    // Bartolo, junto al fuego
    {
      const [x, y] = desproy(K.u - 48, K.v + 6), n = { id: 'bartolo', x, y, t: rng() * 3, volteado: true };
      this.npcs.push(n);
      this.decor.push({ tipo: 'npc', npc: n, x, y, radio: 0.3 });
    }
    marcar(cx, cy, 3);
  },

  // La empalizada de Robledo: troncos afilados a lo largo de x por la puerta, dos torres de guardia y el portón (cerrado
  // hasta que se despeja el camino; Juego.prepararBosque lo abre).
  empalizada(rng, poner, marcar, luz) {
    const M = this.muro;
    for (let t = -6; t <= 5.2; t += 0.42) {
      if (Math.abs(t) < 0.95) continue;
      const x = M.x + t, y = M.y, [cv, ax, ay] = PropsBosque.poste(rng);
      this.decor.push({ tipo: 'poste', x, y, cv, ax, ay, radio: 0 });
    }
    {
      const [cv, ax, ay] = PropsBosque.porton();
      this.decor.push({ tipo: 'porton', x: M.x, y: M.y, cv, ax, ay, radio: 0 });
    }
    for (const t of [-1.5, 1.5]) {
      const [cv, ax, ay] = PropsBosque.torre(), x = M.x + t, y = M.y - 0.2;
      this.decor.push({ tipo: 'torre', x, y, cv, ax, ay, radio: 0, tapa: true, brillos: [[-8, -40, 9, '#ffd79a', 1]] });
      luz(x - 0.3, y + 0.9, 40, '#ffc870', 1);
    }
    marcar(M.x, M.y + 1, 2.5);
  },

  // ---------------------------------------------------------------- agua y Bruma
  generarAgua() {
    const rng = generadorSemilla(91);
    for (let n = 0; n < 700; n++) {
      const gy = Math.floor(rng() * MH), u = this.arroyoV[gy] + (rng() - 0.5) * 22;
      if (this.enPuente(u, gy, distCamino(BOSQUE.camino, u, gy))) continue;
      this.chispas.push([Math.round(u + OX), gy, rng() * 6.28, 0.8 + rng() * 1.6]);
    }
  },
  generarBruma() {
    const rng = generadorSemilla(37), lb = BOSQUE.limiteBruma;
    for (let n = 0; n < 50; n++) {
      const borde = n < 10 ? 'izq' : n < 20 ? 'abajo' : n < 30 ? 'arriba' : 'este';
      let u, v;
      if (borde === 'izq') { u = -1000 + rng() * 160; v = rng() * 1000; }
      else if (borde === 'abajo') { u = -1000 + rng() * 2000; v = 880 + rng() * 130; }
      else if (borde === 'arriba') { u = -1000 + rng() * 2000; v = rng() * 110; }
      else { u = lb + rng() * (1000 - lb); v = 120 + rng() * 780; }
      const j = { u, v, tex: Math.floor(rng() * 3), vel: 4 + rng() * 8, fase: rng() * 6 };
      if (borde === 'izq' || borde === 'arriba') Object.assign(j, { modo: 'mece', u0: u, v0: v, amp: 24 });
      else if (borde === 'abajo') Object.assign(j, { k: 1, u0: -1060, u1: 1060 });
      else Object.assign(j, { k: 0.4, u0: lb, u1: 1060, este: true, sube: true });
      this.jirones.push(j);
    }
  },
};

// ---------------------------------------------------------------- piezas del bosque
const PropsBosque = {
  _arboles: new Map(),
  // Un árbol de una variedad (k): robles de varios tamaños y algún abedul. Se guardan para no repetir el dibujo.
  arbol(k) {
    const n = k % 14;
    if (!this._arboles.has(n)) {
      const rng = generadorSemilla(900 + n);
      this._arboles.set(n, n < 11 ? this.roble(rng, 0.85 + (n % 6) * 0.1) : this.abedul(rng, 0.9 + (n % 3) * 0.15));
    }
    return this._arboles.get(n);
  },
  // Roble: tronco corto y grueso y una copa ancha de bultos, más clara arriba a la izquierda (de donde viene la luz).
  roble(rng, s) {
    const W = Math.round(48 * s), H = Math.round(40 * s), T = Math.round(14 * s), w = W + 8, h = H + T + 6;
    const P = new Px(w, h), cx = Math.floor(w / 2), base = h - 3, c = hex;
    // tronco y raíces
    const tw = Math.max(3, Math.round(4 * s));
    P.rect(cx - tw / 2, base - T - 6, cx + tw / 2, base, c('#4a3420'));
    P.linea(cx - tw / 2, base - T - 6, cx - tw / 2, base, c('#6e5032'));
    P.set(cx - tw / 2 - 1, base, c('#4a3420')); P.set(cx + tw / 2 + 1, base, c('#3a2818'));
    P.linea(cx + tw / 2, base - T, cx + tw / 2, base, c('#2e2014'));
    // copa: bultos redondos
    const ccx = cx, ccy = base - T - H / 2 + 2, bultos = [];
    for (let i = 0; i < 9; i++) {
      const a = rng() * 6.283, r = Math.sqrt(rng()) * 0.62;
      bultos.push([ccx + Math.cos(a) * W * 0.36 * r, ccy + Math.sin(a) * H * 0.3 * r, (9 + rng() * 5) * s]);
    }
    bultos.push([ccx, ccy + H * 0.12, 14 * s], [ccx - W * 0.28, ccy + H * 0.08, 11 * s], [ccx + W * 0.28, ccy + H * 0.1, 11 * s]);
    bultos.sort((p, q) => p[1] - q[1]);
    for (const [bx, by, r] of bultos) {
      for (let y = Math.floor(by - r); y <= by + r; y++) {
        for (let x = Math.floor(bx - r * 1.15); x <= bx + r * 1.15; x++) {
          const dx = (x + 0.5 - bx) / (r * 1.15), dy = (y + 0.5 - by) / r, e = dx * dx + dy * dy;
          if (e > 1) continue;
          const l = -(dx + dy) * 0.7 + (1 - e) * 0.35 - (y - ccy) / H * 0.5 + (hash2(x, y, 77) - 0.5) * 0.35;
          P.set(x, y, c(l > 0.62 ? '#5e8a3e' : l > 0.32 ? '#4a7434' : l > 0 ? '#38602a' : l > -0.35 ? '#2a4a22' : '#1e3618'));
        }
      }
    }
    // ramas que asoman por debajo
    P.linea(cx - 1, base - T - 2, cx - 6 * s, base - T - 8 * s, c('#4a3420'));
    P.linea(cx + 1, base - T - 2, cx + 7 * s, base - T - 7 * s, c('#3a2818'));
    P.contorno(c('#0e180c'));
    return [P.lienzo(), cx, base];
  },
  // Abedul: tronco blanco con manchas negras y copa estrecha, verde claro.
  abedul(rng, s) {
    const W = Math.round(30 * s), H = Math.round(36 * s), T = Math.round(20 * s), w = W + 8, h = H + T + 6;
    const P = new Px(w, h), cx = Math.floor(w / 2), base = h - 3, c = hex;
    P.rect(cx - 1, base - T - 10, cx + 1, base, c('#d8d4c8'));
    P.linea(cx + 1, base - T - 10, cx + 1, base, c('#a8a49a'));
    for (let y = base - T - 8; y < base; y += 3 + Math.floor(rng() * 3)) P.set(cx - 1 + Math.floor(rng() * 3), y, c('#2a2420'));
    const ccy = base - T - H / 2 + 2;
    for (let i = 0; i < 10; i++) {
      const bx = cx + (rng() - 0.5) * W * 0.5, by = ccy + (rng() - 0.5) * H * 0.6, r = (7 + rng() * 4) * s;
      for (let y = Math.floor(by - r); y <= by + r; y++) {
        for (let x = Math.floor(bx - r); x <= bx + r; x++) {
          const dx = (x + 0.5 - bx) / r, dy = (y + 0.5 - by) / r, e = dx * dx + dy * dy;
          if (e > 1 || hash2(x, y, 79) > 0.93) continue;
          const l = -(dx + dy) * 0.7 + (1 - e) * 0.3 - (y - ccy) / H * 0.5 + (hash2(x, y, 78) - 0.5) * 0.3;
          P.set(x, y, c(l > 0.55 ? '#9ac45a' : l > 0.25 ? '#76a84c' : l > -0.1 ? '#5a8a3c' : '#3e6a2c'));
        }
      }
    }
    P.contorno(c('#0e180c'));
    return [P.lienzo(), cx, base];
  },
  // Un árbol seco, sin hojas, con las ramas retorcidas (el del cementerio).
  arbolSeco(rng) {
    const P = new Px(46, 60), c = hex, cx = 23, base = 57;
    P.rect(cx - 2, base - 26, cx + 1, base, c('#3a3036'));
    P.linea(cx - 2, base - 26, cx - 2, base, c('#5a4e54'));
    const rama = (x, y, a, L, g) => {
      if (L < 3) return;
      const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L;
      P.linea(x, y, x2, y2, c(g > 1 ? '#3a3036' : '#4a4046'), g);
      rama(x2, y2, a - 0.5 - rng() * 0.3, L * 0.65, Math.max(1, g - 1));
      rama(x2, y2, a + 0.4 + rng() * 0.3, L * 0.6, Math.max(1, g - 1));
    };
    rama(cx, base - 24, -Math.PI / 2 - 0.3, 14, 2);
    rama(cx, base - 18, -Math.PI / 2 + 0.6, 11, 2);
    P.contorno(c('#120c14'));
    return [P.lienzo(), cx, base];
  },
  tocon(rng) {
    const P = new Px(16, 12), c = hex;
    P.rect(3, 4, 12, 9, c('#4a3420'));
    P.elipse(8, 9.5, 5, 1.6, c('#4a3420'));
    P.elipse(8, 4, 5, 2, c('#a08050'));
    P.elipse(8, 4, 3, 1.2, c('#8a6a44'));
    P.set(8, 4, c('#6a4e30'));
    P.linea(3, 4, 3, 9, c('#6e5032'));
    if (rng() > 0.5) { P.set(12, 6, c('#c23b2c')); P.set(13, 6, c('#c23b2c')); P.set(12, 7, c('#e8dcc4')); }
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 8, 10];
  },
  // Tronco caído de L baldosas a lo largo de x o de y, con la cara cortada mirando hacia ti.
  tronco(rng, L, eje) {
    const S = L * 16 + 12, P = new Px(S * 2, S + 16), c = hex, ax = S, ay = Math.round(S / 2 + 10);
    const G = (dx, dy, z = 0) => [ax + (dx - dy) * 16, ay + (dx + dy) * 8 - z];
    const r = 4.5;
    for (let q = -L / 2; q <= L / 2; q += 0.02) {
      const [px, py] = eje === 'x' ? G(q, 0) : G(0, q);
      for (let z = 0; z <= r * 2; z++) P.set(px, py - z, c(z > r * 1.6 ? '#6e5032' : z > r * 0.6 ? '#5a4028' : '#3e2c1c'));
    }
    const [ex, ey] = eje === 'x' ? G(L / 2, 0) : G(0, L / 2);
    P.elipse(ex, ey - r, 3.2, r, c('#a08050'));
    P.elipse(ex, ey - r, 1.6, r * 0.5, c('#8a6a44'));
    for (let k = 0; k < 4; k++) {
      const q = -L / 2 + 0.3 + rng() * (L - 0.6), [px, py] = eje === 'x' ? G(q, 0) : G(0, q);
      P.set(px, py - r * 2 - 1, c('#4a6a30')); P.set(px + 1, py - r * 2, c('#5e8a3e'));
    }
    P.contorno(c('#1a1008'));
    return [P.lienzo(), ax, ay];
  },
  // Pila de troncos cortados, con las caras redondas a la vista.
  pilaTroncos(rng) {
    const P = new Px(34, 24), c = hex;
    const pos = [[6, 19], [13, 19], [20, 19], [27, 19], [9.5, 14], [16.5, 14], [23.5, 14], [13, 9], [20, 9]];
    for (const [x, y] of pos) {
      P.rect(x - 9, y - 3, x, y + 3, c('#4a3420'));
      P.linea(x - 9, y - 3, x, y - 3, c('#6e5032'));
    }
    for (const [x, y] of pos) {
      P.elipse(x, y, 3.4, 3.4, c('#b08a58'));
      P.elipse(x, y, 1.8, 1.8, c('#8a6a44'));
      P.set(x - 1, y - 1, c('#c8a070'));
    }
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 18, 22];
  },
  tablones(rng) {
    const P = new Px(30, 14), c = hex;
    for (let k = 0; k < 4; k++) {
      const y = 9 - k * 2 + (rng() > 0.5 ? 0 : 1), x0 = 2 + k, col = c(['#7a5636', '#6a4a2e', '#8a6440', '#5a3e26'][k]);
      P.linea(x0, y + 2, x0 + 22, y - 3, col, 2);
    }
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 14, 11];
  },
  // La sierra grande del aserradero: un disco oxidado sobre su banco de madera.
  sierra() {
    const P = new Px(34, 30), c = hex;
    P.poligono([[3, 22], [17, 15], [31, 22], [17, 29]], c('#6a4a2e'));
    P.poligono([[3, 22], [17, 29], [17, 30], [3, 23]], c('#4a3420'));
    P.poligono([[17, 29], [31, 22], [31, 23], [17, 30]], c('#3a2818'));
    for (let a = 0; a < 6.283; a += 0.02) {
      for (let r = 0; r <= 10; r++) {
        const x = 17 + Math.cos(a) * r * 0.5, y = 13 + Math.sin(a) * r;
        P.set(x, y, c(r > 9 ? '#5a3a2a' : r > 7 ? '#8a5a3a' : (Math.floor(r + a * 3) % 3 ? '#9a9ca4' : '#7a6a5a')));
      }
    }
    for (let a = 0; a < 6.283; a += 0.35) P.set(17 + Math.cos(a) * 5.6, 13 + Math.sin(a) * 11.2, c('#c0c4cc'));
    P.rect(16, 12, 18, 14, c('#3a3e48'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 17, 26];
  },
  // Un carro roto, con una rueda suelta apoyada.
  carro() {
    const P = new Px(40, 28), c = hex;
    P.poligono([[4, 14], [22, 5], [36, 12], [18, 21]], c('#7a5636'));
    P.poligono([[4, 14], [18, 21], [18, 24], [4, 17]], c('#5a3e26'));
    P.poligono([[18, 21], [36, 12], [36, 15], [18, 24]], c('#4a3420'));
    for (let k = 0; k < 5; k++) P.linea(7 + k * 6, 13 - k * 3, 20 + k * 6, 19 - k * 3, c('#6a4a2e'));
    P.elipse(10, 21, 2.6, 5, c('#3a2818')); P.elipse(10, 21, 1.4, 3.4, c('#6e5032'));
    P.elipse(31, 21, 2.2, 5, c('#3a2818')); P.elipse(31, 21, 1.2, 3.4, c('#6e5032'));
    P.linea(36, 12, 40, 10, c('#5a3e26'), 2);
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 20, 22];
  },
  // La noria del aserradero, medio metida en el arroyo.
  noria() {
    const P = new Px(30, 40), c = hex, cx = 15, cy = 20;
    for (let a = 0; a < 6.283; a += 0.01) {
      P.set(cx + Math.cos(a) * 5, cy + Math.sin(a) * 15, c('#5a3e26'));
      P.set(cx + Math.cos(a) * 4.2, cy + Math.sin(a) * 12.5, c('#6a4a2e'));
    }
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * 6.283, x = cx + Math.cos(a) * 4.6, y = cy + Math.sin(a) * 14;
      P.linea(cx, cy, x, y, c('#4a3420'));
      P.rect(Math.round(x) - 1, Math.round(y) - 1, Math.round(x) + 2, Math.round(y), c('#7a5636'));
    }
    P.rect(cx - 1, cy - 1, cx + 1, cy + 1, c('#3a3e48'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), cx, 34];
  },
  // Un tramo de muro de piedra de la capilla en ruinas: largo L (baldosas) a lo largo de x o de y, de alto z píxeles.
  muro(eje, L, z, rng) {
    const S = Math.ceil((L / 2 + 0.3) * 16) + 4, w = S * 2 + 2, h = Math.ceil(z) + S + 8, P = new Px(w, h), c = hex;
    const ax = S + 1, ay = h - S / 2 - 2, e = 0.28;
    const G = (dx, dy, zz = 0) => [ax + (dx - dy) * 16, ay + (dx + dy) * 8 - zz];
    const hx = eje === 'x' ? L / 2 : e, hy = eje === 'y' ? L / 2 : e;
    const alto = (s) => z - 5 * hash2(Math.floor(s * 6), Math.floor(z), 81) - (s < 0.15 || s > 0.85 ? 3 : 0);
    const piedra = (luz, s0) => (x, y) => {
      const fila = Math.floor(y / 4), k = Math.floor((x + (fila & 1) * 3) / 6);
      const junta = y % 4 === 0 || (x + (fila & 1) * 3) % 6 === 0;
      let col = junta ? c('#3e3a40') : c(['#7a7680', '#6c6874', '#86828a'][Math.floor(hash2(k, fila, 83) * 3)]);
      if (!junta && hash2(k, fila, 84) > 0.85) col = c('#4e6a34');
      return luz ? col : [col[0] * 0.66, col[1] * 0.66, col[2] * 0.74, 255];
    };
    // cara de delante (izquierda, iluminada) y de la derecha, columna a columna para que el borde de arriba quede roto
    const pasos = 24;
    for (let i = 0; i < pasos; i++) {
      const s0 = i / pasos, s1 = (i + 1) / pasos, z0 = alto(s0);
      if (eje === 'x') {
        const xa = -hx + 2 * hx * s0, xb = -hx + 2 * hx * s1;
        P.relleno([G(xa, hy), G(xb, hy), G(xb, hy, z0), G(xa, hy, z0)], piedra(true));
        P.relleno([G(xa, -hy, z0), G(xb, -hy, z0), G(xb, hy, z0), G(xa, hy, z0)], () => c('#9a96a0'));
      } else {
        const ya = -hy + 2 * hy * s0, yb = -hy + 2 * hy * s1;
        P.relleno([G(hx, ya), G(hx, yb), G(hx, yb, z0), G(hx, ya, z0)], piedra(false));
        P.relleno([G(-hx, ya, z0), G(hx, ya, z0), G(hx, yb, z0), G(-hx, yb, z0)], () => c('#8a8690'));
      }
    }
    if (eje === 'x') { const zz = alto(1); P.relleno([G(hx, hy), G(hx, -hy), G(hx, -hy, zz), G(hx, hy, zz)], piedra(false)); }
    else { const zz = alto(1); P.relleno([G(-hx, hy), G(hx, hy), G(hx, hy, zz), G(-hx, hy, zz)], piedra(true)); }
    // hiedra que cuelga
    for (let k = 0; k < 3; k++) {
      const s = rng(), [px, py] = eje === 'x' ? G(-hx + 2 * hx * s, hy, alto(s) - 1) : G(hx, -hy + 2 * hy * s, alto(s) - 1);
      const l = 2 + Math.floor(rng() * Math.min(10, z * 0.5));
      for (let q = 0; q < l; q++) P.set(px + (q % 3 === 2 ? 1 : 0), py + q, c(q % 2 ? '#3e6a2c' : '#4e7a34'));
    }
    return [P.lienzo(), ax, ay];
  },
  // Una columna de piedra (entera si es alta; si no, rota por arriba).
  columna(alto, rng) {
    const P = new Px(14, alto + 10), c = hex, cx = 7, base = alto + 7;
    P.elipse(cx, base - 1, 5, 2.2, c('#5c585f'));
    P.rect(cx - 3, base - alto, cx + 3, base - 2, c('#86828a'));
    P.linea(cx - 3, base - alto, cx - 3, base - 2, c('#a8a4ac'));
    P.linea(cx + 3, base - alto, cx + 3, base - 2, c('#5c585f'));
    for (let y = base - alto + 3; y < base - 2; y += 5) P.set(cx + 1, y, c('#6c6874'));
    if (alto > 30) { P.rect(cx - 4, base - alto - 2, cx + 4, base - alto, c('#9a96a0')); }
    else for (let x = cx - 3; x <= cx + 3; x++) if (rng() > 0.4) P.set(x, base - alto - 1, c('#86828a'));
    P.set(cx - 2, base - alto + 6, c('#4e7a34')); P.set(cx - 2, base - alto + 7, c('#3e6a2c'));
    P.contorno(c('#2a2630'));
    return [P.lienzo(), cx, base];
  },
  // Una telaraña tendida sobre el suelo (se pinta antes que los personajes).
  telarana(rng) {
    const r = 9 + Math.floor(rng() * 6), P = new Px(r * 2 + 2, r + 2), cx = r + 1, cy = r / 2 + 1, c = [220, 220, 230, 150];
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.283 + rng() * 0.3;
      P.linea(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r / 2, c);
    }
    for (let q = 3; q < r; q += 3) {
      for (let a = 0; a < 6.283; a += 0.12) if (hash2(Math.round(a * 10), q, 85) > 0.25) P.set(cx + Math.cos(a) * q, cy + Math.sin(a) * q / 2, [230, 230, 240, 120]);
    }
    return [P.lienzo(), cx, Math.round(cy)];
  },
  lapida(rng) {
    const P = new Px(12, 16), c = hex, inc = rng() > 0.6 ? (rng() > 0.5 ? 1 : -1) : 0;
    P.rect(2, 4, 8, 13, c('#7a7680'));
    P.elipse(5.5, 4.5, 3.5, 3, c('#7a7680'));
    P.rect(8, 5, 9, 13, c('#55515c'));
    P.linea(2, 4, 2, 13, c('#9a96a0'));
    P.linea(4, 7, 7, 7, c('#55515c')); P.linea(4, 9, 6, 9, c('#55515c'));
    if (rng() > 0.5) { P.set(3, 12, c('#4e7a34')); P.set(4, 12, c('#3e6a2c')); }
    P.contorno(c('#1a1420'));
    const cv = P.lienzo();
    if (!inc) return [cv, 6, 13];
    // torcida: se corre la parte de arriba un píxel hacia un lado
    const Q = crearLienzo(14, 16), q = Q.getContext('2d');
    q.drawImage(cv, 0, 8, 12, 8, 1, 8, 12, 8);
    q.drawImage(cv, 0, 0, 12, 8, 1 + inc, 0, 12, 8);
    return [Q, 7, 13];
  },
  cruz(rng) {
    const P = new Px(11, 18), c = hex;
    P.rect(4, 2, 6, 15, c('#7a7680'));
    P.rect(1, 5, 9, 7, c('#7a7680'));
    P.linea(4, 2, 4, 15, c('#9a96a0'));
    P.linea(6, 8, 6, 15, c('#55515c'));
    P.rect(3, 15, 7, 16, c('#55515c'));
    if (rng() > 0.5) P.set(5, 14, c('#4e7a34'));
    P.contorno(c('#1a1420'));
    return [P.lienzo(), 5, 16];
  },
  // La cripta: una caseta de piedra con tejado a dos aguas, una cruz encima y la puerta de hierro entornada.
  cripta() {
    const P = new Px(72, 70), c = hex, ax = 36, ay = 54;
    const G = (dx, dy, z = 0) => [ax + (dx - dy) * 16, ay + (dx + dy) * 8 - z];
    const L = 1, A = 22, T = 14;
    const piedra = (luz) => (x, y) => {
      const fila = Math.floor(y / 4), junta = y % 4 === 0 || (x + (fila & 1) * 3) % 6 === 0;
      const col = junta ? c('#3e3a40') : c(hash2(Math.floor(x / 6), fila, 86) > 0.5 ? '#7a7680' : '#6c6874');
      return luz ? col : [col[0] * 0.66, col[1] * 0.66, col[2] * 0.74, 255];
    };
    P.poligono([G(0, -L - 0.2, A + T), G(0, L + 0.2, A + T), G(-L - 0.2, L + 0.2, A), G(-L - 0.2, -L - 0.2, A)], c('#4a4652'));
    P.relleno([G(L, L), G(L, -L), G(L, -L, A), G(L, L, A)], piedra(false));
    P.relleno([G(-L, L), G(L, L), G(L, L, A), G(0, L, A + T), G(-L, L, A)], piedra(true));
    P.relleno([G(L + 0.2, -L - 0.2, A), G(L + 0.2, L + 0.2, A), G(0, L + 0.2, A + T), G(0, -L - 0.2, A + T)], () => c('#55515c'));
    // la puerta de hierro, entornada, con un resquicio morado
    P.poligono([G(-0.45, L), G(0.45, L), G(0.45, L, 15), G(0, L, 18), G(-0.45, L, 15)], c('#2a2830'));
    P.poligono([G(-0.1, L), G(0.05, L), G(0.05, L, 16), G(-0.1, L, 16)], c('#a35cf0'));
    P.linea(...G(-0.4, L, 8), ...G(0.4, L, 8), c('#4a4652'));
    // la cruz de arriba
    const [tx, ty] = G(0, L, A + T);
    P.rect(tx - 1, ty - 9, tx, ty, c('#86828a'));
    P.rect(tx - 3, ty - 7, tx + 2, ty - 6, c('#86828a'));
    P.contorno(c('#1a1420'));
    return [P.lienzo(), ax, ay];
  },
  // La tienda de lona de Bartolo, con un remiendo.
  tienda() {
    const P = new Px(48, 34), c = hex;
    P.poligono([[4, 27], [22, 4], [26, 4], [44, 23], [26, 31], [10, 31]], c('#8a8a5a'));
    P.poligono([[22, 4], [26, 4], [44, 23], [30, 30]], c('#6a6a42'));
    P.poligono([[12, 30], [22, 12], [26, 30]], c('#2a2418'));
    P.rect(30, 16, 34, 19, c('#a87a4a'));
    P.linea(22, 4, 4, 27, c('#a8a874'));
    P.linea(24, 0, 24, 5, c('#5a3e26'));
    P.set(25, 0, c('#c23b2c')); P.set(26, 0, c('#c23b2c')); P.set(25, 1, c('#c23b2c'));
    P.contorno(c('#1a1408'));
    return [P.lienzo(), 24, 30];
  },
  // La hoguera: un círculo de piedras con leña y llamas (el brillo lo pone el decorado).
  hoguera() {
    const P = new Px(18, 16), c = hex;
    for (let a = 0; a < 6.283; a += 0.7) P.rect(Math.round(9 + Math.cos(a) * 6) - 1, Math.round(12 + Math.sin(a) * 2.6), Math.round(9 + Math.cos(a) * 6), Math.round(12 + Math.sin(a) * 2.6) + 1, c('#6c6874'));
    P.linea(5, 12, 13, 10, c('#4a3420'), 2); P.linea(5, 10, 13, 12, c('#3a2818'), 2);
    P.poligono([[6, 11], [9, 2], [12, 11]], c('#ff9a3a'));
    P.poligono([[7.5, 11], [9, 5], [10.5, 11]], c('#ffe07a'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 9, 13];
  },
  pala() {
    const P = new Px(10, 22), c = hex;
    P.linea(4, 1, 4, 13, c('#8a6440'));
    P.rect(3, 0, 5, 1, c('#5a3e26'));
    P.poligono([[1, 13], [7, 13], [7, 18], [4, 21], [1, 18]], c('#8d939f'));
    P.linea(1, 13, 1, 18, c('#c0c4cc'));
    P.contorno(c('#1a1420'));
    return [P.lienzo(), 4, 18];
  },
  mochila() {
    const P = new Px(14, 14), c = hex;
    P.rect(2, 3, 11, 12, c('#7a5636'));
    P.rect(2, 3, 11, 5, c('#5a3e26'));
    P.rect(5, 7, 8, 9, c('#5a3e26'));
    P.set(6, 8, c('#e8c050'));
    P.linea(2, 3, 2, 12, c('#9a7048'));
    P.elipse(6.5, 2.5, 4, 1.5, c('#8a8a5a'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 7, 12];
  },
  // Un poste de la empalizada: un tronco con la punta afilada.
  poste(rng) {
    const H = 30 + Math.floor(rng() * 6), P = new Px(9, H + 4), c = hex;
    P.rect(2, 5, 6, H + 1, c('#5a4028'));
    P.linea(2, 5, 2, H + 1, c('#7a5a38'));
    P.linea(6, 5, 6, H + 1, c('#3e2c1c'));
    P.poligono([[2, 5], [4, 0], [6, 5]], c('#8a6a44'));
    P.linea(2, Math.round(H * 0.55), 6, Math.round(H * 0.55) - 1, c('#3a3e48'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 4, H + 1];
  },
  // El portón de Robledo, cerrado: dos hojas de tablas con flejes de hierro, mirando al camino.
  porton() {
    const P = new Px(20, 56), c = hex;
    for (let y = 0; y < 46; y++) {
      for (let x = 2; x < 18; x++) {
        const yy = y + Math.round((x - 2) * 0.5);
        P.set(x, yy, c(x % 4 === 1 ? '#3e2c1c' : x < 10 ? '#7a5636' : '#6a4a2e'));
      }
    }
    for (const y0 of [12, 32]) P.linea(2, y0, 17, y0 + 8, c('#3a3e48'), 2);
    P.linea(10, 4, 10, 49, c('#2a1c12'));
    P.set(8, 27, c('#e8c050')); P.set(12, 29, c('#e8c050'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 10, 50];
  },
  // El mismo portón, abierto hacia dentro: por el hueco se ve la calle de Robledo y sus faroles; las hojas, de canto.
  portonAbierto() {
    const P = new Px(30, 60), c = hex, b = 4;
    // el hueco: la calle de tierra que entra en el pueblo y, al fondo, la penumbra con dos ventanas encendidas
    for (let x = 2; x < 18; x++) {
      const y0 = b + Math.round((x - 2) * 0.5);
      for (let y = 0; y < 46; y++) {
        const k = y / 45, calle = k > 0.55 && Math.abs(x - 10) < 2 + (k - 0.55) * 16;
        P.set(x, y0 + y, c(calle ? (k > 0.8 ? '#7a5c3c' : '#5e4630') : k > 0.6 ? '#22302a' : '#18201e'));
      }
    }
    P.rect(6, b + 20, 7, b + 21, c('#ffd79a')); P.rect(13, b + 24, 13, b + 25, c('#ffc870'));
    // las hojas: la de la derecha queda tras la empalizada; la de la izquierda tapa un poco el hueco
    const hoja = (x0, ancho, y0) => {
      for (let i = 0; i < ancho; i++) {
        const x = x0 + i, yt = y0 - Math.round(i * 0.5);
        for (let y = 0; y < 46; y++) P.set(x, yt + y, c(i === 0 || i === ancho - 1 ? '#2e2014' : i % 3 === 1 ? '#3e2c1c' : '#4e3824'));
        for (const yy of [12, 32]) { P.set(x, yt + yy, c('#2a2e36')); P.set(x, yt + yy + 1, c('#2a2e36')); }
      }
    };
    hoja(17, 7, b + 8);
    hoja(2, 6, b);
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 10, 50 + b];
  },
  // Una torre de guardia: una plataforma de madera sobre cuatro patas, con tejadillo y un farol.
  torre() {
    const P = new Px(34, 74), c = hex, cx = 17, base = 70;
    for (const dx of [-11, -4, 5, 11]) P.rect(cx + dx - 1, base - 40, cx + dx, base - (dx === -4 || dx === 5 ? 3 : 0), c(dx < 0 ? '#5a4028' : '#3e2c1c'));
    P.linea(cx - 11, base - 10, cx + 11, base - 30, c('#4a3420'));
    P.linea(cx - 11, base - 30, cx + 11, base - 10, c('#4a3420'));
    P.poligono([[cx - 15, base - 40], [cx, base - 47], [cx + 15, base - 40], [cx, base - 33]], c('#7a5636'));
    P.poligono([[cx - 15, base - 40], [cx, base - 33], [cx, base - 30], [cx - 15, base - 37]], c('#5a3e26'));
    P.poligono([[cx, base - 33], [cx + 15, base - 40], [cx + 15, base - 37], [cx, base - 30]], c('#4a3420'));
    for (const dx of [-12, 12]) P.rect(cx + dx - 1, base - 58, cx + dx, base - 40, c('#5a4028'));
    P.poligono([[cx - 17, base - 58], [cx, base - 68], [cx + 17, base - 58], [cx, base - 52]], c('#6a4a2e'));
    P.poligono([[cx - 17, base - 58], [cx, base - 52], [cx, base - 50], [cx - 17, base - 56]], c('#4a3420'));
    P.rect(cx - 10, base - 46, cx - 7, base - 42, c('#ffe07a'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), cx, base];
  },
};
