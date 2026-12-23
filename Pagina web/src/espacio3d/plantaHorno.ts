// La planta del alto horno en 3D, abierta por delante para ver por dentro: las capas de
// coque y mineral, la zona cohesiva, las toberas, el arrabio y la escoria en el crisol;
// dos skips que suben la carga, la doble campana, las cuatro estufas, la perforadora y la
// taponadora de la piquera, el carro torpedo y la cuchara de escoria. Es un modelo
// ilustrativo, hecho por código (no usa archivos 3D externos). Lo usan la tarjeta de
// proyectos (escenaHorno.ts) y el juego (juegos/horno).
import * as THREE from 'three';
import { RUIDO } from './ruido';
import { fundir, v3, type Taller } from './base';
import type { Trozo } from './carroBascula';
import { armarMaquinas } from './maquinasPiquera';

export const RAD = THREE.MathUtils.degToRad;
export const CORTE = RAD(55);                       // media abertura del corte frontal
export const BASE = 0.9;                            // altura del piso del horno
export const INICIO = CORTE;
export const LARGO = Math.PI * 2 - CORTE * 2;
type Perfil = [number, number][];            // (radio, altura)

const EXTERIOR: Perfil = [[2.4, 0], [2.4, 1.9], [2.8, 3.1], [2.8, 3.9], [1.98, 8.3], [1.98, 9.15]];
const INTERIOR: Perfil = [[2.0, 0.35], [2.0, 1.9], [2.42, 3.1], [2.42, 3.9], [1.66, 8.3], [1.66, 9.15]];
export const CARGA = [0x23242a, 0x8a3b22, 0xd9d3c3];  // coque, mineral y caliza

/** Punto a distancia r del eje, en el ángulo phi (0 = hacia quien mira). */
export const enPhi = (r: number, phi: number, y: number) => new THREE.Vector3(r * Math.sin(phi), y, r * Math.cos(phi));
export const escalon = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
/** Cuántas capas caben a la vista en el juego. */
export const CAPAS_MAX = 30;

export function armarPlanta(taller: Taller, { juego = false }: { juego?: boolean } = {}) {
  const { escena, guardar, std, foco, tactil } = taller;

  // --- Materiales ----------------------------------------------------------------
  const chapa = std(0x9b5641, { side: THREE.DoubleSide, roughness: 0.55, metalness: 0.4 });
  const refractario = std(0x7d432c, { side: THREE.DoubleSide, roughness: 0.95, metalness: 0, emissive: 0x2a0c02 });
  const ladrillo = std(0xc07a4c, { side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  const acero = std(0x6d7687, { metalness: 0.75, roughness: 0.38 });
  const aceroOscuro = std(0x2f3542, { metalness: 0.7, roughness: 0.5 });
  const oxido = std(0x7a4a3a, { metalness: 0.5, roughness: 0.6 });
  const amarillo = std(0xd9a441, { metalness: 0.45, roughness: 0.45 });
  const concreto = std(0x525866, { metalness: 0.05, roughness: 0.95 });
  const brasa = guardar(new THREE.MeshBasicMaterial({ color: 0xffa23a }));

  const horno = new THREE.Group();
  horno.position.y = BASE;
  escena.add(horno);

  const poner = (geo: THREE.BufferGeometry, mat: THREE.Material, padre: THREE.Object3D = horno, pos?: THREE.Vector3) =>
    taller.poner(geo, mat, padre, pos);
  const revolucion = (perfil: Perfil, segmentos = 72) =>
    new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), segmentos, INICIO, LARGO);
  // Cara plana del corte, en el ángulo phi, a partir de un contorno (radio, altura)
  const cara = (contorno: Perfil, phi: number) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(contorno.map(([r, y]) => new THREE.Vector2(r, y))));
    g.rotateY(phi - Math.PI / 2);
    return g;
  };
  // Aro horizontal que respeta el corte
  const aro = (radio: number, grosor: number, y: number, mat: THREE.Material) => {
    const m = poner(new THREE.TorusGeometry(radio, grosor, 8, 90, LARGO), mat, horno, v3(0, y, 0));
    m.rotation.set(-Math.PI / 2, 0, INICIO - Math.PI / 2);
    return m;
  };
  const pasarela = (dentro: number, fuera: number, y: number) => {
    const m = poner(new THREE.RingGeometry(dentro, fuera, 90, 1, INICIO - Math.PI / 2, LARGO), aceroOscuro, horno, v3(0, y, 0));
    m.rotation.x = -Math.PI / 2;
    (m.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    aro(fuera, 0.03, y + 0.38, amarillo);
    for (let phi = INICIO + 0.1; phi < INICIO + LARGO; phi += RAD(20)) {
      poner(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 6), amarillo, horno, enPhi(fuera, phi, y + 0.19));
    }
  };
  const barra = (a: THREE.Vector3, b: THREE.Vector3, radio: number, mat: THREE.Material, padre: THREE.Object3D = horno) =>
    taller.barra(a, b, radio, mat, padre);
  const tubo = (puntos: THREE.Vector3[], radio: number, mat: THREE.Material, padre: THREE.Object3D = horno) =>
    taller.tubo(puntos, radio, mat, padre);

  // --- Cuerpo del horno ------------------------------------------------------------
  poner(revolucion(EXTERIOR), chapa);
  poner(revolucion(INTERIOR), refractario);
  const pared: Perfil = [...EXTERIOR, ...[...INTERIOR].reverse(), [0, 0.35], [0, 0]];
  poner(cara(pared, CORTE), ladrillo);
  poner(cara(pared, -CORTE), ladrillo);
  [0.25, 1.0, 1.9, 3.1, 5.0, 6.1, 7.2, 8.3].forEach((y) => {
    const r = y <= 1.9 ? 2.42 : y <= 3.1 ? 2.82 : y <= 3.9 ? 2.82 : y >= 8.3 ? 2.0 : 2.8 - (0.82 * (y - 3.9)) / 4.4;
    aro(r, 0.06, y, oxido);
  });
  pasarela(2.82, 3.3, 3.9);
  pasarela(1.98, 2.75, 8.3);

  // Cono superior y tolva de recepción
  const cono: Perfil = [[1.98, 9.15], [1.35, 9.95], [0.8, 10.2]];
  poner(revolucion(cono), chapa);
  const paredCono: Perfil = [...cono, [0.66, 10.2], [1.22, 9.86], [1.72, 9.15]];
  poner(cara(paredCono, CORTE), ladrillo);
  poner(cara(paredCono, -CORTE), ladrillo);
  poner(revolucion([[0.55, 10.62], [0.62, 10.66], [1.12, 11.25]]), chapa);
  aro(1.12, 0.05, 11.25, amarillo);
  [CORTE + 0.2, Math.PI, -CORTE - 0.2].forEach((phi) => barra(enPhi(0.9, phi, 9.9), enPhi(0.82, phi, 10.9), 0.05, acero));

  // Doble campana: la pequeña arriba, la grande dentro del tragante
  const campanaGrande = new THREE.Group();
  const campanaChica = new THREE.Group();
  horno.add(campanaGrande, campanaChica);
  poner(new THREE.ConeGeometry(1.14, 0.78, 44), amarillo, campanaGrande);
  poner(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), acero, campanaGrande, v3(0, 0.9, 0));
  poner(new THREE.ConeGeometry(0.55, 0.46, 36), amarillo, campanaChica);
  poner(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), acero, campanaChica, v3(0, 0.85, 0));

  // --- La carga dentro del horno ------------------------------------------------------
  // En el juego las capas son las que cargó quien juega, el crisol se llena y se vacía y
  // el fuego cambia con el calor; en la tarjeta es un dibujo que se repite.
  const uCarga = {
    uTiempo: { value: 0 },
    uCalor: { value: 1 },                                   // 0 frío, 1 normal, 2 muy caliente
    uMetal: { value: 1.015 }, uEscoria: { value: 1.41 },    // hasta dónde llegan en el crisol
    uNivel: { value: 9 },                                   // hasta dónde está lleno el horno
    uBaja: { value: 0 },                                    // lo que ha bajado la carga
    uTope: { value: new Float32Array(CAPAS_MAX).fill(99) },
    uTono: { value: Array.from({ length: CAPAS_MAX }, () => new THREE.Color(CARGA[0])) },
    uVeta: { value: Array.from({ length: CAPAS_MAX }, () => new THREE.Vector4(1, 1, 1, 0)) },   // color y cuánta
    uCoque: { value: new Float32Array(CAPAS_MAX) },
  };
  const materialCarga = guardar(new THREE.ShaderMaterial({
    uniforms: uCarga, side: THREE.DoubleSide, defines: juego ? { JUEGO: '', CAPAS: CAPAS_MAX } : {},
    vertexShader: /* glsl */ `
      varying vec3 vP;
      void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTiempo, uCalor, uMetal, uEscoria;
      #ifdef JUEGO
        uniform float uNivel, uBaja, uTope[CAPAS], uCoque[CAPAS];
        uniform vec3 uTono[CAPAS];
        uniform vec4 uVeta[CAPAS];
      #endif
      varying vec3 vP;
      ${RUIDO}
      void main() {
        float r = length(vP.xz), y = vP.y;
        float n = snoise(vP * 7.0);
        float grano = snoise(vP * 19.0);
        vec3 cCoque = vec3(0.11, 0.11, 0.135) + vec3(0.07) * smoothstep(0.1, 0.7, grano);
        #ifdef JUEGO
          float monton = 0.16 * sin(r * 1.6);
          if (y > uNivel + monton - 0.18) discard;
          float yb = y + uBaja - monton + n * 0.022;
          int c = 0;
          for (int i = 0; i < CAPAS; i++) { c = i; if (yb <= uTope[i]) break; }
          float coque = uCoque[c];
          vec3 cMineral = uTono[c] * (0.8 + 0.42 * smoothstep(-0.3, 0.6, n));
          cMineral = mix(cMineral, uVeta[c].rgb, smoothstep(1.0 - uVeta[c].a, 1.06 - uVeta[c].a, grano * 0.5 + 0.5));
        #else
          // capas alternas que van bajando
          float capa = fract((y + uTiempo * 0.14 - 0.16 * sin(r * 1.6)) / 0.74);
          float coque = smoothstep(0.47, 0.53, capa + n * 0.07);
          vec3 cMineral = mix(vec3(0.50, 0.20, 0.12), vec3(0.68, 0.35, 0.20), smoothstep(-0.2, 0.5, n));
          cMineral = mix(cMineral, vec3(0.86, 0.82, 0.72), smoothstep(0.62, 0.8, grano));
        #endif
        vec3 col = mix(cMineral, cCoque, coque);
        // el gas caliente sube y va tiñendo la carga
        col += vec3(0.55, 0.16, 0.0) * smoothstep(8.0, 3.0, y) * (1.0 - coque) * 0.55 * uCalor;
        // zona cohesiva (en forma de V invertida): el mineral se ablanda
        float yc = 4.55 + (uCalor - 1.0) * 0.7 - 0.82 * r;
        float cohesiva = smoothstep(0.75, 0.25, abs(y - yc));
        col = mix(col, vec3(1.0, 0.36 + 0.2 * uCalor, 0.08 * uCalor) * (0.9 + 0.2 * n) * mix(0.6, 1.0, min(uCalor, 1.0)), cohesiva * (1.0 - coque));
        // debajo solo queda coque, y por él gotea el metal
        float bajo = smoothstep(yc - 0.15, yc - 0.65, y);
        float gotas = smoothstep(0.42, 0.75, snoise(vec3(vP.x * 6.0, vP.y * 2.4 + uTiempo * 2.2, vP.z * 6.0)));
        col = mix(col, cCoque * 1.15 + vec3(1.0, 0.44, 0.04) * gotas, bajo);
        // frente a las toberas, el aire caliente quema el coque
        float fuego = smoothstep(0.72 * mix(0.6, 1.0, min(uCalor, 1.0)), 0.1, length(vec2(r - 1.68, (y - 1.85) * 1.5)) + 0.07 * snoise(vP * 5.0 + uTiempo * 4.0));
        col = mix(col, vec3(1.0, 0.94, 0.66), fuego);
        // escoria flotando sobre el arrabio
        float escoria = smoothstep(uEscoria + 0.04, uEscoria - 0.04, y + 0.02 * n);
        col = mix(col, vec3(0.80, 0.40, 0.07) * (0.92 + 0.22 * snoise(vP * 4.0 + uTiempo * 0.5)), escoria);
        float metal = smoothstep(uMetal + 0.035, uMetal - 0.035, y + 0.015 * n);
        float olas = snoise(vec3(vP.x * 2.2 - uTiempo * 0.5, vP.y * 5.0, vP.z * 2.2));
        col = mix(col, mix(vec3(1.0, 0.44, 0.02), vec3(1.0, 0.88, 0.38), smoothstep(-0.5, 0.8, olas)), metal);
        #ifdef JUEGO
          // un horno que se enfría pasa del amarillo al rojo oscuro
          col = mix(col * vec3(0.36, 0.11, 0.08) + vec3(0.015, 0.012, 0.014), col, smoothstep(0.16, 0.8, uCalor));
        #endif
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  // en el juego, la superficie de la carga sube y baja: su color es el de la última capa
  const lechoMat = std(CARGA[1], { roughness: 1, metalness: 0, flatShading: true, side: THREE.DoubleSide });
  const abajo: Perfil = [[0, 0.36], [1.98, 0.36], [1.98, 1.9], [2.39, 3.1], [2.39, 3.9], [1.63, 8.3]];
  const carga: Perfil = juego ? [...abajo, [1.63, 9.1], [0, 9.1]] : [...abajo, [1.63, 8.45], [1.15, 8.68], [0.6, 8.52], [0, 8.3]];
  poner(cara(carga, CORTE - 0.004), materialCarga);
  poner(cara(carga, -CORTE + 0.004), materialCarga);
  const lecho = juego
    ? poner(revolucion([0, 0.3, 0.6, 0.9, 1.2, 1.45, 1.64].map((r) => [r, 0.16 * Math.sin(r * 1.6) - 0.18])), lechoMat)
    : poner(revolucion([[0, 8.3], [0.6, 8.52], [1.15, 8.68], [1.63, 8.45]]), materialCarga);

  // --- Anillo de viento y toberas -----------------------------------------------------
  const vientoCaliente = std(0xb8542f, { metalness: 0.55, roughness: 0.45, emissive: 0x3a1204 });
  aro(3.22, 0.23, 2.5, vientoCaliente);
  for (let grados = 66; grados <= 294; grados += 28.5) {
    const phi = RAD(grados);
    barra(enPhi(3.16, phi, 2.34), enPhi(2.45, phi, 1.82), 0.085, aceroOscuro);
    poner(new THREE.SphereGeometry(0.11, 14, 10), brasa, horno, enPhi(2.42, phi, 1.81));
  }

  // --- Estufas, chimenea y colector de polvo --------------------------------------------
  const estufa = std(0x8d5240, { metalness: 0.45, roughness: 0.55 });
  const ESTUFAS = [v3(3.75, 0, -4.2), v3(5.25, 0, -3.5), v3(6.65, 0, -2.55), v3(7.92, 0, -1.4)];
  ESTUFAS.forEach((p) => {
    poner(new THREE.CylinderGeometry(0.68, 0.72, 6.5, 32), estufa, horno, v3(p.x, 2.35, p.z));
    poner(new THREE.SphereGeometry(0.69, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), acero, horno, v3(p.x, 5.6, p.z));
    [0.3, 2.0, 3.8, 5.55].forEach((y) => {
      const a = poner(new THREE.TorusGeometry(0.72, 0.045, 8, 40), oxido, horno, v3(p.x, y, p.z));
      a.rotation.x = Math.PI / 2;
    });
  });
  poner(new THREE.CylinderGeometry(0.26, 0.42, 13, 24), oxido, horno, v3(8.7, 5.6, -4.3));
  [3, 7, 11.7].forEach((y) => {
    const a = poner(new THREE.TorusGeometry(0.36, 0.05, 8, 32), amarillo, horno, v3(8.7, y, -4.3));
    a.rotation.x = Math.PI / 2;
  });
  const colector = v3(-3.7, 0, -3.4);
  poner(new THREE.CylinderGeometry(0.85, 0.85, 2.6, 32), estufa, horno, v3(colector.x, 3.9, colector.z));
  poner(new THREE.CylinderGeometry(0.85, 0.2, 0.9, 32), estufa, horno, v3(colector.x, 2.15, colector.z));
  poner(new THREE.CylinderGeometry(0.25, 0.85, 0.75, 32), acero, horno, v3(colector.x, 5.57, colector.z));
  [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(([dx, dz]) => {
    barra(v3(colector.x + dx, -BASE, colector.z + dz), v3(colector.x + dx, 2.7, colector.z + dz), 0.07, aceroOscuro);
  });

  // --- Tuberías y las flechas que marcan por dónde va cada flujo -----------------------
  const gasSube = std(0x7c7f55, { metalness: 0.55, roughness: 0.5 });
  [RAD(150), RAD(210)].forEach((phi) => {
    tubo([enPhi(1.3, phi, 9.9), enPhi(1.9, phi, 11.2), v3(0, 12.35, -1.75)], 0.17, gasSube);
  });
  const bajante = tubo([v3(0, 12.35, -1.75), v3(-1.5, 12.1, -2.3), v3(-2.9, 8.4, -3.05), v3(colector.x, 5.9, colector.z)], 0.3, gasSube);
  const [e1, , , e4] = ESTUFAS;
  const gasEstufas = tubo([v3(colector.x, 4.4, -4.2), v3(colector.x + 0.3, 0.2, -5.2), v3(0.6, -0.35, -5.6), v3(e1.x, 0.2, e1.z - 0.7)], 0.2, gasSube);
  const aireCaliente = tubo([...[...ESTUFAS].reverse().map((p) => v3(p.x - 0.2, 2.5, p.z + 0.72)), enPhi(3.22, RAD(138), 2.5)], 0.26, vientoCaliente);
  const azul = std(0x3b6fb5, { metalness: 0.55, roughness: 0.45 });
  const aireFrio = tubo([v3(11.2, -0.45, -1.5), v3(9.4, -0.45, -1.15), v3(e4.x, -0.2, e4.z)], 0.22, azul);
  tubo(ESTUFAS.map((p) => v3(p.x, -0.45, p.z)), 0.18, azul);
  const humo = tubo([v3(8.3, 0.5, -1.95), v3(8.65, 0.4, -2.9), v3(8.7, 0.5, -3.9)], 0.19, std(0x4d8a5c, { metalness: 0.5, roughness: 0.5 }));

  const geoFlecha = guardar(new THREE.ConeGeometry(0.11, 0.3, 10));
  const flujos = ([
    [aireCaliente, 0xffb05a, 6, 0.3], [aireFrio, 0x7cc4ff, 4, 0.34], [bajante, 0xd7dd8b, 6, 0.3],
    [gasEstufas, 0xd7dd8b, 7, 0.22], [humo, 0x8ff0a4, 3, 0.4],
  ] as [THREE.CatmullRomCurve3, number, number, number][]).map(([curva, color, n, radio]) => {
    const material = guardar(new THREE.MeshBasicMaterial({ color }));
    const flechas = Array.from({ length: n }, () => {
      const m = new THREE.Mesh(geoFlecha, material);
      horno.add(m);
      return m;
    });
    return { curva, flechas, radio };
  });

  // --- Sangrado de arrabio y de escoria ------------------------------------------------
  const uCorre = { uTiempo: { value: 0 } };
  const liquido = (frio: string, caliente: string, rapidez: number) => guardar(new THREE.ShaderMaterial({
    uniforms: uCorre, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTiempo; varying vec2 vUv;
      ${RUIDO}
      void main() {
        float n = snoise(vec3(vUv.x * 12.0 - uTiempo * ${rapidez.toFixed(1)}, vUv.y * 4.0, uTiempo * 0.3));
        gl_FragColor = vec4(mix(${frio}, ${caliente}, smoothstep(-0.45, 0.75, n)), 1.0);
      }`,
  }));
  const arrabio = liquido('vec3(1.0, 0.45, 0.03)', 'vec3(1.0, 0.93, 0.52)', 6);
  const escoriaMat = liquido('vec3(0.66, 0.27, 0.04)', 'vec3(1.0, 0.66, 0.2)', 2.4);

  // Cinta plana que sigue una curva (el líquido dentro del canal)
  const cinta = (curva: THREE.Curve<THREE.Vector3>, ancho: number, alzado: number, desfase = 0) => {
    const n = 40;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = curva.getPointAt(t);
      const d = curva.getTangentAt(t);
      const lado = v3(-d.z, 0, d.x).normalize();
      const a = p.clone().addScaledVector(lado, desfase - ancho / 2);
      const b = p.clone().addScaledVector(lado, desfase + ancho / 2);
      if (alzado) { b.copy(a); b.y += alzado; }
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      uv.push(t, 0, t, 1);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const corre: Record<'arrabio' | 'escoria', THREE.Mesh[]> = { arrabio: [], escoria: [] };
  const deCual = (mat: THREE.Material) => corre[mat === arrabio ? 'arrabio' : 'escoria'];
  const canal = (puntos: THREE.Vector3[], mat: THREE.Material) => {
    const curva = new THREE.CatmullRomCurve3(puntos);
    deCual(mat).push(poner(cinta(curva, 0.26, 0), mat));
    const borde = std(0x3a2a24, { side: THREE.DoubleSide, roughness: 0.9, metalness: 0.1 });
    [-0.16, 0.16].forEach((d) => {
      const g = cinta(curva, 0, 0.13, d);
      g.translate(0, -0.03, 0);
      poner(g, borde);
    });
    return curva;
  };
  const chorro = (puntos: THREE.Vector3[], radio: number, mat: THREE.Material) => {
    deCual(mat).push(poner(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos), 30, radio, 10), mat));
  };

  const piquera = enPhi(2.4, RAD(74), 0.72);
  poner(new THREE.TorusGeometry(0.17, 0.06, 8, 20), aceroOscuro, horno, piquera).rotation.y = RAD(74);
  const caeArrabio = enPhi(3.2, RAD(74), 0.04);
  chorro([piquera, enPhi(2.82, RAD(74), 0.6), caeArrabio], 0.085, arrabio);
  canal([caeArrabio, v3(3.75, 0.02, 1.5), v3(4.2, 0.01, 2.15), v3(4.55, 0.0, 2.45)], arrabio);
  chorro([v3(4.55, 0.0, 2.45), v3(4.78, -0.08, 2.52), v3(4.9, -0.34, 2.55)], 0.07, arrabio);

  const notaEscoria = enPhi(2.4, RAD(-80), 1.24);
  poner(new THREE.TorusGeometry(0.14, 0.05, 8, 20), aceroOscuro, horno, notaEscoria).rotation.y = RAD(-80);
  const caeEscoria = enPhi(3.25, RAD(-80), 0.12);
  chorro([notaEscoria, enPhi(2.85, RAD(-80), 1.02), caeEscoria], 0.075, escoriaMat);
  canal([caeEscoria, v3(-3.75, 0.02, 1.4), v3(-4.1, -0.06, 2.0)], escoriaMat);
  chorro([v3(-4.1, -0.06, 2.0), v3(-4.25, -0.18, 2.2), v3(-4.3, -0.42, 2.28)], 0.065, escoriaMat);

  // Piso de la nave de colada
  const losa = (x: number, z: number, w: number, d: number) => {
    poner(new THREE.BoxGeometry(w, 0.14, d), concreto, horno, v3(x, -0.15, z));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => {
      barra(v3(x + i * (w / 2 - 0.1), -BASE, z + j * (d / 2 - 0.1)), v3(x + i * (w / 2 - 0.1), -0.2, z + j * (d / 2 - 0.1)), 0.06, aceroOscuro);
    });
  };
  losa(3.45, 1.45, 2.1, 1.9);
  losa(-3.55, 1.2, 1.5, 1.5);
  // detrás del canal, donde se estacionan la perforadora y la taponadora
  losa(4.55, -0.6, 3.3, 2.2);
  losa(5.35, 1.2, 1.7, 1.4);
  const baranda = [v3(2.95, -0.08, -1.66), v3(6.16, -0.08, -1.66), v3(6.16, -0.08, 1.86)];
  baranda.slice(1).forEach((b, i) => {
    const a = baranda[i];
    [0.24, 0.46].forEach((y) => barra(v3(a.x, y - 0.08, a.z), v3(b.x, y - 0.08, b.z), 0.022, amarillo));
    const n = Math.round(a.distanceTo(b) / 0.8);
    for (let j = i ? 1 : 0; j <= n; j++) {
      const p = a.clone().lerp(b, j / n);
      barra(p, p.clone().setY(0.38), 0.022, amarillo);
    }
  });
  const maquinas = armarMaquinas(taller, horno, piquera, RAD(74), -0.08, { acero, aceroOscuro, amarillo });

  // Carro torpedo y cuchara de escoria (van sobre rieles, a ras de suelo)
  const suelo = -BASE;
  const riel = (x0: number, x1: number, z: number) => {
    [-0.22, 0.22].forEach((d) => barra(v3(x0, suelo + 0.05, z + d), v3(x1, suelo + 0.05, z + d), 0.035, acero));
    for (let x = x0 + 0.1; x < x1; x += 0.42) poner(new THREE.BoxGeometry(0.12, 0.04, 0.7), aceroOscuro, horno, v3(x, suelo + 0.02, z));
  };
  const ruedas = (x: number, z: number) => {
    [-0.22, 0.22].forEach((dz) => [-0.16, 0.16].forEach((dx) => {
      poner(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 16), acero, horno, v3(x + dx, suelo + 0.19, z + dz)).rotation.x = Math.PI / 2;
    }));
  };
  riel(3.6, 8.2, 2.55);
  const cuerpoTorpedo = new THREE.CapsuleGeometry(0.37, 1.25, 8, 24);
  cuerpoTorpedo.rotateZ(Math.PI / 2);
  poner(cuerpoTorpedo, std(0x565d6b, { metalness: 0.7, roughness: 0.4 }), horno, v3(5.35, suelo + 0.66, 2.55));
  [4.6, 6.1].forEach((x) => {
    ruedas(x, 2.55);
    poner(new THREE.BoxGeometry(0.52, 0.12, 0.52), aceroOscuro, horno, v3(x, suelo + 0.33, 2.55));
  });
  poner(new THREE.CylinderGeometry(0.19, 0.21, 0.16, 24, 1, true), aceroOscuro, horno, v3(4.92, suelo + 1.03, 2.55));
  const bocaArrabio = poner(new THREE.CircleGeometry(0.17, 24), arrabio, horno, v3(4.92, suelo + 1.08, 2.55));
  bocaArrabio.rotation.x = -Math.PI / 2;

  riel(-5.4, -3.2, 2.28);
  ruedas(-4.3, 2.28);
  poner(new THREE.CylinderGeometry(0.52, 0.34, 0.66, 28, 1, true), std(0x565d6b, { metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }), horno, v3(-4.3, suelo + 0.64, 2.28));
  const bocaEscoria = poner(new THREE.CircleGeometry(0.47, 28), escoriaMat, horno, v3(-4.3, suelo + 0.9, 2.28));
  bocaEscoria.rotation.x = -Math.PI / 2;

  // --- Puente inclinado y skips ---------------------------------------------------------
  const pie = v3(-7.0, 0.42, 0);
  const cima = v3(-1.28, 12.75, 0);
  const rampa = cima.clone().sub(pie);
  const pendiente = Math.atan2(rampa.y, rampa.x);
  const fuera = v3(-Math.sin(pendiente), Math.cos(pendiente), 0); // perpendicular a la rampa
  const enRampa = (s: number, z: number, alzado = 0) => pie.clone().addScaledVector(rampa, s).addScaledVector(fuera, alzado).add(v3(0, 0, z));
  [-0.66, -0.2, 0.2, 0.66].forEach((z) => barra(enRampa(-0.02, z), enRampa(1.02, z), 0.04, acero, escena));
  [-0.7, 0.7].forEach((z) => {
    barra(enRampa(0, z, -0.42), enRampa(1, z, -0.42), 0.06, oxido, escena);
    for (let i = 0; i < 12; i++) {
      barra(enRampa(i / 12, z, -0.42), enRampa((i + 0.5) / 12, z), 0.028, oxido, escena);
      barra(enRampa((i + 0.5) / 12, z), enRampa((i + 1) / 12, z, -0.42), 0.028, oxido, escena);
    }
    [0.3, 0.58, 0.84].forEach((s) => {
      const p = enRampa(s, z, -0.42);
      barra(v3(p.x, 0, z), p, 0.07, aceroOscuro, escena);
    });
  });
  for (let i = 0; i <= 22; i++) barra(enRampa(i / 22, -0.7, -0.03), enRampa(i / 22, 0.7, -0.03), 0.025, aceroOscuro, escena);
  poner(new THREE.BoxGeometry(2.0, 0.9, 1.9), concreto, escena, v3(-7.35, 0.02, 0));
  // polea en lo alto
  const polea = poner(new THREE.TorusGeometry(0.34, 0.07, 8, 28), amarillo, escena, v3(cima.x + 0.05, cima.y + 0.55, 0));
  [-0.7, 0.7].forEach((z) => barra(enRampa(0.97, z), v3(cima.x + 0.05, cima.y + 0.55, 0), 0.05, oxido, escena));

  const geoPiedra = guardar(new THREE.IcosahedronGeometry(1, 0));
  const geoMonton = guardar(new THREE.SphereGeometry(1, 14, 8));
  const materialesCarga = CARGA.map((c) => std(c, { roughness: 0.95, metalness: 0, flatShading: true }));
  const trozosCarga = materialesCarga.map((material, i): Trozo => ({ material, geo: geoPiedra, talla: [0.11, 0.085, 0.09][i] }));
  const skips = [-0.43, 0.43].map((z) => {
    const g = new THREE.Group();
    escena.add(g);
    poner(new THREE.BoxGeometry(0.86, 0.06, 0.36), amarillo, g, v3(0, -0.16, 0));
    [-0.19, 0.19].forEach((dz) => poner(new THREE.BoxGeometry(0.86, 0.42, 0.04), amarillo, g, v3(0, 0.04, dz)));
    poner(new THREE.BoxGeometry(0.05, 0.42, 0.38), amarillo, g, v3(-0.43, 0.04, 0));
    poner(new THREE.BoxGeometry(0.05, 0.26, 0.38), amarillo, g, v3(0.43, -0.04, 0)).rotation.z = -0.5;
    [-0.28, 0.28].forEach((x) => [-0.22, 0.22].forEach((dz) => {
      poner(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14), aceroOscuro, g, v3(x, -0.22, dz)).rotation.x = Math.PI / 2;
    }));
    const piedras = Array.from({ length: 16 }, (_, i) => {
      const m: THREE.Mesh = new THREE.Mesh(geoPiedra, materialesCarga[0]);
      m.position.set(-0.32 + (i % 6) * 0.13, 0.08 + (i % 3) * 0.055, -0.1 + ((i * 7) % 5) * 0.05);
      m.scale.setScalar(0.085 + ((i * 3) % 4) * 0.012);
      m.rotation.set(i, i * 2, i * 3);
      g.add(m);
      return m;
    });
    // un montón por debajo, para que entre las piedras chicas no se vea el fondo
    const monton: THREE.Mesh = new THREE.Mesh(geoMonton, materialesCarga[0]);
    monton.position.set(0, 0.06, 0);
    g.add(monton);
    const cable = barra(v3(0, 0, 0), v3(0, 1, 0), 0.012, aceroOscuro, escena);
    return { g, z, piedras, monton, cable };
  });
  const carrete = v3(cima.x + 0.05, cima.y + 0.55, 0);
  const tensar = (cable: THREE.Mesh, desde: THREE.Vector3) => {
    const d = carrete.clone().setZ(desde.z).sub(desde);
    cable.position.copy(desde).addScaledVector(d, 0.5);
    cable.scale.y = d.length(); // la barra base mide 1
    cable.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
  };

  // --- Material que cae por las campanas ------------------------------------------------
  const nPiedras = tactil ? 46 : 80;
  const lluvia = Array.from({ length: nPiedras }, () => {
    const m: THREE.Mesh = new THREE.Mesh(geoPiedra, materialesCarga[0]);
    m.visible = false;
    escena.add(m);
    return { m, vel: v3(0, 0, 0), piso: 0 };
  });
  let turnoPiedra = 0;
  const soltar = (pos: THREE.Vector3, vel: THREE.Vector3, piso: number, trozo: Trozo) => {
    const p = lluvia[turnoPiedra++ % lluvia.length];
    p.m.visible = true;
    p.m.material = trozo.material;
    p.m.geometry = trozo.geo;
    p.m.position.copy(pos);
    p.m.scale.setScalar(trozo.talla * (0.6 + Math.random() * 0.45));
    p.vel.copy(vel);
    p.piso = piso;
  };

  // --- Chispas y resplandores ------------------------------------------------------------
  const nChispas = tactil ? 90 : 170;
  const posChispas = new Float32Array(nChispas * 3).fill(-50);
  const chispas = Array.from({ length: nChispas }, () => ({ vel: v3(0, 0, 0), vida: 0 }));
  const geoChispas = guardar(new THREE.BufferGeometry());
  geoChispas.setAttribute('position', new THREE.BufferAttribute(posChispas, 3));
  const puntosChispas = new THREE.Points(geoChispas, guardar(new THREE.PointsMaterial({
    color: 0xffc061, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })));
  puntosChispas.frustumCulled = false;
  horno.add(puntosChispas);
  const FUENTES = [caeArrabio.clone(), v3(4.9, -0.28, 2.55), piquera.clone(), v3(-4.3, -0.3, 2.28)];

  const resplandor = (p: THREE.Vector3, escala: number, color = 0xff7a18, opacidad = 0.7) =>
    taller.resplandor(p, escala, color, opacidad, horno);
  const brillos = [
    resplandor(piquera, 1.3, 0xffa030, 0.8),
    resplandor(caeArrabio, 1.5),
    resplandor(v3(4.92, -0.2, 2.55), 1.3),
    resplandor(notaEscoria, 0.8, 0xff8a20, 0.6),
    resplandor(v3(-4.3, -0.05, 2.28), 1.4, 0xff6a10, 0.45),
  ];
  const luzPiquera = foco(0xff7a1a, 9, 7, v3(2.95, BASE + 0.8, 1.5));
  const luzTorpedo = foco(0xff8a2a, 5, 4, v3(4.9, BASE + 0.4, 3.0));
  const luzCuchara = foco(0xff6a18, 4, 4, v3(-4.0, BASE + 0.5, 2.4));
  const luzDentro = foco(0xff9a40, 6, 4.5, v3(0, BASE + 2.0, 1.4));
  // Las estufas se turnan: dos queman gas y se calientan (se les ve el quemador) mientras las
  // otras dos calientan el viento
  const quemadores = ESTUFAS.map((p) => resplandor(v3(p.x - 0.12, 0.62, p.z + 0.78), 0.95, 0xff9a3c, 0));

  if (!juego) taller.suelo(12.5);

  fundir(horno, [lecho, bocaArrabio, bocaEscoria, ...corre.arrabio, ...corre.escoria, ...flujos.flatMap((f) => f.flechas)], guardar);
  fundir(escena, [polea, ...skips.map((s) => s.cable)], guardar);
  skips.forEach((s) => fundir(s.g, [...s.piedras, s.monton], guardar));

  // --- Lo que mueve cada escena --------------------------------------------------------
  /** Un skip en su sitio: `viaje` de 0 (foso) a 1 (arriba), `volteo` de 0 a 1 y qué tan lleno va. */
  const ponerSkip = (i: number, viaje: number, volteo: number, lleno: number, trozoDe: (piedra: number) => Trozo) => {
    const s = skips[i];
    s.g.position.copy(enRampa(0.045 + viaje * 0.955, s.z, 0.32));
    s.g.rotation.z = pendiente;
    if (volteo > 0) {
      // se vuelca hacia la tolva
      s.g.position.x += volteo * 0.42;
      s.g.position.y += volteo * 0.12;
      s.g.rotation.z = pendiente - volteo * RAD(108);
    }
    s.monton.visible = lleno > 0.08;
    s.monton.material = trozoDe(0).material;
    s.monton.scale.set(0.38, 0.05 + 0.13 * lleno, 0.165);
    s.piedras.forEach((m, j) => {
      m.visible = lleno > j / s.piedras.length;
      const t = trozoDe(j);
      m.material = t.material;
      m.geometry = t.geo;
      m.scale.setScalar(t.talla * (0.82 + ((j * 3) % 4) * 0.12));
    });
    tensar(s.cable, s.g.position);
  };
  /** Cuánto se abre cada campana, de 0 a 1. */
  const abrirCampanas = (chica: number, grande: number) => {
    campanaChica.position.y = 10.46 - chica * 0.3;
    campanaGrande.position.y = 9.52 - grande * 0.38;
  };
  const caer = (dt: number) => lluvia.forEach((p) => {
    if (!p.m.visible) return;
    p.vel.y -= 8 * dt;
    p.m.position.addScaledVector(p.vel, dt);
    p.m.rotation.x += dt * 6;
    if (p.m.position.y < p.piso) p.m.visible = false;
  });
  /** `fuerza` de cada fuente: dos del arrabio, la piquera y la cuchara de escoria. */
  const chispear = (dt: number, fuerza: number[]) => {
    chispas.forEach((c, i) => {
      c.vida -= dt;
      if (c.vida <= 0) {
        const cual = i % FUENTES.length;
        if (!fuerza[cual] || Math.random() > 0.12) { posChispas[i * 3 + 1] = -50; return; }
        const f = FUENTES[cual];
        posChispas.set([f.x, f.y, f.z], i * 3);
        c.vel.set((Math.random() - 0.5) * 2.2, 0.9 + Math.random() * 2.4, (Math.random() - 0.5) * 2.2).multiplyScalar(fuerza[cual]);
        c.vida = 0.3 + Math.random() * 0.6;
        return;
      }
      c.vel.y -= 7 * dt;
      posChispas[i * 3] += c.vel.x * dt;
      posChispas[i * 3 + 1] += c.vel.y * dt;
      posChispas[i * 3 + 2] += c.vel.z * dt;
    });
    geoChispas.attributes.position.needsUpdate = true;
  };
  const fluir = (tiempo: number) => {
    flujos.forEach(({ curva, flechas, radio }) => {
      flechas.forEach((f, i) => {
        const t = (tiempo * 0.14 + i / flechas.length) % 1;
        curva.getPointAt(t, f.position);
        f.position.y += radio;
        f.quaternion.setFromUnitVectors(v3(0, 1, 0), curva.getTangentAt(t));
        f.scale.setScalar(Math.min(1, t * 8, (1 - t) * 8));
      });
    });
    // cada turno, una estufa pasa a soplar y otra vuelve a calentarse
    quemadores.forEach((q, i) => {
      const turno = (tiempo / 7 + i) % 4;
      const quema = Math.min(1, turno * 3, Math.max(0, (2 - turno) * 3));
      q.material.opacity = 0.85 * quema * (0.85 + 0.15 * Math.sin(tiempo * 13 + i * 2));
    });
  };

  return {
    horno, skips, polea, soltar, bocaArrabio, bocaEscoria, trozosCarga, geoPiedra, uCarga, uCorre, lecho, corre, brillos, luzPiquera, luzTorpedo, luzCuchara, luzDentro,
    maquinas, estufas: ESTUFAS, ponerSkip, abrirCampanas, caer, chispear, fluir, acero, aceroOscuro, oxido, amarillo, concreto,
  };
}
