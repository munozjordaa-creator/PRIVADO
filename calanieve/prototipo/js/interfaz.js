'use strict';
/* Controles táctiles (y teclado para probar en el ordenador), la interfaz de juego, los atributos y los menús.
   El inventario está en inventario.js y las pantallas del pueblo, en paneles.js. */

const HIERRO = '#5a5f6b', HIERRO_C = '#8d939f', HIERRO_O = '#2e3038';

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
  punteros: new Map(), teclas: new Set(), pulsado: new Set(), atacar: false, apuntes: [null, null, null, null],
  joy: { id: null, bx: 0, by: 0, x: 0, y: 0 },

  abajo(id, x, y) {
    // moviendo los botones (en las opciones): se arrastran en vez de pulsarse
    if (Principal.estado === 'juego' && UI.panel === 'botones' && !Principal.vertical) { this.punteros.set(id, { tipo: 'editar' }); UI.editarAbajo(id, x, y); return; }
    if (UI.tocar(x, y)) { this.punteros.set(id, { tipo: 'ui' }); return; }
    if (Principal.estado !== 'juego' || UI.panel) return;
    const b = UI.botonEn(x, y);
    if (b && b.hab !== undefined && !Juego.J.barra[b.hab]) { this.punteros.set(id, { tipo: 'ui' }); UI.abrir('habilidades'); return; }
    if (b) {
      const p = { tipo: 'boton', b, x0: x, y0: y, x, y }, modo = b.hab !== undefined && APUNTA[Juego.J.barra[b.hab]];
      this.punteros.set(id, p);
      b.pulsado = true;
      if (b.id === 'atacar' && Mundo.seguro) this.pulsado.add('accion');
      else if (b.id === 'atacar') this.atacar = true;
      // las habilidades que se apuntan salen al soltar: arrastrando, hacia donde se arrastra; con un toque, solas
      else if (modo) p.apunta = modo;
      else this.pulsado.add(b.id);
      return;
    }
    // el joystick sale donde se toque en su mitad de la pantalla (la derecha, en el modo para zurdos)
    const zurdo = Opciones.de('zurdo'), W = UI.W;
    if ((zurdo ? x > W * 0.5 : x < W * 0.5) && y > 34 && this.joy.id === null) {
      const j = this.joy, x0 = zurdo ? W * 0.5 + 34 : 34, x1 = zurdo ? W - 34 : W * 0.5 - 34;
      j.id = id;
      j.bx = Math.max(x0, Math.min(x1, x));
      j.by = Math.max(70, Math.min(UI.H - 34, y));
      j.x = x; j.y = y;
      this.punteros.set(id, { tipo: 'joy' });
    }
  },
  mover(id, x, y) {
    const p = this.punteros.get(id);
    if (!p) return;
    if (p.tipo === 'editar') { UI.editarMover(id, x, y); return; }
    if (p.tipo === 'boton') {
      p.x = x; p.y = y;
      if (p.apunta && Math.hypot(x - p.x0, y - p.y0) > 10) p.arrastrado = true;
      return;
    }
    if (p.tipo !== 'joy') return;
    const j = this.joy;
    j.x = x; j.y = y;
    const dx = x - j.bx, dy = y - j.by, L = Math.hypot(dx, dy), R = 30;
    if (L > R * 1.5) { j.bx = x - dx / L * R * 1.5; j.by = y - dy / L * R * 1.5; }
  },
  arriba(id) {
    const p = this.punteros.get(id);
    if (!p) return;
    if (p.tipo === 'editar') UI.editarArriba(id);
    if (p.tipo === 'joy') this.joy.id = null;
    if (p.tipo === 'boton') {
      p.b.pulsado = false;
      if (p.b.id === 'atacar') this.atacar = [...this.punteros.values()].some(q => q !== p && q.tipo === 'boton' && q.b.id === 'atacar');
      if (p.apunta) {
        const a = this.apunteDe(p);
        if (!p.arrastrado) this.pulsado.add(p.b.id);
        else if (a) { this.pulsado.add(p.b.id); this.apuntes[p.b.hab] = a; }
        // arrastrada y devuelta al botón: no se lanza
      }
    }
    this.punteros.delete(id);
  },
  // De lo arrastrado en la pantalla a una dirección (y una distancia) en el mundo isométrico; null si el dedo ha
  // vuelto al botón.
  apunteDe(p) {
    const dx = p.x - p.x0, dy = p.y - p.y0, L = Math.hypot(dx, dy);
    if (L < 9) return null;
    const wx = dx / 32 + dy / 16, wy = dy / 16 - dx / 32, Lw = Math.hypot(wx, wy) || 1;
    return { ux: wx / Lw, uy: wy / Lw, dist: Math.max(1.5, Math.min(APUNTE_MAX, 1.5 + (L - 10) / 7)) };
  },
  // El botón de habilidad que se está apuntando ahora (para dibujar la mira).
  apuntando() {
    for (const p of this.punteros.values()) if (p.tipo === 'boton' && p.apunta && p.arrastrado) return p;
    return null;
  },
  soltarTodo() {
    this.punteros.clear(); this.teclas.clear(); this.pulsado.clear(); this.atacar = false; this.joy.id = null;
    this.apuntes = [null, null, null, null];
    for (const b of Object.values(UI.b)) b.pulsado = false;
  },
  tecla(k, abajo) {
    if (!abajo) { this.teclas.delete(k); return; }
    this.teclas.add(k);
    const mapa = { 1: 'hab0', u: 'hab0', 2: 'hab1', i: 'hab1', 3: 'hab2', o: 'hab2', 4: 'hab3', l: 'hab3', k: 'esquivar', shift: 'esquivar',
      q: 'pocion', r: 'pocionLuz' };
    // en la portada: 1, 2 y 3 eligen partida; Intro sigue la última jugada
    if (Principal.estado === 'titulo') {
      if (k === '1' || k === '2' || k === '3') Principal.elegirHueco(Number(k), false);
      else if (k === 'enter' || k === ' ') Principal.elegirUltima();
      return;
    }
    if (Principal.estado !== 'juego') return;
    if (Escena.activa) { Escena.tecla(k); return; }
    if (UI.panel === 'foto') { UI.cerrar(); return; }
    if (UI.panel && UI.teclaPanel(k)) return;
    if (k === 'b' || k === 'tab') { UI.alternar('bolsa'); return; }
    if (k === 'c') { UI.alternar('atributos'); return; }
    if (k === 'h') { UI.alternar('habilidades'); return; }
    if (k === 'm') { UI.alternar('mapa'); return; }
    if (k === 'escape' && UI.panel && UI.panel !== 'pausa') { UI.atras(); return; }
    if (k === 'escape' || k === 'p') { UI.alternar('pausa'); return; }
    if (UI.panel) return;
    // E (y, en el pueblo, también J y espacio): hablar, abrir el baúl, viajar... o equipar la mejor arma
    if (k === 'e' || (Mundo.seguro && (k === 'j' || k === ' '))) {
      if (Juego.accion) { this.pulsado.add('accion'); return; }
      if (k === 'e' && Juego.oferta) { Juego.equipar(Juego.oferta.item, Juego.oferta.hueco); return; }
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
      habilidad: [0, 1, 2, 3].map(i => P.has('hab' + i)), apunte: this.apuntes, esquivar: P.has('esquivar'), pocion: P.has('pocion'),
      pocionLuz: P.has('pocionLuz'), accion: P.has('accion'),
    };
    P.clear();
    this.apuntes = [null, null, null, null];
    return o;
  },
};

// ---------------------------------------------------------------- interfaz
const UI = {
  W: 0, H: 0, b: {}, panel: null, sel: -1, zonas: {}, confirmar: 0, prov: {}, pila: [],
  tactil: ('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer: coarse)').matches),

  disponer(W, H) {
    this.W = W; this.H = H;
    // Las cuatro habilidades y la esquiva forman un arco alrededor del botón de ataque; las dos pociones van encima
    // del joystick. Con las opciones: más grandes o más pequeños, al otro lado (zurdos) o donde se hayan arrastrado.
    const k = TAM_BOTONES[Opciones.de('botones')] || 1, zurdo = Opciones.de('zurdo'), sitios = Opciones.de('sitios') || {};
    const r = n => Math.round(n * k), ax = W - r(52), ay = H - r(52), R = r(68);
    const pol = (g) => ({ x: Math.round(ax + Math.cos(g * Math.PI / 180) * R), y: Math.round(ay + Math.sin(g * Math.PI / 180) * R) });
    const viejo = this.b, py = H - Math.round(106 + 14 * k), px = Math.round(10 + 14 * k);
    const base = {
      atacar: { id: 'atacar', x: ax, y: ay, r: r(25) },
      esquivar: { id: 'esquivar', ...pol(295), r: r(14) },
      pocion: { id: 'pocion', x: px, y: py, r: r(14) },
      pocionLuz: { id: 'pocionLuz', x: px + r(32), y: py, r: r(14) },
    };
    for (let i = 0; i < HUECOS_BARRA; i++) base['hab' + i] = { id: 'hab' + i, hab: i, ...pol(170 + i * 31), r: r(16) };
    this.b = {}; this.base = {};
    for (const id in base) {
      const b = base[id], s = sitios[id];
      if (zurdo) b.x = W - b.x;
      this.base[id] = { x: b.x, y: b.y };
      if (Array.isArray(s)) { b.x += zurdo ? -s[0] : s[0]; b.y += s[1]; }
      b.x = Math.round(Math.max(b.r + 2, Math.min(W - b.r - 2, b.x)));
      b.y = Math.round(Math.max(48 + b.r, Math.min(H - b.r - 2, b.y)));
      if (viejo[id]) b.pulsado = viejo[id].pulsado;
      this.b[id] = b;
    }
    this.zonas.nivel = { x: 64, y: 0, w: 86, h: 40 };
    this.zonas.habilidades = { x: W - 86, y: 0, w: 28, h: 30 };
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
  // desde: el panel al que se vuelve con la X o Esc (de las opciones, a la pausa); sin él, se vuelve al juego.
  abrir(p, desde = null) {
    if (desde) this.pila.push(desde); else this.pila = [];
    this.panel = p; this.sel = -1; this.selInv = null; this.selHab = null; this.pagina = 0; this.confirmar = 0; this.prov = {}; this.nota = null;
    this.selViaje = null; this.dejando = null; this.arrastrando = null; this.verConjuntos = false;
    if (p === 'viaje') this.prepararViajes();
    if (p === 'foto') this.tFoto = Juego.tiempoReal();
    Entrada.soltarTodo();
    Sonido.sonar('boton');
  },
  atras() {
    if (this.panel === 'botones') Opciones.guardar();
    if (!this.pila.length) { this.cerrar(); return; }
    const d = this.pila.pop(), resto = this.pila;
    this.abrir(d);
    this.pila = resto;
  },
  cerrar() {
    // los puntos puestos en el panel de atributos se pueden quitar hasta cerrarlo
    if (this.panel === 'atributos') { this.prov = {}; Juego.guardar(); }
    if (this.panel === 'botones') Opciones.guardar();
    this.panel = null; this.dlg = null; this.nota = null; this.pila = []; this.arrastrando = null;
    Sonido.sonar('boton');
  },
  alternar(p) { if (Principal.estado !== 'juego') return; if (this.panel === p) this.cerrar(); else this.abrir(p); },

  // Toques que no son de combate: menús, bolsa y la oferta de equipar.
  tocar(x, y) {
    if (Principal.estado === 'titulo') { Principal.tocarTitulo(x, y); return true; }
    if (Principal.estado !== 'juego' || Principal.vertical) return true;
    if (Escena.activa) return Escena.tocar(x, y);
    // en el modo foto, cualquier toque devuelve la interfaz
    if (this.panel === 'foto') { this.cerrar(); return true; }
    if (this.panel === 'bolsa') { this.tocarBolsa(x, y); return true; }
    if (this.panel === 'pausa') { this.tocarPausa(x, y); return true; }
    if (this.panel === 'atributos') { this.tocarAtributos(x, y); return true; }
    if (this.panel === 'habilidades') { this.tocarHabilidades(x, y); return true; }
    if (this.tocarPaneles(x, y)) return true;
    if (Juego.viaje) return true;
    if (Juego.accion && dentro(x, y, this.zonas.accion)) { Juego.interactuar(); return true; }
    if (dentro(x, y, this.zonas.nivel)) { this.abrir('atributos'); return true; }
    if (dentro(x, y, this.zonas.bolsa)) { this.abrir('bolsa'); return true; }
    if (dentro(x, y, this.zonas.habilidades)) { this.abrir('habilidades'); return true; }
    if (dentro(x, y, this.zonas.pausa)) { this.abrir('pausa'); return true; }
    if (Juego.oferta && dentro(x, y, this.zonas.oferta)) { Juego.equipar(Juego.oferta.item, Juego.oferta.hueco); return true; }
    // la misión abre la lista de misiones; el minimapa, el mapa grande
    if (dentro(x, y, this.zonas.mision)) { this.abrir('diario'); return true; }
    if (dentro(x, y, this.zonas.minimapa)) { this.abrir('mapa'); return true; }
    return false;
  },

  // ---------------------------------------------------------------- HUD
  dibujar(ctx) {
    const J = Juego.J, W = this.W, H = this.H, t = Juego.tiempo;
    if (J.estado === 'muerto') {
      ctx.fillStyle = `rgba(70,0,10,${Math.min(0.35, J.t * 0.3)})`;
      ctx.fillRect(0, 0, W, H);
    } else if (J.vida < J.s.vidaMax * 0.3 && !Mundo.seguro) {
      // poca vida: los bordes laten con el corazón (más deprisa cuanto menos queda)
      ctx.globalAlpha = 0.3 + 0.7 * Juego.latido;
      ctx.drawImage(this.bordeLatido(W, H), 0, 0);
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
    const wd = Fuente.dibujar(ctx, J.doblones, 80, 33, '#f2d23c', '#100c14');
    // el poder: un número que sube al mejorar el equipo, los atributos o el nivel (brilla en verde al subir)
    const poder = Math.round(Juego.poder(J.s));
    if (this.jVisto !== J) { this.jVisto = J; this.poderVisto = poder; }
    if (poder > this.poderVisto) this.tPoder = t + 1.6;
    this.poderVisto = poder;
    const sube = this.tPoder > t;
    this.finHud = 80 + wd + 8 + Fuente.dibujar(ctx, 'Poder ' + poder, 80 + wd + 8, 33, sube && Math.floor(t * 6) % 2 ? COLOR_MEJOR : '#c8b8e8', '#100c14') + 1;
    this.mision(ctx);
    this.minimapa(ctx);
    // bolsa y pausa
    caja(ctx, W - 56, 3, 24, 22, 'rgba(14,10,20,0.8)', '#8a6a32');
    ctx.drawImage(Juego.SP.bolsa, W - 51, 6);
    if (J.bolsa.length) Mini.dibujar(ctx, J.bolsa.length, W - 36, 18, J.bolsa.length >= BOLSA_MAX ? '#ff6a6a' : '#ffffff');
    caja(ctx, W - 28, 3, 24, 22, 'rgba(14,10,20,0.8)', '#8a6a32');
    ctx.drawImage(Juego.SP.pausa, W - 23, 7);
    this.botonHabilidades(ctx, t);
    this.barraElite(ctx);
    if (Opciones.v.flecha) this.flechaMision(ctx, t);
    const y0 = this.hayElite ? 34 : 6;
    this.avisos(ctx, y0 + this.dibujarLogro(ctx, y0));
    this.mira(ctx, t);
    this.controles(ctx, t);
    this.oferta(ctx);
    this.pildora(ctx, t);
    this.cartel(ctx);
  },

  // El borde rojo de la poca vida, punteado hacia dentro (se guarda para cada tamaño de pantalla).
  bordeLatido(W, H) {
    const c = this._borde;
    if (c && c.width === W && c.height === H) return c;
    const p = new Px(W, H), A = 18, B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], fuera = hex('#5a0010'), dentro_ = hex('#a0101e');
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = Math.min(x, y, W - 1 - x, H - 1 - y);
        if (d >= A) { x = W - A - 1; continue; }
        const f = 1 - d / A;
        if (f * f * 16 > B[(y & 3) * 4 + (x & 3)]) p.set(x, y, d < 3 ? fuera : dentro_);
      }
    }
    return (this._borde = p.lienzo());
  },
  // Mientras se arrastra una habilidad para apuntarla: hacia dónde saldrá (una línea de puntos) o dónde caerá
  // (un aro en el suelo). Si el dedo vuelve al botón, el botón se pone rojo: al soltar no se lanza.
  mira(ctx, t) {
    const p = Entrada.apuntando();
    if (!p) return;
    const J = Juego.J, id = J.barra[p.b.hab], a = Entrada.apunteDe(p), b = p.b;
    if (!id) return;
    if (!a) { ctx.drawImage(circulo(b.r + 3, null, '#ff5a5a', 2), b.x - b.r - 3, b.y - b.r - 3); return; }
    const v = Juego.valoresHab(id), sitio = APUNTA[id] === 'sitio', largo = sitio ? a.dist : (v.largo || v.alcance || 6);
    ctx.fillStyle = sitio ? '#ffb84a' : '#ffe07a';
    for (let d = 0.7; d <= largo + 0.01; d += 0.45) {
      const [qx, qy] = Dibujo.scr(J.x + a.ux * d, J.y + a.uy * d);
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 9 - d * 2);
      ctx.fillRect(Math.round(qx) - 1, Math.round(qy) - 1, 2, 2);
    }
    ctx.globalAlpha = 1;
    const cx = J.x + a.ux * largo, cy = J.y + a.uy * largo;
    if (sitio) {
      // el aro donde caerá la bengala, del tamaño de su fuego
      const rr = v.radio || 1.5;
      for (let k = 0; k < 48; k++) {
        if (k % 4 === 3) continue;
        const g = k / 48 * 6.283, [qx, qy] = Dibujo.scr(cx + Math.cos(g) * rr, cy + Math.sin(g) * rr);
        ctx.fillRect(Math.round(qx), Math.round(qy), 1, 1);
      }
    } else {
      // la punta de la flecha
      const [ex, ey] = Dibujo.scr(cx, cy), [fx, fy] = Dibujo.scr(cx - a.ux * 0.6, cy - a.uy * 0.6), dx = ex - fx, dy = ey - fy, L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L;
      for (let s = 0; s < 7; s++) {
        const half = Math.round((7 - s) * 0.6);
        for (let q = -half; q <= half; q++) ctx.fillRect(Math.round(ex + ux * (s - 6) - uy * q), Math.round(ey + uy * (s - 6) + ux * q), 1, 1);
      }
    }
    // en el botón: hacia dónde va el dedo
    const dx = p.x - p.x0, dy = p.y - p.y0, L = Math.hypot(dx, dy) || 1, m = Math.min(L, b.r + 10);
    ctx.drawImage(circulo(4, '#ffe07a', '#100c14'), Math.round(b.x + dx / L * m) - 4, Math.round(b.y + dy / L * m) - 4);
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

  // La misión que sigue la flecha (la de la historia o un encargo); al tocarla se ven todas.
  mision(ctx) {
    const m = MISIONES[Juego.mision], e = Juego.misionSeguida(), x = 4, y = 52;
    let texto, titulo = 'Misión';
    if (e) {
      const E = ENCARGOS[e.id];
      titulo = 'Encargo';
      texto = e.hecho ? 'Cumplido: Anselmo te lo paga en la taberna' : `${E.texto} ${e.progreso}/${E.meta}`;
    } else texto = m ? (m.meta > 1 ? `${m.texto} ${Juego.progreso}/${m.meta}` : m.texto) : 'Hecho por ahora. Pronto: la guarida de la Bestia';
    const lineas = Fuente.envolver(texto, 132);
    const h = 14 + lineas.length * 10;
    ctx.fillStyle = 'rgba(10,8,14,0.55)';
    ctx.fillRect(x, y, 140, h);
    const wt = Fuente.dibujar(ctx, titulo, x + 4, y + 3, e ? '#7ad0c0' : '#ffd75e', '#100c14');
    // las demás que llevas: un «+1» al lado
    if (Juego.encargos.length) Fuente.dibujar(ctx, '+' + Juego.encargos.length, x + 10 + wt, y + 3, '#8a8098', '#100c14');
    lineas.forEach((l, i) => Fuente.dibujar(ctx, l, x + 4, y + 14 + i * 10, e && e.hecho ? '#ffd75e' : '#f2ece0', '#100c14'));
    this.zonas.mision = { x: 0, y: y - 2, w: 148, h: h + 4 };
  },

  minimapa(ctx) {
    const mm = Mundo.minimapa, mw = mm.width, mh = mm.height, x = this.W - mw - 5, y = 30, J = Juego.J, t = Juego.tiempo;
    this.zonas.minimapa = null;
    if (this.W < 420) return;
    this.zonas.minimapa = { x: x - 4, y: y - 3, w: mw + 8, h: mh + 7 };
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
      if (o.tipo !== 'objeto') continue;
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
    Fuente.dibujar(ctx, [e.unico ? UNICOS[e.unico].lema : 'Élite', 'nivel ' + e.nivel, ...e.mods.map(m => MODS_ELITE[m].nombre)].join(' · '), this.W / 2, y + 18, '#b8a8c8', '#100c14', 1, 'c');
  },

  avisos(ctx, y0) {
    // durante una charla no se ven (esperan a que acabe); fuera, como mucho los tres más nuevos (con la letra
    // grande, los dos más nuevos)
    if (this.panel === 'dialogo') return;
    const e = Opciones.v.letra ? 2 : 1;
    let y = y0, max = Math.max(190, this.W - 300), cx = Math.round(this.W / 2);
    if (e > 1) {
      // con la letra grande, en la franja libre entre las barras de la izquierda y los botones de la derecha
      // (sin tapar la pausa); si es muy estrecha, por debajo de la misión y a todo lo ancho
      const izq = (this.finHud || 160) + 8, der = this.W - 112;
      if (der - izq >= 200) { max = der - izq; cx = Math.round((izq + der) / 2); } else { max = this.W - 40; y = Math.max(y, 92); }
    }
    // mientras se ve el letrero grande de un sitio, el aviso que no quepa por encima sigue por debajo de él
    const C = !this.panel && Juego.cartel, yc = Math.round(this.H * 0.24), tope = C ? yc - 7 : Infinity, debajo = yc + (C && C.sub ? 41 : 27);
    for (const a of Juego.avisos.filter(a => a.espera <= 0).slice(e > 1 ? -2 : -3)) {
      const lineas = Fuente.ancho(a.texto) * e + 8 > max ? Fuente.envolver(a.texto, Math.floor((max - 8) / e)) : [a.texto];
      const w = Math.max(...lineas.map(l => Fuente.ancho(l))) * e + 8, h = 1 + lineas.length * 10 * e, x = Math.round(cx - w / 2);
      if (y < debajo && y + h > tope) y = debajo;
      ctx.globalAlpha = Math.min(1, a.t * 3);
      ctx.fillStyle = 'rgba(10,8,14,0.8)';
      ctx.fillRect(x, y, w, h);
      lineas.forEach((l, i) => Fuente.dibujar(ctx, l, cx, y + 2 + i * 10 * e, a.color, e > 1 ? '#100c14' : null, e, 'c'));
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
    const bx = activo ? j.bx : (Opciones.v.zurdo ? this.W - 62 : 62), by = activo ? j.by : this.H - 62;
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
    ctx.drawImage(Juego.iconoObjeto(J.arma), a.x - 12, a.y - 12);
    // con el Ancla del Capitán: tres marcas que se llenan hasta la ola del tercer golpe
    if (J.arma.leg === 'ancla') for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#100c14'; ctx.fillRect(a.x - 8 + i * 6, a.y + 12, 5, 4);
      ctx.fillStyle = i < J.golpesAncla ? '#7ec8e8' : '#2c3a48'; ctx.fillRect(a.x - 7 + i * 6, a.y + 13, 3, 2);
    }
    // habilidades: las cuatro de la barra (un hueco libre se toca para aprender o poner una)
    for (let i = 0; i < HUECOS_BARRA; i++) {
      const s = b['hab' + i], id = J.barra[i];
      if (!id) {
        ctx.globalAlpha = 0.6;
        ctx.drawImage(circulo(s.r, '#14101ccc', '#4a4058', 1), s.x - s.r, s.y - s.r);
        ctx.globalAlpha = 1;
        Fuente.dibujar(ctx, '+', s.x, s.y - 3, J.puntosHab > 0 && Math.floor(t * 2.5) % 2 ? '#ffd75e' : '#6a6078', null, 1, 'c');
        continue;
      }
      const h = HABILIDADES[id], rama = RAMAS[h.rama], v = Juego.valoresHab(id);
      ctx.drawImage(circulo(s.r, rama.fondo + (s.pulsado ? 'ff' : 'dd'), rama.borde, 2), s.x - s.r, s.y - s.r);
      ctx.drawImage(SP.habilidades[h.icono], s.x - 8, s.y - 8);
      const cd = Math.max(0, J.cdHab[id] || 0);
      if (cd > 0) this.sombraCd(ctx, s, Math.min(1, cd / v.cd), Math.ceil(cd));
      else if (J.luz < v.coste) {
        this.sombraCd(ctx, s, 1, null, 'rgba(20,30,70,0.6)');
        Mini.dibujar(ctx, v.coste, s.x, s.y + s.r - 6, '#9ac8ff', '#100c14', 'c');
      }
      if (!this.tactil) Fuente.dibujar(ctx, String(i + 1), s.x + s.r - 4, s.y - s.r - 2, '#f2ece0', '#100c14');
    }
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
    // la poción de Luz, dorada, al lado
    const pl = b.pocionLuz;
    ctx.drawImage(circulo(pl.r, pl.pulsado ? '#5a4a1aff' : '#2a2410dd', J.pocionesLuz ? '#ffd75e' : '#6a5a3a', 2), pl.x - pl.r, pl.y - pl.r);
    ctx.globalAlpha = J.pocionesLuz ? 1 : 0.4;
    ctx.drawImage(SP.habilidades.pocionLuz, pl.x - 8, pl.y - 9);
    ctx.globalAlpha = 1;
    if (J.cdPocionLuz > 0) this.sombraCd(ctx, pl, J.cdPocionLuz, null);
    Mini.dibujar(ctx, J.pocionesLuz, pl.x + 8, pl.y + 6, '#ffffff');
    if (!this.tactil) {
      Fuente.dibujar(ctx, 'J', a.x + a.r - 4, a.y - a.r - 2, '#f2ece0', '#100c14');
      Fuente.dibujar(ctx, 'K', e.x + e.r - 3, e.y - e.r - 2, '#f2ece0', '#100c14');
      Fuente.dibujar(ctx, 'Q', p.x + p.r - 3, p.y - p.r - 2, '#f2ece0', '#100c14');
      Fuente.dibujar(ctx, 'R', pl.x + pl.r - 3, pl.y - pl.r - 2, '#f2ece0', '#100c14');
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
    const nombre = o.item.nombre, max = this.W - 250, mide = c => Math.max(Fuente.ancho(c), Fuente.ancho(nombre), Fuente.ancho(o.mejora), 120) + 40;
    let cab = this.tactil ? 'Te va mejor: toca para ponértelo' : 'Te va mejor: pulsa E para ponértelo';
    if (mide(cab) > max) cab = this.tactil ? 'Toca para ponértelo' : 'E: ponértelo';
    const w = mide(cab), h = 34;
    if (w > max) return;
    const x = Math.round(this.W / 2 - w / 2), y = this.H - h - 6, col = RAREZAS[o.item.rareza].color;
    caja(ctx, x, y, w, h, 'rgba(14,10,20,0.92)', col);
    ctx.drawImage(Juego.iconoObjeto(o.item), x + 4, y + 5);
    Fuente.dibujar(ctx, cab, x + 32, y + 4, '#ffd75e');
    Fuente.dibujar(ctx, nombre, x + 32, y + 13, col);
    Fuente.dibujar(ctx, o.mejora, x + 32, y + 23, '#7aff8a');
    this.zonas.oferta = { x, y, w, h };
  },

  // ---------------------------------------------------------------- bolsa: el inventario está en inventario.js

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
  // el menú de pausa, las opciones, mover los botones y el modo foto están en opciones.js
};
