'use strict';
/* Las pantallas del pueblo: hablar con los vecinos, las tiendas (comprar y vender), el baúl del abuelo y el viaje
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
  dlg: null, pestana: 'comprar', tienda: 'herrero', pagina: 0, nota: null, viajes: [],

  // Avance de la máquina de escribir de los diálogos y de las notas de las tiendas (con el juego en pausa).
  actualizar(dt) {
    if (this.panel === 'dialogo' && this.dlg) {
      const d = this.dlg, texto = d.paginas[d.i];
      if (d.escrito < texto.length) {
        const antes = Math.floor(d.escrito);
        d.escrito = Math.min(texto.length, d.escrito + dt * 52);
        const ahora = Math.floor(d.escrito);
        // un murmullo cada pocas letras, con la voz de cada vecino
        if (Math.floor(ahora / 3) !== Math.floor(antes / 3) && texto[ahora - 1] !== ' ' && VECINOS[d.id].tono) Sonido.murmullo(VECINOS[d.id].tono);
      }
    }
    if (this.nota && (this.nota.t -= dt) <= 0) this.nota = null;
  },
  avisar(texto, color = '#f2ece0', t = 2.6) { this.nota = { texto, color, t }; },

  // Toques en los paneles del pueblo y en los del menú (opciones, créditos, misiones, logros, mapa); devuelve true si el
  // toque era suyo. Los botones que se mueven (en las opciones) se arrastran desde Entrada.
  tocarPaneles(x, y) {
    const T = { dialogo: 'tocarDialogo', tienda: 'tocarTienda', baul: 'tocarBaul', viaje: 'tocarViaje', opciones: 'tocarOpciones',
      diario: 'tocarDiario', logros: 'tocarLogros', mapa: 'tocarMapa', creditos: 'tocarCreditos', fin: 'tocarFin' };
    if (this.panel === 'botones') return true;
    if (!T[this.panel]) return false;
    this[T[this.panel]](x, y);
    return true;
  },
  dibujarPaneles(ctx) {
    const D = { dialogo: 'dibujarDialogo', tienda: 'dibujarTienda', baul: 'dibujarBaul', viaje: 'dibujarViaje', opciones: 'dibujarOpciones',
      botones: 'dibujarEditarBotones', diario: 'dibujarDiario', logros: 'dibujarLogros', mapa: 'dibujarMapa', creditos: 'dibujarCreditos', fin: 'dibujarFin' };
    if (D[this.panel]) this[D[this.panel]](ctx);
  },
  // Teclas dentro de los paneles: Enter, espacio o E siguen el diálogo; 1 a 4 eligen una opción.
  // En el inventario, E o Intro te ponen lo elegido.
  teclaPanel(k) {
    if (this.panel === 'bolsa') return this.teclaBolsa(k);
    if (this.panel === 'habilidades') return this.teclaHabilidades(k);
    if (this.panel !== 'dialogo') return false;
    if (k === 'enter' || k === ' ' || k === 'e' || k === 'j') { this.seguirDialogo(); return true; }
    // Esc salta la charla (con preguntas al final, se despide)
    if (k === 'escape') { if (this.opcionesVisibles()) this.cerrar(); else this.saltarDialogo(); return true; }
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
    this.paginar();
    // una página se oye al desdoblarla; el vecino se gira hacia el personaje
    if (VECINOS[n.id].papel) Sonido.sonar('pagina');
    const J = Juego.J;
    if (n.id !== 'herrero') n.volteado = (J.x - J.y) < (n.x - n.y);
  },
  opcionesVisibles() {
    const d = this.dlg;
    return d && d.opciones && d.i >= d.paginas.length - 1 && d.escrito >= d.paginas[d.i].length;
  },
  // Saltar: la charla se acaba de golpe (lo que tenga que pasar al final, pasa); si acaba con preguntas, va a ellas.
  saltarDialogo() {
    const d = this.dlg;
    if (!d) return;
    if (d.opciones) { d.i = d.paginas.length - 1; d.escrito = d.paginas[d.i].length; Sonido.sonar('boton'); return; }
    const fin = d.alFinal;
    this.cerrar();
    if (fin) fin();
  },
  // Las filas de botones de las preguntas, según el ancho que haya.
  filasPreguntas(opciones, tw) {
    const gap = 6, filas = [[]];
    let ancho = 0;
    for (const [id, txt] of opciones) {
      const b = { id, txt, w: Fuente.ancho(txt) + 14 };
      if (ancho + b.w > tw && filas[filas.length - 1].length) { filas.push([]); ancho = 0; }
      filas[filas.length - 1].push(b);
      ancho += b.w + gap;
    }
    return filas;
  },
  // Con la letra grande, cada página se parte para que quepan cuatro líneas (menos en la última, si sus preguntas
  // ocupan más de una fila).
  paginar() {
    const d = this.dlg;
    if (!d || !Opciones.v.letra) return;
    const tw = Math.min(this.W - 12, 520) - 86, ancho = Math.floor(tw / 2), nuevas = [];
    d.paginas.forEach((pag, i) => {
      const ls = Fuente.envolver(pag, ancho), trozos = [];
      for (let k = 0; k < ls.length; k += 4) trozos.push(ls.slice(k, k + 4));
      const ultima = i === d.paginas.length - 1, filas = ultima && d.opciones ? this.filasPreguntas(d.opciones, tw).length : 1;
      const cabe = Math.max(1, 5 - filas), fin = trozos[trozos.length - 1];
      if (ultima && fin && fin.length > cabe) {
        const mitad = Math.max(fin.length - cabe, Math.ceil(fin.length / 2));
        trozos.splice(trozos.length - 1, 1, fin.slice(0, mitad), fin.slice(mitad));
      }
      for (const t of trozos) nuevas.push(t.join(' '));
    });
    d.paginas = nuevas.length ? nuevas : d.paginas;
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
    if (r.panel) { this.abrir(r.panel); this.pestana = r.pestana || 'comprar'; this.tienda = r.tienda || 'herrero'; return; }
    if (r.atributos) {
      this.abrir('atributos');
      Sonido.sonar('monedas');
      Juego.aviso('La abuela te devuelve los puntos: repártelos otra vez', '#ffd75e', 3.5);
      return;
    }
    if (r.habilidades) {
      this.abrir('habilidades');
      Sonido.sonar('monedas');
      Juego.aviso('La abuela te devuelve los puntos de habilidad: apréndelas otra vez', '#ffd75e', 3.5);
      return;
    }
    Object.assign(d, r, { i: 0, escrito: 0 });
    this.paginar();
  },
  tocarDialogo(x, y) {
    if (dentro(x, y, this.zonas.saltar)) { this.saltarDialogo(); return; }
    const op = (this.zonas.opcionesDlg || []).find(r => dentro(x, y, r));
    if (op && this.opcionesVisibles()) { this.elegirDialogo(op.id); return; }
    this.seguirDialogo();
  },
  dibujarDialogo(ctx) {
    const d = this.dlg, W = this.W, H = this.H, V = VECINOS[d.id], z = this.zonas, t = Juego.tiempoReal();
    ctx.fillStyle = 'rgba(6,4,10,0.3)';
    ctx.fillRect(0, 0, W, H);
    const grande = Opciones.v.letra, e = grande ? 2 : 1;
    const bw = Math.min(W - 12, 520), bh = grande ? 132 : 100, bx = Math.round((W - bw) / 2), by = H - bh - 6;
    caja(ctx, bx, by, bw, bh, 'rgba(18,13,26,0.97)', '#8a6a32');
    // retrato: el vecino en grande, iluminado por un farol
    const S = Vecinos.sprites(d.id).marcos[0].n, er = 3, rw = 64, rh = bh - 12, rx = bx + 6, ry = by + 6;
    caja(ctx, rx, ry, rw, rh, '#1c2234', '#3a3048');
    ctx.save();
    ctx.beginPath(); ctx.rect(rx + 1, ry + 1, rw - 2, rh - 2); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(brillo(40, '#ffc870'), rx + rw / 2 - 40, ry + 14);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(S, Math.round(rx + rw / 2 - S.width * er / 2), ry + 4 + (grande ? 14 : 0), S.width * er, S.height * er);
    ctx.restore();
    // nombre y texto, letra a letra
    const tx = rx + rw + 8, tw = bx + bw - tx - 8, texto = d.paginas[d.i];
    Fuente.dibujar(ctx, V.nombre, tx, by + 7, '#ffd75e', '#100c14');
    // «Saltar», arriba a la derecha, mientras quede más de una página; a su lado, por qué página vas
    z.saltar = null;
    let xd = bx + bw - 8;
    if (d.i < d.paginas.length - 1) {
      z.saltar = this.boton(ctx, bx + bw - 54, by + 4, 48, 'Saltar', 'neutro', 13);
      z.saltar = { x: z.saltar.x - 4, y: z.saltar.y - 4, w: z.saltar.w + 8, h: z.saltar.h + 8 };
      xd = bx + bw - 60;
    }
    if (d.paginas.length > 1) Mini.dibujar(ctx, `${d.i + 1}/${d.paginas.length}`, xd, by + 8, '#8a8098', '#100c14', 'd');
    let quedan = Math.floor(d.escrito);
    Fuente.envolver(texto, Math.floor(tw / e)).forEach((l, k) => {
      if (quedan <= 0) return;
      Fuente.dibujar(ctx, l.slice(0, quedan), tx, by + (grande ? 23 + k * 20 : 21 + k * 10), '#f2ece0', grande ? '#100c14' : null, e);
      quedan -= l.length + 1;
    });
    // opciones (en una o dos filas) o el aviso de que hay más
    z.opcionesDlg = [];
    if (this.opcionesVisibles()) {
      const bh2 = 18, gap = 6, filas = this.filasPreguntas(d.opciones, tw);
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

  // ---------------------------------------------------------------- tiendas (la herrería y el puesto de Remedios)
  dibujarTienda(ctx) {
    const J = Juego.J, W = this.W, H = this.H, z = this.zonas, compra = this.pestana !== 'vender', T = TIENDAS[this.tienda];
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 8, 560), ph = Math.min(H - 8, 232), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, T.nombre, px + 8, py + 7, '#ffd75e', '#100c14');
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
    // lo que vende (o lo que llevas en la bolsa), con su precio
    const lista = compra ? Juego.tiendas[this.tienda] : J.bolsa, n = compra ? Math.max(16, Math.ceil(lista.length / 8) * 8) : BOLSA_MAX;
    const gw = 8 * 30 - 2, gx = px + pw - gw - 8, gy = py + 40;
    z.huecos = this.rejilla(ctx, lista, n, gx, gy, 30, this.sel);
    lista.forEach((it, i) => {
      if (i >= n) return;
      const x = gx + (i % 8) * 30, y = gy + Math.floor(i / 8) * 30;
      const p = compra ? Juego.precioCompra(it) : Juego.precioVenta(it), caro = compra && p > J.doblones;
      ctx.fillStyle = 'rgba(10,8,14,0.75)';
      ctx.fillRect(x + 1, y + 20, 26, 7);
      Mini.dibujar(ctx, p, x + 26, y + 21, caro ? '#ff7a7a' : '#f2d23c', null, 'd');
    });
    if (compra && !lista.length) Fuente.dibujar(ctx, 'Lo he vendido todo. Vuelve otro día.', gx, gy + 66, '#8a8098');
    // vender de una vez todo lo común de la bolsa
    z.comunes = null;
    const comunes = J.bolsa.filter(it => it.rareza === 'comun');
    if (!compra && comunes.length) {
      const seguro = this.confirmar > Juego.tiempoReal() && this.sel < 0;
      z.comunes = this.boton(ctx, gx + gw - 104, py + 20, 104, seguro ? '¿Seguro?' : `Vender comunes`, 'oro', 16);
    }
    // ficha y botón
    const it = this.sel >= 0 ? lista[this.sel] : null, fx = px + 8, fy = py + 40, fw = gx - px - 16, fh = ph - 48;
    z.accionTienda = null;
    if (!it) {
      caja(ctx, fx, fy, fw, fh, 'rgba(26,20,36,0.95)', '#3a3048');
      const txt = compra ? (this.tactil ? 'Toca algo de la tienda para ver qué tal es' : 'Haz clic en algo de la tienda para ver qué tal es')
        : (this.tactil ? 'Toca algo de tu bolsa para venderlo' : 'Haz clic en algo de tu bolsa para venderlo');
      Fuente.envolver(txt, fw - 12).forEach((l, i) => Fuente.dibujar(ctx, l, fx + 6, fy + 6 + i * 10, '#8a8098'));
      if (!compra && comunes.length) {
        const total = comunes.reduce((t, o) => t + Juego.precioVenta(o), 0);
        Fuente.envolver(`Tus ${comunes.length} objetos comunes valen ${textoDoblones(total)}.`, fw - 12)
          .forEach((l, i) => Fuente.dibujar(ctx, l, fx + 6, fy + 36 + i * 10, '#c8b88a'));
      }
    } else {
      this.ficha(ctx, it, fx, fy, fw, fh, { comparar: true, reservar: 24 });
      const p = compra ? Juego.precioCompra(it) : Juego.precioVenta(it), puede = !compra || p <= J.doblones;
      const seguro = !compra && this.confirmar > Juego.tiempoReal();
      const txt = seguro ? '¿Seguro? Toca otra vez' : (compra ? 'Comprar · ' : 'Vender · ') + textoDoblones(p);
      z.accionTienda = this.boton(ctx, fx + 6, fy + fh - 22, fw - 12, txt, puede ? 'oro' : 'apagado');
    }
    this.dibujarNota(ctx, fx + 6, fy + fh - 34, fw - 12);
  },
  tocarTienda(x, y) {
    const J = Juego.J, z = this.zonas, compra = this.pestana !== 'vender', lista = compra ? Juego.tiendas[this.tienda] : J.bolsa;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    const p = (z.pestanas || []).find(r => dentro(x, y, r));
    if (p) { if (this.pestana !== p.id) { this.pestana = p.id; this.sel = -1; this.confirmar = 0; Sonido.sonar('boton'); } return; }
    if (dentro(x, y, z.comunes)) {
      if (!(this.confirmar > Juego.tiempoReal()) || this.sel >= 0) { this.sel = -1; this.confirmar = Juego.tiempoReal() + 3; Sonido.sonar('boton'); return; }
      const r = Juego.venderComunes();
      this.confirmar = 0;
      this.avisar(`Vendes ${r.n} objetos por ${textoDoblones(r.total)}`, '#f2d23c');
      return;
    }
    const it = this.sel >= 0 ? lista[this.sel] : null;
    if (it && dentro(x, y, z.accionTienda)) {
      if (compra) {
        const no = Juego.comprar(it, this.tienda);
        if (no) { Sonido.sonar('vacio'); this.avisar(no, '#ff7a7a'); } else this.avisar('Comprado: ' + it.nombre, RAREZAS[it.rareza].color);
      } else {
        // lo bueno pide un segundo toque antes de venderlo (un legendario no vuelve a caer)
        if (RAREZAS[it.rareza].orden >= 2 && !(this.confirmar > Juego.tiempoReal())) {
          this.confirmar = Juego.tiempoReal() + 3;
          Sonido.sonar('boton');
          this.avisar(it.leg ? 'Es legendario: quizá no vuelvas a encontrarlo' : 'Toca otra vez para venderlo', RAREZAS[it.rareza].color);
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
  // A la izquierda la bolsa (48) y a la derecha el baúl (96, en dos páginas). Un toque pasa el objeto al otro lado.
  dibujarBaul(ctx) {
    const J = Juego.J, W = this.W, H = this.H, z = this.zonas;
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 8, 560), ph = Math.min(H - 8, 232), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Baúl del abuelo Miguel', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    const paso = Math.min(30, Math.floor((pw - 28) / 16)), ancho = 8 * paso - 2, gy = py + 36, bx = px + pw - 8 - ancho;
    const paginas = Math.ceil(BAUL_MAX / 48);
    this.pagina = Math.min(this.pagina || 0, paginas - 1);
    Fuente.dibujar(ctx, `Bolsa ${J.bolsa.length}/${BOLSA_MAX}`, px + 8, py + 23, '#b8a8c8');
    Fuente.dibujar(ctx, `Baúl ${J.baul.length}/${BAUL_MAX}`, bx, py + 23, '#b8a8c8');
    z.ordenarBolsa = J.bolsa.length > 1 ? this.boton(ctx, px + 8 + ancho - 50, py + 20, 50, 'Ordenar', 'neutro', 12) : null;
    // las páginas del baúl: < 1/2 >
    const qx = bx + ancho - 40;
    z.pagAnt = this.pagina > 0 ? this.boton(ctx, qx, py + 20, 12, '<', 'neutro', 12) : null;
    Fuente.dibujar(ctx, `${this.pagina + 1}/${paginas}`, qx + 20, py + 23, '#e0d8ec', null, 1, 'c');
    z.pagSig = this.pagina < paginas - 1 ? this.boton(ctx, qx + 28, py + 20, 12, '>', 'neutro', 12) : null;
    z.ordenarBaul = J.baul.length > 1 ? this.boton(ctx, qx - 54, py + 20, 50, 'Ordenar', 'neutro', 12) : null;
    z.bolsaBaul = this.rejilla(ctx, J.bolsa, BOLSA_MAX, px + 8, gy, paso, -1);
    z.baul = this.rejilla(ctx, J.baul, 48, bx, gy, paso, -1, this.pagina * 48);
    // una flecha entre los dos lados
    const ax = Math.round((px + 8 + ancho + bx) / 2), ay = gy + 3 * paso - 2;
    ctx.fillStyle = '#6a5a80';
    for (let k = 0; k < 4; k++) { ctx.fillRect(ax - 6 + k, ay - k, 1, k * 2 + 1); ctx.fillRect(ax + 6 - k, ay - k, 1, k * 2 + 1); }
    ctx.fillRect(ax - 3, ay, 7, 1);
    const ny = py + ph - 12;
    if (this.nota) this.dibujarNota(ctx, px + 8, ny, pw - 16);
    else Fuente.dibujar(ctx, this.tactil ? 'Toca un objeto para pasarlo al otro lado' : 'Haz clic en un objeto para pasarlo al otro lado', px + 8, ny, '#8a8098');
  },
  tocarBaul(x, y) {
    const J = Juego.J, z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    if (dentro(x, y, z.pagAnt)) { this.pagina--; Sonido.sonar('boton'); return; }
    if (dentro(x, y, z.pagSig)) { this.pagina++; Sonido.sonar('boton'); return; }
    if (dentro(x, y, z.ordenarBolsa)) { Juego.ordenar(J.bolsa); return; }
    if (dentro(x, y, z.ordenarBaul)) { Juego.ordenar(J.baul); return; }
    let it = null, alBaul = true;
    const i = (z.bolsaBaul || []).findIndex(r => dentro(x, y, r));
    if (i >= 0) it = J.bolsa[i];
    const k = (z.baul || []).findIndex(r => dentro(x, y, r));
    if (k >= 0) { it = J.baul[this.pagina * 48 + k]; alBaul = false; }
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
        balizas: m.balizas.map((b, i) => ({ i, nombre: b.nombre, on: b.encendida, aqui: id === Mundo.id && Juego.dist(J, b) < 3, u: proy(b.x, b.y)[0] })),
      };
    }).sort((a, b) => (b.seguro ? 1 : 0) - (a.seguro ? 1 : 0));
  },
  // el mapa dibujado para viajar (dibujarViaje y tocarViaje) está en cartas.js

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
  dibujarNota(ctx, x, y, w) {
    const n = this.nota;
    if (!n) return;
    ctx.globalAlpha = Math.min(1, n.t * 3);
    Fuente.envolver(n.texto, w).forEach((l, i) => Fuente.dibujar(ctx, l, x, y + i * 10, n.color, '#100c14'));
    ctx.globalAlpha = 1;
  },
});
