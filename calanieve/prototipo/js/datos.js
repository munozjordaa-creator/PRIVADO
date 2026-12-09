'use strict';
/* Datos del prototipo: sprites, armas, bonificaciones, misiones y los números del capítulo 15 del manual. */

// ---------------------------------------------------------------- sprites (un carácter = un píxel)
const SPR = {
  // El personaje de frente, igual que en la maqueta del manual (capítulo 11).
  jugador: [
    '........HHH.........', '.......HhhhH........', '......dhhhhhd.......', '......dsssssd.......',
    '......gqgggqg.......', '......sggSggs.......', '......bsssssb.......', '......bbBBBbb.......',
    '......bbbSbbb.......', '.......bbbbb........', '....ffffbbbffff.....', '...cfFfffFfffFffc...',
    '..cCrrrlrrrrlrrrCc..', '..cCnwnlnwnwlnwrrrls', '..cCrrwrlmmlrwrRRRlS', '..cCrRrwrrrrwrRCc...',
    '..cCrnwnwnwnwnnCcc..', '.ccClLLyLLM123MCcc..', '.ccCsppppPppppPCcc..', '.cyyyppppPppppPCccc.',
    '.cMmCpppPPppppPCccc.', 'cMmcCpppPCpppPCCccc.', 'MmccCpppPCpppPCCcccc', 'mcccCpppPCpppPCCcccc',
    '.CccCpppPCpppPCCcccC', '..CcCpppP.pppP.CccC.', '.....pppP.pppP......', '.....KKKK.KKKK......',
    '.....kkkk.kkkk......', '....kkkkk.kkkkk.....',
  ],
  // De espaldas: se ve la capa verde con el cuello de piel.
  jugadorEspalda: [
    '........HHH.........', '.......HhhhH........', '......dhhhhhd.......', '......hhHhhhh.......',
    '......ghhhhHg.......', '......hhhhhhh.......', '......dhhHhhd.......', '.......dhhhd........',
    '........sSs.........', '....fffFfffFfff.....', '...cfFfffFfffFffc...', '..cCfffFfffFfffCc...',
    '..cCcccCccccCcccCc..', '..cCcccCccccCcccCc..', '..cCcccCccccCcccCcc.', '..cCcccCccccCcccCcc.',
    '.ccCcccCccccCcccCcc.', '.ccCcccCccccCcccCcc.', '.ccCcccCccccCcccCccc', '.cCccccCccccCccccCcc',
    '.cCccccCccccCccccCcc', 'cCcccccCccccCccccCcc', 'cCcccccCccccCccccCcc', 'cCccccCcccccCccccCcc',
    '.CccccCcccccCcccCccC', '..CCCCCCCCCCCCCCCC..', '.....pppP.pppP......', '.....KKKK.KKKK......',
    '.....kkkk.kkkk......', '....kkkkk.kkkkk.....',
  ],
  cangrejoCuerpo: ['....sssssss....', '...sSSSSSSSs...', '..sSSsSSSsSSs..', '..sSSSSSSSSSs..', '...sssssssss...'],
  pinzasAbiertas: ['AA...........AA', 'A.A.........A.A', '.AA..e...e..AA.', '...A.l...l.A...'],
  pinzasCerradas: ['...............', '.AA.........AA.', 'AAA..e...e..AAA', '...A.l...l.A...'],
  patasA: ['..l.l.l.l.l.l..', '.l.l.......l.l.'],
  patasB: ['.l.l.l...l.l.l.', 'l.l.........l.l'],
  ojos: ['e...e', 'l...l'],
  // Baliza: un farol con jaula de hierro sobre un poste y una base de piedra (el cristal G brilla al encenderla).
  baliza: [
    '......yyyy......', '.....yMMMMy.....', '....yMMMMMMy....', '....MmmmmmmM....', '....MGgGGGGM....',
    '....MgGGGGGM....', '....MGGGGGGM....', '....MGGGGGGM....', '....MGGGGGGM....', '....MmmmmmmM....',
    '...yyyyyyyyyy...', '.....mMMMMm.....', '.......kK.......', '.......kK.......', '......bbbb......',
    '.......kK.......', '.......kK.......', '.......kK.......', '.......kK.......', '.......kK.......',
    '......bbbb......', '.......kK.......', '.......kK.......', '.......kK.......', '.......kK.......',
    '......kkKK......', '.....bbbbbb.....', '.....srrrrR.....', '...ssrrrrrrRR...', '..srrrrrrrrrrR..',
    '..rrrRrrrrRrrR..', '..RrrrrrrrrrRR..', '...RRRRRRRRRR...',
  ],
  cartel: [
    'kkkkkkkkkkkkkkkk', 'kKKKKKKKKKKKKKKk', 'kKyyKKyyyKKyKKKk', 'kKKKKKKKKKKKKKKk', 'kkkkkkkkkkkkkkkk',
    '.......kK.......', '.......kK.......', '.......kK.......', '.......kK.......', '......kkKk......',
  ],
  // Chispa, el perro de agua de Miguel, de perfil y mirando a la derecha (se voltea para ir a la izquierda).
  chispa: ['.........cbc...', '........cbcbc..', '.c.....BBbbnbb.', 'cb.....BBbbbbbn', 'bc.....BBBbbbb.', '.bbcbcbbBrrr...', '.bcbcbcbbbRrw..', '.bbcbcbcbbbww..', '..bbbbbbbbbw...', '..bb....bb.....', '..bb....bb.....'],
  chispaPasoA: ['.........cbc...', '........cbcbc..', '.......BBbbnbb.', 'c......BBbbbbbn', 'bb.....BBBbbbb.', '.bbcbcbbBrrr...', '.bcbcbcbbbRrw..', '.bbcbcbcbbbww..', '..bbbbbbbbbw...', '..b.b..b.b.....', '.b...bb...b....'],
  chispaPasoB: ['.........cbc...', '........cbcbc..', '.c.....BBbbnbb.', 'cb.....BBbbbbbn', 'bc.....BBBbbbb.', '.bbcbcbbBrrr...', '.bcbcbcbbbRrw..', '.bbcbcbcbbbww..', '..bbbbbbbbbw...', '...bb..bb......', '...b...b.......'],
  chispaSentada: ['.........cbc...', '........cbcbc..', '.......BBbbnbb.', '.......BBbbbbbn', '.......BBBbbbb.', '......cbBrrr...', '......bcbbRrw..', '.....cbcbbbww..', '.....bcbcbbw...', '....bcbcb.bb...', '..bbbbcbb.bb...'],
  chispaLadra: ['.........cbc...', '........cbcbc..', '.c.....BBbbnbbn', 'cb.....BBbbbb..', 'bc.....BBBbbt..', '.bbcbcbbBrrrbb.', '.bcbcbcbbbRrw..', '.bbcbcbcbbbww..', '..bbbbbbbbbw...', '..bb....bb.....', '..bb....bb.....'],
  // El ahogado del manual (capítulo 11): un marinero con la camisa a rayas, algas en el pelo y los ojos de la Bruma.
  // Todos sus dibujos miden 16 de ancho para que el cuerpo no se mueva al cambiar de postura.
  ahogado: [
    '......hhhh......', '.....hhhhhh.....', '....hvssssh.....', '....vseSSes.....', '.....sssSss.....',
    '.....sSkkSs.....', '......ssss......', '....bwbwbwbw....', '...sbwbwbwbws...', '..ssbwbwbwbwss..',
    '..s.wbwbwbwb.s..', '..v.bwbwbwbw.v..', '..s.wbwbwbwb.s..', '....dddddddd....', '....dddd.ddd....',
    '....ddd..ddd....', '....ddd..ddd....', '....ddd..ddd....', '....ssS..sSs....',
  ],
  // con los brazos en alto, antes de agarrar
  ahogadoArriba: [
    '..v...hhhh...v..', '..s..hhhhhh..s..', '..s.hvssssh..s..', '..ssvseSSes.ss..', '...s.sssSss.s...',
    '...s.sSkkSs.s...', '....s.ssss.s....', '....bwbwbwbw....', '....bwbwbwbw....', '....wbwbwbwb....',
    '....bwbwbwbw....', '....wbwbwbwb....', '....bwbwbwbw....', '....dddddddd....', '....dddd.ddd....',
    '....ddd..ddd....', '....ddd..ddd....', '....ddd..ddd....', '....ssS..sSs....',
  ],
  // agarrando: el brazo derecho estirado hacia delante
  ahogadoAgarra: [
    '......hhhh......', '.....hhhhhh.....', '....hvssssh.....', '....vseSSes.....', '.....sssSss.....',
    '.....sSkkSs.....', '......ssss......', '....bwbwbwbwssss', '...sbwbwbwbw.ssv', '..ssbwbwbwbw....',
    '..s.wbwbwbwb....', '..v.bwbwbwbw....', '..s.wbwbwbwb....', '....dddddddd....', '....dddd.ddd....',
    '....ddd...ddd...', '....ddd...ddd...', '...ddd....ddd...', '...ssS....sSs...',
  ],
  // El contrabandista poseído: pañuelo rojo, chaleco, faja y una botella en la mano. La Bruma le enciende los ojos.
  contrabandista: [
    '......RrrR......', '.....RrrrrrR....', '...Rrhhhhhhr....', '...R.hseSses....', '..R..ssssSssy...',
    '......sbkkbS....', '.......bbbb.....', '....vvwwwwvv....', '...svvwwwwvvs...', '..ssvvwwwwvvss..',
    '..s.vvwwwwvv.s..', '..s.vvwwwwvv.c..', '..s.mmmmmmmm.g..', '....pppppppp.G..', '....pppp.ppp.G..',
    '....ppp..ppp....', '....PPP..PPP....', '....ooo..ooo....', '...oooo..oooo...',
  ],
  // con la botella en alto, apuntando
  contrabandistaApunta: [
    '......RrrR...G..', '.....RrrrrrR.G..', '...Rrhhhhhhr.g..', '...R.hseSses.s..', '..R..ssssSssys..',
    '......sbkkbS.s..', '.......bbbb.s...', '....vvwwwwvvs...', '...svvwwwwvv....', '..ssvvwwwwvv....',
    '..s.vvwwwwvv....', '..s.vvwwwwvv....', '..s.mmmmmmmm....', '....pppppppp....', '....pppp.ppp....',
    '....ppp..ppp....', '....PPP..PPP....', '....ooo..ooo....', '...oooo..oooo...',
  ],
  // tras lanzar (o al acuchillar, con la hoja en la mano)
  contrabandistaLanza: [
    '......RrrR......', '.....RrrrrrR....', '...Rrhhhhhhr....', '...R.hseSses....', '..R..ssssSssy...',
    '......sbkkbS....', '.......bbbb.....', '....vvwwwwvvssss', '...svvwwwwvv....', '..ssvvwwwwvv....',
    '..s.vvwwwwvv....', '..s.vvwwwwvv....', '..s.mmmmmmmm....', '....pppppppp....', '....pppp.ppp....',
    '....ppp...ppp...', '....PPP...PPP...', '....ooo...ooo...', '...oooo...oooo..',
  ],
  // agachado junto a su farol, esperando
  contrabandistaAgachado: [
    '......RrrR......', '.....RrrrrrR....', '...Rrhhhhhhr....', '...R.hseSses....', '..R..ssssSssy...',
    '......sbkkbS....', '.......bbbb.....', '....vvwwwwvv....', '...svvwwwwvvs...', '..ssvvwwwwvvss..',
    '..s.vvwwwwvv.c..', '..s.mmmmmmmm.g..', '...pppppppppp.G.', '..ppppp..ppppp..', '..ooo......ooo..',
  ],
  // objetos tirados en el suelo
  sueloAncla: ['...m...', '..mMm..', '...m...', 'M..m..M', '.M.m.M.', '..MMM..'],
  sueloEspada: ['..y..........', 'kkyymmmmmmmm.', '..y.MMMMMMMMm'],
  sueloDaga: ['.y......', 'kymmmmm.', '.yMMMMMm'],
  sueloHacha: ['.......mm.', 'kkkkkkkmMm', '.......mmm', '........m.'],
  sueloArpon: ['...........mm..', 'kkkkkkkkkkkmMmm', '...........mm..'],
  sueloBallesta: ['......m..', '......mk.', 'kkkkkkkmM', '......mk.', '......m..'],
  sueloPocion: ['..k..', '.www.', 'wrrrw', 'wrRrw', '.www.'],
  sueloMonedas: ['..yY...', '.YyyYy.', 'yYyYyyY'],
  // iconos de la interfaz (12×12)
  iconoBolsa: [
    '....kkkk....', '...k....k...', '...k....k...', '..kkkkkkkk..', '.kKKKKKKKKk.', '.kKKKKKKKKk.',
    '.kKKKyyKKKk.', '.kKKKyyKKKk.', '.kKKKKKKKKk.', '.kKKKKKKKKk.', '..kkkkkkkk..',
  ],
  iconoPausa: ['............', '..www..www..', '..wWw..wWw..', '..wWw..wWw..', '..wWw..wWw..',
    '..wWw..wWw..', '..wWw..wWw..', '..wWw..wWw..', '..www..www..'],
  iconoEsquiva: [
    '................', '................', '...bb...bb......', '....bb...bb.....', '.....bb...bb....',
    'w.....bb...bb...', '.ww....bb...bb..', '..ww....bb...bb.', '.ww....bb...bb..', 'w.....bb...bb...',
    '.....bb...bb....', '....bb...bb.....', '...bb...bb......', '................',
  ],
};

const PAL = {
  jugador: {
    H: '#7a4a2a', h: '#4a2c1a', d: '#33201a', s: '#d9a27a', S: '#b57b57', g: '#141418', q: '#7a8ca8',
    b: '#5a3520', B: '#3e2416', f: '#8a9c76', F: '#5c7050', r: '#c23b2c', R: '#8e2a20', w: '#f2ece0',
    n: '#2f7a46', c: '#2f5a34', C: '#21422a', l: '#7a4a2a', L: '#4f2f19', m: '#e4e8ee', M: '#8a919c',
    p: '#5f6440', P: '#454a2e', k: '#3a2618', K: '#5a3a22', y: '#e8c050', 1: '#2a6a3a', 2: '#ff4a3a', 3: '#4aa8ff',
  },
  cangrejo: { A: '#8a52a6', s: '#5e3c76', S: '#3a2448', l: '#2a1a36', e: '#ffb0f4' },
  cangrejoElite: { A: '#b04ad0', s: '#4a2a66', S: '#2a1440', l: '#1e1028', e: '#fff0ff' },
  ahogado: { h: '#22302e', v: '#3f7a3a', s: '#8fb3a0', S: '#62857a', k: '#1a1a20', e: '#ffb0f4', b: '#2c3e5a', w: '#9aa6b6', d: '#2a2a36' },
  ahogadoElite: { h: '#1a1426', v: '#7a3fb0', s: '#a4b8c8', S: '#6a7a9a', k: '#140c1c', e: '#fff0ff', b: '#3a1e5a', w: '#b8a0d8', d: '#221a30' },
  contrabandista: { R: '#8e2a20', r: '#c23b2c', h: '#2a1a14', s: '#c9a08a', S: '#9a7062', e: '#ffb0f4', y: '#e8c050', b: '#5a4038',
    k: '#2a1414', v: '#3a2a22', w: '#c8bca0', m: '#7a2a5a', p: '#5a4030', P: '#46321f', o: '#2a1a14', g: '#3a7a4a', G: '#4a9a5a', c: '#c8a070' },
  contrabandistaElite: { R: '#3a1a4a', r: '#7a3fb0', h: '#1a1014', s: '#c4a8b0', S: '#8a6878', e: '#fff0ff', y: '#e8c050', b: '#4a3048',
    k: '#1a0e1a', v: '#2a1a2a', w: '#b8a8c8', m: '#c03ae0', p: '#3a2a40', P: '#2a1e30', o: '#1a1018', g: '#7a3fb0', G: '#c060f0', c: '#c8a070' },
  balizaApagada: { y: '#6a5a3a', M: '#5a5f6b', m: '#33363e', G: '#2a2438', g: '#4a4058', k: '#5a3a22', K: '#3a2618', b: '#3e4250', s: '#9a96a0', r: '#7a7680', R: '#4e4a58' },
  balizaEncendida: { y: '#e8c050', M: '#8d939f', m: '#5a5f6b', G: '#ffe07a', g: '#ffffff', k: '#6a4428', K: '#3a2618', b: '#4a4e58', s: '#a8a4ac', r: '#8a8690', R: '#5a5664' },
  cartel: { k: '#5a3a22', K: '#8a5a32', y: '#e8c050' },
  suelo: { k: '#8a5a32', y: '#e8c050', m: '#e4e8ee', M: '#9aa2ae', w: '#c8d8e8', r: '#c0202c', R: '#ff7a7a', Y: '#b8901e' },
  icono: { k: '#3a2618', K: '#8a5a32', y: '#e8c050', w: '#f2ece0', W: '#8d939f', b: '#7ad0ff' },
  chispa: { b: '#6e4026', c: '#9a6438', B: '#4a2816', w: '#efe6d6', n: '#1a1010', r: '#c23b2c', R: '#8e2a20', t: '#e8707a' },
};

// ---------------------------------------------------------------- números del capítulo 15
function interpolar(tabla, n) {
  if (n <= tabla[0][0]) return tabla[0][1];
  for (let i = 1; i < tabla.length; i++) {
    const [a, va] = tabla[i - 1], [b, vb] = tabla[i];
    if (n <= b) return va + (vb - va) * (n - a) / (b - a);
  }
  return tabla[tabla.length - 1][1];
}
const BAL = {
  danoArma: n => 6 + 3 * n,
  vidaEnemigo: n => Math.round(interpolar([[1, 35], [10, 160], [20, 350], [30, 570], [40, 840], [50, 1150], [60, 1500]], n)),
  golpeEnemigo: n => Math.round(interpolar([[1, 9], [10, 20], [20, 32], [30, 44], [40, 56], [50, 68], [60, 80]], n)),
  xpEnemigo: n => 5 * Math.pow(n, 1.2),
  xpNivel: n => Math.round(100 * Math.pow(n, 1.5)),
  vidaMax: (nivel, vida) => 50 + 10 * nivel + 5 * vida,
  luzMax: luz => 50 + 2 * luz,
  reduccion: (def, nivelEnemigo) => def / (def + 50 * nivelEnemigo),
  velBonus: v => Math.min(0.75, 0.005 * v),
  critBase: 0.05,
  critMult: 1.5,
  probObjeto: 0.20,
  probMagico: 0.25,
  elite: { vida: 3, xp: 3, dano: 2 },
};

// ---------------------------------------------------------------- armas (capítulo 8, materiales de la Costa)
const FAMILIAS = {
  espada: { nombre: 'Machete de hierro viejo', g: 'm', tipo: 'Espada a una mano', icono: 'espada', suelo: 'sueloEspada',
    vel: 1.35, mult: 1.0, alcance: 1.55, arco: 115, crit: 0 },
  daga: { nombre: 'Cuchillo de pescador', g: 'm', tipo: 'Daga a una mano', icono: 'daga', suelo: 'sueloDaga',
    vel: 1.8, mult: 0.78, alcance: 1.35, arco: 85, crit: 0.05 },
  hacha: { nombre: 'Hacha de leñador', g: 'f', tipo: 'Hacha a dos manos', icono: 'hacha', suelo: 'sueloHacha',
    vel: 0.95, mult: 1.45, alcance: 1.7, arco: 160, crit: 0 },
  arpon: { nombre: 'Arpón corto', g: 'm', tipo: 'Arpón a dos manos', icono: 'arpon', suelo: 'sueloArpon',
    vel: 1.15, mult: 1.15, alcance: 2.4, arco: 50, crit: 0 },
  ballesta: { nombre: 'Ballesta ligera', g: 'f', tipo: 'Ballesta a distancia', icono: 'ballesta', suelo: 'sueloBallesta',
    vel: 1.05, mult: 1.05, alcance: 7.5, arco: 0, crit: 0, distancia: true },
};
const PESO_FAMILIA = [['espada', 30], ['daga', 20], ['hacha', 18], ['arpon', 17], ['ballesta', 15]];

// Bonificaciones de los objetos mágicos; el adjetivo concuerda con el género del arma.
const AFIJOS = {
  afilado: { m: 'afilado', f: 'afilada', texto: v => `+${v} % de daño`, tirar: n => azarEntero(10, 20) },
  veloz: { m: 'veloz', f: 'veloz', texto: v => `+${v} % de velocidad de ataque`, tirar: n => azarEntero(8, 15) },
  certero: { m: 'certero', f: 'certera', texto: v => `+${v} % de crítico`, tirar: n => azarEntero(3, 6) },
  robusto: { m: 'robusto', f: 'robusta', texto: v => `+${v} de vida`, tirar: n => azarEntero(8, 14) + 2 * n },
  luminoso: { m: 'luminoso', f: 'luminosa', texto: v => `+${v} de Luz máxima`, tirar: n => azarEntero(6, 10) + n },
};

// fondo: el color del hueco del objeto en la bolsa. precio: cuánto más vale que uno común.
const RAREZAS = {
  comun: { nombre: 'Común', color: '#c8c8c8', fondo: 'rgba(30,24,40,0.9)', precio: 1 },
  magico: { nombre: 'Mágico', color: '#5f9bff', fondo: 'rgba(30,40,80,0.9)', precio: 2.2 },
  raro: { nombre: 'Raro', color: '#ecdf45', fondo: 'rgba(62,54,18,0.9)', precio: 4 },
  legendario: { nombre: 'Legendario', color: '#ff8a1f', fondo: 'rgba(74,36,10,0.9)', precio: 8 },
};
// Los objetos raros llevan tres bonificaciones y un nombre inventado: «Colmillo de la Marea».
const NOMBRES_RARO = [
  ['Colmillo', 'Mordisco', 'Aguijón', 'Diente', 'Filo', 'Garra', 'Zarpa', 'Espina', 'Lamento', 'Canto', 'Susurro', 'Rugido'],
  ['de la Marea', 'del Naufragio', 'de Sal', 'de la Tormenta', 'de Coral', 'del Abismo', 'de la Resaca', 'del Arrecife',
    'de Espuma', 'del Acantilado', 'de la Galerna', 'del Fondo'],
];
// Los legendarios tienen nombre propio, números fijos y un poder único (capítulo 8).
const LEGENDARIOS = {
  ancla: { nombre: 'Ancla del Capitán Ahogado', fam: 'hacha', icono: 'ancla', suelo: 'sueloAncla', nivel: 10, mult: 1.6,
    afijos: [['afilado', 20], ['robusto', 40]], unico: 'ola', texto: 'Cada tercer golpe lanza una ola que aparta a los enemigos' },
};

// Los enemigos de la Costa (capítulo 9): cuánto aguantan, pegan y dan comparados con un cangrejo de su nivel.
const TIPOS_ENEMIGO = {
  cangrejo: { nombre: 'Cangrejo de bruma', vida: 1, dano: 1, xp: 1, r: 0.32, rElite: 0.36 },
  ahogado: { nombre: 'Ahogado', vida: 1.5, dano: 1.25, xp: 1.4, r: 0.34, rElite: 0.4 },
  contrabandista: { nombre: 'Contrabandista poseído', vida: 0.9, dano: 1, xp: 1.3, r: 0.3, rElite: 0.34 },
  capitan: { nombre: 'El Capitán Ahogado', vida: 20, dano: 2, xp: 20, r: 0.72, rElite: 0.72 },
};
const ELITES = {
  cangrejo: ['Pinzas Negras', 'Caparazón de Niebla', 'Tenaza Vieja', 'Ojos de Bruma', 'el Rompecascos', 'Garra Sombría'],
  ahogado: ['Barbas de Alga', 'el Sin Ancla', 'Manos de Sal', 'el Grumete Perdido', 'Ojos de Marea', 'el Marinero Gris'],
  contrabandista: ['Botella Rota', 'el Tuerto', 'Mechas', 'Garfio de Plata', 'la Ratera del Puerto', 'Bolsillos Hondos'],
};
const MODS_ELITE = {
  rapido: { nombre: 'rápido' },
  escudo: { nombre: 'escudo de sombra' },
  explosivo: { nombre: 'explosivo' },
};

// La cadena de misiones de la fase 2: empieza en Calanieve, sigue en la Costa, baja a las cuevas marinas a por el
// Capitán Ahogado y vuelve con la abuela. tipo: hablar (con un vecino), llegar (a un mapa), matar, baliza, elite, jefe.
// dato: con quién, adónde, qué enemigo o en qué mapa.
const MISIONES = [
  { id: 'abuela', texto: 'Habla con la abuela en su taller', meta: 1, tipo: 'hablar', dato: 'abuela', xp: 20, doblones: 25 },
  { id: 'costa', texto: 'Sal a la Costa por el camino del este', meta: 1, tipo: 'llegar', dato: 'costa', xp: 20, doblones: 0 },
  { id: 'cangrejos', texto: 'Caza cangrejos de bruma', meta: 15, tipo: 'matar', dato: 'cangrejo', xp: 60, doblones: 40, arma: true },
  { id: 'balizas', texto: 'Enciende las balizas apagadas', meta: 2, tipo: 'baliza', dato: 'costa', xp: 150, doblones: 80 },
  { id: 'elites', texto: 'Derrota enemigos élite', meta: 3, tipo: 'elite', xp: 300, doblones: 150, arma: true },
  { id: 'taberna', texto: 'Cuéntaselo a Anselmo en la taberna', meta: 1, tipo: 'hablar', dato: 'tabernero', xp: 100, doblones: 60 },
  { id: 'cuevas', texto: 'Entra en las cuevas marinas, al este de la playa', meta: 1, tipo: 'llegar', dato: 'cuevas', xp: 150, doblones: 50 },
  { id: 'capitan', texto: 'Derrota al Capitán Ahogado en su barco', meta: 1, tipo: 'jefe', dato: 'capitan', xp: 1000, doblones: 300 },
  { id: 'brujula', texto: 'Lleva la brújula de Miguel a la abuela', meta: 1, tipo: 'hablar', dato: 'abuela', xp: 300, doblones: 150 },
];
// El orden de los mapas, para saber por qué salida se va de uno a otro.
const RUTA_MAPAS = ['calanieve', 'costa', 'cuevas'];

// Las cuatro habilidades de la barra, una por botón alrededor del de ataque (rama = color del botón).
const HABILIDADES = [
  { id: 'remolino', nombre: 'Remolino', coste: 20, cd: 2.5, icono: 'remolino', rama: 'acero' },
  { id: 'rayo', nombre: 'Rayo de Luz', coste: 25, cd: 1.2, icono: 'rayo', rama: 'luz' },
  { id: 'escudo', nombre: 'Escudo de Luz', coste: 30, cd: 10, icono: 'escudoLuz', rama: 'luz' },
  { id: 'gancho', nombre: 'Gancho', coste: 10, cd: 4, icono: 'gancho', rama: 'art' },
];
// El Escudo de Luz absorbe daño (una parte de la vida máxima) durante unos segundos.
const ESCUDO_LUZ = { parte: 0.35, dur: 6 };

// Atributos (capítulo 6): empiezas con 10 en cada uno y cada nivel da 5 puntos para repartir.
const ATRIBUTO_INICIAL = 10, PUNTOS_NIVEL = 5;
const ATRIBUTOS = [
  { id: 'ataque', nombre: 'Ataque', efecto: '+1 % de daño por punto' },
  { id: 'defensa', nombre: 'Defensa', efecto: 'Recibes menos daño' },
  { id: 'velocidad', nombre: 'Velocidad', efecto: '+0,5 % de velocidad por punto' },
  { id: 'vida', nombre: 'Vida', efecto: '+5 de vida por punto' },
  { id: 'luz', nombre: 'Luz', efecto: '+2 de Luz y +0,5 % contra la Bruma' },
];
// Cómo reparte «Repartir solo» cada tanda de 5 puntos, según el arma que llevas.
const REPARTO = {
  espada: ['ataque', 'vida', 'defensa', 'ataque', 'velocidad'],
  daga: ['ataque', 'velocidad', 'vida', 'ataque', 'velocidad'],
  hacha: ['ataque', 'vida', 'defensa', 'ataque', 'vida'],
  arpon: ['ataque', 'defensa', 'vida', 'ataque', 'luz'],
  ballesta: ['ataque', 'velocidad', 'luz', 'ataque', 'vida'],
};
// El héroe siempre es el mismo; el jugador solo elige cómo se llama. Sugerencias para el campo del nombre:
const NOMBRES_NIETO = ['Martín', 'Bruno', 'Hugo', 'Telmo', 'Mateo', 'Darío', 'Íñigo', 'Marcos'];

// "1 doblón", "12 doblones"
function textoDoblones(n) { return n + (n === 1 ? ' doblón' : ' doblones'); }

// ---------------------------------------------------------------- azar
function azar() { return Math.random(); }
function azarEntre(a, b) { return a + Math.random() * (b - a); }
function azarEntero(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function elegirPeso(lista) {
  let t = 0;
  for (const [, p] of lista) t += p;
  let r = Math.random() * t;
  for (const [k, p] of lista) { if ((r -= p) < 0) return k; }
  return lista[lista.length - 1][0];
}
function generadorSemilla(s) {
  return function () {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
