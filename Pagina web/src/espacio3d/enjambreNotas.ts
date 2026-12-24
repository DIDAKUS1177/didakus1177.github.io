// El enjambre de las notas técnicas: las mismas partículas se deshacen y se vuelven a
// juntar en la figura de la nota que se señala o que está abierta. Dónde va cada una lo
// dice figurasNotas.ts.
import * as THREE from 'three';
import { compilados, crearRender, vigilarVista } from './comun';
import { FIGURAS, polvo, type FiguraNota } from './figurasNotas';
import { sembrado, type Nube } from './obra';

export type EnjambreNotas = { mostrar: (figura: FiguraNota) => void; lista: Promise<boolean>; destruir: () => void };

const FOV = 26;
const CABE = { ancho: 3.95, alto: 3.35 };      // lo que mide el cuadro de las figuras, con su aire
const DURA = 1.25;                             // s que tarda en cambiar de figura

const VERTICES = /* glsl */ `
#define PI 3.14159265
attribute vec4 aDe; attribute vec4 aDeLuz;
attribute vec4 aA; attribute vec4 aALuz;
attribute vec4 aAzar;
uniform mat4 uGiro;
uniform float uK, uTiempo, uPx, uAspecto, uEmpuje;
uniform vec2 uRaton;
uniform vec3 uColorA, uColorB, uColorC;
varying vec3 vColor;
varying float vAlfa;

vec4 mover(vec4 a, vec4 b) {
  int tipo = int(a.w + 0.5);
  vec3 p = a.xyz;
  float alfa = b.y, e = b.w;
  if (tipo == 1) {
    float g = uTiempo * e;
    p.xz = mat2(cos(g), sin(g), -sin(g), cos(g)) * p.xz;
  } else if (tipo == 2) {
    p.y = mod(p.y + uTiempo * e + 1.5, 3.0) - 1.5;
    alfa *= smoothstep(1.5, 1.0, abs(p.y));
  } else if (tipo == 3) {
    float u = fract(e + uTiempo * 0.12);
    p *= u;
    alfa *= smoothstep(0.08, 0.2, u) * (1.0 - u);
  } else if (tipo == 4) {
    alfa *= 0.25 + 0.75 * abs(sin(uTiempo * 1.1 + e * PI));
  } else if (tipo == 5) {
    float u = fract(e + uTiempo * 0.55);
    p.y -= (1.0 - abs(2.0 * u - 1.0)) * 0.17;
    alfa *= smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
  } else if (tipo == 6) {
    float u = fract(e + uTiempo * 0.13), v = fract(u * 2.0);
    vec3 nubeP = vec3(0.0, 1.0, 0.0);
    vec3 de = u < 0.5 ? vec3(-1.15, 0.36, 0.05) : nubeP;
    vec3 hasta = u < 0.5 ? nubeP : vec3(1.15, 0.36, 0.05);
    vec3 medio = mix(de, hasta, 0.5) + vec3(0.0, 0.5, 0.15);
    p = mix(mix(de, medio, v), mix(medio, hasta, v), v) + a.xyz * 0.06;
    alfa *= smoothstep(0.0, 0.1, v) * smoothstep(1.0, 0.9, v);
  } else if (tipo == 7) {
    float u = fract(e + uTiempo * 0.15), k = min(1.0, u * 1.2);
    p.x = a.x * k + sin(k * PI * 8.0) * 0.05 * (1.0 - k);
    p.y = mix(1.42, a.y, 0.45 * k + 0.55 * k * k);
    alfa *= smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.9, u);
  } else if (tipo == 8) {
    float g = a.x + uTiempo * (0.32 + 0.09 * a.z), r = a.y;
    p = vec3(cos(g) * r, 0.0, sin(g) * r);
    float c = cos(1.02), s = sin(1.02);
    p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
    float h = a.z * 2.0944;
    p.xy = vec2(cos(h) * p.x - sin(h) * p.y, sin(h) * p.x + cos(h) * p.y);
  } else if (tipo == 9) {
    // cada engranaje gira al revés del vecino y tanto más rápido como menos dientes tiene
    float cual = floor(a.z + 0.5);
    vec3 eje = cual < 0.5 ? vec3(-0.75, -0.18, 0.225) : cual < 1.5 ? vec3(0.565, 0.3, -0.3) : vec3(1.065, -0.566, 0.45);
    float g = a.x + uTiempo * eje.z;
    p = vec3(eje.xy + a.y * vec2(cos(g), sin(g)), (a.z - cual) * 1.1);
  }
  return vec4(p, alfa);
}

void main() {
  // cada una sale a su tiempo, así la figura se deshace de a poco
  float k = clamp((uK - aAzar.w * 0.45) / 0.55, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec4 de = mover(aDe, aDeLuz), a = mover(aA, aALuz);
  vec3 p = (uGiro * vec4(mix(de.xyz, a.xyz, k), 1.0)).xyz;
  float tam = mix(aDeLuz.x, aALuz.x, k), alfa = mix(de.w, a.w, k), tono = mix(aDeLuz.z, aALuz.z, k);
  float suelta = sin(PI * k);
  vec3 q = p + aAzar.xyz * 4.0;
  p += vec3(sin(q.y * 2.1 + uTiempo), cos(q.x * 1.9 + uTiempo * 0.8), sin((q.x + q.y) * 1.6 + uTiempo * 0.9)) * suelta * (0.12 + aAzar.x * 0.34);

  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // el ratón aparta las que tiene cerca
  vec2 d = gl_Position.xy / gl_Position.w - uRaton;
  d.x *= uAspecto;
  float empuje = uEmpuje * exp(-dot(d, d) * 22.0);
  gl_Position.xy += normalize(d + 0.0001) * vec2(1.0 / uAspecto, 1.0) * empuje * 0.09 * gl_Position.w;
  gl_PointSize = clamp(tam * (1.0 + empuje * 0.6) * uPx / -mv.z, 1.0, 13.0);

  vColor = mix(uColorA, uColorB, smoothstep(0.2, 0.75, tono));
  vColor = mix(vColor, uColorC, smoothstep(0.89, 0.93, tono));
  vColor = mix(vColor, vec3(0.94, 0.97, 1.0), step(0.84, tono) * step(tono, 0.9));
  // lo de atrás, más tenue
  vAlfa = alfa * mix(0.4, 1.0, smoothstep(-1.5, 1.0, p.z));
}`;

const FRAGMENTOS = /* glsl */ `
varying vec3 vColor;
varying float vAlfa;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(vColor, min(1.0, smoothstep(0.5, 0.04, d) * vAlfa * 1.25));
}`;

export function crearEnjambreNotas({ contenedor, inicial, pausado }: {
  contenedor: HTMLElement; inicial: FiguraNota; pausado: () => boolean;
}): EnjambreNotas | null {
  const renderer = crearRender({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  if (!renderer) return null;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tactil ? 1.7 : 1.75));
  const lienzo = renderer.domElement;
  lienzo.className = 'absolute inset-0 h-full w-full';
  contenedor.append(lienzo);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const n = tactil || window.innerWidth < 700 ? 6500 : 12000;
  const geo = new THREE.BufferGeometry();
  const azar = sembrado(29);
  const hechas = new Map<FiguraNota, Nube>();
  const de = (f: FiguraNota) => {
    let x = hechas.get(f);
    if (!x) { x = FIGURAS[f](n, sembrado(f.length * 97 + f.charCodeAt(0))); hechas.set(f, x); }
    return x;
  };
  const poner = (lado: 'aDe' | 'aA', { a, b }: Nube) => ([[lado, a], [`${lado}Luz`, b]] as const).forEach(([nombre, datos]) => {
    const hay = geo.getAttribute(nombre) as THREE.BufferAttribute | undefined;
    if (hay) { hay.array.set(datos); hay.needsUpdate = true; } else geo.setAttribute(nombre, new THREE.BufferAttribute(Float32Array.from(datos), 4));
  });
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));   // three la pide
  geo.setAttribute('aAzar', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, azar), 4));
  let actual = inicial;
  let sigue: FiguraNota | null = null;
  poner('aDe', polvo(n, azar));
  poner('aA', de(inicial));

  const u = {
    uGiro: { value: new THREE.Matrix4() },
    uK: { value: pausado() ? 1 : 0 },
    uTiempo: { value: 0 },
    uPx: { value: 1 },
    uAspecto: { value: 1 },
    uEmpuje: { value: 0 },
    uRaton: { value: new THREE.Vector2(9, 9) },
    uColorA: { value: new THREE.Color('#6ea8ff') },
    uColorB: { value: new THREE.Color('#5eead4') },
    uColorC: { value: new THREE.Color('#ff9a4d') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms: u, vertexShader: VERTICES, fragmentShader: FRAGMENTOS,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const puntos = new THREE.Points(geo, material);
  puntos.frustumCulled = false;
  escena.add(puntos);

  const medir = () => {
    const ancho = contenedor.clientWidth || 1, alto = contenedor.clientHeight || 1;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    // la cámara se aleja lo que haga falta para que la figura quepa a lo ancho y a lo alto
    const mide = Math.max(CABE.alto, CABE.ancho / camara.aspect);
    const lejos = mide / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camara.position.set(0, 0, lejos);
    camara.updateProjectionMatrix();
    u.uAspecto.value = camara.aspect;
    const porUnidad = alto / mide;               // px por unidad en el plano de la figura
    u.uPx.value = renderer.getPixelRatio() * lejos * (1.15 + porUnidad * 0.0165);
  };

  let tiempo = 0;
  let raton = { x: 0, y: 0, cerca: false };
  const suave = { x: 0, y: 0 };
  const giro = new THREE.Euler();
  const cambiar = (f: FiguraNota) => {
    poner('aDe', de(actual));
    poner('aA', de(f));
    actual = f;
    u.uK.value = 0;
  };
  const actualizar = (dt: number, quieto: boolean) => {
    u.uK.value = quieto ? 1 : Math.min(1, u.uK.value + dt / DURA);
    if (sigue && u.uK.value === 1) { const f = sigue; sigue = null; cambiar(f); if (quieto) u.uK.value = 1; }
    suave.x += (raton.x - suave.x) * Math.min(1, dt * 3);
    suave.y += (raton.y - suave.y) * Math.min(1, dt * 3);
    u.uEmpuje.value += ((raton.cerca && !quieto ? 1 : 0) - u.uEmpuje.value) * Math.min(1, dt * 5);
    u.uGiro.value.makeRotationFromEuler(giro.set(0.24 + suave.y * 0.3 + Math.sin(tiempo * 0.19) * 0.05, -0.42 + Math.sin(tiempo * 0.23) * 0.3 + suave.x * 0.7, 0));
    u.uTiempo.value = tiempo;
  };

  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  const cuadro = (ms: number) => {
    raf = 0;
    if (!visible) return;
    const dt = anterior ? Math.max(0.001, Math.min(0.05, (ms - anterior) / 1000)) : 0.016;
    anterior = ms;
    const quieto = pausado();
    if (!quieto) tiempo += dt;
    actualizar(quieto ? 0 : dt, quieto);
    renderer.render(escena, camara);
    if (!quieto) pedir();
    else anterior = 0;
  };
  const pedir = () => { if (!raf && visible && compilada) raf = requestAnimationFrame(cuadro); };

  const mover = (ev: PointerEvent) => {
    if (ev.pointerType !== 'mouse') return;
    const caja = lienzo.getBoundingClientRect();
    const [x, y] = [(ev.clientX - caja.left) / caja.width, (ev.clientY - caja.top) / caja.height];
    raton = { x: Math.max(-1, Math.min(1, x - 0.5)), y: Math.max(-1, Math.min(1, y - 0.5)), cerca: true };
    u.uRaton.value.set(x * 2 - 1, 1 - y * 2);
  };
  window.addEventListener('pointermove', mover, { passive: true });
  const dejarDeVer = vigilarVista(contenedor, (visto) => { visible = visto; if (visto) { anterior = 0; pedir(); } });
  const tamano = new ResizeObserver(() => { medir(); pedir(); });
  tamano.observe(contenedor);
  const pausa = new MutationObserver(() => { anterior = 0; pedir(); });
  pausa.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });

  medir();
  actualizar(0, pausado());
  const lista = compilados(renderer, renderer.compile(escena, camara), () => viva).then((ok) => { compilada = ok; pedir(); return ok; });

  (lienzo as unknown as Record<string, unknown>).__notas = {
    estado: () => ({ actual, sigue, k: u.uK.value, tiempo, n }),
    dibujar: (dt = 0.05, veces = 1) => {
      for (let i = 0; i < veces; i++) { tiempo += dt; actualizar(dt, false); }
      renderer.render(escena, camara);
    },
  };

  return {
    lista,
    mostrar: (f) => { sigue = f === actual ? null : f; pedir(); },
    destruir: () => {
      cancelAnimationFrame(raf);
      viva = false;
      visible = false;
      dejarDeVer();
      tamano.disconnect();
      pausa.disconnect();
      window.removeEventListener('pointermove', mover);
      geo.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}
