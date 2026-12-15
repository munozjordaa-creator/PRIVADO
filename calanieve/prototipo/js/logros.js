'use strict';
/* Los logros (capítulo 11): retos con su lista en el juego. Valen para todas las partidas de este navegador y se
   guardan aparte. Al conseguir uno sale un cartelito arriba con su nombre. */

const CLAVE_LOGROS = 'calanieve-logros-v1';
// meta: los que se cuentan (cangrejos, caricias...), con su número.
const LOGROS = [
  { id: 'costa', nombre: 'Primeros pasos', texto: 'Sal a la Costa' },
  { id: 'baliza', nombre: 'Hágase la luz', texto: 'Enciende una baliza' },
  { id: 'balizas', nombre: 'Todo encendido', texto: 'Ilumina toda la Costa' },
  { id: 'cangrejos', nombre: 'Cazacangrejos', texto: 'Derrota 50 cangrejos de bruma', meta: 50 },
  { id: 'elite', nombre: 'Con nombre propio', texto: 'Derrota a un enemigo élite' },
  { id: 'raro', nombre: 'Brillo amarillo', texto: 'Consigue un objeto raro' },
  { id: 'legendario', nombre: 'De leyenda', texto: 'Consigue un legendario' },
  { id: 'capitan', nombre: 'Capitán a pique', texto: 'Derrota al Capitán Ahogado' },
  { id: 'sinPociones', nombre: 'A palo seco', texto: 'Vence al Capitán sin pociones' },
  { id: 'nivel10', nombre: 'Diez de diez', texto: 'Llega al nivel 10' },
  { id: 'habilidades', nombre: 'Cuatro ases', texto: 'Lleva cuatro habilidades' },
  { id: 'caricias', nombre: 'Buena chica', texto: 'Acaricia a Chispa 10 veces', meta: 10 },
  { id: 'esquivas', nombre: 'Como una anguila', texto: 'Esquiva 100 veces', meta: 100 },
  { id: 'encargos', nombre: 'Cuenta en la taberna', texto: 'Cumple 3 encargos de Anselmo', meta: 3 },
  { id: 'doblones', nombre: 'Hucha llena', texto: 'Junta 1000 doblones', meta: 1000 },
  { id: 'viajes', nombre: 'Atajos de luz', texto: 'Viaja 5 veces entre balizas', meta: 5 },
  { id: 'bosque', nombre: 'Por el Camino Real', texto: 'Llega al Bosque de Robledo' },
  { id: 'lobos', nombre: 'Aúlla tú', texto: 'Derrota 30 lobos de sombra', meta: 30 },
  { id: 'ochopatas', nombre: 'Ni una pata', texto: 'Vence a Doña Ochopatas' },
  { id: 'robledo', nombre: 'Ábranse las puertas', texto: 'Entra en Robledo' },
  { id: 'contrabandista', nombre: 'Contrabando completo', texto: 'Ponte el Contrabandista completo' },
  { id: 'bestia', nombre: 'Lobo viejo', texto: 'Vence a la Bestia de Robledo' },
];
// La copa: dorada si ya lo tienes, gris si no.
const SPR_COPA = ['y.yyyyyy.y', 'y.yYYYYy.y', '.yyYYYYyy.', '...yYYy...', '....yy....', '....yy....', '...yyyy...', '..kkkkkk..'];

const Logros = {
  v: null, cola: [], sucio: 0, _copas: null,
  cargar() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(CLAVE_LOGROS)); } catch (e) { g = null; }
    this.v = { hechos: {}, cuentas: {} };
    if (g && typeof g === 'object') { Object.assign(this.v.hechos, g.hechos); Object.assign(this.v.cuentas, g.cuentas); }
  },
  guardar() {
    this.sucio = 0;
    try { localStorage.setItem(CLAVE_LOGROS, JSON.stringify(this.v)); } catch (e) { /* sin almacenamiento */ }
  },
  // Mientras la partida es la de la portada (la que pasea por Calanieve) no cuenta nada.
  activos() { if (!this.v) this.cargar(); return Principal.estado === 'juego'; },
  tiene(id) { if (!this.v) this.cargar(); return !!this.v.hechos[id]; },
  lograr(id) {
    if (!this.activos() || this.v.hechos[id]) return;
    const L = LOGROS.find(l => l.id === id);
    if (!L) return;
    this.v.hechos[id] = Date.now();
    this.guardar();
    this.cola.push({ L, t: 0 });
    Sonido.sonar('logro');
    Opciones.vibrar([20, 40, 20]);
  },
  contar(id, n = 1) {
    if (!this.activos() || this.v.hechos[id]) return;
    const L = LOGROS.find(l => l.id === id);
    if (!L) return;
    this.v.cuentas[id] = (this.v.cuentas[id] || 0) + n;
    if (this.v.cuentas[id] >= L.meta) this.lograr(id);
    else this.sucio = Math.max(this.sucio, 1);
  },
  progreso(L) {
    if (L.id === 'doblones') return Juego.J ? Math.min(L.meta, Juego.J.doblones) : 0;
    return Math.min(L.meta, this.v.cuentas[L.id] || 0);
  },
  // Cada poco: lo que no es un suceso sino algo que se tiene (doblones, nivel, habilidades en la barra).
  revisar() {
    const J = Juego.J;
    if (!J || !this.activos()) return;
    if (J.doblones >= 1000) this.lograr('doblones');
    if (J.nivel >= 10) this.lograr('nivel10');
    if (J.barra.filter(Boolean).length >= 4) this.lograr('habilidades');
  },
  actualizar(dt) {
    if (this.sucio > 0 && (this.sucio -= dt) <= 0) this.guardar();
    const c = this.cola[0];
    if (c && (c.t += dt) > 3.6) this.cola.shift();
  },
  copa(hecho) {
    if (!this._copas) {
      this._copas = {
        si: sprite(SPR_COPA, { y: '#e8c050', Y: '#fff0a0', k: '#8a5a32' }),
        no: sprite(SPR_COPA, { y: '#4a4058', Y: '#5a5068', k: '#3a3048' }),
      };
    }
    return this._copas[hecho ? 'si' : 'no'];
  },
};

Object.assign(UI, {
  // El cartelito del logro, arriba en el centro, que baja y se va. Devuelve lo que ocupa (los avisos van debajo).
  dibujarLogro(ctx, y0) {
    const c = Logros.cola[0];
    if (!c) return 0;
    const t = c.t, entra = Math.min(1, t * 4), sale = Math.min(1, (3.6 - t) * 4), k = Math.max(0, Math.min(entra, sale));
    const L = c.L, w = Math.max(Fuente.ancho(L.nombre), Fuente.ancho('¡Logro conseguido!')) + 34, h = 26;
    const x = Math.round(this.W / 2 - w / 2), y = Math.round(y0 - (1 - k) * (h + y0));
    caja(ctx, x, y, w, h, 'rgba(40,30,12,0.95)', '#ffd75e');
    ctx.drawImage(Logros.copa(true), x + 6, y + 7);
    Fuente.dibujar(ctx, '¡Logro conseguido!', x + 24, y + 4, '#c8a050');
    Fuente.dibujar(ctx, L.nombre, x + 24, y + 15, '#fff0a0');
    return Math.round((h + 4) * k);
  },

  // ---------------------------------------------------------------- la lista de logros
  dibujarLogros(ctx) {
    const W = this.W, H = this.H, z = this.zonas, n = LOGROS.filter(L => Logros.tiene(L.id)).length;
    ctx.fillStyle = 'rgba(6,4,10,0.65)';
    ctx.fillRect(0, 0, W, H);
    // cada logro lleva su nombre y, debajo, lo que pide (21 píxeles); en una pantalla baja no caben todos: van en
    // páginas, y un toque pasa a la siguiente
    const caben = Math.max(2, Math.floor((H - 52) / 21)), porPag = caben * 2, paginas = Math.ceil(LOGROS.length / porPag);
    const pag = this.pagina % paginas, lista = paginas > 1 ? LOGROS.slice(pag * porPag, (pag + 1) * porPag) : LOGROS;
    const filas = paginas > 1 ? caben : Math.ceil(LOGROS.length / 2), fh = Math.min(24, Math.floor((H - 52) / filas));
    const pw = Math.min(W - 12, 470), ph = 26 + filas * fh + 8, px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    const w0 = Fuente.dibujar(ctx, 'Logros', px + 8, py + 7, '#ffd75e', '#100c14');
    Fuente.dibujar(ctx, `${n} de ${LOGROS.length} · valen para las tres partidas`, px + 16 + w0, py + 7, '#8a8098');
    this.cerrarX(ctx, px, py, pw);
    z.pagLogros = null;
    if (paginas > 1) {
      Fuente.dibujar(ctx, `${pag + 1}/${paginas} ›`, px + pw - 36, py + 7, '#c8a050', '#100c14', 1, 'd');
      z.pagLogros = { x: px, y: py + 20, w: pw - 34, h: ph - 20 };
    }
    const cw = Math.floor((pw - 20) / 2);
    lista.forEach((L, i) => {
      const x = px + 8 + (i % 2) * (cw + 4), y = py + 22 + Math.floor(i / 2) * fh, hecho = Logros.tiene(L.id);
      ctx.drawImage(Logros.copa(hecho), x, y + 2);
      Fuente.dibujar(ctx, L.nombre, x + 15, y + 2, hecho ? '#ffd75e' : '#c8bcd8');
      if (L.meta && !hecho) {
        // los que se cuentan: una barrita con lo que llevas
        const p = Logros.progreso(L), bw = Math.min(70, cw - 70), tx = Fuente.dibujar(ctx, L.texto, x + 15, y + 12, '#8a8098');
        if (x + 15 + tx + 8 + bw + 30 < x + cw) {
          const bx = x + 15 + tx + 6;
          ctx.fillStyle = '#100c14'; ctx.fillRect(bx, y + 13, bw + 2, 5);
          ctx.fillStyle = '#c8a050'; ctx.fillRect(bx + 1, y + 14, Math.round(bw * p / L.meta), 3);
          Mini.dibujar(ctx, `${p}/${L.meta}`, bx + bw + 5, y + 13, '#b8a8c8');
        }
      } else Fuente.dibujar(ctx, L.texto, x + 15, y + 12, hecho ? '#b8a8c8' : '#8a8098');
    });
  },
  tocarLogros(x, y) {
    if (dentro(x, y, this.zonas.cerrar)) { this.atras(); return; }
    if (this.zonas.pagLogros && dentro(x, y, this.zonas.pagLogros)) { this.pagina++; Sonido.sonar('boton'); }
  },
});
