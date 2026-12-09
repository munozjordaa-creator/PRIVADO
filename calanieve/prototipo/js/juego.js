'use strict';
/* Reglas del juego: el personaje, Chispa, los cangrejos de bruma, las cuatro habilidades, el botín y la progresión.
   Cada frame, la interfaz entrega unas "órdenes" (moverse, atacar, habilidad...) y el juego las aplica.
   Así, más adelante, las órdenes de un segundo jugador podrán llegar por internet (cooperativo). */

const CLAVE_GUARDADO = 'calanieve-prototipo-v1';
const DESPIERTOS = new Set(['persiguiendo', 'preparando', 'apuntando', 'atacando', 'huyendo', 'aturdido', 'volviendo', 'enganchado',
  'cargando', 'rugiendo', 'recuperando']);
const ORDEN_QUIETO = { mover: [0, 0], atacar: false, habilidad: [false, false, false, false], esquivar: false, pocion: false, accion: false };
const BAUL_MAX = 24, BOLSA_MAX = 12, POCIONES_MAX = 5, PRECIO_POCION = 12;
let idObjeto = 1;

const Juego = {
  tiempo: 0, pausaGolpe: 0, temblor: 0,
  J: null, enemigos: [], suelo: [], particulas: [], numeros: [], proyectiles: [], efectos: [], estelas: [],
  avisos: [], cartel: null, oferta: null,
  mision: 0, progreso: 0, contador: { cangrejos: 0, elites: 0 },
  // viaje: el fundido al cambiar de mapa. accion: lo que hay cerca para usar (un vecino, el baúl, una baliza...).
  viaje: null, accion: null, tienda: [], registroBalizas: {}, saltoCamara: false,
  // semillas: con qué semilla se armaron las cuevas de esta visita. jefes: los jefes ya derrotados.
  semillas: {}, jefes: {},
  SP: null,
  tiempoReal() { return performance.now() / 1000; },

  // ---------------------------------------------------------------- sprites
  prepararSprites() {
    const P = PAL.jugador, pad = f => ['.'.repeat(f[0].length)].concat(f);
    const cuerpoArriba = f => f.slice(1, 27).concat([f[26]], f.slice(27));
    const marcos = (base) => {
      const b = pad(base);
      const quieto = [b, moverFilas(b, 1, 10, 1)];
      const paso = [moverFilas(b, 27, 30, -1, 0, 9), cuerpoArriba(b), moverFilas(b, 27, 30, -1, 10, 19), cuerpoArriba(b)];
      const hacer = f => { const n = sprite(f, P); return { n, v: voltear(n) }; };
      return { quieto: quieto.map(hacer), paso: paso.map(hacer) };
    };
    const blanco = () => [255, 255, 255, 255];
    const rojo = c => [255, Math.min(255, c[1] * 0.4 + 40), Math.min(255, c[2] * 0.4 + 40), 255];
    const azul = () => [140, 200, 255, 255];
    const par = cv => ({ n: cv, v: voltear(cv) });
    const frente = pad(SPR.jugador), espalda = pad(SPR.jugadorEspalda);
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
    const montoncito = new Px(15, 7);
    montoncito.elipse(7.5, 4, 7, 2.6, hex('#a88c5a'));
    montoncito.elipse(7.5, 3.4, 5, 1.8, hex('#c8b080'));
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
      frente: marcos(SPR.jugador), espalda: marcos(SPR.jugadorEspalda),
      herido: { frente: par(sprite(frente, P, rojo)), espalda: par(sprite(espalda, P, rojo)) },
      estela: { frente: par(sprite(frente, P, azul, null)), espalda: par(sprite(espalda, P, azul, null)) },
      cangrejo: cangrejo(PAL.cangrejo), elite: cangrejo(PAL.cangrejoElite),
      ahogado: { normal: ahogado(PAL.ahogado), elite: ahogado(PAL.ahogadoElite) },
      contrabandista: { normal: contrabandista(PAL.contrabandista), elite: contrabandista(PAL.contrabandistaElite) },
      montoncito: montoncito.lienzo(), aura: aura.lienzo(), burbuja: burbuja.lienzo(), anilloRojo, anilloBotella: anillo(26),
      escudo: escudo.lienzo(), suelo: {}, armas: {}, habilidades: {},
      chispa: { quieto: perro(SPR.chispa), pasoA: perro(SPR.chispaPasoA), pasoB: perro(SPR.chispaPasoB), sentada: perro(SPR.chispaSentada), ladra: perro(SPR.chispaLadra) },
    };
    for (const [k, f] of Object.entries(FAMILIAS)) this.SP.suelo[k] = sprite(SPR[f.suelo], PAL.suelo);
    for (const L of Object.values(LEGENDARIOS)) this.SP.suelo[L.suelo] = sprite(SPR[L.suelo], PAL.suelo);
    this.SP.suelo.pocion = sprite(SPR.sueloPocion, PAL.suelo);
    this.SP.suelo.doblones = sprite(SPR.sueloMonedas, PAL.suelo);
    for (const [k, e] of Object.entries(ARTE.armas)) this.SP.armas[k] = spriteArte(e);
    for (const [k, e] of Object.entries(ARTE.habilidades)) this.SP.habilidades[k] = spriteArte(e);
    this.SP.habilidades.esquiva = sprite(SPR.iconoEsquiva, PAL.icono);
    this.SP.bolsa = sprite(SPR.iconoBolsa, PAL.icono);
    this.SP.pausa = sprite(SPR.iconoPausa, PAL.icono);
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
      nombre: '', nivel: 1, xp: 0, doblones: 12, pociones: 3, puntos: 0,
      attr: Object.fromEntries(ATRIBUTOS.map(a => [a.id, ATRIBUTO_INICIAL])),
      arma: { fam: 'espada', nombre: 'Machete oxidado', rareza: 'comun', nivel: 1, dano: 9, afijos: [], id: 0 },
      bolsa: [], baul: [], vida: 1, luz: 1, s: null,
      estado: 'normal', t: 0, cdAtaque: 0, cdHab: HABILIDADES.map(() => 0), cdEsquiva: 0, cdPocion: 0, escudo: 0, escudoMax: 0, tEscudo: 0,
      invul: 0, flash: 0, paso: 0, moviendo: false, lento: 0, golpesAncla: 0, objetivo: null, balizaActual: { mapa: 'calanieve', i: 0 }, sinCombate: 10,
      dentroSalida: false,
      golpeHecho: false, impactos: 0, empujeLunge: 0,
    };
  },
  empezar(cargar, nombre) {
    this.enemigos = []; this.suelo = []; this.particulas = []; this.numeros = []; this.proyectiles = [];
    this.efectos = []; this.avisos = []; this.estelas = []; this.cartel = null; this.oferta = null;
    this.mision = 0; this.progreso = 0; this.contador = { cangrejos: 0, elites: 0 };
    this.viaje = null; this.accion = null; this.tienda = []; this.registroBalizas = {}; this.semillas = {}; this.jefes = {};
    Mapas.reiniciar();
    this.J = this.nuevoJugador();
    const g = cargar ? this.leerGuardado() : null;
    if (g) this.aplicarGuardado(g);
    this.J.nombre = this.J.nombre || nombre || NOMBRES_NIETO[0];
    this.recalcular();
    this.J.vida = this.J.s.vidaMax;
    this.J.luz = this.J.s.luzMax;
    this.chispa = this.nuevaChispa();
    // Una partida nueva empieza en Calanieve, en la puerta del faro; una guardada, junto a la última baliza.
    if (g) this.cambiarMapa(this.J.balizaActual.mapa, this.junto(this.J.balizaActual), true);
    else this.cambiarMapa('calanieve', 'inicio', true);
    // Consejos pendientes: en una partida nueva, todos; en una guardada, los que aún no salieron.
    const todos = { ataque: true, habilidades: true, bolsa: true, pocion: true, atributos: true, ladrido: true, hablar: true };
    this.ayuda = g ? Object.assign({ atributos: true, ladrido: true, hablar: true }, g.ayuda || {}) : todos;
    if (!g) {
      this.anunciar('Calanieve', 'El pueblo del faro. Aquí no entra la Bruma', '#ffd75e', 4.5);
      this.aviso(this.tactil() ? 'Arrastra el pulgar por la izquierda para caminar' : 'Camina con WASD o con las flechas', '#f2ece0', 5);
      this.aviso('La abuela te está buscando: su taller está junto al muñeco de nieve', '#ffd75e', 6, 2.5);
    } else {
      this.aviso('Partida recuperada: ' + this.J.nombre + ', nivel ' + this.J.nivel, '#f2ece0', 3);
      if (this.J.puntos > 0) this.aviso('Tienes ' + this.J.puntos + ' puntos de atributo para repartir', '#ffd75e', 4);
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
      const jefe = this.enemigos.find(e => e.tipo === 'capitan');
      if (jefe && jefe.estado !== 'esperando') this.reiniciarJefe(jefe, viejo);
      this.enemigos = this.enemigos.filter(e => e.estado !== 'muriendo' && !e.invocado && !e.borrar);
      for (const e of this.enemigos) if (e.estado !== 'enterrado' && e.tipo !== 'capitan') this.enterrar(e);
      for (const n of viejo.nidos) n.olido = false;
      viejo.enemigos = this.enemigos;
      viejo.objetos = this.suelo.filter(o => !o.recogido);
    }
    const m = Mundo.usar(id);
    if (id === 'costa') this.despejarCosta(m);
    const primera = !m.enemigos;
    this.enemigos = m.enemigos || [];
    this.suelo = m.objetos || [];
    m.enemigos = m.objetos = null;
    if (primera) for (const n of m.nidos) { n.vivos = 0; n.espera = 0; this.poblarNido(n); }
    // el Capitán Ahogado espera en la cubierta de su barco, al fondo de la gruta (hasta que lo derrotas)
    if (primera && m.arena && !this.jefes.capitan) this.enemigos.push(this.crearCapitan(m.arena));
    this.particulas = []; this.numeros = []; this.proyectiles = []; this.efectos = []; this.estelas = [];
    this.aplicarBalizas(m);
    const E = (typeof entrada === 'string' ? m.entradas[entrada] : entrada) || m.entradas.inicio || m.inicio;
    J.x = E.x; J.y = E.y;
    if (E.dir) this.orientar(E.dir[0], E.dir[1]);
    J.objetivo = null; J.moviendo = false; J.dentroSalida = true;
    if (J.estado !== 'muerto') { J.estado = 'normal'; J.t = 0; }
    this.colocarChispa();
    if (m.seguro) this.surtir();
    this.accion = null;
    this.saltoCamara = true;
    this.progresoMision('llegar', id);
  },
  enterrar(e) {
    e.x = e.hx; e.y = e.hy; e.estado = 'enterrado'; e.t = 0; e.vida = e.vidaMax;
    e.yaHuyo = false; e.vx = e.vy = 0; e.escudo = 0; e.olido = false;
  },
  // Qué balizas están encendidas en cada mapa (se guarda aunque el mapa aún no se haya generado).
  anotarBalizas() {
    const m = Mundo.mapa;
    if (m && m.balizas.some(b => !b.fija)) this.registroBalizas[m.id] = m.balizas.map(b => b.encendida);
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
    if (s.destino === 'cuevas') this.nuevaCueva();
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
    for (const n of Mundo.npcs) mirar(n, 1.75, { tipo: 'hablar', npc: n, texto: 'Hablar con ' + VECINOS[n.id].corto });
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
  // Los cofres de las cuevas: doblones, alguna poción y armas (más y mejores en el de la sala del tesoro).
  abrirCofre(c) {
    if (c.abierto) return;
    c.abierto = true;
    this.accion = null;
    Sonido.sonar('cofre');
    this.rafaga(c.x, c.y, 16, ['#ffe07a', '#fff6d2', '#c8962a'], { aditivo: true, vmin: 0.4, vmax: 1.8, vzmin: 30, vzmax: 80, z: 8, tmin: 0.4, tmax: 0.9 });
    this.soltar('doblones', Math.round((c.rico ? 40 : 18) + c.nivel * azarEntero(3, 6)), c.x, c.y);
    if (c.rico || Math.random() < 0.5) this.soltar('pocion', 1, c.x, c.y);
    for (let k = 0, n = c.rico ? 3 : 2; k < n; k++) this.soltar('arma', this.generarArma(c.nivel, c.rico ? 0.8 : 0.55), c.x, c.y);
  },
  acariciar() {
    const C = this.chispa;
    if (C.ladra > 0) return;
    C.ladra = 0.7; C.burbuja = 1.3; C.texto = '¡Guau!'; C.quieta = 0;
    Sonido.sonar('ladrido');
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
  // Lo que vende el herrero: seis armas de tu nivel (una de cada diez, mágica... bueno, tres de cada diez).
  surtir() {
    const J = this.J;
    this.tienda = [];
    for (let i = 0; i < 6; i++) this.tienda.push(this.generarArma(Math.max(1, J.nivel + azarEntero(-1, 1)), 0.3));
    this.tienda.sort((a, b) => a.nivel - b.nivel || (a.rareza === b.rareza ? 0 : a.rareza === 'comun' ? -1 : 1));
  },
  precioCompra(it) { return Math.round((12 + 6 * it.nivel) * RAREZAS[it.rareza].precio); },
  precioVenta(it) { return Math.max(1, Math.floor(this.precioCompra(it) / 4)); },
  // Devuelve un texto si no se puede (para que lo diga el herrero), o null si se ha hecho.
  comprar(it) {
    const J = this.J, p = this.precioCompra(it), i = this.tienda.indexOf(it);
    if (i < 0) return 'Eso ya no está';
    if (J.doblones < p) return 'Te faltan ' + textoDoblones(p - J.doblones);
    if (J.bolsa.length >= BOLSA_MAX) return 'Tu bolsa está llena';
    J.doblones -= p;
    this.tienda.splice(i, 1);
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
  // Mueve un arma de la bolsa al baúl o al revés. Devuelve false si no cabe.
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
  comprarPociones(n) {
    const J = this.J;
    n = Math.min(n, POCIONES_MAX - J.pociones, Math.floor(J.doblones / PRECIO_POCION));
    if (n <= 0) return 0;
    J.pociones += n;
    J.doblones -= n * PRECIO_POCION;
    Sonido.sonar('pocion');
    this.guardar();
    return n;
  },
  // Los vecinos miran al personaje cuando se acerca; el herrero no para de martillear.
  actualizarVecinos(dt) {
    const J = this.J, Y = Mundo.mapa.yunque;
    for (const n of Mundo.npcs) {
      n.t += dt;
      if (n.id === 'herrero') {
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
  // Adónde apunta la flecha de la misión en este mapa (un vecino, una salida o una baliza apagada).
  objetivoMision() {
    const m = MISIONES[this.mision];
    if (!m) return null;
    // la salida que acerca a un mapa (los mapas van en fila: Calanieve, la Costa y las cuevas)
    const hacia = id => {
      const a = RUTA_MAPAS.indexOf(Mundo.id), b = RUTA_MAPAS.indexOf(id);
      if (a < 0 || b < 0 || a === b) return null;
      return Mundo.salidas.find(s => s.destino === RUTA_MAPAS[a + Math.sign(b - a)]) || null;
    };
    if (m.tipo === 'hablar') return Mundo.npcs.find(n => n.id === m.dato) || hacia('calanieve');
    if (m.tipo === 'llegar') return hacia(m.dato);
    if (m.tipo === 'jefe') return Mundo.id === 'cuevas' ? this.objetivoJefe() : hacia('cuevas');
    if (Mundo.seguro) return hacia('costa');
    if (m.tipo === 'baliza') {
      const J = this.J;
      let mejor = null, md = Infinity;
      for (const b of Mundo.balizas) if (!b.encendida && this.dist(J, b) < md) { md = this.dist(J, b); mejor = b; }
      return mejor;
    }
    return null;
  },

  // En las cuevas, la flecha va de sala en sala (por los pasillos) hasta la gruta del barco.
  objetivoJefe() {
    const ruta = Mundo.mapa.ruta, J = this.J;
    // ya en la gruta, con la pelea empezada, no hace falta flecha
    if (!ruta || !ruta.length || this.enemigos.some(e => e.tipo === 'capitan' && e.estado !== 'esperando')) return null;
    let k = 0, md = Infinity;
    ruta.forEach((p, i) => { const d = this.dist(J, p); if (d < md) { md = d; k = i; } });
    // si ya está en el punto más cercano, apunta al siguiente
    if (k < ruta.length - 1 && (md < 3 || this.dist(J, ruta[k + 1]) < this.dist(ruta[k], ruta[k + 1]))) k++;
    return ruta[k];
  },

  // ---------------------------------------------------------------- estadísticas (capítulo 15)
  calcular(arma) {
    const J = this.J, f = FAMILIAS[arma.fam], A = J.attr;
    const af = id => arma.afijos.filter(x => x.id === id).reduce((s, x) => s + x.v, 0);
    const vel = BAL.velBonus(A.velocidad);
    const danoArma = arma.dano * (1 + af('afilado') / 100);
    const s = {
      ataque: A.ataque, defensa: A.defensa, velocidad: A.velocidad, vidaAttr: A.vida, luzAttr: A.luz,
      vidaMax: BAL.vidaMax(J.nivel, A.vida) + af('robusto'),
      luzMax: BAL.luzMax(A.luz) + af('luminoso'),
      velMov: 5.2 * (1 + vel), velBonus: vel,
      velAtq: f.vel * (1 + vel) * (1 + af('veloz') / 100),
      crit: BAL.critBase + f.crit + af('certero') / 100,
      danoArma, danoBase: danoArma * (1 + A.ataque / 100), bruma: 1 + 0.005 * A.luz,
    };
    s.dps = s.danoBase * s.velAtq * (1 + s.crit * (BAL.critMult - 1));
    return s;
  },
  recalcular() {
    const J = this.J;
    J.s = this.calcular(J.arma);
    J.vida = Math.min(J.vida, J.s.vidaMax);
    J.luz = Math.min(J.luz, J.s.luzMax);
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
      this.enemigos.push(this.crearEnemigo(tipo, n, x, y, conElite && i === 0));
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
    if (elite) {
      e.vidaMax *= BAL.elite.vida;
      e.dano *= BAL.elite.dano;
      e.r = T.rElite;
      e.peso = 0.4;
      const nombres = ELITES[tipo] || ELITES.cangrejo;
      e.nombre = nombres[azarEntero(0, nombres.length - 1)];
      const mods = Object.keys(MODS_ELITE).sort(() => Math.random() - 0.5);
      e.mods = mods.slice(0, nido.zona >= 2 ? 2 : 1);
    }
    e.vidaMax = Math.round(e.vidaMax);
    e.vida = e.vidaMax;
    return e;
  },
  despertarNido(n) {
    this.consejo('ataque', 'Mantén pulsada la espada para atacar', 'Mantén pulsada J o la barra espaciadora para atacar');
    for (const e of this.enemigos) {
      if (e.nido === n && e.estado === 'enterrado') { e.estado = 'despertando'; e.retraso = azarEntre(0, 0.45); e.t = 0; }
    }
  },
  // Al salir del escondite: de la arena (cangrejo), del agua (ahogado) o se pone en pie (contrabandista).
  emerger(e) {
    if (e.tipo === 'ahogado') {
      Sonido.sonar('chapoteo');
      this.rafaga(e.x, e.y, 12, ['#a9d4e2', '#e8f6fa', '#2f6d8c'], { vmin: 0.5, vmax: 2.2, vzmin: 40, vzmax: 90, g: 220, z: 2, tmin: 0.35, tmax: 0.65 });
    } else if (e.tipo === 'contrabandista') {
      Sonido.sonar('levantarse');
      this.rafaga(e.x, e.y, 8, ['#7a3fb0', '#c060f0', '#ffb0f4'], { aditivo: true, vmin: 0.3, vmax: 1, vzmin: 10, vzmax: 30, z: 10, tmin: 0.4, tmax: 0.8 });
    } else {
      Sonido.sonar('emerger');
      const c = Mundo.mapa.colorPolvo || ['#d3ba86', '#bba06e', '#e2cf9f'];
      this.rafaga(e.x, e.y, 9, c, { vmin: 0.5, vmax: 2, vzmin: 30, vzmax: 70, g: 200, z: 2, tmin: 0.3, tmax: 0.55 });
    }
  },
  enBruma(x, y) { return Mundo.intensidadBruma((x - y) * 16) > 0.5; },

  actualizarEnemigo(e, dt) {
    const J = this.J;
    e.t += dt; e.flash -= dt; e.cdAtaque -= dt; e.cdCuchillo -= dt; e.parpadeo -= dt; e.inmune -= dt;
    if (e.parpadeo < -0.15) e.parpadeo = azarEntre(2, 5);
    if (e.vx || e.vy) {
      Mundo.mover(e, e.vx * dt, e.vy * dt, e.r);
      const k = Math.pow(0.004, dt);
      e.vx *= k; e.vy *= k;
      if (Math.abs(e.vx) + Math.abs(e.vy) < 0.05) e.vx = e.vy = 0;
    }
    const dx = J.x - e.x, dy = J.y - e.y, d = Math.hypot(dx, dy) || 0.001;
    const vivo = J.estado !== 'muerto';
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
    const mirar = () => { if (Math.abs(dx - dy) > 0.05) e.ladoX = dx - dy > 0 ? 1 : -1; };
    const lejos = () => {
      if (vivo && d <= 15 && Math.hypot(e.x - e.hx, e.y - e.hy) <= 20) return false;
      e.estado = 'volviendo'; e.t = 0;
      return true;
    };
    // el golpe acierta si sigues a su alcance (dentro de la Bruma pega un 30 % más)
    const golpe = (alcance, mult) => vivo && d <= alcance && this.herirJugador(e.dano * mult * (this.enBruma(e.x, e.y) ? 1.3 : 1), e.nivel);
    switch (e.estado) {
      case 'enterrado':
        if (vivo && d < (e.tipo === 'contrabandista' ? 5.4 : 4.6)) this.despertarNido(e.nido);
        break;
      case 'despertando':
        e.retraso -= dt;
        if (e.retraso <= 0) { e.estado = 'emergiendo'; e.t = 0; this.emerger(e); }
        break;
      case 'emergiendo':
        if (e.t > ({ ahogado: 0.8, contrabandista: 0.35 }[e.tipo] || 0.5)) { e.estado = 'persiguiendo'; e.t = 0; }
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
        const espera = e.tipo === 'ahogado' ? 0.62 : e.tipo === 'contrabandista' ? 0.35 : 0.45;
        if (e.t >= espera / (rapido > 1 ? 1.5 : 1)) {
          e.estado = 'atacando'; e.t = 0;
          if (e.tipo === 'ahogado') {
            Sonido.sonar('agarre');
            if (golpe(1.55, 1)) { J.lento = 1.6; this.numero(J.x, J.y, '¡Lento!', '#7ec8e8', false, 40); }
          } else if (e.tipo === 'contrabandista') {
            Sonido.sonar('cuchillo');
            golpe(1.5, 0.8);
            e.cdCuchillo = 1.5;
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
        if (e.t >= ({ ahogado: 0.45, contrabandista: 0.3 }[e.tipo] || 0.35)) {
          e.estado = 'persiguiendo'; e.t = 0; e.cuchillo = false;
          if (e.tipo === 'ahogado') e.cdAtaque = rapido > 1 ? 0.7 : 1.2;
          else if (e.tipo === 'cangrejo') e.cdAtaque = rapido > 1 ? 0.4 : 0.8;
        }
        break;
      case 'huyendo':
        andar(e.x - dx / d * 3, e.y - dy / d * 3, 3.8);
        if (e.t > 2.4) { e.estado = 'persiguiendo'; e.t = 0; }
        break;
      case 'aturdido':
        if (e.t >= e.aturdidoDur) { e.estado = 'persiguiendo'; e.t = 0; }
        break;
      case 'volviendo':
        andar(e.hx, e.hy, e.tipo === 'ahogado' ? 2.4 : 3.4);
        if (vivo && d < 3.5 && e.t > 1) { e.estado = 'persiguiendo'; e.t = 0; break; }
        if (Math.hypot(e.x - e.hx, e.y - e.hy) < 0.3) { e.estado = 'enterrado'; e.vida = e.vidaMax; e.yaHuyo = false; e.t = 0; }
        break;
      case 'muriendo':
        if (e.t > 0.75) e.borrar = true;
        break;
    }
  },
  // El contrabandista lanza una botella de Bruma adonde estás (un poco por delante si corres); en el suelo se ve dónde caerá.
  lanzarBotella(e) {
    const J = this.J, adelanto = J.moviendo ? 0.6 : 0;
    this.proyectiles.push({ tipo: 'botella', x0: e.x, y0: e.y, x: e.x, y: e.y, z: 18, tx: J.x + J.dir[0] * adelanto, ty: J.y + J.dir[1] * adelanto,
      t: 0, dur: 0.75, dano: e.dano * (this.enBruma(e.x, e.y) ? 1.3 : 1), nivel: e.nivel, elite: e.elite });
    Sonido.sonar('lanzar');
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
    const crit = Math.random() < J.s.crit;
    let dano = J.s.danoBase * mult * azarEntre(0.9, 1.1) * J.s.bruma;
    if (crit) dano *= BAL.critMult;
    dano = Math.max(1, Math.round(dano));
    e.vida -= dano;
    e.flash = 0.1;
    this.numero(e.x, e.y, dano, crit ? '#ff9a3a' : '#f2ece0', crit);
    Sonido.sonar(crit ? 'critico' : 'golpe');
    this.rafaga(e.x, e.y, crit ? 7 : 4, crit ? ['#ffe07a', '#ff9a3a', '#ffffff'] : ['#ffffff', '#ffe9a0'],
      { aditivo: true, vmin: 2, vmax: 5, vzmin: 10, vzmax: 50, tmin: 0.1, tmax: 0.25, z: 10 });
    if (crit) { this.pausaGolpe = 0.05; this.temblor = Math.max(this.temblor, 2); }
    if (o.empuje && e.estado !== 'enganchado') {
      const dx = e.x - (o.ox ?? J.x), dy = e.y - (o.oy ?? J.y), d = Math.hypot(dx, dy) || 1;
      e.vx += dx / d * o.empuje * e.peso; e.vy += dy / d * o.empuje * e.peso;
    }
    if ((e.estado === 'preparando' || e.estado === 'apuntando') && !e.elite && e.tipo !== 'capitan' && o.interrumpe) {
      e.estado = 'persiguiendo'; e.t = 0; e.cdAtaque = Math.max(e.cdAtaque, 0.3); e.cuchillo = false;
    }
    J.sinCombate = 0;
    if (e.vida <= 0) this.matar(e);
    return true;
  },
  matar(e) {
    const J = this.J;
    if (e.tipo === 'capitan') { this.caerCapitan(e); return; }
    e.vida = 0; e.estado = 'muriendo'; e.t = 0; e.vx *= 0.3; e.vy *= 0.3;
    e.nido.vivos--;
    Sonido.sonar('muerte');
    // sin sangre: se deshace en jirones de bruma que suben
    this.rafaga(e.x, e.y, e.elite ? 16 : 9, ['#c0a0e0', '#8a62b0', '#e4d4f6'], { vmin: 0.15, vmax: 0.7, vzmin: 4, vzmax: 14, g: -16, tmin: 0.8, tmax: 1.4, z: e.tipo === 'cangrejo' ? 6 : 12, tam: 2 });
    let xp = BAL.xpEnemigo(e.nivel) * TIPOS_ENEMIGO[e.tipo].xp * (e.elite ? BAL.elite.xp : 1);
    if (J.nivel - e.nivel >= 5) xp *= 0.1;
    this.ganarXP(xp);
    const clave = e.tipo + 's';
    this.contador[clave] = (this.contador[clave] || 0) + 1;
    if (this.contador.cangrejos + (this.contador.ahogados || 0) + (this.contador.contrabandistas || 0) === 2) {
      this.consejo('habilidades', 'Los botones de colores son habilidades: gastan Luz', 'Las teclas 1, 2, 3 y 4 son habilidades: gastan Luz', 5);
    }
    this.progresoMision('matar', e.tipo);
    if (e.elite) {
      this.contador.elites++;
      this.progresoMision('elite');
      if (e.mods.includes('explosivo')) this.efectos.push({ tipo: 'explosion', x: e.x, y: e.y, t: 0, dur: 1.0, dano: e.dano, nivel: e.nivel });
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
    this.temblor = Math.max(this.temblor, 2.5);
    if (J.vida <= 0) this.morir();
    else if (J.vida < J.s.vidaMax * 0.35 && J.pociones > 0) this.consejo('pocion', 'Te queda poca vida: toca la poción roja de la izquierda', 'Te queda poca vida: pulsa Q para beber una poción');
    return true;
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
    J.cdAtaque -= dt; J.cdEsquiva -= dt; J.cdPocion -= dt; J.invul -= dt; J.flash -= dt; J.lento -= dt;
    for (let i = 0; i < J.cdHab.length; i++) J.cdHab[i] -= dt;
    if (J.tEscudo > 0 && (J.tEscudo -= dt) <= 0) J.escudo = 0;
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

    this.accion = this.buscarAccion();
    if (this.accion && this.accion.tipo === 'hablar') this.consejo('hablar', 'Toca el botón grande para hablar', 'Pulsa E (o J) para hablar', 4);
    if (ord.accion && this.interactuar()) return;
    if (!seguro) {
      if (ord.pocion) this.beberPocion();
      if (ord.esquivar) this.esquivar(ord.mover);
      for (let i = 0; i < HABILIDADES.length; i++) if (ord.habilidad[i]) this.lanzar(i);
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

    // atacar: apunta solo al enemigo más cercano y, si está lejos, se acerca a él
    J.acercando = false;
    if (ord.atacar && J.estado === 'normal' && !seguro) {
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
    J.estado = 'golpeando'; J.t = 0;
    J.durGolpe = Math.min(0.32, 0.62 / s.velAtq);
    J.impacto = J.durGolpe * 0.42;
    J.golpeHecho = false;
    J.cdAtaque = 1 / s.velAtq;
    const fam = FAMILIAS[J.arma.fam];
    if (fam.distancia) return;
    Sonido.sonar('tajo');
    this.efectos.push({ tipo: 'tajo', x: J.x, y: J.y, ang: Math.atan2(J.dir[1], J.dir[0]), arco: fam.arco, radio: fam.alcance * 0.85, t: 0, dur: J.durGolpe * 0.9 });
  },
  resolverGolpe() {
    const J = this.J, fam = FAMILIAS[J.arma.fam];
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
    const J = this.J;
    let tocados = 0;
    for (const e of this.enemigos) {
      if (this.despierto(e) && this.dist(J, e) <= 2.1 + e.r && this.danar(e, 0.9, { empuje: 4.5, interrumpe: true })) tocados++;
    }
    if (tocados) this.temblor = Math.max(this.temblor, 2);
  },
  lanzar(i) {
    const J = this.J, h = HABILIDADES[i];
    if (J.estado === 'esquivando' || J.estado === 'muerto') return;
    if (J.cdHab[i] > 0) { Sonido.sonar('vacio'); return; }
    if (J.luz < h.coste) {
      Sonido.sonar('vacio');
      if (!this.avisos.some(a => a.texto === 'Falta Luz')) this.aviso('Falta Luz', '#ffd75e', 1.2);
      return;
    }
    if (h.id === 'remolino') {
      J.estado = 'remolino'; J.t = 0; J.impactos = 0;
      this.efectos.push({ tipo: 'anillo', x: J.x, y: J.y, t: 0, dur: 0.45 });
      Sonido.sonar('remolino');
    } else if (h.id === 'rayo') {
      const obj = this.objetivoCercano(8, J.objetivo);
      if (obj) { const d = this.dist(J, obj) || 1; this.orientar((obj.x - J.x) / d, (obj.y - J.y) / d); }
      const [dx, dy] = J.dir, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, largo = 7;
      J.estado = 'lanzando'; J.t = 0;
      for (const e of this.enemigos) {
        if (!this.despierto(e)) continue;
        const ex = e.x - J.x, ey = e.y - J.y, p = ex * ux + ey * uy;
        if (p < 0 || p > largo + e.r) continue;
        if (Math.abs(ex * uy - ey * ux) <= 0.55 + e.r) this.danar(e, 2.2, { empuje: 1.6, interrumpe: true });
      }
      this.efectos.push({ tipo: 'rayo', x: J.x, y: J.y, ux, uy, largo, t: 0, dur: 0.38 });
      for (let k = 0; k < 14; k++) {
        const p = Math.random() * largo;
        this.particula(J.x + ux * p, J.y + uy * p, 12 + Math.random() * 6, azarEntre(-0.5, 0.5), azarEntre(-0.5, 0.5), azarEntre(5, 25),
          azarEntre(0.3, 0.6), Math.random() > 0.5 ? '#fff6d2' : '#ffd75e', { aditivo: true });
      }
      Sonido.sonar('rayo');
      this.temblor = Math.max(this.temblor, 1.5);
    } else if (h.id === 'gancho') {
      const obj = this.objetivoCercano(6.5, J.objetivo);
      if (!obj) {
        Sonido.sonar('vacio');
        if (!this.avisos.some(a => a.texto === 'Ningún enemigo cerca')) this.aviso('Ningún enemigo cerca', '#c8c8c8', 1.2);
        return;
      }
      const d = this.dist(J, obj) || 1;
      this.orientar((obj.x - J.x) / d, (obj.y - J.y) / d);
      this.proyectiles.push({ tipo: 'gancho', x: J.x, y: J.y, obj, fase: 'ida', t: 0 });
      J.estado = 'lanzando'; J.t = 0;
      Sonido.sonar('gancho');
    } else if (h.id === 'escudo') {
      // no detiene al personaje: se lanza mientras caminas o atacas
      J.escudoMax = J.escudo = Math.round(J.s.vidaMax * ESCUDO_LUZ.parte);
      J.tEscudo = ESCUDO_LUZ.dur;
      this.efectos.push({ tipo: 'escudo', x: J.x, y: J.y, t: 0, dur: 0.5 });
      this.rafaga(J.x, J.y, 14, ['#ffe07a', '#fff6d2', '#ffb84a'], { aditivo: true, vmin: 0.5, vmax: 1.6, vzmin: 20, vzmax: 60, z: 4, tmin: 0.4, tmax: 0.8 });
      Sonido.sonar('escudoLuz');
    }
    J.luz -= h.coste;
    J.cdHab[i] = h.cd;
  },
  esquivar(mov) {
    const J = this.J;
    if (J.cdEsquiva > 0 || J.estado === 'muerto' || J.estado === 'esquivando') return;
    const L = Math.hypot(mov[0], mov[1]);
    const dir = L > 0.1 ? [mov[0] / L, mov[1] / L] : J.dir;
    if (L > 0.1) this.orientar(dir[0], dir[1]);
    J.estado = 'esquivando'; J.t = 0; J.esqDir = dir; J.invul = Math.max(J.invul, 0.3); J.cdEsquiva = 0.9;
    Sonido.sonar('esquiva');
  },
  beberPocion() {
    const J = this.J;
    if (J.pociones <= 0) { Sonido.sonar('vacio'); this.aviso('No te quedan pociones', '#ff7a7a', 1.4); return; }
    if (J.cdPocion > 0 || J.vida >= J.s.vidaMax) return;
    J.pociones--;
    J.cdPocion = 1;
    const cura = Math.round(J.s.vidaMax * 0.4);
    J.vida = Math.min(J.s.vidaMax, J.vida + cura);
    this.numero(J.x, J.y, '+' + cura, '#7aff8a', false, 32);
    this.rafaga(J.x, J.y, 12, ['#ff6a6a', '#7aff8a', '#ffffff'], { aditivo: true, vmin: 0.3, vmax: 1, vzmin: 20, vzmax: 45, tmin: 0.4, tmax: 0.8, z: 4 });
    Sonido.sonar('pocion');
  },

  // ---------------------------------------------------------------- muerte y balizas
  morir() {
    const J = this.J;
    J.vida = 0; J.estado = 'muerto'; J.t = 0; J.escudo = 0; J.tEscudo = 0;
    J.perdida = Math.floor(J.doblones * 0.1);
    J.doblones -= J.perdida;
    Sonido.sonar('caer');
    this.anunciar('Has caído', 'Vuelves a la última baliza encendida', '#ff6a5a', 2.8);
    for (const e of this.enemigos) if (this.despierto(e) && e.estado !== 'muriendo') { e.estado = 'volviendo'; e.t = 0; }
  },
  reaparecer() {
    const J = this.J, ref = J.balizaActual, pos = this.junto(ref);
    // caer contra el Capitán: la pelea vuelve a empezar desde el principio
    const jefe = this.enemigos.find(e => e.tipo === 'capitan' && e.estado !== 'esperando' && e.estado !== 'muriendo');
    if (jefe) this.reiniciarJefe(jefe);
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
        if (d < 1.9 && amenaza && b.progreso === 0 && !this.avisos.some(a => a.texto.startsWith('Acaba'))) this.aviso('Acaba con los cangrejos cercanos para encenderla', '#c8c8c8', 1.6);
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
    if (b.despeja) {
      Mundo.limiteBrumaObjetivo = 1000;
      this.anunciar('La Bruma retrocede', 'La luz de la baliza despeja el este de la playa', '#ffe07a');
    } else this.anunciar('Baliza encendida', 'Aquí reaparecerás si caes', '#ffe07a');
    this.progresoMision('baliza', Mundo.id);
    this.guardar();
  },

  // ---------------------------------------------------------------- botín
  // rareza: si se pide una en concreto ('raro'); si no, mágico con probabilidad probMagico y si no, común.
  generarArma(nivel, probMagico, rareza = null) {
    const fam = elegirPeso(PESO_FAMILIA), F = FAMILIAS[fam];
    let base = F.nombre;
    if (fam === 'espada' && nivel >= 4 && Math.random() < 0.5) base = 'Sable de contrabandista';
    if (!rareza) rareza = Math.random() < probMagico ? 'magico' : 'comun';
    let dano = BAL.danoArma(nivel) * F.mult * azarEntre(0.9, 1.1);
    const ids = Object.keys(AFIJOS).sort(() => Math.random() - 0.5), afijos = [];
    const n = rareza === 'raro' ? 3 : rareza === 'magico' ? (Math.random() < 0.35 ? 2 : 1) : 0;
    for (let k = 0; k < n; k++) afijos.push({ id: ids[k], v: AFIJOS[ids[k]].tirar(nivel) });
    let nombre = base;
    if (rareza === 'magico') nombre = base + ' ' + AFIJOS[afijos[0].id][F.g];
    if (rareza === 'raro') {
      // los raros pegan algo más y tienen nombre propio: «Colmillo de la Marea»
      dano *= azarEntre(1.05, 1.15);
      nombre = NOMBRES_RARO[0][azarEntero(0, NOMBRES_RARO[0].length - 1)] + ' ' + NOMBRES_RARO[1][azarEntero(0, NOMBRES_RARO[1].length - 1)];
    }
    return { fam, nombre, rareza, nivel, dano: Math.max(1, Math.round(dano)), afijos, id: idObjeto++ };
  },
  // Un objeto legendario: siempre el mismo nombre, los mismos números y su poder único.
  // Tras vencer al Capitán, la Bruma se retira de la Costa: sin zona morada ni enemigos reforzados por ella.
  despejarCosta(m) {
    m.despejada = !!this.jefes.capitan;
    m.bruma = !m.despejada;
    Mundo.bruma = m.bruma;
  },
  // El dibujo de un arma: los legendarios tienen el suyo (el Ancla), el resto el de su familia.
  iconoArma(it) { return this.SP.armas[it.leg ? LEGENDARIOS[it.leg].icono : FAMILIAS[it.fam].icono]; },
  crearLegendario(id) {
    const L = LEGENDARIOS[id];
    return { fam: L.fam, nombre: L.nombre, rareza: 'legendario', leg: id, nivel: L.nivel, dano: Math.round(BAL.danoArma(L.nivel) * L.mult),
      afijos: L.afijos.map(([a, v]) => ({ id: a, v })), id: idObjeto++ };
  },
  soltar(tipo, valor, x, y) {
    let tx = x, ty = y;
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.1, cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r;
      if (Mundo.libre(cx, cy, 0.2) && Mundo.terreno(cx, cy) >= 2) { tx = cx; ty = cy; break; }
    }
    this.suelo.push({ tipo, valor, x: tx, y: ty, x0: x, y0: y, t: 0, noRecoger: false });
    if (this.suelo.length > 70) {
      const i = this.suelo.findIndex(o => o.tipo !== 'arma' || o.valor.rareza === 'comun');
      if (i >= 0) this.suelo.splice(i, 1);
    }
    if (tipo === 'arma') Sonido.sonar({ magico: 'magico', raro: 'raro', legendario: 'legendario' }[valor.rareza] || 'objeto');
  },
  soltarBotin(e) {
    const bruma = this.enBruma(e.x, e.y);
    if (e.elite || Math.random() < 0.5) this.soltar('doblones', Math.round((azarEntero(2, 5) + e.nivel * azarEntero(1, 3)) * (e.elite ? 3 : 1)), e.x, e.y);
    if (Math.random() < (e.elite ? 0.4 : 0.07)) this.soltar('pocion', 1, e.x, e.y);
    const n = e.elite ? azarEntero(1, 3) : (Math.random() < BAL.probObjeto * (bruma ? 1.5 : 1) ? 1 : 0);
    for (let k = 0; k < n; k++) this.soltar('arma', this.generarArma(e.nivel, bruma ? 0.4 : BAL.probMagico), e.x, e.y);
  },
  recoger() {
    const J = this.J;
    for (const o of this.suelo) {
      if (o.t < 0.45 || o.recogido) continue;
      const d = this.dist(J, o);
      if (o.noRecoger) { if (d > 1.6) o.noRecoger = false; continue; }
      if (o.tipo !== 'arma' && d < 1.8 && d > 0.5) { o.x += (J.x - o.x) * 0.25; o.y += (J.y - o.y) * 0.25; }
      if (d > (o.tipo === 'arma' ? 1 : 0.8) || J.estado === 'muerto') continue;
      if (o.tipo === 'doblones') {
        J.doblones += o.valor; o.recogido = true;
        this.numero(J.x, J.y, '+' + o.valor, '#f2d23c', false, 30);
        Sonido.sonar('monedas');
      } else if (o.tipo === 'pocion') {
        if (J.pociones >= 5) continue;
        J.pociones++; o.recogido = true;
        Sonido.sonar('recoger');
        this.aviso('Poción', '#ff7a7a', 1.4);
      } else if (o.tipo === 'arma') {
        if (J.bolsa.length >= 12) {
          if (!this.avisos.some(a => a.texto.startsWith('Bolsa llena'))) this.aviso('Bolsa llena: tira algo desde la bolsa', '#ff7a7a', 2);
          continue;
        }
        J.bolsa.push(o.valor); o.recogido = true;
        Sonido.sonar('recoger');
        this.aviso(o.valor.nombre, RAREZAS[o.valor.rareza].color, 2.4);
        this.consejo('bolsa', 'Toca la bolsa, arriba a la derecha, para ver tus armas', 'Pulsa B para abrir la bolsa y ver tus armas', 5);
        this.ofrecer(o.valor);
        this.guardar();
      }
    }
    this.suelo = this.suelo.filter(o => !o.recogido);
  },
  ofrecer(item) {
    const J = this.J;
    if (item.nivel > J.nivel) return;
    const mejora = this.calcular(item).dps - J.s.dps;
    if (mejora > 0.05 && (!this.oferta || this.calcular(this.oferta.item).dps < this.calcular(item).dps)) this.oferta = { item, mejora, t: 7 };
  },
  equipar(item) {
    const J = this.J, i = J.bolsa.indexOf(item);
    if (i < 0 || item.nivel > J.nivel) return false;
    J.bolsa[i] = J.arma;
    J.arma = item;
    this.recalcular();
    if (this.oferta && this.oferta.item === item) this.oferta = null;
    Sonido.sonar('recoger');
    this.guardar();
    return true;
  },
  tirar(item) {
    const J = this.J, i = J.bolsa.indexOf(item);
    if (i < 0) return;
    J.bolsa.splice(i, 1);
    this.suelo.push({ tipo: 'arma', valor: item, x: J.x + 0.3, y: J.y + 0.3, x0: J.x, y0: J.y, t: 0.5, noRecoger: true });
    if (this.oferta && this.oferta.item === item) this.oferta = null;
    this.guardar();
  },

  // ---------------------------------------------------------------- experiencia y misiones
  ganarXP(n) {
    const J = this.J;
    J.xp += n;
    let subio = false;
    while (J.xp >= BAL.xpNivel(J.nivel) && J.nivel < 60) { J.xp -= BAL.xpNivel(J.nivel); J.nivel++; J.puntos += PUNTOS_NIVEL; subio = true; }
    if (subio) {
      this.recalcular();
      J.vida = J.s.vidaMax; J.luz = J.s.luzMax;
      Sonido.sonar('nivel');
      this.anunciar('¡Nivel ' + J.nivel + '!', J.puntos + ' puntos de atributo para repartir', '#ffd75e', 2.6);
      this.consejo('atributos', 'Toca tu nivel, arriba a la izquierda, para repartir los puntos', 'Pulsa C o haz clic en tu nivel para repartir los puntos', 6);
      this.efectos.push({ tipo: 'nivel', x: J.x, y: J.y, t: 0, dur: 1.4 });
      this.rafaga(J.x, J.y, 30, ['#ffe07a', '#fff6d2', '#ffb84a'], { aditivo: true, vmin: 0.2, vmax: 1.2, vzmin: 40, vzmax: 120, z: 2, tmin: 0.6, tmax: 1.3 });
      for (const it of J.bolsa) this.ofrecer(it);
      this.guardar();
    }
  },
  progresoMision(tipo, dato) {
    const m = MISIONES[this.mision];
    if (!m || m.tipo !== tipo || (m.dato && m.dato !== dato)) return;
    this.progreso++;
    if (this.progreso >= m.meta) {
      const J = this.J;
      Sonido.sonar('mision');
      this.aviso('Misión cumplida: ' + m.texto, '#ffd75e', 3.5);
      if (m.doblones) this.aviso('+' + textoDoblones(m.doblones), '#f2d23c', 3.5);
      J.doblones += m.doblones;
      if (m.arma) {
        const a = this.generarArma(J.nivel, 1);
        this.soltar('arma', a, J.x, J.y);
      }
      this.mision++;
      this.progreso = 0;
      const sig = MISIONES[this.mision];
      this.anotarBalizas();
      if (sig && sig.tipo === 'baliza') this.progreso = (this.registroBalizas.costa || []).filter((on, i) => i > 0 && on).length;
      if (sig && sig.tipo === 'llegar' && Mundo.id === sig.dato) this.progreso = sig.meta;
      this.ganarXP(m.xp);
      if (sig && this.progreso >= sig.meta) { this.progreso = sig.meta - 1; this.progresoMision(sig.tipo, sig.dato); }
      this.guardar();
    }
  },

  // ---------------------------------------------------------------- guardar (solo en este navegador)
  guardar() {
    const J = this.J;
    if (!J || !Mundo.mapa) return;
    this.anotarBalizas();
    try {
      localStorage.setItem(CLAVE_GUARDADO, JSON.stringify({
        v: 3, nombre: J.nombre, nivel: J.nivel, xp: J.xp, attr: J.attr, puntos: J.puntos,
        doblones: J.doblones, pociones: J.pociones, arma: J.arma, bolsa: J.bolsa, baul: J.baul,
        mapa: Mundo.id, balizas: this.registroBalizas, balizaActual: J.balizaActual, semillas: this.semillas, jefes: this.jefes,
        mision: this.mision, progreso: this.progreso, contador: this.contador, ayuda: this.ayuda,
      }));
    } catch (e) { /* sin almacenamiento: se juega igual */ }
  },
  leerGuardado() {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE_GUARDADO));
      if (!g || ![1, 2, 3].includes(g.v)) return null;
      return g.v < 3 ? this.convertirGuardado(g) : g;
    } catch (e) { return null; }
  },
  // Las partidas de la fase 1 eran solo de la Costa: sus balizas pasan a la Costa y las misiones se corren dos
  // puestos (las dos primeras, hablar con la abuela y salir a la Costa, ya están hechas).
  convertirGuardado(g) {
    return Object.assign({}, g, {
      v: 3, mapa: 'costa', baul: [], balizas: { costa: g.balizas || [true, false, false] },
      balizaActual: { mapa: 'costa', i: g.balizaActual || 0 }, mision: (g.mision || 0) + 2,
    });
  },
  borrarGuardado() { try { localStorage.removeItem(CLAVE_GUARDADO); } catch (e) { /* nada */ } },
  aplicarGuardado(g) {
    const J = this.J;
    J.nivel = g.nivel; J.xp = g.xp; J.doblones = g.doblones; J.pociones = g.pociones;
    J.nombre = g.nombre || '';
    // Las partidas de la versión 1 subían todos los atributos a la vez: se convierten a puntos ya repartidos.
    for (const a of ATRIBUTOS) J.attr[a.id] = g.attr && g.attr[a.id] ? g.attr[a.id] : ATRIBUTO_INICIAL + g.nivel - 1;
    J.puntos = g.puntos || 0;
    J.arma = g.arma; J.bolsa = g.bolsa || []; J.baul = g.baul || [];
    for (const it of [J.arma, ...J.bolsa, ...J.baul]) idObjeto = Math.max(idObjeto, (it.id || 0) + 1);
    this.registroBalizas = g.balizas || {};
    // se reaparece junto a la última baliza tocada, si sigue encendida (la del pueblo siempre lo está)
    const b = g.balizaActual, r = b && this.registroBalizas[b.mapa];
    const valida = b && (b.mapa === 'calanieve' || (r ? r[b.i] : b.i === 0));
    J.balizaActual = valida ? { mapa: b.mapa, i: b.i } : { mapa: 'calanieve', i: 0 };
    this.mision = Math.min(g.mision || 0, MISIONES.length); this.progreso = g.progreso || 0;
    this.contador = g.contador || { cangrejos: 0, elites: 0 };
    this.semillas = Object.assign({}, g.semillas);
    this.jefes = Object.assign({}, g.jefes);
  },

  // ---------------------------------------------------------------- bucle
  actualizar(dt, ord) {
    this.tiempo += dt;
    if (this.viaje) {
      this.actualizarViaje(dt);
      ord = ORDEN_QUIETO;
      if (this.viaje && this.viaje.preparando && !this.viaje.hecho) return;
    }
    if (this.pausaGolpe > 0) { this.pausaGolpe -= dt; dt *= 0.1; }
    Mundo.actualizar(dt);
    this.actualizarJugador(dt, ord);
    if (Mundo.mapa.revelar) Mundo.mapa.revelar(this.J.x, this.J.y);
    this.actualizarChispa(dt);
    if (Mundo.npcs.length) this.actualizarVecinos(dt);
    if (Mundo.humos.length) this.humear(dt);
    for (const e of this.enemigos) this.actualizarEnemigo(e, dt);
    this.actualizarArena(dt);
    this.separar();
    this.enemigos = this.enemigos.filter(e => !e.borrar);
    this.actualizarProyectiles(dt);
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
          Sonido.sonar('botella');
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
            if (this.danar(o, 0.8, {}) && o.vida > 0 && o.tipo !== 'capitan') { o.estado = 'enganchado'; o.t = 0; o.vx = o.vy = 0; } else p.obj = null;
          } else { p.x += dx / d * v; p.y += dy / d * v; }
        } else {
          const dx = J.x - p.x, dy = J.y - p.y, d = Math.hypot(dx, dy), v = 17 * dt;
          const parada = p.obj ? 1.05 : 0.2;
          if (d <= parada + v || p.t > 1.6) {
            if (p.obj && p.obj.estado === 'enganchado') { p.obj.estado = 'aturdido'; p.obj.t = 0; p.obj.aturdidoDur = 1.5; }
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
      }
    }
    this.proyectiles = this.proyectiles.filter(p => !p.fin);
  },
};
