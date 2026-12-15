'use strict';
/* Dibujo del mundo: suelo, agua, decorado, personajes, Chispa, efectos de las habilidades, textos flotantes y la
   oscuridad de las cuevas. */

// Agujero de luz para la oscuridad de las cuevas: una elipse que se apaga hacia el borde con un tramado de píxeles.
const _mascaras = new Map();
function mascaraLuz(r) {
  let c = _mascaras.get(r);
  if (c) return c;
  const w = r * 2, h = Math.round(r * 1.3), P = new Px(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x + 0.5 - r) / r, dy = (y + 0.5 - h / 2) / (h / 2), a = 1 - suave(0.3, 1, Math.sqrt(dx * dx + dy * dy));
      const q = Math.min(1, Math.floor(a * 5 + BAYER4[(y % 4) * 4 + (x % 4)] / 16) / 5);
      if (q > 0) P.set(x, y, [0, 0, 0, Math.round(q * 255)]);
    }
  }
  c = P.lienzo();
  _mascaras.set(r, c);
  return c;
}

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
    if (Mundo.mapa.arena) this.aguaArena(ctx, t);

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

    // efectos pegados al suelo: el aro del tenazazo de Pinzas de Hierro y el de las explosiones
    for (const e of Juego.enemigos) {
      if (!e.unico || e.estado !== 'preparando') continue;
      const [sx, sy] = this.scr(e.x, e.y), cv = SP.anilloRojo;
      ctx.globalAlpha = Math.floor(t * (6 + e.t * 18)) % 2 ? 0.9 : 0.45;
      ctx.drawImage(cv, sx - cv.width / 2, sy - cv.height / 2);
      ctx.globalAlpha = 1;
    }
    for (const f of Juego.efectos) {
      if (f.tipo === 'explosion' && !f.hecho) {
        const [sx, sy] = this.scr(f.x, f.y), p = f.t / f.dur, cv = SP.anilloRojo;
        ctx.globalAlpha = Math.floor(t * (6 + p * 14)) % 2 ? 0.9 : 0.45;
        ctx.drawImage(cv, sx - cv.width / 2, sy - cv.height / 2);
        ctx.globalAlpha = 1;
      }
    }
    // la tela pegajosa de Doña Ochopatas
    this.telasSuelo(ctx);
    // dónde caerá cada botella de los contrabandistas (parpadea más deprisa cuanto más cerca está de caer), y su sombra
    for (const p of Juego.proyectiles) {
      if (p.tipo !== 'botella') continue;
      const [sx, sy] = this.scr(p.tx, p.ty), k = p.t / p.dur, cv = SP.anilloBotella;
      ctx.globalAlpha = Math.floor(t * (8 + k * 18)) % 2 ? 0.95 : 0.5;
      ctx.drawImage(cv, sx - cv.width / 2, sy - cv.height / 2);
      ctx.globalAlpha = 1;
      const [bx, by] = this.scr(p.x, p.y);
      ctx.drawImage(sombra(2), bx - 3, by - 2);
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

    // el fuego de las bengalas, los cepos y los picos de la onda sísmica (habilidades.js)
    this.sueloHab(ctx, t);

    // en la gruta del Capitán: los huecos de las olas y los avisos rojos de sus ataques
    if (Mundo.mapa.arena) this.avisosArena(ctx, t);
    if (Mundo.mapa.guarida) this.avisosBestia(ctx, t);

    // objetos en el suelo
    for (const o of Juego.suelo) {
      const p = Math.min(1, o.t / 0.4), x = o.x0 + (o.x - o.x0) * p, y = o.y0 + (o.y - o.y0) * p;
      const [sx, sy] = this.scr(x, y);
      if (!this.visible(sx, sy)) continue;
      const z = Math.round(Math.sin(Math.PI * p) * 14);
      const cv = o.tipo === 'objeto' ? Juego.sueloObjeto(o.valor) : SP.suelo[o.tipo];
      const rar = o.tipo === 'objeto' ? o.valor.rareza : 'comun';
      if (rar !== 'comun') {
        const r = { magico: 14, raro: 16, epico: 17, conjunto: 17, legendario: 18 }[rar];
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 4 + o.x);
        ctx.drawImage(brillo(r, RAREZAS[rar].color), sx - r, sy - Math.round(r * 0.65) - z);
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
      // lo que está pintado en el suelo (las telarañas) va debajo de todo
      L.push({ k: o.suelo ? -1e9 : o.clave, tipo: 'decor', o, sx, sy });
    }
    for (const e of Juego.enemigos) {
      const [sx, sy] = this.scr(e.x, e.y);
      if (!this.visible(sx, sy)) continue;
      // el Capitán en su cubierta se dibuja justo después del barco (y la borda le tapa las piernas)
      const extra = e.estado === 'enterrado' || e.estado === 'despertando' ? -6 : e.estado === 'esperando' ? 1 : 0;
      L.push({ k: (e.x + e.y) * 8 + extra, tipo: 'enemigo', o: e, sx, sy });
    }
    // las olas del Capitán cruzan la gruta de lado a lado: tapan lo que queda detrás y las tapa lo de delante
    const A = Mundo.mapa.arena;
    if (A) for (const o of A.olas) L.push({ k: (A.x + A.y - o.f * Math.SQRT2) * 8, tipo: 'ola', o });
    for (const p of Juego.proyectiles) if (p.tipo === 'olaAncla') L.push({ k: (p.x + p.y) * 8, tipo: 'olaAncla', o: p });
    for (const s of Juego.estelas) {
      const [sx, sy] = this.scr(s.x, s.y);
      L.push({ k: (s.x + s.y) * 8 - 0.1, tipo: 'estela', o: s, sx, sy });
    }
    if (!Escena.sinHeroe()) {
      const [sx, sy] = this.scr(J.x, J.y);
      L.push({ k: (J.x + J.y) * 8, tipo: 'jugador', o: J, sx, sy });
    }
    if (Escena.activa) Escena.ponerEnLista(L);
    if (Juego.chispa) {
      const C = Juego.chispa, [sx, sy] = this.scr(C.x, C.y);
      if (this.visible(sx, sy)) L.push({ k: (C.x + C.y) * 8, tipo: 'chispa', o: C, sx, sy });
    }
    L.sort((a, b) => a.k - b.k);
    for (const it of L) {
      if (it.tipo === 'decor') this.decor(ctx, it.o, it.sx, it.sy, t);
      else if (it.tipo === 'enemigo') this.enemigo(ctx, it.o, it.sx, it.sy, t);
      else if (it.tipo === 'chispa') this.chispa(ctx, it.o, it.sx, it.sy);
      else if (it.tipo === 'ola') this.ola(ctx, it.o, t);
      else if (it.tipo === 'olaAncla') this.olaAncla(ctx, it.o, t);
      else if (it.tipo === 'actor') Escena.dibujarActor(ctx, it.o, it.sx, it.sy, t);
      else if (it.tipo === 'estela') {
        const s = it.o, cv = SP.estela[s.vista][s.volteado ? 'v' : 'n'];
        ctx.globalAlpha = s.t / 0.25 * 0.55;
        ctx.drawImage(cv, it.sx - Math.floor(cv.width / 2), it.sy - cv.height + 2);
        ctx.globalAlpha = 1;
      } else this.jugador(ctx, it.o, it.sx, it.sy, t);
    }

    if (Mundo.oscuro) this.oscuridad(ctx, t);
    this.hacesBotin(ctx, t);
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
    // el haz llega más lejos cuando vences a un lugarteniente del Farero Negro
    const c = Math.cos(a), s = Math.sin(a), largo = Juego.jefes.capitan ? 40 : 28, ancho = 0.12;
    const fin = q => { const [x, y] = this.scr(F.x + c * largo - s * q, F.y + s * largo + c * q); return [x, y - F.z]; };
    const [x1, y1] = fin(-largo * ancho), [x2, y2] = fin(largo * ancho), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    ctx.globalCompositeOperation = 'lighter';
    // en la noche de la tormenta, la luz del faro parpadea y se apaga
    const fuerza = Escena.intensidadHaz();
    ctx.globalAlpha = fuerza;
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
      ctx.globalAlpha = k * fuerza;
      ctx.drawImage(brillo(44, '#ffe9a0'), fx - 44, fy - 22);
      ctx.drawImage(brillo(14, '#ffffff'), fx - 14, fy - 7);
    }
    ctx.globalAlpha = 1;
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
    if (o.tipo === 'cofre') {
      const [cv, ax, ay] = PropsCueva.cofre(o.cofre.abierto);
      ctx.drawImage(sombra(9), sx - 10, sy - 4);
      ctx.drawImage(cv, sx - ax, sy - ay);
      // un cofre cerrado destella de vez en cuando
      if (!o.cofre.abierto && Math.sin(t * 2.2 + o.x * 3) > 0.93) {
        ctx.fillStyle = '#fff6b0';
        ctx.fillRect(sx + 3, sy - 15, 1, 3);
        ctx.fillRect(sx + 2, sy - 14, 3, 1);
      }
      return;
    }
    // las zarzas de la guarida brotan del suelo, una tras otra
    if (o.crece !== undefined) {
      const k = Math.min(1, (Juego.tiempo - o.crece) / 0.3);
      if (k <= 0) return;
      const h = Math.max(1, Math.round(o.cv.height * k));
      ctx.drawImage(o.cv, 0, o.cv.height - h, o.cv.width, h, sx - o.ax, sy - o.ay + o.cv.height - h, o.cv.width, h);
      return;
    }
    if (o.cae !== undefined) {
      // las rocas del derrumbe caen del techo, una tras otra
      const falta = o.cae - Juego.tiempo;
      if (falta > 0.45) return;
      if (falta > 0) {
        ctx.globalAlpha = 0.5;
        ctx.drawImage(sombra(5), sx - 6, sy - 3);
        ctx.globalAlpha = 1;
        sy -= Math.round(falta * falta * 900);
      }
    }
    // los árboles y los muros altos que tapan al personaje se ven a través
    const trasp = o.tapa && this.tapaJugador(o, sx, sy);
    if (trasp) ctx.globalAlpha = 0.42;
    ctx.drawImage(o.cv, sx - o.ax, sy - o.ay);
    if (trasp) ctx.globalAlpha = 1;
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
  // Si un dibujo del decorado (que está delante) le tapa el cuerpo al personaje.
  tapaJugador(o, sx, sy) {
    const J = Juego.J;
    if (!J || Escena.sinHeroe() || J.x + J.y >= o.x + o.y) return false;
    const [jx, jy] = this.scr(J.x, J.y), x0 = sx - o.ax, y0 = sy - o.ay;
    if (!(jx > x0 + 3 && jx < x0 + o.cv.width - 3 && jy - 10 > y0 + 2 && jy - 22 < y0 + o.cv.height - 8)) return false;
    // solo si lo que tapa es el dibujo de verdad (no las esquinas vacías de su rectángulo), y si tapa la cabeza o el
    // pecho (si solo tapa los pies, el personaje se ve igual)
    return [[0, -25], [0, -19], [0, -14], [-5, -18], [5, -18]].some(([dx, dy]) => this.opaco(o.cv, jx + dx - x0, jy + dy - y0));
  },
  // ¿Hay algo pintado en ese punto de un dibujo? (la máscara de cada dibujo se saca una vez y se guarda)
  _mascaras: new WeakMap(),
  opaco(cv, x, y) {
    let m = this._mascaras.get(cv);
    if (!m) {
      try {
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, a = new Uint8Array(cv.width * cv.height);
        for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 60 ? 1 : 0;
        m = { a, w: cv.width, h: cv.height };
      } catch (e) { m = null; }
      this._mascaras.set(cv, m || { todo: true });
      m = this._mascaras.get(cv);
    }
    if (m.todo) return true;
    x = Math.round(x); y = Math.round(y);
    return x >= 0 && y >= 0 && x < m.w && y < m.h && m.a[y * m.w + x] === 1;
  },
  // En las cuevas todo está a oscuras: se tapa con negro y se abren agujeros de luz alrededor del personaje, de las
  // balizas encendidas, de los faroles y los cristales, de las botellas en vuelo y de los avisos de ataque en el suelo.
  oscuridad(ctx, t) {
    const W = this.W, H = this.H, J = Juego.J;
    let c = this._oscuro;
    if (!c || c.width !== W || c.height !== H) c = this._oscuro = crearLienzo(W, H);
    const o = c.getContext('2d');
    o.globalCompositeOperation = 'source-over';
    o.globalAlpha = 1;
    o.fillStyle = 'rgb(5,3,10)';
    o.fillRect(0, 0, W, H);
    o.globalCompositeOperation = 'destination-out';
    const luz = (sx, sy, r, a) => {
      if (a <= 0.02 || sx < -r || sy < -r || sx > W + r || sy > H + r) return;
      const m = mascaraLuz(r);
      o.globalAlpha = Math.min(1, a);
      o.drawImage(m, Math.round(sx - m.width / 2), Math.round(sy - m.height / 2));
    };
    // con un farol en la mano, el personaje alumbra más lejos
    const [jx, jy] = this.scr(J.x, J.y), rJ = 2 * Math.round((64 + 1.5 * Math.sin(t * 7.3) * Math.sin(t * 2.1)) * (1 + 0.22 * (J.s.farol || 0)));
    luz(jx, jy - 12, rJ, 1);
    for (const b of Mundo.balizas) { const [sx, sy] = this.scr(b.x, b.y); luz(sx, sy - 20, 130, b.brillo); }
    for (const l of Mundo.luces) { const [sx, sy] = this.scr(l.x, l.y); luz(sx, sy - (l.z || 0), 2 * Math.round(l.r * 0.8), this.parpadeo(l.k, t, l.fase)); }
    for (const k of Mundo.cofres) if (!k.abierto) { const [sx, sy] = this.scr(k.x, k.y); luz(sx, sy - 6, 20, 0.5); }
    for (const o of Juego.suelo) {
      if (o.tipo !== 'objeto' || o.valor.rareza === 'comun') continue;
      const [sx, sy] = this.scr(o.x, o.y);
      luz(sx, sy - 6, { magico: 24, raro: 32, epico: 36, conjunto: 36, legendario: 40 }[o.valor.rareza], 0.6);
    }
    for (const p of Juego.proyectiles) {
      const [sx, sy] = this.scr(p.x, p.y);
      if (p.tipo !== 'sismo') luz(sx, sy - (p.z || 12), p.tipo === 'bengala' ? 56 : 24, 0.8);
      if (p.tipo === 'olaAncla') for (const m of [p.muestras[2], p.muestras[14]]) {
        if (m.viva) { const [mx, my] = this.scr(p.ox + Math.cos(m.a) * p.R, p.oy + Math.sin(m.a) * p.R); luz(mx, my - 4, 24, 0.6); }
      }
      if (p.tipo === 'botella') { const [tx, ty] = this.scr(p.tx, p.ty); luz(tx, ty, 40, 0.9); }
    }
    for (const f of Juego.efectos) {
      const [sx, sy] = this.scr(f.x, f.y);
      if (f.tipo === 'explosion' && !f.hecho) luz(sx, sy, 110, 0.9);
      else if (f.luz) luz(sx, sy - (f.z || 0), f.luz, f.dur ? 1 - f.t / f.dur : 1);
    }
    for (const f of Juego.fuegos) {
      const [sx, sy] = this.scr(f.x, f.y);
      luz(sx, sy - 4, 2 * Math.round(f.r * 30), Math.min(1, (f.dur - f.t) * 2) * (0.85 + 0.15 * Math.sin(t * 19 + f.x)));
    }
    if (Mundo.mapa.arena) this.lucesArena(luz);
    if (Mundo.mapa.guarida) this.lucesBestia(luz);
    o.globalCompositeOperation = 'source-over';
    o.globalAlpha = 1;
    ctx.globalAlpha = Mundo.mapa.alfaOscuro || 0.9;
    ctx.drawImage(c, 0, 0);
    ctx.globalAlpha = 1;
    this.ojos(ctx, jx, jy - 12, rJ);
  },
  // Los ojos de las criaturas de la Bruma brillan en rosa y se ven incluso a oscuras (fuera de la luz del personaje).
  ojos(ctx, lx, ly, r) {
    ctx.fillStyle = '#ffb0f4';
    for (const e of Juego.enemigos) {
      if (e.estado === 'muriendo' || e.estado === 'emergiendo') continue;
      const [sx, sy] = this.scr(e.x, e.y);
      if (!this.visible(sx, sy, 10)) continue;
      const k = suave(0.55, 0.95, Math.hypot((sx - lx) / r, (sy - 15 - ly) / (r * 0.65)));
      if (k < 0.05) continue;
      const tapado = e.estado === 'enterrado' || e.estado === 'despertando', abre = e.parpadeo > 0 || e.estado === 'despertando';
      let pares = null;
      if (e.unico) pares = tapado ? [[-3, -7], [3, -7]] : [[-3, -18], [3, -18]];
      else if (e.tipo === 'cangrejo') { if (!tapado || abre) pares = tapado ? [[-2, -6], [2, -6]] : [[-2, -8], [2, -8]]; }
      else if (e.tipo === 'ahogado') { if (!tapado || abre) pares = tapado ? [[-2, -2], [1, -2]] : [[-2, -15], [1, -15]]; }
      else if (e.tipo === 'contrabandista') { if (!tapado) pares = e.ladoX < 0 ? [[-3, -15], [0, -15]] : [[-1, -15], [2, -15]]; }
      else if (e.tipo === 'capitan') { const z = Math.round(e.z || 0); pares = [[-4, -46 - z], [4, -46 - z]]; }
      // los del bosque: lobos, arañas (no las que cuelgan de su hilo) y bandidos aún bajo la Bruma
      else if (e.tipo === 'lobo') {
        if (tapado) { if (abre) pares = [[e.ladoX < 0 ? -6 : 5, -6]]; }
        else pares = this.ojosDe(Juego.SP.lobo[e.elite ? 'elite' : 'normal'].quieto, PAL_BOSQUE[e.elite ? 'loboElite' : 'lobo'].e, 3, e.ladoX < 0);
      } else if (e.tipo === 'arana') {
        if (!tapado) pares = this.ojosDe(Juego.SP.arana[e.elite ? 'elite' : 'normal'].paso[0], PAL_BOSQUE[e.elite ? 'aranaElite' : 'arana'].e, 3, e.ladoX < 0);
      } else if (e.tipo === 'bandido' && !tapado && !e.liberado) {
        const B = Juego.SP.bandido, f = (e.arco ? B.arco : B)[e.elite ? 'elite' : 'normal'].quieto[0];
        pares = this.ojosDe(e.ladoX < 0 ? f.v : f.n, PAL_BOSQUE[e.elite ? 'bandidoElite' : 'bandido'].e, 2, false);
      }
      if (!pares || !pares.length) continue;
      ctx.globalAlpha = k;
      for (const [dx, dy] of pares) ctx.fillRect(sx + dx, sy + dy, 1, 1);
    }
    ctx.globalAlpha = 1;
  },
  // Dónde tiene los ojos un dibujo (sus píxeles del color de los ojos), contados desde los pies; se busca una vez.
  ojosDe(cv, color, pie, volteado) {
    const M = this._ojosDe || (this._ojosDe = new Map());
    let r = M.get(cv);
    if (!r) {
      const [R, G, B] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      r = { n: [], v: [] };
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200 || d[i] !== R || d[i + 1] !== G || d[i + 2] !== B) continue;
        const px = (i / 4) % cv.width, py = Math.floor(i / 4 / cv.width), y = py - cv.height + pie, x0 = -Math.round(cv.width / 2);
        r.n.push([x0 + px, y]);
        r.v.push([x0 + cv.width - 1 - px, y]);
      }
      M.set(cv, r);
    }
    return volteado ? r.v : r.n;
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
    // invisible (Botas del Fugitivo, bombas de humo): apenas una silueta que tiembla
    if (J.invisible > 0) ctx.globalAlpha = 0.22 + 0.08 * Math.sin(t * 20);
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
    // la burbuja del Anillo del Náufrago: agua que tiembla y parpadea al acabarse
    if (J.burbuja > 0 && !(J.burbuja < 0.8 && Math.floor(t * 8) % 2)) {
      ctx.globalAlpha = 0.65 + 0.2 * Math.sin(t * 7);
      const e = Math.round(Math.sin(t * 9));
      ctx.drawImage(SP.burbujaAgua, sx - 15 - e, sy - 34 + e, 30 + 2 * e, 38 - 2 * e);
      ctx.globalAlpha = 1;
    }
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
  },

  // Pinzas de Hierro, el cangrejo gigante. Dormido, asoma de un montón de arena; despierto, anda despacio y levanta las
  // pinzas antes del tenazazo (el aro rojo del suelo, dibujado con los efectos del suelo, marca hasta dónde llega).
  pinzasHierro(ctx, e, sx, sy, t) {
    const S = Juego.SP.pinzas, w = S.a.width, h = S.a.height;
    if (e.estado === 'enterrado' || e.estado === 'despertando') {
      const jx = e.estado === 'despertando' ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
      ctx.drawImage(sombra(17), sx - 18, sy - 6);
      ctx.drawImage(S.asoma, sx - Math.floor(S.asoma.width / 2) + jx, sy - S.asoma.height - 4);
      ctx.drawImage(S.monton, sx - 18 + jx, sy - 9);
      return;
    }
    if (e.estado === 'muriendo') {
      const p = Math.min(1, e.t / 0.75), cv = e.t < 0.07 ? S.blanco : S.bruma[Math.min(7, Math.floor(p * 8))];
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(sombra(17), sx - 18, sy - 6);
      ctx.globalAlpha = e.t < 0.07 ? 1 : 0.9;
      ctx.drawImage(cv, sx - Math.floor(cv.width / 2), sy - cv.height + 3 - Math.round(p * 10));
      ctx.globalAlpha = 1;
      return;
    }
    ctx.drawImage(sombra(17), sx - 18, sy - 6);
    this.auraElite(ctx, e, sx, sy, t, 26);
    if (e.estado === 'emergiendo') {
      const vis = Math.max(1, Math.ceil(h * Math.min(1, e.t / 1.1)));
      ctx.drawImage(S.a, 0, 0, w, vis, sx - Math.floor(w / 2), sy - vis + 3, w, vis);
      return;
    }
    let cv = S.a, ox = 0, oy = 0;
    if (e.estado === 'preparando') { oy = -2; ox = Math.floor(t * 30) % 2 ? 1 : 0; }
    else if (e.estado === 'atacando') { cv = S.c; oy = 1; }
    else if (e.anda) cv = Math.floor(t * 5 + e.angulo) % 2 ? S.a : S.b;
    const x = sx - Math.floor(w / 2) + ox, y = sy - h + 3 + oy;
    ctx.drawImage(cv, x, y);
    if (e.flash > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(S.blanco, x, y); ctx.globalAlpha = 1; }
    if (e.estado === 'aturdido') {
      ctx.fillStyle = e.ciego ? (Math.floor(t * 10) % 2 ? '#ffffff' : '#fff6d2') : '#ffe07a';
      for (let i = 0; i < 4; i++) {
        const a = t * 5 + i * 1.57;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 11), Math.round(y - 2 + Math.sin(a) * 3), 1, 1);
      }
    }
  },
  cangrejo(ctx, e, sx, sy, t) {
    if (e.unico) { this.pinzasHierro(ctx, e, sx, sy, t); return; }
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
    if (e.elite) this.auraElite(ctx, e, sx, sy, t, 14);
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
    else if (e.estado !== 'aturdido' || e.ciego) cv = Math.floor(t * 12 + e.angulo * 3) % 2 ? S.a : S.b;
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
      ctx.fillStyle = e.ciego ? (Math.floor(t * 10) % 2 ? '#ffffff' : '#fff6d2') : '#ffe07a';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + i * 2.09;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 6), Math.round(y - 3 + Math.sin(a) * 2), 1, 1);
      }
    }
  },

  enemigo(ctx, e, sx, sy, t) {
    if (e.tipo === 'cangrejo') this.cangrejo(ctx, e, sx, sy, t);
    else if (e.tipo === 'capitan') this.capitan(ctx, e, sx, sy, t);
    else if (e.tipo === 'bestia') this.bestia(ctx, e, sx, sy, t);
    else if (e.tipo === 'lobo') this.lobo(ctx, e, sx, sy, t);
    else if (e.tipo === 'arana') this.arana(ctx, e, sx, sy, t);
    else if (e.tipo === 'bandido') this.bandido(ctx, e, sx, sy, t);
    else this.humano(ctx, e, sx, sy, t);
  },
  // El anillo morado de los élites, con su brillo a la altura del cuerpo (alto: dónde va el brillo, en píxeles).
  auraElite(ctx, e, sx, sy, t, alto) {
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 5);
    ctx.drawImage(Juego.SP.aura, sx - 15, sy - 7);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 5);
    ctx.drawImage(brillo(18, '#b04ad0'), sx - 18, sy - alto);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (Math.random() < 0.15) Juego.particula(e.x + azarEntre(-0.4, 0.4), e.y + azarEntre(-0.4, 0.4), 4, 0, 0, 18, 0.6, '#c060f0', { aditivo: true });
  },
  // Ondas en el agua alrededor de los pies.
  ondas(ctx, sx, sy, r, a) {
    ctx.fillStyle = `rgba(200,232,242,${a})`;
    for (let k = 0; k < 6.283; k += 0.35) ctx.fillRect(Math.round(sx + Math.cos(k) * r), Math.round(sy + Math.sin(k) * r * 0.4), 1, 1);
  },
  // Ahogados, contrabandistas y bandidos: los dibujos miran a la derecha y se voltean para ir a la izquierda. S0: otro
  // juego de dibujos (el de los ballesteros o el de los liberados de la Bruma).
  humano(ctx, e, sx, sy, t, S0) {
    const libre = e.liberado && e.estado === 'muriendo';
    const S = S0 || Juego.SP[e.tipo][libre && Juego.SP[e.tipo].libre ? 'libre' : e.elite ? 'elite' : 'normal'], izq = e.ladoX < 0, agua = Mundo.terreno(e.x, e.y) === 1;
    if (libre) {
      // liberado: aturdido un momento (con estrellas) y luego corre a casa, cada vez más lejos y más tenue
      const f = e.t < 0.7 ? S.quieto[0] : S.paso[Math.floor(e.t * 8) % 4], cv = izq ? f.v : f.n, y = sy - cv.height + 2;
      ctx.globalAlpha = Math.max(0, Math.min(1, (2.6 - e.t) / 0.6));
      ctx.drawImage(sombra(7), sx - 8, sy - 4);
      ctx.drawImage(cv, Math.round(sx - cv.width / 2), y);
      ctx.globalAlpha = 1;
      if (e.t < 0.9) {
        ctx.fillStyle = '#ffe07a';
        for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.09; ctx.fillRect(Math.round(sx + Math.cos(a) * 6), Math.round(y - 3 + Math.sin(a) * 2), 1, 1); }
      }
      return;
    }
    if (e.estado === 'enterrado' || e.estado === 'despertando') {
      const jx = e.estado === 'despertando' ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
      if (e.tipo === 'ahogado') {
        // bajo el agua solo se ven las ondas y, de vez en cuando, dos ojos
        this.ondas(ctx, sx, sy - 1, 3 + (t * 2.5 + e.angulo) % 4, 0.45);
        if (e.parpadeo > 0 || e.estado === 'despertando') {
          ctx.fillStyle = PAL[e.elite ? 'ahogadoElite' : 'ahogado'].e;
          ctx.fillRect(sx - 2 + jx, sy - 2, 1, 1); ctx.fillRect(sx + 1 + jx, sy - 2, 1, 1);
        }
      } else {
        // agachado junto a su farol, con los ojos cerrados: se le encienden al parpadear
        const f = e.parpadeo > 0 || e.estado === 'despertando' ? S.agachado : S.dormido, cv = izq ? f.v : f.n;
        ctx.drawImage(sombra(7), sx - 8, sy - 4);
        ctx.drawImage(cv, Math.round(sx - cv.width / 2) + jx, sy - cv.height + 2);
      }
      return;
    }
    if (e.estado === 'muriendo') {
      // sin sangre: se vuelve bruma, sube un poco y se deshace
      const p = Math.min(1, e.t / 0.75), b = S.quieto[0], cv = e.t < 0.07 ? (izq ? b.bv : b.b) : S.bruma[Math.min(7, Math.floor(p * 8))];
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(sombra(7), sx - 8, sy - 4);
      ctx.globalAlpha = e.t < 0.07 ? 1 : 0.9;
      ctx.drawImage(cv, sx - Math.floor(cv.width / 2), sy - cv.height + 2 - Math.round(p * 8));
      ctx.globalAlpha = 1;
      return;
    }
    if (e.estado === 'emergiendo' && e.tipo === 'ahogado') {
      // sale del agua poco a poco, cabeza primero
      const b = S.quieto[0], cv = izq ? b.v : b.n, w = cv.width, vis = Math.max(1, Math.ceil((cv.height - 5) * Math.min(1, e.t / 0.8)));
      ctx.drawImage(cv, 0, 0, w, vis, sx - Math.floor(w / 2), sy - 3 - vis, w, vis);
      this.ondas(ctx, sx, sy - 2, 6 + Math.sin(t * 8) * 1.5, 0.85);
      return;
    }
    if (!agua) ctx.drawImage(sombra(7), sx - 8, sy - 4);
    if (e.elite) this.auraElite(ctx, e, sx, sy, t, 24);
    let f = S.quieto[Math.floor(t * 1.6 + e.angulo) % 2], ox = 0;
    if (e.estado === 'emergiendo') f = e.t < 0.18 ? S.agachado : S.quieto[0];
    else if (e.estado === 'preparando') { f = S.arriba && !e.cuchillo ? S.arriba : S.quieto[0]; ox = Math.floor(t * 40) % 2; }
    else if (e.estado === 'apuntando') f = S.apunta;
    else if (e.estado === 'atacando') f = e.cuchillo ? S.cuchillo : S.ataque || S.lanza;
    else if (e.anda && (e.estado !== 'aturdido' || e.ciego) && e.estado !== 'enganchado') f = S.paso[Math.floor(e.paso * (e.tipo === 'ahogado' ? 3.4 : 2.8)) % 4];
    const cv = izq ? f.v : f.n, w = cv.width, corte = agua ? 5 : 0, h = cv.height - corte;
    const x = Math.round(sx - w / 2) + ox, y = sy - cv.height + 2;
    ctx.drawImage(cv, 0, 0, w, h, x, y, w, h);
    if (e.flash > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(izq ? f.bv : f.b, 0, 0, w, h, x, y, w, h); ctx.globalAlpha = 1; }
    if (agua) this.ondas(ctx, sx, sy - corte + 2, 7 + Math.round(Math.sin(t * 6 + e.angulo)), 0.85);
    // la Bruma que los posee: jirones morados (contrabandistas) o agua que gotea (ahogados)
    if (Math.random() < 0.08) {
      if (e.tipo !== 'ahogado') Juego.particula(e.x + azarEntre(-0.25, 0.25), e.y + azarEntre(-0.25, 0.25), 18, 0, 0, 10, 0.7, '#a35cf0', { aditivo: true });
      else Juego.particula(e.x + azarEntre(-0.3, 0.3), e.y + azarEntre(-0.3, 0.3), 12, 0, 0, -4, 0.4, '#7ec8e8', { g: 50 });
    }
    if ((e.estado === 'preparando' || e.estado === 'apuntando') && e.t > 0.12) {
      ctx.fillStyle = '#ff5a4a';
      ctx.fillRect(sx - 1, y - 7, 2, 3);
      ctx.fillRect(sx - 1, y - 3, 2, 1);
    }
    if (e.escudo > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(Juego.SP.burbuja, sx - 15, y - 4, 30, h + 8); ctx.globalAlpha = 1; }
    if (e.estado === 'aturdido') {
      ctx.fillStyle = e.ciego ? (Math.floor(t * 10) % 2 ? '#ffffff' : '#fff6d2') : '#ffe07a';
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
      } else if (p.tipo === 'botella') {
        // una botella verde que gira en el aire, con un rastro de Bruma
        const by = sy - Math.round(p.z), g = Math.floor(p.t * 16) % 4, n = [[0, -1], [1, -1], [1, 0], [1, 1]][g];
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5;
        ctx.drawImage(brillo(8, '#c060f0'), sx - 8, by - 4);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#1a1420'; ctx.fillRect(sx - 2, by - 2, 4, 4);
        ctx.fillStyle = '#4a9a5a'; ctx.fillRect(sx - 1, by - 1, 2, 2);
        ctx.fillStyle = '#9ad0a0'; ctx.fillRect(sx - 1, by - 1, 1, 1);
        ctx.fillStyle = '#c8a070'; ctx.fillRect(sx + n[0] * 2, by + n[1] * 2, 1, 1);
      } else if (p.tipo === 'gancho') {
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
      } else if (p.tipo === 'bengala') this.bengala(ctx, p, sx, sy);
      else if (p.tipo === 'saeta' || p.tipo === 'tela') this.proyectilBosque(ctx, p, sx, sy);
    }
  },

  // Los objetos raros, épicos y legendarios se anuncian desde lejos con un haz de luz de su color que sube del
  // suelo (se pinta encima de la oscuridad de las cuevas) y unas chispas que trepan por él.
  hacesBotin(ctx, t) {
    for (const o of Juego.suelo) {
      if (o.tipo !== 'objeto' || RAREZAS[o.valor.rareza].orden < 2 || o.t < 0.4) continue;
      const [sx, sy] = this.scr(o.x, o.y);
      if (!this.visible(sx, sy, 90)) continue;
      const leg = o.valor.rareza !== 'raro', alto = { raro: 44, epico: 58, conjunto: 58, legendario: 72 }[o.valor.rareza], col = RAREZAS[o.valor.rareza].color;
      const k = Math.min(1, (o.t - 0.4) / 0.4) * (0.75 + 0.25 * Math.sin(t * 3 + o.x * 2));
      const [cv, hilo] = this.hazLuz(alto, col);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = k;
      ctx.drawImage(cv, sx - 4, sy - 2 - alto);
      ctx.globalCompositeOperation = 'source-over';
      // el hilo del centro, en su color, para que se vea también sobre la arena clara
      ctx.globalAlpha = k * (leg ? 0.85 : 0.7);
      ctx.drawImage(hilo, sx, sy - 2 - alto);
      ctx.fillStyle = leg ? '#ffd8a8' : '#fff6c0';
      for (let i = 0; i < (leg ? 3 : 2); i++) {
        const f = (t * 0.6 + i / (leg ? 3 : 2) + o.x) % 1;
        ctx.globalAlpha = k * (1 - f);
        ctx.fillRect(sx + Math.round(Math.sin(t * 3 + i * 2.1) * 2), Math.round(sy - 6 - f * alto * 0.85), 1, 1);
      }
      ctx.globalAlpha = 1;
    }
  },
  hazLuz(alto, color) {
    const clave = alto + color, M = this.haces || (this.haces = new Map());
    let par = M.get(clave);
    if (par) return par;
    const c = crearLienzo(9, alto), hilo = crearLienzo(1, alto);
    const x = c.getContext('2d'), [r, g, b] = hex(color);
    const franja = (lienzo, col, a0) => {
      const gr = x.createLinearGradient(0, alto, 0, 0);
      gr.addColorStop(0, `rgba(${r},${g},${b},${a0})`);
      gr.addColorStop(0.5, `rgba(${r},${g},${b},${0.37 * a0})`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      const k = lienzo.getContext('2d');
      k.fillStyle = gr;
      k.fillRect(col, 0, 1, alto);
    };
    [0.12, 0.25, 0.45, 0.75, 1, 0.75, 0.45, 0.25, 0.12].forEach((a, i) => franja(c, i, 0.7 * a));
    franja(hilo, 0, 1);
    par = [c, hilo];
    M.set(clave, par);
    return par;
  },

  // La ola del Ancla: una media luna de agua, más alta en el centro. Cada columna tiene una cara de delante
  // (clara, con espuma) y una de detrás (oscura); se pintan de lejos a cerca para que se tapen bien.
  olaAncla(ctx, p, t) {
    const vida = Math.min(1, (p.largo - p.R) / 1.2), crece = Math.min(1, 0.3 + (p.R - 0.6) / 0.5), n = p.muestras.length;
    // la estela de espuma que deja detrás
    ctx.fillStyle = '#a9d4e2';
    ctx.globalAlpha = 0.45 * vida;
    for (let i = 0; i < n; i++) {
      const m = p.muestras[i];
      if (!m.viva) continue;
      for (let j = 1; j <= 3; j++) {
        const r = p.R - 0.25 * j - ((i * 7 + j * 3) % 5) * 0.05;
        if (r < 0.4) continue;
        const [sx, sy] = this.scr(p.ox + Math.cos(m.a) * r, p.oy + Math.sin(m.a) * r);
        ctx.fillRect(sx, sy, j === 1 ? 2 : 1, 1);
      }
    }
    ctx.globalAlpha = 1;
    const cols = this.colsOla || (this.colsOla = []), paso = 0.7 / (p.R * 16);
    cols.length = 0;
    for (let a = p.ang - p.abre; a <= p.ang + p.abre + 1e-6; a += paso) {
      const k = (a - p.ang + p.abre) / (2 * p.abre);
      if (!p.muestras[Math.round(k * (n - 1))].viva) continue;
      const h = Math.max(1, Math.round((3 + 7 * Math.sin(Math.PI * k)) * vida * crece + Math.sin(t * 30 + a * 9)));
      for (const [r, delante] of [[p.R - 0.2, false], [p.R, true]]) {
        const [sx, sy] = this.scr(p.ox + Math.cos(a) * r, p.oy + Math.sin(a) * r);
        cols.push({ sx, sy, h: delante ? h : Math.max(1, Math.round(h * 0.8)), delante });
      }
    }
    cols.sort((a, b) => a.sy - b.sy);
    for (const c of cols) {
      const { sx, sy, h } = c;
      ctx.fillStyle = '#163150'; ctx.fillRect(sx, sy, 2, 1);
      ctx.fillStyle = c.delante ? '#4a98b0' : '#2f6d8c'; ctx.fillRect(sx, sy - h, 2, h);
      ctx.fillStyle = c.delante ? '#2f6d8c' : '#163150'; ctx.fillRect(sx, sy - Math.floor(h / 3), 2, Math.floor(h / 3));
      ctx.fillStyle = c.delante ? '#e8f6fa' : '#7ec8e8'; ctx.fillRect(sx, sy - h - 1, 2, 1);
      if (c.delante && h > 3) { ctx.fillStyle = '#a9d4e2'; ctx.fillRect(sx, sy - h, 2, 1); }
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
      } else if (!this.efectoHab(ctx, f, p, t) && !this.efectoBestia(ctx, f, p, t)) this.efectoJefe(ctx, f, p, t);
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
      if (!Juego.despierto(e) || (e.vida >= e.vidaMax && !e.elite) || e.jefe) continue;
      const bajo = e.tipo === 'cangrejo' || e.tipo === 'lobo' || e.tipo === 'arana';
      const [sx, sy] = this.scr(e.x, e.y), w = e.unico ? 30 : e.elite ? 22 : 14, x = sx - w / 2, y = sy - (e.unico === 'ochopatas' ? 44 : e.unico ? 30 : bajo ? 21 : 29);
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
      if (o.tipo === 'objeto') poner(sx, sy - 22, o.valor.nombre, RAREZAS[o.valor.rareza].color);
      else if (o.tipo === 'doblones') poner(sx, sy - 18, textoDoblones(o.valor), '#f2e2b0');
      else if (o.tipo === 'pocionLuz') poner(sx, sy - 18, 'Poción de Luz', '#ffe07a');
      else poner(sx, sy - 18, 'Poción', '#ff8a8a');
    }
    for (const b of Mundo.balizas) {
      const d = Juego.dist(J, b);
      if (b.encendida || d > 4.5) continue;
      const [sx, sy] = this.scr(b.x, b.y);
      poner(sx, sy - 50, 'Quédate junto a la baliza para encenderla', '#ffe07a');
    }
    for (const c of Mundo.carteles) {
      if (Juego.dist(J, c) > 3.5) continue;
      const [sx, sy] = this.scr(c.x, c.y);
      poner(sx, sy - 26, c.texto, '#f2ece0');
    }
    // los nombres de los vecinos cercanos, y una exclamación sobre el que tiene algo que contarte
    const m = MISIONES[Juego.mision], t = Juego.tiempo;
    for (const n of Mundo.npcs) {
      const [sx, sy] = this.scr(n.x, n.y), alto = Vecinos.sprites(n.id).marcos[0].n.height;
      if (!this.visible(sx, sy, 0)) continue;
      // lo que está en el suelo (la página de Miguel) lleva el nombre y la exclamación más cerca
      const nombre = VECINOS[n.id].corto, papel = VECINOS[n.id].papel;
      if (Juego.dist(J, n) < 5.5) poner(sx, sy - alto - (papel ? 10 : 12), nombre[0].toUpperCase() + nombre.slice(1), '#c8f0c0');
      // (con la flecha quitada en las opciones, tampoco salen)
      if (!Opciones.v.flecha) continue;
      const by = Math.round(sy - alto - (papel ? 27 : 34) + Math.abs(Math.sin(t * 4)) * -5);
      if (m && m.tipo === 'hablar' && m.dato === n.id) Fuente.dibujar(ctx, '!', sx + 1, by, '#ffd75e', '#2a1606', 2, 'c');
      // Anselmo: una exclamación si te debe un encargo; un interrogante azul si tiene alguno para darte
      else if (n.id === 'tabernero' && Juego.encargos.some(e => e.hecho)) Fuente.dibujar(ctx, '!', sx + 1, by, '#ffd75e', '#2a1606', 2, 'c');
      else if (n.id === 'tabernero' && Juego.tabernaAbierta() && Juego.encargos.length < ENCARGOS_MAX && Juego.encargosLibres().length) {
        Fuente.dibujar(ctx, '?', sx + 1, by, '#8ad8ff', '#0a1a2a', 2, 'c');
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
    // las últimas palabras del Capitán
    if (Mundo.mapa.arena || Mundo.mapa.guarida) this.bocadilloCapitan(ctx);
  },
};
