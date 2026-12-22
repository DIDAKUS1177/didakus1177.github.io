// El alto horno de la tarjeta de proyectos: la planta (plantaHorno.ts) trabajando sola,
// con los skips que suben y bajan sin parar y la colada siempre abierta.
import * as THREE from 'three';
import { crearTaller, rodar, v3, type Escena3D, type Montaje, type Rotulo } from './base';
import { armarPlanta, BASE, CARGA, CORTE, enPhi, escalon, INICIO, LARGO, RAD } from './plantaHorno';

export type ParteHorno =
  | 'skips' | 'campanas' | 'tragante' | 'cuba' | 'etalajes'
  | 'toberas' | 'crisol' | 'arrabio' | 'escoria' | 'estufas';

const MEDIO_CICLO = 4.6;

export function crearAltoHorno(montaje: Montaje<ParteHorno>): Escena3D | null {
  const taller = crearTaller(montaje.contenedor);
  if (!taller) return null;
  const planta = armarPlanta(taller);
  const { skips, polea, soltar, materialesCarga, uCarga, uCorre, brillos, luzPiquera } = planta;

  let tiempo = 2.1;
  let subiendo = 0; // cuál de los dos skips va para arriba
  let resto = 0;
  const boca = v3(0, 0, 0);
  const FUERZA = [1, 1, 0.55, 0.55];

  const animar = (dt: number) => {
    tiempo += dt;
    const k = Math.floor(tiempo / MEDIO_CICLO);
    const u = tiempo / MEDIO_CICLO - k;
    subiendo = k % 2;
    const viaje = THREE.MathUtils.smootherstep(Math.min(1, u / 0.66), 0, 1);
    const volteo = escalon(0.66, 0.79, u) * (1 - escalon(0.9, 1, u));
    const tonoSube = k % CARGA.length;

    skips.forEach((_, i) => {
      const sube = i === subiendo;
      const material = materialesCarga[sube ? tonoSube : (k + 1) % CARGA.length];
      planta.ponerSkip(
        i, sube ? viaje : 1 - viaje, sube ? volteo : 0,
        sube ? 1 - escalon(0.73, 0.88, u) : escalon(0.72, 0.94, u), () => material,
      );
    });
    polea.rotation.z = -viaje * 14 * (subiendo ? -1 : 1);

    // campanas: nunca quedan las dos abiertas a la vez
    planta.abrirCampanas(
      Math.max(escalon(0.84, 0.9, u), 1 - escalon(0.08, 0.14, u)),
      escalon(0.2, 0.27, u) * (1 - escalon(0.4, 0.47, u)),
    );

    resto += dt;
    while (resto > 0.028) {
      resto -= 0.028;
      const anterior = materialesCarga[(k + CARGA.length - 1) % CARGA.length];
      if (u > 0.73 && u < 0.88) {
        const s = skips[subiendo].g;
        s.updateMatrixWorld();
        boca.set(0.5, 0.05, (Math.random() - 0.5) * 0.25).applyMatrix4(s.matrixWorld);
        soltar(boca, v3((0.05 - boca.x) * 1.5 + Math.random() * 0.3, -0.6, -boca.z * 1.5), BASE + 10.75, materialesCarga[tonoSube]);
      }
      if (u > 0.86 || u < 0.1) {
        const a = Math.random() * Math.PI * 2;
        soltar(v3(Math.sin(a) * 0.55, BASE + 10.15, Math.cos(a) * 0.55), v3(Math.sin(a) * 0.5, -0.4, Math.cos(a) * 0.5), BASE + 9.7, u > 0.86 ? materialesCarga[tonoSube] : anterior);
      }
      if (u > 0.24 && u < 0.42) {
        const a = INICIO - 0.9 + Math.random() * (LARGO + 1.8);
        soltar(enPhi(1.15, a, BASE + 9.05), v3(Math.sin(a) * 0.7, -0.6, Math.cos(a) * 0.7), BASE + 8.55, anterior);
      }
    }
    planta.caer(dt);
    planta.chispear(dt, FUERZA);

    const tiembla = 0.85 + 0.15 * Math.sin(tiempo * 11) * Math.sin(tiempo * 17.3);
    brillos.forEach((b, i) => { b.material.opacity = [0.8, 0.7, 0.7, 0.6, 0.45][i] * tiembla; });
    luzPiquera.intensity = 9 * tiembla;

    planta.fluir(tiempo);
    uCarga.uTiempo.value = tiempo;
    uCorre.uTiempo.value = tiempo;
  };

  // punto al que señala cada etiqueta y hacia dónde se corre el texto (px)
  const rotulos: Rotulo<ParteHorno>[] = [
    { parte: 'skips', punto: () => skips[subiendo].g.position, dx: -46, dy: -26 },
    { parte: 'campanas', punto: () => v3(0.35, BASE + 10.4, 0.3), dx: 70, dy: -34 },
    { parte: 'tragante', punto: () => enPhi(1.82, CORTE, BASE + 8.75), dx: 80, dy: -12 },
    { parte: 'cuba', punto: () => enPhi(0.9, CORTE, BASE + 6.2), dx: 96, dy: -6 },
    { parte: 'etalajes', punto: () => enPhi(1.5, CORTE, BASE + 3.1), dx: 116, dy: -20 },
    { parte: 'toberas', punto: () => enPhi(3.3, RAD(102), BASE + 2.5), dx: 44, dy: 14 },
    { parte: 'crisol', punto: () => enPhi(1.0, -CORTE, BASE + 0.65), dx: -96, dy: 34 },
    { parte: 'arrabio', punto: () => v3(3.9, BASE + 0.08, 1.75), dx: 40, dy: 46 },
    { parte: 'escoria', punto: () => v3(-3.7, BASE + 0.05, 1.3), dx: -40, dy: 44 },
    { parte: 'estufas', punto: () => v3(5.65, BASE + 6.1, -2.9), dx: 30, dy: -40 },
  ];
  return rodar(taller, montaje, {
    nombre: 'horno',
    encuadre: {
      objetivo: v3(0.25, 6.35, 0),
      medioAlto: 7.35,
      medioAncho: (aspecto) => (aspecto < 1.1 ? 8.2 : 9.6),
      azimut: -0.16,
      elevacion: 0.13,
      vaiven: 0.2,
      limite: 0.85,
    },
    rotulos,
    avanzar: animar,
    estado: () => ({ tiempo, subiendo }),
  });
}
