'use strict';
/* Las escenas (capítulo 2): los momentos importantes se cuentan con el propio juego. Los personajes andan por el mapa,
   la cámara los sigue, salen dos franjas negras arriba y abajo y lo que dicen va apareciendo en un recuadro. Un toque
   pasa a la frase siguiente y «Saltar» acaba la escena. Hay tres: la noche de la tormenta (al empezar una partida
   nueva), Tomás entre la bruma (al caer el Capitán Ahogado) y la luz de la isla (al llevar la brújula a la abuela),
   que termina con la pantalla del final de la Costa. */

// Miguel (bigote blanco, chubasquero amarillo, botas altas y su farol) y Tomás, el Farero Negro (capucha, arpón y un
// farol que da oscuridad), con el formato de los vecinos: un carácter, un píxel.
const SPR_ESCENA = {
  miguel: {
    pal: { c: '#2a3450', C: '#44507a', g: '#e8c050', v: '#14141c', s: '#d8a07a', S: '#ac7656', e: '#1a1010', m: '#ecece4', M: '#b8b8b0',
      w: '#d0d0c8', y: '#e8c030', Y: '#b08a18', o: '#f2d860', k: '#5a3a22', K: '#1e1a1c', B: '#3a3438', l: '#3a3e48', L: '#6a707c',
      f: '#ffd27a', F: '#ff9a3a' },
    filas: [
      '......cccccc........',
      '.....cCCCCCCc.......',
      '....ccccgcccccc.....',
      '...vvvvvvvvvvvvv....',
      '....wsseesseSsw.....',
      '....wssssSssSsw.....',
      '....smmmmmmmmms.....',
      '....sMmmsssmmMs.....',
      '.....ssSSSSSss......',
      '......sssssss.......',
      '...yyyyyyyyyyyy.....',
      '..yYyyyoyykyyyyY....',
      '..yYyyyoyyyyyyyY....',
      '..yYyyyyyykyyyyYs...',
      '..yYyyyyyyyyyyyYs...',
      '..yYyyyyyykyyyyY.l..',
      '..yYyyyyyyyyyyyY.L..',
      '..yYyyyyyykyyyyYlll.',
      '..YYyyyyyyyyyyyYlfL.',
      '...YYYYYYYYYYYYYlFl.',
      '....KKKKB.KKKKB.lll.',
      '....KKKKB.KKKKB.....',
      '....KKKKB.KKKKB.....',
      '...KKKKKB.KKKKKB....',
      '...KKKKKK.KKKKKK....',
    ],
  },
  tomas: {
    pal: { c: '#1c1824', C: '#342e40', d: '#0e0b12', h: '#050407', e: '#d08aff', E: '#ffffff', a: '#3a3e48', A: '#7a818d', l: '#3a3e48',
      g: '#2a1238', G: '#7a3fb0', p: '#e0b0ff', n: '#5a5266' },
    filas: [
      '.........A...........',
      '........Aa...........',
      '........a............',
      '.......ccc.....a.....',
      '......cCccc....a.....',
      '.....cChhhcc...a.....',
      '.....chheEhc...a..ll.',
      '.....chhhhhc...a.lgGl',
      '.....cchhhcc...a.lGpl',
      '....cccccccccc.a.lggl',
      '...cCccccccccccnaccll',
      '..cCcccncccccccncc...',
      '..cCcccccccccccc.....',
      '..cCcccncccccccd.....',
      '..cCccccccccccdd.....',
      '..cCcccncccccccd.....',
      '..cCccccccccccdd.....',
      '..cCcccccccccccd.....',
      '.cCcccccccccccccd....',
      '.cCcccccccccccccd....',
      '.cCccccccccccccdd....',
      'cCcccccccccccccccd...',
      'cc.cc.ccc.cc.cc.cd...',
      '.c..c..c...c..c..c...'
,
    ],
  },
};

// Bartolo sale en las escenas con su dibujo de vecino.
SPR_ESCENA.bartolo = { pal: SPR_VECINOS.bartolo.pal, filas: SPR_VECINOS.bartolo.marcos[0] };

// Quién habla en cada recuadro (sin nombre, la voz que cuenta la historia).
const QUIEN_ESCENA = { miguel: 'Miguel', tomas: 'Tomás, el Farero Negro', abuela: 'La abuela', bartolo: 'Bartolo' };

// Los guiones. pasos() se llama al empezar, con el mapa ya puesto, y devuelve la lista de pasos:
//   { foco }: adónde mira la cámara (un sitio, o el nombre de un personaje para seguirlo) · { aparecer, en, z, fundido }: sale un personaje · { andar, a, vel, desvanecer }: anda
//   hasta un sitio · { decir, texto } y { narrar, texto }: un recuadro con palabras · { esperar } · { trueno } · { nota }:
//   deja la nota en el baúl · { leerNota }: la nota de Miguel en grande · { desvanecer, dur } · { luz }: la luz de la
//   isla · { aNegro }: la pantalla se va a negro.
const GUIONES = {
  tormenta: {
    tormenta: true, sinHeroe: true, silencio: true,
    pasos() {
      const F = Mundo.faro, B = Mundo.baul, sal = Mundo.salidas.find(s => s.destino === 'costa');
      const puerta = { x: F.x + (B.x - F.x) * 0.45, y: F.y + (B.y - F.y) * 0.45 }, junto = { x: B.x + 0.9, y: B.y + 0.5 };
      const d = sal ? Math.hypot(sal.x - junto.x, sal.y - junto.y) : 1, fuera = sal
        ? { x: junto.x + (sal.x - junto.x) / d * 7, y: junto.y + (sal.y - junto.y) / d * 7 } : { x: junto.x + 5, y: junto.y + 3 };
      return [
        { foco: { x: F.x + 0.8, y: F.y + 0.8 } },
        { narrar: 'Calanieve, la noche de la tormenta negra. La luz del faro se iba apagando poco a poco.' },
        { trueno: true },
        { aparecer: 'miguel', en: puerta, fundido: 0.6 },
        { foco: 'miguel' },
        { andar: 'miguel', a: junto, vel: 1.5 },
        { decir: 'miguel', texto: 'Quieta, Chispa. Tú te quedas a cuidar la casa... y a mi nieto, que duerme como un tronco.' },
        { nota: true },
        { decir: 'miguel', texto: 'Si no vuelvo antes de que amanezca, que lea esto. Él sabrá qué hacer. Bueno, eso espero.' },
        { trueno: true },
        { andar: 'miguel', a: fuera, vel: 1.6, desvanecer: true },
        { narrar: 'Miguel salió a enfrentarse a la tormenta. Y aquella noche no volvió.' },
        { aNegro: true },
        { leerNota: true },
      ];
    },
  },
  tomas: {
    silencio: true,
    // solo en la gruta del barco (si te has ido antes de que acabe la sirena, no sale)
    puede: () => !!(Mundo.mapa && Mundo.mapa.arena),
    pasos() {
      const A = Mundo.mapa.arena, J = Juego.J, C = A.cubierta;
      return [
        { foco: { x: (J.x + C.x) / 2, y: (J.y + C.y) / 2 } },
        { esperar: 0.6 },
        { aparecer: 'tomas', en: { x: C.x, y: C.y }, z: C.z, fundido: 1.6, bruma: true },
        { decir: 'tomas', texto: 'Así que Miguel ha mandado a su nieto. Qué propio de él: siempre deja que otros apaguen sus fuegos.' },
        { decir: 'tomas', texto: 'Disfruta de su luz mientras dure.' },
        { desvanecer: 'tomas', dur: 1.6 },
        { esperar: 0.5 },
      ];
    },
  },
  // Tras la Bestia de Robledo (fase 3c): Tomás aparece entre la bruma en la boca del roble hueco; esa noche, la luz
  // de la isla.
  tomasBosque: {
    silencio: true,
    puede: () => !!(Mundo.mapa && Mundo.mapa.guarida),
    pasos() {
      const A = Mundo.mapa.guarida, J = Juego.J, H = A.hueco;
      return [
        { foco: { x: (J.x + H.x) / 2, y: (J.y + H.y) / 2 } },
        { esperar: 0.6 },
        { aparecer: 'tomas', en: { x: H.x, y: H.y }, fundido: 1.6, bruma: true },
        { decir: 'tomas', texto: 'Lobo Viejo guardaba este bosque mucho antes que yo. Solo le di... un poco más de hambre.' },
        { decir: 'tomas', texto: 'Tu abuelo también pasó por aquí. Siempre un paso por delante de ti, y siempre tarde.' },
        { decir: 'tomas', texto: 'Nos veremos en las Cumbres, nieto del farero. Abrígate.' },
        { desvanecer: 'tomas', dur: 1.6 },
        { esperar: 0.5 },
        { aNegro: true },
        { narrar: 'Esa noche, desde la torre del portón de Robledo, se ve a lo lejos una luz en la isla: tres destellos cortos y uno largo. Miguel sigue vivo.' },
      ];
    },
  },
  isla: {
    pasos() {
      const ab = Mundo.npcs.find(n => n.id === 'abuela') || Juego.J, ramon = Mundo.npcs.find(n => n.id === 'pescador') || ab;
      const plaza = Mundo.balizas[0] || ab, d = Math.hypot(ramon.x - plaza.x, ramon.y - plaza.y) || 1;
      const ux = (ramon.x - plaza.x) / d, uy = (ramon.y - plaza.y) / d;
      // la isla queda lejos, en el horizonte: por encima, en la pantalla, del mar que se mira
      const mar = { x: ramon.x + ux * 4, y: ramon.y + uy * 4 }, luz = { x: mar.x - 5.5, y: mar.y - 5.5 };
      return [
        { decir: 'abuela', texto: 'Esa brújula... Ven, que ya ha anochecido. Mira hacia el mar, más allá del pantalán.' },
        { foco: mar },
        { esperar: 1.2 },
        { luz: luz },
        { esperar: 2.6 },
        { decir: 'abuela', texto: '¿La ves? Allá, en la isla. Tres destellos cortos y uno largo...' },
        { decir: 'abuela', texto: '¡Es la señal de Miguel! Así me avisaba cuando volvía tarde de la Orden del Faro.' },
        { decir: 'abuela', texto: 'Está vivo. Y si está en esa isla, es que el Farero Negro lo tiene. Iremos a por él... pero primero, a cenar.' },
        { aNegro: true },
      ];
    },
    alAcabar() { UI.finRegion = null; UI.abrir('fin'); Sonido.sonar('logro'); },
  },
  // Al caer Doña Ochopatas, Bartolo llega corriendo a por el tesoro de los monjes... tarde, como siempre.
  bartolo: {
    pasos() {
      const J = Juego.J, R = Mundo.mapa.ruina || J;
      const desde = { x: R.x - 6.5, y: R.y - 4.5 }, junto = { x: J.x - 1.3, y: J.y - 1.1 }, cofre = { x: R.x + 0.6, y: R.y - 0.4 };
      return [
        { aparecer: 'bartolo', en: desde, fundido: 0.3 },
        { foco: 'bartolo' },
        { andar: 'bartolo', a: junto, vel: 3.4 },
        { decir: 'bartolo', texto: '¡Quieto todo el mundo! ¡Ese tesoro es de Bartolo Buenaventura!' },
        { decir: 'bartolo', texto: 'Ejem... ¿Has vencido tú a Doña Ochopatas? Yo la tenía medio cansada, que conste.' },
        { decir: 'bartolo', texto: 'Bueno, socio: lo que suelte la señora, para ti; el cofre de los monjes, para mí. ¡Trato hecho!' },
        { andar: 'bartolo', a: cofre, vel: 2.6 },
        { esperar: 0.8 },
        { decir: 'bartolo', texto: '¿Una cuchara? ¿El famoso tesoro de los monjes de Robledo es... una cuchara de palo?' },
        { decir: 'bartolo', texto: 'Quédatela, que yo tengo prisa: dicen que en Robledo hay un tesoro de verdad. ¡Nos vemos allí, si llegas antes que yo!' },
        { andar: 'bartolo', a: { x: R.x + 3, y: R.y - 9 }, vel: 3.6, desvanecer: true },
      ];
    },
    alAcabar() {
      // con las prisas, se deja la bolsa
      const J = Juego.J;
      J.doblones += 80;
      if (Mundo.id === 'bosque') Juego.prepararBosque(Mundo.mapa);
      Juego.aviso('Con las prisas, Bartolo se ha dejado la bolsa: +80 doblones', '#f2d23c', 4);
      Sonido.sonar('monedas');
    },
  },
};

const Escena = {
  activa: null, zonas: {}, _sprites: {},
  // El dibujo de un personaje de escena: de frente y volteado, y un segundo fotograma para andar (botas alternadas).
  sprites(id) {
    let s = this._sprites[id];
    if (s) return s;
    const D = SPR_ESCENA[id], a = D.filas, b = moverFilas(a, a.length - 3, a.length - 1, -1, 0, Math.floor(a[0].length / 2));
    const hacer = f => { const n = sprite(f, D.pal); return { n, v: voltear(n) }; };
    s = { marcos: [hacer(a), hacer(b)] };
    this._sprites[id] = s;
    return s;
  },

  empezar(id, alAcabar) {
    const G = GUIONES[id], J = Juego.J;
    if (!G || this.activa || (G.puede && !G.puede())) return;
    UI.cerrar();
    Entrada.soltarTodo();
    this.activa = {
      id, G, pasos: G.pasos(), i: -1, t: 0, actores: [], foco: { x: J.x, y: J.y }, caja: null, escrito: 0, rayo: 0, tRayo: 1.5,
      luz: null, negro: 0, negroObjetivo: 0, nota: false, leyendo: false, alAcabar: alAcabar || G.alAcabar, total: 0,
    };
    this.siguiente();
  },
  // Pasa al paso siguiente (o acaba).
  siguiente() {
    const s = this.activa;
    if (!s) return;
    s.i++; s.t = 0; s.caja = null; s.escrito = 0;
    const p = s.pasos[s.i];
    if (!p) { this.acabar(); return; }
    if (p.foco) s.foco = p.foco;
    if (p.aparecer) {
      s.actores = s.actores.filter(a => a.id !== p.aparecer);
      s.actores.push({ id: p.aparecer, x: p.en.x, y: p.en.y, z: p.z || 0, alfa: 0, objetivoAlfa: 1, velAlfa: 1 / (p.fundido || 0.01), anda: false, volteado: false, paso: 0, bruma: !!p.bruma });
    }
    if (p.andar) {
      const a = this.actor(p.andar);
      if (a) { a.destino = p.a; a.vel = p.vel || 1.5; if (p.desvanecer) { a.objetivoAlfa = 0; a.velAlfa = a.vel / Math.max(1, Math.hypot(p.a.x - a.x, p.a.y - a.y)); } }
    }
    if (p.desvanecer && !p.andar) { const a = this.actor(p.desvanecer); if (a) { a.objetivoAlfa = 0; a.velAlfa = 1 / (p.dur || 1); } }
    if (p.decir || p.narrar) s.caja = { quien: p.decir || null, texto: p.texto || p.narrar };
    if (p.trueno) this.trueno();
    if (p.nota) { s.nota = true; Sonido.sonar('recoger'); }
    if (p.luz) s.luz = { x: p.luz.x, y: p.luz.y, t: 0 };
    if (p.aNegro) s.negroObjetivo = 1;
    if (p.leerNota) { s.leyendo = true; Sonido.sonar('boton'); }
  },
  actor(id) { return this.activa && this.activa.actores.find(a => a.id === id); },
  trueno() {
    const s = this.activa;
    s.rayo = 1;
    Sonido.sonar('trueno');
    Opciones.vibrar(40);
  },
  // ¿Ha terminado el paso actual? Las palabras, cuando se han leído (o con un toque); el resto, al acabar lo suyo.
  pasoHecho(p, s) {
    if (p.decir || p.narrar) { const largo = s.caja.texto.length; return s.escrito >= largo && s.t > largo / 42 + 1.6 + Math.min(2.2, largo / 45); }
    if (p.andar) { const a = this.actor(p.andar); return !a || !a.destino; }
    if (p.aparecer) return s.t >= (p.fundido || 0);
    if (p.desvanecer && !p.andar) return s.t >= (p.dur || 1);
    if (p.esperar) return s.t >= p.esperar;
    if (p.trueno) return s.t >= 0.9;
    if (p.nota) return s.t >= 0.5;
    if (p.luz) return true;
    if (p.aNegro) return s.negro >= 1;
    if (p.leerNota) return false;
    return true;
  },
  actualizar(dt) {
    const s = this.activa;
    if (!s) return;
    s.t += dt; s.total += dt;
    Juego.tiempo += dt;
    Mundo.actualizar(dt);
    if (Juego.chispa && Mundo.seguro) Juego.actualizarChispa(dt);
    if (Mundo.humos.length) Juego.humear(dt);
    for (const p of Juego.particulas) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.5; p.vy *= 0.5; }
    }
    Juego.particulas = Juego.particulas.filter(p => p.t < p.vida);
    for (const a of s.actores) {
      if (a.destino) {
        const dx = a.destino.x - a.x, dy = a.destino.y - a.y, d = Math.hypot(dx, dy), v = a.vel * dt;
        if (d <= v) { a.x = a.destino.x; a.y = a.destino.y; a.destino = null; a.anda = false; }
        else { a.x += dx / d * v; a.y += dy / d * v; a.anda = true; a.paso += v; a.volteado = (dx - dy) < 0; }
      }
      if (a.alfa !== a.objetivoAlfa) {
        const paso = a.velAlfa * dt;
        a.alfa = a.alfa < a.objetivoAlfa ? Math.min(a.objetivoAlfa, a.alfa + paso) : Math.max(a.objetivoAlfa, a.alfa - paso);
      }
      // Tomás aparece y se va entre jirones de bruma
      if (a.bruma && Math.random() < dt * 14) Juego.particula(a.x + azarEntre(-0.6, 0.6), a.y + azarEntre(-0.6, 0.6), a.z + azarEntre(0, 22), 0, 0, 10, 1.2, Math.random() < 0.5 ? '#8a62b0' : '#c0a0e0', { aditivo: true, g: -8, tam: 2 });
    }
    if (s.caja) s.escrito = Math.min(s.caja.texto.length, s.escrito + dt * 42);
    // la tormenta: relámpagos de vez en cuando
    if (s.G.tormenta) {
      s.tRayo -= dt;
      if (s.tRayo <= 0) { this.trueno(); s.tRayo = 3.5 + Math.random() * 4; }
    }
    s.rayo = Math.max(0, s.rayo - dt * 2.4);
    if (s.luz) s.luz.t += dt;
    if (s.negroObjetivo > s.negro) s.negro = Math.min(1, s.negro + dt / 1.2);
    const p = s.pasos[s.i];
    if (p && this.pasoHecho(p, s)) this.siguiente();
  },
  acabar() {
    const s = this.activa;
    if (!s) return;
    this.activa = null;
    Juego.saltoCamara = true;
    Entrada.soltarTodo();
    if (s.alAcabar) s.alAcabar();
  },
  // Saltar: se acaba la escena (lo que tenga que pasar después, pasa).
  saltar() { Sonido.sonar('boton'); this.acabar(); },
  // Un toque: termina de escribir la frase, o pasa a la siguiente; con la nota en grande, sigue el juego.
  avanzar() {
    const s = this.activa;
    if (!s) return;
    const p = s.pasos[s.i];
    if (s.leyendo) { this.acabar(); return; }
    if (s.caja) {
      if (s.escrito < s.caja.texto.length) { s.escrito = s.caja.texto.length; return; }
      Sonido.sonar('boton');
      this.siguiente();
      return;
    }
    if (p && (p.esperar || p.andar)) return;
  },
  tocar(x, y) {
    if (dentro(x, y, this.zonas.saltar)) this.saltar();
    else this.avanzar();
    return true;
  },
  tecla(k) {
    if (k === 'escape') this.saltar();
    else if (k === 'enter' || k === ' ' || k === 'e' || k === 'j') this.avanzar();
  },
  // Adónde mira la cámara (despacio, como siempre). Si sigue a un personaje, lo deja un poco más arriba del centro,
  // para que el recuadro de las palabras no lo tape.
  foco() {
    const s = this.activa, f = s.foco;
    if (typeof f === 'string') {
      const a = this.actor(f);
      if (a) s.ultimoFoco = { x: a.x + 1.3, y: a.y + 1.3 };
      return s.ultimoFoco || Juego.J;
    }
    return f;
  },
  // Lo que se pinta con el mundo, ordenado por profundidad: los personajes y la nota del baúl.
  ponerEnLista(L) {
    const s = this.activa;
    for (const a of s.actores) {
      const [sx, sy] = Dibujo.scr(a.x, a.y);
      L.push({ k: (a.x + a.y) * 8 + 0.5, tipo: 'actor', o: a, sx, sy });
    }
    if (s.nota && Mundo.baul) {
      const B = Mundo.baul, [sx, sy] = Dibujo.scr(B.x, B.y);
      L.push({ k: (B.x + B.y) * 8 + 0.2, tipo: 'actor', o: { id: 'nota' }, sx, sy });
    }
  },
  dibujarActor(ctx, a, sx, sy, t) {
    if (a.id === 'nota') {
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(sx - 3, sy - 13, 7, 5);
      ctx.fillStyle = '#f2ead6'; ctx.fillRect(sx - 2, sy - 12, 5, 3);
      ctx.fillStyle = '#8a7a66'; ctx.fillRect(sx - 1, sy - 11, 3, 1);
      return;
    }
    if (a.alfa <= 0.01) return;
    const S = this.sprites(a.id), m = S.marcos[a.anda ? Math.floor(a.paso * 3) % 2 : Math.floor(t * 1.4) % 2], cv = a.volteado ? m.v : m.n;
    ctx.globalAlpha = a.alfa;
    if (!a.z) ctx.drawImage(sombra(6), sx - 7, sy - 4);
    if (a.id === 'tomas') {
      // un halo de oscuridad morada alrededor del Farero Negro
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a.alfa * (0.6 + 0.2 * Math.sin(t * 4));
      ctx.drawImage(brillo(30, '#8a4ac8'), sx - 30, sy - a.z - 44);
      ctx.drawImage(brillo(12, '#d8a8ff'), sx - 12, sy - a.z - 30);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = a.alfa * 0.9;
    }
    ctx.drawImage(cv, Math.round(sx - cv.width / 2), sy - cv.height + 2 - a.z);
    // el farol de Miguel alumbra un poco en la tormenta
    if (a.id === 'miguel') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a.alfa * (0.5 + 0.2 * Math.sin(t * 9));
      ctx.drawImage(brillo(12, '#ffb04a'), Math.round(sx + (a.volteado ? -9 : 9)) - 12, sy - 12);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  },
  // ¿Se oculta el personaje? (en la noche de la tormenta duerme en el faro)
  sinHeroe() { return !!(this.activa && this.activa.G.sinHeroe); },
  // La luz del faro parpadea con la tormenta.
  intensidadHaz() {
    const s = this.activa;
    if (!s || !s.G.tormenta) return 1;
    const t = s.total;
    return 0.25 + 0.35 * Math.abs(Math.sin(t * 2.3)) * (Math.sin(t * 7.1) > -0.6 ? 1 : 0.2);
  },

  // ---------------------------------------------------------------- lo que se pinta encima
  dibujar(ctx) {
    const s = this.activa, W = UI.W, H = UI.H, t = s.total;
    if (s.G.tormenta) {
      ctx.fillStyle = 'rgba(8,6,20,0.38)';
      ctx.fillRect(0, 0, W, H);
      // la lluvia, en rayas que caen sesgadas
      ctx.fillStyle = 'rgba(170,186,220,0.38)';
      for (let i = 0; i < 170; i++) {
        const x = ((i * 97 + t * 160) % (W + 40)) - 20, y = ((i * 57 + t * (430 + (i % 5) * 40)) % (H + 20)) - 10;
        for (let k = 0; k < 5; k++) ctx.fillRect(Math.round(x - k * 0.5), Math.round(y + k), 1, 1);
      }
    }
    // la luz de la isla: tres destellos cortos y uno largo, una y otra vez
    if (s.luz) {
      const [x0, y0] = Dibujo.scr(s.luz.x, s.luz.y), lx = Math.round(x0), ly = Math.round(y0), c = s.luz.t % 4.2;
      const on = (c < 0.25) || (c > 0.5 && c < 0.75) || (c > 1 && c < 1.25) || (c > 1.6 && c < 2.6);
      // la isla: una silueta oscura en el horizonte, y su luz
      ctx.fillStyle = 'rgba(10,8,20,0.85)';
      ctx.fillRect(lx - 14, ly + 1, 28, 2); ctx.fillRect(lx - 9, ly - 1, 18, 2); ctx.fillRect(lx - 3, ly - 4, 6, 3); ctx.fillRect(lx - 1, ly - 8, 2, 4);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = on ? 0.95 : 0.15;
      ctx.drawImage(brillo(22, '#fff2c0'), lx - 22, ly - 9 - 22);
      ctx.drawImage(brillo(8, '#ffffff'), lx - 8, ly - 9 - 8);
      // y su reflejo en el agua
      ctx.globalAlpha = on ? 0.35 : 0.05;
      ctx.fillStyle = '#fff2c0';
      for (let k = 0; k < 5; k++) ctx.fillRect(lx - 3 + (k % 2) * 2, ly + 5 + k * 3, 4 - (k % 2) * 2, 1);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = on ? '#ffffff' : '#7a7468';
      ctx.fillRect(lx - 1, ly - 10, 2, 2);
    }
    if (s.rayo > 0) {
      ctx.fillStyle = `rgba(230,236,255,${(s.rayo * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (s.negro > 0) {
      ctx.fillStyle = `rgba(6,4,10,${Math.min(1, s.negro).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    // las franjas de cine
    const fr = 16;
    ctx.fillStyle = '#05040a';
    ctx.fillRect(0, 0, W, fr);
    ctx.fillRect(0, H - fr, W, fr);
    const z = this.zonas, txt = 'Saltar >', sw = Fuente.ancho(txt) + 12;
    z.saltar = { x: W - sw - 4, y: 2, w: sw, h: 12 };
    caja(ctx, z.saltar.x, z.saltar.y, z.saltar.w, z.saltar.h, 'rgba(30,24,40,0.9)', '#6a5a80');
    Fuente.dibujar(ctx, txt, z.saltar.x + 6, z.saltar.y + 3, '#b8a8c8');
    if (s.caja) this.dibujarCaja(ctx, s.caja, s.escrito, W, H, fr);
    if (s.leyendo) this.dibujarNota(ctx, W, H, t);
  },
  dibujarCaja(ctx, c, escrito, W, H, fr) {
    const bw = Math.min(W - 16, 500), bx = Math.round((W - bw) / 2), lineas = Fuente.envolver(c.texto, bw - 16), alto = 12 + (c.quien ? 11 : 0) + lineas.length * 10;
    const by = H - fr - alto - 4;
    caja(ctx, bx, by, bw, alto, 'rgba(14,10,22,0.92)', c.quien === 'tomas' ? '#7a3fb0' : '#8a6a32');
    let y = by + 6, quedan = Math.floor(escrito);
    if (c.quien) { Fuente.dibujar(ctx, QUIEN_ESCENA[c.quien] || '', bx + 8, y, c.quien === 'tomas' ? '#d8a8ff' : '#ffd75e'); y += 11; }
    for (const l of lineas) {
      if (quedan <= 0) break;
      Fuente.dibujar(ctx, l.slice(0, quedan), bx + 8, y, c.quien ? '#f2ece0' : '#c8c0d8');
      quedan -= l.length + 1;
      y += 10;
    }
  },
  // La nota de Miguel, en un papel, sobre negro.
  dibujarNota(ctx, W, H, t) {
    const pw = Math.min(W - 40, 300), ph = 92, px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2) - 6;
    caja(ctx, px, py, pw, ph, '#e8dcc0', '#6a4a2a');
    ctx.fillStyle = '#d8caa8'; ctx.fillRect(px + 1, py + ph - 4, pw - 2, 3);
    const texto = 'Si estás leyendo esto, la costa es cosa tuya.';
    Fuente.envolver(texto, pw - 30).forEach((l, i) => Fuente.dibujar(ctx, l, px + pw / 2, py + 20 + i * 12, '#3a2a1a', null, 1, 'c'));
    Fuente.dibujar(ctx, 'Miguel', px + pw - 16, py + ph - 22, '#5a3a22', null, 1, 'd');
    if (Math.floor(t * 2) % 2) Fuente.dibujar(ctx, UI.tactil ? 'Toca para seguir' : 'Pulsa una tecla para seguir', W / 2, py + ph + 10, '#9a8ab0', null, 1, 'c');
  },
};

// ---------------------------------------------------------------- el final de la Costa (y el del bosque)
Object.assign(UI, {
  dibujarFin(ctx) {
    const W = this.W, H = this.H, z = this.zonas, J = Juego.J, S = Juego.stats || {}, C = Juego.contador || {}, bosque = this.finRegion === 'bosque';
    ctx.fillStyle = 'rgba(6,4,10,0.75)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 12, 420), ph = Math.min(H - 8, 214), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#c8a050');
    Fuente.dibujar(ctx, bosque ? 'Fin del Bosque de Robledo' : 'Fin de la Costa', W / 2, py + 8, '#ffd75e', '#100c14', 2, 'c');
    Fuente.dibujar(ctx, bosque ? 'Has devuelto la luz al bosque, y Miguel sigue vivo.' : 'Has devuelto la luz a la Costa, y Miguel sigue vivo.',
      W / 2, py + 30, '#f2ece0', null, 1, 'c');
    const min = Math.round((S.tiempo || 0) / 60), tiempo = min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
    const enemigos = bosque ? (C.lobos || 0) + (C.bandidos || 0) + (C.aranas || 0) : (C.cangrejos || 0) + (C.ahogados || 0) + (C.contrabandistas || 0);
    const filas = [
      ['Tiempo de juego', tiempo], ['Nivel', String(J.nivel)], [bosque ? 'Enemigos del bosque vencidos' : 'Enemigos vencidos', `${enemigos} (${C.elites || 0} élites)`],
      ['Jefes', bosque ? 'Doña Ochopatas y la Bestia de Robledo' : 'Pinzas de Hierro y el Capitán Ahogado'], ['Caídas', String(S.caidas || 0)],
      ['Legendarios encontrados', String(S.legendarios || 0)],
    ];
    filas.forEach(([a, b], i) => {
      const y = py + 46 + i * 12;
      Fuente.dibujar(ctx, a, px + 20, y, '#9a8ab0');
      Fuente.dibujar(ctx, b, px + pw - 20, y, '#ffe9a8', null, 1, 'd');
    });
    const pie = bosque
      ? 'La historia sigue en las Cumbres Blancas, en el próximo paso del prototipo. Mientras, el Robledal Negro cambia cada vez que entras, y en Robledo Fermín y Leonor tienen género nuevo.'
      : 'La historia sigue en el Bosque de Robledo: la luz del faro ya llega al Camino Real, que sale de Calanieve entre los pinos. Y en la Costa, Anselmo tiene encargos y las cuevas cambian cada vez.';
    Fuente.envolver(pie, pw - 24).slice(0, 3).forEach((l, i) => Fuente.dibujar(ctx, l, W / 2, py + 124 + i * 10, '#b8a8c8', null, 1, 'c'));
    z.seguirFin = this.boton(ctx, Math.round(W / 2 - 60), py + ph - 26, 120, 'Seguir jugando', 'si', 18);
  },
  tocarFin(x, y) { if (dentro(x, y, this.zonas.seguirFin)) { this.cerrar(); Juego.guardar(); } },
});
