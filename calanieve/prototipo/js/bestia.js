'use strict';
/* La Bestia de Robledo, el jefe del Bosque de Robledo (capítulos 4 y 9): Lobo Viejo, el que guiaba la manada del
   bosque, convertido por la Bruma en un lobo gigante. Espera en la boca del roble hueco, al fondo de la guarida del
   Robledal Negro; al entrar, unas zarzas cierran la senda y la Bestia sale aullando.
   Fase 1: zarpazos de cerca y embestidas: se agacha (el carril se marca en el suelo) y corre en línea recta; si se da
   contra un tronco o contra la espesura, se queda aturdida un momento (es cuando más se le puede pegar).
   Fase 2 (menos del 65 % de vida): con cada aullido llama a la manada: dos lobos de sombra.
   Fase 3 (menos del 30 %): enfurecida, va más deprisa, embiste dos veces seguidas y llama a tres lobos.
   Si caes, todo vuelve a empezar. Si cae ella: habla, se deshace en bruma, suelta su botín (con el Colmillo de la
   Bestia), suena la sirena del faro y Tomás aparece entre la bruma. */

const BESTIA = { nivel: 16, fases: [0.65, 0.3], alto: 56 };
const FRASE_BESTIA = '¿Otro farero? Este bosque es de la Bruma... y de mis dientes.';
// Lo que dice al caer: [cuándo empieza (s), cuánto dura (s), texto].
const DESPEDIDA_BESTIA = [
  [0.9, 2.6, 'La luz... quema. Hacía mucho que no veía el bosque así.'],
  [3.6, 3.3, 'Yo guiaba la manada de Robledo... hasta que el hombre de la capa negra me dio de beber Bruma.'],
  [7.0, 2.8, 'Tu viejo farero se me escapó. Corre más que tú, cachorro.'],
];
const BESTIA_T = { disuelve: 10, botin: 10.5, sirena: 11.6 };
const BESTIA_CAMBIA = new Set(['persiguiendo', 'preparando', 'atacando', 'recuperando', 'aturdido']);

// ---------------------------------------------------------------- el dibujo
PAL_BOSQUE.bestia = { k: '#0c0812', f: '#1e1828', F: '#302840', L: '#4a3e60', v: '#a060f0', e: '#ff8a3a', E: '#ffe0b0', n: '#050308',
  w: '#f2ece0', m: '#7a1a2a', c: '#5a4a6a' };

// La Bestia de perfil, mirando a la derecha: como un lobo de sombra (pintarLobo) pero más del doble de grande, con la
// crin erizada, los ojos como brasas, los colmillos fuera y cicatrices. pose: quieto, paso, agazapado, salto, aullido,
// zarpa (la pata de delante en alto) o dormido; fase: el paso de las patas.
function pintarBestia(pose, fase) {
  const S = 2.2, TOP = 8, pal = PAL_BOSQUE.bestia, P = new Px(Math.round(31 * S) + 2, Math.round(20 * S) + TOP + 2), c = k => hex(pal[k]);
  const X = x => x * S + 1, Y = y => y * S + TOP, suelo = 17.6;
  const baja = pose === 'agazapado' ? 2 : pose === 'dormido' ? 4 : 0, alto = pose === 'salto' ? -2 : 0;
  const pata = (x0, y0, x1, y1, col) => { P.linea(X(x0), Y(y0), X(x1), Y(y1), col, 5); P.elipse(X(x1) + 2, Y(y1), 3.2, 1.8, col); };
  const elipse = (x, y, rx, ry, col) => P.elipse(X(x), Y(y), rx * S, ry * S, col);
  const poligono = (pts, col) => P.poligono(pts.map(([x, y]) => [X(x), Y(y)]), col);
  if (pose === 'salto') {
    pata(8, 11 + alto, 2, 14, c('k')); pata(19, 10 + alto, 26, 12, c('k'));
    pata(9, 11 + alto, 3, 15, c('f')); pata(20, 11 + alto, 27, 14, c('f'));
  } else if (pose === 'aullido') {
    pata(8, 13, 7, suelo, c('k')); pata(15, 12, 15, suelo, c('k'));
    pata(9, 13, 9, suelo, c('f')); pata(17, 12, 17, suelo, c('f'));
  } else if (pose === 'zarpa') {
    pata(8, 12, 8, suelo, c('k')); pata(18, 12, 19, suelo, c('k'));
    pata(10, 12, 10, suelo, c('f')); pata(20, 11, 26, 5, c('f'));
    // las garras de la pata en alto
    for (const [dx, dy] of [[1.5, -1.6], [2.2, -0.4], [2.2, 0.8]]) P.linea(X(26) + 2, Y(5), X(26 + dx), Y(5 + dy), c('w'));
  } else if (pose !== 'dormido') {
    const s = Math.sin(fase) * 2, q = Math.sin(fase + Math.PI) * 2, dob = pose === 'agazapado' ? 1 : 0;
    pata(8, 12 + baja, 8 + q, suelo, c('k')); pata(18, 12 + baja, 18 + s + dob, suelo, c('k'));
    pata(10, 12 + baja, 10 + s, suelo, c('f')); pata(20, 12 + baja, 20 + q + dob, suelo, c('f'));
  }
  let hx = 22, hy = 6, y0 = 10 + baja + alto;
  if (pose === 'dormido') {
    poligono([[5, 15], [2, 14], [1, 16], [6, 17.5], [14, 17.5]], c('f'));
    elipse(13, 14, 9, 3, c('f'));
    elipse(21, 14.5, 3.2, 2.4, c('f'));
    poligono([[22, 14], [26, 15], [25.5, 16.5], [22, 16.5]], c('f'));
    poligono([[19.5, 12.5], [21, 11], [22, 13]], c('F'));
    hx = 21; hy = 14;
  } else if (pose === 'aullido') {
    poligono([[6, 12], [2, 13], [1, 15], [5, 16], [9, 15]], c('f'));
    elipse(9, 13, 4, 3.4, c('f'));
    elipse(14, 10, 5, 3.4, c('f'));
    poligono([[15, 9], [18, 3], [21, 4], [18.5, 11]], c('f'));
    elipse(19.5, 3.5, 2.6, 2.4, c('f'));
    poligono([[20.5, 2], [24, 0], [24.5, 1.5], [21.5, 4.5]], c('f'));
    poligono([[17.5, 2.5], [17.5, 0], [19, 1.5]], c('F'));
    P.linea(X(21.5), Y(4), X(24), Y(2), c('m'), 2);
    hx = 19.5; hy = 3.5;
  } else {
    const ry = pose === 'salto' ? 2.8 : 3.3, rx = pose === 'salto' ? 8.5 : 7.5;
    poligono([[6.5, y0 - 2], [2.5, y0 - 3.5 + baja], [0.5, y0 - 1.5 + baja], [2, y0 + 0.5], [6, y0 + 1]], c('f'));
    elipse(8, y0 + 0.5, 3.2, 3.2, c('f'));
    elipse(13.5, y0, rx, ry, c('f'));
    elipse(18.5, y0, 3.4, 3.6, c('f'));
    hy = 6 + baja * 1.5 + alto; hx = 22 + (pose === 'salto' ? 1 : 0);
    if (pose === 'zarpa') hy += 1;
    poligono([[17, y0 - 3], [hx - 1.5, hy - 1], [hx, hy + 3], [18.5, y0 + 2]], c('f'));
    elipse(hx, hy, 3, 2.6, c('f'));
    poligono([[hx + 1.5, hy - 0.5], [hx + 5.5, hy + 1], [hx + 5, hy + 2], [hx + 1.5, hy + 2.5]], c('f'));
    poligono([[hx - 1.5, hy - 1.5], [hx - 1, hy - 5], [hx + 0.5, hy - 2]], c('F'));
    poligono([[hx, hy - 2], [hx + 1.5, hy - 4.5], [hx + 2, hy - 1]], c('F'));
    // la boca abierta enseña los colmillos
    const abre = pose === 'salto' || pose === 'zarpa' || pose === 'agazapado';
    if (abre) {
      P.linea(X(hx + 1.5), Y(hy + 2), X(hx + 5), Y(hy + 2.5), c('m'), 2);
      for (const dx of [2.2, 3.4, 4.5]) { P.set(X(hx + dx), Y(hy + 1.6), c('w')); P.set(X(hx + dx), Y(hy + 2.4), c('w')); }
    } else {
      P.linea(X(hx + 2), Y(hy + 2), X(hx + 4.5), Y(hy + 2), c('k'));
      P.set(X(hx + 3.6), Y(hy + 2.3), c('w'));
    }
    P.set(X(hx + 5.5), Y(hy + 1), c('n')); P.set(X(hx + 5.5) + 1, Y(hy + 1), c('n'));
  }
  // la luz desde arriba a la izquierda (como en los lobos)
  for (let x = 0; x < P.w; x++) {
    let arriba = -1, abajo = -1;
    for (let y = 0; y < P.h; y++) if (P.alfa(x, y)) { if (arriba < 0) arriba = y; abajo = y; }
    if (arriba < 0) continue;
    const f = hex(pal.f);
    const es = (y, k) => { const i = (y * P.w + x) * 4; return P.d[i] === f[0] && P.d[i + 1] === f[1] && P.d[i + 2] === f[2] && P.set(x, y, c(k)); };
    es(arriba, x < P.w * 0.5 ? 'L' : 'F'); es(arriba + 1, 'F'); es(arriba + 2, 'F');
    if (abajo - arriba > 10) { es(abajo - (pose === 'dormido' ? 0 : 10), 'k'); es(abajo - (pose === 'dormido' ? 1 : 11), 'k'); }
  }
  // la crin erizada: pinchos de pelo por el lomo y el cuello
  if (pose !== 'dormido') {
    const lomo = pose === 'aullido' ? [[6, 9], [8, 8.5], [10, 8], [12, 7.2], [14, 6.6], [15.5, 5.2], [16.5, 3.8]]
      : [[7, y0 - 2.2], [9, y0 - 3], [11, y0 - 3.4], [13, y0 - 3.4], [15, y0 - 3.4], [16.6, y0 - 3.6], [18, y0 - 4.2]];
    lomo.forEach(([x, y], i) => {
      const a = -Math.PI / 2 - 0.5 + (i % 2) * 0.3, L = 2.4 + (i % 3) * 0.6;
      P.linea(X(x), Y(y), X(x + Math.cos(a) * L), Y(y + Math.sin(a) * L), c(i % 2 ? 'F' : 'k'), 2);
    });
  }
  // los ojos, dos brasas con un punto claro; las cicatrices y las vetas moradas de la Bruma
  const ox = pose === 'dormido' ? hx + 0.8 : hx + 0.5, oy = pose === 'dormido' ? hy - 0.6 : hy - 0.6;
  if (pose !== 'dormido') {
    P.rect(X(ox), Y(oy), X(ox) + 2, Y(oy) + 1, c('e'));
    P.set(X(ox) + 1, Y(oy), c('E'));
    P.rect(X(ox + 1.3), Y(oy), X(ox + 1.3) + 1, Y(oy) + 1, c('e'));
    P.linea(X(hx - 1), Y(hy - 2), X(hx + 1.2), Y(hy + 1), c('c'));
  } else P.linea(X(ox), Y(oy), X(ox) + 2, Y(oy), c('k'));
  for (const [x, y] of [[9, 9], [11, 8], [12, 9], [14, 8], [15, 9], [16, 10], [7, 10], [10, 11]]) {
    const px = X(x), py = Y(y + baja + alto);
    if (P.alfa(Math.round(px), Math.round(py))) { P.set(px, py, c('v')); P.set(px + 1, py, c('v')); }
  }
  P.contorno(hex('#050308'));
  return P.lienzo();
}

// ---------------------------------------------------------------- la pelea
Object.assign(Juego, {
  semillaGuarida() { return this.semillas.guarida || (this.semillas.guarida = 1 + Math.floor(Math.random() * 1e9)); },
  // Cada vez que se entra desde Robledo, el robledal es otro (y su baliza del fondo, apagada).
  nuevaGuarida() {
    this.semillas.guarida = 1 + Math.floor(Math.random() * 1e9);
    delete this.registroBalizas.guarida;
    const J = this.J;
    if (J.balizaActual.mapa === 'guarida') J.balizaActual = { mapa: 'guarida', i: 0 };
  },
  prepararSpritesBestia() {
    if (this.SP.bestia) return;
    const paso = [0, 1, 2, 3].map(i => pintarBestia('paso', i * Math.PI / 2)), quieto = pintarBestia('quieto', Math.PI / 2);
    this.SP.bestia = { quieto, paso, agazapado: pintarBestia('agazapado', 0), salto: pintarBestia('salto', 0), aullido: pintarBestia('aullido', 0),
      zarpa: pintarBestia('zarpa', 0), dormido: pintarBestia('dormido', 0), bruma: this.disolver(quieto) };
  },
  // Al entrar en el robledal: la página de Miguel sigue en su campamento hasta que la lees; y la Bestia, en su roble.
  prepararGuarida(m, primera) {
    this.ponerVecino(m, 'cuaderno', !this.leidoCuaderno());
    if (primera && m.guarida && !this.jefes.bestia) this.enemigos.push(this.crearBestia(m.guarida));
  },
  leidoCuaderno() {
    const i = MISIONES.findIndex(q => q.id === 'rastro');
    return i >= 0 && this.mision > i;
  },
  dentroGuarida(A, p) {
    if (Math.hypot(p.x - A.x, p.y - A.y) > A.r * 0.82) return false;
    const P = A.puerta;
    return !P || Math.hypot(p.x - P.x, p.y - P.y) > P.radio + 1.4;
  },
  crearBestia(A) {
    const T = TIPOS_ENEMIGO.bestia, nivel = BESTIA.nivel, H = A.hueco;
    this.prepararSpritesBestia();
    const e = {
      tipo: 'bestia', jefe: true, tema: 'bestia', fases: BESTIA.fases, alto: BESTIA.alto,
      nido: { x: H.x, y: H.y, vivos: 1, zona: 3, nivel: [nivel, nivel] }, x: H.x, y: H.y, hx: H.x, hy: H.y, z: 0,
      r: T.r, nivel, elite: false, mods: [], nombre: T.nombre, peso: 0.1,
      vidaMax: Math.round(BAL.vidaEnemigo(nivel) * T.vida), dano: BAL.golpeEnemigo(nivel) * T.dano,
      estado: 'esperando', t: 0, vx: 0, vy: 0, flash: 0, cdAtaque: 0, cdCuchillo: 0, escudo: 0, tEscudo: 9, inmune: 0,
      angulo: 0, retraso: 0, yaHuyo: false, ladoX: 1, aturdidoDur: 0, parpadeo: 3, paso: 0, anda: false, giro: 1, cuchillo: false,
      fase: 0, ataque: null, cd: {}, estelas: [], dicho: null,
    };
    e.vida = e.vidaMax;
    this.reponerBestia(e, A);
    return e;
  },
  // Vuelve a su roble con toda su vida (al empezar, o si caes en la pelea).
  reponerBestia(e, A) {
    const H = A.hueco;
    Object.assign(e, { x: H.x, y: H.y, z: 0, estado: 'esperando', fase: 0, t: 0, vx: 0, vy: 0, vida: e.vidaMax, inmune: 0, flash: 0,
      ataque: null, estelas: [], dicho: null, borrar: false, ladoX: 1, vecesAturdida: 0 });
    e.cd = { zarpazo: 0.6, embestida: 2.5, aullido: 99 };
    const R = Mundo.mapa && Mundo.mapa.decor && Mundo.mapa.decor.find(o => o.tipo === 'robleHueco');
    if (R) R.brillos = PropsRobledal.robleHueco().brillos;
  },
  // Si caes (o te vas del mapa) en mitad de la pelea: se secan las zarzas, se van los lobos y la Bestia vuelve al roble.
  reiniciarBestia(e, m = Mundo.mapa) {
    const A = m && m.guarida;
    if (m && m.abrirGuarida) m.abrirGuarida();
    this.enemigos = this.enemigos.filter(o => !o.invocado);
    if (this.jefes.bestia || !A) { e.borrar = true; return; }
    this.reponerBestia(e, A);
  },

  actualizarBestia(e, dt, dx, dy, d, andar) {
    const J = this.J, A = Mundo.mapa.guarida, vivo = J.estado !== 'muerto';
    if (!A) return;
    for (const k in e.cd) e.cd[k] -= dt;
    for (const s of e.estelas) s.t -= dt;
    e.estelas = e.estelas.filter(s => s.t > 0);
    // en la fase 3 todo va un 30 % más deprisa y pega más fuerte
    const prisa = e.fase >= 3 ? 1.3 : 1, fuerza = e.fase >= 3 ? 1.2 : 1;
    const mirar = () => { if (Math.abs(dx - dy) > 0.05) e.ladoX = dx - dy > 0 ? 1 : -1; };
    e.anda = false;
    if (e.dicho && e.estado !== 'muriendo' && (e.dicho.t -= dt) <= 0) e.dicho = null;
    else if (e.dicho && e.estado !== 'muriendo') e.dicho.k = Math.min(1, e.dicho.t * 3, (e.dicho.dur - e.dicho.t) * 4 + 0.01);
    if (vivo && e.fase > 0 && BESTIA_CAMBIA.has(e.estado)) {
      if (e.fase === 1 && e.vida <= e.vidaMax * e.fases[0]) { this.rugirBestia(e, 2); return; }
      if (e.fase === 2 && e.vida <= e.vidaMax * e.fases[1]) { this.rugirBestia(e, 3); return; }
    }
    switch (e.estado) {
      case 'esperando':
        if (vivo && this.dentroGuarida(A, J)) this.empezarBestia(e, A);
        break;
      case 'saliendo': {
        // sale del roble hacia la arena, aullando
        const k = Math.min(1, e.t / 1.3);
        e.x = e.sx + (e.lx - e.sx) * k; e.y = e.sy + (e.ly - e.sy) * k;
        e.anda = true; e.paso += dt * 3; mirar();
        if (k >= 1) { e.estado = 'persiguiendo'; e.t = 0; e.fase = 1; }
        break;
      }
      case 'volviendo':
        e.estado = 'quieto'; e.t = 0; e.ataque = null;
        Sonido.sonar('grunido');
        break;
      case 'quieto':
        break;
      case 'persiguiendo': {
        if (!vivo) break;
        mirar();
        if (e.fase >= 2 && e.cd.aullido <= 0 && this.invocados() < 4) { this.prepararBestia(e, 'aullido', 0.85 / prisa); break; }
        if (d < 2.2 + J.r && e.cd.zarpazo <= 0) { this.prepararBestia(e, 'zarpazo', 0.6 / prisa); break; }
        if (d > 3.2 && d < 11 && e.cd.embestida <= 0) { this.prepararBestia(e, 'embestida', 0.95 / prisa); break; }
        // da vueltas alrededor del personaje, acercándose poco a poco
        const L = d || 1, gx = -dy / L * e.giro, gy = dx / L * e.giro, cerca = d < 3.4 ? 0.25 : 1;
        andar(e.x + dx * cerca + gx * 2.2, e.y + dy * cerca + gy * 2.2, (e.fase >= 3 ? 3.2 : 2.6));
        if (Math.random() < dt * 0.3) e.giro *= -1;
        break;
      }
      case 'preparando': {
        const a = e.ataque;
        // apunta durante casi todo el aviso; al final ya no corrige (para que se pueda esquivar)
        if (vivo && a.tipo !== 'aullido' && e.t < a.dur * 0.7) { a.ux = dx / (d || 1); a.uy = dy / (d || 1); a.ang = Math.atan2(dy, dx); mirar(); }
        if (e.t >= a.dur) this.soltarBestia(e, A, fuerza, prisa);
        break;
      }
      case 'atacando':
        if (e.t >= 0.45 / prisa) this.seguirBestia(e);
        break;
      case 'cargando': {
        const a = e.ataque, paso = 13.5 * prisa * dt, x0 = e.x, y0 = e.y;
        Mundo.mover(e, a.ux * paso, a.uy * paso, e.r);
        const hecho = Math.hypot(e.x - x0, e.y - y0);
        a.recorrido += hecho; e.paso += hecho; e.anda = true;
        if (Math.floor(e.t / 0.045) !== Math.floor((e.t - dt) / 0.045)) e.estelas.push({ x: e.x, y: e.y, t: 0.32 });
        if (!a.golpeo && vivo && Math.hypot(J.x - e.x, J.y - e.y) < e.r + J.r + 0.35) {
          a.golpeo = true;
          if (this.herirJugador(e.dano * 1.35 * fuerza, e.nivel)) this.empujarJugador(a.ux, a.uy, 2.6);
          Opciones.vibrar(50);
        }
        if (hecho < paso * 0.35) {
          // contra un tronco o la espesura: se queda aturdida
          e.estado = 'aturdido'; e.t = 0; e.aturdidoDur = 2; e.vecesAturdida = (e.vecesAturdida || 0) + 1;
          this.temblor = Math.max(this.temblor, 6);
          Sonido.sonar('choque');
          Opciones.vibrar(60);
          this.rafaga(e.x + a.ux * 0.8, e.y + a.uy * 0.8, 16, ['#5a4430', '#3e2e20', '#2a3a1e', '#a080c0'], { vmin: 1, vmax: 3.2, vzmin: 20, vzmax: 70, g: 160, z: 24, tmin: 0.4, tmax: 0.9 });
          this.aviso('¡La Bestia se ha dado contra el tronco! Ahora', '#ffd75e', 1.6);
        } else if (a.recorrido >= a.largo) {
          // en la fase 3, embiste otra vez enseguida
          if (e.fase >= 3 && !a.segunda && vivo) { this.prepararBestia(e, 'embestida', 0.5, true); break; }
          e.estado = 'recuperando'; e.t = 0;
        }
        break;
      }
      case 'recuperando':
        if (e.t >= 0.8 / prisa) this.seguirBestia(e);
        break;
      case 'aturdido':
        if (e.t >= e.aturdidoDur) this.seguirBestia(e);
        break;
      case 'rugiendo':
        if (!e.ataque.hecho && e.t >= 0.4) { e.ataque.hecho = true; this.ondaBestia(e); }
        if (e.t >= 1.8) this.cambiarFaseBestia(e, A);
        break;
      case 'muriendo':
        this.despedidaBestia(e, A);
        break;
    }
  },
  seguirBestia(e) { e.estado = 'persiguiendo'; e.t = 0; e.ataque = null; },

  // Empieza la pelea: las zarzas cierran la senda, la Bestia aúlla dentro del roble y sale a la arena.
  empezarBestia(e, A) {
    const J = this.J;
    Mundo.mapa.cerrarGuarida(this.tiempo);
    const R = Mundo.mapa.decor.find(o => o.tipo === 'robleHueco');
    if (R) R.brillos = R.brillos.filter(b => b[1] < -40);
    this.temblor = Math.max(this.temblor, 6);
    Sonido.sonar('zarzas');
    Sonido.sonar('aullidoBestia');
    this.pocionesJefe = 0;
    Opciones.vibrar(60);
    this.anunciar('La Bestia de Robledo', 'El lobo de la Bruma', '#d8a8ff', 3);
    const dx = J.x - e.x, dy = J.y - e.y, L = Math.hypot(dx, dy) || 1;
    const [lx, ly] = this.sitioLibre(e.x + dx / L * 2.6, e.y + dy / L * 2.6, e.r);
    Object.assign(e, { estado: 'saliendo', t: 0, sx: e.x, sy: e.y, lx, ly });
    e.dicho = { texto: FRASE_BESTIA, t: 3.6, dur: 3.6, k: 0 };
    e.cd = { zarpazo: 1.4, embestida: 3, aullido: 99 };
    this.efectos.push({ tipo: 'aullidoBestia', x: e.x, y: e.y, t: 0, dur: 1, luz: 60 });
  },

  prepararBestia(e, tipo, dur, segunda = false) {
    const J = this.J, dx = J.x - e.x, dy = J.y - e.y, d = Math.hypot(dx, dy) || 1;
    e.estado = 'preparando'; e.t = 0;
    e.ataque = { tipo, dur, ux: dx / d, uy: dy / d, ang: Math.atan2(dy, dx), largo: Math.min(10, d + 3.5), recorrido: 0, golpeo: false, segunda };
    if (tipo === 'zarpazo') Sonido.sonar('grunido');
    else if (tipo === 'embestida') Sonido.sonar('tensarBestia');
    else if (tipo === 'aullido') { e.inmune = Math.max(e.inmune, dur + 0.3); Sonido.sonar('aullidoBestia'); }
  },
  soltarBestia(e, A, fuerza, prisa) {
    const J = this.J, a = e.ataque, vivo = J.estado !== 'muerto';
    switch (a.tipo) {
      case 'zarpazo': {
        // un zarpazo en arco delante de ella (el aviso rojo del suelo marca hasta dónde llega)
        e.estado = 'atacando'; e.t = 0; e.cd.zarpazo = 1.4 / prisa;
        Sonido.sonar('zarpazo');
        this.efectos.push({ tipo: 'zarpazoBestia', x: e.x, y: e.y, ang: a.ang, t: 0, dur: 0.28 });
        const dx = J.x - e.x, dy = J.y - e.y, d = Math.hypot(dx, dy) || 0.001;
        let dif = Math.abs(Math.atan2(dy, dx) - a.ang);
        if (dif > Math.PI) dif = 2 * Math.PI - dif;
        if (vivo && d <= 2.6 + J.r && (d < 0.9 || dif <= 1.3) && this.herirJugador(e.dano * fuerza, e.nivel)) this.empujarJugador(dx / d, dy / d, 1.3);
        Mundo.mover(e, Math.cos(a.ang) * 0.35, Math.sin(a.ang) * 0.35, e.r);
        break;
      }
      case 'embestida':
        e.estado = 'cargando'; e.t = 0; e.cd.embestida = (e.fase >= 2 ? 5 : 6) / prisa;
        Sonido.sonar('lanzarse');
        break;
      case 'aullido':
        e.estado = 'atacando'; e.t = 0; e.cd.aullido = e.fase >= 3 ? 14 : 16;
        this.invocarManada(e, A, e.fase >= 3 ? 3 : 2);
        this.efectos.push({ tipo: 'aullidoBestia', x: e.x, y: e.y, t: 0, dur: 1, luz: 60 });
        break;
    }
  },
  // La manada: lobos de sombra que salen de la espesura, por el borde de la arena, lejos de ti.
  invocarManada(e, A, n) {
    const J = this.J;
    for (let i = 0; i < n; i++) {
      let x = null, y = null;
      for (let k = 0; k < 60 && x === null; k++) {
        const a = Math.random() * 6.283, dd = A.r * (0.7 + Math.random() * 0.2), cx = A.x + Math.cos(a) * dd, cy = A.y + Math.sin(a) * dd;
        if (Mundo.terreno(cx, cy) >= 2 && Mundo.libre(cx, cy, 0.4) && Math.hypot(J.x - cx, J.y - cy) > 4) { x = cx; y = cy; }
      }
      if (x === null) continue;
      const nido = { x, y, zona: 3, u: 0, tipo: 'lobo', vivos: 1, espera: 0, elite: 0, nivel: [15, 15], cantidad: [1, 1] };
      const o = this.crearEnemigo('lobo', nido, x, y, false);
      Object.assign(o, { invocado: true, estado: 'despertando', retraso: 0.2 + i * 0.25, t: 0 });
      this.enemigos.push(o);
      this.rafaga(x, y, 10, ['#7a3fb0', '#2a2636', '#c060f0'], { aditivo: true, vmin: 0.3, vmax: 1.2, vzmin: 10, vzmax: 40, z: 6, tmin: 0.4, tmax: 0.8 });
    }
  },
  // El aullido al cambiar de fase: no se le puede hacer daño y te aparta con una onda.
  rugirBestia(e, fase) {
    e.estado = 'rugiendo'; e.t = 0; e.inmune = 1.9; e.ataque = { tipo: 'rugido', fase, hecho: false };
    Sonido.sonar('aullidoBestia');
    Opciones.vibrar([60, 40, 60]);
  },
  ondaBestia(e) {
    const J = this.J, d = this.dist(J, e);
    this.temblor = Math.max(this.temblor, 7);
    this.efectos.push({ tipo: 'ondaJefe', x: e.x, y: e.y, t: 0, dur: 0.6, luz: 90 });
    this.efectos.push({ tipo: 'aullidoBestia', x: e.x, y: e.y, t: 0, dur: 1.1, luz: 60 });
    this.rafaga(e.x, e.y, 26, ['#7a3fb0', '#c060f0', '#2a2636', '#e8d4ff'], { aditivo: true, vmin: 1.5, vmax: 4.5, vzmin: 30, vzmax: 90, g: 200, z: 24, tmin: 0.5, tmax: 1 });
    if (J.estado !== 'muerto' && d < 4.4) this.empujarJugador((J.x - e.x) / (d || 1), (J.y - e.y) / (d || 1), 1.5 + 2.5 * (1 - d / 4.4));
  },
  cambiarFaseBestia(e, A) {
    e.fase = e.ataque.fase;
    if (e.fase === 2) {
      e.cd.aullido = 0.3;
      this.aviso('¡La Bestia llama a la manada! Acaba con los lobos o esquívalos', '#d8a8ff', 3.5);
    } else {
      e.cd.aullido = 2; e.cd.embestida = 1;
      this.aviso('La Bestia se enfurece: embiste dos veces seguidas', '#ff9a7a', 3.5);
    }
    this.seguirBestia(e);
  },

  // ---------------------------------------------------------------- la caída de la Bestia
  caerBestia(e) {
    Object.assign(e, { vida: 0, estado: 'muriendo', t: 0, vx: 0, vy: 0, ataque: null, inmune: 99, dicho: null, z: 0 });
    // (los avisos de la pelea se retiran: ahora hablan sus últimas palabras)
    this.avisos.length = 0;
    for (const o of this.enemigos) {
      if (!o.invocado || o.estado === 'muriendo') continue;
      o.vida = 0; o.estado = 'muriendo'; o.t = 0;
      this.rafaga(o.x, o.y, 9, ['#c0a0e0', '#8a62b0', '#e4d4f6'], { vmin: 0.15, vmax: 0.7, vzmin: 4, vzmax: 14, g: -16, tmin: 0.8, tmax: 1.4, z: 12, tam: 2 });
    }
    // el último golpe, a cámara lenta
    this.pausaGolpe = 0.5;
    this.temblor = Math.max(this.temblor, 8);
    Sonido.sonar('jefeCae');
    this.rafaga(e.x, e.y, 30, ['#c0a0e0', '#a060f0', '#e4d4f6'], { aditivo: true, vmin: 0.5, vmax: 2.5, vzmin: 20, vzmax: 80, z: 30, tmin: 0.6, tmax: 1.2 });
  },
  // Tumbada, dice sus últimas palabras; luego se deshace en bruma, suelta su botín y suena la sirena del faro.
  despedidaBestia(e, A) {
    const J = this.J, t = e.t, T = BESTIA_T;
    const linea = DESPEDIDA_BESTIA.find(([t0, dur]) => t >= t0 && t < t0 + dur);
    e.dicho = linea ? { texto: linea[2], k: Math.min(1, (t - linea[0]) * 4, (linea[0] + linea[1] - t) * 4) } : null;
    if (linea && !linea.dicha) { linea.dicha = true; Sonido.murmullo(0.45); }
    if (Math.random() < 0.3) this.particula(e.x + azarEntre(-0.6, 0.6), e.y + azarEntre(-0.6, 0.6), azarEntre(10, 40), 0, 0, 14, 1, '#c0a0e0', { aditivo: true });
    if (!e.disuelto && t >= T.disuelve) {
      e.disuelto = true;
      Sonido.sonar('muerte');
      this.rafaga(e.x, e.y, 44, ['#c0a0e0', '#8a62b0', '#e4d4f6', '#a060f0'], { vmin: 0.2, vmax: 1.3, vzmin: 6, vzmax: 30, g: -20, tmin: 1, tmax: 2, z: 30, tam: 2 });
    }
    if (!e.repartido && t >= T.botin) {
      // el botín, la experiencia y la misión van juntos (y se guardan)
      e.repartido = true;
      this.botinBestia(e);
      this.jefes.bestia = true;
      Logros.lograr('bestia');
      this.ganarXP(BAL.xpEnemigo(e.nivel) * TIPOS_ENEMIGO.bestia.xp);
      this.progresoMision('jefe', 'bestia');
      this.guardar();
    }
    if (!e.cerrado && t >= T.sirena && !(this.cartel && this.cartel.t > 0.4)) {
      e.cerrado = true;
      e.borrar = true;
      for (const l of DESPEDIDA_BESTIA) l.dicha = false;
      Musica.callar(6.5);
      Sonido.sonar('sirena');
      this.anunciar('La luz del faro crece', 'La Bruma se retira del Bosque de Robledo', '#ffe07a', 4.5);
      this.efectos.push({ tipo: 'nivel', x: J.x, y: J.y, t: 0, dur: 1.4 });
      Mundo.mapa.abrirGuarida();
      // cuando acaba la sirena, Tomás aparece un momento entre la bruma (capítulo 2)
      this.pendiente = { escena: 'tomasBosque', en: this.tiempo + 6.5 };
    }
  },
  // De cuatro a seis objetos (con el Colmillo de la Bestia y uno raro o épico seguro), doblones y pociones.
  botinBestia(e) {
    this.soltar('doblones', this.doblones(azarEntero(260, 340)), e.x, e.y);
    this.soltar('doblones', this.doblones(azarEntero(90, 130)), e.x, e.y);
    this.soltar('pocion', 1, e.x, e.y);
    this.soltar('pocion', 1, e.x, e.y);
    this.soltar('pocionLuz', 1, e.x, e.y);
    const objetos = [this.generarObjeto(e.nivel, { rareza: Math.random() < 0.3 ? 'epico' : 'raro' })];
    if (!this.tieneLegendario('colmillo')) objetos.unshift(this.crearLegendario('colmillo'));
    for (let n = azarEntero(4, 6); objetos.length < n;) objetos.push(this.generarObjeto(e.nivel, { rareza: Math.random() < 0.25 ? 'raro' : 'magico' }));
    for (const a of objetos) this.soltar('objeto', a, e.x, e.y);
  },
});

// ---------------------------------------------------------------- dibujo
Object.assign(Dibujo, {
  bestia(ctx, e, sx, sy, t) {
    if (e.estado === 'esperando') return;
    const S = Juego.SP.bestia, izq = e.ladoX < 0;
    const pon = (cv, x, y, a = 1) => {
      ctx.globalAlpha = a;
      if (izq) { ctx.save(); ctx.translate(x * 2 + cv.width, 0); ctx.scale(-1, 1); ctx.drawImage(cv, x, y); ctx.restore(); }
      else ctx.drawImage(cv, x, y);
      ctx.globalAlpha = 1;
    };
    // la estela de la embestida
    for (const s of e.estelas) {
      const [qx, qy] = this.scr(s.x, s.y), cv = S.salto;
      pon(cv, Math.round(qx - cv.width / 2), qy - cv.height + 4, s.t * 0.9);
    }
    if (e.estado === 'muriendo') {
      const p = e.t < BESTIA_T.disuelve ? 0 : Math.min(1, (e.t - BESTIA_T.disuelve) / 0.8);
      const cv = p > 0 ? S.bruma[Math.min(7, Math.floor(p * 8))] : S.dormido;
      ctx.drawImage(sombra(20), sx - 22, sy - 6);
      pon(cv, Math.round(sx - cv.width / 2), sy - cv.height + 4 - Math.round(p * 10), 1 - p * 0.6);
      return;
    }
    ctx.drawImage(sombra(20), sx - 22, sy - 6);
    // enfurecida (fase 3): un aura morada que late
    if (e.fase >= 3) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t * 8);
      ctx.drawImage(brillo(34, '#a040e0'), sx - 34, sy - 30 - 17);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    let cv = S.quieto, oy = 0, ox = 0;
    const a = e.ataque;
    if (e.estado === 'saliendo') cv = e.t < 0.4 ? S.aullido : S.paso[Math.floor(e.paso * 2.4) % 4];
    else if (e.estado === 'preparando') {
      if (a.tipo === 'zarpazo') cv = S.zarpa;
      else if (a.tipo === 'aullido') cv = S.aullido;
      else { cv = S.agazapado; ox = Math.floor(t * 40) % 2; }
    } else if (e.estado === 'atacando') cv = a && a.tipo === 'aullido' ? S.aullido : S.salto;
    else if (e.estado === 'cargando') { cv = S.salto; oy = -Math.round(Math.abs(Math.sin(e.paso * 1.6)) * 3); }
    else if (e.estado === 'rugiendo') cv = S.aullido;
    else if (e.estado === 'aturdido') cv = S.agazapado;
    else if (e.anda) cv = S.paso[Math.floor(e.paso * 2.4) % 4];
    const x = Math.round(sx - cv.width / 2) + ox, y = sy - cv.height + 4 + oy;
    pon(cv, x, y);
    if (e.flash > 0) pon(blanco(cv), x, y, 0.85);
    if (e.inmune > 0 && e.estado === 'rugiendo') pon(blanco(cv), x, y, 0.25 + 0.2 * Math.sin(t * 20));
    // los ojos brillan en la oscuridad
    const [ex, ey] = [sx + (izq ? -1 : 1) * 20, y + (cv === S.aullido ? 8 : 14)];
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6;
    ctx.drawImage(brillo(6, '#ff8a3a'), ex - 6, ey - 3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (e.estado === 'aturdido') this.estrellas(ctx, e, sx, y + 4, t);
  },
  // Los avisos en el suelo: el arco del zarpazo y el carril de la embestida (con flechas).
  avisosBestia(ctx, t) {
    for (const e of Juego.enemigos) {
      if (e.tipo !== 'bestia' || e.estado !== 'preparando') continue;
      const a = e.ataque, k = e.t / a.dur;
      ctx.globalAlpha = Math.floor(t * (6 + k * 16)) % 2 ? 0.95 : 0.5;
      ctx.fillStyle = '#ff4a3a';
      if (a.tipo === 'zarpazo') {
        for (let g = -1.3; g <= 1.3; g += 0.04) {
          const [px, py] = this.scr(e.x + Math.cos(a.ang + g) * 2.6, e.y + Math.sin(a.ang + g) * 2.6);
          ctx.fillRect(px - 1, py, 2, 1);
        }
        for (const g of [-1.3, 1.3]) {
          for (let r = 0.8; r < 2.6; r += 0.25) {
            const [px, py] = this.scr(e.x + Math.cos(a.ang + g) * r, e.y + Math.sin(a.ang + g) * r);
            ctx.fillRect(px, py, 1, 1);
          }
        }
      } else if (a.tipo === 'embestida') {
        const px = -a.uy, py = a.ux;
        for (let s = 0.8; s <= a.largo; s += 0.1) {
          for (const lado of [-0.85, 0.85]) {
            const [qx, qy] = this.scr(e.x + a.ux * s + px * lado, e.y + a.uy * s + py * lado);
            ctx.fillRect(qx, qy, 1, 1);
          }
        }
        const avance = (t * 3) % 1.4;
        for (let s = 1.3 + avance; s < a.largo; s += 1.4) {
          for (let q = -4; q <= 4; q++) {
            const lado = q * 0.1, atras = Math.abs(q) * 0.08;
            const [qx, qy] = this.scr(e.x + a.ux * (s - atras) + px * lado, e.y + a.uy * (s - atras) + py * lado);
            ctx.fillRect(qx, qy, 2, 1);
          }
        }
      } else if (a.tipo === 'aullido') {
        ctx.fillStyle = '#c060f0';
        const R = 1 + k * 3.4;
        for (let g = 0; g < 6.283; g += 0.06) {
          const [px, py] = this.scr(e.x + Math.cos(g) * R, e.y + Math.sin(g) * R);
          ctx.fillRect(px, py, 1, 1);
        }
      }
      ctx.globalAlpha = 1;
    }
  },
  // Los efectos de la pelea: los tres arañazos del zarpazo y los anillos del aullido. Devuelve si era suyo.
  efectoBestia(ctx, f, p, t) {
    if (f.tipo === 'zarpazoBestia') {
      ctx.globalAlpha = 1 - p * 0.7;
      for (const off of [-0.32, 0, 0.32]) {
        for (let r = 0.6; r <= 2.5; r += 0.06) {
          const g = f.ang + off + (r - 1.5) * 0.35 * (1 - p), [px, py] = this.scr(f.x + Math.cos(g) * r, f.y + Math.sin(g) * r);
          ctx.fillStyle = r > 2.1 || p > 0.6 ? '#c8a8e8' : '#ffffff';
          ctx.fillRect(px, py - 20, 2, 2);
        }
      }
      ctx.globalAlpha = 1;
      return true;
    }
    if (f.tipo === 'aullidoBestia') {
      for (let n = 0; n < 3; n++) {
        const q = p - n * 0.18;
        if (q <= 0 || q >= 1) continue;
        const R = 0.6 + q * 5;
        ctx.globalAlpha = (1 - q) * 0.8;
        ctx.fillStyle = n % 2 ? '#c060f0' : '#e8d4ff';
        for (let g = 0; g < 6.283; g += 0.05) {
          const [px, py] = this.scr(f.x + Math.cos(g) * R, f.y + Math.sin(g) * R);
          ctx.fillRect(px, py - 30, 2, 1);
        }
      }
      ctx.globalAlpha = 1;
      return true;
    }
    return false;
  },
  // Agujeros de luz de la pelea: la Bestia, para verla venir.
  lucesBestia(luz) {
    for (const e of Juego.enemigos) {
      if (e.tipo !== 'bestia' || e.estado === 'esperando' || (e.vida <= 0 && e.estado !== 'muriendo')) continue;
      const [sx, sy] = this.scr(e.x, e.y);
      luz(sx, sy - 24, 70, 0.5);
    }
  },
});
