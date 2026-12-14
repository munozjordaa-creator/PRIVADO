'use strict';
/* Los vecinos de Calanieve: su dibujo, lo que dicen y lo que ofrecen. Hablan con texto y un murmullo corto
   (sin voces grabadas). Los diálogos de las misiones van primero; si no hay misión, saludan y ofrecen lo suyo. */

// Dibujos de frente (un carácter = un píxel). El segundo fotograma, si no está, se hace bajando un píxel la cabeza.
const SPR_VECINOS = {
  abuela: {
    pal: { G: '#c8c8d4', g: '#9a9aac', s: '#e2b494', S: '#bc8c6c', o: '#2a2430', e: '#9ac0dc', p: '#e48a8a', m: '#9a4a4a', v: '#8a4478', V: '#5e2a52', d: '#3a5444', D: '#26382e', w: '#ece4d4', W: '#c4bcac', r: '#d0402e', R: '#902a20', k: '#4a3020', y: '#e8c050', K: '#2a1a14' },
    marcos: [[
      '......GGGG......',
      '.....GgGGgG.....',
      '....GGGGGGGG....',
      '...GgGGGGGGgG...',
      '...GssssssssG...',
      '...goeeooeeog...',
      '....psSssSsp....',
      '.....ssmmss.....',
      '......ssss......',
      '....vvvvvvvv....',
      '...vVvvvvvvVv...',
      '..vVvvvvvvvvVv..',
      '..vVvvwwwwvvVv..',
      '..vVsswwwwssVv..',
      '..dVvykwwkyvVd..',
      '..ddDkkwwkkDdd..',
      '..ddDwrrRwwDdd..',
      '..ddDwrRRwwDdd..',
      '..ddDwwwwwwDdd..',
      '..ddDWwwwwWDdd..',
      '.dddDWwwwwWDddd.',
      '.ddDDWWWWWWDDdd.',
      '.dDDDDDDDDDDDDd.',
      '...KKK....KKK...',
    ]],
  },
  herrero: {
    pal: { s: '#c88a62', S: '#9a6644', w: '#e8b890', b: '#2a1a14', B: '#4a3020', e: '#1a1010', k: '#5a3a22', a: '#7a4a2a', A: '#5a3420', c: '#3a3e48', m: '#8d939f', M: '#5a5f6b', p: '#3a3446', P: '#2a2434', K: '#24160e', y: '#e8c050' },
    marcos: [[
      '................mm..',
      '...............mMMm.',
      '.......ssssss..mMMm.',
      '......swsssssS..kk..',
      '......ssssssSS..k...',
      '......bbssssbb..k...',
      '......seesseeS..k...',
      '.....ssssSSssss.k...',
      '......bssSSssb..sk..',
      '......bbbeebbb.sss..',
      '......bbbbbbbb.sSs..',
      '.......bbbbbb..sS...',
      '....sscBbbbbBcsss...',
      '...sssccBbbBccsS....',
      '..sSsaccaaaaccaS....',
      '..sSsaaaaaaaaaa.....',
      '..sSsaaaaaaaaaa.....',
      '..sSsaaaAaaAaaa.....',
      '..ssSaaaaaaaaaa.....',
      '..ss.aaaaaaaaaa.....',
      '.....aaaayyaaaa.....',
      '.....aaaAaaAaaa.....',
      '.....aAaaaaaaAa.....',
      '.....ppppPPpppp.....',
      '.....pppP..pppP.....',
      '.....pppP..pppP.....',
      '.....pppP..pppP.....',
      '....KKKKK..KKKKK....',
      '....KKKKK..KKKKK....',
    ], [
      '....................',
      '....................',
      '.......ssssss.......',
      '......swsssssS......',
      '......ssssssSS......',
      '......bbssssbb......',
      '......seesseeS......',
      '.....ssssSSssss.....',
      '......bssSSssb......',
      '......bbbeebbb......',
      '......bbbbbbbb......',
      '.......bbbbbb.......',
      '....sscBbbbbBcss....',
      '...sssccBbbBccsss...',
      '..sSsaccaaaaccaSss..',
      '..sSsaaaaaaaaaa.Ss..',
      '..sSsaaaaaaaaaa..ss.',
      '..sSsaaaAaaAaaa..sk.',
      '..ssSaaaaaaaaaa...k.',
      '..ss.aaaaaaaaaa..mMm',
      '.....aaaayyaaaa..MMm',
      '.....aaaAaaAaaa...m.',
      '.....aAaaaaaaAa.....',
      '.....ppppPPpppp.....',
      '.....pppP..pppP.....',
      '.....pppP..pppP.....',
      '.....pppP..pppP.....',
      '....KKKKK..KKKKK....',
      '....KKKKK..KKKKK....',
    ]],
  },
  tendera: {
    pal: { r: '#c8402e', R: '#8e2a20', w: '#f2ece0', h: '#6a4228', s: '#e2aa84', S: '#ba8260', p: '#e47a7a', e: '#1a1010', m: '#8e2a20', b: '#3a5e8e', B: '#28446a', a: '#e8e0d0', A: '#c0b8a8', f: '#c0ccdc', F: '#6a7e94', k: '#2a1a10', K: '#3a2618' },
    marcos: [[
      '......rrrrrr......',
      '.....rrwrrrwrr....',
      '....rrrrrwrrrrr...',
      '....rwrhhhhhrwr...',
      '....rrhssssshrr...',
      '....rRseesseSRr...',
      '.....RpssssspR....',
      '......ssmmss......',
      '.......rRRr.......',
      '.....bbbrRbbb.....',
      '....bBbbbbbbbBb...',
      '...bBbbaaaaabbBb..',
      '...bBbaaaaaaabBb..',
      '...bBs.ffffff.sBb.',
      '..bBbsFfffffekFsBb',
      '...bBs.ffffff.sBb.',
      '...bBbaaaaaaabBb..',
      '...bBbaaaaaaabBb..',
      '...bBbaaaAaaabBb..',
      '...bBbAaaaaaAbBb..',
      '...bbBAaaaaaABbb..',
      '..bbBbAAAAAAAbBbb.',
      '..bBBBBBBBBBBBBBb.',
      '.....KKK...KKK....',
    ]],
  },
  tabernero: {
    pal: { s: '#d49a74', S: '#a87250', g: '#a8a2a0', M: '#5a4a40', e: '#1a1010', r: '#c85a4a', m: '#7a2a20', w: '#ece6da', W: '#bcb4a8', v: '#2f5a3a', V: '#1f4028', y: '#e8b030', Y: '#b07a18', k: '#4a3020', p: '#4a3a30', P: '#352a22', K: '#24160e', o: '#e8c050' },
    marcos: [[
      '........ssss........',
      '......sssssssS......',
      '.....gsssssssSg.....',
      '.....gseesseeSg.....',
      '.....gssssrrsSg.....',
      '.....MMMMMMMMMM.....',
      '....MM.ssmmss.MM....',
      '.......ssssss.......',
      '........ssss........',
      '.....wwwwsswwww.....',
      '....wwvvwwwwvvww....',
      '...wwwvvvwwvvvwww...',
      '..wwwWvvvwwvvvWww...',
      '..sswWvvvowvvvWw.ww.',
      '..ss.vvvvwwvvvv.wwwk',
      '..ss.vvvvowvvvvsyyYk',
      '..ss.vvvvwwvvvvsyyYk',
      '.....vvvvowvvvv.yyY.',
      '.....VvvvwwvvvV.....',
      '.....wwwwwwwwww.....',
      '.....wwwwwwwwww.....',
      '.....WwwwwwwwwW.....',
      '.....ppppPPpppp.....',
      '.....pppP..pppP.....',
      '.....pppP..pppP.....',
      '....KKKKK..KKKKK....',
    ]],
  },
  pescador: {
    pal: { y: '#e8c030', Y: '#b08a18', o: '#f2d860', s: '#d8a07a', S: '#ac7656', b: '#e8e4dc', B: '#b8b4ac', e: '#1a1010', k: '#5a3a22', K: '#24160e', l: '#c8d0d8', p: '#3a3e48', P: '#2a2e36', h: '#7a4a2a', f: '#ff8a3a' },
    marcos: [[
      '.................l',
      '................kl',
      '......yyyyy....k.l',
      '.....yoyyyyY..k..l',
      '...yyyyyyyyyyyk..l',
      '..YyyyyyyyyyyYk..l',
      '....sseesseSs.k..l',
      '....ssssSssSsk...l',
      '....bbsssssbbk...l',
      '....bbbhhbbbbk...l',
      '.....bbbbbfbk....l',
      '......bbbbbbk....l',
      '...yyyybbbbyyk...l',
      '..yYyyyybbyyyks..l',
      '..yYyyyyyyyyysk..l',
      '..yYyyyyyyyyyYk..l',
      '..yYyyyyyyyyyY...f',
      '..yYyyyoyyyyyY....',
      '..yYyyyyyyyyyY....',
      '..yYyyyoyyyyyY....',
      '..YYyyyyyyyyyY....',
      '...YYYYYYYYYYY....',
      '....pppP.pppP.....',
      '....pppP.pppP.....',
      '...KKKKK.KKKKK....',
    ]],
  },
};

// Bartolo Buenaventura, el cazatesoros fanfarrón (capítulo 2): sombrero de ala ancha con pluma, bigote rizado,
// barriga de buen comer y un gabán color mostaza. Vive por los caminos, siempre con su pala.
SPR_VECINOS.bartolo = {
  pal: { H: '#3e5a2c', h: '#2a4020', p: '#c23b2c', P: '#e8704a', s: '#d9a27a', S: '#b57b57', e: '#2a1a14', m: '#5a3a22', M: '#3a2414',
    c: '#c8962e', C: '#9a7020', b: '#3a2414', y: '#e8c050', w: '#ece4d4', n: '#c23b2c', t: '#5a4a3a', T: '#463a2c', o: '#4a2e1a' },
  marcos: [[
    '..........Pp....',
    '.....HHHHHpP....',
    '....HhHHHHHp....',
    '..HHHHHHHHHHHH..',
    '.hhhhhhhhhhhhhh.',
    '....ssssssss....',
    '....sesSSses....',
    '...mMssssssMm...',
    '..mm.MmmmmM.mm..',
    '.....ssssss.....',
    '....nnnwwnnn....',
    '...ccnccccncc...',
    '..cCccwwwwccCc..',
    '..cCcwwwwwwcCc..',
    '.cCcwwwwwwwwcCc.',
    '.sCcwwwwwwwwcCs.',
    '..CccwwwwwwccC..',
    '..CcbbbybbbbcC..',
    '..Cccwwwwwwccc..',
    '...cCcttttcCc...',
    '....ttttTttt....',
    '....ttt..ttt....',
    '....ooo..ooo....',
    '...oooo..oooo...',
  ]],
};

const VECINOS = {
  abuela: {
    nombre: 'La abuela', corto: 'la abuela', tono: 1.25, cabeza: 12,
    saludos: [
      '¿Ya has comido? Estás en los huesos.',
      'Si se te tuercen los puntos de atributo, aquí te los coso de nuevo.',
      'Tu abuelo también volvía siempre con la ropa hecha jirones.',
      'Ese muñeco de nieve lo hice yo. Se parece a tu abuelo, ¿a que sí?',
      'Cuando encuentres ropa buena, tráemela y le coso unas runas.',
      'Si te arrepientes de alguna habilidad, aquí te la descoso.',
    ],
    opciones: [['recolocar', 'Recolocar atributos'], ['olvidar', 'Recolocar habilidades'], ['adios', 'Adiós']],
  },
  herrero: {
    nombre: 'Baldomero, el herrero', corto: 'Baldomero', tono: 0.7, cabeza: 0,
    saludos: [
      '¡Clang! Perdona, es que hablo así. ¿Qué te forjo?',
      'Este hierro lo saqué de un barco hundido. Huele a sardina, pero corta.',
      'Si un cangrejo te pellizca, tú pellízcale más fuerte. Con esto.',
      'Mi martillo y yo llevamos treinta años discutiendo. Siempre gana él.',
      'Compro, vendo y no hago preguntas. Bueno, alguna sí.',
    ],
    opciones: [['comprar', 'Comprar'], ['vender', 'Vender'], ['adios', 'Adiós']],
  },
  tendera: {
    nombre: 'Remedios, la del mercado', corto: 'Remedios', tono: 1.15, cabeza: 12,
    saludos: [
      '¡Pociones frescas! Bueno, frescas no, pero funcionan.',
      'Lleva pociones, cariño. La Bruma no avisa.',
      'Saben a algas, pero curan. Como la vida misma.',
      'El pescado es de hoy. Las pociones, de la semana pasada.',
      'Tengo gorros de lana, madreñas y anillos de la feria. Y faroles, que ahí fuera no se ve nada.',
      'Esa camisa te queda grande, cariño. Mira lo que tengo colgado.',
    ],
    opciones: [['adios', 'Adiós']],  // las pociones y la ropa se añaden en opciones()
  },
  tabernero: {
    nombre: 'Anselmo, el tabernero', corto: 'Anselmo', tono: 0.85, cabeza: 12,
    saludos: [
      'Dicen que el Capitán Ahogado aún busca su ancla. Yo que él buscaría un barbero.',
      'Los contrabandistas de la cala vieja ya no vienen a beber. Mala señal.',
      'Tu abuelo me paga siempre la semana que viene. Desde hace cuarenta años.',
      'Ayer un cangrejo de bruma se coló en la bodega. Se bebió el vinagre.',
      'En las cuevas marinas se oye crujir un barco. Y eso que no hay viento.',
    ],
    opciones: [['rumor', 'Otro rumor'], ['adios', 'Adiós']],
  },
  pescador: {
    nombre: 'El viejo Ramón', corto: 'Ramón', tono: 0.8, cabeza: 12,
    saludos: [
      'Cuarenta años pescando y nunca vi el mar tan negro. Bueno, una vez. Pero era de noche.',
      'La Bruma volvió cangrejo a mi primo. Ahora anda de lado, como siempre.',
      'Cuando el mar se calme te llevo a las otras calas. Si el mar quiere.',
      '¿Ves la luz del faro? Mientras gire, aquí no entra la Bruma.',
      'Hoy no pican. Ni los peces ni los cangrejos. Bueno, los cangrejos sí.',
    ],
    opciones: [['historia', 'Otra historia'], ['adios', 'Adiós']],
  },
  bartolo: {
    nombre: 'Bartolo Buenaventura, cazatesoros', corto: 'Bartolo', tono: 1.05, cabeza: 9,
    saludos: [
      'Bartolo Buenaventura, cazatesoros. Seguro que has oído hablar de mí. ¿No? Ya lo harás.',
      'He encontrado cuarenta tesoros. Bueno, cuarenta agujeros. Los tesoros están al caer.',
      'Esta pala ha cavado medio bosque. La otra mitad la dejo para mañana.',
      'Un buen cazatesoros nunca llega tarde. Llega cuando el tesoro está... casi.',
      'Los lobos me persiguen porque me admiran. Quieren un autógrafo, seguro.',
      '¿Tu abuelo es el farero? ¡Un gran hombre! Me debe dos doblones desde la feria del 72.',
    ],
    opciones: [['historia', 'Cuéntame más'], ['adios', 'Adiós']],
  },
};

// Lo que cuentan los vecinos cuando la misión pasa por ellos.
const CHARLAS_MISION = {
  abuela: [
    '¡Por fin te despiertas! Tu abuelo Miguel salió anoche hacia la tormenta y aún no ha vuelto.',
    'Desde entonces la luz del faro solo llega hasta el pueblo. Ahí fuera, la Bruma lo vuelve todo del revés.',
    'Hasta los cangrejos de la playa se han vuelto de bruma. Y no de la que se come.',
    'Si vas a la Costa, llévate a Chispa y estos doblones. Y abrígate, que la Bruma no perdona y yo tampoco.',
  ],
  // Ramón, en el pantalán: los ahogados de las pozas no le dejan faenar
  ramon: [
    '¡El nieto de Miguel! Ven, ven, que te cuento. Bueno, que me quejo, que a mi edad es lo mismo.',
    'Los ahogados se han subido a las pozas de la playa y me enredan las redes. Anoche uno me devolvió un pez. Mordido.',
    'Eran marineros como yo, ¿sabes? La Bruma los tiene presos. Si los devuelves al mar, por fin descansarán.',
    'Manda ocho al fondo y te doy las botas que le guardaba a tu abuelo. A él ya le venían pequeñas. Y eso que tiene el pie chico.',
  ],
  tabernero: [
    '¿Tres élites de bruma? ¡Esto hay que celebrarlo! La primera ronda la pago yo... bueno, la apunto.',
    'Escucha: los marineros dicen que en las cuevas marinas cruje un barco que no se hunde. Es el del Capitán Ahogado.',
    'Si alguien sabe adónde fue tu abuelo, es él. Pero a la boca de las cuevas no se llega así como así.',
    'Allí duerme Pinzas de Hierro, un cangrejo tan grande que los críos le ponían nombre. Con la Bruma ya no se deja poner nada.',
    'Cuando levante las pinzas, apártate. Y si te pellizca, dile que vas de mi parte. No servirá, pero queda bien.',
  ],
  // al volver de las cuevas con la brújula que el Capitán le quitó a Miguel
  brujula: [
    '¡La brújula de Miguel! Ese cabezota no se separa de ella ni para dormir. Gracias por traérmela: ahora sé que sigue vivo.',
    'Mira la aguja: no señala al norte, señala al Bosque de Robledo. Así la dejaba Miguel cuando seguía un rastro, en sus tiempos de la Orden del Faro.',
    '¿Que iba tras el Farero Negro? Ay, Miguel... Siempre igual: primero el faro y luego la cena.',
    'Cuando la luz del faro llegue al camino del bosque, ve tras él. Y llévate a Chispa, que tiene mejor olfato que tu abuelo.',
  ],
};

// Bartolo, en su campamento del Camino Real: le han robado el mapa del tesoro de las ruinas.
CHARLAS_MISION.bartolo = [
  '¡Alto ahí! ¿Vienes a por mi tesoro? Pues llegas tarde: Bartolo Buenaventura, cazatesoros, ya está en ello.',
  'En las ruinas de la capilla escondieron los monjes de Robledo un tesoro. Lo decía mi mapa. Bueno, lo decía antes.',
  'Anoche me lo robaron los bandidos del aserradero, mientras yo dormía como un valiente. Desde que les entró la Bruma, no atienden a razones.',
  'Échalos de allí y yo... yo te guardo el campamento. Que alguien tiene que hacerlo, ¿no?',
];

// Mientras no hayas hablado con la abuela, los demás te mandan con ella.
const PISTAS_ABUELA = {
  herrero: '¡Clang! Tu abuela te anda buscando. Yo que tú iría, que tiene la zapatilla cerca.',
  tendera: 'Cariño, tu abuela ha pasado tres veces preguntando por ti. Está en su taller.',
  tabernero: 'Tu abuela te busca. Y cuando la abuela busca, encuentra. Ve a su taller, anda.',
  pescador: 'La abuela te busca. Su taller es el del tejado azul, junto al muñeco de nieve.',
};

const Vecinos = {
  _sprites: {},
  // Dos fotogramas (normal y volteado) y el retrato para los diálogos.
  sprites(id) {
    let s = this._sprites[id];
    if (s) return s;
    const D = SPR_VECINOS[id], V = VECINOS[id], a = D.marcos[0];
    const b = D.marcos[1] || moverFilas(a, 0, V.cabeza, 1);
    const hacer = f => { const n = sprite(f, D.pal); return { n, v: voltear(n) }; };
    s = { marcos: [hacer(a), hacer(b)] };
    this._sprites[id] = s;
    return s;
  },
  // El saludo siguiente, sin repetir el último.
  saludo(id) {
    const V = VECINOS[id];
    V.ultimo = ((V.ultimo ?? Math.floor(Math.random() * V.saludos.length)) + 1 + Math.floor(Math.random() * (V.saludos.length - 1))) % V.saludos.length;
    return V.saludos[V.ultimo];
  },
  // Lo que se puede pedir a cada vecino (las pociones de Remedios dependen de cuántas llevas; los encargos de
  // Anselmo, de que hayas salido a la Costa).
  opciones(id) {
    if (id === 'tabernero') return [...(Juego.tabernaAbierta() ? [['encargo', 'Encargos']] : []), ['rumor', 'Otro rumor'], ['adios', 'Adiós']];
    if (id !== 'tendera') return VECINOS[id].opciones;
    const J = Juego.J, falta = POCIONES_MAX - J.pociones, faltaLuz = POCIONES_MAX - J.pocionesLuz, op = [];
    if (falta > 0) op.push(['pocion', 'Una poción · ' + textoDoblones(PRECIO_POCION)]);
    if (faltaLuz > 0) op.push(['pocionLuz', 'Una de Luz · ' + textoDoblones(PRECIO_POCION_LUZ)]);
    if (falta + faltaLuz > 1) op.push(['llenar', `Llenar (${falta + faltaLuz}) · ${textoDoblones(falta * PRECIO_POCION + faltaLuz * PRECIO_POCION_LUZ)}`]);
    op.push(['ropa', 'Ropa y abalorios'], ['adios', 'Adiós']);
    return op;
  },
  // Lo que dice Anselmo al pagarte los encargos cumplidos.
  textoPago(p) {
    const cuantos = p.n === 1 ? '¡Encargo cumplido!' : `¡${p.n === 2 ? 'Dos' : p.n} encargos cumplidos!`;
    return `${cuantos} Aquí tienes lo tuyo: ${textoDoblones(p.doblones)}. Y lo apunto en la pizarra, que eres de fiar.`;
  },
  // Anselmo propone un encargo (el que toca, o el siguiente si pides otro).
  proponerEncargo(id) {
    const sigue = texto => ({ paginas: [texto], opciones: this.opciones('tabernero') });
    if (Juego.encargos.length >= ENCARGOS_MAX) return sigue('Ya llevas dos encargos míos. Termina alguno y vuelve, que no quiero que te me desmayes.');
    if (!id) return sigue('Ahora mismo no tengo nada más. Vuelve cuando la Bruma se ponga pesada, que siempre se pone.');
    this.propuesto = id;
    const E = ENCARGOS[id], p = Juego.premioEncargo(id), otro = Juego.encargosLibres().length > 1;
    return {
      paginas: [E.pide, `${E.texto}: te pago ${textoDoblones(p.doblones)}. ¿Trato?`],
      opciones: [['aceptar', 'Acepto'], ...(otro ? [['otroEncargo', 'Otro encargo']] : []), ['adios', 'Ahora no']],
    };
  },
  // Lo que dice un vecino al hablarle: { paginas, opciones } o { paginas, alFinal } si es parte de una misión.
  charla(id) {
    const m = MISIONES[Juego.mision];
    // Anselmo paga los encargos cumplidos nada más verte
    const pago = id === 'tabernero' ? Juego.cobrarEncargos() : null, pagina = pago ? [this.textoPago(pago)] : [];
    if (m && m.tipo === 'hablar' && m.dato === id) {
      return { paginas: [...pagina, ...(CHARLAS_MISION[m.id] || CHARLAS_MISION[id])], opciones: null, alFinal: () => Juego.progresoMision('hablar', id) };
    }
    if (pago) return { paginas: pagina, opciones: this.opciones(id) };
    if (m && m.id === 'abuela' && PISTAS_ABUELA[id]) return { paginas: [PISTAS_ABUELA[id]], opciones: this.opciones(id) };
    return { paginas: [this.saludo(id)], opciones: this.opciones(id) };
  },
  // Responde a una opción: devuelve una charla nueva, o lo que hay que abrir ({ panel }, { atributos }, { cerrar }).
  elegir(id, op) {
    const J = Juego.J, sigue = texto => ({ paginas: [texto], opciones: this.opciones(id) });
    switch (op) {
      case 'adios': return { cerrar: true };
      case 'comprar': return { panel: 'tienda', pestana: 'comprar', tienda: 'herrero' };
      case 'vender': return { panel: 'tienda', pestana: 'vender', tienda: 'herrero' };
      case 'ropa': return { panel: 'tienda', pestana: 'comprar', tienda: 'tendera' };
      case 'rumor': case 'historia': return sigue(this.saludo(id));
      case 'pocion': {
        if (Juego.comprarPociones(1)) return sigue('¡Aquí tienes! Que no te pille la Bruma.');
        if (J.pociones >= POCIONES_MAX) return sigue('Ya llevas cinco. Más no te caben, que se rompen.');
        return sigue('Sin doblones no hay pociones, cariño. Ni fiado, que conozco a tu abuelo.');
      }
      case 'pocionLuz': {
        if (Juego.comprarPociones(1, true)) return sigue('La dorada lleva dentro un rayito del faro. Bébela cuando te falte Luz.');
        if (J.pocionesLuz >= POCIONES_MAX) return sigue('Ya llevas cinco de Luz. Más no te caben, que se rompen.');
        return sigue('Sin doblones no hay pociones, cariño. Ni fiado, que conozco a tu abuelo.');
      }
      case 'llenar': {
        // primero las rojas y luego las doradas, hasta donde lleguen los doblones
        const n = Juego.comprarPociones(POCIONES_MAX) + Juego.comprarPociones(POCIONES_MAX, true);
        if (n > 1) return sigue(`${n} pociones, bien tapaditas. Las rojas saben a algas; las doradas, a faro.`);
        if (n === 1) return sigue('Solo te llega para una. ¡Aquí tienes!');
        return sigue('Sin doblones no hay pociones, cariño. Ni fiado, que conozco a tu abuelo.');
      }
      case 'encargo': return this.proponerEncargo(Juego.siguienteEncargo());
      case 'otroEncargo': return this.proponerEncargo(Juego.siguienteEncargo(this.propuesto));
      case 'aceptar': {
        if (!this.propuesto || !Juego.aceptarEncargo(this.propuesto)) return sigue('Uy, ya llevas encargos de sobra. Termina alguno y vuelve.');
        Juego.consejo('encargos', 'Toca la misión, arriba a la izquierda, para elegir cuál sigue la flecha',
          'Haz clic en la misión, arriba a la izquierda, para elegir cuál sigue la flecha', 5);
        return sigue('¡Trato hecho! Cuando acabes, vuelve y te pago. Aquí no se fía... salvo a tu abuelo.');
      }
      case 'recolocar': {
        const gastados = Juego.puntosGastados(), coste = Juego.costeRecolocar();
        // sin puntos puestos pero con puntos por repartir: no hay nada que descoser, se le abre la ficha
        if (gastados <= 0 && J.puntos > 0) {
          return { paginas: [`¡Si aún no has puesto ninguno de tus ${J.puntos} puntos, cielo! Toma, repártelos a tu gusto, que eso es gratis.`],
            opciones: null, alFinal: () => UI.abrir('atributos') };
        }
        if (gastados <= 0) return sigue('No tienes ningún punto puesto, cielo. Ve a ganar algún nivel y vuelve.');
        if (J.doblones < coste) return sigue(`Son ${textoDoblones(coste)}, cariño. La lana no crece en los árboles.`);
        return {
          paginas: [`Te descoso los ${gastados} puntos por ${textoDoblones(coste)} y luego los repartes como quieras. ¿Lo hago?`],
          opciones: [['si', 'Sí, recolócalos'], ['no', 'Mejor no']],
        };
      }
      case 'si': return Juego.recolocar() ? { atributos: true } : sigue('Uy, se me ha enredado el hilo. Vuelve a pedírmelo.');
      case 'olvidar': {
        const gastados = Juego.rangosGastados(), coste = Juego.costeOlvidar();
        if (gastados <= 0 && J.puntosHab > 0) {
          return { paginas: ['¡Si aún no has gastado ningún punto de habilidad! Toma, elige tú, que eso es gratis.'],
            opciones: null, alFinal: () => UI.abrir('habilidades') };
        }
        if (gastados <= 0) return sigue('Solo sabes el Remolino, y ese no se olvida. Ve a ganar algún nivel y vuelve.');
        if (J.doblones < coste) return sigue(`Son ${textoDoblones(coste)}, cariño. Desenredar una cabeza cuesta lo suyo.`);
        return {
          paginas: [`Te descoso lo aprendido y te devuelvo ${gastados === 1 ? 'el punto' : 'los ' + gastados + ' puntos'} de habilidad por ${textoDoblones(coste)}. El Remolino te lo dejo, que ese lo sabes de siempre. ¿Lo hago?`],
          opciones: [['siHab', 'Sí, recolócalas'], ['no', 'Mejor no']],
        };
      }
      case 'siHab': return Juego.olvidarHabilidades() ? { habilidades: true } : sigue('Uy, se me ha enredado el hilo. Vuelve a pedírmelo.');
      case 'no': return sigue('Tú sabrás. Aunque esa forma de repartir... en fin.');
    }
    return { cerrar: true };
  },
};
