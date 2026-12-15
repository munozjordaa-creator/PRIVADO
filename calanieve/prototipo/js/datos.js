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
  // Pinzas de Hierro, el cangrejo gigante de la Costa (monstruo único): andando (a, b) y con las pinzas cerradas (c).
  pinzasHierro: {
    a: [
      '......A.........................A......', '....AHH.........................HHA....', '...AHAA.........................AAHA...',
      '...AHA...........................AHA...', '..AHA.............................AHA..', 'A.AHA...........E.....E...........AHADA',
      'D..AA...........e.....e...........AA.DD', 'DD.AAA..........l.....l..........AAA.DD', 'DDD.AAAAA.......l.....l.......AAAAA.DDD',
      '.DDDAAAAAA......l.....l......AAAAAADDD.', '..DHHHHHAAAk...SlSSSSSlS...kAAAHHHDDD..', '..AAHHHAAAA.SSSkkkkkkSSSSSS.AAAAHHHDA..',
      '..AAAAAAAAASSkkkkkkkkkkSSSSSAAAAAAAAA..', '..DAAArAAADSSkkkkkkkkkkSSSSSDAAArAAAD..', '..DDAAAAADDSSSSkkkkkkSSSSSSSDDAAAAADD..',
      '...DDDDDDDSSSSSSSSSSSSSSSSSSSDDDDDDD...', '.....DDDssSSSSSSSSSSSSSSSSSSSssDDD.....', '........sssSSSSSSSSSSSSSSSSSsss........',
      '.........sssSSSSSSSSSSSSSSSsss.........', '........llsssssSSSSSSSSSsssssll........', '.......lll.lsssssssssssssssl.lll.......',
      '.......ll..l...sssssssss...l..ll.......', '......ll..l.................l..ll......', '......ll..l.................l..ll......',
    ],
    b: [
      '......A.........................A......', '....AHH.........................HHA....', '...AHAA.........................AAHA...',
      '...AHA...........................AHA...', '..AHA.............................AHA..', 'A.AHA...........E.....E...........AHADA',
      'D..AA...........e.....e...........AA.DD', 'DD.AAA..........l.....l..........AAA.DD', 'DDD.AAAAA.......l.....l.......AAAAA.DDD',
      '.DDDAAAAAA......l.....l......AAAAAADDD.', '..DHHHHHAAAk...SlSSSSSlS...kAAAHHHDDD..', '..AAHHHAAAA.SSSkkkkkkSSSSSS.AAAAHHHDA..',
      '..AAAAAAAAASSkkkkkkkkkkSSSSSAAAAAAAAA..', '..DAAArAAADSSkkkkkkkkkkSSSSSDAAArAAAD..', '..DDAAAAADDSSSSkkkkkkSSSSSSSDDAAAAADD..',
      '...DDDDDDDSSSSSSSSSSSSSSSSSSSDDDDDDD...', '.....DDDssSSSSSSSSSSSSSSSSSSSssDDD.....', '........sssSSSSSSSSSSSSSSSSSsss........',
      '.........sssSSSSSSSSSSSSSSSsss.........', '........llsssssSSSSSSSSSsssssll........', '......ll.lllssssssssssssssslll.ll......',
      '......l..ll....sssssssss....ll..l......', '.....l..ll...................ll..l.....', '.....l..ll...................ll..l.....',
    ],
    c: [
      '.......................................', '.......................................', '.......................................',
      '....AAAA.......................AAAA....', '...AHHHH.......................HHDHA...', '...AHAAA........E.....E........AAADD...',
      '..DDDD..........e.....e..........ADDA..', '..DDAA..........l.....l..........ADDA..', '...DDAAAA.......l.....l.......AAADDA...',
      '...DDAHAAA......l.....l......AAAHDDA...', '..AHAHHHAAAk...SlSSSSSlS...kAAAHHHAHA..', '..AAHHHAAAA.SSSkkkkkkSSSSSS.AAAAHHHAA..',
      '..AAAAAAAAASSkkkkkkkkkkSSSSSAAAAAAAAA..', '..DAAArAAADSSkkkkkkkkkkSSSSSDAAArAAAD..', '..DDAAAAADDSSSSkkkkkkSSSSSSSDDAAAAADD..',
      '...DDDDDDDSSSSSSSSSSSSSSSSSSSDDDDDDD...', '.....DDDssSSSSSSSSSSSSSSSSSSSssDDD.....', '........sssSSSSSSSSSSSSSSSSSsss........',
      '.........sssSSSSSSSSSSSSSSSsss.........', '........llsssssSSSSSSSSSsssssll........', '.......lll.lsssssssssssssssl.lll.......',
      '.......ll..l...sssssssss...l..ll.......', '......ll..l.................l..ll......', '......ll..l.................l..ll......',
    ],
  },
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
  sueloColmillo: ['.v.....', 'kvwwww.', '.vMwwwM', '......w'],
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
  pinzasHierro: { s: '#2a1440', S: '#4a2a66', k: '#6e4290', A: '#7d8796', H: '#c9d1dc', D: '#3c4250', r: '#a8b2c0', l: '#1e1028', e: '#ffd0ff', E: '#ff7ad8' },
  ahogado: { h: '#22302e', v: '#3f7a3a', s: '#8fb3a0', S: '#62857a', k: '#1a1a20', e: '#ffb0f4', b: '#2c3e5a', w: '#9aa6b6', d: '#2a2a36' },
  ahogadoElite: { h: '#1a1426', v: '#7a3fb0', s: '#a4b8c8', S: '#6a7a9a', k: '#140c1c', e: '#fff0ff', b: '#3a1e5a', w: '#b8a0d8', d: '#221a30' },
  contrabandista: { R: '#8e2a20', r: '#c23b2c', h: '#2a1a14', s: '#c9a08a', S: '#9a7062', e: '#ffb0f4', y: '#e8c050', b: '#5a4038',
    k: '#2a1414', v: '#3a2a22', w: '#c8bca0', m: '#7a2a5a', p: '#5a4030', P: '#46321f', o: '#2a1a14', g: '#3a7a4a', G: '#4a9a5a', c: '#c8a070' },
  contrabandistaElite: { R: '#3a1a4a', r: '#7a3fb0', h: '#1a1014', s: '#c4a8b0', S: '#8a6878', e: '#fff0ff', y: '#e8c050', b: '#4a3048',
    k: '#1a0e1a', v: '#2a1a2a', w: '#b8a8c8', m: '#c03ae0', p: '#3a2a40', P: '#2a1e30', o: '#1a1018', g: '#7a3fb0', G: '#c060f0', c: '#c8a070' },
  balizaApagada: { y: '#6a5a3a', M: '#5a5f6b', m: '#33363e', G: '#2a2438', g: '#4a4058', k: '#5a3a22', K: '#3a2618', b: '#3e4250', s: '#9a96a0', r: '#7a7680', R: '#4e4a58' },
  balizaEncendida: { y: '#e8c050', M: '#8d939f', m: '#5a5f6b', G: '#ffe07a', g: '#ffffff', k: '#6a4428', K: '#3a2618', b: '#4a4e58', s: '#a8a4ac', r: '#8a8690', R: '#5a5664' },
  cartel: { k: '#5a3a22', K: '#8a5a32', y: '#e8c050' },
  suelo: { k: '#8a5a32', y: '#e8c050', m: '#e4e8ee', M: '#9aa2ae', w: '#c8d8e8', r: '#c0202c', R: '#ff7a7a', Y: '#b8901e', v: '#a060f0' },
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
  // La tabla del capítulo 15, por la dureza que se ajustó al jugar la porción entera (fase 2f): los enemigos de los
  // niveles 1 y 2 quedan como en la tabla, para aprender a jugar, y desde el nivel 6 aguantan un 25 % más y pegan un
  // 30 % más.
  // Y desde el nivel 11 (el Bosque de Robledo, fase 3a), hasta un 20 % más de vida y un 15 % más de golpe: cada
  // región aprieta un poco más, y al llegar al bosque el héroe ya lleva legendarios y objetos raros.
  vidaEnemigo: n => Math.round(BAL.dureza(n, 0.25, 0.2) * interpolar([[1, 35], [10, 160], [20, 350], [30, 570], [40, 840], [50, 1150], [60, 1500]], n)),
  golpeEnemigo: n => Math.round(BAL.dureza(n, 0.3, 0.15) * interpolar([[1, 9], [10, 20], [20, 32], [30, 44], [40, 56], [50, 68], [60, 80]], n)),
  dureza: (n, extra, extra2 = 0) => 1 + extra * Math.max(0, Math.min(1, (n - 2) / 4)) + extra2 * Math.max(0, Math.min(1, (n - 10) / 3)),
  xpEnemigo: n => 5 * Math.pow(n, 1.2),
  xpNivel: n => Math.round(100 * Math.pow(n, 1.5)),
  vidaMax: (nivel, vida) => 50 + 10 * nivel + 5 * vida,
  luzMax: luz => 50 + 2 * luz,
  reduccion: (def, nivelEnemigo) => def / (def + 50 * nivelEnemigo),
  velBonus: v => Math.min(0.75, 0.005 * v),
  critBase: 0.05,
  critMult: 1.5,
  probObjeto: 0.20,
  defensa: n => 4 + 3 * n,
  elite: { vida: 3, xp: 3, dano: 2 },
};

// ---------------------------------------------------------------- armas (capítulo 8, materiales de la Costa)
// manos: una o dos. capa: cómo se ve en la mano del personaje (equipo_arte.js).
const FAMILIAS = {
  espada: { nombre: 'Machete de hierro viejo', g: 'm', tipo: 'Espada a una mano', icono: 'espada', suelo: 'sueloEspada', capa: 'espada',
    manos: 1, vel: 1.35, mult: 1.0, alcance: 1.55, arco: 115, crit: 0 },
  daga: { nombre: 'Cuchillo de pescador', g: 'm', tipo: 'Daga a una mano', icono: 'daga', suelo: 'sueloDaga', capa: 'daga',
    manos: 1, vel: 1.8, mult: 0.78, alcance: 1.35, arco: 85, crit: 0.05 },
  hacha: { nombre: 'Hacha de leñador', g: 'f', tipo: 'Hacha a dos manos', icono: 'hacha', suelo: 'sueloHacha', capa: 'hacha',
    manos: 2, vel: 0.95, mult: 1.45, alcance: 1.7, arco: 160, crit: 0 },
  arpon: { nombre: 'Arpón corto', g: 'm', tipo: 'Arpón a dos manos', icono: 'arpon', suelo: 'sueloArpon', capa: 'arpon',
    manos: 2, vel: 1.15, mult: 1.15, alcance: 2.4, arco: 50, crit: 0 },
  ballesta: { nombre: 'Ballesta ligera', g: 'f', tipo: 'Ballesta a distancia', icono: 'ballesta', suelo: 'sueloBallesta', capa: 'ballesta',
    manos: 2, vel: 1.05, mult: 1.05, alcance: 7.5, arco: 0, crit: 0, distancia: true },
};
const PESO_FAMILIA = [['espada', 30], ['daga', 20], ['hacha', 18], ['arpon', 17], ['ballesta', 15]];

// ---------------------------------------------------------------- equipo (capítulo 7)
// Los trece huecos del personaje. «mano» es la mano izquierda: escudo, farol o una segunda arma de una mano.
const HUECOS = ['arma', 'mano', 'cabeza', 'hombros', 'pecho', 'capa', 'guantes', 'cinturon', 'pantalones', 'botas', 'amuleto', 'anillo1', 'anillo2'];
const NOMBRE_HUECO = {
  arma: 'Arma', mano: 'Mano izquierda', cabeza: 'Cabeza', hombros: 'Hombros', pecho: 'Pecho', capa: 'Capa', guantes: 'Guantes',
  cinturon: 'Cinturón', pantalones: 'Pantalones', botas: 'Botas', amuleto: 'Amuleto', anillo1: 'Anillo', anillo2: 'Anillo',
};
// Las piezas de la Costa, de la ropa de faena al hierro viejo. g: género y número del nombre (para los adjetivos).
// nivel: desde qué nivel salen. def: cuánta defensa dan (1 = la de un buen pecho). capa y mat: cómo se ven puestas.
// clase: escudo o farol (los dos van en la mano izquierda). luz: lo que alumbra y potencia la Luz un farol.
const PIEZAS = {
  gorro: { hueco: 'cabeza', nombre: 'Gorro de lana', g: 'm', nivel: 1, def: 0.4, capa: 'gorro', mat: 'lana', icono: 'gorro' },
  capucha: { hueco: 'cabeza', nombre: 'Capucha de cuero', g: 'f', nivel: 3, def: 0.6, capa: 'capucha', mat: 'cueroLiso', icono: 'capucha' },
  casco: { hueco: 'cabeza', nombre: 'Casco de hierro viejo', g: 'm', nivel: 6, def: 0.8, capa: 'casco', mat: 'hierro', icono: 'casco' },
  hombrerasCuero: { hueco: 'hombros', nombre: 'Hombreras de cuero', g: 'fp', nivel: 2, def: 0.45, capa: 'hombreras', mat: 'cueroLiso', icono: 'hombreras' },
  hombrerasHierro: { hueco: 'hombros', nombre: 'Hombreras de hierro viejo', g: 'fp', nivel: 6, def: 0.6, capa: 'hombreras', mat: 'hierro', icono: 'hombreras' },
  camisa: { hueco: 'pecho', nombre: 'Camisa de lona', g: 'f', nivel: 1, def: 0.6, capa: 'camisa', mat: 'lona', icono: 'camisa' },
  chaleco: { hueco: 'pecho', nombre: 'Chaleco de cuero', g: 'm', nivel: 3, def: 1.0, capa: 'chaleco', mat: 'cueroLiso', icono: 'chaleco' },
  cota: { hueco: 'pecho', nombre: 'Cota de hierro viejo', g: 'f', nivel: 6, def: 1.3, capa: 'cota', mat: 'hierro', icono: 'cota' },
  capote: { hueco: 'capa', nombre: 'Capote de hule', g: 'm', nivel: 2, def: 0.3, capa: 'capa', mat: 'hule', icono: 'capa' },
  capaCuero: { hueco: 'capa', nombre: 'Capa de cuero', g: 'f', nivel: 5, def: 0.45, capa: 'capa', mat: 'cueroLiso', icono: 'capa' },
  mitones: { hueco: 'guantes', nombre: 'Mitones de lana', g: 'mp', nivel: 1, def: 0.25, capa: 'mitones', mat: 'lanaAzul', icono: 'mitones' },
  guantesCuero: { hueco: 'guantes', nombre: 'Guantes de cuero', g: 'mp', nivel: 3, def: 0.4, capa: 'guantes', mat: 'cuero', icono: 'guantes' },
  manoplas: { hueco: 'guantes', nombre: 'Manoplas de hierro viejo', g: 'fp', nivel: 7, def: 0.55, capa: 'manoplas', mat: 'hierro', icono: 'manoplas' },
  cinto: { hueco: 'cinturon', nombre: 'Cinto de cuerda', g: 'm', nivel: 1, def: 0.15, capa: 'cinto', mat: 'cuerda', icono: 'cinto' },
  cinturon: { hueco: 'cinturon', nombre: 'Cinturón de cuero', g: 'm', nivel: 3, def: 0.3, capa: 'cinturon', mat: 'cuero', icono: 'cinturon' },
  claveteado: { hueco: 'cinturon', nombre: 'Cinturón claveteado', g: 'm', nivel: 7, def: 0.4, capa: 'claveteado', mat: 'cueroOscuro', icono: 'claveteado' },
  pantalon: { hueco: 'pantalones', nombre: 'Pantalón de faena', g: 'm', nivel: 1, def: 0.5, capa: 'pantalon', mat: 'faena', icono: 'pantalon' },
  pantalonCuero: { hueco: 'pantalones', nombre: 'Pantalón de cuero', g: 'm', nivel: 4, def: 0.75, capa: 'pantalon', mat: 'cueroLiso', icono: 'pantalon' },
  grebas: { hueco: 'pantalones', nombre: 'Grebas de hierro viejo', g: 'fp', nivel: 7, def: 0.95, capa: 'grebas', mat: 'hierro', icono: 'grebas' },
  botasGastadas: { hueco: 'botas', nombre: 'Botas gastadas', g: 'fp', nivel: 1, def: 0.3, capa: 'botas', mat: 'gastado', icono: 'botas' },
  madrenas: { hueco: 'botas', nombre: 'Madreñas', g: 'fp', nivel: 2, def: 0.4, capa: 'madrenas', mat: 'madera', icono: 'madrenas' },
  botasCuero: { hueco: 'botas', nombre: 'Botas de cuero', g: 'fp', nivel: 4, def: 0.5, capa: 'botasAltas', mat: 'cuero', icono: 'botas' },
  botasClavos: { hueco: 'botas', nombre: 'Botas claveteadas', g: 'fp', nivel: 7, def: 0.65, capa: 'claveteadas', mat: 'cueroOscuro', icono: 'botas' },
  colgante: { hueco: 'amuleto', nombre: 'Colgante de concha', g: 'm', nivel: 1, mat: 'concha', icono: 'colgante' },
  diente: { hueco: 'amuleto', nombre: 'Diente de ballena', g: 'm', nivel: 4, mat: 'hueso', icono: 'diente' },
  medalla: { hueco: 'amuleto', nombre: 'Medalla de latón', g: 'f', nivel: 7, mat: 'laton', icono: 'medalla' },
  anilloCobre: { hueco: 'anillo', nombre: 'Anillo de cobre', g: 'm', nivel: 1, mat: 'cobre', icono: 'anillo' },
  anilloHueso: { hueco: 'anillo', nombre: 'Anillo de hueso', g: 'm', nivel: 4, mat: 'hueso', icono: 'anillo' },
  sello: { hueco: 'anillo', nombre: 'Sello de hierro viejo', g: 'm', nivel: 7, mat: 'hierro', icono: 'sello' },
  escudoTablas: { hueco: 'mano', clase: 'escudo', nombre: 'Escudo de tablas', g: 'm', nivel: 1, def: 1.1, capa: 'escudoTablas', mat: 'madera', icono: 'escudoTablas' },
  rodela: { hueco: 'mano', clase: 'escudo', nombre: 'Rodela de cuero', g: 'f', nivel: 4, def: 1.3, capa: 'rodela', mat: 'cuero', icono: 'rodela' },
  escudoHierro: { hueco: 'mano', clase: 'escudo', nombre: 'Escudo de hierro viejo', g: 'm', nivel: 7, def: 1.6, capa: 'escudoHierro', mat: 'hierro', icono: 'escudo', arte: true },
  farolAceite: { hueco: 'mano', clase: 'farol', nombre: 'Farol de aceite', g: 'm', nivel: 1, luz: 1, capa: 'farol', icono: 'farol', arte: true },
  farolBarco: { hueco: 'mano', clase: 'farol', nombre: 'Farol de barco', g: 'm', nivel: 6, luz: 1.4, capa: 'farol', icono: 'farolBarco', arte: true },
  // las del Bosque de Robledo (capítulo 7: hierro, niveles 10 a 20), y la ropa de los cazadores del bosque
  capuchaCazador: { hueco: 'cabeza', nombre: 'Capucha de cazador', g: 'f', nivel: 10, def: 0.9, capa: 'capucha', mat: 'lanaVerde', icono: 'capucha' },
  yelmo: { hueco: 'cabeza', nombre: 'Yelmo de hierro', g: 'm', nivel: 12, def: 1.0, capa: 'casco', mat: 'hierroForjado', icono: 'casco' },
  hombrerasForjadas: { hueco: 'hombros', nombre: 'Hombreras de hierro', g: 'fp', nivel: 12, def: 0.75, capa: 'hombreras', mat: 'hierroForjado', icono: 'hombreras' },
  jubon: { hueco: 'pecho', nombre: 'Jubón de cazador', g: 'm', nivel: 10, def: 1.4, capa: 'chaleco', mat: 'cueroCurtido', icono: 'chaleco' },
  cotaMalla: { hueco: 'pecho', nombre: 'Cota de malla', g: 'f', nivel: 13, def: 1.65, capa: 'cota', mat: 'hierroForjado', icono: 'cota' },
  capaCazador: { hueco: 'capa', nombre: 'Capa de cazador', g: 'f', nivel: 10, def: 0.6, capa: 'capa', mat: 'lanaVerde', icono: 'capa' },
  guanteletes: { hueco: 'guantes', nombre: 'Guanteletes de hierro', g: 'mp', nivel: 13, def: 0.7, capa: 'manoplas', mat: 'hierroForjado', icono: 'manoplas' },
  cinturonCazador: { hueco: 'cinturon', nombre: 'Cinturón de cazador', g: 'm', nivel: 11, def: 0.5, capa: 'cinturon', mat: 'cueroCurtido', icono: 'cinturon' },
  grebasForjadas: { hueco: 'pantalones', nombre: 'Grebas de hierro', g: 'fp', nivel: 13, def: 1.15, capa: 'grebas', mat: 'hierroForjado', icono: 'grebas' },
  botasHierro: { hueco: 'botas', nombre: 'Botas de hierro', g: 'fp', nivel: 12, def: 0.8, capa: 'claveteadas', mat: 'hierroForjado', icono: 'botas' },
  guantesCazador: { hueco: 'guantes', nombre: 'Guantes de cazador', g: 'mp', nivel: 11, def: 0.5, capa: 'guantes', mat: 'cueroCurtido', icono: 'guantes' },
  calzas: { hueco: 'pantalones', nombre: 'Calzas de cazador', g: 'fp', nivel: 10, def: 0.85, capa: 'pantalon', mat: 'lanaVerde', icono: 'pantalon' },
  botasCazador: { hueco: 'botas', nombre: 'Botas de cazador', g: 'fp', nivel: 10, def: 0.6, capa: 'botasAltas', mat: 'cueroCurtido', icono: 'botas' },
  colmilloLobo: { hueco: 'amuleto', nombre: 'Colmillo de lobo', g: 'm', nivel: 11, mat: 'hueso', icono: 'diente' },
  anilloHierro: { hueco: 'anillo', nombre: 'Anillo de hierro', g: 'm', nivel: 10, mat: 'hierroForjado', icono: 'anillo' },
  escudoForjado: { hueco: 'mano', clase: 'escudo', nombre: 'Escudo de hierro', g: 'm', nivel: 12, def: 1.9, capa: 'escudoHierro', mat: 'hierroForjado', icono: 'escudo', arte: true },
  farolHierro: { hueco: 'mano', clase: 'farol', nombre: 'Farol de hierro', g: 'm', nivel: 12, luz: 1.8, capa: 'farol', icono: 'farol', arte: true },
  // el Conjunto del Contrabandista (fase 3b): no salen al azar ni en las tiendas, solo como piezas del conjunto.
  // afijos: sus bonificaciones, siempre las mismas. regalo: no cae de los enemigos (te lo dan).
  panuelo: { hueco: 'cabeza', nombre: 'Pañuelo del Contrabandista', g: 'm', nivel: 8, def: 0.7, capa: 'panuelo', mat: 'contrabandista',
    icono: 'panuelo', conjunto: 'contrabandista', afijos: [['certero', 4], ['afortunado', 10]], regalo: true },
  guantesContrabandista: { hueco: 'guantes', nombre: 'Guantes del Contrabandista', g: 'mp', nivel: 9, def: 0.5, capa: 'guantes',
    mat: 'contrabandistaCuero', icono: 'guantes', conjunto: 'contrabandista', afijos: [['veloz', 6], ['afortunado', 10]] },
  faja: { hueco: 'cinturon', nombre: 'Faja del Contrabandista', g: 'f', nivel: 10, def: 0.45, capa: 'cinto', mat: 'contrabandista',
    icono: 'cinto', conjunto: 'contrabandista', afijos: [['robusto', 30], ['afortunado', 10]] },
  botasContrabandista: { hueco: 'botas', nombre: 'Botas del Contrabandista', g: 'fp', nivel: 12, def: 0.7, capa: 'botasAltas',
    mat: 'contrabandistaCuero', icono: 'botas', conjunto: 'contrabandista', afijos: [['ligero', 10], ['afortunado', 10]] },
};
// Los conjuntos: con varias de sus piezas puestas, bonificaciones de más (como si fueran bonificaciones de un objeto).
const CONJUNTOS = {
  contrabandista: {
    nombre: 'Conjunto del Contrabandista', piezas: ['panuelo', 'guantesContrabandista', 'faja', 'botasContrabandista'],
    bonos: [
      { n: 2, afijos: [['afortunado', 15]], texto: '+15 % de doblones' },
      { n: 4, afijos: [['ligero', 20], ['veloz', 20], ['afortunado', 15]], texto: '+20 % de velocidad al andar y de ataque, y otro +15 % de doblones' },
    ],
  },
};
// Desde el nivel 10, las armas ya son de hierro bueno (el material del Bosque de Robledo): nombre y género.
const ARMAS_HIERRO = {
  espada: ['Espada de hierro', 'f'], daga: ['Daga de hierro', 'f'], hacha: ['Hacha de hierro', 'f'], arpon: ['Lanza de hierro', 'f'],
  ballesta: ['Ballesta de hierro', 'f'],
};
// Qué sale cuando cae algo: un arma de cada tres; el resto, armaduras y joyas.
const PESO_CLASE = [['arma', 30], ['escudo', 6], ['farol', 4], ['cabeza', 7], ['hombros', 5], ['pecho', 8], ['capa', 5], ['guantes', 6],
  ['cinturon', 5], ['pantalones', 6], ['botas', 7], ['amuleto', 4], ['anillo', 6]];
// Las joyas siempre traen alguna bonificación: no las hay comunes.
const SIN_COMUN = new Set(['amuleto', 'anillo']);

// Bonificaciones (capítulo 7): en qué clase de objeto salen y cuánto dan según el nivel.
// adj: el adjetivo de los objetos mágicos (masculino, femenino, masculino plural, femenino plural).
const TODAS = ['arma', 'escudo', 'farol', 'cabeza', 'hombros', 'pecho', 'capa', 'guantes', 'cinturon', 'pantalones', 'botas', 'amuleto', 'anillo'];
const ARMADURA = ['escudo', 'cabeza', 'hombros', 'pecho', 'capa', 'guantes', 'cinturon', 'pantalones', 'botas'];
const AFIJOS = {
  afilado: { adj: ['afilado', 'afilada', 'afilados', 'afiladas'], texto: v => `+${v} % de daño del arma`, en: ['arma'], tirar: () => azarEntero(10, 20) },
  veloz: { adj: ['veloz', 'veloz', 'veloces', 'veloces'], texto: v => `+${v} % de velocidad de ataque`, en: ['arma', 'guantes', 'anillo'],
    tirar: (n, c) => c === 'arma' ? azarEntero(8, 15) : azarEntero(4, 8) },
  certero: { adj: ['certero', 'certera', 'certeros', 'certeras'], texto: v => `+${v} % de crítico`, en: ['arma', 'guantes', 'anillo', 'amuleto', 'cabeza', 'farol'],
    tirar: () => azarEntero(2, 5) },
  robusto: { adj: ['robusto', 'robusta', 'robustos', 'robustas'], texto: v => `+${v} de vida`, en: TODAS, tirar: n => azarEntero(8, 14) + 2 * n },
  luminoso: { adj: ['luminoso', 'luminosa', 'luminosos', 'luminosas'], texto: v => `+${v} de Luz máxima`, en: TODAS, tirar: n => azarEntero(6, 10) + n },
  reforzado: { adj: ['reforzado', 'reforzada', 'reforzados', 'reforzadas'], texto: v => `+${v} de defensa`, en: ARMADURA, tirar: n => azarEntero(3, 6) + 2 * n },
  fuerte: { adj: ['fuerte', 'fuerte', 'fuertes', 'fuertes'], texto: v => `+${v} de Ataque`, en: ['arma', 'guantes', 'anillo', 'amuleto', 'hombros', 'escudo', 'pecho'],
    tirar: n => azarEntero(2, 4) + Math.floor(n / 2) },
  ligero: { adj: ['ligero', 'ligera', 'ligeros', 'ligeras'], texto: v => `+${v} % de velocidad al andar`, en: ['botas', 'capa', 'pantalones'], tirar: () => azarEntero(4, 8) },
  voraz: { adj: ['voraz', 'voraz', 'voraces', 'voraces'], texto: v => `+${v} % de robo de vida`, en: ['arma', 'anillo', 'amuleto'], tirar: () => azarEntero(2, 4) },
  vigoroso: { adj: ['vigoroso', 'vigorosa', 'vigorosos', 'vigorosas'], texto: v => `+${v} de vida por segundo`,
    en: ['pecho', 'cinturon', 'amuleto', 'anillo', 'escudo', 'cabeza', 'pantalones', 'hombros', 'farol'], tirar: n => azarEntero(1, 2) + Math.floor(n / 4) },
  afortunado: { adj: ['afortunado', 'afortunada', 'afortunados', 'afortunadas'], texto: v => `+${v} % de doblones`,
    en: ['anillo', 'amuleto', 'cinturon', 'guantes', 'capa', 'botas'], tirar: () => azarEntero(10, 25) },
  brillante: { adj: ['brillante', 'brillante', 'brillantes', 'brillantes'], texto: v => `+${v} % de daño de Luz`, en: ['farol', 'amuleto', 'cabeza', 'anillo'],
    tirar: () => azarEntero(8, 15) },
  brutal: { adj: ['brutal', 'brutal', 'brutales', 'brutales'], texto: v => `+${v} % de daño crítico`, en: ['arma', 'guantes', 'amuleto'], tirar: () => azarEntero(10, 25) },
};

// fondo: el color del hueco del objeto en la bolsa. precio: cuánto más vale que uno común. orden: para ordenar.
const RAREZAS = {
  comun: { nombre: 'Común', color: '#c8c8c8', fondo: 'rgba(30,24,40,0.9)', precio: 1, orden: 0 },
  magico: { nombre: 'Mágico', color: '#5f9bff', fondo: 'rgba(30,40,80,0.9)', precio: 2.2, orden: 1 },
  raro: { nombre: 'Raro', color: '#ecdf45', fondo: 'rgba(62,54,18,0.9)', precio: 4, orden: 2 },
  epico: { nombre: 'Épico', color: '#b070f8', fondo: 'rgba(54,26,82,0.9)', precio: 6, orden: 3 },
  // las piezas de un conjunto (fase 3b): con nombre propio y bonificaciones fijas; juntas dan algo más
  conjunto: { nombre: 'Conjunto', color: '#3ed86a', fondo: 'rgba(16,52,28,0.9)', precio: 6, orden: 4 },
  legendario: { nombre: 'Legendario', color: '#ff8a1f', fondo: 'rgba(74,36,10,0.9)', precio: 8, orden: 5 },
};
// Con qué frecuencia sale cada rareza en dificultad Normal (capítulo 7): 1 de cada 4, 15, 60 y 300.
const FRECUENCIA = { magico: 1 / 4, raro: 1 / 15, epico: 1 / 60, legendario: 1 / 300 };
// Los raros llevan tres o cuatro bonificaciones y un nombre inventado: «Colmillo de la Marea», «Abrazo de Sal»...
const NOMBRES_RARO = {
  arma: ['Colmillo', 'Mordisco', 'Aguijón', 'Diente', 'Filo', 'Garra', 'Zarpa', 'Espina', 'Lamento', 'Canto', 'Susurro', 'Rugido'],
  armadura: ['Abrazo', 'Amparo', 'Refugio', 'Concha', 'Escama', 'Manto', 'Guarda', 'Muralla', 'Abrigo', 'Caparazón', 'Coraje', 'Vigía'],
  joya: ['Lágrima', 'Ojo', 'Perla', 'Estrella', 'Destello', 'Eco', 'Latido', 'Suspiro', 'Promesa', 'Recuerdo', 'Nudo', 'Corazón'],
  final: ['de la Marea', 'del Naufragio', 'de Sal', 'de la Tormenta', 'de Coral', 'del Abismo', 'de la Resaca', 'del Arrecife',
    'de Espuma', 'del Acantilado', 'de la Galerna', 'del Fondo'],
  // los del Bosque de Robledo (desde el nivel 10, casi siempre): «Garra del Robledal», «Amparo de Hojarasca»...
  finalBosque: ['del Robledal', 'de Hojarasca', 'del Lobo', 'de la Espesura', 'de Musgo', 'de la Bellota', 'del Cazador', 'de Corteza',
    'de la Umbría', 'del Camino Real', 'de Resina', 'del Ciervo'],
};
// Los épicos traen cinco bonificaciones (una, el doble de fuerte) y un nombre de una sola palabra: «Rompeolas».
const NOMBRES_EPICO = ['Rompeolas', 'Galerna', 'Marejada', 'Pleamar', 'Vendaval', 'Temporal', 'Rompiente', 'Mascarón', 'Cormorán',
  'Leviatán', 'Fanal', 'Bajamar', 'Aguavientos', 'Escollera', 'Centinela', 'Albatros'];
// Y los del bosque (desde el nivel 10, casi siempre).
const NOMBRES_EPICO_BOSQUE = ['Quebrantarramas', 'Aullido', 'Robledal', 'Matacabras', 'Cierzo', 'Ventisca', 'Espesura', 'Zarzamora',
  'Montaraz', 'Hojaseca', 'Lucero', 'Atalaya'];
// Los legendarios tienen nombre propio, números fijos y un poder único (capítulo 9).
const LEGENDARIOS = {
  ancla: { nombre: 'Ancla del Capitán Ahogado', fam: 'hacha', icono: 'ancla', suelo: 'sueloAncla', capa: 'ancla', nivel: 10, mult: 1.6,
    afijos: [['afilado', 20], ['robusto', 40]], unico: 'ola', texto: 'Cada tercer golpe lanza una ola que aparta a los enemigos' },
  fugitivo: { nombre: 'Botas del Fugitivo', fam: 'botasCuero', icono: 'fugitivo', capa: 'fugitivo', mat: 'fugitivo', nivel: 8, def: 1.3,
    afijos: [['ligero', 12], ['robusto', 30]], unico: 'fugitivo', texto: 'Al esquivar te vuelves invisible un segundo' },
  // el anillo que Gaspar, el cazador de Robledo, le compró a un náufrago que subió por el río (fase 3b); no cae al azar
  naufrago: { nombre: 'Anillo del Náufrago', fam: 'anilloCobre', icono: 'perla', mat: 'naufrago', nivel: 13, regalo: true,
    afijos: [['robusto', 45], ['vigoroso', 4]], unico: 'naufrago',
    texto: 'Si te queda menos de un 30 % de vida, una burbuja de agua te protege 3 segundos (una vez cada 30)' },
  // el que suelta la Bestia de Robledo (fase 3c): una daga hecha de uno de sus colmillos; no cae de otros enemigos
  colmillo: { nombre: 'Colmillo de la Bestia', fam: 'daga', icono: 'colmillo', suelo: 'sueloColmillo', capa: 'colmillo', nivel: 16, mult: 1.45,
    afijos: [['certero', 8], ['afilado', 15]], unico: 'colmillo', regalo: true, texto: 'Cada golpe crítico te cura un 4 % de tu vida' },
};

// Los enemigos de la Costa (capítulo 9): cuánto aguantan, pegan y dan comparados con un cangrejo de su nivel.
const TIPOS_ENEMIGO = {
  cangrejo: { nombre: 'Cangrejo de bruma', vida: 1, dano: 1, xp: 1, r: 0.32, rElite: 0.36 },
  ahogado: { nombre: 'Ahogado', vida: 1.5, dano: 1.25, xp: 1.4, r: 0.34, rElite: 0.4 },
  contrabandista: { nombre: 'Contrabandista poseído', vida: 0.9, dano: 1, xp: 1.3, r: 0.3, rElite: 0.34 },
  capitan: { nombre: 'El Capitán Ahogado', vida: 50, dano: 2.2, xp: 20, r: 0.72, rElite: 0.72 },
  // los del Bosque de Robledo (fase 3a): se mueven y atacan a su manera (bosque.js)
  lobo: { nombre: 'Lobo de sombra', vida: 1.4, dano: 1.1, xp: 1.3, r: 0.34, rElite: 0.4, bosque: true },
  // la Bestia de Robledo, el jefe del bosque (fase 3c): un lobo gigante (bestia.js)
  bestia: { nombre: 'La Bestia de Robledo', vida: 90, dano: 3.6, xp: 20, r: 0.85, rElite: 0.85 },
  bandido: { nombre: 'Bandido poseído', vida: 1.7, dano: 1.3, xp: 1.5, r: 0.3, rElite: 0.34, bosque: true },
  arana: { nombre: 'Araña gigante', vida: 1.2, dano: 0.95, xp: 1.2, r: 0.3, rElite: 0.36, bosque: true },
};
const ELITES = {
  cangrejo: ['Pinzas Negras', 'Caparazón de Niebla', 'Tenaza Vieja', 'Ojos de Bruma', 'el Rompecascos', 'Garra Sombría'],
  ahogado: ['Barbas de Alga', 'el Sin Ancla', 'Manos de Sal', 'el Grumete Perdido', 'Ojos de Marea', 'el Marinero Gris'],
  contrabandista: ['Botella Rota', 'el Tuerto', 'Mechas', 'Garfio de Plata', 'la Ratera del Puerto', 'Bolsillos Hondos'],
  lobo: ['Colmillo Gris', 'Aullanoches', 'Pata Negra', 'la Sombra del Robledal', 'Ojos de Ascua', 'Rabo Mocho'],
  bandido: ['Mano Larga', 'Bolsa Llena', 'Ojo de Halcón', 'Garrote Fino', 'el Barón de las Zarzas', 'Doce Dedos'],
  arana: ['Patas Largas', 'la Tejedora', 'Seda Negra', 'Ocho Ojos', 'Hilo de Plata', 'Tía Telaraña'],
};
// Los monstruos únicos (capítulo 3): tienen nombre propio, esperan siempre en el mismo sitio, son más fuertes que un
// élite y sueltan mejor botín. vida, dano y xp: cuántas veces los de un enemigo normal de su tipo y nivel.
const UNICOS = {
  pinzas: { nombre: 'Pinzas de Hierro', tipo: 'cangrejo', nivel: 7, vida: 12, dano: 2.4, xp: 8, r: 0.62,
    lema: 'Monstruo único', mapa: 'costa', cae: 'El camino a las cuevas queda libre' },
  ochopatas: { nombre: 'Doña Ochopatas', tipo: 'arana', nivel: 13, vida: 8, dano: 1.7, xp: 8, r: 0.66,
    lema: 'Monstruo único', mapa: 'bosque', cae: 'Las ruinas quedan libres' },
};
const MODS_ELITE = {
  rapido: { nombre: 'rápido' },
  escudo: { nombre: 'escudo de sombra' },
  explosivo: { nombre: 'explosivo' },
};

// La cadena de misiones de la fase 2: empieza en Calanieve, sigue en la Costa (con una vuelta al pueblo, donde Ramón
// pide ayuda con los ahogados), pasa por Pinzas de Hierro, baja a las cuevas marinas a por el Capitán Ahogado y vuelve
// con la abuela. tipo: hablar (con un vecino), llegar (a un mapa), matar, baliza, elite, unico (un monstruo único),
// jefe. dato: con quién, adónde, qué enemigo o en qué mapa. Premios: xp, doblones, un arma (arma) o una pieza (pieza).
const MISIONES = [
  { id: 'abuela', texto: 'Habla con la abuela en su taller', meta: 1, tipo: 'hablar', dato: 'abuela', xp: 20, doblones: 25 },
  { id: 'costa', texto: 'Sal a la Costa por el camino del este', meta: 1, tipo: 'llegar', dato: 'costa', xp: 20, doblones: 0 },
  { id: 'cangrejos', texto: 'Caza cangrejos de bruma', meta: 20, tipo: 'matar', dato: 'cangrejo', xp: 150, doblones: 40, arma: true },
  { id: 'ramon', texto: 'Habla con Ramón en el pantalán del pueblo', meta: 1, tipo: 'hablar', dato: 'pescador', xp: 40, doblones: 0 },
  { id: 'ahogados', texto: 'Devuelve al mar a los ahogados de las pozas', meta: 8, tipo: 'matar', dato: 'ahogado', xp: 350, doblones: 70, pieza: 'botas' },
  { id: 'balizas', texto: 'Enciende las balizas apagadas', meta: 2, tipo: 'baliza', dato: 'costa', xp: 300, doblones: 80 },
  { id: 'elites', texto: 'Derrota enemigos élite', meta: 3, tipo: 'elite', xp: 500, doblones: 150, arma: true },
  { id: 'taberna', texto: 'Cuéntaselo a Anselmo en la taberna', meta: 1, tipo: 'hablar', dato: 'tabernero', xp: 150, doblones: 60 },
  { id: 'pinzas', texto: 'Vence a Pinzas de Hierro, junto a la boca de las cuevas', meta: 1, tipo: 'unico', dato: 'pinzas', xp: 600, doblones: 120 },
  { id: 'cuevas', texto: 'Entra en las cuevas marinas, al este de la playa', meta: 1, tipo: 'llegar', dato: 'cuevas', xp: 200, doblones: 50 },
  { id: 'capitan', texto: 'Derrota al Capitán Ahogado en su barco', meta: 1, tipo: 'jefe', dato: 'capitan', xp: 1000, doblones: 300 },
  { id: 'brujula', texto: 'Lleva la brújula de Miguel a la abuela', meta: 1, tipo: 'hablar', dato: 'abuela', xp: 300, doblones: 150 },
  // El Bosque de Robledo (fase 3a). mapa: dónde se cumple (si no lo dice, en la Costa).
  { id: 'bosque', texto: 'Sigue la brújula por el Camino Real hasta el Bosque de Robledo', meta: 1, tipo: 'llegar', dato: 'bosque', xp: 300, doblones: 60 },
  { id: 'lobos', texto: 'Caza lobos de sombra junto al Camino Real', meta: 15, tipo: 'matar', dato: 'lobo', mapa: 'bosque', xp: 900, doblones: 120, arma: true },
  { id: 'bartolo', texto: 'Habla con el cazatesoros del campamento', meta: 1, tipo: 'hablar', dato: 'bartolo', mapa: 'bosque', xp: 200, doblones: 0 },
  { id: 'aserradero', texto: 'Echa a los bandidos del aserradero abandonado', meta: 12, tipo: 'matar', dato: 'bandido', mapa: 'bosque', xp: 1200, doblones: 180, pieza: 'pecho' },
  { id: 'balizasBosque', texto: 'Enciende las balizas del aserradero y de las ruinas', meta: 2, tipo: 'baliza', dato: 'bosque', mapa: 'bosque', xp: 900, doblones: 150 },
  { id: 'ochopatas', texto: 'Vence a Doña Ochopatas en las ruinas', meta: 1, tipo: 'unico', dato: 'ochopatas', mapa: 'bosque', xp: 2000, doblones: 300 },
  { id: 'cementerio', texto: 'Enciende la baliza del cementerio viejo y despeja la Bruma', meta: 1, tipo: 'despejar', dato: 'bosque', mapa: 'bosque', xp: 1200, doblones: 200 },
  { id: 'robledo', texto: 'Sigue el Camino Real hasta las puertas de Robledo', meta: 1, tipo: 'llegar', dato: 'robledo', mapa: 'bosque', xp: 600, doblones: 100 },
  // Robledo, el pueblo del bosque (fase 3b): la alcaldesa cuenta adónde fue Miguel, Gaspar pone a prueba al nieto (y le
  // da el Anillo del Náufrago), Bartolo le regala el Pañuelo del Contrabandista y el portón del este lleva al Robledal
  // Negro. objeto: lo que te dan al cumplirla (un legendario o una pieza de conjunto).
  { id: 'alcaldesa', texto: 'Habla con Doña Eulalia, la alcaldesa de Robledo', meta: 1, tipo: 'hablar', dato: 'alcaldesa', mapa: 'robledo', xp: 300, doblones: 60 },
  { id: 'cazador', texto: 'Pregunta a Gaspar, el cazador, por el Robledal Negro', meta: 1, tipo: 'hablar', dato: 'cazador', mapa: 'robledo', xp: 300, doblones: 0 },
  { id: 'elitesBosque', texto: 'Vence a enemigos élite del Bosque de Robledo', meta: 3, tipo: 'elite', dato: 'bosque', mapa: 'bosque', xp: 1500, doblones: 200, arma: true },
  { id: 'gaspar', texto: 'Vuelve con Gaspar, en Robledo', meta: 1, tipo: 'hablar', dato: 'cazador', mapa: 'robledo', xp: 500, doblones: 0, objeto: 'naufrago' },
  { id: 'panuelo', texto: 'Busca a Bartolo en la posada de Robledo', meta: 1, tipo: 'hablar', dato: 'bartolo', mapa: 'robledo', xp: 400, doblones: 0, objeto: 'panuelo' },
  { id: 'robledal', texto: 'Cruza el portón del este hacia el Robledal Negro', meta: 1, tipo: 'llegar', dato: 'guarida', mapa: 'robledo', xp: 300, doblones: 50 },
  // La guarida de la Bestia (fase 3c): el campamento de Miguel, la Bestia de Robledo y la vuelta al pueblo.
  { id: 'rastro', texto: 'Busca el rastro de Miguel en el Robledal Negro', meta: 1, tipo: 'hablar', dato: 'cuaderno', mapa: 'guarida', xp: 600, doblones: 80 },
  { id: 'bestia', texto: 'Vence a la Bestia de Robledo en su guarida', meta: 1, tipo: 'jefe', dato: 'bestia', mapa: 'guarida', xp: 2500, doblones: 400 },
  { id: 'eulalia', texto: 'Vuelve a Robledo y cuéntaselo a Doña Eulalia', meta: 1, tipo: 'hablar', dato: 'alcaldesa', mapa: 'robledo', xp: 500, doblones: 200 },
];
// Las misiones de las partidas guardadas hasta la versión 5 (se guardaba su número, no su nombre).
const MISIONES_V5 = ['abuela', 'costa', 'cangrejos', 'balizas', 'elites', 'taberna', 'cuevas', 'capitan', 'brujula'];
// Qué mapas se tocan, para saber por qué salida se va de uno a otro.
const RUTA_MAPAS = {
  calanieve: ['costa', 'bosque'], costa: ['calanieve', 'cuevas'], cuevas: ['costa'], bosque: ['calanieve', 'robledo'], robledo: ['bosque', 'guarida'], guarida: ['robledo'],
};

// ---------------------------------------------------------------- habilidades (capítulo 5)
// Diez habilidades en tres ramas. Se aprenden con los puntos de habilidad (uno por nivel) y cada una sube hasta el
// rango 5. nivel: desde qué nivel se aprende; cada rango más pide dos niveles más. En la barra caben cuatro a la vez.
// valores(r): lo que hace en el rango r (coste y espera, si cambian con el rango). datos(v, s): cómo se lee en su
// ficha, con el daño ya calculado con tu arma (s: los números del personaje). El daño es una parte del de tu arma.
const RANGO_MAX = 5, HUECOS_BARRA = 4;
const RAMAS = {
  acero: { nombre: 'Acero', sub: 'Cuerpo a cuerpo', fondo: '#3c2226', borde: '#d8d8e0', texto: '#e8e8f0' },
  luz: { nombre: 'Luz del Faro', sub: 'Magia de luz', fondo: '#3c3420', borde: '#ffd75e', texto: '#ffe9a0' },
  art: { nombre: 'Artilugios', sub: 'Trucos y aparatos', fondo: '#1f3532', borde: '#7ad0c0', texto: '#b8f0e4' },
};
const ORDEN_RAMAS = ['acero', 'luz', 'art'];
function numeroCorto(v) { return decimal(v, 1).replace(/,0$/, ''); }
function segundos(v) { return numeroCorto(v) + ' s'; }
function casillas(v) { return numeroCorto(v) + ' casillas'; }
function porcentaje(v) { return Math.round(v * 100) + ' %'; }
// el daño de una habilidad con el arma que llevas (las de Luz suben con el daño de Luz)
function danoHab(s, mult, luz = false) { return Math.max(1, Math.round(s.danoBase * mult * (luz ? s.luzDano : 1))); }
const HABILIDADES = {
  remolino: { nombre: 'Remolino', corto: 'Remolino', rama: 'acero', nivel: 1, coste: 20, cd: 2.5, icono: 'remolino',
    texto: 'Giras con el arma y golpeas dos veces todo lo que te rodea.',
    valores: r => ({ dano: 0.9 + 0.15 * (r - 1), radio: 2.1 + 0.1 * (r - 1) }),
    datos: (v, s) => [['Daño', '2 × ' + danoHab(s, v.dano)], ['Alcance', casillas(v.radio)]] },
  embestida: { nombre: 'Embestida', corto: 'Embestida', rama: 'acero', nivel: 4, coste: 20, cd: 5, icono: 'embestida',
    texto: 'Cargas hacia delante y derribas al primero que se cruce: él y los de al lado quedan aturdidos.',
    valores: r => ({ dano: 1.2 + 0.2 * (r - 1), aturde: 0.8 + 0.15 * (r - 1), largo: 4.5 }),
    datos: (v, s) => [['Daño', danoHab(s, v.dano)], ['Aturde', segundos(v.aturde)], ['Carrera', casillas(v.largo)]] },
  sismico: { nombre: 'Golpe Sísmico', corto: 'Sísmico', rama: 'acero', nivel: 6, coste: 30, cd: 5, icono: 'sismico',
    texto: 'Golpeas el suelo y una onda de choque avanza en línea recta. La roca la frena.',
    valores: r => ({ dano: 1.7 + 0.25 * (r - 1), largo: 6 + 0.5 * (r - 1) }),
    datos: (v, s) => [['Daño', danoHab(s, v.dano)], ['Largo', casillas(v.largo)]] },
  rayo: { nombre: 'Rayo de Luz', corto: 'Rayo', rama: 'luz', nivel: 1, coste: 25, cd: 1.2, icono: 'rayo',
    texto: 'Un haz de luz que atraviesa a todos los enemigos que pilla en línea.',
    valores: r => ({ dano: 2.2 + 0.3 * (r - 1), largo: 7 }),
    datos: (v, s) => [['Daño de Luz', danoHab(s, v.dano, true)], ['Largo', casillas(v.largo)]] },
  escudo: { nombre: 'Escudo de Luz', corto: 'Escudo', rama: 'luz', nivel: 2, coste: 30, cd: 10, icono: 'escudoLuz',
    texto: 'Una capa de luz que se traga el daño unos segundos. Mientras, puedes andar y atacar.',
    valores: r => ({ parte: 0.35 + 0.05 * (r - 1), dur: 6 }),
    datos: (v, s) => [['Absorbe', Math.round(s.vidaMax * v.parte) + ' de daño'], ['Dura', segundos(v.dur)]] },
  destello: { nombre: 'Destello cegador', corto: 'Destello', rama: 'luz', nivel: 4, coste: 25, cd: 9, icono: 'destello',
    texto: 'Un fogonazo que ciega a quien esté cerca: dan tumbos y no te atacan.',
    valores: r => ({ dano: 0.5 + 0.1 * (r - 1), ciega: 1.6 + 0.3 * (r - 1), radio: 3.5 }),
    datos: (v, s) => [['Daño de Luz', danoHab(s, v.dano, true)], ['Ciega', segundos(v.ciega)], ['Alcance', casillas(v.radio)]] },
  gancho: { nombre: 'Gancho', corto: 'Gancho', rama: 'art', nivel: 1, coste: 10, cd: 4, icono: 'gancho',
    texto: 'Lanzas un gancho que atrae a un enemigo hacia ti y lo deja aturdido.',
    valores: r => ({ dano: 0.8 + 0.2 * (r - 1), cd: 4 - 0.3 * (r - 1), aturde: 1.5, alcance: 6.5 }),
    datos: (v, s) => [['Daño', danoHab(s, v.dano)], ['Aturde', segundos(v.aturde)], ['Alcance', casillas(v.alcance)]] },
  bengalas: { nombre: 'Bengalas incendiarias', corto: 'Bengalas', rama: 'art', nivel: 2, coste: 25, cd: 6, icono: 'bengala',
    texto: 'Lanzas una bengala que deja fuego en el suelo y quema a quien lo pise. En el agua se apaga.',
    valores: r => ({ dps: 0.55 + 0.12 * (r - 1), dur: 4, radio: 1.6 }),
    datos: (v, s) => [['Fuego', danoHab(s, v.dps) + ' por segundo'], ['Dura', segundos(v.dur)], ['Alcance', casillas(v.radio)]] },
  trampas: { nombre: 'Trampas', corto: 'Trampas', rama: 'art', nivel: 4, coste: 15, cd: 3, icono: 'cepo',
    texto: 'Dejas un cepo que atrapa al primero que lo pisa. Desde el rango 3 también explota, como una mina.',
    valores: r => ({ dano: 1.2 + 0.2 * (r - 1), raiz: 2 + 0.25 * (r - 1), mina: r >= 3 ? 0.8 + 0.15 * (r - 3) : 0, max: 3 }),
    datos: (v, s) => [['Daño', danoHab(s, v.dano)], ['Atrapa', segundos(v.raiz)],
      ['Mina', v.mina ? danoHab(s, v.mina) + ' alrededor' : 'desde el rango 3'], ['A la vez', v.max + ' cepos']] },
  humo: { nombre: 'Bombas de humo', corto: 'Humo', rama: 'art', nivel: 6, coste: 20, cd: 12, icono: 'humo',
    texto: 'Una nube de humo: desapareces un momento y los enemigos te pierden. Si atacas, te ven.',
    valores: r => ({ dur: 2 + 0.25 * (r - 1), cd: 12 - (r - 1) }),
    datos: v => [['Invisible', segundos(v.dur)]] },
};
// El orden en que salen en su rama (de arriba abajo): por el nivel en que se aprenden.
const ARBOL = {
  acero: ['remolino', 'embestida', 'sismico'],
  luz: ['rayo', 'escudo', 'destello'],
  art: ['gancho', 'bengalas', 'trampas', 'humo'],
};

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
