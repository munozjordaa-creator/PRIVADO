'use strict';
/* Arranque: ajusta el lienzo a la pantalla del móvil, genera el mapa y mueve el bucle del juego. También la portada
   con las tres partidas (capítulo 17) y el modo foto. */

const Principal = {
  cv: null, ctx: null, W: 0, H: 0, esc: 1, estado: 'cargando', vertical: false,
  camX: 0, camY: 0, encuadrar: true, vineta: null, ultimo: 0, tituloT: 0, partidas: [null, null, null], zonasTitulo: [],
  pidePantalla: false, yaCompleta: false, pideNombre: false, cargarAlEmpezar: false, borrando: 0, tBorrar: 0, tRevisar: 0,

  iniciar() {
    Opciones.cargar();
    Logros.cargar();
    this.cv = document.getElementById('lienzo');
    this.ctx = this.cv.getContext('2d', { alpha: false });
    this.ajustar();
    window.addEventListener('resize', () => this.ajustar());
    window.addEventListener('orientationchange', () => setTimeout(() => this.ajustar(), 250));
    this.eventos();
    document.getElementById('aviso').style.display = 'none';
    this.dibujarCarga();
    setTimeout(() => this.cargar(), 40);
  },

  // La imagen se escala por números enteros para que el pixel art se vea nítido. En el móvil la
  // imagen mide unos 270 píxeles de alto; en pantallas grandes, unos 330.
  ajustar() {
    const dpr = window.devicePixelRatio || 1, cw = window.innerWidth, ch = window.innerHeight;
    const dw = Math.round(cw * dpr), dh = Math.round(ch * dpr);
    const objetivo = Math.min(cw, ch) <= 500 ? 270 : 330;
    this.esc = Math.max(1, Math.round(Math.min(dw, dh) / objetivo));
    this.W = Math.ceil(dw / this.esc);
    this.H = Math.ceil(dh / this.esc);
    this.cv.width = this.W;
    this.cv.height = this.H;
    this.cv.style.width = (this.W * this.esc / dpr) + 'px';
    this.cv.style.height = (this.H * this.esc / dpr) + 'px';
    this.ctx.imageSmoothingEnabled = false;
    this.vertical = this.H > this.W;
    UI.disponer(this.W, this.H);
    this.vineta = this.crearVineta(this.W, this.H);
    this.encuadrar = true;
    if (this.estado === 'cargando') this.dibujarCarga();
  },

  // Oscurece los bordes con un tramado de píxeles; el centro queda iluminado alrededor del personaje.
  crearVineta(W, H) {
    const w = W, h = H, P = new Px(w, h), bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const X = (i - w / 2) * 2 / (W * 0.62), Y = (j - h / 2) * 2 / (H * 0.78), d = Math.sqrt(X * X + Y * Y);
        const a = suave(0.5, 1.15, d) * 0.55, paso = 0.55 / 6;
        const q = Math.floor(a / paso + bayer[(j % 4) * 4 + (i % 4)] / 16) * paso;
        if (q > 0) P.set(i, j, [10, 6, 20, Math.round(q * 255)]);
      }
    }
    return P.lienzo();
  },

  eventos() {
    const cv = this.cv;
    const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * this.W / r.width, (e.clientY - r.top) * this.H / r.height]; };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault();
      Sonido.iniciar();
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* nada */ }
      const [x, y] = pos(e);
      Entrada.abajo(e.pointerId, x, y);
    });
    cv.addEventListener('pointermove', e => { const [x, y] = pos(e); Entrada.mover(e.pointerId, x, y); });
    const fin = e => Entrada.arriba(e.pointerId);
    // En el móvil, el navegador solo deja activar el sonido y la pantalla completa al levantar el dedo.
    cv.addEventListener('pointerup', e => {
      fin(e);
      Sonido.iniciar();
      if (this.pidePantalla) { this.pidePantalla = false; this.pantallaCompleta(); }
      // el campo del nombre se abre al levantar el dedo, para que el iPhone saque el teclado
      if (this.pideNombre) { this.pideNombre = false; this.pedirNombre(this.cargarAlEmpezar); }
    });
    cv.addEventListener('pointercancel', fin);
    cv.addEventListener('lostpointercapture', fin);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (this.estado === 'nombre') { if (k === 'escape') this.cerrarNombre(); return; }  // se está escribiendo el nombre
      if ([' ', 'tab', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (k === 'enter' && this.estado === 'titulo') e.preventDefault();  // que el Enter no llegue al campo del nombre
      if (e.repeat) return;
      Sonido.iniciar();
      Entrada.tecla(k, true);
    });
    window.addEventListener('keyup', e => { if (this.estado !== 'nombre') Entrada.tecla(e.key.toLowerCase(), false); });
    // ficha del nombre
    const f = document.getElementById('nombre'), campo = document.getElementById('campoNombre');
    // El botón y la tecla Enter empiezan sin enviar el formulario: dentro de un marco protegido
    // (como el visor de Claude) el navegador puede bloquear los envíos de formularios.
    const confirmar = () => {
      if (this.estado !== 'nombre') return;
      const nombre = this.limpiarNombre(campo.value) || NOMBRES_NIETO[0];
      this.cerrarNombre();
      // En Android, empezar pasa a pantalla completa: pulsar el botón cuenta como toque del jugador.
      if (UI.tactil && !this.yaCompleta && document.fullscreenEnabled && !document.fullscreenElement) { this.yaCompleta = true; this.pantallaCompleta(); }
      this.empezar(this.cargarAlEmpezar, nombre);
    };
    f.addEventListener('submit', e => { e.preventDefault(); confirmar(); });
    document.getElementById('empezarNombre').addEventListener('click', confirmar);
    campo.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); confirmar(); } });
    document.getElementById('volverNombre').addEventListener('click', () => this.cerrarNombre());
    campo.addEventListener('input', e => {
      if (e.isComposing) return;
      const limpio = campo.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ \-]/g, '');
      if (limpio !== campo.value) campo.value = limpio;
    });
    window.addEventListener('blur', () => Entrada.soltarTodo());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.estado === 'juego') { if (!UI.panel) UI.abrir('pausa'); Juego.guardar(); }
        Sonido.suspender();
        Musica.pausar();
      } else {
        Sonido.reanudar();
        Musica.reanudar();
      }
    });
    window.addEventListener('pagehide', () => { if (this.estado === 'juego') Juego.guardar(); if (Logros.sucio) Logros.guardar(); });
  },

  cargar() {
    Juego.prepararSprites();
    Juego.empezar(false);  // genera Calanieve mientras se ve la portada: así la partida empieza enseguida
    Juego.migrarGuardado();
    this.partidas = Juego.leerPartidas();
    this.estado = 'titulo';
    requestAnimationFrame(m => { this.ultimo = m; this.bucle(m); });
  },

  empezar(cargar, nombre) {
    if (!cargar) Juego.borrarGuardado();
    // En Android, al empezar se pasa a pantalla completa (el iPhone no lo permite en el navegador).
    if (UI.tactil && !this.yaCompleta && document.fullscreenEnabled && !document.fullscreenElement) { this.yaCompleta = true; this.pidePantalla = true; }
    Sonido.iniciar();
    Juego.empezar(cargar, nombre);
    this.estado = 'juego';
    this.encuadrar = true;
    UI.panel = null;
    Entrada.soltarTodo();
    Sonido.sonar('boton');
    Juego.guardar();  // la partida nueva ya ocupa su hueco
    // una partida nueva empieza con la noche de la tormenta (capítulo 2)
    if (!cargar) Escena.empezar('tormenta');
  },
  // Continuar la partida guardada, o empezar una nueva: antes, el jugador escribe el nombre del nieto.
  elegir(seguir, tocando) {
    const g = this.partidas[Juego.hueco - 1];
    if (seguir && g && g.nombre) { this.empezar(true); return; }
    this.cargarAlEmpezar = seguir;
    if (tocando) this.pideNombre = true; else this.pedirNombre(seguir);
  },
  pedirNombre(cargar) {
    const f = document.getElementById('nombre'), campo = document.getElementById('campoNombre');
    this.estado = 'nombre';
    this.cargarAlEmpezar = !!cargar;
    Entrada.soltarTodo();
    campo.value = NOMBRES_NIETO[Math.floor(Math.random() * NOMBRES_NIETO.length)];
    f.hidden = false;
    Sonido.sonar('boton');
    try { campo.focus({ preventScroll: true }); campo.select(); } catch (e) { /* nada */ }
  },
  cerrarNombre() {
    const f = document.getElementById('nombre'), campo = document.getElementById('campoNombre');
    campo.blur();
    f.hidden = true;
    if (this.estado === 'nombre') this.volverAlTitulo();
    window.scrollTo(0, 0);
  },
  volverAlTitulo() {
    this.estado = 'titulo';
    this.partidas = Juego.leerPartidas();
    UI.panel = null; UI.pila = [];
    Entrada.soltarTodo();
  },
  // Solo letras (con tildes y eñe), espacios y guiones: lo que sabe escribir la fuente del juego.
  limpiarNombre(t) {
    const n = String(t || '').replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ \-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim();
    return n ? n[0].toUpperCase() + n.slice(1) : '';
  },
  pantallaCompleta() {
    const d = document;
    if (d.fullscreenElement) { d.exitFullscreen().catch(() => {}); return; }
    const el = d.documentElement;
    if (!el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* nada */ }
    }).catch(() => {});
  },

  // ---------------------------------------------------------------- bucle
  bucle(ms) {
    requestAnimationFrame(m => this.bucle(m));
    const dt = Math.min(0.05, Math.max(0, (ms - this.ultimo) / 1000));
    this.ultimo = ms;
    // la música y el ambiente (el mar, el viento, la Bruma) siguen también en la portada
    Musica.actualizar(dt);
    Sonido.actualizar();
    const ctx = this.ctx, W = this.W, H = this.H;
    if (this.estado === 'titulo' || this.estado === 'nombre') {
      this.tituloT += dt;
      if (this.estado === 'titulo') this.dibujarTitulo(ctx, this.tituloT);
      else this.dibujarNombre(ctx, this.tituloT);
      if (this.vertical) this.dibujarGirar(ctx);
      return;
    }
    if (this.estado !== 'juego') return;
    const ord = Entrada.ordenes(), foto = UI.panel === 'foto';
    // en una escena, el juego espera: solo se mueven los personajes de la escena, el mar y la nieve
    if (Escena.activa) { if (!this.vertical) Escena.actualizar(dt); }
    else if (!UI.panel && !this.vertical) Juego.actualizar(dt, ord);
    // en el modo foto la partida espera, pero el mar, la nieve y el faro siguen moviéndose
    else if (foto) { Juego.tiempo += dt; Mundo.actualizar(dt); }
    UI.actualizar(dt);
    Logros.actualizar(dt);
    if ((this.tRevisar -= dt) <= 0) { this.tRevisar = 1; Logros.revisar(); }
    if (Juego.saltoCamara) { Juego.saltoCamara = false; this.encuadrar = true; }
    const J = Juego.J, foco = Escena.activa ? Escena.foco() : J, [pu, pv] = proy(foco.x, foco.y);
    let tx = pu + OX - W / 2, ty = pv - H * 0.56;
    // cerca del faro, la cámara sube un poco para que se vea el farol
    const F = Mundo.faro;
    if (F) {
      const [fu, fv] = proy(F.x, F.y), lv = fv - F.z - 34;
      const w = 1 - suave(150, 280, Math.abs(pu - fu) + Math.max(0, pv - fv - 60));
      if (w > 0 && lv < ty) ty = Math.max(ty - (ty - lv) * w, pv - H * 0.8);
    }
    // en la gruta del barco fantasma, la cámara sube para que se vea el barco (y el Capitán cuando salta a la arena)
    const A = Mundo.mapa && Mundo.mapa.arena;
    if (A) {
      const [, bv] = proy(A.barco.x, A.barco.y), lv = bv - A.barco.alto - 6;
      const w = 1 - suave(A.r * 0.9, A.r * 1.6, Math.hypot(J.x - A.x, J.y - A.y));
      if (w > 0 && lv < ty) ty = Math.max(ty - (ty - lv) * w, pv - H * 0.72);
    }
    tx = MW > W ? Math.max(0, Math.min(MW - W, tx)) : (MW - W) / 2;
    ty = MH > H ? Math.max(0, Math.min(MH - H, ty)) : (MH - H) / 2;
    if (this.encuadrar) { this.camX = tx; this.camY = ty; this.encuadrar = false; }
    this.camX += (tx - this.camX) * Math.min(1, dt * 9);
    this.camY += (ty - this.camY) * Math.min(1, dt * 9);
    const tb = Juego.temblor, sx = tb ? Math.round(azarEntre(-tb, tb)) : 0, sy = tb ? Math.round(azarEntre(-tb, tb)) : 0;
    Dibujo.mundo(ctx, W, H, this.camX + sx, this.camY + sy);
    Mundo.dibujarBruma(ctx, Dibujo.cx, Dibujo.cy, W, H, Juego.tiempo);
    const [jx, jy] = Dibujo.scr(foco.x, foco.y);
    ctx.drawImage(this.vineta, Math.round(jx - W / 2), Math.round(jy - 14 - H / 2));
    this.rellenarVineta(ctx, Math.round(jx - W / 2), Math.round(jy - 14 - H / 2));
    if (Escena.activa) { Escena.dibujar(ctx); if (this.vertical) this.dibujarGirar(ctx); return; }
    if (foto) { UI.dibujarFoto(ctx); if (this.vertical) this.dibujarGirar(ctx); return; }
    Dibujo.etiquetas(ctx);
    UI.dibujar(ctx);
    if (Juego.viaje) this.dibujarFundido(ctx, Juego.viaje);
    if (UI.panel === 'bolsa') UI.dibujarBolsa(ctx);
    else if (UI.panel === 'pausa') UI.dibujarPausa(ctx);
    else if (UI.panel === 'atributos') UI.dibujarAtributos(ctx);
    else if (UI.panel === 'habilidades') UI.dibujarHabilidades(ctx);
    else UI.dibujarPaneles(ctx);
    if (this.vertical) this.dibujarGirar(ctx);
  },
  // Al cambiar de mapa: fundido a negro y vuelta (con un letrero si hay que generar el mapa nuevo).
  dibujarFundido(ctx, v) {
    const W = this.W, H = this.H, a = v.t < 0.35 ? v.t / 0.35 : Math.max(0, 1 - (v.t - 0.35) / 0.45);
    ctx.fillStyle = `rgba(8,6,14,${Math.min(1, a)})`;
    ctx.fillRect(0, 0, W, H);
    if (v.preparando && !v.hecho) {
      const nombre = { costa: 'la Costa', calanieve: 'Calanieve', cuevas: 'las cuevas marinas' }[v.destino] || 'el camino';
      Fuente.dibujar(ctx, 'Preparando ' + nombre + '...', W / 2, Math.round(H / 2) - 4, '#9aa6b6', null, 1, 'c');
    }
  },
  // Si la viñeta se desplaza, se oscurece también la franja que queda al descubierto.
  rellenarVineta(ctx, x, y) {
    const W = this.W, H = this.H;
    ctx.fillStyle = 'rgba(10,6,20,0.55)';
    if (x > 0) ctx.fillRect(0, 0, x, H);
    if (x < 0) ctx.fillRect(W + x, 0, -x, H);
    if (y > 0) ctx.fillRect(0, 0, W, y);
    if (y < 0) ctx.fillRect(0, H + y, W, -y);
  },

  // ---------------------------------------------------------------- pantallas
  dibujarCarga() {
    const ctx = this.ctx, W = this.W, H = this.H;
    ctx.fillStyle = '#0c0a12';
    ctx.fillRect(0, 0, W, H);
    Fuente.dibujar(ctx, 'Calanieve', W / 2, Math.round(H * 0.4), '#e8c050', '#2a1606', 3, 'c');
    Fuente.dibujar(ctx, 'Preparando Calanieve...', W / 2, Math.round(H * 0.4) + 34, '#9aa6b6', null, 1, 'c');
  },
  // La portada: el título y las tres partidas.
  dibujarTitulo(ctx, t) {
    const W = this.W, H = this.H, M = Portada.medidas(W, H), tx = Math.min(M.tx, W - 118);
    Portada.dibujar(ctx, W, H, t);
    const y0 = Math.round(H * 0.07);
    Fuente.dibujar(ctx, 'Calanieve', tx, y0, '#e8c050', '#2a1606', 4, 'c');
    Fuente.dibujar(ctx, 'El último faro', tx, y0 + 36, '#f2ece0', '#1a0e0a', 2, 'c');
    Fuente.dibujar(ctx, 'Prototipo · fase 2', tx, y0 + 57, '#9aa6b6', '#100c14', 1, 'c');
    this.zonasTitulo = [];
    const cw = Math.min(228, W - tx - 6 + 114), ch = 30, gap = 5, x = Math.round(tx - cw / 2), yb = Math.max(y0 + 72, Math.round(H * 0.4));
    const ahora = Juego.tiempoReal(), nombres = { calanieve: 'Calanieve', costa: 'La Costa', cuevas: 'Las cuevas marinas' };
    this.partidas.forEach((g, i) => {
      const h = i + 1, y = yb + i * (ch + gap), lleno = !!g;
      caja(ctx, x, y, cw, ch, lleno ? 'rgba(26,36,24,0.92)' : 'rgba(20,16,30,0.88)', lleno ? '#7aa860' : '#6a5a80');
      caja(ctx, x + 4, y + 7, 16, 16, '#2a2238', '#c8a050');
      Fuente.dibujar(ctx, String(h), x + 12, y + 12, '#ffd75e', null, 1, 'c');
      if (lleno) {
        const quien = (g.nombre || 'Sin nombre') + ' · nivel ' + g.nivel;
        Fuente.dibujar(ctx, quien, x + 26, y + 6, '#ffe9a0');
        Fuente.dibujar(ctx, nombres[g.mapa] || 'Calanieve', x + 26, y + 17, '#a8c898');
        const seguro = this.borrando === h && this.tBorrar > ahora;
        const r = { x: x + cw - 62, y: y + 8, w: 56 };
        caja(ctx, r.x, r.y, r.w, 14, seguro ? '#5a1a1a' : '#3a1a1a', '#c05050');
        Fuente.dibujar(ctx, seguro ? '¿Seguro?' : 'Borrar', r.x + 28, r.y + 4, '#ffd0d0', null, 1, 'c');
        this.zonasTitulo.push({ tipo: 'borrar', hueco: h, x: r.x - 3, y: y + 2, w: r.w + 6, h: ch - 4 });
      } else {
        Fuente.dibujar(ctx, 'Partida vacía', x + 26, y + 6, '#b8a8c8');
        Fuente.dibujar(ctx, UI.tactil ? 'Toca para empezar una nueva' : 'Haz clic para empezar una nueva', x + 26, y + 17, '#7aff8a');
      }
      this.zonasTitulo.push({ tipo: 'hueco', hueco: h, x, y, w: cw, h: ch });
    });
    const zurdo = Opciones.v.zurdo, ayuda = UI.tactil
      ? [`Joystick a la ${zurdo ? 'derecha' : 'izquierda'}: moverse`, `Botones a la ${zurdo ? 'izquierda' : 'derecha'}: hablar, atacar, habilidades y esquivar`]
      : ['1 2 3: elegir partida · WASD o flechas: moverse · J o espacio: atacar · E: hablar', '1 2 3 4: habilidades · K: esquivar · Q y R: pociones · B: bolsa · M: mapa · P: pausa'];
    ayuda.forEach((l, i) => Fuente.dibujar(ctx, l, W / 2, H - 25 + i * 11, '#c8bca8', '#100c14', 1, 'c'));
  },
  tocarTitulo(x, y) {
    if (this.vertical) return;
    const z = this.zonasTitulo.find(r => r.tipo === 'borrar' && dentro(x, y, r)) || this.zonasTitulo.find(r => dentro(x, y, r));
    if (!z) return;
    if (z.tipo === 'borrar') { this.borrarPartida(z.hueco); return; }
    this.elegirHueco(z.hueco, true);
  },
  // Borrar pide dos toques.
  borrarPartida(h) {
    const ahora = Juego.tiempoReal();
    if (this.borrando === h && this.tBorrar > ahora) {
      Juego.borrarGuardado(h);
      this.partidas = Juego.leerPartidas();
      this.borrando = 0;
      Sonido.sonar('vacio');
    } else { this.borrando = h; this.tBorrar = ahora + 3; Sonido.sonar('boton'); }
  },
  // Elegir una partida: la guardada sigue donde la dejaste; en una vacía, antes se escribe el nombre.
  elegirHueco(h, tocando) {
    const g = this.partidas[h - 1];
    Juego.hueco = h;
    this.borrando = 0;
    this.elegir(!!g, tocando);
  },
  // Con el teclado: Intro sigue la última partida jugada (o empieza en el primer hueco libre).
  elegirUltima() {
    let h = 0, fecha = -1;
    this.partidas.forEach((g, i) => { if (g && (g.fecha || 0) > fecha) { fecha = g.fecha || 0; h = i + 1; } });
    if (!h) h = this.partidas.findIndex(g => !g) + 1 || 1;
    this.elegirHueco(h, false);
  },
  // Mientras se escribe el nombre: el héroe y Chispa en grande, debajo de la ficha.
  dibujarNombre(ctx, t) {
    const W = this.W, H = this.H, SP = Juego.SP;
    Portada.dibujar(ctx, W, H, t);
    ctx.fillStyle = 'rgba(8,5,16,0.55)';
    ctx.fillRect(0, 0, W, H);
    const heroe = SP.frente.quieto[Math.floor(t * 1.5) % 2].n, perro = SP.chispa.sentada.v, e = H >= 250 ? 3 : 2;
    const suelo = H - 16, hx = Math.round(W / 2 - heroe.width * e / 2) - 10;
    ctx.drawImage(sombra(12), Math.round(W / 2 - 23), suelo - 6);
    ctx.drawImage(heroe, hx, suelo - heroe.height * e, heroe.width * e, heroe.height * e);
    ctx.drawImage(perro, hx + heroe.width * e + 2, suelo - perro.height * e, perro.width * e, perro.height * e);
  },
  dibujarGirar(ctx) {
    const W = this.W, H = this.H, t = performance.now() / 1000;
    ctx.fillStyle = '#0c0a12';
    ctx.fillRect(0, 0, W, H);
    const tumbado = Math.floor(t / 1.2) % 2 === 1, pw = tumbado ? 46 : 28, ph = tumbado ? 28 : 46;
    const x = Math.round(W / 2 - pw / 2), y = Math.round(H * 0.34 - ph / 2);
    caja(ctx, x, y, pw, ph, '#1e1628', '#e8c050');
    caja(ctx, x + 3, y + 3, pw - 6, ph - 6, '#2f6d8c', '#2f6d8c');
    const yt = Math.round(H * 0.34) + 40;
    Fuente.dibujar(ctx, 'Gira el móvil', W / 2, yt, '#ffd75e', '#100c14', 2, 'c');
    Fuente.envolver('Calanieve se juega en horizontal', W - 24).forEach((l, i) => Fuente.dibujar(ctx, l, W / 2, yt + 24 + i * 10, '#f2ece0', null, 1, 'c'));
  },
};

window.CALANIEVE = { Juego, Mundo, UI, Entrada, Principal, Dibujo, Sonido, Musica, Opciones };
Principal.iniciar();
