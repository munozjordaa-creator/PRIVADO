'use strict';
/* Las cuevas marinas: una mazmorra que se arma al azar cada vez que se entra por la boca del acantilado. Combina salas
   hechas a mano (la entrada, una poza de ahogados, un campamento de contrabandistas, una gruta de cristales, una sala de
   columnas, la sala del tesoro, la antesala y la gruta del barco fantasma, donde espera el Capitán Ahogado) unidas por
   pasillos. Está a oscuras: solo se ve lo que alumbran el personaje, las balizas, los faroles y los cristales. */

// Las paredes siguen una rejilla de medias baldosas. Cada sala es un círculo (con uno o dos bultos) de bordes irregulares.
const CELDA = 0.5;
const TAM_SALA = { entrada: 5, poza: 6.5, campamento: 6, cristales: 5.6, columnas: 6.8, tesoro: 4.2, antesala: 5.2, barco: 10 };

Mapas.registrar('cuevas', semilla => {
  const m = Object.assign({
    nombre: 'Cuevas marinas', lema: 'Ahogados, contrabandistas y cangrejos · niveles 7 a 9', seguro: false, bruma: false, oscuro: true,
    colorPolvo: ['#5a4e44', '#4c423a', '#6a5e52'],
    decor: [], balizas: [], nidos: [], chispas: [], jirones: [], npcs: [], luces: [], humos: [], salidas: [], entradas: {},
    carteles: [], cofres: [],
  }, GenCuevas);
  m.generar(semilla);
  return m;
}, () => Juego.semillaCuevas());

// Distancia de un punto a una línea quebrada (el eje de un pasillo).
function distPolilinea(x, y, pts) {
  let m = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return m;
}

const GenCuevas = {
  generar(semilla) {
    this.rng = generadorSemilla(semilla);
    this.sem = 1 + semilla % 9973;
    this.planear();
    this.medir();
    this.rasterizar();
    this.buscarBoca();
    this.generarRejilla();
    this.generarSuelo();
    this.colocarDecorado();
    this.generarAgua();
    this.generarJirones();
    this.crearMinimapa();
  },
  // Partida nueva (o vuelta a una partida guardada): la baliza de la antesala se apaga y los cofres se cierran.
  reiniciar() {
    this.balizas.forEach(b => { if (!b.fija) { b.encendida = false; b.progreso = 0; b.brillo = 0; } });
    for (const c of this.cofres) c.abierto = false;
    if (this.reiniciarArena) this.reiniciarArena();
  },
  // Mientras se genera, el mapa aún no es el que usa Mundo: su propia rejilla dice por dónde se anda.
  terreno(x, y) { return Mundo.terreno.call(this, x, y); },
  // 0 roca, 1 suelo, 2 agua poco honda, 3 agua honda (en la rejilla de medias baldosas)
  celda(x, y) {
    const i = Math.floor((x - this.X0) / CELDA), j = Math.floor((y - this.Y0) / CELDA);
    return i < 0 || j < 0 || i >= this.NI || j >= this.NJ ? 0 : this.celdas[j * this.NI + i];
  },

  // ---------------------------------------------------------------- el plano: salas y pasillos (en baldosas)
  // Las salas van de izquierda a derecha de la pantalla: la entrada, tres salas del medio elegidas al azar, la antesala
  // y la gruta del barco. De una sala del medio cuelga la sala del tesoro.
  planear() {
    const rng = this.rng, salas = [], pasillos = [];
    const medios = ['poza', 'campamento', 'cristales', 'columnas'].sort(() => rng() - 0.5).slice(0, 3);
    const orden = ['entrada', ...medios, 'antesala', 'barco'];
    const libre = (x, y, r, salvo) => salas.every((q, j) => j === salvo || Math.hypot(q.x - x, q.y - y) > q.r + r + 6);
    orden.forEach((tipo, k) => {
      const r = TAM_SALA[tipo] * (tipo === 'barco' ? 1 : 0.92 + rng() * 0.16);
      let x = 0, y = 0;
      if (k > 0) {
        const p = salas[k - 1], s = p.x + p.y, ultima = tipo === 'barco';
        // entre +x (abajo a la derecha) y −y (arriba a la derecha), sin alejarse mucho de la fila del medio; a la gruta
        // del barco se entra por delante, porque el agua honda está al fondo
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
    // la sala del tesoro: hacia arriba o hacia abajo de la pantalla, lejos de las otras salas y pasillos
    const r = TAM_SALA.tesoro;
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
        const t = this.sala('tesoro', x, y, r);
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
    if (tipo !== 'barco' && tipo !== 'tesoro' && tipo !== 'entrada') {
      for (let i = 0, n = 1 + Math.floor(rng() * 2); i < n; i++) {
        const a = rng() * 6.283, d = r * (0.35 + rng() * 0.2), rr = r * (0.45 + rng() * 0.15);
        circulos.push([x + Math.cos(a) * d, y + Math.sin(a) * d, rr]);
      }
    }
    return { tipo, x, y, r, circulos, pozas: [] };
  },
  // Un pasillo recto, o en ele si las dos salas no están en línea.
  pasillo(a, b, recto) {
    const rng = this.rng, puntos = [[a.x, a.y], [b.x, b.y]];
    if (!recto && Math.abs(b.x - a.x) > 3 && Math.abs(b.y - a.y) > 3) puntos.splice(1, 0, rng() < 0.5 ? [b.x, a.y] : [a.x, b.y]);
    return { puntos, ancho: 2.7 + rng() * 0.7 };
  },

  // Tamaño del mapa: se corre todo en diagonal para que lo más alto quede a 110 píxeles del borde de arriba (sitio
  // para las paredes del fondo) y se deja un margen de roca alrededor.
  medir() {
    const trozos = () => {
      const t = [];
      for (const s of this.salas) for (const [x, y, r] of s.circulos) t.push([x, y, r * 1.3 + 0.5]);
      for (const p of this.pasillos) for (const [x, y] of p.puntos) t.push([x, y, p.ancho]);
      return t;
    };
    let v0 = Infinity;
    for (const [x, y, r] of trozos()) v0 = Math.min(v0, (x + y) * 8 - r * 8 * Math.SQRT2);
    const s = Math.round((110 - v0) / 16), correr = p => { p[0] += s; p[1] += s; };
    for (const sala of this.salas) {
      sala.x += s; sala.y += s; sala.circulos.forEach(correr);
      if (sala.desde) { sala.desde.x += s; sala.desde.y += s; }
    }
    for (const p of this.pasillos) p.puntos.forEach(correr);
    let u0 = Infinity, u1 = -Infinity, v1 = -Infinity, X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
    for (const [x, y, r] of trozos()) {
      const u = (x - y) * 16, v = (x + y) * 8;
      u0 = Math.min(u0, u - r * 16 * Math.SQRT2); u1 = Math.max(u1, u + r * 16 * Math.SQRT2); v1 = Math.max(v1, v + r * 8 * Math.SQRT2);
      X0 = Math.min(X0, x - r); X1 = Math.max(X1, x + r); Y0 = Math.min(Y0, y - r); Y1 = Math.max(Y1, y + r);
    }
    const lado = 90;
    OX = Math.ceil(lado - u0);
    MW = 4 * Math.ceil((u1 - u0 + 2 * lado) / 4);
    MH = 4 * Math.ceil((v1 + 70) / 4);
    Object.assign(this, { MW, MH, OX, RW: MW / REJ, RH: MH / REJ, orillaU: new Float32Array(MW).fill(-1) });
    this.X0 = Math.floor(X0) - 1; this.Y0 = Math.floor(Y0) - 1;
    this.NI = Math.ceil((X1 + 1 - this.X0) / CELDA); this.NJ = Math.ceil((Y1 + 1 - this.Y0) / CELDA);
  },

  // ---------------------------------------------------------------- roca, suelo y agua en la rejilla de medias baldosas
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
    // agua: la poza de los ahogados, a veces un charco en la antesala y el fondo de la gruta del barco
    for (const s of this.salas) {
      if (s.tipo === 'poza') {
        const a = rng() * 6.283, d = s.r * 0.15 * rng();
        s.pozas.push({ x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, r: s.r * (0.42 + rng() * 0.1), honda: 0.42 });
      } else if (s.tipo === 'antesala' && rng() < 0.6) {
        const a = rng() * 6.283;
        s.pozas.push({ x: s.x + Math.cos(a) * s.r * 0.45, y: s.y + Math.sin(a) * s.r * 0.45, r: 2.2, honda: -1 });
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
        if (s.tipo === 'barco') {
          const fondo = ((s.x - x) + (s.y - y)) / Math.SQRT2 + b * 3;
          if (fondo > 3.8) C[k] = 3; else if (fondo > 1.9) C[k] = 2;
        }
      }
    }
    this.celdas = C;
    this.salaDe = S;
  },
  // La boca por la que se vuelve a la Costa: en la pared del fondo de la entrada.
  buscarBoca() {
    const s = this.salas[0];
    let x = s.x, y = s.y;
    for (let k = 0; k < 80; k++) {
      const nx = x - 0.25 * Math.SQRT1_2, ny = y - 0.25 * Math.SQRT1_2;
      if (this.celda(nx, ny) !== 1) break;
      x = nx; y = ny;
    }
    this.boca = { x, y };
    const [u] = proy(x, y);
    this.bocaGx = Math.round(u + OX);
  },
  generarRejilla() {
    const R = new Uint8Array(this.RW * this.RH), cod = [0, 2, 1, 0];
    for (let cy = 0; cy < this.RH; cy++) {
      for (let cx = 0; cx < this.RW; cx++) {
        const [x, y] = desproy(cx * REJ + 2 - OX, cy * REJ + 2);
        R[cy * this.RW + cx] = cod[this.celda(x, y)];
      }
    }
    this.rejilla = R;
  },

  // ---------------------------------------------------------------- el suelo pintado píxel a píxel
  generarSuelo() {
    const { NI, NJ, X0, Y0, sem } = this, C = this.celdas, K = new Uint8Array(MW * MH);
    for (let gy = 0; gy < MH; gy++) {
      const b = gy / 8;
      for (let gx = 0; gx < MW; gx++) {
        const a = (gx - OX) / 16, i = Math.floor(a + b - 2 * X0), j = Math.floor(b - a - 2 * Y0);
        K[gy * MW + gx] = i < 0 || j < 0 || i >= NI || j >= NJ ? 0 : C[j * NI + i];
      }
    }
    this.K = K;
    const [N1, N2] = camposRuido(MW, MH, [sem + 11, sem + 13], (gx, gy, s) => 0.6 * ruido2(gx / 36, gy / 18, s) + 0.4 * ruido2(gx / 10, gy / 5, s + 1));
    const QW = MW / 4 + 2;
    const muestra = (F, gx, gy) => {
      const k0 = (gy >> 2) * QW + (gx >> 2), k1 = k0 + QW, fx = (gx & 3) / 4, fy = (gy & 3) / 4;
      const a = F[k0] + (F[k0 + 1] - F[k0]) * fx, c = F[k1] + (F[k1 + 1] - F[k1]) * fx;
      return a + (c - a) * fy;
    };
    const P = new Px(MW, MH), d = P.d;
    const PIEDRA = ['#2f2b37', '#383341', '#423c4b'].map(hex), ARENA = ['#3f3631', '#4a403a', '#564a42'].map(hex);
    const BAJA = ['#163846', '#1b4252', '#215060'].map(hex), HONDA = ['#0b1f2b', '#0d2533', '#112d3e'].map(hex);
    const VACIO = ['#08060c', '#0b0910', '#0e0b14'].map(hex), ESPUMA = hex('#5a92a0'), ONDA = hex('#2c6474'), ONDAH = hex('#173a4c');
    const CANTO = hex('#625c6e'), HOYO = hex('#211d28');
    // si hay roca cerca (sobre todo detrás, al pie de las paredes del fondo), el suelo se ve más oscuro
    const AO = [[0, -3], [0, -6], [0, -10], [-6, 0], [6, 0], [0, 3], [-3, -2], [3, -2]];
    for (let gy = 0; gy < MH; gy++) {
      for (let gx = 0; gx < MW; gx++) {
        const p = gy * MW + gx, t = K[p], o = p * 4, rnd = hash2(gx, gy, sem);
        let c, k = 1;
        if (t === 0) c = VACIO[rnd < 0.08 ? 0 : rnd > 0.93 ? 2 : 1];
        else {
          const q = muestra(N2, gx, gy) + 0.12 * (rnd - 0.5);
          if (t === 1) {
            c = (muestra(N1, gx, gy) > 0.52 ? ARENA : PIEDRA)[q > 0.58 ? 2 : q < 0.42 ? 0 : 1];
            if (rnd > 0.988) c = CANTO; else if (rnd < 0.01) c = HOYO;
            let ao = 0;
            for (const [dx, dy] of AO) if (K[p + dy * MW + dx] === 0) ao++;
            k = 1 - 0.065 * ao;
          } else if (t === 2) {
            c = BAJA[q > 0.6 ? 2 : q < 0.4 ? 0 : 1];
            if (K[p - 1] === 1 || K[p + 1] === 1 || K[p - MW] === 1 || K[p + MW] === 1 || K[p - 2 * MW] === 1) c = ESPUMA;
            else if (hash2(gx >> 3, gy, sem + 4) < 0.045) c = ONDA;
          } else {
            c = HONDA[q > 0.6 ? 2 : q < 0.4 ? 0 : 1];
            if (hash2(gx >> 3, gy, sem + 5) < 0.03) c = ONDAH;
          }
        }
        d[o] = c[0] * k; d[o + 1] = c[1] * k; d[o + 2] = c[2] * k; d[o + 3] = 255;
      }
    }
    this.estampar(P, K);
    // por columnas: cada tramo de roca con suelo debajo levanta una pared (las del fondo, altas); con suelo encima, deja
    // un canto bajo (las de delante se ven cortadas, para que no tapen al personaje)
    this.caras = [];
    // el pie de cada pared, por columnas: sirve para que el borde de arriba siga una línea suave y no los dientes del suelo
    this.pies = [];
    for (let gx = 0; gx < MW; gx++) {
      const L = [];
      for (let gy = 1; gy < MH; gy++) if (K[gy * MW + gx] !== 0 && K[(gy - 1) * MW + gx] === 0) L.push(gy - 1);
      this.pies.push(L);
    }
    for (let gx = 0; gx < MW; gx++) {
      let gy = 0;
      while (gy < MH) {
        if (K[gy * MW + gx] !== 0) { gy++; continue; }
        const ya = gy;
        while (gy < MH && K[gy * MW + gx] === 0) gy++;
        const yb = gy - 1;
        if (gy < MH) {
          let fin = gy;
          while (fin < MH && K[fin * MW + gx] !== 0) fin++;
          this.pared(P, gx, ya, yb, ya > 0, fin - gy);
        }
        if (ya > 0) this.reborde(P, gx, ya, yb);
      }
    }
    this.cristalesPared(P);
    this.pintarBoca(P);
    this.suelo = P.lienzo();
  },
  // Pared del fondo en una columna: sube desde el suelo con vetas de roca, húmeda y con algas abajo.
  pared(P, gx, ya, yb, hayArriba, bajo) {
    const sem = this.sem, run = yb - ya + 1;
    let alto = 40 + Math.round(12 * (ruido1(gx / 10, sem + 7) - 0.5) + 4 * (ruido1(gx / 3, sem + 2) - 0.5));
    if (Math.abs(gx - this.bocaGx) <= 14) alto = Math.max(alto, 44);
    // el borde de arriba sigue la media del pie de la pared en 17 columnas (si no, cada escalón del suelo haría un pico)
    let suma = 0, n = 0;
    for (let d = -8; d <= 8; d++) {
      const L = this.pies[gx + d];
      if (!L) continue;
      let mejor = -1;
      for (const y of L) if (Math.abs(y - yb) <= 10 && (mejor < 0 || Math.abs(y - yb) < Math.abs(mejor - yb))) mejor = y;
      if (mejor >= 0) { suma += mejor; n++; }
    }
    const tope = Math.round(n ? suma / n : yb) - alto;
    const h = Math.min(yb - tope, run - (hayArriba ? 8 : 0), 6 + Math.round(bajo * 2.5));
    if (h < 3) return;
    // la cara mira a +x (más oscura) a la izquierda del pico de su celda de suelo, y a +y (más clara) a la derecha
    const a = (gx - OX) / 16, b = (yb + 1) / 8, i = Math.floor(a + b - 2 * this.X0), j = Math.floor(b - a - 2 * this.Y0);
    const pico = (this.X0 - this.Y0) * 16 + (i - j) * CELDA * 16 + OX, luz = gx + 0.5 >= pico ? 1 : 0.8;
    const agua = this.K[(yb + 1) * MW + gx] >= 2, grieta = hash2(gx >> 1, yb >> 5, sem + 8) < 0.025;
    for (let z = 0; z < h; z++) {
      const Y = yb - z, zt = h - 1 - z, r = hash2(gx, Y, sem + 9);
      let col;
      if (zt === 0) col = '#77738a';
      else if (zt === 1) col = '#5b5769';
      else if (z < (agua ? 7 : 4)) col = agua ? (r < 0.2 ? '#2f5a2c' : '#20303a') : (r < 0.1 ? '#2f5a2c' : r > 0.95 ? '#8a8694' : '#2a2733');
      else if (grieta && z > 3 && zt > 3) col = '#221f2a';
      else {
        // vetas casi horizontales en la pantalla: siguen de una cara a la otra, como capas de roca
        const veta = Math.floor((Y + 6 * ruido2(gx / 14, Y / 7, sem + 5)) / 6);
        col = hash2(gx >> 2, veta, sem + 6) < 0.06 ? '#302c3a' : ['#4a4656', '#433f4f', '#3c3848', '#433f4f'][veta & 3];
      }
      const c = hex(col), k = luz * (0.8 + 0.2 * z / h);
      P.set(gx, Y, [c[0] * k, c[1] * k, c[2] * k, 255]);
    }
    if (h >= 24 && (gx & 3) === 0) this.caras.push([gx, yb, h]);
  },
  // El canto de una pared de delante, cortada a ras: dos filas sobre el borde del suelo y su cara, que baja a la oscuridad.
  reborde(P, gx, ya, yb) {
    const cols = ['#6e6a7e', '#56526a', '#48445a', '#363242', '#2e2a39', '#272330', '#201d28'];
    const sube = hash2(gx >> 2, ya, this.sem + 3) < 0.3 ? 1 : 0;
    for (let k = -sube; k < cols.length; k++) {
      const Y = ya - 2 + k;
      if (Y < 0 || Y > yb) continue;
      P.set(gx, Y, hex(cols[Math.max(0, k)]));
    }
  },
  // Cristales morados incrustados en algunas paredes del fondo: brillan un poco en la oscuridad.
  cristalesPared(P) {
    const rng = this.rng, n = Math.min(this.caras.length, 6 + Math.floor(rng() * 5)), usados = [];
    for (let k = 0, intentos = 0; k < n && intentos < 60; intentos++) {
      const [gx, yb, h] = this.caras[Math.floor(rng() * this.caras.length)];
      if (usados.some(([x, y]) => Math.abs(x - gx) < 60 && Math.abs(y - yb) < 40)) continue;
      usados.push([gx, yb]);
      const z = 9 + Math.floor(rng() * (h - 18)), y0 = yb - z;
      const pal = ['#4a2276', '#7a3ec0', '#b47aff', '#ecd8ff'].map(hex);
      for (const [dx, alto, incl] of [[0, 6, 0], [-2, 4, -1], [2, 4, 1]]) {
        for (let s = 0; s < alto; s++) {
          const x = gx + dx + Math.round(incl * s / 2), y = y0 - s;
          P.set(x, y, pal[s === alto - 1 ? 3 : s > alto / 2 ? 2 : 1]);
          P.set(x + 1, y, pal[s === alto - 1 ? 2 : 0]);
        }
      }
      const [x, y] = desproy(gx - OX, yb);
      this.luces.push({ x, y, r: 16, color: '#b070f0', k: 0.3, fase: rng() * 6, z });
      k++;
    }
  },
  // Por la boca se ve la noche de la Costa: el mar, el cielo con estrellas y la luna.
  pintarBoca(P) {
    const [, v] = proy(this.boca.x, this.boca.y), K = this.K, sem = this.sem;
    for (let dx = -12; dx <= 12; dx++) {
      const gx = this.bocaGx + dx;
      let yb = Math.round(v) + 6;
      while (yb > 0 && K[yb * MW + gx] !== 0) yb--;
      const arco = Math.round(30 * Math.sqrt(Math.max(0, 1 - (dx / 12.5) ** 2)));
      for (let z = 0; z <= arco; z++) {
        const Y = yb - z;
        let col;
        if (z === arco || Math.abs(dx) === 12) col = '#8a8694';
        else if (z < 8) col = Math.abs(dx - 3) < 2 && z % 2 === 0 ? '#8fc0d8' : (Y + (dx >> 1)) % 3 === 0 ? '#2f6d8c' : '#163150';
        else if (z === 8) col = '#3a5a7a';
        else if ((dx + 4) ** 2 + (z - 21) ** 2 <= 3) col = '#f2ece0';
        else if (z > 11 && hash2(gx, Y, sem + 20) < 0.05) col = '#dce6ff';
        else col = z - 8 < (arco - 8) * 0.45 ? '#1c2e4c' : '#121c34';
        P.set(gx, Y, hex(col));
      }
    }
  },
  // Detalles del suelo: guijarros, grietas, conchas, algas junto al agua, charcos y tablones de barcos rotos.
  estampar(P, K) {
    const rng = this.rng, c = hex, en = (gx, gy) => K[gy * MW + gx];
    const punto = (t = 1) => {
      for (let i = 0; i < 40; i++) {
        const gx = 4 + Math.floor(rng() * (MW - 8)), gy = 4 + Math.floor(rng() * (MH - 8));
        if (en(gx, gy) === t) return [gx, gy];
      }
      return null;
    };
    for (let n = 0; n < 700; n++) {
      const p = punto();
      if (!p) continue;
      const [gx, gy] = p;
      P.set(gx, gy, c(rng() < 0.5 ? '#5e5868' : '#6e6878'));
      if (en(gx, gy + 1) === 1) P.set(gx, gy + 1, c('#221e28'));
    }
    for (let n = 0; n < 70; n++) {
      const p = punto();
      if (!p) continue;
      let [gx, gy] = p;
      for (let s = 0; s < 6 + rng() * 10; s++) {
        if (en(gx, gy) !== 1) break;
        P.set(gx, gy, c('#24202b'));
        gx += rng() < 0.6 ? 1 : 0; gy += rng() < 0.5 ? 1 : rng() < 0.5 ? -1 : 0;
      }
    }
    for (let n = 0; n < 90; n++) {
      const p = punto();
      if (!p) continue;
      P.set(p[0], p[1], c('#e8e0d0'));
      if (rng() < 0.5) P.set(p[0] + 1, p[1], c('#d8a0a8'));
    }
    // algas en la orilla de las pozas
    for (let n = 0; n < 2500; n++) {
      const p = punto(2);
      if (!p) continue;
      const [gx, gy] = p;
      if (en(gx, gy + 3) !== 1 && en(gx, gy - 3) !== 1) continue;
      const a = c('#2f5a2c'), b = c('#3f7a3a');
      P.linea(gx, gy, gx + 2, gy - 1, a); P.linea(gx + 2, gy - 1, gx + 4, gy, b); P.set(gx + 1, gy + 1, a);
    }
    // charcos sueltos
    for (let n = 0; n < 26; n++) {
      const p = punto();
      if (!p) continue;
      const [gx, gy] = p, rx = 3 + Math.floor(rng() * 4);
      let cabe = true;
      for (let dx = -rx - 1; dx <= rx + 1 && cabe; dx++) for (let dy = -3; dy <= 3; dy++) if (en(gx + dx, gy + dy) !== 1) { cabe = false; break; }
      if (!cabe) continue;
      P.elipse(gx, gy, rx, 1.6, c('#1c303c'));
      P.set(gx - 1, gy - 1, c('#4a7a8a'));
    }
    // tablones y maderas de barcos rotos en la antesala, el campamento y la gruta del barco
    for (const s of this.salas) {
      if (!['antesala', 'campamento', 'barco'].includes(s.tipo)) continue;
      for (let n = 0; n < (s.tipo === 'barco' ? 9 : 4); n++) {
        const a = rng() * 6.283, dd = rng() * s.r * 0.8, [u, v] = proy(s.x + Math.cos(a) * dd, s.y + Math.sin(a) * dd);
        const gx = Math.round(u + OX), gy = Math.round(v), L = 6 + rng() * 9, dx = rng() < 0.5 ? 1 : -1;
        if (en(gx, gy) !== 1 || en(gx + L * dx, gy - L / 2) !== 1) continue;
        P.linea(gx, gy + 1, gx + L * dx, gy + 1 - L / 2, c('#3a2a20'), 2);
        P.linea(gx, gy, gx + L * dx, gy - L / 2, c('#6a4e34'));
      }
    }
  },

  // ---------------------------------------------------------------- decorado, balizas, nidos y cofres
  colocarDecorado() {
    const rng = this.rng, ocupado = [], S = this.salas;
    const lejos = (x, y, r) => ocupado.every(([ox, oy, orr]) => Math.hypot(x - ox, y - oy) > r + orr);
    const marcar = (x, y, r) => ocupado.push([x, y, r]);
    // los ejes de los pasillos quedan libres, también dentro de las salas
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
    // un nido no es un objeto: puede caer en el paso de un pasillo, pero lejos de otros nidos y de las balizas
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
    const cristal = (x, y, tono) => {
      const color = tono === 'morado' ? '#c080ff' : '#6ae0e0';
      poner('cristal', x, y, PropsCueva.cristal(rng, tono), 0.3, { brillos: [[0, -8, 10, color, 0.5]] });
      this.luces.push({ x, y, r: 26, color, k: 0.5, fase: rng() * 6, z: 7 });
      marcar(x, y, 0.7);
    };
    const pico = (s, n, dmin, dmax) => {
      for (let k = 0; k < n; k++) {
        const q = sitio(s, dmin, dmax, 0.5, 0.8);
        if (!q) break;
        const t = 5 + Math.floor(rng() * 5);
        poner('estalagmita', q[0], q[1], PropsCueva.estalagmita(t, rng), t / 22);
        marcar(q[0], q[1], 0.6);
      }
    };
    const rocas = (s, n, estilo) => {
      for (let k = 0; k < n; k++) {
        const q = sitio(s, 0.4, 0.95, 0.4, 0.6);
        if (!q) break;
        const t = 4 + Math.floor(rng() * 5);
        poner('roca', q[0], q[1], Props.roca(t, rng, estilo), t / 18);
        marcar(q[0], q[1], t / 18 + 0.3);
      }
    };
    const cofre = (x, y, rico) => {
      const c = { x, y, abierto: false, rico, nivel: rico ? 9 : 8 };
      this.cofres.push(c);
      this.decor.push({ tipo: 'cofre', x, y, radio: 0.4, cofre: c });
      marcar(x, y, 1);
    };
    const caja = (s, n, tipo) => {
      for (let k = 0; k < n; k++) {
        const q = sitio(s, 0.25, 0.85, 0.45, 0.5);
        if (!q) break;
        poner(tipo, q[0], q[1], tipo === 'caja' ? Props.caja() : Props.barril(), 0.4);
        marcar(q[0], q[1], 0.5);
      }
    };

    // la entrada: la boca por la que se vuelve a la Costa, con la luz de la luna, y la baliza de la cueva, siempre
    // encendida (desde ella se puede viajar)
    {
      const s = S[0], b = this.boca, dx = s.x - b.x, dy = s.y - b.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      const sx = b.x + ux * 0.5, sy = b.y + uy * 0.5;
      this.salidas.push({ x: sx, y: sy, r: 0.9, destino: 'costa', entrada: 'cueva', nombre: 'La Costa' });
      this.entradas.costa = { x: b.x + ux * 2.2, y: b.y + uy * 2.2, dir: [ux, uy] };
      this.luces.push({ x: sx, y: sy, r: 52, color: '#8ab4e6', k: 0, fase: 0, z: 14 });
      marcar(b.x, b.y, 2.6);
      marcar(b.x + ux * 2.2, b.y + uy * 2.2, 1);
      for (const lado of [1, -1]) {
        const kx = b.x + ux * 1.3 - uy * 1.7 * lado, ky = b.y + uy * 1.3 + ux * 1.7 * lado;
        if (seco(kx, ky, 0.4) && lejos(kx, ky, 0.3)) { cartel(kx, ky, 'La Costa'); break; }
      }
      const p = sitio(s, 0.15, 0.6, 0.7, 1.3) || [s.x + 1, s.y + 1];
      baliza(p[0], p[1], 'Baliza de la cueva', true);
      this.inicio = { x: p[0] + 1.2, y: p[1] + 0.7 };
      rocas(s, 3, 'mojada');
      pico(s, 2, 0.5, 0.9);
    }
    for (const s of S) {
      if (s.tipo === 'poza') {
        // los ahogados esperan dentro del agua; algún cangrejo en la orilla
        const pz = s.pozas[0];
        nido(pz.x, pz.y, 'ahogado', [7, 8], [2, 3], 0.3);
        marcar(pz.x, pz.y, pz.r);
        const q = sitioNido(s, 0.5, 0.92);
        if (q) nido(q[0], q[1], 'cangrejo', [7, 7], [2, 3], 0.25);
        rocas(s, 5, 'mojada');
        for (let k = 0; k < 2; k++) { const c = sitio(s, 0.5, 0.95, 0.35, 0.8); if (c) cristal(c[0], c[1], 'turquesa'); }
        pico(s, 2, 0.6, 0.95);
      } else if (s.tipo === 'campamento') {
        // contrabandistas poseídos alrededor de una hoguera, con su barca, sus cajas y, a veces, un cofre
        const n = sitioNido(s, 0, 0.35) || [s.x, s.y];
        const h = sitio(s, 0.15, 0.45, 0.5, 1.2);
        if (h) {
          poner('hoguera', h[0], h[1], PropsCueva.hoguera(), 0.35, { brillos: [[0, -6, 12, '#ffb84a', 3]] });
          this.luces.push({ x: h[0], y: h[1], r: 46, color: '#ff9a4a', k: 3, fase: rng() * 6, z: 6 });
          this.humos.push({ x: h[0], y: h[1], z: 12, cd: 0 });
          marcar(h[0], h[1], 1);
        }
        nido(n[0], n[1], 'contrabandista', [7, 8], [3, 3], 0.35);
        const bq = sitio(s, 0.6, 0.9, 1.3, 1.4);
        if (bq) {
          poner('barca', bq[0], bq[1], Props.barco(), 0);
          for (const [du, dv, r] of [[-12, -1, 0.75], [1, -7, 0.75], [14, -14, 0.7]]) {
            const [dx, dy] = desproy(du, dv);
            this.decor.push({ tipo: 'choque', x: bq[0] + dx, y: bq[1] + dy, radio: r });
          }
          marcar(bq[0], bq[1], 1.8);
        }
        caja(s, 3, 'caja');
        caja(s, 2, 'barril');
        const f = sitio(s, 0.3, 0.8, 0.3, 0.6);
        if (f) {
          poner('farol', f[0], f[1], Props.farolillo(), 0.2, { brillos: [[0, -7, 8, '#ffd79a', 1]] });
          this.luces.push({ x: f[0], y: f[1], r: 38, color: '#ffc870', k: 1, fase: rng() * 6, z: 8 });
          marcar(f[0], f[1], 0.5);
        }
        if (rng() < 0.5) { const c = sitio(s, 0.45, 0.85, 0.6, 0.8); if (c) cofre(c[0], c[1], false); }
      } else if (s.tipo === 'cristales') {
        for (let k = 0, n = 5 + Math.floor(rng() * 3); k < n; k++) {
          const c = sitio(s, 0.3, 0.92, 0.35, 0.9);
          if (c) cristal(c[0], c[1], rng() < 0.65 ? 'morado' : 'turquesa');
        }
        for (let k = 0; k < 2; k++) { const q = sitioNido(s, 0, 0.75); if (q) nido(q[0], q[1], 'cangrejo', [7, 8], [3, 4], 0.3); }
        pico(s, 2, 0.5, 0.95);
      } else if (s.tipo === 'columnas') {
        // columnas de roca que llegan al techo, en corro
        const n = 3 + Math.floor(rng() * 2), a0 = rng() * 6.283;
        for (let k = 0; k < n; k++) {
          const a = a0 + k / n * 6.283 + (rng() - 0.5) * 0.5, dd = s.r * (0.42 + rng() * 0.15);
          const x = s.x + Math.cos(a) * dd, y = s.y + Math.sin(a) * dd;
          if (!seco(x, y, 1.1) || !lejos(x, y, 0.8)) continue;
          poner('columna', x, y, PropsCueva.columna(rng), 0.62);
          marcar(x, y, 1.3);
        }
        const q = sitioNido(s, 0, 0.35) || [s.x, s.y];
        nido(q[0], q[1], rng() < 0.5 ? 'contrabandista' : 'cangrejo', [8, 8], [3, 4], 0.35);
        rocas(s, 2, 'seca');
      } else if (s.tipo === 'tesoro') {
        // el cofre, al fondo (lejos del pasillo), y un élite que lo guarda
        const dx = s.x - s.desde.x, dy = s.y - s.desde.y, L = Math.hypot(dx, dy) || 1;
        const fx = s.x + dx / L * s.r * 0.5, fy = s.y + dy / L * s.r * 0.5;
        const c = seco(fx, fy, 0.9) ? [fx, fy] : sitio(s, 0.2, 0.6, 0.6, 0.5);
        if (c) cofre(c[0], c[1], true);
        const g = sitioNido(s, 0, 0.35) || [s.x, s.y];
        nido(g[0], g[1], rng() < 0.5 ? 'contrabandista' : 'cangrejo', [8, 9], [1, 2], 1);
        for (let k = 0; k < 2; k++) { const q = sitio(s, 0.5, 0.9, 0.35, 0.8); if (q) cristal(q[0], q[1], 'morado'); }
      } else if (s.tipo === 'antesala') {
        // la última baliza antes del barco, guardada por ahogados (si hay charco) o por contrabandistas
        const b = sitio(s, 0, 0.3, 0.7, 1.2) || [s.x, s.y];
        baliza(b[0], b[1], 'Baliza del barco fantasma', false);
        const pz = s.pozas[0];
        if (pz) { nido(pz.x, pz.y, 'ahogado', [8, 9], [2, 3], 0.4); marcar(pz.x, pz.y, pz.r); }
        else { const q = sitioNido(s, 0.35, 0.85); if (q) nido(q[0], q[1], 'contrabandista', [8, 9], [2, 3], 0.4); }
        rocas(s, 2, 'mojada');
        pico(s, 1, 0.6, 0.95);
        // un cartel al principio del pasillo que lleva al barco
        const pas = this.pasillos.find(p => p.puntos[0][0] === s.x && p.puntos[0][1] === s.y);
        if (pas) {
          const [bx, by] = pas.puntos[1], dx = bx - s.x, dy = by - s.y, L = Math.hypot(dx, dy) || 1;
          for (const lado of [1, -1]) {
            const kx = s.x + dx / L * (s.r * 0.75) - dy / L * 1.9 * lado, ky = s.y + dy / L * (s.r * 0.75) + dx / L * 1.9 * lado;
            if (seco(kx, ky, 0.4)) { cartel(kx, ky, 'El barco fantasma'); break; }
          }
        }
      } else if (s.tipo === 'barco') this.gruta(s, poner, marcar, sitio);
    }
    for (const o of this.decor) if (o.clave === undefined) o.clave = (o.x + o.y) * 8;
    // el camino de la misión: los centros de las salas y las esquinas de los pasillos, de la entrada al barco
    this.ruta = [];
    for (let k = 0; k < S.length && S[k].tipo !== 'tesoro'; k++) {
      if (k > 0) for (const p of this.pasillos[k - 1].puntos.slice(1, -1)) this.ruta.push({ x: p[0], y: p[1] });
      this.ruta.push({ x: S[k].x, y: S[k].y });
    }
  },
  // La gruta del barco fantasma: el barco encallado al fondo, en el agua honda; delante, la arena donde se lucha.
  gruta(s, poner, marcar, sitio) {
    const rng = this.rng, t = 4.8, bx = s.x - t * Math.SQRT1_2, by = s.y - t * Math.SQRT1_2, B = PropsCueva.barcoFantasma();
    poner('barcoFantasma', bx, by, [B.cv, B.ax, B.ay], 0, { brillos: B.brillos });
    for (const [du, z, color, r] of B.luces) {
      const [dx, dy] = desproy(du, 0);
      this.luces.push({ x: bx + dx, y: by + dy, r, color, k: 0.6, fase: rng() * 6, z });
    }
    for (const du of [-64, -32, 0, 32, 64]) {
      const [dx, dy] = desproy(du, 0);
      this.decor.push({ tipo: 'choque', x: bx + dx, y: by + dy, radio: 1.1 });
    }
    // una luz verdosa sobre la arena, para ver los golpes del Capitán
    this.luces.push({ x: s.x, y: s.y, r: 110, color: '#3a9a8a', k: 0.25, fase: 0, z: 0 });
    for (let k = 0; k < 4; k++) {
      const q = sitio(s, 0.55, 0.95, 0.45, 0.6);
      if (!q) break;
      poner(k % 2 ? 'caja' : 'barril', q[0], q[1], k % 2 ? Props.caja() : Props.barril(), 0.4);
      marcar(q[0], q[1], 0.6);
    }
    this.arena = { x: s.x, y: s.y, r: s.r, barco: { x: bx, y: by, alto: B.ay }, puerta: this.puertaArena(s),
      olas: [], agua: null, subiendo: false, cerrada: false, rocas: null };
    // donde espera el Capitán: en la cubierta, un poco a la izquierda del palo mayor (de cintura para arriba sobre la borda)
    const q = -1, f = t;
    this.arena.cubierta = { x: s.x + (q - f) / Math.SQRT2, y: s.y - (q + f) / Math.SQRT2, z: 16 };
    this.prepararArena(s);
  },
  // Lo que hace falta para inundar la gruta en la fase 3: qué casillas de su suelo se pueden mojar (y a qué fondo están)
  // y una lámina de agua del tamaño de su suelo, que se pinta desde el fondo hasta donde llegue el agua.
  prepararArena(s) {
    const A = this.arena, n = this.salas.indexOf(s), K = this.K, sem = this.sem;
    const puerta = new Set(A.puerta ? A.puerta.celdas : []);
    const sala = (x, y) => {
      const i = Math.floor((x - this.X0) / CELDA), j = Math.floor((y - this.Y0) / CELDA);
      return i < 0 || j < 0 || i >= this.NI || j >= this.NJ ? -1 : this.salaDe[j * this.NI + i];
    };
    A.mojables = [];
    for (let cy = 0; cy < this.RH; cy++) {
      for (let cx = 0; cx < this.RW; cx++) {
        const k = cy * this.RW + cx;
        if (this.rejilla[k] !== 2 || puerta.has(k)) continue;
        const [x, y] = desproy(cx * REJ + 2 - OX, cy * REJ + 2);
        if (sala(x, y) === n) A.mojables.push([k, ((A.x - x) + (A.y - y)) / Math.SQRT2]);
      }
    }
    // la lámina: solo los píxeles de suelo seco de la gruta
    let x0 = MW, y0 = MH, x1 = -1, y1 = -1;
    const dentro = new Uint8Array(MW * MH);
    for (let gy = 0; gy < MH; gy++) {
      for (let gx = 0; gx < MW; gx++) {
        const p = gy * MW + gx;
        if (K[p] !== 1) continue;
        const [x, y] = desproy(gx - OX, gy);
        if (sala(x, y) !== n) continue;
        dentro[p] = 1;
        x0 = Math.min(x0, gx); y0 = Math.min(y0, gy); x1 = Math.max(x1, gx); y1 = Math.max(y1, gy);
      }
    }
    if (x1 < 0) return;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, P = new Px(w, h), E = new Px(w, h);
    const AGUA = ['#163846', '#1b4252', '#215060'].map(c => { const v = hex(c).slice(); v[3] = 215; return v; });
    const ONDA = hex('#2c6474'), BORDE = hex('#5a92a0'), ESPUMA = hex('#a9d4e2');
    for (let gy = y0; gy <= y1; gy++) {
      for (let gx = x0; gx <= x1; gx++) {
        const p = gy * MW + gx;
        if (!dentro[p]) continue;
        const r = hash2(gx, gy, sem + 21);
        let c = AGUA[r < 0.3 ? 0 : r > 0.75 ? 2 : 1];
        if (K[p - 1] === 0 || K[p + 1] === 0 || K[p - MW] === 0 || K[p + MW] === 0) c = BORDE;
        else if (hash2(gx >> 3, gy, sem + 4) < 0.05) c = ONDA;
        P.set(gx - x0, gy - y0, c);
        E.set(gx - x0, gy - y0, ESPUMA);
      }
    }
    A.lamina = { cv: P.lienzo(), espuma: E.lienzo(), x0, y0, w, h };
  },
  // Empieza la pelea: unas rocas caen del techo y tapan el pasillo por el que se ha entrado.
  cerrarArena(ahora) {
    const A = this.arena, P = A && A.puerta;
    if (!P || A.cerrada) return;
    A.cerrada = true;
    const [ux, uy] = P.dir, px = -uy, py = ux, rocas = [];
    for (const [fila, paso] of [[0, 0.85], [0.75, 1]]) {
      for (let q = -P.radio + 0.5; q <= P.radio - 0.4; q += paso) {
        const x = P.x + ux * fila + px * q + azarEntre(-0.15, 0.15), y = P.y + uy * fila + py * q + azarEntre(-0.15, 0.15);
        if (!this.terreno(x, y)) continue;
        const t = 7 + Math.floor(Math.random() * 5), [cv, ax, ay] = Props.roca(t, Math.random);
        const o = { tipo: 'roca', x, y, cv, ax, ay, radio: 0, derrumbe: true, cae: ahora + 0.15 + rocas.length * 0.11 + Math.random() * 0.08 };
        o.clave = (x + y) * 8;
        rocas.push(o);
      }
    }
    for (const k of P.celdas) this.rejilla[k] = 0;
    this.decor.push(...rocas);
    A.rocas = rocas;
  },
  // Se apartan las rocas del derrumbe (cuando cae el Capitán, o si caes tú y todo vuelve a empezar).
  abrirArena() {
    const A = this.arena, P = A && A.puerta;
    if (!P || !A.cerrada) return;
    A.cerrada = false;
    P.celdas.forEach((k, i) => { this.rejilla[k] = P.valores[i]; });
    for (let i = this.decor.length - 1; i >= 0; i--) if (this.decor[i].derrumbe) this.decor.splice(i, 1);
    A.rocas = null;
  },
  // nivel: hasta qué fondo llega el agua (null: la gruta seca).
  inundar(nivel) {
    const A = this.arena;
    if (!A) return;
    for (const [k, f] of A.mojables) if (this.rejilla[k] !== 0) this.rejilla[k] = nivel !== null && f > nivel ? 1 : 2;
  },
  reiniciarArena() {
    const A = this.arena;
    if (!A) return;
    this.abrirArena();
    A.olas.length = 0;
    A.agua = null; A.subiendo = false;
    this.inundar(null);
  },
  // Por dónde se cierra la gruta cuando empieza la pelea: el final del pasillo que llega desde la antesala.
  puertaArena(s) {
    const pas = this.pasillos.find(p => { const q = p.puntos[p.puntos.length - 1]; return q[0] === s.x && q[1] === s.y; });
    if (!pas) return null;
    const [ax, ay] = pas.puntos[pas.puntos.length - 2], dx = ax - s.x, dy = ay - s.y, L = Math.hypot(dx, dy) || 1;
    const d = Math.min(L - 1, s.r * 1.25 + 1.2), x = s.x + dx / L * d, y = s.y + dy / L * d, R = pas.ancho / 2 + 1, celdas = [];
    for (let cy = 0; cy < this.RH; cy++) {
      for (let cx = 0; cx < this.RW; cx++) {
        const k = cy * this.RW + cx;
        if (!this.rejilla[k]) continue;
        const [px, py] = desproy(cx * REJ + 2 - OX, cy * REJ + 2);
        if (Math.hypot(px - x, py - y) < R) celdas.push(k);
      }
    }
    return { x, y, celdas, valores: celdas.map(k => this.rejilla[k]), dir: [dx / L, dy / L], ancho: pas.ancho, radio: R };
  },

  // ---------------------------------------------------------------- destellos del agua, jirones y minimapa
  generarAgua() {
    const rng = this.rng, K = this.K;
    for (let p = 0; p < K.length; p += 37) {
      if (K[p] >= 2 && rng() < 0.5) this.chispas.push([p % MW, Math.floor(p / MW), rng() * 6.28, 0.6 + rng() * 1.4]);
    }
  },
  generarJirones() {
    const rng = this.rng;
    for (const s of this.salas) {
      if (!['barco', 'antesala', 'poza'].includes(s.tipo)) continue;
      for (let n = 0; n < (s.tipo === 'barco' ? 5 : 2); n++) {
        const a = rng() * 6.283, d = rng() * s.r * 0.7, [u, v] = proy(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d);
        this.jirones.push({ u, v, tex: Math.floor(rng() * 3), vel: 0, fase: rng() * 6, modo: 'mece', u0: u, v0: v, amp: 16 });
      }
    }
  },
  // El minimapa empieza a oscuras y se descubre al andar.
  crearMinimapa() {
    const e = Math.min(110 / MW, 52 / MH), mw = Math.max(40, Math.round(MW * e)), mh = Math.max(20, Math.round(MH * e)), K = this.K;
    const P = new Px(mw, mh), cols = ['#120e18', '#6a6074', '#2f6d8c', '#163150'].map(hex);
    for (let y = 0; y < mh; y++) {
      for (let x = 0; x < mw; x++) {
        const gx = Math.min(MW - 1, Math.floor((x + 0.5) * MW / mw)), gy = Math.min(MH - 1, Math.floor((y + 0.5) * MH / mh));
        P.set(x, y, cols[K[gy * MW + gx]]);
      }
    }
    this.minimapaCompleto = P.lienzo();
    this.minimapa = crearLienzo(mw, mh);
    const c = this.minimapa.getContext('2d');
    c.fillStyle = '#0a080e';
    c.fillRect(0, 0, mw, mh);
    this.escMinimapa = [mw / MW, mh / MH];
    this.revelado = null;
  },
  revelar(x, y) {
    const [u, v] = proy(x, y), mx = (u + this.OX) * this.escMinimapa[0], my = v * this.escMinimapa[1], r = this.revelado;
    if (r && Math.abs(mx - r[0]) + Math.abs(my - r[1]) < 1) return;
    this.revelado = [mx, my];
    const c = this.minimapa.getContext('2d');
    c.save();
    c.beginPath();
    c.ellipse(mx, my, 8, 5, 0, 0, 6.283);
    c.clip();
    c.drawImage(this.minimapaCompleto, 0, 0);
    c.restore();
  },
};

// ---------------------------------------------------------------- piezas propias de las cuevas
const PropsCueva = {
  _cofres: null, _hoguera: null, _barco: null,
  // Estalagmita: uno o dos picos de roca con anillos, clara por la izquierda y oscura por la derecha.
  estalagmita(s, rng) {
    const w = Math.ceil(s * 1.8) + 8, h = Math.ceil(s * 2.6) + 6, P = new Px(w, h), cx = Math.floor(w / 2), base = h - 3;
    const pico = (x0, alto, ancho) => {
      const pts = [[x0 - ancho, base + 1], [x0 - ancho * 0.6, base - alto * 0.35], [x0 - ancho * 0.25, base - alto * 0.78], [x0, base - alto],
        [x0 + ancho * 0.3, base - alto * 0.72], [x0 + ancho * 0.65, base - alto * 0.3], [x0 + ancho, base + 1]];
      P.relleno(pts, (x, y) => {
        const lado = (x + 0.5 - x0) / ancho, anillo = Math.floor((base - y + 2 * ruido1(x / 2, 61)) / 3.5) % 3;
        let c = lado < -0.25 ? '#5e5a6c' : lado > 0.3 ? '#34303e' : '#46424f';
        if (anillo === 0 && lado > -0.6) c = lado > 0.3 ? '#2c2834' : '#3c3846';
        if (y > base - 2) c = '#2a2632';
        return hex(c);
      });
      P.set(x0 - 1, base - alto + 2, hex('#7a768a'));
      P.set(x0 - 1, base - alto + 3, hex('#6c687c'));
    };
    pico(cx + Math.round((rng() - 0.5) * 2), s * 2.4, s * 0.62);
    if (rng() < 0.7) pico(cx + (rng() < 0.5 ? -1 : 1) * Math.round(s * 0.55), s * (1 + rng() * 0.6), s * 0.38);
    P.contorno(hex('#141018'));
    return [P.lienzo(), cx, base];
  },
  // Columna de roca que sube hasta el techo: ancha abajo y arriba, y se pierde en la oscuridad.
  columna(rng) {
    const w = 26, h = 80, P = new Px(w, h), cx = 13, base = h - 4, f = Math.floor(rng() * 100);
    const ancho = y => { const t = (base - y) / (base - 2); return 4.5 + 6 * Math.pow(1 - t, 3) + 5 * Math.pow(t, 4) + 1.4 * (ruido1(y / 4, 63 + f) - 0.5); };
    for (let y = 2; y <= base + 1; y++) {
      const a = ancho(y), t = (base - y) / (base - 2), k = t > 0.65 ? 1 - (t - 0.65) / 0.35 * 0.85 : 1;
      for (let x = Math.ceil(cx - a); x <= Math.floor(cx + a); x++) {
        const lado = (x + 0.5 - cx) / a, veta = Math.floor((y + 3 * ruido2(x / 3, y / 9, 64 + f)) / 5) % 3;
        const c = hex(y > base - 2 ? '#2a2632' : lado < -0.35 ? '#5a5668' : lado > 0.35 ? '#2f2b39' : veta === 0 ? '#3a3644' : '#44404f');
        P.set(x, y, [c[0] * k, c[1] * k, c[2] * k, 255]);
      }
    }
    P.contorno(hex('#141018'));
    for (let i = 0; i < w * 4; i++) P.d[i * 4 + 3] = 0;  // sin borde arriba: sigue hacia el techo
    return [P.lienzo(), cx, base];
  },
  // Racimo de cristales (morados o turquesas).
  cristal(rng, tono) {
    const pal = (tono === 'morado' ? ['#4a2276', '#7a3ec0', '#b47aff', '#ecd8ff'] : ['#145060', '#20908f', '#6ad8d8', '#e0ffff']).map(hex);
    const w = 19, h = 22, P = new Px(w, h), base = h - 3;
    const prismas = [[6, 6 + rng() * 3, -0.5], [13, 6 + rng() * 3, 0.45], [9.5, 11 + rng() * 4, -0.05]];
    for (const [x0, L, a] of prismas) {
      const dx = Math.sin(a), dy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a), m = 1.7;
      const B1 = [x0 - px * m, base - py * m], B2 = [x0 + px * m, base + py * m];
      const pts = [B1, [B1[0] + dx * L, B1[1] + dy * L], [x0 + dx * (L + 3), base + dy * (L + 3)], [B2[0] + dx * L, B2[1] + dy * L], B2];
      P.relleno(pts, (x, y) => {
        const lat = (x + 0.5 - x0) * px + (y + 0.5 - base) * py, lon = (x + 0.5 - x0) * dx + (y + 0.5 - base) * dy;
        if (lon < 1.5) return pal[0];
        return lat < -0.8 ? pal[3] : lat < 0.2 ? pal[2] : pal[1];
      });
    }
    P.contorno(hex('#1a1020'));
    return [P.lienzo(), 9, base];
  },
  // Cofre de contrabandistas: cerrado, o abierto y lleno de doblones.
  cofre(abierto) {
    if (!this._cofres) {
      const hacer = ab => {
        const P = new Px(20, 21), c = hex, oy = 5;
        const q = pts => pts.map(([x, y]) => [x, y + oy]);
        P.poligono(q([[1, 7], [9, 11], [9, 16], [1, 12]]), c('#7a4a26'));
        P.poligono(q([[9, 11], [18, 6.5], [18, 11.5], [9, 16]]), c('#5a3418'));
        if (ab) {
          P.poligono(q([[1, 7], [9.5, 2.5], [9.5, -4], [1, 0.5]]), c('#4a2c16'));
          P.poligono(q([[9.5, 2.5], [18, 6.5], [18, 0], [9.5, -4]]), c('#3a2210'));
          P.poligono(q([[2, 7], [9.5, 3.5], [17, 6.5], [9, 10.5]]), c('#c8962a'));
          for (const [x, y] of [[6, 6], [9, 5], [12, 7], [8, 8], [14, 6]]) P.set(x, y + oy, c('#f2d23c'));
          P.set(10, 5 + oy, c('#fff6b0'));
          P.set(5, 7 + oy, c('#fff6b0'));
        } else {
          P.poligono(q([[1, 7], [9.5, 2.5], [18, 6.5], [9, 11]]), c('#8a5a30'));
          P.poligono(q([[1, 5.5], [9.5, 1], [18, 5], [18, 6.5], [9.5, 2.5], [1, 7]]), c('#a0703a'));
          P.linea(1, 7 + oy, 9, 11 + oy, c('#c8962a'));
          P.linea(9, 11 + oy, 18, 6.5 + oy, c('#9a7020'));
        }
        // flejes de hierro dorado y la cerradura
        for (const x of [3, 6]) P.linea(x, 8 + x * 0.5 + oy, x, 12 + x * 0.5 + oy, c('#c8962a'));
        for (const x of [12, 15]) P.linea(x, 9.5 - (x - 9) * 0.5 + oy, x, 14.5 - (x - 9) * 0.5 + oy, c('#9a7020'));
        P.rect(8, 11 + oy, 9, 12 + oy, c('#f2d23c'));
        P.set(8, 12 + oy, c('#3a2618'));
        P.contorno(c('#2a180c'));
        return [P.lienzo(), 9, 16 + oy];
      };
      this._cofres = [hacer(false), hacer(true)];
    }
    return this._cofres[abierto ? 1 : 0];
  },
  // Hoguera de los contrabandistas: un corro de piedras, leña cruzada y llamas.
  hoguera() {
    if (this._hoguera) return this._hoguera;
    const P = new Px(18, 17), c = hex;
    for (let a = 0; a < 6.283; a += 0.7) P.rect(Math.round(9 + Math.cos(a) * 7) - 1, Math.round(13 + Math.sin(a) * 2.6), Math.round(9 + Math.cos(a) * 7), Math.round(13 + Math.sin(a) * 2.6), c(Math.sin(a) > 0 ? '#5e5a6c' : '#46424f'));
    P.linea(4, 14, 13, 11, c('#5a3a22'), 2);
    P.linea(5, 11, 14, 14, c('#6a4428'), 2);
    P.poligono([[5, 12], [7, 6], [8, 8], [9, 2], [11, 7], [12, 5], [13, 12]], c('#ff7a2a'));
    P.poligono([[7, 12], [8.5, 7], [9.5, 9], [10.5, 6], [11.5, 12]], c('#ffc84a'));
    P.poligono([[8.5, 12], [9.5, 9.5], [10.5, 12]], c('#fff2b0'));
    P.contorno(c('#1a1014'));
    this._hoguera = [P.lienzo(), 9, 14];
    return this._hoguera;
  },
  // El barco fantasma del Capitán Ahogado, encallado: casco podrido con agujeros, velas rotas que brillan un poco y
  // faroles verdes. Devuelve el dibujo, su ancla (en la línea del agua), los brillos y las luces de sus faroles.
  barcoFantasma() {
    if (this._barco) return this._barco;
    const W = 180, H = 124, P = new Px(W, H), c = hex, ax = 90, ay = 104;
    const madera = ['#2a262e', '#322d37', '#3a3440'].map(hex), junta = c('#1a161e'), fantasma = c('#2f4a4a');
    // casco: popa con castillo a la izquierda, proa a la derecha
    const casco = [[12, 52], [46, 52], [48, 60], [60, 66], [100, 70], [138, 66], [152, 60], [164, 58], [167, 66], [160, 82], [150, 104], [24, 104], [12, 90]];
    const borda = x => x < 47 ? 52 : x < 60 ? 52 + (x - 47) * 14 / 13 : x < 100 ? 66 + (x - 60) * 4 / 40 : x < 152 ? 70 - (x - 100) * 10 / 52 : 60 - (x - 152) * 0.3;
    P.relleno(casco, (x, y) => {
      const yy = y - 0.004 * (x - 95) ** 2, fila = Math.floor(yy / 4), r = hash2(x, y, 71);
      let col = ((yy % 4) + 4) % 4 < 0.7 ? junta : madera[((fila % 3) + 3) % 3];
      if (y - borda(x) < 6 && r < 0.55) col = mezcla(col, fantasma, 0.6);
      if (y > 92) col = r < 0.12 ? c('#8a8694') : r < 0.3 ? c('#2f5a2c') : c('#1a2228');
      return col;
    });
    // agujeros con tablas rotas
    for (const [x, y, rx, ry] of [[70, 86, 5, 3], [118, 80, 4, 4], [36, 76, 3, 5], [140, 90, 3, 2]]) {
      P.elipse(x, y, rx + 1, ry + 1, c('#4a4250'));
      P.elipse(x, y, rx, ry, c('#08060c'));
    }
    // troneras con un resplandor verde dentro
    for (const x of [62, 82, 102, 122]) {
      const y = Math.round(borda(x)) + 7;
      P.rect(x, y, x + 3, y + 2, c('#0e0c12'));
      P.set(x + 1, y + 1, c('#3a7a5a'));
      P.set(x + 2, y + 1, c('#5aaa80'));
    }
    // ventanas del castillo de popa
    for (const x of [17, 25, 33]) {
      P.rect(x - 1, 57, x + 4, 63, c('#5a4a3a'));
      P.rect(x, 58, x + 3, 62, c('#7affc8'));
      P.rect(x + 1, 59, x + 2, 61, c('#d8fff0'));
    }
    // borda: barandilla y sus postes
    for (let x = 12; x <= 164; x++) {
      const y = Math.round(borda(x));
      P.set(x, y, c('#5a5262'));
      if (x % 6 === 0) { P.set(x, y - 1, c('#4a4252')); P.set(x, y - 2, c('#4a4252')); }
    }
    // mástiles, vergas, bauprés y jarcias
    const palo = c('#3a2a22');
    P.linea(34, 52, 35, 30, palo, 3);
    P.set(33, 29, palo); P.set(36, 28, palo);
    P.linea(96, 70, 101, 8, palo, 3);
    P.rect(93, 21, 105, 23, palo);
    P.linea(136, 64, 138, 26, palo, 2);
    P.set(139, 25, palo);
    P.linea(160, 60, 175, 47, c('#4a3426'), 2);
    for (const [x0, x1, y] of [[78, 118, 15], [80, 116, 40], [123, 150, 32]]) P.linea(x0, y, x1, y, c('#4a3426'), 2);
    const cabo = [74, 58, 50, 200];
    for (const [x0, y0, x1, y1] of [[100, 9, 14, 52], [100, 9, 166, 58], [137, 27, 174, 48], [101, 24, 60, 66], [101, 24, 140, 66]]) P.linea(x0, y0, x1, y1, cabo);
    // velas rotas, pálidas y casi transparentes
    const vela = (x0, x1, y0, y1, semilla) => {
      for (let x = x0; x <= x1; x++) {
        const fin = y1 - Math.floor(hash2(x >> 1, semilla, 72) * 9) - (Math.sin(x * 0.7) > 0.6 ? 4 : 0);
        for (let y = y0; y <= fin; y++) {
          if (hash2(x >> 1, y >> 1, semilla + 1) < 0.07) continue;
          const borde = x === x0 || x === x1 || y === fin;
          P.set(x, y, borde ? [120, 150, 146, 220] : (x + y) % 7 === 0 ? [150, 180, 172, 170] : [150, 184, 176, 150]);
        }
      }
    };
    vela(80, 116, 17, 38, 3);
    vela(83, 113, 42, 58, 5);
    vela(125, 148, 34, 52, 7);
    // bandera negra con una calavera, arriba del palo mayor
    P.rect(102, 5, 109, 9, c('#121018'));
    P.set(110, 6, c('#121018')); P.set(110, 8, c('#121018'));
    P.set(105, 6, c('#e8e0cc')); P.set(106, 6, c('#e8e0cc')); P.set(105, 7, c('#e8e0cc'));
    // faroles verdes en la popa y en la proa
    for (const [x, y] of [[10, 46], [164, 51]]) {
      P.set(x + 1, y - 2, c('#5a5262'));
      P.rect(x, y - 1, x + 2, y + 2, c('#5a5262'));
      P.set(x + 1, y, c('#c8ffe8'));
      P.set(x + 1, y + 1, c('#7affc8'));
    }
    P.contorno(c('#0c0a10'));
    // la línea del agua: ondas y espuma sobre el casco
    for (let x = 16; x <= 160; x++) {
      const y = 101 + Math.round(Math.sin(x * 0.35) * 1.2);
      P.set(x, y, c('#2f6d8c'));
      P.set(x, y + 1, c('#163150'));
      P.set(x, y + 2, c('#163150'));
      if (x % 4 === 0) P.set(x, y - 1, c('#a9d4e2'));
    }
    const verde = '#7affc8';
    this._barco = {
      cv: P.lienzo(), ax, ay,
      brillos: [[19 - ax, 60 - ay, 10, verde, 0.6], [27 - ax, 60 - ay, 10, verde, 0.6], [35 - ax, 60 - ay, 10, verde, 0.6],
        [11 - ax, 47 - ay, 12, verde, 1], [165 - ax, 52 - ay, 12, verde, 1], [97 - ax, 40 - ay, 26, '#9ab8b0', 0.2]],
      // [desplazamiento horizontal en píxeles, altura, color, radio]
      luces: [[11 - ax, 56, verde, 34], [30 - ax, 44, verde, 30], [165 - ax, 52, verde, 34], [100 - ax, 30, '#9ab8b0', 40], [0, 50, '#4a7a70', 64]],
    };
    return this._barco;
  },
};
