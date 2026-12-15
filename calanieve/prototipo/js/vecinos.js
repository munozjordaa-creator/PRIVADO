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

// Los vecinos de Robledo, el pueblo del bosque (fase 3b).
Object.assign(SPR_VECINOS, {
  // Doña Eulalia, la alcaldesa: moño blanco, anteojos, chal de lana verde y la vara del concejo.
  alcaldesa: {
    pal: { G: '#d8d8e0', g: '#a8a8b8', s: '#e2b494', S: '#bc8c6c', o: '#2a2430', e: '#a8c4d4', m: '#9a4a4a', w: '#ece4d4',
      y: '#e8c050', Y: '#b08a28', v: '#3e6a3a', V: '#284a26', d: '#6a2e3a', D: '#4a1e28', k: '#6a4a2a', K: '#2a1a14' },
    marcos: [[
      '......gGGg......',
      '.....gGGGGg.....',
      '....gGGGGGGg....',
      '...gGGgGGgGGg...',
      '...GssssssssG...',
      '...GeoeSSeoeG...',
      '...gsssSSsssg...',
      '....sssmmsss.yy.',
      '.....ssssss..yY.',
      '....wwwyywww..Y.',
      '...vvvwyywvvv.k.',
      '..vVvvvvyvvvVvk.',
      '..vVvvvvvvvvVvk.',
      '..vVVvvvvvvVVsk.',
      '..vVVVVVVVVVVss.',
      '..sdDdddddddDdk.',
      '...dDdddddddDdk.',
      '...dDddddddddDk.',
      '...dDdddddddDdk.',
      '..ddDdddddddDdk.',
      '..dDdddddddddDk.',
      '..dDDdddddddDDk.',
      '.dDDDDDDDDDDDDk.',
      '....KKK..KKK..k.',
    ]],
  },
  // Fermín, el herrero de Robledo: pelirrojo, con mandil de cuero y pañuelo rojo. Golpea el yunque como Baldomero.
  herreroRobledo: {
    pal: { r: '#c8642e', R: '#9a4620', s: '#e0a47a', S: '#b07a54', w: '#f0c8a0', e: '#1a1010', n: '#b83a2a', c: '#6a7a5a', C: '#4a5a3e',
      a: '#4a3a30', A: '#33281f', y: '#c8c8d0', m: '#8d939f', M: '#5a5f6b', k: '#5a3a22', p: '#5a4a3a', P: '#3e3228', K: '#24160e' },
    marcos: [[
      '................mm..',
      '...............mMMm.',
      '.......rrrrrr..mMMm.',
      '......rrrrrrrR..kk..',
      '......rwssssRR..k...',
      '......rsssssSR..k...',
      '......seesseeS..k...',
      '.....ssssSSssss.k...',
      '......rssSSssr..sk..',
      '......rrreerrr.sss..',
      '......Rrrrrrrr.sSs..',
      '.......RrrrrR..sS...',
      '....ssccnnnnccsss...',
      '...sssccnnnnccsS....',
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
      '.......rrrrrr.......',
      '......rrrrrrrR......',
      '......rwssssRR......',
      '......rsssssSR......',
      '......seesseeS......',
      '.....ssssSSssss.....',
      '......rssSSssr......',
      '......rrreerrr......',
      '......Rrrrrrrr......',
      '.......RrrrrR.......',
      '....ssccnnnnccss....',
      '...sssccnnnnccsss...',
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
  // Leonor, la del mercado: pañuelo amarillo, trenza y una cesta de manzanas.
  mercader: {
    pal: { y: '#d8a030', Y: '#a87420', w: '#f2ece0', h: '#6a4228', H: '#4a2c18', s: '#e2aa84', S: '#ba8260', p: '#e47a7a', e: '#1a1010', m: '#8e2a20',
      g: '#4e7a3a', G: '#365a28', a: '#ece4d2', A: '#c4bca8', k: '#a87a44', K: '#7a5228', r: '#d0402e', R: '#8e2a20', l: '#6a9a4a', z: '#3a2618' },
    marcos: [[
      '......yyyyyy......',
      '.....yywyyywyy....',
      '....yyyyywyyyyy...',
      '....ywyhhhhhywy...',
      '....yyhssssshyy...',
      '....yYseesseSYy...',
      '.....YpssssspY....',
      '......ssmmss......',
      '.......ssssHh.....',
      '.....gggggggHh....',
      '....gGgggggggGh...',
      '...gGggaaaaaggGH..',
      '...gGgaaaaaaagGh..',
      '...gGs.kkkkkk.sGH.',
      '..gGgskrlrRrrksGg.',
      '...gGskKkKkKkksGg.',
      '...gGgaKkKkKkagGg.',
      '...gGgaaaaaaagGg..',
      '...gGgaaaAaaagGg..',
      '...gGgAaaaaaAgGg..',
      '...ggGAaaaaaAGgg..',
      '..ggGgAAAAAAAgGgg.',
      '..gGGGGGGGGGGGGGg.',
      '.....zzz...zzz....',
    ]],
  },
  // Gaspar, el viejo cazador: gorro de piel, barba gris, capa verde y su arco largo.
  cazador: {
    pal: { f: '#7a5a3a', F: '#5a3e26', o: '#a88a6a', s: '#d9a27a', S: '#b07a56', e: '#1a1010', b: '#c8c8c8', B: '#9a9aa0', v: '#3e5a34', V: '#2a4024',
      c: '#8a6440', C: '#6a4a2e', k: '#8a6a44', K: '#5a4028', w: '#e8e0d0', r: '#c23b2c', p: '#4a4a36', P: '#34342a', z: '#2a1a10', y: '#c8a040' },
    marcos: [[
      '.......ffff.......',
      '.....ffoffffF.....',
      '....fFffffofFf....',
      '...oFFFFFFFFFo.K..',
      '....FsssssssF..wk.',
      '....sseessesS..wk.',
      '....sssssSsss..w.k',
      '....bsssSSssb..w.k',
      '....bbbbsbbbb..w.k',
      '....obbbbbbbbo.w.k',
      '...vobbbbbbbov.wss',
      '..vVoocccccoovVw.K',
      '..vVvcccCcccvVvw.k',
      '..vVvcCcccCcvV.w.k',
      '..vVscccccccsV.w.k',
      '..vVsyyyyyyysV.w.k',
      '..vVvcccyccccV.wk.',
      '..vVvcCcccCcvV.wk.',
      '..vVvcccccccvV.K..',
      '..vVVpppPpppVV....',
      '..vVVpppPpppV.....',
      '...VVppP.ppPV.....',
      '.....ppP.ppP......',
      '.....ppP.ppP......',
      '....zzzz.zzzz.....',
    ]],
  },
  // Ruperto, el guardia del portón: casco de hierro, bigotazo y una bellota (el escudo de Robledo) en el sayo.
  guardia: {
    pal: { m: '#8d939f', M: '#5a5f6b', l: '#c8ccd4', s: '#e2aa84', S: '#ba8260', e: '#1a1010', w: '#f2ece0', b: '#2a1a14', t: '#8e3a2a', T: '#6a2a1e',
      y: '#e8c050', Y: '#b08a28', c: '#7a7e88', C: '#5a5e68', k: '#6a4a2a', K: '#4a3020', p: '#4a3a2e', P: '#33281f', z: '#24160e' },
    marcos: [[
      '...............l..',
      '..............lml.',
      '..............lml.',
      '...............M..',
      '.....mmmmmmm...k..',
      '....mlmmmmmMm..k..',
      '..MmmmmmmmmmmmMk..',
      '....SsssssssS..k..',
      '....swesswesS..k..',
      '....sssssSsss..k..',
      '...bbbbsSsbbbb.k..',
      '..bb..ssmss..bbk..',
      '.......sss.....k..',
      '....ccttttttcc.k..',
      '...cCcttYYttcCcsk.',
      '..cCcCtYYYYtCcCsk.',
      '..cCc.tyyyyt.cCck.',
      '..sS..tyyyyt..ssk.',
      '..ss..ttyytt...Kk.',
      '......kKkkKk...k..',
      '......tttttt...k..',
      '......tTttTt...k..',
      '......pppPpp...k..',
      '......ppPppP...k..',
      '......ppPppP...k..',
      '.....zzzzzzzz..k..',
    ]],
  },
});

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

// Los de Robledo. tienda: qué tienda abren al comprar o vender (si no, la de Calanieve); vendePociones: venden pociones
// (y ropa, con el nombre de ropa); frases: lo que dicen al venderte pociones, si no es lo de Remedios.
Object.assign(VECINOS, {
  alcaldesa: {
    nombre: 'Doña Eulalia, la alcaldesa', corto: 'Doña Eulalia', tono: 1.2, cabeza: 9,
    saludos: [
      'Perdona el portón cerrado: desde que ronda la Bestia, aquí no se abre ni a los vendedores de peines.',
      'Robledo tiene tres cosas buenas: la madera, el hierro y la paciencia. La paciencia se nos está acabando.',
      'El concejo se reúne los martes. Los miércoles discutimos lo que se dijo los martes.',
      'Mientras la baliza de la plaza siga encendida, la Bruma no pasa de la empalizada.',
      'Tu abuelo arregló la veleta del concejo hace treinta años. Sigue señalando al faro, sople el viento que sople.',
    ],
    opciones: [['rumor', '¿Qué se cuenta?'], ['adios', 'Adiós']],
  },
  herreroRobledo: {
    nombre: 'Fermín, el herrero de Robledo', corto: 'Fermín', tono: 0.8, cabeza: 0, tienda: 'herreroRobledo',
    saludos: [
      '¿Vienes de Calanieve? Entonces conoces a Baldomero. Dile que su hierro huele a sardina. Él ya sabe.',
      'Aquí el hierro se forja con carbón de roble. Por eso corta más y se oxida menos.',
      'Los bandidos se llevaron mis mejores herraduras. Para qué las querrán, si no tienen caballos.',
      'Una espada buena es como un buen vecino: no hace ruido hasta que la necesitas.',
      'Compro lo que traigas del bosque. Menos telarañas: esas se pegan hasta al yunque.',
    ],
    opciones: [['comprar', 'Comprar'], ['vender', 'Vender'], ['adios', 'Adiós']],
  },
  mercader: {
    nombre: 'Leonor, la del mercado', corto: 'Leonor', tono: 1.15, cabeza: 9, tienda: 'mercadoRobledo', vendePociones: true,
    ropa: 'Ropa del bosque',
    saludos: [
      '¡Manzanas, setas y pociones! Las setas, mejor no mezclarlas con las pociones.',
      'Las pociones de aquí saben a setas. Las de la costa, a algas. Elige tu desgracia.',
      'Tengo capas de lana verde: en el bosque no te ven ni los lobos. Bueno, los lobos sí.',
      'Desde que cerraron el portón solo vendo a los vecinos. Y los vecinos ya tienen de todo.',
      'Lleva pociones, que el Robledal Negro no perdona. Y una manzana, que no te veo comer.',
    ],
    opciones: [['adios', 'Adiós']],
    frases: {
      sinDoblones: 'Sin doblones no hay pociones. Desde que ronda la Bestia, aquí no se fía ni a la alcaldesa.',
      llenar: 'Las rojas saben a setas; las doradas, a faro.',
    },
  },
  cazador: {
    nombre: 'Gaspar, el cazador', corto: 'Gaspar', tono: 0.75, cabeza: 9,
    saludos: [
      'Cuarenta inviernos cazando en este bosque y nunca vi lobos así. Es la Bruma: los vuelve sombra.',
      'La Bestia de Robledo no deja huellas. Deja árboles partidos. Eso es peor.',
      'Si un lobo se agacha, apártate. Si se agachan todos, corre.',
      'Las arañas grandes odian la luz. Llévate un buen farol y verás cómo se apartan.',
      'Mi arco tiene más años que tú. Y mejor puntería que yo, últimamente.',
    ],
    opciones: [['historia', 'Cuéntame del bosque'], ['adios', 'Adiós']],
  },
  guardia: {
    nombre: 'Ruperto, el guardia del portón', corto: 'Ruperto', tono: 0.9, cabeza: 12,
    saludos: [
      '¡Alto! ¿Quién va? Ah, eres tú. Perdona: desde lo de la Bestia, salto hasta con las ardillas.',
      'Yo no tengo miedo. Tengo... precaución. Mucha precaución.',
      'El portón del este no se abre hasta que lo diga Gaspar. Y luego, que no me pidan que me quede yo al otro lado.',
      'Anoche oí aullar algo en el Robledal Negro. Sería el viento. Un viento muy grande, con dientes.',
      'Este casco era de mi abuelo. Le quedaba pequeño. A mí también, pero no se lo digas a nadie.',
    ],
    opciones: [['rumor', 'Otro rumor'], ['adios', 'Adiós']],
  },
});

// La página del cuaderno de Miguel (fase 3c), sujeta con una piedra en su campamento del Robledal Negro. Se lee como una
// charla: su dibujo es la hoja, y no tiene voz.
SPR_VECINOS.cuaderno = {
  pal: { w: '#f2ead2', W: '#c8bc98', l: '#6a5a40', s: '#7a7468', S: '#5a5450', r: '#c23b2c' },
  marcos: [[
    '....wwwwwwww..', '...wllllllllw.', '...wwwwwwwwwW.', '..wlllllllwW..', '..wwwwwwwwwW..', '.wllllllrwW...', '.wwwwwwwrW.ss.',
    'wlllllwwW.sSSs', 'wwwwwwwW...ss.', '.WWWWWW.......',
  ]],
};
SPR_VECINOS.cuaderno.marcos.push(SPR_VECINOS.cuaderno.marcos[0]);
VECINOS.cuaderno = {
  nombre: 'El cuaderno de Miguel', corto: 'el cuaderno de Miguel', accion: 'Leer la página del cuaderno de Miguel', tono: 0, cabeza: 0,
  papel: true,
  saludos: ['«Cuando se agacha, embiste en línea recta y no sabe frenar. Si se da contra un tronco, se queda aturdida.»',
    '«Cuida de Chispa. — M.»'],
  opciones: [['adios', 'Dejarla']],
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

// Robledo (fase 3b): la alcaldesa cuenta adónde fue Miguel; Gaspar, el cazador, pone a prueba al nieto antes de hablarle
// del Robledal Negro; y Bartolo, en la posada, le regala el Pañuelo del Contrabandista.
Object.assign(CHARLAS_MISION, {
  alcaldesa: [
    '¡Alguien con luz de faro! Hacía semanas que nadie cruzaba el bosque. Soy Eulalia, la alcaldesa de Robledo.',
    '¿El nieto de Miguel? Tu abuelo pasó por aquí hace tres noches. Venía calado hasta los huesos y con mucha prisa.',
    'Iba tras un hombre de capa negra que cruzó el pueblo sin hablar con nadie. Los dos tomaron el camino del Robledal Negro, donde vive la Bestia.',
    'Desde entonces tenemos el portón del este atrancado. Si quieres ir tras él, habla antes con Gaspar, el cazador: nadie conoce el Robledal como él.',
  ],
  cazador: [
    '¿Al Robledal Negro? ¿Tú? Tu abuelo dijo lo mismo, con la misma cara. Y aún no ha vuelto.',
    'La Bestia de Robledo era Lobo Viejo, el que guiaba la manada del bosque. Desde que llegó la Bruma es otra cosa: grande como un carro, negra, con los ojos como brasas.',
    'Antes de dejarte ir, demuéstrame que sabes cazar. Por el bosque rondan bichos que la Bruma ha vuelto más fuertes: los élite.',
    'Vence a tres y vuelve a contármelo. Y si alguno brilla mucho, no te acerques por delante. Ni por detrás, pensándolo bien.',
  ],
  gaspar: [
    '¿Tres? ¿Y sin un rasguño? Bueno, con alguno. Está bien: tienes la mano de tu abuelo.',
    'Escucha: la Bestia duerme de día en su guarida, al fondo del Robledal. Tu abuelo llevaba una antorcha y una idea. La antorcha, al menos, era buena.',
    'Ah, y ese cazatesoros fanfarrón anda preguntando por ti en la posada. Dice que tiene algo tuyo. O algo que quiere venderte.',
  ],
  panuelo: [
    '¡Mi socio favorito! Bueno, mi único socio. Mira lo que encontré en el aserradero cuando tú... cuando yo... cuando echamos a los bandidos.',
    'Un pañuelo de contrabandista, de los de la Costa. Dicen que hay más piezas: unos guantes, una faja y unas botas. Quien las junta todas corre como el viento.',
    'Y encuentra doblones hasta debajo de las piedras. ¡Como yo! Bueno, yo encuentro piedras. Quédatelo: a mí no me pega con el sombrero.',
  ],
});

// El final del bosque (fase 3c): la página de Miguel en su campamento y la alcaldesa, cuando cae la Bestia.
Object.assign(CHARLAS_MISION, {
  rastro: [
    '«Tercera noche en el Robledal Negro. La Bestia ronda el campamento. Es Lobo Viejo, el que guiaba la manada de Robledo: la Bruma lo ha hecho grande como un carro.»',
    '«Tomás le habla. Lo he visto con mis propios ojos: le pone la mano en la frente y la Bestia se calma. Luego se va hacia el este, hacia las Cumbres Blancas.»',
    '«Si alguien encuentra esto: cuando se agacha, embiste en línea recta y no sabe frenar. Si se da contra un tronco, se queda aturdida. Y cuando aúlla, viene la manada.»',
    '«Voy tras Tomás. Si eres tú, chaval, no me sigas... aunque ya sé que lo harás. Cuida de Chispa. — M.»',
  ],
  eulalia: [
    '¡Han dejado de aullar los lobos! Desde la torre se ve el bosque más claro que en meses. ¡La Bestia ha caído!',
    'Gaspar dice que Lobo Viejo era el rey del bosque antes de la Bruma. Que descanse: ya no tendrá hambre.',
    'Y has encontrado el rastro de Miguel... Si sigue a ese hombre hacia las Cumbres Blancas, va a necesitar quien le guarde las espaldas.',
    'Robledo te debe mucho. Toma, de parte del concejo. Y vuelve cuando quieras: aquí siempre habrá una cama y un plato caliente.',
  ],
});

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
  // Lo que se puede pedir a cada vecino (las pociones de Remedios y de Leonor dependen de cuántas llevas; los encargos
  // de Anselmo, de que hayas salido a la Costa).
  opciones(id) {
    if (id === 'tabernero') return [...(Juego.tabernaAbierta() ? [['encargo', 'Encargos']] : []), ['rumor', 'Otro rumor'], ['adios', 'Adiós']];
    const V = VECINOS[id];
    if (id !== 'tendera' && !V.vendePociones) return V.opciones;
    const J = Juego.J, falta = POCIONES_MAX - J.pociones, faltaLuz = POCIONES_MAX - J.pocionesLuz, op = [];
    if (falta > 0) op.push(['pocion', 'Una poción · ' + textoDoblones(PRECIO_POCION)]);
    if (faltaLuz > 0) op.push(['pocionLuz', 'Una de Luz · ' + textoDoblones(PRECIO_POCION_LUZ)]);
    if (falta + faltaLuz > 1) op.push(['llenar', `Llenar (${falta + faltaLuz}) · ${textoDoblones(falta * PRECIO_POCION + faltaLuz * PRECIO_POCION_LUZ)}`]);
    op.push(['ropa', V.ropa || 'Ropa y abalorios'], ['adios', 'Adiós']);
    return op;
  },
  // Lo que dice un vecino en un momento dado (si no tiene frase propia, la de Remedios).
  frase(id, clave, def) { const F = VECINOS[id].frases; return (F && F[clave]) || def; },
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
    const J = Juego.J, sigue = texto => ({ paginas: [texto], opciones: this.opciones(id) }), tienda = VECINOS[id].tienda;
    const sinDoblones = () => sigue(this.frase(id, 'sinDoblones', 'Sin doblones no hay pociones, cariño. Ni fiado, que conozco a tu abuelo.'));
    switch (op) {
      case 'adios': return { cerrar: true };
      case 'comprar': return { panel: 'tienda', pestana: 'comprar', tienda: tienda || 'herrero' };
      case 'vender': return { panel: 'tienda', pestana: 'vender', tienda: tienda || 'herrero' };
      case 'ropa': return { panel: 'tienda', pestana: 'comprar', tienda: tienda || 'tendera' };
      case 'rumor': case 'historia': return sigue(this.saludo(id));
      case 'pocion': {
        if (Juego.comprarPociones(1)) return sigue('¡Aquí tienes! Que no te pille la Bruma.');
        if (J.pociones >= POCIONES_MAX) return sigue('Ya llevas cinco. Más no te caben, que se rompen.');
        return sinDoblones();
      }
      case 'pocionLuz': {
        if (Juego.comprarPociones(1, true)) return sigue('La dorada lleva dentro un rayito del faro. Bébela cuando te falte Luz.');
        if (J.pocionesLuz >= POCIONES_MAX) return sigue('Ya llevas cinco de Luz. Más no te caben, que se rompen.');
        return sinDoblones();
      }
      case 'llenar': {
        // primero las rojas y luego las doradas, hasta donde lleguen los doblones
        const n = Juego.comprarPociones(POCIONES_MAX) + Juego.comprarPociones(POCIONES_MAX, true);
        if (n > 1) return sigue(`${n} pociones, bien tapaditas. ${this.frase(id, 'llenar', 'Las rojas saben a algas; las doradas, a faro.')}`);
        if (n === 1) return sigue('Solo te llega para una. ¡Aquí tienes!');
        return sinDoblones();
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
