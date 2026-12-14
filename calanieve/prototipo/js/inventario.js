'use strict';
/* El inventario (capítulo 7): el personaje con sus trece huecos, la bolsa de 48 y la ficha de cada objeto, que dice
   cómo cambiarían tus números si te lo pones. La ficha y las rejillas también las usan la tienda y el baúl.
   Se suma a la interfaz (UI) de interfaz.js. */

// Dónde va cada hueco junto al muñeco: columna (0 a la izquierda, 1 en el centro, 2 a la derecha) y fila.
const MUNECO = {
  cabeza: [0, 0], hombros: [0, 1], pecho: [0, 2], capa: [0, 3], guantes: [0, 4], arma: [0, 5],
  amuleto: [2, 0], anillo1: [2, 1], anillo2: [2, 2], cinturon: [2, 3], pantalones: [2, 4], botas: [2, 5], mano: [1, 5],
};
// El dibujo apagado que tiene cada hueco mientras está vacío.
const ICONO_VACIO = {
  cabeza: 'gorro', hombros: 'hombreras', pecho: 'camisa', capa: 'capa', guantes: 'guantes', cinturon: 'cinturon',
  pantalones: 'pantalon', botas: 'botas', amuleto: 'colgante', anillo1: 'anillo', anillo2: 'anillo', mano: 'escudoTablas',
};
const COLOR_AFIJO = '#7aa8ff', COLOR_DOBLE = '#c890ff';

Object.assign(UI, {
  // lo elegido en el inventario: { de: 'bolsa', i } o { de: 'equipo', h }
  selInv: null,
  _vacios: null,

  iconoVacio(h) {
    if (!this._vacios) {
      this._vacios = {};
      const gris = c => (c[3] ? [62, 54, 74, 255] : c);
      const pal = Object.fromEntries([...'1234', ...Object.keys(COLOR_FIJO)].map(k => [k, '#3e364a']));
      for (const [k, ic] of Object.entries(ICONO_VACIO)) this._vacios[k] = sprite(ICONOS_EQUIPO[ic].map(f => f.padEnd(22, '.')), pal, null, null);
      this._vacios.arma = spriteArte(ARTE.armas.espada, gris);
    }
    return this._vacios[h];
  },
  // Un hueco de una rejilla: su caja del color de la rareza y el dibujo del objeto (en rojo si aún no tienes el nivel).
  hueco(ctx, x, y, it, elegido, tam = 28) {
    const borde = elegido ? '#ffffff' : it ? RAREZAS[it.rareza].color : '#3a3048';
    caja(ctx, x, y, tam, tam, it ? RAREZAS[it.rareza].fondo : RAREZAS.comun.fondo, borde);
    if (!it) return;
    const d = Math.floor((tam - 24) / 2);
    ctx.drawImage(Juego.iconoObjeto(it), x + d, y + d);
    if (it.nivel > Juego.J.nivel) { ctx.fillStyle = 'rgba(120,0,0,0.35)'; ctx.fillRect(x + 1, y + 1, tam - 2, tam - 2); }
    if (elegido) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 1, y + 1, tam - 2, 1); ctx.fillRect(x + 1, y + tam - 2, tam - 2, 1); }
    // con los colores para daltónicos, la inicial de la rareza en una esquina (M, R, É, C, L)
    if (Opciones.v.daltonico && it.rareza !== 'comun') Fuente.dibujar(ctx, RAREZAS[it.rareza].nombre[0], x + tam - 7, y + tam - 9, RAREZAS[it.rareza].color, '#100c14');
  },
  // Una rejilla de huecos (8 de ancho); devuelve sus zonas para los toques.
  rejilla(ctx, lista, n, x, y, paso, elegido, desde = 0) {
    const zonas = [];
    for (let i = 0; i < n; i++) {
      const hx = x + (i % 8) * paso, hy = y + Math.floor(i / 8) * paso;
      this.hueco(ctx, hx, hy, lista[desde + i], desde + i === elegido, paso - 2);
      zonas.push({ x: hx, y: hy, w: paso, h: paso });
    }
    return zonas;
  },
  boton(ctx, x, y, w, texto, tipo = 'si', h = 18) {
    const c = { si: ['#2a4a2a', '#7aff8a', '#d0ffd0'], no: ['#3a1a1a', '#c05050', '#ffd0d0'], oro: ['#3a2a14', '#ffd75e', '#ffe9a0'],
      neutro: ['#2a2238', '#6a5a80', '#e0d8ec'], apagado: ['#201a26', '#3a3048', '#5a5068'] }[tipo];
    caja(ctx, x, y, w, h, c[0], c[1]);
    Fuente.dibujar(ctx, texto, x + Math.floor(w / 2), y + Math.floor(h / 2) - 3, c[2], null, 1, 'c');
    return { x, y: y - 2, w, h: h + 4 };
  },

  // ---------------------------------------------------------------- la ficha de un objeto
  // o.comparar: añade cómo quedarían tus números con él puesto. o.puesto: es algo que ya llevas.
  // Devuelve la y donde acaba lo escrito.
  ficha(ctx, it, x, y, w, h, o = {}) {
    const J = Juego.J, col = RAREZAS[it.rareza].color, fin = y + h - (o.reservar || 0);
    caja(ctx, x, y, w, h, 'rgba(26,20,36,0.95)', '#3a3048');
    let cy = y + 5;
    if (o.titulo) { Fuente.dibujar(ctx, o.titulo, x + 6, cy, '#ffd75e'); cy += 11; }
    caja(ctx, x + 5, cy, 28, 28, RAREZAS[it.rareza].fondo, col);
    ctx.drawImage(Juego.iconoObjeto(it), x + 7, cy + 2);
    const lineas = Fuente.envolver(it.nombre, w - 44 - (o.margen || 0)).slice(0, 2);
    lineas.forEach((l, i) => Fuente.dibujar(ctx, l, x + 38, cy + 2 + i * 10, col));
    Fuente.dibujar(ctx, `${RAREZAS[it.rareza].nombre} · nivel ${it.nivel}`, x + 38, cy + 3 + lineas.length * 10, it.nivel > J.nivel ? '#ff7a7a' : '#9a90a8');
    cy += 33;
    // sin número a la derecha, lo que no cabe sigue en la línea de abajo
    const linea = (txt, color = '#f2ece0', der = null, colDer = '#f2ece0') => {
      for (const t of der === null ? Fuente.envolver(txt, w - 12) : [txt]) {
        if (cy > fin - 9) return false;
        Fuente.dibujar(ctx, t, x + 6, cy, color);
        if (der !== null) Fuente.dibujar(ctx, String(der), x + w - 6, cy, colDer, null, 1, 'd');
        cy += 10;
      }
      return true;
    };
    // qué es (y, si tiene nombre propio, de qué está hecho)
    linea(Juego.tipoObjeto(it), '#b8a8c8');
    if ((it.rareza === 'raro' || it.rareza === 'epico') && it.base) linea(it.base, '#8a8098');
    // lo que da por sí mismo
    if (Juego.esArma(it)) {
      linea('Daño del arma', '#f2ece0', it.dano);
      linea('Golpes por segundo', '#f2ece0', decimal(FAMILIAS[it.fam].vel, 2));
    }
    if (it.def) linea('Defensa', '#f2ece0', it.def);
    if (it.luz) {
      linea('Luz', '#f2ece0', '+' + it.luz);
      linea(`+${Math.round(PIEZAS[it.fam].luz * 10)} % de daño de Luz`, '#ffe07a');
    }
    // sus bonificaciones (la doble de los épicos, en morado)
    for (const a of it.afijos) linea(AFIJOS[a.id].texto(a.v) + (a.doble ? ' (doble)' : ''), a.doble ? COLOR_DOBLE : COLOR_AFIJO);
    const L = Juego.legendario(it);
    if (L) for (const l of Fuente.envolver(L.texto, w - 12)) linea(l, RAREZAS.legendario.color);
    // las piezas de un conjunto: cuántas llevas y lo que dan juntas (en gris, lo que aún no)
    const C = it.conjunto && CONJUNTOS[it.conjunto];
    if (C) {
      const n = Juego.piezasPuestas(it.conjunto);
      linea(`${C.nombre}: ${n} de ${C.piezas.length} puestas`, RAREZAS.conjunto.color);
      for (const b of C.bonos) linea(`${b.n} piezas: ${b.texto}`, n >= b.n ? RAREZAS.conjunto.color : '#6a6478');
    }
    if (it.nivel > J.nivel) linea(`Necesitas nivel ${it.nivel}`, '#ff7a7a');
    if (o.comparar && !o.puesto) this.comparacion(it, o.hueco, linea);
    return cy;
  },
  // Lo que cambiaría si te lo pusieras: daño por segundo, defensa, vida y Luz (solo lo que cambia).
  comparacion(it, hueco, linea) {
    const J = Juego.J;
    hueco = hueco || Juego.huecoPara(it);
    const no = Juego.noSePuede(it, hueco);
    if (no && it.nivel <= J.nivel) { linea(no, '#ff9a7a'); return; }
    const s = Juego.comoQuedaria(it, hueco);
    if (!s) return;
    const antes = J.equipo[hueco];
    linea(antes ? 'En lugar de: ' + antes.nombre : 'Hueco libre: ' + NOMBRE_HUECO[hueco].toLowerCase(), '#8a8098');
    const difs = [
      [s.dps - J.s.dps, 'daño por segundo', 1], [s.defensa - J.s.defensa, 'de defensa', 0],
      [s.vidaMax - J.s.vidaMax, 'de vida', 0], [s.luzMax - J.s.luzMax, 'de Luz', 0],
    ].filter(([d, , dec]) => Math.abs(d) >= (dec ? 0.05 : 0.5));
    if (!difs.length) { linea('Tus números no cambian', '#8a8098'); return; }
    for (const [d, txt, dec] of difs) linea(`${d > 0 ? '+' : '-'}${dec ? decimal(Math.abs(d)) : Math.round(Math.abs(d))} ${txt}`, d > 0 ? COLOR_MEJOR : COLOR_PEOR);
  },

  // ---------------------------------------------------------------- el inventario
  elegidoInv() {
    const s = this.selInv, J = Juego.J;
    if (!s) return null;
    return (s.de === 'bolsa' ? J.bolsa[s.i] : J.equipo[s.h]) || null;
  },
  dibujarBolsa(ctx) {
    const J = Juego.J, W = this.W, H = this.H, z = this.zonas;
    if (!this.elegidoInv()) this.selInv = null;
    ctx.fillStyle = 'rgba(6,4,10,0.6)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 8, 600), ph = Math.min(H - 8, 232), px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Inventario', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    this.monedero(ctx, px + pw - 32, py + 7);
    // arriba: ponerse lo mejor de la bolsa y los conjuntos guardados
    z.loMejor = this.boton(ctx, px + 76, py + 4, 104, 'Ponerse lo mejor', 'oro', 13);
    z.conjuntos = this.boton(ctx, px + 184, py + 4, 62, 'Conjuntos', this.verConjuntos ? 'si' : 'neutro', 13);
    // la bolsa, a la derecha: 8 × 6
    const bw = 8 * 30 - 2, bx = px + pw - bw - 8, gy = py + 34, sel = this.selInv;
    const lleno = J.bolsa.length >= BOLSA_MAX;
    Fuente.dibujar(ctx, `Bolsa ${J.bolsa.length}/${BOLSA_MAX}`, bx, py + 22, lleno ? '#ff7a7a' : '#b8a8c8');
    z.ordenar = J.bolsa.length > 1 ? this.boton(ctx, bx + bw - 62, py + 19, 62, 'Ordenar', 'neutro', 12) : null;
    z.huecos = this.rejilla(ctx, J.bolsa, BOLSA_MAX, bx, gy, 30, sel && sel.de === 'bolsa' ? sel.i : -1);
    // a la izquierda, el personaje con lo que lleva puesto y la ficha de lo elegido (en pantallas estrechas, una u otra)
    const L = bx - 8 - (px + 8), ancho = L >= 110 + 6 + 160, it = this.elegidoInv();
    z.equipo = {}; z.botones = []; z.ficha = null; z.volver = null; z.filasConjunto = []; z.panelConjuntos = null;
    const fx = ancho ? px + 8 + 116 : px + 8, fw = ancho ? L - 116 : L, fy = py + 19, fh = gy + 178 - fy;
    if (this.verConjuntos) this.dibujarConjuntos(ctx, px + 8, fy, L, fh);
    else {
      if (ancho || !it) this.dibujarMuneco(ctx, px + 8, gy);
      if (it) this.fichaInventario(ctx, it, fx, fy, fw, fh, !ancho);
      else if (ancho) this.fichaVacia(ctx, fx, fy, fw, fh);
    }
    // abajo, los números del personaje (o el último aviso)
    const ny = py + ph - 12;
    if (this.nota) this.dibujarNota(ctx, px + 8, ny, pw - 16);
    else {
      const s = J.s, red = BAL.reduccion(s.defensa, J.nivel);
      const partes = [['Vida', Math.round(s.vidaMax)], ['Luz', Math.round(s.luzMax)], ['Daño/s', decimal(s.dps)], ['Defensa', `${Math.round(s.defensa)} (${Math.round(red * 100)} %)`]];
      let x = px + 8;
      for (const [k, v] of partes) {
        const w = Fuente.ancho(k + ' ' + v) + 12;
        if (x + w > px + pw - 4) break;
        x += Fuente.dibujar(ctx, k, x, ny, '#8a8098') + 5;
        x += Fuente.dibujar(ctx, String(v), x, ny, '#f2ece0') + 10;
      }
    }
  },
  // Los tres conjuntos guardados: el arma y las habilidades de cada uno, para ponérselo o guardar ahí lo que llevas.
  dibujarConjuntos(ctx, x, y, w, h) {
    const J = Juego.J, z = this.zonas, SP = Juego.SP;
    caja(ctx, x, y, w, h, 'rgba(26,20,36,0.98)', '#8a6a32');
    z.panelConjuntos = { x, y, w, h };
    Fuente.dibujar(ctx, 'Conjuntos guardados', x + 6, y + 5, '#ffd75e');
    Fuente.envolver('Guardan lo que llevas puesto y las habilidades de la barra.', w - 12).slice(0, 2)
      .forEach((l, i) => Fuente.dibujar(ctx, l, x + 6, y + 16 + i * 10, '#8a8098'));
    const fh = 44, y0 = y + h - 3 * (fh + 3) - 2;
    for (let i = 0; i < 3; i++) {
      const c = J.conjuntos[i], fy = y0 + i * (fh + 3), bw = 56, bx = x + w - bw - 8;
      caja(ctx, x + 4, fy, w - 8, fh, 'rgba(18,13,26,0.95)', '#3a3048');
      Fuente.dibujar(ctx, 'Conjunto ' + (i + 1), x + 9, fy + 4, '#c8a050');
      if (!c) Fuente.dibujar(ctx, 'Vacío', x + 9, fy + 18, '#5a5068');
      else {
        const arma = this.objetoPorId(c.equipo.arma);
        if (arma) ctx.drawImage(Juego.iconoObjeto(arma), x + 8, fy + 15);
        c.barra.forEach((id, k) => {
          const hx = x + 36 + k * 17;
          if (hx + 16 > bx - 4) return;
          if (id && HABILIDADES[id]) ctx.drawImage(SP.habilidades[HABILIDADES[id].icono], hx, fy + 20);
          else { ctx.fillStyle = '#2a2238'; ctx.fillRect(hx + 2, fy + 22, 12, 12); }
        });
      }
      const p = this.boton(ctx, bx, fy + 4, bw, 'Ponerse', c ? 'si' : 'apagado', 15);
      const seguro = this.confirmar > Juego.tiempoReal() && this.guardandoConjunto === i;
      const g = this.boton(ctx, bx, fy + 24, bw, seguro ? '¿Seguro?' : 'Guardar', 'oro', 15);
      z.filasConjunto.push(Object.assign(p, { i, accion: 'poner' }), Object.assign(g, { i, accion: 'guardar' }));
    }
  },
  objetoPorId(id) {
    const J = Juego.J;
    if (id === undefined) return null;
    return HUECOS.map(h => J.equipo[h]).find(it => it && it.id === id) || J.bolsa.find(it => it.id === id) || null;
  },
  dibujarMuneco(ctx, x0, y0) {
    const J = Juego.J, z = this.zonas, sel = this.selInv, SP = Juego.SP, t = Juego.tiempoReal();
    // el personaje, de frente y respirando, sobre un charco de luz
    const fig = SP.frente.quieto[Math.floor(t * 1.5) % 2].n;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    ctx.drawImage(brillo(30, '#ffc870'), x0 + 55 - 30, y0 + 22);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(sombra(14), x0 + 55 - 15, y0 + 74);
    ctx.drawImage(fig, x0 + 55 - fig.width, y0 + 12, fig.width * 2, fig.height * 2);
    for (const [h, [c, f]] of Object.entries(MUNECO)) {
      const x = x0 + (c === 0 ? 0 : c === 1 ? 41 : 82), y = y0 + f * 30, it = J.equipo[h];
      const bloqueada = h === 'mano' && Juego.dosManos(J.equipo.arma);
      this.hueco(ctx, x, y, it, sel && sel.de === 'equipo' && sel.h === h);
      if (!it) {
        ctx.globalAlpha = bloqueada ? 0.3 : 1;
        ctx.drawImage(this.iconoVacio(h), x + 2, y + 2);
        ctx.globalAlpha = 1;
        // con un arma a dos manos, la otra mano está ocupada: se ve el arma, apagada
        if (bloqueada) { ctx.globalAlpha = 0.35; ctx.drawImage(Juego.iconoObjeto(J.equipo.arma), x + 2, y + 2); ctx.globalAlpha = 1; }
      }
      z.equipo[h] = { x, y, w: 28, h: 28 };
    }
  },
  // Sin nada elegido: cómo se usa y los números que no caben abajo.
  fichaVacia(ctx, x, y, w, h) {
    const J = Juego.J, s = J.s;
    caja(ctx, x, y, w, h, 'rgba(26,20,36,0.95)', '#3a3048');
    let cy = y + 6;
    for (const l of Fuente.envolver(this.tactil ? 'Toca un objeto para ver qué tal es y ponértelo.' : 'Haz clic en un objeto para ver qué tal es y ponértelo.', w - 12)) {
      Fuente.dibujar(ctx, l, x + 6, cy, '#8a8098'); cy += 10;
    }
    cy += 4;
    const datos = [['Golpes por seg.', decimal(s.velAtq, 2)], ['Crítico', decimal(s.crit * 100, 0) + ' %'],
      ['Daño crítico', '×' + decimal(s.critMult, 2)], ['Al andar', '+' + decimal((s.velMov / 5.2 - 1) * 100, 0) + ' %']];
    if (s.dual) datos.unshift(['Dos armas', '+15 % golpes']);
    if (s.robo) datos.push(['Robo de vida', decimal(s.robo * 100, 0) + ' %']);
    if (s.regen) datos.push(['Vida por seg.', '+' + decimal(s.regen, 1)]);
    if (s.luzDano > 1) datos.push(['Daño de Luz', '+' + decimal((s.luzDano - 1) * 100, 0) + ' %']);
    if (s.doblones) datos.push(['Doblones', '+' + decimal(s.doblones * 100, 0) + ' %']);
    datos.push(['Contra la Bruma', '+' + decimal((s.bruma - 1) * 100, 0) + ' %']);
    for (const [k, v] of datos) {
      if (cy > y + h - 12) break;
      Fuente.dibujar(ctx, k, x + 6, cy, '#b8a8c8');
      Fuente.dibujar(ctx, v, x + w - 6, cy, '#f2ece0', null, 1, 'd');
      cy += 10;
    }
  },
  // La ficha de lo elegido con sus botones: ponérselo (o en la otra mano), quitárselo o tirarlo.
  fichaInventario(ctx, it, x, y, w, h, estrecha) {
    const J = Juego.J, z = this.zonas, sel = this.selInv, puesto = sel.de === 'equipo';
    this.ficha(ctx, it, x, y, w, h, { comparar: true, puesto, reservar: 24, titulo: puesto ? 'Llevas puesto' : null, margen: estrecha ? 18 : 0 });
    z.ficha = { x, y, w, h };
    if (estrecha) {
      // en pantallas estrechas la ficha tapa al personaje: una flecha para volver
      z.volver = { x: x + w - 26, y, w: 26, h: 18 };
      caja(ctx, x + w - 20, y + 4, 14, 12, '#2a2238', '#6a5a80');
      Fuente.dibujar(ctx, '<', x + w - 13, y + 7, '#e0d8ec', null, 1, 'c');
    }
    const by = y + h - 22, botones = [];
    if (puesto) {
      if (sel.h !== 'arma') botones.push(['quitar', 'Quitar', 'neutro']);
    } else {
      const puede = it.nivel <= J.nivel && !Juego.noSePuede(it, Juego.huecoPara(it));
      botones.push(['equipar', 'Ponerse', puede ? 'si' : 'apagado']);
      // un arma de una mano también puede ir en la izquierda (para llevar dos)
      if (Juego.esArma(it) && !Juego.dosManos(it) && !Juego.dosManos(J.equipo.arma)) botones.push(['otraMano', 'Izquierda', it.nivel <= J.nivel ? 'si' : 'apagado']);
      const seguro = this.confirmar > Juego.tiempoReal();
      botones.push(['tirar', seguro ? '¿Seguro?' : 'Tirar', 'no']);
    }
    if (!botones.length) return;
    const gap = 4, anchos = botones.map(([, txt]) => Fuente.ancho(txt) + 8);
    const extra = Math.max(0, Math.floor((w - 12 - gap * (botones.length - 1) - anchos.reduce((a, b) => a + b, 0)) / botones.length));
    let bx = x + 6;
    botones.forEach(([id, txt, tipo], i) => {
      const r = this.boton(ctx, bx, by, anchos[i] + extra, txt, tipo);
      r.id = id;
      z.botones.push(r);
      bx += anchos[i] + extra + gap;
    });
  },
  tocarBolsa(x, y) {
    const J = Juego.J, z = this.zonas, it = this.elegidoInv(), sel = this.selInv;
    if (dentro(x, y, z.cerrar)) { this.cerrar(); return; }
    if (dentro(x, y, z.ordenar)) { Juego.ordenar(J.bolsa); this.selInv = null; return; }
    if (dentro(x, y, z.loMejor)) {
      const n = Juego.ponerseLoMejor();
      this.selInv = null; this.verConjuntos = false;
      if (n) this.avisar(n === 1 ? 'Te pones una cosa mejor de la bolsa' : `Te pones ${n} cosas mejores de la bolsa`, COLOR_MEJOR);
      else { Sonido.sonar('vacio'); this.avisar('Ya llevas puesto lo mejor que tienes', '#b8a8c8'); }
      return;
    }
    if (dentro(x, y, z.conjuntos)) { this.verConjuntos = !this.verConjuntos; this.selInv = null; this.confirmar = 0; Sonido.sonar('boton'); return; }
    if (this.verConjuntos) {
      const r = (z.filasConjunto || []).find(q => dentro(x, y, q));
      if (r && r.accion === 'poner') {
        if (!J.conjuntos[r.i]) { Sonido.sonar('vacio'); return; }
        const no = Juego.ponerConjunto(r.i);
        if (no) this.avisar(no, '#ff7a7a');
        else { this.avisar('Te pones el conjunto ' + (r.i + 1), '#ffd75e'); this.verConjuntos = false; }
        return;
      }
      if (r && r.accion === 'guardar') {
        // encima de uno guardado, pide un segundo toque
        if (J.conjuntos[r.i] && !(this.confirmar > Juego.tiempoReal() && this.guardandoConjunto === r.i)) {
          this.confirmar = Juego.tiempoReal() + 3; this.guardandoConjunto = r.i; Sonido.sonar('boton');
          return;
        }
        Juego.guardarConjunto(r.i);
        this.confirmar = 0;
        this.avisar('Guardado en el conjunto ' + (r.i + 1) + ': tu equipo y tus habilidades', '#ffd75e');
        return;
      }
      if (dentro(x, y, z.panelConjuntos)) return;
    }
    const b = (z.botones || []).find(r => dentro(x, y, r));
    if (b && it) { this.accionInventario(b.id, it, sel); return; }
    if (dentro(x, y, z.volver)) { this.selInv = null; Sonido.sonar('boton'); return; }
    const i = (z.huecos || []).findIndex(r => dentro(x, y, r));
    if (i >= 0) {
      this.confirmar = 0;
      if (J.bolsa[i]) this.verConjuntos = false;
      this.selInv = J.bolsa[i] && !(sel && sel.de === 'bolsa' && sel.i === i) ? { de: 'bolsa', i } : null;
      Sonido.sonar('boton');
      return;
    }
    const h = Object.keys(z.equipo || {}).find(k => dentro(x, y, z.equipo[k]));
    if (h) {
      this.confirmar = 0;
      // con algo de la bolsa elegido, tocar el hueco donde puede ir lo pone ahí (un anillo en el segundo dedo,
      // un arma de una mano en la izquierda...)
      if (it && sel.de === 'bolsa' && this.cabeEn(it, h)) { this.accionInventario(h === 'mano' && Juego.esArma(it) ? 'otraMano' : 'equipar', it, sel, h); return; }
      this.selInv = J.equipo[h] && !(sel && sel.de === 'equipo' && sel.h === h) ? { de: 'equipo', h } : null;
      Sonido.sonar('boton');
      return;
    }
    if (!dentro(x, y, z.ficha)) this.selInv = null;
  },
  // ¿Puede ir ese objeto en ese hueco?
  cabeEn(it, h) {
    const clase = Juego.clase(it);
    if (clase === 'arma') return h === 'arma' || (h === 'mano' && !Juego.dosManos(it));
    if (clase === 'anillo') return h === 'anillo1' || h === 'anillo2';
    return Juego.huecoPara(it) === h;
  },
  accionInventario(id, it, sel, hueco) {
    const J = Juego.J;
    if (id === 'equipar' || id === 'otraMano') {
      if (it.nivel > J.nivel) { Sonido.sonar('vacio'); this.avisar('Necesitas nivel ' + it.nivel, '#ff7a7a'); return; }
      const no = Juego.equipar(it, hueco || (id === 'otraMano' ? 'mano' : Juego.huecoPara(it)));
      if (no) { this.avisar(no, '#ff7a7a'); return; }
      this.selInv = null; this.confirmar = 0;
      this.avisar('Te pones: ' + it.nombre, RAREZAS[it.rareza].color);
    } else if (id === 'quitar') {
      const no = Juego.quitar(sel.h);
      if (no) { this.avisar(no, '#ff7a7a'); return; }
      this.selInv = null;
    } else if (id === 'tirar') {
      // lo bueno (raro o mejor) pide un segundo toque
      if (RAREZAS[it.rareza].orden >= 2 && !(this.confirmar > Juego.tiempoReal())) {
        this.confirmar = Juego.tiempoReal() + 3;
        Sonido.sonar('boton');
        this.avisar(it.leg ? 'Es legendario: quizá no vuelvas a encontrarlo' : 'Toca otra vez para tirarlo', RAREZAS[it.rareza].color);
        return;
      }
      Juego.tirar(it);
      this.selInv = null; this.confirmar = 0;
      Sonido.sonar('boton');
      this.avisar('Lo dejas en el suelo: ' + it.nombre, '#b8a8c8');
    }
  },
  // E o Intro en el inventario: ponerse lo elegido de la bolsa.
  teclaBolsa(k) {
    const it = this.elegidoInv();
    if ((k === 'e' || k === 'enter') && it && this.selInv.de === 'bolsa') { this.accionInventario('equipar', it, this.selInv); return true; }
    return false;
  },
});
