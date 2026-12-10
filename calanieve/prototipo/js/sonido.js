'use strict';
/* Sonidos sintetizados en el momento (sin archivos): golpes, pinzas, habilidades, botín, los ladridos de Chispa y el mar. */

const Sonido = {
  ctx: null, master: null, ruido: null, activo: true, _ultimo: {},
  iniciar() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.activo ? 0.55 : 0;
      this.master.connect(this.ctx.destination);
      const n = this.ctx.sampleRate, b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.ruido = b;
      this.mar();
    } catch (e) { this.ctx = null; }
  },
  suspender() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); },
  reanudar() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); },
  alternar() {
    this.activo = !this.activo;
    if (this.master) this.master.gain.setTargetAtTime(this.activo ? 0.55 : 0, this.ctx.currentTime, 0.05);
    return this.activo;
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
    g.connect(this.master);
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
    g.connect(this.master);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.03);
  },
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
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  },
  // Rumor del mar: ruido grave que sube y baja despacio, como las olas.
  mar() {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    const lfo = c.createOscillator(), lg = c.createGain();
    s.buffer = this.ruido;
    s.loop = true;
    f.type = 'lowpass';
    f.frequency.value = 420;
    g.gain.value = 0.05;
    lfo.frequency.value = 0.11;
    lg.gain.value = 0.035;
    lfo.connect(lg);
    lg.connect(g.gain);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start();
    lfo.start();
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
  sonar(nombre) {
    if (!this.ctx || !this.activo || this.ctx.state !== 'running') return;
    const ahora = this.ctx.currentTime;
    if (ahora - (this._ultimo[nombre] || 0) < 0.035) return;
    this._ultimo[nombre] = ahora;
    const r = 0.9 + Math.random() * 0.2;
    try {
      switch (nombre) {
        case 'tajo': this.soplo(0.13, 700 * r, 2600 * r, 1.1, 0.09); break;
        case 'golpe': this.soplo(0.08, 1900 * r, 500, 0.8, 0.22); this.tono(150 * r, 60, 0.11, 'sine', 0.3); break;
        case 'critico':
          this.soplo(0.1, 2400 * r, 600, 0.9, 0.26); this.tono(170, 55, 0.14, 'sine', 0.36);
          this.tono(1300 * r, 900, 0.09, 'square', 0.05); break;
        case 'pinza': this.soplo(0.025, 3600 * r, 3000, 5, 0.16); this.soplo(0.025, 3900 * r, 3300, 5, 0.14, 0.07); break;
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
        case 'esquiva': this.soplo(0.2, 500 * r, 1600, 1, 0.1); break;
        case 'pocion': this.tono(300, 620, 0.11, 'sine', 0.18); this.tono(340, 700, 0.11, 'sine', 0.16, 0.12); break;
        case 'monedas': this.tono(1568, 1568, 0.07, 'square', 0.045); this.tono(2093, 2093, 0.12, 'square', 0.04, 0.05); break;
        case 'objeto': this.tono(523, 784, 0.15, 'triangle', 0.13); break;
        case 'magico': this.tono(784, 1175, 0.16, 'triangle', 0.13); this.tono(1175, 1568, 0.26, 'sine', 0.08, 0.1); break;
        case 'recoger': this.tono(880, 1320, 0.06, 'square', 0.05); break;
        case 'nivel':
          [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f, 0.16, 'square', 0.07, i * 0.09));
          this.tono(1047, 1047, 0.6, 'triangle', 0.1, 0.36); this.tono(784, 784, 0.6, 'triangle', 0.08, 0.36); break;
        case 'baliza':
          this.tono(392, 784, 0.5, 'triangle', 0.12);
          [784, 988, 1175].forEach((f, i) => this.tono(f, f, 0.25, 'sine', 0.08, 0.3 + i * 0.1)); break;
        case 'vacio': this.tono(210, 160, 0.09, 'square', 0.05); break;
        case 'boton': this.tono(1000, 1000, 0.025, 'square', 0.04); break;
        case 'explosion': this.soplo(0.55, 900, 90, 0.6, 0.3); this.tono(95, 38, 0.45, 'sine', 0.4); break;
        case 'aviso': this.tono(660, 660, 0.08, 'square', 0.05); this.tono(660, 660, 0.08, 'square', 0.05, 0.16); break;
        case 'escudo': this.tono(180, 420, 0.3, 'sine', 0.1); break;
        case 'virote': this.soplo(0.07, 1500 * r, 3000, 2, 0.12); this.tono(320, 200, 0.05, 'square', 0.05); break;
        case 'caer': this.tono(400, 90, 0.8, 'triangle', 0.12); this.soplo(0.7, 900, 120, 0.7, 0.12); break;
        case 'mision': [659, 784, 988].forEach((f, i) => this.tono(f, f, 0.14, 'triangle', 0.09, i * 0.08)); break;
        // el latido de la poca vida: dos golpes graves (pum-pum)
        case 'latido':
          // grave pero con algo de armónico, para que se oiga también en el altavoz del móvil
          this.tono(115, 52, 0.12, 'triangle', 0.24); this.soplo(0.06, 320, 140, 1, 0.12);
          this.tono(100, 48, 0.1, 'triangle', 0.17, 0.17); this.soplo(0.05, 300, 130, 1, 0.08, 0.17); break;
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
        case 'gemido': this.tono(150 * r, 110, 0.45, 'sawtooth', 0.03); this.tono(152 * r, 108, 0.45, 'triangle', 0.05); break;
        case 'agarre': this.soplo(0.18, 900 * r, 300, 1, 0.16); this.tono(120, 70, 0.15, 'sine', 0.2); break;
        // contrabandistas: se levantan, lanzan, la botella se rompe en llamas de Bruma, el cuchillo silba
        case 'levantarse': this.soplo(0.15, 300 * r, 900, 1, 0.06); this.tono(330 * r, 440, 0.12, 'triangle', 0.04); break;
        case 'lanzar': this.soplo(0.16, 800 * r, 2200, 1.2, 0.1); break;
        case 'botella':
          this.soplo(0.05, 6000 * r, 4500, 4, 0.16); this.soplo(0.05, 7000 * r, 5000, 5, 0.12, 0.04);
          this.soplo(0.4, 600, 200, 0.7, 0.14, 0.03); this.tono(220, 90, 0.3, 'sine', 0.12, 0.02); break;
        case 'cuchillo': this.soplo(0.09, 3000 * r, 6000, 3, 0.1); this.tono(1800 * r, 1400, 0.05, 'square', 0.03); break;
        // un cofre de las cuevas: chirrido de la tapa y tintineo de monedas
        case 'cofre':
          this.tono(170, 120, 0.3, 'sawtooth', 0.025); this.soplo(0.25, 350, 800, 3, 0.05);
          [1319, 1568, 2093].forEach((f, i) => this.tono(f, f, 0.12, 'square', 0.035, 0.3 + i * 0.07)); break;
        // la tapa del baúl del abuelo
        case 'baul': this.tono(190, 140, 0.28, 'sawtooth', 0.025); this.soplo(0.22, 400, 900, 3, 0.05); this.tono(98, 70, 0.12, 'sine', 0.12, 0.26); break;
        // el botín raro y legendario
        case 'raro': this.tono(659, 988, 0.18, 'triangle', 0.12); this.tono(988, 1319, 0.3, 'sine', 0.08, 0.12); this.tono(1319, 1760, 0.35, 'sine', 0.05, 0.24); break;
        case 'epico':
          this.tono(587, 880, 0.2, 'triangle', 0.12); this.tono(880, 1175, 0.32, 'sine', 0.09, 0.12);
          this.tono(1175, 1480, 0.42, 'sine', 0.07, 0.26); this.soplo(0.5, 2000, 5000, 3, 0.03, 0.1); break;
        case 'equipar': this.soplo(0.12, 900, 2400, 1.5, 0.08); this.tono(440, 660, 0.06, 'square', 0.04, 0.08); break;
        case 'legendario':
          [523, 659, 784, 1047, 1319].forEach((f, i) => this.tono(f, f * 1.01, 0.5, 'triangle', 0.07, i * 0.07));
          this.soplo(0.9, 2000, 6000, 3, 0.04, 0.25);
          break;
        // el Capitán Ahogado
        case 'rugido':
          this.nota(96 * r, 68, 1.15, 'sawtooth', 0.07, 0, 0.08); this.nota(98 * r, 66, 1.15, 'square', 0.035, 0, 0.08);
          this.soplo(1.05, 320, 110, 0.8, 0.15);
          break;
        case 'alzar': this.soplo(0.26, 600 * r, 2400, 2, 0.07); this.tono(900 * r, 1300, 0.2, 'triangle', 0.03); break;
        case 'sable': this.soplo(0.22, 500 * r, 2800 * r, 1, 0.2); this.tono(170 * r, 60, 0.2, 'sine', 0.22); break;
        case 'embestida': this.soplo(0.5, 200, 900, 0.8, 0.17); this.tono(110 * r, 60, 0.4, 'sawtooth', 0.05); break;
        case 'marea': this.soplo(1.1, 150, 700, 0.7, 0.14); this.soplo(0.8, 300, 1400, 0.9, 0.08, 0.3); break;
        case 'ola': this.soplo(1.0, 1400, 280, 0.6, 0.2); this.tono(80, 45, 0.6, 'sine', 0.2); break;
        // la ola del Ancla del Capitán (más corta que las suyas)
        case 'olaAncla': this.soplo(0.55, 2200, 420, 0.7, 0.16); this.tono(120, 55, 0.32, 'sine', 0.16); break;
        case 'derrumbe':
          this.soplo(1.5, 220, 60, 0.5, 0.22, 0, 'lowpass');
          for (let i = 0; i < 6; i++) {
            this.tono(95 - i * 6, 40, 0.25, 'sine', 0.22, 0.15 + i * 0.12);
            this.soplo(0.2, 900, 200, 0.7, 0.1, 0.15 + i * 0.12);
          }
          break;
        case 'salto': this.tono(85, 35, 0.55, 'sine', 0.35); this.soplo(0.65, 1300, 250, 0.6, 0.22); break;
        case 'invocar':
          this.nota(220, 330, 0.9, 'triangle', 0.05, 0, 0.3); this.nota(277, 415, 0.9, 'sine', 0.04, 0.05, 0.3);
          this.soplo(0.8, 400, 1600, 2, 0.06);
          break;
        case 'choque':
          this.tono(120, 40, 0.35, 'sine', 0.35); this.soplo(0.4, 2000, 300, 0.7, 0.2);
          this.tono(1800, 1700, 0.25, 'triangle', 0.03, 0.08); this.tono(2200, 2100, 0.2, 'triangle', 0.025, 0.2);
          break;
        case 'risa': for (let i = 0; i < 4; i++) this.tono(185 - i * 12, 140 - i * 12, 0.12, 'sawtooth', 0.05, i * 0.17); break;
        case 'jefeCae':
          this.tono(300, 60, 1.2, 'sawtooth', 0.06); this.soplo(1.2, 1500, 200, 0.6, 0.15); this.tono(70, 30, 0.9, 'sine', 0.35);
          break;
        // la sirena del faro: dos bocinazos graves y, al final, unas campanas
        case 'sirena':
          this.nota(196, 196, 1.6, 'sawtooth', 0.04, 0, 0.25); this.nota(98, 98, 1.6, 'square', 0.03, 0, 0.25);
          this.nota(147, 147, 1.8, 'sawtooth', 0.04, 1.75, 0.25); this.nota(73.5, 73.5, 1.8, 'square', 0.03, 1.75, 0.25);
          [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f, 0.6, 'triangle', 0.06, 3.7 + i * 0.12));
          break;
        case 'brujula': [784, 988, 1175, 1568].forEach((f, i) => this.tono(f, f, 0.35, 'sine', 0.07, i * 0.09)); break;
        // las habilidades nuevas
        case 'aprender':
          [523, 659, 784, 1047].forEach((f, i) => this.tono(f, f * 1.01, 0.18, 'triangle', 0.08, i * 0.06));
          this.soplo(0.35, 2500, 6000, 3, 0.03, 0.15); break;
        case 'carga': this.soplo(0.3, 300 * r, 1400, 0.9, 0.16); this.tono(140 * r, 90, 0.25, 'sawtooth', 0.04); break;
        case 'derribo': this.tono(110 * r, 45, 0.3, 'sine', 0.35); this.soplo(0.25, 1600, 300, 0.7, 0.2); break;
        case 'sismo':
          this.tono(70 * r, 35, 0.6, 'sine', 0.35); this.soplo(0.7, 500, 90, 0.6, 0.2, 0, 'lowpass');
          for (let i = 0; i < 5; i++) this.soplo(0.06, 2400 * r, 1200, 2, 0.07, 0.08 + i * 0.09);
          break;
        case 'destello':
          [880, 1320, 1760].forEach((f, i) => this.tono(f, f * 1.5, 0.3, 'sine', 0.07, i * 0.03));
          this.soplo(0.4, 7000, 2500, 1.5, 0.08); break;
        case 'fuego': this.soplo(0.5, 400 * r, 2200, 0.8, 0.14); this.soplo(0.6, 3000, 1200, 1.2, 0.05, 0.1); break;
        case 'apagar': this.soplo(0.45, 6000, 3000, 2, 0.09); break;
        case 'cepoPoner': this.tono(900 * r, 700, 0.04, 'square', 0.06); this.tono(1300 * r, 1100, 0.05, 'square', 0.05, 0.07); break;
        case 'cepo': this.soplo(0.05, 4000 * r, 2500, 3, 0.2); this.tono(300 * r, 120, 0.12, 'square', 0.1); this.tono(1800, 1600, 0.15, 'triangle', 0.04, 0.03); break;
        case 'mina': this.soplo(0.45, 1100, 110, 0.6, 0.26); this.tono(110, 40, 0.38, 'sine', 0.32); break;
        case 'humo': this.tono(220 * r, 110, 0.06, 'square', 0.08); this.soplo(0.7, 3200, 900, 0.8, 0.12, 0.04); break;
      }
    } catch (e) { /* el sonido nunca debe parar el juego */ }
  },
};
