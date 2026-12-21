// La estufa del alto horno (Cowper) en 3D, cortada por la mitad para verla por
// dentro. Alterna sus dos fases: "en gas" quema gas de alto horno y los humos
// calientan el enrejado de ladrillo; "en viento" el aire frío atraviesa ese
// ladrillo y sale caliente hacia las toberas. Es un modelo ilustrativo: el
// calor se calcula por capas y las temperaturas son valores típicos.
import * as THREE from 'three';
import { RUIDO } from './ruido';
import { crearTaller, rodar, v3, type Escena3D, type Montaje, type Rotulo } from './base';

export type ParteEstufa =
  | 'cupula' | 'camara' | 'enrejado' | 'quemador' | 'gas' | 'aire' | 'caliente' | 'frio' | 'humos';
export type FaseEstufa = 'gas' | 'cambio' | 'viento';
export type Estufa3D = Escena3D & { fase: (f: 'gas' | 'viento') => void };

type Opciones = Montaje<ParteEstufa> & {
  alFase: (f: FaseEstufa) => void;
  dato: (id: 'cupula' | 'salida') => HTMLElement | null;
};

const RO = 2.3;                 // radio exterior
const RI = 2.0;                 // radio interior
const ALTO = 8.6;               // hasta donde empieza la cúpula
const CHATA = 0.78;             // achatamiento de la cúpula
const MURO = -0.55;             // muro entre la cámara de combustión y el enrejado
const REJA = 1.5;               // piso del enrejado
const CIMA = 7.7;               // techo del enrejado
const N = 24;                   // capas de ladrillo, de abajo hacia arriba
const T_GAS = 10;               // duración de cada tramo (s)
const T_CAMBIO = 1.4;
const T_VIENTO = 8;
const CICLO = T_GAS + T_VIENTO + 2 * T_CAMBIO;

type Punto = [number, number, number, number];   // x, y, z, color

export function crearEstufa({ alFase, dato, ...montaje }: Opciones): Estufa3D | null {
  const taller = crearTaller(montaje.contenedor);
  if (!taller) return null;
  const { escena, guardar, std, poner, barra, tubo, foco, resplandor, tactil } = taller;

  const chapa = std(0x8d5240, { metalness: 0.45, roughness: 0.55, side: THREE.DoubleSide });
  const refractario = std(0x6e3a27, { metalness: 0, roughness: 0.95, side: THREE.DoubleSide, emissive: 0x200902 });
  const boveda = std(0x6e3a27, { metalness: 0, roughness: 0.95, side: THREE.DoubleSide, emissive: 0xff6a10, emissiveIntensity: 0.4 });
  const ladrillo = std(0xb9744a, { metalness: 0, roughness: 0.9 });
  const hueco = guardar(new THREE.MeshBasicMaterial({ color: 0x120a08 }));
  const acero = std(0x6d7687, { metalness: 0.75, roughness: 0.38 });
  const aceroOscuro = std(0x2f3542, { metalness: 0.7, roughness: 0.5 });
  const oxido = std(0x7a4a3a, { metalness: 0.5, roughness: 0.6 });
  const amarillo = std(0xd9a441, { metalness: 0.45, roughness: 0.45 });
  const gasMat = std(0x7c7f55, { metalness: 0.55, roughness: 0.5 });
  const azul = std(0x3b6fb5, { metalness: 0.55, roughness: 0.45 });
  const caliente = std(0xb8542f, { metalness: 0.55, roughness: 0.45, emissive: 0x3a1204 });
  const humoMat = std(0x55705c, { metalness: 0.5, roughness: 0.55 });

  // --- Carcasa: solo la mitad de atrás ----------------------------------------------
  poner(new THREE.CylinderGeometry(RO, RO, ALTO, 64, 1, true, Math.PI / 2, Math.PI), chapa, escena, v3(0, ALTO / 2, 0));
  poner(new THREE.CylinderGeometry(RI, RI, ALTO - 0.2, 64, 1, true, Math.PI / 2, Math.PI), refractario, escena, v3(0, ALTO / 2 + 0.1, 0));
  [[RO, chapa], [RI, boveda]].forEach(([r, mat]) => {
    const c = poner(new THREE.SphereGeometry(r as number, 64, 24, Math.PI, Math.PI, 0, Math.PI / 2), mat as THREE.Material, escena, v3(0, ALTO, 0));
    c.scale.y = CHATA;
  });
  [0.35, 2.4, 3.6, 5.3, 7.0, ALTO].forEach((y) => {
    poner(new THREE.TorusGeometry(RO + 0.02, 0.055, 8, 64, Math.PI), oxido, escena, v3(0, y, 0)).rotation.x = -Math.PI / 2;
  });

  // Cara del corte: el ladrillo de la pared y de la bóveda
  const forma = new THREE.Shape();
  forma.moveTo(-RO, 0);
  forma.lineTo(RO, 0);
  forma.lineTo(RO, ALTO);
  forma.absellipse(0, ALTO, RO, RO * CHATA, 0, Math.PI, false);
  forma.lineTo(-RO, 0);
  const vano = new THREE.Path();
  vano.moveTo(-RI, 0.2);
  vano.lineTo(-RI, ALTO);
  vano.absellipse(0, ALTO, RI, RI * CHATA, Math.PI, 0, true);
  vano.lineTo(RI, 0.2);
  vano.lineTo(-RI, 0.2);
  forma.holes.push(vano);
  poner(new THREE.ShapeGeometry(forma, 48), ladrillo);
  // bocas por donde entran y salen las tuberías
  ([[-1, 1.55, 0.22], [-1, 0.75, 0.16], [-1, 4.4, 0.36], [1, 0.55, 0.24]] as const).forEach(([lado, y, r]) => {
    poner(new THREE.PlaneGeometry(RO - RI + 0.02, r * 2), hueco, escena, v3((lado * (RO + RI)) / 2, y, 0.004));
  });
  poner(new THREE.CylinderGeometry(RO + 0.25, RO + 0.35, 0.3, 64), std(0x525866, { metalness: 0.05, roughness: 0.95 }), escena, v3(0, -0.15, 0));

  // --- Muro, pisos y parrilla ----------------------------------------------------------
  const fondo = (x: number, r = RI) => Math.sqrt(Math.max(0.04, r * r - x * x));
  const bloque = (x0: number, x1: number, y0: number, y1: number, z: number, mat: THREE.Material) =>
    poner(new THREE.BoxGeometry(x1 - x0, y1 - y0, z), mat, escena, v3((x0 + x1) / 2, (y0 + y1) / 2, -z / 2));
  bloque(MURO - 0.11, MURO + 0.11, 0.2, 7.9, fondo(MURO), ladrillo);
  bloque(-RI, MURO - 0.11, 1.0, 1.2, fondo(-1.33), ladrillo);

  // Media luna desde el muro hasta la pared (para la parrilla y el techo del enrejado)
  const media = (x0: number, r: number) => {
    const s = new THREE.Shape();
    s.moveTo(x0, 0);
    s.lineTo(r, 0);
    s.absarc(0, 0, r, 0, Math.acos(x0 / r), false);
    s.lineTo(x0, 0);
    return s;
  };
  const parrilla = new THREE.ExtrudeGeometry(media(MURO + 0.11, RI), { depth: 0.15, bevelEnabled: false, curveSegments: 32 });
  parrilla.rotateX(-Math.PI / 2);
  poner(parrilla, aceroOscuro, escena, v3(0, REJA - 0.15, 0));
  [0.05, 0.75, 1.45].forEach((x) => barra(v3(x, 0.2, -0.12), v3(x, REJA - 0.15, -0.12), 0.08, acero));

  // --- El enrejado: su color es la temperatura de cada capa ---------------------------------
  const capas = new Array<number>(N).fill(0).map((_, i) => 0.21 + 0.65 * (i / (N - 1)) ** 0.6);
  const uni = {
    uT: { value: capas },
    uTiempo: { value: 0 },
    uGas: { value: 1 },
    uViento: { value: 0 },
  };
  const COLOR_CALOR = /* glsl */ `
    uniform float uT[${N}];
    uniform float uTiempo, uGas, uViento;
    vec3 calor(float t) {
      vec3 c = mix(vec3(0.17, 0.2, 0.33), vec3(0.45, 0.13, 0.09), smoothstep(0.0, 0.3, t));
      c = mix(c, vec3(0.86, 0.3, 0.07), smoothstep(0.3, 0.55, t));
      c = mix(c, vec3(1.0, 0.67, 0.2), smoothstep(0.55, 0.8, t));
      return mix(c, vec3(1.0, 0.92, 0.66), smoothstep(0.8, 1.0, t));
    }`;
  const vertice = /* glsl */ `
    varying vec3 vP;
    void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

  const anchoEnrejado = RI - 0.02 - (MURO + 0.11);
  const caraEnrejado = new THREE.PlaneGeometry(anchoEnrejado, CIMA - REJA);
  caraEnrejado.translate(MURO + 0.11 + anchoEnrejado / 2, (REJA + CIMA) / 2, 0.006);
  poner(caraEnrejado, guardar(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: vertice,
    fragmentShader: /* glsl */ `
      ${COLOR_CALOR}
      ${RUIDO}
      varying vec3 vP;
      void main() {
        float s = clamp((vP.y - ${REJA.toFixed(1)}) / ${(CIMA - REJA).toFixed(1)}, 0.0, 1.0) * ${(N - 1).toFixed(1)};
        int i = int(floor(s));
        int j = i < ${N - 1} ? i + 1 : i;
        float t = mix(uT[i], uT[j], fract(s));
        float fila = floor(vP.y / 0.2);
        float px = fract((vP.x + 0.07) / 0.34);
        float canal = step(0.62, px);
        float junta = max(step(fract(vP.y / 0.2), 0.1), step(abs(fract((vP.x + mod(fila, 2.0) * 0.17) / 0.34) - 0.3), 0.025));
        vec3 pieza = calor(t) * (0.88 + 0.14 * snoise(vec3(vP.xy * 9.0, 1.0))) * (1.0 - junta * 0.3);
        // por los canales bajan los humos o sube el aire
        float baja = smoothstep(0.25, 0.85, snoise(vec3(vP.x * 7.0, vP.y * 2.4 + uTiempo * 3.0, uTiempo * 0.4)));
        float sube = smoothstep(0.25, 0.85, snoise(vec3(vP.x * 7.0, vP.y * 2.4 - uTiempo * 3.2, uTiempo * 0.4)));
        vec3 ducto = calor(t) * 0.25;
        ducto += vec3(1.0, 0.62, 0.2) * baja * uGas * (0.3 + 0.6 * t);
        ducto += mix(vec3(0.35, 0.6, 1.0), vec3(1.0, 0.78, 0.4), t) * sube * uViento * 0.8;
        gl_FragColor = vec4(mix(pieza, ducto, canal), 1.0);
      }`,
  })));
  const techo = new THREE.ShapeGeometry(media(MURO + 0.11, RI - 0.01), 32);
  techo.rotateX(-Math.PI / 2);
  techo.translate(0, CIMA, 0);
  poner(techo, guardar(new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: vertice,
    fragmentShader: /* glsl */ `
      ${COLOR_CALOR}
      varying vec3 vP;
      void main() {
        vec2 q = fract(vec2(vP.x + 0.07, vP.z) / 0.34) - 0.5;
        float boca = 1.0 - smoothstep(0.24, 0.3, length(q));
        vec3 pieza = calor(uT[${N - 1}]);
        gl_FragColor = vec4(mix(pieza, pieza * 0.3, boca), 1.0);
      }`,
  })));

  // --- Quemador y llama -----------------------------------------------------------------
  const XQ = -1.33;
  poner(new THREE.CylinderGeometry(0.3, 0.36, 0.42, 24), aceroOscuro, escena, v3(XQ, 1.41, -0.34));
  poner(new THREE.TorusGeometry(0.3, 0.04, 8, 32), amarillo, escena, v3(XQ, 1.62, -0.34)).rotation.x = Math.PI / 2;
  const uLlama = { uTiempo: uni.uTiempo, uFuego: { value: 1 } };
  const llama = new THREE.PlaneGeometry(1.3, 5.9);
  llama.translate(XQ, 1.6 + 2.95, -0.3);
  poner(llama, guardar(new THREE.ShaderMaterial({
    uniforms: uLlama, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTiempo, uFuego;
      varying vec2 vUv;
      ${RUIDO}
      void main() {
        float x = vUv.x * 2.0 - 1.0, y = vUv.y;
        float n = snoise(vec3(x * 2.2, y * 5.0 - uTiempo * 3.4, uTiempo * 0.5));
        float m = snoise(vec3(x * 5.0, y * 11.0 - uTiempo * 6.0, 1.7));
        float ancho = mix(0.95, 0.4, y);
        float forma = smoothstep(ancho, ancho * 0.15, abs(x + 0.3 * n * y));
        float alto = smoothstep(1.0, 0.12, y + 0.22 * n + 0.1 * m);
        float a = forma * alto * uFuego;
        vec3 col = mix(vec3(1.0, 0.32, 0.02), vec3(1.0, 0.92, 0.6), smoothstep(0.25, 0.95, a + 0.25 * (1.0 - y)));
        gl_FragColor = vec4(col, a * 0.95);
      }`,
  })));

  // --- Tuberías y chimenea ----------------------------------------------------------------
  barra(v3(-5.0, 1.55, -0.08), v3(-RO, 1.55, -0.08), 0.22, gasMat);
  barra(v3(-RI, 1.55, -0.34), v3(XQ - 0.25, 1.45, -0.34), 0.13, gasMat);
  barra(v3(-5.0, 0.75, -0.08), v3(-RO, 0.75, -0.08), 0.16, azul);
  tubo([v3(-RI, 0.75, -0.3), v3(XQ - 0.1, 0.78, -0.34), v3(XQ, 1.2, -0.34)], 0.11, azul);
  barra(v3(-5.2, 4.4, -0.3), v3(-RO + 0.03, 4.4, -0.3), 0.36, caliente);
  barra(v3(RO, 0.55, -0.08), v3(5.2, 0.55, -0.08), 0.24, azul);
  tubo([v3(2.05, 0.95, -1.15), v3(3.1, 0.95, -1.55), v3(4.3, 0.95, -2.2)], 0.26, humoMat);
  poner(new THREE.CylinderGeometry(0.3, 0.44, 10.4, 24), oxido, escena, v3(4.3, 5.2, -2.2));
  [2.5, 6.0, 10.3].forEach((y) => {
    poner(new THREE.TorusGeometry(y > 10 ? 0.31 : 0.38, 0.05, 8, 32), amarillo, escena, v3(4.3, y, -2.2)).rotation.x = Math.PI / 2;
  });

  // --- Válvulas: verdes si dejan pasar, rojas si están cerradas -----------------------------
  const ABIERTA = new THREE.Color(0x34d399);
  const CERRADA = new THREE.Color(0xef4444);
  const valvula = (p: THREE.Vector3, r: number) => {
    const mat = std(0x34d399, { emissive: 0x34d399, emissiveIntensity: 0.55, metalness: 0.2 });
    poner(new THREE.CylinderGeometry(r * 1.35, r * 1.35, 0.3, 24), aceroOscuro, escena, p).rotation.z = Math.PI / 2;
    poner(new THREE.TorusGeometry(r * 1.38, 0.05, 8, 32), mat, escena, p).rotation.y = Math.PI / 2;
    barra(v3(p.x, p.y + r * 1.2, p.z), v3(p.x, p.y + r * 1.35 + 0.42, p.z), 0.035, acero);
    const volante = poner(new THREE.TorusGeometry(0.2, 0.035, 8, 6), mat, escena, v3(p.x, p.y + r * 1.35 + 0.44, p.z));
    volante.rotation.x = Math.PI / 2;
    return (abierta: number) => {
      mat.color.copy(CERRADA).lerp(ABIERTA, abierta);
      mat.emissive.copy(mat.color);
      volante.rotation.z = abierta * Math.PI;
    };
  };
  const vGas = [valvula(v3(-3.4, 1.55, -0.08), 0.22), valvula(v3(-4.1, 0.75, -0.08), 0.16), valvula(v3(3.2, 0.95, -1.6), 0.26)];
  const vViento = [valvula(v3(-3.5, 4.4, -0.3), 0.36), valvula(v3(3.4, 0.55, -0.08), 0.24)];

  // --- Flechas que marcan por dónde va cada corriente ------------------------------------------
  const geoFlecha = guardar(new THREE.ConeGeometry(0.12, 0.34, 10));
  const camino = (puntos: Punto[], gas: boolean) => {
    const p = puntos.map(([x, y, z]) => v3(x, y, z));
    const color = puntos.map((q) => new THREE.Color(q[3]));
    const largo = [0];
    for (let i = 1; i < p.length; i++) largo.push(largo[i - 1] + p[i].distanceTo(p[i - 1]));
    const total = largo[largo.length - 1];
    const flechas = Array.from({ length: Math.max(2, Math.round(total / 1.15)) }, () => {
      const material = guardar(new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const m = new THREE.Mesh(geoFlecha, material);
      escena.add(m);
      return { m, material };
    });
    return { p, color, largo, total, flechas, gas };
  };
  const VERDOSO = 0xd3da86, CLARO = 0xfff1c4, AMARILLO = 0xffc766, NARANJA = 0xff8d35, GRIS = 0xa9b4a4;
  const FRIO = 0x7cc4ff, LILA = 0xc7a8ff, TIBIO = 0xffc06b, HIRVE = 0xffa04a;
  const corrientes = [
    // en gas: quemador, sube por la cámara, gira en la cúpula, baja por el enrejado y sale a la chimenea
    camino([
      [-5.0, 1.55, 0.3, VERDOSO], [-2.2, 1.55, 0.3, VERDOSO], [XQ, 1.85, 0.2, AMARILLO], [XQ, 4.5, 0.2, CLARO],
      [XQ, 7.6, 0.2, CLARO], [-1.1, 9.1, 0.2, CLARO], [-0.35, 9.75, 0.2, AMARILLO], [0.6, 9.65, 0.2, AMARILLO],
      [1.15, 8.8, 0.2, AMARILLO], [0.83, CIMA, 0.2, NARANJA], [0.83, 3.6, 0.2, NARANJA], [0.83, 1.7, 0.2, GRIS],
      [1.35, 1.0, -0.3, GRIS], [3.0, 0.95, -1.2, GRIS], [4.3, 1.2, -1.75, GRIS], [4.3, 10.6, -1.75, GRIS],
    ], true),
    camino([[-5.0, 0.75, 0.25, FRIO], [-2.2, 0.75, 0.25, FRIO], [-1.55, 0.85, 0.2, FRIO], [XQ, 1.7, 0.2, AMARILLO]], true),
    camino([[0.15, CIMA, 0.12, AMARILLO], [0.15, 4.5, 0.12, NARANJA], [0.15, 1.6, 0.12, GRIS]], true),
    camino([[1.51, CIMA - 0.2, 0.12, AMARILLO], [1.51, 4.5, 0.12, NARANJA], [1.51, 1.6, 0.12, GRIS]], true),
    // en viento: el aire frío entra bajo la parrilla, sube, cruza la cúpula y sale por la tubería caliente
    camino([
      [5.2, 0.55, 0.3, FRIO], [2.2, 0.55, 0.3, FRIO], [1.1, 0.9, 0.2, FRIO], [0.83, 1.7, 0.2, LILA],
      [0.83, 4.6, 0.2, TIBIO], [0.83, CIMA, 0.2, CLARO], [1.15, 8.8, 0.2, CLARO], [0.6, 9.65, 0.2, CLARO],
      [-0.35, 9.75, 0.2, CLARO], [-1.1, 9.1, 0.2, CLARO], [XQ, 7.6, 0.2, AMARILLO], [XQ, 4.4, 0.2, HIRVE],
      [-2.2, 4.4, 0.3, HIRVE], [-5.2, 4.4, 0.3, HIRVE],
    ], false),
    camino([[0.15, 1.6, 0.12, FRIO], [0.15, 4.5, 0.12, LILA], [0.15, CIMA, 0.12, TIBIO]], false),
    camino([[1.51, 1.6, 0.12, FRIO], [1.51, 4.5, 0.12, LILA], [1.51, CIMA - 0.2, 0.12, TIBIO]], false),
  ];

  // --- Resplandores, humo de la chimenea y luces ------------------------------------------------
  const brilloQuemador = resplandor(v3(XQ, 1.9, 0.1), 1.9, 0xffa030, 0.75);
  const brilloCupula = resplandor(v3(0, 9.2, 0.2), 3.4, 0xff7a18, 0.3);
  const brilloSalida = resplandor(v3(-4.9, 4.4, 0.2), 1.7, 0xff8a2a, 0);
  const humo = Array.from({ length: tactil ? 7 : 12 }, () => resplandor(v3(4.3, 10.6, -2.2), 0.8, 0x8d97a8, 0));
  const luzLlama = foco(0xff7a1a, 8, 6, v3(XQ, 3.0, 0.9));
  const luzCupula = foco(0xff9a40, 5, 5, v3(0, 9.0, 1.0));
  taller.suelo(9.5, -0.3);

  // --- Animación ------------------------------------------------------------------------------
  let reloj = 0;
  let tiempo = 0;
  let gas = 1;
  let viento = 0;
  let fase: FaseEstufa = 'gas';
  let humos = 0.4;              // temperatura relativa con la que salen los humos
  let aire = 0.6;               // y con la que sale el aire
  let espera = 0;
  const pos = v3(), dir = v3(), arriba = v3(0, 1, 0), tinte = new THREE.Color();

  const faseDe = (r: number): FaseEstufa =>
    r < T_GAS ? 'gas' : r < T_GAS + T_CAMBIO ? 'cambio' : r < T_GAS + T_CAMBIO + T_VIENTO ? 'viento' : 'cambio';

  // Intercambio de calor capa por capa: el gas entra por arriba, el aire por abajo
  const intercambiar = (dt: number) => {
    let g = 1;
    for (let i = N - 1; i >= 0; i--) {
      const d = g - capas[i];
      capas[i] += d * Math.min(1, dt * 0.2) * gas;
      g -= d * 0.15;
    }
    let a = 0;
    for (let i = 0; i < N; i++) {
      const d = capas[i] - a;
      capas[i] -= d * Math.min(1, dt * 0.13) * viento;
      a += d * 0.15;
    }
    humos = g;
    aire = a;
  };

  const escribir = () => {
    const redondo = (t: number) => Math.round(t / 10) * 10;
    const cupula = dato('cupula');
    if (cupula) cupula.textContent = `≈ ${redondo(200 + 1150 * Math.max(capas[N - 1], gas * 0.98))} °C`;
    const salida = dato('salida');
    if (salida) salida.textContent = `≈ ${redondo(fase === 'viento' ? 150 + 1150 * aire : 130 + 320 * humos)} °C`;
  };

  const avanzar = (dt: number) => {
    reloj = (reloj + dt) % CICLO;
    tiempo += dt;
    const nueva = faseDe(reloj);
    if (nueva !== fase) {
      fase = nueva;
      alFase(fase);
      espera = 0;
    }
    const mezcla = Math.min(1, dt * 4);
    gas += ((fase === 'gas' ? 1 : 0) - gas) * mezcla;
    viento += ((fase === 'viento' ? 1 : 0) - viento) * mezcla;
    intercambiar(dt);

    uni.uTiempo.value = tiempo;
    uni.uGas.value = gas;
    uni.uViento.value = viento;
    uLlama.uFuego.value = gas;
    vGas.forEach((v) => v(gas));
    vViento.forEach((v) => v(viento));

    corrientes.forEach((c) => {
      const fuerza = c.gas ? gas : viento;
      c.flechas.forEach(({ m, material }, i) => {
        const t = ((tiempo * 1.7) / c.total + i / c.flechas.length) % 1;
        const d = t * c.total;
        let k = 1;
        while (k < c.largo.length - 1 && c.largo[k] < d) k++;
        const u = (d - c.largo[k - 1]) / (c.largo[k] - c.largo[k - 1] || 1);
        pos.lerpVectors(c.p[k - 1], c.p[k], u);
        dir.subVectors(c.p[k], c.p[k - 1]).normalize();
        material.color.copy(tinte.lerpColors(c.color[k - 1], c.color[k], u));
        m.position.copy(pos);
        m.quaternion.setFromUnitVectors(arriba, dir);
        m.scale.setScalar(fuerza * Math.min(1, t * c.total * 2, (1 - t) * c.total * 2));
        m.visible = fuerza > 0.03;
      });
    });

    const tiembla = 0.85 + 0.15 * Math.sin(tiempo * 11) * Math.sin(tiempo * 17.3);
    brilloQuemador.material.opacity = 0.75 * gas * tiembla;
    brilloCupula.material.opacity = 0.15 + 0.3 * capas[N - 1];
    brilloSalida.material.opacity = 0.7 * viento * aire;
    boveda.emissiveIntensity = 0.15 + 0.5 * Math.max(capas[N - 1] - 0.3, gas * 0.7);
    luzLlama.intensity = 8 * gas * tiembla;
    luzCupula.intensity = 1.5 + 5 * capas[N - 1];
    humo.forEach((s, i) => {
      const t = (tiempo * 0.22 + i / humo.length) % 1;
      s.position.set(4.3 + t * t * 1.6, 10.55 + t * 1.9, -2.2);
      s.scale.setScalar(0.5 + t * 1.5);
      s.material.opacity = 0.34 * gas * Math.min(1, t * 6) * (1 - t);
    });

    espera -= dt;
    if (espera <= 0) {
      espera = 0.2;
      escribir();
    }
  };

  const rotulos: Rotulo<ParteEstufa>[] = [
    { parte: 'cupula', punto: () => v3(0.2, 10.15, 0.1), dx: 64, dy: -14 },
    { parte: 'camara', punto: () => v3(XQ, 6.2, 0.2), dx: -74, dy: -10 },
    { parte: 'enrejado', punto: () => v3(1.55, 5.4, 0.1), dx: 56, dy: -8 },
    { parte: 'quemador', punto: () => v3(XQ + 0.2, 1.55, 0.1), dx: 40, dy: -46 },
    { parte: 'gas', punto: () => v3(-4.6, 1.75, 0), dx: -10, dy: -40, opacidad: () => 0.4 + 0.6 * gas },
    { parte: 'aire', punto: () => v3(-4.6, 0.62, 0.1), dx: -8, dy: 22, opacidad: () => 0.4 + 0.6 * gas },
    { parte: 'caliente', punto: () => v3(-3.8, 4.75, 0), dx: -20, dy: -34, opacidad: () => 0.45 + 0.55 * viento },
    { parte: 'frio', punto: () => v3(4.6, 0.75, 0.1), dx: 6, dy: -34, opacidad: () => 0.4 + 0.6 * viento },
    { parte: 'humos', punto: () => v3(4.3, 8.6, -2.2), dx: 26, dy: -14, opacidad: () => 0.4 + 0.6 * gas },
  ];

  const bucle = rodar(taller, montaje, {
    nombre: 'estufa',
    encuadre: {
      objetivo: v3(0, 5.25, 0),
      medioAlto: 6.15,
      medioAncho: (aspecto) => (aspecto < 1.1 ? 5.45 : 6.6),
      azimut: 0,
      elevacion: 0.09,
      vaiven: 0.13,
      limite: 0.6,
    },
    rotulos,
    avanzar,
    estado: () => ({ reloj, fase, gas, viento, capas: [capas[0], capas[N / 2], capas[N - 1]], humos, aire }),
  });
  alFase(fase);
  avanzar(0);

  return {
    lista: bucle.lista,
    destruir: bucle.destruir,
    // saltar a una fase (también en pausa: se muestra de una vez)
    fase: (f) => {
      reloj = f === 'gas' ? 0.01 : T_GAS + T_CAMBIO + 0.01;
      if (montaje.pausado()) {
        gas = f === 'gas' ? 1 : 0;
        viento = 1 - gas;
      }
      espera = 0;
      avanzar(0);
      bucle.pedir();
    },
  };
}
