// Lo que brilla y vuela en el juego de la nave: chispas, luces, destellos, ondas, trozos de
// roca, las rayas de velocidad y el cielo de cada galaxia. Todo se dibuja en pocas llamadas
// y nada se crea mientras se juega: las piezas se reciclan. Los colores entran en luz lineal,
// como los entrega THREE.Color.
import * as THREE from 'three';
import { RUIDO } from '../../espacio3d/ruido';
import { geometriaRoca } from '../../espacio3d/rocas';
import { LINEAL } from './galaxias';
import { ELEMENTOS } from './niveles';
import { vestirPiedra } from './piedra';

type Guardar = <T extends { dispose: () => void }>(x: T) => T;

function textura(lado: number, alto: number, pintar: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = lado;
  c.height = alto;
  pintar(c.getContext('2d')!);
  return new THREE.CanvasTexture(c);
}
export const texturaDestello = () => textura(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.18, 'rgba(255,255,255,0.72)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.2)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
});

const CHISPAS_V = /* glsl */ `
attribute vec3 aVel;
attribute vec4 aColor;                    // color y con qué rapidez se acerca
attribute vec4 aVida;                     // cuándo nace, cuánto dura, tamaño al nacer y al morir
uniform float uT, uPx;
varying vec4 vC;
void main() {
  float e = uT - aVida.x;
  float u = e / aVida.y;
  if (u < 0.0 || u >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); return; }
  vec3 p = position + aVel * (1.0 - exp(-2.4 * e)) / 2.4;
  p.z += aColor.w * e;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(mix(aVida.z, aVida.w, u) * uPx / max(0.5, -mv.z), 0.0, 120.0);
  // muy cerca de la cámara se apagan, para que no la tapen
  vC = vec4(aColor.rgb, (1.0 - u) * (1.0 - u) * smoothstep(1.5, 7.0, -mv.z));
}`;
const CHISPAS_F = /* glsl */ `
varying vec4 vC;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, d);
  gl_FragColor = vec4((vC.rgb + 0.5 * pow(a, 6.0)) * a * a * vC.a, 1.0);
  #include <colorspace_fragment>
}`;

const LUCES_V = /* glsl */ `
attribute vec4 aColor;                    // color y tamaño
uniform float uPx;
varying vec3 vC;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aColor.w * uPx / max(0.5, -mv.z), 1.0, 260.0);
  vC = aColor.rgb;
}`;
const LUCES_F = /* glsl */ `
varying vec3 vC;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float nucleo = smoothstep(0.34, 0.12, d);
  float halo = pow(max(0.0, 1.0 - d), 2.2);
  gl_FragColor = vec4(mix(vC, vec3(1.0), nucleo * 0.8) * (nucleo + halo * 0.75), 1.0);
  #include <colorspace_fragment>
}`;

const LETRAS_V = /* glsl */ `
attribute vec2 aCual;                     // qué elemento es y su tamaño
uniform float uPx;
varying float vCual;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aCual.y * uPx / max(0.5, -mv.z), 2.0, 150.0);
  vCual = aCual.x;
}`;
const LETRAS_F = /* glsl */ `
uniform sampler2D uMapa;
varying float vCual;
void main() {
  vec4 c = texture2D(uMapa, vec2((vCual + gl_PointCoord.x) / ${ELEMENTOS.length}.0, 1.0 - gl_PointCoord.y));
  if (c.a < 0.02) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`;

const RAYAS_V = /* glsl */ `
attribute float aFin;
uniform float uAvance, uLargo, uFuerza;
varying float vA;
void main() {
  vec3 p = position;
  p.z = mod(p.z + uAvance, 260.0) - 236.0;
  p.z -= aFin * uLargo;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float lejos = smoothstep(236.0, 120.0, -mv.z) * smoothstep(4.0, 20.0, -mv.z);
  vA = lejos * uFuerza * (1.0 - 0.85 * aFin);
}`;
const RAYAS_F = /* glsl */ `
varying float vA;
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor * vA, 1.0);
  #include <colorspace_fragment>
}`;

const ONDA_F = /* glsl */ `
varying vec2 vP;
uniform vec3 uColor;
uniform float uU;                         // de 0 (nace) a 1 (se apaga)
void main() {
  float r = length(vP);
  float g = atan(vP.y, vP.x);
  // un filo delgado y desparejo, con un velo tenue por dentro
  float vivo = 0.7 + 0.3 * sin(g * 5.0 + uU * 6.0) * sin(g * 11.0 - uU * 4.0) + 0.2 * sin(g * 29.0);
  float dentro = max(0.0, 1.0 - r);
  float filo = exp(-dentro / (0.012 + 0.03 * (1.0 - uU)));
  float velo = 0.13 * exp(-dentro / 0.22);
  float a = smoothstep(1.0, 0.985, r) * (filo + velo) * vivo * pow(1.0 - uU, 1.4);
  gl_FragColor = vec4((uColor + filo * 0.35) * a * 1.5, 1.0);
  #include <colorspace_fragment>
}`;

const NEBULOSA = /* glsl */ `
varying vec2 vUv;
uniform vec3 uA, uB, uC;
uniform float uSemilla;
${RUIDO}
void main() {
  vec3 p = vec3((vUv - 0.5) * vec2(1.75, 1.0) * 2.3, uSemilla);
  float t = fbm(p * 1.3 + 4.0);
  float n = fbm(p + vec3(t, -t, t) * 0.75);
  float m = fbm(p * 1.9 + 7.0);
  float nube = smoothstep(-0.2, 0.8, n);
  vec3 col = mix(uA, uB, smoothstep(-0.35, 0.5, m)) * nube * 0.86;
  col += uC * pow(clamp(n * 0.6 + 0.44, 0.0, 1.0), 5.0) * 0.8;
  col *= 1.0 - 0.6 * smoothstep(0.05, 0.6, fbm(p * 2.2 - 5.0));
  col += vec3(0.013, 0.017, 0.036);
  // un punteado mínimo evita que se noten las bandas de color
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 180.0;
  gl_FragColor = vec4(col, 1.0);
}`;

export type Efectos = ReturnType<typeof crearEfectos>;

export function crearEfectos(escena: THREE.Scene, cielo: THREE.Scene, movil: boolean, guardar: Guardar) {
  const destello = guardar(texturaDestello());
  const uT = { value: 0 };
  const uPx = { value: 800 };
  const suma = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
  const adentro = <T extends THREE.Object3D>(x: T, donde: THREE.Object3D = escena) => { x.frustumCulled = false; donde.add(x); return x; };

  // --- Chispas: un anillo de partículas que se va escribiendo encima ------------------------
  const N = movil ? 1300 : 3000;
  const geoChispas = guardar(new THREE.BufferGeometry());
  const cPos = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
  const cVel = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
  const cCol = new THREE.BufferAttribute(new Float32Array(N * 4), 4);
  const cVida = new THREE.BufferAttribute(new Float32Array(N * 4).fill(-1), 4);
  const chispasA = [cPos, cVel, cCol, cVida];
  chispasA.forEach((a) => a.setUsage(THREE.DynamicDrawUsage));
  geoChispas.setAttribute('position', cPos);
  geoChispas.setAttribute('aVel', cVel);
  geoChispas.setAttribute('aColor', cCol);
  geoChispas.setAttribute('aVida', cVida);
  adentro(new THREE.Points(geoChispas, guardar(new THREE.ShaderMaterial({ uniforms: { uT, uPx }, vertexShader: CHISPAS_V, fragmentShader: CHISPAS_F, ...suma }))));
  let punta = 0;
  let nuevas = 0;
  const chispa = (x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, dura: number, t0: number, t1: number, acerca = 0) => {
    const i = punta;
    cPos.setXYZ(i, x, y, z);
    cVel.setXYZ(i, vx, vy, vz);
    cCol.setXYZW(i, c.r, c.g, c.b, acerca);
    cVida.setXYZW(i, uT.value, dura, t0, t1);
    punta = (punta + 1) % N;
    nuevas++;
  };
  const subirChispas = () => {
    if (!nuevas) return;
    const n = Math.min(nuevas, N);
    const desde = (punta - n + N) % N;
    chispasA.forEach((a) => {
      a.clearUpdateRanges();
      const k = a.itemSize;
      if (desde + n <= N) a.addUpdateRange(desde * k, n * k);
      else { a.addUpdateRange(desde * k, (N - desde) * k); a.addUpdateRange(0, (desde + n - N) * k); }
      a.needsUpdate = true;
    });
    nuevas = 0;
  };
  /** Un puñado de chispas hacia todos lados. */
  const estallido = (p: THREE.Vector3, n: number, fuerza: number, c: THREE.Color, dura = 0.8, tam = 0.55, acerca = 0) => {
    const total = Math.round(movil ? n * 0.55 : n);
    for (let i = 0; i < total; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u);
      const v = fuerza * (0.25 + 0.95 * Math.random());
      chispa(p.x, p.y, p.z, Math.cos(a) * s * v, u * v, Math.sin(a) * s * v, c, dura * (0.45 + 0.75 * Math.random()), tam * (0.5 + Math.random()), 0.02, acerca);
    }
  };

  // --- Luces: esferas de plasma, balas de los jefes, puntas de los disparos --------------------
  const NL = 220;
  const geoLuces = guardar(new THREE.BufferGeometry());
  const lPos = new THREE.BufferAttribute(new Float32Array(NL * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const lCol = new THREE.BufferAttribute(new Float32Array(NL * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geoLuces.setAttribute('position', lPos);
  geoLuces.setAttribute('aColor', lCol);
  adentro(new THREE.Points(geoLuces, guardar(new THREE.ShaderMaterial({ uniforms: { uPx }, vertexShader: LUCES_V, fragmentShader: LUCES_F, ...suma }))));
  let nl = 0;
  const luz = (x: number, y: number, z: number, c: THREE.Color, tam: number) => {
    if (nl >= NL) return;
    lPos.setXYZ(nl, x, y, z);
    lCol.setXYZW(nl, c.r, c.g, c.b, tam);
    nl++;
  };

  // --- Elementos: cada uno es un círculo con su símbolo ------------------------------------------
  const NE = 90;
  const lado = 128;
  const mapaLetras = guardar(textura(lado * ELEMENTOS.length, lado, (g) => {
    ELEMENTOS.forEach((e, i) => {
      const x = i * lado + lado / 2;
      const r = g.createRadialGradient(x, 64, 30, x, 64, 63);
      r.addColorStop(0, `${e.color}66`);
      r.addColorStop(1, `${e.color}00`);
      g.fillStyle = r;
      g.fillRect(i * lado, 0, lado, lado);
      g.beginPath();
      g.arc(x, 64, 38, 0, 7);
      g.fillStyle = 'rgba(8,12,26,0.85)';
      g.fill();
      g.lineWidth = 6;
      g.strokeStyle = e.color;
      g.stroke();
      g.fillStyle = '#fff';
      g.font = '700 42px Outfit, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(e.s, x, 67);
    });
  }));
  mapaLetras.colorSpace = THREE.SRGBColorSpace;
  const geoLetras = guardar(new THREE.BufferGeometry());
  const ePos = new THREE.BufferAttribute(new Float32Array(NE * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const eCual = new THREE.BufferAttribute(new Float32Array(NE * 2), 2).setUsage(THREE.DynamicDrawUsage);
  geoLetras.setAttribute('position', ePos);
  geoLetras.setAttribute('aCual', eCual);
  adentro(new THREE.Points(geoLetras, guardar(new THREE.ShaderMaterial({
    uniforms: { uPx, uMapa: { value: mapaLetras } }, vertexShader: LETRAS_V, fragmentShader: LETRAS_F, transparent: true, depthWrite: false,
  }))));
  let ne = 0;
  const letra = (x: number, y: number, z: number, cual: number, tam: number) => {
    if (ne >= NE) return;
    ePos.setXYZ(ne, x, y, z);
    eCual.setXY(ne, cual, tam);
    ne++;
  };

  // --- Rayos: dos planos cruzados que se estiran ----------------------------------------------------
  const NR = 150;
  const cruz = guardar(new THREE.BufferGeometry());
  {
    const v: number[] = [], uv: number[] = [];
    [[1, 0], [0, 1]].forEach(([x, y]) => {
      const p = [[-x, -y, -0.5, 0, 0], [x, y, -0.5, 1, 0], [x, y, 0.5, 1, 1], [-x, -y, 0.5, 0, 1]];
      [0, 1, 2, 0, 2, 3].forEach((k) => { v.push(p[k][0] / 2, p[k][1] / 2, p[k][2]); uv.push(p[k][3], p[k][4]); });
    });
    cruz.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    cruz.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  }
  const rayos = adentro(new THREE.InstancedMesh(cruz, guardar(new THREE.MeshBasicMaterial({ map: destello, side: THREE.DoubleSide, ...suma })), NR));
  rayos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rayos.setColorAt(0, new THREE.Color());
  let nr = 0;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const esc = new THREE.Vector3();
  const FRENTE = new THREE.Vector3(0, 0, 1);
  const dirRayo = new THREE.Vector3();
  const rayo = (p: THREE.Vector3, dir: THREE.Vector3, ancho: number, largo: number, c: THREE.Color) => {
    if (nr >= NR) return;
    q.setFromUnitVectors(FRENTE, dirRayo.copy(dir).normalize());
    rayos.setMatrixAt(nr, m4.compose(p, q, esc.set(ancho, ancho, largo)));
    rayos.setColorAt(nr, c);
    nr++;
  };

  // --- Destellos y ondas --------------------------------------------------------------------------------
  type Vivo = { t: number; dura: number; de: number; a: number; fuerza: number; sigue: number };
  const destellos = Array.from({ length: 16 }, () => {
    const s = adentro(new THREE.Sprite(guardar(new THREE.SpriteMaterial({ map: destello, opacity: 0, ...suma }))));
    s.visible = false;
    return { s, v: { t: 9, dura: 1, de: 1, a: 1, fuerza: 1, sigue: 0 } as Vivo };
  });
  let kd = 0;
  const destellar = (p: THREE.Vector3, de: number, a: number, dura: number, c: THREE.Color, fuerza = 1, sigue = 0) => {
    const d = destellos[kd = (kd + 1) % destellos.length];
    d.s.position.copy(p);
    d.s.material.color.copy(c);
    d.v = { t: 0, dura, de, a, fuerza, sigue };
    d.s.visible = true;
  };
  const planoOnda = guardar(new THREE.PlaneGeometry(2, 2));
  const ondas = Array.from({ length: 8 }, () => {
    const uniforms = { uU: { value: 0 }, uColor: { value: new THREE.Color() } };
    const m = adentro(new THREE.Mesh(planoOnda, guardar(new THREE.ShaderMaterial({
      uniforms, fragmentShader: ONDA_F, side: THREE.DoubleSide, ...suma,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    }))));
    m.visible = false;
    return { m, uniforms, t: 9, dura: 1, radio: 1 };
  });
  let ko = 0;
  const onda = (p: THREE.Vector3, radio: number, dura: number, c: THREE.Color, giro?: THREE.Euler) => {
    const o = ondas[ko = (ko + 1) % ondas.length];
    o.m.position.copy(p);
    if (giro) o.m.rotation.copy(giro); else o.m.rotation.set(0, 0, 0);
    o.uniforms.uColor.value.copy(c);
    o.t = 0;
    o.dura = dura;
    o.radio = radio;
    o.m.visible = true;
  };

  // --- Trozos: esquirlas de roca que salen volando --------------------------------------------------------
  const NT = movil ? 60 : 130;
  const trozos = adentro(new THREE.InstancedMesh(
    guardar(geometriaRoca(901, 'roca', 1)), guardar(vestirPiedra(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.15, flatShading: true }), 'roca', true)), NT,
  ));
  trozos.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  trozos.setColorAt(0, new THREE.Color());
  type Trozo = { p: THREE.Vector3; v: THREE.Vector3; eje: THREE.Vector3; w: number; g: number; r: number; t: number; dura: number; c: THREE.Color };
  const lista: Trozo[] = Array.from({ length: NT }, () => ({
    p: new THREE.Vector3(), v: new THREE.Vector3(), eje: new THREE.Vector3(0, 1, 0), w: 0, g: 0, r: 0, t: 9, dura: 1, c: new THREE.Color(),
  }));
  let kt = 0;
  const romper = (p: THREE.Vector3, v: THREE.Vector3, n: number, r: number, c: THREE.Color) => {
    const total = Math.round(movil ? n * 0.6 : n);
    for (let i = 0; i < total; i++) {
      const x = lista[kt = (kt + 1) % NT];
      x.eje.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      x.p.copy(p).addScaledVector(x.eje, r * 0.6 * Math.random());
      x.v.copy(v).addScaledVector(x.eje, (3 + 9 * Math.random()) * (0.5 + 0.25 * r));
      x.w = 3 + Math.random() * 9;
      x.r = r * (0.1 + 0.2 * Math.random());
      x.t = 0;
      x.dura = 0.8 + Math.random() * 1.1;
      x.c.copy(c);
    }
  };

  // --- Rayas de velocidad y estrellas ------------------------------------------------------------------------
  const nRayas = movil ? 170 : 340;
  const uRayas = { uAvance: { value: 0 }, uLargo: { value: 1 }, uFuerza: { value: 0.3 }, uColor: { value: new THREE.Color(0.34, 0.56, 1) } };
  {
    const p: number[] = [], f: number[] = [];
    for (let i = 0; i < nRayas; i++) {
      const a = Math.random() * 6.283;
      const r = 7 + 62 * Math.sqrt(Math.random());
      const z = Math.random() * 260;
      for (const fin of [0, 1]) { p.push(Math.cos(a) * r, Math.sin(a) * r * 0.75, z); f.push(fin); }
    }
    const g = guardar(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('aFin', new THREE.Float32BufferAttribute(f, 1));
    adentro(new THREE.LineSegments(g, guardar(new THREE.ShaderMaterial({ uniforms: uRayas, vertexShader: RAYAS_V, fragmentShader: RAYAS_F, ...suma }))));
  }
  const nEstrellas = movil ? 500 : 1100;
  {
    const p = new Float32Array(nEstrellas * 3), c = new Float32Array(nEstrellas * 4);
    for (let i = 0; i < nEstrellas; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u);
      p.set([Math.cos(a) * s * 600, u * 600, -Math.abs(Math.sin(a) * s) * 600], i * 3);
      const calida = Math.random();
      const b = 0.12 + 0.8 * Math.random() ** 4;
      c.set([b * (calida > 0.8 ? 1 : 0.8), b * 0.86, b * (calida > 0.8 ? 0.7 : 1), 1.1 + 2.6 * Math.random() ** 4], i * 4);
    }
    const g = guardar(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(c, 4));
    const pts = adentro(new THREE.Points(g, guardar(new THREE.ShaderMaterial({ uniforms: { uPx }, vertexShader: LUCES_V.replace('1.0, 260.0', '1.0, 7.0'), fragmentShader: LUCES_F, depthTest: false, ...suma }))), cielo);
    pts.renderOrder = -10;
  }

  // --- La nebulosa se pinta una vez por galaxia -------------------------------------------------------------------
  const lienzo = guardar(new THREE.WebGLRenderTarget(movil ? 512 : 1024, movil ? 512 : 640, { depthBuffer: false }));
  const uNube = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uSemilla: { value: 1 } };
  const pintor = guardar(new THREE.ShaderMaterial({
    uniforms: uNube, fragmentShader: NEBULOSA, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  }));
  const taller = new THREE.Scene();
  const hoja = new THREE.Mesh(guardar(new THREE.PlaneGeometry(2, 2)), pintor);
  hoja.frustumCulled = false;
  taller.add(hoja);
  const fija = new THREE.Camera();
  const fondo = adentro(new THREE.Mesh(hoja.geometry, guardar(new THREE.ShaderMaterial({
    uniforms: { uMapa: { value: lienzo.texture }, uMira: { value: new THREE.Vector2() }, uLuz: { value: 1 }, uAncho: { value: 1 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D uMapa; uniform vec2 uMira; uniform float uLuz, uAncho; ${LINEAL}
      void main() {
        vec2 p = (vUv - 0.5) * 0.92;
        // la pintura es de 1.75 a 1: se recorta, no se estira
        p *= uAncho < 1.75 ? vec2(uAncho / 1.75, 1.0) : vec2(1.0, 1.75 / uAncho);
        gl_FragColor = vec4(lineal(texture2D(uMapa, p + 0.5 + uMira).rgb * uLuz), 1.0);
        #include <colorspace_fragment>
      }`,
  }))), cielo);
  fondo.renderOrder = -20;
  const uFondo = (fondo.material as THREE.ShaderMaterial).uniforms as { uMira: { value: THREE.Vector2 }; uLuz: { value: number }; uAncho: { value: number } };
  const pintarCielo = (render: THREE.WebGLRenderer, [a, b, c]: [number, number, number], n: number) => {
    // van tal como se ven: la nebulosa se guarda sin pasar a luz lineal
    [[uNube.uA, a], [uNube.uB, b], [uNube.uC, c]].forEach(([u, hex]) => (u as { value: THREE.Color }).value.setHex(hex as number, THREE.LinearSRGBColorSpace));
    uNube.uSemilla.value = 1.7 + n * 3.1;
    const antes = render.getRenderTarget();
    render.setRenderTarget(lienzo);
    render.render(taller, fija);
    render.setRenderTarget(antes);
  };

  return {
    destello, uT, uPx, chispa, estallido, luz, letra, rayo, destellar, onda, romper, pintarCielo, uFondo, taller, fija,
    /** Al empezar un cuadro: se vacía lo que se dibuja desde cero cada vez. */
    limpiar: () => { nl = 0; ne = 0; nr = 0; },
    /** Mueve todo lo que tiene vida propia. `avance`: lo que corrió el mundo; `impulso`: 0 crucero, 1 salto. */
    animar: (dt: number, avance: number, impulso: number) => {
      uT.value += dt;
      uRayas.uAvance.value = (uRayas.uAvance.value + avance) % 260;
      uRayas.uLargo.value = 1.2 + avance / Math.max(dt, 0.008) * 0.03 + impulso * 46;
      uRayas.uFuerza.value = 0.24 + impulso * 0.75;
      destellos.forEach(({ s, v }) => {
        if (!s.visible) return;
        v.t += dt;
        const u = v.t / v.dura;
        if (u >= 1) { s.visible = false; return; }
        s.position.z += v.sigue * dt;
        s.scale.setScalar(v.de + (v.a - v.de) * (1 - (1 - u) ** 3));
        s.material.opacity = v.fuerza * (1 - u) ** 1.6;
      });
      ondas.forEach((o) => {
        if (!o.m.visible) return;
        o.t += dt;
        const u = o.t / o.dura;
        if (u >= 1) { o.m.visible = false; return; }
        o.uniforms.uU.value = u;
        o.m.scale.setScalar(Math.max(0.01, o.radio * (1 - (1 - u) ** 2.4)));
      });
      let n = 0;
      lista.forEach((x) => {
        if (x.t >= x.dura) return;
        x.t += dt;
        x.p.addScaledVector(x.v, dt);
        x.g += x.w * dt;
        const r = x.r * Math.min(1, (x.dura - x.t) * 2.2);
        if (r <= 0 || x.p.z > 9) return;
        trozos.setMatrixAt(n, m4.compose(x.p, q.setFromAxisAngle(x.eje, x.g), esc.setScalar(r)));
        trozos.setColorAt(n, x.c);
        n++;
      });
      trozos.count = n;
      trozos.instanceMatrix.needsUpdate = true;
      trozos.instanceColor!.needsUpdate = true;
    },
    /** Al terminar el cuadro: manda a la tarjeta lo que cambió. */
    subir: () => {
      subirChispas();
      geoLuces.setDrawRange(0, nl);
      lPos.needsUpdate = lCol.needsUpdate = true;
      geoLetras.setDrawRange(0, ne);
      ePos.needsUpdate = eCual.needsUpdate = true;
      rayos.count = nr;
      rayos.instanceMatrix.needsUpdate = true;
      rayos.instanceColor!.needsUpdate = true;
    },
  };
}
