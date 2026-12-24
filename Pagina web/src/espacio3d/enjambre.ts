// El enjambre del inicio: las mismas partículas forman el anillo de la foto, una
// tubería a la que le miden el espesor, una alcaldía que recibe pagos y un globo con
// los tres países. Cambia de una figura a otra con el desplazamiento de la página.
//
// `paso` va de 0 a 3, uno por figura; entre dos números las partículas van en camino.
// Dónde va cada una en cada figura lo decide figuras.ts.
import * as THREE from 'three';
import { crearMedidor, crearRender, preparar, prepararEntorno, vigilarVista } from './comun';
import { crearEmblemas } from './emblemas';
import { CASAS, CIUDADES, MASTIL, MERIDIANO, PUERTA, TUBO, alcaldia, anillo, globo, picado, tuberia } from './figuras';
import { sembrado, type Nube } from './obra';

export type Rotulo = 'emblema' | 'sonda' | 'corrosion' | 'casa' | 'pago' | 'alcaldia' | 'mexico' | 'colombia' | 'espana';
export type Enjambre = { destruir: () => void; lista: Promise<boolean> };

type Opciones = {
  contenedor: HTMLElement;
  /** La foto dentro del contenedor: centro y radio, en px. */
  foto: () => { x: number; y: number; r: number };
  /** En celular, entre qué alturas (px) cabe cada figura sin tocar el texto; null en computador. */
  zona: (figura: number) => { arriba: number; abajo: number } | null;
  /** En qué figura va la lectura (0 a 3, con decimales entre una y otra). */
  destino: () => number;
  /** Avisa por dónde va, para desvanecer la foto. */
  alMover: (paso: number) => void;
  etiqueta: (id: Rotulo) => HTMLElement | null;
  /** Los nombres de los cuatro emblemas, en el idioma de la página. */
  emblemas: () => string[];
  pausado: () => boolean;
};

const FOV = 28;
const ALTO = 10;                                  // lo que mide de alto la vista, en unidades
const INCLINACION = 0.48;
const LADEO = -0.3;
const ORBITA = 1.95;
const TAMANO_EMBLEMA = 0.34;
const TONOS = { a: '#6ea8ff', b: '#5eead4', c: '#ff9a4d' };

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const salida = (t: number) => 1 - Math.pow(1 - limitar(t, 0, 1), 3);

/** El mapa de tierra firme; sin él, el globo queda liso. */
const mapaFirme = () => new Promise<ImageData | null>((listo) => {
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

const VERTICES = /* glsl */ `
#define PI 3.14159265
attribute vec4 aA0; attribute vec4 aB0;
attribute vec4 aA1; attribute vec4 aB1;
attribute vec4 aA2; attribute vec4 aB2;
attribute vec4 aA3; attribute vec4 aB3;
attribute vec4 aAzar;
uniform mat4 uM[4];
uniform float uPaso, uTiempo, uEntrada, uPx, uSonda, uAspecto, uEmpuje;
uniform vec2 uRaton;
uniform vec3 uCasas[5];
uniform vec3 uPuerta, uMastil;
uniform vec3 uCiudad[3];
uniform vec3 uColorA, uColorB, uColorC;
varying vec3 vColor;
varying float vAlfa;

struct Parte { vec3 p; float tam; float alfa; float tono; };

// Lo que mira hacia atrás se apaga: sin eso, el frente y el fondo se confunden
float deFrente(mat4 m, vec3 n, vec3 p) {
  float f = dot(normalize(mat3(m) * n), normalize(cameraPosition - p));
  return 0.04 + 0.96 * smoothstep(-0.05, 0.32, f);
}

Parte anillo() {
  float r = aA0.x;
  float ang = aA0.y + uTiempo * 0.62 * pow(r, -1.5);     // adentro van más rápido
  vec3 l = vec3(cos(ang) * r, aA0.z, sin(ang) * r);
  return Parte((uM[0] * vec4(l, 1.0)).xyz, aB0.x, aB0.y, aA0.w);
}

Parte tuberia() {
  float tipo = aA1.w;
  vec3 l = aA1.xyz;
  vec3 n = vec3(0.0);
  float tam = aB1.x, a = aB1.y;
  if (tipo < 0.5) n = vec3(0.0, l.yz);
  else if (tipo < 1.5) n = vec3(0.0, -l.yz);
  else if (tipo < 2.5) n = vec3(0.0);
  else if (tipo < 3.5) l += vec3(uSonda, TUBO_FUERA, 0.0);
  else if (tipo < 4.5) {
    // el pulso baja por la pared, rebota en la cara de adentro y vuelve
    float u = fract(aB1.w + uTiempo * 0.75);
    float d = (1.0 - abs(2.0 * u - 1.0)) * (TUBO_FUERA - TUBO_DENTRO);
    l = vec3(uSonda + sin(aA1.x) * d * 1.5, TUBO_FUERA - cos(aA1.x) * d, aA1.z);
    a *= smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
  } else {
    l.x = mod(l.x + uTiempo * (0.55 + aB1.w * 0.6) + TUBO_LARGO, 2.0 * TUBO_LARGO) - TUBO_LARGO;
    a *= smoothstep(TUBO_LARGO, TUBO_LARGO - 0.7, abs(l.x));
  }
  if (tipo < 2.5) {
    // la franja que está bajo la sonda se enciende
    float g = exp(-(l.x - uSonda) * (l.x - uSonda) * 9.0);
    tam *= 1.0 + g * 0.7;
    a = min(1.0, a * (0.82 + g));
  }
  vec3 p = (uM[1] * vec4(l, 1.0)).xyz;
  if (tipo < 1.5) a *= deFrente(uM[1], n, p);
  return Parte(p, tam, a, aB1.z);
}

Parte alcaldia() {
  float tipo = aA2.w;
  vec3 l = aA2.xyz;
  float tam = aB2.x, a = aB2.y;
  if (tipo > 1.5) {
    // un pago: sale de una casa, sube y entra por la puerta
    vec3 casa = uCasas[int(aA2.x + 0.5)];
    float u = fract(aA2.y + uTiempo * (0.1 + 0.05 * aB2.w));
    vec3 cima = mix(casa, uPuerta, 0.5) + vec3(0.0, 1.75, 0.25);
    l = mix(mix(casa, cima, u), mix(cima, uPuerta, u), u);
    l += (aAzar.xyz - 0.5) * 0.12 * sin(PI * u);
    a *= smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.9, u);
    tam *= 0.8 + 0.6 * sin(PI * u);
  } else if (tipo > 0.5) {
    float u = l.x - uMastil.x;
    l.z += sin(u * 8.0 - uTiempo * 4.2) * 0.11 * u;
    l.y += sin(u * 6.0 - uTiempo * 3.1) * 0.05 * u;
  }
  return Parte((uM[2] * vec4(l, 1.0)).xyz, tam, a, aB2.z);
}

Parte globo() {
  float tipo = aA3.w;
  vec3 l = aA3.xyz;
  float tam = aB3.x, a = aB3.y;
  vec3 n = l;
  if (tipo > 2.5) {
    float r = aA3.x;
    float ang = aA3.y + uTiempo * 0.1;
    l = vec3(cos(ang) * r, aA3.z, sin(ang) * r);
    // el aro pasa por delante y por detrás del globo
    vec3 q = (uM[3] * vec4(l, 1.0)).xyz;
    vec2 d = q.xy - uM[3][3].xy;
    float radio = length(uM[3][0].xyz);
    if (q.z < uM[3][3].z && length(d) < radio) a = 0.0;
    return Parte(q, tam, a, aB3.z);
  }
  if (tipo > 1.5) {
    vec3 c = uCiudad[int(aA3.x + 0.5)];
    vec3 t1 = normalize(cross(c, vec3(0.0, 1.0, 0.0)));
    vec3 t2 = cross(c, t1);
    float r = fract(aA3.z + uTiempo * 0.35);
    l = normalize(c + (cos(aA3.y) * t1 + sin(aA3.y) * t2) * r * 0.16) * 1.012;
    a *= 1.0 - r;
    n = l;
  } else if (tipo > 0.5) {
    int i = int(aA3.x + 0.5);
    vec3 p0 = uCiudad[i];
    vec3 p1 = i == 0 ? uCiudad[1] : i == 1 ? uCiudad[2] : uCiudad[0];
    float w = acos(clamp(dot(p0, p1), -1.0, 1.0));
    float u = fract(aA3.y + uTiempo * 0.055);
    l = (sin((1.0 - u) * w) * p0 + sin(u * w) * p1) / sin(w);
    n = l;
    l *= 1.0 + 0.3 * w * sin(PI * u) + (aA3.z - 0.5) * 0.012;
    // unos pulsos recorren el arco
    float pulso = exp(-pow(fract(u * 1.0 - uTiempo * 0.22 + float(i) * 0.33) - 0.5, 2.0) * 90.0);
    a *= 0.5 + 0.5 * pulso;
    tam *= 0.8 + pulso * 1.1;
    vec3 p = (uM[3] * vec4(l, 1.0)).xyz;
    return Parte(p, tam, a, aB3.z);
  }
  vec3 p = (uM[3] * vec4(l, 1.0)).xyz;
  return Parte(p, tam, a * deFrente(uM[3], n, p), aB3.z);
}

void main() {
  float base = min(floor(uPaso), 2.0);
  // cada partícula sale a su tiempo, así la figura se deshace de a poco
  float k = clamp((uPaso - base - aAzar.w * 0.42) / 0.58, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  Parte uno, dos;
  if (base < 0.5) { uno = anillo(); dos = tuberia(); }
  else if (base < 1.5) { uno = tuberia(); dos = alcaldia(); }
  else { uno = alcaldia(); dos = globo(); }
  vec3 p = mix(uno.p, dos.p, k);
  float tam = mix(uno.tam, dos.tam, k);
  float a = mix(uno.alfa, dos.alfa, k);
  float tono = mix(uno.tono, dos.tono, k);

  // en el camino se arremolinan
  float suelta = sin(PI * k);
  vec3 q = p * 0.8 + aAzar.xyz * 3.0;
  p += vec3(sin(q.y * 1.3 + uTiempo * 0.9), cos(q.x * 1.1 + uTiempo * 0.7), sin((q.x + q.y) * 0.9 + uTiempo * 0.8))
    * suelta * (0.35 + aAzar.x * 0.75);
  a = mix(a, 0.6, suelta * 0.7);

  // la entrada: llegan desde lejos, girando
  float e = clamp((uEntrada - aAzar.y * 0.42) / 0.58, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  if (e < 1.0) {
    float th = aAzar.x * 6.2831853, z = 2.0 * aAzar.z - 1.0, s = sqrt(1.0 - z * z);
    vec3 lejos = uM[0][3].xyz + vec3(cos(th + e * 2.4) * s, z * 0.8, min(sin(th + e * 2.4) * s, 0.5)) * (5.0 + aAzar.w * 5.0);
    p = mix(lejos, p, e);
    a *= 0.25 + 0.75 * e;
  }

  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // el ratón aparta las que tiene cerca
  vec2 d = gl_Position.xy / gl_Position.w - uRaton;
  d.x *= uAspecto;
  float lejania = dot(d, d);
  float empuje = uEmpuje * exp(-lejania * 26.0);
  gl_Position.xy += normalize(d + 0.0001) * vec2(1.0 / uAspecto, 1.0) * empuje * 0.085 * gl_Position.w;
  gl_PointSize = clamp(tam * (1.0 + empuje * 0.6) * uPx / -mv.z, 1.0, 14.0);

  vColor = mix(uColorA, uColorB, smoothstep(0.2, 0.75, tono));
  vColor = mix(vColor, uColorC, smoothstep(0.89, 0.93, tono));
  vColor = mix(vColor, vec3(1.0), step(0.84, tono) * step(tono, 0.9));
  // lo de atrás, más tenue
  vAlfa = a * mix(0.5, 1.0, smoothstep(-3.0, 1.6, p.z));
}`;

const FRAGMENTOS = /* glsl */ `
varying vec3 vColor;
varying float vAlfa;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vColor, smoothstep(0.5, 0.06, d) * vAlfa * 0.92);
}`;

export function crearEnjambre({ contenedor, foto, zona, destino, alMover, etiqueta, emblemas: nombres, pausado }: Opciones): Enjambre | null {
  const renderer = crearRender({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer) return null;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tactil ? 1.6 : 1.75));
  const lienzo = renderer.domElement;
  lienzo.className = 'absolute inset-0 w-full h-full';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.append(lienzo);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.1, 80);
  const lejos = ALTO / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  camara.position.set(0, 0, lejos);
  const desechar: { dispose: () => void }[] = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { desechar.push(x); return x; };

  const entorno = guardar(prepararEntorno(renderer));
  escena.environmentIntensity = 0.55;
  const clave = new THREE.DirectionalLight(0xfff4e6, 2.2);
  clave.position.set(-4, 6, 7);
  const contra = new THREE.DirectionalLight(0x7aa4ff, 1.3);
  contra.position.set(5, 2, -4);
  escena.add(clave, contra, new THREE.HemisphereLight(0xdbe6ff, 0x334155, 0.9));

  // El disco que tapa lo que pasa por detrás de la foto: solo escribe profundidad
  const tapa = new THREE.Mesh(guardar(new THREE.CircleGeometry(1, 72)), guardar(new THREE.MeshBasicMaterial({ colorWrite: false })));
  tapa.renderOrder = -1;
  escena.add(tapa);

  // --- Partículas -------------------------------------------------------------
  const n = tactil || contenedor.clientWidth < 700 ? 7000 : 15000;
  const azar = sembrado(7);
  const geo = guardar(new THREE.BufferGeometry());
  const poner = (i: number, { a, b }: Nube) => {
    ([[`aA${i}`, a], [`aB${i}`, b]] as const).forEach(([nombre, datos]) => {
      const hay = geo.getAttribute(nombre) as THREE.BufferAttribute | undefined;
      if (hay) { hay.array.set(datos); hay.needsUpdate = true; }
      else geo.setAttribute(nombre, new THREE.BufferAttribute(datos, 4));
    });
  };
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));   // three la pide
  geo.setAttribute('aAzar', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, azar), 4));
  [anillo(n, azar), tuberia(n, azar), alcaldia(n, azar), globo(n, azar, null)].forEach((f, i) => poner(i, f));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);

  const matrices = Array.from({ length: 4 }, () => new THREE.Matrix4());
  const u = {
    uM: { value: matrices },
    uPaso: { value: 0 },
    uTiempo: { value: 0 },
    uEntrada: { value: 0 },
    uPx: { value: 1 },
    uSonda: { value: 0 },
    uAspecto: { value: 1 },
    uEmpuje: { value: 0 },
    uRaton: { value: new THREE.Vector2(9, 9) },
    uCasas: { value: CASAS.map((c) => c.clone().add(new THREE.Vector3(0, 0.35, 0))) },
    uPuerta: { value: PUERTA },
    uMastil: { value: MASTIL },
    uCiudad: { value: CIUDADES },
    uColorA: { value: new THREE.Color(TONOS.a) },
    uColorB: { value: new THREE.Color(TONOS.b) },
    uColorC: { value: new THREE.Color(TONOS.c) },
  };
  const material = guardar(new THREE.ShaderMaterial({
    uniforms: u,
    defines: { TUBO_LARGO: TUBO.largo.toFixed(3), TUBO_FUERA: TUBO.fuera.toFixed(3), TUBO_DENTRO: TUBO.dentro.toFixed(3) },
    vertexShader: VERTICES,
    fragmentShader: FRAGMENTOS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,   // las partículas suman luz
  }));
  const puntos = new THREE.Points(geo, material);
  puntos.frustumCulled = false;
  escena.add(puntos);

  // --- Emblemas y su órbita ---------------------------------------------------------
  const { grupos, animar } = crearEmblemas(guardar);
  grupos.forEach((g) => escena.add(g));
  const matOrbita = guardar(new THREE.LineDashedMaterial({ color: '#93c5fd', dashSize: 0.05, gapSize: 0.07, transparent: true, opacity: 0 }));
  const orbita = new THREE.Line(
    guardar(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 161 }, (_, i) => {
      const a = (i / 160) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * ORBITA, 0, Math.sin(a) * ORBITA);
    }))),
    matOrbita,
  );
  orbita.computeLineDistances();
  orbita.matrixAutoUpdate = false;
  escena.add(orbita);

  // --- Dónde va cada figura ----------------------------------------------------------
  let ancho = 1;
  let alto = 1;
  let porPx = 1;                                  // unidades por píxel
  const sitios = Array.from({ length: 4 }, () => ({ x: 0, y: 0, escala: 1 }));
  const medir = () => {
    ancho = contenedor.clientWidth || 1;
    alto = contenedor.clientHeight || 1;
    renderer.setSize(ancho, alto, false);
    porPx = ALTO / alto;
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    u.uAspecto.value = camara.aspect;
    const mundo = (px: number, py: number) => ({ x: (px - ancho / 2) * porPx, y: (alto / 2 - py) * porPx });
    const f = foto();
    sitios[0] = { ...mundo(f.x, f.y), escala: Math.max(1, f.r) * porPx };
    // lo que ocupa cada figura desde su centro (en sus unidades) y cuánto queda corrida hacia arriba
    ([[1, 3.75, 2.15, 0], [2, 3.95, 2.35, 0.23], [3, 1.45, 1.1, 0]] as const).forEach(([i, w, h, sube]) => {
      // en celular la figura llena lo que deja libre el texto; en computador va a la derecha
      const z = zona(i);
      const cx = z ? ancho / 2 : ancho * 0.735;
      const cy = z ? (z.arriba + z.abajo) / 2 : alto * 0.53;
      const medioAncho = z ? ancho * 0.485 : Math.min(ancho * 0.238, 460);
      const medioAlto = z ? (z.abajo - z.arriba) / 2 : alto * 0.4;
      const escala = Math.min(medioAncho / w, medioAlto / h);
      sitios[i] = { ...mundo(cx, cy + sube * escala), escala: escala * porPx };
    });
    // el punto se mide contra el alto de la vista, así se ve igual en cualquier pantalla
    const densidad = limitar(Math.sqrt((ancho * alto) / 900000), 0.72, 1.45);
    u.uPx.value = renderer.getPixelRatio() * (alto / ALTO) * lejos * 0.039 * densidad * (640 / alto);
  };

  // --- Estado ------------------------------------------------------------------------
  let tiempo = 0;
  let entrada = pausado() ? 1 : 0;
  let paso = destino();
  let avisado = -1;
  let raton = { x: 0, y: 0, cerca: false };
  const suave = { x: 0, y: 0 };
  let textoEmblema = '';
  const medidor = guardar(crearMedidor());
  const v = new THREE.Vector3();
  const giro = new THREE.Euler();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();

  /** Pone una etiqueta junto a un punto de la escena. */
  const rotular = (id: Rotulo, x: number, y: number, z: number, matriz: THREE.Matrix4 | null, opacidad: number, dx = 0, dy = 0) => {
    const el = etiqueta(id);
    if (!el) return;
    if (opacidad < 0.02) { el.style.opacity = '0'; return; }
    v.set(x, y, z);
    if (matriz) v.applyMatrix4(matriz);
    v.project(camara);
    const { w, h } = medidor.de(el);
    const px = limitar((v.x * 0.5 + 0.5) * ancho + dx - (dx < 0 ? w : dx > 0 ? 0 : w / 2), 6, Math.max(6, ancho - w - 6));
    const py = limitar((-v.y * 0.5 + 0.5) * alto + dy - h / 2, 70, Math.max(70, alto - h - 6));
    el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
    el.style.opacity = opacidad.toFixed(3);
  };

  const actualizar = (dt: number, quieto: boolean) => {
    entrada = quieto ? 1 : Math.min(1, entrada + dt / 2.4);
    const meta = destino();
    // con las animaciones en pausa no hay camino: una figura o la otra
    paso = quieto ? Math.round(meta) : paso + (meta - paso) * (1 - Math.exp(-dt * 5.5));
    if (Math.abs(paso - meta) < 0.0005) paso = meta;
    if (paso !== avisado) { avisado = paso; alMover(paso); }

    suave.x += (raton.x - suave.x) * Math.min(1, dt * 3);
    suave.y += (raton.y - suave.y) * Math.min(1, dt * 3);
    u.uEmpuje.value += ((raton.cerca && !quieto ? 1 : 0) - u.uEmpuje.value) * Math.min(1, dt * 5);

    const colocar = (i: number, rx: number, ry: number, rz: number, orden: THREE.EulerOrder = 'XYZ') => {
      const { x, y, escala } = sitios[i];
      matrices[i].compose(v.set(x, y, 0), q.setFromEuler(giro.set(rx, ry, rz, orden)), s.setScalar(escala));
    };
    colocar(0, INCLINACION + Math.sin(tiempo * 0.17) * 0.04 + suave.y * 0.1, 0, LADEO + Math.sin(tiempo * 0.21) * 0.05 - suave.x * 0.12, 'ZXY');
    colocar(1, 0.3 + suave.y * 0.25, -0.5 + Math.sin(tiempo * 0.23) * 0.14 + suave.x * 0.4, -0.07);
    colocar(2, 0.24 + suave.y * 0.16, -0.24 + Math.sin(tiempo * 0.2) * 0.16 + suave.x * 0.45, 0);
    colocar(3, 0.34 + suave.y * 0.2, THREE.MathUtils.degToRad(-MERIDIANO) + Math.sin(tiempo * 0.16) * 0.2 + suave.x * 0.6, 0);

    // la sonda va y viene, y se demora un poco en las puntas
    const vaiven = Math.sin(tiempo * 0.42);
    const sonda = (vaiven * 1.25 - Math.pow(vaiven, 3) * 0.25) * 2.45;
    u.uSonda.value = sonda;
    u.uTiempo.value = tiempo;
    u.uEntrada.value = entrada;
    u.uPaso.value = limitar(paso, 0, 3);

    // La foto y sus emblemas solo están en la primera figura
    const conFoto = limitar(1 - paso / 0.42, 0, 1);
    tapa.visible = conFoto > 0.02;
    tapa.position.set(sitios[0].x, sitios[0].y, 0);
    tapa.scale.setScalar(sitios[0].escala * (0.8 + 0.2 * conFoto) * 0.995);
    orbita.visible = conFoto > 0;
    orbita.matrix.copy(matrices[0]);
    matOrbita.opacity = salida((entrada - 0.5) / 0.5) * 0.38 * conFoto;
    let frente = 0;
    let zMax = -Infinity;
    animar(tiempo);
    grupos.forEach((g, i) => {
      const a = Math.PI / 2 + (i * Math.PI) / 2 + tiempo * 0.24;
      const k = salida((entrada - 0.3 - i * 0.1) / 0.45) * conFoto;
      g.visible = k > 0.01;
      g.position.set(Math.cos(a) * ORBITA * (2 - k), 0, Math.sin(a) * ORBITA * (2 - k)).applyMatrix4(matrices[0]);
      g.scale.setScalar(Math.max(0.001, TAMANO_EMBLEMA * k * sitios[0].escala));
      if (i !== 1) g.rotation.set(0.32, tiempo * 0.6 + i * 1.3, 0);
      if (g.position.z > zMax) { zMax = g.position.z; frente = i; }
    });
    escena.updateMatrixWorld(true);

    // --- Etiquetas
    const el = etiqueta('emblema');
    if (el) {
      const texto = nombres()[frente] ?? '';
      if (texto !== textoEmblema) { el.textContent = texto; textoEmblema = texto; }
    }
    const cerca = zMax / (ORBITA * Math.cos(INCLINACION) * sitios[0].escala);
    const p = grupos[frente].position;
    rotular('emblema', p.x, p.y - TAMANO_EMBLEMA * sitios[0].escala * 0.72, p.z, null,
      limitar((cerca - 0.8) / 0.16, 0, 1) * salida((entrada - 0.75) / 0.25) * conFoto, 0, 16);
    const peso = (i: number) => limitar(1 - (Math.abs(paso - i) - 0.08) * 5, 0, 1);
    rotular('sonda', sonda, TUBO.fuera + 0.62, 0, matrices[1], peso(1), 0, -20);
    rotular('corrosion', 0.3, TUBO.dentro + picado(0.3, 0.12), 0.1, matrices[1], peso(1) * limitar((Math.abs(sonda - 0.3) - 0.55) * 4, 0.0, 1), 0, 46);
    rotular('casa', CASAS[1].x, CASAS[1].y - 0.45, CASAS[1].z, matrices[2], peso(2), 0, 14);
    rotular('pago', (CASAS[4].x + PUERTA.x) / 2, (CASAS[4].y + 0.35 + PUERTA.y) / 2 + 0.875, (CASAS[4].z + PUERTA.z) / 2 + 0.125, matrices[2], peso(2), 12, -16);
    rotular('alcaldia', 0, MASTIL.y + 0.95, MASTIL.z, matrices[2], peso(2), 0, -18);
    (['mexico', 'colombia', 'espana'] as const).forEach((id, i) => {
      const c = CIUDADES[i];
      rotular(id, c.x, c.y, c.z, matrices[3], peso(3), i === 0 ? -14 : 14, i === 2 ? -12 : 10);
    });
  };

  // --- Bucle ---------------------------------------------------------------------------
  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  const cuadro = (ms: number) => {
    raf = 0;
    if (!visible) return;
    const dt = anterior ? limitar((ms - anterior) / 1000, 0.001, 0.05) : 0.016;
    anterior = ms;
    const quieto = pausado();
    if (!quieto) tiempo += dt;
    actualizar(quieto ? 0 : dt, quieto);
    renderer.render(escena, camara);
    if (!quieto) pedir();
    else anterior = 0;
  };
  const pedir = () => { if (!raf && visible && compilada) raf = requestAnimationFrame(cuadro); };
  medidor.alCambiar = pedir;

  // El ratón inclina las figuras y aparta las partículas que tiene cerca
  const seccion = contenedor.closest('section') ?? document.body;
  const mover = (ev: PointerEvent) => {
    if (ev.pointerType !== 'mouse') return;
    const caja = lienzo.getBoundingClientRect();
    const [x, y] = [(ev.clientX - caja.left) / caja.width, (ev.clientY - caja.top) / caja.height];
    raton = { x: x - 0.5, y: y - 0.5, cerca: true };
    u.uRaton.value.set(x * 2 - 1, 1 - y * 2);
  };
  const salir = () => { raton = { x: 0, y: 0, cerca: false }; };
  seccion.addEventListener('pointermove', mover as EventListener);
  seccion.addEventListener('pointerleave', salir);
  // en pausa nadie más pide pintar, y la figura cambia con el desplazamiento
  const desplazar = () => { if (pausado()) pedir(); };
  window.addEventListener('scroll', desplazar, { passive: true });

  const dejarDeVer = vigilarVista(contenedor, (visto) => {
    visible = visto;
    if (visible) { anterior = 0; pedir(); }
  });
  const tamano = new ResizeObserver(() => { medir(); pedir(); });
  tamano.observe(contenedor);
  const atributos = new MutationObserver(() => { anterior = 0; pedir(); });
  atributos.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-movimiento', 'lang'] });

  medir();
  actualizar(0, pausado());
  const lista = preparar(renderer, escena, camara, () => viva, entorno).then((ok) => {
    compilada = ok;
    pedir();
    return ok;
  });
  // el globo necesita saber dónde hay tierra; llega mientras se lee el inicio
  void mapaFirme().then((mapa) => {
    if (!viva || !mapa) return;
    poner(3, globo(n, sembrado(11), mapa));
    pedir();
  });

  (lienzo as unknown as Record<string, unknown>).__enjambre = {
    estado: () => ({ paso, meta: destino(), entrada, tiempo, n, sonda: u.uSonda.value, sitios: sitios.map((x) => ({ ...x })) }),
    dibujar: (dt = 0.05, veces = 1) => {
      for (let i = 0; i < veces; i++) { tiempo += dt; actualizar(dt, false); }
      renderer.render(escena, camara);
    },
  };

  return {
    lista,
    destruir: () => {
      cancelAnimationFrame(raf);
      viva = false;
      visible = false;
      dejarDeVer();
      tamano.disconnect();
      atributos.disconnect();
      window.removeEventListener('scroll', desplazar);
      seccion.removeEventListener('pointermove', mover as EventListener);
      seccion.removeEventListener('pointerleave', salir);
      desechar.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}
