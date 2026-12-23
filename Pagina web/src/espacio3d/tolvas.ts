// Las tolvas donde espera cada materia prima y, encima del foso, la estación del coque: una criba
// que le quita los finos, la tolva pesadora y la canaleta que lo deja en el skip de adelante.
// El coque no viaja en el carro báscula porque cada caída lo rompe.
import * as THREE from 'three';
import { fundir, v3, type Taller } from './base';
import { armarReloj, type Trozo } from './carroBascula';

/** Altura de las compuertas de las tolvas que atiende el carro. */
export const Y_BOCA = 3.05;
/** Dónde va la tolva del coque y cuánto más arriba que las otras, para que quepan la criba y la pesadora. */
export const X_COQUE = -6.9;
export const ALTO_COQUE = 0.9;
/** Lo que marca la pesadora con la aguja al final, en kg. */
const TOPE_PESADORA = 10000;
const Y_VIGA = 4.02;
const X_PESA = -7.2;
const PIEDRAS = 14;

type Aceros = Record<'acero' | 'aceroOscuro' | 'amarillo' | 'oxido', THREE.Material>;
/**
 * Un tramo por el que resbala lo que cae: sale a `sale` u/s y acelera `acel` hasta la altura
 * `hasta`; de ahí para abajo cae libre. `lado` es la mitad del ancho del tramo.
 */
export type Guia = { desde: THREE.Vector3; dir: THREE.Vector3; lado: THREE.Vector3; hasta: number; sale: number; acel: number };

/** Las tolvas de una escena: comparten formas y pintura. */
export function crearTolvas(taller: Taller, { aceroOscuro, amarillo, oxido }: Aceros) {
  const { guardar, std, poner, barra } = taller;
  const chapa = std(0x55607a, { side: THREE.DoubleSide, metalness: 0.55, roughness: 0.5 });
  const m4 = new THREE.Matrix4();
  const giro = new THREE.Quaternion();
  const euler = new THREE.Euler();
  /** Una tolva llena, con su placa de color. `desde` es la altura a la que empiezan las patas. */
  return ({ material, geo, talla }: Trozo, desde = 0) => {
    const g = new THREE.Group();
    poner(new THREE.CylinderGeometry(0.92, 0.92, 0.85, 4, 1, true).rotateY(Math.PI / 4), chapa, g, v3(0, 4.33, 0));
    poner(new THREE.CylinderGeometry(0.92, 0.24, 0.8, 4, 1, true).rotateY(Math.PI / 4), chapa, g, v3(0, 3.51, 0));
    [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]].forEach(([x, z]) => barra(v3(x, desde, z), v3(x, 4.75, z), 0.045, aceroOscuro, g));
    [-0.68, 0.68].forEach((z) => barra(v3(-0.68, 3.3, z), v3(0.68, 3.3, z), 0.032, aceroOscuro, g));
    [-0.68, 0.68].forEach((z) => poner(new THREE.BoxGeometry(1.42, 0.07, 0.07), amarillo, g, v3(0, 4.77, z)));
    [-0.68, 0.68].forEach((x) => poner(new THREE.BoxGeometry(0.07, 0.07, 1.42), amarillo, g, v3(x, 4.77, 0)));
    poner(new THREE.BoxGeometry(0.86, 0.3, 0.04), material, g, v3(0, 4.33, 0.68));
    // un cono del mismo color y, encima, las piedras con su tamaño
    poner(new THREE.ConeGeometry(0.66, 0.5, 20), material, g, v3(0, 4.85, 0));
    const cuantas = Math.round(THREE.MathUtils.clamp(5.2 / talla, 46, 130));
    const monton = new THREE.InstancedMesh(geo, material, cuantas);
    for (let i = 0; i < cuantas; i++) {
      const a = i * 2.39996;
      const r = 0.6 * Math.sqrt((i + 0.4) / cuantas);
      euler.set(i, i * 1.7, i * 0.6);
      m4.compose(v3(Math.cos(a) * r, 4.68 + (0.6 - r) * 0.72, Math.sin(a) * r), giro.setFromEuler(euler), v3(1, 1, 1).multiplyScalar(talla * (0.92 + ((i * 7) % 5) * 0.09)));
      monton.setMatrixAt(i, m4);
    }
    guardar(monton);
    g.add(monton);
    const boca = poner(new THREE.BoxGeometry(0.42, 0.08, 0.42), oxido, g, v3(0, Y_BOCA, 0));
    fundir(g, [boca], guardar);
    return { g, boca };
  };
}

/** Lo que hay entre la tolva del coque y el skip. */
export function armarPesadora(taller: Taller, { acero, aceroOscuro, amarillo, oxido }: Aceros, coque: Trozo) {
  const { escena, guardar, std, poner, barra, tubo } = taller;
  const g = new THREE.Group();
  escena.add(g);
  const chapa = std(0x6b7488, { side: THREE.DoubleSide, metalness: 0.6, roughness: 0.45 });
  const pintura = std(0xd9a441, { side: THREE.DoubleSide, metalness: 0.45, roughness: 0.45 });

  // el marco que carga todo por encima del foso
  [-0.68, 0.68].forEach((z) => barra(v3(-8.52, 0, z), v3(-8.52, Y_VIGA, z), 0.045, aceroOscuro, g));
  [-1.02, 1.02].forEach((z) => barra(v3(-6.22, 0, z), v3(-6.22, Y_VIGA, z), 0.06, aceroOscuro, g));
  poner(new THREE.BoxGeometry(0.1, 0.12, 2.14), aceroOscuro, g, v3(-6.22, Y_VIGA, 0));
  [-0.72, 0.72].forEach((z) => poner(new THREE.BoxGeometry(2.38, 0.12, 0.08), aceroOscuro, g, v3(-7.37, Y_VIGA, z)));

  // la criba: una bandeja de rejilla inclinada que tiembla
  const criba = new THREE.Group();
  const X_CRIBA = -6.93;
  const CAE = 0.36;
  criba.position.set(X_CRIBA, 3.81, 0);
  criba.rotation.z = CAE;
  g.add(criba);
  [-0.18, 0.18].forEach((z) => poner(new THREE.BoxGeometry(0.52, 0.1, 0.02), amarillo, criba, v3(0, 0.03, z)));
  for (let i = 0; i < 6; i++) poner(new THREE.BoxGeometry(0.52, 0.014, 0.014), acero, criba, v3(0, 0, -0.15 + i * 0.06));
  for (let i = 0; i < 9; i++) poner(new THREE.BoxGeometry(0.012, 0.012, 0.36), acero, criba, v3(-0.24 + i * 0.06, -0.012, 0));
  fundir(criba, [], guardar);
  // los finos bajan por un tubo, por fuera del puente, hasta un cajón
  poner(new THREE.CylinderGeometry(0.2, 0.06, 0.22, 4, 1, true).rotateY(Math.PI / 4), chapa, g, v3(-6.7, 3.58, 0));
  tubo([v3(-6.7, 3.48, 0), v3(-6.78, 3.05, 0.55), v3(-6.6, 2.5, 1.08), v3(-6.04, 1.4, 1.3), v3(-5.88, 0.62, 1.34)], 0.045, chapa, g);
  const CAJON = v3(-5.88, 0, 1.34);
  [[-0.24, 0, 0.03, 0.42], [0.24, 0, 0.03, 0.42], [0, -0.2, 0.5, 0.03], [0, 0.2, 0.5, 0.03]].forEach(([x, z, w, d]) => poner(new THREE.BoxGeometry(w, 0.34, d), oxido, g, CAJON.clone().add(v3(x, 0.17, z))));
  poner(new THREE.ConeGeometry(0.3, 0.22, 12), coque.material, g, CAJON.clone().setY(0.34)).scale.z = 0.7;

  // la tolva pesadora cuelga de las vigas y tiene su propia carátula, de 0 a 10 toneladas
  poner(new THREE.CylinderGeometry(0.5, 0.19, 0.5, 4, 1, true).rotateY(Math.PI / 4), pintura, g, v3(X_PESA, 3.36, 0));
  [-0.36, 0.36].forEach((z) => poner(new THREE.BoxGeometry(0.77, 0.05, 0.05), aceroOscuro, g, v3(X_PESA, 3.62, z)));
  [-0.36, 0.36].forEach((x) => poner(new THREE.BoxGeometry(0.05, 0.05, 0.77), aceroOscuro, g, v3(X_PESA + x, 3.62, 0)));
  [[-0.34, -0.36], [0.34, -0.36], [-0.34, 0.36], [0.34, 0.36]].forEach(([x, z]) => barra(v3(X_PESA + x, 3.62, z), v3(X_PESA + x, Y_VIGA, z * 1.95), 0.022, acero, g));
  const enReloj = v3(X_PESA, 3.33, 0.42);
  const reloj = armarReloj(taller, aceroOscuro, g, enReloj, TOPE_PESADORA, 0.2);
  const compuerta = poner(new THREE.BoxGeometry(0.32, 0.035, 0.32), acero, g, v3(X_PESA, 3.09, 0));

  // la canaleta, abierta por delante para ver bajar el coque
  const arriba = v3(X_PESA, 3.04, 0);
  const abajo = v3(-7.22, 1.74, 0.43);
  const dir = abajo.clone().sub(arriba);
  const largo = dir.length();
  dir.normalize();
  const abierta = v3(0, 0, 1).addScaledVector(dir, -dir.z).normalize();
  const sube = dir.clone().negate();
  const canaleta = new THREE.Group();
  canaleta.position.copy(arriba);
  canaleta.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3().crossVectors(sube, abierta), sube, abierta));
  g.add(canaleta);
  poner(new THREE.BoxGeometry(0.23, largo, 0.02), chapa, canaleta, v3(0, -largo / 2, -0.09));
  [-0.11, 0.11].forEach((x) => poner(new THREE.BoxGeometry(0.02, largo, 0.19), chapa, canaleta, v3(x, -largo / 2, 0)));
  [0.1, 0.62].forEach((t) => poner(new THREE.BoxGeometry(0.26, 0.03, 0.02), aceroOscuro, canaleta, v3(0, -largo * t, 0.095)));
  fundir(canaleta, [], guardar);

  // lo que tiene adentro
  const cama = poner(new THREE.SphereGeometry(0.31, 14, 8), coque.material, g, v3(X_PESA, 3.4, 0));
  const piedras = Array.from({ length: PIEDRAS }, (_, i) => {
    const m: THREE.Mesh = new THREE.Mesh(coque.geo, coque.material);
    const a = i * 2.39996;
    const r = 0.26 * Math.sqrt((i + 0.4) / PIEDRAS);
    m.position.set(X_PESA + Math.cos(a) * r, 3.5, Math.sin(a) * r);
    m.rotation.set(i, i * 2, i * 3);
    m.scale.setScalar(coque.talla * (0.82 + ((i * 7) % 5) * 0.07));
    g.add(m);
    return { m, r };
  });
  fundir(g, [cama, reloj.aguja, compuerta, ...piedras.map((p) => p.m)], guardar);

  return {
    enReloj,
    /** Por dónde resbala el coque al salir de la tolva y al bajar al skip. */
    porCriba: { desde: v3(-6.74, 3.94, 0), dir: v3(-Math.cos(CAE), -Math.sin(CAE), 0), lado: v3(0, 0, 0.12), hasta: 3.8, sale: 0.55, acel: 0.8 } satisfies Guia,
    porCanaleta: { desde: arriba, dir, lado: v3(0.05, 0, 0), hasta: abajo.y, sale: 1.1, acel: 6 } satisfies Guia,
    /** De dónde salen los finos y a dónde llegan. */
    finos: { criba: v3(-6.78, 3.8, 0), cajon: CAJON.clone().setY(0.62) },
    /** Dónde queda lo que cae en la pesadora. */
    fondo: 3.48,
    pesar: reloj.pesar,
    /** Qué tan llena se ve, de 0 a 1. */
    llenar: (lleno: number) => {
      const n = Math.round(lleno * PIEDRAS);
      cama.visible = lleno > 0.04;
      cama.scale.set(0.95, 0.22 + 0.5 * lleno, 0.95);
      cama.position.y = 3.2 + 0.26 * lleno;
      piedras.forEach(({ m, r }, i) => { m.visible = i < n; m.position.y = 3.24 + 0.3 * lleno + (0.28 - r) * 0.5; });
    },
    /** La compuerta de abajo, de 0 a 1. */
    abrir: (x: number) => { compuerta.position.x = X_PESA - 0.3 * x; },
    /** La criba tiembla mientras pasa el coque. */
    cribar: (anda: boolean, tiempo: number) => { criba.position.x = X_CRIBA + (anda ? Math.sin(tiempo * 75) * 0.01 : 0); },
  };
}
