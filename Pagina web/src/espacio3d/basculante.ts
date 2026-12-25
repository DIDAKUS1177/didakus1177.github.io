// El canal basculante y las dos cucharas del arrabio. El metal cae en la mitad del canal, que se
// inclina hacia la cuchara que se está llenando; cuando esa se llena se inclina hacia la otra, sin
// cortar la colada, y la llena se puede ir por su vía. Va colgado de un eje entre dos columnas.
import * as THREE from 'three';
import { fundir, v3, type Taller } from './base';

/** Cuánto se inclina, lo que hay del centro a cada punta y del centro a cada cuchara. */
const CAIDA = THREE.MathUtils.degToRad(10);
const BRAZO = 0.86;
const SEPARA = 1;
/** Segundos que tarda en pasar de un lado al otro, y el metal en llegar a la punta y en caer. */
const BASCULA = 1.1;
const CORRE = 0.35;
const CAE = 0.25;
/** Lo que tarda el metal desde el centro del canal hasta la cuchara. */
export const HASTA_CUCHARA = CORRE + CAE;
/** Fondo y borde de la cuchara. */
const FONDO = -0.56;
const LLENA = -0.13;
/** En la portada nadie manda: cada tantos segundos se llena una. */
const TURNO = 10;

const entre = THREE.MathUtils.clamp;
const escalon = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

export type Basculante = ReturnType<typeof armarBasculante>;

/** `centro` es el eje del canal y `suelo` la altura de las vías, en coordenadas de `padre`. */
export function armarBasculante(
  taller: Taller, padre: THREE.Object3D, centro: THREE.Vector3, suelo: number, arrabio: THREE.Material,
  { acero, aceroOscuro, amarillo }: Record<'acero' | 'aceroOscuro' | 'amarillo', THREE.Material>,
) {
  const { guardar, std, poner, barra } = taller;
  const { x: cx, y: cy, z: cz } = centro;
  const refractario = std(0x4a352b, { roughness: 0.95, metalness: 0.05 });

  // --- El canal, con x hacia la cuchara 2 ----------------------------------------------------
  const canal = new THREE.Group();
  canal.position.copy(centro);
  padre.add(canal);
  const corte = new THREE.Shape([[-0.21, -0.1], [0.21, -0.1], [0.21, 0.12], [0.14, 0.12], [0.12, 0], [-0.12, 0], [-0.14, 0.12], [-0.21, 0.12]].map(([z, y]) => new THREE.Vector2(z, y)));
  poner(new THREE.ExtrudeGeometry(corte, { depth: 2 * BRAZO, bevelEnabled: false }).translate(0, 0, -BRAZO).rotateY(Math.PI / 2), refractario, canal);
  // la coraza por debajo, y las placas que atajan el chorro
  [-0.62, 0, 0.62].forEach((x) => poner(new THREE.BoxGeometry(0.07, 0.26, 0.47), aceroOscuro, canal, v3(x, -0.005, 0)));
  poner(new THREE.BoxGeometry(0.62, 0.15, 0.035), aceroOscuro, canal, v3(0, 0.15, 0.2));
  poner(new THREE.CylinderGeometry(0.055, 0.055, 0.84, 16), acero, canal, v3(0, -0.06, 0)).rotation.x = Math.PI / 2;
  const cintas = [-1, 1].map((lado) => {
    const g = new THREE.PlaneGeometry(BRAZO, 0.235, 14, 1).rotateX(-Math.PI / 2);
    if (lado < 0) g.rotateY(Math.PI);
    return poner(g, arrabio, canal, v3((lado * BRAZO) / 2, 0.045, 0));
  });
  const charco = poner(new THREE.CircleGeometry(0.12, 20).rotateX(-Math.PI / 2), arrabio, canal, v3(0, 0.05, 0));
  fundir(canal, [...cintas, charco], guardar);

  // las dos columnas del eje y el cilindro hidráulico que lo inclina
  [-0.34, 0.34].forEach((dz) => {
    poner(new THREE.BoxGeometry(0.13, cy - 0.06 - suelo, 0.09), aceroOscuro, padre, v3(cx, (suelo + cy - 0.06) / 2, cz + dz));
    poner(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 18), amarillo, padre, v3(cx, cy - 0.06, cz + dz)).rotation.x = Math.PI / 2;
  });
  const pie = v3(cx + 0.36, suelo + 0.12, cz - 0.3);
  poner(new THREE.BoxGeometry(0.2, 0.14, 0.2), aceroOscuro, padre, pie.clone().setY(suelo + 0.07));
  barra(pie, v3(cx + 0.37, suelo + 0.62, cz - 0.3), 0.055, amarillo, padre);
  const vastago = barra(v3(), v3(0, 1, 0), 0.028, acero, padre);
  const agarre = v3();

  // --- Las cucharas, cada una en su vía ------------------------------------------------------
  const chapa = std(0x565d6b, { metalness: 0.7, roughness: 0.42, side: THREE.DoubleSide });
  const perfil = [[0, -0.61], [0.37, -0.61], [0.4, -0.57], [0.5, -0.09], [0.53, -0.09], [0.53, -0.05], [0.455, -0.05], [0.365, -0.53], [0, -0.53]];
  const cucharas = [-1, 1].map((lado) => {
    const x = cx + lado * SEPARA;
    [-0.22, 0.22].forEach((d) => barra(v3(x + d, suelo + 0.05, cz - 0.6), v3(x + d, suelo + 0.05, cz + 4.9), 0.035, acero, padre));
    for (let z = cz - 0.5; z < cz + 4.9; z += 0.42) poner(new THREE.BoxGeometry(0.7, 0.04, 0.12), aceroOscuro, padre, v3(x, suelo + 0.02, z));
    const g = new THREE.Group();
    g.position.set(x, 0, cz);
    padre.add(g);
    poner(new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), 32), chapa, g);
    [[0.485, -0.17], [0.425, -0.45]].forEach(([r, y]) => { poner(new THREE.TorusGeometry(r, 0.025, 8, 36), aceroOscuro, g, v3(0, y, 0)).rotation.x = Math.PI / 2; });
    // los muñones, de donde la coge la grúa, y el carro
    poner(new THREE.CylinderGeometry(0.06, 0.06, 1.24, 16), acero, g, v3(0, -0.27, 0)).rotation.z = Math.PI / 2;
    [-0.57, 0.57].forEach((dx) => poner(new THREE.BoxGeometry(0.07, 0.38, 0.17), amarillo, g, v3(dx, -0.48, 0)));
    poner(new THREE.BoxGeometry(1.22, 0.07, 0.62), amarillo, g, v3(0, -0.66, 0));
    [-0.22, 0.22].forEach((dx) => [-0.2, 0.2].forEach((dz) => {
      poner(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 16), acero, g, v3(dx, suelo + 0.18, dz)).rotation.z = Math.PI / 2;
    }));
    const metal = poner(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), arrabio, g);
    fundir(g, [metal], guardar);
    const punta = BRAZO * Math.cos(CAIDA);
    const y = cy - BRAZO * Math.sin(CAIDA) + 0.05;
    const chorro = poner(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      v3(cx + lado * (punta - 0.05), y + 0.005, cz), v3(cx + lado * (punta + 0.06), y - 0.05, cz), v3(cx + lado * (punta + 0.13), y - 0.22, cz), v3(x, FONDO, cz),
    ]), 24, 0.062, 10), arrabio, padre);
    return { g, metal, chorro, lado, llena: 0, punta: 0, cola: 0 };
  });

  // --- Cómo se mueve ---------------------------------------------------------------------------
  let inclina = -1;
  const tramo = (m: THREE.Mesh, a: number, b: number) => {
    const n = m.geometry.index!.count;
    m.visible = b > a;
    const x = Math.floor((n * a) / 6) * 6;
    m.geometry.setDrawRange(x, Math.max(0, Math.ceil((n * b) / 6) * 6 - x));
  };
  const llenar = (i: number, cuanto: number) => {
    const c = cucharas[i];
    c.llena = entre(cuanto, 0, 1);
    c.metal.visible = c.llena > 0.005;
    c.metal.position.y = THREE.MathUtils.lerp(FONDO + 0.04, LLENA, c.llena);
    c.metal.scale.setScalar(THREE.MathUtils.lerp(0.36, 0.44, c.llena));
  };
  /** `hacia`, −1 o 1, es la cuchara que toca; `entra`, si está cayendo metal en el canal. */
  const avanzar = (dt: number, hacia: number, entra: boolean) => {
    inclina += entre(hacia - inclina, (-2 * dt) / BASCULA, (2 * dt) / BASCULA);
    const lado = inclina * (1.5 - 0.5 * inclina * inclina);
    canal.rotation.z = -CAIDA * lado;
    // el vástago sigue al canal
    agarre.set(0.36, -0.1, -0.3).applyEuler(canal.rotation).add(centro).sub(pie);
    vastago.position.copy(pie).addScaledVector(agarre, 0.5);
    vastago.scale.y = agarre.length();
    vastago.quaternion.setFromUnitVectors(v3(0, 1, 0), agarre.normalize());
    charco.visible = entra;
    cucharas.forEach((c, i) => {
      if (entra && lado * c.lado > 0.12) {
        if (c.cola > 0) c.punta = c.cola = 0;
        c.punta += dt;
      } else if (c.punta > 0) {
        c.cola += dt;
        if (c.cola >= HASTA_CUCHARA) c.punta = c.cola = 0;
      }
      const [a, b] = [c.cola, c.punta];
      tramo(cintas[i], entre(a / CORRE, 0, 1), entre(b / CORRE, 0, 1));
      tramo(c.chorro, entre((a - CORRE) / CAE, 0, 1), entre((b - CORRE) / CAE, 0, 1));
    });
  };
  /** Si le está cayendo metal a esa cuchara. */
  const cayendo = (i: number) => cucharas[i].punta > HASTA_CUCHARA && cucharas[i].cola < CORRE;
  /** Las dos vacías y en su sitio, con el canal hacia la primera y sin metal. */
  const vaciar = () => {
    cucharas.forEach((c, i) => { c.punta = c.cola = 0; c.g.position.z = cz; llenar(i, 0); });
    inclina = -1;
    avanzar(0, -1, false);
  };
  /** La colada sin fin: mientras una se llena, la otra sale por su vía y vuelve vacía. Dice cuál se llena. */
  const muestra = (dt: number, tiempo: number) => {
    const turno = Math.floor(tiempo / TURNO);
    const f = tiempo / TURNO - turno;
    const toca = turno % 2;
    avanzar(dt, toca ? 1 : -1, true);
    llenar(toca, (f - 0.13) / 0.92);
    const otra = 1 - toca;
    llenar(otra, f < 0.13 ? 0.95 + f / 2.6 : f < 0.5 ? 1 : 0);
    cucharas[toca].g.position.z = cz;
    cucharas[otra].g.position.z = cz + 4.2 * (f < 0.5 ? escalon(0.16, 0.48, f) : 1 - escalon(0.54, 0.86, f));
    return toca;
  };
  vaciar();

  const donde = v3();
  return {
    avanzar, llenar, vaciar, muestra, cayendo, vastago,
    /** Hacia qué cuchara está inclinado, de −1 a 1. */
    inclina: () => inclina,
    cuanto: (i: number) => cucharas[i].llena,
    /** Dónde cae el metal en esa cuchara, en coordenadas de `padre`. */
    enCuchara: (i: number) => donde.set(cucharas[i].g.position.x, cucharas[i].metal.position.y, cucharas[i].g.position.z),
  };
}
