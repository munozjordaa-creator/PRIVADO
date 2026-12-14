'use strict';
/* Las opciones (capítulo 11): el tamaño y el sitio de los botones, el modo para zurdos, la letra grande, los colores
   para daltónicos, la vibración, la flecha de la misión, el ataque automático, la música y los efectos de sonido
   (cada uno con su volumen) y los créditos. Se guardan aparte de las
   partidas, así que valen para las tres. Aquí están también el menú de pausa, la pantalla para mover los botones y
   el modo foto. Se suma a la interfaz (UI) de interfaz.js. */

const CLAVE_OPCIONES = 'calanieve-opciones-v1';
// El tamaño de los botones de lucha.
const TAM_BOTONES = [0.85, 1, 1.2], NOMBRE_TAM = ['pequeños', 'normales', 'grandes'];
// Los niveles de volumen de la música y de los efectos.
const NOMBRE_MUSICA = ['no', 'baja', 'media', 'alta'], NOMBRE_EFECTOS = ['no', 'bajos', 'medios', 'altos'];
// Los colores de las rarezas: los de siempre y, para daltónicos, los de la paleta de Okabe e Ito (un poco más claros,
// para que se lean sobre el fondo oscuro). Con estos, cada hueco del inventario lleva además la inicial de su rareza.
const COLORES_RAREZA = {
  normal: { comun: '#c8c8c8', magico: '#5f9bff', raro: '#ecdf45', epico: '#b070f8', conjunto: '#3ed86a', legendario: '#ff8a1f' },
  daltonico: { comun: '#d8d8d8', magico: '#56b4e9', raro: '#f0e442', epico: '#e08cc4', conjunto: '#2cc59a', legendario: '#e69f00' },
};
// Lo que mejora y lo que empeora al cambiar de equipo: verde y rojo; para daltónicos, azul y naranja.
let COLOR_MEJOR = '#7aff8a', COLOR_PEOR = '#ff7a7a';

const Opciones = {
  v: null,
  iniciales() {
    return { musica: 2, efectos: 3, vibracion: true, flecha: true, autoataque: false, letra: false, daltonico: false, zurdo: false, botones: 1, sitios: {} };
  },
  cargar() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(CLAVE_OPCIONES)); } catch (e) { g = null; }
    this.v = Object.assign(this.iniciales(), g && typeof g === 'object' ? g : {});
    if (!this.v.sitios || typeof this.v.sitios !== 'object') this.v.sitios = {};
    if (!TAM_BOTONES[this.v.botones]) this.v.botones = 1;
    // antes había un solo «Sonido: sí o no»; quien lo tenía quitado, sigue sin música ni efectos
    if (g && g.sonido === false && g.efectos === undefined) { this.v.musica = 0; this.v.efectos = 0; }
    delete this.v.sonido;
    if (!NOMBRE_MUSICA[this.v.musica]) this.v.musica = 2;
    if (!NOMBRE_EFECTOS[this.v.efectos]) this.v.efectos = 3;
    this.aplicar();
  },
  guardar() { try { localStorage.setItem(CLAVE_OPCIONES, JSON.stringify(this.v)); } catch (e) { /* sin almacenamiento: valen hasta cerrar */ } },
  aplicar() {
    const c = COLORES_RAREZA[this.v.daltonico ? 'daltonico' : 'normal'];
    for (const k in c) if (RAREZAS[k]) RAREZAS[k].color = c[k];
    COLOR_MEJOR = this.v.daltonico ? '#56b4e9' : '#7aff8a';
    COLOR_PEOR = this.v.daltonico ? '#e69f00' : '#ff7a7a';
    if (Sonido.nivel !== this.v.efectos) Sonido.ponerNivel(this.v.efectos);
    if (typeof Musica !== 'undefined' && Musica.nivel !== this.v.musica) Musica.ponerNivel(this.v.musica);
  },
  cambiar(k, valor) {
    this.v[k] = valor;
    this.guardar();
    this.aplicar();
    if (k === 'zurdo' || k === 'botones') UI.disponer(UI.W, UI.H);
  },
  // Lee una opción aunque aún no se hayan cargado (al arrancar).
  de(k) { return (this.v || this.iniciales())[k]; },
  puedeVibrar() { return UI.tactil && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'; },
  // Vibración suave: con los golpes fuertes, los ataques de los jefes y los legendarios.
  vibrar(patron) {
    if (!this.v || !this.v.vibracion || !this.puedeVibrar()) return;
    try { navigator.vibrate(patron); } catch (e) { /* nada */ }
  },
};

// Lo que explica cada opción al tocarla.
const AYUDA_OPCIONES = {
  musica: 'La música de cada sitio, que sube cuando empieza una pelea.',
  efectos: 'Los golpes, el mar, el viento, los ladridos de Chispa y las voces de los vecinos.',
  vibracion: 'Un temblor suave con los golpes fuertes, los ataques de los jefes y los legendarios.',
  flecha: 'La flecha que señala adónde ir y las exclamaciones sobre los vecinos.',
  autoataque: 'Atacas sin pulsar nada al enemigo más cercano: se puede jugar con una mano.',
  letra: 'Las charlas y los avisos, con la letra el doble de grande.',
  daltonico: 'Las rarezas en colores que se distinguen mejor, con su inicial en cada hueco.',
  zurdo: 'El joystick a la derecha y los botones de lucha a la izquierda.',
  botones: 'El tamaño de los botones de lucha: pequeños, normales o grandes.',
  mover: 'Arrastra cada botón adonde te venga mejor.',
  creditos: 'Quién hizo cada tema de la música y con qué licencia.',
};

Object.assign(UI, {
  ayudaOpcion: null, arrastrando: null, base: {}, tFoto: 0,

  // ---------------------------------------------------------------- menú de pausa
  dibujarPausa(ctx) {
    const W = this.W, H = this.H, z = this.zonas;
    ctx.fillStyle = 'rgba(6,4,10,0.65)';
    ctx.fillRect(0, 0, W, H);
    const op = [['seguir', 'Seguir jugando', 'si'], ['opciones', 'Opciones'], ['misiones', 'Misiones'], ['mapa', 'Mapa de la zona'],
      ['logros', 'Logros'], ['foto', 'Modo foto']];
    if (document.fullscreenEnabled) op.push(['completa', document.fullscreenElement ? 'Quitar pantalla completa' : 'Pantalla completa']);
    op.push(['portada', 'Salir a la portada', 'no']);
    const bw = Math.min(160, Math.floor((W - 44) / 2)), bh = 22, gap = 6, filas = Math.ceil(op.length / 2);
    const pw = bw * 2 + gap + 24, ph = 28 + filas * (bh + gap) + 18, px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Pausa', W / 2, py + 9, '#ffd75e', '#100c14', 1, 'c');
    z.opciones = [];
    op.forEach(([id, texto, tipo], i) => {
      const x = px + 12 + (i % 2) * (bw + gap), y = py + 25 + Math.floor(i / 2) * (bh + gap);
      const r = this.boton(ctx, x, y, bw, texto, tipo || 'neutro', bh);
      r.id = id;
      z.opciones.push(r);
    });
    Fuente.dibujar(ctx, `Partida ${Juego.hueco} · se guarda sola en este navegador`, W / 2, py + ph - 13, '#8a8098', null, 1, 'c');
  },
  tocarPausa(x, y) {
    const r = (this.zonas.opciones || []).find(o => dentro(x, y, o));
    if (!r) return;
    switch (r.id) {
      case 'seguir': this.cerrar(); break;
      case 'opciones': this.ayudaOpcion = null; this.abrir('opciones', 'pausa'); break;
      case 'misiones': this.abrir('diario', 'pausa'); break;
      case 'mapa': this.abrir('mapa', 'pausa'); break;
      case 'logros': this.abrir('logros', 'pausa'); break;
      case 'foto': this.abrir('foto'); break;
      case 'completa': Sonido.sonar('boton'); Principal.pidePantalla = true; break;
      case 'portada': Juego.guardar(); Sonido.sonar('boton'); Principal.volverAlTitulo(); break;
    }
  },

  // ---------------------------------------------------------------- opciones
  filasOpciones() {
    const O = Opciones.v, si = b => (b ? 'sí' : 'no');
    return [
      ['musica', 'Música', NOMBRE_MUSICA[O.musica]],
      ['efectos', 'Efectos de sonido', NOMBRE_EFECTOS[O.efectos]],
      ['vibracion', 'Vibración', Opciones.puedeVibrar() ? si(O.vibracion) : 'no hay'],
      ['flecha', 'Flecha y exclamaciones', si(O.flecha)],
      ['autoataque', 'Ataque automático', si(O.autoataque)],
      ['letra', 'Letra grande', si(O.letra)],
      ['daltonico', 'Colores para daltónicos', si(O.daltonico)],
      ['zurdo', 'Modo para zurdos', si(O.zurdo)],
      ['botones', 'Botones', NOMBRE_TAM[O.botones]],
      ['mover', 'Mover los botones', ''],
      ['creditos', 'Créditos', ''],
    ];
  },
  dibujarOpciones(ctx) {
    const W = this.W, H = this.H, z = this.zonas, filas = this.filasOpciones();
    ctx.fillStyle = 'rgba(6,4,10,0.65)';
    ctx.fillRect(0, 0, W, H);
    const bw = Math.min(196, Math.floor((W - 44) / 2)), bh = 22, gap = 5, nf = Math.ceil(filas.length / 2);
    const pw = bw * 2 + gap + 20, ph = 24 + nf * (bh + gap) + 28, px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Opciones', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    z.opciones = [];
    filas.forEach(([id, txt, val], i) => {
      const x = px + 10 + (i % 2) * (bw + gap), y = py + 22 + Math.floor(i / 2) * (bh + gap);
      const si = val === 'sí', no_hay = val === 'no hay', elegida = this.ayudaOpcion === id;
      caja(ctx, x, y, bw, bh, si ? '#2a3a26' : '#2a2238', elegida ? '#ffffff' : si ? '#9ad07a' : no_hay ? '#3a3048' : '#6a5a80');
      Fuente.dibujar(ctx, txt, x + 6, y + 8, no_hay ? '#5a5068' : '#f2ece0');
      Fuente.dibujar(ctx, val || '>', x + bw - 6, y + 8, si ? '#d0ffd0' : no_hay ? '#5a5068' : '#ffd75e', null, 1, 'd');
      z.opciones.push({ id, x, y: y - 2, w: bw, h: bh + 4 });
    });
    let ayuda = 'Toca una opción para cambiarla. Valen para las tres partidas.';
    if (this.ayudaOpcion) ayuda = this.ayudaOpcion === 'vibracion' && !Opciones.puedeVibrar() ? 'Este aparato no puede vibrar.' : AYUDA_OPCIONES[this.ayudaOpcion];
    Fuente.envolver(ayuda, pw - 16).slice(0, 2).forEach((l, i) => Fuente.dibujar(ctx, l, px + 8, py + ph - 24 + i * 10, '#b8a8c8'));
  },
  tocarOpciones(x, y) {
    const z = this.zonas, O = Opciones.v;
    if (dentro(x, y, z.cerrar)) { this.atras(); return; }
    const r = (z.opciones || []).find(o => dentro(x, y, o));
    if (!r) return;
    this.ayudaOpcion = r.id;
    if (r.id === 'mover') { this.abrir('botones', 'opciones'); return; }
    if (r.id === 'creditos') { this.abrir('creditos', 'opciones'); Sonido.sonar('boton'); return; }
    if (r.id === 'musica' || r.id === 'efectos') {
      Opciones.cambiar(r.id, (O[r.id] + 1) % NOMBRE_MUSICA.length);
      Sonido.sonar('boton');
      return;
    }
    if (r.id === 'vibracion') {
      if (!Opciones.puedeVibrar()) { Sonido.sonar('vacio'); return; }
      Opciones.cambiar('vibracion', !O.vibracion);
      Opciones.vibrar(40);
    } else if (r.id === 'botones') Opciones.cambiar('botones', (O.botones + 1) % TAM_BOTONES.length);
    else Opciones.cambiar(r.id, !O[r.id]);
    Sonido.sonar('boton');
  },

  // ---------------------------------------------------------------- mover los botones
  // Cada botón guarda cuánto se ha movido desde su sitio de siempre (así se adapta a pantallas de otro tamaño).
  iconoBoton(b) {
    const J = Juego.J, SP = Juego.SP;
    if (b.id === 'atacar') return Juego.iconoObjeto(J.arma);
    if (b.id === 'esquivar') return SP.habilidades.esquiva;
    if (b.id === 'pocion') return SP.habilidades.pocion;
    if (b.id === 'pocionLuz') return SP.habilidades.pocionLuz;
    const id = J.barra[b.hab];
    return id ? SP.habilidades[HABILIDADES[id].icono] : null;
  },
  dibujarEditarBotones(ctx) {
    const W = this.W, H = this.H, z = this.zonas, t = Juego.tiempoReal(), zurdo = Opciones.v.zurdo;
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    // la mitad del joystick, con una raya de puntos en medio
    ctx.fillStyle = 'rgba(200,184,138,0.35)';
    for (let y = 40; y < H; y += 6) ctx.fillRect(Math.round(W / 2), y, 1, 3);
    const jx = zurdo ? Math.round(W * 0.75) : Math.round(W * 0.25);
    Fuente.envolver('El joystick sale donde toques de este lado', Math.round(W / 2) - 40)
      .forEach((l, i) => Fuente.dibujar(ctx, l, jx, Math.round(H * 0.42) + i * 10, '#8a8098', null, 1, 'c'));
    for (const b of Object.values(this.b)) {
      const sel = this.arrastrando && this.arrastrando.id === b.id, ic = this.iconoBoton(b);
      ctx.drawImage(circulo(b.r, sel ? '#4a3a5aee' : '#1e1628ee', sel ? '#ffffff' : Math.floor(t * 2) % 2 ? '#ffd75e' : '#c8a050', 2), b.x - b.r, b.y - b.r);
      if (ic) ctx.drawImage(ic, Math.round(b.x - ic.width / 2), Math.round(b.y - ic.height / 2));
      else Fuente.dibujar(ctx, '+', b.x, b.y - 3, '#6a6078', null, 1, 'c');
    }
    const texto = this.tactil ? 'Arrastra los botones adonde te vengan mejor' : 'Arrastra los botones con el ratón', w = Math.max(Fuente.ancho(texto) + 16, 236);
    const x = Math.round(W / 2 - w / 2), y = 4;
    caja(ctx, x, y, w, 40, 'rgba(18,13,26,0.95)', '#8a6a32');
    Fuente.dibujar(ctx, texto, W / 2, y + 6, '#ffd75e', null, 1, 'c');
    z.listo = this.boton(ctx, x + 8, y + 18, Math.floor(w / 2) - 12, 'Listo', 'si', 16);
    z.reiniciar = this.boton(ctx, x + Math.floor(w / 2) + 4, y + 18, Math.floor(w / 2) - 12, 'Como al principio', 'neutro', 16);
  },
  editarAbajo(id, x, y) {
    const z = this.zonas;
    if (dentro(x, y, z.listo)) { Opciones.guardar(); this.atras(); return; }
    if (dentro(x, y, z.reiniciar)) { Opciones.v.sitios = {}; Opciones.guardar(); this.disponer(this.W, this.H); Sonido.sonar('boton'); return; }
    let mejor = null, md = Infinity;
    for (const b of Object.values(this.b)) {
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= b.r + 8 && d < md) { md = d; mejor = b; }
    }
    if (mejor) { this.arrastrando = { id: mejor.id, puntero: id, dx: x - mejor.x, dy: y - mejor.y }; Sonido.sonar('boton'); }
  },
  editarMover(id, x, y) {
    const a = this.arrastrando;
    if (!a || a.puntero !== id) return;
    const b = this.b[a.id], base = this.base[a.id];
    b.x = Math.round(Math.max(b.r + 2, Math.min(this.W - b.r - 2, x - a.dx)));
    b.y = Math.round(Math.max(48 + b.r, Math.min(this.H - b.r - 2, y - a.dy)));
    const dx = b.x - base.x;
    Opciones.v.sitios[a.id] = [Opciones.v.zurdo ? -dx : dx, b.y - base.y];
  },
  editarArriba(id) {
    if (!this.arrastrando || this.arrastrando.puntero !== id) return;
    this.arrastrando = null;
    Opciones.guardar();
  },

  // ---------------------------------------------------------------- modo foto
  // Sin interfaz: el mundo sigue vivo (el mar, la nieve, el faro) y la partida espera. Un toque y vuelve todo.
  dibujarFoto(ctx) {
    const t = Juego.tiempoReal() - this.tFoto;
    if (t > 3) return;
    const texto = this.tactil ? 'Modo foto · toca para volver' : 'Modo foto · haz clic o pulsa Esc para volver', w = Fuente.ancho(texto) + 12;
    ctx.globalAlpha = Math.min(1, (3 - t) * 2);
    caja(ctx, Math.round(this.W / 2 - w / 2), this.H - 22, w, 15, 'rgba(10,8,14,0.8)', '#8a6a32');
    Fuente.dibujar(ctx, texto, this.W / 2, this.H - 18, '#f2ece0', null, 1, 'c');
    ctx.globalAlpha = 1;
  },
});
