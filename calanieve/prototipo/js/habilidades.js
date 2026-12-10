'use strict';
/* Las habilidades (capítulo 6): aprenderlas con los puntos de habilidad (uno por nivel), ponerlas en la barra de cuatro
   y lo que hace cada una al usarla. Los datos de las diez están en datos.js. Aquí también se dibujan sus efectos y su
   panel. Se suma al juego (Juego), al dibujo (Dibujo) y a la interfaz (UI). */

// Las que se pueden apuntar arrastrando su botón: hacia una dirección o a un sitio (la bengala). Las demás salen
// alrededor del personaje o a sus pies.
const APUNTA = { embestida: 'dir', sismico: 'dir', rayo: 'dir', gancho: 'dir', bengalas: 'sitio' };
const APUNTE_MAX = 7;

// ---------------------------------------------------------------- iconos
// Por dentro miden 14 × 14; con el contorno, 16 × 16, como los de Remolino, Rayo, Escudo de Luz y Gancho.
// La estrella es el botón de las habilidades, arriba a la derecha.
const ICONOS_HAB = {
  // un casco de acero con cuernos: embestir como un toro
  embestida: {
    pal: { h: '#f2ead8', H: '#c8b896', w: '#ffffff', a: '#dfe3ea', b: '#9aa2ae', c: '#5a5f6b', d: '#1a1420' },
    filas: [
      'h............h', 'hh..........hh', 'hH..........Hh', '.hH...wa...Hh.', '.hH..waab..Hh.', '..hHwaaaabHh..', '..HaaaaaabbH..',
      '...aaaaaabb...', '..cccccccccc..', '...aadaadbb...', '...aadaadbb...', '....aaaabb....', '.....cccc.....', '..............',
    ],
  },
  sismico: {
    pal: { l: '#d8c8a4', s: '#9a8a70', k: '#5e5240', g: '#6a5a44' },
    filas: [
      '..............', '........s..l..', '...........l..', '....s.....lsk.', '......l...lsk.', 's.....l...lsk.', '.....lsk..lsk.',
      '..l..lsk.llskk', '..l..lsk.llskk', '.lskllskkllskk', '.lskllskkllskk', 'gggggggggggggg', 'g..gg...gg...g', '..............',
    ],
  },
  destello: {
    pal: { w: '#ffffff', y: '#ffe9a0', o: '#ffd75e' },
    filas: [
      '......yy......', '......yy......', '..o...ww...o..', '...o..ww..o...', '....oyyyyo....', '....ywwwwy....', 'yywwwwwwwwwwyy',
      'yywwwwwwwwwwyy', '....ywwwwy....', '....oyyyyo....', '...o..ww..o...', '..o...ww...o..', '......yy......', '......yy......',
    ],
  },
  bengala: {
    pal: { r: '#d8402c', R: '#8e2a20', k: '#3a2618', y: '#ffe07a', o: '#ff9a3a', w: '#ffffff' },
    filas: [
      '.........o....', '.......o.yo...', '........oyyo.o', '.......oywwyo.', '........oyyo..', '........kko...', '.......rrk....',
      '......rrR.....', '.....rrR......', '....rrR.......', '...rrR........', '..rrR.........', '.kkR..........', '.kk...........',
    ],
  },
  cepo: {
    pal: { a: '#8d939f', b: '#7a5232', c: '#eef1f6', d: '#3a2618', m: '#ffd75e' },
    filas: [
      '..............', 'a............a', 'ac..........ca', 'a.c........c.a', 'ac..........ca', 'a.c........c.a', '.ac........ca.',
      '.a.c......c.a.', '..aa......aa..', '...aaabbaaa...', '..bbbbmmbbbb..', '.bbbbbbbbbbbb.', '..dddddddddd..', '..............',
    ],
  },
  humo: {
    pal: { k: '#2a2a36', h: '#6a6a80', H: '#9a9ab0', f: '#c8a070', y: '#ffe07a', g: '#e4e0ec', G: '#a8a0b8' },
    filas: [
      '.........ggg..', '.......gggGGg.', '......gGGg.Gg.', '..........yg..', '.........fy...', '........f.....', '...kkkkf......',
      '..kHhkkkk.....', '.kHhkkkkkk....', '.khkkkkkkk....', '.kkkkkkkkk....', '.kkkkkkkkk....', '..kkkkkkk.....', '...kkkkk......',
    ],
  },
  estrella: {
    pal: { y: '#ffd75e', Y: '#fff0b0', o: '#c8962a' },
    filas: [
      '.....y.....', '....yyy....', '....yYy....', 'yyyyyYyyyyy', '.yyyYYYyyy.', '..yyYYYyy..', '...yyyyy...',
      '..yyyoyyy..', '..yyo.oyy..', '.yyo...oyy.', '.yo.....oy.',
    ],
  },
};
// El nombre corto de cada rama, para las columnas estrechas del panel.
const RAMA_CORTA = { acero: 'Acero', luz: 'Luz', art: 'Trucos' };
// Colores de una llama, de la punta (rojo oscuro) al corazón (casi blanco).
const COLOR_LLAMA = ['#a82a18', '#e0481c', '#ff8a2a', '#ffc94a', '#fff0b0'];

// ---------------------------------------------------------------- aprender y la barra
Object.assign(Juego, {
  fogonazo: 0, trampas: [], fuegos: [],

  rangoHab(id) { return this.J.habilidades[id] || 0; },
  // Lo que hace en un rango (por omisión, el que tienes), con lo que gasta y lo que hay que esperar.
  valoresHab(id, r = this.rangoHab(id)) {
    const h = HABILIDADES[id];
    return Object.assign({ coste: h.coste, cd: h.cd }, h.valores(Math.max(1, r)));
  },
  // Cada rango pide dos niveles más que el anterior (así no se gastan todos los puntos en una sola).
  nivelRango(id, r) { return HABILIDADES[id].nivel + 2 * (r - 1); },
  // Por qué no se puede aprender (o mejorar) ahora; null si se puede.
  noAprender(id) {
    const J = this.J, r = this.rangoHab(id);
    if (r >= RANGO_MAX) return 'Ya está al máximo';
    const nv = this.nivelRango(id, r + 1);
    if (J.nivel < nv) return 'Necesitas nivel ' + nv;
    if (J.puntosHab <= 0) return 'No te quedan puntos: ganas uno por nivel';
    return null;
  },
  // Gasta un punto: aprende la habilidad o la sube un rango. Devuelve por qué no se pudo, o null.
  aprender(id) {
    const J = this.J, no = this.noAprender(id);
    if (no) return no;
    J.puntosHab--;
    J.habilidades[id] = this.rangoHab(id) + 1;
    // una habilidad nueva va sola al primer hueco libre de la barra
    if (J.habilidades[id] === 1) { const i = J.barra.indexOf(null); if (i >= 0) J.barra[i] = id; }
    this.guardar();
    return null;
  },
  // Pone una habilidad aprendida en un hueco de la barra (si ya estaba en otro, se cambian de sitio).
  ponerEnBarra(id, i) {
    const J = this.J, antes = J.barra.indexOf(id);
    if (!this.rangoHab(id) || i < 0 || i >= HUECOS_BARRA) return;
    if (antes >= 0) J.barra[antes] = J.barra[i];
    J.barra[i] = id;
    this.guardar();
  },
  quitarDeBarra(id) {
    const J = this.J, i = J.barra.indexOf(id);
    if (i >= 0) { J.barra[i] = null; this.guardar(); }
  },
  // Al cargar una partida. Las guardadas antes de los puntos de habilidad tenían las cuatro de entonces: se conservan
  // en su sitio, con los puntos de los niveles que llevan (uno por nivel, menos los tres de Rayo, Escudo y Gancho).
  cargarHabilidades(g) {
    const J = this.J;
    if (!g.habilidades) {
      J.habilidades = { remolino: 1, rayo: 1, escudo: 1, gancho: 1 };
      J.barra = ['remolino', 'rayo', 'escudo', 'gancho'];
      J.puntosHab = Math.max(0, g.nivel - 3);
      return;
    }
    J.habilidades = {};
    for (const [id, r] of Object.entries(g.habilidades)) if (HABILIDADES[id] && r > 0) J.habilidades[id] = Math.min(RANGO_MAX, Math.floor(r));
    if (!J.habilidades.remolino) J.habilidades.remolino = 1;
    J.puntosHab = Math.max(0, Math.floor(g.puntosHab || 0));
    J.barra = [];
    for (let i = 0; i < HUECOS_BARRA; i++) {
      const id = g.barra && g.barra[i];
      J.barra.push(id && J.habilidades[id] && !J.barra.includes(id) ? id : null);
    }
  },
  // La abuela también descose las habilidades: te devuelve los puntos (el Remolino no se olvida).
  rangosGastados() { const H = this.J.habilidades; return Object.keys(H).reduce((s, id) => s + H[id], 0) - 1; },
  costeOlvidar() { return 10 * this.J.nivel; },
  olvidarHabilidades() {
    const J = this.J, coste = this.costeOlvidar(), gastados = this.rangosGastados();
    if (gastados <= 0 || J.doblones < coste) return false;
    J.doblones -= coste;
    J.puntosHab += gastados;
    J.habilidades = { remolino: 1 };
    J.barra = ['remolino', null, null, null];
    J.cdHab = {};
    this.guardar();
    return true;
  },
  // La primera vez que hay puntos sin gastar: dónde se aprenden.
  consejoPuntosHab(espera = 0) {
    if (!this.ayuda || !this.ayuda.puntosHab || this.J.puntosHab <= 0) return;
    this.ayuda.puntosHab = false;
    this.aviso(this.tactil() ? 'Toca la estrella, arriba a la derecha, para aprender habilidades'
      : 'Pulsa H o haz clic en la estrella para aprender habilidades', '#ffd75e', 6, espera);
  },

  // ---------------------------------------------------------------- usarlas
  // El botón i de la barra. apunte (si se arrastró el botón): { ux, uy, dist } hacia dónde, en el mundo.
  lanzar(i, apunte = null) {
    const J = this.J, id = J.barra[i];
    if (!id || J.estado === 'esquivando' || J.estado === 'muerto' || J.estado === 'embistiendo') return;
    if (J.cdHab[id] > 0) { Sonido.sonar('vacio'); return; }
    const v = this.valoresHab(id);
    if (J.luz < v.coste) {
      Sonido.sonar('vacio');
      if (!this.avisos.some(a => a.texto === 'Falta Luz')) this.aviso('Falta Luz', '#ffd75e', 1.2);
      return;
    }
    const usar = {
      remolino: this.usarRemolino, embestida: this.usarEmbestida, sismico: this.usarSismico, rayo: this.usarRayo,
      escudo: this.usarEscudo, destello: this.usarDestello, gancho: this.usarGancho, bengalas: this.usarBengala,
      trampas: this.usarTrampa, humo: this.usarHumo,
    }[id];
    this.apunte = APUNTA[id] && apunte ? apunte : null;
    const hecho = usar.call(this, v);
    this.apunte = null;
    if (hecho === false) return;
    // atacar te descubre; el humo, el escudo y los cepos no
    if (id !== 'humo' && id !== 'escudo' && id !== 'trampas') J.invisible = 0;
    J.luz -= v.coste;
    J.cdHab[id] = v.cd;
  },
  // Se gira hacia el enemigo más cercano (si lo hay) y devuelve hacia dónde mira: [x, y, enemigo]. Si se apuntó
  // arrastrando el botón, hacia donde se arrastró (sin enemigo).
  apuntar(rango) {
    const J = this.J, a = this.apunte;
    if (a) { this.orientar(a.ux, a.uy); return [a.ux, a.uy, null]; }
    const obj = this.objetivoCercano(rango, J.objetivo);
    if (obj) { const d = this.dist(J, obj) || 1; this.orientar((obj.x - J.x) / d, (obj.y - J.y) / d); }
    const L = Math.hypot(J.dir[0], J.dir[1]) || 1;
    return [J.dir[0] / L, J.dir[1] / L, obj];
  },
  // Aturde (o ciega) a un enemigo unos segundos. Los élites, menos rato; el Capitán, nada.
  aturdir(e, seg, ciego = false) {
    if (e.tipo === 'capitan' || e.vida <= 0 || !this.despierto(e)) return false;
    if (e.elite) seg *= 0.6;
    if (e.estado === 'aturdido' && e.aturdidoDur - e.t >= seg) return true;
    e.estado = 'aturdido'; e.t = 0; e.aturdidoDur = seg; e.ciego = ciego; e.cuchillo = false;
    e.vagar = Math.random() * 6.283;
    return true;
  },
  polvo() { return Mundo.mapa.colorPolvo || ['#d3ba86', '#bba06e', '#e2cf9f']; },

  usarRemolino(v) {
    const J = this.J;
    J.estado = 'remolino'; J.t = 0; J.impactos = 0; J.habV = v;
    this.efectos.push({ tipo: 'anillo', x: J.x, y: J.y, t: 0, dur: 0.45 });
    Sonido.sonar('remolino');
  },
  // Embestida: una carrera corta; al chocar con alguien, él y los que tenga al lado caen aturdidos.
  usarEmbestida(v) {
    const J = this.J, [ux, uy] = this.apuntar(v.largo + 1);
    J.estado = 'embistiendo'; J.t = 0;
    J.carga = { ux, uy, v, recorrido: 0 };
    J.invul = Math.max(J.invul, 0.35);
    Sonido.sonar('carga');
    this.rafaga(J.x, J.y, 8, this.polvo(), { vmin: 0.5, vmax: 1.5, vzmin: 10, vzmax: 30, g: 120, z: 2, tmin: 0.3, tmax: 0.5 });
  },
  seguirEmbestida(dt) {
    const J = this.J, C = J.carga;
    if (!C) { J.estado = 'normal'; J.t = 0; return; }
    const paso = 16 * dt, x0 = J.x, y0 = J.y;
    Mundo.mover(J, C.ux * paso, C.uy * paso, J.r);
    const hecho = Math.hypot(J.x - x0, J.y - y0);
    C.recorrido += hecho; J.paso += hecho;
    if (Math.floor(J.t / 0.03) !== Math.floor((J.t - dt) / 0.03)) this.estelas.push({ x: J.x, y: J.y, t: 0.25, vista: J.vista, volteado: J.volteado });
    if (Math.random() < dt * 25) this.particula(J.x, J.y, 1, -C.ux * 2, -C.uy * 2, azarEntre(10, 25), 0.4, this.polvo()[0], { g: 90 });
    const blanco = this.enemigos.find(e => this.despierto(e) && e.vida > 0 && this.dist(J, e) < J.r + e.r + 0.3);
    if (blanco) { this.derribar(C, blanco); return; }
    if (hecho < paso * 0.3 || C.recorrido >= C.v.largo || J.t > 0.6) { J.estado = 'normal'; J.t = 0; J.carga = null; }
  },
  derribar(C, blanco) {
    const J = this.J, v = C.v, cx = (J.x + blanco.x) / 2, cy = (J.y + blanco.y) / 2;
    for (const e of this.enemigos) {
      if (!this.despierto(e) || (e !== blanco && Math.hypot(e.x - cx, e.y - cy) > 1.3 + e.r)) continue;
      if (this.danar(e, e === blanco ? v.dano : v.dano * 0.6, { empuje: 5, interrumpe: true, habilidad: true }) && e.vida > 0) this.aturdir(e, v.aturde);
    }
    J.estado = 'normal'; J.t = 0; J.carga = null; J.invul = Math.max(J.invul, 0.25);
    Sonido.sonar('derribo');
    this.temblor = Math.max(this.temblor, 3.5);
    this.efectos.push({ tipo: 'derribo', x: cx, y: cy, t: 0, dur: 0.35 });
    this.rafaga(cx, cy, 12, this.polvo(), { vmin: 1, vmax: 3, vzmin: 20, vzmax: 60, g: 160, z: 4, tmin: 0.3, tmax: 0.6 });
  },
  // Golpe Sísmico: una onda que corre por el suelo levantando picos de roca.
  usarSismico(v) {
    const J = this.J, [ux, uy] = this.apuntar(v.largo);
    J.estado = 'lanzando'; J.t = 0;
    this.proyectiles.push({ tipo: 'sismo', ox: J.x, oy: J.y, x: J.x + ux * 0.5, y: J.y + uy * 0.5, z: 0, ux, uy, recorrido: 0.5,
      largo: v.largo, dano: v.dano, tocados: new Set(), picos: [], marca: 0, parado: false });
    Sonido.sonar('sismo');
    this.temblor = Math.max(this.temblor, 3);
    this.rafaga(J.x + ux * 0.4, J.y + uy * 0.4, 10, this.polvo(), { vmin: 0.5, vmax: 2, vzmin: 20, vzmax: 50, g: 160, z: 2, tmin: 0.3, tmax: 0.6 });
  },
  moverSismo(p, dt) {
    for (const k of p.picos) k.t += dt;
    if (p.parado) { if (p.picos.every(k => k.t > 0.6)) p.fin = true; return; }
    const v = 11 * dt;
    p.x += p.ux * v; p.y += p.uy * v; p.recorrido += v;
    const suelo = Mundo.terreno(p.x, p.y);
    if (!suelo || p.recorrido >= p.largo) {
      p.parado = true;
      // contra la roca: se rompe en polvo
      if (!suelo) this.rafaga(p.x - p.ux * 0.3, p.y - p.uy * 0.3, 8, ['#8a8496', '#c8c0d4', '#5a5466'], { vmin: 0.5, vmax: 2, vzmin: 20, vzmax: 50, g: 160, z: 4, tmin: 0.3, tmax: 0.6 });
      return;
    }
    // un pico de roca cada poco (en el agua, una salpicadura)
    if (p.recorrido >= p.marca) {
      p.marca = p.recorrido + 0.42;
      p.picos.push({ x: p.x + azarEntre(-0.12, 0.12), y: p.y + azarEntre(-0.12, 0.12), t: 0, agua: suelo === 1, alto: azarEntre(0.75, 1.1) });
      if (suelo === 1) this.rafaga(p.x, p.y, 3, ['#a9d4e2', '#e8f6fa'], { vmin: 0.3, vmax: 1, vzmin: 30, vzmax: 60, g: 200, z: 2, tmin: 0.3, tmax: 0.5 });
      else this.rafaga(p.x, p.y, 2, this.polvo(), { vmin: 0.3, vmax: 1.2, vzmin: 20, vzmax: 45, g: 160, z: 3, tmin: 0.25, tmax: 0.5 });
    }
    for (const e of this.enemigos) {
      if (p.tocados.has(e) || !this.despierto(e) || Math.hypot(e.x - p.x, e.y - p.y) > 0.75 + e.r) continue;
      p.tocados.add(e);
      this.danar(e, p.dano, { empuje: 3, ox: p.x - p.ux, oy: p.y - p.uy, interrumpe: true, habilidad: true });
    }
  },
  usarRayo(v) {
    const J = this.J, [ux, uy] = this.apuntar(8), largo = v.largo;
    J.estado = 'lanzando'; J.t = 0;
    for (const e of this.enemigos) {
      if (!this.despierto(e)) continue;
      const ex = e.x - J.x, ey = e.y - J.y, p = ex * ux + ey * uy;
      if (p < 0 || p > largo + e.r) continue;
      if (Math.abs(ex * uy - ey * ux) <= 0.55 + e.r) this.danar(e, v.dano, { empuje: 1.6, interrumpe: true, habilidad: true, luz: true });
    }
    this.efectos.push({ tipo: 'rayo', x: J.x, y: J.y, ux, uy, largo, t: 0, dur: 0.38 });
    for (let k = 0; k < 14; k++) {
      const p = Math.random() * largo;
      this.particula(J.x + ux * p, J.y + uy * p, 12 + Math.random() * 6, azarEntre(-0.5, 0.5), azarEntre(-0.5, 0.5), azarEntre(5, 25),
        azarEntre(0.3, 0.6), Math.random() > 0.5 ? '#fff6d2' : '#ffd75e', { aditivo: true });
    }
    Sonido.sonar('rayo');
    this.temblor = Math.max(this.temblor, 1.5);
  },
  // Escudo de Luz: no detiene al personaje (se lanza mientras caminas o atacas).
  usarEscudo(v) {
    const J = this.J;
    J.escudoMax = J.escudo = Math.round(J.s.vidaMax * v.parte);
    J.tEscudo = v.dur;
    this.efectos.push({ tipo: 'escudo', x: J.x, y: J.y, t: 0, dur: 0.5 });
    this.rafaga(J.x, J.y, 14, ['#ffe07a', '#fff6d2', '#ffb84a'], { aditivo: true, vmin: 0.5, vmax: 1.6, vzmin: 20, vzmax: 60, z: 4, tmin: 0.4, tmax: 0.8 });
    Sonido.sonar('escudoLuz');
  },
  // Destello cegador: daña poco, pero los que están cerca dan tumbos sin verte.
  usarDestello(v) {
    const J = this.J;
    for (const e of this.enemigos) {
      if (!this.despierto(e) || this.dist(J, e) > v.radio + e.r) continue;
      if (this.danar(e, v.dano, { luz: true, habilidad: true, interrumpe: true }) && e.vida > 0) this.aturdir(e, v.ciega, true);
    }
    this.efectos.push({ tipo: 'fogonazo', x: J.x, y: J.y, t: 0, dur: 0.55, luz: 200, radio: v.radio });
    this.fogonazo = 0.16;
    Sonido.sonar('destello');
    this.rafaga(J.x, J.y, 22, ['#ffffff', '#fff6d2', '#ffe07a'], { aditivo: true, vmin: 2, vmax: 5, vzmin: 10, vzmax: 40, z: 14, tmin: 0.25, tmax: 0.5 });
  },
  usarGancho(v) {
    const J = this.J, a = this.apunte;
    let obj = null;
    if (a) {
      // apuntado: el enemigo más cerca de la línea que se ha marcado
      let mejor = Infinity;
      for (const e of this.enemigos) {
        if (!this.despierto(e) || e.vida <= 0) continue;
        const ex = e.x - J.x, ey = e.y - J.y, p = ex * a.ux + ey * a.uy, lado = Math.abs(ex * a.uy - ey * a.ux);
        if (p <= 0 || p > v.alcance + e.r || lado > 0.9 + e.r + p * 0.15) continue;
        const nota = lado + p * 0.1;
        if (nota < mejor) { mejor = nota; obj = e; }
      }
    } else obj = this.objetivoCercano(v.alcance, J.objetivo);
    if (!obj) {
      Sonido.sonar('vacio');
      const txt = a ? 'Ningún enemigo por ahí' : 'Ningún enemigo cerca';
      if (!this.avisos.some(q => q.texto === txt)) this.aviso(txt, '#c8c8c8', 1.2);
      return false;
    }
    const d = this.dist(J, obj) || 1;
    this.orientar((obj.x - J.x) / d, (obj.y - J.y) / d);
    this.proyectiles.push({ tipo: 'gancho', x: J.x, y: J.y, obj, fase: 'ida', t: 0, dano: v.dano, aturde: v.aturde });
    J.estado = 'lanzando'; J.t = 0;
    Sonido.sonar('gancho');
  },
  // Bengala: vuela en arco hasta el enemigo (o unas casillas por delante) y deja fuego en el suelo.
  usarBengala(v) {
    const J = this.J, [ux, uy, obj] = this.apuntar(7), lejos = this.apunte ? this.apunte.dist : 4;
    let tx = obj ? obj.x : J.x + ux * lejos, ty = obj ? obj.y : J.y + uy * lejos;
    // no pasa de la primera roca
    const L = Math.hypot(tx - J.x, ty - J.y);
    for (let s = 0.25; s <= L; s += 0.25) {
      const x = J.x + (tx - J.x) * s / L, y = J.y + (ty - J.y) * s / L;
      if (!Mundo.terreno(x, y)) { tx = J.x + (tx - J.x) * (s - 0.35) / L; ty = J.y + (ty - J.y) * (s - 0.35) / L; break; }
    }
    J.estado = 'lanzando'; J.t = 0;
    this.proyectiles.push({ tipo: 'bengala', x0: J.x, y0: J.y, x: J.x, y: J.y, z: 16, tx, ty, t: 0, dur: 0.5, v });
    Sonido.sonar('lanzar');
  },
  moverBengala(p) {
    const k = Math.min(1, p.t / p.dur);
    p.x = p.x0 + (p.tx - p.x0) * k; p.y = p.y0 + (p.ty - p.y0) * k;
    p.z = 16 * (1 - k) + Math.sin(Math.PI * k) * 30;
    if (Math.random() < 0.6) this.particula(p.x, p.y, p.z, azarEntre(-0.4, 0.4), azarEntre(-0.4, 0.4), azarEntre(-5, 10), 0.35, Math.random() < 0.5 ? '#ffb84a' : '#ffe07a', { aditivo: true, g: 40 });
    if (k < 1) return;
    p.fin = true;
    if (Mundo.terreno(p.tx, p.ty) === 1) {
      // en el agua se apaga: solo un poco de vapor
      Sonido.sonar('apagar');
      this.rafaga(p.tx, p.ty, 10, ['#d0d8e0', '#a9b4c0', '#ffffff'], { vmin: 0.2, vmax: 0.8, vzmin: 10, vzmax: 25, g: -10, z: 2, tmin: 0.6, tmax: 1.1, tam: 2 });
      return;
    }
    // nueve llamas repartidas en espiral alrededor del centro; una de cada tres, grande
    const v = p.v, llamas = [], giro = Math.random() * 6.283;
    for (let i = 0; i < 9; i++) {
      const a = giro + i * 2.39996, r = Math.sqrt((i + 0.5) / 9) * v.radio * 0.8;
      llamas.push({ dx: Math.cos(a) * r, dy: Math.sin(a) * r, fase: Math.random() * 6.283, grande: i % 3 === 0 });
    }
    llamas.sort((a, b) => (a.dx + a.dy) - (b.dx + b.dy));
    this.fuegos.push({ x: p.tx, y: p.ty, r: v.radio, t: 0, dur: v.dur, dps: v.dps, tick: 0, llamas });
    Sonido.sonar('fuego');
    this.rafaga(p.tx, p.ty, 16, ['#ff6a3a', '#ffb84a', '#ffe07a', '#ffffff'], { aditivo: true, vmin: 1, vmax: 3.5, vzmin: 20, vzmax: 70, g: 120, z: 2, tmin: 0.3, tmax: 0.6 });
  },
  // Trampas: un cepo a tus pies (como mucho tres a la vez: si pones otro, desaparece el más viejo).
  usarTrampa(v) {
    const J = this.J;
    let x = J.x + J.dir[0] * 0.55, y = J.y + J.dir[1] * 0.55;
    if (!Mundo.libre(x, y, 0.2)) { x = J.x; y = J.y; }
    const puestos = this.trampas.filter(c => !c.saltada);
    if (puestos.length >= v.max) this.trampas.splice(this.trampas.indexOf(puestos[0]), 1);
    this.trampas.push({ x, y, t: 0, v, saltada: false, tSalto: 0, dura: 0 });
    J.estado = 'lanzando'; J.t = 0.05;
    Sonido.sonar('cepoPoner');
  },
  saltarCepo(c, e) {
    c.saltada = true; c.tSalto = c.t; c.dura = 0.8;
    Sonido.sonar('cepo');
    this.danar(e, c.v.dano, { habilidad: true, interrumpe: true });
    if (e.vida > 0 && e.tipo !== 'capitan' && this.despierto(e)) {
      const raiz = c.v.raiz * (e.elite ? 0.6 : 1);
      e.raiz = Math.max(e.raiz || 0, raiz); e.vx = e.vy = 0;
      Mundo.mover(e, c.x - e.x, c.y - e.y, e.r);
      c.dura = Math.max(c.dura, raiz);
    }
    if (!c.v.mina) return;
    // la mina: una explosión alrededor del cepo
    for (const o of this.enemigos) {
      if (this.despierto(o) && Math.hypot(o.x - c.x, o.y - c.y) <= 1.6 + o.r) this.danar(o, c.v.mina, { habilidad: true, empuje: o.raiz > 0 ? 0 : 3, ox: c.x, oy: c.y });
    }
    Sonido.sonar('mina');
    this.temblor = Math.max(this.temblor, 3);
    this.efectos.push({ tipo: 'mina', x: c.x, y: c.y, t: 0, dur: 0.35, luz: 110 });
    this.rafaga(c.x, c.y, 18, ['#ff6a3a', '#ffb84a', '#ffe07a', '#ffffff'], { aditivo: true, vmin: 1.5, vmax: 4.5, vzmin: 20, vzmax: 70, g: 120, tmin: 0.25, tmax: 0.55, tam: 2 });
    this.rafaga(c.x, c.y, 8, ['#5a5f6b', '#3a3440'], { vmin: 1, vmax: 3, vzmin: 30, vzmax: 60, g: 200, tmin: 0.4, tmax: 0.7 });
  },
  // Bombas de humo: desapareces; los enemigos te pierden y vuelven a su sitio.
  usarHumo(v) {
    const J = this.J, bolas = [];
    for (let i = 0; i < 9; i++) {
      bolas.push({ dx: azarEntre(-0.6, 0.6), dy: azarEntre(-0.6, 0.6), r: azarEntero(5, 9), z: azarEntero(3, 14), c: ['#b8b0c8', '#a8a0b8', '#d0cad8'][i % 3] });
    }
    this.ocultar(v.dur);
    this.efectos.push({ tipo: 'humo', x: J.x, y: J.y, t: 0, dur: 1.8, bolas });
    this.rafaga(J.x, J.y, 20, ['#d0cad8', '#b8b0c8', '#8a8296', '#e4e0ec'], { vmin: 0.4, vmax: 1.8, vzmin: 4, vzmax: 18, g: -8, z: 6, tmin: 0.9, tmax: 1.6, tam: 3 });
    Sonido.sonar('humo');
  },

  // Cada frame: la onda sísmica y la bengala en vuelo (desde actualizarProyectiles), el fuego y los cepos.
  moverProyectilHab(p, dt) {
    if (p.tipo === 'sismo') this.moverSismo(p, dt);
    else if (p.tipo === 'bengala') this.moverBengala(p);
  },
  actualizarArtilugios(dt) {
    if (this.fogonazo > 0) this.fogonazo -= dt;
    for (const f of this.fuegos) {
      f.t += dt; f.tick -= dt;
      if (f.tick <= 0 && f.t < f.dur) {
        f.tick = 0.5;
        for (const e of this.enemigos) {
          if (this.despierto(e) && Math.hypot(e.x - f.x, e.y - f.y) <= f.r + e.r * 0.5) this.danar(e, f.dps * 0.5, { habilidad: true, suave: true });
        }
      }
      if (Math.random() < dt * 30) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * f.r * 0.85;
        this.particula(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 2, 0, 0, azarEntre(15, 40), azarEntre(0.3, 0.6),
          ['#ff6a3a', '#ffb84a', '#ffe07a'][azarEntero(0, 2)], { aditivo: true, g: -20 });
      }
    }
    this.fuegos = this.fuegos.filter(f => f.t < f.dur);
    for (const c of this.trampas) {
      c.t += dt;
      // se arma en medio segundo; salta con el primero que la pisa
      if (c.saltada || c.t < 0.5) continue;
      const e = this.enemigos.find(o => this.despierto(o) && o.vida > 0 && o.estado !== 'enganchado' && Math.hypot(o.x - c.x, o.y - c.y) < 0.4 + o.r);
      if (e) this.saltarCepo(c, e);
    }
    this.trampas = this.trampas.filter(c => (c.saltada ? c.t - c.tSalto < c.dura : c.t < 30));
  },
});

// ---------------------------------------------------------------- efectos
Object.assign(Dibujo, {
  // Lo que va pegado al suelo: el fuego de las bengalas, los cepos y los picos de la onda sísmica.
  // Una llama: base ancha y caliente (amarilla), punta roja que se balancea.
  llama(ctx, x, y, alto, ancho, t, fase) {
    const balanceo = Math.sin(t * 11 + fase) * 1.4;
    for (let j = 0; j < alto; j++) {
      const u = alto > 1 ? j / (alto - 1) : 0, hw = Math.round(ancho * (1 - Math.pow(u, 1.3)));
      const cx = x + Math.round(balanceo * u * u);
      for (let k = -hw; k <= hw; k++) {
        const calor = (1 - u) * 0.75 + (1 - Math.abs(k) / (hw + 1)) * 0.45 - (hw > 0 && Math.abs(k) === hw ? 0.3 : 0);
        ctx.fillStyle = COLOR_LLAMA[calor > 1 ? 4 : calor > 0.8 ? 3 : calor > 0.58 ? 2 : calor > 0.36 ? 1 : 0];
        ctx.fillRect(cx + k, y - 1 - j, 1, 1);
      }
    }
  },
  sueloHab(ctx, t) {
    for (const f of Juego.fuegos) {
      const [sx, sy] = this.scr(f.x, f.y);
      if (!this.visible(sx, sy, 60)) continue;
      const vivo = Math.max(0, Math.min(1, (f.dur - f.t) * 2, f.t * 6)), R = Math.round(f.r * 24);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = vivo * (0.75 + 0.15 * Math.sin(t * 17 + f.x));
      ctx.drawImage(brillo(R, '#ff7a2a'), sx - R, sy - Math.round(R / 2));
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      for (const l of f.llamas) {
        const [lx, ly] = this.scr(f.x + l.dx, f.y + l.dy), alto = Math.round((4 + 4 * Math.abs(Math.sin(t * 9 + l.fase))) * vivo);
        if (alto >= 2) this.llama(ctx, Math.round(lx), Math.round(ly), alto, l.grande ? 2 : 1, t, l.fase);
      }
    }
    for (const c of Juego.trampas) {
      const [sx, sy] = this.scr(c.x, c.y);
      if (!this.visible(sx, sy, 20)) continue;
      if (c.saltada) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (c.dura - (c.t - c.tSalto)) * 3));
        this.cepo(ctx, sx, sy, true, false, t);
      } else {
        // mientras se arma, parpadea
        ctx.globalAlpha = c.t < 0.5 && Math.floor(t * 12) % 2 ? 0.45 : 1;
        this.cepo(ctx, sx, sy, false, c.v.mina > 0, t);
      }
      ctx.globalAlpha = 1;
    }
    for (const p of Juego.proyectiles) {
      if (p.tipo !== 'sismo') continue;
      // la grieta que deja en el suelo
      const [ax, ay] = this.scr(p.ox, p.oy), [bx, by] = this.scr(p.x, p.y), vieja = p.parado ? Math.min(...p.picos.map(k => k.t), 1) : 0;
      ctx.globalAlpha = 0.55 * (1 - vieja);
      this.linea(ctx, Math.round(ax), Math.round(ay), Math.round(bx), Math.round(by), '#2a2018', 1);
      ctx.globalAlpha = 1;
      for (const k of p.picos) {
        const [sx, sy] = this.scr(k.x, k.y), sube = Math.min(1, k.t / 0.08), baja = Math.max(0, 1 - Math.max(0, k.t - 0.25) / 0.3);
        const h = Math.round(10 * k.alto * sube * baja);
        if (h <= 0) continue;
        if (k.agua) {
          ctx.fillStyle = '#e8f6fa'; ctx.fillRect(sx - 1, sy - h, 2, h);
          ctx.fillStyle = '#7ec8e8'; ctx.fillRect(sx - 3, sy - Math.round(h / 2), 1, 2); ctx.fillRect(sx + 2, sy - Math.round(h / 2), 1, 2);
        } else this.pico(ctx, sx, sy, h);
      }
    }
  },
  // Un pico de roca de h píxeles de alto: la cara de la izquierda, al sol; la otra, en sombra.
  pico(ctx, x, y, h) {
    const w = Math.max(2, Math.round(h * 0.45));
    for (let j = 0; j < h; j++) {
      const hw = Math.round(w * (j + 1) / h), yy = y - h + j + 1;
      ctx.fillStyle = '#2a2230'; ctx.fillRect(x - hw - 1, yy, hw * 2 + 3, 1);
      ctx.fillStyle = '#d8c8a4'; ctx.fillRect(x - hw, yy, hw + 1, 1);
      ctx.fillStyle = '#8a7a60'; ctx.fillRect(x + 1, yy, hw, 1);
    }
    ctx.fillStyle = '#2a2230'; ctx.fillRect(x, y - h, 1, 1);
  },
  // Un cepo de hierro: abierto, con sus dientes (y una luz roja si es una mina), o cerrado.
  cepo(ctx, x, y, cerrado, mina, t) {
    const p = (c, dx, dy, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(x + dx, y + dy, w, h); };
    if (cerrado) {
      p('#2a2230', -6, -3, 13, 5);
      p('#a8aeb8', -5, -2, 11, 1);
      for (let i = -5; i <= 5; i += 2) p('#eef1f6', i, -1);
      for (let i = -4; i <= 4; i += 2) p('#5a5f6b', i, -1);
      p('#5a5f6b', -5, 0, 11, 1);
      return;
    }
    p('#2a2230', -6, -4, 13, 9);
    p('#3a3440', -5, -3, 11, 7);
    p('#a8aeb8', -4, -4, 9, 1); p('#a8aeb8', -6, -2, 1, 3); p('#5a5f6b', 6, -2, 1, 3); p('#5a5f6b', -4, 4, 9, 1);
    p('#a8aeb8', -5, -3); p('#a8aeb8', 5, -3); p('#5a5f6b', -5, 3); p('#5a5f6b', 5, 3);
    for (let i = -3; i <= 3; i += 2) { p('#eef1f6', i, -3); p('#c8ccd4', i, 3); }
    p('#8a6a32', -1, 0, 3, 1);
    if (mina) p(Math.floor(t * 3) % 2 ? '#ff4a3a' : '#7a1a14', 0, 0);
  },
  // Efectos de las habilidades; devuelve false si no es uno de ellos.
  efectoHab(ctx, f, p, t) {
    if (f.tipo === 'fogonazo') {
      const [sx, sy] = this.scr(f.x, f.y), k = 1 - p, R = Math.round(44 + 100 * p);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = k * k;
      ctx.drawImage(brillo(R, '#fff6d2'), sx - R, sy - 12 - Math.round(R / 2));
      ctx.globalAlpha = k;
      const r = f.radio * Math.min(1, p * 2.5);
      for (let a = 0; a < 6.283; a += 0.04) {
        const [px, py] = this.scr(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
        ctx.fillStyle = Math.floor(a * 5 + t * 30) % 3 ? '#fff6d2' : '#ffe07a';
        ctx.fillRect(px, py - 2, 2, 1);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      return true;
    }
    if (f.tipo === 'humo') {
      const k = 1 - p;
      for (const b of f.bolas) {
        const [bx, by] = this.scr(f.x + b.dx * (0.7 + p * 0.8), f.y + b.dy * (0.7 + p * 0.8)), r = Math.round(b.r * (0.75 + 0.5 * p));
        ctx.globalAlpha = 0.8 * Math.min(1, k * 1.6);
        ctx.drawImage(circulo(r, b.c, b.c), bx - r, by - r - b.z - Math.round(p * 8));
      }
      ctx.globalAlpha = 1;
      return true;
    }
    if (f.tipo === 'derribo') {
      const [sx, sy] = this.scr(f.x, f.y), k = 1 - p, R = 6 + 26 * p;
      ctx.globalAlpha = k;
      ctx.fillStyle = '#e8dcc0';
      for (let a = 0; a < 6.283; a += 0.12) ctx.fillRect(Math.round(sx + Math.cos(a) * R), Math.round(sy + Math.sin(a) * R * 0.5), 2, 1);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(brillo(16, '#ffffff'), sx - 16, sy - 20);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      return true;
    }
    if (f.tipo === 'mina') {
      const [sx, sy] = this.scr(f.x, f.y), k = 1 - p, R = Math.round(14 + 26 * p);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = k;
      ctx.drawImage(brillo(R, '#ff8a3a'), sx - R, sy - 6 - Math.round(R / 2));
      ctx.drawImage(brillo(12, '#ffffff'), sx - 12, sy - 12);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      return true;
    }
    return false;
  },
  // La bengala en el aire: un palo rojo que gira, con la punta encendida.
  bengala(ctx, p, sx, sy) {
    const by = sy - Math.round(p.z), n = [[1, -1], [1, 0], [1, 1], [0, 1]][Math.floor(p.t * 14) % 4];
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    ctx.drawImage(brillo(12, '#ff8a3a'), sx - 12, by - 6);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.drawImage(sombra(2), sx - 3, sy - 2);
    for (let k = -2; k <= 2; k++) { ctx.fillStyle = '#1a1420'; ctx.fillRect(sx + n[0] * k - 1, by + n[1] * k - 1, 3, 3); }
    for (let k = -1; k <= 1; k++) { ctx.fillStyle = k < 1 ? '#d8402c' : '#8e2a20'; ctx.fillRect(sx + n[0] * k, by + n[1] * k, 1, 1); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx + n[0] * 2, by + n[1] * 2, 1, 1);
  },
});

// ---------------------------------------------------------------- el panel de habilidades
Object.assign(UI, {
  selHab: null,

  // El botón de las habilidades (una estrella), arriba a la derecha, con los puntos sin gastar al lado.
  botonHabilidades(ctx, t) {
    const J = Juego.J, x = this.W - 84;
    caja(ctx, x, 3, 24, 22, 'rgba(14,10,20,0.8)', '#8a6a32');
    ctx.drawImage(Juego.SP.habilidades.estrella, x + 5, 7);
    if (J.puntosHab > 0) {
      const txt = '+' + J.puntosHab, w = Fuente.ancho(txt) + 6;
      caja(ctx, x - w - 2, 8, w, 11, Math.floor(t * 2.5) % 2 ? '#ffd75e' : '#c8962a', '#100c14');
      Fuente.dibujar(ctx, txt, x - w + 1, 10, '#2a1606');
    }
  },
  // Al abrirlo: elige la primera que se puede aprender o, si no hay puntos, la primera de la barra.
  habInicial() {
    const J = Juego.J, todas = ORDEN_RAMAS.flatMap(r => ARBOL[r]);
    return todas.find(id => !Juego.noAprender(id)) || J.barra.find(id => id) || 'remolino';
  },
  dibujarHabilidades(ctx) {
    const J = Juego.J, W = this.W, H = this.H, z = this.zonas, t = Juego.tiempoReal();
    if (!HABILIDADES[this.selHab]) this.selHab = this.habInicial();
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 8, 600), ph = Math.min(H - 8, 236), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    const w0 = Fuente.dibujar(ctx, 'Habilidades', px + 8, py + 7, '#ffd75e', '#100c14');
    const n = J.puntosHab;
    Fuente.dibujar(ctx, n ? (n === 1 ? '1 punto para aprender' : n + ' puntos para aprender') : 'Ganas un punto por nivel',
      px + 16 + w0, py + 7, n ? '#7aff8a' : '#8a8098');
    this.cerrarX(ctx, px, py, pw);
    // a la izquierda, las tres ramas en columnas; debajo, la barra
    const ancho = pw >= 540, colW = ancho ? 92 : 40, ax = px + 8, ay = py + 22;
    z.arbol = [];
    ORDEN_RAMAS.forEach((rama, c) => {
      const R = RAMAS[rama], x = ax + c * colW;
      Fuente.dibujar(ctx, ancho ? R.nombre : RAMA_CORTA[rama], x, ay, R.borde);
      ARBOL[rama].forEach((id, f) => {
        const y = ay + 12 + f * 37;
        this.casillaHab(ctx, id, x, y, ancho, t);
        z.arbol.push({ id, x: x - 2, y: y - 2, w: ancho ? colW - 2 : 34, h: 37 });
      });
    });
    const by = py + ph - 34;
    Fuente.dibujar(ctx, 'Tu barra', ax, by - 11, '#b8a8c8');
    z.barra = [];
    for (let i = 0; i < HUECOS_BARRA; i++) {
      const id = J.barra[i], x = ax + i * 31, h = id && HABILIDADES[id], R = h && RAMAS[h.rama];
      caja(ctx, x, by, 28, 28, h ? R.fondo : '#1a1622', id && id === this.selHab ? '#ffffff' : h ? R.borde : '#3a3048');
      if (h) ctx.drawImage(Juego.SP.habilidades[h.icono], x + 6, by + 6);
      else Fuente.dibujar(ctx, '+', x + 14, by + 11, '#4a4058', null, 1, 'c');
      if (!this.tactil) Fuente.dibujar(ctx, String(i + 1), x + 24, by - 3, '#f2ece0', '#100c14');
      z.barra.push({ x: x - 1, y: by - 2, w: 31, h: 32 });
    }
    // a la derecha, la ficha de la elegida
    const cx = ax + Math.max(3 * colW, 4 * 31) + 6, cy = py + 20;
    this.fichaHab(ctx, this.selHab, cx, cy, px + pw - 8 - cx, ph - 28, t);
  },
  // Una habilidad del árbol: su icono (apagado si aún no la sabes), sus rangos debajo y, si cabe, su nombre.
  casillaHab(ctx, id, x, y, ancho, t) {
    const J = Juego.J, h = HABILIDADES[id], R = RAMAS[h.rama], r = Juego.rangoHab(id), bloqueada = !r && J.nivel < h.nivel;
    caja(ctx, x, y, 28, 28, r ? R.fondo : '#1a1622', this.selHab === id ? '#ffffff' : r ? R.borde : '#3a3048');
    ctx.globalAlpha = r ? 1 : bloqueada ? 0.25 : 0.6;
    ctx.drawImage(Juego.SP.habilidades[h.icono], x + 6, y + 6);
    ctx.globalAlpha = 1;
    for (let k = 0; k < RANGO_MAX; k++) {
      ctx.fillStyle = k < r ? R.borde : '#2e2838';
      ctx.fillRect(x + 2 + k * 5, y + 30, 4, 2);
    }
    // se puede aprender (o mejorar) ahora: un + verde que parpadea
    if (!Juego.noAprender(id) && Math.floor(t * 2.5) % 2) {
      caja(ctx, x + 19, y - 3, 11, 11, '#2a4a2a', '#7aff8a');
      Fuente.dibujar(ctx, '+', x + 25, y - 1, '#d0ffd0', null, 1, 'c');
    }
    if (bloqueada && !ancho) Mini.dibujar(ctx, h.nivel, x + 25, y + 21, '#b8a8c8', '#100c14', 'd');
    if (ancho) {
      Fuente.dibujar(ctx, h.corto, x + 32, y + 5, r ? R.texto : bloqueada ? '#5a5068' : '#c8c0d4');
      Fuente.dibujar(ctx, r ? `Rango ${r}` : 'Nivel ' + h.nivel, x + 32, y + 16, r ? '#9a90a8' : bloqueada ? '#5a5068' : '#8a8098');
    }
  },
  // La ficha: qué hace, cómo está ahora y cómo quedaría en el rango siguiente, y los botones.
  fichaHab(ctx, id, x, y, w, h, t) {
    const J = Juego.J, z = this.zonas, H = HABILIDADES[id], R = RAMAS[H.rama], r = Juego.rangoHab(id), s = J.s;
    caja(ctx, x, y, w, h, 'rgba(26,20,36,0.95)', '#3a3048');
    caja(ctx, x + 5, y + 5, 28, 28, r ? R.fondo : '#1a1622', r ? R.borde : '#3a3048');
    ctx.drawImage(Juego.SP.habilidades[H.icono], x + 11, y + 11);
    Fuente.dibujar(ctx, H.nombre, x + 38, y + 8, R.texto);
    const estado = r >= RANGO_MAX ? 'rango máximo' : r ? `rango ${r} de ${RANGO_MAX}` : J.nivel < H.nivel ? 'desde el nivel ' + H.nivel : 'sin aprender';
    Fuente.dibujar(ctx, R.nombre + ' · ' + estado, x + 38, y + 19, '#9a90a8');
    let cy = y + 38;
    for (const l of Fuente.envolver(H.texto, w - 12).slice(0, 3)) { Fuente.dibujar(ctx, l, x + 6, cy, '#d8d0e4'); cy += 10; }
    cy += 4;
    // la tabla: ahora y en el rango siguiente (si aún no la sabes, cómo es en el rango 1)
    const ahora = r ? Juego.valoresHab(id, r) : null, sig = r < RANGO_MAX ? Juego.valoresHab(id, r + 1) : null;
    const filas = (v) => [...H.datos(v, s), ['Gasta', v.coste + ' de Luz'], ['Espera', segundos(v.cd)]];
    const A = ahora ? filas(ahora) : null, B = sig ? filas(sig) : null, cols = [];
    if (A) cols.push({ titulo: 'Ahora', v: A, color: '#f2ece0' });
    if (B) cols.push({ titulo: 'Rango ' + (r + 1), v: B, color: r ? '#7aff8a' : '#f2ece0' });
    const anchoCol = c => Math.max(Fuente.ancho(c.titulo), ...c.v.map(f => Fuente.ancho(f[1])));
    let xd = x + w - 6;
    for (let k = cols.length - 1; k >= 0; k--) { cols[k].x = xd; xd -= anchoCol(cols[k]) + 10; }
    cols.forEach(c => Fuente.dibujar(ctx, c.titulo, c.x, cy, '#8a8098', null, 1, 'd'));
    cy += 11;
    (A || B).forEach((f, i) => {
      Fuente.dibujar(ctx, f[0], x + 6, cy, '#b8a8c8');
      cols.forEach(c => {
        const val = c.v[i][1], cambia = c !== cols[0] && cols.length > 1 && val !== cols[0].v[i][1];
        Fuente.dibujar(ctx, val, c.x, cy, cambia ? c.color : '#f2ece0', null, 1, 'd');
      });
      cy += 10;
    });
    // si aún no tienes nivel para el rango siguiente
    const nv = r < RANGO_MAX ? Juego.nivelRango(id, r + 1) : 0;
    if (J.nivel < nv) Fuente.dibujar(ctx, `Rango ${r + 1}: desde el nivel ${nv}`, x + 6, cy + 3, '#ff7a7a');
    // abajo: el último aviso y los botones
    const bt = y + h - 22;
    if (this.nota) this.dibujarNota(ctx, x + 6, bt - 22, w - 12);
    z.botonesHab = [];
    const botones = [];
    if (r < RANGO_MAX) botones.push(['aprender', r ? 'Mejorar' : 'Aprender', Juego.noAprender(id) ? 'apagado' : 'si']);
    if (r) botones.push(J.barra.includes(id) ? ['quitarBarra', 'Quitar de la barra', 'neutro'] : ['barra', 'A la barra', 'oro']);
    const gap = 4, anchos = botones.map(([, txt]) => Fuente.ancho(txt) + 8);
    const extra = Math.max(0, Math.floor((w - 12 - gap * (botones.length - 1) - anchos.reduce((a, b) => a + b, 0)) / Math.max(1, botones.length)));
    let bx = x + 6;
    botones.forEach(([bid, txt, tipo], i) => {
      const zr = this.boton(ctx, bx, bt, anchos[i] + extra, txt, tipo);
      zr.id = bid;
      z.botonesHab.push(zr);
      bx += anchos[i] + extra + gap;
    });
  },
  tocarHabilidades(x, y) {
    const z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    const b = (z.botonesHab || []).find(r => dentro(x, y, r));
    if (b) { this.accionHab(b.id); return; }
    const a = (z.arbol || []).find(r => dentro(x, y, r));
    if (a) { this.selHab = a.id; this.nota = null; Sonido.sonar('boton'); return; }
    const i = (z.barra || []).findIndex(r => dentro(x, y, r));
    if (i >= 0) this.huecoBarra(i);
  },
  // Tocar un hueco de la barra: pone ahí la habilidad elegida (si ya la sabes) o elige la que hay en él.
  huecoBarra(i) {
    const J = Juego.J, sel = this.selHab;
    if (sel && Juego.rangoHab(sel) && J.barra[i] !== sel) {
      Juego.ponerEnBarra(sel, i);
      Sonido.sonar('equipar');
      this.avisar(HABILIDADES[sel].nombre + ' va en el botón ' + (i + 1), RAMAS[HABILIDADES[sel].rama].borde);
      return;
    }
    if (J.barra[i]) { this.selHab = J.barra[i]; this.nota = null; Sonido.sonar('boton'); }
  },
  accionHab(accion) {
    const J = Juego.J, id = this.selHab, H = HABILIDADES[id];
    if (accion === 'aprender') {
      const no = Juego.aprender(id);
      if (no) { Sonido.sonar('vacio'); this.avisar(no, '#ff7a7a'); return; }
      Sonido.sonar('aprender');
      const r = Juego.rangoHab(id);
      if (r > 1) this.avisar(`${H.nombre}: rango ${r}`, RAMAS[H.rama].borde);
      else this.avisar(J.barra.includes(id) ? `Aprendes ${H.nombre}. Ya está en tu barra` : `Aprendes ${H.nombre}. Tu barra está llena: toca un botón de abajo para ponerla ahí`, RAMAS[H.rama].borde, 4);
    } else if (accion === 'barra') {
      const i = J.barra.indexOf(null);
      if (i < 0) { Sonido.sonar('vacio'); this.avisar('Tu barra está llena: toca el botón de abajo donde quieres ponerla', '#ffd75e', 4); return; }
      Juego.ponerEnBarra(id, i);
      Sonido.sonar('equipar');
      this.avisar(H.nombre + ' va en el botón ' + (i + 1), RAMAS[H.rama].borde);
    } else if (accion === 'quitarBarra') {
      Juego.quitarDeBarra(id);
      Sonido.sonar('boton');
    }
  },
  // Teclas en el panel: 1 a 4 ponen la elegida en ese botón; E o Intro la aprenden; las flechas se mueven por el árbol.
  teclaHabilidades(k) {
    // una tecla puede llegar antes de que el panel se pinte por primera vez y elija su habilidad
    if (!HABILIDADES[this.selHab]) this.selHab = this.habInicial();
    const n = '1234'.indexOf(k);
    if (n >= 0) { this.huecoBarra(n); return true; }
    if ((k === 'enter' || k === 'e') && this.selHab) { this.accionHab('aprender'); return true; }
    const mov = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
    if (!mov) return false;
    const rama = ORDEN_RAMAS.findIndex(r => ARBOL[r].includes(this.selHab)), fila = ARBOL[ORDEN_RAMAS[rama]].indexOf(this.selHab);
    const c = (rama + mov[0] + 3) % 3, lista = ARBOL[ORDEN_RAMAS[c]];
    this.selHab = lista[Math.max(0, Math.min(lista.length - 1, mov[1] ? fila + mov[1] : fila))];
    this.nota = null;
    Sonido.sonar('boton');
    return true;
  },
});
