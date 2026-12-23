// La torre de tamices: una muestra de la tolva escogida cae por mallas cada vez más cerradas y
// cada tamaño se queda en la suya. Las piedras van a escala entre sí, así se nota cuánto más
// grande es el coque que un pellet.
import * as THREE from 'three';
import { fundir, v3, type Taller } from '../../espacio3d/base';
import type { Trozo } from '../../espacio3d/carroBascula';
import type { MaterialId } from './balance';
import { TAMANOS, type Fraccion } from './tamanos';

/** Unidades de la escena por milímetro. */
const ESCALA = 0.0031;
const RADIO = 0.56;
const Z = 1.62;
const ARRIBA = 2.5;
const PASO = 0.42;
export const MALLAS = ['t0', 't1', 't2', 't3', 't4', 't5', 't6'] as const;
export type Malla = typeof MALLAS[number];

export function crearTamices(
  taller: Taller, trozo: Record<MaterialId, Trozo>, { acero, aceroOscuro, amarillo }: Record<'acero' | 'aceroOscuro' | 'amarillo', THREE.Material>,
) {
  const { escena, guardar, std, poner, barra, tactil } = taller;
  const g = new THREE.Group();
  g.visible = false;
  escena.add(g);
  const torre = new THREE.Group();
  g.add(torre);

  // la base que sacude y tres varillas
  poner(new THREE.CylinderGeometry(0.72, 0.78, 0.12, 32), aceroOscuro, g, v3(0, 0.06, Z));
  poner(new THREE.CylinderGeometry(0.7, 0.7, 0.03, 32), amarillo, g, v3(0, 0.135, Z));
  [0.5, 2.6, 4.7].forEach((a) => barra(v3(Math.cos(a) * 0.63, 0.12, Z + Math.sin(a) * 0.63), v3(Math.cos(a) * 0.63, 2.72, Z + Math.sin(a) * 0.63), 0.022, acero, torre));
  fundir(g, [], guardar);
  fundir(torre, [], guardar);
  // la canaleta que trae la muestra desde la compuerta; la del coque está más arriba y baja más parada
  const chapa = std(0x6b7488, { side: THREE.DoubleSide, metalness: 0.6, roughness: 0.45 });
  const canal = new THREE.Group();
  g.add(canal);
  poner(new THREE.BoxGeometry(0.34, 0.03, 1.1), chapa, canal);
  [-0.18, 0.18].forEach((x) => poner(new THREE.BoxGeometry(0.03, 0.14, 1.1), chapa, canal, v3(x, 0.05, 0)));
  fundir(canal, [], guardar);

  // las mallas: un aro, su pared y los alambres, tan separados como la abertura
  const pared = guardar(new THREE.MeshStandardMaterial({ color: 0x9fb4d6, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, metalness: 0.4, roughness: 0.3 }));
  const alambre = guardar(new THREE.LineBasicMaterial({ color: 0xc4cddd, transparent: true, opacity: 0.5 }));
  const geoAro = guardar(new THREE.TorusGeometry(RADIO + 0.03, 0.026, 8, 48).rotateX(Math.PI / 2));
  const geoPared = guardar(new THREE.CylinderGeometry(RADIO + 0.03, RADIO + 0.03, 0.26, 40, 1, true));
  const mallas = MALLAS.map((_, i) => {
    const m = new THREE.Group();
    m.position.set(0, ARRIBA - i * PASO, Z);
    const geo = guardar(new THREE.BufferGeometry());
    const cuerpo = new THREE.Mesh(geoPared, pared);
    cuerpo.position.y = 0.13;
    m.add(new THREE.Mesh(geoAro, acero), cuerpo, new THREE.LineSegments(geo, alambre));
    torre.add(m);
    return { m, geo };
  });
  const tejer = (geo: THREE.BufferGeometry, abertura: number) => {
    const p: number[] = [];
    const paso = THREE.MathUtils.clamp(abertura * ESCALA, 0.022, 0.4);
    for (let x = paso / 2; x < RADIO; x += paso) {
      const l = Math.sqrt(RADIO * RADIO - x * x);
      for (const s of [-x, x]) p.push(s, 0, -l, s, 0, l, -l, 0, s, l, 0, s);
    }
    geo.dispose();                 // si no, los alambres del material anterior se quedan en la tarjeta de video
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.computeBoundingSphere();
  };

  const MAX = tactil ? 300 : 520;
  const piedras = new THREE.InstancedMesh(trozo.coque.geo, trozo.coque.material, MAX);
  piedras.frustumCulled = false;
  piedras.count = 0;
  guardar(piedras);
  torre.add(piedras);
  type Caida = { x: number; y: number; z: number; r: number; sale: number };
  let caidas: Caida[] = [];
  let reloj = 0;
  let cual: MaterialId | null = null;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = v3();
  const tam = v3();

  /** Los radios de las piedras de una malla: entre todas cubren de la malla lo que les toca del peso. */
  const radios = (f: Fraccion, cubre: number) => {
    // lo que pasa todas las mallas no tiene límite de abajo: se dibuja desde un cuarto de la última
    const de = Math.max(f.de || f.a / 4, 8);
    const cuadrado = ((f.a ** 2 - de ** 2) / (2 * Math.log(f.a / de))) * (ESCALA / 2) ** 2;
    const n = Math.max(1, Math.round(((f.pct / 100) * cubre) / (Math.PI * cuadrado)));
    // de la más grande a la más chica, repartidas por igual en la escala de tamices
    return Array.from({ length: n }, (_, j) => (f.a * (de / f.a) ** ((j + 0.5) / n) * ESCALA) / 2);
  };
  /** Reparte pocas piedras sin que se encimen, empezando por las grandes; la que no cabe queda arriba. */
  const acomodar = (rs: number[]) => {
    const puestas: { x: number; z: number; r: number; sube: number }[] = [];
    // si sobra malla se separan más, para que no queden todas en el centro
    const holgura = THREE.MathUtils.clamp(Math.sqrt((0.42 * 0.25) / rs.reduce((s, r) => s + r * r, 0)), 0.94, 1.9);
    rs.forEach((r, i) => {
      for (const aire of [holgura, 0.94]) {
        for (let j = 0; j < 260; j++) {
          const a = j * 2.39996 + i * 1.3;
          const d = Math.min(0.5 * Math.sqrt((j + 0.5) / 260), 0.53 - r);
          const x = Math.cos(a) * d;
          const z = Math.sin(a) * d;
          if (puestas.every((o) => o.sube > 0 || Math.hypot(o.x - x, o.z - z) > (o.r + r) * aire)) { puestas.push({ x, z, r, sube: 0 }); return; }
        }
      }
      puestas.push({ x: Math.cos(i * 2.4) * 0.22, z: Math.sin(i * 2.4) * 0.22, r, sube: rs[0] * 1.3 });
    });
    return puestas;
  };

  /** Arma la torre frente a la tolva que está en `x`, con la compuerta a `alto` por encima de las otras. */
  const mostrar = (m: MaterialId, x: number, alto = 0) => {
    g.visible = true;
    g.position.set(x, 0, alto ? 0.23 : 0);
    canal.position.set(0, alto ? 3.39 : 2.93, alto ? 0.695 : 0.86);
    canal.rotation.x = alto ? 0.666 : 0.17;
    canal.scale.z = alto ? 1.56 : 1;
    if (cual === m) return;
    cual = m;
    reloj = 0;
    piedras.geometry = trozo[m].geo;
    piedras.material = trozo[m].material;
    const { fracciones } = TAMANOS[m];
    mallas.forEach(({ m: malla, geo }, i) => {
      malla.visible = i < fracciones.length;
      if (malla.visible) tejer(geo, fracciones[i].de);
    });
    // si las piedras son muy chicas no caben todas: se dibuja la misma proporción de cada malla
    const cubre = fracciones.length > 1 ? 0.657 : 0.42;
    const pide = fracciones.reduce((s, f) => s + radios(f, cubre).length, 0);
    caidas = fracciones.flatMap((f, i) => {
      const rs = radios(f, cubre * Math.min(1, MAX / pide));
      const piso = ARRIBA - i * PASO + 0.012;
      const sale = () => 0.15 + Math.random() * 1.5;
      if (rs.length <= 40) return acomodar(rs).map(({ x: px, z, r, sube }): Caida => ({ x: px, y: piso + r * 0.9 + sube, z, r, sale: sale() }));
      const r0 = rs[rs.length >> 1];
      const caben = Math.floor((0.25 / (r0 * r0)) * 0.62);
      return rs.map((r, j): Caida => {
        // revueltas, para que las grandes no queden todas en el centro
        const n = (j * 7919) % rs.length;
        const capa = Math.floor(n / caben);
        const a = n * 2.39996 + i;
        const d = Math.min(0.5 * Math.sqrt(((n % caben) + 0.5) / Math.max(Math.min(caben, rs.length - capa * caben), caben * 0.55)), 0.52 - r * 0.6);
        return { x: Math.cos(a) * d, y: piso + r * 0.9 + capa * r0 * 1.5, z: Math.sin(a) * d, r, sale: sale() };
      });
    }).slice(0, MAX);
    piedras.count = caidas.length;
  };

  const avanzar = (dt: number) => {
    if (!g.visible || reloj > 4) return;
    reloj += dt;
    torre.position.x = reloj < 2.6 ? Math.sin(reloj * 46) * 0.012 * (1 - reloj / 2.6) : 0;
    caidas.forEach((c, i) => {
      const t = reloj - c.sale;
      const y = t < 0 ? 3.2 : Math.max(c.y, 2.95 - 0.4 * t - 3.2 * t * t);
      const abre = THREE.MathUtils.clamp((2.95 - y) / Math.max(0.05, 2.95 - c.y), 0, 1);
      const quieta = y === c.y;
      e.set(i + (quieta ? 0 : t * 6), i * 1.7, i * 0.6);
      pos.set(c.x * abre, y, Z - 0.25 * (1 - abre) + c.z * abre);
      m4.compose(pos, q.setFromEuler(e), tam.setScalar(t < 0 ? 0.0001 : c.r));
      piedras.setMatrixAt(i, m4);
    });
    piedras.instanceMatrix.needsUpdate = true;
  };

  return {
    mostrar, avanzar,
    ocultar: () => { g.visible = false; cual = null; },
    visible: () => g.visible,
    /** A dónde señala el rótulo de cada malla. */
    cuantas: () => (cual ? TAMANOS[cual].fracciones.length : 0),
    enMalla: (i: number) => v3(g.position.x + RADIO, ARRIBA - i * PASO + 0.1, Z + g.position.z),
  };
}
