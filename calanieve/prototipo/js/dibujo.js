'use strict';
/* Dibujo del mundo: suelo, agua, decorado, personajes, Chispa, efectos de las habilidades y textos flotantes. */

const Dibujo = {
  cx: 0, cy: 0, W: 0, H: 0, lista: [], copos: null,

  // Cuánto brilla una luz que tiembla: k = 0 no tiembla; con k = 3 (la forja) baila mucho.
  parpadeo(k, t, f) {
    if (!k) return 1;
    return 1 - Math.min(0.45, 0.13 * k) * (0.5 + 0.5 * Math.sin(t * (2.1 + k * 2.6) + f) * Math.sin(t * 5.3 + f * 1.7));
  },

  // Posición en pantalla de un punto del mundo (x, y en baldosas).
  scr(x, y) { return [Math.round((x - y) * 16 + OX - this.cx), Math.round((x + y) * 8 - this.cy)]; },
  visible(sx, sy, m = 60) { return sx > -m && sy > -m && sx < this.W + m && sy < this.H + m * 1.5; },

  mundo(ctx, W, H, camX, camY) {
    this.W = W; this.H = H; this.cx = Math.round(camX); this.cy = Math.round(camY);
    const cx = this.cx, cy = this.cy, t = Juego.tiempo, J = Juego.J, SP = Juego.SP;
    ctx.fillStyle = '#100818';
    ctx.fillRect(0, 0, W, H);
    const x0 = Math.max(0, cx), y0 = Math.max(0, cy), x1 = Math.min(MW, cx + W), y1 = Math.min(MH, cy + H);
    if (x1 > x0 && y1 > y0) ctx.drawImage(Mundo.suelo, x0, y0, x1 - x0, y1 - y0, x0 - cx, y0 - cy, x1 - x0, y1 - y0);
    Mundo.dibujarAgua(ctx, cx, cy, W, H, t);

    // luz en el suelo alrededor de las balizas encendidas
    ctx.globalCompositeOperation = 'lighter';
    for (const b of Mundo.balizas) {
      if (b.brillo < 0.02) continue;
      const [sx, sy] = this.scr(b.x, b.y);
      if (!this.visible(sx, sy, 140)) continue;
      ctx.globalAlpha = b.brillo * (0.75 + 0.1 * Math.sin(t * 3));
      const g = brillo(110, '#ffcc66');
      ctx.drawImage(g, sx - 110, sy - 55);
    }
    // charcos de luz de ventanas, farolas, la forja y la puerta del faro
    for (const l of Mundo.luces) {
      const [sx, sy] = this.scr(l.x, l.y);
      if (!this.visible(sx, sy, l.r + 10)) continue;
      ctx.globalAlpha = 0.62 * this.parpadeo(l.k, t, l.fase);
      ctx.drawImage(brillo(l.r, l.color), sx - l.r, sy - l.r / 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // efectos pegados al suelo
    for (const f of Juego.efectos) {
      if (f.tipo === 'explosion' && !f.hecho) {
        const [sx, sy] = this.scr(f.x, f.y), p = f.t / f.dur;
        ctx.globalAlpha = Math.floor(t * (6 + p * 14)) % 2 ? 0.9 : 0.45;
        ctx.drawImage(SP.anilloRojo, sx - 52, sy - 26);
        ctx.globalAlpha = 1;
      }
    }
    // progreso al encender una baliza
    for (const b of Mundo.balizas) {
      if (b.encendida || b.progreso <= 0) continue;
      const [sx, sy] = this.scr(b.x, b.y), n = 28, lit = Math.floor(b.progreso * n);
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + i / n * 6.283;
        ctx.fillStyle = i < lit ? '#ffe07a' : 'rgba(20,14,28,0.6)';
        ctx.fillRect(Math.round(sx + Math.cos(a) * 20), Math.round(sy + Math.sin(a) * 10), 2, 1);
      }
    }

    // objetos en el suelo
    for (const o of Juego.suelo) {
      const p = Math.min(1, o.t / 0.4), x = o.x0 + (o.x - o.x0) * p, y = o.y0 + (o.y - o.y0) * p;
      const [sx, sy] = this.scr(x, y);
      if (!this.visible(sx, sy)) continue;
      const z = Math.round(Math.sin(Math.PI * p) * 14);
      const cv = o.tipo === 'arma' ? SP.suelo[o.valor.fam] : SP.suelo[o.tipo];
      if (o.tipo === 'arma' && o.valor.rareza === 'magico') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 4 + o.x);
        ctx.drawImage(brillo(14, '#5f9bff'), sx - 14, sy - 9 - z);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.drawImage(cv, sx - Math.floor(cv.width / 2), sy - cv.height + 2 - z);
    }

    // decorado, cangrejos y personaje ordenados por profundidad
    const L = this.lista;
    L.length = 0;
    for (const o of Mundo.decor) {
      if (o.tipo === 'choque') continue;
      const [sx, sy] = this.scr(o.x, o.y);
      if (!this.visible(sx, sy, 90)) continue;
      L.push({ k: o.clave, tipo: 'decor', o, sx, sy });
    }
    for (const e of Juego.enemigos) {
      const [sx, sy] = this.scr(e.x, e.y);
      if (!this.visible(sx, sy)) continue;
      L.push({ k: (e.x + e.y) * 8 + (e.estado === 'enterrado' || e.estado === 'despertando' ? -6 : 0), tipo: 'enemigo', o: e, sx, sy });
    }
    for (const s of Juego.estelas) {
      const [sx, sy] = this.scr(s.x, s.y);
      L.push({ k: (s.x + s.y) * 8 - 0.1, tipo: 'estela', o: s, sx, sy });
    }
    {
      const [sx, sy] = this.scr(J.x, J.y);
      L.push({ k: (J.x + J.y) * 8, tipo: 'jugador', o: J, sx, sy });
    }
    if (Juego.chispa) {
      const C = Juego.chispa, [sx, sy] = this.scr(C.x, C.y);
      if (this.visible(sx, sy)) L.push({ k: (C.x + C.y) * 8, tipo: 'chispa', o: C, sx, sy });
    }
    L.sort((a, b) => a.k - b.k);
    for (const it of L) {
      if (it.tipo === 'decor') this.decor(ctx, it.o, it.sx, it.sy, t);
      else if (it.tipo === 'enemigo') this.cangrejo(ctx, it.o, it.sx, it.sy, t);
      else if (it.tipo === 'chispa') this.chispa(ctx, it.o, it.sx, it.sy);
      else if (it.tipo === 'estela') {
        const s = it.o, cv = SP.estela[s.vista][s.volteado ? 'v' : 'n'];
        ctx.globalAlpha = s.t / 0.25 * 0.55;
        ctx.drawImage(cv, it.sx - Math.floor(cv.width / 2), it.sy - cv.height + 2);
        ctx.globalAlpha = 1;
      } else this.jugador(ctx, it.o, it.sx, it.sy, t);
    }

    this.proyectiles(ctx);
    this.efectos(ctx, t);
    if (Mundo.faro) this.haz(ctx, t);
    this.particulas(ctx);
    if (Mundo.nieve) this.nieve(ctx, t);
    this.barras(ctx);
    this.numeros(ctx);
  },

  // El haz del faro: gira despacio, a la altura del farol, y el farol destella cuando apunta hacia ti.
  haz(ctx, t) {
    const F = Mundo.faro, a = t * 0.5, [fx, fy0] = this.scr(F.x, F.y), fy = fy0 - F.z;
    if (!this.visible(fx, fy, 320)) return;
    const c = Math.cos(a), s = Math.sin(a), largo = 28, ancho = 0.12;
    const fin = q => { const [x, y] = this.scr(F.x + c * largo - s * q, F.y + s * largo + c * q); return [x, y - F.z]; };
    const [x1, y1] = fin(-largo * ancho), [x2, y2] = fin(largo * ancho), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(fx, fy, mx, my);
    g.addColorStop(0, 'rgba(255,226,150,0.34)');
    g.addColorStop(0.5, 'rgba(255,226,150,0.12)');
    g.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(fx, fy - 1); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(fx, fy + 1); ctx.closePath();
    ctx.fill();
    // destello: más fuerte cuando el haz baja hacia la pantalla
    const k = Math.pow(Math.max(0, Math.cos(a - Math.PI / 4)), 6);
    if (k > 0.02) {
      ctx.globalAlpha = k;
      ctx.drawImage(brillo(44, '#ffe9a0'), fx - 44, fy - 22);
      ctx.drawImage(brillo(14, '#ffffff'), fx - 14, fy - 7);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  // Nieve que cae: copos atados al mundo (se mueven con la cámara) y unos pocos más cerca, que van más deprisa.
  nieve(ctx, t) {
    if (!this.copos) {
      const rng = generadorSemilla(7);
      this.copos = [];
      for (let i = 0; i < 110; i++) {
        const cerca = i % 5 === 0;
        this.copos.push({ x: rng() * 2000, y: rng() * 2000, v: (cerca ? 20 : 9) + rng() * 8, f: rng() * 6.28, cerca,
          a: cerca ? 0.9 : 0.35 + rng() * 0.45, tam: cerca ? 2 : 1 });
      }
    }
    const W = this.W + 8, H = this.H + 8;
    ctx.fillStyle = '#eef3fa';
    for (const c of this.copos) {
      const par = c.cerca ? 1.3 : 1;
      let x = (c.x + t * 5 + Math.sin(t * 0.8 + c.f) * 5 - this.cx * par) % W, y = (c.y + t * c.v - this.cy * par) % H;
      if (x < 0) x += W;
      if (y < 0) y += H;
      ctx.globalAlpha = c.a;
      ctx.fillRect(Math.round(x) - 4, Math.round(y) - 4, c.tam, c.tam);
    }
    ctx.globalAlpha = 1;
  },

  decor(ctx, o, sx, sy, t) {
    if (o.tipo === 'baliza') {
      const b = o.baliza, cv = Props.baliza(b.encendida);
      ctx.drawImage(sombra(8), sx - 9, sy - 4);
      ctx.drawImage(cv, sx - Math.floor(cv.width / 2), sy - cv.height + 2);
      if (b.brillo > 0.02) {
        const ly = sy - cv.height + 9; // centro del cristal del farol
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = b.brillo * (0.8 + 0.2 * Math.sin(t * 5));
        ctx.drawImage(brillo(26, '#ffe9a0'), sx - 26, ly - 13);
        ctx.drawImage(brillo(10, '#ffffff'), sx - 10, ly - 5);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
      return;
    }
    if (o.tipo === 'npc') { this.vecino(ctx, o.npc, sx, sy); return; }
    ctx.drawImage(o.cv, sx - o.ax, sy - o.ay);
    if (o.brillos) {
      // ventanas, farolillos y la forja: brillan encima del dibujo
      ctx.globalCompositeOperation = 'lighter';
      const f = o.x * 7 + o.y * 3;
      for (const [dx, dy, r, color, k] of o.brillos) {
        ctx.globalAlpha = 0.85 * this.parpadeo(k, t, f + dx);
        ctx.drawImage(brillo(r, color), sx + dx - r, sy + dy - r / 2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  },
  // Un vecino: respira (o martillea, si es el herrero) y mira hacia el personaje.
  vecino(ctx, n, sx, sy) {
    const S = Vecinos.sprites(n.id).marcos[n.marco || 0], cv = n.volteado ? S.v : S.n;
    ctx.drawImage(sombra(6), sx - 7, sy - 4);
    ctx.drawImage(cv, Math.round(sx - cv.width / 2), sy - cv.height + 2);
  },

  jugador(ctx, J, sx, sy, t) {
    const SP = Juego.SP;
    let vista = J.vista, volteado = J.volteado;
    if (J.estado === 'remolino') { const k = Math.floor(J.t / 0.055) % 4; vista = k < 2 ? 'frente' : 'espalda'; volteado = k % 2 === 1; }
    const set = SP[vista];
    let m;
    if (J.moviendo && J.estado !== 'remolino' && J.estado !== 'muerto') m = set.paso[Math.floor(J.paso * 2.6) % 4];
    else m = set.quieto[J.estado === 'muerto' ? 0 : Math.floor(t * 1.5) % 2];
    const cv = volteado ? m.v : m.n;
    let ox = 0, oy = 0;
    if (J.estado === 'golpeando') {
      const p = J.t / J.durGolpe, k = p < 0.5 ? p * 2 : (1 - p) * 2;
      ox = Math.round((J.dir[0] - J.dir[1]) * 1.6 * k);
      oy = Math.round((J.dir[0] + J.dir[1]) * 1.0 * k);
    }
    const x = Math.round(sx - cv.width / 2 + ox), y = sy - cv.height + 2 + oy;
    ctx.drawImage(sombra(7), sx - 8, sy - 4);
    if (J.estado === 'muerto') {
      const p = Math.min(1, J.t / 0.5), h = Math.max(4, Math.round(cv.height * (1 - 0.6 * p)));
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, J.t - 1.8));
      ctx.drawImage(cv, x, sy - h + 2, cv.width, h);
      ctx.globalAlpha = 1;
      return;
    }
    if (J.invul > 0 && J.estado !== 'esquivando' && Math.floor(t * 16) % 2) ctx.globalAlpha = 0.45;
    const agua = Mundo.terreno(J.x, J.y) === 1;
    if (agua) {
      const corte = 5;
      ctx.drawImage(cv, 0, 0, cv.width, cv.height - corte, x, y, cv.width, cv.height - corte);
      ctx.fillStyle = 'rgba(200,232,242,0.85)';
      const r = 7 + Math.round(Math.sin(t * 6));
      for (let a = 0; a < 6.283; a += 0.35) ctx.fillRect(Math.round(sx + Math.cos(a) * r), Math.round(sy - corte + 2 + Math.sin(a) * r * 0.4), 1, 1);
    } else ctx.drawImage(cv, x, y);
    if (J.flash > 0) {
      ctx.globalAlpha = Math.min(1, J.flash * 5) * 0.75;
      ctx.drawImage(SP.herido[vista][volteado ? 'v' : 'n'], x, y);
    }
    ctx.globalAlpha = 1;
    // Escudo de Luz: burbuja dorada que parpadea cuando está a punto de apagarse
    if (J.escudo > 0 && !(J.tEscudo < 1.5 && Math.floor(t * 8) % 2)) {
      ctx.globalAlpha = 0.6 + 0.2 * Math.sin(t * 6);
      ctx.drawImage(SP.escudo, sx - 15, sy - 34);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35;
      ctx.drawImage(brillo(20, '#ffd75e'), sx - 20, sy - 25);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    // la radiobaliza del cinturón parpadea en rojo si hay un élite cerca
    if (vista === 'frente' && Juego.enemigos.some(e => e.elite && Juego.despierto(e) && Juego.dist(J, e) < 9) && Math.floor(t * 4) % 2) {
      const col = volteado ? cv.width - 1 - 13 : 13;
      ctx.fillStyle = '#ffb0a0';
      ctx.fillRect(x + col, y + 19, 1, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(brillo(6, '#ff4a3a'), x + col - 6, y + 19 - 3);
      ctx.globalCompositeOperation = 'source-over';
    }
  },

  cangrejo(ctx, e, sx, sy, t) {
    const SP = Juego.SP, S = e.elite ? SP.elite : SP.cangrejo;
    if (e.estado === 'enterrado' || e.estado === 'despertando') {
      const jx = e.estado === 'despertando' ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
      ctx.drawImage(SP.montoncito, sx - 7 + jx, sy - 4);
      if (e.parpadeo > 0 || e.estado === 'despertando') ctx.drawImage(S.ojos, sx - 3 + jx, sy - 7);
      return;
    }
    if (e.estado === 'muriendo') {
      // sin sangre: se vuelve bruma, sube un poco y se deshace
      const p = Math.min(1, e.t / 0.75), cv = e.t < 0.07 ? S.blanco : S.bruma[Math.min(7, Math.floor(p * 8))];
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(sombra(e.elite ? 8 : 7), sx - (e.elite ? 9 : 8), sy - 4);
      ctx.globalAlpha = e.t < 0.07 ? 1 : 0.9;
      ctx.drawImage(cv, sx - Math.floor(cv.width / 2), sy - cv.height + 2 - Math.round(p * 8));
      ctx.globalAlpha = 1;
      return;
    }
    ctx.drawImage(sombra(e.elite ? 8 : 7), sx - (e.elite ? 9 : 8), sy - 4);
    if (e.elite) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 5);
      ctx.drawImage(SP.aura, sx - 15, sy - 7);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 5);
      ctx.drawImage(brillo(18, '#b04ad0'), sx - 18, sy - 14);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      if (Math.random() < 0.15) Juego.particula(e.x + azarEntre(-0.4, 0.4), e.y + azarEntre(-0.4, 0.4), 4, 0, 0, 18, 0.6, '#c060f0', { aditivo: true });
    }
    let cv = S.a, ox = 0, oy = 0;
    const w = cv.width, h = cv.height;
    if (e.estado === 'emergiendo') {
      const vis = Math.max(1, Math.ceil(h * Math.min(1, e.t / 0.5)));
      ctx.drawImage(S.a, 0, 0, w, vis, sx - Math.floor(w / 2), sy - vis + 2, w, vis);
      return;
    }
    if (e.estado === 'preparando') { oy = -1; ox = Math.floor(t * 40) % 2 ? 1 : 0; }
    else if (e.estado === 'atacando') { cv = S.c; ox = Math.round(e.ladoX * 2 * (1 - e.t / 0.35)); }
    else if (e.estado === 'enganchado') cv = S.c;
    else if (e.estado !== 'aturdido') cv = Math.floor(t * 12 + e.angulo * 3) % 2 ? S.a : S.b;
    const x = sx - Math.floor(w / 2) + ox, y = sy - h + 2 + oy;
    ctx.drawImage(cv, x, y);
    if (e.flash > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(S.blanco, x, y); ctx.globalAlpha = 1; }
    if (e.estado === 'preparando' && e.t > 0.15) {
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(sx - 1, y - 6, 2, 3);
      ctx.fillRect(sx - 1, y - 2, 2, 1);
    }
    if (e.escudo > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(SP.burbuja, sx - 13, sy - 20); ctx.globalAlpha = 1; }
    if (e.estado === 'aturdido') {
      ctx.fillStyle = '#ffe07a';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + i * 2.09;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 6), Math.round(y - 3 + Math.sin(a) * 2), 1, 1);
      }
    }
  },

  // Chispa: de perfil, con cuatro pasos al trotar; se sienta si el personaje se para un rato.
  chispa(ctx, C, sx, sy) {
    const S = Juego.SP.chispa, fase = Math.floor(C.paso * 2.2) % 4;
    let m;
    if (C.ladra > 0) m = Math.floor(C.ladra * 9) % 2 ? S.ladra : S.quieto;
    else if (C.moviendo) m = [S.pasoA, S.quieto, S.pasoB, S.quieto][fase];
    else m = C.quieta > 1.5 ? S.sentada : S.quieto;
    const cv = C.derecha ? m.n : m.v;
    const x = Math.round(sx - cv.width / 2), y = sy - cv.height + 2 - (C.moviendo && fase % 2 === 0 ? 1 : 0);
    ctx.drawImage(sombra(5), sx - 6, sy - 3);
    if (Mundo.terreno(C.x, C.y) === 1) {
      // en el agua solo asoman el lomo y la cabeza
      const corte = 3;
      ctx.drawImage(cv, 0, 0, cv.width, cv.height - corte, x, y + 1, cv.width, cv.height - corte);
    } else ctx.drawImage(cv, x, y);
    if (C.lleva) {
      // un doblón en la boca
      ctx.fillStyle = '#f2d23c';
      ctx.fillRect(C.derecha ? x + 14 : x + 1, y + 5, 2, 2);
      ctx.fillStyle = '#fff6b0';
      ctx.fillRect(C.derecha ? x + 14 : x + 1, y + 5, 1, 1);
    }
  },

  proyectiles(ctx) {
    const J = Juego.J;
    for (const p of Juego.proyectiles) {
      const [sx, sy] = this.scr(p.x, p.y);
      if (p.tipo === 'virote') {
        const [tx, ty] = this.scr(p.x - p.dx * 0.55, p.y - p.dy * 0.55);
        this.linea(ctx, tx, ty - 12, sx, sy - 12, '#8a5a32', 1);
        ctx.fillStyle = '#eef1f5';
        ctx.fillRect(sx - 1, sy - 13, 2, 2);
      } else {
        const [jx, jy] = this.scr(J.x, J.y), hx = jx + (J.volteado ? 7 : -7), hy = jy - 15;
        const dx = sx - hx, dy = sy - 12 - hy, n = Math.max(1, Math.floor(Math.hypot(dx, dy) / 3));
        for (let i = 0; i <= n; i++) {
          ctx.fillStyle = i % 2 ? '#8a919c' : '#dfe3ea';
          ctx.fillRect(Math.round(hx + dx * i / n), Math.round(hy + dy * i / n), 2, 1);
        }
        ctx.fillStyle = '#dfe3ea';
        ctx.fillRect(sx - 2, sy - 15, 1, 4);
        ctx.fillRect(sx - 1, sy - 11, 3, 1);
        ctx.fillRect(sx + 2, sy - 13, 1, 2);
      }
    }
  },

  // Línea de píxeles gruesa (sin suavizado).
  linea(ctx, x0, y0, x1, y1, color, g) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    ctx.fillStyle = color;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1, o = Math.floor((g - 1) / 2);
    let err = dx + dy, n = 0;
    for (;;) {
      ctx.fillRect(x0 - o, y0 - o, g, g);
      if ((x0 === x1 && y0 === y1) || ++n > 2000) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  },

  efectos(ctx, t) {
    const J = Juego.J;
    for (const f of Juego.efectos) {
      const p = Math.min(1, f.t / f.dur);
      if (f.tipo === 'tajo') {
        const a0 = f.ang - f.arco / 2 * Math.PI / 180, a1 = f.ang + f.arco / 2 * Math.PI / 180;
        const lead = a0 + (a1 - a0) * Math.min(1, p * 1.35), cola = Math.max(a0, lead - (a1 - a0) * 0.65);
        ctx.globalAlpha = 1 - p * 0.5;
        for (let a = cola; a <= lead; a += 0.045) {
          const k = (a - cola) / Math.max(0.001, lead - cola);
          for (const [R, z] of [[f.radio, 12], [f.radio * 0.8, 13]]) {
            const [px, py] = this.scr(J.x + Math.cos(a) * R, J.y + Math.sin(a) * R);
            ctx.fillStyle = k > 0.75 ? '#ffffff' : k > 0.4 ? '#dce6f2' : '#8a9ab4';
            ctx.fillRect(px, py - z, k > 0.75 && R === f.radio ? 2 : 1, R === f.radio ? 2 : 1);
          }
        }
        ctx.globalAlpha = 1;
      } else if (f.tipo === 'anillo') {
        const R = 0.5 + 1.7 * p, k = 1 - p, [jx, jy] = this.scr(J.x, J.y);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * k;
        ctx.drawImage(brillo(46, '#8aa8e8'), jx - 46, jy - 29);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = k;
        for (let a = 0; a < 6.283; a += 0.05) {
          for (const [r, z, g] of [[R, 6, 2], [R * 0.8, 10, 1]]) {
            const [px, py] = this.scr(J.x + Math.cos(a) * r, J.y + Math.sin(a) * r);
            ctx.fillStyle = (Math.floor(a * 3 + t * 30) % 3) ? '#eef1f6' : '#9aa2ae';
            ctx.fillRect(px, py - z, 2, g);
          }
        }
        for (let i = 0; i < 3; i++) {
          const b = t * 18 + i * 2.09;
          for (let s = 0; s < 11; s++) {
            const a = b - s * 0.1, [px, py] = this.scr(J.x + Math.cos(a) * 1.45, J.y + Math.sin(a) * 1.45);
            ctx.fillStyle = s < 3 ? '#ffffff' : s < 7 ? '#dce6f2' : '#8a9ab4';
            ctx.fillRect(px, py - 12 - (s % 2), 2, 2);
          }
        }
        ctx.globalAlpha = 1;
      } else if (f.tipo === 'rayo') {
        const [ax, ay] = this.scr(f.x, f.y), [bx, by] = this.scr(f.x + f.ux * f.largo, f.y + f.uy * f.largo);
        const k = 1 - p, temblor = Math.floor(t * 40) % 2;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35 * k;
        this.linea(ctx, ax, ay - 16, bx, by - 12, '#ffb84a', 7 + temblor);
        ctx.globalAlpha = 0.7 * k;
        this.linea(ctx, ax, ay - 16, bx, by - 12, '#ffe9a0', 4);
        ctx.globalAlpha = k;
        this.linea(ctx, ax, ay - 16, bx, by - 12, '#ffffff', 2);
        ctx.globalAlpha = k;
        ctx.drawImage(brillo(18, '#ffe07a'), ax - 18, ay - 16 - 9);
        ctx.drawImage(brillo(22, '#ffcc66'), bx - 22, by - 12 - 11);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      } else if (f.tipo === 'destello') {
        const [sx, sy] = this.scr(f.x, f.y), R = 10 + 70 * p;
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = '#ffe07a';
        for (let a = 0; a < 6.283; a += 0.04) ctx.fillRect(Math.round(sx + Math.cos(a) * R), Math.round(sy + Math.sin(a) * R * 0.5), 2, 1);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(brillo(40, '#ffe9a0'), sx - 40, sy - 40);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      } else if (f.tipo === 'escudo') {
        const R = 0.4 + 1.1 * p, k = 1 - p;
        ctx.globalAlpha = k;
        for (let a = 0; a < 6.283; a += 0.06) {
          const [px, py] = this.scr(J.x + Math.cos(a) * R, J.y + Math.sin(a) * R);
          ctx.fillStyle = Math.floor(a * 4 + t * 20) % 3 ? '#ffe07a' : '#fff6d2';
          ctx.fillRect(px, py - 4, 2, 1);
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5 * k;
        ctx.drawImage(brillo(30, '#ffd75e'), Math.round(this.scr(J.x, J.y)[0] - 30), Math.round(this.scr(J.x, J.y)[1] - 30));
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      } else if (f.tipo === 'corazones') {
        // al acariciar a Chispa: tres corazones que suben
        const ic = IconosAccion.get('chispa'), [sx, sy] = this.scr(f.x, f.y);
        for (let i = 0; i < 3; i++) {
          const q = (f.t - i * 0.2) / 0.9;
          if (q <= 0 || q >= 1) continue;
          ctx.globalAlpha = 1 - q * q;
          ctx.drawImage(ic, Math.round(sx - 4 + (i - 1) * 8 + Math.sin(f.t * 6 + i * 2) * 2), Math.round(sy - 24 - q * 20));
        }
        ctx.globalAlpha = 1;
      } else if (f.tipo === 'nivel') {
        const [sx, sy] = this.scr(J.x, J.y), k = 1 - p;
        ctx.globalCompositeOperation = 'lighter';
        for (const [w, a] of [[16, 0.18], [9, 0.3], [4, 0.5]]) {
          ctx.globalAlpha = a * k;
          ctx.fillStyle = '#ffd75e';
          ctx.fillRect(sx - w / 2, sy - 90, w, 90);
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  },

  particulas(ctx) {
    for (const pase of [false, true]) {
      if (pase) ctx.globalCompositeOperation = 'lighter';
      for (const p of Juego.particulas) {
        if (p.aditivo !== pase) continue;
        const [sx, sy] = this.scr(p.x, p.y);
        if (!this.visible(sx, sy, 10)) continue;
        ctx.globalAlpha = Math.max(0, 1 - p.t / p.vida);
        ctx.fillStyle = p.color;
        ctx.fillRect(sx, Math.round(sy - p.z), p.tam, p.tam);
      }
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
  },

  barras(ctx) {
    for (const e of Juego.enemigos) {
      if (!Juego.despierto(e) || (e.vida >= e.vidaMax && !e.elite)) continue;
      const [sx, sy] = this.scr(e.x, e.y), w = e.elite ? 22 : 14, x = sx - w / 2, y = sy - 20;
      ctx.fillStyle = '#120a12';
      ctx.fillRect(x - 1, y - 1, w + 2, 4);
      ctx.fillStyle = e.elite ? '#c03ae0' : '#e0343c';
      ctx.fillRect(x, y, Math.max(1, Math.round(w * e.vida / e.vidaMax)), 2);
    }
  },

  numeros(ctx) {
    for (const n of Juego.numeros) {
      const [sx, sy] = this.scr(n.x, n.y), p = n.t / 0.9, sube = 20 * (1 - (1 - p) * (1 - p));
      ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
      Fuente.dibujar(ctx, n.texto, sx + n.dx, sy - n.z - sube, n.color, '#1a0e0a', n.grande ? 2 : 1, 'c');
    }
    ctx.globalAlpha = 1;
  },

  // Nombres de los objetos del suelo, en el color de su rareza (después de la viñeta, para que se lean).
  etiquetas(ctx) {
    const J = Juego.J, usados = [];
    const poner = (sx, sy, texto, color) => {
      const w = Fuente.ancho(texto) + 6, h = 11;
      let x = Math.round(sx - w / 2), y = Math.round(sy);
      for (let k = 0; k < 6 && usados.some(r => x < r[0] + r[2] && r[0] < x + w && y < r[1] + r[3] && r[1] < y + h); k++) y -= 12;
      usados.push([x, y, w, h]);
      ctx.fillStyle = 'rgba(10,8,14,0.8)';
      ctx.fillRect(x, y, w, h);
      Fuente.dibujar(ctx, texto, x + 3, y + 2, color);
    };
    for (const o of Juego.suelo) {
      if (o.t < 0.45) continue;
      const [sx, sy] = this.scr(o.x, o.y);
      if (!this.visible(sx, sy, 0) || Juego.dist(J, o) > 10) continue;
      if (o.tipo === 'arma') poner(sx, sy - 22, o.valor.nombre, RAREZAS[o.valor.rareza].color);
      else if (o.tipo === 'doblones') poner(sx, sy - 18, textoDoblones(o.valor), '#f2e2b0');
      else poner(sx, sy - 18, 'Poción', '#ff8a8a');
    }
    for (const b of Mundo.balizas) {
      const d = Juego.dist(J, b);
      if (b.encendida || d > 4.5) continue;
      const [sx, sy] = this.scr(b.x, b.y);
      poner(sx, sy - 50, 'Quédate junto a la baliza para encenderla', '#ffe07a');
    }
    if (Mundo.cartel && Juego.dist(J, Mundo.cartel) < 3.5) {
      const [sx, sy] = this.scr(Mundo.cartel.x, Mundo.cartel.y);
      poner(sx, sy - 26, Mundo.cartel.texto, '#f2ece0');
    }
    // los nombres de los vecinos cercanos, y una exclamación sobre el que tiene algo que contarte
    const m = MISIONES[Juego.mision], t = Juego.tiempo;
    for (const n of Mundo.npcs) {
      const [sx, sy] = this.scr(n.x, n.y), alto = Vecinos.sprites(n.id).marcos[0].n.height;
      if (!this.visible(sx, sy, 0)) continue;
      const nombre = VECINOS[n.id].corto;
      if (Juego.dist(J, n) < 5.5) poner(sx, sy - alto - 12, nombre[0].toUpperCase() + nombre.slice(1), '#c8f0c0');
      if (m && m.tipo === 'hablar' && m.dato === n.id) {
        const by = Math.round(sy - alto - 34 + Math.abs(Math.sin(t * 4)) * -5);
        Fuente.dibujar(ctx, '!', sx + 1, by, '#ffd75e', '#2a1606', 2, 'c');
      }
    }
    // bocadillo cuando Chispa ladra
    const C = Juego.chispa;
    if (C && C.burbuja > 0) {
      const [sx, sy] = this.scr(C.x, C.y), w = Fuente.ancho(C.texto) + 8, x = Math.round(sx - w / 2), y = sy - 32;
      ctx.globalAlpha = Math.min(1, C.burbuja * 4);
      ctx.fillStyle = '#1a1420';
      ctx.fillRect(x - 1, y - 1, w + 2, 13);
      ctx.fillStyle = '#f2ece0';
      ctx.fillRect(x, y, w, 11);
      ctx.fillRect(sx - 1, y + 11, 3, 1);
      ctx.fillRect(sx, y + 12, 1, 1);
      Fuente.dibujar(ctx, C.texto, x + 4, y + 2, '#1a1420');
      ctx.globalAlpha = 1;
    }
  },
};
