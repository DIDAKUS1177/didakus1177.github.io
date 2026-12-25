// Las banderas de Didakus que llevan clavadas algunos asteroides. Ondean, van con su roca y,
// cuando la roca revienta, salen dando vueltas.
import * as THREE from 'three';
import { piezasBandera } from '../../espacio3d/bandera';

const CUPO = 14;
/** Segundos que una bandera suelta tarda en perderse. */
const VUELA = 2.6;
const azar = (a: number, b: number) => a + Math.random() * (b - a);

type Suelta = { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; gira: THREE.Quaternion; s: number; fase: number; t: number };

export function crearBanderas(escena: THREE.Scene, guardar: <T extends { dispose: () => void }>(x: T) => T) {
  const { tela, asta, matTela, matAsta, uTiempo } = piezasBandera(guardar);
  const fases = new THREE.InstancedBufferAttribute(new Float32Array(CUPO), 1);
  tela.setAttribute('fase', fases);
  const mallas = ([[tela, matTela], [asta, matAsta]] as const).map(([g, m]) => {
    const x = guardar(new THREE.InstancedMesh(g, m, CUPO));
    x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    x.frustumCulled = false;
    x.count = 0;
    escena.add(x);
    return x;
  });
  const sueltas: Suelta[] = [];
  const m4 = new THREE.Matrix4(), talla = new THREE.Vector3(), pie = new THREE.Vector3(), q = new THREE.Quaternion();
  let n = 0;
  const pintar = (p: THREE.Vector3, giro: THREE.Quaternion, s: number, fase: number) => {
    if (n >= CUPO) return;
    m4.compose(p, giro, talla.setScalar(s));
    mallas.forEach((x) => x.setMatrixAt(n, m4));
    fases.setX(n++, fase);
  };
  /** El pie del asta: arriba de la roca, a la altura `cima` de su superficie. */
  const enRoca = (p: THREE.Vector3, eje: THREE.Vector3, g: number, r: number, cima: number) => {
    q.setFromAxisAngle(eje, g);
    pie.set(0, r * cima, 0).applyQuaternion(q).add(p);
  };
  /** Grande para la roca que la lleva: casi siempre se ve de lejos. */
  const tallaDe = (r: number) => 1.1 + 0.55 * r;

  return {
    /** Lo que le toca a una roca con bandera: gira despacio y casi derecha, para que el logo se alcance a leer. */
    izar: () => ({
      bandera: azar(0, 6.28),
      eje: new THREE.Vector3(azar(-0.12, 0.12), 1, azar(-0.12, 0.12)).normalize(),
      g: (Math.random() < 0.5 ? 0 : Math.PI) + azar(-0.35, 0.35),
      w: azar(-0.15, 0.15),
    }),
    /** Empieza el cuadro: las que se soltaron siguen volando. */
    mover: (dt: number) => {
      n = 0;
      for (let i = sueltas.length - 1; i >= 0; i--) {
        const x = sueltas[i];
        x.t += dt;
        if (x.t > VUELA || x.p.z > 8) { sueltas.splice(i, 1); continue; }
        x.p.addScaledVector(x.v, dt);
        x.q.premultiply(q.identity().slerp(x.gira, dt));
        pintar(x.p, x.q, x.s * Math.min(1, (VUELA - x.t) * 1.6), x.fase);
      }
    },
    /** La de una roca que sigue entera. */
    poner: (p: THREE.Vector3, eje: THREE.Vector3, g: number, r: number, cima: number, fase: number) => {
      enRoca(p, eje, g, r, cima);
      pintar(pie, q, tallaDe(r), fase);
    },
    /** La roca se rompió: la bandera sale volando. */
    soltar: (p: THREE.Vector3, eje: THREE.Vector3, g: number, r: number, cima: number, fase: number, v: THREE.Vector3) => {
      enRoca(p, eje, g, r, cima);
      sueltas.push({
        p: pie.clone(), q: q.clone(), s: tallaDe(r), fase, t: 0,
        v: new THREE.Vector3(azar(-3, 3), azar(4, 7), 0).addScaledVector(v, 0.55),
        // lo que gira en un segundo: algo menos de media vuelta, para que se note hacia dónde
        gira: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(azar(-0.4, 0.4), azar(-0.4, 0.4), Math.random() < 0.5 ? 1 : -1).normalize(), 2.6),
      });
    },
    subir: (tiempo: number) => {
      uTiempo.value = tiempo;
      mallas.forEach((x) => { x.count = n; x.instanceMatrix.needsUpdate = true; });
      fases.needsUpdate = true;
    },
    quitar: () => { sueltas.length = 0; },
    cuantas: () => n,
  };
}
