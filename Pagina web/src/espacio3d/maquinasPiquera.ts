// Las dos máquinas de la nave de colada: la perforadora, que abre la piquera, y la taponadora,
// que la cierra con arcilla. Cada una cuelga de un brazo que gira en su columna: estacionadas
// quedan detrás del canal, y para trabajar entran hasta el eje de la piquera.
import * as THREE from 'three';
import { fundir, v3, type Taller } from './base';

const RAD = THREE.MathUtils.degToRad;
/** La piquera baja hacia adentro: por fuera las máquinas quedan inclinadas. */
const CAIDA = RAD(10);
const suave = (x: number) => THREE.MathUtils.smootherstep(x, 0, 1);

export type Maquinas = ReturnType<typeof armarMaquinas>;

/** `boca` es la piquera, en coordenadas de `padre`; `rumbo`, hacia dónde mira; `piso`, la altura del piso. */
export function armarMaquinas(
  taller: Taller, padre: THREE.Object3D, boca: THREE.Vector3, rumbo: number, piso: number,
  { acero, aceroOscuro, amarillo }: Record<'acero' | 'aceroOscuro' | 'amarillo', THREE.Material>,
) {
  const { guardar, std, poner } = taller;
  // desde aquí, x se aleja del horno por el eje de la piquera, y z viene hacia quien mira
  const eje = new THREE.Group();
  eje.position.copy(boca);
  eje.rotation.y = rumbo - Math.PI / 2;
  padre.add(eje);
  const suelo = piso - boca.y;

  const alLargo = (r0: number, r1: number, largo: number, mat: THREE.Material, en: THREE.Object3D, x: number, y = 0, z = 0) => {
    // r0 es el radio del lado del horno
    const m = poner(new THREE.CylinderGeometry(r1, r0, largo, 20), mat, en, v3(x, y, z));
    m.rotation.z = -Math.PI / 2;
    return m;
  };
  const poste = (r0: number, r1: number, desde: number, hasta: number, mat: THREE.Material, en: THREE.Object3D, x = 0, z = 0) =>
    poner(new THREE.CylinderGeometry(r1, r0, hasta - desde, 20), mat, en, v3(x, (desde + hasta) / 2, z));
  const viga = (a: THREE.Vector3, b: THREE.Vector3, grueso: number, mat: THREE.Material, en: THREE.Object3D) => {
    const d = b.clone().sub(a);
    const m = poner(new THREE.BoxGeometry(d.length(), grueso, grueso), mat, en, a.clone().addScaledVector(d, 0.5));
    m.quaternion.setFromUnitVectors(v3(1, 0, 0), d.normalize());
    return m;
  };
  const grupo = (en: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    en.add(g);
    return g;
  };

  // --- Perforadora ---------------------------------------------------------------------
  const P = { x: 3.6, y: 0.42, z: -0.2 };
  poste(0.3, 0.3, suelo, suelo + 0.07, acero, eje, P.x, P.z);
  poste(0.2, 0.17, suelo, P.y - 0.08, aceroOscuro, eje, P.x, P.z);
  const brazoP = grupo(eje, P.x, P.y, P.z);
  poste(0.1, 0.1, -0.5, 0, acero, brazoP);
  poste(0.22, 0.22, -0.1, 0.12, amarillo, brazoP);
  viga(v3(0, 0, 0), v3(-1.72, -0.26, 0.2), 0.17, amarillo, brazoP);
  viga(v3(-0.1, -0.2, 0), v3(-1.05, -0.22, 0.13), 0.07, acero, brazoP);
  // la deslizadera, por donde corren el motor y la barra
  const deslizadera = grupo(brazoP, -P.x, -P.y, -P.z);
  deslizadera.rotation.z = CAIDA;
  poner(new THREE.BoxGeometry(2.36, 0.1, 0.2), amarillo, deslizadera, v3(1.72, -0.16, 0));
  [-0.075, 0.075].forEach((z) => poner(new THREE.BoxGeometry(2.36, 0.035, 0.035), acero, deslizadera, v3(1.72, -0.095, z)));
  [0.62, 0.8, 0.98].forEach((x) => poner(new THREE.BoxGeometry(0.07, 0.108, 0.208), aceroOscuro, deslizadera, v3(x, -0.16, 0)));
  poner(new THREE.BoxGeometry(0.1, 0.2, 0.2), aceroOscuro, deslizadera, v3(0.6, -0.02, 0));
  const motor = grupo(deslizadera, 2.5, 0, 0);
  poner(new THREE.BoxGeometry(0.46, 0.24, 0.25), amarillo, motor, v3(0.1, 0.02, 0));
  poner(new THREE.BoxGeometry(0.2, 0.3, 0.17), aceroOscuro, motor, v3(0.14, 0.06, 0));
  alLargo(0.075, 0.075, 0.26, acero, motor, 0.42, 0.02);
  alLargo(0.028, 0.028, 1.5, acero, motor, -0.85);
  // la punta se pone al rojo cuando llega al metal
  const puntaMat = std(0x8d95a5, { metalness: 0.7, roughness: 0.4, emissive: 0xff4a10, emissiveIntensity: 0 });
  const punta = [alLargo(0.029, 0.029, 0.48, puntaMat, motor, -1.76), alLargo(0.02, 0.062, 0.12, puntaMat, motor, -2.0)];
  fundir(eje, [], guardar);
  fundir(brazoP, [], guardar);
  fundir(deslizadera, [], guardar);
  fundir(motor, punta, guardar);

  // --- Taponadora -----------------------------------------------------------------------
  const T = { x: 0.45, y: 0.04, z: -1.65 };
  poste(0.3, 0.3, suelo, suelo + 0.07, acero, eje, T.x, T.z);
  poste(0.22, 0.18, suelo, T.y - 0.1, aceroOscuro, eje, T.x, T.z);
  const brazoT = grupo(eje, T.x, T.y, T.z);
  poste(0.24, 0.24, -0.12, 0.13, amarillo, brazoT);
  viga(v3(0, 0, 0), v3(0.42, -0.09, 1.56), 0.18, amarillo, brazoT);
  viga(v3(0.12, 0.02, 0.1), v3(0.62, 0.0, 1.3), 0.075, acero, brazoT);
  const canon = grupo(brazoT, -T.x, -T.y, -T.z);
  canon.rotation.z = CAIDA;
  poner(new THREE.BoxGeometry(0.52, 0.12, 0.3), aceroOscuro, canon, v3(0.85, -0.23, 0));
  alLargo(0.105, 0.105, 0.09, aceroOscuro, canon, 0.05);
  alLargo(0.085, 0.2, 0.28, acero, canon, 0.23);
  alLargo(0.2, 0.2, 0.86, amarillo, canon, 0.8);
  [0.42, 0.8, 1.18].forEach((x) => alLargo(0.218, 0.218, 0.055, aceroOscuro, canon, x));
  alLargo(0.13, 0.13, 0.6, acero, canon, 1.53);
  // por aquí se le echa la arcilla
  const tolvita = poner(new THREE.CylinderGeometry(0.17, 0.1, 0.17, 4), aceroOscuro, canon, v3(0.62, 0.27, 0));
  tolvita.rotation.y = Math.PI / 4;
  // el testigo que muestra cuánto ha empujado el pistón
  const testigo = grupo(canon, 0, 0, 0);
  alLargo(0.026, 0.026, 0.6, acero, testigo, 1.56, 0.25);
  poner(new THREE.BoxGeometry(0.07, 0.13, 0.05), std(0xd8432f, { roughness: 0.5 }), testigo, v3(1.28, 0.27, 0));
  fundir(eje, [], guardar);
  fundir(brazoT, [], guardar);
  fundir(canon, [], guardar);

  // --- El tapón de arcilla y el gas que sopla cuando el crisol se vacía ---------------------
  const tapon = poner(new THREE.CircleGeometry(0.15, 24), std(0x6b5647, { roughness: 1, metalness: 0, emissive: 0x3a1204, emissiveIntensity: 0.5 }), eje, v3(0.05, 0, 0));
  tapon.rotation.y = Math.PI / 2;
  // el agujero al rojo: mientras sale metal no se nota, y soplando gas se va haciendo más grande
  const hueco = poner(new THREE.CircleGeometry(0.1, 24), guardar(new THREE.MeshBasicMaterial({ color: 0xffd58a })), eje, v3(0.045, 0, 0));
  hueco.rotation.y = Math.PI / 2;
  /** `dano`, de 0 a 1, es cuánto se ha comido el gas a la piquera. */
  const desgastar = (dano: number) => {
    hueco.scale.setScalar(1 + 1.3 * dano);
    tapon.scale.setScalar(1 + 0.75 * dano);
  };
  const llamas = [[0.22, 0.55], [0.5, 0.75], [0.85, 0.85], [1.25, 0.8], [1.7, 0.6]].map(([x, escala], i) => ({
    s: taller.resplandor(v3(x, -0.03 * i, 0), escala, i < 2 ? 0xffd890 : 0xff8a2c, 0, eje), x, escala,
  }));

  // el polvo de la arcilla que saca la barra
  const nubes = Array.from({ length: 5 }, () => {
    const s = taller.resplandor(v3(), 0.4, 0xb3a08c, 0, eje);
    s.material.blending = THREE.NormalBlending;
    return s;
  });
  const polvo = (fuerza: number, tiempo: number) => nubes.forEach((s, i) => {
    const t = (tiempo * 0.8 + i / nubes.length) % 1;
    s.position.set(0.15 + t * 0.6, 0.03 + t * 0.5, (i - 2) * 0.12 * t);
    s.scale.setScalar(0.25 + t * 0.8);
    s.material.opacity = 0.55 * fuerza * Math.sin(Math.PI * t);
  });

  // cajas invisibles para poder tocar cada máquina
  const invisible = guardar(new THREE.MeshBasicMaterial({ visible: false }));
  const zonas = {
    perforadora: poner(new THREE.BoxGeometry(2.9, 0.75, 0.7), invisible, brazoP, v3(-1.7, -0.3, 0.2)),
    taponadora: poner(new THREE.BoxGeometry(2.0, 0.85, 2.2), invisible, brazoT, v3(0.5, 0.05, 0.9)),
  };

  /** `puesta` va de 0 (estacionada) a 1 (en el eje); `avance`, de 0 a 1, es lo que ha entrado la barra. */
  const perforadora = (puesta: number, avance = 0, vibra = 0, calor = 0) => {
    const p = suave(puesta);
    brazoP.rotation.y = RAD(-75) * (1 - p);
    brazoP.position.y = P.y + 0.22 * Math.sin(Math.PI * p);      // se levanta para no rozar nada
    motor.position.x = 2.5 - avance * 0.98 + (Math.random() - 0.5) * 0.02 * vibra;
    motor.position.y = (Math.random() - 0.5) * 0.014 * vibra;
    puntaMat.emissiveIntensity = calor;
  };
  /** `aprieta` la pega a la piquera y `empuje` mete la arcilla, los dos de 0 a 1. */
  const taponadora = (puesta: number, aprieta = 0, empuje = 0) => {
    brazoT.rotation.y = RAD(150) * (1 - suave(puesta));
    const atras = 0.24 * (1 - aprieta);
    canon.position.set(-T.x + atras * Math.cos(CAIDA), -T.y + atras * Math.sin(CAIDA), -T.z);
    testigo.position.x = -0.46 * empuje;
  };
  const soplar = (fuerza: number, tiempo: number) => llamas.forEach((l, i) => {
    const t = 0.78 + 0.22 * Math.sin(tiempo * (23 + i * 5) + i * 2);
    l.s.material.opacity = fuerza * t * (0.85 - i * 0.12);
    l.s.scale.setScalar(l.escala * (0.6 + 0.6 * fuerza) * t);
  });
  perforadora(0);
  taponadora(0);

  const donde = v3();
  return {
    perforadora, taponadora, soplar, polvo, tapon, hueco, desgastar, zonas,
    /** A dónde señalan los rótulos. */
    enPerforadora: () => motor.getWorldPosition(donde).add(v3(0, 0.15, 0)),
    enTaponadora: () => canon.localToWorld(donde.set(0.9, 0.24, 0)),
  };
}
