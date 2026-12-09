'use strict';
/* La Costa: la playa de los cangrejos de bruma, con el muelle, el barco varado, tres balizas y la Bruma al este.
   Se genera píxel a píxel, como las imágenes del manual. El camino del suroeste lleva a Calanieve. */

const LIM_U = 925, LIM_V = 925;

Mapas.registrar('costa', () => {
  MW = 2000; MH = 1000; OX = 1000;
  const m = Object.assign({
    nombre: 'La Costa', lema: 'Cangrejos de bruma · niveles 1 a 6', MW, MH, OX, RW: MW / REJ, RH: MH / REJ, seguro: false, bruma: true,
    orillaU: new Float32Array(MW), praderaU: new Float32Array(MW),
    decor: [], balizas: [], nidos: [], chispas: [], jirones: [], npcs: [], luces: [], humos: [], salidas: [], entradas: {},
    limiteBruma: 330, limiteBrumaObjetivo: 330, faro: null,
  }, GenCosta);
  m.generar();
  return m;
});

const GenCosta = {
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
  // Partida nueva: solo la baliza del muelle está encendida y la Bruma cubre el este.
  reiniciar() {
    this.balizas.forEach((b, i) => { b.encendida = i === 0; b.progreso = 0; b.brillo = i === 0 ? 1 : 0; });
    this.limiteBruma = this.limiteBrumaObjetivo = 330;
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

  // ---------------------------------------------------------------- decorado
  colocarDecorado() {
    const rng = generadorSemilla(77);
    const ocupado = [];
    const lejos = (x, y, r) => ocupado.every(([ox, oy, orr]) => Math.hypot(x - ox, y - oy) > r + orr);
    const marcar = (x, y, r) => ocupado.push([x, y, r]);
    const pt = this.puntoCosta.bind(this);

    // balizas: la primera está encendida
    [[-700, 105, true], [25, 140, false], [715, 130, false]].forEach(([u, D, on], i) => {
      const [x, y] = pt(u, D);
      this.balizas.push({ x, y, encendida: on, progreso: 0, brillo: on ? 1 : 0, nombre: ['Baliza del muelle', 'Baliza del naufragio', 'Baliza de la Bruma'][i],
        despeja: i === 2 });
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
      const [cv, ax, ay] = Props.barco();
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
        const x = m.x0 + dx, y = m.y0 + dy, [cv, ax, ay] = t === 'caja' ? Props.caja() : Props.barril();
        this.decor.push({ tipo: t, x, y, cv, ax, ay, radio: 0.4 });
        marcar(x, y, 0.8);
      }
    }

    // cartel del camino a Calanieve; al final del camino se sale hacia el pueblo
    {
      const v = 880, u = this.caminoU(v) + 26, [x, y] = desproy(u, v);
      const cv = sprite(SPR.cartel, PAL.cartel);
      this.cartel = { x, y, texto: 'Calanieve' };
      this.decor.push({ tipo: 'cartel', x, y, cv, ax: Math.floor(cv.width / 2), ay: cv.height - 2, radio: 0.35 });
      const [sx, sy] = desproy(this.caminoU(918), 918), [ex, ey] = desproy(this.caminoU(858), 858);
      this.salidas.push({ x: sx, y: sy, r: 1.2, destino: 'calanieve', entrada: 'costa', nombre: 'Calanieve' });
      this.entradas.pueblo = { x: ex, y: ey, dir: [-1, -1] };
    }

    // rocas: en la orilla, en la arena y en la hierba
    const rocas = (n, Dmin, Dmax, estilo, smin, smax) => {
      for (let k = 0, intentos = 0; k < n && intentos < n * 30; intentos++) {
        const u = -LIM_U + 30 + rng() * (LIM_U * 2 - 60), D = Dmin(u) + rng() * (Dmax(u) - Dmin(u));
        const [x, y] = pt(u, D), s = Math.round(smin + rng() * (smax - smin)), r = s / 18;
        if (!lejos(x, y, r + 0.9)) continue;
        if (Math.abs(u - this.caminoU(this.orilla(u) + D)) < 20) continue;
        const [cv, ax, ay] = Props.roca(s, rng, estilo);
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
      const [cv, ax, ay] = Props.mata(rng);
      this.decor.push({ tipo: 'mata', x, y, cv, ax, ay, radio: 0 });
      k++;
    }
    for (const o of this.decor) o.clave = (o.x + o.y) * 8;
  },
  // Mientras se genera, el mapa aún no es el que usa Mundo: su propia rejilla dice por dónde se anda.
  terreno(x, y) { return Mundo.terreno.call(this, x, y); },

  // ---------------------------------------------------------------- agua animada y jirones de Bruma
  generarAgua() {
    const rng = generadorSemilla(9);
    for (let n = 0; n < 1600; n++) {
      const gx = Math.floor(rng() * MW), gy = Math.floor(rng() * (this.orillaU[gx] - 8));
      if (gy < 0) continue;
      this.chispas.push([gx, gy, rng() * 6.28, 0.6 + rng() * 1.4]);
    }
  },
  generarBruma() {
    const rng = generadorSemilla(31);
    for (let n = 0; n < 46; n++) {
      const borde = n < 14 ? 'izq' : n < 26 ? 'abajo' : 'este';
      let u, v;
      if (borde === 'izq') { u = -1000 + rng() * 160; v = rng() * 1000; }
      else if (borde === 'abajo') { u = -1000 + rng() * 2000; v = 870 + rng() * 140; }
      else { u = 300 + rng() * 720; v = 150 + rng() * 820; }
      const j = { u, v, tex: Math.floor(rng() * 3), vel: 4 + rng() * 8, fase: rng() * 6 };
      if (borde === 'izq') Object.assign(j, { modo: 'mece', u0: u, v0: v, amp: 24 });
      else if (borde === 'abajo') Object.assign(j, { k: 1, u0: -1060, u1: 1060 });
      else Object.assign(j, { k: 0.4, u0: 300, u1: 1060, este: true, sube: true });
      this.jirones.push(j);
    }
  },
};
