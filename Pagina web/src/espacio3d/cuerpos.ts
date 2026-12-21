// Planetas 3D dibujados por completo en la tarjeta gráfica: cada cuerpo es una
// esfera con su propio shader (sin descargar texturas), con día y noche según
// dónde esté la luz, atmósfera, anillos con sus sombras y, en la Tierra, los
// continentes reales (public/planetas/tierra.png, hecho con _tools/planetas).
import * as THREE from 'three';
import { RUIDO } from './ruido';

export type CuerpoId =
  | 'sol' | 'mercurio' | 'venus' | 'tierra' | 'marte'
  | 'jupiter' | 'saturno' | 'urano' | 'neptuno' | 'luna'
  | 'titan' | 'titania' | 'oberon';

export type Cuerpo = {
  grupo: THREE.Group;       // lleva la inclinación; se posiciona desde fuera
  radio: number;
  animar: (t: number) => void;
  /** Gira el planeta para enseñar su rasgo principal a la cámara (peso de 0 a 1). */
  mirar?: (azimut: number, peso: number) => void;
  destruir: () => void;
};

type Ficha = {
  superficie: string;       // GLSL: devuelve el color base del punto p
  atm: [number, number, number];
  atmFuerza: number;
  capa: number;             // radio de la atmósfera exterior (0 = sin ella)
  giro: number;             // radianes por segundo
  inclina: number;          // inclinación del eje
  rasgo?: number;           // longitud (radianes) de lo que vale la pena ver
};

const FICHAS: Record<Exclude<CuerpoId, 'sol'>, Ficha> = {
  mercurio: {
    atm: [0.6, 0.55, 0.5], atmFuerza: 0, capa: 0, giro: 0.05, inclina: 0,
    superficie: /* glsl */ `
      float n = fbm(p * 3.0);
      vec3 col = mix(vec3(0.36, 0.33, 0.31), vec3(0.66, 0.61, 0.55), smoothstep(-0.4, 0.6, n));
      col *= 1.0 + crateres(p * 4.0) * 0.6 + crateres(p * 10.0) * 0.35;
      return col;`,
  },
  venus: {
    atm: [1.0, 0.86, 0.58], atmFuerza: 0.75, capa: 1.08, giro: -0.04, inclina: 0.05,
    superficie: /* glsl */ `
      vec3 q = p * vec3(1.6, 3.6, 1.6);
      float w = fbm(q + vec3(uTiempo * 0.02, 0.0, 0.0));
      float n = fbm(q * 1.3 + w * 1.7);
      vec3 col = mix(vec3(0.85, 0.63, 0.33), vec3(0.99, 0.91, 0.67), smoothstep(-0.4, 0.45, n));
      col = mix(col, vec3(0.72, 0.45, 0.22), smoothstep(0.05, 0.55, fbm(p * vec3(2.0, 7.0, 2.0) + w)) * 0.55);
      return col;`,
  },
  tierra: {
    atm: [0.36, 0.66, 1.0], atmFuerza: 0.95, capa: 1.1, giro: 0.15, inclina: -0.32,
    rasgo: -1.48,   // América: Colombia y México
    superficie: /* glsl */ `
      float n = fbm(p * 5.0);
      vec2 ondas = vec2(snoise(p * 22.0), snoise(p * 22.0 + 7.0)) * 0.0022;
      float tierra = smoothstep(0.38, 0.62, texture2D(uMapa, vUv + ondas).r);
      float costa = texture2D(uMapa, vUv, 4.0).r;
      float latAbs = abs(p.y);
      vec3 mar = mix(vec3(0.02, 0.11, 0.33), vec3(0.04, 0.31, 0.56), smoothstep(0.02, 0.55, costa));
      vec3 suelo = mix(vec3(0.12, 0.40, 0.18), vec3(0.38, 0.50, 0.21), smoothstep(-0.2, 0.3, n));
      float seco = smoothstep(0.0, 0.3, fbm(p * 2.2 + 3.0)) * smoothstep(0.12, 0.3, latAbs) * (1.0 - smoothstep(0.45, 0.65, latAbs));
      suelo = mix(suelo, vec3(0.78, 0.64, 0.41), seco);
      suelo = mix(suelo, vec3(0.43, 0.41, 0.34), smoothstep(0.68, 0.84, latAbs));
      suelo *= 0.92 + 0.16 * snoise(p * 18.0);
      vec3 col = mix(mar, suelo, tierra);
      float hielo = smoothstep(0.87, 0.93, latAbs + n * 0.08);
      col = mix(col, vec3(0.93, 0.96, 0.99), hielo);
      float pais = smoothstep(0.35, 0.65, texture2D(uMapa, vUv).g);
      col = mix(col, vec3(0.09, 0.95, 0.80), pais * 0.75);
      vec3 q = p * 3.0 + vec3(uTiempo * 0.012, 0.0, uTiempo * 0.008);
      float nubes = smoothstep(0.1, 0.66, fbm(q + fbm(q * 2.0) * 0.55));
      col = mix(col, vec3(0.98), nubes * 0.6 * (1.0 - pais * 0.65));
      especular = (1.0 - tierra) * (1.0 - nubes) * 0.6;
      float ciudades = smoothstep(0.55, 0.78, snoise(p * 55.0)) * smoothstep(-0.1, 0.4, fbm(p * 7.0));
      emision = vec3(1.0, 0.76, 0.40) * ciudades * tierra * (1.0 - hielo) * 1.2 + vec3(0.05, 0.80, 0.66) * pais * 0.8;
      return col;`,
  },
  marte: {
    atm: [1.0, 0.58, 0.38], atmFuerza: 0.5, capa: 1.06, giro: 0.12, inclina: -0.4,
    superficie: /* glsl */ `
      float n = fbm(p * 2.2);
      float oscuro = smoothstep(0.02, 0.35, fbm(p * 1.7 + vec3(4.0)));
      vec3 col = mix(vec3(0.76, 0.36, 0.17), vec3(0.93, 0.56, 0.30), smoothstep(-0.3, 0.4, n));
      col = mix(col, vec3(0.42, 0.21, 0.14), oscuro * 0.75);
      col *= 1.0 + crateres(p * 6.0) * 0.3 + snoise(p * 30.0) * 0.07;
      float casquete = smoothstep(0.89, 0.93, abs(p.y) + fbm(p * 9.0) * 0.05);
      col = mix(col, vec3(0.96, 0.94, 0.91), casquete);
      return col;`,
  },
  jupiter: {
    atm: [0.96, 0.82, 0.64], atmFuerza: 0.55, capa: 1.05, giro: 0.17, inclina: -0.05,
    rasgo: 0.5,     // la gran mancha roja
    superficie: /* glsl */ `
      float turb = fbm(p * vec3(2.4, 7.0, 2.4) + vec3(uTiempo * 0.01, 0.0, 0.0));
      float y = p.y + turb * 0.065 + snoise(p * vec3(7.0, 22.0, 7.0)) * 0.012;
      vec3 crema = vec3(0.95, 0.87, 0.73), canela = vec3(0.82, 0.62, 0.43), cafe = vec3(0.55, 0.37, 0.27);
      vec3 col = mix(crema, canela, smoothstep(0.25, 0.75, sin(y * 21.0) * 0.5 + 0.5));
      col = mix(col, cafe, smoothstep(0.7, 1.0, sin(y * 36.0 + 1.3) * 0.5 + 0.5) * 0.7);
      col = mix(col, vec3(0.98, 0.94, 0.86), smoothstep(0.85, 1.0, sin(y * 13.0 - 0.6) * 0.5 + 0.5) * 0.5);
      col = mix(col, vec3(0.46, 0.39, 0.35), smoothstep(0.62, 0.95, abs(p.y)));
      col *= 0.94 + 0.12 * fbm(p * 14.0);
      vec3 centro = vec3(cos(-0.38) * sin(0.5), sin(-0.38), cos(-0.38) * cos(0.5));
      vec3 d = p - centro;
      d.y *= 1.8;
      float r = length(d);
      float mancha = smoothstep(0.25, 0.14, r);
      col = mix(col, crema, smoothstep(0.32, 0.24, r) * (1.0 - mancha) * 0.7);
      col = mix(col, vec3(0.78, 0.31, 0.16) * (1.0 + fbm(p * 12.0 + vec3(r * 20.0)) * 0.45), mancha);
      return col;`,
  },
  saturno: {
    atm: [1.0, 0.9, 0.66], atmFuerza: 0.45, capa: 1.045, giro: 0.15, inclina: -0.34,
    superficie: /* glsl */ `
      float y = p.y + fbm(p * vec3(1.5, 5.0, 1.5)) * 0.025;
      vec3 col = mix(vec3(0.86, 0.71, 0.47), vec3(0.98, 0.89, 0.66), smoothstep(0.2, 0.8, sin(y * 18.0) * 0.5 + 0.5));
      col = mix(col, vec3(0.72, 0.54, 0.33), smoothstep(0.7, 1.0, sin(y * 43.0 + 2.0) * 0.5 + 0.5) * 0.45);
      col = mix(col, vec3(0.56, 0.59, 0.55), smoothstep(0.72, 0.95, abs(p.y)) * 0.8);
      return col;`,
  },
  urano: {
    atm: [0.62, 0.95, 1.0], atmFuerza: 0.8, capa: 1.09, giro: 0.1, inclina: 1.7,
    superficie: /* glsl */ `
      float b = sin((p.y + fbm(p * 3.0) * 0.04) * 12.0) * 0.5 + 0.5;
      vec3 col = mix(vec3(0.50, 0.81, 0.85), vec3(0.70, 0.93, 0.93), b * 0.65);
      col = mix(col, vec3(0.84, 0.97, 0.97), smoothstep(0.68, 0.95, p.y));
      return col;`,
  },
  neptuno: {
    atm: [0.38, 0.58, 1.0], atmFuerza: 0.9, capa: 1.09, giro: 0.11, inclina: -0.45,
    superficie: /* glsl */ `
      float y = p.y + fbm(p * vec3(2.0, 5.0, 2.0) + uTiempo * 0.01) * 0.06;
      vec3 col = mix(vec3(0.11, 0.23, 0.68), vec3(0.24, 0.47, 0.93), smoothstep(-0.6, 0.6, sin(y * 11.0)));
      vec3 centro = normalize(vec3(0.45, -0.3, 0.8));
      vec3 d = p - centro;
      d.y *= 1.8;
      col = mix(col, vec3(0.05, 0.10, 0.38), smoothstep(0.24, 0.1, length(d)));
      float estelas = smoothstep(0.4, 0.72, fbm(vec3(p.x * 3.0, p.y * 18.0, p.z * 3.0) + uTiempo * 0.03));
      col = mix(col, vec3(0.86, 0.93, 1.0), estelas * 0.6);
      return col;`,
  },
  luna: {
    atm: [0.8, 0.8, 0.8], atmFuerza: 0, capa: 0, giro: 0.05, inclina: 0.1,
    superficie: /* glsl */ `
      float mares = smoothstep(0.02, 0.38, fbm(p * 1.8 + 3.0));
      vec3 col = mix(vec3(0.76, 0.75, 0.72), vec3(0.43, 0.43, 0.46), mares);
      col *= 1.0 + crateres(p * 3.5) * 0.5 + crateres(p * 9.0) * 0.35 + snoise(p * 26.0) * 0.06;
      return col;`,
  },
  // Luna de Saturno: una bruma anaranjada espesa que casi no deja ver las dunas
  titan: {
    atm: [1.0, 0.64, 0.28], atmFuerza: 0.95, capa: 1.12, giro: 0.04, inclina: 0.08,
    superficie: /* glsl */ `
      vec3 q = p * vec3(1.4, 3.4, 1.4);
      float w = fbm(q + vec3(uTiempo * 0.015, 0.0, 0.0));
      vec3 col = mix(vec3(0.76, 0.45, 0.17), vec3(0.96, 0.70, 0.36), smoothstep(-0.5, 0.5, w));
      float dunas = smoothstep(0.05, 0.5, fbm(p * 3.2 + 2.0)) * (1.0 - smoothstep(0.12, 0.42, abs(p.y)));
      col = mix(col, vec3(0.52, 0.31, 0.14), dunas * 0.3);
      col = mix(col, vec3(0.66, 0.46, 0.27), smoothstep(0.72, 0.98, abs(p.y)) * 0.45);
      return col;`,
  },
  // Lunas de Urano: hielo y roca gris, con cráteres; Titania tiene cañones largos
  titania: {
    atm: [0.8, 0.8, 0.8], atmFuerza: 0, capa: 0, giro: 0.05, inclina: 0.2,
    superficie: /* glsl */ `
      float n = fbm(p * 2.6);
      vec3 col = mix(vec3(0.43, 0.41, 0.42), vec3(0.70, 0.67, 0.66), smoothstep(-0.4, 0.6, n));
      col *= 1.0 + crateres(p * 4.5) * 0.45 + crateres(p * 11.0) * 0.3;
      float canon = 1.0 - smoothstep(0.0, 0.04, abs(snoise(p * vec3(1.1, 3.4, 1.1) + 4.0)));
      col = mix(col, vec3(0.24, 0.23, 0.25), canon * 0.6);
      return col;`,
  },
  oberon: {
    atm: [0.8, 0.8, 0.8], atmFuerza: 0, capa: 0, giro: 0.045, inclina: -0.15,
    superficie: /* glsl */ `
      float n = fbm(p * 2.2 + 5.0);
      vec3 col = mix(vec3(0.35, 0.30, 0.28), vec3(0.60, 0.54, 0.50), smoothstep(-0.4, 0.6, n));
      col *= 1.0 + crateres(p * 3.8) * 0.5 + crateres(p * 9.5) * 0.35;
      float rayos = smoothstep(0.5, 0.9, snoise(p * 18.0)) * smoothstep(0.15, 0.6, fbm(p * 1.5 + 9.0));
      col = mix(col, vec3(0.84, 0.82, 0.80), rayos * 0.35);
      return col;`,
  },
};

const PERFIL_SATURNO = /* glsl */ `
float perfilAnillo(float r) {
  float a = smoothstep(1.24, 1.29, r) * (1.0 - smoothstep(1.50, 1.53, r)) * 0.3
          + smoothstep(1.52, 1.57, r) * (1.0 - smoothstep(1.91, 1.95, r)) * 0.95
          + smoothstep(2.01, 2.04, r) * (1.0 - smoothstep(2.25, 2.30, r)) * 0.75;
  a *= 1.0 - 0.85 * (smoothstep(2.190, 2.198, r) - smoothstep(2.214, 2.222, r));
  a *= 0.8 + 0.2 * snoise(vec3(r * 34.0, 0.5, 0.5)) + 0.16 * snoise(vec3(r * 120.0, 3.5, 1.5));
  return clamp(a, 0.0, 1.0);
}`;

const PERFIL_URANO = /* glsl */ `
float perfilAnillo(float r) {
  return (smoothstep(1.60, 1.62, r) - smoothstep(1.64, 1.66, r)) * 0.35
       + (smoothstep(1.74, 1.76, r) - smoothstep(1.80, 1.82, r)) * 0.55;
}`;

const VERTICE = /* glsl */ `
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vCentro;
varying vec3 vEje;
varying vec2 vUv;
varying float vEscala;
void main() {
  vUv = uv;
  vObj = normalize(position);
  vEscala = length(modelMatrix[0].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vCentro = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vEje = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const fragmentoPlaneta = (superficie: string, anillo: string) => /* glsl */ `
uniform float uTiempo;
uniform vec3 uLuz;
uniform float uRadio;
uniform vec3 uAtm;
uniform float uAtmFuerza;
uniform sampler2D uMapa;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec3 vCentro;
varying vec3 vEje;
varying vec2 vUv;
varying float vEscala;
${RUIDO}
${anillo}
vec3 superficie(vec3 p, inout float especular, inout vec3 emision) {
${superficie}
}
void main() {
  vec3 N = normalize(vNormalW);
  vec3 L = normalize(uLuz - vPosW);
  vec3 V = normalize(cameraPosition - vPosW);
  float especular = 0.0;
  vec3 emision = vec3(0.0);
  vec3 albedo = superficie(normalize(vObj), especular, emision);
  float ndl = dot(N, L);
  float dia = smoothstep(-0.12, 0.3, ndl) * (0.3 + 0.7 * max(ndl, 0.0));
#ifdef CON_ANILLOS
  float den = dot(L, vEje);
  if (abs(den) > 0.0001) {
    float t = dot(vCentro - vPosW, vEje) / den;
    if (t > 0.0) dia *= 1.0 - 0.75 * perfilAnillo(length(vPosW + L * t - vCentro) / (uRadio * vEscala));
  }
#endif
  // algo de luz de relleno para que el lado nocturno no quede negro
  vec3 color = albedo * (0.1 + 0.12 * max(dot(N, V), 0.0) + dia * 1.18);
  vec3 H = normalize(L + V);
  color += vec3(1.0, 0.93, 0.8) * pow(max(dot(N, H), 0.0), 48.0) * especular * smoothstep(0.0, 0.2, ndl);
  color += emision * smoothstep(0.12, -0.18, ndl);
  float borde = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6);
  color = mix(color, uAtm, clamp(borde * smoothstep(-0.3, 0.5, ndl) * uAtmFuerza, 0.0, 0.85));
  gl_FragColor = vec4(color, 1.0);
}`;

const FRAGMENTO_ATMOSFERA = /* glsl */ `
uniform vec3 uLuz;
uniform vec3 uAtm;
uniform float uAtmFuerza;
varying vec3 vPosW;
varying vec3 vCentro;
void main() {
  vec3 N = normalize(vPosW - vCentro);
  vec3 V = normalize(cameraPosition - vPosW);
  float g = clamp(-dot(N, V) * 3.0, 0.0, 1.0);
  float dia = smoothstep(-0.45, 0.6, dot(N, normalize(uLuz - vPosW)));
  gl_FragColor = vec4(uAtm, pow(g, 1.7) * dia * uAtmFuerza);
}`;

const VERTICE_ANILLO = /* glsl */ `
uniform float uRadio;
varying float vR;
varying float vRadioMundo;
varying vec3 vPosW;
varying vec3 vCentro;
varying vec3 vEje;
void main() {
  vR = length(position.xy) / uRadio;
  vRadioMundo = uRadio * length(modelMatrix[0].xyz);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vPosW = wp.xyz;
  vCentro = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vEje = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const fragmentoAnillo = (perfil: string) => /* glsl */ `
uniform vec3 uLuz;
uniform vec3 uColorA;
uniform vec3 uColorB;
varying float vR;
varying float vRadioMundo;
varying vec3 vPosW;
varying vec3 vCentro;
varying vec3 vEje;
${RUIDO}
${perfil}
void main() {
  float a = perfilAnillo(vR);
  if (a < 0.01) discard;
  vec3 L = normalize(uLuz - vPosW);
  float luz = 0.6 + 0.45 * abs(dot(vEje, L));
  // sombra del planeta sobre el anillo
  vec3 oc = vPosW - vCentro;
  float b = dot(oc, L);
  float r2 = vRadioMundo * vRadioMundo;
  float h = b * b - (dot(oc, oc) - r2);
  float sombra = 1.0 - 0.8 * smoothstep(0.0, r2 * 0.1, h) * step(b, 0.0);
  vec3 col = mix(uColorA, uColorB, smoothstep(1.3, 2.1, vR));
  col *= 0.9 + 0.22 * snoise(vec3(vR * 55.0, 2.0, 0.0));
  gl_FragColor = vec4(col * luz * sombra, a);
}`;

const FRAGMENTO_SOL = /* glsl */ `
uniform float uTiempo;
varying vec3 vObj;
varying vec3 vNormalW;
varying vec3 vPosW;
${RUIDO}
void main() {
  vec3 p = normalize(vObj);
  float t = uTiempo * 0.05;
  float n = fbm(p * 2.4 + vec3(0.0, t, 0.0));
  float g = snoise(p * 11.0 + vec3(t * 2.0) + n * 2.0);
  float m = clamp(0.55 + n * 0.75 + g * 0.24, 0.0, 1.0);
  vec3 col = mix(vec3(0.85, 0.23, 0.01), vec3(1.0, 0.57, 0.07), smoothstep(0.1, 0.55, m));
  col = mix(col, vec3(1.0, 0.94, 0.62), smoothstep(0.55, 0.95, m));
  float borde = 1.0 - clamp(dot(normalize(vNormalW), normalize(cameraPosition - vPosW)), 0.0, 1.0);
  col += vec3(1.0, 0.45, 0.06) * pow(borde, 2.0) * 0.9;
  gl_FragColor = vec4(col, 1.0);
}`;

// --- Mapa de la Tierra, compartido entre todas las escenas -------------------
let mapa: THREE.Texture | null = null;
let cargado = false;
const pendientes: (() => void)[] = [];

export function mapaTierra(alListo?: () => void) {
  if (!mapa) {
    mapa = new THREE.TextureLoader().load('/planetas/tierra.png', () => {
      cargado = true;
      pendientes.splice(0).forEach((f) => f());
    });
    mapa.wrapS = THREE.RepeatWrapping;
    mapa.anisotropy = 4;
  }
  if (alListo) {
    if (cargado) alListo();
    else pendientes.push(alListo);
  }
  return mapa;
}

function texturaHalo(colores: [number, string][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  colores.forEach(([p, col]) => grad.addColorStop(p, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

export function crearCuerpo(
  id: CuerpoId,
  { radio, luz, segmentos = 64, haloAditivo = true }:
  { radio: number; luz: THREE.Vector3; segmentos?: number; haloAditivo?: boolean },
): Cuerpo {
  const grupo = new THREE.Group();
  const desechar: { dispose: () => void }[] = [];
  // phiStart = -PI/2 deja el meridiano 0 mirando hacia +Z (la cámara)
  const esfera = new THREE.SphereGeometry(radio, segmentos, Math.round(segmentos * 0.7), -Math.PI / 2);
  desechar.push(esfera);
  const uTiempo = { value: 0 };

  if (id === 'sol') {
    const material = new THREE.ShaderMaterial({ uniforms: { uTiempo }, vertexShader: VERTICE, fragmentShader: FRAGMENTO_SOL });
    const bola = new THREE.Mesh(esfera, material);
    grupo.add(bola);
    desechar.push(material);
    const halos: [number, [number, string][]][] = [
      [4.2, [[0, 'rgba(255,214,120,0.95)'], [0.46, 'rgba(255,170,50,0.75)'], [0.56, 'rgba(255,130,30,0.32)'], [1, 'rgba(255,110,20,0)']]],
      [8.5, [[0, 'rgba(255,160,60,0.34)'], [0.4, 'rgba(255,130,40,0.13)'], [1, 'rgba(255,110,20,0)']]],
    ];
    halos.slice(0, haloAditivo ? 2 : 1).forEach(([escala, colores]) => {
      const textura = texturaHalo(colores);
      const m = new THREE.SpriteMaterial({
        map: textura, depthWrite: false, transparent: true,
        blending: haloAditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const s = new THREE.Sprite(m);
      s.scale.setScalar(radio * (haloAditivo ? escala : 3.4));
      grupo.add(s);
      desechar.push(textura, m);
    });
    return {
      grupo, radio,
      animar: (t) => { uTiempo.value = t; bola.rotation.y = t * 0.02; },
      destruir: () => desechar.forEach((d) => d.dispose()),
    };
  }

  const ficha = FICHAS[id];
  const conAnillos = id === 'saturno';
  const uniforms = {
    uTiempo,
    uLuz: { value: luz },
    uRadio: { value: radio },
    uAtm: { value: new THREE.Vector3(...ficha.atm) },
    uAtmFuerza: { value: ficha.atmFuerza },
    uMapa: { value: id === 'tierra' ? mapaTierra() : null },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTICE,
    fragmentShader: fragmentoPlaneta(ficha.superficie, conAnillos ? PERFIL_SATURNO : ''),
    defines: conAnillos ? { CON_ANILLOS: '' } : {},
  });
  const bola = new THREE.Mesh(esfera, material);
  grupo.add(bola);
  desechar.push(material);
  grupo.rotation.z = ficha.inclina;

  if (ficha.capa) {
    const geo = new THREE.SphereGeometry(radio * ficha.capa, segmentos, Math.round(segmentos * 0.7));
    const m = new THREE.ShaderMaterial({
      uniforms: { uLuz: uniforms.uLuz, uAtm: uniforms.uAtm, uAtmFuerza: { value: ficha.atmFuerza * 0.9 } },
      vertexShader: VERTICE, fragmentShader: FRAGMENTO_ATMOSFERA,
      side: THREE.BackSide, transparent: true, depthWrite: false,
    });
    grupo.add(new THREE.Mesh(geo, m));
    desechar.push(geo, m);
  }

  if (id === 'saturno' || id === 'urano') {
    const saturno = id === 'saturno';
    const geo = new THREE.RingGeometry(radio * (saturno ? 1.24 : 1.58), radio * (saturno ? 2.3 : 1.84), 160, 1);
    const m = new THREE.ShaderMaterial({
      uniforms: {
        uLuz: uniforms.uLuz, uRadio: uniforms.uRadio,
        uColorA: { value: new THREE.Vector3(...(saturno ? [0.74, 0.62, 0.47] : [0.62, 0.82, 0.86]) as [number, number, number]) },
        uColorB: { value: new THREE.Vector3(...(saturno ? [0.95, 0.86, 0.68] : [0.78, 0.93, 0.95]) as [number, number, number]) },
      },
      vertexShader: VERTICE_ANILLO, fragmentShader: fragmentoAnillo(saturno ? PERFIL_SATURNO : PERFIL_URANO),
      side: THREE.DoubleSide, transparent: true, depthWrite: false,
    });
    const anillo = new THREE.Mesh(geo, m);
    anillo.rotation.x = -Math.PI / 2;
    grupo.add(anillo);
    desechar.push(geo, m);
  }

  // La Tierra arranca mostrando América
  const giroBase = id === 'tierra' ? Math.PI / 2 : 0;
  return {
    grupo, radio,
    animar: (t) => { uTiempo.value = t; bola.rotation.y = giroBase + t * ficha.giro; },
    mirar: ficha.rasgo === undefined ? undefined : (azimut, peso) => {
      const giro = azimut - ficha.rasgo! - bola.rotation.y;
      bola.rotation.y += Math.atan2(Math.sin(giro), Math.cos(giro)) * peso;
    },
    destruir: () => desechar.forEach((d) => d.dispose()),
  };
}
