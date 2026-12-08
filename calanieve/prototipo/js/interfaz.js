'use strict';
/* Controles táctiles (y teclado para probar en el ordenador), la interfaz de juego, la bolsa y los menús. */

const HIERRO = '#5a5f6b', HIERRO_C = '#8d939f', HIERRO_O = '#2e3038';
const RAMA = {
  acero: { fondo: '#3c2226', borde: '#d8d8e0' },
  luz: { fondo: '#3c3420', borde: '#ffd75e' },
  art: { fondo: '#1f3532', borde: '#7ad0c0' },
};
const RAMA_HAB = ['acero', 'luz', 'art'];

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
      if (b.id === 'atacar') this.atacar = true;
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
    const mapa = { 1: 'hab0', u: 'hab0', 2: 'hab1', i: 'hab1', 3: 'hab2', o: 'hab2', k: 'esquivar', shift: 'esquivar', q: 'pocion' };
    if (Principal.estado === 'titulo') { if (k === 'enter' || k === ' ') Principal.empezar(!!Juego.leerGuardado()); return; }
    if (k === 'b' || k === 'tab') { UI.alternar('bolsa'); return; }
    if (k === 'escape' || k === 'p') { UI.alternar('pausa'); return; }
    if (k === 'm') { Sonido.alternar(); return; }
    if (k === 'e' && Juego.oferta) { Juego.equipar(Juego.oferta.item); return; }
    if (mapa[k] && !UI.panel) this.pulsado.add(mapa[k]);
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
      habilidad: [P.has('hab0'), P.has('hab1'), P.has('hab2')], esquivar: P.has('esquivar'), pocion: P.has('pocion'),
    };
    P.clear();
    return o;
  },
};

// ---------------------------------------------------------------- interfaz
const UI = {
  W: 0, H: 0, b: {}, panel: null, sel: -1, zonas: {}, confirmar: 0,
  tactil: ('ontouchstart' in window) || (window.matchMedia && matchMedia('(pointer: coarse)').matches),

  disponer(W, H) {
    this.W = W; this.H = H;
    const ax = W - 52, ay = H - 52, R = 64;
    const pol = (g) => ({ x: Math.round(ax + Math.cos(g * Math.PI / 180) * R), y: Math.round(ay + Math.sin(g * Math.PI / 180) * R) });
    const viejo = this.b;
    this.b = {
      atacar: { id: 'atacar', x: ax, y: ay, r: 25 },
      hab0: { id: 'hab0', ...pol(178), r: 17 },
      hab1: { id: 'hab1', ...pol(214), r: 17 },
      hab2: { id: 'hab2', ...pol(250), r: 17 },
      esquivar: { id: 'esquivar', ...pol(288), r: 14 },
      pocion: { id: 'pocion', x: 24, y: H - 120, r: 14 },
    };
    for (const k in this.b) if (viejo[k]) this.b[k].pulsado = viejo[k].pulsado;
    this.zonas.bolsa = { x: W - 58, y: 0, w: 30, h: 30 };
    this.zonas.pausa = { x: W - 28, y: 0, w: 28, h: 30 };
  },
  botonEn(x, y) {
    let mejor = null, md = Infinity;
    for (const b of Object.values(this.b)) {
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= b.r + 9 && d < md) { md = d; mejor = b; }
    }
    return mejor;
  },
  abrir(p) {
    this.panel = p; this.sel = -1; this.confirmar = 0;
    Entrada.soltarTodo();
    Sonido.sonar('boton');
  },
  cerrar() { this.panel = null; Sonido.sonar('boton'); },
  alternar(p) { if (Principal.estado !== 'juego') return; if (this.panel === p) this.cerrar(); else this.abrir(p); },

  // Toques que no son de combate: menús, bolsa y la oferta de equipar.
  tocar(x, y) {
    if (Principal.estado === 'titulo') { Principal.tocarTitulo(x, y); return true; }
    if (Principal.estado !== 'juego' || Principal.vertical) return true;
    if (this.panel === 'bolsa') { this.tocarBolsa(x, y); return true; }
    if (this.panel === 'pausa') { this.tocarPausa(x, y); return true; }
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
    this.farol(ctx, 3, 3, J.vida / J.s.vidaMax, '#c0202c', '#ff6a6a', '#7a1018', Math.ceil(J.vida), t);
    this.farol(ctx, 35, 3, J.luz / J.s.luzMax, '#e0a420', '#fff0a0', '#9a6a10', Math.floor(J.luz), t + 1.3);
    // nivel, experiencia y doblones
    Fuente.dibujar(ctx, 'Nivel ' + J.nivel, 70, 6, '#ffd75e', '#100c14');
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
    this.avisos(ctx);
    this.controles(ctx, t);
    this.oferta(ctx);
    this.cartel(ctx);
  },

  farol(ctx, x, y, frac, liq, hi, os, valor, t) {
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
    for (const bx of [4, 11, 18, 25]) f(HIERRO, bx, 9, 1, 24);
    f('rgba(255,255,255,0.3)', 7, 11, 1, 8);
    f(HIERRO, 2, 33, 26, 3); f(HIERRO_C, 2, 33, 26, 1); f(HIERRO, 5, 36, 20, 2); f(HIERRO_O, 5, 37, 20, 1);
    Mini.dibujar(ctx, valor, x + 15, y + 40, '#f2ece0', '#100c14', 'c');
  },

  mision(ctx) {
    const m = MISIONES[Juego.mision], x = 4, y = 52;
    const lineas = m ? Fuente.envolver(`${m.texto} ${Juego.progreso}/${m.meta}`, 132) : Fuente.envolver('Misiones cumplidas. Sigue probando armas y habilidades', 132);
    const h = 14 + lineas.length * 10;
    ctx.fillStyle = 'rgba(10,8,14,0.55)';
    ctx.fillRect(x, y, 140, h);
    Fuente.dibujar(ctx, 'Misión', x + 4, y + 3, '#ffd75e', '#100c14');
    lineas.forEach((l, i) => Fuente.dibujar(ctx, l, x + 4, y + 14 + i * 10, '#f2ece0', '#100c14'));
  },

  minimapa(ctx) {
    const x = this.W - 105, y = 30, J = Juego.J, t = Juego.tiempo;
    if (this.W < 420) return;
    caja(ctx, x - 2, y - 2, 104, 54, 'rgba(10,8,14,0.85)', '#8a6a32');
    ctx.drawImage(Mundo.minimapa, x, y);
    const mx = u => x + (u + OX) / 20, my = v => y + v / 20;
    if (Mundo.limiteBruma < 980) {
      ctx.fillStyle = 'rgba(60,20,90,0.45)';
      ctx.fillRect(Math.round(mx(Mundo.limiteBruma)), y, Math.round(x + 100 - mx(Mundo.limiteBruma)), 50);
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
    let y = this.hayElite ? 34 : 6;
    const max = Math.max(190, this.W - 300);
    for (const a of Juego.avisos) {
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
    if (!c) return;
    const p = 1 - c.t / c.dur, a = Math.min(1, p * 6, c.t * 2);
    ctx.globalAlpha = a;
    const y = Math.round(this.H * 0.3);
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
    // ataque
    const a = b.atacar, fondoA = a.pulsado ? '#4a3a5aee' : '#1e1628cc';
    ctx.drawImage(circulo(a.r, fondoA, '#c8a050', 2), a.x - a.r, a.y - a.r);
    const ic = SP.armas[FAMILIAS[J.arma.fam].icono];
    ctx.drawImage(ic, a.x - 12, a.y - 12);
    // habilidades
    HABILIDADES.forEach((h, i) => {
      const s = b['hab' + i], rama = RAMA[RAMA_HAB[i]];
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
    const nombre = o.item.nombre, w = Math.min(this.W - 260, Math.max(170, Fuente.ancho(nombre) + 40)), h = 34;
    if (w < 150) return;
    const x = Math.round(this.W / 2 - w / 2), y = this.H - h - 6, col = RAREZAS[o.item.rareza].color;
    caja(ctx, x, y, w, h, 'rgba(14,10,20,0.92)', col);
    ctx.drawImage(Juego.SP.armas[FAMILIAS[o.item.fam].icono], x + 4, y + 5);
    Fuente.dibujar(ctx, this.tactil ? 'Mejor arma: toca para equipar' : 'Mejor arma: pulsa E para equipar', x + 32, y + 4, '#ffd75e');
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
      caja(ctx, x, y, 28, 28, it && it.rareza === 'magico' ? 'rgba(30,40,80,0.9)' : 'rgba(30,24,40,0.9)', borde);
      if (it) {
        ctx.drawImage(SP.armas[FAMILIAS[it.fam].icono], x + 2, y + 2);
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
    const J = Juego.J, f = FAMILIAS[it.fam], col = RAREZAS[it.rareza].color;
    caja(ctx, x, y, w, h, 'rgba(26,20,36,0.95)', '#3a3048');
    let cy = y + 6;
    if (equipada) { Fuente.dibujar(ctx, 'Arma equipada', x + 6, cy, '#ffd75e'); cy += 12; }
    caja(ctx, x + 6, cy, 28, 28, it.rareza === 'magico' ? 'rgba(30,40,80,0.9)' : 'rgba(40,32,52,0.9)', col);
    ctx.drawImage(Juego.SP.armas[f.icono], x + 8, cy + 2);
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
    this.zonas.equipar = this.zonas.tirar = null;
    if (equipada) return;
    const dif = s.dps - J.s.dps;
    cy += 2;
    Fuente.dibujar(ctx, `${dif >= 0 ? '+' : '-'}${decimal(Math.abs(dif))} daño por segundo`, x + 6, cy, dif >= 0 ? '#7aff8a' : '#ff7a7a');
    cy += 11;
    if (it.nivel > J.nivel) Fuente.dibujar(ctx, `Necesitas nivel ${it.nivel}`, x + 6, cy, '#ff7a7a');
    const by = y + h - 24, bw = Math.floor((w - 18) / 2);
    const puede = it.nivel <= J.nivel;
    caja(ctx, x + 6, by, bw, 18, puede ? '#2a4a2a' : '#2a2a2a', puede ? '#7aff8a' : '#5a5a5a');
    Fuente.dibujar(ctx, 'Equipar', x + 6 + bw / 2, by + 6, puede ? '#d0ffd0' : '#8a8a8a', null, 1, 'c');
    caja(ctx, x + 12 + bw, by, bw, 18, '#3a1a1a', '#c05050');
    Fuente.dibujar(ctx, 'Tirar', x + 12 + bw + bw / 2, by + 6, '#ffd0d0', null, 1, 'c');
    this.zonas.equipar = puede ? { x: x + 6, y: by, w: bw, h: 18 } : null;
    this.zonas.tirar = { x: x + 12 + bw, y: by, w: bw, h: 18 };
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
      if (this.confirmar > Juego.tiempoReal()) { Juego.borrarGuardado(); this.panel = null; Principal.empezar(false); }
      else this.confirmar = Juego.tiempoReal() + 3;
    }
  },
};
