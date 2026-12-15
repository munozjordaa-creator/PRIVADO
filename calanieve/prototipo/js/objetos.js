'use strict';
/* Los objetos y el equipo (capítulos 7 a 9 del manual): los trece huecos del personaje, cómo se genera cada
   objeto con su rareza y sus bonificaciones, lo que da puesto, lo que cae de los enemigos, las tiendas y el
   aspecto del personaje según lo que lleva. Se suma al objeto Juego de juego.js. */

const GENERO = { m: 0, f: 1, mp: 2, fp: 3 };
const TIPO_PIEZA = {
  escudo: 'Escudo · mano izquierda', farol: 'Farol · mano izquierda', cabeza: 'Para la cabeza', hombros: 'Hombreras',
  pecho: 'Para el pecho', capa: 'Capa', guantes: 'Guantes', cinturon: 'Cinturón', pantalones: 'Pantalones', botas: 'Botas',
  amuleto: 'Amuleto', anillo: 'Anillo',
};
// Qué pide cada tienda: Baldomero forja armas, escudos y armaduras; Remedios vende ropa, joyas y faroles.
const TIENDAS = {
  herrero: { nombre: 'Herrería de Baldomero', clases: ['arma', 'arma', 'arma', 'arma', 'arma', 'escudo', 'cabeza', 'hombros', 'pecho', 'guantes', 'cinturon', 'pantalones', 'botas'],
    mats: new Set(['cuero', 'cueroLiso', 'cueroOscuro', 'hierro', 'madera']) },
  tendera: { nombre: 'El puesto de Remedios', clases: ['cabeza', 'pecho', 'capa', 'guantes', 'cinturon', 'pantalones', 'botas', 'amuleto', 'anillo', 'anillo', 'farol'],
    mats: new Set(['lana', 'lanaAzul', 'lona', 'faena', 'gastado', 'hule', 'cuerda', 'concha', 'hueso', 'cobre', 'laton', 'madera', undefined]) },
  // las de Robledo (fase 3b): el hierro bueno de Fermín y la ropa de cazador de Leonor, siempre de nivel 10 o más
  herreroRobledo: { nombre: 'Herrería de Fermín', nivelMin: 10,
    clases: ['arma', 'arma', 'arma', 'arma', 'arma', 'escudo', 'cabeza', 'hombros', 'pecho', 'guantes', 'pantalones', 'botas'],
    mats: new Set(['hierroForjado', 'cueroCurtido']) },
  mercadoRobledo: { nombre: 'El mercado de Leonor', nivelMin: 10,
    clases: ['cabeza', 'pecho', 'capa', 'guantes', 'cinturon', 'pantalones', 'botas', 'amuleto', 'anillo', 'anillo', 'farol'],
    mats: new Set(['lanaVerde', 'cueroCurtido', 'hueso', undefined]) },
};
// Las tiendas vacías (se llenan al entrar en un pueblo).
const tiendasVacias = () => Object.fromEntries(Object.keys(TIENDAS).map(id => [id, []]));
const elegirDe = lista => lista[azarEntero(0, lista.length - 1)];
// El farol de barco es el de aceite pintado de latón (cambia el hierro del dibujo por latón).
const LATON = { '90,95,107': '#d0a040', '58,62,72': '#8a5a1a' };
const MAPA_LATON = c => { const k = LATON[c.slice(0, 3).join()]; return k ? hex(k) : c; };
// El Colmillo de la Bestia es la daga, pero de hueso: la hoja de marfil, el puño de cuero negro y la guarda morada.
const COLMILLO = { '238,241,245': '#f2e8cc', '185,192,202': '#c8b48c', '232,192,80': '#a060f0', '122,74,42': '#2e2030' };
const MAPA_COLMILLO = c => { const k = COLMILLO[c.slice(0, 3).join()]; return k ? hex(k) : c; };

Object.assign(Juego, {
  tiendas: tiendasVacias(),

  // ---------------------------------------------------------------- qué es cada objeto
  esArma(it) { return !!(it && FAMILIAS[it.fam]); },
  base(it) { return FAMILIAS[it.fam] || PIEZAS[it.fam]; },
  // La clase decide qué bonificaciones puede traer: arma, escudo, farol, cabeza, pecho, anillo...
  clase(it) { if (this.esArma(it)) return 'arma'; const P = PIEZAS[it.fam]; return P.clase || P.hueco; },
  dosManos(it) { return this.esArma(it) && FAMILIAS[it.fam].manos === 2; },
  tipoObjeto(it) { return this.esArma(it) ? FAMILIAS[it.fam].tipo : TIPO_PIEZA[this.clase(it)]; },
  legendario(it) { return it.leg ? LEGENDARIOS[it.leg] : null; },

  // El dibujo de un objeto en la bolsa (24×24): el de su familia, pintado con su material.
  iconoObjeto(it) {
    const L = this.legendario(it);
    if (this.esArma(it)) return this.SP.armas[L ? L.icono : FAMILIAS[it.fam].icono];
    const P = PIEZAS[it.fam], icono = L ? L.icono : P.icono, mat = L && L.mat ? L.mat : P.mat;
    if (P.arte && !L) return this.SP.armas[icono];
    const k = icono + ':' + mat;
    let cv = this._iconos.get(k);
    if (!cv) {
      cv = sprite(ICONOS_EQUIPO[icono].map(f => f.padEnd(22, '.')), Object.assign({}, COLOR_FIJO, MATERIAL[mat]));
      this._iconos.set(k, cv);
    }
    return cv;
  },
  _iconos: new Map(),
  // Su dibujo pequeño en el suelo.
  sueloObjeto(it) {
    const L = this.legendario(it);
    if (this.esArma(it)) return this.SP.suelo[L ? L.suelo : it.fam];
    const P = PIEZAS[it.fam], clase = this.clase(it), mat = L && L.mat ? L.mat : P.mat;
    const k = 'suelo:' + clase + ':' + mat;
    let cv = this._iconos.get(k);
    if (!cv) {
      cv = sprite(SUELO_EQUIPO[clase], Object.assign({}, COLOR_FIJO, MATERIAL[mat] || MATERIAL.hierro));
      this._iconos.set(k, cv);
    }
    return cv;
  },

  // ---------------------------------------------------------------- crear objetos
  // Una rareza al azar con las frecuencias del capítulo 7; suerte la multiplica (élites, cofres, la Bruma...).
  tirarRareza(suerte = 1) {
    const r = Math.random();
    let acc = 0;
    for (const k of ['legendario', 'epico', 'raro', 'magico']) {
      acc += FRECUENCIA[k] * (k === 'magico' ? Math.min(2, suerte) : suerte);
      if (r < acc) return k;
    }
    return 'comun';
  },
  // Un objeto cualquiera de ese nivel. o: { clase, rareza, fam, filtro (qué bases valen), suerte }.
  generarObjeto(nivel, o = {}) {
    nivel = Math.max(1, Math.round(nivel));
    const clase = o.clase || elegirPeso(PESO_CLASE);
    let rareza = o.rareza || this.tirarRareza(o.suerte || 1);
    if (rareza === 'legendario') rareza = 'epico';
    if (rareza === 'comun' && SIN_COMUN.has(clase)) rareza = 'magico';
    const it = clase === 'arma' ? this.nuevaArma(nivel, o.fam) : this.nuevaPieza(nivel, clase, o.filtro);
    it.rareza = rareza;
    it.id = idObjeto++;
    const n = { magico: Math.random() < 0.35 ? 2 : 1, raro: azarEntero(3, 4), epico: 5 }[rareza] || 0;
    const ids = Object.keys(AFIJOS).filter(id => AFIJOS[id].en.includes(clase)).sort(() => Math.random() - 0.5);
    it.afijos = ids.slice(0, n).map(id => ({ id, v: AFIJOS[id].tirar(nivel, clase) }));
    // los épicos llevan una bonificación el doble de fuerte; raros y épicos, además, pegan o protegen algo más
    if (rareza === 'epico' && it.afijos.length) { const a = elegirDe(it.afijos); a.v *= 2; a.doble = true; }
    const extra = { raro: azarEntre(1.05, 1.15), epico: azarEntre(1.15, 1.25) }[rareza] || 1;
    if (it.dano) it.dano = Math.max(1, Math.round(it.dano * extra));
    if (it.def) it.def = Math.max(1, Math.round(it.def * extra));
    it.nombre = this.nombrar(it, clase);
    return it;
  },
  nuevaArma(nivel, fam) {
    fam = fam || elegirPeso(PESO_FAMILIA);
    const F = FAMILIAS[fam], it = { fam, base: F.nombre, nivel, dano: Math.max(1, Math.round(BAL.danoArma(nivel) * F.mult * azarEntre(0.9, 1.1))) };
    if (nivel >= 10 && ARMAS_HIERRO[fam]) [it.base, it.g] = ARMAS_HIERRO[fam];
    else if (fam === 'espada' && nivel >= 4 && Math.random() < 0.5) { it.base = 'Sable de contrabandista'; it.capa = 'sable'; }
    return it;
  },
  // La pieza: a menudo la mejor que permite el nivel (cuero, luego hierro viejo); si no, otra de las que caben.
  nuevaPieza(nivel, clase, filtro) {
    const de = k => (PIEZAS[k].clase || PIEZAS[k].hueco) === clase && !PIEZAS[k].conjunto;
    let ids = Object.keys(PIEZAS).filter(k => de(k) && PIEZAS[k].nivel <= nivel && (!filtro || filtro(PIEZAS[k])));
    if (!ids.length) ids = Object.keys(PIEZAS).filter(k => de(k) && (!filtro || filtro(PIEZAS[k])));
    if (!ids.length) ids = Object.keys(PIEZAS).filter(de);
    ids.sort((a, b) => PIEZAS[b].nivel - PIEZAS[a].nivel);
    const fam = Math.random() < 0.6 ? ids[0] : elegirDe(ids), P = PIEZAS[fam], it = { fam, base: P.nombre, nivel };
    if (P.def) it.def = Math.max(1, Math.round(BAL.defensa(nivel) * P.def * azarEntre(0.9, 1.1)));
    if (P.luz) it.luz = Math.round((6 + 2 * nivel) * P.luz);
    return it;
  },
  nombrar(it, clase) {
    if (it.rareza === 'comun') return it.base;
    if (it.rareza === 'magico') return it.base + ' ' + AFIJOS[it.afijos[0].id].adj[GENERO[it.g || this.base(it).g] || 0];
    // desde el nivel 10 (el bosque), los nombres casi siempre son de bosque; antes, de mar
    const bosque = it.nivel >= 10 && Math.random() < 0.8;
    if (it.rareza === 'raro') {
      const lista = clase === 'arma' ? NOMBRES_RARO.arma : clase === 'amuleto' || clase === 'anillo' ? NOMBRES_RARO.joya : NOMBRES_RARO.armadura;
      return elegirDe(lista) + ' ' + elegirDe(bosque ? NOMBRES_RARO.finalBosque : NOMBRES_RARO.final);
    }
    return elegirDe(bosque ? NOMBRES_EPICO_BOSQUE : NOMBRES_EPICO);
  },
  // Un objeto legendario: siempre el mismo nombre, los mismos números y su poder único.
  crearLegendario(id) {
    const L = LEGENDARIOS[id];
    const it = { fam: L.fam, nombre: L.nombre, base: L.nombre, rareza: 'legendario', leg: id, nivel: L.nivel,
      afijos: L.afijos.map(([a, v]) => ({ id: a, v })), id: idObjeto++ };
    if (FAMILIAS[L.fam]) it.dano = Math.round(BAL.danoArma(L.nivel) * L.mult);
    else if (PIEZAS[L.fam].def) it.def = Math.round(BAL.defensa(L.nivel) * PIEZAS[L.fam].def * L.def);
    return it;
  },
  // Una pieza de conjunto: su nombre, su nivel y sus bonificaciones son siempre los mismos; protege algo más que una
  // pieza mágica de su nivel.
  crearPiezaConjunto(fam) {
    const P = PIEZAS[fam];
    const it = { fam, nombre: P.nombre, base: P.nombre, rareza: 'conjunto', conjunto: P.conjunto, nivel: P.nivel,
      afijos: P.afijos.map(([a, v]) => ({ id: a, v })), id: idObjeto++ };
    if (P.def) it.def = Math.round(BAL.defensa(P.nivel) * P.def * 1.2);
    return it;
  },
  // Lo que regala un vecino al cumplir una misión: un legendario o una pieza de conjunto.
  crearRegalo(id) { const it = LEGENDARIOS[id] ? this.crearLegendario(id) : this.crearPiezaConjunto(id); it.regalo = true; return it; },
  // Lo que no se puede volver a conseguir: el botín propio de un jefe (el ancla del Capitán, el Colmillo de la Bestia)
  // y los regalos de las misiones.
  irrepetible(it) { return !!it && (!!it.regalo || it.leg === 'ancla' || !!(it.leg && LEGENDARIOS[it.leg] && LEGENDARIOS[it.leg].regalo)); },
  // Si algo irrepetible se queda en el suelo al irte del mapa, no se pierde: va a la bolsa o, si no cabe, al baúl.
  ponerAlSalvo(o) {
    const J = this.J, it = o.valor, enBolsa = J.bolsa.length < BOLSA_MAX;
    o.recogido = true;
    (enBolsa ? J.bolsa : J.baul).push(it);
    if (it.rareza === 'legendario') { Logros.lograr('legendario'); this.stats.legendarios++; }
    this.aviso(enBolsa ? it.nombre + ': lo llevas en la bolsa' : it.nombre + ' te espera en el baúl del abuelo', RAREZAS[it.rareza].color, 4.5);
  },
  // ¿Tienes ya ese objeto (puesto, en la bolsa, en el baúl o en el suelo)? en: cómo reconocerlo.
  tieneObjeto(en) {
    const J = this.J;
    return HUECOS.some(h => J.equipo[h] && en(J.equipo[h])) || J.bolsa.some(en) || J.baul.some(en) || this.suelo.some(o => o.tipo === 'objeto' && en(o.valor));
  },
  // Una pieza del conjunto que aún no tengas y que pueda caer de un enemigo (si ya las tienes todas, ninguna).
  piezaConjuntoPosible(id) {
    const fams = CONJUNTOS[id].piezas.filter(f => !PIEZAS[f].regalo && !this.tieneObjeto(it => it.fam === f && it.rareza === 'conjunto'));
    return fams.length ? elegirDe(fams) : null;
  },
  // Cuántas piezas distintas de un conjunto llevas puestas.
  piezasPuestas(id, eq = this.J.equipo) {
    return new Set(HUECOS.map(h => eq[h]).filter(it => it && it.conjunto === id).map(it => it.fam)).size;
  },
  // ¿Ya tienes ese legendario (puesto, en la bolsa, en el baúl o en el suelo)? Así no se repiten.
  tieneLegendario(id) { return this.tieneObjeto(it => it && it.leg === id); },
  // Los legendarios que pueden caer a ese nivel (el Ancla no: solo la suelta el Capitán; ni los que regala un vecino).
  legendarioPosible(nivel) {
    const ids = Object.keys(LEGENDARIOS).filter(id => id !== 'ancla' && !LEGENDARIOS[id].regalo && LEGENDARIOS[id].nivel <= nivel + 1 && !this.tieneLegendario(id));
    return ids.length ? elegirDe(ids) : null;
  },
  // Un objeto de botín: a veces, si la suerte acompaña, un legendario.
  botin(nivel, suerte = 1) {
    const r = this.tirarRareza(suerte);
    if (r === 'legendario') { const leg = this.legendarioPosible(nivel); if (leg) return this.crearLegendario(leg); }
    return this.generarObjeto(nivel, { rareza: r === 'legendario' ? 'epico' : r });
  },
  // Lo que llevas al empezar (capítulo 6): ropa de faena y el machete oxidado, todo común y de nivel 1.
  equipoInicial() {
    const pieza = (fam, def) => ({ fam, nombre: PIEZAS[fam].nombre, base: PIEZAS[fam].nombre, rareza: 'comun', nivel: 1, def, afijos: [], id: idObjeto++ });
    const eq = Object.fromEntries(HUECOS.map(h => [h, null]));
    eq.arma = { fam: 'espada', nombre: 'Machete oxidado', base: 'Machete oxidado', rareza: 'comun', nivel: 1, dano: 9, afijos: [], id: 0 };
    eq.pecho = pieza('camisa', 4);
    eq.pantalones = pieza('pantalon', 3);
    eq.botas = pieza('botasGastadas', 2);
    return eq;
  },

  // ---------------------------------------------------------------- botín
  soltar(tipo, valor, x, y) {
    let tx = x, ty = y;
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.1, cx = x + Math.cos(a) * r, cy = y + Math.sin(a) * r;
      if (Mundo.libre(cx, cy, 0.2) && Mundo.terreno(cx, cy) >= 2) { tx = cx; ty = cy; break; }
    }
    this.suelo.push({ tipo, valor, x: tx, y: ty, x0: x, y0: y, t: 0, noRecoger: false });
    if (this.suelo.length > 70) {
      const i = this.suelo.findIndex(o => o.tipo !== 'objeto' || o.valor.rareza === 'comun');
      if (i >= 0) this.suelo.splice(i, 1);
    }
    // cada rareza suena distinta, en el sitio donde cae (fuera de la pantalla no se oye, salvo un legendario)
    if (tipo === 'objeto') Sonido.sonar({ magico: 'magico', raro: 'raro', epico: 'epico', conjunto: 'epico', legendario: 'legendario' }[valor.rareza] || 'objeto', tx, ty);
    // un legendario se nota también en la mano
    if (tipo === 'objeto' && valor.rareza === 'legendario') Opciones.vibrar([30, 50, 30]);
  },
  doblones(n) { return Math.max(1, Math.round(n * (1 + (this.J.s.doblones || 0)))); },
  soltarBotin(e) {
    const bruma = this.enBruma(e.x, e.y);
    if (e.elite || Math.random() < 0.5) this.soltar('doblones', this.doblones((azarEntero(2, 5) + e.nivel * azarEntero(1, 3)) * (e.elite ? 3 : 1)), e.x, e.y);
    if (Math.random() < (e.elite ? 0.4 : 0.07)) this.soltar('pocion', 1, e.x, e.y);
    if (Math.random() < (e.elite ? 0.25 : 0.04)) this.soltar('pocionLuz', 1, e.x, e.y);
    const n = e.elite ? azarEntero(1, 3) : (Math.random() < BAL.probObjeto * (bruma ? 1.5 : 1) ? 1 : 0);
    const suerte = (e.elite ? 2 : 1) * (bruma ? 1.5 : 1);
    for (let k = 0; k < n; k++) this.soltar('objeto', this.botin(e.nivel, suerte), e.x, e.y);
    // las piezas del Conjunto del Contrabandista las llevan encima los contrabandistas de la Costa y los bandidos del
    // bosque (una de cada treinta; de un élite, una de cada ocho), y solo las que aún no tienes
    if ((e.tipo === 'contrabandista' || e.tipo === 'bandido') && Math.random() < (e.elite ? 1 / 8 : 1 / 30)) {
      const fam = this.piezaConjuntoPosible('contrabandista');
      if (fam) this.soltar('objeto', this.crearPiezaConjunto(fam), e.x, e.y);
    }
  },
  // Un monstruo único suelta mucho más que un élite: doblones, pociones, un objeto raro (a veces épico) y dos mágicos.
  // La primera vez, además, puede soltar un legendario que aún no tengas (las Botas del Fugitivo, en la Costa).
  soltarUnico(e, primera) {
    this.soltar('doblones', this.doblones(azarEntero(60, 90) + e.nivel * azarEntero(4, 7)), e.x, e.y);
    this.soltar('pocion', 1, e.x, e.y);
    this.soltar('pocionLuz', 1, e.x, e.y);
    const objetos = [this.generarObjeto(e.nivel, { rareza: Math.random() < 0.2 ? 'epico' : 'raro' }),
      this.generarObjeto(e.nivel, { rareza: 'magico' }), this.generarObjeto(e.nivel, { rareza: 'magico' })];
    const leg = this.legendarioPosible(e.nivel + 1);
    if (leg && Math.random() < (primera ? 0.35 : 0.12)) objetos.push(this.crearLegendario(leg));
    for (const it of objetos) this.soltar('objeto', it, e.x, e.y);
  },
  // Los cofres de las cuevas: doblones, alguna poción y objetos (más y mejores en el de la sala del tesoro,
  // que a veces guarda un legendario).
  abrirCofre(c) {
    if (c.abierto) return;
    c.abierto = true;
    this.accion = null;
    Sonido.sonar('cofre');
    this.rafaga(c.x, c.y, 16, ['#ffe07a', '#fff6d2', '#c8962a'], { aditivo: true, vmin: 0.4, vmax: 1.8, vzmin: 30, vzmax: 80, z: 8, tmin: 0.4, tmax: 0.9 });
    this.soltar('doblones', this.doblones((c.rico ? 40 : 18) + c.nivel * azarEntero(3, 6)), c.x, c.y);
    if (c.rico || Math.random() < 0.5) this.soltar('pocion', 1, c.x, c.y);
    if (Math.random() < (c.rico ? 0.7 : 0.35)) this.soltar('pocionLuz', 1, c.x, c.y);
    this.progresoEncargo('cofre');
    for (let k = 0, n = c.rico ? 3 : 2; k < n; k++) this.soltar('objeto', this.botin(c.nivel, c.rico ? 3 : 1.6), c.x, c.y);
    if (c.rico && Math.random() < 0.15) {
      const leg = this.legendarioPosible(c.nivel + 1);
      if (leg) this.soltar('objeto', this.crearLegendario(leg), c.x, c.y);
    }
  },
  recoger() {
    const J = this.J;
    for (const o of this.suelo) {
      if (o.t < 0.45 || o.recogido) continue;
      const d = this.dist(J, o);
      if (o.noRecoger) { if (d > 1.6) o.noRecoger = false; continue; }
      if (o.tipo !== 'objeto' && d < 1.8 && d > 0.5) { o.x += (J.x - o.x) * 0.25; o.y += (J.y - o.y) * 0.25; }
      if (d > (o.tipo === 'objeto' ? 1 : 0.8) || J.estado === 'muerto') continue;
      if (o.tipo === 'doblones') {
        J.doblones += o.valor; o.recogido = true;
        this.numero(J.x, J.y, '+' + o.valor, '#f2d23c', false, 30);
        Sonido.sonar('monedas');
      } else if (o.tipo === 'pocion') {
        if (J.pociones >= POCIONES_MAX) continue;
        J.pociones++; o.recogido = true;
        Sonido.sonar('recoger');
        this.aviso('Poción', '#ff7a7a', 1.4);
      } else if (o.tipo === 'pocionLuz') {
        if (J.pocionesLuz >= POCIONES_MAX) continue;
        J.pocionesLuz++; o.recogido = true;
        Sonido.sonar('recoger');
        this.aviso('Poción de Luz', '#ffe07a', 1.4);
        this.consejo('pocionLuz', 'La poción dorada devuelve la Luz: tienes su botón al lado de la roja', 'La poción dorada devuelve la Luz: pulsa R para beberla', 5);
      } else if (o.tipo === 'objeto') {
        if (J.bolsa.length >= BOLSA_MAX) {
          if (!this.avisos.some(a => a.texto.startsWith('Bolsa llena'))) this.aviso('Bolsa llena: vende o guarda algo en el baúl', '#ff7a7a', 2.4);
          continue;
        }
        J.bolsa.push(o.valor); o.recogido = true;
        Sonido.sonar('recoger');
        this.aviso(o.valor.nombre, RAREZAS[o.valor.rareza].color, 2.4);
        if (RAREZAS[o.valor.rareza].orden >= RAREZAS.raro.orden) Logros.lograr('raro');
        if (o.valor.rareza === 'legendario') { Logros.lograr('legendario'); this.stats.legendarios++; }
        this.consejo('bolsa', 'Toca la bolsa, arriba a la derecha, para ver tu equipo', 'Pulsa B para abrir el inventario y ver tu equipo', 5);
        this.ofrecer(o.valor);
        this.guardar();
      }
    }
    this.suelo = this.suelo.filter(o => !o.recogido);
  },

  // ---------------------------------------------------------------- lo que da el equipo (capítulo 15)
  calcular(eq = this.J.equipo) {
    const J = this.J, A = J.attr, suma = {};
    let def = 0, luzFarol = 0, farol = 0;
    for (const h of HUECOS) {
      const it = eq[h];
      if (!it) continue;
      if (it.def) def += it.def;
      if (it.luz) { luzFarol += it.luz; farol += PIEZAS[it.fam] ? PIEZAS[it.fam].luz : 1; }
      for (const a of it.afijos) if (a.id !== 'afilado') suma[a.id] = (suma[a.id] || 0) + a.v;
    }
    // los conjuntos: con bastantes piezas puestas, sus bonificaciones de más
    for (const [id, C] of Object.entries(CONJUNTOS)) {
      const n = this.piezasPuestas(id, eq);
      for (const b of C.bonos) if (n >= b.n) for (const [a, val] of b.afijos) suma[a] = (suma[a] || 0) + val;
    }
    const v = id => suma[id] || 0;
    const ataque = A.ataque + v('fuerte'), vel = BAL.velBonus(A.velocidad), critMult = BAL.critMult + v('brutal') / 100;
    const manos = [eq.arma];
    if (eq.mano && this.esArma(eq.mano)) manos.push(eq.mano);
    const dual = manos.length > 1;
    // cada mano pega con su arma (con dos armas se alterna y se ataca un 15 % más deprisa)
    const golpes = manos.map(w => {
      const F = FAMILIAS[w.fam], afilado = w.afijos.filter(a => a.id === 'afilado').reduce((s, a) => s + a.v, 0);
      const danoArma = w.dano * (1 + afilado / 100), crit = BAL.critBase + F.crit + v('certero') / 100;
      const velAtq = F.vel * (1 + vel) * (1 + v('veloz') / 100) * (dual ? 1.15 : 1), danoBase = danoArma * (1 + ataque / 100);
      return { fam: w.fam, danoArma, danoBase, velAtq, crit, dps: danoBase * velAtq * (1 + crit * (critMult - 1)) };
    });
    const prom = k => golpes.reduce((s, g) => s + g[k], 0) / golpes.length;
    return {
      ataque, defensa: A.defensa + def + v('reforzado'), velocidad: A.velocidad, vidaAttr: A.vida, luzAttr: A.luz,
      vidaMax: BAL.vidaMax(J.nivel, A.vida) + v('robusto'), luzMax: BAL.luzMax(A.luz) + v('luminoso') + luzFarol,
      velMov: 5.2 * (1 + vel) * (1 + v('ligero') / 100), velBonus: vel, ligero: v('ligero') / 100,
      golpes, dual, velAtq: golpes[0].velAtq, crit: golpes[0].crit, critMult, danoArma: golpes[0].danoArma,
      danoBase: prom('danoBase'), dps: prom('dps'), bruma: 1 + 0.005 * A.luz, luzDano: 1 + v('brillante') / 100 + 0.1 * farol,
      robo: v('voraz') / 100, regen: v('vigoroso'), doblones: v('afortunado') / 100, farol, defEquipo: def,
    };
  },
  recalcular() {
    const J = this.J;
    J.s = this.calcular();
    J.vida = Math.min(J.vida, J.s.vidaMax);
    J.luz = Math.min(J.luz, J.s.luzMax);
    if (this.piezasPuestas('contrabandista') >= CONJUNTOS.contrabandista.piezas.length) Logros.lograr('contrabandista');
  },
  // Un número para comparar equipos: el daño por la vida que aguantas (contra un enemigo de tu nivel), y un poco
  // de lo demás. Sirve para saber si algo es mejor que lo que llevas.
  poder(s) {
    const red = BAL.reduccion(s.defensa, this.J.nivel), aguante = s.vidaMax / (1 - red) + s.regen * 15;
    return s.dps * (1 + s.robo * 2) * Math.sqrt(aguante) * (1 + s.luzMax / 500) * (1 + s.ligero * 0.5) * (1 + s.doblones * 0.15) * (1 + (s.luzDano - 1) * 0.3);
  },

  // ---------------------------------------------------------------- equipar
  // Dónde iría un objeto: el arma, a la mano derecha (o a la izquierda si se pide y es de una mano); los anillos,
  // al hueco libre o en lugar del que menos aporta.
  huecoPara(it, otraMano = false) {
    const J = this.J, clase = this.clase(it);
    if (clase === 'arma') return otraMano ? 'mano' : 'arma';
    if (clase === 'escudo' || clase === 'farol') return 'mano';
    if (clase !== 'anillo') return PIEZAS[it.fam].hueco;
    if (!J.equipo.anillo1) return 'anillo1';
    if (!J.equipo.anillo2) return 'anillo2';
    const con = h => this.poder(this.calcular(Object.assign({}, J.equipo, { [h]: it })));
    return con('anillo1') >= con('anillo2') ? 'anillo1' : 'anillo2';
  },
  // Devuelve un texto si no se puede (para decirlo), o null si se puede.
  noSePuede(it, hueco) {
    const J = this.J, eq = J.equipo;
    if (it.nivel > J.nivel) return 'Necesitas nivel ' + it.nivel;
    if (hueco === 'mano') {
      if (this.esArma(it) && this.dosManos(it)) return 'Es un arma a dos manos';
      if (this.dosManos(eq.arma)) return 'Con un arma a dos manos no te queda otra mano libre';
    }
    return null;
  },
  // Cómo quedarían tus números con ese objeto puesto (null si no se puede poner).
  comoQuedaria(it, hueco = this.huecoPara(it)) {
    if (this.noSePuede(it, hueco) && it.nivel <= this.J.nivel) return null;
    const eq = Object.assign({}, this.J.equipo, { [hueco]: it });
    if (hueco === 'arma' && this.dosManos(it)) eq.mano = null;
    return this.calcular(eq);
  },
  equipar(item, hueco = this.huecoPara(item)) {
    const J = this.J, eq = J.equipo, i = J.bolsa.indexOf(item);
    if (i < 0) return 'Eso no está en tu bolsa';
    const no = this.noSePuede(item, hueco);
    if (no) { Sonido.sonar('vacio'); return no; }
    const fuera = [];
    if (eq[hueco]) fuera.push(eq[hueco]);
    if (hueco === 'arma' && this.dosManos(item) && eq.mano) fuera.push(eq.mano);
    if (J.bolsa.length - 1 + fuera.length > BOLSA_MAX) { Sonido.sonar('vacio'); return 'No te cabe en la bolsa lo que llevas en la otra mano'; }
    J.bolsa.splice(i, 1, ...fuera);
    eq[hueco] = item;
    if (hueco === 'arma' && this.dosManos(item)) eq.mano = null;
    J.manoGolpe = 0;
    this.cambioEquipo();
    if (this.oferta && (this.oferta.item === item || fuera.includes(this.oferta.item))) this.oferta = null;
    Sonido.sonar('equipar');
    this.guardar();
    return null;
  },
  // Quitarse algo y guardarlo en la bolsa (el arma no: siempre llevas una).
  quitar(hueco) {
    const J = this.J, it = J.equipo[hueco];
    if (!it || hueco === 'arma') return 'Siempre llevas un arma en la mano';
    if (J.bolsa.length >= BOLSA_MAX) { Sonido.sonar('vacio'); return 'Tu bolsa está llena'; }
    J.equipo[hueco] = null;
    J.bolsa.push(it);
    J.manoGolpe = 0;
    this.cambioEquipo();
    Sonido.sonar('recoger');
    this.guardar();
    return null;
  },
  // ---------------------------------------------------------------- ponerse lo mejor y los conjuntos
  // Dónde puede ir algo: un arma de una mano, en las dos manos; un anillo, en los dos dedos.
  huecosDe(it) {
    const clase = this.clase(it);
    if (clase === 'arma') return this.dosManos(it) ? ['arma'] : ['arma', 'mano'];
    if (clase === 'anillo') return ['anillo1', 'anillo2'];
    return [this.huecoPara(it)];
  },
  // Prueba lo de la bolsa en cada hueco donde puede ir y se pone lo que más sube el poder; repite hasta que nada
  // mejora. Devuelve cuántas cosas se ha puesto.
  ponerseLoMejor() {
    const J = this.J;
    let puestas = 0;
    for (let vuelta = 0; vuelta < HUECOS.length + 2; vuelta++) {
      let mejor = null, pm = this.poder(J.s) * 1.005;
      for (const it of J.bolsa) {
        if (it.nivel > J.nivel) continue;
        for (const h of this.huecosDe(it)) {
          if (this.noSePuede(it, h)) continue;
          const s = this.comoQuedaria(it, h), p = s ? this.poder(s) : 0;
          if (p > pm) { pm = p; mejor = { it, h }; }
        }
      }
      if (!mejor || this.equipar(mejor.it, mejor.h)) break;
      puestas++;
    }
    if (this.oferta && !J.bolsa.includes(this.oferta.item)) this.oferta = null;
    return puestas;
  },
  // Guarda lo que llevas puesto y las habilidades de la barra (hasta tres conjuntos).
  guardarConjunto(i) {
    const J = this.J, equipo = {};
    for (const h of HUECOS) if (J.equipo[h]) equipo[h] = J.equipo[h].id;
    J.conjuntos[i] = { equipo, barra: J.barra.slice() };
    Sonido.sonar('equipar');
    this.guardar();
  },
  // Se pone un conjunto guardado: lo que sigas teniendo (puesto o en la bolsa) va a su hueco y lo que ya no tengas
  // se queda como está; lo que te quitas va a la bolsa. Devuelve un texto si no se puede, o null.
  ponerConjunto(i) {
    const J = this.J, c = J.conjuntos[i];
    if (!c) return 'Ese conjunto está vacío';
    const todos = new Map([...HUECOS.map(h => J.equipo[h]).filter(Boolean), ...J.bolsa].map(it => [it.id, it]));
    const nuevo = {}, usados = new Set();
    // primero, lo que el conjunto tiene y sigue en tus manos
    for (const h of HUECOS) {
      const id = c.equipo[h];
      if (id === undefined) { nuevo[h] = null; continue; }
      const it = todos.get(id);
      if (it && !usados.has(it.id) && it.nivel <= J.nivel) { nuevo[h] = it; usados.add(it.id); } else nuevo[h] = undefined;
    }
    // lo que ya no está (vendido, tirado...): se queda lo que llevabas, si no lo usa otro hueco
    for (const h of HUECOS) {
      if (nuevo[h] !== undefined) continue;
      const it = J.equipo[h];
      nuevo[h] = it && !usados.has(it.id) ? it : null;
      if (nuevo[h]) usados.add(it.id);
    }
    if (!nuevo.arma) nuevo.arma = J.equipo.arma;
    if (this.dosManos(nuevo.arma)) nuevo.mano = null;
    const puestos = new Set(HUECOS.map(h => nuevo[h]).filter(Boolean));
    const bolsa = [...J.bolsa.filter(it => !puestos.has(it)), ...HUECOS.map(h => J.equipo[h]).filter(it => it && !puestos.has(it))];
    if (bolsa.length > BOLSA_MAX) { Sonido.sonar('vacio'); return 'No te cabe en la bolsa lo que te quitas'; }
    J.equipo = nuevo; J.bolsa = bolsa;
    // las habilidades: las que sigas sabiendo (si la abuela te las descosió, esos huecos se quedan libres)
    J.barra = c.barra.map(id => (id && J.habilidades[id] > 0 ? id : null));
    J.manoGolpe = 0;
    this.cambioEquipo();
    if (this.oferta && !J.bolsa.includes(this.oferta.item)) this.oferta = null;
    Sonido.sonar('equipar');
    this.guardar();
    return null;
  },
  cambioEquipo() {
    const J = this.J, v0 = J.s ? J.s.vidaMax : 0, l0 = J.s ? J.s.luzMax : 0;
    this.recalcular();
    // al ponerte algo que da vida o Luz, la ganas ya (como al subir un atributo)
    if (v0) J.vida = Math.max(1, Math.min(J.s.vidaMax, J.vida + Math.max(0, J.s.vidaMax - v0)));
    if (l0) J.luz = Math.max(0, Math.min(J.s.luzMax, J.luz + Math.max(0, J.s.luzMax - l0)));
    this.vestir();
  },
  tirar(item) {
    const J = this.J, i = J.bolsa.indexOf(item);
    if (i < 0) return;
    J.bolsa.splice(i, 1);
    this.suelo.push({ tipo: 'objeto', valor: item, x: J.x + 0.3, y: J.y + 0.3, x0: J.x, y0: J.y, t: 0.5, noRecoger: true });
    if (this.oferta && this.oferta.item === item) this.oferta = null;
    this.guardar();
  },
  // Si lo que acabas de coger te vendría mejor que lo que llevas, se ofrece ponértelo con un toque.
  ofrecer(item) {
    const J = this.J;
    if (item.nivel > J.nivel) return;
    const hueco = this.huecoPara(item);
    if (this.noSePuede(item, hueco)) return;
    const s = this.comoQuedaria(item, hueco), p0 = this.poder(J.s), p1 = this.poder(s);
    if (p1 <= p0 * 1.03) return;
    if (this.oferta && this.oferta.poder >= p1) return;
    let mejora = 'Mejor que lo que llevas';
    if (this.esArma(item) && s.dps > J.s.dps) mejora = `+${decimal(s.dps - J.s.dps)} daño por segundo`;
    else if (s.defensa > J.s.defensa) mejora = `+${Math.round(s.defensa - J.s.defensa)} de defensa`;
    else if (s.vidaMax > J.s.vidaMax) mejora = `+${Math.round(s.vidaMax - J.s.vidaMax)} de vida`;
    else if (s.dps > J.s.dps) mejora = `+${decimal(s.dps - J.s.dps)} daño por segundo`;
    this.oferta = { item, hueco, mejora, poder: p1, t: 7 };
  },

  // ---------------------------------------------------------------- tiendas
  // Cada vez que vuelves al pueblo hay género nuevo: comunes, mágicos y algún raro (capítulo 7).
  surtir() {
    const J = this.J;
    for (const [id, T] of Object.entries(TIENDAS)) {
      const lista = [];
      for (let i = 0; i < 12; i++) {
        const r = Math.random(), rareza = r < 0.06 ? 'raro' : r < 0.36 ? 'magico' : 'comun';
        lista.push(this.generarObjeto(Math.max(T.nivelMin || 1, J.nivel + azarEntero(-1, 1)), { clase: elegirDe(T.clases), rareza, filtro: P => T.mats.has(P.mat) }));
      }
      lista.sort((a, b) => this.ordenObjeto(a) - this.ordenObjeto(b));
      this.tiendas[id] = lista;
    }
  },
  // Para ordenar: armas primero, luego por hueco, nivel y rareza.
  ordenObjeto(it) {
    const c = ['arma', 'escudo', 'farol', 'cabeza', 'hombros', 'pecho', 'capa', 'guantes', 'cinturon', 'pantalones', 'botas', 'amuleto', 'anillo'];
    return c.indexOf(this.clase(it)) * 1000 + it.nivel * 10 + RAREZAS[it.rareza].orden;
  },
  precioCompra(it) {
    const joya = SIN_COMUN.has(this.clase(it)) ? 1.3 : 1;
    return Math.round((12 + 6 * it.nivel) * RAREZAS[it.rareza].precio * joya);
  },
  precioVenta(it) { return Math.max(1, Math.floor(this.precioCompra(it) / 4)); },
  // Vende de una vez todo lo común de la bolsa. Devuelve cuántos y por cuánto.
  venderComunes() {
    const J = this.J, comunes = J.bolsa.filter(it => it.rareza === 'comun');
    const total = comunes.reduce((t, it) => t + this.precioVenta(it), 0);
    J.bolsa = J.bolsa.filter(it => it.rareza !== 'comun');
    J.doblones += total;
    if (this.oferta && comunes.includes(this.oferta.item)) this.oferta = null;
    if (comunes.length) Sonido.sonar('monedas');
    this.guardar();
    return { n: comunes.length, total };
  },
  // Ordena la bolsa (o el baúl) como en la tienda.
  ordenar(lista) { lista.sort((a, b) => this.ordenObjeto(a) - this.ordenObjeto(b)); Sonido.sonar('recoger'); this.guardar(); },

  // ---------------------------------------------------------------- el aspecto del personaje
  // Junta las capas de lo que llevas puesto y prepara sus dibujos (quieto, andando, herido y la estela de la esquiva).
  capaDe(it) {
    if (!it) return null;
    const L = this.legendario(it);
    if (this.esArma(it)) return { capa: CAPAS_ARMA[(L && L.capa) || it.capa || FAMILIAS[it.fam].capa], pal: PAL_ARMA };
    const P = PIEZAS[it.fam], k = (L && L.capa) || P.capa;
    if (!k) return null;
    return { capa: CAPAS[k] || CAPAS_ARMA[k], pal: MATERIAL[(L && L.mat) || P.mat] || PAL_ARMA };
  },
  piezasVista(eq, vista) {
    const c = h => this.capaDe(eq[h]), lista = [];
    const pon = p => { if (p && p.capa) lista.push(p); };
    if (vista === 'f') pon(c('capa'));
    lista.push({ capa: CAPAS.cuerpo, pal: PIEL });
    for (const h of ['pantalones', 'botas', 'pecho', 'cinturon', 'guantes']) pon(c(h));
    if (vista === 'e') pon(c('capa'));
    pon(c('hombros'));
    pon(c('cabeza'));
    // de espaldas, lo que llevas en las manos se ve al otro lado; una segunda arma va siempre en espejo de la primera
    const arma = c('arma');
    if (arma) pon(Object.assign(arma, { espejo: vista === 'e' }));
    const mano = c('mano');
    if (mano) pon(Object.assign(mano, { espejo: this.esArma(eq.mano) ? vista === 'f' : vista === 'e' }));
    return lista;
  },
  vestir(eq = this.J ? this.J.equipo : this.equipoInicial()) {
    const pad = f => ['.'.repeat(f[0].length)].concat(f);
    const cuerpoArriba = f => f.slice(1, 27).concat([f[26]], f.slice(27));
    const rojo = c => [255, Math.min(255, c[1] * 0.4 + 40), Math.min(255, c[2] * 0.4 + 40), 255];
    const azul = () => [140, 200, 255, 255];
    const par = cv => ({ n: cv, v: voltear(cv) });
    const SP = this.SP;
    for (const vista of ['f', 'e']) {
      const { filas, pal } = componerFilas(this.piezasVista(eq, vista), vista), b = pad(filas);
      const hacer = f => par(sprite(f, pal));
      const quieto = [b, moverFilas(b, 1, 10, 1)];
      const paso = [moverFilas(b, 27, 30, -1, 0, 9), cuerpoArriba(b), moverFilas(b, 27, 30, -1, 10, 19), cuerpoArriba(b)];
      const nombre = vista === 'f' ? 'frente' : 'espalda';
      SP[nombre] = { quieto: quieto.map(hacer), paso: paso.map(hacer) };
      SP.herido[nombre] = par(sprite(b, pal, rojo));
      SP.estela[nombre] = par(sprite(b, pal, azul, null));
    }
  },
});
