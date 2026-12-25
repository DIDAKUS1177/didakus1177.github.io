// La piquera durante la colada: la perforadora que atraviesa la arcilla, los chorros que salen, el
// canal basculante que reparte el arrabio en las dos cucharas y la taponadora que vuelve a cerrar.
// La escena le dice cuándo y aquí se mueven las piezas.
import * as THREE from 'three';
import { HASTA_CUCHARA } from '../../espacio3d/basculante';
import { BASE, escalon, type armarPlanta } from '../../espacio3d/plantaHorno';
import type { Ruido } from './escena';
import { desgaste, DURA_COLADA, SOPLA, TAPAR } from './tiempos';

/** `muestra` es la colada sin fin de la portada. */
type Paso = 'muestra' | 'cerrada' | 'perfora' | 'corre' | 'tapa' | 'tapada';

/** Nivel del crisol cuando ya no sale más: siempre queda un fondo de arrabio. */
export const FONDO = 0.08;
// segundos que tarda la perforadora en llegar y en atravesar la arcilla
const ENTRA = 1.3;
const PERFORA = 2.7;
// y la taponadora en llegar, en apretarse contra la piquera, en meter la arcilla y en sostenerla
const LLEGA = 1.2;
const APRIETA = 0.25;
const EMPUJA = 1.6;
const SOSTIENE = 0.8;
const HELADO = 2.4;                 // de un crisol helado apenas gotea este rato
/** Segundos que tarda cada líquido en recorrer cada tramo; el arrabio termina en el basculante. */
const TRAMO = { arrabio: [0.35, 0.9, 0.15], escoria: [0.35, 0.75, 0.3] };
const LARGO_CANAL = 1.4;
const BRILLO = [0.8, 0.7, 0.7, 0.6, 0.45];

const entre = THREE.MathUtils.clamp;
/** Qué parte de lo que hay en el crisol ha salido a los `t` segundos. */
const vaciado = (t: number) => THREE.MathUtils.smoothstep(t / DURA_COLADA, 0.03, 1);

export function crearColada(planta: ReturnType<typeof armarPlanta>, sonar: (r: Ruido, fuerza?: number) => void) {
  const { corre, brillos, maquinas, basculante } = planta;
  let paso: Paso = 'muestra';
  let t = 0;                        // segundos en este paso
  let corriendo = -1;               // segundos desde que se rompió la arcilla
  let fin = Infinity;               // en qué segundo dejó de salir
  let desde = 1;                    // nivel del crisol al abrir
  let gas = 0;
  let dano = 0;                     // cuánto se ha comido el gas a la piquera
  let avance = 0;
  let cual = 0;                     // la cuchara que se está llenando
  const FUERZA = [0, 0, 0, 0, 0];

  /** Hace visible un tramo de los canales: de `a` a `b`, en segundos de recorrido. */
  const correr = (cual: 'arrabio' | 'escoria', cola: number, punta: number) => {
    let inicio = 0;
    corre[cual].forEach((m, i) => {
      const n = m.geometry.index!.count;
      const dura = TRAMO[cual][i];
      const a = entre((cola - inicio) / dura, 0, 1);
      const b = entre((punta - inicio) / dura, 0, 1);
      inicio += dura;
      m.visible = b > a;
      const x = Math.floor((n * a) / 6) * 6;
      m.geometry.setDrawRange(x, Math.max(0, Math.ceil((n * b) / 6) * 6 - x));
    });
  };
  const ir = (p: Paso) => { paso = p; t = 0; };
  /** Antes de cada colada: nada ha salido y las cucharas esperan vacías. */
  const deNuevo = (p: Paso) => { ir(p); corriendo = -1; fin = Infinity; dano = 0; cual = 0; basculante.vaciar(); };
  /** Qué parte de la colada salió con el crisol en ese nivel: completa cuando ya toca tapar. */
  const salido = (nivel: number) => entre((desde - nivel) / Math.max(0.02, desde - TAPAR), 0, 1);
  const nivelA = (seg: number) => THREE.MathUtils.lerp(desde, FONDO, vaciado(seg));

  /** Un paso de tiempo; devuelve el nivel en que queda el crisol. `quema` son las chispas de la tobera rota. */
  const avanzar = (dt: number, tiempo: number, nivel: number, helado: boolean, quema = 0) => {
    const antes = t;
    t += dt;
    if (corriendo >= 0) corriendo += dt;
    const cruza = (x: number) => antes < x && t >= x;
    const muestra = paso === 'muestra';

    // --- las máquinas
    let puesta = 0, vibra = 0, calor = 0;
    if (paso === 'perfora') {
      puesta = Math.min(1, t / ENTRA);
      if (cruza(ENTRA)) sonar('perfora');
      avance = entre((t - ENTRA) / PERFORA, 0, 1);
      vibra = avance > 0 ? 1 : 0;
      calor = 1.8 * escalon(0.72, 1, avance);
      if (avance >= 1) { ir('corre'); corriendo = 0; fin = Infinity; desde = nivel; sonar('colada'); }
    } else if (corriendo >= 0 && corriendo < 2.2) {
      // apenas rompe, la barra se devuelve y el brazo sale del camino del metal
      avance = 1 - escalon(0, 0.4, corriendo);
      puesta = 1 - entre((corriendo - 0.3) / 1.3, 0, 1);
      calor = 1.8 * (1 - escalon(0.3, 2, corriendo));
    } else avance = 0;
    maquinas.perforadora(puesta, avance, vibra, calor);
    maquinas.polvo(vibra * (0.4 + 0.6 * avance), tiempo);

    const cierra = LLEGA + APRIETA;
    let fuga = 0;
    if (paso === 'tapa') {
      // en una piquera gastada la taponadora no sella: la arcilla se sale y hay que empujar más
      const empuja = EMPUJA * (1 + 0.9 * dano);
      const empuje = entre((t - cierra) / empuja, 0, 1);
      maquinas.taponadora(Math.min(1, t / LLEGA), entre((t - LLEGA) / APRIETA, 0, 1), empuje);
      if (cruza(cierra)) { fin = corriendo; sonar('tapa'); }
      if (t >= cierra) fuga = dano * (1 - escalon(0.1, 0.65, empuje));
      if (t >= cierra + empuja + SOSTIENE) ir('tapada');
    } else maquinas.taponadora(paso === 'tapada' ? 1 : 0, 1, paso === 'tapada' ? 1 : 0);

    // --- el crisol se vacía hasta el fondo, y después lo que sale es gas
    if (corriendo >= 0 && !helado) nivel = nivelA(Math.min(corriendo, fin));
    const sale = muestra || (corriendo >= 0 && corriendo < Math.min(fin, helado ? HELADO : Infinity));
    const soplando = sale && !muestra && !helado ? escalon(DURA_COLADA - 0.6, DURA_COLADA + 1.6, corriendo) : 0.75 * fuga;
    if (gas < 0.05 && soplando >= 0.05) sonar('sopla');
    gas += (soplando - gas) * Math.min(1, dt * 7);
    if (paso === 'corre' && !helado) dano = desgaste(corriendo);                 // cuenta hasta que se manda la taponadora
    maquinas.soplar(gas * (1 + 0.8 * dano), tiempo);
    maquinas.desgastar(dano);
    maquinas.tapon.visible = !muestra && (corriendo < 0 || corriendo >= fin);
    maquinas.hueco.visible = !maquinas.tapon.visible;
    planta.salpicar(dt, dano);

    // --- los chorros: empieza el arrabio, sigue la escoria, y con el crisol vacío solo queda el gas
    const finMetal = Math.min(fin, helado ? HELADO : DURA_COLADA);
    const finEscoria = Math.min(DURA_COLADA * 0.92, fin);
    if (muestra) { correr('arrabio', 0, 9); correr('escoria', 0, 9); }
    else {
      correr('arrabio', Math.max(0, corriendo - finMetal), helado ? Math.min(corriendo, 0.8) : corriendo);
      correr('escoria', Math.max(0, corriendo - finEscoria), helado ? 0 : corriendo - 2.2);
    }
    // el arrabio llena una cuchara y, sin parar la colada, el canal se inclina hacia la otra
    if (muestra) basculante.muestra(dt, tiempo);
    else {
      const reparte = helado || corriendo < 0 ? 0 : salido(nivelA(entre(corriendo - LARGO_CANAL - HASTA_CUCHARA, 0, fin)));
      if (!cual && reparte >= 0.5) { cual = 1; sonar('bascula'); }
      basculante.avanzar(dt, cual ? 1 : -1, !helado && corriendo > LARGO_CANAL && corriendo < finMetal + LARGO_CANAL);
      basculante.llenar(0, 2 * reparte);
      basculante.llenar(1, 2 * reparte - 1);
    }
    const alumbra = basculante.inclina() > 0 ? 1 : 0;
    planta.alumbrar(alumbra);

    const abierta = sale ? 1 : 0;
    const metal = muestra || (sale && corriendo < finMetal) ? 1 : 0;
    const llegaMetal = basculante.cayendo(alumbra) ? 1 : 0;
    const llegaEscoria = muestra || (corriendo > LARGO_CANAL + 2 && corriendo < finEscoria + 0.8 && !helado) ? 1 : 0;
    // el primer golpe de metal salta más, y el gas del final arrastra las últimas gotas
    const golpe = muestra ? 1 : 1.2 + 0.7 * Math.max(0, 1 - corriendo);
    FUERZA[0] = metal * golpe;
    FUERZA[1] = llegaMetal;
    FUERZA[2] = Math.max(abierta * 0.7 * golpe + gas * (1 + 0.9 * dano), vibra * 0.45 * escalon(0.55, 1, avance));
    FUERZA[3] = llegaEscoria * 0.55;
    FUERZA[4] = quema;
    planta.chispear(dt, FUERZA);
    const tiembla = 0.85 + 0.15 * Math.sin(tiempo * 11) * Math.sin(tiempo * 17.3);
    const prende = [Math.min(1.3, abierta + 0.5 * gas), metal, llegaMetal, llegaEscoria, llegaEscoria];
    brillos.forEach((b, i) => { b.material.opacity += (Math.min(1, BRILLO[i] * tiembla * prende[i]) - b.material.opacity) * Math.min(1, dt * 6 + (dt ? 0 : 1)); });
    planta.luzPiquera.intensity = (9 * abierta + 9 * gas * (1 + 0.6 * dano)) * tiembla;
    planta.luzCucharas.intensity += (5 * Math.max(llegaMetal, 0.35 * basculante.cuanto(alumbra)) - planta.luzCucharas.intensity) * Math.min(1, dt * 6 + (dt ? 0 : 1));
    planta.luzCuchara.intensity = 4 * llegaEscoria;
    planta.bocaEscoria.visible = muestra || (corriendo > LARGO_CANAL + 2 && !helado);
    const llenura = muestra ? 1 : entre((Math.min(corriendo, finEscoria) - LARGO_CANAL - 2) / (DURA_COLADA - 4), 0, 1);
    planta.bocaEscoria.position.y = -BASE + 0.5 + 0.4 * llenura;
    return nivel;
  };

  return {
    avanzar,
    paso: () => paso,
    muestra: () => deNuevo('muestra'),
    /** Todo estacionado y la piquera tapada con arcilla. */
    cerrar: () => deNuevo('cerrada'),
    perforar: () => { deNuevo('perfora'); sonar('gira'); },
    tapar: () => { ir('tapa'); sonar('gira'); },
    /** Cuánto ha entrado la barra en la arcilla, de 0 a 1. */
    avance: () => avance,
    /** Cuánto gas sale, de 0 a 1. */
    sopla: () => gas,
    /** Cuánto se ha gastado la piquera por quedarse soplando, de 0 a 1. */
    dano: () => dano,
    corriendo: () => corriendo,
    /** Ya no aguanta más abierta. */
    agotada: () => corriendo > DURA_COLADA + SOPLA,
    salio: salido,
  };
}
