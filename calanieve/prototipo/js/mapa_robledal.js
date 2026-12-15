'use strict';
/* El Robledal Negro (fase 3c): la mazmorra del Bosque de Robledo, al otro lado del portón del este de Robledo. Como las
   cuevas marinas, se arma al azar cada vez que se entra: claros hechos a mano (la entrada, el campamento de Miguel y dos
   de estos tres: el claro de los huesos, la charca negra y las raíces; un escondite de bandidos a un lado y la antesala)
   unidos por sendas entre la espesura, hasta la guarida de la Bestia de Robledo, al pie de un roble hueco enorme.
   Bajo los robles negros no llega la luz: solo se ve lo que alumbran el personaje, las balizas, las setas que brillan y
   las luciérnagas. Usa el motor de las cuevas (mapa_cuevas.js): aquí van los claros, el suelo, los árboles y la guarida. */

const TAM_CLARO = { entrada: 5, campamento: 5.8, huesos: 6.2, charca: 6.6, raices: 6.8, escondite: 4.2, antesala: 5.2, guarida: 9.5 };

Mapas.registrar('guarida', semilla => {
  const m = Object.assign({
    nombre: 'El Robledal Negro', lema: 'La guarida de la Bestia · niveles 14 a 16', seguro: false, bruma: false, oscuro: true,
    colorPolvo: ['#2e2a22', '#3a3428', '#24301e'], ambiente: 'bosque',
    decor: [], balizas: [], nidos: [], chispas: [], jirones: [], npcs: [], luces: [], humos: [], salidas: [], entradas: {},
    carteles: [], cofres: [],
  }, GenCuevas, GenRobledal);
  m.generar(semilla);
  return m;
}, () => Juego.semillaGuarida());

const GenRobledal = {
  // Partida nueva (o vuelta a una guardada): la baliza de la antesala se apaga, el cofre se cierra y la guarida se abre.
  reiniciar() {
    this.balizas.forEach(b => { if (!b.fija) { b.encendida = false; b.progreso = 0; b.brillo = 0; } });
    for (const c of this.cofres) c.abierto = false;
    this.abrirGuarida();
  },

  // ---------------------------------------------------------------- el plano: claros y sendas (en baldosas)
  // De izquierda a derecha de la pantalla: la entrada, el campamento de Miguel y otros dos claros en un orden al azar,
  // la antesala y la guarida. De un claro del medio cuelga el escondite de los bandidos.
  planear() {
    const rng = this.rng, salas = [], pasillos = [];
    const otros = ['huesos', 'charca', 'raices'].sort(() => rng() - 0.5).slice(0, 2);
    const orden = ['entrada', ...['campamento', ...otros].sort(() => rng() - 0.5), 'antesala', 'guarida'];
    const libre = (x, y, r, salvo) => salas.every((q, j) => j === salvo || Math.hypot(q.x - x, q.y - y) > q.r + r + 6);
    orden.forEach((tipo, k) => {
      const r = TAM_CLARO[tipo] * (tipo === 'guarida' ? 1 : 0.92 + rng() * 0.16);
      let x = 0, y = 0;
      if (k > 0) {
        const p = salas[k - 1], s = p.x + p.y, ultima = tipo === 'guarida';
        // entre +x (abajo a la derecha) y −y (arriba a la derecha), sin alejarse mucho de la fila del medio; a la guarida
        // se entra por delante, porque el roble hueco está al fondo
        const lo = !ultima && s < -6 ? -Math.PI / 4 : -Math.PI / 2, hi = ultima || s > 6 ? -Math.PI / 4 : 0;
        for (let i = 0; i < 60; i++) {
          const a = lo + rng() * (hi - lo), L = p.r + r + 5 + rng() * 3;
          x = p.x + Math.cos(a) * L; y = p.y + Math.sin(a) * L;
          if (libre(x, y, r, k - 1)) break;
        }
        pasillos.push(this.pasillo(p, { x, y }, ultima));
      }
      salas.push(this.sala(tipo, x, y, r));
    });
    // el escondite: hacia arriba o hacia abajo de la pantalla, lejos de los otros claros y sendas
    const r = TAM_CLARO.escondite;
    busca: for (const k of [1, 2, 3].sort(() => rng() - 0.5)) {
      const p = salas[k];
      for (const a of [Math.PI / 4, -3 * Math.PI / 4].sort(() => rng() - 0.5)) {
        const L = p.r + r + 5 + rng() * 2, x = p.x + Math.cos(a) * L, y = p.y + Math.sin(a) * L;
        if (!libre(x, y, r, k)) continue;
        const pas = this.pasillo(p, { x, y }, true);
        let roza = false;
        for (let t = p.r + 2.5; t < L - r && !roza; t += 0.5) {
          const qx = p.x + Math.cos(a) * t, qy = p.y + Math.sin(a) * t;
          roza = pasillos.some(o => distPolilinea(qx, qy, o.puntos) < o.ancho / 2 + pas.ancho / 2 + 2.5) ||
            salas.some((q, j) => j !== k && Math.hypot(q.x - qx, q.y - qy) < q.r * 1.25 + 2.5);
        }
        if (roza) continue;
        const t = this.sala('escondite', x, y, r);
        t.desde = { x: p.x, y: p.y };
        salas.push(t);
        pasillos.push(pas);
        break busca;
      }
    }
    this.salas = salas;
    this.pasillos = pasillos;
  },
  sala(tipo, x, y, r) {
    const rng = this.rng, circulos = [[x, y, r]];
    if (tipo !== 'guarida' && tipo !== 'escondite' && tipo !== 'entrada') {
      for (let i = 0, n = 1 + Math.floor(rng() * 2); i < n; i++) {
        const a = rng() * 6.283, d = r * (0.35 + rng() * 0.2), rr = r * (0.45 + rng() * 0.15);
        circulos.push([x + Math.cos(a) * d, y + Math.sin(a) * d, rr]);
      }
    }
    return { tipo, x, y, r, circulos, pozas: [] };
  },

  // ---------------------------------------------------------------- espesura, suelo y agua (medias baldosas)
  rasterizar() {
    const { NI, NJ, X0, Y0, sem, rng } = this, C = new Uint8Array(NI * NJ), S = new Int8Array(NI * NJ).fill(-1);
    for (let j = 0; j < NJ; j++) {
      for (let i = 0; i < NI; i++) {
        const x = X0 + (i + 0.5) * CELDA, y = Y0 + (j + 0.5) * CELDA, k = j * NI + i;
        const b = 0.3 * (ruido2(x / 2.1, y / 2.1, sem) - 0.5) + 0.14 * (ruido2(x / 0.8, y / 0.8, sem + 1) - 0.5);
        for (let n = 0; n < this.salas.length && S[k] < 0; n++) {
          for (const [cx, cy, r] of this.salas[n].circulos) if (Math.hypot(x - cx, y - cy) < r * (1 + b)) { S[k] = n; break; }
        }
        if (S[k] >= 0 || this.pasillos.some(p => distPolilinea(x, y, p.puntos) < p.ancho / 2 + b * 2)) C[k] = 1;
      }
    }
    // el agua: la charca negra (honda en el centro) y, a veces, un charco en la antesala
    for (const s of this.salas) {
      if (s.tipo === 'charca') {
        const a = rng() * 6.283, d = s.r * 0.15 * rng();
        s.pozas.push({ x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, r: s.r * (0.4 + rng() * 0.1), honda: 0.45 });
      } else if (s.tipo === 'antesala' && rng() < 0.5) {
        const a = rng() * 6.283;
        s.pozas.push({ x: s.x + Math.cos(a) * s.r * 0.45, y: s.y + Math.sin(a) * s.r * 0.45, r: 2, honda: -1 });
      }
    }
    for (let j = 0; j < NJ; j++) {
      for (let i = 0; i < NI; i++) {
        const k = j * NI + i, n = S[k];
        if (n < 0 || !C[k]) continue;
        const s = this.salas[n], x = X0 + (i + 0.5) * CELDA, y = Y0 + (j + 0.5) * CELDA, b = 0.25 * (ruido2(x / 1.7, y / 1.7, sem + 2) - 0.5);
        for (const p of s.pozas) {
          const d = Math.hypot(x - p.x, y - p.y) / p.r + b;
          if (d < p.honda) C[k] = 3; else if (d < 1 && C[k] === 1) C[k] = 2;
        }
      }
    }
    this.celdas = C;
    this.salaDe = S;
  },

  // ---------------------------------------------------------------- el suelo pintado píxel a píxel
  // Hojarasca y musgo en los claros, tierra pisada en las sendas, agua negra en la charca y, alrededor, la espesura: un
  // muro de matas oscuras que se ve más alto al fondo (con hojas que cuelgan) y bajito delante.
  generarSuelo() {
    const { NI, NJ, X0, Y0, sem } = this, C = this.celdas, S = this.salaDe, K = new Uint8Array(MW * MH), SS = new Int8Array(MW * MH);
    for (let gy = 0; gy < MH; gy++) {
      const b = gy / 8;
      for (let gx = 0; gx < MW; gx++) {
        const a = (gx - OX) / 16, i = Math.floor(a + b - 2 * X0), j = Math.floor(b - a - 2 * Y0), p = gy * MW + gx;
        const fuera = i < 0 || j < 0 || i >= NI || j >= NJ;
        K[p] = fuera ? 0 : C[j * NI + i];
        SS[p] = fuera ? -1 : S[j * NI + i];
      }
    }
    this.K = K;
    const [N1, N2, N3] = camposRuido(MW, MH, [sem + 11, sem + 13, sem + 17], (gx, gy, s) => 0.6 * ruido2(gx / 36, gy / 18, s) + 0.4 * ruido2(gx / 10, gy / 5, s + 1));
    const QW = MW / 4 + 2;
    const muestra = (F, gx, gy) => {
      const k0 = (gy >> 2) * QW + (gx >> 2), k1 = k0 + QW, fx = (gx & 3) / 4, fy = (gy & 3) / 4;
      const a = F[k0] + (F[k0 + 1] - F[k0]) * fx, c = F[k1] + (F[k1 + 1] - F[k1]) * fx;
      return a + (c - a) * fy;
    };
    const P = new Px(MW, MH), d = P.d;
    const ESPESURA = ['#090d09', '#0c120b', '#10180e'].map(hex), HOJA = ['#2a2219', '#31281c', '#3a3020'].map(hex);
    const MUSGO = ['#1c2a17', '#22331b', '#2a3d20'].map(hex), SENDA = ['#382e21', '#413628', '#4a3e2e'].map(hex);
    const BAJA = ['#132020', '#172826', '#1c302d'].map(hex), HONDA = ['#070c0c', '#091111', '#0c1615'].map(hex);
    const ORILLA = hex('#3a4a42'), RAIZ = hex('#1e170f'), SETA = hex('#cfc4a8'), HOJA_ROJA = hex('#5a2a1a');
    // si hay espesura cerca (sobre todo detrás), el suelo se ve más oscuro
    const AO = [[0, -3], [0, -6], [0, -10], [-6, 0], [6, 0], [0, 3], [-3, -2], [3, -2]];
    for (let gy = 0; gy < MH; gy++) {
      for (let gx = 0; gx < MW; gx++) {
        const p = gy * MW + gx, t = K[p], o = p * 4, rnd = hash2(gx, gy, sem);
        let c, k = 1;
        if (t === 0) c = ESPESURA[rnd < 0.1 ? 0 : rnd > 0.9 ? 2 : 1];
        else {
          const q = muestra(N2, gx, gy) + 0.12 * (rnd - 0.5);
          if (t === 1) {
            const senda = SS[p] < 0;
            c = (senda ? SENDA : muestra(N1, gx, gy) > 0.55 ? MUSGO : HOJA)[q > 0.58 ? 2 : q < 0.42 ? 0 : 1];
            // raíces finas que cruzan el suelo y alguna hoja roja o una setita
            const r3 = muestra(N3, gx, gy);
            if (!senda && Math.abs(r3 - 0.5) < 0.012 && hash2(gx >> 1, gy, sem + 3) < 0.7) c = RAIZ;
            if (rnd > 0.994) c = SETA; else if (rnd < 0.004) c = HOJA_ROJA;
            let ao = 0;
            for (const [dx, dy] of AO) if (K[p + dy * MW + dx] === 0) ao++;
            k = 1 - 0.07 * ao;
          } else if (t === 2) {
            c = BAJA[q > 0.6 ? 2 : q < 0.4 ? 0 : 1];
            if (K[p - 1] === 1 || K[p + 1] === 1 || K[p - MW] === 1 || K[p + MW] === 1) c = ORILLA;
          } else c = HONDA[q > 0.6 ? 2 : q < 0.4 ? 0 : 1];
        }
        d[o] = c[0] * k; d[o + 1] = c[1] * k; d[o + 2] = c[2] * k; d[o + 3] = 255;
      }
    }
    // la espesura por columnas: al fondo de cada claro, una pared de matas con hojas que cuelgan; delante, el borde
    // de las matas, bajito, para que no tape al personaje
    const MATA = ['#16220f', '#1b2a13', '#213217', '#28401c'].map(hex), SOMBRA = 0.72;
    const pinta = (gx, gy, col, f = 1) => { const o = (gy * MW + gx) * 4; d[o] = col[0] * f; d[o + 1] = col[1] * f; d[o + 2] = col[2] * f; };
    for (let gx = 0; gx < MW; gx++) {
      for (let gy = 1; gy < MH; gy++) {
        const arriba = K[(gy - 1) * MW + gx], aqui = K[gy * MW + gx];
        if (arriba === 0 && aqui !== 0) {
          // pared del fondo: sube unos píxeles desde el borde, más clara abajo, con bultos de hojas
          const alto = 7 + Math.round(6 * ruido2(gx / 9, gy / 9, sem + 5));
          for (let h = 1; h <= alto && gy - h >= 0; h++) {
            if (K[(gy - h) * MW + gx] !== 0) break;
            const r = hash2(gx, gy - h, sem + 6), l = 1 - h / alto + (r - 0.5) * 0.5;
            pinta(gx, gy - h, MATA[l > 0.75 ? 3 : l > 0.45 ? 2 : l > 0.15 ? 1 : 0]);
          }
          // y su sombra sobre el suelo
          for (let h = 0; h < 2 && gy + h < MH; h++) if (K[(gy + h) * MW + gx] !== 0) {
            const o = ((gy + h) * MW + gx) * 4;
            d[o] *= SOMBRA; d[o + 1] *= SOMBRA; d[o + 2] *= SOMBRA;
          }
        } else if (arriba !== 0 && aqui === 0) {
          // borde de delante: las copas de las matas, un poco más claras
          for (let h = 0; h < 4 && gy + h < MH; h++) {
            if (K[(gy + h) * MW + gx] !== 0) break;
            const r = hash2(gx, gy + h, sem + 7);
            pinta(gx, gy + h, MATA[h === 0 ? (r > 0.5 ? 3 : 2) : r > 0.6 ? 2 : 1]);
          }
        }
      }
    }
    this.pintarBoca(P);
    this.suelo = P.lienzo();
  },
  // La senda de vuelta a Robledo: un hueco en la espesura del fondo de la entrada, con la tierra que sigue.
  pintarBoca(P) {
    const B = this.boca, d = P.d, [u, v] = proy(B.x, B.y), cx = Math.round(u + OX), cy = Math.round(v);
    const SENDA = ['#382e21', '#413628'].map(hex);
    for (let y = cy - 34; y <= cy + 2; y++) {
      const w = 7 + (cy - y) * 0.08;
      for (let x = Math.round(cx - w); x <= cx + w; x++) {
        if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
        const o = (y * MW + x) * 4, c = SENDA[hash2(x, y, 31) < 0.5 ? 0 : 1], k = 0.55 + 0.45 * (1 - (cy - y) / 36);
        d[o] = c[0] * k; d[o + 1] = c[1] * k; d[o + 2] = c[2] * k;
      }
    }
  },

  // ---------------------------------------------------------------- árboles, claros y la guarida
  colocarDecorado() {
    const rng = this.rng, ocupado = [], S = this.salas;
    const lejos = (x, y, r) => ocupado.every(([ox, oy, orr]) => Math.hypot(x - ox, y - oy) > r + orr);
    const marcar = (x, y, r) => ocupado.push([x, y, r]);
    for (const p of this.pasillos) {
      for (let i = 0; i < p.puntos.length - 1; i++) {
        const [ax, ay] = p.puntos[i], [bx, by] = p.puntos[i + 1], L = Math.hypot(bx - ax, by - ay);
        for (let t = 0; t <= L; t += 1) marcar(ax + (bx - ax) * t / L, ay + (by - ay) * t / L, p.ancho / 2 - 0.3);
      }
    }
    const seco = (x, y, r) => {
      if (this.celda(x, y) !== 1) return false;
      for (let a = 0; a < 6.283; a += 0.785) if (this.celda(x + Math.cos(a) * r, y + Math.sin(a) * r) !== 1) return false;
      return true;
    };
    const sitio = (s, dmin, dmax, r, sep = r) => {
      for (let i = 0; i < 160; i++) {
        const a = rng() * 6.283, d = s.r * (dmin + rng() * (dmax - dmin)), x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
        if (seco(x, y, r + 0.3) && lejos(x, y, sep)) return [x, y];
      }
      return null;
    };
    const poner = (tipo, x, y, [cv, ax, ay], radio, extra) => {
      const o = Object.assign({ tipo, x, y, cv, ax, ay, radio }, extra);
      this.decor.push(o);
      return o;
    };
    const nido = (x, y, tipo, nivel, cantidad, elite) => {
      this.nidos.push({ x, y, zona: 3, u: (x - y) * 16, tipo, vivos: 0, espera: 0, elite, nivel, cantidad });
      marcar(x, y, 1.6);
    };
    const sitioNido = (s, dmin, dmax) => {
      for (let i = 0; i < 200; i++) {
        const a = rng() * 6.283, d = s.r * (dmin + rng() * (dmax - dmin)), x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
        if (seco(x, y, 1) && this.nidos.every(n => Math.hypot(n.x - x, n.y - y) > 3.6)
          && this.balizas.every(b => Math.hypot(b.x - x, b.y - y) > 3)
          && this.decor.every(o => !o.radio || Math.hypot(o.x - x, o.y - y) > o.radio + 0.9)) return [x, y];
      }
      return null;
    };
    const baliza = (x, y, nombre, fija) => {
      const b = { x, y, encendida: fija, progreso: 0, brillo: fija ? 1 : 0, nombre, fija };
      this.balizas.push(b);
      this.decor.push({ tipo: 'baliza', x, y, radio: 0.42, baliza: b });
      marcar(x, y, 1.8);
    };
    const cartel = (x, y, texto) => {
      const cv = sprite(SPR.cartel, PAL.cartel);
      poner('cartel', x, y, [cv, Math.floor(cv.width / 2), cv.height - 2], 0.35);
      this.carteles.push({ x, y, texto });
      marcar(x, y, 0.8);
    };
    // setas que brillan (azuladas) y luciérnagas (verdosas): las luces del robledal
    const seta = (x, y) => {
      poner('seta', x, y, PropsRobledal.setas(rng), 0, { brillos: [[0, -4, 9, '#7ae8d0', 0.6]] });
      this.luces.push({ x, y, r: 30, color: '#5ad8c0', k: 0.6, fase: rng() * 6, z: 4 });
      marcar(x, y, 0.5);
    };
    const setas = (s, n) => { for (let k = 0; k < n; k++) { const q = sitio(s, 0.55, 0.95, 0.3, 0.6); if (q) seta(q[0], q[1]); } };
    const luciernagas = (s, n) => {
      for (let k = 0; k < n; k++) {
        const a = rng() * 6.283, dd = s.r * (0.2 + rng() * 0.7);
        this.luces.push({ x: s.x + Math.cos(a) * dd, y: s.y + Math.sin(a) * dd, r: 14, color: '#c8f07a', k: 3, fase: rng() * 6, z: 14 + rng() * 10 });
      }
    };
    const cosas = (s, n, tipo, hacer, radio, sep = 0.7) => {
      for (let k = 0; k < n; k++) {
        const q = sitio(s, 0.35, 0.95, radio, sep);
        if (!q) break;
        poner(tipo, q[0], q[1], hacer(), radio);
        marcar(q[0], q[1], radio + 0.4);
      }
    };
    const cofre = (x, y, rico) => {
      const c = { x, y, abierto: false, rico, nivel: rico ? 16 : 15 };
      this.cofres.push(c);
      this.decor.push({ tipo: 'cofre', x, y, radio: 0.4, cofre: c });
      marcar(x, y, 1);
    };

    // la entrada: la senda de vuelta a Robledo (con algo de luna) y la baliza del robledal, siempre encendida
    {
      const s = S[0], b = this.boca, dx = s.x - b.x, dy = s.y - b.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      this.salidas.push({ x: b.x + ux * 0.5, y: b.y + uy * 0.5, r: 1.2, destino: 'robledo', entrada: 'guarida', nombre: 'Robledo' });
      this.entradas.robledo = { x: b.x + ux * 2.2, y: b.y + uy * 2.2, dir: [ux, uy] };
      this.luces.push({ x: b.x + ux, y: b.y + uy, r: 70, color: '#8ab0d0', k: 0.2, fase: 0, z: 0 });
      cartel(b.x + ux * 2 + uy * 1.6, b.y + uy * 2 - ux * 1.6, 'Robledo');
      const q = sitio(s, 0, 0.35, 0.6, 1) || [s.x, s.y];
      baliza(q[0], q[1], 'Baliza del Robledal', true);
      this.inicio = { x: q[0] + 1.2, y: q[1] + 0.7 };
      setas(s, 2);
    }
    const nivel = k => (k <= 2 ? [14, 15] : [15, 16]);
    S.forEach((s, k) => {
      if (s.tipo === 'campamento') {
        // el campamento de Miguel: la hoguera apagada, su chubasquero colgado de una rama, el farol roto y una página
        // de su cuaderno; los lobos de la Bestia rondan cerca
        const h = sitio(s, 0, 0.3, 0.6, 1) || [s.x, s.y];
        poner('hoguera', h[0], h[1], PropsRobledal.cenizas(), 0.45);
        marcar(h[0], h[1], 1.2);
        const ch = sitio(s, 0.3, 0.6, 0.4, 0.6);
        if (ch) { poner('chubasquero', ch[0], ch[1], PropsRobledal.chubasquero(), 0.3); marcar(ch[0], ch[1], 0.7); }
        const f = sitio(s, 0.2, 0.5, 0.3, 0.5);
        if (f) { poner('farolRoto', f[0], f[1], PropsRobledal.farolRoto(), 0); marcar(f[0], f[1], 0.4); }
        const pg = [h[0] + 0.9, h[1] + 0.5], n = { id: 'cuaderno', x: pg[0], y: pg[1], t: 0, volteado: false };
        this.npcs.push(n);
        this.decor.push({ tipo: 'npc', npc: n, x: n.x, y: n.y, radio: 0 });
        this.campamento = { x: h[0], y: h[1] };
        marcar(pg[0], pg[1], 0.8);
        const q = sitioNido(s, 0.5, 0.9);
        if (q) nido(q[0], q[1], 'lobo', nivel(k), [3, 4], 0.35);
        setas(s, 2); luciernagas(s, 4);
      } else if (s.tipo === 'huesos') {
        // el comedero de la Bestia: huesos, una calavera de ciervo y un árbol seco; dos manadas de lobos
        cosas(s, 5, 'huesos', () => PropsRobledal.huesos(rng), 0);
        cosas(s, 1, 'arbolSeco', () => PropsBosque.arbolSeco(rng), 0.35);
        for (let n = 0; n < 2; n++) { const q = sitioNido(s, 0, 0.8); if (q) nido(q[0], q[1], 'lobo', nivel(k), n ? [2, 3] : [3, 4], 0.35); }
        setas(s, 2); luciernagas(s, 3);
      } else if (s.tipo === 'charca') {
        // la charca negra: árboles secos en la orilla, telarañas y arañas que bajan de las ramas
        cosas(s, 3, 'arbolSeco', () => PropsBosque.arbolSeco(rng), 0.35, 1);
        cosas(s, 3, 'telarana', () => PropsBosque.telarana(rng), 0, 0.8);
        for (let n = 0; n < 2; n++) { const q = sitioNido(s, 0.5, 0.95); if (q) nido(q[0], q[1], 'arana', nivel(k), [2, 3], 0.35); }
        setas(s, 3); luciernagas(s, 5);
      } else if (s.tipo === 'raices') {
        // raíces enormes que salen del suelo, como arcos (hay que rodearlas); lobos y arañas
        cosas(s, 4, 'raiz', () => PropsRobledal.raiz(rng), 0.6, 1);
        const q1 = sitioNido(s, 0, 0.7), q2 = sitioNido(s, 0.3, 0.9);
        if (q1) nido(q1[0], q1[1], 'lobo', nivel(k), [2, 3], 0.35);
        if (q2) nido(q2[0], q2[1], 'arana', nivel(k), [2, 3], 0.35);
        setas(s, 2); luciernagas(s, 3);
      } else if (s.tipo === 'escondite') {
        // el escondite de los bandidos: el cofre al fondo, guardado por un élite
        const dx = s.x - s.desde.x, dy = s.y - s.desde.y, L = Math.hypot(dx, dy) || 1;
        const fx = s.x + dx / L * s.r * 0.5, fy = s.y + dy / L * s.r * 0.5;
        const c = seco(fx, fy, 0.9) ? [fx, fy] : sitio(s, 0.2, 0.6, 0.6, 0.5);
        if (c) cofre(c[0], c[1], true);
        const g = sitioNido(s, 0, 0.35) || [s.x, s.y];
        nido(g[0], g[1], 'bandido', [15, 16], [1, 2], 1);
        setas(s, 2);
      } else if (s.tipo === 'antesala') {
        // la última baliza antes de la guarida, con un cartel al principio de la senda
        const b = sitio(s, 0, 0.3, 0.7, 1.2) || [s.x, s.y];
        baliza(b[0], b[1], 'Baliza de la guarida', false);
        const q = sitioNido(s, 0.35, 0.85);
        if (q) nido(q[0], q[1], rng() < 0.5 ? 'bandido' : 'lobo', [15, 16], [2, 3], 0.4);
        cosas(s, 2, 'huesos', () => PropsRobledal.huesos(rng), 0);
        const pas = this.pasillos.find(p => p.puntos[0][0] === s.x && p.puntos[0][1] === s.y);
        if (pas) {
          const [bx, by] = pas.puntos[1], dx = bx - s.x, dy = by - s.y, L = Math.hypot(dx, dy) || 1;
          for (const lado of [1, -1]) {
            const kx = s.x + dx / L * (s.r * 0.75) - dy / L * 1.9 * lado, ky = s.y + dy / L * (s.r * 0.75) + dx / L * 1.9 * lado;
            if (seco(kx, ky, 0.4)) { cartel(kx, ky, 'La guarida de la Bestia'); break; }
          }
        }
        setas(s, 2); luciernagas(s, 2);
      } else if (s.tipo === 'guarida') this.guaridaBestia(s, poner, marcar, sitio);
    });
    this.arboleda(poner);
    for (const o of this.decor) if (o.clave === undefined) o.clave = (o.x + o.y) * 8;
    // el camino de la misión: los centros de los claros y las esquinas de las sendas, de la entrada a la guarida
    this.ruta = [];
    for (let k = 0; k < S.length && S[k].tipo !== 'escondite'; k++) {
      if (k > 0) for (const p of this.pasillos[k - 1].puntos.slice(1, -1)) this.ruta.push({ x: p[0], y: p[1] });
      this.ruta.push({ x: S[k].x, y: S[k].y });
    }
  },
  // Los árboles de la espesura: robles negros detrás de cada claro (altos, se ven a través si tapan al personaje) y
  // matas bajas delante, para que no tapen el claro.
  arboleda(poner) {
    const rng = this.rng, puestos = [];
    const suelo = (x, y) => this.celda(x, y) === 1 || this.celda(x, y) === 2;
    for (let n = 0; n < 2600 && puestos.length < 340; n++) {
      const x = this.X0 + rng() * this.NI * CELDA, y = this.Y0 + rng() * this.NJ * CELDA;
      if (this.celda(x, y) !== 0 || this.celda(x - 0.4, y - 0.4) !== 0) continue;
      let cerca = false;
      for (let a = 0; a < 6.283 && !cerca; a += 0.785) if (suelo(x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4)) cerca = true;
      if (!cerca || puestos.some(([px, py, r]) => Math.hypot(px - x, py - y) < r)) continue;
      // el suelo, ¿delante (más abajo en la pantalla) o detrás?
      const delante = suelo(x + 0.9, y + 0.9) || suelo(x + 1.6, y + 0.2) || suelo(x + 0.2, y + 1.6);
      const detras = suelo(x - 0.9, y - 0.9) || suelo(x - 1.6, y - 0.2) || suelo(x - 0.2, y - 1.6);
      if (delante && !detras) {
        const seco = rng() < 0.18, [cv, ax, ay] = seco ? PropsBosque.arbolSeco(rng) : PropsRobledal.robleNegro(Math.floor(rng() * 1e6));
        poner('arbol', x, y, [cv, ax, ay], 0, { tapa: true });
        puestos.push([x, y, 1.25]);
      } else if (detras) {
        poner('mata', x, y, PropsRobledal.mata(rng), 0);
        puestos.push([x, y, 0.9]);
      }
    }
  },
  // La guarida: el roble hueco enorme al fondo (de su boca sale la Bestia), troncos gruesos alrededor (contra los que se
  // estrella cuando embiste) y huesos por el suelo. Una luz de luna morada deja ver la pelea.
  guaridaBestia(s, poner, marcar, sitio) {
    const rng = this.rng, t = s.r * 0.62, hx = s.x - t * Math.SQRT1_2, hy = s.y - t * Math.SQRT1_2, H = PropsRobledal.robleHueco();
    poner('robleHueco', hx, hy, [H.cv, H.ax, H.ay], 0, { brillos: H.brillos, tapa: true });
    for (const [du, dv, r] of [[-30, -4, 1.1], [0, -8, 1.2], [30, -4, 1.1]]) {
      const [dx, dy] = desproy(du, dv);
      this.decor.push({ tipo: 'choque', x: hx + dx, y: hy + dy, radio: r });
    }
    marcar(hx, hy, 3);
    this.luces.push({ x: s.x, y: s.y, r: 118, color: '#8a6ac8', k: 0.25, fase: 0, z: 0 });
    this.luces.push({ x: hx + 1, y: hy + 1, r: 40, color: '#c060f0', k: 1.2, fase: 0, z: 20 });
    // los troncos: en corro, lejos de la senda de entrada y del roble hueco
    const P = this.puertaArena(s), troncos = [];
    const a0 = rng() * 6.283;
    for (let k = 0; k < 7 && troncos.length < 4; k++) {
      const a = a0 + k / 7 * 6.283, dd = s.r * (0.5 + rng() * 0.12), x = s.x + Math.cos(a) * dd, y = s.y + Math.sin(a) * dd;
      if (P && Math.hypot(x - P.x, y - P.y) < 3.6) continue;
      if (Math.hypot(x - hx, y - hy) < 3.4 || troncos.some(q => Math.hypot(q.x - x, q.y - y) < 3.4)) continue;
      if (this.celda(x, y) !== 1) continue;
      poner('tronco', x, y, PropsRobledal.troncoAlto(rng), 0.62, { tapa: true });
      marcar(x, y, 1.2);
      troncos.push({ x, y });
    }
    for (let k = 0; k < 6; k++) { const q = sitio(s, 0.3, 0.92, 0, 0.6); if (q) { poner('huesos', q[0], q[1], PropsRobledal.huesos(rng), 0); marcar(q[0], q[1], 0.6); } }
    // la Bestia espera en la boca del roble hueco
    this.guarida = { x: s.x, y: s.y, r: s.r, hueco: { x: hx + 1.25, y: hy + 1.25 }, roble: { x: hx, y: hy }, puerta: P, troncos,
      cerrada: false, zarzas: null };
  },
  // Empieza la pelea: unas zarzas negras brotan en la senda por la que se ha entrado y la cierran.
  cerrarGuarida(ahora) {
    const A = this.guarida, P = A && A.puerta;
    if (!P || A.cerrada) return;
    A.cerrada = true;
    const [ux, uy] = P.dir, px = -uy, py = ux, zarzas = [];
    for (const [fila, paso] of [[0, 0.8], [0.7, 0.95]]) {
      for (let q = -P.radio + 0.5; q <= P.radio - 0.4; q += paso) {
        const x = P.x + ux * fila + px * q + azarEntre(-0.15, 0.15), y = P.y + uy * fila + py * q + azarEntre(-0.15, 0.15);
        if (!this.terreno(x, y)) continue;
        const [cv, ax, ay] = PropsRobledal.zarza(Math.random);
        const o = { tipo: 'zarza', x, y, cv, ax, ay, radio: 0, zarza: true, crece: ahora + zarzas.length * 0.07 };
        o.clave = (x + y) * 8;
        zarzas.push(o);
      }
    }
    for (const k of P.celdas) this.rejilla[k] = 0;
    this.decor.push(...zarzas);
    A.zarzas = zarzas;
  },
  // Las zarzas se secan y se apartan (cuando cae la Bestia, o si caes tú y todo vuelve a empezar).
  abrirGuarida() {
    const A = this.guarida, P = A && A.puerta;
    if (!P || !A.cerrada) return;
    A.cerrada = false;
    P.celdas.forEach((k, i) => { this.rejilla[k] = P.valores[i]; });
    for (let i = this.decor.length - 1; i >= 0; i--) if (this.decor[i].zarza) this.decor.splice(i, 1);
    A.zarzas = null;
  },

  // ---------------------------------------------------------------- jirones de Bruma y minimapa
  generarJirones() {
    const rng = this.rng;
    for (const s of this.salas) {
      if (!['guarida', 'antesala', 'charca'].includes(s.tipo)) continue;
      for (let n = 0; n < (s.tipo === 'guarida' ? 5 : 2); n++) {
        const a = rng() * 6.283, d = rng() * s.r * 0.7, [u, v] = proy(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d);
        this.jirones.push({ u, v, tex: Math.floor(rng() * 3), vel: 0, fase: rng() * 6, modo: 'mece', u0: u, v0: v, amp: 16 });
      }
    }
  },
  crearMinimapa() {
    const e = Math.min(110 / MW, 52 / MH), mw = Math.max(40, Math.round(MW * e)), mh = Math.max(20, Math.round(MH * e)), K = this.K;
    const P = new Px(mw, mh), cols = ['#0a0e08', '#4a5a34', '#2f5a5a', '#163a3a'].map(hex);
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const gx = Math.min(MW - 1, Math.floor((x + 0.5) * MW / mw)), gy = Math.min(MH - 1, Math.floor((y + 0.5) * MH / mh));
        P.set(x, y, cols[K[gy * MW + gx]]);
      }
    }
    this.minimapaCompleto = P.lienzo();
    this.minimapa = crearLienzo(mw, mh);
    const c = this.minimapa.getContext('2d');
    c.fillStyle = '#080a06';
    c.fillRect(0, 0, mw, mh);
    this.escMinimapa = [mw / MW, mh / MH];
    this.revelado = null;
  },
};

// ---------------------------------------------------------------- piezas del Robledal Negro
const PropsRobledal = {
  _robles: new Map(), _setas: null, _huesos: null, _hueco: null,
  // Roble negro: como los del bosque, pero de hojas casi negras con vetas moradas de la Bruma.
  robleNegro(k) {
    const n = k % 8;
    if (!this._robles.has(n)) {
      const rng = generadorSemilla(1900 + n), s = 0.95 + (n % 4) * 0.12;
      const W = Math.round(48 * s), H = Math.round(40 * s), T = Math.round(16 * s), w = W + 8, h = H + T + 6;
      const P = new Px(w, h), cx = Math.floor(w / 2), base = h - 3, c = hex, tw = Math.max(3, Math.round(5 * s));
      P.rect(cx - tw / 2, base - T - 6, cx + tw / 2, base, c('#2e2218'));
      P.linea(cx - tw / 2, base - T - 6, cx - tw / 2, base, c('#4a3826'));
      P.linea(cx + tw / 2, base - T, cx + tw / 2, base, c('#1a120c'));
      P.linea(cx - tw / 2 - 2, base, cx - tw / 2, base - 3, c('#2e2218')); P.linea(cx + tw / 2 + 2, base, cx + tw / 2, base - 3, c('#1a120c'));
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
            const l = -(dx + dy) * 0.7 + (1 - e) * 0.35 - (y - ccy) / H * 0.5 + (hash2(x, y, 177) - 0.5) * 0.35;
            const vena = hash2(x >> 1, y, 178) > 0.985;
            P.set(x, y, c(vena ? '#5a3a7a' : l > 0.62 ? '#3a4a2c' : l > 0.32 ? '#2e3e24' : l > 0 ? '#24321c' : l > -0.35 ? '#1a2614' : '#121a0e'));
          }
        }
      }
      P.linea(cx - 1, base - T - 2, cx - 6 * s, base - T - 8 * s, c('#2e2218'));
      P.linea(cx + 1, base - T - 2, cx + 7 * s, base - T - 7 * s, c('#1a120c'));
      P.contorno(c('#060805'));
      this._robles.set(n, [P.lienzo(), cx, base]);
    }
    return this._robles.get(n);
  },
  // Una mata baja de la espesura (delante de los claros).
  mata(rng) {
    const P = new Px(26, 14), c = hex;
    for (let i = 0; i < 5; i++) {
      const bx = 5 + i * 4 + rng() * 2, by = 8 + rng() * 2, r = 4 + rng() * 2;
      for (let y = Math.floor(by - r); y <= by + r; y++) {
        for (let x = Math.floor(bx - r); x <= bx + r; x++) {
          const dx = (x + 0.5 - bx) / r, dy = (y + 0.5 - by) / r, e = dx * dx + dy * dy;
          if (e > 1 || y > 13) continue;
          const l = -(dx + dy) * 0.6 + (1 - e) * 0.3 + (hash2(x, y, 181) - 0.5) * 0.4;
          P.set(x, y, c(l > 0.45 ? '#2e4222' : l > 0.1 ? '#22321a' : '#182412'));
        }
      }
    }
    P.contorno(c('#060805'));
    return [P.lienzo(), 13, 12];
  },
  // Un corro de setas que brillan en la oscuridad (azul verdoso).
  setas(rng) {
    const P = new Px(14, 10), c = hex;
    for (const [x, y, r] of [[3, 7, 2], [7, 6, 2.6], [11, 8, 1.6]]) {
      P.linea(x, y, x, 9, c('#cfc4a8'));
      P.elipse(x, y - 1, r, r * 0.6, c('#5ad8c0'));
      P.set(Math.round(x - r / 2), Math.round(y - 1.5), c('#c8fff0'));
    }
    P.contorno(c('#0a1412'));
    return [P.lienzo(), 7, 9];
  },
  // Huesos esparcidos y, a veces, la calavera de un ciervo con sus cuernas.
  huesos(rng) {
    const P = new Px(22, 12), c = hex, B = c('#d8d0bc'), S = c('#a8a08c');
    for (let k = 0; k < 3; k++) {
      const x = 3 + rng() * 14, y = 4 + rng() * 6, a = rng() * 3.14, L = 3 + rng() * 3;
      P.linea(x, y, x + Math.cos(a) * L, y + Math.sin(a) * L * 0.5, B);
      P.set(x, y, S); P.set(Math.round(x + Math.cos(a) * L), Math.round(y + Math.sin(a) * L * 0.5), S);
    }
    if (rng() < 0.45) {
      P.elipse(11, 8, 3, 2, B); P.set(10, 8, c('#2a2420')); P.set(12, 8, c('#2a2420'));
      P.linea(9, 6, 6, 2, S); P.linea(13, 6, 16, 2, S); P.set(5, 3, S); P.set(17, 3, S);
    }
    P.contorno(c('#0a0806'));
    return [P.lienzo(), 11, 9];
  },
  // Una raíz enorme que sale del suelo y vuelve a entrar, como un arco retorcido.
  raiz(rng) {
    const P = new Px(40, 30), c = hex, h = 14 + rng() * 6;
    for (let t = 0; t <= 1; t += 0.01) {
      const x = 4 + t * 32, y = 26 - Math.sin(t * Math.PI) * h + Math.sin(t * 9) * 1.2, g = 3.2 - Math.abs(t - 0.5) * 1.6;
      P.elipse(x, y, g, g, c('#3a2c1e'));
      P.set(Math.round(x - g * 0.5), Math.round(y - g * 0.7), c('#5a4430'));
    }
    for (let k = 0; k < 4; k++) P.set(8 + rng() * 24, 12 + rng() * 10, c('#2a3a1e'));
    P.contorno(c('#0e0a06'));
    return [P.lienzo(), 20, 26];
  },
  // La hoguera de Miguel, apagada: piedras, ceniza y dos troncos quemados.
  cenizas() {
    const P = new Px(18, 12), c = hex;
    for (let a = 0; a < 6.283; a += 0.7) P.rect(Math.round(9 + Math.cos(a) * 6) - 1, Math.round(7 + Math.sin(a) * 2.6), Math.round(9 + Math.cos(a) * 6), Math.round(7 + Math.sin(a) * 2.6) + 1, c('#5a5662'));
    P.elipse(9, 7, 4, 1.6, c('#4a4652'));
    P.linea(5, 7, 13, 6, c('#1e1612'), 2); P.linea(6, 5, 12, 8, c('#2a1e16'), 2);
    P.set(8, 6, c('#7a3a1a'));
    P.contorno(c('#0a0808'));
    return [P.lienzo(), 9, 9];
  },
  // El chubasquero amarillo de Miguel, roto, colgado de una rama clavada en el suelo.
  chubasquero() {
    const P = new Px(18, 30), c = hex;
    P.linea(9, 2, 9, 28, c('#4a3420'), 2);
    P.linea(4, 6, 14, 5, c('#3a2818'));
    P.poligono([[5, 7], [13, 7], [15, 22], [12, 21], [10, 24], [8, 21], [3, 22]], c('#e8c030'));
    P.poligono([[9, 7], [13, 7], [15, 22], [12, 21], [10, 24]], c('#b08a18'));
    P.linea(9, 8, 9, 20, c('#8a6a10'));
    P.set(6, 12, c('#2a1a10')); P.set(7, 13, c('#2a1a10')); P.set(12, 16, c('#2a1a10'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 9, 28];
  },
  // El farol de Miguel, tumbado y con el cristal roto.
  farolRoto() {
    const P = new Px(16, 10), c = hex;
    P.poligono([[3, 3], [11, 2], [12, 7], [4, 8]], c('#2e3038'));
    P.poligono([[5, 4], [10, 3.5], [10.5, 6], [5.5, 6.5]], c('#8a7a50'));
    P.set(7, 4, c('#d8e8f0')); P.set(9, 6, c('#d8e8f0'));
    P.linea(12, 4, 14, 3, c('#4a3420'));
    P.set(13, 8, c('#c8d8e0')); P.set(2, 8, c('#c8d8e0'));
    P.contorno(c('#0a0a10'));
    return [P.lienzo(), 8, 8];
  },
  // Un tronco grueso de roble que sube hasta perderse en lo oscuro.
  troncoAlto(rng) {
    const P = new Px(30, 92), c = hex, cx = 15, base = 88;
    for (let y = 0; y <= base; y++) {
      const w = 6 + (y > base - 10 ? (y - (base - 10)) * 0.6 : 0), f = Math.min(1, y / 40);
      for (let x = Math.round(cx - w); x <= cx + w; x++) {
        const l = (cx - x) / w, r = hash2(x, y >> 1, 191);
        const col = l > 0.45 ? '#5a4430' : l > -0.1 ? '#3e2e20' : '#261c12';
        const k = hex(r > 0.9 ? '#2a1e14' : col);
        P.set(x, y, [k[0] * f, k[1] * f, k[2] * f, 255 * Math.min(1, y / 14)]);
      }
    }
    for (let k = 0; k < 3; k++) { const y = 30 + rng() * 50; P.set(cx - 2 + rng() * 4, y, c('#2a3a1e')); P.set(cx - 1 + rng() * 3, y + 1, c('#3a4a28')); }
    P.contorno(c('#0a0806'));
    return [P.lienzo(), cx, base];
  },
  // Zarzas negras con pinchos y un brillo morado de Bruma (cierran la guarida).
  zarza(rng) {
    const P = new Px(22, 22), c = hex;
    for (let k = 0; k < 7; k++) {
      const x0 = 3 + rng() * 16, a = -Math.PI / 2 + (rng() - 0.5) * 1.6, L = 8 + rng() * 10;
      const x1 = x0 + Math.cos(a) * L, y1 = 20 + Math.sin(a) * L;
      P.linea(x0, 20, x1, y1, c(rng() < 0.5 ? '#1e1424' : '#2a1a30'), 2);
      for (let t = 0.3; t < 1; t += 0.3) P.set(Math.round(x0 + (x1 - x0) * t + 1), Math.round(20 + (y1 - 20) * t), c('#5a3a6a'));
      P.set(Math.round(x1), Math.round(y1), c('#a060e0'));
    }
    P.contorno(c('#08040a'));
    return [P.lienzo(), 11, 20];
  },
  // El roble hueco de la guarida: un tronco enorme, retorcido, con una boca negra abajo (de ahí sale la Bestia),
  // raíces como garras y unas ramas peladas arriba. brillos: los ojos que se ven dentro, y la Bruma.
  robleHueco() {
    if (this._hueco) return this._hueco;
    const W = 150, H = 160, P = new Px(W, H), c = hex, cx = 75, base = 150, rng = generadorSemilla(4242);
    // el tronco, ancho abajo
    for (let y = 30; y <= base; y++) {
      const k = (y - 30) / (base - 30), w = 18 + k * k * 30 + Math.sin(y / 7) * 2;
      for (let x = Math.round(cx - w); x <= cx + w; x++) {
        const l = (cx - x) / w, r = hash2(x >> 1, y, 4243);
        P.set(x, y, c(r > 0.93 ? '#1a120c' : l > 0.5 ? '#4a3828' : l > 0.05 ? '#33261a' : l > -0.5 ? '#251b12' : '#18110b'));
      }
    }
    // la boca del hueco
    P.poligono([[cx - 20, base - 2], [cx - 16, base - 34], [cx - 6, base - 46], [cx + 8, base - 44], [cx + 18, base - 30], [cx + 20, base - 2]], c('#050306'));
    P.poligono([[cx - 20, base - 2], [cx - 16, base - 34], [cx - 13, base - 30], [cx - 16, base - 2]], c('#2a1e14'));
    // raíces como garras
    for (const [dx, dir] of [[-34, -1], [-22, -1], [24, 1], [36, 1]]) {
      for (let t = 0; t <= 1; t += 0.02) {
        const x = cx + dx + dir * t * 22, y = base - 10 + t * 10 - Math.sin(t * Math.PI) * 8, g = 4 - t * 3;
        P.elipse(x, y, g, g, c(dir < 0 ? '#3a2c1e' : '#261c12'));
      }
    }
    // ramas peladas
    const rama = (x, y, a, L, g) => {
      if (L < 4) return;
      const x2 = x + Math.cos(a) * L, y2 = y + Math.sin(a) * L;
      P.linea(x, y, x2, y2, c(g > 2 ? '#2a1e14' : '#3a2c1e'), g);
      rama(x2, y2, a - 0.45 - rng() * 0.3, L * 0.68, Math.max(1, g - 1));
      rama(x2, y2, a + 0.4 + rng() * 0.3, L * 0.62, Math.max(1, g - 1));
    };
    rama(cx - 6, 34, -Math.PI / 2 - 0.5, 26, 4);
    rama(cx + 6, 34, -Math.PI / 2 + 0.45, 24, 4);
    rama(cx, 40, -Math.PI / 2, 18, 3);
    // vetas moradas de la Bruma
    for (let k = 0; k < 40; k++) {
      const y = 50 + rng() * 90, x = cx + (rng() - 0.5) * (20 + (y - 50) * 0.5);
      if (P.alfa(Math.round(x), Math.round(y))) P.set(x, y, c('#6a3a9a'));
    }
    P.contorno(c('#050305'));
    this._hueco = { cv: P.lienzo(), ax: cx, ay: base, brillos: [[-6, -24, 7, '#ff6a2a', 1.4], [4, -24, 7, '#ff6a2a', 1.4], [0, -70, 30, '#8a4ac8', 0.6]] };
    return this._hueco;
  },
};
