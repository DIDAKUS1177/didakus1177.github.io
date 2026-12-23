// El carro báscula: corre sobre rieles por debajo de las tolvas, pesa los minerales y los
// fundentes que le caen y los descarga por una canaleta en el skip que espera en el foso.
import * as THREE from 'three';
import { fundir, v3, type Taller } from './base';

/** Cómo se ve un pedazo de material: color, forma y radio. */
export type Trozo = { material: THREE.Material; geo: THREE.BufferGeometry; talla: number };

export const Y_RIEL = 1.78;
/** Dónde se para a descargar, encima del foso de los skips. */
export const X_FOSO = -7.95;
const FIN_VIA = X_FOSO + 0.53;
const MURO = -8.45;                 // hasta donde llega el piso de las tolvas
const PIEDRAS = 26;
/** Lo que marca la báscula con la aguja al final, en kg. */
export const BASCULA = 20000;

/** La carátula de una báscula con su aguja, que al final marca `tope` kg. */
export function armarReloj(taller: Taller, aro: THREE.Material, padre: THREE.Object3D, donde: THREE.Vector3, tope: number, radio = 0.24) {
  const { guardar, poner } = taller;
  const cara = document.createElement('canvas');
  cara.width = cara.height = 128;
  const c = cara.getContext('2d')!;
  c.fillStyle = '#f3efe2';
  c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
  c.strokeStyle = '#1b1f2b';
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * (0.75 + (1.5 * i) / 20);
    c.lineWidth = i % 5 ? 2 : 5;
    c.beginPath();
    c.moveTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
    c.lineTo(64 + Math.cos(a) * (i % 5 ? 48 : 42), 64 + Math.sin(a) * (i % 5 ? 48 : 42));
    c.stroke();
  }
  c.fillStyle = '#1b1f2b';
  c.font = 'bold 21px sans-serif';
  c.textAlign = 'center';
  c.fillText('t', 64, 108);
  const caratula = guardar(new THREE.CanvasTexture(cara));
  caratula.colorSpace = THREE.SRGBColorSpace;
  poner(new THREE.CylinderGeometry(radio * 1.1, radio * 1.1, 0.05, 32).rotateX(Math.PI / 2), aro, padre, donde);
  poner(new THREE.CircleGeometry(radio, 32), guardar(new THREE.MeshBasicMaterial({ map: caratula })), padre, donde.clone().add(v3(0, 0, 0.028)));
  const aguja = poner(
    new THREE.BoxGeometry(radio * 0.83, 0.026, 0.012).translate(radio * 0.31, 0, 0), guardar(new THREE.MeshBasicMaterial({ color: 0xc8321e })), padre, donde.clone().add(v3(0, 0, 0.036)),
  );
  return { aguja, pesar: (kg: number) => { aguja.rotation.z = Math.PI * (1.25 - 1.5 * Math.min(1, kg / tope)); } };
}

export function armarCarro(
  taller: Taller,
  { acero, aceroOscuro, amarillo, concreto, oxido }: Record<'acero' | 'aceroOscuro' | 'amarillo' | 'concreto' | 'oxido', THREE.Material>,
) {
  const { escena, guardar, std, poner, barra } = taller;

  // --- La vía ----------------------------------------------------------------------------
  const via = new THREE.Group();
  escena.add(via);
  const tramo = (alto: number, fondo: number, mat: THREE.Material, y: number, z: number, hasta: number) => {
    const m = poner(new THREE.BoxGeometry(1, alto, fondo), mat, via, v3(0, y, z));
    return { m, hasta };
  };
  const tramos = [
    tramo(1.62, 0.92, concreto, 0.81, 0, MURO),
    tramo(0.06, 0.05, amarillo, 1.59, 0.47, MURO),
    ...[-0.28, 0.28].map((z) => tramo(0.08, 0.05, acero, Y_RIEL - 0.04, z, FIN_VIA)),
  ];
  const durmientes = new THREE.InstancedMesh(guardar(new THREE.BoxGeometry(0.13, 0.06, 0.82)), aceroOscuro, 48);
  guardar(durmientes);
  via.add(durmientes);
  const m4 = new THREE.Matrix4();
  /** Hasta dónde llega la vía por la izquierda; por la derecha siempre termina en el foso. */
  const tender = (desde: number) => {
    tramos.forEach(({ m, hasta }) => { m.scale.x = hasta - desde; m.position.x = (hasta + desde) / 2; });
    durmientes.count = Math.min(48, Math.floor((MURO - desde) / 0.36));
    for (let i = 0; i < durmientes.count; i++) durmientes.setMatrixAt(i, m4.makeTranslation(MURO - 0.12 - i * 0.36, 1.67, 0));
    durmientes.instanceMatrix.needsUpdate = true;
    durmientes.computeBoundingSphere();
  };
  tender(-13);
  // la vía cruza el foso sobre dos largueros y un pórtico
  const foso = new THREE.Group();
  escena.add(foso);
  [-0.28, 0.28].forEach((z) => poner(new THREE.BoxGeometry(FIN_VIA - MURO + 0.2, 0.1, 0.09), aceroOscuro, foso, v3((FIN_VIA + MURO) / 2 - 0.1, 1.65, z)));
  [-0.74, 0.74].forEach((z) => barra(v3(FIN_VIA - 0.03, 0.4, z), v3(FIN_VIA - 0.03, 1.6, z), 0.05, aceroOscuro, foso));
  barra(v3(FIN_VIA - 0.03, 1.57, -0.78), v3(FIN_VIA - 0.03, 1.57, 0.78), 0.05, oxido, foso);
  fundir(foso, [], guardar);
  // la canaleta gira hacia el skip que está abajo
  const canaleta = new THREE.Group();
  canaleta.position.set(X_FOSO - 0.03, 1.62, 0);
  escena.add(canaleta);
  const embudo = new THREE.CylinderGeometry(0.34, 0.24, 0.16, 4, 1, true).rotateY(Math.PI / 4);
  const chapa = std(0x6b7488, { side: THREE.DoubleSide, metalness: 0.6, roughness: 0.45 });
  poner(embudo, chapa, canaleta);
  const caida = new THREE.Group();
  caida.rotation.z = -0.62;
  caida.position.set(0.02, -0.1, 0);
  canaleta.add(caida);
  poner(new THREE.BoxGeometry(0.8, 0.03, 0.34), chapa, caida, v3(0.33, -0.04, 0));
  [-0.17, 0.17].forEach((z) => poner(new THREE.BoxGeometry(0.8, 0.17, 0.03), chapa, caida, v3(0.33, 0.03, z)));
  fundir(caida, [], guardar);

  // --- El carro ---------------------------------------------------------------------------
  const g = new THREE.Group();
  g.position.set(X_FOSO, Y_RIEL, 0);
  escena.add(g);
  const pintura = std(0xd9a441, { side: THREE.DoubleSide, metalness: 0.45, roughness: 0.45 });
  [-1.12, -0.4, 0.42].forEach((x) => [-0.28, 0.28].forEach((z) => {
    poner(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 18), acero, g, v3(x, 0.125, z)).rotation.x = Math.PI / 2;
  }));
  [-0.36, 0.36].forEach((z) => poner(new THREE.BoxGeometry(1.91, 0.11, 0.07), aceroOscuro, g, v3(-0.355, 0.26, z)));
  [-1.28, -0.62, 0.56].forEach((x) => poner(new THREE.BoxGeometry(0.08, 0.1, 0.72), aceroOscuro, g, v3(x, 0.26, 0)));
  // la caja de pesar, apoyada en cuatro celdas
  poner(new THREE.CylinderGeometry(0.66, 0.3, 0.66, 4, 1, true).rotateY(Math.PI / 4), pintura, g, v3(0.02, 0.69, 0));
  [-0.47, 0.47].forEach((z) => poner(new THREE.BoxGeometry(1.0, 0.06, 0.05), aceroOscuro, g, v3(0.02, 1.02, z)));
  [-0.47, 0.51].forEach((x) => poner(new THREE.BoxGeometry(0.05, 0.06, 0.96), aceroOscuro, g, v3(x, 1.02, 0)));
  [[-0.4, -0.36], [0.44, -0.36], [-0.4, 0.36], [0.44, 0.36]].forEach(([x, z]) => barra(v3(x, 0.3, z), v3(x, 0.94, z * 1.2), 0.028, acero, g));
  // la cabina del operador, con la luz prendida
  poner(new THREE.BoxGeometry(0.56, 0.78, 0.7), pintura, g, v3(-0.98, 0.7, 0));
  poner(new THREE.BoxGeometry(0.64, 0.05, 0.78), aceroOscuro, g, v3(-0.98, 1.11, 0));
  const vidrio = guardar(new THREE.MeshBasicMaterial({ color: 0xffe0a6 }));
  poner(new THREE.BoxGeometry(0.4, 0.3, 0.02), vidrio, g, v3(-0.98, 0.84, 0.352));
  poner(new THREE.BoxGeometry(0.02, 0.3, 0.48), vidrio, g, v3(-0.698, 0.84, 0));
  const faro = taller.resplandor(v3(-0.98, 1.2, 0), 0.42, 0xffa52a, 0, g);
  // la carátula de la báscula, de 0 a 20 toneladas
  const reloj = armarReloj(taller, aceroOscuro, g, v3(0.02, 0.5, 0.52), BASCULA);

  // --- Lo que lleva -------------------------------------------------------------------------
  const cama = poner(new THREE.SphereGeometry(0.42, 16, 10), aceroOscuro, g, v3(0.02, 0.86, 0));
  const geoBase = guardar(new THREE.IcosahedronGeometry(1, 0));
  const piedras = Array.from({ length: PIEDRAS }, (_, i) => {
    const m: THREE.Mesh = new THREE.Mesh(geoBase, aceroOscuro);
    const a = i * 2.39996;
    const r = 0.38 * Math.sqrt((i + 0.5) / PIEDRAS);
    m.position.set(0.02 + Math.cos(a) * r, 0.96 + (0.38 - r) * 0.42, Math.sin(a) * r);
    m.rotation.set(i, i * 2, i * 3);
    m.visible = false;
    g.add(m);
    return m;
  });
  const compuertas = [-1, 1].map((lado) => {
    const bisagra = new THREE.Group();
    bisagra.position.set(0.02 + lado * 0.2, 0.36, 0);
    poner(new THREE.BoxGeometry(0.2, 0.03, 0.4), acero, bisagra, v3(-lado * 0.1, 0, 0));
    g.add(bisagra);
    return { bisagra, lado };
  });
  fundir(g, [cama, reloj.aguja, ...piedras], guardar);

  /** Cuánto lleva, de 0 a 1, y de qué es cada piedra. */
  const llenar = (lleno: number, trozoDe: (piedra: number, de: number) => Trozo) => {
    const n = Math.round(lleno * PIEDRAS);
    cama.visible = lleno > 0.04;
    if (cama.visible) {
      cama.material = trozoDe(PIEDRAS >> 1, PIEDRAS).material;
      cama.scale.set(0.9, 0.2 + 0.4 * lleno, 0.9);
      cama.position.y = 0.62 + 0.26 * lleno;
    }
    piedras.forEach((m, i) => {
      m.visible = i < n;
      if (!m.visible) return;
      const t = trozoDe(i, PIEDRAS);
      m.material = t.material;
      m.geometry = t.geo;
      m.scale.setScalar(t.talla * (0.82 + ((i * 7) % 5) * 0.09));
      m.position.y = 0.62 + 0.32 * lleno + (0.4 - Math.hypot(m.position.x - 0.02, m.position.z)) * 0.42;
    });
  };
  return {
    g, tender, llenar, pesar: reloj.pesar,
    /** Las compuertas del fondo, de 0 a 1. */
    abrirFondo: (x: number) => compuertas.forEach(({ bisagra, lado }) => { bisagra.rotation.z = lado * 1.35 * x; }),
    /** Hacia qué skip apunta la canaleta: -1 el de atrás, 1 el de adelante. */
    apuntar: (lado: number) => { canaleta.rotation.y = -lado * 0.72; },
    mover: (x: number, tiempo: number, andando: boolean) => {
      g.position.x = x;
      faro.material.opacity = andando ? 0.35 + 0.65 * Math.max(0, Math.sin(tiempo * 9)) : 0;
    },
  };
}
