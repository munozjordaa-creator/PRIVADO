'use strict';
/* Los enemigos del Bosque de Robledo (fase 3a): lobos de sombra que cazan en manada, bandidos poseídos (con garrote o
   con ballesta) y arañas gigantes que bajan de los árboles. Y Doña Ochopatas, la araña enorme de las ruinas.
   Aquí están sus dibujos, cómo se mueven y atacan, sus proyectiles (las saetas y las bolas de tela) y el veneno. */

// ---------------------------------------------------------------- dibujos
// El bandido poseído: capucha verde, pañuelo sobre la boca y jubón de cuero. Todos sus dibujos miden 16 de ancho.
const FILAS_BANDIDO = {
  base: [
    '......HHHH......', '.....HhhhhH.....', '....HhhhhhhH....', '....hHseSsHh....', '....hHRRRRHh....',
    '.....hRrrRh.....', '......cccc......', '....aaCccCaa....', '...aaaCccCaaa...', '..aa.cCccCc.aa..',
    '..a..cCccCc..a..', '..s..cCccCc..s..', '.....bbybbb..g..', '....pppppppp.G..', '....pppp.ppp.GG.',
    '....ppp..ppp.GG.', '....PPP..PPP....', '....ooo..ooo....', '...oooo..oooo...',
  ],
  // con el garrote en alto, antes del golpe
  arriba: [
    '......HHHH...GG.', '.....HhhhhH.GGG.', '....HhhhhhhHGg..', '....hHseSsHhs...', '....hHRRRRHhs...',
    '.....hRrrRhs....', '......cccca.....', '....aaCccCa.....', '...aaaCccC......', '..aa.cCccCc.....',
    '..a..cCccCc.....', '..s..cCccCc.....', '.....bbybbb.....', '....pppppppp....', '....pppp.ppp....',
    '....ppp..ppp....', '....PPP..PPP....', '....ooo..ooo....', '...oooo..oooo...',
  ],
  // el garrotazo: el brazo y el garrote por delante
  ataque: [
    '......HHHH......', '.....HhhhhH.....', '....HhhhhhhH....', '....hHseSsHh....', '....hHRRRRHh....',
    '.....hRrrRh.....', '......cccc......', '....aaCccCaaaa..', '...aaaCccCa.saGG', '..aa.cCccCc...GG',
    '..a..cCccCc.....', '..s..cCccCc.....', '.....bbybbb.....', '....pppppppp....', '....pppp.ppp....',
    '....ppp...ppp...', '....PPP...PPP...', '....ooo...ooo...', '...oooo...oooo..',
  ],
  // sentado junto a su fuego, esperando
  agachado: [
    '......HHHH......', '.....HhhhhH.....', '....HhhhhhhH....', '....hHseSsHh....', '....hHRRRRHh....',
    '.....hRrrRh.....', '......cccc......', '....aaCccCaa....', '...aaaCccCaaa...', '..aa.cCccCc.aa..',
    '..s..cCccCc..sg.', '.....bbybbb...G.', '...pppppppppp.GG', '..ppppp..ppppp..', '..ooo......ooo..',
  ],
};
// El ballestero: el mismo bandido con una ballesta en lugar del garrote.
FILAS_BANDIDO.arco = FILAS_BANDIDO.base.map((f, i) => i === 11 ? '..s..cCccCc.ss..' : i === 12 ? '.....bbybbbxXXx.' : i >= 13 && i <= 15 ? f.slice(0, 12) + '....' : f);
FILAS_BANDIDO.apunta = FILAS_BANDIDO.base.map((f, i) => i === 6 ? '......ccccaa....' : i === 7 ? '....aaCccCasXXXx' : i === 8 ? '...aaaCccCa.x...'
  : i === 9 ? '..aa.cCccCc.....' : i === 10 ? '..a..cCccCc.....' : i === 11 ? '..s..cCccCc.....' : i === 12 ? '.....bbybbb.....' : i >= 13 && i <= 15 ? f.slice(0, 12) + '....' : f);
FILAS_BANDIDO.dispara = FILAS_BANDIDO.apunta.map((f, i) => i === 7 ? '....aaCccCasXXX.' : f);
FILAS_BANDIDO.cuchillo = FILAS_BANDIDO.arco.map((f, i) => i === 7 ? '....aaCccCaaKK..' : i === 8 ? '...aaaCccCa.s...' : f);
FILAS_BANDIDO.agachadoArco = FILAS_BANDIDO.agachado.map((f, i) => i === 10 ? '..s..cCccCc..s..' : i === 11 ? '.....bbybbbxXXx.' : i === 12 ? '...pppppppppp...' : f);

const PAL_BOSQUE = {
  bandido: { H: '#2e4a2a', h: '#1e3420', s: '#c9a08a', S: '#9a7062', e: '#ffb0f4', R: '#6a2a24', r: '#8e3a30', c: '#6a4a2e', C: '#4a3220',
    a: '#5a4a3a', b: '#2a1a14', y: '#e8c050', p: '#4a4a3a', P: '#36362a', o: '#2a1a14', g: '#6e5032', G: '#4a3420', x: '#5a3e26', X: '#8d939f', K: '#e4e8ee' },
  bandidoElite: { H: '#3a1a4a', h: '#2a1036', s: '#c4a8b0', S: '#8a6878', e: '#fff0ff', R: '#7a3fb0', r: '#a35cf0', c: '#4a3048', C: '#2e1e30',
    a: '#3a2a40', b: '#1a1018', y: '#e8c050', p: '#2e2636', P: '#221a28', o: '#1a1018', g: '#5a3e5a', G: '#3a2a40', x: '#4a3048', X: '#c0a0e0', K: '#e4e8ee' },
  lobo: { k: '#14101c', f: '#2a2636', F: '#423c54', L: '#5c5474', v: '#7a3fb0', e: '#ffb0f4', n: '#0a0810', w: '#e8e4f0', m: '#5a2a4a' },
  loboElite: { k: '#120a1a', f: '#2e1a3e', F: '#4a2a66', L: '#6e4290', v: '#c060f0', e: '#fff0ff', n: '#0a0810', w: '#f4eefa', m: '#7a2a6a' },
  arana: { c: '#241a26', C: '#3e2e40', L: '#5a4660', p: '#1c141e', P: '#3a2c3c', v: '#8a52c0', e: '#ffb0f4', f: '#d8d0e0' },
  aranaElite: { c: '#2a1440', C: '#4a2a66', L: '#6e4290', p: '#1e1028', P: '#4a2a66', v: '#c060f0', e: '#fff0ff', f: '#f0e8f8' },
  ochopatas: { c: '#2a1e1a', C: '#4a3a30', L: '#6a5848', p: '#1e1612', P: '#4a3a30', v: '#c23b2c', e: '#ffd0ff', f: '#e8e0d0' },
};

// Lobo de perfil (mirando a la derecha), pintado a mano alzada con elipses y líneas. pose: quieto, paso, agazapado,
// salto, aullido o dormido; fase: el paso de las patas (de 0 a 2π).
function pintarLobo(pose, fase, pal) {
  const P = new Px(30, 20), c = k => hex(pal[k]), suelo = 17;
  const baja = pose === 'agazapado' ? 2 : pose === 'dormido' ? 4 : 0, alto = pose === 'salto' ? -2 : 0;
  const pata = (x0, y0, x1, y1, col) => { P.linea(x0, y0, x1, y1, col, 2); P.set(x1 + 1, y1, col); };
  // patas de detrás (las del otro lado, más oscuras) y de delante
  if (pose === 'salto') {
    pata(8, 11 + alto, 2, 14, c('k')); pata(19, 10 + alto, 26, 12, c('k'));
    pata(9, 11 + alto, 3, 15, c('f')); pata(20, 11 + alto, 27, 14, c('f'));
  } else if (pose === 'aullido') {
    pata(8, 13, 7, suelo, c('k')); pata(15, 12, 15, suelo, c('k'));
    pata(9, 13, 9, suelo, c('f')); pata(17, 12, 17, suelo, c('f'));
  } else if (pose !== 'dormido') {
    const s = Math.sin(fase) * 2, q = Math.sin(fase + Math.PI) * 2, dob = pose === 'agazapado' ? 1 : 0;
    pata(8, 12 + baja, 8 + q, suelo, c('k')); pata(18, 12 + baja, 18 + s + dob, suelo, c('k'));
    pata(10, 12 + baja, 10 + s, suelo, c('f')); pata(20, 12 + baja, 20 + q + dob, suelo, c('f'));
  }
  // la cola, el cuerpo, el pecho, el cuello y la cabeza
  if (pose === 'dormido') {
    P.poligono([[5, 15], [2, 14], [1, 16], [6, 17.5], [14, 17.5]], c('f'));
    P.elipse(13, 14, 9, 3, c('f'));
    P.elipse(21, 14.5, 3.2, 2.4, c('f'));
    P.poligono([[22, 14], [26, 15], [25.5, 16.5], [22, 16.5]], c('f'));
    P.poligono([[19.5, 12.5], [21, 11], [22, 13]], c('F'));
    P.linea(21, 14, 22.5, 14, c('k'));
  } else if (pose === 'aullido') {
    P.poligono([[6, 12], [2, 13], [1, 15], [5, 16], [9, 15]], c('f'));
    P.elipse(9, 13, 4, 3.4, c('f'));
    P.elipse(14, 10, 5, 3.4, c('f'));
    P.poligono([[15, 9], [18, 3], [21, 4], [18.5, 11]], c('f'));
    P.elipse(19.5, 3.5, 2.6, 2.4, c('f'));
    P.poligono([[20.5, 2], [24, 0], [24.5, 1.5], [21.5, 4.5]], c('f'));
    P.poligono([[17.5, 2.5], [17.5, 0], [19, 1.5]], c('F'));
    P.linea(21.5, 4, 24, 2, c('m'));
  } else {
    const y0 = 10 + baja + alto, ry = pose === 'salto' ? 2.8 : 3.3, rx = pose === 'salto' ? 8.5 : 7.5;
    P.poligono([[6.5, y0 - 2], [2.5, y0 - 3.5 + baja], [0.5, y0 - 1.5 + baja], [2, y0 + 0.5], [6, y0 + 1]], c('f'));
    P.elipse(8, y0 + 0.5, 3.2, 3.2, c('f'));
    P.elipse(13.5, y0, rx, ry, c('f'));
    P.elipse(18.5, y0, 3.4, 3.6, c('f'));
    const hy = 6 + baja * 1.5 + alto, hx = 22 + (pose === 'salto' ? 1 : 0);
    P.poligono([[17, y0 - 3], [hx - 1.5, hy - 1], [hx, hy + 3], [18.5, y0 + 2]], c('f'));
    P.elipse(hx, hy, 3, 2.6, c('f'));
    P.poligono([[hx + 1.5, hy - 0.5], [hx + 5.5, hy + 1], [hx + 5, hy + 2], [hx + 1.5, hy + 2.5]], c('f'));
    P.poligono([[hx - 1.5, hy - 1.5], [hx - 1, hy - 5], [hx + 0.5, hy - 2]], c('F'));
    P.poligono([[hx, hy - 2], [hx + 1.5, hy - 4.5], [hx + 2, hy - 1]], c('F'));
    if (pose === 'salto') { P.linea(hx + 1.5, hy + 2, hx + 5, hy + 2.5, c('m')); P.set(hx + 3, hy + 1.5, c('w')); P.set(hx + 4.5, hy + 2, c('w')); }
    else P.linea(hx + 2, hy + 2, hx + 4.5, hy + 2, c('k'));
    P.set(hx + 5.5, hy + 1, c('n'));
    P.set(hx + 0.5, hy - 0.5, c('e')); P.set(hx + 1.5, hy - 0.5, c('e'));
  }
  // luz desde arriba a la izquierda: el borde de arriba de cada columna, más claro; el de abajo, más oscuro
  for (let x = 0; x < P.w; x++) {
    let arriba = -1, abajo = -1;
    for (let y = 0; y < P.h; y++) if (P.alfa(x, y)) { if (arriba < 0) arriba = y; abajo = y; }
    if (arriba < 0) continue;
    const es = (y, k) => { const i = (y * P.w + x) * 4, f = hex(pal.f); return P.d[i] === f[0] && P.d[i + 1] === f[1] && P.d[i + 2] === f[2] && P.set(x, y, c(k)); };
    es(arriba, x < 15 ? 'L' : 'F'); es(arriba + 1, 'F');
    if (abajo - arriba > 5) es(abajo - (pose === 'dormido' ? 0 : 5), 'k');
  }
  // vetas moradas de la Bruma en el lomo
  if (pose !== 'aullido') for (const [x, y] of [[11, 8], [12, 8], [15, 8], [16, 9], [8, 9]]) if (P.alfa(x, y + baja + alto)) P.set(x, y + baja + alto, c('v'));
  P.contorno(hex('#0a0810'));
  return P.lienzo();
}

// Araña gigante vista un poco desde arriba, mirando a la derecha: el abdomen grande detrás, el cuerpo delante y ocho
// patas con la rodilla en alto, abiertas más allá del cuerpo. e: escala (1, o 2 para Doña Ochopatas). pose: paso, alza
// (las patas de delante en alto), muerde o cuelga (las patas recogidas). dama: su sombrerito con flor y su collar.
function pintarArana(e, pose, fase, pal, dama) {
  const W = 32, H = 19, arriba = dama ? 9 : 2, P = new Px(Math.round(W * e) + 2, Math.round((H + arriba) * e) + 2);
  const c = k => hex(pal[k]), X = x => x * e + 1, Y = y => (y + arriba) * e, g = Math.max(1, Math.round(e));
  const delante = pose === 'muerde' ? 1.6 : 0, recoge = pose === 'cuelga' ? 0.4 : 1;
  const cx = 20 + delante, cy = 11;
  // una pata: del cuerpo a la rodilla (más alta que el lomo) y de la rodilla al suelo
  const pata = (i, lado) => {
    const ax = cx - 1.8 + i * 1.2, ay = cy + (lado ? -0.6 : 0.6);
    const sale = [-7.5, -3, 3, 7.5][i] * recoge, paso = pose === 'paso' ? Math.sin(fase + i * Math.PI / 2 + lado * Math.PI) * 1.3 : 0;
    let kx = ax + sale * 0.55 + paso * 0.4, ky = (lado ? 3.2 : 4.4) + (1 - recoge) * 4 - Math.abs(paso) * 0.4;
    let fx = ax + sale + paso, fy = (lado ? 15.6 : 17.4) - (1 - recoge) * 5;
    if (pose === 'alza' && i === 3) { kx = ax + 3.5; ky = lado ? 0.5 : 1.5; fx = ax + 7.5; fy = lado ? -1 : 0; }
    const alto = c(lado ? 'p' : 'P'), bajo = c('p');
    P.linea(X(ax), Y(ay), X(kx), Y(ky), alto, g);
    P.linea(X(kx), Y(ky), X(fx), Y(fy), bajo, g);
    P.set(X(kx), Y(ky), c(lado ? 'p' : 'L'));
  };
  // las patas del otro lado van detrás del cuerpo; las de este lado, delante
  for (let i = 0; i < 4; i++) pata(i, 1);
  P.elipse(X(11.5 + delante * 0.4), Y(10), 6.2 * e, 4.8 * e, c('c'));
  P.elipse(X(10.5 + delante * 0.4), Y(8.4), 3.6 * e, 2.2 * e, c('C'));
  P.elipse(X(9.6 + delante * 0.4), Y(7.4), 1.6 * e, 1 * e, c('L'));
  // la marca del lomo: el reloj de la Bruma (o el rojo de la señora)
  P.elipse(X(12.5 + delante * 0.4), Y(10.4), 1.2 * e, 1.8 * e, c('v'));
  P.elipse(X(12.5 + delante * 0.4), Y(10.4), 0.5 * e, 0.6 * e, c('C'));
  P.elipse(X(cx), Y(cy), 3.4 * e, 2.7 * e, c('c'));
  P.elipse(X(cx - 0.6), Y(cy - 1), 2 * e, 1.2 * e, c('C'));
  for (const [x, y] of [[2.2, -0.9], [3, -0.2], [1.6, 0], [3.1, -1.2]]) P.set(X(cx + x), Y(cy + y), c('e'));
  if (e > 1) for (const [x, y] of [[2.6, -0.9], [3.4, -0.2]]) P.set(X(cx + x), Y(cy + y), c('e'));
  const fl = pose === 'muerde' ? 1.8 : 0.9;
  P.linea(X(cx + 3.2), Y(cy + 1.3), X(cx + 3.2 + fl), Y(cy + 2.8), c('f'));
  P.linea(X(cx + 2.2), Y(cy + 1.7), X(cx + 2.2 + fl * 0.6), Y(cy + 3), c('f'));
  for (let i = 0; i < 4; i++) pata(i, 0);
  if (dama) {
    // pestañas largas, un sombrerito negro de encaje ladeado con una flor roja, y un collar de perlas
    for (const [x, y] of [[2.2, -2.2], [3.3, -1.7]]) P.linea(X(cx + x), Y(cy + y), X(cx + x + 0.6), Y(cy + y - 0.8), hex('#0e0a10'));
    const hx = X(cx - 0.6), hy = Y(cy - 3.6);
    P.elipse(hx, hy + 2.5, 6.5, 1.8, hex('#141014'));
    P.elipse(hx, hy, 3.6, 3, hex('#141014'));
    P.elipse(hx - 1, hy - 1, 1.6, 1, hex('#3a3040'));
    for (let k = -6; k <= 6; k += 2) P.set(hx + k, hy + 4.2, hex('#e8e4f0'));
    P.elipse(hx + 4, hy - 0.5, 2.4, 2.2, hex('#e04a5a'));
    P.elipse(hx + 4, hy - 0.5, 1, 1, hex('#ffb0b8'));
    P.set(hx + 6, hy + 1.5, hex('#3e6a2c')); P.set(hx + 7, hy + 2, hex('#3e6a2c'));
    for (let k = 0; k < 7; k++) P.set(X(cx - 3.6 + k * 0.55), Y(cy + 2.2 + Math.sin(k / 6 * Math.PI) * 0.7), hex('#f2ece0'));
  }
  P.contorno(hex('#0e0a10'));
  return P.lienzo();
}

// Copia blanca de un dibujo, para el destello del golpe (se guarda para no repetirla).
// El portón de Robledo abierto (se dibuja la primera vez que hace falta).
const SP_PORTON = {};
const _blancos = new WeakMap();
function blanco(cv) {
  let b = _blancos.get(cv);
  if (b) return b;
  b = crearLienzo(cv.width, cv.height);
  const x = b.getContext('2d');
  x.drawImage(cv, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, b.width, b.height);
  _blancos.set(cv, b);
  return b;
}

// ---------------------------------------------------------------- reglas
Object.assign(Juego, {
  prepararSpritesBosque() {
    const SP = this.SP, blancoPx = () => [255, 255, 255, 255];
    const figura = (filas, pal) => { const n = sprite(filas, pal), b = sprite(filas, pal, blancoPx); return { n, v: voltear(n), b, bv: voltear(b) }; };
    const piernas = (f, x0, x1, desde) => moverFilas(f, desde, f.length - 1, -1, x0, x1);
    const F = FILAS_BANDIDO;
    const bandido = (pal, arco) => {
      const b = arco ? F.arco : F.base, q = figura(b, pal), dormido = Object.assign({}, pal, { e: pal.S });
      const ag = arco ? F.agachadoArco : F.agachado;
      return {
        quieto: [q, figura(moverFilas(b, 0, 6, 1, 0, 11), pal)],
        paso: [figura(piernas(b, 0, 7, 16), pal), q, figura(piernas(b, 8, 12, 16), pal), q],
        arriba: arco ? null : figura(F.arriba, pal), ataque: figura(arco ? F.dispara : F.ataque, pal),
        apunta: figura(F.apunta, pal), cuchillo: figura(F.cuchillo, pal),
        agachado: figura(ag, pal), dormido: figura(ag, dormido), bruma: this.disolver(sprite(b, pal)),
      };
    };
    // liberados de la Bruma: los ojos vuelven a ser los suyos
    const libre = Object.assign({}, PAL_BOSQUE.bandido, { e: '#2a1a14' });
    SP.bandido = { normal: bandido(PAL_BOSQUE.bandido), elite: bandido(PAL_BOSQUE.bandidoElite), libre: bandido(libre),
      arco: { normal: bandido(PAL_BOSQUE.bandido, true), elite: bandido(PAL_BOSQUE.bandidoElite, true), libre: bandido(libre, true) } };
    const lobo = pal => {
      const paso = [0, 1, 2, 3].map(i => pintarLobo('paso', i * Math.PI / 2, pal)), quieto = pintarLobo('quieto', Math.PI / 2, pal);
      return { quieto, paso, agazapado: pintarLobo('agazapado', 0, pal), salto: pintarLobo('salto', 0, pal), aullido: pintarLobo('aullido', 0, pal),
        dormido: pintarLobo('dormido', 0, pal), bruma: this.disolver(quieto) };
    };
    SP.lobo = { normal: lobo(PAL_BOSQUE.lobo), elite: lobo(PAL_BOSQUE.loboElite) };
    const arana = (pal, e = 1, dama = false) => {
      const paso = [0, 1].map(i => pintarArana(e, 'paso', i * Math.PI, pal, dama));
      return { paso, alza: pintarArana(e, 'alza', 0, pal, dama), muerde: pintarArana(e, 'muerde', 0, pal, dama),
        cuelga: pintarArana(e, 'cuelga', 0, pal, dama), bruma: this.disolver(paso[0]) };
    };
    SP.arana = { normal: arana(PAL_BOSQUE.arana), elite: arana(PAL_BOSQUE.aranaElite), ochopatas: arana(PAL_BOSQUE.ochopatas, 2, true) };
    // el aro de su mordisco y la tela del suelo (de Doña Ochopatas)
    const tela = new Px(36, 18), cx = 18, cy = 9;
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; tela.linea(cx, cy, cx + Math.cos(a) * 17, cy + Math.sin(a) * 8.5, [230, 230, 240, 170]); }
    for (let q = 4; q < 17; q += 4) for (let a = 0; a < 6.283; a += 0.08) tela.set(cx + Math.cos(a) * q, cy + Math.sin(a) * q / 2, [235, 235, 245, 140]);
    SP.telaSuelo = tela.lienzo();
  },

  // Al entrar en el bosque: Bartolo está en su campamento hasta que cae Doña Ochopatas; luego se va a Robledo. Y el
  // portón de Robledo se abre cuando la baliza del cementerio despeja la Bruma del camino.
  prepararBosque(m) {
    this.ponerVecino(m, 'bartolo', !this.jefes.ochopatas);
    const P = m.decor.find(o => o.tipo === 'porton');
    if (P) {
      if (!P.cerrado) P.cerrado = [P.cv, P.ax, P.ay];
      const [cv, ax, ay] = this.balizaDespejada('bosque') ? (SP_PORTON.abierto || (SP_PORTON.abierto = PropsBosque.portonAbierto())) : P.cerrado;
      Object.assign(P, { cv, ax, ay });
    }
  },
  // En Robledo, Bartolo aparece en la puerta de la posada cuando deja el bosque (tras caer Doña Ochopatas), y el portón
  // del este se abre cuando toca ir al Robledal Negro.
  prepararRobledo(m) {
    this.ponerVecino(m, 'bartolo', !!this.jefes.ochopatas);
    const P = m.decor.find(o => o.este);
    if (P) {
      if (!P.cerrado) P.cerrado = [P.cv, P.ax, P.ay];
      const [cv, ax, ay] = this.portonEsteAbierto() ? (SP_PORTON.abierto || (SP_PORTON.abierto = PropsBosque.portonAbierto())) : P.cerrado;
      Object.assign(P, { cv, ax, ay });
    }
  },
  // El portón del este de Robledo, hacia el Robledal Negro: atrancado hasta la misión de cruzarlo (o si ya cayó la Bestia).
  portonEsteAbierto() {
    const i = MISIONES.findIndex(q => q.id === 'robledal');
    return !!this.jefes.bestia || (i >= 0 && this.mision >= i);
  },
  // Pone o quita a un vecino del mapa (con su sitio en el decorado).
  ponerVecino(m, id, esta) {
    const k = 'vecino_' + id;
    if (!m[k]) { const n = m.npcs.find(q => q.id === id); m[k] = { npc: n, decor: m.decor.find(o => o.npc === n) }; }
    const B = m[k], ahora = m.npcs.includes(B.npc);
    if (!B.npc) return;
    if (!esta && ahora) { m.npcs.splice(m.npcs.indexOf(B.npc), 1); m.decor.splice(m.decor.indexOf(B.decor), 1); }
    if (esta && !ahora) { m.npcs.push(B.npc); m.decor.push(B.decor); }
    if (Mundo.mapa === m) Mundo.solidos = m.decor.filter(o => o.radio);
  },

  // El hilo común a los tres: devuelve true si ya se ocupó del enemigo en este estado.
  actualizarBosque(e, dt, H) {
    if (e.tipo === 'lobo') return this.actualizarLobo(e, dt, H);
    if (e.tipo === 'bandido') return this.actualizarBandido(e, dt, H);
    if (e.unico === 'ochopatas') return this.actualizarOchopatas(e, dt, H);
    return this.actualizarArana(e, dt, H);
  },

  // Lobos de sombra: despiertan con un aullido y rodean al personaje; por turnos, se agazapan y saltan a morder.
  actualizarLobo(e, dt, H) {
    const J = this.J, { andar, golpe, lejos, mirar, vivo, d, dx, dy, rapido } = H;
    switch (e.estado) {
      case 'enterrado':
        if (vivo && d < 5.4) this.despertarNido(e.nido);
        return true;
      case 'emergiendo':
        if (e.t > (e.aulla ? 0.9 : 0.5)) { e.estado = 'persiguiendo'; e.t = 0; e.cdAtaque = azarEntre(0.4, 1.6); }
        return true;
      case 'persiguiendo': {
        if (lejos()) return true;
        if (!e.elite && e.vida < e.vidaMax * 0.25 && !e.yaHuyo) { e.estado = 'huyendo'; e.t = 0; e.yaHuyo = true; return true; }
        // cada lobo tiene su sitio en el corro y lo va girando
        e.angulo += e.giro * dt * 0.7;
        const R = 2.6, tx = J.x + Math.cos(e.angulo) * R, ty = J.y + Math.sin(e.angulo) * R;
        const turno = this.enemigos.filter(o => o.nido === e.nido && (o.estado === 'preparando' || o.estado === 'atacando')).length < (e.elite ? 3 : 2);
        if (e.cdAtaque <= 0 && turno && d < 4.4) { e.estado = 'preparando'; e.t = 0; mirar(); Sonido.sonar('grunido', e.x, e.y); return true; }
        if (!andar(tx, ty, (d > 5 ? 4.4 : 3.3) * rapido)) e.giro = -e.giro;
        mirar();
        return true;
      }
      case 'preparando':
        mirar();
        if (e.t >= (rapido > 1 ? 0.32 : 0.5)) {
          // salta hacia donde estás ahora: si te apartas a tiempo, muerde el aire
          e.estado = 'atacando'; e.t = 0; e.mordio = false;
          e.lx = dx / d; e.ly = dy / d; e.salto = Math.min(3, d + 0.6);
          Sonido.sonar('lanzarse', e.x, e.y);
        }
        return true;
      case 'atacando': {
        const dur = 0.28, v = e.salto / dur;
        if (e.t < dur) Mundo.mover(e, e.lx * v * dt, e.ly * v * dt, e.r);
        e.anda = true;
        if (!e.mordio && Math.hypot(J.x - e.x, J.y - e.y) < 0.75 + J.r + e.r) {
          e.mordio = true;
          if (golpe(1.6 + J.r, 1)) Sonido.sonar('mordisco', e.x, e.y);
        }
        if (e.t >= dur) { e.estado = 'recuperando'; e.t = 0; }
        return true;
      }
      case 'recuperando':
        // después del salto se queda un momento quieto: es cuando más fácil es pegarle
        if (e.t >= 0.55) { e.estado = 'persiguiendo'; e.t = 0; e.cdAtaque = (2 + Math.random() * 1.4) * (rapido > 1 ? 0.7 : 1); }
        return true;
    }
    return false;
  },

  // Bandidos poseídos: los del garrote van a por ti y dan garrotazos que se ven venir; los ballesteros guardan las
  // distancias y disparan saetas en línea recta (se esquivan apartándose).
  actualizarBandido(e, dt, H) {
    const J = this.J, { andar, golpe, lejos, mirar, vivo, d, dx, dy, rapido } = H;
    switch (e.estado) {
      case 'enterrado':
        if (vivo && d < 5.2) this.despertarNido(e.nido);
        return true;
      case 'emergiendo':
        if (e.t > 0.35) { e.estado = 'persiguiendo'; e.t = 0; }
        return true;
      case 'persiguiendo':
        if (lejos()) return true;
        if (!e.elite && e.vida < e.vidaMax * 0.25 && !e.yaHuyo) { e.estado = 'huyendo'; e.t = 0; e.yaHuyo = true; return true; }
        if (e.arco) {
          if (d < 1.35 + J.r && e.cdCuchillo <= 0) { e.estado = 'preparando'; e.t = 0; e.cuchillo = true; return true; }
          if (e.cdAtaque <= 0 && d > 2.4 && d < 8.5) { e.estado = 'apuntando'; e.t = 0; mirar(); Sonido.sonar('tensar', e.x, e.y); return true; }
          if (d > 7) andar(J.x, J.y, 2.6 * rapido);
          else if (d < 3.8) {
            if (!andar(e.x - dx / d * 2, e.y - dy / d * 2, 2.4 * rapido) && !andar(e.x - dy / d * e.giro * 2, e.y + dx / d * e.giro * 2, 2.4 * rapido)) e.giro = -e.giro;
          } else {
            if (!andar(e.x - dy / d * e.giro * 2, e.y + dx / d * e.giro * 2, 1.2 * rapido)) e.giro = -e.giro;
            if (Math.random() < dt * 0.3) e.giro = -e.giro;
          }
          mirar();
        } else {
          if (d <= 1.3 + J.r && e.cdAtaque <= 0) { e.estado = 'preparando'; e.t = 0; Sonido.sonar('alzar', e.x, e.y); return true; }
          let tx = J.x, ty = J.y;
          if (d < 2.4) { tx = J.x - Math.cos(e.angulo) * 1.0; ty = J.y - Math.sin(e.angulo) * 1.0; }
          if (d > 0.9) andar(tx, ty, (d > 4 ? 3 : 2.5) * rapido);
          mirar();
        }
        return true;
      case 'preparando':
        mirar();
        if (e.t >= (e.cuchillo ? 0.35 : 0.6) / (rapido > 1 ? 1.5 : 1)) {
          e.estado = 'atacando'; e.t = 0;
          if (e.cuchillo) { Sonido.sonar('cuchillo'); golpe(1.5, 0.8); e.cdCuchillo = 1.6; }
          else {
            Sonido.sonar('garrotazo', e.x, e.y);
            if (golpe(1.75 + J.r * 0.5, 1.25)) this.empujarJugador(dx / d, dy / d, 0.7);
            e.cdAtaque = rapido > 1 ? 0.9 : 1.4;
          }
          Mundo.mover(e, dx / d * 0.15, dy / d * 0.15, e.r);
        }
        return true;
      case 'apuntando':
        // apunta adonde estás; el último cuarto de segundo ya no corrige: es el momento de apartarse
        if (e.t < 0.55) { e.ax = dx / d; e.ay = dy / d; mirar(); }
        if (e.t >= (rapido > 1 ? 0.6 : 0.8)) {
          e.estado = 'atacando'; e.t = 0; e.cuchillo = false;
          this.dispararSaeta(e);
          e.cdAtaque = (rapido > 1 ? 1.6 : 2.4) + Math.random() * 0.8;
        }
        return true;
      case 'atacando':
        if (e.t >= 0.35) { e.estado = 'persiguiendo'; e.t = 0; e.cuchillo = false; }
        return true;
    }
    return false;
  },
  dispararSaeta(e) {
    const x = e.x + e.ax * 0.4, y = e.y + e.ay * 0.4;
    this.proyectiles.push({ tipo: 'saeta', x, y, dx: e.ax, dy: e.ay, recorrido: 0, dano: e.dano * (this.enBruma(e.x, e.y) ? 1.3 : 1), nivel: e.nivel });
    Sonido.sonar('ballesta', e.x, e.y);
  },

  // Arañas gigantes: esperan colgadas de un hilo, bajan de golpe, se acercan en zigzag, muerden (con veneno) y, desde
  // lejos, escupen bolas de tela que frenan.
  actualizarArana(e, dt, H) {
    const J = this.J, { andar, golpe, lejos, mirar, vivo, d, dx, dy, rapido } = H;
    e.cdTela = (e.cdTela ?? azarEntre(1, 3)) - dt;
    switch (e.estado) {
      case 'enterrado':
        if (vivo && d < 4.6) this.despertarNido(e.nido);
        return true;
      case 'emergiendo':
        if (e.t > 0.5) { e.estado = 'persiguiendo'; e.t = 0; Sonido.sonar('pisada', e.x, e.y); this.rafaga(e.x, e.y, 5, Mundo.mapa.colorPolvo || ['#6a5636'], { vmin: 0.5, vmax: 1.5, vzmin: 10, vzmax: 30, g: 200, z: 1, tmin: 0.2, tmax: 0.4 }); }
        return true;
      case 'persiguiendo': {
        if (lejos()) return true;
        if (!e.elite && !e.invocado && e.vida < e.vidaMax * 0.25 && !e.yaHuyo) { e.estado = 'huyendo'; e.t = 0; e.yaHuyo = true; return true; }
        if (d <= 1.0 + J.r && e.cdAtaque <= 0) { e.estado = 'preparando'; e.t = 0; mirar(); return true; }
        if (e.cdTela <= 0 && d > 2.6 && d < 6 && !e.invocado) { e.estado = 'apuntando'; e.t = 0; mirar(); return true; }
        // en zigzag: de un lado a otro de la línea que va hacia ti
        const lado = Math.floor(e.t * 2.2 + e.angulo) % 2 ? 1 : -1, k = Math.min(1, d / 3) * 0.9;
        if (d > 0.85) andar(J.x - dy / d * lado * k, J.y + dx / d * lado * k, 3.3 * rapido);
        mirar();
        return true;
      }
      case 'preparando':
        mirar();
        if (e.t >= (rapido > 1 ? 0.25 : 0.38)) {
          e.estado = 'atacando'; e.t = 0;
          Sonido.sonar('mordisco', e.x, e.y);
          if (golpe(1.4, 1)) this.envenenar(e.dano * 0.15, e.nivel, 3);
          e.cdAtaque = rapido > 1 ? 0.7 : 1.1;
        }
        return true;
      case 'apuntando':
        mirar();
        if (e.t >= 0.45) {
          e.estado = 'atacando'; e.t = 0;
          this.escupirTela(e, J.x, J.y, false);
          e.cdTela = azarEntre(4, 6.5);
        }
        return true;
      case 'atacando':
        if (e.t >= 0.3) { e.estado = 'persiguiendo'; e.t = 0; }
        return true;
    }
    return false;
  },
  escupirTela(e, tx, ty, charco) {
    this.proyectiles.push({ tipo: 'tela', x0: e.x, y0: e.y, x: e.x, y: e.y, z: 6, tx, ty, t: 0, dur: 0.6, nivel: e.nivel, charco });
    Sonido.sonar('tela', e.x, e.y);
  },

  // Doña Ochopatas: espera sentada en su tela, en el patio de la capilla. Despierta, anda despacio, avisa su mordisco
  // con un aro rojo, escupe tres bolas de tela que dejan el suelo pegajoso y, a media vida, llama a sus crías.
  actualizarOchopatas(e, dt, H) {
    const J = this.J, { andar, golpe, lejos, mirar, vivo, d, dx, dy } = H;
    e.cdTela = (e.cdTela ?? 3) - dt;
    switch (e.estado) {
      case 'enterrado':
        if (vivo && d < 3.4) this.despertarNido(e.nido);
        return true;
      case 'emergiendo':
        if (e.t > 1.1) {
          e.estado = 'persiguiendo'; e.t = 0;
          if (!e.rugio) { e.rugio = true; this.temblor = Math.max(this.temblor, 5); Sonido.sonar('chillido', e.x, e.y); }
        }
        return true;
      case 'persiguiendo': {
        if (lejos()) return true;
        // a media vida, llama a sus crías
        const crias = e.vida < e.vidaMax * 0.5 ? 1 : 0;
        if ((e.crias || 0) < crias) { e.crias = (e.crias || 0) + 1; e.estado = 'llamando'; e.t = 0; Sonido.sonar('chillido', e.x, e.y); return true; }
        if (d <= 2.0 + J.r && e.cdAtaque <= 0) { e.estado = 'preparando'; e.t = 0; Sonido.sonar('alzar', e.x, e.y); return true; }
        if (e.cdTela <= 0 && d > 2.6 && d < 8) { e.estado = 'apuntando'; e.t = 0; mirar(); return true; }
        if (d > 1.4) andar(J.x, J.y, 1.8);
        mirar();
        return true;
      }
      case 'llamando':
        if (e.t >= 0.8) {
          // tres crías bajan de los muros colgadas de su hilo
          for (let i = 0; i < 3; i++) {
            const a = Math.random() * 6.283, x = e.x + Math.cos(a) * 1.8, y = e.y + Math.sin(a) * 1.8;
            const p = Mundo.libre(x, y, 0.3) ? [x, y] : [e.x, e.y];
            const c = this.crearEnemigo('arana', { x: p[0], y: p[1], zona: 1, nivel: [e.nivel - 3, e.nivel - 2], vivos: 0 }, p[0], p[1], false);
            Object.assign(c, { invocado: true, estado: 'emergiendo', t: 0 });
            c.nido.vivos = 1;
            this.enemigos.push(c);
          }
          e.estado = 'persiguiendo'; e.t = 0;
        }
        return true;
      case 'preparando':
        mirar();
        if (e.t >= 0.8) {
          e.estado = 'atacando'; e.t = 0;
          Sonido.sonar('mordisco', e.x, e.y);
          this.temblor = Math.max(this.temblor, 3);
          if (golpe(2.25 + J.r, 1)) { this.envenenar(e.dano * 0.12, e.nivel, 3); this.empujarJugador(dx / d, dy / d, 1.1); }
          e.cdAtaque = 1.5;
        }
        return true;
      case 'apuntando':
        mirar();
        if (e.t >= 0.7) {
          e.estado = 'atacando'; e.t = 0;
          // tres bolas en abanico hacia donde estás
          const a0 = Math.atan2(dy, dx), L = Math.min(d, 6);
          for (const da of [-0.38, 0, 0.38]) this.escupirTela(e, e.x + Math.cos(a0 + da) * L, e.y + Math.sin(a0 + da) * L, true);
          e.cdTela = azarEntre(5, 7);
        }
        return true;
      case 'atacando':
        if (e.t >= 0.6) { e.estado = 'persiguiendo'; e.t = 0; }
        return true;
    }
    return false;
  },

  // Al salir de su escondite: el lobo se levanta (el primero de la manada aúlla), el bandido se pone en pie y la araña
  // se descuelga de su hilo.
  emergerBosque(e) {
    if (e.tipo === 'lobo') {
      // el primero de la manada en levantarse aúlla (una vez cada pocos segundos, aunque se despierten a la vez)
      if (!(this.tiempo - (e.nido.tAullo ?? -99) < 4)) { e.nido.tAullo = this.tiempo; e.aulla = true; Sonido.sonar('aullido', e.x, e.y); }
      this.rafaga(e.x, e.y, 6, ['#3a2a4a', '#7a3fb0', '#5a4a6a'], { vmin: 0.3, vmax: 1, vzmin: 5, vzmax: 20, z: 4, tmin: 0.4, tmax: 0.8 });
    } else if (e.tipo === 'bandido') {
      Sonido.sonar('levantarse', e.x, e.y);
      this.rafaga(e.x, e.y, 8, ['#7a3fb0', '#c060f0', '#ffb0f4'], { aditivo: true, vmin: 0.3, vmax: 1, vzmin: 10, vzmax: 30, z: 10, tmin: 0.4, tmax: 0.8 });
    } else {
      Sonido.sonar(e.unico ? 'alzar' : 'tela', e.x, e.y);
    }
  },

  // Veneno: unos puntos de daño por segundo durante un rato (no se acumula: se queda el peor). La poción lo cura.
  envenenar(dps, nivel, dur) {
    const J = this.J, v = J.veneno;
    if (v && v.dps * v.t >= dps * dur) return;
    J.veneno = { dps, nivel, t: dur, cd: 1 };
    this.numero(J.x, J.y, '¡Veneno!', '#8adc5a', false, 44);
  },
  // Cada fotograma: el veneno y la tela pegada en el suelo.
  estadosBosque(dt) {
    const J = this.J;
    if (J.veneno && J.estado !== 'muerto') {
      const v = J.veneno;
      v.t -= dt; v.cd -= dt;
      if (Math.random() < dt * 6) this.particula(J.x + azarEntre(-0.2, 0.2), J.y + azarEntre(-0.2, 0.2), azarEntre(6, 22), 0, 0, 12, 0.5, '#8adc5a', { g: -10 });
      if (v.cd <= 0) {
        v.cd = 1;
        const d = Math.max(1, Math.round(v.dps * (1 - BAL.reduccion(J.s.defensa, v.nivel))));
        J.vida -= d;
        J.sinCombate = 0;
        this.numero(J.x, J.y, d, '#8adc5a', false, 30);
        if (J.vida <= 0) { J.veneno = null; this.morir(); return; }
      }
      if (v.t <= 0) J.veneno = null;
    }
    for (const f of this.efectos) {
      if (f.tipo === 'telaSuelo' && this.dist(J, f) < 1.1 && J.estado !== 'esquivando') {
        if (J.lento <= 0) this.numero(J.x, J.y, '¡Pegado!', '#e8e8f0', false, 40);
        J.lento = Math.max(J.lento, 0.25);
      }
    }
  },

  // Las saetas de los ballesteros y las bolas de tela de las arañas.
  moverProyectilBosque(p, dt) {
    const J = this.J;
    if (p.tipo === 'saeta') {
      const v = 13 * dt;
      p.x += p.dx * v; p.y += p.dy * v; p.recorrido += v;
      if (p.recorrido > 9 || !Mundo.terreno(p.x, p.y)) { p.fin = true; return; }
      if (J.estado !== 'muerto' && J.estado !== 'esquivando' && Math.hypot(J.x - p.x, J.y - p.y) < 0.42 + J.r) {
        p.fin = true;
        this.herirJugador(p.dano, p.nivel);
      }
    } else if (p.tipo === 'tela') {
      const k = Math.min(1, p.t / p.dur);
      p.x = p.x0 + (p.tx - p.x0) * k; p.y = p.y0 + (p.ty - p.y0) * k;
      p.z = 6 * (1 - k) + Math.sin(Math.PI * k) * 22;
      if (k >= 1) {
        p.fin = true;
        Sonido.sonar('pegote', p.tx, p.ty);
        this.rafaga(p.tx, p.ty, 7, ['#e8e8f0', '#c8c8d8', '#ffffff'], { vmin: 0.5, vmax: 1.6, vzmin: 10, vzmax: 30, g: 160, z: 2, tmin: 0.2, tmax: 0.45 });
        if (Math.hypot(J.x - p.tx, J.y - p.ty) < 0.95 && J.estado !== 'esquivando' && J.estado !== 'muerto') {
          J.lento = Math.max(J.lento, 1.8);
          this.numero(J.x, J.y, '¡Atrapado!', '#e8e8f0', false, 40);
          Sonido.sonar('agarre');
        }
        if (p.charco && Mundo.terreno(p.tx, p.ty)) this.efectos.push({ tipo: 'telaSuelo', x: p.tx, y: p.ty, t: 0, dur: 8 });
      }
    }
  },
});

// ---------------------------------------------------------------- dibujo
Object.assign(Dibujo, {
  // Lobo de sombra: los dibujos miran a la derecha y se voltean para ir a la izquierda.
  lobo(ctx, e, sx, sy, t) {
    const S = Juego.SP.lobo[e.elite ? 'elite' : 'normal'], izq = e.ladoX < 0;
    const pon = (cv, x, y, a = 1) => {
      ctx.globalAlpha = a;
      if (izq) { ctx.save(); ctx.translate(x * 2 + cv.width, 0); ctx.scale(-1, 1); ctx.drawImage(cv, x, y); ctx.restore(); }
      else ctx.drawImage(cv, x, y);
      ctx.globalAlpha = 1;
    };
    if (e.estado === 'enterrado' || e.estado === 'despertando') {
      const jx = e.estado === 'despertando' ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0, cv = S.dormido;
      ctx.drawImage(sombra(9), sx - 10, sy - 4);
      pon(cv, Math.round(sx - cv.width / 2) + jx, sy - cv.height + 3);
      if (e.parpadeo > 0 || e.estado === 'despertando') {
        ctx.fillStyle = PAL_BOSQUE[e.elite ? 'loboElite' : 'lobo'].e;
        ctx.fillRect(sx + (izq ? -6 : 5) + jx, sy - 6, 1, 1);
      }
      return;
    }
    if (e.estado === 'muriendo') {
      const p = Math.min(1, e.t / 0.75), cv = e.t < 0.07 ? blanco(S.quieto) : S.bruma[Math.min(7, Math.floor(p * 8))];
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(sombra(9), sx - 10, sy - 4);
      pon(cv, Math.round(sx - cv.width / 2), sy - cv.height + 3 - Math.round(p * 8), e.t < 0.07 ? 1 : 0.9);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.drawImage(sombra(9), sx - 10, sy - 4);
    if (e.elite) this.auraElite(ctx, e, sx, sy, t, 12);
    let cv = S.quieto, oy = 0, ox = 0;
    if (e.estado === 'emergiendo') cv = e.aulla && e.t > 0.15 ? S.aullido : S.quieto;
    else if (e.estado === 'preparando') { cv = S.agazapado; ox = Math.floor(t * 40) % 2; }
    else if (e.estado === 'atacando') { cv = S.salto; oy = -Math.round(Math.sin(Math.min(1, e.t / 0.28) * Math.PI) * 5); }
    else if (e.estado === 'recuperando' || (e.estado === 'aturdido' && !e.ciego) || e.estado === 'enganchado') cv = S.quieto;
    else if (e.anda) cv = S.paso[Math.floor(e.paso * 3.2) % 4];
    const x = Math.round(sx - cv.width / 2) + ox, y = sy - cv.height + 3 + oy;
    pon(cv, x, y);
    if (e.flash > 0) pon(blanco(cv), x, y, 0.85);
    if (e.estado === 'preparando' && e.t > 0.12) { ctx.fillStyle = '#ff5a4a'; ctx.fillRect(sx - 1, y - 4, 2, 3); ctx.fillRect(sx - 1, y, 2, 1); }
    if (e.escudo > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(Juego.SP.burbuja, sx - 13, sy - 20); ctx.globalAlpha = 1; }
    if (e.estado === 'aturdido') this.estrellas(ctx, e, sx, y, t);
  },
  estrellas(ctx, e, sx, y, t) {
    ctx.fillStyle = e.ciego ? (Math.floor(t * 10) % 2 ? '#ffffff' : '#fff6d2') : '#ffe07a';
    for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.09; ctx.fillRect(Math.round(sx + Math.cos(a) * 6), Math.round(y - 3 + Math.sin(a) * 2), 1, 1); }
  },
  // Araña: escondida, cuelga de un hilo entre las ramas; al despertar, se descuelga. Doña Ochopatas, el doble de grande.
  arana(ctx, e, sx, sy, t) {
    const dama = e.unico === 'ochopatas', S = dama ? Juego.SP.arana.ochopatas : Juego.SP.arana[e.elite ? 'elite' : 'normal'], izq = e.ladoX < 0;
    const pon = (cv, x, y, a = 1) => {
      ctx.globalAlpha = a;
      if (izq) { ctx.save(); ctx.translate(x * 2 + cv.width, 0); ctx.scale(-1, 1); ctx.drawImage(cv, x, y); ctx.restore(); }
      else ctx.drawImage(cv, x, y);
      ctx.globalAlpha = 1;
    };
    const sw = dama ? 18 : 8;
    const colgada = !dama && (e.estado === 'enterrado' || e.estado === 'despertando' || e.estado === 'emergiendo');
    if (colgada) {
      // la altura del hilo: arriba mientras espera; al despertar, baja de golpe
      const z = e.estado === 'emergiendo' ? Math.round(40 * Math.pow(1 - Math.min(1, e.t / 0.5), 2)) : 40 + Math.round(Math.sin(t * 1.3 + e.angulo) * 2);
      const cv = e.estado === 'emergiendo' && z < 12 ? S.paso[0] : S.cuelga, jx = e.estado === 'despertando' ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0;
      ctx.globalAlpha = 0.35 + 0.65 * (1 - z / 46);
      ctx.drawImage(sombra(sw), sx - sw - 1, sy - 4);
      ctx.globalAlpha = 1;
      const y = sy - cv.height + 3 - z;
      ctx.fillStyle = 'rgba(230,230,240,0.55)';
      ctx.fillRect(sx + jx, y - 60, 1, 60 + Math.round(cv.height / 2));
      pon(cv, Math.round(sx - cv.width / 2) + jx, y);
      if (e.parpadeo > 0 || e.estado === 'despertando') { ctx.fillStyle = PAL_BOSQUE.arana.e; ctx.fillRect(sx + (izq ? -3 : 2) + jx, y + 8, 1, 1); }
      return;
    }
    if (e.estado === 'enterrado' || e.estado === 'despertando') {
      // la señora espera en medio de su tela, con las patas recogidas
      const jx = e.estado === 'despertando' ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0, tel = Juego.SP.telaSuelo;
      ctx.drawImage(tel, sx - tel.width, sy - tel.height, tel.width * 2, tel.height * 2);
      pon(S.cuelga, Math.round(sx - S.cuelga.width / 2) + jx, sy - S.cuelga.height + 6);
      return;
    }
    if (e.estado === 'muriendo') {
      const p = Math.min(1, e.t / 0.75), cv = e.t < 0.07 ? blanco(S.paso[0]) : S.bruma[Math.min(7, Math.floor(p * 8))];
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(sombra(sw), sx - sw - 1, sy - 4);
      pon(cv, Math.round(sx - cv.width / 2), sy - cv.height + 3 - Math.round(p * 8), e.t < 0.07 ? 1 : 0.9);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.drawImage(sombra(sw), sx - sw - 1, sy - 4);
    if (e.elite && !dama) this.auraElite(ctx, e, sx, sy, t, 10);
    let cv = S.paso[0], ox = 0, oy = 0;
    if (e.estado === 'emergiendo') { cv = S.alza; oy = Math.round(Math.sin(e.t * 9) * 1); }
    else if (e.estado === 'preparando' || e.estado === 'apuntando' || e.estado === 'llamando') { cv = S.alza; ox = Math.floor(t * 40) % 2; }
    else if (e.estado === 'atacando') cv = S.muerde;
    else if (e.anda) cv = S.paso[Math.floor(e.paso * (dama ? 2.2 : 4.5)) % 2];
    const x = Math.round(sx - cv.width / 2) + ox, y = sy - cv.height + (dama ? 4 : 3) + oy;
    pon(cv, x, y);
    if (e.flash > 0) pon(blanco(cv), x, y, 0.85);
    if ((e.estado === 'preparando' || e.estado === 'apuntando') && e.t > 0.1 && !dama) { ctx.fillStyle = '#ff5a4a'; ctx.fillRect(sx - 1, y - 5, 2, 3); ctx.fillRect(sx - 1, y - 1, 2, 1); }
    if (e.escudo > 0) { ctx.globalAlpha = 0.85; ctx.drawImage(Juego.SP.burbuja, sx - 13, sy - 20); ctx.globalAlpha = 1; }
    if (e.estado === 'aturdido') this.estrellas(ctx, e, sx, y, t);
  },
  // Los ballesteros llevan otro dibujo; los liberados de la Bruma, el suyo (sin los ojos encendidos).
  bandido(ctx, e, sx, sy, t) {
    const B = Juego.SP.bandido, set = e.arco ? B.arco : B;
    this.humano(ctx, e, sx, sy, t, e.liberado ? set.libre : set[e.elite ? 'elite' : 'normal']);
  },
  // La tela pegajosa que deja en el suelo Doña Ochopatas (se pinta antes que los personajes).
  telasSuelo(ctx) {
    const cv = Juego.SP.telaSuelo;
    for (const f of Juego.efectos) {
      if (f.tipo !== 'telaSuelo') continue;
      const [sx, sy] = this.scr(f.x, f.y);
      ctx.globalAlpha = Math.min(1, (f.dur - f.t) / 1.5) * 0.9;
      ctx.drawImage(cv, sx - cv.width / 2, sy - cv.height / 2);
    }
    ctx.globalAlpha = 1;
  },
  proyectilBosque(ctx, p, sx, sy) {
    if (p.tipo === 'saeta') {
      const [tx, ty] = this.scr(p.x - p.dx * 0.6, p.y - p.dy * 0.6);
      this.linea(ctx, tx, ty - 14, sx, sy - 14, '#5a3e26', 1);
      ctx.fillStyle = '#c0a0e0';
      ctx.fillRect(sx - 1, sy - 15, 2, 2);
      ctx.drawImage(sombra(2), sx - 3, sy - 2);
    } else if (p.tipo === 'tela') {
      const by = sy - Math.round(p.z);
      ctx.drawImage(sombra(3), sx - 4, sy - 2);
      ctx.fillStyle = '#c8c8d8'; ctx.fillRect(sx - 2, by - 2, 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 1, by - 2, 2, 1);
      ctx.fillStyle = 'rgba(230,230,240,0.6)'; ctx.fillRect(sx - 3, by, 1, 1); ctx.fillRect(sx + 2, by - 1, 1, 1);
    }
  },
});
