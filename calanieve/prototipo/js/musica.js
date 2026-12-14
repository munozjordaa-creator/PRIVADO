'use strict';
/* La música (capítulo 18). Son temas ya hechos y libres de derechos, de opengameart.org, con licencia CC BY: se pueden
   usar en un juego que se vende si se cita a su autor. Cada uno está en los créditos (y en musica/CREDITOS.txt) con
   su autor y su licencia. Cada zona tiene su melodía tranquila y, al empezar una pelea, pasa a su tema con tambores;
   el Capitán Ahogado tiene el suyo. Los temas suenan mientras se descargan (con <audio>, sin llenar la memoria del
   móvil) y pasan por el mezclador de Sonido, que los funde sin cortes. Aquí está también el panel de créditos. */

const TEMAS = {
  calanieve: { archivo: 'musica/calanieve.mp3', titulo: 'Farewell to Nova Scotia', autor: 'Syntheway', licencia: 'CC BY 3.0',
    donde: 'Calanieve y la portada', pagina: 'opengameart.org/content/farewell-to-nova-scotia-feat-akkordica-virtual-anglo-german-concertina-vst-by-syntheway' },
  costa: { archivo: 'musica/costa.mp3', titulo: 'Peasant Kingdom', autor: 'Spring Spring', licencia: 'CC BY 3.0',
    donde: 'La Costa y Robledo', pagina: 'opengameart.org/content/peasant-kingdom' },
  costa_pelea: { archivo: 'musica/costa_pelea.mp3', titulo: 'Bagpipes', autor: 'Spring Spring', licencia: 'CC BY 3.0',
    donde: 'Peleas en la Costa', pagina: 'opengameart.org/content/bagpipes' },
  cuevas: { archivo: 'musica/cuevas.mp3', titulo: "Siren's Call", autor: 'leohpaz', licencia: 'CC BY 4.0',
    donde: 'Cuevas marinas', pagina: 'opengameart.org/content/ocean-music-pack' },
  cuevas_pelea: { archivo: 'musica/cuevas_pelea.mp3', titulo: 'The Kraken', autor: 'leohpaz', licencia: 'CC BY 4.0',
    donde: 'Peleas en las cuevas y en el bosque', pagina: 'opengameart.org/content/ocean-music-pack' },
  capitan: { archivo: 'musica/capitan.mp3', titulo: 'Blackmoor Tides', autor: 'Matthew Pablo', web: 'matthewpablo.com', licencia: 'CC BY 3.0',
    donde: 'El Capitán Ahogado', pagina: 'opengameart.org/content/blackmoor-tides-epic-pirate-battle-theme' },
};
// Los sitios sin música propia todavía y el tema que toman prestado: de pelea (el bosque) o tranquilo (Robledo, el
// pueblo del bosque, con la melodía de aldea de la Costa).
const PELEA_PRESTADA = { bosque: 'cuevas_pelea' };
const TEMA_PRESTADO = { robledo: 'costa' };
// El volumen de la música en cada nivel de las opciones: no, baja, media y alta.
const NIVEL_MUSICA = [0, 0.18, 0.33, 0.52];
// Lo que hacen los enemigos cuando hay pelea: despertar, venir a por ti, apuntar o atacar.
const EN_PELEA = new Set(['despertando', 'emergiendo', 'persiguiendo', 'preparando', 'apuntando', 'atacando', 'cargando', 'rugiendo', 'recuperando', 'aturdido']);
// Con estos paneles abiertos (el menú de pausa y lo que cuelga de él), la música baja a la mitad. En las opciones
// no, para que se oiga cómo queda el volumen que eliges.
const MENUS_MUSICA = new Set(['pausa', 'creditos', 'botones', 'diario', 'logros', 'mapa']);

const Musica = {
  canales: [], bus: null, nivel: 2, actual: undefined, posiciones: {}, tPelea: -99, tCalla: 0, pausada: false,

  // Las dos pletinas: mientras una se apaga, la otra entra. Se crean al primer toque, porque el móvil solo deja
  // sonar los <audio> preparados durante un toque del jugador (y el primer tema empieza en ese mismo toque).
  desbloquear() {
    if (typeof Audio === 'undefined') return;
    const ctx = Sonido.ctx;
    if (ctx && !this.bus) {
      try {
        this.bus = ctx.createGain();
        this.bus.gain.value = NIVEL_MUSICA[this.nivel];
        this.bus.connect(Sonido.final || ctx.destination);
      } catch (e) { this.bus = null; }
    }
    const nuevas = this.canales.length < 2;
    while (this.canales.length < 2) {
      const el = new Audio(), c = { el, id: null, g: null, vol: 0, objetivo: 0, vel: 1 };
      el.loop = true;
      el.preload = 'auto';
      if (this.bus) {
        try {
          const s = ctx.createMediaElementSource(el);
          c.g = ctx.createGain();
          c.g.gain.value = 0;
          s.connect(c.g);
          c.g.connect(this.bus);
        } catch (e) { c.g = null; }
      }
      if (!c.g) el.volume = 0;
      try { el.load(); } catch (e) { /* nada */ }
      this.canales.push(c);
    }
    if (nuevas) this.cambiar(this.elegir());
    // si un tema no pudo empezar (el navegador esperaba un toque), se intenta otra vez dentro de este toque
    for (const c of this.canales) if (c.objetivo > 0 && c.el.paused) this.tocar(c);
  },

  // Qué tema toca ahora: la portada y el pueblo, el de cada zona, el de pelea o el del Capitán (o nada).
  elegir() {
    if (this.nivel === 0) return null;
    if (Principal.estado !== 'juego') return 'calanieve';
    if (Juego.tiempoReal() < this.tCalla) return null;
    if (Escena.activa && Escena.activa.G.silencio) return null;
    // las últimas palabras del Capitán se oyen en silencio, hasta que suena la sirena del faro
    const capitan = Juego.enemigos.find(e => e.tipo === 'capitan');
    if (capitan && capitan.estado === 'muriendo' && !capitan.cerrado) return null;
    if (Juego.jefeActivo()) return 'capitan';
    const z = Mundo.id, tema = TEMA_PRESTADO[z] || z;
    // el bosque aún no tiene temas propios: de paseo se oyen las hojas y los pájaros, y en las peleas, los tambores
    // de las cuevas
    if (!TEMAS[tema]) return PELEA_PRESTADA[z] && this.hayPelea() ? PELEA_PRESTADA[z] : null;
    // en los pueblos no hay peleas (aunque llegues de una)
    return TEMAS[tema + '_pelea'] && !Mundo.seguro && this.hayPelea() ? tema + '_pelea' : tema;
  },
  // Hay pelea si acabas de golpear o de recibir un golpe, o si algún enemigo cercano viene a por ti. Dura unos
  // segundos más, para que la música no suba y baje con cada cangrejo.
  hayPelea() {
    const J = Juego.J, ahora = Juego.tiempoReal();
    let si = J.sinCombate < 2;
    if (!si) {
      for (const e of Juego.enemigos) {
        if (e.vida > 0 && EN_PELEA.has(e.estado) && Math.hypot(e.x - J.x, e.y - J.y) < 9) { si = true; break; }
      }
    }
    if (si) this.tPelea = ahora;
    return ahora - this.tPelea < 6;
  },
  // Un rato de silencio (cuando cae un jefe y suena la sirena del faro).
  callar(segundos) { this.tCalla = Juego.tiempoReal() + segundos; },

  cambiar(id) {
    if (id === this.actual) return;
    const antes = this.actual, pelea = id && id.endsWith('_pelea');
    this.actual = id;
    // los tambores entran deprisa; la calma vuelve despacio
    const tEntra = !antes ? 1.2 : pelea ? 0.6 : id === 'capitan' ? 1 : 2.5;
    const tSale = !id ? 2 : pelea ? 1.2 : 2.5;
    let destino = null;
    if (id && this.canales.length) {
      destino = this.canales.find(c => c.id === id) || this.canales.reduce((a, b) => (b.vol < a.vol ? b : a));
    }
    for (const c of this.canales) {
      if (c === destino) continue;
      c.objetivo = 0;
      c.vel = 1 / tSale;
    }
    if (!destino) return;
    if (destino.id !== id) this.cargar(destino, id);
    destino.objetivo = 1;
    destino.vel = 1 / tEntra;
    this.tocar(destino);
  },
  // Pone un tema en una pletina; si ya había sonado, sigue por donde iba.
  cargar(c, id) {
    if (c.id) this.posiciones[c.id] = c.el.currentTime || 0;
    c.id = id;
    c.vol = 0;
    this.aplicarVolumen(c);
    const pos = this.posiciones[id] || 0;
    c.el.src = TEMAS[id].archivo;
    if (pos > 0) c.el.addEventListener('loadedmetadata', () => { try { if (c.id === id) c.el.currentTime = pos; } catch (e) { /* nada */ } }, { once: true });
  },
  tocar(c) {
    if (this.pausada || this.nivel === 0 || !c.id) return;
    try {
      const p = c.el.play();
      if (p && p.catch) p.catch(() => { /* se intentará en el próximo toque */ });
    } catch (e) { /* nada */ }
  },
  aplicarVolumen(c) {
    // fundido de igual potencia: a mitad del cruce, los dos temas suenan con la misma fuerza
    const v = Math.sin(c.vol * Math.PI / 2);
    if (c.g) c.g.gain.setTargetAtTime(v, Sonido.ctx.currentTime, 0.02);
    else c.el.volume = Math.max(0, Math.min(1, v * NIVEL_MUSICA[this.nivel]));
  },

  // Cada fotograma: elige el tema, hace los fundidos y baja la música con el menú de pausa abierto.
  actualizar(dt) {
    if (!this.canales.length) return;
    this.cambiar(this.elegir());
    for (const c of this.canales) {
      if (c.vol === c.objetivo) continue;
      const paso = c.vel * dt;
      c.vol = c.vol < c.objetivo ? Math.min(c.objetivo, c.vol + paso) : Math.max(c.objetivo, c.vol - paso);
      this.aplicarVolumen(c);
      if (c.vol === 0 && c.objetivo === 0 && !c.el.paused) c.el.pause();
    }
    if (this.bus) {
      const menu = Principal.estado === 'juego' && MENUS_MUSICA.has(UI.panel);
      const v = NIVEL_MUSICA[this.nivel] * (menu ? 0.5 : 1);
      if (Math.abs(this.bus.gain.value - v) > 0.002) this.bus.gain.setTargetAtTime(v, Sonido.ctx.currentTime, 0.15);
    }
  },
  ponerNivel(n) {
    this.nivel = n;
    if (n === 0) {
      for (const c of this.canales) { c.objetivo = 0; c.vol = 0; this.aplicarVolumen(c); c.el.pause(); }
      this.actual = undefined;
    }
    if (!this.bus) for (const c of this.canales) this.aplicarVolumen(c);
  },
  // Con el juego en segundo plano, la música se para (y sigue por donde iba al volver).
  pausar() {
    this.pausada = true;
    for (const c of this.canales) if (!c.el.paused) c.el.pause();
  },
  reanudar() {
    this.pausada = false;
    for (const c of this.canales) if (c.objetivo > 0 || c.vol > 0) this.tocar(c);
  },
  // Para las pruebas: qué suena y con qué fuerza.
  estado() {
    return {
      actual: this.actual, nivel: this.nivel, pausada: this.pausada,
      canales: this.canales.map(c => ({ id: c.id, vol: +c.vol.toFixed(2), objetivo: c.objetivo, sonando: !c.el.paused, t: +(c.el.currentTime || 0).toFixed(1) })),
    };
  },
};

// ---------------------------------------------------------------- créditos
Object.assign(UI, {
  dibujarCreditos(ctx) {
    const W = this.W, H = this.H, z = this.zonas, temas = Object.values(TEMAS);
    ctx.fillStyle = 'rgba(6,4,10,0.65)';
    ctx.fillRect(0, 0, W, H);
    const fh = 12, pw = Math.min(W - 12, 540), ph = 78 + temas.length * fh, px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Créditos', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    Fuente.dibujar(ctx, 'Calanieve: El Último Faro · un juego de Angelmj123', px + 8, py + 21, '#f2ece0');
    Fuente.dibujar(ctx, 'Música libre de derechos, de opengameart.org:', px + 8, py + 35, '#c8a050');
    const col = Math.max(...temas.map(t => Fuente.ancho(t.donde))) + 14;
    temas.forEach((t, i) => {
      const y = py + 48 + i * fh;
      Fuente.dibujar(ctx, t.donde, px + 12, y, '#8a8098');
      const w = Fuente.dibujar(ctx, `"${t.titulo}"`, px + 12 + col, y, '#ffe9a8');
      Fuente.dibujar(ctx, `de ${t.autor}${t.web ? ` (${t.web})` : ''} · ${t.licencia}`, px + 12 + col + w + 6, y, '#b8a8c8');
    });
    const pie = 'Recortados, igualados de volumen y comprimidos para el juego. Los efectos de sonido se crean en el juego.';
    Fuente.envolver(pie, pw - 16).slice(0, 2).forEach((l, i) => Fuente.dibujar(ctx, l, px + 8, py + ph - 25 + i * 10, '#8a8098'));
  },
  tocarCreditos(x, y) { if (dentro(x, y, this.zonas.cerrar)) this.atras(); },
});
