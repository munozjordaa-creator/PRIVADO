'use strict';
/* La portada (capítulo 11): el faro de noche, con el haz girando sobre el mar y Chispa sentada en las rocas, a juego
   con el icono. Encima van el título y las tres partidas guardadas (en principal.js). */

const Portada = {
  _fondo: null, _k: '', copos: null, estrellas: null,
  // Dónde va cada cosa para una pantalla de W × H.
  medidas(W, H) {
    const fx = Math.max(52, Math.round(W * 0.16)), baseY = H - 70;
    return { fx, baseY, horizonte: Math.round(H * 0.5), lx: fx, ly: baseY - 131, tx: Math.round(W * 0.62) };
  },
  // Lo que no se mueve: el cielo, la luna, el mar, el acantilado nevado con sus pinos y el faro.
  fondo(W, H) {
    const k = W + 'x' + H;
    if (this._fondo && this._k === k) return this._fondo;
    const M = this.medidas(W, H), P = new Px(W, H), C = hex, bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    // cielo: de casi negro a azul noche, en bandas tramadas
    const cielo = ['#05081a', '#0a1028', '#101a3a', '#172448', '#1e2e56'].map(C);
    for (let y = 0; y < M.horizonte; y++) {
      const f = y / M.horizonte * (cielo.length - 1), i = Math.floor(f), r = f - i;
      for (let x = 0; x < W; x++) P.set(x, y, cielo[Math.min(cielo.length - 1, i + (r > bayer[(y % 4) * 4 + (x % 4)] / 16 ? 1 : 0))]);
    }
    // estrellas quietas (las que titilan se pintan aparte)
    const rng = generadorSemilla(11);
    for (let i = 0; i < W * H / 420; i++) {
      const x = Math.floor(rng() * W), y = Math.floor(rng() * (M.horizonte - 6)), b = rng();
      P.set(x, y, C(b > 0.9 ? '#c8d0f0' : b > 0.6 ? '#6a7498' : '#3a4468'));
    }
    // la luna, llena y con sus manchas
    const mx = Math.round(W * 0.92), my = Math.round(H * 0.1);
    P.elipse(mx, my, 9, 9, C('#f2ecd2'));
    for (const [dx, dy, r] of [[-3, -2, 2.2], [2, 3, 1.8], [3, -3, 1.2], [-2, 4, 1]]) P.elipse(mx + dx, my + dy, r, r, C('#d8d0b0'));
    // el mar: oscuro, con un brillo de luna en columna
    for (let y = M.horizonte; y < H; y++) {
      const f = (y - M.horizonte) / (H - M.horizonte);
      for (let x = 0; x < W; x++) P.set(x, y, C(f < 0.08 ? '#22345e' : f < 0.4 ? '#14254a' : '#0d1a38'));
    }
    for (let y = M.horizonte + 2; y < H; y += 3) {
      const ancho = 3 + Math.round((y - M.horizonte) * 0.12);
      if (hash2(y, 3, 21) > 0.3) P.rect(mx - ancho + Math.round((hash2(y, 4, 21) - 0.5) * 6), y, mx + ancho - 2, y, C(hash2(y, 5, 21) > 0.5 ? '#9aa8d0' : '#5a6a98'));
    }
    // el acantilado: roca oscura con nieve arriba
    const { fx, baseY } = M;
    const roca = [[0, baseY - 8], [fx - 34, baseY - 3], [fx + 30, baseY - 1], [fx + 48, baseY + 10], [fx + 60, baseY + 20], [fx + 92, baseY + 26],
      [fx + 108, baseY + 38], [fx + 126, H - 18], [fx + 142, H], [0, H]];
    P.relleno(roca, (x, y) => {
      const r = hash2(x >> 1, y >> 1, 31), arriba = y < baseY + 2 + (x > fx + 40 ? (x - fx - 40) * 0.5 : 0);
      if (arriba) return C(r > 0.3 ? '#dfe6ee' : '#b8c4d6');
      return C(r > 0.82 ? '#3a3448' : r > 0.4 ? '#262234' : '#1c1828');
    });
    // nieve en la repisa de Chispa y unas grietas
    P.rect(fx + 62, baseY + 20, fx + 92, baseY + 21, C('#dfe6ee'));
    for (let i = 0; i < 9; i++) {
      const x0 = Math.round(rng() * (fx + 100)), y0 = baseY + 20 + Math.round(rng() * (H - baseY - 24));
      P.linea(x0, y0, x0 + Math.round(rng() * 8 - 4), y0 + 4 + Math.round(rng() * 6), C('#12101c'));
    }
    // rocas sueltas en el agua, con espuma
    for (const [x, y, r] of [[fx + 150, H - 14, 9], [fx + 176, H - 8, 6], [fx + 132, H - 4, 7]]) {
      P.elipse(x, y, r, r * 0.6, C('#1c1828'));
      P.elipse(x - 1, y - 2, r * 0.6, r * 0.25, C('#2c2838'));
      P.rect(x - r - 2, y + Math.round(r * 0.5), x + r + 1, y + Math.round(r * 0.5), C('#5a6a98'));
    }
    // pinos nevados detrás del faro
    const prng = generadorSemilla(5);
    for (const [x, s] of [[fx - 44, 0.9], [fx - 30, 1.1], [fx + 36, 0.8]]) {
      const [pc, px, py] = PropsPueblo.pino(prng, s), cv = pc.getContext('2d'), im = cv.getImageData(0, 0, pc.width, pc.height).data;
      const ox = Math.round(x - px), oy = Math.round(baseY - 1 - py);
      for (let j = 0; j < pc.height; j++) for (let i = 0; i < pc.width; i++) { const q = (j * pc.width + i) * 4; if (im[q + 3]) P.set(ox + i, oy + j, [im[q], im[q + 1], im[q + 2], im[q + 3]]); }
    }
    this._fondo = P.lienzo();
    // el faro encima (con su contorno ya hecho)
    const F = crearFaro(), fc = this._fondo.getContext('2d');
    fc.drawImage(F.cv, fx - F.ax, baseY - F.ay);
    this._k = k;
    return this._fondo;
  },
  dibujar(ctx, W, H, t) {
    const M = this.medidas(W, H);
    ctx.drawImage(this.fondo(W, H), 0, 0);
    // estrellas que titilan
    if (!this.estrellas) {
      const rng = generadorSemilla(23);
      this.estrellas = Array.from({ length: 26 }, () => ({ x: rng(), y: rng() * 0.9, f: rng() * 6.28, v: 0.8 + rng() * 1.8, grande: rng() > 0.7 }));
    }
    for (const e of this.estrellas) {
      const x = Math.round(e.x * W), y = Math.round(e.y * (M.horizonte - 8)), a = 0.5 + 0.5 * Math.sin(t * e.v + e.f);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, 1, 1);
      if (e.grande && a > 0.75) { ctx.fillStyle = '#c8d0f0'; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
    }
    ctx.globalAlpha = 1;
    // destellos del mar que corren
    ctx.fillStyle = '#3a5288';
    for (let i = 0; i < 22; i++) {
      const y = M.horizonte + 3 + Math.round(hash2(i, 1, 41) * (H - M.horizonte - 6)), v = 4 + hash2(i, 2, 41) * 10;
      const x = Math.round(((hash2(i, 3, 41) * W + t * v) % (W + 20)) - 10), largo = 2 + Math.round(hash2(i, 4, 41) * 5);
      if (Math.sin(t * 1.3 + i) > -0.2) ctx.fillRect(x, y, largo, 1);
    }
    // el haz: gira despacio; cuando apunta hacia ti, el farol destella
    const a = t * 0.75, c = Math.cos(a), s = Math.sin(a), largo = W * 1.1 * Math.abs(c), lx = M.lx, ly = M.ly;
    ctx.globalCompositeOperation = 'lighter';
    if (largo > 6) {
      const ex = lx + Math.sign(c) * largo, ey = ly + s * 10 + 4, hw = 4 + 22 * Math.abs(c);
      const g = ctx.createLinearGradient(lx, ly, ex, ey);
      g.addColorStop(0, 'rgba(255,226,150,0.42)');
      g.addColorStop(0.4, 'rgba(255,226,150,0.14)');
      g.addColorStop(1, 'rgba(255,226,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(lx, ly - 2); ctx.lineTo(ex, ey - hw); ctx.lineTo(ex, ey + hw); ctx.lineTo(lx, ly + 2); ctx.closePath();
      ctx.fill();
    }
    const destello = Math.pow(Math.max(0, s), 8);
    ctx.globalAlpha = 0.55 + 0.45 * destello;
    ctx.drawImage(brillo(26, '#ffe07a'), lx - 26, ly - 13);
    if (destello > 0.05) { ctx.globalAlpha = destello; ctx.drawImage(brillo(70, '#fff2c0'), lx - 70, ly - 35); }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // Chispa, sentada en su repisa, mirando el mar
    const ch = Juego.SP && Juego.SP.chispa;
    if (ch) {
      const p = ch.sentada.n, e = 2, cx = M.fx + 66, cy = M.baseY + 21 - p.height * e;
      ctx.drawImage(sombra(10), cx + 4, M.baseY + 15);
      ctx.drawImage(p, cx, cy, p.width * e, p.height * e);
    }
    // nieve
    if (!this.copos) {
      const rng = generadorSemilla(9);
      this.copos = Array.from({ length: 70 }, () => ({ x: rng(), y: rng(), v: 6 + rng() * 14, f: rng() * 6.28, g: rng() > 0.8 }));
    }
    ctx.fillStyle = '#e8eef8';
    for (const q of this.copos) {
      const y = ((q.y * (H + 10) + t * q.v) % (H + 10)) - 5, x = Math.round(((q.x * W + Math.sin(t * 0.7 + q.f) * 6) % W + W) % W);
      ctx.globalAlpha = q.g ? 0.9 : 0.55;
      ctx.fillRect(x, Math.round(y), q.g ? 2 : 1, q.g ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  },
};
