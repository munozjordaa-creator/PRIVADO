'use strict';
/* Controles táctiles (y teclado para probar en el ordenador), la interfaz de juego, la bolsa, los atributos y los menús. */

const HIERRO = '#5a5f6b', HIERRO_C = '#8d939f', HIERRO_O = '#2e3038';
const RAMA = {
  acero: { fondo: '#3c2226', borde: '#d8d8e0' },
  luz: { fondo: '#3c3420', borde: '#ffd75e' },
  art: { fondo: '#1f3532', borde: '#7ad0c0' },
};

// Círculo de píxeles con relleno y borde (se guarda para no repetirlo cada frame).
const _circulos = new Map();
function circulo(r, relleno, borde, grosor = 1) {
  const k = [r, relleno, borde, grosor].join();
  let c = _circulos.get(k);
  if (c) return c;
  const p = new Px(r * 2 + 1, r * 2 + 1), f = relleno ? hex(relleno) : null, b = hex(borde);
  for (let y = 0; y <= r * 2; y++) {
    for (let x = 0; x <= r * 2; x++) {
      const d = Math.hypot(x - r, y - r);
      if (d <= r - grosor + 0.3) { if (f) p.set(x, y, f); } else if (d <= r + 0.3) p.set(x, y, b);
    }
  }
  c = p.lienzo();
  _circulos.set(k, c);
  return c;
}
function caja(ctx, x, y, w, h, fondo = 'rgba(14,10,20,0.88)', borde = '#8a6a32') {
  ctx.fillStyle = fondo;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = borde;
  ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
}
function dentro(x, y, r) { return r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; }

// ---------------------------------------------------------------- entrada
const Entrada = {
  punteros: new Map(), teclas: new Set(), pulsado: new Set(), atacar: false,
  joy: { id: null, bx: 0, by: 0, x: 0, y: 0 },

  abajo(id, x, y) {
    if (UI.tocar(x, y)) { this.punteros.set(id, { tipo: 'ui' }); return; }
    if (Principal.estado !== 'juego' || UI.panel) return;
    const b = UI.botonEn(x, y);
    if (b) {
      this.punteros.set(id, { tipo: 'boton', b });
      b.pulsado = true;
      if (b.id === 'atacar' && Mundo.seguro) this.pulsado.add('accion');
      else if (b.id === 'atacar') this.atacar = true;
      else this.pulsado.add(b.id);
      return;
    }
    if (x < UI.W * 0.5 && y > 34 && this.joy.id === null) {
      const j = this.joy;
      j.id = id;
      j.bx = Math.max(34, Math.min(UI.W * 0.5 - 34, x));
      j.by = Math.max(70, Math.min(UI.H - 34, y));
      j.x = x; j.y = y;
      this.punteros.set(id, { tipo: 'joy' });
    }
  },
  mover(id, x, y) {
    const p = this.punteros.get(id);
    if (!p || p.tipo !== 'joy') return;
    const j = this.joy;
    j.x = x; j.y = y;
    const dx = x - j.bx, dy = y - j.by, L = Math.hypot(dx, dy), R = 30;
    if (L > R * 1.5) { j.bx = x - dx / L * R * 1.5; j.by = y - dy / L * R * 1.5; }
  },
  arriba(id) {
    const p = this.punteros.get(id);
    if (!p) return;
    if (p.tipo === 'joy') this.joy.id = null;
    if (p.tipo === 'boton') {
      p.b.pulsado = false;
      if (p.b.id === 'atacar') this.atacar = [...this.punteros.values()].some(q => q !== p && q.tipo === 'boton' && q.b.id === 'atacar');
    }
    this.punteros.delete(id);
  },
  soltarTodo() {
    this.punteros.clear(); this.teclas.clear(); this.pulsado.clear(); this.atacar = false; this.joy.id = null;
    for (const b of Object.values(UI.b)) b.pulsado = false;
  },
  tecla(k, abajo) {
    if (!abajo) { this.teclas.delete(k); return; }
    this.teclas.add(k);
    const mapa = { 1: 'hab0', u: 'hab0', 2: 'hab1', i: 'hab1', 3: 'hab2', o: 'hab2', 4: 'hab3', l: 'hab3', k: 'esquivar', shift: 'esquivar', q: 'pocion' };
    if (Principal.estado === 'titulo') { if (k === 'enter' || k === ' ') Principal.elegir(!!Principal.guardado); return; }
    if (Principal.estado !== 'juego') return;
    if (UI.panel && UI.teclaPanel(k)) return;
    if (k === 'b' || k === 'tab') { UI.alternar('bolsa'); return; }
    if (k === 'c') { UI.alternar('atributos'); return; }
    if (k === 'escape' && UI.panel && UI.panel !== 'pausa') { UI.cerrar(); return; }
    if (k === 'escape' || k === 'p') { UI.alternar('pausa'); return; }
    if (k === 'm') { Sonido.alternar(); return; }
    if (UI.panel) return;
    // E (y, en el pueblo, también J y espacio): hablar, abrir el baúl, viajar... o equipar la mejor arma
    if (k === 'e' || (Mundo.seguro && (k === 'j' || k === ' '))) {
      if (Juego.accion) { this.pulsado.add('accion'); return; }
      if (k === 'e' && Juego.oferta) { Juego.equipar(Juego.oferta.item); return; }
    }
    if (mapa[k] && !Mundo.seguro) this.pulsado.add(mapa[k]);
  },
  // Convierte lo que pulsa el jugador en órdenes para el personaje.
  ordenes() {
    let jx = 0, jy = 0;
    const j = this.joy;
    if (j.id !== null) {
      const dx = j.x - j.bx, dy = j.y - j.by, L = Math.hypot(dx, dy), R = 30;
      if (L > 4) { const m = Math.min(1, (L - 4) / (R * 0.7)); jx = dx / L * m; jy = dy / L * m; }
    }
    const T = this.teclas, kx = (T.has('d') || T.has('arrowright') ? 1 : 0) - (T.has('a') || T.has('arrowleft') ? 1 : 0);
    const ky = (T.has('s') || T.has('arrowdown') ? 1 : 0) - (T.has('w') || T.has('arrowup') ? 1 : 0);
    if (kx || ky) { const L = Math.hypot(kx, ky); jx = kx / L; jy = ky / L; }
    // dirección en pantalla → dirección en el mundo isométrico
    let wx = jx / 32 + jy / 16, wy = jy / 16 - jx / 32;
    const Lw = Math.hypot(wx, wy), m = Math.min(1, Math.hypot(jx, jy));
    if (Lw > 0) { wx = wx / Lw * m; wy = wy / Lw * m; }
    const P = this.pulsado;
    const o = {
      mover: [wx, wy], atacar: !UI.panel && (this.atacar || T.has('j') || T.has(' ')),
      habilidad: HABILIDADES.map((h, i) => P.has('hab' + i)), esquivar: P.has('esquivar'), pocion: P.has('pocion'),
      accion: P.has('accion'),
    };
    P.clear();
    return o;
  },
};

// ---------------------------------------------------------------- interfaz
const UI = {
  W: 0, H: 0, b: {}, panel: null, sel: -1, zonas: {}, confirmar: 0, prov: {},
  tactil: ('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer: coarse)').matches),

  disponer(W, H) {
    this.W = W; this.H = H;
    // Las cuatro habilidades y la esquiva forman un arco alrededor del botón de ataque.
    const ax = W - 52, ay = H - 52, R = 68;
    const pol = (g) => ({ x: Math.round(ax + Math.cos(g * Math.PI / 180) * R), y: Math.round(ay + Math.sin(g * Math.PI / 180) * R) });
    const viejo = this.b;
    this.b = {
      atacar: { id: 'atacar', x: ax, y: ay, r: 25 },
      esquivar: { id: 'esquivar', ...pol(295), r: 14 },
      pocion: { id: 'pocion', x: 24, y: H - 120, r: 14 },
    };
    HABILIDADES.forEach((h, i) => { this.b['hab' + i] = { id: 'hab' + i, ...pol(170 + i * 31), r: 16 }; });
    for (const k in this.b) if (viejo[k]) this.b[k].pulsado = viejo[k].pulsado;
    this.zonas.nivel = { x: 64, y: 0, w: 86, h: 40 };
    this.zonas.bolsa = { x: W - 58, y: 0, w: 30, h: 30 };
    this.zonas.pausa = { x: W - 28, y: 0, w: 28, h: 30 };
  },
  botonEn(x, y) {
    let mejor = null, md = Infinity;
    for (const b of Object.values(this.b)) {
      if (Mundo.seguro && b.id !== 'atacar') continue;
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= b.r + 9 && d < md) { md = d; mejor = b; }
    }
    return mejor;
  },
  abrir(p) {
    this.panel = p; this.sel = -1; this.confirmar = 0; this.prov = {}; this.nota = null;
    if (p === 'viaje') this.prepararViajes();
    Entrada.soltarTodo();
    Sonido.sonar('boton');
  },
  cerrar() {
    // los puntos puestos en el panel de atributos se pueden quitar hasta cerrarlo
    if (this.panel === 'atributos') { this.prov = {}; Juego.guardar(); }
    this.panel = null; this.dlg = null; this.nota = null;
    Sonido.sonar('boton');
  },
  alternar(p) { if (Principal.estado !== 'juego') return; if (this.panel === p) this.cerrar(); else this.abrir(p); },

  // Toques que no son de combate: menús, bolsa y la oferta de equipar.
  tocar(x, y) {
    if (Principal.estado === 'titulo') { Principal.tocarTitulo(x, y); return true; }
    if (Principal.estado !== 'juego' || Principal.vertical) return true;
    if (this.panel === 'bolsa') { this.tocarBolsa(x, y); return true; }
    if (this.panel === 'pausa') { this.tocarPausa(x, y); return true; }
    if (this.panel === 'atributos') { this.tocarAtributos(x, y); return true; }
    if (this.tocarPaneles(x, y)) return true;
    if (Juego.viaje) return true;
    if (Juego.accion && dentro(x, y, this.zonas.accion)) { Juego.interactuar(); return true; }
    if (dentro(x, y, this.zonas.nivel)) { this.abrir('atributos'); return true; }
    if (dentro(x, y, this.zonas.bolsa)) { this.abrir('bolsa'); return true; }
    if (dentro(x, y, this.zonas.pausa)) { this.abrir('pausa'); return true; }
    if (Juego.oferta && dentro(x, y, this.zonas.oferta)) { Juego.equipar(Juego.oferta.item); return true; }
    return false;
  },

  // ---------------------------------------------------------------- HUD
  dibujar(ctx) {
    const J = Juego.J, W = this.W, H = this.H, t = Juego.tiempo;
    if (J.estado === 'muerto') {
      ctx.fillStyle = `rgba(70,0,10,${Math.min(0.35, J.t * 0.3)})`;
      ctx.fillRect(0, 0, W, H);
    } else if (J.vida < J.s.vidaMax * 0.3) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 6);
      ctx.fillStyle = '#5a0010';
      ctx.fillRect(0, 0, W, 3); ctx.fillRect(0, H - 3, W, 3); ctx.fillRect(0, 0, 3, H); ctx.fillRect(W - 3, 0, 3, H);
      ctx.globalAlpha = 1;
    }
    this.farol(ctx, 3, 3, J.vida / J.s.vidaMax, '#c0202c', '#ff6a6a', '#7a1018', Math.ceil(J.vida), t, J.escudo / J.s.vidaMax);
    this.farol(ctx, 35, 3, J.luz / J.s.luzMax, '#e0a420', '#fff0a0', '#9a6a10', Math.floor(J.luz), t + 1.3);
    // nivel, experiencia y doblones
    const anchoNivel = Fuente.dibujar(ctx, 'Nivel ' + J.nivel, 70, 6, '#ffd75e', '#100c14');
    if (J.puntos > 0) {
      // puntos de atributo sin repartir: una insignia que parpadea junto al nivel
      const txt = '+' + J.puntos, bx = 70 + anchoNivel + 4, bw = Fuente.ancho(txt) + 6;
      caja(ctx, bx, 4, bw, 11, Math.floor(t * 2.5) % 2 ? '#ffd75e' : '#c8962a', '#100c14');
      Fuente.dibujar(ctx, txt, bx + 3, 6, '#2a1606');
    }
    const xpMax = BAL.xpNivel(J.nivel), fx = Math.min(1, J.xp / xpMax);
    ctx.fillStyle = '#100c14'; ctx.fillRect(69, 16, 76, 6);
    ctx.fillStyle = '#2a2234'; ctx.fillRect(70, 17, 74, 4);
    ctx.fillStyle = '#d8b440'; ctx.fillRect(70, 17, Math.round(74 * fx), 4);
    ctx.fillStyle = '#fff0a0'; ctx.fillRect(70, 17, Math.round(74 * fx), 1);
    Mini.dibujar(ctx, Math.floor(J.xp) + '/' + xpMax, 70, 24, '#c8b88a');
    ctx.drawImage(Juego.SP.suelo.doblones, 69, 32);
    Fuente.dibujar(ctx, J.doblones, 80, 33, '#f2d23c', '#100c14');
    this.mision(ctx);
    this.minimapa(ctx);
    // bolsa y pausa
    caja(ctx, W - 56, 3, 24, 22, 'rgba(14,10,20,0.8)', '#8a6a32');
    ctx.drawImage(Juego.SP.bolsa, W - 51, 6);
    if (J.bolsa.length) Mini.dibujar(ctx, J.bolsa.length, W - 36, 18, '#ffffff');
    caja(ctx, W - 28, 3, 24, 22, 'rgba(14,10,20,0.8)', '#8a6a32');
    ctx.drawImage(Juego.SP.pausa, W - 23, 7);
    this.barraElite(ctx);
    this.flechaMision(ctx, t);
    this.avisos(ctx);
    this.controles(ctx, t);
    this.oferta(ctx);
    this.pildora(ctx, t);
    this.cartel(ctx);
  },

  // Lo que hay cerca para usar ("Hablar con Remedios"): una píldora abajo, en el centro, que también se toca.
  pildora(ctx, t) {
    const a = Juego.accion;
    this.zonas.accion = null;
    if (!a || this.panel || Juego.viaje) return;
    const texto = this.tactil ? a.texto : a.texto + ' (E)', ic = IconosAccion.get(a.tipo);
    const w = Fuente.ancho(texto) + ic.width + 18, h = 20, x = Math.round(this.W / 2 - w / 2);
    const y = this.zonas.oferta ? this.zonas.oferta.y - h - 4 : this.H - h - 8;
    caja(ctx, x, y, w, h, 'rgba(18,13,26,0.92)', Math.floor(t * 2) % 2 ? '#ffd75e' : '#c8a050');
    ctx.drawImage(ic, x + 6, y + Math.round((h - ic.height) / 2));
    Fuente.dibujar(ctx, texto, x + ic.width + 11, y + 7, '#f2ece0');
    this.zonas.accion = { x: x - 4, y: y - 4, w: w + 8, h: h + 8 };
  },
  // Flecha en el borde de la pantalla hacia el objetivo de la misión, si está fuera de la vista.
  flechaMision(ctx, t) {
    const o = Juego.objetivoMision();
    if (!o || Juego.viaje) return;
    const [sx, sy0] = Dibujo.scr(o.x, o.y), sy = sy0 - (o.id ? 18 : 8), W = this.W, H = this.H;
    const m = 18, dentroVista = sx > m && sx < W - m && sy > 40 && sy < H - m;
    if (dentroVista) {
      if (o.id) return;  // a un vecino ya lo señala su exclamación
      // una salida: una flecha que bota encima
      const by = Math.round(sy - 22 + Math.sin(t * 5) * 3);
      ctx.fillStyle = '#ffd75e';
      for (let k = 0; k < 5; k++) ctx.fillRect(sx - 4 + k, by + k, 9 - k * 2, 1);
      ctx.fillRect(sx - 1, by - 6, 3, 6);
      return;
    }
    // dentro de un marco que deja libres los botones de abajo y los textos de arriba
    const top = 44, bot = H - 84, cx = W / 2, cy = (top + bot) / 2, dx = sx - cx, dy = sy - cy;
    const k = Math.min((W / 2 - m) / Math.abs(dx || 1e-6), ((bot - top) / 2) / Math.abs(dy || 1e-6));
    const ax = cx + dx * k, ay = cy + dy * k, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 5);
    ctx.fillStyle = '#ffd75e';
    // un triángulo de píxeles que apunta hacia el objetivo
    for (let s = 0; s < 9; s++) {
      const half = Math.round((9 - s) * 0.55);
      for (let q = -half; q <= half; q++) ctx.fillRect(Math.round(ax + ux * (s - 6) - uy * q), Math.round(ay + uy * (s - 6) + ux * q), 1, 1);
    }
    ctx.globalAlpha = 1;
  },

  farol(ctx, x, y, frac, liq, hi, os, valor, t, escudo = 0) {
    frac = Math.max(0, Math.min(1, frac));
    const f = (c, a, b, w, h) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
    f(HIERRO_C, 11, 0, 8, 1); f(HIERRO_C, 9, 1, 2, 1); f(HIERRO_C, 19, 1, 2, 1); f(HIERRO_C, 8, 2, 1, 3); f(HIERRO_C, 21, 2, 1, 3);
    f(HIERRO, 6, 5, 18, 2); f(HIERRO_C, 6, 5, 18, 1); f(HIERRO, 3, 7, 24, 2); f(HIERRO_O, 3, 8, 24, 1);
    f('rgba(20,16,26,0.92)', 4, 9, 22, 24);
    const alto = Math.round(24 * frac), top = 33 - alto;
    if (alto > 0) {
      f(liq, 4, top, 22, alto);
      f(os, 4, top, 3, alto);
      for (let i = 0; i < 22; i++) if ((Math.floor(i / 3 + t * 3)) % 2) f(hi, 4 + i, top, 1, 1);
      for (const [bx, by] of [[9, 4], [16, 10], [21, 2]]) if (33 - by - 2 > top + 2) f(hi, bx, 33 - by - 2 - Math.floor((t * 6 + bx) % 4), 1, 1);
    }
    // Escudo de Luz: una capa dorada encima de la vida
    const capa = escudo > 0 ? Math.min(24 - alto, Math.max(1, Math.round(24 * escudo))) : 0;
    if (capa > 0) { f('#ffd75e', 4, top - capa, 22, capa); f('#fff6d2', 4, top - capa, 22, 1); }
    for (const bx of [4, 11, 18, 25]) f(HIERRO, bx, 9, 1, 24);
    f('rgba(255,255,255,0.3)', 7, 11, 1, 8);
    f(HIERRO, 2, 33, 26, 3); f(HIERRO_C, 2, 33, 26, 1); f(HIERRO, 5, 36, 20, 2); f(HIERRO_O, 5, 37, 20, 1);
    if (escudo > 0) {
      const oro = Math.floor(t * 4) % 2 ? '#ffe07a' : '#ffb84a';
      f(oro, 3, 8, 24, 1); f(oro, 3, 33, 24, 1); f(oro, 3, 8, 1, 26); f(oro, 26, 8, 1, 26);
    }
    Mini.dibujar(ctx, valor, x + 15, y + 40, '#f2ece0', '#100c14', 'c');
  },

  mision(ctx) {
    const m = MISIONES[Juego.mision], x = 4, y = 52;
    const texto = m ? (m.meta > 1 ? `${m.texto} ${Juego.progreso}/${m.meta}` : m.texto)
      : 'Hecho por ahora. Pronto: el Bosque de Robledo';
    const lineas = Fuente.envolver(texto, 132);
    const h = 14 + lineas.length * 10;
    ctx.fillStyle = 'rgba(10,8,14,0.55)';
    ctx.fillRect(x, y, 140, h);
    Fuente.dibujar(ctx, 'Misión', x + 4, y + 3, '#ffd75e', '#100c14');
    lineas.forEach((l, i) => Fuente.dibujar(ctx, l, x + 4, y + 14 + i * 10, '#f2ece0', '#100c14'));
  },

  minimapa(ctx) {
    const mm = Mundo.minimapa, mw = mm.width, mh = mm.height, x = this.W - mw - 5, y = 30, J = Juego.J, t = Juego.tiempo;
    if (this.W < 420) return;
    caja(ctx, x - 2, y - 2, mw + 4, mh + 4, 'rgba(10,8,14,0.85)', '#8a6a32');
    ctx.drawImage(mm, x, y);
    const ex = mw / MW, ey = mh / MH, mx = u => x + (u + OX) * ex, my = v => y + v * ey;
    if (Mundo.limiteBruma < 980) {
      ctx.fillStyle = 'rgba(60,20,90,0.45)';
      ctx.fillRect(Math.round(mx(Mundo.limiteBruma)), y, Math.round(x + mw - mx(Mundo.limiteBruma)), mh);
    }
    for (const n of Mundo.npcs) {
      const [u, v] = proy(n.x, n.y);
      ctx.fillStyle = '#7aff8a';
      ctx.fillRect(Math.round(mx(u)), Math.round(my(v)), 2, 2);
    }
    for (const s of Mundo.salidas) {
      const [u, v] = proy(s.x, s.y);
      ctx.fillStyle = Math.floor(t * 2) % 2 ? '#f2ece0' : '#c8a050';
      ctx.fillRect(Math.round(mx(u)) - 1, Math.round(my(v)) - 1, 2, 3);
    }
    for (const b of Mundo.balizas) {
      const [u, v] = proy(b.x, b.y);
      ctx.fillStyle = b.encendida ? '#ffe07a' : '#8a8690';
      ctx.fillRect(Math.round(mx(u)) - 1, Math.round(my(v)) - 1, 3, 3);
    }
    for (const e of Juego.enemigos) {
      if (!Juego.despierto(e)) continue;
      const [u, v] = proy(e.x, e.y);
      ctx.fillStyle = e.elite ? '#e070ff' : '#ff4a4a';
      ctx.fillRect(Math.round(mx(u)), Math.round(my(v)), e.elite ? 2 : 1, e.elite ? 2 : 1);
    }
    for (const o of Juego.suelo) {
      if (o.tipo !== 'arma') continue;
      const [u, v] = proy(o.x, o.y);
      ctx.fillStyle = RAREZAS[o.valor.rareza].color;
      ctx.fillRect(Math.round(mx(u)), Math.round(my(v)), 1, 1);
    }
    const [u, v] = proy(J.x, J.y);
    ctx.fillStyle = Math.floor(t * 3) % 2 ? '#ffffff' : '#7ad0ff';
    ctx.fillRect(Math.round(mx(u)) - 1, Math.round(my(v)) - 1, 3, 3);
  },

  barraElite(ctx) {
    const J = Juego.J;
    // en la pelea con el Capitán, arriba va su barra (más larga, con las marcas de sus fases)
    const jefe = Juego.jefeActivo();
    if (jefe) { this.hayElite = true; this.barraJefe(ctx, jefe); return; }
    let e = null, md = 12;
    for (const c of Juego.enemigos) {
      if (!c.elite || !Juego.despierto(c)) continue;
      const d = Juego.dist(J, c);
      if (d < md) { md = d; e = c; }
    }
    this.hayElite = !!e;
    if (!e) return;
    const w = 150, x = Math.round(this.W / 2 - w / 2), y = 4;
    Fuente.dibujar(ctx, e.nombre, this.W / 2, y, '#e8b8ff', '#100c14', 1, 'c');
    ctx.fillStyle = '#100c14'; ctx.fillRect(x - 1, y + 9, w + 2, 6);
    ctx.fillStyle = '#2a1430'; ctx.fillRect(x, y + 10, w, 4);
    ctx.fillStyle = '#c03ae0'; ctx.fillRect(x, y + 10, Math.round(w * e.vida / e.vidaMax), 4);
    ctx.fillStyle = '#f0a0ff'; ctx.fillRect(x, y + 10, Math.round(w * e.vida / e.vidaMax), 1);
    Fuente.dibujar(ctx, ['Élite', 'nivel ' + e.nivel, ...e.mods.map(m => MODS_ELITE[m].nombre)].join(' · '), this.W / 2, y + 18, '#b8a8c8', '#100c14', 1, 'c');
  },

  avisos(ctx) {
    // durante una charla no se ven (esperan a que acabe); fuera, como mucho los tres más nuevos
    if (this.panel === 'dialogo') return;
    let y = this.hayElite ? 34 : 6;
    const max = Math.max(190, this.W - 300);
    for (const a of Juego.avisos.filter(a => a.espera <= 0).slice(-3)) {
      const lineas = Fuente.ancho(a.texto) + 8 > max ? Fuente.envolver(a.texto, max - 8) : [a.texto];
      const w = Math.max(...lineas.map(l => Fuente.ancho(l))) + 8, h = 1 + lineas.length * 10, x = Math.round(this.W / 2 - w / 2);
      ctx.globalAlpha = Math.min(1, a.t * 3);
      ctx.fillStyle = 'rgba(10,8,14,0.8)';
      ctx.fillRect(x, y, w, h);
      lineas.forEach((l, i) => Fuente.dibujar(ctx, l, this.W / 2, y + 2 + i * 10, a.color, null, 1, 'c'));
      ctx.globalAlpha = 1;
      y += h + 2;
    }
  },

  cartel(ctx) {
    const c = Juego.cartel;
    if (!c || this.panel) return;
    const p = 1 - c.t / c.dur, a = Math.min(1, p * 6, c.t * 2);
    ctx.globalAlpha = a;
    // por encima de la cabeza del personaje, que va en el centro de la pantalla
    const y = Math.round(this.H * 0.24);
    // una franja oscura detrás, para que se lea aunque debajo haya nombres de botín o avisos
    const w = Math.min(this.W, Fuente.ancho(c.texto) * 3 + 80), x0 = Math.round(this.W / 2 - w / 2);
    const g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0, 'rgba(10,8,14,0)'); g.addColorStop(0.15, 'rgba(10,8,14,0.6)');
    g.addColorStop(0.85, 'rgba(10,8,14,0.6)'); g.addColorStop(1, 'rgba(10,8,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y - 5, w, 30);
    Fuente.dibujar(ctx, c.texto, this.W / 2, y, c.color, '#1a0e0a', 3, 'c');
    if (c.sub) {
      const w = Fuente.ancho(c.sub) + 10;
      ctx.fillStyle = 'rgba(10,8,14,0.7)';
      ctx.fillRect(Math.round(this.W / 2 - w / 2), y + 26, w, 12);
      Fuente.dibujar(ctx, c.sub, this.W / 2, y + 29, '#f2ece0', null, 1, 'c');
    }
    ctx.globalAlpha = 1;
  },

  controles(ctx, t) {
    const J = Juego.J, SP = Juego.SP, b = this.b;
    // joystick
    const j = Entrada.joy, activo = j.id !== null;
    const bx = activo ? j.bx : 62, by = activo ? j.by : this.H - 62;
    ctx.globalAlpha = activo ? 0.9 : 0.45;
    ctx.drawImage(circulo(30, '#0e0a1488', '#c8b88aaa'), Math.round(bx - 30), Math.round(by - 30));
    let kx = bx, ky = by;
    if (activo) {
      const dx = j.x - bx, dy = j.y - by, L = Math.hypot(dx, dy), R = Math.min(L, 30);
      if (L > 0) { kx = bx + dx / L * R; ky = by + dy / L * R; }
    }
    ctx.drawImage(circulo(12, '#e8dcc0cc', '#2a2234'), Math.round(kx - 12), Math.round(ky - 12));
    ctx.globalAlpha = 1;
    if (Mundo.seguro) {
      // en el pueblo no se lucha: el botón grande sirve para hablar, abrir el baúl, viajar o acariciar a Chispa
      const a = b.atacar, acc = Juego.accion, ic = IconosAccion.get(acc ? acc.tipo : 'hablar');
      ctx.globalAlpha = acc ? 1 : 0.4;
      ctx.drawImage(circulo(a.r, a.pulsado ? '#4a3a5aee' : '#1e1628cc', acc ? '#ffd75e' : '#8a7a5a', 2), a.x - a.r, a.y - a.r);
      ctx.drawImage(ic, Math.round(a.x - ic.width), Math.round(a.y - ic.height), ic.width * 2, ic.height * 2);
      ctx.globalAlpha = 1;
      if (!this.tactil) Fuente.dibujar(ctx, 'E', a.x + a.r - 4, a.y - a.r - 2, '#f2ece0', '#100c14');
      return;
    }
    // ataque
    const a = b.atacar, fondoA = a.pulsado ? '#4a3a5aee' : '#1e1628cc';
    ctx.drawImage(circulo(a.r, fondoA, '#c8a050', 2), a.x - a.r, a.y - a.r);
    ctx.drawImage(Juego.iconoArma(J.arma), a.x - 12, a.y - 12);
    // con el Ancla del Capitán: tres marcas que se llenan hasta la ola del tercer golpe
    if (J.arma.leg === 'ancla') for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#100c14'; ctx.fillRect(a.x - 8 + i * 6, a.y + 12, 5, 4);
      ctx.fillStyle = i < J.golpesAncla ? '#7ec8e8' : '#2c3a48'; ctx.fillRect(a.x - 7 + i * 6, a.y + 13, 3, 2);
    }
    // habilidades
    HABILIDADES.forEach((h, i) => {
      const s = b['hab' + i], rama = RAMA[h.rama];
      ctx.drawImage(circulo(s.r, rama.fondo + (s.pulsado ? 'ff' : 'dd'), rama.borde, 2), s.x - s.r, s.y - s.r);
      ctx.drawImage(SP.habilidades[h.icono], s.x - 8, s.y - 8);
      const cd = Math.max(0, J.cdHab[i]);
      if (cd > 0) this.sombraCd(ctx, s, cd / h.cd, Math.ceil(cd));
      else if (J.luz < h.coste) {
        this.sombraCd(ctx, s, 1, null, 'rgba(20,30,70,0.6)');
        Mini.dibujar(ctx, h.coste, s.x, s.y + s.r - 6, '#9ac8ff', '#100c14', 'c');
      }
      if (!this.tactil) Fuente.dibujar(ctx, String(i + 1), s.x + s.r - 4, s.y - s.r - 2, '#f2ece0', '#100c14');
    });
    // esquiva y poción
    const e = b.esquivar;
    ctx.drawImage(circulo(e.r, e.pulsado ? '#2a4a6aff' : '#1c2a3add', '#7ad0ff', 2), e.x - e.r, e.y - e.r);
    ctx.drawImage(SP.habilidades.esquiva, e.x - 9, e.y - 8);
    if (J.cdEsquiva > 0) this.sombraCd(ctx, e, J.cdEsquiva / 0.9, null);
    const p = b.pocion;
    ctx.drawImage(circulo(p.r, p.pulsado ? '#5a2430ff' : '#2a1418dd', J.pociones ? '#ff7a7a' : '#6a4a4a', 2), p.x - p.r, p.y - p.r);
    ctx.globalAlpha = J.pociones ? 1 : 0.4;
    ctx.drawImage(SP.habilidades.pocion, p.x - 8, p.y - 9);
    ctx.globalAlpha = 1;
    Mini.dibujar(ctx, J.pociones, p.x + 8, p.y + 6, '#ffffff');
    if (!this.tactil) {
      Fuente.dibujar(ctx, 'J', a.x + a.r - 4, a.y - a.r - 2, '#f2ece0', '#100c14');
      Fuente.dibujar(ctx, 'K', e.x + e.r - 3, e.y - e.r - 2, '#f2ece0', '#100c14');
      Fuente.dibujar(ctx, 'Q', p.x + p.r - 3, p.y - p.r - 2, '#f2ece0', '#100c14');
    }
  },
  sombraCd(ctx, s, frac, num, color = 'rgba(8,6,12,0.7)') {
    const r = s.r - 1, filas = Math.round(frac * r * 2);
    ctx.fillStyle = color;
    for (let k = 0; k < filas; k++) {
      const dy = k - r + 0.5, hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      ctx.fillRect(s.x - hw, s.y - r + k, hw * 2 + 1, 1);
    }
    if (num) Fuente.dibujar(ctx, String(num), s.x, s.y - 3, '#ffffff', '#100c14', 1, 'c');
  },

  oferta(ctx) {
    const o = Juego.oferta;
    this.zonas.oferta = null;
    if (!o || this.panel) return;
    // la caja mide lo que su texto más largo; si no cabe entre el joystick y los botones, se acorta o no sale
    const nombre = o.item.nombre, max = this.W - 250, mide = c => Math.max(Fuente.ancho(c), Fuente.ancho(nombre), 130) + 40;
    let cab = this.tactil ? 'Mejor arma: toca para equipar' : 'Mejor arma: pulsa E para equipar';
    if (mide(cab) > max) cab = this.tactil ? 'Toca para equipar' : 'E: equipar';
    const w = mide(cab), h = 34;
    if (w > max) return;
    const x = Math.round(this.W / 2 - w / 2), y = this.H - h - 6, col = RAREZAS[o.item.rareza].color;
    caja(ctx, x, y, w, h, 'rgba(14,10,20,0.92)', col);
    ctx.drawImage(Juego.iconoArma(o.item), x + 4, y + 5);
    Fuente.dibujar(ctx, cab, x + 32, y + 4, '#ffd75e');
    Fuente.dibujar(ctx, nombre, x + 32, y + 13, col);
    Fuente.dibujar(ctx, `+${decimal(o.mejora)} daño por segundo`, x + 32, y + 23, '#7aff8a');
    this.zonas.oferta = { x, y, w, h };
  },

  // ---------------------------------------------------------------- bolsa
  dibujarBolsa(ctx) {
    const J = Juego.J, W = this.W, H = this.H, SP = Juego.SP;
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 12, 470), ph = Math.min(H - 12, 258), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Bolsa', px + 8, py + 7, '#ffd75e', '#100c14');
    Fuente.dibujar(ctx, `${J.bolsa.length}/12`, px + 46, py + 7, '#9a8a70');
    this.zonas.cerrar = { x: px + pw - 30, y: py, w: 30, h: 24 };
    caja(ctx, px + pw - 22, py + 4, 16, 14, '#3a1418', '#c05050');
    Fuente.dibujar(ctx, 'X', px + pw - 16, py + 8, '#ffd0d0');
    // rejilla de la bolsa
    const gw = 4 * 28 + 3 * 2, gx = px + pw - gw - 8, gy = py + 22;
    this.zonas.huecos = [];
    for (let i = 0; i < 12; i++) {
      const x = gx + (i % 4) * 30, y = gy + Math.floor(i / 4) * 30, it = J.bolsa[i];
      const borde = i === this.sel ? '#ffffff' : it ? RAREZAS[it.rareza].color : '#3a3048';
      caja(ctx, x, y, 28, 28, it ? RAREZAS[it.rareza].fondo : RAREZAS.comun.fondo, borde);
      if (it) {
        ctx.drawImage(Juego.iconoArma(it), x + 2, y + 2);
        if (it.nivel > J.nivel) { ctx.fillStyle = 'rgba(120,0,0,0.35)'; ctx.fillRect(x + 1, y + 1, 26, 26); }
      }
      this.zonas.huecos.push({ x, y, w: 28, h: 28 });
    }
    // atributos
    const s = J.s, ay = gy + 96;
    const filas = [['Vida', Math.round(s.vidaMax)], ['Luz', Math.round(s.luzMax)], ['Ataque', s.ataque], ['Defensa', s.defensa],
      ['Velocidad', s.velocidad], ['Crítico', decimal(s.crit * 100, 0) + ' %'], ['Daño por seg.', decimal(s.dps)], ['Doblones', J.doblones]];
    filas.forEach(([k, v], i) => {
      if (ay + i * 11 > py + ph - 10) return;
      Fuente.dibujar(ctx, k, gx, ay + i * 11, '#b8a8c8');
      Fuente.dibujar(ctx, String(v), gx + gw, ay + i * 11, '#f2ece0', null, 1, 'd');
    });
    // ficha del objeto elegido (o del arma equipada)
    const it = this.sel >= 0 ? J.bolsa[this.sel] : null;
    this.ficha(ctx, it || J.arma, !it, px + 8, py + 22, gx - px - 18, ph - 30);
  },
  ficha(ctx, it, equipada, x, y, w, h) {
    this.fichaDatos(ctx, it, equipada, x, y, w, h);
    const J = Juego.J;
    this.zonas.equipar = this.zonas.tirar = null;
    if (equipada) return;
    const by = y + h - 24, bw = Math.floor((w - 18) / 2);
    const puede = it.nivel <= J.nivel;
    caja(ctx, x + 6, by, bw, 18, puede ? '#2a4a2a' : '#2a2a2a', puede ? '#7aff8a' : '#5a5a5a');
    Fuente.dibujar(ctx, 'Equipar', x + 6 + bw / 2, by + 6, puede ? '#d0ffd0' : '#8a8a8a', null, 1, 'c');
    caja(ctx, x + 12 + bw, by, bw, 18, '#3a1a1a', '#c05050');
    Fuente.dibujar(ctx, 'Tirar', x + 12 + bw + bw / 2, by + 6, '#ffd0d0', null, 1, 'c');
    this.zonas.equipar = puede ? { x: x + 6, y: by, w: bw, h: 18 } : null;
    this.zonas.tirar = { x: x + 12 + bw, y: by, w: bw, h: 18 };
  },
  fichaDatos(ctx, it, equipada, x, y, w, h) {
    const J = Juego.J, f = FAMILIAS[it.fam], col = RAREZAS[it.rareza].color;
    caja(ctx, x, y, w, h, 'rgba(26,20,36,0.95)', '#3a3048');
    let cy = y + 6;
    if (equipada) { Fuente.dibujar(ctx, 'Arma equipada', x + 6, cy, '#ffd75e'); cy += 12; }
    caja(ctx, x + 6, cy, 28, 28, it.rareza === 'comun' ? 'rgba(40,32,52,0.9)' : RAREZAS[it.rareza].fondo, col);
    ctx.drawImage(Juego.iconoArma(it), x + 8, cy + 2);
    const lineas = Fuente.envolver(it.nombre, w - 50);
    lineas.slice(0, 2).forEach((l, i) => Fuente.dibujar(ctx, l, x + 40, cy + 2 + i * 10, col));
    Fuente.dibujar(ctx, `${RAREZAS[it.rareza].nombre} · nivel ${it.nivel}`, x + 40, cy + 3 + Math.min(2, lineas.length) * 10, '#9a90a8');
    cy += 34;
    Fuente.dibujar(ctx, f.tipo, x + 6, cy, '#b8a8c8'); cy += 11;
    const s = Juego.calcular(it);
    const datos = [['Daño del arma', it.dano], ['Golpes por segundo', decimal(s.velAtq, 2)], ['Daño por segundo', decimal(s.dps)]];
    for (const [k, v] of datos) {
      Fuente.dibujar(ctx, k, x + 6, cy, '#f2ece0');
      Fuente.dibujar(ctx, String(v), x + w - 6, cy, '#f2ece0', null, 1, 'd');
      cy += 11;
    }
    for (const a of it.afijos) { Fuente.dibujar(ctx, AFIJOS[a.id].texto(a.v), x + 6, cy, '#7aa8ff'); cy += 11; }
    // el poder único de los legendarios, en su color
    if (it.leg) for (const l of Fuente.envolver(LEGENDARIOS[it.leg].texto, w - 12).slice(0, 2)) { Fuente.dibujar(ctx, l, x + 6, cy, RAREZAS.legendario.color); cy += 10; }
    if (equipada) return;
    const dif = s.dps - J.s.dps;
    cy += 2;
    Fuente.dibujar(ctx, `${dif >= 0 ? '+' : '-'}${decimal(Math.abs(dif))} daño por segundo`, x + 6, cy, dif >= 0 ? '#7aff8a' : '#ff7a7a');
    cy += 11;
    if (it.nivel > J.nivel) Fuente.dibujar(ctx, `Necesitas nivel ${it.nivel}`, x + 6, cy, '#ff7a7a');
  },
  tocarBolsa(x, y) {
    const J = Juego.J, z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    const it = this.sel >= 0 ? J.bolsa[this.sel] : null;
    if (it && dentro(x, y, z.equipar)) { Juego.equipar(it); this.sel = -1; return; }
    if (it && dentro(x, y, z.tirar)) { Juego.tirar(it); this.sel = -1; Sonido.sonar('boton'); return; }
    const i = (z.huecos || []).findIndex(r => dentro(x, y, r));
    if (i >= 0) { this.sel = J.bolsa[i] && this.sel !== i ? i : -1; Sonido.sonar('boton'); return; }
    this.sel = -1;
  },

  // ---------------------------------------------------------------- atributos
  dibujarAtributos(ctx) {
    const J = Juego.J, W = this.W, H = this.H, s = J.s, z = this.zonas;
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 12, 470), ph = Math.min(H - 12, 258), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    const w0 = Fuente.dibujar(ctx, 'Atributos', px + 8, py + 7, '#ffd75e', '#100c14');
    Fuente.dibujar(ctx, `${J.nombre} · nivel ${J.nivel}`, px + 16 + w0, py + 7, '#b8a8c8');
    z.cerrar = { x: px + pw - 30, y: py, w: 30, h: 24 };
    caja(ctx, px + pw - 22, py + 4, 16, 14, '#3a1418', '#c05050');
    Fuente.dibujar(ctx, 'X', px + pw - 16, py + 8, '#ffd0d0');
    const hay = J.puntos > 0;
    Fuente.dibujar(ctx, hay ? `Puntos para repartir: ${J.puntos}` : 'Sin puntos: cada nivel da 5', px + 8, py + 24, hay ? '#ffd75e' : '#8a8098');
    // una fila por atributo, con sus botones de quitar y poner
    const ci = pw - 186, bx = px + ci - 52;
    z.mas = []; z.menos = [];
    ATRIBUTOS.forEach((a, i) => {
      const y = py + 38 + i * 25, prov = this.prov[a.id] || 0;
      Fuente.dibujar(ctx, a.nombre, px + 8, y + 2, '#f2ece0');
      Fuente.dibujar(ctx, String(J.attr[a.id]), px + 104, y + 2, prov ? '#7aff8a' : '#f2ece0', null, 1, 'd');
      if (prov) Fuente.dibujar(ctx, '(+' + prov + ')', px + 110, y + 2, '#7aff8a');
      Fuente.dibujar(ctx, a.efecto, px + 8, y + 13, '#8a8098');
      caja(ctx, bx, y, 22, 20, prov ? '#3a1a1a' : '#201a26', prov ? '#c05050' : '#3a3048');
      Fuente.dibujar(ctx, '-', bx + 11, y + 7, prov ? '#ffd0d0' : '#4a4058', null, 1, 'c');
      caja(ctx, bx + 26, y, 22, 20, hay ? '#2a4a2a' : '#201a26', hay ? '#7aff8a' : '#3a3048');
      Fuente.dibujar(ctx, '+', bx + 37, y + 7, hay ? '#d0ffd0' : '#4a4058', null, 1, 'c');
      z.menos.push(prov ? { x: bx - 2, y: y - 2, w: 25, h: 24 } : null);
      z.mas.push({ x: bx + 24, y: y - 2, w: 26, h: 24 });
    });
    // lo que dan los atributos con el arma que llevas
    const cx = px + ci, cw = pw - ci - 8, cy = py + 22;
    caja(ctx, cx, cy, cw, ph - 54, 'rgba(26,20,36,0.95)', '#3a3048');
    const red = BAL.reduccion(s.defensa, J.nivel);
    const datos = [['Vida', Math.round(s.vidaMax)], ['Luz', Math.round(s.luzMax)], ['Daño por seg.', decimal(s.dps)],
      ['Golpes por seg.', decimal(s.velAtq, 2)], ['Crítico', decimal(s.crit * 100, 0) + ' %'], ['Más velocidad', '+' + decimal(s.velBonus * 100, 1) + ' %'],
      ['Daño evitado', decimal(red * 100, 0) + ' %'], ['Contra la Bruma', '+' + decimal((s.bruma - 1) * 100, 0) + ' %']];
    datos.forEach(([k, v], i) => {
      Fuente.dibujar(ctx, k, cx + 6, cy + 6 + i * 11, '#b8a8c8');
      Fuente.dibujar(ctx, String(v), cx + cw - 6, cy + 6 + i * 11, '#f2ece0', null, 1, 'd');
    });
    const nota = Fuente.envolver('Daño evitado: contra un enemigo de tu nivel. Para recolocar los puntos, ve al taller de la abuela, en Calanieve.', cw - 12);
    nota.forEach((l, i) => { const ny = cy + 100 + i * 10; if (ny < cy + ph - 64) Fuente.dibujar(ctx, l, cx + 6, ny, '#6a6078'); });
    // repartir solo
    const by = py + ph - 26;
    caja(ctx, px + 8, by, 112, 20, hay ? '#2a4a2a' : '#201a26', hay ? '#7aff8a' : '#3a3048');
    Fuente.dibujar(ctx, 'Repartir solo', px + 64, by + 7, hay ? '#d0ffd0' : '#4a4058', null, 1, 'c');
    z.repartir = hay ? { x: px + 8, y: by - 2, w: 112, h: 24 } : null;
  },
  tocarAtributos(x, y) {
    const J = Juego.J, z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    const i = (z.mas || []).findIndex(r => dentro(x, y, r));
    if (i >= 0) {
      const id = ATRIBUTOS[i].id;
      if (J.puntos > 0) { Juego.cambiarAtributo(id, 1); this.prov[id] = (this.prov[id] || 0) + 1; Sonido.sonar('punto'); } else Sonido.sonar('vacio');
      return;
    }
    const k = (z.menos || []).findIndex(r => dentro(x, y, r));
    if (k >= 0) {
      const id = ATRIBUTOS[k].id;
      if (this.prov[id] > 0) { Juego.cambiarAtributo(id, -1); this.prov[id]--; Sonido.sonar('boton'); }
      return;
    }
    if (dentro(x, y, z.repartir)) {
      const puestos = Juego.repartirSolo();
      for (const id in puestos) this.prov[id] = (this.prov[id] || 0) + puestos[id];
      Sonido.sonar('punto');
    }
  },

  // ---------------------------------------------------------------- pausa
  dibujarPausa(ctx) {
    const W = this.W, H = this.H;
    ctx.fillStyle = 'rgba(6,4,10,0.65)';
    ctx.fillRect(0, 0, W, H);
    const opciones = [['seguir', 'Seguir jugando'], ['sonido', 'Sonido: ' + (Sonido.activo ? 'sí' : 'no')]];
    if (document.fullscreenEnabled) opciones.push(['completa', document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa']);
    opciones.push(['nueva', this.confirmar > Juego.tiempoReal() ? '¿Seguro? Toca otra vez' : 'Nueva partida']);
    const pw = 230, bh = 22, ph = 30 + opciones.length * (bh + 6) + 26, px = Math.round(W / 2 - pw / 2), py = Math.round(H / 2 - ph / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Pausa', W / 2, py + 9, '#ffd75e', '#100c14', 1, 'c');
    this.zonas.opciones = [];
    opciones.forEach(([id, texto], i) => {
      const y = py + 26 + i * (bh + 6), r = { x: px + 14, y, w: pw - 28, h: bh, id };
      caja(ctx, r.x, r.y, r.w, r.h, id === 'nueva' ? '#3a1a1a' : '#2a2238', id === 'nueva' ? '#c05050' : '#6a5a80');
      Fuente.dibujar(ctx, texto, W / 2, y + 8, '#f2ece0', null, 1, 'c');
      this.zonas.opciones.push(r);
    });
    Fuente.dibujar(ctx, 'La partida se guarda sola en este navegador', W / 2, py + ph - 14, '#8a8098', null, 1, 'c');
  },
  tocarPausa(x, y) {
    const r = (this.zonas.opciones || []).find(o => dentro(x, y, o));
    if (!r) return;
    Sonido.sonar('boton');
    if (r.id === 'seguir') this.cerrar();
    else if (r.id === 'sonido') Sonido.alternar();
    else if (r.id === 'completa') Principal.pidePantalla = true;
    else if (r.id === 'nueva') {
      // la partida nueva empieza al escribir el nombre (la guardada no se borra hasta entonces)
      if (this.confirmar > Juego.tiempoReal()) { Juego.guardar(); this.panel = null; Principal.volverAlTitulo(); Principal.elegir(false, true); }
      else this.confirmar = Juego.tiempoReal() + 3;
    }
  },
};
