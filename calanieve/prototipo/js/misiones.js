'use strict';
/* Varias misiones a la vez (capítulo 11): la de la historia y los encargos de la taberna. Anselmo da los encargos
   (como mucho dos a la vez) y los paga cuando vuelves a la taberna; en la lista de misiones se elige cuál sigue la
   flecha. Se suma al juego (Juego) y a la interfaz (UI). */

const ENCARGOS_MAX = 2;
// Los encargos de Anselmo. desde: la misión de la historia a partir de la cual los ofrece. premio: cuánto pagan
// comparados con un encargo normal de tu nivel.
const ENCARGOS = {
  cangrejos: { texto: 'Caza cangrejos de bruma', meta: 12, tipo: 'matar', dato: 'cangrejo', mapa: 'costa', desde: 'cangrejos', premio: 1,
    pide: 'Los de la cala no pueden faenar: hay cangrejos de bruma hasta en las redes. Caza doce y te lo pago bien.' },
  ahogados: { texto: 'Devuelve al mar a los ahogados', meta: 6, tipo: 'matar', dato: 'ahogado', mapa: 'costa', desde: 'cangrejos', premio: 1.3,
    pide: 'Los ahogados de las pozas asustan a las mariscadoras. Manda seis de vuelta al fondo y volverán a la orilla.' },
  contrabandistas: { texto: 'Libera a los contrabandistas', meta: 5, tipo: 'matar', dato: 'contrabandista', mapa: 'costa', desde: 'cangrejos', premio: 1.3,
    pide: 'Los contrabandistas de la cala vieja eran unos sinvergüenzas, pero no malos. Quítales la Bruma de encima a cinco.' },
  elites: { texto: 'Derrota enemigos élite', meta: 2, tipo: 'elite', mapa: 'costa', desde: 'balizas', premio: 1.8,
    pide: 'Hay bichos de bruma con nombre propio, más grandes y más malos. Tumba dos y te invito a chocolate con churros.' },
  cuevas: { texto: 'Limpia las cuevas marinas', meta: 15, tipo: 'matarEn', dato: 'cuevas', mapa: 'cuevas', desde: 'capitan', premio: 1.6,
    pide: 'En las cuevas marinas hay tanto bicho que ya nadie baja a por percebes. Quince menos y lo apunto en la pizarra.' },
  cofres: { texto: 'Abre cofres en las cuevas', meta: 2, tipo: 'cofre', mapa: 'cuevas', desde: 'capitan', premio: 1.2,
    pide: 'Los contrabandistas escondían cofres en las cuevas. Abre dos: lo de dentro es para ti, yo solo quiero saberlo.' },
};
const ORDEN_ENCARGOS = Object.keys(ENCARGOS);

Object.assign(Juego, {
  encargos: [], seguir: 'historia', encargosHechos: 0,

  // Anselmo da encargos desde que has salido a la Costa.
  tabernaAbierta() { return this.mision >= MISIONES.findIndex(m => m.id === 'cangrejos'); },
  // Los encargos que Anselmo puede ofrecer ahora (los que ya llevas, no).
  encargosLibres() {
    return ORDEN_ENCARGOS.filter(id => this.mision >= MISIONES.findIndex(m => m.id === ENCARGOS[id].desde) && !this.encargos.some(e => e.id === id));
  },
  // El siguiente que ofrecer: va rotando, para que no sea siempre el mismo.
  siguienteEncargo(despuesDe) {
    const libres = this.encargosLibres();
    if (!libres.length) return null;
    const k = despuesDe ? libres.indexOf(despuesDe) + 1 : this.encargosHechos;
    return libres[((k % libres.length) + libres.length) % libres.length];
  },
  premioEncargo(id) {
    const E = ENCARGOS[id], n = this.J.nivel;
    return { doblones: Math.round((25 + 9 * n) * E.premio), xp: Math.round(BAL.xpEnemigo(n) * 12 * E.premio) };
  },
  aceptarEncargo(id) {
    if (!ENCARGOS[id] || this.encargos.length >= ENCARGOS_MAX || this.encargos.some(e => e.id === id)) return false;
    this.encargos.push({ id, progreso: 0, hecho: false });
    // sin misión de la historia por ahora, la flecha pasa al encargo
    if (!MISIONES[this.mision]) this.seguir = id;
    Sonido.sonar('mision');
    this.guardar();
    return true;
  },
  dejarEncargo(id) {
    this.encargos = this.encargos.filter(e => e.id !== id);
    if (this.seguir === id) this.seguir = 'historia';
    this.guardar();
  },
  // Cuenta para los encargos lo que pasa en el juego (los mismos avisos que la misión de la historia).
  progresoEncargo(tipo, dato) {
    for (const e of this.encargos) {
      const E = ENCARGOS[e.id];
      if (e.hecho || E.tipo !== tipo || (E.dato && E.dato !== dato)) continue;
      e.progreso++;
      if (e.progreso < E.meta) continue;
      e.hecho = true;
      Sonido.sonar('mision');
      this.aviso('Encargo cumplido: ' + E.texto, '#ffd75e', 3.5);
      this.aviso('Anselmo te lo paga en la taberna', '#f2ece0', 3.5, 0.6);
      this.guardar();
    }
  },
  // Paga los encargos cumplidos. Devuelve { n, doblones, xp } o null si no había ninguno.
  cobrarEncargos() {
    const hechos = this.encargos.filter(e => e.hecho);
    if (!hechos.length) return null;
    let doblones = 0, xp = 0;
    for (const e of hechos) { const p = this.premioEncargo(e.id); doblones += p.doblones; xp += p.xp; }
    this.encargos = this.encargos.filter(e => !e.hecho);
    if (!this.encargos.some(e => e.id === this.seguir)) this.seguir = 'historia';
    this.encargosHechos += hechos.length;
    this.J.doblones += doblones;
    Sonido.sonar('monedas');
    this.ganarXP(xp);
    Logros.contar('encargos', hechos.length);
    this.guardar();
    return { n: hechos.length, doblones, xp };
  },
  // La misión que sigue la flecha: la de la historia o un encargo.
  misionSeguida() {
    const e = this.seguir !== 'historia' && this.encargos.find(x => x.id === this.seguir);
    return e || null;
  },
  // Adónde apunta la flecha con un encargo: a la taberna para cobrarlo, al mapa donde se hace o, ya en él, al
  // enemigo (o al nido, o al cofre) más cercano que cuenta.
  objetivoEncargo(e) {
    const E = ENCARGOS[e.id], J = this.J;
    if (e.hecho) return Mundo.npcs.find(n => n.id === 'tabernero') || this.haciaMapa('calanieve');
    if (Mundo.id !== E.mapa) return this.haciaMapa(E.mapa);
    let mejor = null, md = Infinity;
    if (E.tipo === 'cofre') {
      for (const c of Mundo.cofres || []) if (!c.abierto && this.dist(J, c) < md) { md = this.dist(J, c); mejor = c; }
      return mejor;
    }
    for (const en of this.enemigos) {
      if (en.vida <= 0 || en.estado === 'muriendo' || en.tipo === 'capitan' || en.invocado) continue;
      if (E.tipo === 'matar' && en.tipo !== E.dato) continue;
      if (E.tipo === 'elite' && !en.elite) continue;
      const d = this.dist(J, en);
      if (d < md) { md = d; mejor = en; }
    }
    // los que siguen escondidos: se señala su nido
    return mejor && mejor.estado === 'enterrado' ? mejor.nido : mejor;
  },
});

Object.assign(UI, {
  // ---------------------------------------------------------------- la lista de misiones
  filasDiario() {
    const m = MISIONES[Juego.mision], filas = [{
      id: 'historia', titulo: 'La historia', texto: m ? m.texto : 'Hecho por ahora. Pronto: la guarida de la Bestia',
      prog: m && m.meta > 1 ? `${Juego.progreso}/${m.meta}` : '', hecho: false,
    }];
    for (const e of Juego.encargos) {
      const E = ENCARGOS[e.id];
      filas.push({ id: e.id, titulo: 'Encargo de la taberna', texto: e.hecho ? E.texto + ': cumplido' : E.texto, prog: e.hecho ? '' : `${e.progreso}/${E.meta}`, hecho: e.hecho });
    }
    return filas;
  },
  dibujarDiario(ctx) {
    const W = this.W, H = this.H, z = this.zonas, filas = this.filasDiario(), seguida = Juego.misionSeguida() ? Juego.seguir : 'historia';
    ctx.fillStyle = 'rgba(6,4,10,0.65)';
    ctx.fillRect(0, 0, W, H);
    const pw = Math.min(W - 12, 430), fh = 36, ph = 26 + Math.max(1, filas.length) * (fh + 4) + 30, px = Math.round((W - pw) / 2), py = Math.round((H - ph) / 2);
    caja(ctx, px, py, pw, ph, 'rgba(18,13,26,0.97)', '#8a6a32');
    Fuente.dibujar(ctx, 'Misiones', px + 8, py + 7, '#ffd75e', '#100c14');
    this.cerrarX(ctx, px, py, pw);
    z.filas = []; z.dejar = [];
    filas.forEach((f, i) => {
      const x = px + 8, y = py + 22 + i * (fh + 4), w = pw - 16, sigue = f.id === seguida;
      caja(ctx, x, y, w, fh, sigue ? 'rgba(58,46,20,0.95)' : 'rgba(26,20,36,0.95)', sigue ? '#ffd75e' : '#3a3048');
      Fuente.dibujar(ctx, f.titulo, x + 6, y + 5, f.id === 'historia' ? '#c8a050' : '#7ad0c0');
      const bw = 62, tw = w - 12 - bw - 8 - (f.prog ? Fuente.ancho(f.prog) + 8 : 0);
      const lineas = Fuente.envolver(f.texto, tw).slice(0, 2);
      lineas.forEach((l, k) => Fuente.dibujar(ctx, l, x + 6, y + 16 + k * 10 - (lineas.length > 1 ? 0 : -4), f.hecho ? '#ffd75e' : '#f2ece0'));
      if (f.prog) Fuente.dibujar(ctx, f.prog, x + w - bw - 14, y + 20, '#b8a8c8', null, 1, 'd');
      // seguir esta (o «la sigues»), y dejar los encargos
      this.boton(ctx, x + w - bw - 6, y + 4, bw, sigue ? 'La sigues' : 'Seguir', sigue ? 'oro' : 'neutro', 14);
      z.filas.push({ id: f.id, x, y, w: w - bw - 10, h: fh });
      z.filas.push({ id: f.id, x: x + w - bw - 8, y: y + 2, w: bw + 4, h: 18 });
      if (f.id !== 'historia') {
        const seguro = this.confirmar > Juego.tiempoReal() && this.dejando === f.id;
        z.dejar.push(Object.assign(this.boton(ctx, x + w - bw - 6, y + 20, bw, seguro ? '¿Seguro?' : 'Dejar', 'no', 12), { id: f.id }));
      }
    });
    // al pie: dónde se consiguen más
    let pie = '';
    if (!Juego.tabernaAbierta()) pie = 'Cuando salgas a la Costa, Anselmo te dará encargos en la taberna.';
    else if (Juego.encargos.length < ENCARGOS_MAX && Juego.encargosLibres().length) pie = 'Anselmo tiene más encargos en la taberna de Calanieve.';
    else if (Juego.encargos.length) pie = this.tactil ? 'Toca una misión para que la flecha la siga.' : 'Haz clic en una misión para que la flecha la siga.';
    if (!Opciones.v.flecha) pie = 'La flecha está quitada: la puedes poner en las opciones.';
    Fuente.envolver(pie, pw - 16).slice(0, 2).forEach((l, i) => Fuente.dibujar(ctx, l, px + 8, py + ph - 22 + i * 10, '#8a8098'));
  },
  tocarDiario(x, y) {
    const z = this.zonas;
    if (dentro(x, y, z.cerrar)) { this.atras(); return; }
    const d = (z.dejar || []).find(r => dentro(x, y, r));
    if (d) {
      if (this.confirmar > Juego.tiempoReal() && this.dejando === d.id) {
        Juego.dejarEncargo(d.id);
        this.confirmar = 0; this.dejando = null;
        Sonido.sonar('boton');
      } else { this.confirmar = Juego.tiempoReal() + 3; this.dejando = d.id; Sonido.sonar('boton'); }
      return;
    }
    const f = (z.filas || []).find(r => dentro(x, y, r));
    if (!f) return;
    Juego.seguir = f.id;
    Juego.guardar();
    Sonido.sonar('boton');
  },
});
