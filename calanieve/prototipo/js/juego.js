'use strict';
/* Reglas del juego: el personaje, Chispa, los enemigos, las habilidades y la progresión (el equipo está en objetos.js).
   Cada frame, la interfaz entrega unas "órdenes" (moverse, atacar, habilidad...) y el juego las aplica.
   Así, más adelante, las órdenes de un segundo jugador podrán llegar por internet (cooperativo). */

// La partida única de antes; ahora hay tres huecos (calanieve-partida-1, -2 y -3) y esa pasa al primero libre.
const CLAVE_GUARDADO = 'calanieve-prototipo-v1', CLAVE_PARTIDA = 'calanieve-partida-';
const DESPIERTOS = new Set(['persiguiendo', 'preparando', 'apuntando', 'atacando', 'huyendo', 'aturdido', 'volviendo', 'enganchado',
  'cargando', 'rugiendo', 'recuperando', 'llamando']);
const ORDEN_QUIETO = { mover: [0, 0], atacar: false, habilidad: [false, false, false, false], apunte: [null, null, null, null], esquivar: false,
  pocion: false, pocionLuz: false, accion: false };
// la bolsa: 8 × 6 huecos; el baúl del abuelo: dos páginas de 8 × 6. Pociones: de vida (rojas) y de Luz (doradas).
const BAUL_MAX = 96, BOLSA_MAX = 48, POCIONES_MAX = 5, PRECIO_POCION = 12, PRECIO_POCION_LUZ = 15;
let idObjeto = 1;

const Juego = {
  tiempo: 0, pausaGolpe: 0, temblor: 0,
  J: null, enemigos: [], suelo: [], particulas: [], numeros: [], proyectiles: [], efectos: [], estelas: [],
  avisos: [], cartel: null, oferta: null,
  mision: 0, progreso: 0, contador: { cangrejos: 0, elites: 0 },
  // viaje: el fundido al cambiar de mapa. accion: lo que hay cerca para usar (un vecino, el baúl, una baliza...).
  viaje: null, accion: null, registroBalizas: {}, saltoCamara: false, muerteUnico: {}, stats: { tiempo: 0, caidas: 0, legendarios: 0 },
  finVisto: false, pendiente: null,
  // semillas: con qué semilla se armaron las cuevas de esta visita. jefes: los jefes ya derrotados.
  semillas: {}, jefes: {},
  // hueco: cuál de las tres partidas se juega. latido: el pulso del aviso de poca vida (de 0 a 1).
  hueco: 1, latido: 0, tLatido: 0, pocionesJefe: 0,
  SP: null,
  tiempoReal() { return performance.now() / 1000; },

  // ---------------------------------------------------------------- sprites
  prepararSprites() {
    const blanco = () => [255, 255, 255, 255];
    const cangrejo = (pal) => {
      const a = unirFilas(SPR.pinzasAbiertas, SPR.cangrejoCuerpo, SPR.patasA);
      const b = unirFilas(SPR.pinzasAbiertas, SPR.cangrejoCuerpo, SPR.patasB);
      const c = unirFilas(SPR.pinzasCerradas, SPR.cangrejoCuerpo, SPR.patasA);
      return { a: sprite(a, pal), b: sprite(b, pal), c: sprite(c, pal), blanco: sprite(a, pal, blanco), ojos: sprite(SPR.ojos, pal), bruma: this.disolver(sprite(c, pal)) };
    };
    const perro = f => { const n = sprite(f, PAL.chispa); return { n, v: voltear(n) }; };
    // Ahogados y contrabandistas: cada postura con su copia volteada y su silueta blanca (para el destello del golpe).
    const figura = (filas, pal) => {
      const n = sprite(filas, pal), b = sprite(filas, pal, blanco);
      return { n, v: voltear(n), b, bv: voltear(b) };
    };
    const piernas = (f, x0, x1, desde) => moverFilas(f, desde, f.length - 1, -1, x0, x1);
    const ahogado = pal => {
      const b = SPR.ahogado, q = figura(b, pal);
      return {
        quieto: [q, figura(moverFilas(b, 0, 6, 1), pal)],
        paso: [figura(piernas(b, 0, 7, 14), pal), q, figura(piernas(b, 8, 15, 14), pal), q],
        arriba: figura(SPR.ahogadoArriba, pal), ataque: figura(SPR.ahogadoAgarra, pal),
        bruma: this.disolver(sprite(b, pal)),
      };
    };
    const contrabandista = pal => {
      const b = SPR.contrabandista, q = figura(b, pal), L = SPR.contrabandistaLanza;
      const cuchillo = L.map((f, i) => i === 6 ? '.......bbbb....K' : i === 7 ? '....vvwwwwvvsssK' : f);
      const dormido = Object.assign({}, pal, { e: pal.S });
      return {
        quieto: [q, figura(moverFilas(b, 0, 6, 1, 0, 11), pal)],
        paso: [figura(piernas(b, 0, 7, 15), pal), q, figura(piernas(b, 8, 12, 15), pal), q],
        apunta: figura(SPR.contrabandistaApunta, pal), lanza: figura(L, pal),
        cuchillo: figura(cuchillo, Object.assign({ K: '#e4e8ee' }, pal)),
        agachado: figura(SPR.contrabandistaAgachado, pal), dormido: figura(SPR.contrabandistaAgachado, dormido),
        bruma: this.disolver(sprite(b, pal)),
      };
    };
    // Escudo de Luz: una burbuja dorada alrededor del personaje.
    const escudo = new Px(30, 38);
    for (let y = 0; y < 38; y++) for (let x = 0; x < 30; x++) {
      const dx = (x - 14.5) / 14.5, dy = (y - 18.5) / 18.5, r = dx * dx + dy * dy;
      if (r < 1 && r > 0.8) escudo.set(x, y, dx < -0.3 && dy < -0.3 ? [255, 255, 240, 255] : [255, 215, 94, 230]);
      else if (r <= 0.8 && (x + y) % 4 === 0) escudo.set(x, y, [255, 233, 160, 80]);
    }
    // la burbuja del Anillo del Náufrago: agua que tiembla alrededor del personaje
    const agua = new Px(30, 38);
    for (let y = 0; y < 38; y++) for (let x = 0; x < 30; x++) {
      const dx = (x - 14.5) / 14.5, dy = (y - 18.5) / 18.5, r = dx * dx + dy * dy;
      if (r < 1 && r > 0.78) agua.set(x, y, dx < -0.3 && dy < -0.3 ? [235, 250, 255, 255] : [110, 190, 230, 220]);
      else if (r <= 0.78 && (x * 3 + y) % 7 === 0) agua.set(x, y, [170, 225, 245, 90]);
      else if (r <= 0.78) agua.set(x, y, [60, 140, 200, 40]);
    }
    const montoncito = new Px(15, 7);
    montoncito.elipse(7.5, 4, 7, 2.6, hex('#a88c5a'));
    montoncito.elipse(7.5, 3.4, 5, 1.8, hex('#c8b080'));
    // el de Pinzas de Hierro, que duerme medio enterrado: un montón grande del que asoman las pinzas
    const monton = new Px(37, 12);
    monton.elipse(18.5, 7, 17.5, 4.6, hex('#a88c5a'));
    monton.elipse(18.5, 6, 13, 3.4, hex('#c8b080'));
    monton.elipse(14, 5, 4, 1.2, hex('#d8c294'));
    const aura = new Px(30, 12);
    for (let a = 0; a < 6.283; a += 0.05) aura.set(15 + Math.cos(a) * 13.5, 6 + Math.sin(a) * 5, hex('#c060f0'));
    const burbuja = new Px(26, 24);
    for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) {
      const dx = (x - 12.5) / 12.5, dy = (y - 11.5) / 11.5, r = dx * dx + dy * dy;
      if (r < 1 && ((x + y) % 2 === 0 || r > 0.8)) burbuja.set(x, y, r > 0.8 ? [150, 90, 200, 200] : [40, 16, 60, 120]);
    }
    const anillo = (rx) => {
      const ry = rx / 2, P = new Px(rx * 2 + 4, ry * 2 + 4);
      for (let a = 0; a < 6.283; a += 0.6 / rx) {
        P.set(rx + 2 + Math.cos(a) * rx, ry + 2 + Math.sin(a) * (ry - 0.5), [255, 70, 60, 255]);
        P.set(rx + 2 + Math.cos(a) * (rx - 2), ry + 2 + Math.sin(a) * (ry - 1.5), [255, 140, 90, 160]);
      }
      return P.lienzo();
    };
    const anilloRojo = anillo(50);
    this.SP = {
      // el personaje se viste con lo que lleva puesto (vestir, en objetos.js)
      frente: null, espalda: null, herido: {}, estela: {},
      cangrejo: cangrejo(PAL.cangrejo), elite: cangrejo(PAL.cangrejoElite),
      pinzas: (() => {
        const P = SPR.pinzasHierro, pal = PAL.pinzasHierro, c = sprite(P.c, pal);
        // asomando del montón: las pinzas y los ojos (las filas de arriba del dibujo con las pinzas cerradas)
        return { a: sprite(P.a, pal), b: sprite(P.b, pal), c, blanco: sprite(P.a, pal, blanco), bruma: this.disolver(c),
          asoma: sprite(P.c.slice(0, 11), pal), monton: monton.lienzo() };
      })(),
      ahogado: { normal: ahogado(PAL.ahogado), elite: ahogado(PAL.ahogadoElite) },
      contrabandista: { normal: contrabandista(PAL.contrabandista), elite: contrabandista(PAL.contrabandistaElite),
        // al caer, la Bruma sale de ellos: los ojos vuelven a ser los suyos y huyen a casa
        libre: contrabandista(Object.assign({}, PAL.contrabandista, { e: '#2a1a14' })) },
      montoncito: montoncito.lienzo(), aura: aura.lienzo(), burbuja: burbuja.lienzo(), anilloRojo, anilloBotella: anillo(26),
      escudo: escudo.lienzo(), burbujaAgua: agua.lienzo(), suelo: {}, armas: {}, habilidades: {},
      chispa: { quieto: perro(SPR.chispa), pasoA: perro(SPR.chispaPasoA), pasoB: perro(SPR.chispaPasoB), sentada: perro(SPR.chispaSentada), ladra: perro(SPR.chispaLadra) },
    };
    for (const [k, f] of Object.entries(FAMILIAS)) this.SP.suelo[k] = sprite(SPR[f.suelo], PAL.suelo);
    for (const L of Object.values(LEGENDARIOS)) if (L.suelo) this.SP.suelo[L.suelo] = sprite(SPR[L.suelo], PAL.suelo);
    this.SP.suelo.pocion = sprite(SPR.sueloPocion, PAL.suelo);
    this.SP.suelo.pocionLuz = sprite(SPR.sueloPocion, Object.assign({}, PAL.suelo, { r: '#d89a1a', R: '#ffe07a' }));
    this.SP.suelo.doblones = sprite(SPR.sueloMonedas, PAL.suelo);
    for (const [k, e] of Object.entries(ARTE.armas)) this.SP.armas[k] = spriteArte(e);
    // el farol de barco es el farol de aceite, pero de latón
    this.SP.armas.farolBarco = spriteArte(ARTE.armas.farol, MAPA_LATON);
    this.SP.armas.colmillo = spriteArte(ARTE.armas.daga, MAPA_COLMILLO);
    for (const [k, e] of Object.entries(ARTE.habilidades)) this.SP.habilidades[k] = spriteArte(e);
    // la poción de Luz: la misma botella, con el líquido dorado
    this.SP.habilidades.pocionLuz = spriteArte(ARTE.habilidades.pocion, c => (c[0] > c[1] * 1.4 && c[0] > c[2] * 1.4
      ? [Math.min(255, c[0] + 25), Math.min(255, Math.round(c[0] * 0.8 + 20)), Math.round(c[0] * 0.2), c[3]] : c));
    this.SP.habilidades.esquiva = sprite(SPR.iconoEsquiva, PAL.icono);
    // los iconos de las habilidades nuevas y la estrella del botón de habilidades (habilidades.js)
    for (const [k, ic] of Object.entries(ICONOS_HAB)) this.SP.habilidades[k] = sprite(ic.filas, ic.pal);
    this.SP.bolsa = sprite(SPR.iconoBolsa, PAL.icono);
    this.SP.pausa = sprite(SPR.iconoPausa, PAL.icono);
    this.prepararSpritesBosque();
    this.vestir();
  },
  // Sin sangre: al caer, el cangrejo se vuelve una silueta de bruma que se deshace con un tramado.
  disolver(base) {
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], oscuro = hex('#5a3a7a'), claro = hex('#c0a0e0'), etapas = [];
    for (let k = 0; k < 8; k++) {
      const c = crearLienzo(base.width, base.height), x = c.getContext('2d');
      x.drawImage(base, 0, 0);
      const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width);
        if (bayer[(py % 4) * 4 + (px % 4)] < k * 2) { d[i + 3] = 0; continue; }
        const col = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 60 ? oscuro : claro;
        d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2];
      }
      x.putImageData(im, 0, 0);
      etapas.push(c);
    }
    return etapas;
  },

  // ---------------------------------------------------------------- partida
  nuevoJugador() {
    return {
      x: 0, y: 0, r: 0.3, dir: [1, -0.2], vista: 'frente', volteado: true,
      nombre: '', nivel: 1, xp: 0, doblones: 12, pociones: 3, pocionesLuz: 1, puntos: 0,
      attr: Object.fromEntries(ATRIBUTOS.map(a => [a.id, ATRIBUTO_INICIAL])),
      // lo que lleva puesto, hueco a hueco (J.arma es lo que lleva en la mano derecha)
      equipo: this.equipoInicial(), get arma() { return this.equipo.arma; },
      bolsa: [], baul: [], vida: 1, luz: 1, s: null, manoGolpe: 0, invisible: 0,
      // habilidades aprendidas (con su rango), puntos para aprender más y las cuatro de la barra (null: hueco libre).
      // El Remolino se sabe desde el principio; el punto del nivel 1 es para elegir la segunda.
      habilidades: { remolino: 1 }, puntosHab: 1, barra: ['remolino', null, null, null], habV: null, carga: null,
      // los conjuntos guardados: equipo (por número de objeto) y barra de habilidades
      conjuntos: [null, null, null],
      estado: 'normal', t: 0, cdAtaque: 0, cdHab: {}, cdEsquiva: 0, cdPocion: 0, cdPocionLuz: 0, escudo: 0, escudoMax: 0, tEscudo: 0,
      burbuja: 0, cdBurbuja: 0,
      invul: 0, flash: 0, paso: 0, moviendo: false, lento: 0, golpesAncla: 0, objetivo: null, balizaActual: { mapa: 'calanieve', i: 0 }, sinCombate: 10,
      dentroSalida: false,
      golpeHecho: false, impactos: 0, empujeLunge: 0,
    };
  },
  empezar(cargar, nombre) {
    this.enemigos = []; this.suelo = []; this.particulas = []; this.numeros = []; this.proyectiles = [];
    this.efectos = []; this.avisos = []; this.estelas = []; this.cartel = null; this.oferta = null; this.trampas = []; this.fuegos = [];
    this.mision = 0; this.progreso = 0; this.contador = { cangrejos: 0, elites: 0 };
    this.viaje = null; this.accion = null; this.tiendas = tiendasVacias(); this.registroBalizas = {}; this.semillas = {}; this.jefes = {}; this.muerteUnico = {};
    this.stats = { tiempo: 0, caidas: 0, legendarios: 0 }; this.finVisto = false; this.pendiente = null;
    this.encargos = []; this.seguir = 'historia'; this.encargosHechos = 0; this.latido = 0; this.tLatido = 0; this.pocionesJefe = 0;
    Mapas.reiniciar();
    this.J = this.nuevoJugador();
    const g = cargar ? this.leerGuardado() : null;
    if (g) this.aplicarGuardado(g);
    this.J.nombre = this.J.nombre || nombre || NOMBRES_NIETO[0];
    this.recalcular();
    this.vestir();
    this.J.vida = this.J.s.vidaMax;
    this.J.luz = this.J.s.luzMax;
    this.chispa = this.nuevaChispa();
    // Una partida nueva empieza en Calanieve, en la puerta del faro; una guardada, junto a la última baliza.
    if (g) this.cambiarMapa(this.J.balizaActual.mapa, this.junto(this.J.balizaActual), true);
    else this.cambiarMapa('calanieve', 'inicio', true);
    // Consejos pendientes: en una partida nueva, todos; en una guardada, los que aún no salieron.
    const todos = { ataque: true, habilidades: true, bolsa: true, pocion: true, atributos: true, ladrido: true, hablar: true, puntosHab: true,
      pocionLuz: true, encargos: true };
    this.ayuda = g ? Object.assign({ atributos: true, ladrido: true, hablar: true, puntosHab: true, pocionLuz: true, encargos: true }, g.ayuda || {}) : todos;
    if (!g) {
      this.anunciar('Calanieve', 'El pueblo del faro. Aquí no entra la Bruma', '#ffd75e', 4.5);
      this.aviso(this.tactil() ? 'Arrastra el pulgar por la izquierda para caminar' : 'Camina con WASD o con las flechas', '#f2ece0', 5);
      this.aviso('La abuela te está buscando: su taller está junto al muñeco de nieve', '#ffd75e', 6, 2.5);
    } else {
      this.aviso('Partida recuperada: ' + this.J.nombre + ', nivel ' + this.J.nivel, '#f2ece0', 3);
      if (this.J.puntos > 0) this.aviso('Tienes ' + this.J.puntos + ' puntos de atributo para repartir', '#ffd75e', 4);
      if (this.J.puntosHab > 0) this.aviso(this.J.puntosHab === 1 ? 'Tienes un punto de habilidad para aprender'
        : 'Tienes ' + this.J.puntosHab + ' puntos de habilidad para aprender', '#ffd75e', 4);
    }
  },

  // ---------------------------------------------------------------- mapas y viajes
  // Pasa a otro mapa. Los cangrejos despiertos del mapa que se deja vuelven a su nido, y ellos y lo que hay en el
  // suelo se quedan esperando a la vuelta. entrada: el nombre de una entrada del mapa o un punto { x, y, dir }.
  cambiarMapa(id, entrada, nueva = false) {
    const J = this.J, viejo = Mundo.mapa;
    if (viejo && !nueva) {
      this.anotarBalizas();
      // si te vas en mitad de la pelea con el Capitán, él vuelve a su barco y la gruta queda como estaba
      // y si te vas en mitad de la pelea con la Bestia, ella vuelve a su roble
      for (const jefe of this.enemigos.filter(e => e.jefe)) if (jefe.estado !== 'esperando') this.reiniciarUnJefe(jefe, viejo);
      this.enemigos = this.enemigos.filter(e => e.estado !== 'muriendo' && !e.invocado && !e.borrar);
      for (const e of this.enemigos) if (e.estado !== 'enterrado' && !e.jefe) this.enterrar(e);
      for (const n of viejo.nidos) n.olido = false;
      viejo.enemigos = this.enemigos;
      for (const o of this.suelo) if (!o.recogido && o.tipo === 'objeto' && this.irrepetible(o.valor)) this.ponerAlSalvo(o);
      viejo.objetos = this.suelo.filter(o => !o.recogido);
    }
    const m = Mundo.usar(id);
    // lo que esperaba su momento en el mapa de antes (Tomás tras la sirena del faro) ya no sale
    this.pendiente = null;
    if (id === 'costa') this.despejarCosta(m);
    const primera = !m.enemigos;
    this.enemigos = m.enemigos || [];
    this.suelo = m.objetos || [];
    m.enemigos = m.objetos = null;
    if (primera) for (const n of m.nidos) { n.vivos = 0; n.espera = 0; this.poblarNido(n); }
    // el Capitán Ahogado espera en la cubierta de su barco, al fondo de la gruta (hasta que lo derrotas)
    if (primera && m.arena && !this.jefes.capitan) this.enemigos.push(this.crearCapitan(m.arena));
    if (id === 'guarida') this.prepararGuarida(m, primera);
    for (const [u, U] of Object.entries(UNICOS)) if (U.mapa === id) this.ponerUnico(u, m);
    this.particulas = []; this.numeros = []; this.proyectiles = []; this.efectos = []; this.estelas = [];
    this.trampas = []; this.fuegos = []; J.carga = null;
    this.aplicarBalizas(m);
    // (después de las balizas: el portón de Robledo se abre si la del cementerio está encendida)
    if (id === 'bosque') this.prepararBosque(m);
    if (id === 'robledo') this.prepararRobledo(m);
    const E = (typeof entrada === 'string' ? m.entradas[entrada] : entrada) || m.entradas.inicio || m.inicio;
    J.x = E.x; J.y = E.y;
    if (E.dir) this.orientar(E.dir[0], E.dir[1]);
    J.objetivo = null; J.moviendo = false; J.dentroSalida = true;
    if (J.estado !== 'muerto') { J.estado = 'normal'; J.t = 0; }
    this.colocarChispa();
    if (m.seguro) this.surtir();
    this.accion = null;
    this.saltoCamara = true;
    if (id === 'costa') Logros.lograr('costa');
    if (id === 'bosque') Logros.lograr('bosque');
    if (id === 'robledo') Logros.lograr('robledo');
    this.progresoMision('llegar', id);
  },
  // Un monstruo único en su sitio: Pinzas de Hierro duerme en la arena, junto a la boca de las cuevas, lo bastante lejos
  // de la Baliza de la Bruma para que se pueda encender sin despertarlo. Si ya lo venciste, vuelve a estar ahí al entrar
  // en la Costa, pero solo si han pasado diez minutos.
  ponerUnico(id, m) {
    const U = UNICOS[id];
    if (this.enemigos.some(e => e.unico === id)) return;
    if (this.muerteUnico[id] !== undefined && this.tiempo - this.muerteUnico[id] < 600) return;
    // Doña Ochopatas, en el patio de la capilla en ruinas; Pinzas de Hierro, delante de la boca de las cuevas
    const sitio = id === 'pinzas' ? this.sitioPinzas(m, U) : m.ruina ? [m.ruina.x, m.ruina.y] : null;
    if (!sitio) return;
    const [x, y] = sitio, T = TIPOS_ENEMIGO[U.tipo], nido = { x, y, zona: 2, nivel: [U.nivel, U.nivel], vivos: 0, unico: id };
    const e = this.crearEnemigo(U.tipo, nido, x, y, true);
    Object.assign(e, { unico: id, nombre: U.nombre, mods: [], r: U.r, peso: 0.12,
      vidaMax: Math.round(BAL.vidaEnemigo(U.nivel) * T.vida * U.vida), dano: BAL.golpeEnemigo(U.nivel) * T.dano * U.dano });
    e.vida = e.vidaMax;
    nido.vivos = 1;
    this.enemigos.push(e);
  },
  // Pinzas de Hierro duerme en la arena, junto a la boca de las cuevas, lo bastante lejos de la Baliza de la Bruma para
  // que se pueda encender sin despertarlo: delante de la boca (no en el arco oscuro), lo más cerca posible de ella y
  // lejos de los otros nidos (para que no se despierten todos a la vez).
  sitioPinzas(m, U) {
    const B = m.boca;
    if (!B) return null;
    const baliza = m.balizas.find(b => b.despeja);
    let mejor = null, md = Infinity;
    const nidos = m.nidos.filter(n => !n.unico);
    for (const separacion of [6.5, 5, 0]) {
      for (const dy of [1.8, 2.2, 2.6, 3, 3.6]) {
        for (let dx = -4.2; dx <= 4.2; dx += 0.3) {
          const x = B.x + dx, y = B.y + dy;
          if (!Mundo.libre(x, y, U.r) || Mundo.terreno(x, y) < 2) continue;
          if (baliza && Math.hypot(x - baliza.x, y - baliza.y) < 4.6) continue;
          if (nidos.some(n => Math.hypot(x - n.x, y - n.y) < separacion)) continue;
          const v = Math.abs(dx) + (dy - 1.8) * 0.6;
          if (v < md) { md = v; mejor = [x, y]; }
        }
      }
      if (mejor) break;
    }
    return mejor || [B.x + 2.5, B.y + 2];
  },
  enterrar(e) {
    e.x = e.hx; e.y = e.hy; e.estado = 'enterrado'; e.t = 0; e.vida = e.vidaMax;
    e.yaHuyo = false; e.vx = e.vy = 0; e.escudo = 0; e.olido = false;
  },
  // Qué balizas están encendidas en cada mapa (se guarda aunque el mapa aún no se haya generado). Los pueblos, con su
  // baliza siempre encendida, también se anotan: así, al volver a jugar, ya se puede viajar a ellos.
  anotarBalizas() {
    const m = Mundo.mapa;
    if (m && m.balizas.length) this.registroBalizas[m.id] = m.balizas.map(b => b.encendida);
  },
  aplicarBalizas(m) {
    const r = this.registroBalizas[m.id];
    if (!r) return;
    m.balizas.forEach((b, i) => {
      if (b.fija) return;
      b.encendida = !!r[i]; b.brillo = b.encendida ? 1 : 0; b.progreso = 0;
    });
    if (m.balizas.some(b => b.despeja && b.encendida)) m.limiteBruma = m.limiteBrumaObjetivo = 1000;
  },
  // Un sitio libre junto a una baliza ({ mapa, i }), para aparecer o llegar de un viaje.
  junto(ref) {
    const m = Mapas.preparar(ref.mapa), b = m.balizas[ref.i] || m.balizas[0];
    return { x: b.x + 1.2, y: b.y + 0.7, dir: [0.4, 1] };
  },
  // Empieza el fundido a negro; a mitad, se cambia de mapa (si el mapa no está hecho, se genera con la pantalla en negro).
  viajar(destino, entrada) {
    if (this.viaje) return;
    this.viaje = { t: 0, destino, entrada, hecho: false };
    this.J.invul = Math.max(this.J.invul, 1.2);
    Sonido.sonar('viaje');
  },
  actualizarViaje(dt) {
    const v = this.viaje;
    v.t += dt;
    if (!v.hecho && v.t >= 0.35) {
      // un frame con el letrero de "Preparando..." antes de generar un mapa nuevo
      if (!Mapas.listo(v.destino) && !v.preparando) { v.preparando = true; v.t = 0.35; return; }
      v.hecho = true;
      v.t = 0.35;
      this.cambiarMapa(v.destino, v.entrada);
      this.anunciarMapa();
      this.guardar();
    }
    if (v.t >= 0.8) this.viaje = null;
  },
  // Las cuevas marinas se arman al azar: cada vez que se entra por la boca del acantilado salen otras. Dentro, solo la
  // baliza de la entrada sigue encendida.
  semillaCuevas() { return this.semillas.cuevas || (this.semillas.cuevas = 1 + Math.floor(Math.random() * 1e9)); },
  nuevaCueva() {
    this.semillas.cuevas = 1 + Math.floor(Math.random() * 1e9);
    delete this.registroBalizas.cuevas;
    const J = this.J;
    if (J.balizaActual.mapa === 'cuevas') J.balizaActual = { mapa: 'cuevas', i: 0 };
  },
  anunciarMapa() {
    const m = Mundo.mapa;
    this.anunciar(m.nombre, m.lema || '', '#ffd75e', 2.6);
  },
  // Al pisar la salida de un mapa. Antes de hablar con la abuela, el camino de la Costa espera.
  salir(s) {
    // el Camino Real sigue tapado por la Bruma hasta que cae el Capitán Ahogado y el faro recupera fuerza
    if (s.destino === 'bosque' && !this.caminoAbierto('bosque')) {
      if (!this.avisos.some(a => a.texto.startsWith('La Bruma cierra'))) this.aviso('La Bruma cierra el Camino Real. Antes hay que salvar la Costa', '#c8a0f0', 3.5);
      Sonido.sonar('vacio');
      return;
    }
    // Robledo abre su portón cuando la luz de la baliza del cementerio despeja el camino
    if (s.destino === 'robledo' && !this.balizaDespejada('bosque')) {
      if (!this.avisos.some(a => a.texto.startsWith('Robledo'))) this.aviso('Robledo tiene las puertas cerradas por miedo a la Bruma', '#ffd75e', 3.5);
      Sonido.sonar('vacio');
      return;
    }
    if (s.destino === 'costa' && MISIONES[this.mision] && MISIONES[this.mision].id === 'abuela') {
      this.aviso('Antes de salir, habla con la abuela: te está buscando', '#ffd75e', 3);
      Sonido.sonar('vacio');
      return;
    }
    // la boca de las cuevas marinas está tapada por la Bruma hasta que se enciende la baliza de la Bruma
    if (s.destino === 'cuevas' && Mundo.balizas.some(b => b.despeja && !b.encendida)) {
      if (!this.avisos.some(a => a.texto.startsWith('La Bruma tapa'))) this.aviso('La Bruma tapa la boca de la cueva. Enciende la Baliza de la Bruma', '#c8a0f0', 3.5);
      Sonido.sonar('vacio');
      return;
    }
    // (las partidas de antes que ya iban más allá en la historia no tienen que volver por él)
    const pinzas = this.enemigos.find(e => e.unico === 'pinzas' && e.vida > 0);
    if (s.destino === 'cuevas' && !this.jefes.pinzas && pinzas && this.mision <= MISIONES.findIndex(m => m.id === 'pinzas')) {
      if (pinzas.estado === 'enterrado') this.despertarNido(pinzas.nido);
      if (!this.avisos.some(a => a.texto.startsWith('Pinzas de Hierro'))) this.aviso('Pinzas de Hierro te cierra el paso: tendrás que vencerlo', '#e8b8ff', 3.5);
      Sonido.sonar('vacio');
      return;
    }
    // el portón del este de Robledo sigue atrancado hasta que toca ir al Robledal Negro
    if (s.destino === 'guarida' && !this.portonEsteAbierto()) {
      const m = MISIONES[this.mision], id = m && m.id;
      const txt = id === 'alcaldesa' ? 'El portón del este está atrancado. La alcaldesa te está esperando'
        : id === 'panuelo' ? 'El portón del este sigue atrancado. Antes, pasa por la posada: Bartolo te busca'
        : 'El portón del este está atrancado: Gaspar no deja ir al Robledal Negro a nadie sin probarlo';
      if (!this.avisos.some(a => a.texto.startsWith('El portón del este'))) this.aviso(txt, '#ffd75e', 3.5);
      Sonido.sonar('vacio');
      return;
    }
    if (s.destino === 'cuevas') this.nuevaCueva();
    if (s.destino === 'guarida') this.nuevaGuarida();
    this.viajar(s.destino, s.entrada);
  },

  // ---------------------------------------------------------------- vecinos, baúl, tienda y Chispa en casa
  // Lo que hay cerca para usar con el botón de acción: un vecino, el baúl, una baliza encendida o Chispa.
  buscarAccion() {
    const J = this.J;
    if (J.estado === 'muerto' || this.viaje) return null;
    let mejor = null, md = Infinity;
    // extra: cuánto se aparta en la preferencia (Chispa cede el sitio al baúl, que está a su lado)
    const mirar = (o, r, a, extra = 0) => { const d = this.dist(J, o); if (d < r && d + extra < md) { md = d + extra; mejor = a; } };
    for (const n of Mundo.npcs) mirar(n, 1.75, { tipo: 'hablar', npc: n, texto: VECINOS[n.id].accion || 'Hablar con ' + VECINOS[n.id].corto });
    if (Mundo.baul) mirar(Mundo.baul, 1.6, { tipo: 'baul', texto: 'Abrir el baúl del abuelo' });
    for (const c of Mundo.cofres) if (!c.abierto) mirar(c, 1.5, { tipo: 'cofre', cofre: c, texto: 'Abrir el cofre' });
    const C = this.chispa;
    if (C && C.enCasa) mirar(C, 1.4, { tipo: 'chispa', texto: 'Acariciar a Chispa' }, 0.5);
    for (const b of Mundo.balizas) {
      if (!b.encendida || b.brillo < 0.9) continue;
      if (!Mundo.seguro && this.enemigos.some(e => this.despierto(e) && e.estado !== 'volviendo' && this.dist(e, b) < 7)) continue;
      mirar(b, 2.1, { tipo: 'viajar', baliza: b, texto: 'Viajar a otra baliza' });
    }
    return mejor;
  },
  interactuar() {
    const a = this.accion;
    if (!a || UI.panel) return false;
    if (a.tipo === 'hablar') UI.hablar(a.npc);
    else if (a.tipo === 'baul') { UI.abrir('baul'); Sonido.sonar('baul'); }
    else if (a.tipo === 'viajar') UI.abrir('viaje');
    else if (a.tipo === 'chispa') this.acariciar();
    else if (a.tipo === 'cofre') this.abrirCofre(a.cofre);
    return true;
  },
  acariciar() {
    const C = this.chispa;
    if (C.ladra > 0) return;
    C.ladra = 0.7; C.burbuja = 1.3; C.texto = '¡Guau!'; C.quieta = 0;
    Sonido.sonar('ladrido');
    Logros.contar('caricias');
    this.efectos.push({ tipo: 'corazones', x: C.x, y: C.y, t: 0, dur: 1.3 });
  },
  // Chispa se queda en el faro, junto al baúl del abuelo, mientras estás en el pueblo; fuera, va contigo.
  colocarChispa() {
    const C = this.chispa, J = this.J;
    if (!C) return;
    if (C.lleva) { J.doblones += C.lleva; C.lleva = 0; }
    C.objetivo = null; C.ladra = -2; C.burbuja = 0; C.moviendo = false; C.atasco = 0;
    C.enCasa = !!(Mundo.seguro && Mundo.mapa.casaChispa);
    if (C.enCasa) { [C.x, C.y] = Mundo.mapa.casaChispa; C.quieta = 5; C.derecha = false; }
    else this.acercarChispa();
  },
  // Devuelve un texto si no se puede (para que lo diga el vendedor), o null si se ha hecho.
  comprar(it, tienda = 'herrero') {
    const J = this.J, lista = this.tiendas[tienda], p = this.precioCompra(it), i = lista.indexOf(it);
    if (i < 0) return 'Eso ya no está';
    if (J.doblones < p) return 'Te faltan ' + textoDoblones(p - J.doblones);
    if (J.bolsa.length >= BOLSA_MAX) return 'Tu bolsa está llena';
    J.doblones -= p;
    lista.splice(i, 1);
    J.bolsa.push(it);
    Sonido.sonar('monedas');
    this.ofrecer(it);
    this.guardar();
    return null;
  },
  vender(it) {
    const J = this.J, i = J.bolsa.indexOf(it);
    if (i < 0) return;
    J.bolsa.splice(i, 1);
    J.doblones += this.precioVenta(it);
    if (this.oferta && this.oferta.item === it) this.oferta = null;
    Sonido.sonar('monedas');
    this.guardar();
  },
  // Mueve un objeto de la bolsa al baúl o al revés. Devuelve false si no cabe.
  moverBaul(it) {
    const J = this.J;
    let de = J.bolsa, a = J.baul, max = BAUL_MAX;
    if (J.baul.includes(it)) { de = J.baul; a = J.bolsa; max = BOLSA_MAX; }
    if (a.length >= max) { Sonido.sonar('vacio'); return false; }
    de.splice(de.indexOf(it), 1);
    a.push(it);
    if (this.oferta && this.oferta.item === it) this.oferta = null;
    Sonido.sonar('recoger');
    this.guardar();
    return true;
  },
  // Pociones de Remedios: devuelve cuántas ha comprado (0 si no puede).
  // Comprar pociones a Remedios: rojas (de vida) o, con luz, doradas.
  comprarPociones(n, luz = false) {
    const J = this.J, k = luz ? 'pocionesLuz' : 'pociones', precio = luz ? PRECIO_POCION_LUZ : PRECIO_POCION;
    n = Math.min(n, POCIONES_MAX - J[k], Math.floor(J.doblones / precio));
    if (n <= 0) return 0;
    J[k] += n;
    J.doblones -= n * precio;
    Sonido.sonar('pocion');
    this.guardar();
    return n;
  },
  // Los vecinos miran al personaje cuando se acerca; el herrero no para de martillear.
  actualizarVecinos(dt) {
    const J = this.J, Y = Mundo.mapa.yunque;
    for (const n of Mundo.npcs) {
      n.t += dt;
      if (n.id === 'herrero' || n.id === 'herreroRobledo') {
        const golpe = n.t % 1.3 > 1.12;
        if (golpe && !n.golpeado && Y && this.dist(J, n) < 10) {
          Sonido.sonar('yunque');
          this.rafaga(Y.x - 0.25, Y.y + 0.05, 6, ['#ffe07a', '#ffb84a', '#ffffff'],
            { aditivo: true, z: 10, vmin: 0.6, vmax: 2.2, vzmin: 20, vzmax: 55, g: 140, tmin: 0.2, tmax: 0.45 });
        }
        n.golpeado = golpe;
        n.marco = golpe ? 1 : 0;
      } else {
        n.marco = Math.floor(n.t * 1.3) % 2;
        if (this.dist(J, n) < 3.5) n.volteado = (J.x - J.y) < (n.x - n.y);
      }
    }
  },
  // Humo de las chimeneas: sube despacio y el viento lo lleva hacia el mar.
  humear(dt) {
    for (const h of Mundo.humos) {
      h.cd = (h.cd || 0) - dt;
      if (h.cd > 0) continue;
      h.cd = h.grande ? 0.14 : 0.3;
      const gris = h.grande ? ['#4a4652', '#5a5662', '#3e3a46'] : ['#6a6878', '#7a7888', '#5e5c6c'];
      this.particula(h.x + azarEntre(-0.08, 0.08), h.y + azarEntre(-0.08, 0.08), h.z, azarEntre(0.12, 0.3), azarEntre(-0.3, -0.12),
        azarEntre(6, 10), azarEntre(2.2, 3.4), gris[azarEntero(0, 2)], { tam: h.grande ? 3 : 2, g: -1.5 });
    }
  },
  // La salida que acerca a un mapa (los mapas van en fila: Calanieve, la Costa y las cuevas).
  haciaMapa(id) {
    if (!id || id === Mundo.id) return null;
    // el primer paso del camino más corto entre los mapas (van unidos como dice RUTA_MAPAS)
    const previo = { [Mundo.id]: null }, cola = [Mundo.id];
    while (cola.length && !(id in previo)) {
      const a = cola.shift();
      for (const b of RUTA_MAPAS[a] || []) if (!(b in previo)) { previo[b] = a; cola.push(b); }
    }
    if (!(id in previo)) return null;
    let paso = id;
    while (previo[paso] !== Mundo.id) paso = previo[paso];
    return Mundo.salidas.find(s => s.destino === paso) || null;
  },
  // Si el camino a un mapa está abierto: el del bosque se abre cuando cae el Capitán Ahogado.
  caminoAbierto(id) { return id !== 'bosque' || !!this.jefes.capitan; },
  // Si la baliza que despeja la Bruma de un mapa está encendida (o lo estaba al salir de él).
  balizaDespejada(id) {
    const m = Mapas.hechos[id];
    if (!m) return false;
    if (Mundo.id === id) return m.balizas.some(b => b.despeja && b.encendida);
    const r = this.registroBalizas[id];
    return !!r && m.balizas.some((b, i) => b.despeja && r[i]);
  },
  // Un jefe que vuelve a su sitio con toda su vida (si caes, o si te vas en mitad de la pelea).
  reiniciarUnJefe(e, m = Mundo.mapa) {
    if (e.tipo === 'bestia') this.reiniciarBestia(e, m);
    else this.reiniciarJefe(e, m);
  },
  // Adónde apunta la flecha de la misión que sigues en este mapa (un vecino, una salida, una baliza apagada...).
  objetivoMision() {
    const e = this.misionSeguida();
    if (e) return this.objetivoEncargo(e);
    const m = MISIONES[this.mision];
    if (!m) return null;
    const hacia = id => this.haciaMapa(id), donde = m.mapa || 'costa';
    if (m.tipo === 'hablar') return Mundo.npcs.find(n => n.id === m.dato) || hacia(m.mapa || 'calanieve');
    if (m.tipo === 'llegar') return Mundo.id === m.mapa || !m.mapa ? hacia(m.dato) : hacia(m.mapa);
    if (m.tipo === 'jefe') { const dj = m.mapa || 'cuevas'; return Mundo.id === dj ? this.objetivoJefe() : hacia(dj); }
    if (Mundo.id !== donde) return hacia(donde);
    if (m.tipo === 'baliza' || m.tipo === 'despejar') {
      const J = this.J;
      let mejor = null, md = Infinity;
      for (const b of Mundo.balizas) if (!b.encendida && (m.tipo === 'baliza' || b.despeja) && this.dist(J, b) < md) { md = this.dist(J, b); mejor = b; }
      return mejor;
    }
    if (m.tipo === 'matar' || m.tipo === 'elite' || m.tipo === 'unico') {
      // el más cercano de los que son de tu nivel (o menos); si no queda ninguno, el más cercano de todos
      const J = this.J;
      let mejor = null, md = Infinity;
      for (const facil of [true, false]) {
        for (const en of this.enemigos) {
          if (en.vida <= 0 || en.estado === 'muriendo' || en.jefe || en.invocado) continue;
          if ((m.tipo === 'matar' && en.tipo !== m.dato) || (m.tipo === 'elite' && (!en.elite || en.unico)) || (m.tipo === 'unico' && en.unico !== m.dato)) continue;
          if (facil && en.nivel > J.nivel + 1) continue;
          const d = this.dist(J, en);
          if (d < md) { md = d; mejor = en; }
        }
        if (mejor) break;
      }
      return mejor && mejor.estado === 'enterrado' ? mejor.nido : mejor;
    }
    return null;
  },

  // En las cuevas, la flecha va de sala en sala (por los pasillos) hasta la gruta del barco.
  objetivoJefe() {
    const ruta = Mundo.mapa.ruta, J = this.J;
    // ya en la gruta, con la pelea empezada, no hace falta flecha
    if (!ruta || !ruta.length || this.enemigos.some(e => e.jefe && e.estado !== 'esperando')) return null;
    let k = 0, md = Infinity;
    ruta.forEach((p, i) => { const d = this.dist(J, p); if (d < md) { md = d; k = i; } });
    // si ya está en el punto más cercano, apunta al siguiente
    if (k < ruta.length - 1 && (md < 3 || this.dist(J, ruta[k + 1]) < this.dist(ruta[k], ruta[k + 1]))) k++;
    return ruta[k];
  },

  // ---------------------------------------------------------------- atributos
  // Pone o quita puntos; la vida y la Luz actuales suben o bajan con su máximo.
  cambiarAtributo(id, n) {
    const J = this.J, v0 = J.s.vidaMax, l0 = J.s.luzMax;
    J.attr[id] += n; J.puntos -= n;
    this.recalcular();
    J.vida = Math.max(1, Math.min(J.s.vidaMax, J.vida + J.s.vidaMax - v0));
    J.luz = Math.max(0, Math.min(J.s.luzMax, J.luz + J.s.luzMax - l0));
  },
  puntosGastados() { const J = this.J; return ATRIBUTOS.reduce((s, a) => s + J.attr[a.id] - ATRIBUTO_INICIAL, 0); },
  // «Repartir solo»: sigue el reparto pensado para el arma que llevas. Devuelve cuántos puso en cada atributo.
  repartirSolo() {
    const J = this.J, patron = REPARTO[J.arma.fam] || REPARTO.espada, puestos = {};
    let k = this.puntosGastados();
    while (J.puntos > 0) {
      const id = patron[k++ % patron.length];
      this.cambiarAtributo(id, 1);
      puestos[id] = (puestos[id] || 0) + 1;
    }
    return puestos;
  },
  costeRecolocar() { return 10 * this.J.nivel; },
  // Devuelve todos los puntos gastados a cambio de doblones (en el juego, en el taller de la abuela).
  recolocar() {
    const J = this.J, coste = this.costeRecolocar(), gastados = this.puntosGastados();
    if (gastados <= 0 || J.doblones < coste) return false;
    J.doblones -= coste;
    for (const a of ATRIBUTOS) J.attr[a.id] = ATRIBUTO_INICIAL;
    J.puntos += gastados;
    this.recalcular();
    this.guardar();
    return true;
  },

  // ---------------------------------------------------------------- utilidades
  dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); },
  tactil() { return typeof UI !== 'undefined' && UI.tactil; },
  // Consejo que solo se muestra la primera vez que hace falta.
  consejo(clave, tactil, teclado, dur = 4.5) {
    if (!this.ayuda || !this.ayuda[clave]) return;
    this.ayuda[clave] = false;
    this.aviso(this.tactil() ? tactil : teclado, '#ffd75e', dur);
  },
  despierto(e) { return DESPIERTOS.has(e.estado); },
  objetivoCercano(rango, preferido) {
    const J = this.J;
    if (preferido && this.despierto(preferido) && preferido.vida > 0 && this.dist(J, preferido) <= rango * 1.25) return preferido;
    let mejor = null, mejorP = Infinity;
    for (const e of this.enemigos) {
      if (!this.despierto(e) || e.vida <= 0) continue;
      const dx = e.x - J.x, dy = e.y - J.y, d = Math.hypot(dx, dy);
      if (d > rango) continue;
      const frente = d > 0 ? (dx * J.dir[0] + dy * J.dir[1]) / d : 1;
      const p = d - 0.6 * frente;
      if (p < mejorP) { mejorP = p; mejor = e; }
    }
    return mejor;
  },
  aviso(texto, color = '#f2ece0', dur = 2.6, espera = 0) {
    this.avisos.push({ texto, color, t: dur, dur, espera });
    if (this.avisos.length > 4) this.avisos.shift();
  },
  anunciar(texto, sub, color, dur = 2.2) { this.cartel = { texto, sub, color, t: dur, dur }; },
  // Número flotante; si cae encima de otro reciente, sube un poco para que se lean los dos.
  numero(x, y, texto, color, grande = false, z = 22) {
    const dx = azarEntre(-11, 11), u = (x - y) * 16 + dx, v = (x + y) * 8;
    let zz = z + azarEntre(0, 4);
    for (let pase = 0; pase < 2; pase++) {
      for (const n of this.numeros) {
        if (n.t > 0.35) continue;
        const nu = (n.x - n.y) * 16 + n.dx, nv = (n.x + n.y) * 8 - n.z;
        if (Math.abs(nu - u) < 22 && Math.abs(nv - (v - zz)) < 9) zz = v - nv + 10;
      }
    }
    this.numeros.push({ x, y, z: zz, texto: String(texto), color, grande, t: 0, dx });
  },
  particula(x, y, z, vx, vy, vz, vida, color, o = {}) {
    if (this.particulas.length > 500) return;
    this.particulas.push({ x, y, z, vx, vy, vz, t: 0, vida, color, tam: o.tam || 1, g: o.g || 0, aditivo: !!o.aditivo });
  },
  rafaga(x, y, n, color, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = azarEntre(o.vmin || 1, o.vmax || 3);
      this.particula(x, y, o.z || 8, Math.cos(a) * v, Math.sin(a) * v, azarEntre(o.vzmin || 20, o.vzmax || 60),
        azarEntre(o.tmin || 0.3, o.tmax || 0.6), Array.isArray(color) ? color[i % color.length] : color, o);
    }
  },

  // ---------------------------------------------------------------- enemigos y nidos
  // Niveles de cada zona de la Costa; los nidos de las cuevas traen el suyo (nivel: [mínimo, máximo]).
  nivelZona(z) { return [azarEntero(1, 2), azarEntero(3, 4), azarEntero(5, 6)][z] || 6; },
  poblarNido(n) {
    const tipo = n.tipo || 'cangrejo';
    let cantidad = n.cantidad ? azarEntero(n.cantidad[0], n.cantidad[1]) : [azarEntero(2, 3), azarEntero(3, 5), azarEntero(3, 5)][n.zona] || 3;
    if (tipo !== 'cangrejo' && !n.cantidad) cantidad = Math.max(2, cantidad - 1);
    const conElite = Math.random() < n.elite;
    // los ahogados esperan bajo el agua; los demás, en tierra
    const sirve = tipo === 'ahogado' ? (c => c === 1) : (c => c >= 2);
    for (let i = 0; i < cantidad; i++) {
      let x = n.x, y = n.y;
      for (let k = 0; k < 16; k++) {
        const a = Math.random() * 6.283, r = 0.6 + Math.random() * 1.6, cx = n.x + Math.cos(a) * r, cy = n.y + Math.sin(a) * r;
        if (Mundo.libre(cx, cy, 0.35) && sirve(Mundo.terreno(cx, cy))) { x = cx; y = cy; break; }
      }
      const e = this.crearEnemigo(tipo, n, x, y, conElite && i === 0);
      // en cada grupo de bandidos, el último lleva ballesta
      if (tipo === 'bandido' && cantidad >= 2 && i === cantidad - 1) e.arco = true;
      this.enemigos.push(e);
      n.vivos++;
    }
    n.espera = 0;
    n.olido = false;
  },
  crearEnemigo(tipo, nido, x, y, elite) {
    const T = TIPOS_ENEMIGO[tipo], nivel = nido.nivel ? azarEntero(nido.nivel[0], nido.nivel[1]) : this.nivelZona(nido.zona);
    const e = {
      tipo, nido, x, y, hx: x, hy: y, r: T.r, nivel, elite, mods: [], nombre: '', peso: 1,
      vidaMax: BAL.vidaEnemigo(nivel) * T.vida, dano: BAL.golpeEnemigo(nivel) * T.dano, estado: 'enterrado', t: Math.random() * 3,
      vx: 0, vy: 0, flash: 0, cdAtaque: 0, cdCuchillo: 0, escudo: 0, tEscudo: 2, inmune: 0, angulo: Math.random() * 6.283, retraso: 0,
      yaHuyo: false, ladoX: Math.random() < 0.5 ? 1 : -1, aturdidoDur: 0, parpadeo: Math.random() * 4, paso: 0, anda: false,
      giro: Math.random() < 0.5 ? 1 : -1, cuchillo: false,
    };
    if (elite) this.hacerElite(e);
    e.vidaMax = Math.round(e.vidaMax);
    e.vida = e.vidaMax;
    return e;
  },
  // Un enemigo pasa a ser élite: más vida, más golpe, un nombre y uno o dos poderes.
  hacerElite(e) {
    const T = TIPOS_ENEMIGO[e.tipo];
    e.elite = true;
    e.vidaMax = Math.round(e.vidaMax * BAL.elite.vida);
    e.vida = e.vidaMax;
    e.dano *= BAL.elite.dano;
    e.r = T.rElite;
    e.peso = 0.4;
    const nombres = ELITES[e.tipo] || ELITES.cangrejo;
    e.nombre = nombres[azarEntero(0, nombres.length - 1)];
    const mods = Object.keys(MODS_ELITE).sort(() => Math.random() - 0.5);
    e.mods = mods.slice(0, e.nido.zona >= 2 ? 2 : 1);
  },
  // Si una misión (o un encargo) pide élites y en la Costa no queda ninguno, uno de los nidos dormidos de la zona media
  // o de la Bruma, lejos de ti, tendrá su élite (y la flecha lo señala): así nadie se queda dando vueltas sin pista.
  asegurarElite() {
    if (Mundo.id !== 'costa' && Mundo.id !== 'bosque') return;
    const m = MISIONES[this.mision];
    const pide = (m && m.tipo === 'elite') || this.encargos.some(x => !x.hecho && ENCARGOS[x.id] && ENCARGOS[x.id].tipo === 'elite');
    if (!pide || this.enemigos.some(e => e.elite && !e.unico && e.vida > 0 && e.estado !== 'muriendo')) return;
    const J = this.J;
    const candidatos = this.enemigos.filter(e => !e.unico && !e.elite && e.estado === 'enterrado' && e.nido.zona >= 1 && this.dist(J, e) > 12);
    if (!candidatos.length) return;
    const e = candidatos.reduce((a, c) => (this.dist(J, c) < this.dist(J, a) ? c : a));
    this.hacerElite(e);
  },
  despertarNido(n) {
    this.consejo('ataque', 'Mantén pulsada la espada para atacar', 'Mantén pulsada J o la barra espaciadora para atacar');
    for (const e of this.enemigos) {
      if (e.nido === n && e.estado === 'enterrado') { e.estado = 'despertando'; e.retraso = azarEntre(0, 0.45); e.t = 0; }
    }
  },
  // Al salir del escondite: de la arena (cangrejo), del agua (ahogado) o se pone en pie (contrabandista).
  emerger(e) {
    if (TIPOS_ENEMIGO[e.tipo].bosque) { this.emergerBosque(e); return; }
    if (e.tipo === 'ahogado') {
      Sonido.sonar('chapoteo', e.x, e.y);
      this.rafaga(e.x, e.y, 12, ['#a9d4e2', '#e8f6fa', '#2f6d8c'], { vmin: 0.5, vmax: 2.2, vzmin: 40, vzmax: 90, g: 220, z: 2, tmin: 0.35, tmax: 0.65 });
    } else if (e.tipo === 'contrabandista') {
      Sonido.sonar('levantarse', e.x, e.y);
      this.rafaga(e.x, e.y, 8, ['#7a3fb0', '#c060f0', '#ffb0f4'], { aditivo: true, vmin: 0.3, vmax: 1, vzmin: 10, vzmax: 30, z: 10, tmin: 0.4, tmax: 0.8 });
    } else {
      Sonido.sonar('emerger', e.x, e.y);
      const c = Mundo.mapa.colorPolvo || ['#d3ba86', '#bba06e', '#e2cf9f'];
      this.rafaga(e.x, e.y, 9, c, { vmin: 0.5, vmax: 2, vzmin: 30, vzmax: 70, g: 200, z: 2, tmin: 0.3, tmax: 0.55 });
    }
  },
  enBruma(x, y) { return Mundo.intensidadBruma((x - y) * 16) > 0.5; },

  actualizarEnemigo(e, dt) {
    const J = this.J;
    e.t += dt; e.flash -= dt; e.cdAtaque -= dt; e.cdCuchillo -= dt; e.parpadeo -= dt; e.inmune -= dt;
    if (e.parpadeo < -0.15) e.parpadeo = azarEntre(2, 5);
    // atrapado en un cepo: no se mueve (ni lo mueven los golpes), aunque puede seguir atacando
    if (e.raiz > 0) { e.raiz -= dt; e.vx = e.vy = 0; }
    if (e.vx || e.vy) {
      Mundo.mover(e, e.vx * dt, e.vy * dt, e.r);
      const k = Math.pow(0.004, dt);
      e.vx *= k; e.vy *= k;
      if (Math.abs(e.vx) + Math.abs(e.vy) < 0.05) e.vx = e.vy = 0;
    }
    const dx = J.x - e.x, dy = J.y - e.y, d = Math.hypot(dx, dy) || 0.001;
    const vivo = J.estado !== 'muerto' && !(J.invisible > 0);
    const rapido = e.mods.includes('rapido') ? 1.35 : 1;
    if (e.mods.includes('escudo') && this.despierto(e)) {
      e.tEscudo -= dt;
      if (e.tEscudo <= 0) { e.escudo = 2.5; e.tEscudo = 7.5; Sonido.sonar('escudo'); }
    }
    e.escudo -= dt;
    e.anda = false;
    // camina hacia un punto; devuelve false si algo le corta el paso
    const andar = (tx, ty, vel) => {
      const ax = tx - e.x, ay = ty - e.y, L = Math.hypot(ax, ay);
      if (L < 0.02) return true;
      if (e.raiz > 0) { if (Math.abs(ax - ay) > 0.05) e.ladoX = ax - ay > 0 ? 1 : -1; return false; }
      const paso = Math.min(L, vel * dt), x0 = e.x, y0 = e.y;
      Mundo.mover(e, ax / L * paso, ay / L * paso, e.r);
      const hecho = Math.hypot(e.x - x0, e.y - y0);
      e.paso += hecho;
      e.anda = hecho > 0.001;
      const su = ax - ay;
      if (Math.abs(su) > 0.05) e.ladoX = su > 0 ? 1 : -1;
      return hecho > paso * 0.3;
    };
    if (e.tipo === 'capitan') { this.actualizarCapitan(e, dt, dx, dy, d, andar); return; }
    if (e.tipo === 'bestia') { this.actualizarBestia(e, dt, dx, dy, d, andar); return; }
    const mirar = () => { if (Math.abs(dx - dy) > 0.05) e.ladoX = dx - dy > 0 ? 1 : -1; };
    const lejos = () => {
      if (vivo && d <= 15 && Math.hypot(e.x - e.hx, e.y - e.hy) <= 20) return false;
      e.estado = 'volviendo'; e.t = 0;
      return true;
    };
    // el golpe acierta si sigues a su alcance (dentro de la Bruma pega un 30 % más)
    const golpe = (alcance, mult) => vivo && d <= alcance && this.herirJugador(e.dano * mult * (this.enBruma(e.x, e.y) ? 1.3 : 1), e.nivel);
    // los del bosque llevan su propio hilo (bosque.js); lo que no hacen ellos (huir, volver, aturdirse...), lo de siempre
    if (TIPOS_ENEMIGO[e.tipo].bosque && this.actualizarBosque(e, dt, { andar, golpe, lejos, mirar, vivo, d, dx, dy, rapido })) return;
    switch (e.estado) {
      case 'enterrado':
        if (vivo && d < (e.unico ? 2.6 : e.tipo === 'contrabandista' ? 5.4 : 4.6)) this.despertarNido(e.nido);
        break;
      case 'despertando':
        e.retraso -= dt;
        if (e.retraso <= 0) { e.estado = 'emergiendo'; e.t = 0; this.emerger(e); }
        break;
      case 'emergiendo':
        if (e.t > (e.unico ? 1.1 : { ahogado: 0.8, contrabandista: 0.35 }[e.tipo] || 0.5)) {
          e.estado = 'persiguiendo'; e.t = 0;
          if (e.unico && !e.rugio) { e.rugio = true; this.temblor = Math.max(this.temblor, 5); Sonido.sonar('rugido', e.x, e.y); }
        }
        break;
      case 'persiguiendo':
        if (lejos()) break;
        if (e.tipo === 'ahogado') {
          // lento y duro: se arrastra hasta ti y te agarra
          if (d <= 1.05 + J.r && e.cdAtaque <= 0) { e.estado = 'preparando'; e.t = 0; Sonido.sonar('gemido'); break; }
          if (d > 0.8) andar(J.x, J.y, 1.75 * rapido);
        } else if (e.tipo === 'contrabandista') {
          // guarda las distancias y lanza botellas; si lo acorralas, saca el cuchillo
          if (d < 1.3 + J.r && e.cdCuchillo <= 0) { e.estado = 'preparando'; e.t = 0; e.cuchillo = true; break; }
          if (e.cdAtaque <= 0 && d > 2.2 && d < 8) { e.estado = 'apuntando'; e.t = 0; mirar(); break; }
          if (d > 6) andar(J.x, J.y, 2.7 * rapido);
          else if (d < 3.4) {
            // se aparta; si una pared se lo impide, se escabulle de lado
            if (!andar(e.x - dx / d * 2, e.y - dy / d * 2, 2.5 * rapido) && !andar(e.x - dy / d * e.giro * 2, e.y + dx / d * e.giro * 2, 2.5 * rapido)) e.giro = -e.giro;
          } else {
            if (!andar(e.x - dy / d * e.giro * 2, e.y + dx / d * e.giro * 2, 1.3 * rapido)) e.giro = -e.giro;
            if (Math.random() < dt * 0.3) e.giro = -e.giro;
          }
          mirar();
        } else if (e.unico) {
          // Pinzas de Hierro: lento, va derecho a por ti y pellizca desde lejos
          if (d <= 1.75 + J.r && e.cdAtaque <= 0) { e.estado = 'preparando'; e.t = 0; Sonido.sonar('alzar', e.x, e.y); break; }
          if (d > 1.2) andar(J.x, J.y, 1.9 * rapido);
        } else {
          if (!e.elite && e.vida < e.vidaMax * 0.25 && !e.yaHuyo) { e.estado = 'huyendo'; e.t = 0; e.yaHuyo = true; break; }
          let tx = J.x, ty = J.y;
          if (d < 2.4) { tx = J.x - Math.cos(e.angulo) * 0.95; ty = J.y - Math.sin(e.angulo) * 0.95; }
          const cerca = d < 3;
          const vel = (cerca ? ((e.t % 0.55) < 0.32 ? 5.2 : 0.7) : 3.1) * rapido;
          if (d <= 1.0 + J.r && e.cdAtaque <= 0) { e.estado = 'preparando'; e.t = 0; break; }
          if (d > 0.85) andar(tx, ty, vel);
        }
        break;
      case 'preparando': {
        mirar();
        const espera = e.unico ? 0.8 : e.tipo === 'ahogado' ? 0.62 : e.tipo === 'contrabandista' ? 0.35 : 0.45;
        if (e.t >= espera / (rapido > 1 ? 1.5 : 1)) {
          e.estado = 'atacando'; e.t = 0;
          if (e.tipo === 'ahogado') {
            Sonido.sonar('agarre');
            if (golpe(1.55, 1)) { J.lento = 1.6; this.numero(J.x, J.y, '¡Lento!', '#7ec8e8', false, 40); }
          } else if (e.tipo === 'contrabandista') {
            Sonido.sonar('cuchillo');
            golpe(1.5, 0.8);
            e.cdCuchillo = 1.5;
          } else if (e.unico) {
            // el tenazazo: golpea todo el círculo marcado en el suelo y te aparta
            Sonido.sonar('choque', e.x, e.y);
            this.temblor = Math.max(this.temblor, 4);
            if (golpe(2.25 + J.r, 1)) this.empujarJugador(dx / d, dy / d, 1.4);
          } else {
            Sonido.sonar('pinza');
            golpe(1.45, 1);
          }
          Mundo.mover(e, dx / d * 0.15, dy / d * 0.15, e.r);
        }
        break;
      }
      case 'apuntando':
        mirar();
        if (e.t >= (rapido > 1 ? 0.38 : 0.55)) {
          e.estado = 'atacando'; e.t = 0; e.cuchillo = false;
          this.lanzarBotella(e);
          e.cdAtaque = (rapido > 1 ? 1.6 : 2.4) + Math.random() * 0.6;
        }
        break;
      case 'atacando':
        if (e.t >= (e.unico ? 0.6 : { ahogado: 0.45, contrabandista: 0.3 }[e.tipo] || 0.35)) {
          e.estado = 'persiguiendo'; e.t = 0; e.cuchillo = false;
          if (e.tipo === 'ahogado') e.cdAtaque = rapido > 1 ? 0.7 : 1.2;
          else if (e.unico) e.cdAtaque = 1.4;
          else if (e.tipo === 'cangrejo') e.cdAtaque = rapido > 1 ? 0.4 : 0.8;
        }
        break;
      case 'huyendo':
        andar(e.x - dx / d * 3, e.y - dy / d * 3, 3.8);
        if (e.t > 2.4) { e.estado = 'persiguiendo'; e.t = 0; }
        break;
      case 'aturdido':
        // cegado por el Destello: da tumbos sin rumbo
        if (e.ciego) {
          if (!andar(e.x + Math.cos(e.vagar) * 2, e.y + Math.sin(e.vagar) * 2, 1.2) || Math.random() < dt * 1.5) e.vagar = Math.random() * 6.283;
        }
        if (e.t >= e.aturdidoDur) { e.estado = 'persiguiendo'; e.t = 0; e.ciego = false; }
        break;
      case 'volviendo':
        andar(e.hx, e.hy, e.tipo === 'ahogado' ? 2.4 : 3.4);
        if (vivo && d < 3.5 && e.t > 1) { e.estado = 'persiguiendo'; e.t = 0; break; }
        // al volver a su sitio se cura si has caído o te has ido lejos (un monstruo único, solo una cuarta parte: si caes,
        // la próxima vez lo tienes más cerca); si solo te ha perdido de vista (invisible, a su lado), no se cura
        if (Math.hypot(e.x - e.hx, e.y - e.hy) < 0.3) {
          if (J.estado === 'muerto' || d > 9) e.vida = e.unico ? Math.min(e.vidaMax, e.vida + e.vidaMax * 0.25) : e.vidaMax;
          e.estado = 'enterrado'; e.yaHuyo = false; e.t = 0;
        }
        break;
      case 'muriendo':
        // los poseídos se quedan un momento aturdidos y luego huyen a casa, lejos de ti
        if (e.liberado) {
          if (e.t > 0.7) andar(e.x - dx / d * 3, e.y - dy / d * 3, 3.6);
          if (e.t > 2.6) e.borrar = true;
        } else if (e.t > 0.75) e.borrar = true;
        break;
    }
  },
  // El contrabandista lanza una botella de Bruma adonde estás (un poco por delante si corres); en el suelo se ve dónde caerá.
  lanzarBotella(e) {
    const J = this.J, adelanto = J.moviendo ? 0.6 : 0;
    this.proyectiles.push({ tipo: 'botella', x0: e.x, y0: e.y, x: e.x, y: e.y, z: 18, tx: J.x + J.dir[0] * adelanto, ty: J.y + J.dir[1] * adelanto,
      t: 0, dur: 0.75, dano: e.dano * (this.enBruma(e.x, e.y) ? 1.3 : 1), nivel: e.nivel, elite: e.elite });
    Sonido.sonar('lanzar', e.x, e.y);
  },
  // Red de seguridad: si el personaje queda con los pies donde no se pisa (contra el borde del mapa, o con algo encima),
  // se le pone en el sitio libre más cercano, para que nunca se quede atrapado. Se apunta por si hace falta mirarlo.
  desatascar() {
    const J = this.J;
    if (J.estado === 'muerto' || this.viaje || (Mundo.terreno(J.x, J.y) && Mundo.libre(J.x, J.y, J.r * 0.5))) return;
    for (let k = 1; k < 500; k++) {
      const a = k * 2.4, d = 0.12 * Math.sqrt(k), x = J.x + Math.cos(a) * d, y = J.y + Math.sin(a) * d;
      if (!Mundo.libre(x, y, J.r)) continue;
      this.desatascos = (this.desatascos || []).slice(-9);
      this.desatascos.push({ mapa: Mundo.id, desde: [+J.x.toFixed(2), +J.y.toFixed(2)], a: [+x.toFixed(2), +y.toFixed(2)], terreno: Mundo.terreno(J.x, J.y),
        estado: J.estado, t: Math.round(this.tiempo) });
      J.x = x; J.y = y;
      return;
    }
  },
  separar() {
    const E = this.enemigos, J = this.J;
    for (let i = 0; i < E.length; i++) {
      const a = E[i];
      if (!this.despierto(a) || a.estado === 'enganchado') continue;
      for (let j = i + 1; j < E.length; j++) {
        const b = E[j];
        if (!this.despierto(b) || b.estado === 'enganchado') continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
        if (d < m && d > 0.0001) {
          const p = (m - d) / 2;
          Mundo.mover(a, -dx / d * p, -dy / d * p, a.r);
          Mundo.mover(b, dx / d * p, dy / d * p, b.r);
        }
      }
      if (J.estado !== 'esquivando') {
        const dx = a.x - J.x, dy = a.y - J.y, d = Math.hypot(dx, dy), m = a.r + J.r;
        if (d < m && d > 0.0001) Mundo.mover(a, dx / d * (m - d), dy / d * (m - d), a.r);
      }
    }
  },

  // ---------------------------------------------------------------- daño
  danar(e, mult, o = {}) {
    const J = this.J;
    if (e.vida <= 0 || !this.despierto(e)) return false;
    if (e.escudo > 0 || e.inmune > 0) {
      this.numero(e.x, e.y, 'INMUNE', '#c080ff');
      this.rafaga(e.x, e.y, 3, '#c080ff', { aditivo: true, tmin: 0.15, tmax: 0.3, z: 10 });
      return false;
    }
    // el golpe normal es de la mano que ataca; las habilidades usan la media de las dos armas
    const g = o.habilidad ? J.s : J.s.golpes[J.manoGolpe] || J.s.golpes[0];
    const crit = Math.random() < g.crit;
    let dano = g.danoBase * mult * azarEntre(0.9, 1.1) * J.s.bruma * (o.luz ? J.s.luzDano : 1);
    if (crit) dano *= J.s.critMult;
    dano = Math.max(1, Math.round(dano));
    e.vida -= dano;
    if (J.s.robo > 0 && J.vida > 0) J.vida = Math.min(J.s.vidaMax, J.vida + dano * J.s.robo);
    e.flash = 0.1;
    this.numero(e.x, e.y, dano, o.suave ? (crit ? '#ffb070' : '#ffc890') : crit ? '#ff9a3a' : '#f2ece0', crit && !o.suave);
    // los golpes suaves (el fuego de las bengalas) no suenan ni paran el juego: serían demasiados
    if (!o.suave) {
      Sonido.sonar(crit ? 'critico' : 'golpe');
      this.rafaga(e.x, e.y, crit ? 7 : 4, crit ? ['#ffe07a', '#ff9a3a', '#ffffff'] : ['#ffffff', '#ffe9a0'],
        { aditivo: true, vmin: 2, vmax: 5, vzmin: 10, vzmax: 50, tmin: 0.1, tmax: 0.25, z: 10 });
      if (crit) { this.pausaGolpe = 0.05; this.temblor = Math.max(this.temblor, 2); }
    }
    // el Colmillo de la Bestia: cada crítico te cura
    if (crit && J.arma && J.arma.leg === 'colmillo' && J.vida > 0 && J.vida < J.s.vidaMax) {
      const cura = Math.max(1, Math.round(J.s.vidaMax * 0.04));
      J.vida = Math.min(J.s.vidaMax, J.vida + cura);
      this.numero(J.x, J.y, '+' + cura, '#7aff8a', false, 30);
    }
    if (o.empuje && e.estado !== 'enganchado') {
      const dx = e.x - (o.ox ?? J.x), dy = e.y - (o.oy ?? J.y), d = Math.hypot(dx, dy) || 1;
      e.vx += dx / d * o.empuje * e.peso; e.vy += dy / d * o.empuje * e.peso;
    }
    if ((e.estado === 'preparando' || e.estado === 'apuntando') && !e.elite && !e.jefe && o.interrumpe) {
      e.estado = 'persiguiendo'; e.t = 0; e.cdAtaque = Math.max(e.cdAtaque, 0.3); e.cuchillo = false;
    }
    J.sinCombate = 0;
    if (e.vida <= 0) this.matar(e);
    return true;
  },
  matar(e) {
    const J = this.J;
    if (e.tipo === 'capitan') { this.caerCapitan(e); return; }
    if (e.tipo === 'bestia') { this.caerBestia(e); return; }
    e.vida = 0; e.estado = 'muriendo'; e.t = 0; e.vx *= 0.3; e.vy *= 0.3;
    e.nido.vivos--;
    Sonido.sonar('muerte', e.x, e.y);
    // sin sangre: se deshace en jirones de bruma que suben; a los poseídos, la Bruma se les sale del cuerpo
    e.liberado = (e.tipo === 'contrabandista' || e.tipo === 'bandido') && !e.unico;
    this.rafaga(e.x, e.y, e.elite ? 16 : 9, ['#c0a0e0', '#8a62b0', '#e4d4f6'], { vmin: 0.15, vmax: 0.7, vzmin: 4, vzmax: 14, g: -16, tmin: 0.8, tmax: 1.4, z: e.tipo === 'cangrejo' || e.tipo === 'arana' || e.tipo === 'lobo' ? 6 : 12, tam: 2 });
    if (e.liberado) this.rafaga(e.x, e.y, 10, ['#7a3fb0', '#c060f0', '#ffb0f4'], { aditivo: true, vmin: 0.1, vmax: 0.5, vzmin: 20, vzmax: 40, g: -10, tmin: 0.8, tmax: 1.3, z: 18 });
    let xp = BAL.xpEnemigo(e.nivel) * TIPOS_ENEMIGO[e.tipo].xp * (e.unico ? UNICOS[e.unico].xp : e.elite ? BAL.elite.xp : 1);
    if (J.nivel - e.nivel >= 5) xp *= 0.1;
    this.ganarXP(xp);
    const clave = e.tipo + 's';
    this.contador[clave] = (this.contador[clave] || 0) + 1;
    if (this.contador.cangrejos + (this.contador.ahogados || 0) + (this.contador.contrabandistas || 0) === 2) {
      this.consejo('habilidades', 'Los botones de colores son habilidades: gastan Luz', 'Las teclas 1, 2, 3 y 4 son habilidades: gastan Luz', 5);
      this.consejoPuntosHab(5.5);
    }
    this.progresoMision('matar', e.tipo);
    this.progresoEncargo('matarEn', Mundo.id);
    if (e.tipo === 'cangrejo') Logros.contar('cangrejos');
    if (e.tipo === 'lobo') Logros.contar('lobos');
    if (e.elite) {
      this.contador.elites++;
      Logros.lograr('elite');
      this.progresoMision('elite', Mundo.id);
      if (e.mods.includes('explosivo')) this.efectos.push({ tipo: 'explosion', x: e.x, y: e.y, t: 0, dur: 1.0, dano: e.dano, nivel: e.nivel });
    }
    if (e.unico) {
      this.muerteUnico[e.unico] = this.tiempo;
      const primera = !this.jefes[e.unico];
      this.jefes[e.unico] = true;
      this.soltarUnico(e, primera);
      this.anunciar(e.nombre + ' cae', primera ? UNICOS[e.unico].cae : 'Volverá dentro de un rato', '#e8b8ff', 2.6);
      this.progresoMision('unico', e.unico);
      // tras Doña Ochopatas, Bartolo llega corriendo... tarde, como siempre
      if (e.unico === 'ochopatas') Logros.lograr('ochopatas');
      if (e.unico === 'ochopatas' && primera) this.pendiente = { escena: 'bartolo', en: this.tiempo + 3 };
      return;
    }
    // los ahogados que llama el Capitán no sueltan nada (si no, se podría sacar botín sin fin)
    if (!e.invocado) this.soltarBotin(e);
  },
  herirJugador(dano, nivel) {
    const J = this.J;
    if (J.invul > 0 || J.estado === 'muerto') return false;
    let d = Math.max(1, Math.round(dano * (1 - BAL.reduccion(J.s.defensa, nivel))));
    J.sinCombate = 0;
    if (J.escudo > 0) {
      const a = Math.min(J.escudo, d);
      J.escudo -= a; d -= a;
      this.numero(J.x, J.y, a, '#ffe07a', false, 30);
      this.rafaga(J.x, J.y, 5, ['#ffe07a', '#fff6d2'], { aditivo: true, vmin: 1, vmax: 3, vzmin: 10, vzmax: 40, tmin: 0.2, tmax: 0.4, z: 14 });
      if (J.escudo <= 0) this.romperEscudo(); else Sonido.sonar('absorber');
      if (d <= 0) return false;
    }
    J.vida -= d;
    J.flash = 0.2;
    this.numero(J.x, J.y, d, '#ff5a5a', false, 30);
    Sonido.sonar('herido');
    // el Anillo del Náufrago: con poca vida, una burbuja de agua te protege (una vez cada 30 segundos)
    if (J.vida > 0 && J.vida < J.s.vidaMax * 0.3 && J.cdBurbuja <= 0 && this.llevaLegendario('naufrago')) this.burbujaNaufrago();
    this.temblor = Math.max(this.temblor, 2.5);
    // un golpe fuerte (más de una sexta parte de tu vida) se nota en la mano
    if (d >= J.s.vidaMax / 6) Opciones.vibrar(35);
    if (J.vida <= 0) this.morir();
    else if (J.vida < J.s.vidaMax * 0.35 && J.pociones > 0) this.consejo('pocion', 'Te queda poca vida: toca la poción roja de la izquierda', 'Te queda poca vida: pulsa Q para beber una poción');
    return true;
  },

  llevaLegendario(id) { const E = this.J.equipo; return HUECOS.some(h => E[h] && E[h].leg === id); },
  burbujaNaufrago() {
    const J = this.J;
    J.burbuja = 3; J.cdBurbuja = 30;
    J.invul = Math.max(J.invul, 3);
    Sonido.sonar('burbuja');
    this.numero(J.x, J.y, '¡Burbuja!', '#8ad8f8', false, 40);
    this.rafaga(J.x, J.y, 18, ['#a9d4e2', '#e8f6fa', '#4a9ac8'], { vmin: 1, vmax: 3, vzmin: 20, vzmax: 70, tmin: 0.4, tmax: 0.8, z: 14, g: 120 });
  },

  romperEscudo() {
    const J = this.J;
    J.escudo = 0; J.tEscudo = 0;
    Sonido.sonar('escudoRoto');
    this.rafaga(J.x, J.y, 16, ['#ffe07a', '#fff6d2', '#ffb84a'], { aditivo: true, vmin: 1.5, vmax: 4, vzmin: 10, vzmax: 60, tmin: 0.3, tmax: 0.6, z: 14 });
  },

  // ---------------------------------------------------------------- el personaje
  actualizarJugador(dt, ord) {
    const J = this.J, s = J.s;
    J.cdAtaque -= dt; J.cdEsquiva -= dt; J.cdPocion -= dt; J.cdPocionLuz -= dt; J.invul -= dt; J.flash -= dt; J.lento -= dt;
    for (const k in J.cdHab) J.cdHab[k] -= dt;
    for (const k in J.cdHab) if (J.cdHab[k] <= 0) delete J.cdHab[k];
    if (J.tEscudo > 0 && (J.tEscudo -= dt) <= 0) J.escudo = 0;
    J.cdBurbuja -= dt; J.burbuja -= dt;
    if (J.invisible > 0 && (J.invisible -= dt) <= 0) J.invisible = 0;
    J.t += dt;
    if (J.estado === 'muerto') {
      if (J.t > 2.8) this.reaparecer();
      return;
    }
    const seguro = Mundo.seguro;
    J.luz = Math.min(s.luzMax, J.luz + (seguro ? s.luzMax * 0.25 : 3.5) * dt);
    J.sinCombate += dt;
    // en el pueblo te recuperas enseguida; fuera, poco a poco si no luchas
    if (seguro) J.vida = Math.min(s.vidaMax, J.vida + s.vidaMax * 0.25 * dt);
    else if (J.sinCombate > 4) J.vida = Math.min(s.vidaMax, J.vida + s.vidaMax * 0.04 * dt);
    if (s.regen) J.vida = Math.min(s.vidaMax, J.vida + s.regen * dt);

    this.accion = this.buscarAccion();
    if (this.accion && this.accion.tipo === 'hablar') this.consejo('hablar', 'Toca el botón grande para hablar', 'Pulsa E (o J) para hablar', 4);
    if (ord.accion && this.interactuar()) return;
    if (!seguro) {
      if (ord.pocion) this.beberPocion();
      if (ord.pocionLuz) this.beberPocionLuz();
      if (ord.esquivar) this.esquivar(ord.mover);
      for (let i = 0; i < HUECOS_BARRA; i++) if (ord.habilidad[i]) this.lanzar(i, ord.apunte && ord.apunte[i]);
    }

    let mx = ord.mover[0], my = ord.mover[1], factor = 1;
    const usaJoystick = Math.hypot(mx, my) > 0.1;
    const fam = FAMILIAS[J.arma.fam];

    switch (J.estado) {
      case 'esquivando': {
        Mundo.mover(J, J.esqDir[0] * 14 * dt, J.esqDir[1] * 14 * dt, J.r);
        if (Math.floor(J.t / 0.04) !== Math.floor((J.t - dt) / 0.04)) this.estelas.push({ x: J.x, y: J.y, t: 0.25, vista: J.vista, volteado: J.volteado });
        if (J.t >= 0.24) { J.estado = 'normal'; J.t = 0; }
        mx = my = 0;
        break;
      }
      case 'embistiendo':
        this.seguirEmbestida(dt);
        mx = my = 0;
        break;
      case 'golpeando':
        if (!J.golpeHecho && J.t >= J.impacto) { J.golpeHecho = true; this.resolverGolpe(); }
        if (J.t >= J.durGolpe) { J.estado = 'normal'; J.t = 0; }
        factor = 0.25;
        break;
      case 'remolino':
        if (J.impactos === 0 && J.t >= 0.08) { J.impactos = 1; this.golpeRemolino(); }
        if (J.impactos === 1 && J.t >= 0.28) { J.impactos = 2; this.golpeRemolino(); }
        if (J.t >= 0.45) { J.estado = 'normal'; J.t = 0; }
        factor = 0.65;
        break;
      case 'lanzando':
        if (J.t >= 0.25) { J.estado = 'normal'; J.t = 0; }
        factor = 0;
        break;
    }

    // atacar: apunta solo al enemigo más cercano y, si está lejos, se acerca a él. Con el ataque automático (opciones)
    // se ataca sin pulsar en cuanto hay un enemigo despierto cerca.
    J.acercando = false;
    let atacar = ord.atacar;
    if (!atacar && !seguro && Opciones.de('autoataque') && J.estado === 'normal' && this.objetivoCercano(fam.distancia ? 7.5 : fam.alcance + 1.6, J.objetivo)) atacar = true;
    if (atacar && J.estado === 'normal' && !seguro) {
      const obj = this.objetivoCercano(fam.distancia ? 8.5 : 4.5, J.objetivo);
      J.objetivo = obj;
      const alcance = obj ? fam.alcance + obj.r + 0.05 : 0;
      if (obj && !fam.distancia && this.dist(J, obj) > alcance) {
        if (!usaJoystick && (obj.estado !== 'huyendo' || this.dist(J, obj) < 2.5)) { J.acercando = true; const d = this.dist(J, obj); mx = (obj.x - J.x) / d; my = (obj.y - J.y) / d; }
      } else if (J.cdAtaque <= 0) this.iniciarAtaque(obj, ord.mover);
    }

    const L = Math.hypot(mx, my);
    J.moviendo = false;
    if (L > 0.05 && factor > 0 && J.estado !== 'esquivando') {
      const agua = Mundo.terreno(J.x, J.y) === 1 ? 0.75 : 1, lento = J.lento > 0 ? 0.6 : 1;
      const v = s.velMov * factor * agua * lento * Math.min(1, L);
      const x0 = J.x, y0 = J.y;
      Mundo.mover(J, mx / L * v * dt, my / L * v * dt, J.r);
      const recorrido = Math.hypot(J.x - x0, J.y - y0);
      J.paso += recorrido;
      J.moviendo = recorrido > 0.001;
      if (J.estado === 'normal') this.orientar(mx / L, my / L);
    }
    for (const e of this.estelas) e.t -= dt;
    this.estelas = this.estelas.filter(e => e.t > 0);
    // agua y algas que gotean mientras dura el agarrón del ahogado
    if (J.lento > 0 && Math.random() < dt * 14) this.particula(J.x + azarEntre(-0.25, 0.25), J.y + azarEntre(-0.25, 0.25), azarEntre(10, 22), 0, 0, -6, 0.5, Math.random() < 0.7 ? '#7ec8e8' : '#3f7a3a', { g: 60 });
    this.recoger();
    this.balizas(dt);
    // las salidas del mapa: se cruzan al entrar en ellas (no al aparecer encima)
    const sal = Mundo.salidas.find(o => this.dist(J, o) < o.r);
    if (sal && !J.dentroSalida && !this.viaje) this.salir(sal);
    J.dentroSalida = !!sal;
  },
  orientar(dx, dy) {
    const J = this.J;
    J.dir = [dx, dy];
    const su = dx - dy, sv = (dx + dy) / 2, L = Math.hypot(su, sv) || 1;
    J.vista = sv / L < -0.4 ? 'espalda' : 'frente';
    if (Math.abs(su / L) > 0.15) J.volteado = su > 0;
  },
  iniciarAtaque(obj, mov) {
    const J = this.J, s = J.s;
    if (obj) { const d = this.dist(J, obj) || 1; this.orientar((obj.x - J.x) / d, (obj.y - J.y) / d); }
    else if (Math.hypot(mov[0], mov[1]) > 0.1) { const L = Math.hypot(mov[0], mov[1]); this.orientar(mov[0] / L, mov[1] / L); }
    // con un arma en cada mano, los golpes se alternan
    J.manoGolpe = s.dual ? (J.manoGolpe + 1) % 2 : 0;
    const g = s.golpes[J.manoGolpe];
    J.estado = 'golpeando'; J.t = 0; J.invisible = 0;
    J.durGolpe = Math.min(0.32, 0.62 / g.velAtq);
    J.impacto = J.durGolpe * 0.42;
    J.golpeHecho = false;
    J.cdAtaque = 1 / g.velAtq;
    const fam = FAMILIAS[g.fam];
    if (fam.distancia) return;
    Sonido.sonar('tajo');
    this.efectos.push({ tipo: 'tajo', x: J.x, y: J.y, ang: Math.atan2(J.dir[1], J.dir[0]), arco: fam.arco, radio: fam.alcance * 0.85, t: 0, dur: J.durGolpe * 0.9, izquierda: J.manoGolpe === 1 });
  },
  resolverGolpe() {
    const J = this.J, fam = FAMILIAS[J.s.golpes[J.manoGolpe].fam];
    if (fam.distancia) {
      const obj = this.objetivoCercano(8.5, J.objetivo);
      let dx = J.dir[0], dy = J.dir[1];
      if (obj) { const d = this.dist(J, obj) || 1; dx = (obj.x - J.x) / d; dy = (obj.y - J.y) / d; }
      this.proyectiles.push({ tipo: 'virote', x: J.x + dx * 0.4, y: J.y + dy * 0.4, dx, dy, recorrido: 0 });
      Sonido.sonar('virote');
      return;
    }
    let tocados = 0;
    const medio = fam.arco / 2 * Math.PI / 180;
    for (const e of this.enemigos) {
      if (!this.despierto(e)) continue;
      const dx = e.x - J.x, dy = e.y - J.y, d = Math.hypot(dx, dy);
      if (d > fam.alcance + e.r) continue;
      if (d > 0.55) {
        const cos = (dx * J.dir[0] + dy * J.dir[1]) / d;
        if (Math.acos(Math.max(-1, Math.min(1, cos))) > medio) continue;
      }
      if (this.danar(e, 1, { empuje: 2.4, interrumpe: true })) tocados++;
    }
    if (tocados) J.luz = Math.min(J.s.luzMax, J.luz + 3);
    // el Ancla del Capitán: cada tercer golpe suelta una ola que aparta a los enemigos
    if (J.arma.leg === 'ancla' && ++J.golpesAncla >= 3) { J.golpesAncla = 0; this.lanzarOlaAncla(); }
  },
  // La ola del Ancla: una media luna de agua que sale hacia delante y crece hasta 4,6 casillas.
  // Cada trozo se rompe contra la roca; a cada enemigo lo moja una sola vez.
  lanzarOlaAncla() {
    const J = this.J, ang = Math.atan2(J.dir[1], J.dir[0]), abre = 0.9, n = 17, muestras = [];
    for (let i = 0; i < n; i++) muestras.push({ a: ang - abre + 2 * abre * i / (n - 1), viva: true });
    this.proyectiles.push({ tipo: 'olaAncla', ox: J.x, oy: J.y, x: J.x, y: J.y, z: 4, ang, abre, R: 0.6, largo: 4.6, muestras, tocados: new Set() });
    Sonido.sonar('olaAncla');
    this.temblor = Math.max(this.temblor, 2);
    this.rafaga(J.x + J.dir[0] * 0.6, J.y + J.dir[1] * 0.6, 10, ['#a9d4e2', '#e8f6fa', '#7ec8e8'],
      { vmin: 1, vmax: 3, vzmin: 30, vzmax: 70, g: 160, z: 4, tmin: 0.3, tmax: 0.6 });
  },
  golpeRemolino() {
    const J = this.J, v = J.habV || HABILIDADES.remolino.valores(1);
    let tocados = 0;
    for (const e of this.enemigos) {
      if (this.despierto(e) && this.dist(J, e) <= v.radio + e.r && this.danar(e, v.dano, { empuje: 4.5, interrumpe: true, habilidad: true })) tocados++;
    }
    if (tocados) this.temblor = Math.max(this.temblor, 2);
  },
  esquivar(mov) {
    const J = this.J;
    if (J.cdEsquiva > 0 || J.estado === 'muerto' || J.estado === 'esquivando') return;
    const L = Math.hypot(mov[0], mov[1]);
    const dir = L > 0.1 ? [mov[0] / L, mov[1] / L] : J.dir;
    if (L > 0.1) this.orientar(dir[0], dir[1]);
    J.estado = 'esquivando'; J.t = 0; J.esqDir = dir; J.invul = Math.max(J.invul, 0.3); J.cdEsquiva = 0.9;
    Sonido.sonar('esquiva');
    Logros.contar('esquivas');
    // Botas del Fugitivo: al esquivar te vuelves invisible un segundo y los enemigos te pierden
    if (J.equipo.botas && J.equipo.botas.leg === 'fugitivo') this.ocultar(1);
  },
  // Invisible: los enemigos te pierden la pista y vuelven a su sitio (atacar te descubre).
  ocultar(seg) {
    const J = this.J;
    J.invisible = Math.max(J.invisible, seg);
    this.rafaga(J.x, J.y, 10, ['#b8b0c8', '#8a8296', '#e4e0ec'], { vmin: 0.3, vmax: 1.2, vzmin: 6, vzmax: 20, g: -10, z: 10, tmin: 0.4, tmax: 0.8, tam: 2 });
    for (const e of this.enemigos) {
      if (e.jefe || !this.despierto(e) || e.estado === 'muriendo' || e.estado === 'enganchado') continue;
      e.estado = 'volviendo'; e.t = 0; e.cuchillo = false;
    }
  },
  beberPocion() {
    const J = this.J;
    if (J.pociones <= 0) { Sonido.sonar('vacio'); this.aviso('No te quedan pociones', '#ff7a7a', 1.4); return; }
    if (J.cdPocion > 0 || (J.vida >= J.s.vidaMax && !J.veneno)) return;
    J.pociones--;
    J.cdPocion = 1;
    // también quita el veneno de las arañas
    J.veneno = null;
    if (this.jefeActivo()) this.pocionesJefe++;
    const cura = Math.round(J.s.vidaMax * 0.4);
    J.vida = Math.min(J.s.vidaMax, J.vida + cura);
    this.numero(J.x, J.y, '+' + cura, '#7aff8a', false, 32);
    this.rafaga(J.x, J.y, 12, ['#ff6a6a', '#7aff8a', '#ffffff'], { aditivo: true, vmin: 0.3, vmax: 1, vzmin: 20, vzmax: 45, tmin: 0.4, tmax: 0.8, z: 4 });
    Sonido.sonar('pocion');
  },

  // La poción de Luz (dorada): devuelve la mitad de la Luz.
  beberPocionLuz() {
    const J = this.J;
    if (J.pocionesLuz <= 0) { Sonido.sonar('vacio'); this.aviso('No te quedan pociones de Luz', '#ffd75e', 1.4); return; }
    if (J.cdPocionLuz > 0 || J.luz >= J.s.luzMax) return;
    J.pocionesLuz--;
    J.cdPocionLuz = 1;
    if (this.jefeActivo()) this.pocionesJefe++;
    const luz = Math.round(J.s.luzMax * 0.5);
    J.luz = Math.min(J.s.luzMax, J.luz + luz);
    this.numero(J.x, J.y, '+' + luz, '#ffe07a', false, 32);
    this.rafaga(J.x, J.y, 12, ['#ffe07a', '#fff6d2', '#ffb84a'], { aditivo: true, vmin: 0.3, vmax: 1, vzmin: 20, vzmax: 45, tmin: 0.4, tmax: 0.8, z: 4 });
    Sonido.sonar('pocion');
  },
  // El aviso de poca vida: un latido que se acelera cuanto menos te queda (los bordes laten con él).
  latir(dt) {
    const J = this.J, poca = J.estado !== 'muerto' && !Mundo.seguro && J.vida < J.s.vidaMax * 0.3;
    this.latido = Math.max(0, this.latido - dt * 2.2);
    if (!poca) { this.tLatido = 0; return; }
    if ((this.tLatido -= dt) <= 0) {
      this.tLatido = 0.55 + 0.65 * (J.vida / (J.s.vidaMax * 0.3));
      this.latido = 1;
      Sonido.sonar('latido');
    }
  },

  // ---------------------------------------------------------------- muerte y balizas
  morir() {
    const J = this.J;
    J.vida = 0; J.estado = 'muerto'; J.t = 0; J.escudo = 0; J.tEscudo = 0;
    J.perdida = Math.floor(J.doblones * 0.1);
    J.doblones -= J.perdida;
    this.stats.caidas++;
    Sonido.sonar('caer');
    this.anunciar('Has caído', 'Vuelves a la última baliza encendida', '#ff6a5a', 2.8);
    for (const e of this.enemigos) if (this.despierto(e) && e.estado !== 'muriendo') { e.estado = 'volviendo'; e.t = 0; }
  },
  reaparecer() {
    const J = this.J, ref = J.balizaActual, pos = this.junto(ref);
    // caer contra el Capitán: la pelea vuelve a empezar desde el principio
    const jefe = this.enemigos.find(e => e.jefe && e.estado !== 'esperando' && e.estado !== 'muriendo');
    if (jefe) this.reiniciarUnJefe(jefe);
    J.estado = 'normal'; J.t = 0;
    J.vida = J.s.vidaMax; J.luz = J.s.luzMax; J.invul = 2;
    J.objetivo = null;
    if (ref.mapa !== Mundo.id) {
      // la última baliza está en otro mapa: se aparece allí, saliendo de negro
      this.cambiarMapa(ref.mapa, pos);
      this.viaje = { t: 0.35, hecho: true };
    } else {
      J.x = pos.x; J.y = pos.y;
      this.colocarChispa();
    }
    if (J.perdida > 0) this.aviso('Pierdes ' + textoDoblones(J.perdida), '#f2d23c', 3.5);
    this.guardar();
  },
  balizas(dt) {
    const J = this.J;
    Mundo.balizas.forEach((b, i) => {
      b.brillo += ((b.encendida ? 1 : 0) - b.brillo) * Math.min(1, dt * 3);
      const d = this.dist(J, b);
      if (b.encendida) {
        if (d < 2) {
          J.vida = Math.min(J.s.vidaMax, J.vida + J.s.vidaMax * 0.25 * dt);
          J.luz = Math.min(J.s.luzMax, J.luz + J.s.luzMax * 0.25 * dt);
          const ba = J.balizaActual;
          if (ba.mapa !== Mundo.id || ba.i !== i) {
            J.balizaActual = { mapa: Mundo.id, i };
            this.aviso('Reaparecerás en la ' + b.nombre[0].toLowerCase() + b.nombre.slice(1), '#ffe07a');
            this.guardar();
          }
        }
        return;
      }
      const amenaza = this.enemigos.some(e => this.despierto(e) && e.estado !== 'volviendo' && this.dist(e, b) < 7);
      if (d < 1.9 && !amenaza) {
        b.progreso += dt / 1.6;
        if (Math.random() < 0.5) this.particula(b.x + azarEntre(-0.3, 0.3), b.y + azarEntre(-0.3, 0.3), 26, 0, 0, 25, 0.5, '#ffe07a', { aditivo: true });
        if (b.progreso >= 1) this.encender(b, i);
      } else {
        if (d < 1.9 && amenaza && b.progreso === 0 && !this.avisos.some(a => a.texto.startsWith('Acaba'))) this.aviso(Mundo.id === 'costa' ? 'Acaba con los cangrejos cercanos para encenderla' : 'Acaba con los enemigos cercanos para encenderla', '#c8c8c8', 1.6);
        b.progreso = Math.max(0, b.progreso - dt);
      }
    });
  },
  encender(b, i) {
    const J = this.J;
    b.encendida = true; b.progreso = 0;
    J.balizaActual = { mapa: Mundo.id, i };
    this.anotarBalizas();
    Sonido.sonar('baliza');
    this.efectos.push({ tipo: 'destello', x: b.x, y: b.y, t: 0, dur: 1.2 });
    this.rafaga(b.x, b.y, 24, ['#ffe07a', '#fff6d2', '#ffb84a'], { aditivo: true, vmin: 1, vmax: 4, vzmin: 30, vzmax: 90, z: 26, tmin: 0.5, tmax: 1, g: 40 });
    J.vida = J.s.vidaMax; J.luz = J.s.luzMax;
    // experiencia por la baliza nueva: más cuanto más adentro de la Bruma (o de las cuevas) está
    const xp = Math.round(BAL.xpEnemigo(Mundo.id === 'cuevas' ? 8 : b.despeja ? 6 : 3) * 5);
    this.ganarXP(xp);
    this.numero(J.x, J.y, '+' + xp + ' XP', '#ffe07a', false, 36);
    if (b.despeja) {
      Mundo.limiteBrumaObjetivo = 1000;
      this.anunciar('La Bruma retrocede', Mundo.id === 'bosque' ? 'La luz de la baliza despeja el cementerio y el camino a Robledo'
        : 'La luz de la baliza despeja el este de la playa', '#ffe07a');
      this.progresoMision('despejar', Mundo.id);
      // en el bosque, la guardia de Robledo ve la luz y abre el portón
      if (Mundo.id === 'bosque') this.prepararBosque(Mundo.mapa);
    } else this.anunciar('Baliza encendida', 'Aquí reaparecerás si caes', '#ffe07a');
    Logros.lograr('baliza');
    if (Mundo.id === 'costa' && Mundo.balizas.every(q => q.encendida)) Logros.lograr('balizas');
    this.progresoMision('baliza', Mundo.id);
    this.guardar();
  },

  // Tras vencer al Capitán, la Bruma se retira de la Costa: sin zona morada ni enemigos reforzados por ella.
  despejarCosta(m) {
    m.despejada = !!this.jefes.capitan;
    m.bruma = !m.despejada;
    Mundo.bruma = m.bruma;
  },
  // ---------------------------------------------------------------- experiencia y misiones
  ganarXP(n) {
    const J = this.J;
    J.xp += n;
    let subio = false;
    while (J.xp >= BAL.xpNivel(J.nivel) && J.nivel < 60) {
      J.xp -= BAL.xpNivel(J.nivel); J.nivel++; J.puntos += PUNTOS_NIVEL; J.puntosHab++; subio = true;
    }
    if (subio) {
      this.recalcular();
      J.vida = J.s.vidaMax; J.luz = J.s.luzMax;
      Sonido.sonar('nivel');
      this.anunciar('¡Nivel ' + J.nivel + '!', `${J.puntos} puntos de atributo y ${J.puntosHab} de habilidad`, '#ffd75e', 2.6);
      this.consejo('atributos', 'Toca tu nivel, arriba a la izquierda, para repartir los puntos', 'Pulsa C o haz clic en tu nivel para repartir los puntos', 6);
      this.consejoPuntosHab(3);
      // una habilidad que se puede aprender desde este nivel
      const nueva = Object.keys(HABILIDADES).find(id => HABILIDADES[id].nivel === J.nivel && !J.habilidades[id]);
      if (nueva) this.aviso('Ya puedes aprender ' + HABILIDADES[nueva].nombre, RAMAS[HABILIDADES[nueva].rama].borde, 4, 1.5);
      this.efectos.push({ tipo: 'nivel', x: J.x, y: J.y, t: 0, dur: 1.4 });
      this.rafaga(J.x, J.y, 30, ['#ffe07a', '#fff6d2', '#ffb84a'], { aditivo: true, vmin: 0.2, vmax: 1.2, vzmin: 40, vzmax: 120, z: 2, tmin: 0.6, tmax: 1.3 });
      for (const it of J.bolsa) this.ofrecer(it);
      this.guardar();
    }
  },
  progresoMision(tipo, dato) {
    this.progresoEncargo(tipo, dato);
    const m = MISIONES[this.mision];
    if (!m || m.tipo !== tipo || (m.dato && m.dato !== dato)) return;
    this.progreso++;
    if (this.progreso >= m.meta) {
      const J = this.J;
      Sonido.sonar('mision');
      this.aviso('Misión cumplida: ' + m.texto, '#ffd75e', 3.5);
      if (m.doblones) this.aviso('+' + textoDoblones(m.doblones), '#f2d23c', 3.5);
      J.doblones += m.doblones;
      if (m.arma) this.soltar('objeto', this.generarObjeto(J.nivel, { clase: 'arma', rareza: m.tipo === 'elite' ? 'raro' : 'magico' }), J.x, J.y);
      if (m.pieza) this.soltar('objeto', this.generarObjeto(J.nivel, { clase: m.pieza, rareza: 'magico' }), J.x, J.y);
      if (m.objeto && !this.tieneObjeto(it => it.leg === m.objeto || (it.fam === m.objeto && it.rareza === 'conjunto'))) {
        this.soltar('objeto', this.crearRegalo(m.objeto), J.x, J.y);
      }
      this.mision++;
      this.progreso = 0;
      const sig = MISIONES[this.mision];
      this.anotarBalizas();
      if (sig && sig.tipo === 'baliza') this.progreso = (this.registroBalizas[sig.dato] || []).filter((on, i) => i > 0 && on).length;
      if (sig && sig.tipo === 'despejar' && this.balizaDespejada(sig.dato)) this.progreso = sig.meta;
      if (sig && sig.tipo === 'llegar' && Mundo.id === sig.dato) this.progreso = sig.meta;
      // un monstruo único que ya habías vencido antes de que te lo pidieran
      if (sig && sig.tipo === 'unico' && this.jefes[sig.dato]) this.progreso = sig.meta;
      this.ganarXP(m.xp);
      if (sig && this.progreso >= sig.meta) { this.progreso = sig.meta - 1; this.progresoMision(sig.tipo, sig.dato); }
      if (m.id === 'brujula' && !this.finVisto) { this.finVisto = true; Escena.empezar('isla'); }
      if (m.id === 'eulalia') { UI.finRegion = 'bosque'; UI.abrir('fin'); Sonido.sonar('logro'); }
      // en Robledo, el portón del este se abre a la vista en cuanto toca cruzarlo
      if (sig && sig.id === 'robledal' && Mundo.id === 'robledo') {
        this.prepararRobledo(Mundo.mapa);
        this.aviso('Ruperto quita la tranca del portón del este', '#ffd75e', 3.5, 1.5);
        Sonido.sonar('baul');
      }
      this.guardar();
    }
  },

  // ---------------------------------------------------------------- guardar (solo en este navegador)
  // Se guarda en el hueco de la partida que se juega (la de la portada, la que pasea por el pueblo, no se guarda).
  guardar() {
    const J = this.J;
    if (!J || !Mundo.mapa || Principal.estado !== 'juego') return;
    this.anotarBalizas();
    try {
      localStorage.setItem(CLAVE_PARTIDA + this.hueco, JSON.stringify({
        v: 8, fecha: Date.now(), nombre: J.nombre, nivel: J.nivel, xp: J.xp, attr: J.attr, puntos: J.puntos,
        habilidades: J.habilidades, puntosHab: J.puntosHab, barra: J.barra, conjuntos: J.conjuntos,
        doblones: J.doblones, pociones: J.pociones, pocionesLuz: J.pocionesLuz, equipo: J.equipo, bolsa: J.bolsa, baul: J.baul,
        mapa: Mundo.id, balizas: this.registroBalizas, balizaActual: J.balizaActual, semillas: this.semillas, jefes: this.jefes,
        mision: this.mision, misionId: MISIONES[this.mision] ? MISIONES[this.mision].id : 'fin', progreso: this.progreso, contador: this.contador, ayuda: this.ayuda,
        // con todo hecho, la última misión que había: así, cuando lleguen más, se sigue por la primera nueva
        ultimaMision: MISIONES[MISIONES.length - 1].id,
        encargos: this.encargos, seguir: this.seguir, encargosHechos: this.encargosHechos, stats: this.stats, finVisto: this.finVisto,
      }));
    } catch (e) { /* sin almacenamiento: se juega igual */ }
  },
  leerGuardado(h = this.hueco) {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE_PARTIDA + h));
      if (!g || ![1, 2, 3, 4, 5, 6, 7, 8].includes(g.v)) return null;
      return g.v < 3 ? this.convertirGuardado(g) : g;
    } catch (e) { return null; }
  },
  leerPartidas() { return [1, 2, 3].map(h => this.leerGuardado(h)); },
  // La partida de antes de los tres huecos pasa al primero libre (normalmente, el 1).
  migrarGuardado() {
    try {
      const vieja = localStorage.getItem(CLAVE_GUARDADO);
      if (!vieja) return;
      const h = [1, 2, 3].find(n => !localStorage.getItem(CLAVE_PARTIDA + n));
      if (!h) return;
      localStorage.setItem(CLAVE_PARTIDA + h, vieja);
      localStorage.removeItem(CLAVE_GUARDADO);
    } catch (e) { /* nada */ }
  },
  // Las partidas de la fase 1 eran solo de la Costa: sus balizas pasan a la Costa y las misiones se corren dos
  // puestos (las dos primeras, hablar con la abuela y salir a la Costa, ya están hechas).
  convertirGuardado(g) {
    return Object.assign({}, g, {
      v: 3, mapa: 'costa', baul: [], balizas: { costa: g.balizas || [true, false, false] },
      balizaActual: { mapa: 'costa', i: g.balizaActual || 0 }, mision: (g.mision || 0) + 2,
    });
  },
  // La misión de una partida guardada: por su nombre (desde la versión 6) o por su número en la lista de antes.
  indiceMision(g) {
    const id = g.misionId || (g.v < 6 ? MISIONES_V5[g.mision || 0] || 'fin' : null);
    // con todo hecho, se sigue por la misión que venga después de la última que había: hasta la versión 6, la de la
    // brújula (el final de la Costa); en la 7, la de las puertas de Robledo (el final del bosque); desde la 8, la que
    // se guardó
    if (id === 'fin') {
      const ultima = g.v <= 6 ? 'brujula' : g.v === 7 ? 'robledo' : g.ultimaMision;
      const i = MISIONES.findIndex(m => m.id === ultima);
      return i >= 0 ? i + 1 : MISIONES.length;
    }
    const i = id ? MISIONES.findIndex(m => m.id === id) : -1;
    return i >= 0 ? i : Math.min(g.mision || 0, MISIONES.length);
  },
  borrarGuardado(h = this.hueco) { try { localStorage.removeItem(CLAVE_PARTIDA + h); } catch (e) { /* nada */ } },
  aplicarGuardado(g) {
    const J = this.J;
    J.nivel = g.nivel; J.xp = g.xp; J.doblones = g.doblones; J.pociones = g.pociones;
    J.pocionesLuz = g.pocionesLuz ?? 1;
    if (Array.isArray(g.conjuntos)) J.conjuntos = [0, 1, 2].map(i => g.conjuntos[i] || null);
    J.nombre = g.nombre || '';
    // Las partidas de la versión 1 subían todos los atributos a la vez: se convierten a puntos ya repartidos.
    for (const a of ATRIBUTOS) J.attr[a.id] = g.attr && g.attr[a.id] ? g.attr[a.id] : ATRIBUTO_INICIAL + g.nivel - 1;
    J.puntos = g.puntos || 0;
    this.cargarHabilidades(g);
    J.bolsa = g.bolsa || []; J.baul = g.baul || [];
    // hasta la versión 3 solo se guardaba el arma: se conserva y el resto es la ropa de faena del principio
    if (g.equipo) for (const h of HUECOS) J.equipo[h] = g.equipo[h] || null;
    else if (g.arma) J.equipo.arma = g.arma;
    if (!J.equipo.arma) J.equipo.arma = this.equipoInicial().arma;
    for (const it of [...HUECOS.map(h => J.equipo[h]), ...J.bolsa, ...J.baul]) {
      if (!it) continue;
      if (!it.afijos) it.afijos = [];
      if (!it.base) {
        const sable = it.fam === 'espada' && it.nombre.startsWith('Sable');
        it.base = it.leg || it.rareza === 'comun' ? it.nombre : sable ? 'Sable de contrabandista' : (FAMILIAS[it.fam] || PIEZAS[it.fam] || it).nombre;
        if (sable) it.capa = 'sable';
      }
      idObjeto = Math.max(idObjeto, (it.id || 0) + 1);
    }
    // cada objeto, con su número (los conjuntos guardados se acuerdan de ellos así)
    const vistos = new Set();
    for (const it of [...HUECOS.map(h => J.equipo[h]), ...J.bolsa, ...J.baul]) {
      if (!it) continue;
      if (!it.id || vistos.has(it.id)) it.id = idObjeto++;
      vistos.add(it.id);
    }
    const limpiar = l => l.filter(it => it && (FAMILIAS[it.fam] || PIEZAS[it.fam]));
    J.bolsa = limpiar(J.bolsa); J.baul = limpiar(J.baul);
    this.registroBalizas = g.balizas || {};
    // se reaparece junto a la última baliza tocada, si sigue encendida (la del pueblo siempre lo está)
    const b = g.balizaActual, r = b && this.registroBalizas[b.mapa];
    const valida = b && (b.mapa === 'calanieve' || (r ? r[b.i] : b.i === 0));
    J.balizaActual = valida ? { mapa: b.mapa, i: b.i } : { mapa: 'calanieve', i: 0 };
    this.mision = this.indiceMision(g); this.progreso = g.progreso || 0;
    this.contador = g.contador || { cangrejos: 0, elites: 0 };
    this.semillas = Object.assign({}, g.semillas);
    this.jefes = Object.assign({}, g.jefes);
    this.encargos = (g.encargos || []).filter(e => e && ENCARGOS[e.id]).slice(0, ENCARGOS_MAX);
    this.seguir = g.seguir && (g.seguir === 'historia' || this.encargos.some(e => e.id === g.seguir)) ? g.seguir : 'historia';
    this.encargosHechos = g.encargosHechos || 0;
    this.stats = Object.assign({ tiempo: 0, caidas: 0, legendarios: 0 }, g.stats);
    this.finVisto = !!g.finVisto;
  },

  // ---------------------------------------------------------------- bucle
  actualizar(dt, ord) {
    this.tiempo += dt;
    this.stats.tiempo += dt;
    if ((this.tElite = (this.tElite || 0) - dt) <= 0) { this.tElite = 3; this.asegurarElite(); }
    if (this.pendiente && this.tiempo >= this.pendiente.en && !this.viaje && this.J.estado !== 'muerto') {
      const p = this.pendiente;
      this.pendiente = null;
      Escena.empezar(p.escena);
      return;
    }
    if (this.viaje) {
      this.actualizarViaje(dt);
      ord = ORDEN_QUIETO;
      if (this.viaje && this.viaje.preparando && !this.viaje.hecho) return;
    }
    if (this.pausaGolpe > 0) { this.pausaGolpe -= dt; dt *= 0.1; }
    Mundo.actualizar(dt);
    this.actualizarJugador(dt, ord);
    this.estadosBosque(dt);
    if (Mundo.mapa.revelar) Mundo.mapa.revelar(this.J.x, this.J.y);
    this.actualizarChispa(dt);
    if (Mundo.npcs.length) this.actualizarVecinos(dt);
    if (Mundo.humos.length) this.humear(dt);
    for (const e of this.enemigos) this.actualizarEnemigo(e, dt);
    this.actualizarArena(dt);
    this.separar();
    this.desatascar();
    this.enemigos = this.enemigos.filter(e => !e.borrar);
    this.actualizarProyectiles(dt);
    this.actualizarArtilugios(dt);
    for (const o of this.suelo) o.t += dt;
    for (const p of this.particulas) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.5; p.vy *= 0.5; }
    }
    this.particulas = this.particulas.filter(p => p.t < p.vida);
    for (const n of this.numeros) n.t += dt;
    this.numeros = this.numeros.filter(n => n.t < 0.9);
    for (const f of this.efectos) {
      f.t += dt;
      if (f.tipo === 'explosion' && !f.hecho && f.t >= f.dur) {
        f.hecho = true;
        Sonido.sonar('explosion');
        this.temblor = Math.max(this.temblor, 4);
        this.rafaga(f.x, f.y, 26, ['#ff6a3a', '#ffb84a', '#8a52a6', '#ffffff'], { aditivo: true, vmin: 2, vmax: 6, vzmin: 20, vzmax: 80, g: 120, tmin: 0.3, tmax: 0.7, tam: 2 });
        if (this.dist(this.J, f) < 2.3) this.herirJugador(f.dano * 1.5, f.nivel);
      }
    }
    this.efectos = this.efectos.filter(f => f.t < f.dur + (f.tipo === 'explosion' ? 0.3 : 0));
    for (const n of Mundo.nidos) {
      if (n.vivos > 0) continue;
      n.espera += dt;
      const protegido = Mundo.balizas.some(b => b.encendida && Math.hypot(b.x - n.x, b.y - n.y) < 7);
      if (n.espera > 40 && !protegido && Math.hypot(this.J.x - n.x, this.J.y - n.y) > 14) this.poblarNido(n);
    }
    if (UI.panel !== 'dialogo') for (const a of this.avisos) { if (a.espera > 0) a.espera -= dt; else a.t -= dt; }
    this.avisos = this.avisos.filter(a => a.t > 0);
    if (this.cartel && (this.cartel.t -= dt) <= 0) this.cartel = null;
    if (this.oferta && (this.oferta.t -= dt) <= 0) this.oferta = null;
    this.temblor = Math.max(0, this.temblor - dt * 12);
    this.latir(dt);
  },
  // ---------------------------------------------------------------- Chispa, el perro de agua de Miguel
  // No lucha ni recibe daño (los cangrejos no le hacen caso): trae los doblones y ladra a los nidos y élites.
  nuevaChispa() {
    const J = this.J, C = { x: J.x, y: J.y, r: 0.2, t: 0, paso: 0, quieta: 0, derecha: true, moviendo: false,
      objetivo: null, lleva: 0, ladra: -2, burbuja: 0, texto: '', mira: 1, atasco: 0 };
    this.chispa = C;
    this.acercarChispa();
    return C;
  },
  acercarChispa() {
    const C = this.chispa, J = this.J;
    if (!C) return;
    for (let k = 0; k < 20; k++) {
      const a = Math.random() * 6.283, r = 0.8 + Math.random() * 0.7, x = J.x + Math.cos(a) * r, y = J.y + Math.sin(a) * r;
      if (Mundo.libre(x, y, C.r)) { C.x = x; C.y = y; break; }
    }
    C.objetivo = null; C.atasco = 0;
  },
  actualizarChispa(dt) {
    const C = this.chispa, J = this.J;
    if (!C) return;
    C.t += dt; C.ladra -= dt; C.burbuja -= dt;
    if (C.enCasa) {
      // en casa, sentada junto al baúl: se levanta y te mira cuando te acercas
      const d = this.dist(C, J);
      if (d < 4) C.derecha = (J.x - J.y) > (C.x - C.y);
      C.quieta = d < 2.4 || C.ladra > 0 ? 0 : C.quieta + dt;
      return;
    }
    if (this.dist(C, J) > 9) this.acercarChispa();
    if (J.estado !== 'muerto' && C.ladra < -1) this.olfatear();
    let tx = C.x, ty = C.y, vel = 0;
    if (C.ladra > 0) C.derecha = C.mira > 0;
    else {
      // busca el doblón más cercano al personaje (si no lleva ya uno en la boca)
      if (!C.lleva && (!C.objetivo || C.objetivo.recogido)) {
        C.objetivo = null;
        let md = 7;
        for (const o of this.suelo) {
          if (o.tipo !== 'doblones' || o.t < 0.45 || o.recogido || o.inalcanzable) continue;
          const d = this.dist(J, o);
          if (d < md) { md = d; C.objetivo = o; }
        }
      }
      if (C.objetivo) { tx = C.objetivo.x; ty = C.objetivo.y; vel = 7.5; }
      else if (C.lleva) { tx = J.x; ty = J.y; vel = 7.5; }
      else {
        // va a un lado del personaje, por detrás de hacia donde mira (así no queda tapada por él)
        let ox = J.volteado ? -0.4 : 1.1, oy = J.volteado ? 1.1 : -0.4;
        if (!Mundo.libre(J.x + ox, J.y + oy, C.r)) [ox, oy] = [oy, ox];
        if (!Mundo.libre(J.x + ox, J.y + oy, C.r)) { ox = 0.6; oy = 0.6; }
        tx = J.x + ox; ty = J.y + oy;
        const d = Math.hypot(tx - C.x, ty - C.y);
        if (d > (C.moviendo ? 0.25 : 0.7)) vel = Math.min(7.5, Math.max(J.s.velMov * 0.95, d * 2.5));
      }
    }
    C.moviendo = false;
    if (vel > 0) {
      const dx = tx - C.x, dy = ty - C.y, d = Math.hypot(dx, dy);
      if (d > 0.02) {
        const paso = Math.min(d, vel * dt), x0 = C.x, y0 = C.y;
        Mundo.mover(C, dx / d * paso, dy / d * paso, C.r);
        const hecho = Math.hypot(C.x - x0, C.y - y0);
        C.paso += hecho;
        C.moviendo = hecho > 0.001;
        if (Math.abs(dx - dy) > 0.05) C.derecha = dx - dy > 0;
        // si una roca le corta el paso: deja ese doblón, o aparece junto al personaje si se ha quedado lejos
        C.atasco = hecho < paso * 0.3 ? C.atasco + dt : 0;
        if (C.atasco > 1) {
          C.atasco = 0;
          if (C.objetivo) { C.objetivo.inalcanzable = true; C.objetivo = null; } else if (this.dist(C, J) > 2.5) this.acercarChispa();
        }
      }
    }
    C.quieta = C.moviendo || C.ladra > 0 ? 0 : C.quieta + dt;
    if (C.objetivo && this.dist(C, C.objetivo) < 0.4) {
      C.lleva = C.objetivo.valor; C.objetivo.recogido = true; C.objetivo = null;
      Sonido.sonar('recoger');
    }
    if (C.lleva && J.estado !== 'muerto' && this.dist(C, J) < 0.9) {
      J.doblones += C.lleva;
      this.numero(J.x, J.y, '+' + C.lleva, '#f2d23c', false, 30);
      Sonido.sonar('monedas');
      C.lleva = 0;
    }
  },
  // Ladra una vez a cada nido escondido que huele cerca; dos veces si dentro hay un élite.
  olfatear() {
    const J = this.J;
    for (const n of Mundo.nidos) {
      if (n.olido || this.dist(J, n) > 6.8) continue;
      const dentro = this.enemigos.filter(e => e.nido === n && e.estado === 'enterrado');
      if (!dentro.length) continue;
      n.olido = true;
      const elite = dentro.find(e => e.elite);
      if (elite) elite.olido = true;
      this.ladrar(n.x, n.y, !!elite);
      return;
    }
    for (const e of this.enemigos) {
      if (!e.elite || e.olido || e.vida <= 0 || !this.despierto(e) || this.dist(J, e) > 7.5) continue;
      e.olido = true;
      this.ladrar(e.x, e.y, true);
      return;
    }
  },
  ladrar(x, y, doble) {
    const C = this.chispa;
    C.ladra = doble ? 1.1 : 0.8; C.burbuja = 1.5; C.texto = doble ? '¡Guau, guau!' : '¡Guau!';
    C.mira = (x - y) - (C.x - C.y);
    Sonido.sonar(doble ? 'ladridoDoble' : 'ladrido');
    const txt = 'Chispa ladra si huele un nido escondido. Si ladra dos veces, hay un élite';
    this.consejo('ladrido', txt, txt, 6);
  },

  actualizarProyectiles(dt) {
    const J = this.J;
    for (const p of this.proyectiles) {
      p.t = (p.t || 0) + dt;
      if (p.tipo === 'virote') {
        const v = 15 * dt;
        p.x += p.dx * v; p.y += p.dy * v; p.recorrido += v;
        if (p.recorrido > 8.5 || !Mundo.terreno(p.x, p.y)) { p.fin = true; continue; }
        for (const e of this.enemigos) {
          if (this.despierto(e) && Math.hypot(e.x - p.x, e.y - p.y) < 0.45 + e.r) {
            if (this.danar(e, 1, { empuje: 1.6, ox: p.x - p.dx, oy: p.y - p.dy, interrumpe: true })) J.luz = Math.min(J.s.luzMax, J.luz + 3);
            p.fin = true;
            break;
          }
        }
      } else if (p.tipo === 'botella') {
        const k = Math.min(1, p.t / p.dur);
        p.x = p.x0 + (p.tx - p.x0) * k; p.y = p.y0 + (p.ty - p.y0) * k;
        p.z = 18 * (1 - k) + Math.sin(Math.PI * k) * 34;
        if (k >= 1) {
          // se rompe: llamas de Bruma (moradas y verdes) y cristales
          p.fin = true;
          Sonido.sonar('botella', p.tx, p.ty);
          this.rafaga(p.tx, p.ty, 16, ['#c060f0', '#7a3fb0', '#5aff8a', '#ffffff'], { aditivo: true, vmin: 1, vmax: 3.2, vzmin: 20, vzmax: 70, g: 120, z: 2, tmin: 0.3, tmax: 0.7, tam: 2 });
          this.rafaga(p.tx, p.ty, 6, ['#a9d4e2', '#e8f6fa'], { vmin: 1.5, vmax: 3, vzmin: 10, vzmax: 30, g: 200, z: 2, tmin: 0.2, tmax: 0.4 });
          if (Math.hypot(J.x - p.tx, J.y - p.ty) < 1.15) this.herirJugador(p.dano, p.nivel);
        }
      } else if (p.tipo === 'olaAncla') {
        const R0 = p.R;
        p.R += 8 * dt;
        if (p.R >= p.largo) { p.fin = true; continue; }
        p.x = p.ox + Math.cos(p.ang) * p.R; p.y = p.oy + Math.sin(p.ang) * p.R;
        for (const m of p.muestras) {
          if (!m.viva) continue;
          const x = p.ox + Math.cos(m.a) * p.R, y = p.oy + Math.sin(m.a) * p.R;
          if (!Mundo.terreno(x, y)) {
            m.viva = false;
            this.rafaga(x, y, 3, ['#a9d4e2', '#e8f6fa'], { vmin: 0.5, vmax: 1.5, vzmin: 20, vzmax: 50, g: 160, z: 4, tmin: 0.25, tmax: 0.5 });
          } else if (Math.random() < dt * 3) {
            this.particula(x, y, azarEntre(4, 9), Math.cos(m.a) * 2, Math.sin(m.a) * 2, azarEntre(15, 35), 0.4, Math.random() < 0.6 ? '#e8f6fa' : '#7ec8e8', { g: 140 });
          }
        }
        if (!p.muestras.some(m => m.viva)) { p.fin = true; continue; }
        for (const e of this.enemigos) {
          if (p.tocados.has(e) || !this.despierto(e)) continue;
          const dx = e.x - p.ox, dy = e.y - p.oy, d = Math.hypot(dx, dy);
          if (d < R0 - 0.45 - e.r || d > p.R + 0.35 + e.r) continue;
          const da = Math.atan2(Math.sin(Math.atan2(dy, dx) - p.ang), Math.cos(Math.atan2(dy, dx) - p.ang));
          if (Math.abs(da) > p.abre + e.r / Math.max(1, d)) continue;
          const i = Math.round((Math.max(-p.abre, Math.min(p.abre, da)) + p.abre) / (2 * p.abre) * (p.muestras.length - 1));
          if (!p.muestras[i].viva) continue;
          p.tocados.add(e);
          this.danar(e, 0.8, { empuje: 6, ox: p.ox, oy: p.oy, interrumpe: true });
          this.rafaga(e.x, e.y, 6, ['#a9d4e2', '#e8f6fa', '#7ec8e8'], { vmin: 1, vmax: 2.5, vzmin: 25, vzmax: 60, g: 160, z: 6, tmin: 0.3, tmax: 0.55 });
        }
      } else if (p.tipo === 'gancho') {
        if (p.fase === 'ida') {
          const o = p.obj;
          if (!o || o.vida <= 0 || !this.despierto(o)) { p.fase = 'vuelta'; p.obj = null; continue; }
          const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy), v = 22 * dt;
          if (d <= v + 0.3) {
            p.x = o.x; p.y = o.y; p.fase = 'vuelta';
            Sonido.sonar('enganche');
            if (this.danar(o, p.dano || 0.8, { habilidad: true }) && o.vida > 0 && !o.jefe && !o.unico) {
              o.estado = 'enganchado'; o.t = 0; o.vx = o.vy = 0; o.raiz = 0; o.ciego = false;
            } else p.obj = null;
          } else { p.x += dx / d * v; p.y += dy / d * v; }
        } else {
          const dx = J.x - p.x, dy = J.y - p.y, d = Math.hypot(dx, dy), v = 17 * dt;
          const parada = p.obj ? 1.05 : 0.2;
          if (d <= parada + v || p.t > 1.6) {
            if (p.obj && p.obj.estado === 'enganchado') { p.obj.estado = 'aturdido'; p.obj.t = 0; p.obj.aturdidoDur = p.aturde || 1.5; p.obj.ciego = false; }
            p.fin = true;
          } else {
            const nx = p.x + dx / d * v, ny = p.y + dy / d * v;
            if (p.obj) {
              if (p.obj.estado !== 'enganchado') p.obj = null;
              else if (Mundo.libre(nx, ny, p.obj.r * 0.6)) { p.obj.x = nx; p.obj.y = ny; }
            }
            p.x = nx; p.y = ny;
          }
        }
      } else if (p.tipo === 'saeta' || p.tipo === 'tela') this.moverProyectilBosque(p, dt);
      else this.moverProyectilHab(p, dt);
    }
    this.proyectiles = this.proyectiles.filter(p => !p.fin);
  },
};
