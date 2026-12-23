// Cómo se ve un pedazo de cada materia prima: su forma y qué tan grande se dibuja.
import * as THREE from 'three';
import type { MaterialId } from './balance';
import { paraDibujar } from './tamanos';

type Forma = { detalle: number; brusca: number; estira: [number, number, number] };
const FORMAS: Record<MaterialId, Forma> = {
  coque: { detalle: 1, brusca: 0.5, estira: [1.2, 0.86, 0.84] },
  sinter: { detalle: 1, brusca: 0.68, estira: [1.08, 0.86, 0.98] },
  mineral: { detalle: 0, brusca: 0.42, estira: [1.1, 0.84, 0.96] },
  pellets: { detalle: 1, brusca: 0, estira: [1, 1, 1] },
  oolitico: { detalle: 0, brusca: 0.36, estira: [1.06, 0.9, 0.98] },
  caliza: { detalle: 0, brusca: 0.3, estira: [1.1, 0.84, 0.92] },
  dolomita: { detalle: 0, brusca: 0.34, estira: [1.02, 0.86, 1.04] },
  cuarcita: { detalle: 0, brusca: 0.5, estira: [1.12, 0.82, 0.92] },
};

/** Un poliedro con los vértices corridos; los pellets quedan redondos. */
export function formaDe(m: MaterialId) {
  const { detalle, brusca, estira } = FORMAS[m];
  const g = new THREE.IcosahedronGeometry(1, detalle);
  if (!brusca) return g;
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // cuánto se corre depende del punto: así las caras vecinas siguen pegadas
    const x = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719 + m.length * 7.1) * 43758.5453;
    v.multiplyScalar(1 + (x - Math.floor(x) - 0.5) * brusca);
    p.setXYZ(i, v.x * estira[0], v.y * estira[1], v.z * estira[2]);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Radio de las piedras en la planta. Son mucho más grandes que en la realidad, para que se vean,
 * pero guardan el orden: el coque es el más grueso y los pellets son los más chicos.
 */
export const tallaDe = (m: MaterialId) => 0.0105 * paraDibujar(m) ** 0.6;
