// Las galaxias del juego, hechas con partículas: cada una sigue la forma de la real (barra
// y cuatro brazos, brazos apretados, dos brazos abiertos con su compañera, casi de canto,
// con franja de polvo, elíptica con chorro). También el agujero negro del final.
import * as THREE from 'three';
import { RUIDO } from '../../espacio3d/ruido';
import { semilla } from '../../espacio3d/rocas';

export type FormaGalaxia = 'barrada' | 'espiral' | 'remolino' | 'canto' | 'polvo' | 'eliptica';
/** Los colores se escriben como se ven; antes de sumarlos hay que pasarlos a luz lineal. */
export const LINEAL = /* glsl */ `vec3 lineal(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }`;

type RGB = [number, number, number];
const VIEJA: RGB = [1, 0.8, 0.56];
const JOVEN: RGB = [0.58, 0.76, 1];
const ROSA: RGB = [1, 0.42, 0.62];
const mezclar = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const VERTICES = /* glsl */ `
attribute vec3 aColor;
attribute vec2 aDatos;                 // tamaño y fase del parpadeo
uniform float uPx, uTiempo, uBrillo;
varying vec3 vC;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = aDatos.x * uPx / -mv.z;
  gl_PointSize = clamp(s, 1.0, 12.0);
  vC = aColor * uBrillo * min(1.0, s) * (0.8 + 0.2 * sin(uTiempo * 1.7 + aDatos.y));
}`;
const FRAGMENTOS = /* glsl */ `
varying vec3 vC;
${LINEAL}
void main() {
  float d = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(lineal(vC) * smoothstep(0.5, 0.0, d), 1.0);
  #include <colorspace_fragment>
}`;

/** Polvo oscuro que tapa lo de atrás: el anillo del Sombrero y la franja de Centauro A. */
const POLVO = /* glsl */ `
varying vec2 vUv;
varying vec3 vP;
uniform float uFranja;                 // 0 anillo, 1 franja
uniform float uBrillo;
${RUIDO}
void main() {
  float a;
  if (uFranja < 0.5) {
    float r = length(vP.xy);
    if (vP.y > 0.0) discard;             // la mitad de atrás la tapa el bulbo
    float n = fbm(vec3(vP.xy * 5.0, 1.0));
    a = smoothstep(0.62, 0.74, r + n * 0.05) * smoothstep(0.985, 0.93, r) * (0.9 + 0.25 * n);
    a *= smoothstep(0.0, -0.16, vP.y);
  } else {
    float x = vP.x, y = vP.y;
    float n = fbm(vec3(x * 6.0, y * 10.0, 3.0));
    float eje = 0.05 * sin(x * 5.0 + 0.6) + n * 0.045;
    float ancho = 0.085 * (1.0 - 0.55 * x * x * 2.4);
    a = smoothstep(ancho, ancho * 0.35, abs(y - eje)) * smoothstep(0.62, 0.38, abs(x)) * (0.9 + 0.35 * n);
  }
  gl_FragColor = vec4(vec3(0.012, 0.007, 0.006), clamp(a, 0.0, 0.94) * uBrillo);
}`;

export type Galaxia3D = {
  grupo: THREE.Group;
  /** brillo de 0 a 1, para que entre y salga. */
  animar: (t: number, brillo: number, pixeles: number) => void;
};

export function crearGalaxia(forma: FormaGalaxia, n: number, guardar: <T extends { dispose: () => void }>(x: T) => T, destello: THREE.Texture): Galaxia3D {
  const azar = semilla({ barrada: 11, espiral: 23, remolino: 37, canto: 41, polvo: 59, eliptica: 71 }[forma]);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - azar() * 0.9999)) * Math.cos(6.28318 * azar());
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const datos = new Float32Array(n * 2);
  let i = 0;
  const poner = (x: number, y: number, z: number, c: RGB, tam: number, luz = 1) => {
    pos.set([x, y, z], i * 3);
    col.set([c[0] * luz, c[1] * luz, c[2] * luz], i * 3);
    datos.set([tam, azar() * 6.28], i * 2);
    i++;
  };
  /** Nube redonda: el bulbo, un cúmulo o una galaxia elíptica entera. */
  const bola = (radio: number, aplasta: number, c: RGB, luz: number, x0 = 0, y0 = 0, z0 = 0) => {
    const r = radio * Math.pow(azar(), 1.7) * 1.6;
    const u = azar() * 2 - 1;
    const a = azar() * 6.28318;
    const s = Math.sqrt(1 - u * u);
    poner(x0 + r * s * Math.cos(a), y0 + r * u * aplasta, z0 + r * s * Math.sin(a), c, 0.6 + azar() * 1.1, luz * (0.5 + 0.5 * azar()));
  };
  /** Un punto del disco, pegado a uno de los brazos. */
  const disco = (brazos: number, paso: number, desorden: number, r0: number, suelto: number) => {
    const r = r0 + (1 - r0) * (-Math.log(1 - azar() * 0.915) / 2.47);
    const enBrazo = azar() > suelto;
    const corre = enBrazo ? gauss() * desorden * (0.35 + 0.65 / (1 + r * 3)) : azar() * 6.28318;
    const a = Math.floor(azar() * brazos) * (6.28318 / brazos) + Math.log(r / r0) / Math.tan(paso) + corre;
    const joven = Math.min(1, Math.max(0, (r - 0.12) * 1.9)) * (enBrazo ? 1 : 0.35);
    const rosa = enBrazo && r > 0.2 && azar() < 0.05;
    // una de cada ocho es una mancha grande y tenue: el gas que alumbran las demás
    if (enBrazo && azar() < 0.12) {
      poner(Math.cos(a) * r + gauss() * 0.03, gauss() * 0.02, Math.sin(a) * r + gauss() * 0.03, mezclar(VIEJA, JOVEN, joven), 5 + azar() * 7, 0.2);
      return;
    }
    poner(
      Math.cos(a) * r + gauss() * 0.014, gauss() * 0.012 * (1 + 0.8 / (1 + r * 8)), Math.sin(a) * r + gauss() * 0.014,
      rosa ? ROSA : mezclar(VIEJA, JOVEN, joven), rosa ? 1.9 : 0.5 + azar() * (enBrazo ? 1.3 : 0.7), (enBrazo ? 0.85 : 0.4) * (0.45 + 0.55 * azar()),
    );
  };

  while (i < n) {
    const u = azar();
    if (forma === 'barrada') {
      if (u < 0.13) bola(0.13, 0.7, VIEJA, 0.9);
      else if (u < 0.25) poner(THREE.MathUtils.clamp(gauss() * 0.12, -0.27, 0.27), gauss() * 0.022, gauss() * 0.032, VIEJA, 0.6 + azar(), 0.75);
      else disco(4, 0.235, 0.3, 0.2, 0.22);
    } else if (forma === 'espiral') {
      if (u < 0.2) bola(0.19, 0.72, VIEJA, 0.85);
      else disco(2, 0.125, 0.5, 0.13, 0.3);
    } else if (forma === 'remolino') {
      if (u < 0.1) bola(0.1, 0.7, VIEJA, 0.95);
      else if (u < 0.17) bola(0.085, 0.85, VIEJA, 0.9, 1.02, 0.02, -0.42);          // NGC 5195, la compañera
      else if (u < 0.2) { const t = azar(); poner(0.78 + 0.24 * t + gauss() * 0.02, gauss() * 0.01, -0.62 + 0.2 * t + gauss() * 0.03, JOVEN, 0.7 + azar(), 0.5); }
      else disco(2, 0.36, 0.23, 0.11, 0.14);
    } else if (forma === 'canto') {
      if (u < 0.66) bola(0.46, 0.66, mezclar(VIEJA, [1, 1, 1], 0.35), 0.55);
      else { const r = 0.55 + 0.45 * Math.pow(azar(), 0.8); const a = azar() * 6.28318; poner(Math.cos(a) * r, gauss() * 0.007, Math.sin(a) * r, mezclar(VIEJA, JOVEN, 0.35), 0.5 + azar() * 0.7, 0.3); }
    } else if (forma === 'polvo') {
      if (u < 0.78) bola(0.52, 0.86, VIEJA, 0.62);
      else if (u < 0.87) { const x = gauss() * 0.24; poner(x, 0.05 * Math.sin(x * 5 + 0.6) + (azar() < 0.5 ? 0.085 : -0.085) + gauss() * 0.012, 0.05, azar() < 0.5 ? ROSA : JOVEN, 0.8 + azar(), 0.8); }
      else { const lado = azar() < 0.6 ? 1 : -1; const t = azar(); poner(lado * t * 0.12 + gauss() * 0.13 * t, lado * (0.12 + t * 1.15) + gauss() * 0.05 * t, gauss() * 0.1 * t, [0.62, 0.5, 1], 0.8 + 1.6 * t, 0.42 * (1 - 0.6 * t)); }
    } else {
      if (u < 0.93) bola(0.66, 0.92, mezclar(VIEJA, [1, 0.95, 0.85], 0.4), 0.6);
      else { const t = Math.pow(azar(), 0.7); poner(0.06 + t * 0.72, 0.03 + t * 0.34 + gauss() * 0.014 * (0.4 + t), gauss() * 0.02, [0.55, 0.78, 1], 0.8 + azar() * 1.2, 0.95 * (1 - 0.45 * t)); }
    }
  }

  const geo = guardar(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aDatos', new THREE.BufferAttribute(datos, 2));
  const uniforms = { uPx: { value: 1 }, uTiempo: { value: 0 }, uBrillo: { value: 0 } };
  const puntos = new THREE.Points(geo, guardar(new THREE.ShaderMaterial({
    uniforms, vertexShader: VERTICES, fragmentShader: FRAGMENTOS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  })));
  puntos.frustumCulled = false;
  puntos.renderOrder = -8;
  const grupo = new THREE.Group();
  const gira = new THREE.Group();
  gira.add(puntos);
  grupo.add(gira);

  const nucleo = new THREE.Sprite(guardar(new THREE.SpriteMaterial({
    map: destello, color: 0xffd9a6, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0,
  })));
  const tamNucleo = { barrada: 0.62, espiral: 0.75, remolino: 0.45, canto: 1.15, polvo: 1.25, eliptica: 1.5 }[forma];
  nucleo.scale.setScalar(tamNucleo);
  nucleo.renderOrder = -7;
  grupo.add(nucleo);

  let polvo: THREE.ShaderMaterial | null = null;
  if (forma === 'canto' || forma === 'polvo') {
    polvo = guardar(new THREE.ShaderMaterial({
      uniforms: { uFranja: { value: forma === 'polvo' ? 1 : 0 }, uBrillo: uniforms.uBrillo },
      vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: POLVO, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    }));
    const capa = new THREE.Mesh(guardar(new THREE.PlaneGeometry(2.1, 2.1)), polvo);
    if (forma === 'canto') capa.rotation.x = -Math.PI / 2;     // acostada, en el plano del disco
    capa.renderOrder = -6;
    grupo.add(capa);
  }
  // Cómo se ve desde aquí cada una: inclinada, de frente, casi de canto...
  const [ix, iz, giro] = ({
    barrada: [0.95, 0.35, 0.012], espiral: [0.3, -0.62, 0.008], remolino: [1.22, -0.25, 0.014],
    canto: [0.19, -0.06, 0], polvo: [0, -0.55, 0], eliptica: [0, 0.1, 0],
  } as Record<FormaGalaxia, [number, number, number]>)[forma];
  grupo.rotation.set(ix, 0, iz);
  return {
    grupo,
    animar: (t, brillo, pixeles) => {
      uniforms.uTiempo.value = t;
      uniforms.uBrillo.value = brillo;
      uniforms.uPx.value = pixeles;
      gira.rotation.y = -t * giro;
      nucleo.material.opacity = 0.5 * brillo;
      grupo.visible = brillo > 0.004;
    },
  };
}

/**
 * El agujero negro: la sombra, el anillo de luz que lo rodea y el disco que gira. La parte
 * de atrás del disco se ve doblada por encima y por debajo, y el lado que viene hacia
 * nosotros brilla más.
 */
export function crearAgujero(guardar: <T extends { dispose: () => void }>(x: T) => T) {
  const uniforms = { uTiempo: { value: 0 }, uBrillo: { value: 0 }, uFuria: { value: 0 } };
  const m = new THREE.Mesh(guardar(new THREE.PlaneGeometry(8, 8)), guardar(new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uTiempo, uBrillo, uFuria;
      ${RUIDO}
      ${LINEAL}
      vec3 brasa(float t) {
        vec3 c = mix(vec3(0.42, 0.05, 0.01), vec3(1.0, 0.42, 0.08), smoothstep(0.0, 0.45, t));
        return mix(c, vec3(1.0, 0.93, 0.78), smoothstep(0.45, 1.0, t));
      }
      float vetas(float r, float a) {
        float g = a + uTiempo * (2.6 / pow(r, 1.5));
        return 0.62 + 0.55 * snoise(vec3(cos(g) * 1.6, sin(g) * 1.6, r * 5.5)) + 0.2 * snoise(vec3(cos(g) * 5.0, sin(g) * 5.0, r * 14.0));
      }
      void main() {
        float c = cos(0.2), s = sin(0.2);
        vec2 p = mat2(c, s, -s, c) * vP;
        float r = length(p);
        float viene = 1.0 - 0.62 * p.x / max(r, 0.6);
        float sombra = smoothstep(1.02, 0.98, r);
        // el disco, visto casi de canto
        vec2 q = vec2(p.x, p.y / 0.16);
        float rd = length(q);
        float cuerpo = smoothstep(1.5, 1.75, rd) * smoothstep(3.7, 2.2, rd);
        float directo = cuerpo * max(0.0, vetas(rd, atan(q.y, q.x))) * (p.y < 0.0 ? 1.0 : 1.0 - sombra);
        // su parte de atrás, doblada por la gravedad
        float arco = smoothstep(1.06, 1.16, r) * smoothstep(2.0, 1.25, r) * smoothstep(-0.12, 0.5, p.y) * max(0.0, vetas(1.2 + r, atan(p.y, p.x)));
        float debajo = smoothstep(1.05, 1.1, r) * smoothstep(1.36, 1.14, r) * smoothstep(0.12, -0.4, p.y) * 0.65;
        float anillo = exp(-pow((r - 1.055) / 0.028, 2.0)) * 1.25;
        float luz = (directo * 1.05 + arco * 0.85 + debajo + anillo) * viene;
        float halo = exp(-max(0.0, r - 1.0) * 1.25) * 0.24 * (1.0 - sombra);
        vec3 col = brasa(clamp(luz * 0.72, 0.0, 1.0)) * luz * 1.25 + vec3(1.0, 0.38, 0.1) * halo * (1.0 + uFuria);
        float a = max(sombra, clamp(luz, 0.0, 1.0)) * smoothstep(4.0, 3.3, r);
        gl_FragColor = vec4(lineal(col) * smoothstep(4.0, 3.2, r), a) * uBrillo;
        #include <colorspace_fragment>
      }`,
  })));
  m.renderOrder = -5;
  m.visible = false;
  return { malla: m, uniforms };
}
