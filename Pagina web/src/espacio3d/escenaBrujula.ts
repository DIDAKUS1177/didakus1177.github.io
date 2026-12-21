// La brújula del Risk Compass en 3D: una rosa de los vientos de 16 puntas, una
// por cada indicador de derechos humanos del tablero, con su aguja. Encima flota
// el globo hecho de columnas, que suben y se ponen rojas donde el riesgo del
// indicador elegido es mayor, y alrededor hay un círculo de personas tomadas de
// la mano. Los riesgos salen de un ruido suave: son ilustrativos, no los datos
// del cliente.
import * as THREE from 'three';
import { crearTaller, rodar, v3, type Escena3D, type Montaje, type Rotulo } from './base';
import { compilados } from './comun';

export type ParteBrujula = 'globo' | 'rosa' | 'alto' | 'personas';
export type Brujula3D = Escena3D & { ir: (paso: number) => void };
export const N_INDICADORES = 16;

type Opciones = Montaje<ParteBrujula> & { alIndicador: (i: number) => void };

const RG = 1.55;            // radio del globo
const YG = 2.65;            // altura de su centro
const INCLINA = 0.36;       // inclinación del eje del globo
const R_BISEL = 3.92;       // borde de la brújula
const R_CARA = 3.4;         // donde empieza el bisel
const Y_BISEL = 0.2;
const PISO = -0.32;
const RP = 4.55;            // círculo de personas
const T_INDICADOR = 5.4;    // segundos en cada indicador
const T_BARRIDO = 1.9;      // lo que tarda el globo en pasar de un indicador a otro
const MUY_ALTO = 0.78;

// --- Ruido de valores, igual en cualquier navegador ------------------------------------
const azar = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const curva = (t: number) => t * t * (3 - 2 * t);
const ruido = (x: number, y: number, z: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const u = curva(x - xi), v = curva(y - yi), w = curva(z - zi);
  const c = (dx: number, dy: number, dz: number) => azar(xi + dx, yi + dy, zi + dz);
  const l = THREE.MathUtils.lerp;
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
};
const fbm = (x: number, y: number, z: number) =>
  ruido(x, y, z) * 0.57 + ruido(x * 2.1 + 5.2, y * 2.1 + 1.3, z * 2.1 + 7.7) * 0.29 + ruido(x * 4.3 + 9.1, y * 4.3 + 2.8, z * 4.3 + 4.4) * 0.14;

/** Riesgo ilustrativo (0 a 1) de un punto del globo para el indicador k; `comun` es la parte que comparten todos. */
const riesgo = (p: THREE.Vector3, k: number, comun: number) => {
  const propio = fbm(p.x * 2.5 + k * 5.17, p.y * 2.5 - k * 1.91, p.z * 2.5 + k * 3.33);
  return THREE.MathUtils.clamp((0.35 * comun + 0.65 * propio - 0.5) * 3.1 + 0.46, 0, 1);
};

// Escala de color del tablero: bajo, medio, alto y muy alto
const PARADAS: [number, THREE.Color][] = [
  [0, new THREE.Color(0x0f766e)],
  [0.3, new THREE.Color(0x2dd4bf)],
  [0.5, new THREE.Color(0xfacc15)],
  [0.66, new THREE.Color(0xfb923c)],
  [0.82, new THREE.Color(0xef4444)],
  [1, new THREE.Color(0xc0262d)],
];
const rampa = (v: number, salida: THREE.Color) => {
  let i = 1;
  while (i < PARADAS.length - 1 && PARADAS[i][0] < v) i++;
  const [a, ca] = PARADAS[i - 1];
  const [b, cb] = PARADAS[i];
  return salida.lerpColors(ca, cb, THREE.MathUtils.clamp((v - a) / (b - a), 0, 1));
};
const altura = (v: number) => 0.012 + 0.48 * Math.pow(THREE.MathUtils.smoothstep(v, 0.28, 1), 1.7);

// Dirección de la punta k de la rosa (0 = norte, hacia el fondo; giran como el reloj)
const rumbo = (k: number) => {
  const a = (k * Math.PI * 2) / N_INDICADORES;
  return v3(Math.sin(a), 0, -Math.cos(a));
};

function cargarMascara(): Promise<ImageData | null> {
  return new Promise((listo) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (!g) { listo(null); return; }
      g.drawImage(img, 0, 0);
      listo(g.getImageData(0, 0, img.width, img.height));
    };
    img.onerror = () => listo(null);
    img.src = '/planetas/tierra.png';
  });
}

/** Lienzo cuadrado para pintar una textura a mano. */
function pintura(lado: number, pintar: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = lado;
  const g = c.getContext('2d');
  if (g) pintar(g);
  return c;
}

export function crearBrujula({ alIndicador, ...montaje }: Opciones): Brujula3D | null {
  const taller = crearTaller(montaje.contenedor);
  if (!taller) return null;
  const { escena, camara, guardar, std, poner, foco, resplandor, tactil } = taller;
  escena.environmentIntensity = 0.55;

  // estado de la animación
  let indicador = 0;
  let tiempo = 0;
  let enIndicador = 0;            // segundos desde el último cambio
  let angulo = 0;                 // de la aguja (no se reinicia al dar la vuelta)
  let velocidad = 0;
  let meta = 0;
  let espera = 0;
  let barriendo = true;           // el globo todavía está cambiando de indicador
  let vivo = true;

  // piezas sueltas para no crear objetos en cada cuadro
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qGiro = new THREE.Quaternion();
  const qMundo = new THREE.Quaternion();
  const arribaY = v3(0, 1, 0);
  const pos = v3();
  const esc = v3();
  const nrm = v3();
  const color = new THREE.Color();

  // --- Base, cara y bisel de la brújula ----------------------------------------------------
  const laton = std(0xb8925a, { metalness: 0.85, roughness: 0.32 });
  poner(new THREE.CylinderGeometry(R_BISEL + 0.1, R_BISEL + 0.18, 0.22, 96), std(0x1d2438, { metalness: 0.2, roughness: 0.7 }), escena, v3(0, PISO + 0.11, 0));
  const pared = Y_BISEL - (PISO + 0.22);
  poner(new THREE.CylinderGeometry(R_BISEL, R_BISEL, pared, 96, 1, true), laton, escena, v3(0, PISO + 0.22 + pared / 2, 0));
  // la pared de adentro se ve por dentro
  poner(new THREE.CylinderGeometry(R_CARA, R_CARA, Y_BISEL, 96, 1, true), std(0x8a6a3c, { metalness: 0.8, roughness: 0.4, side: THREE.BackSide }), escena, v3(0, Y_BISEL / 2, 0));

  // la cara: azul noche con círculos y rayitas finas
  const texCara = guardar(new THREE.CanvasTexture(pintura(1024, (g) => {
    const c = 512;
    const k = 512 / R_CARA;
    const fondo = g.createRadialGradient(c, c, 0, c, c, 512);
    fondo.addColorStop(0, '#16223f');
    fondo.addColorStop(1, '#0b1226');
    g.fillStyle = fondo;
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(214,186,128,0.55)';
    [0.9, 1.6, 2.35, 3.05, 3.3].forEach((r, i) => {
      g.lineWidth = i === 4 ? 3 : 1.5;
      g.beginPath();
      g.arc(c, c, r * k, 0, Math.PI * 2);
      g.stroke();
    });
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      const largo = i % 8 === 0 ? 0.2 : 0.09;
      g.lineWidth = i % 8 === 0 ? 2.5 : 1.2;
      g.beginPath();
      g.moveTo(c + Math.sin(a) * 3.3 * k, c - Math.cos(a) * 3.3 * k);
      g.lineTo(c + Math.sin(a) * (3.3 - largo) * k, c - Math.cos(a) * (3.3 - largo) * k);
      g.stroke();
    }
  })));
  texCara.colorSpace = THREE.SRGBColorSpace;
  texCara.anisotropy = 4;
  const cara = new THREE.CircleGeometry(R_CARA, 96);
  cara.rotateX(-Math.PI / 2);
  poner(cara, std(0xffffff, { map: texCara, metalness: 0.15, roughness: 0.55 }), escena, v3(0, 0.002, 0));

  // el bisel: latón con los números de los 16 indicadores, cada uno frente a su punta
  const texBisel = guardar(new THREE.CanvasTexture(pintura(1024, (g) => {
    const c = 512;
    const k = 512 / R_BISEL;
    g.fillStyle = '#d9bc84';
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = '#3b2a12';
    g.strokeStyle = '#5a4220';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 36px Inter, Arial, sans-serif';
    const medio = (R_CARA + R_BISEL) / 2;
    for (let i = 0; i < N_INDICADORES; i++) {
      const a = (i / N_INDICADORES) * Math.PI * 2;
      g.save();
      g.translate(c + Math.sin(a) * medio * k, c - Math.cos(a) * medio * k);
      g.rotate(a);
      g.fillText(String(i + 1).padStart(2, '0'), 0, 0);
      g.restore();
      const b = a + Math.PI / N_INDICADORES;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(c + Math.sin(b) * (R_CARA + 0.06) * k, c - Math.cos(b) * (R_CARA + 0.06) * k);
      g.lineTo(c + Math.sin(b) * (R_BISEL - 0.06) * k, c - Math.cos(b) * (R_BISEL - 0.06) * k);
      g.stroke();
    }
  })));
  texBisel.colorSpace = THREE.SRGBColorSpace;
  texBisel.anisotropy = 4;
  const bisel = new THREE.RingGeometry(R_CARA, R_BISEL, 128, 1);
  bisel.rotateX(-Math.PI / 2);
  poner(bisel, std(0xffffff, { map: texBisel, metalness: 0.75, roughness: 0.38 }), escena, v3(0, Y_BISEL, 0));

  // la casilla del indicador activo se enciende y sigue a la aguja
  const paso = (Math.PI * 2) / N_INDICADORES;
  const casillaGeo = new THREE.RingGeometry(R_CARA + 0.02, R_BISEL - 0.02, 12, 1, Math.PI / 2 - paso / 2 + 0.02, paso - 0.04);
  casillaGeo.rotateX(-Math.PI / 2);
  const casilla = poner(casillaGeo, guardar(new THREE.MeshBasicMaterial({
    color: 0x2dd4bf, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
  })), escena, v3(0, Y_BISEL + 0.006, 0));

  // --- La rosa: 16 puntas con su arista, mitad clara y mitad oscura ------------------------
  const MARFIL = new THREE.Color(0xf1e8d2);
  const PETROLEO = new THREE.Color(0x1d5d6b);
  const puntas = Array.from({ length: N_INDICADORES }, (_, k) => {
    const nivel = k % 4 === 0 ? 0 : k % 2 === 0 ? 1 : 2;
    const largo = [3.12, 2.42, 1.78][nivel];
    const ancho = [0.25, 0.18, 0.13][nivel];
    const alto = [0.17, 0.13, 0.09][nivel];
    const y0 = [0.012, 0.007, 0.003][nivel];
    const d = rumbo(k);
    const lado = v3(-d.z, 0, d.x);                       // a la derecha de la punta
    const cima = v3(0, y0 + alto, 0);
    const punta = d.clone().multiplyScalar(largo).setY(y0);
    const der = d.clone().multiplyScalar(ancho * 0.6).addScaledVector(lado, ancho).setY(y0);
    const izq = d.clone().multiplyScalar(ancho * 0.6).addScaledVector(lado, -ancho).setY(y0);
    const geo = new THREE.BufferGeometry().setFromPoints([cima, der, punta, cima, punta, izq]);
    const colores = new Float32Array(18);
    [0, 1, 2].forEach((i) => colores.set([MARFIL.r, MARFIL.g, MARFIL.b], i * 3));
    [3, 4, 5].forEach((i) => colores.set([PETROLEO.r, PETROLEO.g, PETROLEO.b], i * 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));
    geo.computeVertexNormals();
    const mat = std(0xffffff, { vertexColors: true, metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide, emissive: 0x2dd4bf, emissiveIntensity: 0 });
    poner(geo, mat);
    return { mat, largo };
  });
  const brilloPunta = resplandor(v3(0, 0.3, -3), 1.1, 0x2dd4bf, 0.8);

  // --- La aguja ------------------------------------------------------------------------------
  const aguja = new THREE.Group();
  aguja.position.y = 0.36;
  escena.add(aguja);
  const rombo = (largo: number, tono: number, emisivo: number) => {
    const cima = v3(0, 0.07, 0), bajo = v3(0, -0.03, 0), tip = v3(0, 0, -largo);
    const der = v3(0.17, 0, 0), izq = v3(-0.17, 0, 0);
    const geo = new THREE.BufferGeometry().setFromPoints([
      cima, der, tip, cima, tip, izq, bajo, tip, der, bajo, izq, tip,
    ]);
    geo.computeVertexNormals();
    poner(geo, std(tono, { metalness: 0.6, roughness: 0.3, emissive: emisivo, emissiveIntensity: 0.55, side: THREE.DoubleSide }), aguja);
  };
  rombo(2.75, 0x22c3ad, 0x0d8f7f);
  rombo(-1.9, 0xd6dbe4, 0x000000);
  poner(new THREE.CylinderGeometry(0.22, 0.25, 0.14, 32), laton, aguja, v3(0, 0.02, 0));
  poner(new THREE.SphereGeometry(0.11, 20, 12), laton, aguja, v3(0, 0.1, 0));
  poner(new THREE.CylinderGeometry(0.05, 0.07, 0.36, 12), laton, escena, v3(0, 0.18, 0));

  // haz de luz tenue entre la aguja y el globo
  const uHaz = { uTiempo: { value: 0 } };
  const largoHaz = YG - RG - 0.4;
  poner(new THREE.CylinderGeometry(0.75, 0.28, largoHaz, 40, 1, true), guardar(new THREE.ShaderMaterial({
    uniforms: uHaz, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTiempo;
      varying vec2 vUv;
      void main() {
        float a = (1.0 - vUv.y) * 0.5 + vUv.y * 0.2;
        a *= 0.75 + 0.25 * sin(vUv.y * 18.0 - uTiempo * 3.0);
        gl_FragColor = vec4(0.18, 0.83, 0.75, a * 0.22);
      }`,
  })), escena, v3(0, 0.4 + largoHaz / 2, 0));

  // --- El globo ------------------------------------------------------------------------------
  const globo = new THREE.Group();
  globo.position.y = YG;
  globo.rotation.z = INCLINA;
  escena.add(globo);
  const giro = new THREE.Group();
  globo.add(giro);
  poner(new THREE.SphereGeometry(RG * 0.996, 64, 40), std(0x0d1b36, { metalness: 0.2, roughness: 0.55, emissive: 0x061020 }), giro);
  // meridianos y paralelos
  const reja: THREE.Vector3[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    const punto = (b: number) => v3(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)).multiplyScalar(RG * 1.002);
    for (let j = 0; j < 48; j++) reja.push(punto((j / 48) * Math.PI * 2), punto(((j + 1) / 48) * Math.PI * 2));
  }
  [-60, -30, 0, 30, 60].forEach((lat) => {
    const y = Math.sin(THREE.MathUtils.degToRad(lat)), r = Math.cos(THREE.MathUtils.degToRad(lat));
    const punto = (b: number) => v3(Math.cos(b) * r, y, Math.sin(b) * r).multiplyScalar(RG * 1.002);
    for (let j = 0; j < 64; j++) reja.push(punto((j / 64) * Math.PI * 2), punto(((j + 1) / 64) * Math.PI * 2));
  });
  giro.add(new THREE.LineSegments(
    guardar(new THREE.BufferGeometry().setFromPoints(reja)),
    guardar(new THREE.LineBasicMaterial({ color: 0x3fb8c9, transparent: true, opacity: 0.16 })),
  ));
  // halo de atmósfera
  globo.add(new THREE.Mesh(
    guardar(new THREE.SphereGeometry(RG * 1.12, 48, 32)),
    guardar(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vN; varying vec3 vV;
        void main() {
          float g = pow(clamp(1.0 + dot(vN, vV) * 1.4, 0.0, 1.0), 2.2);
          gl_FragColor = vec4(0.17, 0.8, 0.75, g * 0.5);
        }`,
    })),
  ));
  foco(0x2dd4bf, 3, 7, v3(-2.2, YG + 1.6, 2.4));

  // anillo que recorre el globo de norte a sur cuando cambia el indicador
  const barrido = poner(new THREE.TorusGeometry(1, 0.012, 6, 96), guardar(new THREE.MeshBasicMaterial({
    color: 0x7ff5e3, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  })), globo);
  barrido.rotation.x = Math.PI / 2;

  // Columnas: una por punto de tierra firme; se arman cuando llega el mapa
  type Columnas = {
    malla: THREE.InstancedMesh;
    n: number;
    normal: Float32Array;        // dirección de cada una (unitaria)
    giroPropio: Float32Array;
    demora: Float32Array;        // 0 en el polo norte, 1 al sur: el cambio baja como un barrido
    valores: Float32Array;       // riesgo de cada columna en cada indicador
    actual: Float32Array;
    desde: Float32Array;
  };
  let columnas: Columnas | null = null;
  const radioCol = tactil ? 0.03 : 0.025;

  // u: avance del barrido (de 0 a 1)
  const pintarColumnas = (u: number) => {
    const c = columnas;
    if (!c) return;
    for (let i = 0; i < c.n; i++) {
      const t = curva(THREE.MathUtils.clamp((u - c.demora[i] * 0.55) / 0.45, 0, 1));
      const v = c.desde[i] + (c.valores[i * N_INDICADORES + indicador] - c.desde[i]) * t;
      c.actual[i] = v;
      nrm.set(c.normal[i * 3], c.normal[i * 3 + 1], c.normal[i * 3 + 2]);
      q.setFromUnitVectors(arribaY, nrm).multiply(qGiro.setFromAxisAngle(arribaY, c.giroPropio[i]));
      pos.copy(nrm).multiplyScalar(RG * 0.995);
      esc.set(radioCol, altura(v) + Math.sin(t * Math.PI) * 0.05, radioCol);
      c.malla.setMatrixAt(i, m4.compose(pos, q, esc));
      c.malla.setColorAt(i, rampa(v, color));
    }
    c.malla.instanceMatrix.needsUpdate = true;
    if (c.malla.instanceColor) c.malla.instanceColor.needsUpdate = true;
  };

  // La columna más alta de las que miran a la cámara, para su rótulo
  const alto = { punto: v3(), hay: false };
  const haciaCamara = v3();
  const buscarAlto = () => {
    const c = columnas;
    if (!c) return;
    giro.updateWorldMatrix(true, false);
    giro.getWorldQuaternion(qMundo);
    haciaCamara.copy(camara.position).sub(globo.position).normalize();
    let mejor = -1, valor = MUY_ALTO - 0.02;
    for (let i = 0; i < c.n; i++) {
      if (c.actual[i] <= valor) continue;
      nrm.set(c.normal[i * 3], c.normal[i * 3 + 1], c.normal[i * 3 + 2]).applyQuaternion(qMundo);
      if (nrm.dot(haciaCamara) < 0.55 || nrm.y < -0.2) continue;
      mejor = i;
      valor = c.actual[i];
    }
    alto.hay = mejor >= 0;
    if (alto.hay) {
      nrm.set(c.normal[mejor * 3], c.normal[mejor * 3 + 1], c.normal[mejor * 3 + 2]);
      alto.punto.copy(giro.localToWorld(nrm.multiplyScalar(RG + altura(c.actual[mejor]))));
    }
  };

  cargarMascara().then((mascara) => {
    if (!vivo || !mascara) return;
    const total = tactil ? 8500 : 13000;
    const dorado = Math.PI * (3 - Math.sqrt(5));
    const puntos: THREE.Vector3[] = [];
    for (let i = 0; i < total; i++) {
      const y = 1 - (2 * (i + 0.5)) / total;
      if (y < -0.86) break;                                     // sin la Antártida
      const r = Math.sqrt(1 - y * y);
      const p = v3(Math.cos(dorado * i) * r, y, Math.sin(dorado * i) * r);
      const lat = Math.asin(y), lon = Math.atan2(p.x, p.z);
      const px = Math.floor((lon / (Math.PI * 2) + 0.5) * mascara.width) % mascara.width;
      const py = Math.min(mascara.height - 1, Math.floor((0.5 - lat / Math.PI) * mascara.height));
      if (mascara.data[(py * mascara.width + px) * 4] > 127) puntos.push(p);
    }
    const n = puntos.length;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1);
    geo.translate(0, 0.5, 0);
    const mat = std(0xffffff, { metalness: 0.15, roughness: 0.5, flatShading: true });
    // cada columna brilla un poco con su propio color
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance += vColor.rgb * 0.32;\n#endif',
      );
    };
    const malla = new THREE.InstancedMesh(guardar(geo), mat, n);
    malla.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    malla.frustumCulled = false;
    const c: Columnas = {
      malla, n,
      normal: new Float32Array(n * 3),
      giroPropio: new Float32Array(n),
      demora: new Float32Array(n),
      valores: new Float32Array(n * N_INDICADORES),
      actual: new Float32Array(n),
      desde: new Float32Array(n),
    };
    puntos.forEach((p, i) => {
      c.normal.set([p.x, p.y, p.z], i * 3);
      c.giroPropio[i] = azar(i, 7, 3) * Math.PI;
      c.demora[i] = THREE.MathUtils.clamp((1 - p.y) / 1.86, 0, 1);
      const comun = fbm(p.x * 1.7 + 3.1, p.y * 1.7 + 7.7, p.z * 1.7 + 1.3);
      for (let k = 0; k < N_INDICADORES; k++) c.valores[i * N_INDICADORES + k] = riesgo(p, k, comun);
      c.actual[i] = c.desde[i] = c.valores[i * N_INDICADORES + indicador];
    });
    malla.setColorAt(0, color);
    malla.visible = false;
    giro.add(malla);
    columnas = c;
    pintarColumnas(1);
    buscarAlto();
    // llegan cuando la escena ya compiló: se muestran cuando su sombreador esté listo
    const { renderer } = taller;
    return compilados(renderer, renderer.compile(malla, camara, escena), () => vivo).then((ok) => {
      malla.visible = ok;
      bucle.pedir();
    });
  });

  // --- Personas tomadas de la mano --------------------------------------------------------------
  const N_P = tactil ? 24 : 32;
  const ROPA = [0x2dd4bf, 0xf59e0b, 0xf472b6, 0x60a5fa, 0xa3e635, 0xc084fc, 0xfb7185, 0x38bdf8, 0xfacc15, 0x34d399];
  const ropaMat = std(0xffffff, { metalness: 0.05, roughness: 0.62 });
  const pielMat = std(0xeadfcd, { roughness: 0.55, metalness: 0.02 });
  const instancias = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
    const m = new THREE.InstancedMesh(guardar(geo), mat, n);
    m.frustumCulled = false;
    escena.add(m);
    return m;
  };
  const piernas = instancias(new THREE.CylinderGeometry(0.036, 0.032, 0.36, 8).translate(0, 0.18, 0), std(0x334155, { roughness: 0.7, metalness: 0.05 }), N_P * 2);
  const torsos = instancias(new THREE.CapsuleGeometry(0.09, 0.2, 4, 12), ropaMat, N_P);
  const cabezas = instancias(new THREE.SphereGeometry(0.08, 16, 12), pielMat, N_P);
  const brazos = instancias(new THREE.CylinderGeometry(0.03, 0.026, 1, 8), ropaMat, N_P * 2);
  const manos = instancias(new THREE.SphereGeometry(0.036, 10, 8), pielMat, N_P);
  brazos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  manos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const uno = v3(1, 1, 1);
  const gente = Array.from({ length: N_P }, (_, i) => {
    const a = (i / N_P) * Math.PI * 2 + 0.1;
    const fuera = v3(Math.sin(a), 0, -Math.cos(a));
    const lado = v3(Math.cos(a), 0, Math.sin(a));
    const base = fuera.clone().multiplyScalar(RP).setY(PISO);
    const mira = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), fuera);
    const ropa = new THREE.Color(ROPA[i % ROPA.length]);
    piernas.setMatrixAt(i * 2, m4.compose(pos.copy(base).addScaledVector(lado, -0.055), mira, uno));
    piernas.setMatrixAt(i * 2 + 1, m4.compose(pos.copy(base).addScaledVector(lado, 0.055), mira, uno));
    torsos.setMatrixAt(i, m4.compose(pos.copy(base).setY(PISO + 0.53), mira, uno));
    torsos.setColorAt(i, ropa);
    cabezas.setMatrixAt(i, m4.compose(pos.copy(base).setY(PISO + 0.82), mira, uno));
    brazos.setColorAt(i * 2, ropa);
    brazos.setColorAt(i * 2 + 1, ropa);
    return { a, fuera, lado, base };
  });
  const hombro = v3(), mano = v3(), dirBrazo = v3();
  // del hombro (a un lado de la persona) hasta la mano que comparte con su vecina
  const brazo = (quien: (typeof gente)[number], lado: number, k: number) => {
    hombro.copy(quien.base).addScaledVector(quien.lado, 0.105 * lado).setY(PISO + 0.66);
    dirBrazo.subVectors(mano, hombro);
    const largo = dirBrazo.length();
    q.setFromUnitVectors(arribaY, dirBrazo.normalize());
    brazos.setMatrixAt(k, m4.compose(pos.copy(hombro).addScaledVector(dirBrazo, largo / 2), q, esc.set(1, largo, 1)));
  };
  // las manos suben en una ola que le da la vuelta al círculo
  const ponerBrazos = (fase: number) => {
    for (let i = 0; i < N_P; i++) {
      const p = gente[i], s = gente[(i + 1) % N_P];
      const medio = (p.a + s.a + (i === N_P - 1 ? Math.PI * 2 : 0)) / 2;
      const ola = Math.pow(Math.max(0, Math.cos(medio - fase)), 10);
      mano.addVectors(p.base, s.base).multiplyScalar(0.5).setY(PISO + 0.4 + 0.44 * ola);
      manos.setMatrixAt(i, m4.makeTranslation(mano.x, mano.y, mano.z));
      brazo(p, 1, i * 2);
      brazo(s, -1, ((i + 1) % N_P) * 2 + 1);
    }
    brazos.instanceMatrix.needsUpdate = true;
    manos.instanceMatrix.needsUpdate = true;
  };

  taller.suelo(11, PISO);

  // --- Animación ---------------------------------------------------------------------------------
  const elegir = (nuevo: number, avance: number) => {
    if (columnas) columnas.desde.set(columnas.actual);
    indicador = ((nuevo % N_INDICADORES) + N_INDICADORES) % N_INDICADORES;
    meta += avance * paso;
    enIndicador = 0;
    barriendo = true;
    alIndicador(indicador);
  };

  const avanzar = (dt: number) => {
    tiempo += dt;
    enIndicador += dt;
    if (dt > 0 && enIndicador > T_INDICADOR) elegir(indicador + 1, 1);
    const quieto = montaje.pausado();

    // la aguja busca su punta con un poco de vaivén, como una brújula de verdad
    if (quieto) {
      angulo = meta;
      velocidad = 0;
    } else {
      const h = Math.min(dt, 0.05);
      velocidad += ((meta - angulo) * 26 - velocidad * 4.4) * h;
      angulo += velocidad * h;
    }
    aguja.rotation.y = -angulo;
    casilla.rotation.y = -meta;
    puntas.forEach((p, k) => {
      const brillo = k === indicador ? 0.9 : 0;
      p.mat.emissiveIntensity += (brillo - p.mat.emissiveIntensity) * (quieto ? 1 : Math.min(1, dt * 5));
    });
    brilloPunta.position.copy(rumbo(indicador)).multiplyScalar(puntas[indicador].largo).setY(0.3);
    brilloPunta.material.opacity = 0.55 + 0.25 * Math.sin(tiempo * 4);

    giro.rotation.y = tiempo * 0.11;
    globo.position.y = YG + Math.sin(tiempo * 0.9) * 0.05;
    uHaz.uTiempo.value = tiempo;

    const u = quieto ? 1 : enIndicador / T_BARRIDO;
    if (barriendo && columnas) {
      pintarColumnas(Math.min(1, u));
      if (u >= 1) barriendo = false;
    }
    const frente = u / 0.55 + 0.04;
    const y = 1 - Math.min(1, frente) * 1.86;
    barrido.position.y = RG * y;
    barrido.scale.setScalar(RG * Math.sqrt(Math.max(0.02, 1 - y * y)) * 1.06);
    barrido.material.opacity = quieto || frente > 1 ? 0 : 0.9 * Math.min(1, frente * 6) * Math.min(1, (1 - frente) * 6);

    ponerBrazos(tiempo * 0.9);

    espera -= dt;
    if (espera <= 0 || quieto) {
      espera = 0.25;
      buscarAlto();
    }
  };

  // la persona que queda más de frente a la cámara
  const deFrente = () => {
    let mejor = gente[0], d = -Infinity;
    gente.forEach((g) => {
      const v = g.fuera.x * camara.position.x + g.fuera.z * camara.position.z;
      if (v > d) { d = v; mejor = g; }
    });
    return mejor;
  };

  const rotulos: Rotulo<ParteBrujula>[] = [
    { parte: 'globo', punto: () => v3(-RG * 0.94, globo.position.y + RG * 0.3, 0.3), dx: -46, dy: -6 },
    {
      parte: 'rosa',
      punto: () => rumbo(indicador).multiplyScalar(puntas[indicador].largo * 0.92).setY(0.2),
      get dx() { return Math.sin(meta) < -0.15 ? -48 : 48; },
      dy: 26,
    },
    { parte: 'alto', punto: () => alto.punto, dx: 52, dy: -34, opacidad: () => (alto.hay && columnas?.malla.visible ? 1 : 0) },
    { parte: 'personas', punto: () => deFrente().base.clone().setY(PISO + 0.9), dx: 56, dy: -42 },
  ];

  const bucle = rodar(taller, montaje, {
    nombre: 'brujula',
    // las personas del frente quedan más cerca de la cámara y bajan en la imagen:
    // el centro se corre hacia ellas para que quepan junto con el globo
    encuadre: {
      objetivo: v3(0, 1.1, 0.4),
      medioAlto: 4.2,
      medioAncho: (aspecto) => (aspecto < 1.1 ? 4.85 : 5.7),
      azimut: 0.32,
      elevacion: 0.4,
      vaiven: 0.16,
      limite: 0.9,
    },
    rotulos,
    avanzar,
    estado: () => {
      const bandas = [0, 0, 0, 0];
      if (columnas) {
        for (let i = 0; i < columnas.n; i++) {
          const v = columnas.actual[i];
          bandas[v < 0.42 ? 0 : v < 0.6 ? 1 : v < MUY_ALTO ? 2 : 3]++;
        }
      }
      return {
        indicador, angulo, meta, enIndicador,
        columnas: columnas?.n ?? 0,
        bandas: bandas.map((b) => (columnas ? Math.round((b / columnas.n) * 100) : 0)),
        alto: alto.hay,
      };
    },
  });

  ponerBrazos(0);
  alIndicador(indicador);
  avanzar(0);

  return {
    lista: bucle.lista,
    destruir: () => { vivo = false; bucle.destruir(); },
    ir: (salto) => {
      elegir(indicador + salto, salto);
      if (montaje.pausado()) avanzar(0);
      bucle.pedir();
    },
  };
}
