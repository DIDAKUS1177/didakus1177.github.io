// La piquera durante la colada: la perforadora que atraviesa la arcilla, los chorros que salen y
// la taponadora que la vuelve a cerrar. La escena le dice cuándo y aquí se mueven las piezas.
import * as THREE from 'three';
import { BASE, escalon, type armarPlanta } from '../../espacio3d/plantaHorno';
import type { Ruido } from './escena';
import { DURA_COLADA, SOPLA } from './tiempos';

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
/** Lo que tarda el metal en recorrer el canal. */
const LARGO_CANAL = 1.4;
const HELADO = 2.4;                 // de un crisol helado apenas gotea este rato
const TRAMO = [0.35, 0.75, 0.3];
const BRILLO = [0.8, 0.7, 0.7, 0.6, 0.45];

const entre = THREE.MathUtils.clamp;

export function crearColada(planta: ReturnType<typeof armarPlanta>, sonar: (r: Ruido, fuerza?: number) => void) {
  const { corre, brillos, maquinas } = planta;
  let paso: Paso = 'muestra';
  let t = 0;                        // segundos en este paso
  let corriendo = -1;               // segundos desde que se rompió la arcilla
  let fin = Infinity;               // en qué segundo dejó de salir
  let desde = 1;                    // nivel del crisol al abrir
  let gas = 0;
  let avance = 0;
  const FUERZA = [0, 0, 0, 0];

  /** Hace visible un tramo de los canales: de `a` a `b`, en segundos de recorrido. */
  const correr = (piezas: THREE.Mesh[], cola: number, punta: number) => {
    let inicio = 0;
    piezas.forEach((m, i) => {
      const n = m.geometry.index!.count;
      const a = entre((cola - inicio) / TRAMO[i], 0, 1);
      const b = entre((punta - inicio) / TRAMO[i], 0, 1);
      inicio += TRAMO[i];
      m.visible = b > a;
      const x = Math.floor((n * a) / 6) * 6;
      m.geometry.setDrawRange(x, Math.max(0, Math.ceil((n * b) / 6) * 6 - x));
    });
  };
  const ir = (p: Paso) => { paso = p; t = 0; };

  /** Un paso de tiempo; devuelve el nivel en que queda el crisol. */
  const avanzar = (dt: number, tiempo: number, nivel: number, helado: boolean) => {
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
    if (paso === 'tapa') {
      maquinas.taponadora(Math.min(1, t / LLEGA), entre((t - LLEGA) / APRIETA, 0, 1), entre((t - cierra) / EMPUJA, 0, 1));
      if (cruza(cierra)) { fin = corriendo; sonar('tapa'); }
      if (t >= cierra + EMPUJA + SOSTIENE) ir('tapada');
    } else maquinas.taponadora(paso === 'tapada' ? 1 : 0, 1, paso === 'tapada' ? 1 : 0);
    maquinas.tapon.visible = !muestra && (corriendo < 0 || corriendo >= fin);

    // --- el crisol se vacía hasta el fondo, y después lo que sale es gas
    if (corriendo >= 0 && !helado) {
      const p = Math.min(corriendo, fin) / DURA_COLADA;
      nivel = THREE.MathUtils.lerp(desde, FONDO, THREE.MathUtils.smoothstep(p, 0.03, 1));
    }
    const sale = muestra || (corriendo >= 0 && corriendo < Math.min(fin, helado ? HELADO : Infinity));
    const soplando = sale && !muestra && !helado ? escalon(DURA_COLADA - 0.6, DURA_COLADA + 1.6, corriendo) : 0;
    if (gas < 0.05 && soplando >= 0.05) sonar('sopla');
    gas += (soplando - gas) * Math.min(1, dt * 7);
    maquinas.soplar(gas, tiempo);

    // --- los chorros: empieza el arrabio, sigue la escoria, y con el crisol vacío solo queda el gas
    const finMetal = Math.min(fin, helado ? HELADO : DURA_COLADA);
    const finEscoria = Math.min(DURA_COLADA * 0.92, fin);
    if (muestra) { correr(corre.arrabio, 0, 9); correr(corre.escoria, 0, 9); }
    else {
      correr(corre.arrabio, Math.max(0, corriendo - finMetal), helado ? Math.min(corriendo, 0.8) : corriendo);
      correr(corre.escoria, Math.max(0, corriendo - finEscoria), helado ? 0 : corriendo - 2.2);
    }
    const llega = (tarda: number, hasta: number) => (muestra || (corriendo > tarda && corriendo < hasta + 0.8 && !helado) ? 1 : 0);
    const abierta = sale ? 1 : 0;
    const metal = muestra || (sale && corriendo < finMetal) ? 1 : 0;
    const llegaMetal = llega(LARGO_CANAL, finMetal);
    const llegaEscoria = llega(LARGO_CANAL + 2, finEscoria);
    // el primer golpe de metal salta más, y el gas del final arrastra las últimas gotas
    const golpe = muestra ? 1 : 1.2 + 0.7 * Math.max(0, 1 - corriendo);
    FUERZA[0] = metal * golpe;
    FUERZA[1] = llegaMetal;
    FUERZA[2] = Math.max(abierta * 0.7 * (golpe + 0.7 * gas), vibra * 0.45 * escalon(0.55, 1, avance));
    FUERZA[3] = llegaEscoria * 0.55;
    planta.chispear(dt, FUERZA);
    const tiembla = 0.85 + 0.15 * Math.sin(tiempo * 11) * Math.sin(tiempo * 17.3);
    const prende = [abierta, metal, llegaMetal, llegaEscoria, llegaEscoria];
    brillos.forEach((b, i) => { b.material.opacity += (BRILLO[i] * tiembla * prende[i] - b.material.opacity) * Math.min(1, dt * 6 + (dt ? 0 : 1)); });
    planta.luzPiquera.intensity = (9 * abierta + 9 * gas) * tiembla;
    planta.luzTorpedo.intensity = 5 * llegaMetal;
    planta.luzCuchara.intensity = 4 * llegaEscoria;
    const enCarro = muestra || (corriendo > LARGO_CANAL && !helado);
    planta.bocaArrabio.visible = enCarro;
    planta.bocaEscoria.visible = muestra || (enCarro && corriendo > LARGO_CANAL + 2);
    const llenura = muestra ? 1 : entre((Math.min(corriendo, finEscoria) - LARGO_CANAL - 2) / (DURA_COLADA - 4), 0, 1);
    planta.bocaEscoria.position.y = -BASE + 0.5 + 0.4 * llenura;
    return nivel;
  };

  return {
    avanzar,
    paso: () => paso,
    muestra: () => { ir('muestra'); corriendo = -1; fin = Infinity; },
    /** Todo estacionado y la piquera tapada con arcilla. */
    cerrar: () => { ir('cerrada'); corriendo = -1; fin = Infinity; },
    perforar: () => { ir('perfora'); corriendo = -1; fin = Infinity; sonar('gira'); },
    tapar: () => { ir('tapa'); sonar('gira'); },
    /** Cuánto ha entrado la barra en la arcilla, de 0 a 1. */
    avance: () => avance,
    /** Cuánto gas sale, de 0 a 1. */
    sopla: () => gas,
    corriendo: () => corriendo,
    /** Ya no aguanta más abierta. */
    agotada: () => corriendo > DURA_COLADA + SOPLA,
    /** Qué parte de lo que había salió antes de tapar. */
    salio: (nivel: number) => entre((desde - nivel) / (desde - FONDO), 0, 1),
  };
}
