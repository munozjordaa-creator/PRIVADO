'use strict';
/* Robledo (fase 3b): el pueblo del bosque, dentro de su empalizada. Se entra por el portón del oeste, que da al
   Camino Real; en el centro está la plaza con el pozo, el roble viejo y la baliza; alrededor, la casa del concejo, la
   herrería de Fermín, el mercado, la posada, la cabaña de los cazadores y un huerto. Por el portón del este se va al
   Robledal Negro, donde vive la Bestia (fase 3c). Aquí no hay combates. Se pinta píxel a píxel, como los demás mapas. */

// Todo en baldosas del mundo (x, y). El pueblo es el rectángulo de la empalizada; fuera, el bosque.
const ROBLEDO = {
  x0: 12, x1: 40, y0: 12, y1: 36,
  plaza: { x: 26, y: 23, r: 4.2 },
  portonOeste: { x: 12, y: 25 },   // en la empalizada de x = x0 (de arriba a la izquierda)
  portonEste: { x: 31, y: 12 },    // en la de y = y0 (de arriba a la derecha)
  // casas: centro, lado y cómo es cada una
  edificios: [
    { id: 'concejo', x: 19, y: 16.5, lado: 5, alto: 34, techo: 30, cumbrera: 'x', muro: 'piedra', tejas: '#6a3a2e', semilla: 41,
      puerta: { pared: 'izq', s: 2.5 }, ventanas: [{ pared: 'izq', s: 0.9 }, { pared: 'izq', s: 4.1 }, { pared: 'izq', s: 1.6, arriba: true }, { pared: 'izq', s: 3.4, arriba: true }, { pared: 'der', s: 1.4 }, { pared: 'der', s: 3.6 }],
      chimenea: { dx: 1.2, dy: -0.6, alto: 20 } },
    { id: 'herreria', x: 34, y: 16.5, lado: 4, alto: 30, techo: 28, cumbrera: 'y', muro: 'madera', tejas: '#4a3a2e', semilla: 43,
      forja: { pared: 'izq', s: 2.6 }, ventanas: [{ pared: 'izq', s: 0.8 }, { pared: 'der', s: 2 }], chimenea: { dx: -0.6, dy: 0.8, alto: 24 },
      cartel: { pared: 'izq', s: 1.6, icono: 'yunque' } },
    { id: 'posada', x: 16.5, y: 29, lado: 4, alto: 28, techo: 26, cumbrera: 'y', muro: 'encalado', tejas: '#5a3a2e', semilla: 47,
      puerta: { pared: 'der', s: 2 }, ventanas: [{ pared: 'izq', s: 1.2 }, { pared: 'izq', s: 2.8 }, { pared: 'der', s: 0.8 }, { pared: 'der', s: 3.2 }, { pared: 'der', s: 2, arriba: true }],
      chimenea: { dx: 0.5, dy: -0.8, alto: 18 }, cartel: { pared: 'der', s: 3.1, icono: 'jarra' } },
    { id: 'cazadores', x: 36.5, y: 24, lado: 3, alto: 24, techo: 24, cumbrera: 'x', muro: 'madera', tejas: '#3e3428', semilla: 53,
      puerta: { pared: 'izq', s: 1.5 }, ventanas: [{ pared: 'der', s: 1.5 }], chimenea: { dx: -0.5, dy: -0.5, alto: 14 } },
    { id: 'casa', x: 24.5, y: 33, lado: 3, alto: 24, techo: 26, cumbrera: 'y', muro: 'madera', tejas: '#6a3a2e', semilla: 59,
      puerta: { pared: 'izq', s: 1.5 }, ventanas: [{ pared: 'izq', s: 0.6 }, { pared: 'der', s: 1.5 }], chimenea: { dx: 0.4, dy: 0.6, alto: 14 } },
    { id: 'casa', x: 31.5, y: 31.5, lado: 3, alto: 26, techo: 26, cumbrera: 'x', muro: 'encalado', tejas: '#4a3a2e', semilla: 61,
      puerta: { pared: 'izq', s: 1.6 }, ventanas: [{ pared: 'izq', s: 0.6 }, { pared: 'der', s: 1.4 }] },
    { id: 'casa', x: 15.5, y: 21, lado: 3, alto: 24, techo: 24, cumbrera: 'x', muro: 'piedra', tejas: '#5a3a2e', semilla: 67,
      puerta: { pared: 'der', s: 1.5 }, ventanas: [{ pared: 'izq', s: 1.5 }], chimenea: { dx: -0.5, dy: 0.5, alto: 14 } },
    { id: 'casa', x: 37.5, y: 31, lado: 3, alto: 24, techo: 26, cumbrera: 'y', muro: 'madera', tejas: '#6a3a2e', semilla: 71,
      puerta: { pared: 'izq', s: 1.2 }, ventanas: [{ pared: 'izq', s: 2.4 }, { pared: 'der', s: 1.5 }] },
  ],
  huerto: { x0: 19.5, x1: 23, y0: 29, y1: 31.5 },
  // calles de tierra (en baldosas): del portón del oeste a la plaza, de la plaza al portón del este y a cada casa
  calles: [
    [[12, 25], [17, 25], [22, 24]], [[30, 21], [31, 16], [31, 12]], [[26, 19], [22, 19], [19.5, 19.4]], [[29, 19.5], [33, 19]],
    [[29.5, 25.5], [34.5, 25]], [[24, 27], [24, 30.6]], [[28, 27], [30.5, 29.8]], [[22, 25.5], [18.5, 27.5]], [[22.5, 21.5], [17.4, 21.5]],
    [[32, 27], [36, 30]],
  ],
};

Mapas.registrar('robledo', () => {
  MW = 1280; MH = 760; OX = 640;
  const m = Object.assign({
    nombre: 'Robledo', lema: 'El pueblo del bosque. Aquí no entra la Bruma', MW, MH, OX, RW: MW / REJ, RH: MH / REJ,
    seguro: true, bruma: false, arriba: true, orillaU: new Float32Array(MW).fill(-1),
    decor: [], balizas: [], nidos: [], chispas: [], jirones: [], npcs: [], luces: [], humos: [], salidas: [], entradas: {}, carteles: [],
    limiteBruma: 1e9, limiteBrumaObjetivo: 1e9, faro: null, ambiente: 'bosque',
  }, GenRobledo);
  m.generar();
  return m;
});

const GenRobledo = {
  dentro(x, y, m = 0) { const R = ROBLEDO; return x > R.x0 + m && x < R.x1 - m && y > R.y0 + m && y < R.y1 - m; },
  // distancia (en baldosas) a la calle más cercana
  calle(x, y) {
    let md = Infinity;
    for (const L of ROBLEDO.calles) {
      for (let i = 1; i < L.length; i++) {
        const [ax, ay] = L[i - 1], [bx, by] = L[i], dx = bx - ax, dy = by - ay;
        const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
        md = Math.min(md, Math.hypot(x - ax - dx * k, y - ay - dy * k));
      }
    }
    return md;
  },
  enHuerto(x, y) { const H = ROBLEDO.huerto; return x > H.x0 && x < H.x1 && y > H.y0 && y < H.y1; },
  enCasa(x, y, extra = 0) {
    return ROBLEDO.edificios.some(e => Math.abs(x - e.x) < e.lado / 2 + extra && Math.abs(y - e.y) < e.lado / 2 + extra);
  },

  generar() {
    this.generarSuelo();
    this.generarRejilla();
    this.colocarDecorado();
    this.minimapa = crearLienzo(MW / 20, MH / 20);
    const mm = this.minimapa.getContext('2d');
    mm.imageSmoothingEnabled = true;
    mm.drawImage(this.suelo, 0, 0, MW, MH, 0, 0, MW / 20, MH / 20);
  },
  reiniciar() {},

  // ---------------------------------------------------------------- suelo
  generarSuelo() {
    const QW = MW / 4 + 2, C = COLB, R = ROBLEDO;
    const [N1, N2, N3] = camposRuido(MW, MH, [701, 702, 703], (gx, gy, s) => ruido2(gx / 30, gy / 15, s) * 0.65 + ruido2(gx / 9, gy / 5, s + 9) * 0.35);
    const P = new Px(MW, MH), d = P.d;
    const lerp = (F, k0, k1, fx, fy) => { const a = F[k0] + (F[k0 + 1] - F[k0]) * fx, c = F[k1] + (F[k1 + 1] - F[k1]) * fx; return a + (c - a) * fy; };
    const piedras = [hex('#7a7466'), hex('#86806f'), hex('#6c675c')];
    for (let gy = 0; gy < MH; gy++) {
      const j = gy >> 2, fy = (gy & 3) / 4;
      for (let gx = 0; gx < MW; gx++) {
        const i = gx >> 2, fx = (gx & 3) / 4, k0 = j * QW + i, k1 = k0 + QW;
        const n1 = lerp(N1, k0, k1, fx, fy), n2 = lerp(N2, k0, k1, fx, fy), n3 = lerp(N3, k0, k1, fx, fy);
        const u = gx - OX, v = gy, x = (u / 16 + v / 8) / 2, y = (v / 8 - u / 16) / 2, rnd = hash2(gx, gy, 709);
        let col;
        if (!this.dentro(x, y, -0.4)) {
          // fuera de la empalizada: el bosque, más oscuro cuanto más lejos
          const lejos = Math.max(R.x0 - x, x - R.x1, R.y0 - y, y - R.y1, 0);
          const h = n1 + 0.1 * (rnd - 0.5);
          col = h > 0.62 ? C.hoja[1] : h > 0.5 ? C.hoja[0] : h > 0.38 ? C.espesura[2] : C.espesura[1];
          if (lejos < 1.5) col = mezcla(h > 0.5 ? C.hierba[0] : C.hojarasca[0], col, lejos / 1.5);
        } else {
          // dentro: hierba al sol, con calvas de tierra
          const h2 = n2 + 0.1 * (rnd - 0.5);
          col = h2 > 0.6 ? C.hierba[2] : h2 < 0.4 ? C.hierba[0] : C.hierba[1];
          if (n3 > 0.7) col = mezcla(col, C.sol, 0.35);
          if (n1 < 0.28) col = mezcla(col, C.tierra[2], 0.5);
          if (rnd > 0.992) col = hex(['#e8e0c0', '#e8c050', '#d8809a'][Math.floor(hash2(gx, gy, 711) * 3)]);
          // las calles de tierra
          const dc = this.calle(x, y), an = 0.85 + 0.25 * (n1 - 0.5);
          if (dc < an + 0.15) {
            const tc = C.tierra[n1 > 0.58 ? 1 : n1 < 0.42 ? 2 : 0];
            col = dc < an ? (rnd > 0.96 ? C.piedra[0] : tc) : mezcla(col, tc, 0.5);
          }
          // la plaza empedrada
          const dp = Math.hypot(x - R.plaza.x, y - R.plaza.y);
          if (dp < R.plaza.r) {
            const a = x * 2.2, b = y * 2.2, ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
            col = fa < 0.14 || fb < 0.14 ? hex('#4a463e') : piedras[Math.floor(hash2(ia, ib, 713) * 3)];
            if (dp > R.plaza.r - 0.35) col = hex('#5a554c');
            else if (n2 > 0.72 && (fa < 0.2 || fb < 0.2)) col = C.hierba[0];
          }
          // el huerto: surcos de tierra oscura con coles
          if (this.enHuerto(x, y)) {
            const surco = (x * 2) % 1 < 0.45;
            col = surco ? hex('#4a3a26') : hex('#5e4a30');
            if (!surco && hash2(Math.floor(x * 2), Math.floor(y * 1.6), 717) > 0.35 && (y * 1.6) % 1 < 0.6) col = hex(rnd > 0.5 ? '#6a9a4a' : '#4e7a34');
          }
        }
        const o = (gy * MW + gx) * 4;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    // la sombra de cada casa, a su derecha (la luz viene de arriba a la izquierda)
    for (const e of R.edificios) {
      const L = e.lado / 2, s = 1.2 + e.alto / 40;
      const q = (dx, dy) => { const [u, v] = proy(e.x + dx, e.y + dy); return [u + OX, v]; };
      P.relleno([q(-L, L), q(L, L), q(L + s, L), q(L + s, -L), q(L, -L)], (x, y) => {
        if (x < 0 || y < 0 || x >= MW || y >= MH) return null;
        const k = (y * MW + x) * 4;
        d[k] *= 0.8; d[k + 1] *= 0.8; d[k + 2] *= 0.84;
        return null;
      });
    }
    this.suelo = P.lienzo();
  },

  // ---------------------------------------------------------------- por dónde se puede andar
  // 0 bloqueado, 3 hierba, 5 calle o plaza; fuera de la empalizada, nada (salvo el camino de los portones)
  generarRejilla() {
    const RW = this.RW, RH = this.RH, R = new Uint8Array(RW * RH), D = ROBLEDO;
    for (let cy = 0; cy < RH; cy++) {
      const v = cy * REJ + 2;
      for (let cx = 0; cx < RW; cx++) {
        const u = cx * REJ + 2 - OX, x = (u / 16 + v / 8) / 2, y = (v / 8 - u / 16) / 2;
        let c = 0;
        if (this.dentro(x, y, 0.45)) c = this.calle(x, y) < 1 || Math.hypot(x - D.plaza.x, y - D.plaza.y) < D.plaza.r ? 5 : 3;
        // el hueco de los portones, para pisar las salidas
        if (Math.abs(y - D.portonOeste.y) < 1 && x > D.x0 - 1.2 && x < D.x0 + 1) c = 5;
        if (Math.abs(x - D.portonEste.x) < 1 && y > D.y0 - 1.2 && y < D.y0 + 1) c = 5;
        if (c && this.enCasa(x, y, 0.22)) c = 0;
        R[cy * RW + cx] = c;
      }
    }
    this.rejilla = R;
  },
  terreno(x, y) { return Mundo.terreno.call(this, x, y); },

  // ---------------------------------------------------------------- decorado
  colocarDecorado() {
    const rng = generadorSemilla(3141), D = ROBLEDO;
    const poner = (tipo, x, y, [cv, ax, ay], radio = 0, extra = {}) => {
      const o = Object.assign({ tipo, x, y, cv, ax, ay, radio }, extra);
      this.decor.push(o);
      return o;
    };
    const luz = (x, y, r, color, k = 0) => this.luces.push({ x, y, r, color, k, fase: rng() * 6 });

    // casas
    for (const e of D.edificios) {
      const casa = crearCasa(Object.assign({ sinNieve: true }, e));
      this.decor.push({ tipo: 'edificio', id: e.id, x: e.x, y: e.y, cv: casa.cv, ax: casa.ax, ay: casa.ay, radio: 0, brillos: casa.brillos, tapa: true });
      for (const [dx, dy, r, color, k] of casa.luces) luz(e.x + dx, e.y + dy, r, color, k);
      if (casa.humo) this.humos.push({ x: e.x + casa.humo[0], y: e.y + casa.humo[1], z: casa.humo[2], grande: e.id === 'herreria' });
      if (e.id !== 'casa') this[e.id] = { x: e.x, y: e.y, lado: e.lado };
    }

    // la empalizada: troncos afilados detrás (arriba a la izquierda y arriba a la derecha) y una cerca baja delante
    for (let y = D.y0; y <= D.y1; y += 0.42) {
      if (Math.abs(y - D.portonOeste.y) < 0.95) continue;
      const [cv, ax, ay] = PropsBosque.poste(rng);
      this.decor.push({ tipo: 'poste', x: D.x0 - 0.1, y, cv, ax, ay, radio: 0 });
    }
    for (let x = D.x0; x <= D.x1; x += 0.42) {
      if (Math.abs(x - D.portonEste.x) < 0.95) continue;
      const [cv, ax, ay] = PropsBosque.poste(rng);
      this.decor.push({ tipo: 'poste', x, y: D.y0 - 0.1, cv, ax, ay, radio: 0 });
    }
    for (let x = D.x0 + 0.5; x < D.x1; x += 1) poner('cerca', x, D.y1 + 0.15, PropsRobledo.cerca('x'), 0);
    for (let y = D.y0 + 0.5; y < D.y1; y += 1) poner('cerca', D.x1 + 0.15, y, PropsRobledo.cerca('y'), 0);
    // el portón del oeste (abierto: por él se llega del bosque) y el del este, hacia el Robledal Negro
    poner('porton', D.portonOeste.x - 0.1, D.portonOeste.y - 0.95, PropsRobledo.hojaPorton('y'), 0);
    poner('porton', D.portonOeste.x - 0.1, D.portonOeste.y + 1.15, PropsRobledo.hojaPorton('y'), 0);
    for (const s of [-1.6, 1.6]) {
      const o = poner('torre', D.portonOeste.x - 0.3, D.portonOeste.y + s, PropsBosque.torre(), 0, { tapa: true, brillos: [[-8, -40, 9, '#ffd79a', 1]] });
      luz(o.x + 0.8, o.y, 40, '#ffc870', 1);
    }
    // (atrancado hasta que Gaspar te da su permiso y Bartolo su pañuelo: Juego.prepararRobledo lo abre)
    poner('porton', D.portonEste.x, D.portonEste.y - 0.1, PropsBosque.porton(), 0, { este: true });
    {
      const [x, y] = [D.portonOeste.x + 1.2, D.portonOeste.y];
      this.salidas.push({ x: D.portonOeste.x - 0.4, y, r: 1.1, destino: 'bosque', entrada: 'robledo', nombre: 'Bosque de Robledo' });
      this.entradas.bosque = { x: x + 0.6, y: y - 0.7, dir: [1, -0.2] };
      this.salidas.push({ x: D.portonEste.x, y: D.portonEste.y - 0.4, r: 1.1, destino: 'guarida', entrada: 'robledo', nombre: 'El Robledal Negro' });
      this.entradas.guarida = { x: D.portonEste.x, y: D.portonEste.y + 2, dir: [0.2, 1] };
    }

    // la plaza: el pozo, el roble viejo, la baliza (siempre encendida: aquí llega la luz) y bancos
    {
      const P = D.plaza;
      poner('pozo', P.x + 0.6, P.y - 0.8, PropsRobledo.pozo(), 0.55);
      const [cv, ax, ay] = PropsBosque.roble(generadorSemilla(77), 1.35);
      poner('arbol', P.x - 2.4, P.y + 1.6, [cv, ax, ay], 0.35, { tapa: true });
      const bx = P.x - 1.2, by = P.y - 2.2;
      this.balizas.push({ x: bx, y: by, encendida: true, progreso: 0, brillo: 1, nombre: 'Baliza de Robledo', fija: true });
      this.decor.push({ tipo: 'baliza', x: bx, y: by, radio: 0.42, baliza: this.balizas[0] });
      this.entradas.baliza = { x: bx + 1.2, y: by + 0.7, dir: [0.4, 1] };
      this.inicio = { x: bx + 1.2, y: by + 0.7 };
      poner('banco', P.x + 2.8, P.y + 1.4, PropsRobledo.banco(), 0.3);
      poner('banco', P.x - 0.6, P.y + 3.2, PropsRobledo.banco(), 0.3);
    }
    // farolas por las calles
    for (const [x, y] of [[16, 24.2], [21, 23.6], [30.6, 19.5], [29.5, 27.2], [23.2, 29.5], [33.5, 26.3], [20.5, 19]]) {
      const o = poner('farola', x, y, PropsRobledo.farola(), 0.22, { brillos: [[0, -25, 12, '#ffd79a', 1]] });
      luz(o.x, o.y, 46, '#ffc870', 1);
    }
    // el mercado: tres puestos al sur de la plaza
    poner('puesto', 29.2, 24.4, PropsRobledo.puesto('#3e6a3a', 'verduras'), 0.6);
    poner('puesto', 30.4, 26.9, PropsRobledo.puesto('#a83a2e', 'pan'), 0.6);
    poner('puesto', 27.6, 28.1, PropsRobledo.puesto('#c8962e', 'telas'), 0.6);
    poner('caja', 28.2, 26.2, Props.caja(), 0.35);
    poner('barril', 31.6, 25.2, Props.barril(), 0.35);
    // la herrería: yunque, leña y barril
    {
      const h = this.herreria;
      const y = poner('yunque', h.x - 1.2, h.y + h.lado / 2 + 1.5, PropsPueblo.yunque(), 0.35);
      this.yunque = { x: y.x, y: y.y };
      poner('lena', h.x + h.lado / 2 + 1.2, h.y + 0.6, PropsRobledo.lena(), 0.5);
      poner('barril', h.x - 2.8, h.y + h.lado / 2 + 0.6, Props.barril(), 0.35);
    }
    // la posada: mesas fuera, con barriles
    {
      const h = this.posada;
      poner('mesa', h.x + h.lado / 2 + 1.6, h.y - 0.4, PropsRobledo.mesa(), 0.45);
      poner('barril', h.x + h.lado / 2 + 0.7, h.y + 1.6, Props.barril(), 0.35);
      poner('barril', h.x + h.lado / 2 + 1.3, h.y + 2.1, Props.barril(), 0.35);
    }
    // la cabaña de los cazadores: la diana y un tendedero con pieles
    {
      const h = this.cazadores;
      poner('diana', h.x - 2.6, h.y - 2.2, PropsRobledo.diana(), 0.3);
      poner('tendedero', h.x - 0.4, h.y + h.lado / 2 + 1.4, PropsRobledo.tendedero(), 0.3);
    }
    // el huerto: el espantapájaros
    poner('espantapajaros', (D.huerto.x0 + D.huerto.x1) / 2, (D.huerto.y0 + D.huerto.y1) / 2, PropsRobledo.espantapajaros(), 0.3);
    // un carro con heno y alguna paca
    poner('carro', 34.5, 28.5, PropsBosque.carro(), 0.55);
    poner('heno', 33.2, 29.6, PropsRobledo.heno(), 0.45);
    poner('heno', 18.2, 33.2, PropsRobledo.heno(), 0.45);
    poner('caja', 13.8, 27.4, Props.caja(), 0.35);
    poner('caja', 14.4, 26.8, Props.caja(), 0.35);
    // junto a la empalizada del fondo: troncos apilados para el invierno y barriles junto al portón del este
    poner('troncos', 26.4, 13.8, PropsBosque.pilaTroncos(rng), 0.7);
    poner('troncos', 38.4, 14.4, PropsBosque.pilaTroncos(rng), 0.7);
    poner('barril', 29.1, 13.5, Props.barril(), 0.35);
    poner('barril', 28.5, 14.1, Props.barril(), 0.35);
    poner('caja', 33.4, 13.6, Props.caja(), 0.35);

    // vecinos: cada uno junto a su sitio
    const vecino = (id, x, y, volteado = false) => {
      const n = { id, x, y, t: rng() * 3, volteado };
      this.npcs.push(n);
      this.decor.push({ tipo: 'npc', npc: n, x, y, radio: 0.3 });
      return n;
    };
    vecino('alcaldesa', this.concejo.x - 0.2, this.concejo.y + this.concejo.lado / 2 + 1.1);
    vecino('herreroRobledo', this.yunque.x - 0.6, this.yunque.y + 0.1);  // detrás del yunque, con el martillo encima
    vecino('mercader', 29.9, 25.5, true);
    vecino('cazador', this.cazadores.x - 1.6, this.cazadores.y + 0.9);
    vecino('bartolo', this.posada.x + this.posada.lado / 2 + 2.4, this.posada.y + 0.2, true);
    vecino('guardia', D.portonOeste.x + 1.4, D.portonOeste.y - 1.8);

    // carteles
    const cartel = (x, y, texto) => {
      const cv = sprite(SPR.cartel, PAL.cartel), o = poner('cartel', x, y, [cv, Math.floor(cv.width / 2), cv.height - 2], 0.3);
      this.carteles.push({ x: o.x, y: o.y, texto });
    };
    cartel(D.portonOeste.x + 1.6, D.portonOeste.y + 1.6, 'Bosque de Robledo');
    cartel(D.portonEste.x + 1.6, D.portonEste.y + 1.4, 'El Robledal Negro');

    // el bosque alrededor: robles fuera de la empalizada
    for (let n = 0, intentos = 0; n < 140 && intentos < 4000; intentos++) {
      const u = -OX + rng() * MW, v = rng() * (MH + 40), x = (u / 16 + v / 8) / 2, y = (v / 8 - u / 16) / 2;
      if (this.dentro(x, y, -1.3)) continue;
      const [cv, ax, ay] = PropsBosque.arbol(Math.floor(rng() * 1e6));
      this.decor.push({ tipo: 'arbol', x, y, cv, ax, ay, radio: 0, tapa: true });
      n++;
    }
    for (const o of this.decor) o.clave = (o.x + o.y) * 8;
  },
};

// ---------------------------------------------------------------- piezas de Robledo
const PropsRobledo = {
  // El pozo de la plaza: un cilindro de piedra con su tejadillo y el cubo colgado.
  pozo() {
    const P = new Px(28, 40), c = hex, cx = 14, base = 34;
    P.elipse(cx, base - 2, 11, 5, c('#5c584f'));
    P.rect(cx - 11, base - 12, cx + 11, base - 2, c('#7a7466'));
    for (let y = base - 12; y < base - 2; y += 3) for (let x = cx - 11; x <= cx + 11; x++) if ((x + Math.floor(y / 3) * 2) % 5 === 0) P.set(x, y, c('#4a463e'));
    P.elipse(cx, base - 12, 11, 5, c('#86806f'));
    P.elipse(cx, base - 12, 8, 3.4, c('#1e3a44'));
    P.elipse(cx - 2, base - 13, 3, 1, c('#2e5a5a'));
    P.linea(cx - 10, base - 12, cx - 10, base - 30, c('#5a4028'), 2);
    P.linea(cx + 10, base - 12, cx + 10, base - 30, c('#3e2c1c'), 2);
    P.poligono([[cx - 13, base - 29], [cx, base - 37], [cx + 13, base - 29], [cx, base - 25]], c('#6a3a2e'));
    P.poligono([[cx - 13, base - 29], [cx, base - 25], [cx, base - 23], [cx - 13, base - 27]], c('#4a2a20'));
    P.linea(cx - 9, base - 22, cx + 9, base - 22, c('#8a6a44'));
    P.linea(cx + 2, base - 22, cx + 2, base - 18, c('#c8b080'));
    P.rect(cx, base - 18, cx + 4, base - 15, c('#7a5636'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), cx, base];
  },
  // Un puesto del mercado sin nieve: verduras, pan o telas.
  puesto(toldo, genero) {
    const P = new Px(36, 34), c = hex, T = c(toldo), B = c('#e8dcc4');
    P.linea(5, 12, 5, 31, c('#3a2618')); P.linea(30, 12, 30, 27, c('#3a2618'));
    P.poligono([[3, 22], [18, 29], [33, 22], [18, 15]], c('#7a5232'));
    P.poligono([[3, 22], [18, 29], [18, 32], [3, 25]], c('#5a3a22'));
    P.poligono([[18, 29], [33, 22], [33, 25], [18, 32]], c('#46301c'));
    if (genero === 'verduras') {
      for (const [x, y, k] of [[9, 20, '#6a9a4a'], [14, 22, '#d8602a'], [19, 20, '#8a3a6a'], [24, 22, '#6a9a4a'], [14, 18, '#e8c050']]) { P.elipse(x, y, 2.2, 1.6, c(k)); P.set(x - 1, y - 1, c('#ffffff')); }
    } else if (genero === 'pan') {
      for (const [x, y] of [[9, 20], [15, 22], [21, 20], [25, 22]]) { P.elipse(x, y, 2.6, 1.6, c('#c8963e')); P.linea(x - 1, y - 1, x + 1, y - 1, c('#e8c070')); }
    } else {
      for (const [x, y, k] of [[9, 19, '#3a6a9a'], [14, 21, '#c23b2c'], [19, 19, '#e8dcc4'], [24, 21, '#3e6a3a']]) P.rect(x, y, x + 3, y + 2, c(k));
    }
    P.relleno([[1, 10], [18, 2], [35, 10], [18, 16]], (x, y) => Math.floor((x - y * 0.5 + 40) / 4) % 2 ? T : B);
    for (let x = 2; x < 35; x += 3) P.set(x, 10 + (x < 18 ? (x - 1) * 6 / 17 : (35 - x) * 6 / 17), x % 2 ? T : B);
    P.contorno(c('#1a1216'));
    return [P.lienzo(), 18, 30];
  },
  farola() {
    const P = new Px(11, 32), c = hex;
    P.rect(4, 10, 5, 29, c('#3a2618'));
    P.set(4, 10, c('#5a3a22'));
    P.rect(3, 28, 6, 30, c('#4a3420'));
    P.rect(2, 2, 7, 8, c('#2e3038'));
    P.rect(3, 3, 6, 7, c('#ffe07a'));
    P.set(3, 3, c('#fff6d2')); P.set(4, 3, c('#fff6d2'));
    P.rect(1, 1, 8, 1, c('#4a3420'));
    P.set(4, 0, c('#2e3038')); P.set(5, 0, c('#2e3038'));
    P.contorno(hex('#141018'));
    return [P.lienzo(), 5, 30];
  },
  banco() {
    const P = new Px(20, 12), c = hex;
    P.poligono([[1, 6], [9, 2], [19, 7], [11, 11]], c('#8a5a34'));
    P.linea(1, 6, 9, 2, c('#a87a4a'));
    P.linea(3, 7, 3, 10, c('#3a2618')); P.linea(17, 8, 17, 11, c('#3a2618')); P.linea(10, 10, 10, 11, c('#3a2618'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 10, 10];
  },
  lena() {
    const P = new Px(22, 14), c = hex;
    for (const [x, y] of [[3, 10], [8, 10], [13, 10], [18, 10], [5.5, 6], [10.5, 6], [15.5, 6], [8, 2.5], [13, 2.5]]) {
      P.elipse(x, y, 2.6, 2.4, c('#6a4428')); P.elipse(x, y, 1.4, 1.3, c('#b08a5a')); P.set(x, y, c('#8a6a44'));
    }
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 11, 12];
  },
  // Una mesa de la posada con dos jarras.
  mesa() {
    const P = new Px(26, 18), c = hex;
    P.poligono([[2, 7], [13, 2], [24, 7], [13, 12]], c('#8a5a34'));
    P.poligono([[2, 7], [13, 12], [13, 13], [2, 8]], c('#5a3a22'));
    P.poligono([[13, 12], [24, 7], [24, 8], [13, 13]], c('#46301c'));
    for (const x of [4, 22]) P.linea(x, 8, x, 15, c('#3a2618'));
    P.linea(13, 13, 13, 17, c('#3a2618'));
    for (const [x, y] of [[9, 4], [16, 6]]) { P.rect(x, y, x + 2, y + 3, c('#c8962e')); P.rect(x, y, x + 2, y, c('#f2ece0')); P.set(x + 3, y + 1, c('#8a6a2a')); }
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 13, 15];
  },
  // La diana de los cazadores, con dos flechas clavadas.
  diana() {
    const P = new Px(18, 26), c = hex;
    P.linea(4, 12, 2, 24, c('#5a3a22'), 2); P.linea(13, 12, 15, 24, c('#3e2c1c'), 2);
    P.elipse(9, 10, 8, 8, c('#e8dcc4'));
    P.elipse(9, 10, 6, 6, c('#c23b2c'));
    P.elipse(9, 10, 4, 4, c('#e8dcc4'));
    P.elipse(9, 10, 2, 2, c('#c23b2c'));
    P.linea(10, 9, 14, 6, c('#8a6440')); P.set(15, 5, c('#e8e8f0'));
    P.linea(7, 12, 3, 9, c('#8a6440')); P.set(2, 8, c('#e8e8f0'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 9, 24];
  },
  // Un tendedero con pieles curtiéndose al sol.
  tendedero() {
    const P = new Px(30, 24), c = hex;
    P.linea(2, 4, 2, 22, c('#5a3a22'), 2); P.linea(27, 2, 27, 20, c('#3e2c1c'), 2);
    P.linea(2, 5, 27, 3, c('#c8b080'));
    P.poligono([[6, 5], [12, 4.5], [13, 13], [7, 14]], c('#8a6440'));
    P.poligono([[15, 4], [22, 3.5], [23, 11], [16, 12]], c('#6a4a30'));
    P.linea(8, 8, 11, 8, c('#a87a4a')); P.linea(17, 7, 20, 7, c('#8a6440'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 15, 21];
  },
  // El espantapájaros del huerto, con sombrero de paja.
  espantapajaros() {
    const P = new Px(22, 34), c = hex;
    P.linea(11, 10, 11, 32, c('#5a3a22'), 2);
    P.linea(2, 14, 20, 14, c('#5a3a22'), 2);
    P.rect(7, 13, 15, 22, c('#7a4a8a'));
    P.rect(7, 13, 15, 14, c('#5a3a6a'));
    for (const x of [2, 20]) { P.set(x, 16, c('#e8c050')); P.set(x, 17, c('#c8a040')); }
    P.elipse(11, 8, 4, 4, c('#d8c890'));
    P.set(9, 8, c('#1a1420')); P.set(13, 8, c('#1a1420')); P.linea(9, 10, 13, 10, c('#8a5a34'));
    P.elipse(11, 4, 7, 1.5, c('#e8c050')); P.rect(8, 1, 14, 4, c('#e8c050')); P.linea(8, 3, 14, 3, c('#c23b2c'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 11, 32];
  },
  heno() {
    const P = new Px(22, 16), c = hex;
    P.poligono([[2, 7], [11, 3], [20, 7], [11, 11]], c('#e8c870'));
    P.poligono([[2, 7], [11, 11], [11, 15], [2, 11]], c('#c8a050'));
    P.poligono([[11, 11], [20, 7], [20, 11], [11, 15]], c('#a88440'));
    for (let k = 0; k < 7; k++) P.set(3 + k * 1.2, 8 + k * 0.6, c('#a88440'));
    P.linea(6, 5, 6, 12, c('#8a6a30')); P.linea(15, 5, 15, 12, c('#6a5020'));
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 11, 13];
  },
  // Un tramo de cerca baja de madera, a lo largo de x o de y (una baldosa).
  cerca(eje) {
    const P = new Px(36, 24), c = hex, ax = 18, ay = 16;
    const G = (dx, dy, z = 0) => [ax + (dx - dy) * 16, ay + (dx + dy) * 8 - z];
    const A = eje === 'x' ? [-0.5, 0] : [0, -0.5], B = eje === 'x' ? [0.5, 0] : [0, 0.5];
    for (const z of [5, 9]) P.linea(...G(A[0], A[1], z), ...G(B[0], B[1], z), c(z > 6 ? '#8a6440' : '#6a4a2e'), 2);
    for (const p of [A, B]) { const [x, y] = G(p[0], p[1]); P.rect(x - 1, y - 12, x, y, c('#5a4028')); }
    P.contorno(c('#1a1008'));
    return [P.lienzo(), ax, ay];
  },
  // Una hoja del portón del oeste, abierta hacia dentro (a lo largo de y).
  hojaPorton(eje) {
    const P = new Px(22, 52), c = hex;
    for (let y = 0; y < 40; y++) {
      for (let x = 2; x < 18; x++) {
        const yy = y + Math.round((x - 2) * 0.5) + 2;
        P.set(x, yy, c(x % 4 === 1 ? '#3e2c1c' : '#6a4a2e'));
      }
    }
    for (const y0 of [10, 28]) P.linea(2, y0, 17, y0 + 8, c('#3a3e48'), 2);
    P.contorno(c('#1a1008'));
    return [P.lienzo(), 10, 48];
  },
};
