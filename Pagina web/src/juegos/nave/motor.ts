// El motor del juego de la nave: el mundo avanza hacia la cámara, la nave se mueve en su
// plano y dispara hacia el fondo. Aquí están las rocas, los disparos, los jefes, la cámara
// y los controles. Los textos y los menús están en Juego.tsx.
import * as THREE from 'three';
import { crearNitidez, crearRender, preparar as compilar, prepararEntorno, vigilarVista } from '../../espacio3d/comun';
import { crearNave } from '../../espacio3d/nave';
import { geometriaRoca } from '../../espacio3d/rocas';
import { crearBanderas } from './banderas';
import { crearEfectos } from './efectos';
import { crearAgujero, crearGalaxia, type Galaxia3D } from './galaxias';
import { ARMAS, GALAXIAS, SUELTA, type TipoRoca } from './niveles';
import { vestirPiedra, type Material } from './piedra';
import { crearPlaneta, PLACAS } from './planeta';

export type Fase = 'portada' | 'viaje' | 'llegada' | 'campo' | 'llega' | 'jefe' | 'estalla' | 'lograda' | 'agujero' | 'huida' | 'final' | 'perdida';
export type Aviso = {
  fase: Fase; galaxia: number; puntos: number; escudo: number; energia: number; arma: number; multiplica: number;
  /** Lo que va del campo de asteroides, o de la huida del agujero negro. */
  avance: number;
  jefe: { corteza: number; nucleo: number } | null;
  elementos: number[];
};
export type Suceso = TipoRoca | 'gigante' | 'placa' | 'agujero' | 'golpe' | 'sin-energia' | 'oculto';
export type Ruido = 'laser' | 'plasma' | 'misil' | 'bomba' | 'roca' | 'grande' | 'metal' | 'golpe' | 'recoge' | 'placa' | 'salto' | 'planeta' | 'alarma' | 'vacio' | 'rayo';
export type Mando = {
  lista: Promise<boolean>;
  destruir: () => void;
  portada: () => void;
  /** Salta a esa galaxia; al llegar queda en crucero hasta `empezar`. */
  viajar: (galaxia: number, desdeCero?: boolean) => void;
  empezar: () => void;
  arma: (i: number) => void;
  pausa: (si: boolean) => void;
};
type Montaje = {
  contenedor: HTMLElement;
  avisar: (a: Aviso) => void;
  contar: (s: Suceso) => void;
  sonar: (r: Ruido, x?: number) => void;
  /** El motor y el haz suenan de continuo: fuerza de 0 a 1. */
  zumbar: (motor: number, haz: number) => void;
  /** Con las animaciones de la página en pausa, la portada queda quieta. */
  pausado: () => boolean;
};

type Roca = {
  tipo: TipoRoca; mat: Material; geo: number; p: THREE.Vector3; v: THREE.Vector3; eje: THREE.Vector3; w: number; g: number;
  r: number; vida: number; luz: number; cometa: boolean; hijos: number; enemiga: boolean; viva: boolean;
  /** Si lleva la bandera de Didakus, el momento de su ondeo. */
  bandera: number | null;
};
type Disparo = { p: THREE.Vector3; v: THREE.Vector3; t: number; dano: number; tipo: 0 | 1 | 2; roca: Roca | null; bala: Bala | null; vivo: boolean };
type Bala = { p: THREE.Vector3; v: THREE.Vector3; r: number; dano: number; vida: number; c: THREE.Color; aspecto: 'luz' | 'astilla'; sigue: number; t: number; espera: number; viva: boolean };
type Suelto = { p: THREE.Vector3; v: THREE.Vector3; e: number; t: number; vivo: boolean };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const azar = (a: number, b: number) => a + Math.random() * (b - a);
const de = <T,>(l: readonly T[]) => l[Math.floor(Math.random() * l.length)];
const entre = THREE.MathUtils.clamp;
const suave = (x: number) => x * x * (3 - 2 * x);
/** Cuántas veces toca hacer en este cuadro algo que pasa `n` veces por segundo. */
const veces = (n: number, dt: number) => Math.floor(n * dt + Math.random());

const COLOR = {
  laser: new THREE.Color(0x3fb8ff), plasma: new THREE.Color(0xff7a1f), misil: new THREE.Color(0xffc04d), haz: new THREE.Color(0x7a63ff), bomba: new THREE.Color(0xff3f8a),
  fuego: new THREE.Color(0xff8a2a), brasa: new THREE.Color(0xffc56b), humo: new THREE.Color(0x4a5a80), hielo: new THREE.Color(0x9fe0ff), vidrio: new THREE.Color(0x7fd0ff),
  hierro: new THREE.Color(0xff9a45), gas: new THREE.Color(0xc04dff), escudo: new THREE.Color(0x4fd8ff), blanco: new THREE.Color(0xffffff), motor: new THREE.Color(0x3f8cff), chorro: new THREE.Color(0x8fc4ff), cola: new THREE.Color(0x4a9fd8), polvo: new THREE.Color(0x6a7f9f),
};
const TINTE: Record<Material, Record<string, THREE.Color>> = {
  roca: { C: new THREE.Color(0.55, 0.57, 0.66), S: new THREE.Color(1.5, 1.12, 0.84) },
  metal: { M: new THREE.Color(2.5, 2.25, 2.05) },
  hielo: { H: new THREE.Color(1, 1.05, 1.15) },
  lava: { S: new THREE.Color(0.8, 0.5, 0.42) },
};
const VIAJE = 2.7, LLEGA = 3.2, ESTALLA = 4.6, HUIDA = 4;
const FONDO_Z = -168;                        // donde nacen las rocas

export function crearJuegoNave({ contenedor, avisar, contar, sonar, zumbar, pausado }: Montaje): Mando | null {
  const movil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const render = crearRender({ antialias: !movil, alpha: false, powerPreference: 'high-performance' });
  if (!render) return null;
  let densidad = Math.min(window.devicePixelRatio || 1, movil ? 1.6 : 1.75);
  render.setPixelRatio(densidad);
  render.setClearColor(0x05070f, 1);
  render.autoClear = false;
  render.info.autoReset = false;
  const lienzo = render.domElement;
  lienzo.className = 'absolute inset-0 h-full w-full';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(lienzo);

  const desechar: { dispose: () => void }[] = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { desechar.push(x); return x; };
  const escena = new THREE.Scene();
  const cielo = new THREE.Scene();            // lo que queda infinitamente lejos: se pinta primero
  const camara = new THREE.PerspectiveCamera(58, 1, 0.3, 900);
  const entorno = guardar(prepararEntorno(render));
  escena.environmentIntensity = 0.4;
  const clave = new THREE.DirectionalLight(0xfff1de, 3.6);
  clave.position.set(-9, 7, 5);
  const contra = new THREE.DirectionalLight(0x6f9bff, 2.4);
  contra.position.set(9, 2, -11);
  const fogonazo = new THREE.PointLight(0xffa04a, 0, 90, 1.3);
  escena.add(clave, contra, fogonazo, new THREE.HemisphereLight(0x9fb4ff, 0x1a1420, 0.3));

  const fx = crearEfectos(escena, cielo, movil, guardar);

  // --- La nave ---------------------------------------------------------------------------------------
  const modelo = guardar({ dispose: () => {} }) && crearNave();
  desechar.push({ dispose: modelo.destruir });
  const nave = new THREE.Group();
  const giro = new THREE.Group();
  // el modelo mira a +X con el techo en +Z; el juego vuela hacia -Z con el techo en +Y
  modelo.grupo.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)));
  modelo.grupo.scale.setScalar(0.82);
  giro.add(modelo.grupo);
  nave.add(giro);
  escena.add(nave);
  const uEscudo = { uU: { value: 0 }, uT: fx.uT };
  const burbuja = new THREE.Mesh(guardar(new THREE.SphereGeometry(1.75, 28, 20)), guardar(new THREE.ShaderMaterial({
    uniforms: uEscudo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV, vP; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vN, vV, vP; uniform float uU, uT;
      void main() {
        float o = pow(1.0 - abs(dot(vN, vV)), 2.0);
        float red = smoothstep(0.86, 1.0, abs(sin(vP.x * 7.0 + vP.y * 4.0)) ) + smoothstep(0.86, 1.0, abs(sin(vP.y * 7.0 - vP.z * 4.0 + uT * 3.0)));
        gl_FragColor = vec4(vec3(0.1, 0.62, 1.0) * (o * 1.3 + red * 0.28) * uU, 1.0);
        #include <colorspace_fragment>
      }`,
  })));
  nave.add(burbuja);

  // --- Las rocas: una malla por forma y material --------------------------------------------------------
  const CUPO = 46;
  const piedra = (n: number, tono: 'roca' | 'hielo' = 'roca', detalle = movil ? 4 : 6) => guardar(geometriaRoca(n, tono, detalle));
  const formas = [piedra(13), piedra(110), piedra(207)];
  const piedraDe = (de: Material, roughness: number, metalness: number) => guardar(vestirPiedra(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness }), de, movil));
  const matRoca = piedraDe('roca', 0.92, 0.05);
  const matMetal = piedraDe('metal', 0.38, 0.92);
  const matHielo = piedraDe('hielo', 0.3, 0.05);
  const matLava = piedraDe('lava', 0.85, 0);
  const instancia = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const x = new THREE.InstancedMesh(g, m, CUPO);
    x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    x.setColorAt(0, new THREE.Color());
    x.frustumCulled = false;
    x.count = 0;
    escena.add(x);
    desechar.push(x);
    return x;
  };
  const mallas: Record<Material, THREE.InstancedMesh[]> = {
    roca: formas.map((g) => instancia(g, matRoca)),
    metal: formas.slice(0, 2).map((g) => instancia(g, matMetal)),
    hielo: [instancia(piedra(401, 'hielo', 5), matHielo)],
    lava: [instancia(formas[2], matLava)],
  };
  const banderas = crearBanderas(escena, guardar);
  /** A qué altura queda arriba la superficie de cada forma: ahí se clava la bandera. */
  const cimas = new Map(Object.values(mallas).flat().map(({ geometry: g }) => {
    const { position: q } = g.attributes;
    let mejor = 0, alto = 1;
    for (let i = 0; i < q.count; i++) {
      const recto = q.getY(i) / Math.hypot(q.getX(i), q.getY(i), q.getZ(i));
      if (recto > mejor) { mejor = recto; alto = q.getY(i); }
    }
    return [g, alto - 0.05];
  }));
  const cimaDe = (x: Roca) => cimas.get(mallas[x.mat][x.geo].geometry) ?? 0.9;
  const rocas: Roca[] = [];
  const balas: Bala[] = [];
  const disparos: Disparo[] = [];
  const sueltos: Suelto[] = [];

  // --- Los misiles, el haz, la bomba y la mira ---------------------------------------------------------------
  const ojiva = guardar(new THREE.CapsuleGeometry(0.09, 0.5, 3, 8));
  ojiva.rotateX(Math.PI / 2);
  const misiles = instancia(ojiva, guardar(new THREE.MeshStandardMaterial({ color: 0xe8edf8, metalness: 0.5, roughness: 0.4 })));
  const uHaz = { uT: fx.uT, uU: { value: 0 } };
  const tubo = guardar(new THREE.CylinderGeometry(1, 1, 1, 14, 1, true));
  tubo.rotateX(Math.PI / 2);
  tubo.translate(0, 0, 0.5);
  const haz = new THREE.Mesh(tubo, guardar(new THREE.ShaderMaterial({
    uniforms: uHaz, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN, vV; varying float vZ; void main() { vZ = (modelMatrix * vec4(position, 1.0)).z; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vN, vV; varying float vZ; uniform float uT, uU;
      void main() {
        float centro = pow(abs(dot(vN, vV)), 2.5);
        float corre = 0.75 + 0.25 * sin(vZ * 1.7 + uT * 60.0) + 0.2 * sin(vZ * 0.45 + uT * 34.0);
        gl_FragColor = vec4(mix(vec3(0.16, 0.1, 1.0), vec3(0.85, 0.85, 1.0), centro) * centro * corre * uU * 1.3, 1.0);
        #include <colorspace_fragment>
      }`,
  })));
  haz.frustumCulled = false;
  haz.visible = false;
  escena.add(haz);
  const pozo = crearAgujero(guardar);
  escena.add(pozo.malla);
  const bomba = { p: V(), v: V(), t: 0, viva: false, abierta: false };
  const texMira = guardar((() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.strokeStyle = '#fff';
    g.lineWidth = 9;
    [0.25, 1.82, 3.39, 4.96].forEach((a) => { g.beginPath(); g.arc(64, 64, 46, a, a + 1.07); g.stroke(); });
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(64, 64, 8, 0, 7); g.fill();
    return new THREE.CanvasTexture(c);
  })());
  const mira = new THREE.Sprite(guardar(new THREE.SpriteMaterial({ map: texMira, transparent: true, depthTest: false, depthWrite: false, opacity: 0 })));
  mira.renderOrder = 5;
  escena.add(mira);

  // --- El planeta y el agujero negro ----------------------------------------------------------------------------
  const planeta = crearPlaneta(movil ? 10 : 15, guardar);
  planeta.grupo.visible = false;
  escena.add(planeta.grupo);
  const jefe = { vivo: false, R: 13, nucleo: 0, max: 1, t: 0, proximo: 0, suelta: 0, avisado: false };
  const LEJOS = -50;
  const agujero = crearAgujero(guardar);
  cielo.add(agujero.malla);

  // --- Lo que cambia mientras se juega ------------------------------------------------------------------------------
  let fase: Fase = 'portada';
  let tFase = 0;
  let galaxia = 0;
  let vista = 0;                              // la galaxia que se ve al fondo
  let galaxia3d: Galaxia3D | null = null;
  let deGalaxia: { dispose: () => void }[] = [];
  let crece = 0;                              // cuánto se ha acercado la galaxia del fondo
  let alza = 0;                               // en pantallas altas sube para que no la tape la ficha
  let tiempo = 0;
  let ritmo = 1;                              // cámara lenta en los momentos grandes
  let impulso = 0;                            // el salto entre galaxias, de 0 a 1
  let velocidad = 26;
  let temblor = 0;
  let tNace = 0, tBandera = 0, tCometa = 3, tArco = 2, tChorro = 6, gigante = false;
  let puntos = 0, puntosAntes = 0, racha = 0, tRacha = 0;
  let escudo = 100, energia = 100, sinGolpe = 9, viva = true, aguante = 0;
  let arma = 0, tDisparo = 0, lado = 1, avisoEnergia = 0;
  let elementos = [0, 0, 0, 0, 0, 0];
  let elementosAntes = [0, 0, 0, 0, 0, 0];
  let huida = 0;
  let chorro: { t: number; dir: THREE.Vector3; fin: THREE.Vector3 } | null = null;
  let enPausa = false;

  const p = V();                              // la nave
  const vNave = V();
  const quiere = V();
  const lim = { x: 9, y: 5 };
  const punto = V(0, 0, -70);                 // a dónde apunta
  let blancoR: Roca | null = null;
  let blancoB: Bala | null = null;
  let control: 'raton' | 'teclas' | 'dedo' | 'solo' = 'solo';
  const raton = new THREE.Vector2();
  let gatillo = false;
  const teclas = new Set<string>();
  const a1 = V(), a2 = V(), a3 = V();
  const m4 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), esc = V();
  const tinta = new THREE.Color();
  const jugando = () => fase === 'campo' || fase === 'jefe' || fase === 'agujero' || fase === 'llega';

  // --- Avisos al menú ---------------------------------------------------------------------------------------------------
  let ultimo = 0;
  const contarTodo = (ya = false) => {
    const ahora = performance.now();
    if (!ya && ahora - ultimo < 95) return;
    ultimo = ahora;
    const total = GALAXIAS[galaxia].campo;
    avisar({
      fase, galaxia, puntos, escudo, energia, arma, multiplica: 1 + Math.min(4, Math.floor(racha / 6)),
      avance: fase === 'campo' ? entre(tFase / total, 0, 1) : fase === 'agujero' ? huida : 1,
      jefe: fase === 'jefe' || fase === 'llega' ? { corteza: 1 - planeta.sueltas() / PLACAS, nucleo: entre(jefe.nucleo / jefe.max, 0, 1) } : null,
      elementos: [...elementos],
    });
  };
  const ponerFase = (f: Fase) => { fase = f; tFase = 0; contarTodo(true); };

  // --- Rocas ----------------------------------------------------------------------------------------------------------------
  const vidaDe = (r: number, tipo: TipoRoca) => (1 + r * r * 1.9) * (tipo === 'M' ? 1.5 : tipo === 'H' ? 0.8 : 1);
  const nacer = (tipo: TipoRoca, r: number, en: THREE.Vector3, v: THREE.Vector3, mas: Partial<Roca> = {}) => {
    if (rocas.length > (movil ? 44 : 80)) return null;
    const mat: Material = mas.mat ?? (tipo === 'M' ? 'metal' : tipo === 'H' ? 'hielo' : 'roca');
    const x: Roca = {
      tipo, mat, geo: Math.floor(Math.random() * mallas[mat].length), p: en.clone(), v: v.clone(), eje: V(azar(-1, 1), azar(-1, 1), azar(-1, 1)).normalize(),
      w: azar(0.4, 1.8) / Math.sqrt(r), g: azar(0, 6), r, vida: vidaDe(r, tipo), luz: 0, cometa: false, hijos: r > 2.3 ? 3 : r > 1.35 ? 2 : 0, enemiga: false, viva: true, bandera: null, ...mas,
    };
    rocas.push(x);
    return x;
  };
  const tipoAlAzar = (): TipoRoca => {
    let u = Math.random();
    const pesos = GALAXIAS[galaxia].rocas;
    for (const k of ['C', 'S', 'M', 'H'] as const) { u -= pesos[k]; if (u < 0) return k; }
    return 'C';
  };
  const soltarElemento = (en: THREE.Vector3, e: number, v?: THREE.Vector3) => {
    if (sueltos.length > 70) return;
    sueltos.push({ p: en.clone(), v: v?.clone() ?? V(azar(-3, 3), azar(-3, 3), azar(12, 18)), e, t: 0, vivo: true });
  };
  const sumar = (n: number) => {
    racha++;
    tRacha = 3.6;
    puntos += Math.round(n * (1 + Math.min(4, Math.floor(racha / 6))));
  };
  const romperRoca = (x: Roca, premio = true, partir = true) => {
    if (!x.viva) return;
    x.viva = false;
    const c = x.mat === 'hielo' ? COLOR.hielo : x.mat === 'lava' ? COLOR.fuego : x.tipo === 'M' ? COLOR.brasa : COLOR.fuego;
    fx.destellar(x.p, x.r * 1.2, x.r * 5.6, 0.42, c, 0.95, x.v.z * 0.5);
    fx.estallido(x.p, 10 + x.r * 12, 5 + x.r * 4.5, c, 0.85, 0.32 + x.r * 0.13, x.v.z * 0.35);
    tinta.copy(TINTE[x.mat][x.tipo] ?? COLOR.blanco);
    a1.copy(x.v).multiplyScalar(0.55);
    fx.romper(x.p, a1, 5 + x.r * 4, x.r, tinta);
    if (x.r > 1.9) { fx.onda(x.p, x.r * 4.2, 0.6, c); temblor = Math.max(temblor, 0.16 * x.r); fogonazo.position.copy(x.p); fogonazo.intensity = 60 * x.r; }
    sonar(x.r > 1.9 ? 'grande' : 'roca', x.r);
    if (x.bandera !== null) banderas.soltar(x.p, x.eje, x.g, x.r, cimaDe(x), x.bandera, x.v);
    if (partir && x.hijos) {
      const total = x.hijos;
      for (let i = 0; i < total; i++) {
        const a = (i / total) * 6.283 + Math.random();
        a1.set(Math.cos(a), Math.sin(a), azar(-0.3, 0.3));
        a2.copy(x.v).multiplyScalar(0.92).addScaledVector(a1, 3.5 + x.r * 0.9);
        a1.multiplyScalar(x.r * 0.55).add(x.p);
        nacer(x.tipo, x.r * azar(0.46, 0.58), a1, a2, { mat: x.mat, enemiga: x.enemiga });
      }
    }
    if (!premio || fase === 'portada' || fase === 'viaje') return;
    sumar(x.cometa ? 150 : Math.round((20 + 26 * x.r) / 5) * 5);
    const n = x.cometa ? 4 : x.hijos ? 1 : Math.random() < 0.62 ? 1 : 0;
    for (let i = 0; i < n; i++) soltarElemento(x.p, de(SUELTA[x.tipo]));
    if (!x.enemiga) contar(x.cometa ? 'H' : x.tipo);
  };
  /** Cuánto le hace cada arma a cada material. */
  const herir = (x: Roca, dano: number, con: number) => {
    const k = x.tipo === 'M' ? [0.4, 1.5, 1.1, 0.9, 1][con] : x.mat === 'hielo' && con === 3 ? 1.6 : 1;
    x.vida -= dano * k;
    x.luz = 1;
    if (x.vida <= 0) romperRoca(x);
    else if (con === 0 && x.tipo === 'M') { fx.estallido(x.p, 2, 9, COLOR.brasa, 0.3, 0.2); sonar('metal'); }
  };

  // --- Lo que le pasa a la nave ----------------------------------------------------------------------------------------------
  const golpearNave = (dano: number, desde: THREE.Vector3) => {
    if (aguante > 0 || !viva || !jugando()) return;
    escudo -= dano;
    sinGolpe = 0;
    aguante = 0.45;
    racha = 0;
    temblor = Math.max(temblor, 0.55 + dano * 0.012);
    uEscudo.uU.value = 1;
    if (fase === 'agujero') huida = Math.max(0, huida - 0.04);
    vNave.addScaledVector(a3.subVectors(p, desde).setZ(0).normalize(), 5);
    contar('golpe');
    sonar('golpe');
    if (escudo <= 0) {
      escudo = 0;
      viva = false;
      ritmo = 0.32;
      zumbar(0, 0);
      fx.destellar(p, 2, 17, 1, COLOR.fuego, 1);
      fx.destellar(p, 1, 9, 0.6, COLOR.blanco, 1);
      fx.onda(p, 13, 1.1, COLOR.brasa);
      fx.estallido(p, 130, 15, COLOR.fuego, 1.6, 0.6);
      fx.estallido(p, 60, 8, COLOR.escudo, 1.3, 0.4);
      temblor = 1.5;
      sonar('planeta');
      nave.visible = false;
      ponerFase('perdida');
    } else if (escudo < 28) sonar('alarma');
    contarTodo(true);
  };

  // --- Armas ---------------------------------------------------------------------------------------------------------------------
  const boca = V(), dir = V();
  const disparar = (tipo: 0 | 1 | 2, v: number, dano: number, x: number, y: number) => {
    boca.set(x, y, -1.1).applyQuaternion(giro.quaternion).add(p);
    dir.subVectors(punto, boca).normalize();
    disparos.push({ p: boca.clone(), v: dir.clone().multiplyScalar(v), t: 0, dano, tipo, roca: tipo === 2 ? blancoR : null, bala: tipo === 2 ? blancoB : null, vivo: true });
  };
  const usarArma = (dt: number) => {
    tDisparo -= dt;
    avisoEnergia -= dt;
    let cual = arma;
    const gasto = ARMAS[cual].gasto;
    const continuo = cual === 3;
    if (gasto && energia < (continuo ? 2 : gasto)) {
      if (avisoEnergia <= 0) { avisoEnergia = 2.5; contar('sin-energia'); sonar('vacio'); }
      cual = 0;                                // sin energía sigue disparando el láser
    }
    haz.visible = false;
    if (cual === 3) {
      energia -= gasto * dt;
      return hacerHaz(dt);
    }
    if (tDisparo > 0) return;
    if (cual === 0) {
      tDisparo = 0.115;
      disparar(0, 190, 1, 0.98, -0.02);
      disparar(0, 190, 1, -0.98, -0.02);
      sonar('laser');
    } else if (cual === 1) {
      tDisparo = 0.3;
      energia -= gasto;
      disparar(1, 105, 5, 0, 0);
      sonar('plasma');
    } else if (cual === 2) {
      tDisparo = 0.62;
      energia -= gasto;
      [1, -1].forEach((l) => {
        disparar(2, 46, 9, l * 0.6, -0.25);
        disparos[disparos.length - 1].v.x += l * 13;
        disparos[disparos.length - 1].v.y += azar(2, 9);
      });
      lado = -lado;
      sonar('misil');
    } else if (cual === 4) {
      if (bomba.viva) return;
      tDisparo = 0.8;
      energia -= gasto;
      bomba.viva = true;
      bomba.abierta = false;
      bomba.t = 0;
      bomba.p.copy(p).add(a1.set(0, 0, -2));
      bomba.v.subVectors(punto, p).normalize().multiplyScalar(66);
      sonar('misil');
    }
  };
  const golpePlaneta = (en: THREE.Vector3, dano: number, cerca = 0) => {
    if (!jefe.vivo) return;
    const g = planeta.golpear(en, dano);
    // un arma que estalla también afloja las placas de al lado
    if (cerca) for (let i = 0; i < 3; i++) {
      a3.set(azar(-1, 1), azar(-1, 1), azar(-1, 1)).multiplyScalar(cerca).add(en);
      const otra = planeta.golpear(a3, dano * 0.45);
      if (otra.rota) placaRota(a3);
    }
    if (g.enManto) { jefe.nucleo -= dano; fx.estallido(en, 3, 9, planeta.brasa, 0.5, 0.5); puntos += 2; }
    if (g.rota) placaRota(en);
  };
  const placaRota = (en: THREE.Vector3) => {
    fx.destellar(en, 1.5, 8, 0.45, planeta.brasa, 0.9);
    fx.estallido(en, 34, 15, planeta.brasa, 1.1, 0.7, 4);
    jefe.nucleo -= jefe.max * 0.008;
    temblor = Math.max(temblor, 0.28);
    sumar(60);
    sonar('placa');
    contar('placa');
    soltarElemento(en, de([5, 4, 3]), a2.subVectors(p, en).normalize().multiplyScalar(18).add(V(azar(-3, 3), azar(-3, 3), 0)));
  };
  const hacerHaz = (dt: number) => {
    boca.set(0, 0, -1.4).applyQuaternion(giro.quaternion).add(p);
    dir.subVectors(punto, boca).normalize();
    let largo = 130;
    if (planeta.grupo.visible) {
      const d = alPlaneta(boca, dir, jefe.R * 0.98);
      if (d > 0) {
        a1.copy(dir).multiplyScalar(d).add(boca);
        const enCorteza = planeta.hayCorteza(a1);
        largo = enCorteza ? d : Math.max(d, alPlaneta(boca, dir, jefe.R * 0.8));
        golpePlaneta(a1, 17 * dt);
        if (veces(35, dt)) fx.estallido(a1, 2, 9, COLOR.haz, 0.4, 0.6);
      }
    }
    for (const x of rocas) {
      a1.subVectors(x.p, boca);
      const k = a1.dot(dir);
      if (k < 0 || k > largo) continue;
      if (a1.addScaledVector(dir, -k).length() < x.r + 0.5) { herir(x, 24 * dt, 3); if (veces(20, dt)) fx.estallido(x.p, 1, 8, COLOR.haz, 0.35, 0.5); }
    }
    for (const b of balas) {
      if (!b.vida) continue;
      a1.subVectors(b.p, boca);
      const k = a1.dot(dir);
      if (k > 0 && k < largo && a1.addScaledVector(dir, -k).length() < b.r + 0.6) { b.vida -= 20 * dt; if (b.vida <= 0) reventarBala(b); }
    }
    haz.visible = true;
    haz.position.copy(boca);
    haz.quaternion.setFromUnitVectors(a1.set(0, 0, 1), dir);
    haz.scale.set(0.3 + 0.05 * Math.sin(tiempo * 50), 0.3 + 0.05 * Math.cos(tiempo * 43), largo);
    fx.luz(boca.x, boca.y, boca.z, COLOR.haz, 2.4);
  };
  /** Distancia a la que una recta toca el planeta, o −1. */
  const alPlaneta = (o: THREE.Vector3, d: THREE.Vector3, r: number) => {
    a3.subVectors(o, planeta.grupo.position);
    const b = a3.dot(d);
    const h = b * b - (a3.lengthSq() - r * r);
    return h < 0 ? -1 : -b - Math.sqrt(h);
  };
  const reventarBala = (b: Bala) => {
    b.viva = false;
    fx.destellar(b.p, 1, 5, 0.35, b.c, 0.9);
    fx.estallido(b.p, 16, 9, b.c, 0.7, 0.4, 8);
    sumar(25);
    sonar('roca', 0.8);
  };
  const estallar = (en: THREE.Vector3, radio: number, dano: number, con: number, c: THREE.Color) => {
    fx.destellar(en, 1, radio * 2.1, 0.34, c, 1);
    fx.estallido(en, 16, 13, c, 0.55, 0.42, 6);
    for (const x of rocas) if (x.viva && x.p.distanceTo(en) < radio + x.r) herir(x, dano, con);
    for (const b of balas) if (b.viva && b.vida && b.p.distanceTo(en) < radio + b.r) { b.vida -= dano; if (b.vida <= 0) reventarBala(b); }
  };

  /** Cuánto se acerca a un punto un disparo que va de `de0` a `a`. */
  const alSegmento = (c: THREE.Vector3, de0: THREE.Vector3, a: THREE.Vector3) => {
    a1.subVectors(a, de0);
    const l = a1.lengthSq();
    const k = l ? entre(a2.subVectors(c, de0).dot(a1) / l, 0, 1) : 0;
    return a2.copy(de0).addScaledVector(a1, k).distanceTo(c);
  };
  const antes = V();
  const moverDisparos = (dt: number) => {
    for (const d of disparos) {
      d.t += dt;
      if (d.tipo === 2) {
        // el misil persigue su blanco; si ya no está, busca otro
        const meta = d.roca?.viva ? d.roca.p : d.bala?.viva ? d.bala.p : null;
        if (!meta) { d.roca = blancoR; d.bala = blancoB; }
        const rapido = Math.min(120, 46 + d.t * 120);
        if (meta || jefe.vivo) {
          a1.copy(meta ?? a2.set(0, 0, 0).copy(planeta.grupo.position)).sub(d.p).normalize().multiplyScalar(rapido);
          d.v.lerp(a1, 1 - Math.exp(-dt * (d.t < 0.16 ? 1.5 : 9)));
        }
        d.v.setLength(rapido);
        if (veces(75, dt)) fx.chispa(d.p.x, d.p.y, d.p.z + 0.4, azar(-1, 1), azar(-1, 1), 6, Math.random() < 0.5 ? COLOR.misil : COLOR.humo, 0.6, 0.8, 1.7, 10);
      }
      antes.copy(d.p);
      d.p.addScaledVector(d.v, dt);
      if (d.p.z < -190 || d.t > 3) { d.vivo = false; continue; }
      for (const x of rocas) {
        if (!x.viva || Math.abs(x.p.z - d.p.z) > x.r + 4) continue;
        if (alSegmento(x.p, antes, d.p) > x.r * 1.02 + (d.tipo === 1 ? 0.5 : 0.2)) continue;
        d.vivo = false;
        if (d.tipo === 0) { herir(x, d.dano, 0); fx.estallido(d.p, 3, 8, COLOR.laser, 0.28, 0.28); }
        else { herir(x, d.dano, d.tipo); estallar(a3.copy(d.p), d.tipo === 1 ? 3.4 : 2.9, d.dano * 0.5, d.tipo, d.tipo === 1 ? COLOR.plasma : COLOR.misil); sonar('roca', 1.2); }
        break;
      }
      if (!d.vivo) continue;
      for (const b of balas) {
        if (!b.viva || !b.vida || Math.abs(b.p.z - d.p.z) > b.r + 4 || alSegmento(b.p, antes, d.p) > b.r + 0.45) continue;
        d.vivo = false;
        b.vida -= d.dano;
        if (b.vida <= 0) reventarBala(b);
        break;
      }
      if (!d.vivo) continue;
      if (jefe.vivo) {
        const lejos = d.p.distanceTo(planeta.grupo.position);
        const corteza = lejos < jefe.R && planeta.hayCorteza(d.p);
        if (corteza || lejos < jefe.R * 0.8) {
          d.vivo = false;
          a3.copy(d.p);
          golpePlaneta(a3, d.dano, d.tipo ? 2.4 : 0);
          if (d.tipo === 0) fx.estallido(d.p, 2, 7, COLOR.laser, 0.3, 0.45);
          else { fx.destellar(d.p, 1, 6.5, 0.3, d.tipo === 1 ? COLOR.plasma : COLOR.misil); fx.estallido(d.p, 12, 12, COLOR.fuego, 0.6, 0.55); }
        }
      }
    }
  };

  const moverBomba = (dt: number) => {
    pozo.malla.visible = bomba.viva;
    if (!bomba.viva) return;
    bomba.t += dt;
    if (!bomba.abierta) {
      const tope = jefe.vivo ? LEJOS + jefe.R + 5 : -46;
      bomba.p.addScaledVector(bomba.v, dt);
      pozo.uniforms.uBrillo.value = 0.6;
      pozo.malla.scale.setScalar(0.25);
      if (bomba.p.z < tope || bomba.t > 0.9) { bomba.abierta = true; bomba.t = 0; sonar('bomba'); fx.onda(bomba.p, 15, 0.7, COLOR.bomba); temblor = Math.max(temblor, 0.4); }
    } else {
      const u = bomba.t / 2.2;
      pozo.uniforms.uBrillo.value = Math.min(1, u * 6);
      pozo.malla.scale.setScalar(1.15 * suave(Math.min(1, u * 5)) * (1 + 0.05 * Math.sin(tiempo * 30)) * (u > 0.9 ? Math.max(0.05, (1 - u) * 10) : 1));
      for (const x of rocas) {
        const d = x.p.distanceTo(bomba.p);
        if (!x.viva || d > 30) continue;
        x.v.addScaledVector(a1.subVectors(bomba.p, x.p).normalize(), (1500 / (14 + d * d * 0.16)) * dt);
        x.v.multiplyScalar(1 - 1.4 * dt);
        if (d < 2.4 + x.r * 0.5) romperRoca(x, true, false);
      }
      for (const b of balas) if (b.viva && b.p.distanceTo(bomba.p) < 14) { b.viva = false; fx.estallido(b.p, 6, 6, b.c, 0.5, 0.3); }
      for (let i = veces(170, dt); i > 0; i--) {
        const a = Math.random() * 6.283, r = azar(5, 11);
        fx.chispa(bomba.p.x + Math.cos(a) * r, bomba.p.y + Math.sin(a) * r, bomba.p.z, -Math.cos(a) * r * 3.2 - Math.sin(a) * 9, -Math.sin(a) * r * 3.2 + Math.cos(a) * 9, 0, COLOR.bomba, 0.55, 0.5, 0.1);
      }
      if (jefe.vivo && Math.random() < dt * 9) { a3.set(azar(-1, 1), azar(-1, 1), 0).multiplyScalar(jefe.R * 0.55).add(bomba.p); a3.z = LEJOS + jefe.R * 0.7; golpePlaneta(a3, 5); }
      if (u >= 1) {
        bomba.viva = false;
        estallar(bomba.p, 17, 34, 4, COLOR.bomba);
        fx.onda(bomba.p, 26, 0.9, COLOR.bomba);
        fx.estallido(bomba.p, 90, 34, COLOR.bomba, 1.1, 0.8);
        temblor = 0.9;
        sonar('grande', 4);
        if (jefe.vivo) for (let i = 0; i < 9; i++) { a3.set(azar(-1, 1), azar(-1, 1), azar(0.2, 1)).normalize().multiplyScalar(jefe.R).add(planeta.grupo.position); golpePlaneta(a3, 9); }
      }
    }
    pozo.malla.position.copy(bomba.p);
    pozo.malla.quaternion.copy(camara.quaternion);
    pozo.uniforms.uTiempo.value = tiempo * 3;
  };

  // --- Lo que lanzan los jefes ------------------------------------------------------------------------------------------------------
  const bala = (en: THREE.Vector3, v: THREE.Vector3, x: Partial<Bala>) => {
    if (balas.length > 90) return;
    balas.push({ p: en.clone(), v: v.clone(), r: 0.6, dano: 10, vida: 0, c: COLOR.fuego, aspecto: 'luz', sigue: 0, t: 0, espera: 0, viva: true, ...x });
  };
  const desdePlaneta = (abre: number) => a1.set(azar(-1, 1) * abre, azar(-1, 1) * abre, 1).normalize().multiplyScalar(jefe.R * 0.96).add(planeta.grupo.position);
  const atacar = (dt: number) => {
    const G = GALAXIAS[galaxia].jefe!;
    jefe.proximo -= dt;
    if (jefe.proximo > 0) return;
    const furia = 1 - jefe.nucleo / jefe.max;         // mientras peor está, más aprisa ataca
    const paso = (t: number) => { jefe.proximo = t * (1 - 0.38 * furia); };
    if (G.ataque === 'lava' || G.ataque === 'hielo') {
      const hielo = G.ataque === 'hielo';
      const n = hielo ? 1 + (furia > 0.55 ? 1 : 0) : 1 + Math.floor(Math.random() * (2 + furia));
      for (let i = 0; i < n; i++) {
        const en = desdePlaneta(0.75).clone();
        a2.set(p.x + azar(-3, 3), p.y + azar(-2, 2), 0).sub(en).normalize().multiplyScalar(hielo ? 21 : azar(26, 34));
        nacer(hielo ? 'H' : 'S', hielo ? azar(1.9, 2.6) : azar(0.8, 1.5), en, a2, { mat: hielo ? 'hielo' : 'lava', enemiga: true, hijos: hielo ? 3 : 0, vida: hielo ? 11 : 4 });
        fx.destellar(en, 2, 8, 0.4, hielo ? COLOR.hielo : COLOR.fuego, 0.9);
      }
      paso(hielo ? 1.9 : 1.35);
    } else if (G.ataque === 'vidrio' || G.ataque === 'hierro') {
      const deLado = G.ataque === 'vidrio';
      // carriles que cruzan el plano de la nave; siempre quedan dos libres
      const n = deLado ? 6 : movil ? 6 : 9;
      const ancho = deLado ? lim.y : lim.x;
      const suyo = Math.round(((deLado ? p.y : p.x) / ancho + 1) * 0.5 * (n - 1));
      const libre = entre(suyo + de([-2, -1, 1, 2]), 0, n - 2);
      const s = Math.random() < 0.5 ? -1 : 1;
      for (let i = 0; i < n; i++) {
        if (i === libre || i === libre + 1) continue;
        const c = -ancho + (2 * ancho * i) / (n - 1);
        for (let j = 0; j < (deLado ? 4 : 3); j++) {
          const lejos = (deLado ? lim.x : lim.y) + 7 + j * azar(3, 4.4);
          if (deLado) bala(a1.set(s * lejos, c + azar(-0.3, 0.3), 0), a2.set(-s * azar(27, 31), 0, 0), { aspecto: 'astilla', c: COLOR.vidrio, dano: 9, r: 0.45, espera: 0.85 });
          else bala(a1.set(c + azar(-0.25, 0.25), lejos, 0), a2.set(0, -azar(17, 20), 0), { c: COLOR.hierro, dano: 10, r: 0.5, espera: 0.85 });
        }
      }
      paso(2.55);
    } else {
      const n = 2 + Math.floor(furia * 2.4);
      for (let i = 0; i < n; i++) {
        const en = desdePlaneta(0.9).clone();
        bala(en, a2.set(azar(-12, 12), azar(-9, 9), 16), { c: COLOR.gas, r: 0.95, dano: 13, vida: 3, sigue: 1 });
      }
      paso(1.75);
    }
  };
  const moverBalas = (dt: number) => {
    for (const b of balas) {
      b.t += dt;
      if (b.espera > 0) {
        // el aviso: una línea tenue por donde va a pasar
        b.espera -= dt;
        if (Math.abs(b.v.x) > Math.abs(b.v.y)) fx.rayo(a1.set(0, b.p.y, 0), a2.set(1, 0, 0), 0.1, lim.x * 3, tinta.copy(b.c).multiplyScalar(0.12));
        else fx.rayo(a1.set(b.p.x, 0, 0), a2.set(0, 1, 0), 0.1, lim.y * 3.2, tinta.copy(b.c).multiplyScalar(0.12));
        continue;
      }
      if (b.sigue) {
        a1.subVectors(p, b.p).normalize().multiplyScalar(17 + galaxia);
        if (b.p.z < 1) b.v.lerp(a1, 1 - Math.exp(-dt * 1.5));
        if (veces(35, dt)) fx.chispa(b.p.x, b.p.y, b.p.z, azar(-1.5, 1.5), azar(-1.5, 1.5), -3, b.c, 0.5, 0.7, 0.1);
      }
      b.p.addScaledVector(b.v, dt);
      if (b.p.z > 10 || Math.abs(b.p.x) > 34 || Math.abs(b.p.y) > 26 || b.t > 9) { b.viva = false; continue; }
      if (viva && b.p.distanceTo(p) < b.r + 0.72) { b.viva = false; fx.destellar(b.p, 1, 5, 0.3, b.c); golpearNave(b.dano, b.p); }
      if (b.aspecto === 'astilla') { fx.rayo(b.p, b.v, 0.55, 3.4, b.c); fx.rayo(b.p, b.v, 0.2, 2.2, COLOR.blanco); }
      else {
        fx.luz(b.p.x, b.p.y, b.p.z, b.c, b.r * 3.3 * (1 + 0.08 * Math.sin(b.t * 22)));
        if (!b.sigue) fx.rayo(a1.copy(b.p).addScaledVector(b.v, -0.05), b.v, b.r * 0.9, 2.6, tinta.copy(b.c).multiplyScalar(0.7));
      }
    }
  };

  // --- Quién nace y cuándo ---------------------------------------------------------------------------------------------------------------
  const dureza = () => 1 + galaxia * 0.13;
  const sembrar = (dt: number, densidadRocas: number) => {
    tNace -= dt * densidadRocas;
    tBandera -= dt;
    if (tNace <= 0) {
      tNace = azar(0.42, 0.8) / dureza();
      const u = Math.random();
      // cada tanto, en vez de una mediana o una grande cualquiera, viene una con la bandera
      const lleva = u >= 0.5 && tBandera <= 0;
      const r = lleva ? azar(1.6, 2.8) : u < 0.5 ? azar(0.55, 0.95) : u < 0.85 ? azar(1.1, 1.8) : azar(2.3, 3.1);
      const alCentro = Math.random() < 0.3 ? 0.35 : 1.15;
      a1.set(azar(-1, 1) * lim.x * alCentro, azar(-1, 1) * lim.y * alCentro, FONDO_Z);
      a2.set(azar(-1.4, 1.4), azar(-1, 1), velocidad * azar(0.85, 1.2) - r * 1.2);
      if (alCentro > 1) { a2.x -= a1.x * 0.05; a2.y -= a1.y * 0.05; }
      if (nacer(tipoAlAzar(), r, a1, a2, lleva ? banderas.izar() : {}) && lleva) tBandera = azar(4.5, 7.5);
    }
    tCometa -= dt;
    if (tCometa <= 0) {
      tCometa = azar(9, 13);
      const s = Math.random() < 0.5 ? -1 : 1;
      a1.set(s * 46, azar(12, 24), -118);
      a2.set(-s * azar(9, 13), azar(-6, -3), azar(27, 33));
      nacer('H', azar(1.1, 1.5), a1, a2, { cometa: true, hijos: 0, vida: 8 });
    }
    tArco -= dt;
    if (tArco <= 0) {
      // un camino de hidrógeno y helio, que además enseña por dónde conviene ir
      tArco = azar(5.5, 8);
      const x0 = azar(-0.7, 0.7) * lim.x, y0 = azar(-0.6, 0.6) * lim.y, a = azar(0, 6.283);
      for (let i = 0; i < 6; i++) soltarElemento(a1.set(entre(x0 + Math.cos(a + i * 0.4) * 2.6, -lim.x, lim.x), entre(y0 + Math.sin(a + i * 0.4) * 2.6, -lim.y, lim.y), FONDO_Z - i * 5), Math.random() < 0.78 ? 0 : 1, a2.set(0, 0, velocidad));
    }
  };
  const moverRocas = (dt: number) => {
    const n: Record<Material, number[]> = { roca: [0, 0, 0], metal: [0, 0], hielo: [0], lava: [0] };
    banderas.mover(dt);
    for (const x of rocas) {
      if (!x.viva) continue;
      x.p.addScaledVector(x.v, dt);
      x.p.z += impulso * dt * 240;                  // en el salto pasan zumbando
      x.g += x.w * dt;
      x.luz = Math.max(0, x.luz - dt * 9);
      if (x.p.z > 10 || x.p.z < -230 || Math.abs(x.p.x) > 90) { x.viva = false; continue; }
      if (x.cometa) {
        for (let i = veces(70, dt); i > 0; i--) fx.chispa(x.p.x + azar(-0.6, 0.6), x.p.y + azar(-0.6, 0.6), x.p.z, -x.v.x * 0.25 + azar(-1, 1), -x.v.y * 0.25 + azar(-1, 1), -8, Math.random() < 0.6 ? COLOR.cola : COLOR.polvo, 1.1, 1.5, 0.2, x.v.z * 0.35);
        fx.luz(x.p.x, x.p.y, x.p.z, COLOR.hielo, x.r * 6);
      } else if (x.mat === 'lava') {
        fx.luz(x.p.x, x.p.y, x.p.z, COLOR.fuego, x.r * 4.2);
        if (veces(32, dt)) fx.chispa(x.p.x, x.p.y, x.p.z, azar(-2, 2), azar(-2, 2), -4, COLOR.fuego, 0.6, 0.7, 0.05);
      }
      const cerca = x.r * 0.86 + 0.62;
      if (viva && jugando() && Math.abs(x.p.z) < cerca + 1 && x.p.distanceToSquared(p) < cerca * cerca) {
        golpearNave(10 + x.r * 7, x.p);
        romperRoca(x, false);
        continue;
      }
      const m = mallas[x.mat][x.geo];
      const i = n[x.mat][x.geo];
      if (i >= CUPO) continue;
      n[x.mat][x.geo]++;
      m.setMatrixAt(i, m4.compose(x.p, q1.setFromAxisAngle(x.eje, x.g), esc.setScalar(x.r)));
      m.setColorAt(i, tinta.copy(TINTE[x.mat][x.tipo] ?? COLOR.blanco).multiplyScalar(1 + x.luz * 2.4));
      if (x.bandera !== null) banderas.poner(x.p, x.eje, x.g, x.r, cimaDe(x), x.bandera);
    }
    banderas.subir(tiempo);
    (Object.keys(mallas) as Material[]).forEach((k) => mallas[k].forEach((m, i) => { m.count = n[k][i]; m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }));
  };
  const moverSueltos = (dt: number) => {
    for (const s of sueltos) {
      s.t += dt;
      const d = s.p.distanceTo(p);
      // ya cerca, la nave los atrae
      if (viva && d < 7.5 && s.p.z < 3) s.v.lerp(a1.subVectors(p, s.p).normalize().multiplyScalar(34), 1 - Math.exp(-dt * 7));
      s.p.addScaledVector(s.v, dt);
      if (s.p.z > 9 || s.t > 14) { s.vivo = false; continue; }
      if (viva && d < 1.7) {
        s.vivo = false;
        elementos[s.e]++;
        puntos += 10;
        energia = Math.min(100, energia + 5);
        if (s.e < 2) escudo = Math.min(100, escudo + 1);
        if (fase === 'agujero') huida = Math.min(1, huida + (s.e < 2 ? 0.0175 : 0.008));
        fx.estallido(s.p, 5, 5, COLOR.escudo, 0.35, 0.25);
        sonar('recoge', s.e);
        continue;
      }
      fx.letra(s.p.x, s.p.y, s.p.z, s.e, 1.15 + 0.08 * Math.sin(s.t * 6));
    }
  };

  // --- Los controles ------------------------------------------------------------------------------------------------------------------------------
  const alPuntero = (ev: PointerEvent) => {
    if (!jugando() && fase !== 'llegada') return;
    if (ev.pointerType === 'mouse') {
      const f = contenedor.getBoundingClientRect();
      raton.set(((ev.clientX - f.left) / f.width) * 2 - 1, 1 - ((ev.clientY - f.top) / f.height) * 2);
      control = 'raton';
      quiere.set(entre(raton.x * 1.12, -1, 1) * lim.x, entre(raton.y * 1.12, -1, 1) * lim.y, 0);
    } else if (dedo.id === ev.pointerId) {
      const k = (lim.y * 2.5) / contenedor.clientHeight;
      quiere.x = entre(quiere.x + (ev.clientX - dedo.x) * k, -lim.x, lim.x);
      quiere.y = entre(quiere.y - (ev.clientY - dedo.y) * k, -lim.y, lim.y);
      dedo.x = ev.clientX;
      dedo.y = ev.clientY;
    }
  };
  const dedo = { id: -1, x: 0, y: 0 };
  const alBajar = (ev: PointerEvent) => {
    if (ev.pointerType === 'mouse') { if (ev.button === 0) { gatillo = true; alPuntero(ev); } return; }
    if (dedo.id !== -1) return;
    control = 'dedo';
    dedo.id = ev.pointerId;
    dedo.x = ev.clientX;
    dedo.y = ev.clientY;
  };
  const alSubir = (ev: PointerEvent) => { if (ev.pointerType === 'mouse') gatillo = false; else if (dedo.id === ev.pointerId) dedo.id = -1; };
  const DIRECCION: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  const alTeclear = (ev: KeyboardEvent) => {
    if (fase === 'portada' || enPausa) return;
    if (DIRECCION[ev.code] || ev.code === 'Space') {
      if (!jugando()) return;
      ev.preventDefault();
      if (DIRECCION[ev.code]) control = 'teclas';
      teclas.add(ev.code);
    }
  };
  const alSoltar = (ev: KeyboardEvent) => { teclas.delete(ev.code); };
  const soltarTodo = () => { teclas.clear(); gatillo = false; dedo.id = -1; };
  contenedor.addEventListener('pointerdown', alBajar);
  window.addEventListener('pointermove', alPuntero);
  window.addEventListener('pointerup', alSubir);
  window.addEventListener('pointercancel', alSubir);
  window.addEventListener('keydown', alTeclear);
  window.addEventListener('keyup', alSoltar);
  window.addEventListener('blur', soltarTodo);

  // --- Hacia dónde apunta: la mira, con una ayuda que la pega al blanco más cercano ---------------------------------------------------------------------
  const apuntar = () => {
    if (control === 'raton') {
      a1.set(raton.x, raton.y, 0.5).unproject(camara).sub(camara.position).normalize();
      punto.copy(camara.position).addScaledVector(a1, 82);
      if (planeta.grupo.visible) { const d = alPlaneta(camara.position, a1, jefe.R); if (d > 0) punto.copy(camara.position).addScaledVector(a1, d); }
      boca.copy(camara.position);
    } else {
      punto.set(p.x + vNave.x * 0.9, p.y + vNave.y * 0.9, -72);
      boca.copy(p);
      a1.subVectors(punto, boca).normalize();
    }
    const cono = control === 'raton' ? 0.05 : control === 'dedo' ? 0.2 : 0.16;
    let nota = cono;
    blancoR = null;
    blancoB = null;
    const mirar = (en: THREE.Vector3, r: number) => {
      if (en.z > -5 || en.z < -140) return false;
      a2.subVectors(en, boca);
      const l = a2.length();
      const n = Math.acos(entre(a2.dot(a1) / l, -1, 1)) - (r / l) * 0.7 + l * 0.0004;
      if (n >= nota) return false;
      nota = n;
      return true;
    };
    for (const x of rocas) if (x.viva && mirar(x.p, x.r)) blancoR = x;
    for (const b of balas) if (b.viva && b.vida && mirar(b.p, b.r + 0.6)) { blancoB = b; blancoR = null; }
    const x = (blancoB ?? blancoR) as { p: THREE.Vector3; v: THREE.Vector3 } | null;
    if (x) {
      const t = arma === 3 ? 0 : x.p.distanceTo(p) / (arma === 1 ? 105 : 190);
      punto.copy(x.p).addScaledVector(x.v, t);
    }
    const ver = control !== 'solo' && jugando() && viva;
    mira.material.opacity += ((ver ? 0.95 : 0) - mira.material.opacity) * 0.25;
    mira.position.copy(punto);
    mira.scale.setScalar(punto.distanceTo(camara.position) * (x ? 0.07 : 0.056));
    mira.material.rotation = tiempo * (x ? 1.6 : 0.4);
    mira.material.color.setHex(x ? 0xffb04a : 0x9fd8ff);
  };
  /** La nave de la portada juega sola. */
  const jugarSola = () => {
    control = 'solo';
    let mejor: Roca | null = null;
    for (const x of rocas) if (x.viva && x.p.z < -14 && x.p.z > -112 && Math.abs(x.p.x) < lim.x * 1.3 && (!mejor || x.p.z > mejor.p.z)) mejor = x;
    if (mejor) quiere.set(entre(mejor.p.x * 0.85, -lim.x, lim.x), entre(mejor.p.y * 0.85, -lim.y * 0.8, lim.y * 0.8), 0);
    for (const x of rocas) if (x.viva && x.p.z > -26 && Math.hypot(x.p.x - p.x, x.p.y - p.y) < x.r + 2) quiere.addScaledVector(a1.subVectors(p, x.p).setZ(0).normalize(), 3.5);
    quiere.x = entre(quiere.x, -lim.x, lim.x);
    quiere.y = entre(quiere.y, -lim.y, lim.y);
    arma = [0, 1, 0, 2][Math.floor(tiempo / 5) % 4];
    energia = 100;
    return !!mejor;
  };

  // --- Las galaxias ------------------------------------------------------------------------------------------------------------------------------------------
  const ponerGalaxia = (n: number) => {
    if (galaxia3d) { cielo.remove(galaxia3d.grupo); deGalaxia.forEach((d) => d.dispose()); deGalaxia = []; }
    const G = GALAXIAS[n];
    vista = n;
    galaxia3d = crearGalaxia(G.forma, movil ? 11000 : 26000, (x) => { deGalaxia.push(x); return x; }, fx.destello);
    cielo.add(galaxia3d.grupo);
    fx.pintarCielo(render, G.cielo, n);
    crece = 0;
  };
  const limpiar = () => { banderas.quitar(); rocas.length = balas.length = disparos.length = sueltos.length = 0; bomba.viva = false; chorro = null; haz.visible = false; jefe.vivo = false; planeta.grupo.visible = false; };

  // --- Un paso del mundo ------------------------------------------------------------------------------------------------------------------------------------------
  let cambiada = false;                        // la galaxia nueva se arma a mitad del salto
  let destino = 0;
  const avanzar = (dtReal: number) => {
    ritmo += ((viva ? 1 : 0.32) - ritmo) * Math.min(1, dtReal * (fase === 'estalla' ? 0.9 : 1.6));
    const dt = dtReal * ritmo;
    tiempo += dt;
    tFase += dtReal;
    const n = galaxia;
    const G = GALAXIAS[n];
    fx.limpiar();

    // la velocidad del mundo según el momento
    let quiereV = 26;
    let quiereImpulso = 0;
    if (fase === 'viaje') { quiereImpulso = tFase < VIAJE * 0.72 ? 1 : 0; quiereV = 60; }
    else if (fase === 'huida') { quiereImpulso = tFase < HUIDA * 0.75 ? 1 : 0; quiereV = 60; }
    else if (fase === 'campo') quiereV = 34 + n * 2.6;
    else if (fase === 'llega' || fase === 'jefe' || fase === 'estalla') quiereV = 13;
    else if (fase === 'agujero') quiereV = 30;
    else if (fase === 'llegada' || fase === 'lograda' || fase === 'final') quiereV = 15;
    velocidad += (quiereV - velocidad) * Math.min(1, dt * 1.8);
    impulso += (quiereImpulso - impulso) * Math.min(1, dtReal * (quiereImpulso ? 2.4 : 3.4));

    if (fase === 'portada') { sembrar(dt, 0.8); if (viva && jugarSola()) { apuntar(); usarArma(dt); } else { haz.visible = false; apuntar(); } }
    else if (fase === 'viaje') {
      if (!cambiada && tFase > VIAJE * 0.45) { cambiada = true; ponerGalaxia(destino); galaxia = destino; limpiar(); fx.destellar(a1.set(0, 0, -30), 20, 160, 0.8, COLOR.chorro, 0.9); }
      if (tFase > VIAJE) ponerFase('llegada');
    } else if (fase === 'campo') {
      sembrar(dt, 1);
      if (!gigante && tFase > G.campo * 0.5) {
        gigante = true;
        nacer(n >= 2 ? 'M' : 'S', 4.6, a1.set(azar(-0.4, 0.4) * lim.x, azar(-0.3, 0.3) * lim.y, FONDO_Z), a2.set(0, 0, 22), { hijos: 4, vida: 44 + n * 7, ...banderas.izar() });
        contar('gigante');
      }
      if (tFase > G.campo) { ponerFase('llega'); jefe.vivo = false; planeta.vestir(G.jefe!.tipo, G.jefe!.corteza); planeta.grupo.visible = true; jefe.nucleo = jefe.max = G.jefe!.nucleo; jefe.suelta = 0; }
    } else if (fase === 'llega') {
      const u = suave(entre(tFase / LLEGA, 0, 1));
      planeta.grupo.position.set(0, 1.5 * (1 - u), -330 + (LEJOS + 330) * u);
      if (tFase > LLEGA) { jefe.vivo = true; jefe.proximo = 1.2; jefe.t = 0; ponerFase('jefe'); }
    } else if (fase === 'jefe') {
      jefe.t += dt;
      atacar(dt);
      planeta.grupo.position.set(Math.sin(jefe.t * 0.35) * (movil ? 1.5 : 4), Math.sin(jefe.t * 0.5) * 1.2, LEJOS);
      tArco -= dt;
      if (tArco <= 0) { tArco = 7; for (let i = 0; i < 4; i++) soltarElemento(a1.set(azar(-0.8, 0.8) * lim.x, azar(-0.7, 0.7) * lim.y, -90 - i * 9), i % 2, a2.set(0, 0, 24)); }
      if (jefe.nucleo <= 0) {
        jefe.vivo = false;
        ritmo = 0.25;
        planeta.estallar();
        balas.forEach((b) => { b.viva = false; });
        const c = planeta.grupo.position;
        fx.destellar(c, 12, 150, 1.6, COLOR.blanco, 1);
        fx.destellar(c, 20, 90, 2.4, planeta.brasa, 1);
        fx.onda(c, 95, 2.6, planeta.brasa, new THREE.Euler(1.25, 0.2, 0));
        fx.onda(c, 62, 1.7, COLOR.chorro);
        fx.estallido(c, movil ? 200 : 420, 62, planeta.brasa, 2.6, 1.9);
        fx.estallido(c, movil ? 90 : 200, 34, COLOR.brasa, 3, 2.6);
        temblor = 2.1;
        puntos += 1500 + 500 * n;
        sonar('planeta');
        for (let i = 0; i < 22; i++) soltarElemento(a1.set(azar(-1, 1), azar(-1, 1), azar(-0.3, 1)).normalize().multiplyScalar(8).add(c), de([5, 5, 4, 3, 2, 0]), a2.set(azar(-7, 7), azar(-6, 6), azar(20, 34)));
        ponerFase('estalla');
      }
    } else if (fase === 'estalla') {
      if (tFase > 0.5 && !cambiada) { cambiada = true; fx.destellar(planeta.grupo.position, 10, 70, 1.4, planeta.brasa, 1); fx.estallido(planeta.grupo.position, movil ? 80 : 180, 46, COLOR.blanco, 1.8, 1.2); planeta.esconderManto(); }
      if (tFase > ESTALLA) { planeta.grupo.visible = false; ponerFase('lograda'); }
    } else if (fase === 'agujero') pasarAgujero(dt);
    else if (fase === 'huida') {
      // de vuelta a casa
      if (!cambiada && tFase > HUIDA * 0.5) { cambiada = true; ponerGalaxia(0); fx.destellar(a1.set(0, 0, -30), 20, 160, 0.8, COLOR.chorro, 0.9); }
      if (tFase > HUIDA) ponerFase('final');
    }

    // la nave
    if (control === 'teclas') teclas.forEach((k) => { const d = DIRECCION[k]; if (d) { quiere.x = entre(quiere.x + d[0] * dt * 15, -lim.x, lim.x); quiere.y = entre(quiere.y + d[1] * dt * 12, -lim.y, lim.y); } });
    if (fase === 'viaje' || fase === 'huida' || fase === 'lograda' || fase === 'final') { quiere.set(Math.sin(tiempo * 0.7) * 0.8, Math.sin(tiempo * 0.9) * 0.4, 0); }
    a1.subVectors(quiere, p).multiplyScalar(fase === 'portada' ? 2.6 : 7.5);
    vNave.lerp(a1, 1 - Math.exp(-dt * 11));
    p.addScaledVector(vNave, dt);
    nave.position.copy(p);
    giro.rotation.set(vNave.y * 0.022, -vNave.x * 0.012, entre(-vNave.x * 0.045, -0.95, 0.95) + Math.sin(tiempo * 1.7) * 0.03);
    modelo.animar(tiempo, 0.5 + impulso * 2.2 + 0.25 * Math.min(1, velocidad / 40));
    if (viva && veces(75, dt)) fx.chispa(p.x - vNave.x * 0.01, p.y - 0.02, p.z + 1.3, azar(-0.4, 0.4), azar(-0.4, 0.4), 9 + impulso * 40, COLOR.motor, 0.22, 0.55, 0.05);
    sinGolpe += dt;
    aguante -= dt;
    if (viva && sinGolpe > 4 && jugando()) escudo = Math.min(100, escudo + dt * 3.2);
    energia = Math.min(100, energia + dt * 8.5);
    uEscudo.uU.value += ((sinGolpe < 0.5 ? 1 : 0) - uEscudo.uU.value) * Math.min(1, dt * 6);
    burbuja.visible = uEscudo.uU.value > 0.02;
    tRacha -= dt;
    if (tRacha < 0) racha = 0;

    const dispara = viva && jugando() && fase !== 'llega' && (gatillo || teclas.has('Space') || control === 'dedo');
    if (jugando() || fase === 'llegada') {
      apuntar();
      if (dispara) usarArma(dt); else haz.visible = false;
    } else if (fase !== 'portada') { haz.visible = false; mira.material.opacity *= 0.8; }
    uHaz.uU.value = haz.visible ? 1 : 0;
    zumbar(viva && fase !== 'portada' ? 0.4 + impulso : 0, haz.visible && fase !== 'portada' ? 1 : 0);

    moverDisparos(dt);
    moverBomba(dt);
    moverRocas(dt);
    moverBalas(dt);
    moverSueltos(dt);
    // se quitan los que ya no están
    [rocas, balas, disparos, sueltos].forEach((l: { viva?: boolean; vivo?: boolean }[]) => {
      let k = 0;
      for (const x of l) if (x.viva ?? x.vivo) l[k++] = x;
      l.length = k;
    });

    // se dibujan los disparos
    let nm = 0;
    for (const d of disparos) {
      if (d.tipo === 0) { fx.rayo(d.p, d.v, 0.5, 5.2, COLOR.laser); fx.rayo(d.p, d.v, 0.2, 4, COLOR.blanco); }
      else if (d.tipo === 1) { fx.luz(d.p.x, d.p.y, d.p.z, COLOR.plasma, 3 + 0.4 * Math.sin(d.t * 60)); fx.rayo(a1.copy(d.p).addScaledVector(d.v, -0.02), d.v, 0.9, 4, COLOR.plasma); }
      else if (nm < CUPO) { fx.luz(d.p.x, d.p.y, d.p.z + 0.35, COLOR.misil, 1.5); misiles.setMatrixAt(nm, m4.compose(d.p, q1.setFromUnitVectors(a1.set(0, 0, 1), a2.copy(d.v).normalize()), esc.setScalar(1.3))); misiles.setColorAt(nm++, COLOR.blanco); }
    }
    misiles.count = nm;
    misiles.instanceMatrix.needsUpdate = true;

    if (planeta.grupo.visible) {
      planeta.grupo.scale.setScalar(jefe.R);
      planeta.grupo.rotation.y += dt * (0.16 + 0.1 * (1 - jefe.nucleo / jefe.max));
      planeta.animar(dt, tiempo, 0.35 * (1 - jefe.nucleo / jefe.max) + 0.2 * Math.sin(tiempo * 5) * (1 - jefe.nucleo / jefe.max));
    }
    fogonazo.intensity *= Math.exp(-dt * 7);
    fx.animar(dt, velocidad * dt + impulso * dtReal * 520, impulso);

    // el cielo: la galaxia se va acercando
    const total = G.campo + 60;
    if (fase !== 'viaje' && fase !== 'portada') crece = Math.min(1, crece + dtReal / total);
    const cerca = fase === 'portada' ? 1.15 : 1 + 0.65 * suave(crece) + impulso * (fase === 'viaje' && cambiada ? -0.7 : 0.6);
    if (galaxia3d) {
      const [x, y, t] = GALAXIAS[vista].sitio;
      const angosto = camara.aspect < 1;
      alza += ((angosto && (fase === 'llegada' || fase === 'lograda' || fase === 'final' || (fase === 'viaje' && cambiada)) ? 1 : 0) - alza) * Math.min(1, dtReal * 3);
      galaxia3d.grupo.position.set(angosto ? x * 0.42 * (1 - 0.7 * alza) : x * (fase === 'portada' ? 0.9 : 1.6), angosto ? y * 1.9 + (128 - y * 1.9) * alza : y * 1.7, -300);
      galaxia3d.grupo.scale.setScalar(Math.max(1, (angosto ? 0.82 : 1.25) * t * cerca));
      const conHueco = fase === 'agujero' || (fase === 'huida' && !cambiada);
      galaxia3d.animar(tiempo, entre(1 - impulso * 1.1, 0, 1) * (conHueco ? 0.35 : 1), fx.uPx.value * 0.9);
    }
    fx.uFondo.uMira.value.set(p.x * 0.0016, p.y * 0.0016);
    fx.uFondo.uLuz.value = 1 - 0.75 * impulso;
    fx.uFondo.uAncho.value = camara.aspect;
    contarTodo();
  };

  /** El último nivel: no se le puede ganar, solo juntar impulso y salir. */
  const pasarAgujero = (dt: number) => {
    const uA = agujero.uniforms;
    uA.uBrillo.value = Math.min(1, uA.uBrillo.value + dt * 0.7);
    huida = Math.min(1, huida + dt * 0.0085);
    // jala siempre hacia el centro
    quiere.addScaledVector(a1.copy(p).setZ(0), -0.42 * dt);
    tNace -= dt;
    const apuro = 1 + tFase / 70;
    if (tNace <= 0) {
      tNace = azar(0.34, 0.62) / apuro;
      a1.set(azar(-7, 7), azar(-4, 6), -165);
      a2.set(azar(-1.1, 1.1) * lim.x, azar(-1.1, 1.1) * lim.y, 0).sub(a1).normalize().multiplyScalar(azar(32, 44));
      const caliente = Math.random() < 0.55;
      nacer(caliente ? 'S' : 'M', azar(0.6, 1.9), a1, a2, caliente ? { mat: 'lava', enemiga: true, hijos: 0, vida: 4 } : { enemiga: true });
    }
    tArco -= dt;
    if (tArco <= 0) {
      tArco = azar(2.3, 3.4);
      const a = azar(0, 6.283);
      for (let i = 0; i < 6; i++) {
        const b = a + i * 0.32;
        a1.set(azar(-1, 1), azar(-1, 1), -150 - i * 6);
        a2.set(Math.cos(b) * lim.x * 0.72, Math.sin(b) * lim.y * 0.72, 0).sub(a1).normalize().multiplyScalar(36);
        soltarElemento(a1, Math.random() < 0.85 ? 0 : 1, a2);
      }
    }
    // el chorro: primero avisa por dónde va a pasar
    tChorro -= dt;
    if (tChorro <= 0 && !chorro) { tChorro = azar(6.5, 9) / apuro; chorro = { t: 0, fin: a1.set(p.x, p.y, 0).clone(), dir: V() }; chorro.dir.set(chorro.fin.x, chorro.fin.y, 160).normalize(); }
    if (chorro) {
      chorro.t += dt;
      const medio = a1.set(0, 0, -150).addScaledVector(chorro.dir, 84);
      if (chorro.t < 0.95) fx.rayo(medio, chorro.dir, 0.35, 190, tinta.copy(COLOR.chorro).multiplyScalar(0.25 + 0.2 * Math.sin(chorro.t * 40)));
      else if (chorro.t < 1.75) {
        const f = Math.sin(((chorro.t - 0.95) / 0.8) * Math.PI);
        fx.rayo(medio, chorro.dir, 9 * f, 230, COLOR.chorro);
        fx.rayo(medio, chorro.dir, 4 * f, 230, COLOR.blanco);
        if (chorro.t - dt < 0.95) { sonar('rayo'); temblor = Math.max(temblor, 0.7); }
        if (Math.hypot(p.x - chorro.fin.x, p.y - chorro.fin.y) < 2.2 * f + 0.4) golpearNave(26, chorro.fin);
      } else chorro = null;
    }
    // lo que se le dispara, se lo traga
    if (!jefe.avisado && tFase > 5 && disparos.some((d) => d.p.z < -120)) { jefe.avisado = true; contar('agujero'); }
    if (huida >= 1) { limpiar(); sonar('salto'); puntos += 5000; cambiada = false; ponerFase('huida'); }
  };

  let tamHueco = 1;
  // --- La cámara -----------------------------------------------------------------------------------------------------------------------------------------------------------
  const verDesde = (dt: number) => {
    temblor = Math.max(0, temblor - dt * 1.9);
    const angosto = camara.aspect < 1;
    const s = temblor * temblor * 0.5;
    const atras = (angosto ? 14.5 : 9.6) + impulso * 2.4;
    camara.position.set(p.x * 0.6 + azar(-s, s), p.y * 0.58 + (angosto ? 2.4 : 2.1) + azar(-s, s), atras);
    camara.lookAt(p.x * 0.72, p.y * 0.72 + 0.5, -26);
    camara.rotation.z += -vNave.x * 0.0035;
    const fov = (angosto ? 64 : 57) + impulso * 34;
    if (Math.abs(fov - camara.fov) > 0.01) { camara.fov = fov; camara.updateProjectionMatrix(); }
    fx.uPx.value = (render.domElement.height / 2) / Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    cielo.position.copy(camara.position);
    const conHueco = fase === 'agujero' || fase === 'huida';
    agujero.malla.visible = conHueco;
    if (conHueco) {
      agujero.uniforms.uTiempo.value = tiempo;
      agujero.uniforms.uFuria.value = chorro ? 1.5 : 0;
      if (fase === 'huida') agujero.uniforms.uBrillo.value = Math.max(0, 1 - tFase * 0.6);
      agujero.malla.position.set(0, 0, -300);
      agujero.malla.scale.setScalar(tamHueco = fase === 'huida' ? tamHueco * Math.exp(-dt * 1.6) : (angosto ? 21 : 31) * (1 + 1.25 * suave(entre(tFase / 75, 0, 1))));
      agujero.malla.quaternion.copy(camara.quaternion);
    }
  };

  // --- Tamaño, bucle y vista --------------------------------------------------------------------------------------------------------------------------------------------------------
  let ancho = 0, alto = 0;
  const medir = () => {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    if (!w || !h) return;
    ancho = w;
    alto = h;
    render.setSize(w, h, false);
    camara.aspect = w / h;
    const medio = Math.tan(THREE.MathUtils.degToRad((camara.aspect < 1 ? 64 : 57) / 2)) * (camara.aspect < 1 ? 14.5 : 9.6);
    lim.x = Math.min(10.5, medio * camara.aspect * (camara.aspect < 1 ? 0.95 : 0.98));
    lim.y = medio * (camara.aspect < 1 ? 0.56 : 0.78);
    jefe.R = camara.aspect < 1 ? 11 : 13.5;
    encuadrar();
  };
  /** En la portada, la acción se corre para dejarle sitio al texto. */
  const encuadrar = () => {
    if (!ancho) return;
    if (fase === 'portada') camara.setViewOffset(ancho, alto, ancho >= 768 ? -ancho * 0.2 : 0, ancho >= 768 ? 0 : alto * 0.17, ancho, alto);
    else camara.clearViewOffset();
    camara.updateProjectionMatrix();
  };
  const pintar = () => {
    fx.subir();
    render.info.reset();
    render.clear();
    render.render(cielo, camara);
    render.clearDepth();
    render.render(escena, camara);
  };
  let cuadro = 0, previo = 0, visto = true, listo = false, muerto = false;
  const nitidez = crearNitidez(densidad, { piso: 0.75, lento: 0.0235, cuadros: 80 }, (d) => { densidad = d; render.setPixelRatio(d); medir(); });
  const corre = () => listo && !muerto && visto && !document.hidden && (fase === 'portada' ? !pausado() : !enPausa);
  const bucle = (ahora: number) => {
    cuadro = 0;
    if (!corre()) return;
    const real = (ahora - previo) / 1000;
    previo = ahora;
    const dt = entre(real, 0.001, 0.045);
    nitidez.cuadro(real);                    // antes de pintar: cambiar la nitidez borra el lienzo
    avanzar(dt);
    verDesde(dt);
    pintar();
    cuadro = requestAnimationFrame(bucle);
  };
  const nitidezDeCero = (otraCosa = false) => { if (nitidez.deCero(otraCosa)) { verDesde(0); pintar(); } };
  const arrancar = () => { if (!cuadro && corre()) { previo = performance.now(); nitidezDeCero(); cuadro = requestAnimationFrame(bucle); } };
  const quieta = () => { if (listo && !muerto) { nitidez.deCero(); verDesde(0); pintar(); } };

  const ojoTamano = new ResizeObserver(() => { medir(); if (!cuadro) quieta(); });
  const dejarDeVer = vigilarVista(contenedor, (v) => { visto = v; if (v) arrancar(); });
  const alEsconder = () => { if (document.hidden) { soltarTodo(); if (jugando()) contar('oculto'); } else arrancar(); };
  document.addEventListener('visibilitychange', alEsconder);
  // el botón de pausa de la página
  const ojoPausa = new MutationObserver(() => { if (fase === 'portada') { if (corre()) arrancar(); else quieta(); } });
  ojoPausa.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });

  const lista = (async () => {
    medir();
    ojoTamano.observe(contenedor);
    ponerGalaxia(4);
    galaxia = 4;
    // todo a la vista para compilar de una vez y no trabarse la primera vez que algo aparece
    const escondidos = [planeta.grupo, haz, burbuja, pozo.malla];
    planeta.vestir('lava', 1);
    escondidos.forEach((x) => { x.visible = true; });
    agujero.malla.visible = true;
    verDesde(0);
    agujero.malla.visible = true;
    const vivo = () => !muerto;
    const ok = (await compilar(render, escena, camara, vivo, entorno)) && (await compilar(render, cielo, camara, vivo));
    if (!ok) return false;
    escondidos.forEach((x) => { x.visible = false; });
    for (let i = 0; i < 150; i++) avanzar(0.03);
    listo = true;
    verDesde(0);
    pintar();
    arrancar();
    return true;
  })();

  const mando: Mando = {
    lista,
    portada: () => {
      soltarTodo();
      limpiar();
      viva = true;
      nave.visible = true;
      ritmo = 1;
      control = 'solo';
      enPausa = false;
      puntos = 0;
      if (vista !== 4) ponerGalaxia(4);
      galaxia = 4;
      fase = 'portada';
      tFase = 0;
      encuadrar();
      if (listo) { for (let i = 0; i < 90; i++) avanzar(0.03); quieta(); }
      arrancar();
    },
    viajar: (n, desdeCero = false) => {
      soltarTodo();
      if (desdeCero) { puntosAntes = 0; elementosAntes = [0, 0, 0, 0, 0, 0]; }
      else if (viva) { puntosAntes = puntos; elementosAntes = [...elementos]; }
      puntos = puntosAntes;
      elementos = [...elementosAntes];
      destino = n;
      cambiada = false;
      gigante = false;
      viva = true;
      nave.visible = true;
      ritmo = 1;
      escudo = 100;
      energia = 100;
      racha = 0;
      huida = 0;
      jefe.avisado = false;
      tNace = 0.4;
      tBandera = 1;
      tCometa = 7;
      tArco = 1.4;
      tChorro = 7;
      agujero.uniforms.uBrillo.value = 0;
      control = movil ? 'dedo' : 'raton';
      raton.set(0, 0);
      quiere.set(0, 0, 0);
      enPausa = false;
      ponerFase('viaje');
      encuadrar();
      if (desdeCero) nitidezDeCero(true);
      sonar('salto');
      arrancar();
    },
    empezar: () => {
      if (fase !== 'llegada') return;
      cambiada = false;
      const { jefe: hayJefe } = GALAXIAS[galaxia];
      ponerFase(hayJefe ? 'campo' : 'agujero');
      if (!hayJefe) nitidezDeCero(true);     // el agujero negro le pesa a la tarjeta de video, no al procesador
    },
    arma: (i) => { arma = entre(i, 0, ARMAS.length - 1); contarTodo(true); },
    pausa: (si) => { enPausa = si; soltarTodo(); if (si) { zumbar(0, 0); quieta(); } else arrancar(); },
    destruir: () => {
      muerto = true;
      cancelAnimationFrame(cuadro);
      ojoTamano.disconnect();
      ojoPausa.disconnect();
      dejarDeVer();
      document.removeEventListener('visibilitychange', alEsconder);
      contenedor.removeEventListener('pointerdown', alBajar);
      window.removeEventListener('pointermove', alPuntero);
      window.removeEventListener('pointerup', alSubir);
      window.removeEventListener('pointercancel', alSubir);
      window.removeEventListener('keydown', alTeclear);
      window.removeEventListener('keyup', alSoltar);
      window.removeEventListener('blur', soltarTodo);
      deGalaxia.forEach((d) => d.dispose());
      desechar.forEach((d) => d.dispose());
      render.dispose();
      render.forceContextLoss();
      lienzo.remove();
    },
  };
  // para las pruebas, desde la consola
  (lienzo as unknown as { __juego: object }).__juego = {
    estado: () => ({
      fase, tFase, galaxia, puntos, escudo, energia, arma, rocas: rocas.length, balas: balas.length, disparos: disparos.length, sueltos: sueltos.length, viva, huida, densidad, banderas: banderas.cuantas(),
      nucleo: jefe.nucleo, sueltas: planeta.sueltas(), llamadas: render.info.render.calls, triangulos: render.info.render.triangles, x: p.x, y: p.y, lim: { ...lim }, elementos,
    }),
    dibujar: (dt: number, veces = 1) => { for (let i = 0; i < veces; i++) avanzar(dt); verDesde(dt); pintar(); },
    pasar: () => { if (fase === 'campo') tFase = GALAXIAS[galaxia].campo; else if (fase === 'jefe') jefe.nucleo = 0; else if (fase === 'agujero') huida = 1; },
    inmortal: () => { aguante = 1e9; },
    rocas, balas, avanzar,
    golpear: (d: number) => { aguante = 0; golpearNave(d, a3.set(0, 3, -4)); },
    mover: (x: number, y: number) => { control = 'teclas'; quiere.set(x, y, 0); teclas.add('Space'); },
  };
  return mando;
}
