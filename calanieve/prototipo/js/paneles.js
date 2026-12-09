'use strict';
/* Las pantallas del pueblo: hablar con los vecinos, la herrería (comprar y vender), el baúl del abuelo y el viaje
   entre balizas. Se suman a la interfaz (UI) de interfaz.js y se dibujan con su misma fuente y sus mismas cajas. */

// Iconos del botón de acción y el corazón de Chispa.
const SPR_ACCION = {
  hablar: ['.wwwwwwwwww.', 'wwwwwwwwwwww', 'wwkwwkwwkwww', 'wwwwwwwwwwww', '.wwwwwwwwww.', '..www.......', '.ww.........'],
  baul: ['.KKKKKKKKKK.', 'KkkkkkkkkkkK', 'KKKKKyyKKKKK', 'KkkkkYykkkkK', 'KkkkkkkkkkkK', 'KKKKKKKKKKKK'],
  viajar: ['...yyyy...', '..yMMMMy..', '..MyyyyM..', '..MyYYyM..', '..MyyyyM..', '.yyyyyyyy.', '....kk....', '....kk....', '..KKKKKK..'],
  chispa: ['.rr.rr.', 'rrrrrrr', 'rrRrrrr', '.rrrrr.', '..rrr..', '...r...'],
};
const PAL_ACCION = { w: '#f2ece0', k: '#3a2618', K: '#8a5a32', y: '#ffe07a', Y: '#c8962a', M: '#8d939f', r: '#ff6a7a', R: '#ffd0d8' };
SPR_ACCION.cofre = SPR_ACCION.baul;
const IconosAccion = {
  _c: null,
  get(tipo) {
    if (!this._c) {
      this._c = {};
      for (const [k, f] of Object.entries(SPR_ACCION)) this._c[k] = sprite(f, PAL_ACCION);
    }
    return this._c[tipo];
  },
};

Object.assign(UI, {
  dlg: null, pestana: 'comprar', nota: null, viajes: [],

  // Avance de la máquina de escribir de los diálogos y de las notas de las tiendas (con el juego en pausa).
  actualizar(dt) {
    if (this.panel === 'dialogo' && this.dlg) {
      const d = this.dlg, texto = d.paginas[d.i];
      if (d.escrito < texto.length) {
        const antes = Math.floor(d.escrito);
        d.escrito = Math.min(texto.length, d.escrito + dt * 52);
        const ahora = Math.floor(d.escrito);
        // un murmullo cada pocas letras, con la voz de cada vecino
        if (Math.floor(ahora / 3) !== Math.floor(antes / 3) && texto[ahora - 1] !== ' ') Sonido.murmullo(VECINOS[d.id].tono);
      }
    }
    if (this.nota && (this.nota.t -= dt) <= 0) this.nota = null;
  },
  avisar(texto, color = '#f2ece0', t = 2.6) { this.nota = { texto, color, t }; },

  // Toques en los paneles del pueblo; devuelve true si el toque era suyo.
  tocarPaneles(x, y) {
    if (this.panel === 'dialogo') { this.tocarDialogo(x, y); return true; }
    if (this.panel === 'tienda') { this.tocarTienda(x, y); return true; }
    if (this.panel === 'baul') { this.tocarBaul(x, y); return true; }
    if (this.panel === 'viaje') { this.tocarViaje(x, y); return true; }
    return false;
  },
  dibujarPaneles(ctx) {
    if (this.panel === 'dialogo') this.dibujarDialogo(ctx);
    else if (this.panel === 'tienda') this.dibujarTienda(ctx);
    else if (this.panel === 'baul') this.dibujarBaul(ctx);
    else if (this.panel === 'viaje') this.dibujarViaje(ctx);
  },
  // Teclas dentro de los paneles: Enter, espacio o E siguen el diálogo; 1 a 4 eligen una opción.
  teclaPanel(k) {
    if (this.panel !== 'dialogo') return false;
    if (k === 'enter' || k === ' ' || k === 'e' || k === 'j') { this.seguirDialogo(); return true; }
    const n = '1234'.indexOf(k);
    if (n >= 0 && this.opcionesVisibles()) {
      const op = this.dlg.opciones[n];
      if (op) this.elegirDialogo(op[0]);
      return true;
    }
    return false;
  },

  // ---------------------------------------------------------------- diálogo
  hablar(n) {
    this.abrir('dialogo');
    this.dlg = Object.assign({ id: n.id, npc: n, i: 0, escrito: 0, alFinal: null }, Vecinos.charla(n.id));
    // el vecino se gira hacia el personaje
    const J = Juego.J;
    if (n.id !== 'herrero') n.volteado = (J.x - J.y) < (n.x - n.y);
  },
  opcionesVisibles() {
    const d = this.dlg;
    return d && d.opciones && d.i >= d.paginas.length - 1 && d.escrito >= d.paginas[d.i].length;
  },
  seguirDialogo() {
    const d = this.dlg, texto = d.paginas[d.i];
    if (d.escrito < texto.length) { d.escrito = texto.length; return; }
    if (d.i < d.paginas.length - 1) { d.i++; d.escrito = 0; Sonido.sonar('boton'); return; }
    if (!d.opciones) {
      const fin = d.alFinal;
      this.cerrar();
      if (fin) fin();
    }
  },
  elegirDialogo(op) {
    const d = this.dlg, r = Vecinos.elegir(d.id, op);
    Sonido.sonar('boton');
    if (r.cerrar) { this.cerrar(); return; }
    if (r.panel) { this.abrir(r.panel); this.pestana = r.pestana || 'comprar'; return; }
    if (r.atributos) {
      this.abrir('atributos');
      Sonido.sonar('monedas');
      Juego.aviso('La abuela te devuelve los puntos: repártelos otra vez', '#ffd75e', 3.5);
      return;
    }
    Object.assign(d, r, { i: 0, escrito: 0 });
  },
  tocarDialogo(x, y) {
    const op = (this.zonas.opcionesDlg || []).find(r => dentro(x, y, r));
    if (op && this.opcionesVisibles()) { this.elegirDialogo(op.id); return; }
    this.seguirDialogo();
  },
  dibujarDialogo(ctx) {
    const d = this.dlg, W = this.W, H = this.H, V = VECINOS[d.id], z = this.zonas, t = Juego.tiempoReal();
    ctx.fillStyle = 'rgba(6,4,10,0.3)';
    ctx.fillRect(0, 0, W, H);
    const bw = Math.min(W - 12, 520), bh = 100, bx = Math.round((W - bw) / 2), by = H - bh - 6;
    caja(ctx, bx, by, bw, bh, 'rgba(18,13,26,0.97)', '#8a6a32');
    // retrato: el vecino en grande, iluminado por un farol
    const S = Vecinos.sprites(d.id).marcos[0].n, e = 3, rw = 64, rh = bh - 12, rx = bx + 6, ry = by + 6;
    caja(ctx, rx, ry, rw, rh, '#1c2234', '#3a3048');
    ctx.save();
    ctx.beginPath(); ctx.rect(rx + 1, ry + 1, rw - 2, rh - 2); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(brillo(40, '#ffc870'), rx + rw / 2 - 40, ry + 14);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(S, Math.round(rx + rw / 2 - S.width * e / 2), ry + 4, S.width * e, S.height * e);
    ctx.restore();
    // nombre y texto, letra a letra
    const tx = rx + rw + 8, tw = bx + bw - tx - 8, texto = d.paginas[d.i];
    Fuente.dibujar(ctx, V.nombre, tx, by + 7, '#ffd75e', '#100c14');
    if (d.paginas.length > 1) Mini.dibujar(ctx, `${d.i + 1}/${d.paginas.length}`, bx + bw - 8, by + 8, '#8a8098', '#100c14', 'd');
    let quedan = Math.floor(d.escrito);
    Fuente.envolver(texto, tw).forEach((l, k) => {
      if (quedan <= 0) return;
      Fuente.dibujar(ctx, l.slice(0, quedan), tx, by + 21 + k * 10, '#f2ece0');
      quedan -= l.length + 1;
    });
    // opciones (en una o dos filas) o el aviso de que hay más
    z.opcionesDlg = [];
    if (this.opcionesVisibles()) {
      const bh2 = 18, gap = 6, botones = d.opciones.map(([id, txt]) => ({ id, txt, w: Fuente.ancho(txt) + 14 }));
      const filas = [[]];
      let ancho = 0;
      for (const b of botones) {
        if (ancho + b.w > tw && filas[filas.length - 1].length) { filas.push([]); ancho = 0; }
        filas[filas.length - 1].push(b);
        ancho += b.w + gap;
      }
      filas.forEach((fila, f) => {
        let x = tx;
        const y = by + bh - 8 - bh2 - (filas.length - 1 - f) * (bh2 + 4);
        for (const b of fila) {
          const adios = b.id === 'adios' || b.id === 'no';
          caja(ctx, x, y, b.w, bh2, adios ? '#2a2238' : '#2a3a26', adios ? '#6a5a80' : '#9ad07a');
          Fuente.dibujar(ctx, b.txt, x + b.w / 2, y + 6, '#f2ece0', null, 1, 'c');
          if (!this.tactil) Mini.dibujar(ctx, z.opcionesDlg.length + 1, x + 2, y + 2, '#8a8098', null);
          z.opcionesDlg.push({ id: b.id, x, y: y - 2, w: b.w, h: bh2 + 4 });
          x += b.w + gap;
        }
      });
    } else if (d.escrito >= texto.length && Math.floor(t * 2.5) % 2) {
      // triangulito de "sigue"
      const ax = bx + bw - 14, ay = by + bh - 12;
      ctx.fillStyle = '#ffd75e';
      ctx.fillRect(ax, ay, 7, 1); ctx.fillRect(ax + 1, ay + 1, 5, 1); ctx.fillRect(ax + 2, ay + 2, 3, 1); ctx.fillRect(ax + 3, ay + 3, 1, 1);
    }
  },

  // ---------------------------------------------------------------- herrería
  dibujarTienda(ctx) {
    const J = Juego.J, W = this.W, H = this.H, SP = Juego.SP, z = this.zonas, compra = this.pestana !== 'vender';
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 12, 470), ph = Math.min(H - 12, 258), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Herrería de Baldomero', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    this.monedero(ctx, px + pw - 32, py + 7);
    // pestañas
    z.pestanas = [];
    [['comprar', 'Comprar'], ['vender', 'Vender']].forEach(([id, txt], i) => {
      const x = px + 8 + i * 70, y = py + 20, activa = this.pestana === id || (id === 'comprar' && compra);
      caja(ctx, x, y, 64, 16, activa ? '#3a2a14' : '#201a26', activa ? '#ffd75e' : '#3a3048');
      Fuente.dibujar(ctx, txt, x + 32, y + 5, activa ? '#ffe9a0' : '#8a8098', null, 1, 'c');
      z.pestanas.push({ id, x, y: y - 2, w: 64, h: 20 });
    });
    // las armas: las del herrero o las de tu bolsa, con su precio
    const lista = compra ? Juego.tienda : J.bolsa, n = compra ? Math.max(8, lista.length) : BOLSA_MAX;
    const gw = 4 * 28 + 3 * 2, gx = px + pw - gw - 8, gy = py + 42;
    z.huecos = [];
    for (let i = 0; i < n; i++) {
      const x = gx + (i % 4) * 30, y = gy + Math.floor(i / 4) * 30, it = lista[i];
      this.hueco(ctx, x, y, it, i === this.sel);
      if (it) {
        const p = compra ? Juego.precioCompra(it) : Juego.precioVenta(it), caro = compra && p > J.doblones;
        ctx.fillStyle = 'rgba(10,8,14,0.75)';
        ctx.fillRect(x + 1, y + 20, 26, 7);
        Mini.dibujar(ctx, p, x + 26, y + 21, caro ? '#ff7a7a' : '#f2d23c', null, 'd');
      }
      z.huecos.push({ x, y, w: 28, h: 28 });
    }
    if (compra && !lista.length) Fuente.envolver('Lo he vendido todo. Vuelve otro día.', gw).forEach((l, i) => Fuente.dibujar(ctx, l, gx, gy + 66 + i * 10, '#8a8098'));
    this.dibujarNota(ctx, gx, gy + Math.ceil(n / 4) * 30 + 4, gw);
    // ficha y botón
    const it = this.sel >= 0 ? lista[this.sel] : null, fx = px + 8, fy = py + 42, fw = gx - px - 18, fh = ph - 50;
    z.accionTienda = null;
    if (!it) {
      this.fichaDatos(ctx, J.arma, true, fx, fy, fw, fh);
      Fuente.envolver(compra ? 'Toca un arma del herrero para ver qué tal es' : 'Toca un arma de tu bolsa para venderla', fw - 12)
        .forEach((l, i) => Fuente.dibujar(ctx, l, fx + 6, fy + fh - 26 + i * 10, '#8a8098'));
    } else {
      this.fichaDatos(ctx, it, false, fx, fy, fw, fh);
      const p = compra ? Juego.precioCompra(it) : Juego.precioVenta(it), puede = !compra || p <= J.doblones;
      const seguro = !compra && this.confirmar > Juego.tiempoReal();
      const txt = seguro ? '¿Seguro? Toca otra vez' : (compra ? 'Comprar · ' : 'Vender · ') + textoDoblones(p), by = fy + fh - 24, bw = fw - 12;
      caja(ctx, fx + 6, by, bw, 18, puede ? '#3a2a14' : '#2a2a2a', puede ? '#ffd75e' : '#5a5a5a');
      Fuente.dibujar(ctx, txt, fx + 6 + bw / 2, by + 6, puede ? '#ffe9a0' : '#8a8a8a', null, 1, 'c');
      z.accionTienda = { x: fx + 6, y: by - 2, w: bw, h: 22 };
    }
  },
  tocarTienda(x, y) {
    const J = Juego.J, z = this.zonas, compra = this.pestana !== 'vender', lista = compra ? Juego.tienda : J.bolsa;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    const p = (z.pestanas || []).find(r => dentro(x, y, r));
    if (p) { if (this.pestana !== p.id) { this.pestana = p.id; this.sel = -1; Sonido.sonar('boton'); } return; }
    const it = this.sel >= 0 ? lista[this.sel] : null;
    if (it && dentro(x, y, z.accionTienda)) {
      if (compra) {
        const no = Juego.comprar(it);
        if (no) { Sonido.sonar('vacio'); this.avisar(no, '#ff7a7a'); } else this.avisar('Comprado: ' + it.nombre, RAREZAS[it.rareza].color);
      } else {
        // un legendario no vuelve a caer: se pide un segundo toque antes de venderlo
        if (it.rareza === 'legendario' && !(this.confirmar > Juego.tiempoReal())) {
          this.confirmar = Juego.tiempoReal() + 3;
          Sonido.sonar('boton');
          this.avisar('Es legendario: no volverás a encontrarlo', RAREZAS.legendario.color);
          return;
        }
        const precio = Juego.precioVenta(it);
        Juego.vender(it);
        this.avisar('Vendido por ' + textoDoblones(precio), '#f2d23c');
      }
      this.sel = -1; this.confirmar = 0;
      return;
    }
    const i = (z.huecos || []).findIndex(r => dentro(x, y, r));
    this.confirmar = 0;
    if (i >= 0) { this.sel = lista[i] && this.sel !== i ? i : -1; Sonido.sonar('boton'); return; }
    this.sel = -1;
  },

  // ---------------------------------------------------------------- baúl del abuelo
  dibujarBaul(ctx) {
    const J = Juego.J, W = this.W, H = this.H, z = this.zonas;
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 12, 400), ph = Math.min(H - 12, 196), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Baúl del abuelo Miguel', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    Fuente.dibujar(ctx, 'Toca un arma para pasarla al otro lado', px + 8, py + 19, '#8a8098');
    const lado = (lista, max, cols, x, y, titulo) => {
      Fuente.dibujar(ctx, `${titulo} ${lista.length}/${max}`, x, y, '#b8a8c8');
      const zonas = [];
      for (let i = 0; i < max; i++) {
        const hx = x + (i % cols) * 30, hy = y + 11 + Math.floor(i / cols) * 30;
        this.hueco(ctx, hx, hy, lista[i], false);
        zonas.push({ x: hx, y: hy, w: 28, h: 28 });
      }
      return zonas;
    };
    const bx = px + pw - (6 * 30 - 2) - 8;
    z.bolsaBaul = lado(J.bolsa, BOLSA_MAX, 4, px + 8, py + 34, 'Bolsa');
    z.baul = lado(J.baul, BAUL_MAX, 6, bx, py + 34, 'Baúl');
    // una flecha entre los dos lados
    const ax = Math.round((px + 8 + 118 + bx) / 2), ay = py + 90;
    ctx.fillStyle = '#6a5a80';
    for (let k = 0; k < 4; k++) { ctx.fillRect(ax - 6 + k, ay - k, 1, k * 2 + 1); ctx.fillRect(ax + 6 - k, ay - k, 1, k * 2 + 1); }
    ctx.fillRect(ax - 3, ay, 7, 1);
    this.dibujarNota(ctx, px + 8, py + ph - 14, pw - 16);
  },
  tocarBaul(x, y) {
    const J = Juego.J, z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    let it = null, alBaul = true;
    const i = (z.bolsaBaul || []).findIndex(r => dentro(x, y, r));
    if (i >= 0) it = J.bolsa[i];
    const k = (z.baul || []).findIndex(r => dentro(x, y, r));
    if (k >= 0) { it = J.baul[k]; alBaul = false; }
    if (!it) return;
    if (Juego.moverBaul(it)) this.avisar((alBaul ? 'Al baúl: ' : 'A la bolsa: ') + it.nombre, RAREZAS[it.rareza].color);
    else this.avisar(alBaul ? 'En el baúl no cabe nada más' : 'Tu bolsa está llena', '#ff7a7a');
  },

  // ---------------------------------------------------------------- viajar entre balizas
  prepararViajes() {
    const J = Juego.J, ids = Object.keys(Mapas.gen).filter(id => Mapas.listo(id) || Juego.registroBalizas[id]);
    this.viajes = ids.map(id => {
      const m = Mapas.preparar(id);
      if (id !== Mundo.id) Juego.aplicarBalizas(m);
      return {
        id, nombre: m.nombre, seguro: m.seguro,
        balizas: m.balizas.map((b, i) => ({ i, nombre: b.nombre, on: b.encendida, aqui: id === Mundo.id && Juego.dist(J, b) < 3 })),
      };
    }).sort((a, b) => (b.seguro ? 1 : 0) - (a.seguro ? 1 : 0));
  },
  dibujarViaje(ctx) {
    const W = this.W, H = this.H, z = this.zonas;
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const alto = this.viajes.reduce((n, m) => n + 14 + m.balizas.length * 22, 0);
    const pw = Math.min(W - 12, 300), ph = Math.min(H - 12, 36 + alto), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Viajar', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    Fuente.dibujar(ctx, 'La luz del faro une las balizas encendidas', px + 8, py + 19, '#8a8098');
    z.viajes = [];
    let y = py + 33;
    for (const m of this.viajes) {
      Fuente.dibujar(ctx, m.nombre, px + 8, y + 3, '#c8a050');
      y += 14;
      for (const b of m.balizas) {
        const r = { x: px + 14, y, w: pw - 28, h: 18 }, puede = b.on && !b.aqui;
        caja(ctx, r.x, r.y, r.w, r.h, puede ? '#2a3a26' : '#201a26', puede ? '#9ad07a' : '#3a3048');
        const ic = IconosAccion.get('viajar');
        ctx.globalAlpha = b.on ? 1 : 0.35;
        ctx.drawImage(ic, r.x + 3, r.y + Math.round((r.h - ic.height) / 2));
        ctx.globalAlpha = 1;
        Fuente.dibujar(ctx, b.nombre, r.x + 18, r.y + 6, b.on ? '#f2ece0' : '#5a5068');
        const estado = b.aqui ? 'Estás aquí' : b.on ? '' : 'Apagada';
        if (estado) Fuente.dibujar(ctx, estado, r.x + r.w - 6, r.y + 6, '#8a8098', null, 1, 'd');
        if (puede) z.viajes.push(Object.assign({ mapa: m.id, i: b.i }, r));
        y += 22;
      }
    }
  },
  tocarViaje(x, y) {
    const z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    const v = (z.viajes || []).find(r => dentro(x, y, r));
    if (!v) return;
    this.cerrar();
    Juego.viajar(v.mapa, Juego.junto(v));
  },

  // ---------------------------------------------------------------- piezas comunes
  cerrarX(ctx, px, py, pw) {
    this.zonas.cerrar = { x: px + pw - 30, y: py, w: 30, h: 24 };
    caja(ctx, px + pw - 22, py + 4, 16, 14, '#3a1418', '#c05050');
    Fuente.dibujar(ctx, 'X', px + pw - 16, py + 8, '#ffd0d0');
  },
  monedero(ctx, xd, y) {
    const txt = String(Juego.J.doblones), w = Fuente.ancho(txt);
    Fuente.dibujar(ctx, txt, xd, y, '#f2d23c', '#100c14', 1, 'd');
    ctx.drawImage(Juego.SP.suelo.doblones, xd - w - 10, y);
  },
  hueco(ctx, x, y, it, elegido) {
    const borde = elegido ? '#ffffff' : it ? RAREZAS[it.rareza].color : '#3a3048';
    caja(ctx, x, y, 28, 28, it ? RAREZAS[it.rareza].fondo : RAREZAS.comun.fondo, borde);
    if (!it) return;
    ctx.drawImage(Juego.iconoArma(it), x + 2, y + 2);
    if (it.nivel > Juego.J.nivel) { ctx.fillStyle = 'rgba(120,0,0,0.35)'; ctx.fillRect(x + 1, y + 1, 26, 26); }
  },
  dibujarNota(ctx, x, y, w) {
    const n = this.nota;
    if (!n) return;
    ctx.globalAlpha = Math.min(1, n.t * 3);
    Fuente.envolver(n.texto, w).forEach((l, i) => Fuente.dibujar(ctx, l, x, y + i * 10, n.color, '#100c14'));
    ctx.globalAlpha = 1;
  },
});
