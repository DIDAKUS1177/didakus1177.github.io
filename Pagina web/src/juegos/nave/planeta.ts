// El planeta que se rompe: la corteza ya viene partida en placas (una sola malla), debajo
// está el manto encendido y al centro el núcleo. Cada placa aguanta sus propios golpes;
// se le encienden las grietas, se suelta y sale volando. La superficie la pinta la tarjeta
// gráfica según el tipo de mundo, así que todos comparten la misma malla.
import * as THREE from 'three';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RUIDO } from '../../espacio3d/ruido';
import { semilla } from '../../espacio3d/rocas';
import { LINEAL } from './galaxias';

export const PLACAS = 44;
export type TipoMundo = 'lava' | 'vidrio' | 'hierro' | 'hielo' | 'errante';
const TIPOS: TipoMundo[] = ['lava', 'vidrio', 'hierro', 'hielo', 'errante'];
const FONDO = 0.78;                       // hasta dónde llega la corteza hacia adentro

/** La corteza: caras de afuera, paredes de las grietas y tapas de adentro. */
function corteza(detalle: number) {
  const azar = semilla(19);
  const ruido = new SimplexNoise({ random: azar });
  const centros = Array.from({ length: PLACAS }, (_, k) => {
    const y = 1 - (2 * (k + 0.5)) / PLACAS;
    const r = Math.sqrt(1 - y * y);
    const a = k * 2.39996;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
      .add(new THREE.Vector3(azar() - 0.5, azar() - 0.5, azar() - 0.5).multiplyScalar(0.3)).normalize();
  });
  let base: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, detalle);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  base = mergeVertices(base, 1e-4);
  const pos = base.attributes.position;
  const v: THREE.Vector3[] = [];
  const torcida: THREE.Vector3[] = [];     // para que las grietas no salgan rectas
  const borde: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
    const q = new THREE.Vector3(
      ruido.noise3d(p.x * 2.6, p.y * 2.6, p.z * 2.6) + 0.45 * ruido.noise3d(p.x * 7, p.y * 7, p.z * 7),
      ruido.noise3d(p.y * 2.6 + 9, p.z * 2.6, p.x * 2.6) + 0.45 * ruido.noise3d(p.y * 7 + 9, p.z * 7, p.x * 7),
      ruido.noise3d(p.z * 2.6, p.x * 2.6 + 17, p.y * 2.6) + 0.45 * ruido.noise3d(p.z * 7, p.x * 7 + 17, p.y * 7),
    ).multiplyScalar(0.13).add(p).normalize();
    let a = -2, b = -2;
    for (const c of centros) { const d = c.dot(q); if (d > a) { b = a; a = d; } else if (d > b) b = d; }
    v.push(p);
    torcida.push(q);
    borde.push(Math.min(1, (a - b) * 5));
  }
  const ind = base.index!;
  const caras = ind.count / 3;
  const dueno = new Uint8Array(caras);
  const lados = new Map<number, number>();
  const suma = new THREE.Vector3();
  for (let f = 0; f < caras; f++) {
    const t = [ind.getX(f * 3), ind.getX(f * 3 + 1), ind.getX(f * 3 + 2)];
    suma.copy(torcida[t[0]]).add(torcida[t[1]]).add(torcida[t[2]]).normalize();
    let k = 0, mejor = -2;
    centros.forEach((c, j) => { const d = c.dot(suma); if (d > mejor) { mejor = d; k = j; } });
    dueno[f] = k;
    for (let e = 0; e < 3; e++) lados.set(t[e] * 65536 + t[(e + 1) % 3], f);
  }
  const P: number[] = [], N: number[] = [], D: number[] = [];   // posición, normal, (placa, borde, hondo)
  const vertice = (p: THREE.Vector3, r: number, n: THREE.Vector3, signo: number, k: number, b: number, h: number) => {
    P.push(p.x * r, p.y * r, p.z * r);
    N.push(n.x * signo, n.y * signo, n.z * signo);
    D.push(k, b, h);
  };
  const lado = new THREE.Vector3();
  for (let f = 0; f < caras; f++) {
    const k = dueno[f];
    const t = [ind.getX(f * 3), ind.getX(f * 3 + 1), ind.getX(f * 3 + 2)];
    t.forEach((i) => vertice(v[i], 1, v[i], 1, k, borde[i], 0));
    [t[0], t[2], t[1]].forEach((i) => vertice(v[i], FONDO, v[i], -1, k, 1, 1));
    for (let e = 0; e < 3; e++) {
      const a = t[e], b = t[(e + 1) % 3];
      const vecina = lados.get(b * 65536 + a);
      if (vecina !== undefined && dueno[vecina] === k) continue;
      lado.subVectors(v[b], v[a]).cross(v[a]).normalize();          // hacia afuera de la placa
      const q: [number, number, number][] = [[b, 1, 0], [a, 1, 0], [a, FONDO, 1], [b, 1, 0], [a, FONDO, 1], [b, FONDO, 1]];
      q.forEach(([i, r, h]) => vertice(v[i], r, lado, 1, k, 0, h));
    }
  }
  base.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  geo.setAttribute('aDatos', new THREE.Float32BufferAttribute(D, 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  return { geo, centros };
}

const VERTICES = /* glsl */ `
attribute vec3 aDatos;
uniform vec4 uMueve[${PLACAS}];          // cuánto se corrió la placa y qué tan caliente está
uniform vec4 uGira[${PLACAS}];           // giro (eje por ángulo) y tamaño
uniform vec3 uCentro[${PLACAS}];
varying vec3 vObj, vN, vW;
varying vec3 vDatos;
varying float vCalor;
vec3 girar(vec3 p, vec3 e) {
  float a = length(e);
  if (a < 0.0001) return p;
  vec3 k = e / a;
  return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a));
}
void main() {
  int k = int(aDatos.x + 0.5);
  vec4 m = uMueve[k];
  vec4 g = uGira[k];
  vec3 c = uCentro[k] * 0.9;
  vObj = position;
  vDatos = aDatos;
  vCalor = m.w;
  vec3 p = c + girar(position - c, g.xyz) * g.w + m.xyz;
  vN = normalize(mat3(modelMatrix) * girar(normal, g.xyz));
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const SUPERFICIE = /* glsl */ `
uniform int uTipo;
uniform float uTiempo;
// Color de la superficie en p; brilla: lo que da luz propia
vec3 superficie(vec3 p, out vec3 brilla) {
  brilla = vec3(0.0);
  if (uTipo == 0) {                                 // roca oscura con ríos de lava
    float n = fbm(p * 2.4);
    float r = abs(snoise(p * 2.7 + n * 0.9));
    float r2 = abs(snoise(p * 6.5 + n * 1.6));
    float rio = smoothstep(0.13, 0.0, r) + 0.6 * smoothstep(0.09, 0.0, r2);
    float lago = smoothstep(0.22, 0.42, fbm(p * 1.5 + 5.0));
    float late = 0.85 + 0.15 * sin(uTiempo * 1.4 + n * 9.0);
    brilla = mix(vec3(1.0, 0.24, 0.02), vec3(1.0, 0.72, 0.25), lago * 0.7 + rio * 0.2) * max(rio * 0.9, lago) * late;
    return mix(vec3(0.10, 0.075, 0.08), vec3(0.30, 0.21, 0.19), smoothstep(-0.4, 0.5, n)) * (1.0 + 0.25 * snoise(p * 16.0));
  }
  if (uTipo == 1) {                                 // azul cobalto, con rachas de vidrio de lado
    float t = fbm(p * vec3(1.8, 5.5, 1.8) + vec3(uTiempo * 0.05, 0.0, 0.0));
    float y = p.y + t * 0.09;
    vec3 c = mix(vec3(0.03, 0.10, 0.42), vec3(0.13, 0.38, 0.88), smoothstep(-0.5, 0.7, sin(y * 13.0)));
    float racha = smoothstep(0.32, 0.75, fbm(vec3(p.x * 2.5 + uTiempo * 0.12, p.y * 21.0, p.z * 2.5)));
    c = mix(c, vec3(0.78, 0.92, 1.0), racha * 0.85);
    brilla = vec3(0.35, 0.65, 1.0) * racha * 0.18;
    return c;
  }
  if (uTipo == 2) {                                 // gigante gaseoso con nubes de hierro
    float t = fbm(p * vec3(2.2, 6.0, 2.2) + vec3(uTiempo * 0.03, 0.0, 0.0));
    float y = p.y + t * 0.085;
    vec3 c = mix(vec3(0.93, 0.68, 0.42), vec3(0.60, 0.25, 0.13), smoothstep(0.2, 0.8, sin(y * 15.0) * 0.5 + 0.5));
    c = mix(c, vec3(0.24, 0.13, 0.12), smoothstep(0.65, 1.0, sin(y * 27.0 + 1.0) * 0.5 + 0.5) * 0.75);
    float ojo = length((p - normalize(vec3(0.35, -0.25, 0.9))) * vec3(1.0, 1.9, 1.0));
    c = mix(c, vec3(1.0, 0.80, 0.55) * (0.9 + 0.3 * sin(ojo * 60.0 - uTiempo)), smoothstep(0.3, 0.16, ojo) * 0.8);
    brilla = vec3(1.0, 0.34, 0.08) * smoothstep(0.35, 0.8, t) * 0.5;
    return c;
  }
  if (uTipo == 3) {                                 // hielo viejo, rayado y con cráteres
    float n = fbm(p * 2.3);
    vec3 c = mix(vec3(0.55, 0.70, 0.82), vec3(0.93, 0.97, 1.0), smoothstep(-0.45, 0.4, n));
    float raya = smoothstep(0.045, 0.0, abs(snoise(p * vec3(1.6, 2.4, 1.6) + n * 0.6))) + 0.6 * smoothstep(0.04, 0.0, abs(snoise(p * 4.4 + 7.0)));
    c = mix(c, vec3(0.20, 0.42, 0.62), clamp(raya, 0.0, 1.0) * 0.75);
    return c * (1.0 + crateres(p * 4.0) * 0.4 + crateres(p * 9.0) * 0.22);
  }
  // el mundo sin estrella: casi negro, tragando gas que se enciende al caer
  float t = fbm(p * 2.0 + vec3(0.0, uTiempo * 0.06, 0.0));
  float giro = snoise(vec3(p.x * 2.4 + t * 2.2, p.y * 5.0 - uTiempo * 0.16, p.z * 2.4));
  float hebra = smoothstep(0.25, 0.9, giro);
  brilla = mix(vec3(0.62, 0.10, 0.75), vec3(1.0, 0.45, 0.62), hebra) * hebra * 0.85;
  return mix(vec3(0.07, 0.04, 0.10), vec3(0.24, 0.12, 0.26), smoothstep(-0.4, 0.5, t));
}`;

const FRAGMENTOS = /* glsl */ `
varying vec3 vObj, vN, vW;
varying vec3 vDatos;
varying float vCalor;
uniform vec3 uLuz, uAire, uBrasa;
uniform float uGolpe;
${RUIDO}
${LINEAL}
${SUPERFICIE}
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 col, brilla;
  if (vDatos.z < 0.001) {
    vec3 p = normalize(vObj);
    col = superficie(p, brilla);
    float ndl = dot(N, uLuz);
    float dia = smoothstep(-0.25, 0.45, ndl) * (0.35 + 0.65 * max(ndl, 0.0));
    col = col * (0.13 + 1.1 * dia) + brilla;
    float orilla = pow(1.0 - max(dot(N, V), 0.0), 2.6);
    col = mix(col, uAire, orilla * smoothstep(-0.5, 0.6, ndl) * 0.8);
    // las grietas se van encendiendo con el daño
    float quiebre = vDatos.y + 0.12 * snoise(p * 14.0);
    float grieta = smoothstep(0.05 + 0.5 * vCalor, 0.0, quiebre) * smoothstep(0.02, 0.3, vCalor);
    col = mix(col, uBrasa * 1.5, grieta);
    col += uBrasa * uGolpe * 0.1 * vCalor;
  } else {
    // el canto de la placa: roca por fuera y, hacia el fondo, vetas al rojo que se enfrían
    float h = vDatos.z;
    float n = snoise(vObj * 9.0);
    float luz = 0.28 + 0.85 * max(dot(N, uLuz), 0.0);
    float veta = smoothstep(0.3, 0.0, abs(snoise(vObj * 6.5) + 0.35 * n));
    float hondo = smoothstep(0.2, 1.0, h);
    col = mix(vec3(0.24, 0.18, 0.17), vec3(0.13, 0.08, 0.08), hondo) * luz * (0.8 + 0.4 * n);
    col += uBrasa * hondo * (0.16 + 0.95 * veta) * (0.12 + 0.88 * vCalor);
  }
  gl_FragColor = vec4(lineal(col), 1.0);
  #include <colorspace_fragment>
}`;

const MANTO = /* glsl */ `
varying vec3 vObj, vN, vW;
uniform vec3 uBrasa;
uniform float uTiempo, uPulso;
${RUIDO}
${LINEAL}
void main() {
  vec3 p = normalize(vObj);
  float n = fbm(p * 3.0 + vec3(0.0, uTiempo * 0.12, 0.0));
  float g = snoise(p * 8.0 + n * 2.0 + uTiempo * 0.3);
  float m = clamp(0.5 + n * 0.8 + g * 0.22, 0.0, 1.0);
  vec3 col = mix(uBrasa * 0.35, uBrasa, smoothstep(0.1, 0.6, m));
  col = mix(col, mix(uBrasa, vec3(1.0), 0.75), smoothstep(0.6, 1.0, m));
  float orilla = 1.0 - max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
  col *= (1.0 + 0.6 * uPulso) * (1.0 + orilla * 0.5);
  gl_FragColor = vec4(lineal(col), 1.0);
  #include <colorspace_fragment>
}`;

const AIRE = /* glsl */ `
varying vec3 vN, vW, vObj;
uniform vec3 uAire, uLuz;
uniform float uFuerza;
${LINEAL}
void main() {
  vec3 N = normalize(vN);
  float g = clamp(-dot(N, normalize(cameraPosition - vW)) * 2.6, 0.0, 1.0);
  float dia = smoothstep(-0.6, 0.7, dot(N, uLuz));
  gl_FragColor = vec4(lineal(uAire), pow(g, 1.8) * (0.25 + 0.75 * dia) * uFuerza);
  #include <colorspace_fragment>
}`;
const VERTICE_LISO = 'varying vec3 vObj, vN, vW; void main() { vObj = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

const TONOS: Record<TipoMundo, { aire: number; brasa: number; fuerza: number }> = {
  lava: { aire: 0xff7a3c, brasa: 0xff8a1e, fuerza: 0.7 },
  vidrio: { aire: 0x6fb4ff, brasa: 0x8fe3ff, fuerza: 1 },
  hierro: { aire: 0xffb27a, brasa: 0xffa24a, fuerza: 0.85 },
  hielo: { aire: 0xbfe6ff, brasa: 0x6fd8ff, fuerza: 0.6 },
  errante: { aire: 0xc26bff, brasa: 0xff6fb0, fuerza: 0.8 },
};

export type Planeta = ReturnType<typeof crearPlaneta>;

export function crearPlaneta(detalle: number, guardar: <T extends { dispose: () => void }>(x: T) => T) {
  const { geo, centros } = corteza(detalle);
  guardar(geo);
  const color = (hex: number) => { const c = new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };
  const u = {
    uTipo: { value: 0 }, uTiempo: { value: 0 }, uGolpe: { value: 0 }, uPulso: { value: 0 }, uFuerza: { value: 1 },
    uLuz: { value: new THREE.Vector3(-0.62, 0.5, 0.6).normalize() },
    uAire: { value: new THREE.Vector3() }, uBrasa: { value: new THREE.Vector3() },
    uMueve: { value: centros.map(() => new THREE.Vector4()) },
    uGira: { value: centros.map(() => new THREE.Vector4(0, 0, 0, 1)) },
    uCentro: { value: centros },
  };
  const grupo = new THREE.Group();
  const cascara = new THREE.Mesh(geo, guardar(new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTICES, fragmentShader: FRAGMENTOS })));
  cascara.frustumCulled = false;
  const manto = new THREE.Mesh(
    guardar(new THREE.IcosahedronGeometry(FONDO + 0.01, 12)), guardar(new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTICE_LISO, fragmentShader: MANTO })),
  );
  const aire = new THREE.Mesh(guardar(new THREE.IcosahedronGeometry(1.09, 12)), guardar(new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERTICE_LISO, fragmentShader: AIRE, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  grupo.add(cascara, manto, aire);

  type Placa = { vida: number; suelta: number; vel: THREE.Vector3; giro: THREE.Vector3 };
  const placas: Placa[] = centros.map(() => ({ vida: 1, suelta: -1, vel: new THREE.Vector3(), giro: new THREE.Vector3() }));
  let vidaPlaca = 1;
  const azar = (a: number, b: number) => a + Math.random() * (b - a);
  const soltar = (k: number, fuerza: number) => {
    const p = placas[k];
    if (p.suelta >= 0) return;
    p.suelta = 0;
    p.vel.copy(centros[k]).multiplyScalar(fuerza * azar(0.7, 1.35)).add(new THREE.Vector3(azar(-1, 1), azar(-1, 1), azar(-1, 1)).multiplyScalar(fuerza * 0.28));
    p.giro.set(azar(-1, 1), azar(-1, 1), azar(-1, 1)).multiplyScalar(1.6);
  };
  const local = new THREE.Vector3();
  const placaDe = (punto: THREE.Vector3) => {
    grupo.worldToLocal(local.copy(punto)).normalize();
    let k = 0, mejor = -2;
    centros.forEach((c, j) => { const d = c.dot(local); if (d > mejor) { mejor = d; k = j; } });
    return k;
  };

  const brasa = new THREE.Color();

  return {
    grupo, centros,
    /** El color de lo que arde por dentro, para las explosiones. */
    brasa,
    /** Lo deja entero y con la cara de ese mundo. */
    vestir: (tipo: TipoMundo, resistencia: number) => {
      u.uTipo.value = TIPOS.indexOf(tipo);
      u.uAire.value.copy(color(TONOS[tipo].aire));
      u.uBrasa.value.copy(color(TONOS[tipo].brasa));
      u.uFuerza.value = TONOS[tipo].fuerza;
      brasa.setHex(TONOS[tipo].brasa);
      vidaPlaca = resistencia;
      placas.forEach((p, k) => { p.vida = resistencia; p.suelta = -1; u.uMueve.value[k].set(0, 0, 0, 0); u.uGira.value[k].set(0, 0, 0, 1); });
      cascara.visible = manto.visible = aire.visible = true;
      manto.scale.setScalar(1);
    },
    /** Si en esa dirección todavía hay corteza. */
    hayCorteza: (punto: THREE.Vector3) => placas[placaDe(punto)].suelta < 0,
    /** Un golpe en ese punto del mundo. Dice si dio en una placa, en el manto y si la placa se soltó. */
    golpear: (punto: THREE.Vector3, fuerza: number) => {
      const k = placaDe(punto);
      u.uGolpe.value = 1;
      const p = placas[k];
      if (p.suelta >= 0) return { placa: k, enManto: true, rota: false };
      p.vida -= fuerza;
      const rota = p.vida <= 0;
      if (rota) soltar(k, 0.55);
      return { placa: k, enManto: false, rota };
    },
    /** Se abre entero. */
    estallar: () => { placas.forEach((_, k) => soltar(k, 1.5)); aire.visible = false; },
    esconderManto: () => { manto.visible = false; },
    sueltas: () => placas.reduce((s, p) => s + (p.suelta >= 0 ? 1 : 0), 0),
    /** `empuja`: qué tan rápido se alejan las placas sueltas. */
    animar: (dt: number, t: number, pulso: number) => {
      u.uTiempo.value = t;
      u.uPulso.value = pulso;
      u.uGolpe.value = Math.max(0, u.uGolpe.value - dt * 6);
      placas.forEach((p, k) => {
        const m = u.uMueve.value[k];
        const calor = p.suelta >= 0 ? Math.max(0, 1 - p.suelta / 2.6) : 1 - p.vida / vidaPlaca;
        m.w += (calor - m.w) * Math.min(1, dt * 7);
        if (p.suelta < 0) return;
        p.suelta += dt;
        m.x += p.vel.x * dt;
        m.y += p.vel.y * dt;
        m.z += p.vel.z * dt;
        const g = u.uGira.value[k];
        g.x += p.giro.x * dt;
        g.y += p.giro.y * dt;
        g.z += p.giro.z * dt;
        g.w = Math.max(0, 1 - Math.max(0, p.suelta - 1.1) / 1.7);
      });
    },
  };
}
