'use strict';
/* El Capitán Ahogado, el jefe de la Costa (capítulo 9). Espera en la cubierta de su barco fantasma, al fondo de la
   gruta de las cuevas marinas; cuando entras en la arena, un derrumbe cierra el pasillo y él salta a la orilla.
   Fase 1: sable, embestida y, cada poco, dos marineros ahogados que salen del agua.
   Fase 2 (menos del 60 % de vida): ruge, pega más fuerte y lanza oleadas que cruzan la gruta: hay que pasar por el
   hueco o esquivarlas.
   Fase 3 (menos del 25 %): la gruta se inunda poco a poco y ataca más deprisa.
   Si caes, todo vuelve a empezar. Si cae él: habla, se deshace en bruma, suelta su botín (con su ancla) y la brújula
   de Miguel, y suena la sirena del faro. */

// ---------------------------------------------------------------- el dibujo (del arte del manual, 72 × 62)
const CapitanArte = {
  // el dibujo del manual va dentro de un lienzo mayor, para que quepan el sable y el garfio en alto
  W: 88, H: 72, X: 9, Y: 10,
  get ax() { return 35 + this.X; },
  get ay() { return 60 + this.Y; },
  _s: null,

  // o: resp (respira: cabeza y brazos uno o dos píxeles más abajo), pie [izquierdo, derecho] (cuánto sube cada bota),
  // capa (el bajo de la casaca se mece), sable ('alto', 'atras', 'tajo', 'frente', 'suelo'), garfio ('bajo', 'alto'), boca.
  dibujar(o = {}) {
    const P = new Px(this.W, this.H), X = this.X, Y = this.Y, sube = o.resp || 0;
    const yy = (y, a) => y + Y + (a ? sube : 0);
    const R = (x0, y0, x1, y1, h, a = 0) => P.rect(x0 + X, yy(y0, a), x1 + X, yy(y1, a), hex(h));
    const L = (x0, y0, x1, y1, h, a = 0, g = 1) => P.linea(x0 + X, yy(y0, a), x1 + X, yy(y1, a), hex(h), g);
    const S = (x, y, h, a = 0) => P.set(x + X, yy(y, a), hex(h));
    // como los polígonos de ImageDraw: relleno y borde del mismo color
    const Pg = (pts, h, a = 0) => {
      const c = hex(h), q = pts.map(([x, y]) => [x + X, yy(y, a)]);
      P.poligono(q.map(([x, y]) => [x + 0.5, y + 0.5]), c);
      q.forEach(([x0, y0], i) => { const [x1, y1] = q[(i + 1) % q.length]; P.linea(x0, y0, x1, y1, c); });
    };
    const E = (x0, y0, x1, y1, h, a = 0) => P.elipse((x0 + x1 + 1) / 2 + X, yy((y0 + y1 + 1) / 2, a), (x1 - x0 + 1) / 2, (y1 - y0 + 1) / 2, hex(h));
    const arco = (cx, cy, r, g0, g1, h, a = 0) => {
      for (let g = g0; g <= g1; g += 3) { const k = g * Math.PI / 180; S(Math.floor(cx + r * Math.cos(k)), Math.floor(cy + r * Math.sin(k)), h, a); }
    };
    const COAT = '#22304e', COAT_D = '#151d33', COAT_L = '#34466c', TRIM = '#c9a040', SKIN = '#8fb3a0', SKIN_D = '#62857a';
    const ACERO = '#c9ced6', LOMO = '#8a5a3a', GARFIO = '#b9c0ca', OJO = '#ffb0f4';
    const [pi, pd] = o.pie || [0, 0], capa = o.capa || 0;
    // botas
    R(28, 52 + pi, 32, 59 + pi, '#16121a');
    R(38, 52 + pd, 42, 59 + pd, '#16121a');
    // casaca con el bajo hecho jirones, camisa, galones, botones y cinturón
    const bajo = [[47, 52], [44, 55], [41, 51], [38, 56], [35, 52], [32, 57], [29, 52], [26, 56], [23, 51]].map(([x, y], i) => [x + (i % 2 ? 0 : capa), y]);
    Pg([[27, 22], [43, 22], [52 + capa, 55], ...bajo, [18 + capa, 55]], COAT);
    Pg([[33, 24], [37, 24], [37, 52], [33, 52]], '#d8d0bc');
    L(32, 24, 29, 54, TRIM); L(38, 24, 41, 54, TRIM);
    for (let y = 28; y < 50; y += 5) { S(31, y, TRIM); S(39, y, TRIM); }
    L(44, 26, 50, 54, COAT_D); L(26, 26, 21, 52, COAT_L);
    R(30, 38, 40, 40, '#4a2e1a'); R(34, 38, 36, 40, TRIM);
    // algas colgando de la casaca
    for (const [x, y0, n] of [[24, 40, 9], [45, 36, 12], [30, 44, 8]]) for (let k = 0; k < n; k++) S(x + ((k >> 1) % 2), y0 + k, '#3f7a3a');
    // el brazo del garfio
    if (o.garfio === 'alto') {
      Pg([[27, 23], [22, 23], [17, 11], [21, 9], [26, 18]], COAT, 1);
      L(16, 10, 21, 8, TRIM, 1);
      L(19, 7, 21, 3, GARFIO, 1);
      arco(22, 2, 3.5, 120, 380, GARFIO, 1);
    } else {
      Pg([[27, 23], [22, 25], [14, 36], [18, 38], [25, 30]], COAT, 1);
      L(13, 37, 17, 39, TRIM, 1);
      L(14, 39, 12, 43, GARFIO, 1);
      arco(11, 44, 3.5, 300, 560, GARFIO, 1);
    }
    // el brazo del sable
    const sable = o.sable || 'alto';
    if (sable === 'alto') {
      Pg([[43, 23], [48, 25], [55, 18], [52, 15], [46, 20]], COAT, 1);
      E(52, 12, 57, 17, SKIN, 1);
      L(55, 13, 66, 2, ACERO, 1, 2); L(56, 14, 67, 4, LOMO, 1); L(51, 11, 58, 17, TRIM, 1);
    } else if (sable === 'atras') {
      // echado hacia atrás por encima del sombrero, antes del tajo
      Pg([[43, 23], [48, 25], [50, 11], [46, 8], [43, 17]], COAT, 1);
      E(44, 4, 49, 9, SKIN, 1);
      L(45, 5, 33, -4, ACERO, 1, 2); L(46, 7, 34, -2, LOMO, 1); L(43, 3, 50, 8, TRIM, 1);
    } else if (sable === 'tajo') {
      // el tajo: el brazo estirado hacia delante y abajo
      Pg([[43, 23], [48, 24], [58, 31], [55, 35], [45, 29]], COAT, 1);
      E(55, 30, 60, 35, SKIN, 1);
      L(60, 34, 72, 42, ACERO, 1, 2); L(60, 36, 72, 44, LOMO, 1); L(61, 30, 57, 37, TRIM, 1);
    } else if (sable === 'suelo') {
      // vencido: el brazo cae y el sable se apoya en el suelo
      Pg([[43, 23], [48, 24], [52, 37], [48, 39], [44, 30]], COAT, 1);
      E(48, 36, 53, 41, SKIN, 1);
      L(52, 41, 60, 57, ACERO, 1, 2); L(53, 40, 61, 56, LOMO, 1); L(48, 42, 54, 39, TRIM, 1);
    } else {
      // la estocada de la embestida
      Pg([[43, 23], [48, 23], [57, 24], [57, 28], [45, 28]], COAT, 1);
      E(55, 23, 60, 28, SKIN, 1);
      L(60, 25, 76, 25, ACERO, 1, 2); L(60, 26, 76, 26, LOMO, 1); L(59, 21, 59, 29, TRIM, 1);
    }
    // cabeza, barba, boca y ojos de Bruma
    E(28, 8, 42, 23, SKIN, 1);
    E(28, 15, 42, 25, '#3a4a44', 1);
    if (o.boca) { R(32, 17, 38, 22, SKIN_D, 1); R(33, 18, 37, 21, '#1a1a20', 1); S(33, 18, '#e8e0cc', 1); S(37, 18, '#e8e0cc', 1); }
    else { R(32, 17, 38, 19, SKIN_D, 1); L(33, 18, 37, 18, '#1a1a20', 1); }
    S(31, 14, OJO, 1); S(39, 14, OJO, 1); S(32, 14, '#ffffff', 1); S(38, 14, '#ffffff', 1);
    if (o.boca) { S(31, 13, OJO, 1); S(39, 13, OJO, 1); }
    // tricornio con su calavera
    Pg([[22, 10], [27, 3], [35, 1], [43, 3], [48, 10], [40, 8], [35, 9], [30, 8]], '#121018', 1);
    const ala = [[22, 10], [30, 8], [35, 9], [40, 8], [48, 10]];
    for (let i = 0; i < ala.length - 1; i++) L(ala[i][0], ala[i][1], ala[i + 1][0], ala[i + 1][1], TRIM, 1);
    for (const [x, y] of [[34, 4], [36, 4], [35, 5], [34, 6], [36, 6]]) S(x, y, '#e8e0cc', 1);
    P.contorno();
    // gotas de agua que caen de la casaca (y del garfio)
    for (const [x, y] of [[22, 58], [47, 57], [33, 60]]) S(x + capa, y, '#7ec8e8');
    if (o.garfio !== 'alto') S(12, 49, '#7ec8e8', 1);
    return P;
  },

  // Todos los dibujos, cada uno mirando a la derecha (n), a la izquierda (v) y en blanco para el golpe (b, bv).
  sprites() {
    if (this._s) return this._s;
    const par = P => {
      const n = P.lienzo(), B = new Px(P.w, P.h);
      for (let i = 0; i < P.d.length; i += 4) if (P.d[i + 3]) { B.d[i] = B.d[i + 1] = B.d[i + 2] = 255; B.d[i + 3] = 255; }
      const b = B.lienzo();
      return { n, v: voltear(n), b, bv: voltear(b) };
    };
    const m = o => par(this.dibujar(o));
    const quieto = [m({}), m({ resp: 1 })];
    const s = {
      quieto,
      paso: [m({ pie: [-2, 0], capa: 1 }), m({ resp: 1 }), m({ pie: [0, -2], capa: -1 }), m({ resp: 1 })],
      alza: m({ sable: 'atras', capa: -1 }),
      tajo: m({ sable: 'tajo', capa: 1 }),
      estocada: m({ sable: 'frente', pie: [0, -1], capa: 2 }),
      invoca: m({ garfio: 'alto', resp: 1 }),
      ruge: m({ garfio: 'alto', sable: 'atras', boca: true }),
      salto: m({ garfio: 'alto', pie: [-2, -2], capa: 2 }),
      vencido: m({ sable: 'suelo', resp: 2 }),
    };
    s.bruma = Juego.disolver(quieto[0].n).map(c => ({ n: c, v: voltear(c) }));
    // la brújula de Miguel: aro de latón, esfera clara y aguja roja
    const B = new Px(11, 11);
    B.elipse(5.5, 5.5, 5.5, 5.5, hex('#c9a040'));
    B.elipse(5.5, 5.5, 4, 4, hex('#f2ece0'));
    B.linea(5, 2, 5, 5, hex('#d0302c')); B.linea(6, 2, 6, 5, hex('#d0302c'));
    B.linea(5, 6, 5, 8, hex('#3a4a6a')); B.linea(6, 6, 6, 8, hex('#3a4a6a'));
    B.set(5, 5, hex('#1a1420')); B.set(3, 3, hex('#ffffff'));
    B.contorno();
    s.brujula = B.lienzo();
    this._s = s;
    return s;
  },
};

// Lo que dice el Capitán al caer: [cuándo empieza (s), cuánto dura (s), texto].
const DESPEDIDA_CAPITAN = [
  [0.9, 2.5, '¿Esa luz...? Hacía cien años que no veía esa luz.'],
  [3.5, 3.3, 'El viejo farero pasó anoche por aquí. Iba tras el Farero Negro, hacia el bosque.'],
  [6.9, 2.7, 'Se le cayó esto al pelear conmigo. Llévaselo a quien lo espera.'],
];
const CAPITAN_T = { disuelve: 9.4, botin: 9.9, sirena: 11.0 };
// En qué estados puede pararse a rugir y cambiar de fase.
const CAPITAN_CAMBIA = new Set(['persiguiendo', 'preparando', 'atacando', 'recuperando', 'aturdido']);

// ---------------------------------------------------------------- la pelea
Object.assign(Juego, {
  // El jefe en plena pelea (para la barra de arriba y la flecha de la misión).
  jefeActivo() { return this.enemigos.find(e => e.jefe && e.fase > 0 && e.vida > 0) || null; },
  // Dentro de la arena se mide con dos ejes: el fondo (hacia el barco) y el lado (hacia la derecha de la pantalla).
  fondoArena(A, x, y) { return ((A.x - x) + (A.y - y)) / Math.SQRT2; },
  ladoArena(A, x, y) { return ((x - A.x) - (y - A.y)) / Math.SQRT2; },
  puntoArena(A, f, q) { return [A.x + (q - f) / Math.SQRT2, A.y - (q + f) / Math.SQRT2]; },
  // Un sitio libre cerca de (x, y).
  sitioLibre(x, y, r) {
    for (let k = 0; k < 30; k++) {
      const a = k * 2.4, d = 0.25 * Math.sqrt(k), cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
      if (Mundo.libre(cx, cy, r)) return [cx, cy];
    }
    return [x, y];
  },
  // ¿Ha entrado el personaje en la arena (lejos del pasillo, para que el derrumbe no le caiga encima)?
  dentroArena(A, p) {
    if (Math.hypot(p.x - A.x, p.y - A.y) > A.r * 0.85) return false;
    const P = A.puerta;
    return !P || Math.hypot(p.x - P.x, p.y - P.y) > P.radio + 1.4;
  },
  invocados() { return this.enemigos.filter(e => e.invocado && e.vida > 0 && e.estado !== 'muriendo').length; },
  // Un golpe que te aparta (en varios pasos, para no atravesar paredes).
  empujarJugador(ux, uy, d) {
    const J = this.J;
    for (let k = 0; k < 5; k++) Mundo.mover(J, ux * d / 5, uy * d / 5, J.r);
  },

  crearCapitan(A) {
    const T = TIPOS_ENEMIGO.capitan, nivel = 10, C = A.cubierta;
    CapitanArte.sprites();
    const e = {
      tipo: 'capitan', jefe: true, tema: 'capitan', fases: [0.6, 0.25], alto: 74,
      nido: { x: C.x, y: C.y, vivos: 1, zona: 3, nivel: [nivel, nivel] }, x: C.x, y: C.y, hx: C.x, hy: C.y, z: C.z,
      r: T.r, nivel, elite: false, mods: [], nombre: T.nombre, peso: 0.12,
      vidaMax: Math.round(BAL.vidaEnemigo(nivel) * T.vida), dano: BAL.golpeEnemigo(nivel) * T.dano,
      estado: 'esperando', t: 0, vx: 0, vy: 0, flash: 0, cdAtaque: 0, cdCuchillo: 0, escudo: 0, tEscudo: 9, inmune: 0,
      angulo: 0, retraso: 0, yaHuyo: false, ladoX: -1, aturdidoDur: 0, parpadeo: 3, paso: 0, anda: false, giro: 1, cuchillo: false,
      fase: 0, ataque: null, cd: {}, estelas: [], dicho: null,
    };
    e.vida = e.vidaMax;
    this.reponerCapitan(e, A);
    return e;
  },
  // Vuelve a la cubierta con toda su vida (al empezar, o si caes en la pelea).
  reponerCapitan(e, A) {
    const C = A.cubierta;
    Object.assign(e, { x: C.x, y: C.y, z: C.z, estado: 'esperando', fase: 0, t: 0, vx: 0, vy: 0, vida: e.vidaMax, inmune: 0, flash: 0,
      ataque: null, estelas: [], dicho: null, borrar: false });
    e.cd = { sable: 0.8, embestida: 3, invocar: 6, ola: 2 };
  },
  // Si caes (o te vas del mapa) en mitad de la pelea: se abre el derrumbe, se va el agua y el Capitán vuelve al barco.
  reiniciarJefe(e, m = Mundo.mapa) {
    const A = m && m.arena;
    if (m && m.reiniciarArena) m.reiniciarArena();
    this.enemigos = this.enemigos.filter(o => !o.invocado);
    if (this.jefes.capitan || !A) { e.borrar = true; return; }
    this.reponerCapitan(e, A);
  },

  actualizarCapitan(e, dt, dx, dy, d, andar) {
    const J = this.J, A = Mundo.mapa.arena, vivo = J.estado !== 'muerto';
    if (!A) return;
    for (const k in e.cd) e.cd[k] -= dt;
    for (const s of e.estelas) s.t -= dt;
    e.estelas = e.estelas.filter(s => s.t > 0);
    // en la fase 3 todo va un 30 % más deprisa; desde la fase 2 pega más fuerte
    const prisa = e.fase >= 3 ? 1 / 0.7 : 1, fuerza = e.fase >= 2 ? 1.3 : 1;
    const mirar = () => { if (Math.abs(dx - dy) > 0.05) e.ladoX = dx - dy > 0 ? 1 : -1; };
    e.anda = false;
    if (vivo && e.fase > 0 && CAPITAN_CAMBIA.has(e.estado)) {
      if (e.fase === 1 && e.vida <= e.vidaMax * 0.6) { this.rugirCapitan(e, A, 2); return; }
      if (e.fase === 2 && e.vida <= e.vidaMax * 0.25) { this.rugirCapitan(e, A, 3); return; }
    }
    switch (e.estado) {
      case 'esperando':
        mirar();
        if (vivo && this.dentroArena(A, J)) this.empezarJefe(e, A);
        break;
      case 'saltando': {
        const k = Math.min(1, e.t / 0.95);
        e.x = e.sx + (e.lx - e.sx) * k; e.y = e.sy + (e.ly - e.sy) * k;
        e.z = e.z0 * (1 - k) + 46 * Math.sin(Math.PI * k);
        if (k >= 1) this.aterrizar(e);
        break;
      }
      case 'volviendo':
        // has caído: se ríe en su sitio hasta que vuelves, y entonces todo empieza de nuevo
        e.estado = 'quieto'; e.t = 0; e.ataque = null;
        Sonido.sonar('risa');
        break;
      case 'quieto':
        break;
      case 'persiguiendo': {
        if (!vivo) break;
        mirar();
        if (e.cd.invocar <= 0 && e.fase !== 2 && this.invocados() < 4) { this.prepararCapitan(e, 'invocar', 1.0); break; }
        if (e.cd.ola <= 0 && e.fase >= 2 && !A.olas.length) { this.prepararCapitan(e, 'ola', 1.15 / prisa); break; }
        if (d < 2.1 + J.r && e.cd.sable <= 0) { this.prepararCapitan(e, 'sable', 0.62 / prisa); break; }
        if (d > 3.6 && d < 9 && e.cd.embestida <= 0) { this.prepararCapitan(e, 'embestida', 0.85 / prisa); break; }
        if (d > 1.5) andar(J.x, J.y, e.fase >= 3 ? 2.7 : 2.2);
        break;
      }
      case 'preparando': {
        const a = e.ataque;
        // apunta durante casi todo el aviso; al final ya no corrige (para que se pueda esquivar)
        if (vivo && (a.tipo === 'embestida' || a.tipo === 'sable') && e.t < a.dur * 0.65) { a.ux = dx / d; a.uy = dy / d; a.ang = Math.atan2(dy, dx); mirar(); }
        if (e.t >= a.dur) this.soltarCapitan(e, A, fuerza, prisa);
        break;
      }
      case 'atacando':
        if (e.t >= 0.42 / prisa) this.seguirCapitan(e);
        break;
      case 'cargando': {
        const a = e.ataque, paso = 12.5 * dt, x0 = e.x, y0 = e.y;
        Mundo.mover(e, a.ux * paso, a.uy * paso, e.r);
        const hecho = Math.hypot(e.x - x0, e.y - y0);
        a.recorrido += hecho; e.paso += hecho; e.anda = true;
        if (Math.floor(e.t / 0.05) !== Math.floor((e.t - dt) / 0.05)) e.estelas.push({ x: e.x, y: e.y, t: 0.3 });
        if (!a.golpeo && vivo && Math.hypot(J.x - e.x, J.y - e.y) < e.r + J.r + 0.35) {
          a.golpeo = true;
          if (this.herirJugador(e.dano * 1.2 * fuerza, e.nivel)) this.empujarJugador(a.ux, a.uy, 2.4);
        }
        if (hecho < paso * 0.35) {
          // contra la pared: se queda aturdido un rato (es cuando más se le puede pegar)
          e.estado = 'aturdido'; e.t = 0; e.aturdidoDur = 1.6;
          this.temblor = Math.max(this.temblor, 5);
          Sonido.sonar('choque');
          this.rafaga(e.x, e.y, 14, ['#6c6874', '#98949e', '#3a3440'], { vmin: 1, vmax: 3, vzmin: 20, vzmax: 60, g: 160, z: 22, tmin: 0.4, tmax: 0.8 });
        } else if (a.recorrido >= a.largo) { e.estado = 'recuperando'; e.t = 0; }
        break;
      }
      case 'recuperando':
        if (e.t >= 0.75 / prisa) this.seguirCapitan(e);
        break;
      case 'aturdido':
        if (e.t >= e.aturdidoDur) this.seguirCapitan(e);
        break;
      case 'rugiendo':
        if (!e.ataque.hecho && e.t >= 0.35) { e.ataque.hecho = true; this.ondaCapitan(e); }
        if (e.t >= 1.7) this.cambiarFase(e, A);
        break;
      case 'muriendo':
        this.despedidaCapitan(e, A);
        break;
    }
  },
  seguirCapitan(e) { e.estado = 'persiguiendo'; e.t = 0; e.ataque = null; },

  // Empieza la pelea: rocas que tapan el pasillo y el Capitán que salta de la cubierta a la orilla.
  empezarJefe(e, A) {
    const J = this.J;
    Mundo.mapa.cerrarArena(this.tiempo);
    this.temblor = Math.max(this.temblor, 6);
    Sonido.sonar('derrumbe');
    Sonido.sonar('rugido');
    // para el logro «A palo seco»: las pociones que bebes en esta pelea
    this.pocionesJefe = 0;
    Opciones.vibrar(60);
    this.anunciar('El Capitán Ahogado', 'Señor del barco fantasma', '#7affc8', 3);
    const q = Math.max(-3, Math.min(3, this.ladoArena(A, J.x, J.y)));
    const [lx, ly] = this.sitioLibre(...this.puntoArena(A, 0.6, q), e.r);
    Object.assign(e, { estado: 'saltando', t: 0, sx: e.x, sy: e.y, z0: e.z, lx, ly });
  },
  aterrizar(e) {
    const J = this.J;
    Object.assign(e, { x: e.lx, y: e.ly, z: 0, estado: 'persiguiendo', t: 0, fase: 1 });
    e.cd = { sable: 0.8, embestida: 3, invocar: 6, ola: 99 };
    Sonido.sonar('salto');
    Opciones.vibrar(60);
    this.temblor = Math.max(this.temblor, 6);
    this.rafaga(e.x, e.y, 30, ['#7ec8e8', '#e8f6fa', '#2f6d8c'], { vmin: 1, vmax: 4, vzmin: 30, vzmax: 100, g: 220, z: 4, tmin: 0.4, tmax: 0.9 });
    this.efectos.push({ tipo: 'ondaJefe', x: e.x, y: e.y, t: 0, dur: 0.5, luz: 70 });
    const d = this.dist(J, e);
    if (d < 2.4 && J.estado !== 'muerto') this.empujarJugador((J.x - e.x) / (d || 1), (J.y - e.y) / (d || 1), 2);
  },

  prepararCapitan(e, tipo, dur) {
    const J = this.J, dx = J.x - e.x, dy = J.y - e.y, d = Math.hypot(dx, dy) || 1;
    e.estado = 'preparando'; e.t = 0;
    e.ataque = { tipo, dur, ux: dx / d, uy: dy / d, ang: Math.atan2(dy, dx), largo: 7.5, recorrido: 0, golpeo: false };
    if (tipo === 'sable' || tipo === 'embestida') Sonido.sonar('alzar');
    else if (tipo === 'invocar') Sonido.sonar('invocar');
    else if (tipo === 'ola') { Sonido.sonar('marea'); this.prepararOlas(e, Mundo.mapa.arena, dur); Opciones.vibrar(60); }
  },
  soltarCapitan(e, A, fuerza, prisa) {
    const J = this.J, a = e.ataque, vivo = J.estado !== 'muerto';
    switch (a.tipo) {
      case 'sable': {
        // un tajo en arco delante de él (el aviso rojo del suelo marca hasta dónde llega)
        e.estado = 'atacando'; e.t = 0; e.cd.sable = 1.5 / prisa;
        Sonido.sonar('sable');
        this.efectos.push({ tipo: 'tajoJefe', x: e.x, y: e.y, ang: a.ang, t: 0, dur: 0.3 });
        const dx = J.x - e.x, dy = J.y - e.y, d = Math.hypot(dx, dy) || 0.001;
        let dif = Math.abs(Math.atan2(dy, dx) - a.ang);
        if (dif > Math.PI) dif = 2 * Math.PI - dif;
        if (vivo && d <= 2.5 + J.r && (d < 0.9 || dif <= 1.35) && this.herirJugador(e.dano * fuerza, e.nivel)) this.empujarJugador(dx / d, dy / d, 1.2);
        Mundo.mover(e, Math.cos(a.ang) * 0.3, Math.sin(a.ang) * 0.3, e.r);
        break;
      }
      case 'embestida':
        e.estado = 'cargando'; e.t = 0; e.cd.embestida = 6.5 / prisa;
        Sonido.sonar('embestida');
        break;
      case 'invocar':
        e.estado = 'atacando'; e.t = 0; e.cd.invocar = e.fase >= 3 ? 20 : 16;
        this.invocarAhogados(e, A, 2);
        break;
      case 'ola':
        e.estado = 'atacando'; e.t = 0; e.cd.ola = e.fase >= 3 ? 6.5 : 7.5;
        this.temblor = Math.max(this.temblor, 3);
        this.efectos.push({ tipo: 'tajoJefe', x: e.x, y: e.y, ang: Math.PI / 4, t: 0, dur: 0.3 });
        Sonido.sonar('sable');
        break;
    }
  },

  // Dos marineros ahogados salen del agua (de la orilla o, con la gruta inundada, de cualquier charco).
  invocarAhogados(e, A, n) {
    const J = this.J;
    Sonido.sonar('chapoteo');
    for (let i = 0; i < n; i++) {
      let x = null, y = null;
      for (let k = 0; k < 50 && x === null; k++) {
        const [cx, cy] = this.puntoArena(A, azarEntre(-3, 3.4), azarEntre(-A.r * 0.7, A.r * 0.7));
        if (Mundo.terreno(cx, cy) === 1 && Mundo.libre(cx, cy, 0.4) && Math.hypot(J.x - cx, J.y - cy) > 2.5) { x = cx; y = cy; }
      }
      if (x === null) { const a = Math.random() * 6.283; [x, y] = this.sitioLibre(e.x + Math.cos(a) * 1.8, e.y + Math.sin(a) * 1.8, 0.4); }
      const nido = { x, y, zona: 3, u: 0, tipo: 'ahogado', vivos: 1, espera: 0, elite: 0, nivel: [9, 9], cantidad: [1, 1] };
      const o = this.crearEnemigo('ahogado', nido, x, y, false);
      Object.assign(o, { invocado: true, estado: 'despertando', retraso: 0.15 + i * 0.3, t: 0 });
      this.enemigos.push(o);
      this.rafaga(x, y, 10, ['#7affc8', '#2f6d8c', '#a9d4e2'], { aditivo: true, vmin: 0.3, vmax: 1.2, vzmin: 20, vzmax: 50, z: 2, tmin: 0.4, tmax: 0.8 });
    }
  },

  // Las oleadas: se levantan en la orilla mientras el Capitán alza el sable y luego cruzan la gruta. Cada una tiene un
  // hueco (marcado en el suelo) lejos de donde estás, para que tengas que moverte; también se pueden esquivar.
  prepararOlas(e, A, dur) {
    const J = this.J, n = e.fase >= 3 ? 2 : 1, ancho = 2.6, lim = A.r * 0.6, qJ = this.ladoArena(A, J.x, J.y);
    let antes = null;
    for (let i = 0; i < n; i++) {
      let c = 0;
      for (let k = 0; k < 30; k++) {
        c = azarEntre(-lim, lim);
        const lejos = Math.abs(c - qJ);
        if (lejos > 2.5 && lejos < 9 && (antes === null || Math.abs(c - antes) > 4)) break;
      }
      antes = c;
      const espera = dur + i * 1.6;
      A.olas.push({ f: 2.4, espera, total: espera, hueco: [c - ancho / 2, c + ancho / 2], tocado: false, salio: false,
        dano: e.dano * 0.9 * (e.fase >= 2 ? 1.3 : 1), nivel: e.nivel });
    }
  },

  // El rugido al cambiar de fase: no le puedes hacer daño mientras ruge y te aparta con una onda de agua.
  rugirCapitan(e, A, fase) {
    e.estado = 'rugiendo'; e.t = 0; e.inmune = 1.8; e.ataque = { tipo: 'rugido', fase, hecho: false };
    A.olas = A.olas.filter(o => o.espera <= 0);
    Sonido.sonar('rugido');
    Opciones.vibrar([60, 40, 60]);
  },
  ondaCapitan(e) {
    const J = this.J, d = this.dist(J, e);
    this.temblor = Math.max(this.temblor, 7);
    this.efectos.push({ tipo: 'ondaJefe', x: e.x, y: e.y, t: 0, dur: 0.6, luz: 90 });
    this.rafaga(e.x, e.y, 26, ['#7ec8e8', '#e8f6fa', '#2f6d8c', '#7affc8'], { vmin: 1.5, vmax: 4.5, vzmin: 30, vzmax: 90, g: 200, z: 20, tmin: 0.5, tmax: 1 });
    if (J.estado !== 'muerto' && d < 4.2) this.empujarJugador((J.x - e.x) / (d || 1), (J.y - e.y) / (d || 1), 1.5 + 2.5 * (1 - d / 4.2));
  },
  cambiarFase(e, A) {
    e.fase = e.ataque.fase;
    if (e.fase === 2) {
      e.cd.ola = 0.4;
      this.aviso('¡El Capitán llama a la marea! Pasa por el hueco de las olas o esquívalas', '#7ec8e8', 3.5);
    } else {
      A.subiendo = true;
      if (A.agua === null) A.agua = 1.9;
      e.cd.invocar = 3; e.cd.ola = 4;
      this.aviso('La gruta se inunda y el Capitán ataca más deprisa', '#7ec8e8', 3.5);
    }
    this.seguirCapitan(e);
  },

  // Cada fotograma, en el mapa de la gruta: las olas, la inundación y las rocas del derrumbe que llegan al suelo.
  actualizarArena(dt) {
    const m = Mundo.mapa, A = m && m.arena;
    if (!A) return;
    const J = this.J;
    for (const o of A.olas) {
      if (o.espera > 0) { o.espera -= dt; continue; }
      if (!o.salio) { o.salio = true; Sonido.sonar('ola'); }
      const f0 = o.f;
      o.f -= 4.4 * dt;
      if (o.tocado || J.estado === 'muerto' || J.invul > 0) continue;
      const fJ = this.fondoArena(A, J.x, J.y), qJ = this.ladoArena(A, J.x, J.y);
      if (fJ > f0 + 0.3 || fJ < o.f - 0.3 || (qJ > o.hueco[0] + 0.1 && qJ < o.hueco[1] - 0.1)) continue;
      // te alcanza: un golpe, te arrastra un poco y te deja empapado (más lento) un momento
      o.tocado = true;
      this.herirJugador(o.dano, o.nivel);
      this.empujarJugador(Math.SQRT1_2, Math.SQRT1_2, 1.8);
      J.lento = Math.max(J.lento, 0.9);
      Sonido.sonar('chapoteo');
      this.rafaga(J.x, J.y, 14, ['#7ec8e8', '#e8f6fa', '#2f6d8c'], { vmin: 1, vmax: 3, vzmin: 30, vzmax: 70, g: 200, z: 8, tmin: 0.4, tmax: 0.8 });
    }
    A.olas = A.olas.filter(o => o.f > -(A.r + 3));
    // la inundación: sube despacio en la fase 3 y se retira cuando cae el Capitán
    if (A.agua !== null) {
      const antes = A.agua;
      if (A.subiendo) A.agua = Math.max(-A.r * 0.35, A.agua - 0.11 * dt);
      else A.agua += 1.2 * dt;
      if (!A.subiendo && A.agua > 2.3) { A.agua = null; m.inundar(null); }
      else if (Math.floor(antes * 4) !== Math.floor(A.agua * 4)) m.inundar(A.agua);
    }
    // polvo cuando cada roca del derrumbe llega al suelo
    if (A.rocas) {
      for (const r of A.rocas) {
        if (r.polvo || r.cae > this.tiempo) continue;
        r.polvo = true;
        this.temblor = Math.max(this.temblor, 2.5);
        this.rafaga(r.x, r.y, 6, ['#6c6874', '#98949e', '#4a4552'], { vmin: 0.4, vmax: 1.6, vzmin: 10, vzmax: 40, g: 120, z: 4, tmin: 0.4, tmax: 0.9 });
      }
    }
  },

  // ---------------------------------------------------------------- la caída del Capitán
  caerCapitan(e) {
    const A = Mundo.mapa.arena;
    Object.assign(e, { vida: 0, estado: 'muriendo', t: 0, vx: 0, vy: 0, ataque: null, inmune: 99, dicho: null, z: 0 });
    // (los avisos de la pelea se retiran: ahora hablan sus últimas palabras)
    this.avisos.length = 0;
    if (A) { A.olas.length = 0; A.subiendo = false; }
    for (const o of this.enemigos) {
      if (!o.invocado || o.estado === 'muriendo') continue;
      o.vida = 0; o.estado = 'muriendo'; o.t = 0;
      this.rafaga(o.x, o.y, 9, ['#c0a0e0', '#8a62b0', '#e4d4f6'], { vmin: 0.15, vmax: 0.7, vzmin: 4, vzmax: 14, g: -16, tmin: 0.8, tmax: 1.4, z: 12, tam: 2 });
    }
    this.pausaGolpe = 0.4;
    this.temblor = Math.max(this.temblor, 8);
    Sonido.sonar('jefeCae');
    this.rafaga(e.x, e.y, 30, ['#c0a0e0', '#7affc8', '#e4d4f6'], { aditivo: true, vmin: 0.5, vmax: 2.5, vzmin: 20, vzmax: 80, z: 30, tmin: 0.6, tmax: 1.2 });
  },
  // De rodillas, dice sus últimas palabras; luego se deshace en bruma, suelta su botín y suena la sirena del faro.
  despedidaCapitan(e, A) {
    const J = this.J, t = e.t, T = CAPITAN_T;
    const linea = DESPEDIDA_CAPITAN.find(([t0, dur]) => t >= t0 && t < t0 + dur);
    e.dicho = linea ? { texto: linea[2], k: Math.min(1, (t - linea[0]) * 4, (linea[0] + linea[1] - t) * 4) } : null;
    if (linea && !linea.dicha) { linea.dicha = true; Sonido.murmullo(0.55); }
    if (Math.random() < 0.3) this.particula(e.x + azarEntre(-0.4, 0.4), e.y + azarEntre(-0.4, 0.4), azarEntre(10, 40), 0, 0, 14, 1, '#c0a0e0', { aditivo: true });
    if (!e.disuelto && t >= T.disuelve) {
      e.disuelto = true;
      Sonido.sonar('muerte');
      this.rafaga(e.x, e.y, 40, ['#c0a0e0', '#8a62b0', '#e4d4f6', '#7affc8'], { vmin: 0.2, vmax: 1.2, vzmin: 6, vzmax: 30, g: -20, tmin: 1, tmax: 2, z: 30, tam: 2 });
    }
    if (!e.repartido && t >= T.botin) {
      // el botín, la experiencia y la misión van juntos (y se guardan): así, cierres cuando cierres el juego,
      // o tienes al Capitán derrotado con todo lo suyo o lo vuelves a encontrar en su barco
      e.repartido = true;
      this.botinCapitan(e);
      this.efectos.push({ tipo: 'brujula', x: e.x, y: e.y, t: 0, dur: 1.1, luz: 30 });
      this.jefes.capitan = true;
      Logros.lograr('capitan');
      if (!this.pocionesJefe) Logros.lograr('sinPociones');
      this.ganarXP(BAL.xpEnemigo(e.nivel) * TIPOS_ENEMIGO.capitan.xp);
      this.progresoMision('jefe', 'capitan');
      this.guardar();
    }
    if (!e.cerrado && t >= T.sirena && !(this.cartel && this.cartel.t > 0.4)) {
      e.cerrado = true;
      e.borrar = true;
      for (const l of DESPEDIDA_CAPITAN) l.dicha = false;
      // la música calla mientras suena la sirena del faro (y vuelve la de las cuevas)
      Musica.callar(6.5);
      Sonido.sonar('sirena');
      Sonido.sonar('brujula');
      this.anunciar('La luz del faro crece', 'La Bruma se retira de la Costa', '#ffe07a', 4.5);
      this.aviso('Tienes la brújula de Miguel', '#ffd75e', 4);
      this.efectos.push({ tipo: 'nivel', x: J.x, y: J.y, t: 0, dur: 1.4 });
      Mundo.mapa.abrirArena();
      if (A.agua !== null) A.subiendo = false;
      // cuando acaba la sirena, Tomás aparece un momento entre la bruma (capítulo 2)
      this.pendiente = { escena: 'tomas', en: this.tiempo + 6.5 };
    }
  },
  // De cuatro a seis objetos (su ancla legendaria y uno raro o épico seguro), muchos doblones y dos pociones.
  botinCapitan(e) {
    this.soltar('doblones', azarEntero(170, 240), e.x, e.y);
    this.soltar('doblones', azarEntero(60, 90), e.x, e.y);
    this.soltar('pocion', 1, e.x, e.y);
    this.soltar('pocion', 1, e.x, e.y);
    this.soltar('pocionLuz', 1, e.x, e.y);
    const objetos = [this.crearLegendario('ancla'), this.generarObjeto(e.nivel, { rareza: Math.random() < 0.25 ? 'epico' : 'raro' })];
    for (let n = azarEntero(4, 6); objetos.length < n;) objetos.push(this.generarObjeto(e.nivel, { rareza: Math.random() < 0.2 ? 'raro' : 'magico' }));
    for (const a of objetos) this.soltar('objeto', a, e.x, e.y);
  },
});

// ---------------------------------------------------------------- dibujo
Object.assign(Dibujo, {
  capitan(ctx, e, sx, sy, t) {
    const S = CapitanArte.sprites(), CA = CapitanArte, izq = e.ladoX < 0;
    const pon = (f, x, y, alfa = 1, blanco = false) => {
      const cv = blanco ? (izq ? f.bv : f.b) : (izq ? f.v : f.n), ax = izq ? CA.W - 1 - CA.ax : CA.ax;
      ctx.globalAlpha = alfa;
      ctx.drawImage(cv, Math.round(x - ax), Math.round(y - CA.ay));
      ctx.globalAlpha = 1;
    };
    // goterones de agua
    if (Math.random() < 0.1 && e.estado !== 'esperando') Juego.particula(e.x + azarEntre(-0.5, 0.5), e.y + azarEntre(-0.5, 0.5), 14 + (e.z || 0), 0, 0, -4, 0.5, '#7ec8e8', { g: 60 });
    if (e.estado === 'esperando') {
      // en la cubierta, detrás de la borda: se le ve de cintura para arriba
      const y = sy - e.z;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, this.W, y - 21); ctx.clip();
      pon(S.quieto[Math.floor(t * 1.2) % 2], sx, y);
      ctx.restore();
      return;
    }
    if (e.estado === 'saltando') {
      const k = Math.min(1, e.t / 0.95), [lx, ly] = this.scr(e.lx, e.ly);
      ctx.globalAlpha = 0.25 + 0.6 * k;
      ctx.drawImage(sombra(14), lx - 15, ly - 5);
      ctx.globalAlpha = 1;
      pon(S.salto, sx, sy - e.z);
      return;
    }
    if (e.estado === 'muriendo') {
      // de rodillas (hundido unos píxeles en el suelo) y, al final, se deshace en bruma
      const T = CAPITAN_T, baja = Math.min(9, Math.round(e.t * 18));
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, this.W, sy - 1); ctx.clip();
      if (e.t < T.disuelve) {
        const f = e.t < 0.5 ? S.ruge : S.vencido, vaiven = Math.round(Math.sin(t * 1.3) * 0.6);
        pon(f, sx + vaiven, sy + baja);
        if (e.t < 0.5 && Math.floor(t * 16) % 2) pon(f, sx, sy + baja, 0.8, true);
      } else {
        const p = Math.min(1, (e.t - T.disuelve) / 1.2), c = S.bruma[Math.min(7, Math.floor(p * 8))];
        const cv = izq ? c.v : c.n, ax = izq ? CA.W - 1 - CA.ax : CA.ax;
        ctx.globalAlpha = 0.9 * (1 - p * 0.5);
        ctx.drawImage(cv, Math.round(sx - ax), Math.round(sy + baja - CA.ay - p * 10));
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      return;
    }
    const agua = Mundo.terreno(e.x, e.y) === 1;
    if (!agua) ctx.drawImage(sombra(14), sx - 15, sy - 5);
    // la estela de la embestida
    for (const s of e.estelas) {
      const [ex, ey] = this.scr(s.x, s.y);
      pon(S.estocada, ex, ey, s.t / 0.3 * 0.35, true);
    }
    let f = S.quieto[Math.floor(t * 1.4) % 2], ox = 0;
    switch (e.estado) {
      case 'persiguiendo': if (e.anda) f = S.paso[Math.floor(e.paso * 2.4) % 4]; break;
      case 'preparando':
        f = e.ataque.tipo === 'invocar' ? S.invoca : e.ataque.tipo === 'embestida' ? S.estocada : S.alza;
        ox = Math.floor(t * 30) % 2;
        break;
      case 'atacando': f = e.ataque && e.ataque.tipo === 'invocar' ? S.invoca : S.tajo; break;
      case 'cargando': f = S.estocada; break;
      case 'recuperando': f = S.tajo; break;
      case 'rugiendo': f = S.ruge; ox = Math.floor(t * 40) % 2 ? 1 : -1; break;
      case 'quieto': f = Math.floor(t * 7) % 2 ? S.ruge : S.quieto[0]; break;
    }
    if (agua) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, this.W, sy - 3); ctx.clip(); }
    pon(f, sx + ox, sy);
    if (e.flash > 0) pon(f, sx + ox, sy, 0.85, true);
    else if (e.inmune > 0 && Math.floor(t * 12) % 2) pon(f, sx + ox, sy, 0.35, true);
    if (agua) { ctx.restore(); this.ondas(ctx, sx, sy - 3, 11 + Math.round(Math.sin(t * 6)), 0.85); }
    // el garfio brilla en verde mientras llama a los ahogados
    if (e.estado === 'preparando' && e.ataque.tipo === 'invocar') {
      const hx = sx + (izq ? 13 : -13), hy = sy - 58;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 20);
      ctx.drawImage(brillo(16, '#7affc8'), hx - 16, hy - 8);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.5) Juego.particula(e.x + azarEntre(-0.3, 0.3), e.y + azarEntre(-0.3, 0.3), 50, 0, 0, 12, 0.5, '#7affc8', { aditivo: true });
    }
    if (e.estado === 'aturdido') {
      ctx.fillStyle = '#ffe07a';
      for (let i = 0; i < 4; i++) {
        const a = t * 6 + i * 1.57;
        ctx.fillRect(Math.round(sx + Math.cos(a) * 11), Math.round(sy - 64 + Math.sin(a) * 3), 2, 1);
      }
    }
  },

  // La inundación de la fase 3: una lámina de agua que avanza desde el fondo de la gruta, con espuma en el borde.
  aguaArena(ctx, t) {
    const A = Mundo.mapa.arena, L = A.lamina;
    if (A.agua !== null && L) {
      const vf = (A.x + A.y - A.agua * Math.SQRT2) * 8 + Math.round(Math.sin(t * 2) * 1.5);
      const hh = Math.max(0, Math.min(L.h, Math.round(vf - L.y0)));
      if (hh > 0) {
        const x = L.x0 - this.cx, y = L.y0 - this.cy;
        ctx.drawImage(L.cv, 0, 0, L.w, hh, x, y, L.w, hh);
        ctx.globalAlpha = 0.85;
        if (hh >= 2) ctx.drawImage(L.espuma, 0, hh - 2, L.w, 2, x, y + hh - 2, L.w, 2);
        ctx.globalAlpha = 0.35;
        const k = Math.floor(t * 3) % 4;
        if (hh > 8 + k) ctx.drawImage(L.espuma, 0, hh - 7 - k, L.w, 1, x, y + hh - 7 - k, L.w, 1);
        ctx.globalAlpha = 1;
      }
    }
  },
  // En el suelo de la gruta: por dónde pasar las olas y los avisos rojos de los ataques del Capitán.
  avisosArena(ctx, t) {
    const A = Mundo.mapa.arena;
    // el hueco de cada ola: dos filas de marcas verdes que bajan de la orilla
    for (const o of A.olas) {
      ctx.globalAlpha = (o.espera > 0 ? 0.7 : 0.45) + 0.25 * Math.sin(t * 9);
      ctx.fillStyle = '#7affc8';
      const paso = (t * 2) % 0.5;
      for (let f = Math.min(o.f, 1.9) - paso; f > -A.r - 1; f -= 0.5) {
        for (const q of o.hueco) {
          const [x, y] = Juego.puntoArena(A, f, q);
          if (!Mundo.terreno(x, y)) continue;
          const [sx, sy] = this.scr(x, y);
          ctx.fillRect(sx - 1, sy, 3, 1);
          ctx.fillRect(sx, sy - 1, 1, 3);
        }
      }
      ctx.globalAlpha = 1;
    }
    for (const e of Juego.enemigos) {
      if (e.tipo !== 'capitan' || e.estado !== 'preparando') continue;
      const a = e.ataque, k = e.t / a.dur;
      ctx.globalAlpha = Math.floor(t * (6 + k * 16)) % 2 ? 0.95 : 0.5;
      ctx.fillStyle = '#ff4a3a';
      if (a.tipo === 'sable') {
        // el arco que barre el sable
        for (let g = -1.35; g <= 1.35; g += 0.04) {
          const [px, py] = this.scr(e.x + Math.cos(a.ang + g) * 2.5, e.y + Math.sin(a.ang + g) * 2.5);
          ctx.fillRect(px - 1, py, 2, 1);
        }
        for (const g of [-1.35, 1.35]) {
          for (let r = 0.8; r < 2.5; r += 0.25) {
            const [px, py] = this.scr(e.x + Math.cos(a.ang + g) * r, e.y + Math.sin(a.ang + g) * r);
            ctx.fillRect(px, py, 1, 1);
          }
        }
      } else if (a.tipo === 'embestida') {
        // el carril por donde va a cargar, con flechas que señalan hacia dónde
        const px = -a.uy, py = a.ux;
        for (let s = 0.8; s <= a.largo; s += 0.1) {
          for (const lado of [-0.75, 0.75]) {
            const [qx, qy] = this.scr(e.x + a.ux * s + px * lado, e.y + a.uy * s + py * lado);
            ctx.fillRect(qx, qy, 1, 1);
          }
        }
        const avance = (t * 3) % 1.4;
        for (let s = 1.3 + avance; s < a.largo; s += 1.4) {
          for (let k = -4; k <= 4; k++) {
            const lado = k * 0.09, atras = Math.abs(k) * 0.08;
            const [qx, qy] = this.scr(e.x + a.ux * (s - atras) + px * lado, e.y + a.uy * (s - atras) + py * lado);
            ctx.fillRect(qx, qy, 2, 1);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  },

  // Una ola: una pared de agua que cruza la gruta de lado a lado (menos por su hueco). Como va por una línea de
  // fondo constante, en la pantalla es horizontal: se pinta por columnas, juntando las que tienen la misma altura.
  ola(ctx, o, t) {
    const A = Mundo.mapa.arena, max = 12;
    const alto = o.espera > 0 ? Math.round(max * Math.max(0, 1 - o.espera / o.total)) : max;
    if (alto < 1) return;
    const sy = Math.round((A.x + A.y - o.f * Math.SQRT2) * 8 - this.cy), d0 = A.x - A.y;
    if (sy < -20 || sy > this.H + 30) return;
    const altura = new Int8Array(this.W + 1);
    for (let sx = 0; sx < this.W; sx++) {
      const q = ((sx + this.cx - OX) / 16 - d0) / Math.SQRT2;
      if (Math.abs(q) > A.r + 3 || (q > o.hueco[0] && q < o.hueco[1])) continue;
      const [x, y] = Juego.puntoArena(A, o.f, q);
      if (!Mundo.terreno(x, y)) continue;
      altura[sx] = Math.max(1, alto + Math.round(1.4 * Math.sin(q * 2.1 + t * 8) + 0.8 * Math.sin(q * 5.3 - t * 11)));
    }
    // por tramos de la misma altura: sombra en el suelo, cuerpo con sus franjas y la cresta de espuma
    const BANDAS = [['#2f6d8c', 1], ['#4a98b0', 0.62], ['#7ec8e8', 0.3]];
    let x0 = 0;
    for (let sx = 1; sx <= this.W; sx++) {
      if (sx < this.W && altura[sx] === altura[x0]) continue;
      const h = altura[x0], w = sx - x0;
      if (h > 0) {
        ctx.fillStyle = '#163150'; ctx.fillRect(x0, sy - 1, w, 3);
        for (const [c, k] of BANDAS) { ctx.fillStyle = c; ctx.fillRect(x0, sy - h, w, Math.max(1, Math.round(h * k))); }
        ctx.fillStyle = '#e8f6fa'; ctx.fillRect(x0, sy - h - 1, w, 1);
      }
      x0 = sx;
    }
    // vetas, destellos y espuma en los bordes (donde empieza el hueco o la pared)
    for (let sx = 0; sx < this.W; sx++) {
      const h = altura[sx];
      if (!h) continue;
      const mundo = sx + this.cx, r = hash2(mundo, 7, 3);
      if (r < 0.12) { ctx.fillStyle = '#2f6d8c'; ctx.fillRect(sx, sy - Math.round(h * 0.6), 1, Math.round(h * 0.4)); }
      else if (r > 0.9) { ctx.fillStyle = '#a9d4e2'; ctx.fillRect(sx, sy - h, 1, Math.round(h * 0.45)); }
      if ((mundo + Math.floor(t * 14)) % 9 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy - h - 2, 1, 1); }
      const izq = sx > 0 ? altura[sx - 1] : h, der = sx < this.W - 1 ? altura[sx + 1] : h;
      if (!izq || !der) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, sy - h - 1, 1, h);
        const salto = Math.floor(t * 12 + sx) % 4;
        ctx.fillRect(sx + (izq ? 1 : -1), sy - h - 2 - salto, 1, 1);
      }
    }
  },

  efectoJefe(ctx, f, p, t) {
    if (f.tipo === 'tajoJefe') {
      const arco = 150 * Math.PI / 180, a0 = f.ang - arco / 2, a1 = f.ang + arco / 2;
      const lead = a0 + (a1 - a0) * Math.min(1, p * 1.4), cola = Math.max(a0, lead - (a1 - a0) * 0.7);
      ctx.globalAlpha = 1 - p * 0.6;
      for (let a = cola; a <= lead; a += 0.035) {
        const k = (a - cola) / Math.max(0.001, lead - cola);
        for (const [R, z] of [[2.5, 22], [2.15, 24], [1.8, 25]]) {
          const [px, py] = this.scr(f.x + Math.cos(a) * R, f.y + Math.sin(a) * R);
          ctx.fillStyle = k > 0.75 ? '#ffffff' : k > 0.4 ? '#c8f0e4' : '#5a9a8a';
          ctx.fillRect(px, py - z, 2, 2);
        }
      }
      ctx.globalAlpha = 1;
    } else if (f.tipo === 'ondaJefe') {
      const R = 0.5 + 4 * p;
      ctx.globalAlpha = 1 - p;
      for (let a = 0; a < 6.283; a += 0.03) {
        const [px, py] = this.scr(f.x + Math.cos(a) * R, f.y + Math.sin(a) * R);
        ctx.fillStyle = Math.floor(a * 5) % 2 ? '#a9d4e2' : '#e8f6fa';
        ctx.fillRect(px, py - 2, 2, 1);
      }
      ctx.globalAlpha = 1;
    } else if (f.tipo === 'brujula') {
      // la brújula sale de la bruma del Capitán y vuela hasta tus manos
      const J = Juego.J, k = p * p * (3 - 2 * p);
      const x = f.x + (J.x - f.x) * k, y = f.y + (J.y - f.y) * k, z = 30 + 40 * Math.sin(Math.PI * p) - 12 * k;
      const [sx, sy] = this.scr(x, y), cv = CapitanArte.sprites().brujula;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.7;
      ctx.drawImage(brillo(14, '#ffe07a'), sx - 14, Math.round(sy - z) - 7);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.drawImage(cv, sx - 5, Math.round(sy - z) - 5);
      if (Math.random() < 0.6) Juego.particula(x, y, z, 0, 0, -6, 0.5, '#ffe07a', { aditivo: true });
    }
  },

  // Agujeros de luz de la pelea: el Capitán (para verlo venir) y las crestas de las olas.
  lucesArena(luz) {
    for (const e of Juego.enemigos) {
      if (e.tipo !== 'capitan' || e.vida <= 0 && e.estado !== 'muriendo') continue;
      const [sx, sy] = this.scr(e.x, e.y);
      luz(sx, sy - 30 - (e.z || 0), 60, 0.45);
    }
    const A = Mundo.mapa.arena;
    if (!A) return;
    for (const o of A.olas) {
      for (let q = -A.r; q <= A.r; q += 1.5) {
        const [x, y] = Juego.puntoArena(A, o.f, q), [sx, sy] = this.scr(x, y);
        luz(sx, sy - 6, 34, o.espera > 0 ? 0.4 : 0.75);
      }
    }
  },

  // Lo que dice un jefe (al verte o al caer), en un bocadillo encima de él.
  bocadilloCapitan(ctx) {
    for (const e of Juego.enemigos) {
      if (!e.jefe || !e.dicho) continue;
      const [sx, sy] = this.scr(e.x, e.y), lineas = Fuente.envolver(e.dicho.texto, 190);
      const w = Math.max(...lineas.map(l => Fuente.ancho(l))) + 8, h = lineas.length * 10 + 2;
      const x = Math.round(Math.max(4, Math.min(this.W - w - 4, sx - w / 2))), y = Math.round(Math.max(Juego.jefeActivo() ? 38 : 18, sy - (e.alto || 74) - h));
      ctx.globalAlpha = Math.max(0, e.dicho.k);
      ctx.fillStyle = '#1a1420';
      ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = '#e4f4ee';
      ctx.fillRect(x, y, w, h);
      ctx.fillRect(sx - 1, y + h, 3, 1);
      ctx.fillRect(sx, y + h + 1, 1, 1);
      lineas.forEach((l, i) => Fuente.dibujar(ctx, l, x + 4, y + 2 + i * 10, '#1a2a2a'));
      ctx.globalAlpha = 1;
    }
  },
});

// ---------------------------------------------------------------- la barra del jefe, arriba
Object.assign(UI, {
  barraJefe(ctx, e) {
    const w = Math.max(150, Math.min(230, this.W - 320)), x = Math.round(this.W / 2 - w / 2), y = 4, k = Math.max(0, e.vida / e.vidaMax);
    const lleno = Math.round(w * k), destello = e.inmune > 0 && Math.floor(Juego.tiempo * 10) % 2;
    const bestia = e.tipo === 'bestia';
    Fuente.dibujar(ctx, e.nombre, this.W / 2, y, bestia ? '#e0c0ff' : '#9affd8', '#100c14', 1, 'c');
    ctx.fillStyle = '#100c14'; ctx.fillRect(x - 2, y + 9, w + 4, 8);
    ctx.fillStyle = bestia ? '#1e1028' : '#10262a'; ctx.fillRect(x, y + 10, w, 6);
    ctx.fillStyle = destello ? '#f6eeff' : bestia ? '#8a4ac8' : '#2fb894'; ctx.fillRect(x, y + 10, lleno, 6);
    ctx.fillStyle = destello ? '#ffffff' : bestia ? '#d8a8ff' : '#9affd8'; ctx.fillRect(x, y + 10, lleno, 1);
    ctx.fillStyle = bestia ? '#4a2a6a' : '#1a6a5a'; ctx.fillRect(x, y + 15, lleno, 1);
    // las marcas donde cambia de fase
    for (const p of e.fases || [0.6, 0.25]) {
      const mx = x + Math.round(w * p);
      ctx.fillStyle = '#100c14'; ctx.fillRect(mx, y + 10, 1, 6);
      ctx.fillStyle = '#f2ece0'; ctx.fillRect(mx, y + 7, 1, 2);
    }
    Fuente.dibujar(ctx, ['Jefe', 'nivel ' + e.nivel, 'fase ' + e.fase].join(' · '), this.W / 2, y + 20, bestia ? '#c8b0d8' : '#a8c8c0', '#100c14', 1, 'c');
  },
});
