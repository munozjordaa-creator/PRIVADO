'use strict';
/* Los efectos de sonido, sintetizados en el momento (sin archivos): golpes, pinzas, habilidades, el botín de cada
   rareza, los ladridos de Chispa, la sirena del faro y el ambiente de cada sitio (el mar, el viento, las gaviotas,
   las gotas de las cuevas y los susurros de la Bruma fuera de la luz). Los que pasan en un sitio del mundo suenan
   a su lado (izquierda o derecha) y, fuera de la pantalla, más flojos; un legendario se oye siempre. La música, que
   sí son archivos, está en musica.js. */

// El volumen de los efectos en cada nivel de las opciones: no, bajos, medios y altos.
const NIVEL_EFECTOS = [0, 0.45, 0.72, 1];
// Cuánto sube o baja cada efecto, medido uno a uno, para que con la música sonando se oigan todos en su sitio también
// en el altavoz del móvil: los golpes por encima de la música, el botín según su rareza y el yunque del herrero, flojito.
const GANANCIA = {
  tajo: 6.0, golpe: 2.19, critico: 1.62, pinza: 6.0, herido: 4.6, muerte: 1.95, emerger: 6.0, remolino: 4.8,
  rayo: 2.54, gancho: 4.2, enganche: 2.32, esquiva: 4.3, pocion: 0.91, monedas: 2.82, objeto: 3.5, magico: 1.48,
  recoger: 3.8, nivel: 1.8, baliza: 1.55, vacio: 5.6, boton: 5.1, explosion: 1.74, aviso: 3.5, escudo: 4.4,
  virote: 5.9, caer: 1.11, mision: 2.21, latido: 1.91, logro: 2.4, escudoLuz: 1.23, absorber: 4.2, escudoRoto: 2.21,
  ladrido: 3.6, ladridoDoble: 3.6, punto: 4.7, viaje: 1.58, yunque: 2.34, chapoteo: 4.3, gemido: 3.5, agarre: 2.63,
  levantarse: 4.3, lanzar: 6.0, botella: 3.5, cuchillo: 6.0, cofre: 3.2, baul: 4.0, raro: 1.41, epico: 1.35,
  equipar: 4.6, rugido: 3.0, alzar: 5.8, sable: 3.3, embestida: 6.0, marea: 6.0, ola: 1.97, olaAncla: 2.43,
  derrumbe: 2.6, salto: 1.68, invocar: 1.24, choque: 1.66, risa: 6.0, jefeCae: 1.6, sirena: 1.45, brujula: 1.41,
  aprender: 1.84, carga: 6.0, derribo: 1.86, sismo: 1.62, destello: 1.41, fuego: 3.7, apagar: 2.63, cepoPoner: 3.1,
  cepo: 2.6, mina: 1.86, humo: 1.8,
};

const Sonido = {
  ctx: null, final: null, master: null, dest: null, envio: null, ruido: null, marron: null, activo: true, nivel: 3, amb: null, depurar: false, _ultimo: {},
  iniciar() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } else {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        // al final de todo (efectos y música), un limitador suave: si coinciden varios golpes, el sonido no se rompe
        const lim = this.ctx.createDynamicsCompressor();
        lim.threshold.value = -4;
        lim.knee.value = 2;
        lim.ratio.value = 16;
        lim.attack.value = 0.002;
        lim.release.value = 0.15;
        lim.connect(this.ctx.destination);
        this.final = lim;
        this.master = this.ctx.createGain();
        this.master.gain.value = NIVEL_EFECTOS[this.nivel];
        this.master.connect(lim);
        this.dest = this.master;
        // ruido blanco (tres segundos, para que el viento y el mar no se noten repetidos) y ruido grave para las olas
        const sr = this.ctx.sampleRate, n = sr * 3, b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        this.ruido = b;
        const m = this.ctx.createBuffer(1, n, sr), dm = m.getChannelData(0);
        let v = 0;
        for (let i = 0; i < n; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; dm[i] = v * 3.5; }
        this.marron = m;
        this.iniciarEco();
        this.iniciarAmbiente();
      } catch (e) { this.ctx = null; }
    }
    if (this.ctx && typeof Musica !== 'undefined') Musica.desbloquear();
  },
  suspender() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); },
  reanudar() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },
  ponerNivel(n) {
    this.nivel = n;
    this.activo = n > 0;
    if (this.master) this.master.gain.setTargetAtTime(NIVEL_EFECTOS[n], this.ctx.currentTime, 0.05);
  },
  // Un eco que se apaga solo (para la sirena, las gotas de las cuevas y los susurros).
  iniciarEco() {
    const c = this.ctx, e = c.createGain(), d = c.createDelay(1), f = c.createBiquadFilter(), fb = c.createGain(), s = c.createGain();
    d.delayTime.value = 0.32;
    f.type = 'lowpass';
    f.frequency.value = 1900;
    fb.gain.value = 0.42;
    s.gain.value = 0.8;
    e.connect(d); d.connect(f); f.connect(fb); fb.connect(d); f.connect(s); s.connect(this.master);
    this.eco = e;
  },
  // Dónde suena algo del mundo: el paneo (izquierda o derecha) y cuánto se oye (fuera de la pantalla, menos).
  lugar(x, y) {
    if (typeof Dibujo === 'undefined' || !Dibujo.W || typeof Juego === 'undefined' || !Juego.J) return null;
    const [sx, sy] = Dibujo.scr(x, y), W = Dibujo.W, H = Dibujo.H;
    const fuera = Math.max(0, Math.abs(sx - W / 2) - W / 2, Math.abs(sy - H / 2) - H / 2);
    return { pan: Math.max(-1, Math.min(1, (sx - W / 2) / (W / 2))) * 0.6, vol: Math.max(0, 1 - fuera / 140) };
  },
  // Lo que suena después pasa por aquí (con paneo y volumen) hasta que se vuelve a la salida normal.
  salida(vol, pan) {
    const c = this.ctx, g = c.createGain();
    g.gain.value = vol;
    if (pan && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(this.master);
    } else g.connect(this.master);
    return g;
  },
  conectar(g) {
    g.connect(this.dest);
    if (this.envio) g.connect(this.envio);
  },
  tono(f0, f1, dur, tipo = 'square', vol = 0.15, retraso = 0) {
    const c = this.ctx;
    const t = c.currentTime + retraso, o = c.createOscillator(), g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    this.conectar(g);
    o.start(t);
    o.stop(t + dur + 0.03);
  },
  soplo(dur, f0, f1, q = 1, vol = 0.15, retraso = 0, tipo = 'bandpass') {
    const c = this.ctx;
    const t = c.currentTime + retraso, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.ruido;
    s.loop = true;
    f.type = tipo;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    this.conectar(g);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.03);
  },
  // Un «toc» corto de medios: hace que un golpe grave se note también en el altavoz del móvil, que no da graves.
  toc(vol, frec = 1000, retraso = 0) { this.soplo(0.045, frec * 1.5, frec * 0.6, 0.7, vol * 3, retraso); },
  // Una nota larga que entra y sale despacio (la sirena del faro, el rugido del Capitán).
  nota(f0, f1, dur, tipo = 'sine', vol = 0.1, retraso = 0, ataque = 0.15) {
    const c = this.ctx;
    const t = c.currentTime + retraso, o = c.createOscillator(), g = c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + ataque);
    g.gain.setValueAtTime(vol, t + Math.max(ataque, dur - ataque * 1.5));
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    this.conectar(g);
    o.start(t);
    o.stop(t + dur + 0.05);
  },
  // Una campana: parciales que no son armónicos y que se apagan cada uno a su ritmo.
  campana(f, dur, vol, retraso = 0) {
    for (const [k, v, d] of [[1, 1, 1], [2, 0.55, 0.7], [2.76, 0.45, 0.5], [5.4, 0.22, 0.3], [8.93, 0.1, 0.18]]) {
      this.tono(f * k, f * k, dur * d, 'sine', vol * v, retraso);
    }
  },
  // La bocina del faro: una nota grave y ronca que, al final, cae con un gruñido (como las de verdad), con eco.
  bocina(f, dur, vol, retraso = 0) {
    const c = this.ctx, t = c.currentTime + retraso, filtro = c.createBiquadFilter(), g = c.createGain();
    filtro.type = 'lowpass';
    filtro.frequency.value = 720;
    filtro.Q.value = 2.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.3);
    g.gain.setValueAtTime(vol, t + dur - 0.5);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    for (const [k, tipo, v] of [[1, 'sawtooth', 1], [1.005, 'sawtooth', 0.8], [0.5, 'square', 0.45]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.type = tipo;
      og.gain.value = v;
      o.frequency.setValueAtTime(f * k, t);
      o.frequency.setValueAtTime(f * k, t + dur - 0.55);
      o.frequency.linearRampToValueAtTime(f * k * 0.8, t + dur);
      o.connect(og);
      og.connect(filtro);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    filtro.connect(g);
    this.conectar(g);
    g.connect(this.eco);
  },

  // ---------------------------------------------------------------- el ambiente de cada sitio
  // Capas que suenan siempre (el mar, la espuma de las olas, el viento y el rumor de las cuevas), cada una con su
  // fuerza en cada sitio; y, de vez en cuando, una ola que rompe, una racha, gaviotas, gotas o susurros.
  iniciarAmbiente() {
    const c = this.ctx, A = this.amb = { objetivos: {} };
    A.bus = c.createGain();
    A.bus.connect(this.master);
    const capa = (buffer, tipo, frec, q, forma) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), nivel = c.createGain();
      s.buffer = buffer;
      s.loop = true;
      f.type = tipo;
      f.frequency.value = frec;
      f.Q.value = q;
      g.gain.value = forma;
      nivel.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(nivel); nivel.connect(A.bus);
      // al ruido grave se le quitan los graves que no se oyen (solo ocuparían sitio en la mezcla)
      if (buffer === this.marron) {
        const hp = c.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 55;
        s.disconnect(); s.connect(hp); hp.connect(f);
      }
      s.start(0, Math.random() * 2.5);
      return { f, g, nivel };
    };
    A.mar = capa(this.marron, 'lowpass', 650, 0.6, 0.4);
    A.espuma = capa(this.ruido, 'highpass', 2400, 0.6, 0);
    A.viento = capa(this.ruido, 'bandpass', 520, 1.2, 0.4);
    A.rumor = capa(this.marron, 'lowpass', 140, 0.7, 1);
    // la lluvia de la tormenta (solo suena en la escena de la noche de la tormenta)
    A.lluvia = capa(this.ruido, 'highpass', 2600, 0.5, 1);
    // el rumor de las hojas del bosque, que sube con las rachas de viento
    A.hojas = capa(this.ruido, 'bandpass', 3400, 0.7, 0.5);
    // el silbido del viento sube y baja despacio
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 0.045;
    lg.gain.value = 230;
    lfo.connect(lg);
    lg.connect(A.viento.f.frequency);
    lfo.start();
    const t = c.currentTime;
    Object.assign(A, { ola: t + 0.3, racha: t + 2, gaviota: t + 4, gota: t + 1, susurro: t + 3, pajaro: t + 2, fuerza: {} });
  },
  // Cada fotograma: cuánto mar, viento, gaviotas, gotas y Bruma hay donde estás.
  actualizar() {
    const c = this.ctx, A = this.amb;
    if (!c || !A || c.state !== 'running' || !this.activo) return;
    const t = c.currentTime, F = { mar: 0.8, viento: 0.4, rumor: 0, gaviotas: 0.5, gotas: 0, susurro: 0, lluvia: 0, hojas: 0, pajaros: 0 };
    if (typeof Principal !== 'undefined' && Principal.estado === 'juego' && Mundo.mapa && Juego.J) {
      const J = Juego.J;
      // Robledo: el pueblo del bosque, sin mar ni gaviotas; hojas y muchos pájaros
      if (Mundo.seguro && Mundo.mapa.ambiente === 'bosque') Object.assign(F, { mar: 0, viento: 0.35, gaviotas: 0, hojas: 0.75, pajaros: 1 });
      else if (Mundo.seguro) Object.assign(F, { mar: 0.6, viento: 0.7, gaviotas: 0.6 });
      else if (Mundo.mapa.oscuro && Mundo.mapa.ambiente === 'bosque') Object.assign(F, { mar: 0, viento: 0.25, rumor: 0.35, gaviotas: 0, hojas: 0.55, susurro: this.oscuridad(J) });
      else if (Mundo.mapa.oscuro) Object.assign(F, { mar: 0.3, viento: 0.15, rumor: 1, gaviotas: 0, gotas: 1, susurro: this.oscuridad(J) });
      else if (Mundo.mapa.ambiente === 'bosque') {
        // en el bosque no se oye el mar: hojas, pájaros y, en la Bruma del cementerio, susurros
        const b = Mundo.intensidadBruma((J.x - J.y) * 16);
        Object.assign(F, { mar: 0, viento: 0.3 + 0.3 * b, gaviotas: 0, hojas: 1 - 0.4 * b, pajaros: 0.85 * (1 - b), susurro: b });
      } else {
        // en la Costa, la Bruma: cuanto más dentro, más susurros, más viento y menos gaviotas
        const b = Mundo.intensidadBruma((J.x - J.y) * 16);
        Object.assign(F, { mar: 1, viento: 0.45 + 0.35 * b, gaviotas: 0.8 * (1 - b), susurro: b });
      }
    }
    // la noche de la tormenta: lluvia, viento fuerte y mar picado, sin gaviotas
    if (typeof Escena !== 'undefined' && Escena.activa && Escena.activa.G.tormenta) Object.assign(F, { mar: 1, viento: 1, gaviotas: 0, lluvia: 1 });
    A.fuerza = F;
    const pon = (k, capa, v) => {
      if (A.objetivos[k] === v) return;
      A.objetivos[k] = v;
      capa.nivel.gain.setTargetAtTime(v, t, 1.2);
    };
    pon('mar', A.mar, F.mar * 0.085);
    pon('espuma', A.espuma, F.mar * 0.014);
    pon('viento', A.viento, F.viento * 0.115);
    pon('rumor', A.rumor, F.rumor * 0.045);
    pon('lluvia', A.lluvia, F.lluvia * 0.035);
    pon('hojas', A.hojas, F.hojas * 0.022);
    if (t >= A.ola) A.ola = t + this.ola() * (0.75 + Math.random() * 0.35);
    if (t >= A.racha) { this.racha(); A.racha = t + 3 + Math.random() * 6; }
    if (t >= A.gaviota) {
      if (Math.random() < F.gaviotas) this.gaviota(0.02 + Math.random() * 0.025, Math.random() * 1.6 - 0.8);
      A.gaviota = t + 6 + Math.random() * 12;
    }
    if (t >= A.pajaro) {
      if (Math.random() < F.pajaros) this.pajaro(0.012 + Math.random() * 0.02, Math.random() * 1.6 - 0.8);
      A.pajaro = t + 2.5 + Math.random() * 6;
    }
    if (t >= A.gota) {
      if (F.gotas > 0) this.gota(0.04 + Math.random() * 0.06, Math.random() * 1.6 - 0.8);
      A.gota = t + 0.5 + Math.random() * 2.2;
    }
    if (t >= A.susurro) {
      if (F.susurro > 0.15) this.susurro(0.1 + 0.16 * F.susurro, Math.random() * 1.6 - 0.8);
      A.susurro = t + 2.5 + (1 - F.susurro) * 4 + Math.random() * 2.5;
    }
  },
  // En las cuevas, fuera de la luz es lejos de las balizas encendidas y de las luces de las paredes.
  oscuridad(J) {
    let d = 99;
    for (const b of Mundo.balizas) if (b.encendida) d = Math.min(d, Math.hypot(b.x - J.x, b.y - J.y) - 3);
    for (const l of Mundo.luces) d = Math.min(d, Math.hypot(l.x - J.x, l.y - J.y) - (l.r || 20) / 20);
    return suave(2, 8, d);
  },
  // Una ola: el mar crece y se aclara, rompe con espuma y se retira. Devuelve cuánto dura.
  ola() {
    const c = this.ctx, A = this.amb, t = c.currentTime, sube = 1.7 + Math.random() * 1.4, baja = 2.6 + Math.random() * 2;
    const g = A.mar.g.gain, f = A.mar.f.frequency, e = A.espuma.g.gain, pico = 0.75 + Math.random() * 0.25;
    for (const p of [g, f, e]) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }
    g.linearRampToValueAtTime(pico, t + sube);
    g.linearRampToValueAtTime(0.35, t + sube + baja);
    f.linearRampToValueAtTime(1000 + Math.random() * 700, t + sube);
    f.linearRampToValueAtTime(500, t + sube + baja);
    e.linearRampToValueAtTime(0.05, t + sube * 0.7);
    e.linearRampToValueAtTime(pico, t + sube + 0.25);
    e.linearRampToValueAtTime(0, t + sube + baja * 0.75);
    return sube + baja;
  },
  racha() {
    const t = this.ctx.currentTime, sube = 1.5 + Math.random() * 2.5, pico = 0.45 + Math.random() * 0.55, dura = 2 + Math.random() * 3;
    for (const g of [this.amb.viento.g.gain, this.amb.hojas.g.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(pico, t + sube);
      g.linearRampToValueAtTime(0.25 + Math.random() * 0.2, t + sube + dura);
    }
  },
  // Gaviotas a lo lejos: dos a cuatro chillidos que suben y caen.
  gaviota(vol, pan) {
    const c = this.ctx, out = this.salida(vol, pan), n = 2 + Math.floor(Math.random() * 3), base = 1250 + Math.random() * 450;
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + 0.05 + i * (0.27 + Math.random() * 0.12), d = 0.18 + Math.random() * 0.12;
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 0.8, t);
      o.frequency.linearRampToValueAtTime(base * 1.25, t + d * 0.3);
      o.frequency.linearRampToValueAtTime(base * 0.7, t + d);
      f.type = 'bandpass';
      f.frequency.value = 1900;
      f.Q.value = 1.4;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(f); f.connect(g); g.connect(out);
      o.start(t);
      o.stop(t + d + 0.05);
    }
  },
  // Un pájaro del bosque: unos trinos cortos y agudos, cada uno con su subida.
  pajaro(vol, pan) {
    const c = this.ctx, out = this.salida(vol, pan), n = 2 + Math.floor(Math.random() * 5), base = 2600 + Math.random() * 1400;
    const forma = Math.random();
    for (let i = 0; i < n; i++) {
      const t = c.currentTime + 0.05 + i * (0.09 + Math.random() * 0.05), d = 0.05 + Math.random() * 0.04;
      const o = c.createOscillator(), g = c.createGain(), f0 = base * (forma < 0.5 ? 1 - i * 0.04 : 1 + (i % 2) * 0.12);
      o.type = 'sine';
      o.frequency.setValueAtTime(f0 * 0.75, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.15, t + d * 0.6);
      o.frequency.exponentialRampToValueAtTime(f0, t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(out);
      o.start(t);
      o.stop(t + d + 0.03);
    }
  },
  // Una gota en una cueva: un «plic» que sube de tono, con eco.
  gota(vol, pan) {
    const c = this.ctx, t = c.currentTime, f0 = 1300 + Math.random() * 1500, out = this.salida(vol, pan), o = c.createOscillator(), g = c.createGain();
    out.connect(this.eco);
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.6, t + 0.045);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.13);
  },
  // Los susurros de la Bruma: sílabas sin voz (ruido con el color de las vocales), alguna «s» y eco. No se entienden.
  susurro(vol, pan) {
    const c = this.ctx, out = this.salida(vol, pan), n = 3 + Math.floor(Math.random() * 5);
    const VOCALES = [[300, 870, 2240], [530, 1840, 2480], [730, 1090, 2440], [570, 840, 2410], [440, 1020, 2240]];
    out.connect(this.eco);
    let t = c.currentTime + 0.05;
    for (let i = 0; i < n; i++) {
      const d = 0.09 + Math.random() * 0.18, v = VOCALES[Math.floor(Math.random() * VOCALES.length)], cae = 0.82 + Math.random() * 0.12;
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = this.ruido;
      s.loop = true;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + d * 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      v.forEach((fr, k) => {
        const f = c.createBiquadFilter(), fg = c.createGain();
        f.type = 'bandpass';
        f.Q.value = 9 + k * 3;
        f.frequency.setValueAtTime(fr, t);
        f.frequency.linearRampToValueAtTime(fr * cae, t + d);
        fg.gain.value = [6, 4, 2][k];
        s.connect(f); f.connect(fg); fg.connect(g);
      });
      g.connect(out);
      s.start(t, Math.random() * 2.5);
      s.stop(t + d + 0.05);
      if (Math.random() < 0.45) {
        const h = c.createBufferSource(), hf = c.createBiquadFilter(), hg = c.createGain(), dh = 0.05 + Math.random() * 0.07;
        h.buffer = this.ruido;
        hf.type = 'highpass';
        hf.frequency.value = 3800 + Math.random() * 2500;
        hg.gain.setValueAtTime(0.0001, t);
        hg.gain.exponentialRampToValueAtTime(0.35, t + dh * 0.4);
        hg.gain.exponentialRampToValueAtTime(0.0001, t + dh);
        h.connect(hf); hf.connect(hg); hg.connect(out);
        h.start(t, Math.random() * 2.5);
        h.stop(t + dh + 0.03);
      }
      t += d + 0.015 + Math.random() * 0.09;
    }
  },
  // La voz de los vecinos: un murmullo corto de tono distinto para cada uno (como sílabas sin palabras).
  murmullo(tono = 1) {
    if (!this.ctx || !this.activo || this.ctx.state !== 'running') return;
    try {
      const f = (170 + Math.random() * 110) * tono;
      this.tono(f, f * (0.85 + Math.random() * 0.3), 0.055, 'square', 0.022);
      this.tono(f * 2, f * 1.9, 0.04, 'triangle', 0.018);
    } catch (e) { /* nada */ }
  },
  // Suena un efecto. Con x e y (un sitio del mundo), suena a su lado y, fuera de la pantalla, más flojo o nada;
  // un legendario se oye siempre.
  sonar(nombre, x, y) {
    if (!this.ctx || !this.activo || this.ctx.state !== 'running') return;
    const ahora = this.ctx.currentTime;
    if (ahora - (this._ultimo[nombre] || 0) < 0.035) return;
    let sitio = null;
    if (x !== undefined && y !== undefined) {
      sitio = this.lugar(x, y);
      if (sitio && nombre === 'legendario') sitio.vol = 1;
      if (sitio && sitio.vol < 0.03) return;
    }
    this._ultimo[nombre] = ahora;
    const r = 0.9 + Math.random() * 0.2, extra = GANANCIA[nombre] || 1;
    try {
      if (sitio || extra !== 1) this.dest = this.salida((sitio ? sitio.vol : 1) * extra, sitio ? sitio.pan : 0);
      switch (nombre) {
        case 'tajo': this.soplo(0.13, 700 * r, 2600 * r, 1.1, 0.09); break;
        case 'golpe': this.soplo(0.08, 1900 * r, 500, 0.8, 0.22); this.tono(150 * r, 60, 0.11, 'sine', 0.24); this.toc(0.2, 1100 * r); break;
        // el crítico, más marcado que un golpe normal: un estallido, un golpe grave y un «ting» de metal que se queda
        case 'critico':
          this.soplo(0.12, 3000 * r, 500, 0.8, 0.3); this.tono(190 * r, 50, 0.2, 'sine', 0.34); this.toc(0.22, 1300 * r);
          this.tono(95, 40, 0.16, 'square', 0.06); this.campana(1760 * r, 0.45, 0.05, 0.01);
          break;
        case 'pinza': this.soplo(0.025, 3600 * r, 3000, 5, 0.3); this.soplo(0.025, 3900 * r, 3300, 5, 0.26, 0.07); break;
        case 'herido': this.tono(240 * r, 110, 0.18, 'square', 0.09); this.soplo(0.12, 700, 300, 1, 0.14); break;
        case 'muerte': this.tono(760 * r, 170, 0.28, 'triangle', 0.1); this.soplo(0.4, 1300, 300, 0.7, 0.09, 0.05); break;
        case 'emerger': this.soplo(0.32, 260 * r, 1100, 0.7, 0.1); break;
        case 'remolino': this.soplo(0.22, 350, 2400, 1.4, 0.18); this.soplo(0.25, 2400, 500, 1.4, 0.16, 0.2); break;
        case 'rayo':
          this.tono(660, 990, 0.36, 'sawtooth', 0.045); this.tono(1320, 1980, 0.36, 'sine', 0.06);
          this.soplo(0.3, 4000, 7000, 2, 0.04); break;
        case 'gancho':
          this.tono(900 * r, 600, 0.06, 'square', 0.07);
          for (let i = 0; i < 4; i++) this.soplo(0.02, 5200, 4800, 6, 0.08, 0.05 + i * 0.04);
          break;
        case 'enganche': this.tono(520 * r, 380, 0.08, 'square', 0.1); this.soplo(0.06, 2000, 900, 2, 0.12); break;
        // la esquiva: un «fiuuu» de aire que pasa rápido, de grave a agudo, con un silbido
        case 'esquiva':
          this.soplo(0.22, 400 * r, 2400, 1.1, 0.14); this.soplo(0.18, 2600, 700, 1.6, 0.06, 0.1);
          this.tono(320 * r, 760, 0.12, 'triangle', 0.05);
          break;
        case 'pocion': this.tono(300, 620, 0.11, 'sine', 0.18); this.tono(340, 700, 0.11, 'sine', 0.16, 0.12); break;
        case 'monedas': this.tono(1568, 1568, 0.07, 'square', 0.045); this.tono(2093, 2093, 0.12, 'square', 0.04, 0.05); break;
        // el botín al caer: cada rareza suena distinta (común, mágico, raro, épico y legendario)
        case 'objeto': this.tono(300 * r, 220, 0.07, 'triangle', 0.1); this.soplo(0.05, 1800, 900, 2, 0.05); break;
        case 'magico': this.campana(1047, 0.5, 0.05); this.campana(1397, 0.6, 0.045, 0.09); break;
        case 'recoger': this.tono(880, 1320, 0.06, 'square', 0.05); break;
        case 'nivel':
          [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f, 0.16, 'square', 0.07, i * 0.09));
          this.tono(1047, 1047, 0.6, 'triangle', 0.1, 0.36); this.tono(784, 784, 0.6, 'triangle', 0.08, 0.36); break;
        case 'baliza':
          this.tono(392, 784, 0.5, 'triangle', 0.12);
          [784, 988, 1175].forEach((f, i) => this.tono(f, f, 0.25, 'sine', 0.08, 0.3 + i * 0.1)); break;
        case 'vacio': this.tono(210, 160, 0.09, 'square', 0.05); break;
        case 'boton': this.tono(1000, 1000, 0.025, 'square', 0.04); break;
        case 'explosion': this.soplo(0.55, 900, 90, 0.6, 0.3); this.tono(95, 38, 0.45, 'sine', 0.32); this.toc(0.25, 800); this.soplo(0.3, 1600, 500, 0.8, 0.12, 0.03); break;
        case 'aviso': this.tono(660, 660, 0.08, 'square', 0.05); this.tono(660, 660, 0.08, 'square', 0.05, 0.16); break;
        case 'escudo': this.tono(180, 420, 0.3, 'triangle', 0.1); break;
        case 'virote': this.soplo(0.07, 1500 * r, 3000, 2, 0.12); this.tono(320, 200, 0.05, 'square', 0.05); break;
        case 'caer': this.tono(400, 90, 0.8, 'triangle', 0.12); this.soplo(0.7, 900, 120, 0.7, 0.12); break;
        case 'mision': [659, 784, 988].forEach((f, i) => this.tono(f, f, 0.14, 'triangle', 0.09, i * 0.08)); break;
        // el latido de la poca vida: dos golpes graves (pum-pum)
        case 'latido':
          // grave pero con algo de armónico, para que se oiga también en el altavoz del móvil
          this.tono(115, 52, 0.12, 'triangle', 0.24); this.soplo(0.06, 320, 140, 1, 0.12); this.toc(0.09, 600);
          this.tono(100, 48, 0.1, 'triangle', 0.17, 0.17); this.soplo(0.05, 300, 130, 1, 0.08, 0.17); this.toc(0.07, 550, 0.17); break;
        // un logro: un arpegio que sube y una campanilla
        case 'logro':
          [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f, 0.16, 'triangle', 0.08, i * 0.07));
          this.tono(2093, 2093, 0.3, 'sine', 0.05, 0.3); break;
        case 'escudoLuz':
          [523, 784, 1047].forEach((f, i) => this.tono(f, f * 1.5, 0.22, 'sine', 0.09, i * 0.06));
          this.soplo(0.4, 3000, 7000, 3, 0.04); break;
        case 'absorber': this.tono(1400 * r, 900, 0.07, 'triangle', 0.08); break;
        case 'escudoRoto': this.tono(1200, 300, 0.3, 'triangle', 0.09); this.soplo(0.25, 5000, 1500, 2, 0.08); break;
        // ladrido de Chispa: un golpe de voz que cae de tono, con un poco de soplo
        case 'ladrido': this.tono(620 * r, 330, 0.09, 'square', 0.06); this.soplo(0.07, 1500 * r, 700, 1.4, 0.1); break;
        case 'ladridoDoble':
          for (const d of [0, 0.2]) { this.tono(620 * r, 330, 0.09, 'square', 0.06, d); this.soplo(0.07, 1500 * r, 700, 1.4, 0.1, d); }
          break;
        case 'punto': this.tono(660, 990, 0.07, 'square', 0.05); break;
        // viajar entre mapas: un soplo que sube y una campanilla
        case 'viaje': this.soplo(0.55, 300, 1800, 0.8, 0.07); this.tono(523, 1047, 0.45, 'sine', 0.06, 0.12); this.tono(784, 1568, 0.4, 'sine', 0.04, 0.24); break;
        // el martillo del herrero sobre el yunque, flojito (suena cada poco)
        case 'yunque': this.tono(1760 * r, 1700, 0.1, 'square', 0.018); this.tono(2637 * r, 2600, 0.22, 'triangle', 0.03); this.soplo(0.04, 6000, 4000, 4, 0.03); break;
        // ahogados: salen del agua con un chapoteo, gimen antes de agarrar y el agarrón suena a agua
        case 'chapoteo': this.soplo(0.35, 500 * r, 1500, 0.9, 0.14); this.soplo(0.2, 1800, 600, 1.2, 0.08, 0.12); break;
        // la burbuja del Anillo del Náufrago: un borboteo que sube y un golpe de agua
        case 'burbuja':
          this.soplo(0.3, 400 * r, 1400, 0.9, 0.12);
          for (let k = 0; k < 4; k++) this.tono((500 + k * 160) * r, (900 + k * 220) * r, 0.07, 'sine', 0.07, 0.05 + k * 0.07);
          break;
        case 'gemido': this.tono(150 * r, 110, 0.45, 'sawtooth', 0.05); this.tono(152 * r, 108, 0.45, 'triangle', 0.05); break;
        case 'agarre': this.soplo(0.18, 900 * r, 300, 1, 0.16); this.tono(120, 70, 0.15, 'sine', 0.16); this.toc(0.14, 900 * r); break;
        // contrabandistas: se levantan, lanzan, la botella se rompe en llamas de Bruma, el cuchillo silba
        case 'levantarse': this.soplo(0.15, 300 * r, 900, 1, 0.06); this.tono(330 * r, 440, 0.12, 'triangle', 0.04); break;
        case 'lanzar': this.soplo(0.16, 800 * r, 2200, 1.2, 0.16); break;
        case 'botella':
          this.soplo(0.05, 6000 * r, 4500, 4, 0.16); this.soplo(0.05, 7000 * r, 5000, 5, 0.12, 0.04);
          this.soplo(0.4, 600, 200, 0.7, 0.14, 0.03); this.tono(220, 90, 0.3, 'sine', 0.12, 0.02); break;
        case 'cuchillo': this.soplo(0.09, 3000 * r, 6000, 3, 0.1); this.tono(1800 * r, 1400, 0.05, 'square', 0.03); break;
        // el Bosque de Robledo: el aullido de los lobos (sube y se alarga), su gruñido, el salto y el mordisco
        case 'aullido':
          this.nota(320 * r, 540 * r, 0.55, 'triangle', 0.05, 0, 0.2); this.nota(540 * r, 300 * r, 1.0, 'triangle', 0.05, 0.5, 0.05);
          this.nota(326 * r, 548 * r, 0.55, 'sine', 0.035, 0.02, 0.2); this.nota(548 * r, 296 * r, 1.0, 'sine', 0.035, 0.52, 0.05);
          this.soplo(1.3, 500, 1400, 1.5, 0.025, 0.1);
          break;
        case 'grunido': this.tono(92 * r, 70, 0.35, 'sawtooth', 0.04); this.soplo(0.3, 220 * r, 420, 1.5, 0.05); break;
        // la Bestia de Robledo: un aullido grave y largo (con un eco), el gruñido al agacharse, el zarpazo y las zarzas
        case 'aullidoBestia':
          this.nota(170 * r, 300 * r, 0.8, 'sawtooth', 0.035, 0, 0.25); this.nota(300 * r, 150 * r, 1.5, 'sawtooth', 0.035, 0.75, 0.05);
          this.nota(173 * r, 304 * r, 0.8, 'triangle', 0.06, 0.02, 0.25); this.nota(304 * r, 148 * r, 1.5, 'triangle', 0.06, 0.77, 0.05);
          this.nota(340 * r, 600 * r, 0.8, 'sine', 0.02, 0.05, 0.3); this.nota(600 * r, 296 * r, 1.4, 'sine', 0.02, 0.8, 0.05);
          this.soplo(2.2, 300, 900, 1.2, 0.04, 0.1);
          this.nota(300 * r, 150 * r, 1.2, 'triangle', 0.018, 2.4, 0.05);
          break;
        case 'tensarBestia': this.tono(70 * r, 55, 0.6, 'sawtooth', 0.06); this.soplo(0.55, 160 * r, 320, 1.4, 0.07); this.soplo(0.2, 900, 400, 1, 0.04, 0.3); break;
        case 'zarpazo':
          this.soplo(0.14, 1800 * r, 5200, 1.6, 0.12); this.soplo(0.12, 1500 * r, 4200, 1.6, 0.1, 0.04); this.soplo(0.12, 1300 * r, 3800, 1.6, 0.08, 0.08);
          this.tono(110 * r, 60, 0.16, 'sine', 0.14);
          break;
        case 'zarzas': for (let i = 0; i < 9; i++) { this.toc(0.04 + Math.random() * 0.03, (700 + Math.random() * 900) * r, i * 0.06); } this.soplo(0.6, 400, 1200, 1, 0.05); break;
        case 'pagina': this.soplo(0.12, 2500 * r, 5000, 1.5, 0.05); this.soplo(0.1, 3500 * r, 6000, 2, 0.04, 0.1); break;
        case 'lanzarse': this.soplo(0.22, 600 * r, 2200, 1, 0.08); this.tono(170 * r, 110, 0.18, 'sawtooth', 0.03); break;
        case 'mordisco': this.soplo(0.06, 2500 * r, 1200, 2, 0.12); this.toc(0.12, 900 * r); this.toc(0.1, 1400 * r, 0.05); break;
        // los bandidos: el garrotazo, la ballesta al tensarse y al disparar
        case 'garrotazo': this.tono(140 * r, 50, 0.2, 'sine', 0.22); this.soplo(0.15, 900, 300, 0.8, 0.14); this.toc(0.16, 600 * r); break;
        case 'tensar': for (let i = 0; i < 3; i++) this.toc(0.05, (2200 + i * 200) * r, i * 0.09); break;
        case 'ballesta': this.tono(420 * r, 380, 0.25, 'triangle', 0.06); this.soplo(0.1, 3000, 5000, 3, 0.07); this.toc(0.08, 1800); break;
        // las arañas: escupen tela, la tela se pega, caen al suelo; y el chillido de Doña Ochopatas
        case 'tela': this.soplo(0.18, 1200 * r, 3500, 4, 0.06); this.tono(900 * r, 1600, 0.12, 'triangle', 0.02); break;
        case 'pegote': this.soplo(0.14, 700 * r, 300, 1.5, 0.1); this.toc(0.06, 500 * r); break;
        case 'pisada': this.soplo(0.1, 400 * r, 200, 1, 0.08); this.toc(0.06, 700 * r); break;
        case 'chillido':
          this.nota(1200 * r, 1700 * r, 0.25, 'sawtooth', 0.035); this.nota(1650 * r, 1100 * r, 0.45, 'square', 0.025, 0.2);
          this.soplo(0.55, 3000, 6000, 2, 0.05);
          break;
        // un cofre de las cuevas: chirrido de la tapa y tintineo de monedas
        case 'cofre':
          this.tono(170, 120, 0.3, 'sawtooth', 0.025); this.soplo(0.25, 350, 800, 3, 0.05);
          [1319, 1568, 2093].forEach((f, i) => this.tono(f, f, 0.12, 'square', 0.035, 0.3 + i * 0.07)); break;
        // la tapa del baúl del abuelo
        case 'baul': this.tono(190, 140, 0.28, 'sawtooth', 0.025); this.soplo(0.22, 400, 900, 3, 0.05); this.tono(98, 70, 0.12, 'sine', 0.12, 0.26); this.toc(0.08, 700, 0.26); break;
        case 'raro':
          [784, 988, 1319].forEach((f, i) => this.campana(f, 0.7, 0.05, i * 0.08));
          this.soplo(0.4, 3000, 6000, 3, 0.02, 0.15); break;
        case 'epico':
          this.tono(110, 55, 0.3, 'sine', 0.2);
          [587, 698, 880, 1175].forEach((f, i) => this.nota(f, f, 1.0, 'triangle', 0.035, i * 0.05, 0.08));
          this.campana(1760, 0.9, 0.04, 0.25); this.soplo(0.8, 2000, 6500, 3, 0.03, 0.1); break;
        case 'equipar': this.soplo(0.12, 900, 2400, 1.5, 0.08); this.tono(440, 660, 0.06, 'square', 0.04, 0.08); break;
        // el legendario, el más especial: una campana grande con eco, un arpegio, un acorde que crece y un brillo
        // que sube (se oye aunque caiga lejos)
        case 'legendario':
          this.envio = this.eco;
          this.campana(392, 2.4, 0.12); this.campana(784, 1.8, 0.06, 0.02);
          [523, 659, 784, 1047, 1319].forEach((f, i) => this.tono(f, f * 1.01, 0.6, 'triangle', 0.06, 0.25 + i * 0.07));
          for (const [f, d] of [[262, 0], [330, 0.02], [392, 0.04]]) {
            this.nota(f, f, 2.2, 'sawtooth', 0.012, 0.3 + d, 0.5); this.nota(f * 1.004, f * 1.004, 2.2, 'sawtooth', 0.01, 0.3 + d, 0.5);
          }
          this.soplo(1.4, 1500, 7000, 3, 0.04, 0.4);
          break;
        // el Capitán Ahogado
        case 'rugido':
          this.nota(96 * r, 68, 1.15, 'sawtooth', 0.07, 0, 0.08); this.nota(98 * r, 66, 1.15, 'square', 0.035, 0, 0.08);
          this.soplo(1.05, 320, 110, 0.8, 0.15);
          break;
        case 'alzar': this.soplo(0.26, 600 * r, 2400, 2, 0.07); this.tono(900 * r, 1300, 0.2, 'triangle', 0.03); break;
        case 'sable': this.soplo(0.22, 500 * r, 2800 * r, 1, 0.2); this.tono(170 * r, 60, 0.2, 'sine', 0.18); this.toc(0.14, 1200 * r, 0.12); break;
        case 'embestida': this.soplo(0.5, 200, 900, 0.8, 0.17); this.tono(110 * r, 60, 0.4, 'sawtooth', 0.05); break;
        case 'marea': this.soplo(1.1, 150, 700, 0.7, 0.14); this.soplo(0.8, 300, 1400, 0.9, 0.08, 0.3); break;
        case 'ola': this.soplo(1.0, 1400, 280, 0.6, 0.2); this.tono(80, 45, 0.6, 'sine', 0.2); this.soplo(0.6, 2400, 900, 0.8, 0.1); break;
        // la ola del Ancla del Capitán (más corta que las suyas)
        case 'olaAncla': this.soplo(0.55, 2200, 420, 0.7, 0.16); this.tono(120, 55, 0.32, 'sine', 0.14); this.toc(0.1, 900); break;
        case 'derrumbe':
          this.soplo(1.5, 220, 60, 0.5, 0.22, 0, 'lowpass');
          for (let i = 0; i < 6; i++) {
            this.tono(95 - i * 6, 40, 0.25, 'sine', 0.16, 0.15 + i * 0.12);
            this.soplo(0.2, 900, 200, 0.7, 0.16, 0.15 + i * 0.12); this.toc(0.12, 700 + i * 60, 0.15 + i * 0.12);
          }
          break;
        case 'salto': this.tono(85, 35, 0.55, 'sine', 0.3); this.soplo(0.65, 1300, 250, 0.6, 0.22); this.toc(0.22, 800); break;
        case 'invocar':
          this.nota(220, 330, 0.9, 'triangle', 0.05, 0, 0.3); this.nota(277, 415, 0.9, 'sine', 0.04, 0.05, 0.3);
          this.soplo(0.8, 400, 1600, 2, 0.06);
          break;
        case 'choque':
          this.tono(120, 40, 0.35, 'sine', 0.3); this.soplo(0.4, 2000, 300, 0.7, 0.2); this.toc(0.2, 1000);
          this.tono(1800, 1700, 0.25, 'triangle', 0.03, 0.08); this.tono(2200, 2100, 0.2, 'triangle', 0.025, 0.2);
          break;
        case 'risa': for (let i = 0; i < 4; i++) this.tono(185 - i * 12, 140 - i * 12, 0.12, 'sawtooth', 0.05, i * 0.17); break;
        case 'jefeCae':
          this.tono(300, 60, 1.2, 'sawtooth', 0.08); this.soplo(1.2, 1500, 200, 0.6, 0.15); this.tono(70, 30, 0.9, 'sine', 0.3); this.toc(0.22, 700);
          break;
        // la sirena del faro: dos bocinazos graves y roncos con eco (el segundo, más grave) y, al final, campanas
        case 'sirena':
          this.bocina(165, 2.0, 0.11, 0); this.bocina(123, 2.3, 0.11, 2.25);
          [523, 659, 784, 1047].forEach((f, i) => this.campana(f, 1.2, 0.05, 4.8 + i * 0.14));
          break;
        // el trueno de la tormenta: un chasquido y un retumbo que tarda en irse
        case 'trueno':
          this.envio = this.eco;
          this.soplo(0.18, 4200, 900, 0.7, 0.35); this.toc(0.25, 700);
          this.soplo(2.6, 420, 70, 0.6, 0.32, 0.12, 'lowpass'); this.tono(62, 34, 2.2, 'triangle', 0.16, 0.12);
          break;
        case 'brujula': [784, 988, 1175, 1568].forEach((f, i) => this.tono(f, f, 0.35, 'sine', 0.07, i * 0.09)); break;
        // las habilidades nuevas
        case 'aprender':
          [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f * 1.01, 0.18, 'triangle', 0.08, i * 0.06));
          this.soplo(0.35, 2500, 6000, 3, 0.03, 0.15); break;
        case 'carga': this.soplo(0.3, 300 * r, 1400, 0.9, 0.16); this.tono(140 * r, 90, 0.25, 'sawtooth', 0.04); break;
        case 'derribo': this.tono(110 * r, 45, 0.3, 'sine', 0.3); this.soplo(0.25, 1600, 300, 0.7, 0.2); this.toc(0.2, 900 * r); break;
        case 'sismo':
          this.tono(70 * r, 35, 0.6, 'sine', 0.24); this.soplo(0.7, 500, 90, 0.6, 0.2, 0, 'lowpass'); this.toc(0.24, 650);
          for (let i = 0; i < 5; i++) { this.soplo(0.06, 2400 * r, 1200, 2, 0.16, 0.08 + i * 0.09); this.toc(0.06, 800 + i * 90, 0.08 + i * 0.09); }
          break;
        case 'destello':
          [880, 1320, 1760].forEach((f, i) => this.tono(f, f * 1.5, 0.3, 'sine', 0.07, i * 0.03));
          this.soplo(0.4, 7000, 2500, 1.5, 0.08); break;
        case 'fuego': this.soplo(0.5, 400 * r, 2200, 0.8, 0.14); this.soplo(0.6, 3000, 1200, 1.2, 0.05, 0.1); break;
        case 'apagar': this.soplo(0.45, 6000, 3000, 2, 0.09); break;
        case 'cepoPoner': this.tono(900 * r, 700, 0.04, 'square', 0.06); this.tono(1300 * r, 1100, 0.05, 'square', 0.05, 0.07); break;
        case 'cepo': this.soplo(0.05, 4000 * r, 2500, 3, 0.2); this.tono(300 * r, 120, 0.12, 'square', 0.1); this.tono(1800, 1600, 0.15, 'triangle', 0.04, 0.03); break;
        case 'mina': this.soplo(0.45, 1100, 110, 0.6, 0.26); this.tono(110, 40, 0.38, 'sine', 0.28); this.toc(0.22, 850); break;
        case 'humo': this.tono(220 * r, 110, 0.06, 'square', 0.08); this.soplo(0.7, 3200, 900, 0.8, 0.12, 0.04); break;
      }
    } catch (e) {
      // el sonido nunca debe parar el juego (en las pruebas, con depurar, se avisa)
      if (this.depurar) console.error('sonido ' + nombre + ': ' + e.message);
    } finally {
      this.dest = this.master;
      this.envio = null;
    }
  },
};
