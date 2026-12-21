// Rocas hechas con ruido: las sueltas, el cometa helado y el asteroide gigante,
// que viene partido en pedazos alrededor de un núcleo incandescente.
import * as THREE from 'three';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Números al azar repetibles, para que cada roca salga siempre igual. */
export function semilla(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Tono = 'roca' | 'hielo';

/** Relieve, cráteres y color de la superficie en la dirección v (unitaria). */
function escultura(n: number, tono: Tono, forma: THREE.Vector3) {
  const azar = semilla(n);
  const ruido = new SimplexNoise({ random: azar });
  const huecos = Array.from({ length: 6 }, () => ({
    centro: new THREE.Vector3(azar() - 0.5, azar() - 0.5, azar() - 0.5).normalize(),
    radio: 0.22 + azar() * 0.34,
  }));
  return (v: THREE.Vector3, punto: THREE.Vector3, color: THREE.Color) => {
    const relieve = ruido.noise3d(v.x * 1.3, v.y * 1.3, v.z * 1.3) * 0.2
      + ruido.noise3d(v.x * 3.1, v.y * 3.1, v.z * 3.1) * 0.09
      + ruido.noise3d(v.x * 8, v.y * 8, v.z * 8) * 0.035;
    let r = 1 + relieve;
    let hondo = 0;
    for (const h of huecos) {
      const d = v.distanceTo(h.centro) / h.radio;
      if (d < 1) { r -= 0.11 * (1 - d * d); hondo = Math.max(hondo, 1 - d); }
      else if (d < 1.35) r += 0.035 * (1 - (d - 1) / 0.35);
    }
    const luz = Math.max(0, Math.min(1, 0.55 + relieve * 1.6 - hondo * 0.45 + ruido.noise3d(v.x * 5, v.y * 5, v.z * 5) * 0.2));
    if (tono === 'hielo') color.setRGB(0.45 + luz * 0.5, 0.6 + luz * 0.4, 0.75 + luz * 0.25, THREE.SRGBColorSpace);
    else color.setRGB(0.27 + luz * 0.4, 0.23 + luz * 0.36, 0.21 + luz * 0.32, THREE.SRGBColorSpace);
    punto.copy(v).multiplyScalar(r).multiply(forma);
  };
}

export function geometriaRoca(n: number, tono: Tono = 'roca', detalle = 6) {
  const azar = semilla(n + 1);
  const esculpir = escultura(n, tono, new THREE.Vector3(1.12, 0.86 + azar() * 0.12, 0.95));
  const geo = new THREE.IcosahedronGeometry(1, detalle);
  const pos = geo.attributes.position;
  const colores = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  const p = new THREE.Vector3();
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    esculpir(v, p, color);
    pos.setXYZ(i, p.x, p.y, p.z);
    colores.set([color.r, color.g, color.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));
  geo.computeVertexNormals();
  return geo;
}

export type Fragmento = { geo: THREE.BufferGeometry; centro: THREE.Vector3; radio: number };

const INTERIOR = 0.42; // hasta dónde llegan los pedazos hacia el centro

/**
 * El asteroide gigante ya partido: cada pedazo es una cuña cerrada. Es la cuenta más
 * larga de la página, así que suelta el navegador (`respiro`) entre una parte y otra.
 */
export async function fragmentosGigante(n: number, respiro: () => Promise<void>, piezas = 17): Promise<Fragmento[]> {
  let base: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 11);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  base = mergeVertices(base, 1e-4);
  const pos = base.attributes.position;
  const esculpir = escultura(n, 'roca', new THREE.Vector3(1.06, 0.93, 0.98));
  const dirs: THREE.Vector3[] = [];
  const puntos: THREE.Vector3[] = [];
  const colores: THREE.Color[] = [];
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    esculpir(v, p, c);
    dirs.push(v);
    puntos.push(p);
    colores.push(c);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  base.computeVertexNormals();
  const normales = base.attributes.normal;
  await respiro();

  // Centros de los pedazos, repartidos por la esfera con un poco de desorden
  const azar = semilla(n + 7);
  const semillas = Array.from({ length: piezas }, (_, k) => {
    const y = 1 - (2 * (k + 0.5)) / piezas;
    const r = Math.sqrt(1 - y * y);
    const a = k * 2.39996;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
      .add(new THREE.Vector3(azar() - 0.5, azar() - 0.5, azar() - 0.5).multiplyScalar(0.4))
      .normalize();
  });

  const indice = base.index!;
  const caras = indice.count / 3;
  const dueno = new Int16Array(caras);
  const aristas = new Map<string, number>();
  const suma = new THREE.Vector3();
  for (let f = 0; f < caras; f++) {
    const [a, b, c] = [indice.getX(f * 3), indice.getX(f * 3 + 1), indice.getX(f * 3 + 2)];
    suma.copy(dirs[a]).add(dirs[b]).add(dirs[c]).normalize();
    let mejor = 0;
    for (let k = 1; k < piezas; k++) if (suma.dot(semillas[k]) > suma.dot(semillas[mejor])) mejor = k;
    dueno[f] = mejor;
    aristas.set(`${a}_${b}`, f);
    aristas.set(`${b}_${c}`, f);
    aristas.set(`${c}_${a}`, f);
  }

  const roca = new THREE.Color().setRGB(0.3, 0.2, 0.16, THREE.SRGBColorSpace);
  const caliente = new THREE.Color().setRGB(0.62, 0.24, 0.1, THREE.SRGBColorSpace);
  const fragmentos: Fragmento[] = [];
  const u = new THREE.Vector3();
  const w = new THREE.Vector3();
  for (let k = 0; k < piezas; k++) {
    if (k % 4 === 0) await respiro();
    const vp: number[] = [];
    const vn: number[] = [];
    const vc: number[] = [];
    const vertice = (p: THREE.Vector3, normal: THREE.Vector3, c: THREE.Color) => {
      vp.push(p.x, p.y, p.z);
      vn.push(normal.x, normal.y, normal.z);
      vc.push(c.r, c.g, c.b);
    };
    const plano = (a: THREE.Vector3, ca: THREE.Color, b: THREE.Vector3, cb: THREE.Color, c: THREE.Vector3, cc: THREE.Color) => {
      const normal = new THREE.Vector3().copy(u.subVectors(b, a)).cross(w.subVectors(c, a)).normalize();
      vertice(a, normal, ca);
      vertice(b, normal, cb);
      vertice(c, normal, cc);
    };
    const centro = new THREE.Vector3();
    const afuera: THREE.Vector3[] = [];
    for (let f = 0; f < caras; f++) {
      if (dueno[f] !== k) continue;
      const tri = [indice.getX(f * 3), indice.getX(f * 3 + 1), indice.getX(f * 3 + 2)];
      // cara de fuera
      tri.forEach((i) => {
        vertice(puntos[i], new THREE.Vector3().fromBufferAttribute(normales, i), colores[i]);
        afuera.push(puntos[i]);
        centro.add(puntos[i]);
      });
      // paredes de la fractura, solo en el borde del pedazo
      for (let e = 0; e < 3; e++) {
        const a = tri[e], b = tri[(e + 1) % 3];
        const vecina = aristas.get(`${b}_${a}`);
        if (vecina !== undefined && dueno[vecina] === k) continue;
        const A = puntos[a], B = puntos[b];
        const Ai = A.clone().multiplyScalar(INTERIOR), Bi = B.clone().multiplyScalar(INTERIOR);
        plano(B, roca, A, roca, Ai, caliente);
        plano(B, roca, Ai, caliente, Bi, caliente);
      }
      // tapa interior, mirando hacia el centro
      const [a, b, c] = tri.map((i) => puntos[i].clone().multiplyScalar(INTERIOR));
      plano(a, caliente, c, caliente, b, caliente);
    }
    if (!afuera.length) continue;
    centro.divideScalar(afuera.length);
    const radio = afuera.reduce((s, p) => s + p.distanceTo(centro), 0) / afuera.length;
    centro.multiplyScalar(0.76);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(vn, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3));
    geo.translate(-centro.x, -centro.y, -centro.z);
    fragmentos.push({ geo, centro, radio: Math.max(0.3, Math.min(0.48, radio * 1.3)) });
  }
  base.dispose();
  return fragmentos;
}
