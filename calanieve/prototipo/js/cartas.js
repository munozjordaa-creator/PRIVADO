'use strict';
/* Los mapas grandes (capítulo 11): el de la zona, que se abre al tocar el minimapa, y el mapa dibujado de las cinco
   regiones para viajar entre balizas. Las regiones que aún no se pueden visitar siguen bajo la Bruma.
   Se suma a la interfaz (UI) de interfaz.js. */

const NOMBRE_MAPA = { calanieve: 'Calanieve', costa: 'La Costa', cuevas: 'Cuevas marinas', bosque: 'Bosque de Robledo', robledo: 'Robledo',
  guarida: 'El Robledal Negro' };

// Ruido suave para las costas y las manchas del mapa dibujado.
function ruidoCarta(x, y, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbmCarta(x, y, s) { return ruidoCarta(x, y, s) * 0.6 + ruidoCarta(x * 2.1, y * 2.1, s + 7) * 0.3 + ruidoCarta(x * 4.3, y * 4.3, s + 13) * 0.1; }

// El mapa de las cinco regiones (capítulo 4), de 0 a 1 en cada eje: el mar al oeste y al sur, Calanieve en la costa,
// el bosque y las montañas tierra adentro, las marismas al sureste y la isla del villano mar adentro.
const Carta = {
  _c: null, _k: '',
  REGIONES: [
    { id: 'costa', nombre: 'La Costa', x: 0.40, y: 0.60, rx: 0.11, ry: 0.23, lx: 0.47, ly: 0.47 },
    { id: 'robledo', nombre: 'Bosque de Robledo', x: 0.55, y: 0.27, rx: 0.14, ry: 0.17, lx: 0.55, ly: 0.27 },
    { id: 'cumbres', nombre: 'Cumbres Blancas', x: 0.83, y: 0.21, rx: 0.15, ry: 0.17, lx: 0.86, ly: 0.17 },
    { id: 'marismas', nombre: 'Las Marismas', x: 0.77, y: 0.66, rx: 0.15, ry: 0.15, lx: 0.77, ly: 0.66 },
    { id: 'isla', nombre: 'Isla del Faro Negro', x: 0.12, y: 0.72, rx: 0.085, ry: 0.13, lx: 0.12, ly: 0.56 },
  ],
  // Dónde va cada mapa de la Costa: un punto o un tramo por el que se reparten sus balizas.
  LUGARES: {
    calanieve: { a: [0.335, 0.40], b: [0.335, 0.40], nombre: [0.335, 0.33] },
    costa: { a: [0.365, 0.53], b: [0.43, 0.71], nombre: [0.47, 0.62] },
    cuevas: { a: [0.47, 0.785], b: [0.535, 0.80], nombre: [0.51, 0.74] },
    bosque: { a: [0.43, 0.355], b: [0.63, 0.25], nombre: [0.55, 0.19] },
    robledo: { a: [0.67, 0.315], b: [0.67, 0.315], nombre: [0.67, 0.375] },
    guarida: { a: [0.71, 0.275], b: [0.745, 0.255], nombre: [0.79, 0.335], dos: true },
  },
  costaX(t) { return 0.27 + 0.045 * Math.sin(t * 6.5 + 1) + 0.02 * Math.sin(t * 17 + 3); },
  surY(s) { return 0.865 + 0.035 * Math.sin(s * 8 + 2) + 0.015 * Math.sin(s * 23); },
  esTierra(s, t) {
    const n = (fbmCarta(s * 7, t * 7, 3) - 0.5) * 0.05;
    if (s > this.costaX(t) + n && t < this.surY(s) + n) return true;
    const ix = (s - 0.12) / 0.07, iy = (t - 0.74) / 0.1;
    return ix * ix + iy * iy + (fbmCarta(s * 9, t * 9, 5) - 0.5) * 0.9 < 1;
  },
  // ¿Está (s, t) dentro de la mancha de una región? (con el borde irregular)
  enRegion(R, s, t, crece = 1) {
    const dx = (s - R.x) / (R.rx * crece), dy = (t - R.y) / (R.ry * crece);
    return dx * dx + dy * dy + (fbmCarta(s * 11, t * 11, R.id.length * 17) - 0.5) * 0.7;
  },
  // El dibujo del mapa (se guarda: solo cambia con el tamaño o con las regiones abiertas).
  lienzo(w, h, abiertas) {
    const k = w + 'x' + h + ':' + abiertas.join();
    if (this._c && this._k === k) return this._c;
    const P = new Px(w, h), C = hex, tierra = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tierra[y * w + x] = this.esTierra((x + 0.5) / w, (y + 0.5) / h) ? 1 : 0;
    const T = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? tierra[y * w + x] : 0);
    const cerca = (x, y, r, v) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (T(x + i, y + j) === v) return true; return false; };
    const papel = C('#e4d2a4'), papel2 = C('#d6c08e'), arena = C('#efe2b4'), mar = C('#8fb3b2'), bajo = C('#a8c9c4'), ola = C('#6f9796'), tinta = C('#5a3a22');
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const r = hash2(x, y, 77);
        if (T(x, y)) {
          if (!T(x - 1, y) || !T(x + 1, y) || !T(x, y - 1) || !T(x, y + 1)) P.set(x, y, tinta);
          else P.set(x, y, cerca(x, y, 2, 0) ? arena : r > 0.88 ? papel2 : papel);
        } else {
          P.set(x, y, cerca(x, y, 3, 1) ? bajo : mar);
          // olitas de tinta en mar abierto
          if (y % 9 === 4 && (x + (y >> 1) * 7) % 23 < 4 && !cerca(x, y, 6, 1)) P.set(x, y + ((x % 4) === 1 || (x % 4) === 2 ? -1 : 0), ola);
        }
      }
    }
    const pt = (s, t) => [Math.round(s * w), Math.round(t * h)];
    // el río: de las cumbres a las marismas y al mar del sur
    const rio = [[0.81, 0.31], [0.78, 0.42], [0.74, 0.53], [0.76, 0.64], [0.71, 0.76], [0.69, 0.92]];
    for (let i = 0; i < rio.length - 1; i++) {
      const [x0, y0] = pt(...rio[i]), [x1, y1] = pt(...rio[i + 1]);
      P.linea(x0, y0, x1, y1, C('#6a9aa8'), 2);
    }
    // caminos de puntos
    const camino = (a, b) => {
      const [x0, y0] = pt(...a), [x1, y1] = pt(...b), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= n; i += 3) P.set(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), C('#9a7a52'));
    };
    camino([0.34, 0.41], [0.40, 0.62]); camino([0.40, 0.62], [0.49, 0.79]); camino([0.34, 0.40], [0.50, 0.30]);
    camino([0.56, 0.28], [0.77, 0.24]); camino([0.56, 0.32], [0.72, 0.60]);
    const dentro = (R, s, t) => this.enRegion(R, s, t) < 1;
    const [Rc, Rr, Rm, Rs, Ri] = ['costa', 'robledo', 'cumbres', 'marismas', 'isla'].map(id => this.REGIONES.find(R => R.id === id));
    // el bosque: arbolitos
    for (let y = 2; y < h - 4; y += 5) {
      for (let x = 2; x < w - 3; x += 5) {
        const jx = x + Math.floor(hash2(x, y, 3) * 4) - 2, jy = y + Math.floor(hash2(x, y, 4) * 4) - 2;
        if (!T(jx, jy) || !dentro(Rr, jx / w, jy / h)) continue;
        P.set(jx, jy - 2, C('#4f7a3a'));
        P.rect(jx - 1, jy - 1, jx + 1, jy, C('#3f6a30'));
        P.set(jx - 1, jy - 1, C('#6a9a4a'));
        P.set(jx, jy + 1, C('#5a3a22'));
      }
    }
    // las montañas: picos grises con nieve
    for (let y = 6; y < h; y += 9) {
      for (let x = 4 + (y % 2) * 5; x < w; x += 11) {
        const jx = x + Math.floor(hash2(x, y, 5) * 4), jy = y + Math.floor(hash2(x, y, 6) * 3);
        if (!T(jx, jy) || !dentro(Rm, jx / w, jy / h)) continue;
        const alto = 6 + Math.floor(hash2(x, y, 7) * 4);
        for (let k = 0; k <= alto; k++) {
          const a = Math.round(k * 0.8);
          for (let i = -a; i <= a; i++) P.set(jx + i, jy - alto + k, k < 3 ? C('#f6f6fa') : i < 0 ? C('#b8b2c4') : C('#8a8496'));
        }
        P.linea(jx, jy - alto, jx - Math.round(alto * 0.8), jy, tinta);
        P.linea(jx, jy - alto, jx + Math.round(alto * 0.8), jy, tinta);
      }
    }
    // las marismas: charcas y juncos
    for (let y = 3; y < h; y += 6) {
      for (let x = 3; x < w; x += 7) {
        const jx = x + Math.floor(hash2(x, y, 8) * 4), jy = y + Math.floor(hash2(x, y, 9) * 3);
        if (!T(jx, jy) || !dentro(Rs, jx / w, jy / h)) continue;
        if (hash2(x, y, 10) < 0.5) P.rect(jx - 2, jy, jx + 2, jy, C('#7ea898'));
        else { P.set(jx, jy - 2, C('#5e7a3e')); P.set(jx, jy - 1, C('#5e7a3e')); P.set(jx + 2, jy - 1, C('#6e8a4a')); P.set(jx, jy, C('#5e7a3e')); }
      }
    }
    // Calanieve: casitas de tejado rojo y el faro en su cabo
    const [cx, cy] = pt(0.335, 0.40);
    for (const [dx, dy] of [[3, 1], [7, 3], [4, 5], [9, -1], [11, 4]]) { P.rect(cx + dx, cy + dy, cx + dx + 2, cy + dy + 1, C('#f2ece0')); P.rect(cx + dx, cy + dy - 1, cx + dx + 2, cy + dy - 1, C('#b0342a')); }
    const fx = Math.round(this.costaX(0.40) * w) + 1, fy = cy;
    P.rect(fx, fy - 7, fx + 1, fy, C('#f4f0e8')); P.rect(fx, fy - 4, fx + 1, fy - 3, C('#b0342a')); P.set(fx, fy - 8, C('#ffe07a')); P.set(fx + 1, fy - 8, C('#ffe07a'));
    // la isla del villano: un faro negro
    const [ix, iy] = pt(0.12, 0.73);
    P.rect(ix, iy - 9, ix + 1, iy, C('#2a2430')); P.set(ix, iy - 10, C('#a070d0')); P.set(ix + 1, iy - 10, C('#a070d0'));
    // la rosa de los vientos
    const [nx, ny] = pt(0.93, 0.86);
    P.linea(nx, ny - 7, nx, ny + 7, tinta); P.linea(nx - 7, ny, nx + 7, ny, tinta);
    P.rect(nx - 1, ny - 6, nx + 1, ny - 3, C('#b0342a'));
    // la Bruma sobre las regiones cerradas: un tramado morado
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (const R of this.REGIONES) {
      if (abiertas.includes(R.id)) continue;
      const x0 = Math.max(0, Math.floor((R.x - R.rx * 1.4) * w)), x1 = Math.min(w - 1, Math.ceil((R.x + R.rx * 1.4) * w));
      const y0 = Math.max(0, Math.floor((R.y - R.ry * 1.4) * h)), y1 = Math.min(h - 1, Math.ceil((R.y + R.ry * 1.4) * h));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const e = this.enRegion(R, x / w, y / h, 1.25), dens = Math.min(0.82, (1.1 - e) * 1.6);
          if (dens > bayer[(y % 4) * 4 + (x % 4)] / 16) P.set(x, y, hash2(x >> 2, y >> 2, 12) > 0.75 ? [154, 122, 186, 230] : [92, 60, 124, 215]);
        }
      }
    }
    // el borde del papel
    for (let x = 0; x < w; x++) { P.set(x, 0, tinta); P.set(x, h - 1, tinta); P.set(x, 1, [90, 58, 34, 90]); P.set(x, h - 2, [90, 58, 34, 90]); }
    for (let y = 0; y < h; y++) { P.set(0, y, tinta); P.set(w - 1, y, tinta); P.set(1, y, [90, 58, 34, 90]); P.set(w - 2, y, [90, 58, 34, 90]); }
    this._c = P.lienzo();
    this._k = k;
    return this._c;
  },
};

Object.assign(UI, {
  // ---------------------------------------------------------------- el mapa de la zona
  dibujarMapa(ctx) {
    const W = this.W, H = this.H, z = this.zonas, mm = Mundo.minimapa, J = Juego.J, t = Juego.tiempoReal();
    ctx.fillStyle = 'rgba(6,4,10,0.8)';
    ctx.fillRect(0, 0, W, H);
    const e = Math.max(1, Math.floor(Math.min((W - 24) / mm.width, (H - 58) / mm.height)));
    const mw = mm.width * e, mh = mm.height * e, x = Math.round((W - mw) / 2), y = Math.round((H - mh) / 2) + 6;
    const pw = Math.max(mw + 16, 220), px = Math.round((W - pw) / 2), py = y - 24;
    caja(ctx, px, py, pw, mh + 44, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, NOMBRE_MAPA[Mundo.id] || Mundo.nombre, px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    ctx.drawImage(mm, x, y, mw, mh);
    const ex = mw / MW, ey = mh / MH, mx = u => x + (u + OX) * ex, my = v => y + v * ey, pos = o => { const [u, v] = proy(o.x, o.y); return [Math.round(mx(u)), Math.round(my(v))]; };
    if (Mundo.limiteBruma < 980) {
      ctx.fillStyle = 'rgba(60,20,90,0.45)';
      ctx.fillRect(Math.round(mx(Mundo.limiteBruma)), y, Math.round(x + mw - mx(Mundo.limiteBruma)), mh);
    }
    const etiquetas = [];
    for (const n of Mundo.npcs) {
      const [a, b] = pos(n);
      ctx.fillStyle = '#7aff8a'; ctx.fillRect(a - 1, b - 1, 3, 3);
      const nombre = VECINOS[n.id].corto;
      etiquetas.push([a, b - 12, nombre[0].toUpperCase() + nombre.slice(1), '#c8f0c0']);
    }
    for (const c of Mundo.cofres || []) {
      const [a, b] = pos(c);
      ctx.fillStyle = c.abierto ? '#5a4030' : '#e8c050'; ctx.fillRect(a - 1, b - 1, 3, 2);
    }
    for (const s of Mundo.salidas) {
      const [a, b] = pos(s);
      ctx.fillStyle = Math.floor(t * 2) % 2 ? '#f2ece0' : '#c8a050';
      ctx.fillRect(a - 2, b - 2, 5, 5);
      etiquetas.push([a, b + 5, 'A ' + (NOMBRE_MAPA[s.destino] || s.destino), '#f2ece0']);
    }
    for (const b of Mundo.balizas) {
      const [a, c] = pos(b);
      ctx.fillStyle = '#100c14'; ctx.fillRect(a - 3, c - 3, 7, 7);
      ctx.fillStyle = b.encendida ? '#ffe07a' : '#6a6672'; ctx.fillRect(a - 2, c - 2, 5, 5);
      if (b.nombre) etiquetas.push([a, c + 5, b.nombre, b.encendida ? '#ffe07a' : '#8a8690']);
    }
    // la misión que sigues
    const o = Opciones.v.flecha && Juego.objetivoMision();
    if (o && !Mundo.salidas.includes(o)) {
      const [a, b] = pos(o), by = b - 9 + Math.round(Math.abs(Math.sin(t * 4)) * -3);
      Fuente.dibujar(ctx, '!', a + 1, by, '#ffd75e', '#2a1606', 1, 'c');
    }
    // los nombres, sin pisarse
    const usados = [];
    for (const [a, b, txt, col] of etiquetas) {
      const w = Fuente.ancho(txt) + 4;
      let lx = Math.round(a - w / 2), ly = b;
      lx = Math.max(x, Math.min(x + mw - w, lx));
      for (let k = 0; k < 4 && usados.some(r => lx < r[0] + r[2] && r[0] < lx + w && ly < r[1] + 10 && r[1] < ly + 10); k++) ly += 10;
      usados.push([lx, ly, w]);
      ctx.fillStyle = 'rgba(10,8,14,0.75)'; ctx.fillRect(lx, ly, w, 10);
      Fuente.dibujar(ctx, txt, lx + 2, ly + 2, col);
    }
    const [a, b] = pos(J);
    ctx.fillStyle = Math.floor(t * 3) % 2 ? '#ffffff' : '#7ad0ff';
    ctx.fillRect(a - 2, b - 2, 5, 5);
    ctx.fillStyle = '#100c14'; ctx.fillRect(a - 1, b - 1, 3, 3);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(a, b, 1, 1);
    Fuente.dibujar(ctx, 'Tú', a + 5, b - 3, '#ffffff', '#100c14');
    Fuente.dibujar(ctx, 'Balizas en amarillo · salidas parpadeando · tú, en blanco', W / 2, py + mh + 31, '#8a8098', null, 1, 'c');
  },
  tocarMapa(x, y) { this.atras(); },

  // ---------------------------------------------------------------- viajar: el mapa dibujado de las cinco regiones
  dibujarViaje(ctx) {
    const W = this.W, H = this.H, z = this.zonas, t = Juego.tiempoReal(), J = Juego.J;
    ctx.fillStyle = 'rgba(6,4,10,0.7)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 8, 480), ph = Math.min(H - 8, 262), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Viajar', px + 8, py + 7, '#ffd75e', '#100c14');
    Fuente.dibujar(ctx, 'La luz del faro une las balizas encendidas', px + 52, py + 7, '#8a8098');
    this.cerrarX(ctx, px, py, pw);
    const mx = px + 6, my = py + 20, mw = pw - 12, mh = ph - 48;
    // el bosque se destapa cuando la luz del faro llega al Camino Real
    const bosque = Juego.caminoAbierto('bosque');
    ctx.drawImage(Carta.lienzo(mw, mh, bosque ? ['costa', 'robledo'] : ['costa']), mx, my);
    const P = (s, q) => [Math.round(mx + s * mw), Math.round(my + q * mh)];
    // los nombres de las regiones (las cerradas, en lila sobre la Bruma); el del bosque, si aún no has ido
    for (const R of Carta.REGIONES) {
      if (R.id === 'costa') continue;
      const abierta = R.id === 'robledo' && bosque;
      if (abierta && this.viajes.some(m => m.id === 'bosque')) continue;
      const [a, b] = P(R.lx, R.ly);
      Fuente.dibujar(ctx, R.nombre, a, b - 4, abierta ? '#4a2a14' : '#e8dcf8', abierta ? '#f2e6c4' : '#3a2448', 1, 'c');
      Fuente.dibujar(ctx, abierta ? 'La brújula señala aquí' : 'Bajo la Bruma', a, b + 7, abierta ? '#8a5a14' : '#b8a0d8', abierta ? '#f2e6c4' : '#2a1a38', 1, 'c');
    }
    // los lugares de la Costa y sus balizas, repartidas por su tramo
    z.viajes = [];
    for (const m of this.viajes) {
      const L = Carta.LUGARES[m.id];
      if (!L) continue;
      const [nx, ny] = P(...L.nombre), nombre = NOMBRE_MAPA[m.id] || m.nombre;
      // (los nombres largos, en dos líneas, para que quepan entre los demás)
      if (L.dos) {
        const k = nombre.lastIndexOf(' ');
        Fuente.dibujar(ctx, nombre.slice(0, k), nx, ny - 9, '#4a2a14', '#f2e6c4', 1, 'c');
        Fuente.dibujar(ctx, nombre.slice(k + 1), nx, ny + 1, '#4a2a14', '#f2e6c4', 1, 'c');
      } else Fuente.dibujar(ctx, nombre, nx, ny - 4, '#4a2a14', '#f2e6c4', 1, 'c');
      const bs = [...m.balizas].sort((p, q) => p.u - q.u);
      bs.forEach((b, k) => {
        const f = bs.length > 1 ? k / (bs.length - 1) : 0.5, [bx, by] = P(L.a[0] + (L.b[0] - L.a[0]) * f, L.a[1] + (L.b[1] - L.a[1]) * f);
        const sel = this.selViaje && this.selViaje.mapa === m.id && this.selViaje.i === b.i, ic = IconosAccion.get('viajar');
        if (b.on) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 3 + k);
          ctx.drawImage(brillo(9, '#ffe07a'), bx - 9, by - 9);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }
        if (sel) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 8, by - 8, 16, 16); ctx.fillStyle = '#2a2238'; ctx.fillRect(bx - 7, by - 7, 14, 14); }
        ctx.globalAlpha = b.on ? 1 : 0.45;
        ctx.drawImage(ic, bx - Math.floor(ic.width / 2), by - Math.floor(ic.height / 2));
        ctx.globalAlpha = 1;
        if (b.aqui) {
          const yy = by - 14 + Math.round(Math.abs(Math.sin(t * 4)) * -3);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 1, yy, 3, 4); ctx.fillRect(bx, yy + 4, 1, 1);
        }
        z.viajes.push({ mapa: m.id, i: b.i, b, lugar: m.nombre, x: bx - 9, y: by - 9, w: 18, h: 18 });
      });
    }
    // abajo: la baliza elegida y el botón de viajar
    const s = this.selViaje && z.viajes.find(v => v.mapa === this.selViaje.mapa && v.i === this.selViaje.i), yb = py + ph - 24;
    z.ir = null;
    if (!s) Fuente.dibujar(ctx, this.tactil ? 'Toca una baliza encendida para viajar a ella' : 'Haz clic en una baliza encendida para viajar a ella', px + 10, yb + 7, '#b8a8c8');
    else {
      const nombre = `${s.b.nombre} · ${NOMBRE_MAPA[s.mapa] || s.lugar}`;
      Fuente.dibujar(ctx, nombre, px + 10, yb + 7, s.b.on ? '#ffe07a' : '#8a8690');
      if (s.b.aqui) Fuente.dibujar(ctx, 'Estás aquí', px + pw - 12, yb + 7, '#8a8098', null, 1, 'd');
      else if (!s.b.on) Fuente.dibujar(ctx, 'Apagada: enciéndela primero', px + pw - 12, yb + 7, '#8a8098', null, 1, 'd');
      else { z.ir = this.boton(ctx, px + pw - 92, yb + 2, 80, 'Viajar', 'si', 18); Object.assign(z.ir, { mapa: s.mapa, i: s.i }); }
    }
  },
  tocarViaje(x, y) {
    const z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    if (z.ir && dentro(x, y, z.ir)) {
      const v = z.ir;
      this.cerrar();
      Juego.viajar(v.mapa, Juego.junto(v));
      Logros.contar('viajes');
      return;
    }
    // la más cercana al toque (las balizas son pequeñas)
    let mejor = null, md = 16;
    for (const v of z.viajes || []) {
      const d = Math.hypot(x - (v.x + 9), y - (v.y + 9));
      if (d < md) { md = d; mejor = v; }
    }
    if (mejor) { this.selViaje = { mapa: mejor.mapa, i: mejor.i }; Sonido.sonar(mejor.b.on && !mejor.b.aqui ? 'boton' : 'vacio'); }
  },
});
