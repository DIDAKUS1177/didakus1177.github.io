// El mapa: el relieve de un país en puntos, pintado por municipio, con una cámara que se deja girar.
//
// La página decide qué se pinta y a dónde se mira; la escena avisa a quién señalan y a quién eligen.
// No sabe de indicadores ni de idiomas.
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { crearRender, preparar, vigilarVista } from '../espacio3d/comun';
import { Rejilla, trazos, type Detalle, type Limites, type Puntos, type Territorio } from './geografia';
import { ANCHO, BARRA, LIMITE, PUNTA, PUNTO } from './sombreadores';

export type Margen = { izq: number; der: number; arr: number; aba: number };
/** Dónde va un rótulo: sobre un municipio, sobre una región o en un punto fijo del suelo. */
export type Ancla = { municipio: number } | { region: number } | { x: number; z: number };
/** Lo que se ve en el mapa, por municipio. */
export type Pintura = {
  /** Rojo, verde y azul, en luz lineal. */
  colores: Float32Array;
  /** Altura de la cifra: 0 es nada y 1 la más alta de la escala. */
  niveles: Float32Array;
  /** Qué municipios tienen dato. */
  hay: Uint8Array;
  /** Altura de cada barra como parte de la más alta, o null si no hay barras. */
  barras: Float32Array | null;
  colorBarras: string;
  /** El color lo pone la altura del terreno, no el indicador. */
  terreno: boolean;
  /** Los que pasan el filtro; null si pasan todos. */
  pasan: Uint8Array | null;
};

type Montaje = {
  contenedor: HTMLElement;
  /** Rótulos en orden de importancia: si dos se montan, se queda el primero. */
  rotulos: () => Iterable<[HTMLElement, Ancla]>;
  alSenalar: (municipio: number | null) => void;
  /** null es un toque fuera del mapa. */
  alElegir: (municipio: number | null) => void;
  alListo: () => void;
  /** El equipo le quitó el 3D a la página (true) o se lo devolvió (false). */
  alPerder: (perdido: boolean) => void;
  /** Con las animaciones en pausa todo llega de inmediato y nada se mueve solo. */
  quieto: () => boolean;
  /** Los paneles que van encima del mapa, para no dejarle nada debajo. */
  encima: () => DOMRect[];
};

type Pose = { az: number; el: number; dist: number; x: number; y: number; z: number };

const ANGULO = 30;
const ALTO_BARRA = 4.2;        // la barra más alta del país, en unidades del mapa
const ALTO_CIFRA = 2.3;
const DE_FRENTE = { az: -0.16, el: 0.92 };
const VAIVEN = 0.07;           // cuánto se mece hacia cada lado cuando nadie lo toca, en radianes
/** Hacia dónde se buscan los puntos más salidos de una región. */
const RUMBOS = Array.from({ length: 32 }, (_, k) => [Math.cos((k * Math.PI) / 16), Math.sin((k * Math.PI) / 16)]);
const CANALES = 7;             // rojo, verde, azul, altura, barra, hay dato, color del terreno
const CENTRO_ISLAS = 0.02;

const limitar = THREE.MathUtils.clamp;
const suave = (x: number) => 1 - (1 - limitar(x, 0, 1)) ** 3;

function colocar(camara: THREE.PerspectiveCamera, { az, el, dist, x, y, z }: Pose) {
  camara.position.set(x + dist * Math.cos(el) * Math.sin(az), y + dist * Math.sin(el), z + dist * Math.cos(el) * Math.cos(az));
  camara.lookAt(x, y, z);
  camara.updateMatrixWorld();
}

export type Escena = NonNullable<ReturnType<typeof crearEscena>>;

export function crearEscena({ contenedor, rotulos, alSenalar, alElegir, alListo, alPerder, quieto, encima }: Montaje) {
  const nuevo = crearRender({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!nuevo) return null;
  const render = nuevo;
  const lienzo = render.domElement;
  const densidad = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.75 : 2);
  render.setPixelRatio(densidad);
  lienzo.className = 'absolute inset-0 h-full w-full cursor-grab';
  lienzo.style.touchAction = 'pan-y';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.prepend(lienzo);

  let vivo = true;
  let listo = false;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(ANGULO, 1, 0.02, 300);
  const cosas: { dispose: () => void }[] = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { cosas.push(x); return x; };

  // ── Suelo ───────────────────────────────────────────────────────────────
  const suelo = new THREE.Mesh(guardar(new THREE.CircleGeometry(19, 48)), guardar(new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 p; void main() { p = position.xy / 19.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 p; void main() { float a = pow(max(0.0, 1.0 - length(p)), 1.6); gl_FragColor = vec4(0.05, 0.10, 0.24, a * 0.6); }',
  })));
  suelo.rotation.x = -Math.PI / 2;
  suelo.position.y = -0.04;
  suelo.renderOrder = -3;
  escena.add(suelo);

  // ── Lo que comparten las capas ──────────────────────────────────────────
  const vacia = new THREE.DataTexture(new Float32Array(ANCHO * 2 * 4), ANCHO, 2, THREE.RGBAFormat, THREE.FloatType);
  const comunes = {
    uDatos: { value: vacia as THREE.DataTexture },
    uPx: { value: 1 },
    uBase: { value: 0 },
    uVertical: { value: 0 },
    uCifra: { value: 0 },
    uOla: { value: 99 },
    uTalla: { value: 1 },
    uRadio: { value: 0.045 },
    uColor: { value: new THREE.Color('#9fc6ff') },
  };
  const deLimites = guardar(new THREE.ShaderMaterial({
    uniforms: { uBase: comunes.uBase, uVertical: comunes.uVertical, uSobre: { value: 0.012 }, uColor: { value: new THREE.Color(0x7fa6e8) }, uFuerza: { value: 0.4 } },
    vertexShader: LIMITE.vertice,
    fragmentShader: LIMITE.color,
    transparent: true,
    depthWrite: false,
  }));

  type Capa = {
    rejilla: Rejilla;
    puntos: THREE.Points;
    lineas: THREE.LineSegments;
    uniformes: { uNace: { value: number }; uVuelo: { value: number }; uTapa: { value: THREE.Vector3 } };
    /** Hacia dónde va su aparición: 1 llega, 0 se va. */
    meta: number;
    dura: number;
    posicion: Float32Array;
    soltar: () => void;
  };

  /** Una capa de puntos con sus límites. `salida` dice de dónde sale volando cada punto. */
  const crearCapa = (p: Puntos, limites: Limites, primero: number, salida: (k: number, x: number, z: number, total: number) => [number, number, number], dura: number, vuelo: number, luz: number): Capa => {
    const rejilla = new Rejilla(p, primero);
    const { posicion, dueno, luz: luces } = rejilla.puntos(luz);
    const antes = new Float32Array(posicion.length);
    const azar = new Float32Array(rejilla.n);
    for (let k = 0; k < rejilla.n; k++) {
      antes.set(salida(k, posicion[k * 3], posicion[k * 3 + 2], rejilla.n), k * 3);
      azar[k] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posicion, 3));
    geo.setAttribute('aDueno', new THREE.BufferAttribute(dueno, 1));
    geo.setAttribute('aLuz', new THREE.BufferAttribute(luces, 1));
    geo.setAttribute('aAzar', new THREE.BufferAttribute(azar, 1));
    geo.setAttribute('aAntes', new THREE.BufferAttribute(antes, 3));
    const uniformes = { uNace: { value: quieto() ? 1 : 0 }, uVuelo: { value: vuelo }, uTapa: { value: new THREE.Vector3(-9, -9, 0) } };
    const material = new THREE.ShaderMaterial({
      uniforms: { ...comunes, ...uniformes, uLado: { value: p.paso * 0.68 } },
      vertexShader: PUNTO.vertice,
      fragmentShader: PUNTO.color,
      transparent: true,
      depthWrite: true,
    });
    const puntos = new THREE.Points(geo, material);
    puntos.frustumCulled = false;
    puntos.renderOrder = -1;
    const geoLineas = new THREE.BufferGeometry();
    geoLineas.setAttribute('position', new THREE.Float32BufferAttribute(trazos(limites, rejilla), 3));
    const lineas = new THREE.LineSegments(geoLineas, deLimites);
    lineas.frustumCulled = false;
    escena.add(puntos, lineas);
    return {
      rejilla, puntos, lineas, uniformes, meta: 1, dura, posicion,
      soltar: () => { escena.remove(puntos, lineas); geo.dispose(); material.dispose(); geoLineas.dispose(); },
    };
  };

  // ── El país: capas, barras y la textura con los datos ───────────────────
  type Pais = {
    datos: Territorio;
    capa: Capa;
    n: number;
    textura: THREE.DataTexture;
    casillas: Float32Array;
    de: Float32Array;
    a: Float32Array;
    demora: Float32Array;
    brillo: Float32Array;
    brilloMeta: Float32Array;
    regionDe: Int16Array;
    sitio: Float32Array;
    sitioDelPais: Float32Array;
    centros: THREE.Vector3[];
    soltarBarras: () => void;
    tocarSitios: () => void;
  };
  let pais: Pais | null = null;
  let fino: (Capa & { region: number; datos: Detalle }) | null = null;
  const seVan: Capa[] = [];
  let pintura: Pintura | null = null;
  let cambio = 1;
  let region: number | null = null;
  let elegido: number | null = null;
  let senalado: number | null = null;
  let porRegiones = false;
  let talla = 1;
  let cifra = 0;
  /** Lo que sube el mapa por cada metro de altura al ver el país entero: cada uno exagera lo suyo. */
  let porMetro = 0;
  let recuadros: THREE.LineLoop[] = [];

  const casilla = (i: number) => (Math.floor(i / ANCHO) * 2 * ANCHO + (i % ANCHO)) * 4;

  const deBarras = guardar(new THREE.ShaderMaterial({ uniforms: comunes, vertexShader: BARRA.vertice, fragmentShader: BARRA.color }));
  const dePuntas = guardar(new THREE.ShaderMaterial({
    uniforms: comunes,
    vertexShader: PUNTA.vertice,
    fragmentShader: PUNTA.color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    premultipliedAlpha: true,
  }));
  const prisma = guardar(new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0));

  const crearBarras = (sitio: Float32Array, n: number) => {
    const cual = Float32Array.from({ length: n }, (_, i) => i);
    const geoB = new THREE.InstancedBufferGeometry();
    geoB.index = prisma.index;
    geoB.setAttribute('position', prisma.attributes.position);
    geoB.setAttribute('normal', prisma.attributes.normal);
    const sitioB = new THREE.InstancedBufferAttribute(sitio, 3);
    geoB.setAttribute('aSitio', sitioB);
    geoB.setAttribute('aDueno', new THREE.InstancedBufferAttribute(cual, 1));
    geoB.instanceCount = n;
    const geoP = new THREE.BufferGeometry();
    const sitioP = new THREE.BufferAttribute(sitio, 3);
    geoP.setAttribute('position', sitioP);
    geoP.setAttribute('aSitio', sitioP);
    geoP.setAttribute('aDueno', new THREE.BufferAttribute(cual, 1));
    const barras = new THREE.Mesh(geoB, deBarras);
    const puntas = new THREE.Points(geoP, dePuntas);
    barras.frustumCulled = puntas.frustumCulled = false;
    puntas.renderOrder = 3;
    escena.add(barras, puntas);
    return {
      soltar: () => { escena.remove(barras, puntas); geoB.dispose(); geoP.dispose(); },
      tocar: () => { sitioB.needsUpdate = true; sitioP.needsUpdate = true; },
    };
  };

  // ── Contornos ───────────────────────────────────────────────────────────
  const linea = (color: number, ancho: number, fuerza = 1) => {
    const material = guardar(new LineMaterial({ color, linewidth: ancho, transparent: true, depthWrite: false, opacity: fuerza }));
    const objeto = new LineSegments2(new LineSegmentsGeometry(), material);
    objeto.frustumCulled = false;
    objeto.visible = false;
    objeto.renderOrder = 2;
    escena.add(objeto);
    return { objeto, material, sobre: null as number | null };
  };
  const contorno = linea(0xf4f8ff, 2.4);
  const contornoSenalado = linea(0xbcd4ff, 1.6, 0.85);
  const contornoRegion = linea(0x8fb4f2, 1.4, 0.7);
  const contornos = [contorno, contornoSenalado, contornoRegion];
  const trazar = (cual: typeof contorno, posiciones: number[] | null, sobre: number | null) => {
    cual.objeto.geometry.dispose();
    cual.objeto.geometry = new LineSegmentsGeometry();
    cual.sobre = sobre;
    cual.objeto.visible = !!posiciones?.length;
    if (posiciones?.length) cual.objeto.geometry.setPositions(posiciones);
  };
  const bordeDeRegion = (r: number) => trazos(pais!.datos.limites, pais!.capa.rejilla, (a, b) => a === r || b === r);
  const bordeDeMunicipio = (i: number) => {
    if (!fino || !pais) return null;
    const { desde, hasta } = pais.datos.regiones[fino.region];
    if (i < desde || i >= hasta) return null;
    return trazos(fino.datos.limites, fino.rejilla, (a, b) => a === i - desde || b === i - desde);
  };

  // ── Cámara ──────────────────────────────────────────────────────────────
  let ancho = 1;
  let alto = 1;
  let margen: Margen = { izq: 0, der: 0, arr: 0, aba: 0 };
  const pose: Pose = { ...DE_FRENTE, dist: 60, x: 0, y: 0, z: 0 };
  const meta: Pose = { ...pose };
  let general: Pose = { ...pose };
  /** Los puntos que tienen que caber en la vista. Los primeros son los de la orilla. */
  let muestra: THREE.Vector3[] = [];
  let orillas = 0;
  let caja = { x0: -10, x1: 10, z0: -10, z1: 10, ancho: 20 };
  let vaiven = 0;
  let empezo = false;
  /** Qué muestra la cámara: todo, el municipio elegido o lo que haya dejado quien la movió. */
  let vista: 'todo' | 'elegido' | 'suelta' = 'todo';
  let tapas: ReturnType<typeof tapados> = [];
  /** Cuánto se exagera la altura y desde dónde se mide, para lo que se está viendo. */
  const metaDe = { vertical: 0, base: 0 };
  let sucio = true;

  /** Las cuatro esquinas de un recuadro. En el mapa el norte queda hacia -z. */
  const esquinasDe = ([x0, sur, x1, norte]: [number, number, number, number]) => [[x0, -norte], [x1, -norte], [x1, -sur], [x0, -sur]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  /** Los puntos más salidos en cada rumbo y unos cuantos de adentro, a la altura con la que se ven. */
  const medirMuestra = (capa: Rejilla, cuales: (dueno: number) => boolean, esquinas: THREE.Vector3[] = []) => {
    const mejores = RUMBOS.map(() => ({ v: -Infinity, celda: 0 }));
    const suyas: number[] = [];
    const c = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (let celda = 0; celda < capa.de.length; celda++) {
      if (capa.de[celda] < 0 || !cuales(capa.de[celda])) continue;
      const [x, z] = capa.centro(celda);
      suyas.push(celda);
      mejores.forEach((m, k) => {
        const v = x * RUMBOS[k][0] + z * RUMBOS[k][1];
        if (v > m.v) { m.v = v; m.celda = celda; }
      });
      c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z);
    }
    const salto = Math.max(1, Math.floor(suyas.length / 500));
    const punto = (celda: number, y = (capa.metros[celda] - metaDe.base) * metaDe.vertical) => {
      const [x, z] = capa.centro(celda);
      return new THREE.Vector3(x, y, z);
    };
    const tope = ALTO_CIFRA * talla;
    const deAdentro = suyas.filter((_, k) => k % salto === 0);
    orillas = mejores.length * (cifra ? 2 : 1) + esquinas.length;
    // con la altura por cifra, la orilla puede quedar a ras del suelo o en lo más alto: tienen que caber las dos
    muestra = cifra
      ? [...esquinas, ...mejores.flatMap((m) => [punto(m.celda, 0), punto(m.celda, tope)]), ...deAdentro.map((celda) => punto(celda, tope * 0.3))]
      : [...esquinas, ...[...mejores.map((m) => m.celda), ...deAdentro].map((celda) => punto(celda))];
    caja = { ...c, ancho: Math.max(c.x1 - c.x0, c.z1 - c.z0) };
  };

  /** Los rectángulos del mapa que tapan los paneles, con un poco de aire. */
  const tapados = () => {
    const aqui = lienzo.getBoundingClientRect();
    return encima()
      .map((r) => ({ x0: Math.round(r.left - aqui.left) - 8, x1: Math.round(r.right - aqui.left) + 8, y0: Math.round(r.top - aqui.top) - 8, y1: Math.round(r.bottom - aqui.top) + 8 }))
      .filter((t) => t.x1 > 0 && t.x0 < ancho && t.y1 > 0 && t.y0 < alto);
  };

  /** Corre el mapa y lo achica lo justo para que los paneles no le tapen casi nada. */
  const esquivar = (base: Pose, prueba: THREE.PerspectiveCamera) => {
    tapas = tapados();
    if (!tapas.length) return;
    colocar(prueba, base);
    const p = new THREE.Vector3();
    const lugares = muestra.map((e, k) => { p.copy(e).project(prueba); return { x: (p.x * ancho) / 2, y: (-p.y * alto) / 2, peso: k < orillas ? 0.5 : 1 }; });
    const total = lugares.reduce((suma, l) => suma + l.peso, 0);
    const libreX = ancho - margen.izq - margen.der;
    const libreY = alto - margen.arr - margen.aba;
    const cx = margen.izq + libreX / 2;
    const cy = margen.arr + libreY / 2;
    const w = Math.max(...lugares.map((l) => Math.abs(l.x))) * 2;
    const h = Math.max(...lugares.map((l) => Math.abs(l.y))) * 2;
    let mejor = { costo: Infinity, s: 1, dx: 0, dy: 0 };
    // achicar cuesta 1 - s: cuando ya cuesta más que lo mejor que hay, no se sigue
    for (let s = 1; s > 0.6 && 1 - s < mejor.costo; s -= 0.02) {
      for (let a = -4; a <= 4; a++) {
        for (let b = -4; b <= 4; b++) {
          const dx = (a / 4) * Math.max(0, (libreX * 0.97 - w * s) / 2);
          const dy = (b / 4) * Math.max(0, (libreY * 0.95 - h * s) / 2);
          let ocultos = 0;
          for (const l of lugares) {
            const x = cx + l.x * s + dx;
            const y = cy + l.y * s + dy;
            if (tapas.some((t) => x > t.x0 && x < t.x1 && y > t.y0 && y < t.y1)) ocultos += l.peso;
          }
          const costo = (ocultos / total) * 20 + (1 - s) + (Math.abs(a) + Math.abs(b)) * 0.003;
          if (costo < mejor.costo) mejor = { costo, s, dx, dy };
        }
      }
    }
    base.dist /= mejor.s;
    correrPose(base, -mejor.dx * porPixel(base), (mejor.dy * porPixel(base)) / Math.sin(base.el));
  };
  const correrPose = (base: Pose, enX: number, enY: number) => {
    base.x += enX * Math.cos(base.az) - enY * Math.sin(base.az);
    base.z -= enX * Math.sin(base.az) + enY * Math.cos(base.az);
  };

  /** Hasta dónde llega el mapa visto desde `base`, en píxeles desde el centro de lo que dejan libre los paneles. */
  const limitesDesde = (base: Pose, prueba: THREE.PerspectiveCamera, giros = [0]) => {
    const l = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    const p = new THREE.Vector3();
    for (const giro of giros) {
      colocar(prueba, { ...base, az: base.az + giro });
      for (const e of muestra) {
        p.copy(e).project(prueba);
        const x = (p.x * ancho) / 2;
        const y = (-p.y * alto) / 2;
        l.x0 = Math.min(l.x0, x); l.x1 = Math.max(l.x1, x);
        l.y0 = Math.min(l.y0, y); l.y1 = Math.max(l.y1, y);
      }
    }
    return l;
  };
  /** Cuánto mide un píxel en el suelo, en el centro de la vista. */
  const porPixel = (base: Pose) => (2 * base.dist * Math.tan(THREE.MathUtils.degToRad(ANGULO / 2))) / alto;

  /** Al correr la cámara, lo de adelante se corre más que lo de atrás; y además el mapa se mece. Lo que roce el borde se mete. */
  const meter = (base: Pose, prueba: THREE.PerspectiveCamera, libreX: number, libreY: number) => {
    const x = libreX / 2 - 10;
    const y = libreY / 2 - 10;
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      const l = limitesDesde(base, prueba, [-VAIVEN, 0, VAIVEN]);
      const sobra = Math.max(1, (l.x1 - l.x0) / (2 * x), (l.y1 - l.y0) / (2 * y));
      const dx = Math.max(0, -x - l.x0) - Math.max(0, l.x1 - x);
      const dy = Math.max(0, -y - l.y0) - Math.max(0, l.y1 - y);
      if (sobra === 1 && !dx && !dy) return;
      base.dist *= sobra;
      correrPose(base, -dx * porPixel(base), (dy * porPixel(base)) / Math.sin(base.el));
    }
  };

  /** La distancia más corta desde la que cabe todo en lo que dejan libre los paneles. */
  const calcularGeneral = () => {
    const libreX = Math.max(80, ancho - margen.izq - margen.der);
    const libreY = Math.max(80, alto - margen.arr - margen.aba);
    const prueba = new THREE.PerspectiveCamera(ANGULO, ancho / alto, 0.02, 400);
    const base: Pose = { ...DE_FRENTE, dist: 1, x: (caja.x0 + caja.x1) / 2, y: 0, z: (caja.z0 + caja.z1) / 2 };
    // con la perspectiva, el centro de la caja no queda en el centro de la vista: se corrige dos veces
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      let cerca = caja.ancho * 0.6;
      let lejos = caja.ancho * 14;
      let l = limitesDesde(base, prueba);
      for (let i = 0; i < 22; i++) {
        base.dist = (cerca + lejos) / 2;
        l = limitesDesde(base, prueba);
        if (l.x1 - l.x0 < libreX * 0.96 && l.y1 - l.y0 < libreY * 0.93) lejos = base.dist; else cerca = base.dist;
      }
      base.dist = lejos;
      correrPose(base, ((l.x0 + l.x1) / 2) * porPixel(base), ((-(l.y0 + l.y1) / 2) * porPixel(base)) / Math.sin(base.el));
    }
    esquivar(base, prueba);
    meter(base, prueba, libreX, libreY);
    general = { ...base };
  };

  const poseDe = (i: number): Pose => ({
    az: meta.az,
    el: 0.78,
    dist: general.dist * 0.62,
    x: THREE.MathUtils.lerp(general.x, pais!.sitio[i * 3], 0.8),
    y: 0,
    z: THREE.MathUtils.lerp(general.z, pais!.sitio[i * 3 + 2], 0.8),
  });
  /** Lleva la cámara a ver todo o el municipio elegido. */
  const mirar = (que: 'todo' | 'elegido', az = meta.az) => {
    vista = que;
    Object.assign(meta, que === 'todo' ? general : poseDe(elegido!), { az });
    sucio = true;
  };
  /** Cambió el espacio o la altura: se vuelve a acomodar lo que se estaba viendo, sin tocar el giro ni a quien ya movió la cámara. */
  const acomodar = () => {
    if (vista === 'suelta') return;
    const { el } = meta;
    mirar(vista);
    meta.el = el;
  };

  /** Con `quieta`, la cámara se queda donde está. */
  const medir = (quieta = false) => {
    const { clientWidth, clientHeight } = contenedor;
    if (!clientWidth || !clientHeight) return;
    if (clientWidth !== ancho || clientHeight !== alto) render.setSize(clientWidth, clientHeight, false);
    ancho = clientWidth;
    alto = clientHeight;
    camara.aspect = ancho / alto;
    camara.setViewOffset(ancho, alto, (margen.der - margen.izq) / 2, (margen.aba - margen.arr) / 2, ancho, alto);
    comunes.uPx.value = (alto * densidad) / (2 * Math.tan(THREE.MathUtils.degToRad(ANGULO / 2)));
    contornos.forEach(({ material }) => material.resolution.set(ancho, alto));
    if (!pais) return;
    calcularGeneral();
    if (!quieta) acomodar();
    if (!empezo) Object.assign(pose, general, quieto() ? {} : { dist: general.dist * 1.25, el: 1.3, az: general.az - 0.7 });
    empezo = true;
    sucio = true;
  };

  // ── Datos por municipio ─────────────────────────────────────────────────
  const avanceDe = (i: number) => suave((cambio - pais!.demora[i]) / 0.5);
  const escribir = () => {
    const { n, de, a, casillas, brillo, textura } = pais!;
    for (let i = 0; i < n; i++) {
      const k = cambio >= 1 ? 1 : avanceDe(i);
      const o = casilla(i);
      const b = o + ANCHO * 4;
      const c = i * CANALES;
      casillas[o] = de[c] + (a[c] - de[c]) * k;
      casillas[o + 1] = de[c + 1] + (a[c + 1] - de[c + 1]) * k;
      casillas[o + 2] = de[c + 2] + (a[c + 2] - de[c + 2]) * k;
      casillas[o + 3] = de[c + 3] + (a[c + 3] - de[c + 3]) * k;
      casillas[b] = brillo[i];
      casillas[b + 1] = de[c + 4] + (a[c + 4] - de[c + 4]) * k;
      casillas[b + 2] = de[c + 5] + (a[c + 5] - de[c + 5]) * k;
      casillas[b + 3] = de[c + 6] + (a[c + 6] - de[c + 6]) * k;
    }
    textura.needsUpdate = true;
    sucio = true;
  };

  /** Lleva lo que se ve a la pintura actual, desde donde vaya cada municipio. */
  const repintar = () => {
    if (!pais || !pintura) return;
    const { n, de, a, demora, sitio } = pais;
    const { colores, niveles, hay, barras, terreno } = pintura;
    for (let i = 0; i < n; i++) {
      const k = cambio >= 1 ? 1 : avanceDe(i);
      const c = i * CANALES;
      for (let j = 0; j < CANALES; j++) de[c + j] += (a[c + j] - de[c + j]) * k;
      a[c] = colores[i * 3];
      a[c + 1] = colores[i * 3 + 1];
      a[c + 2] = colores[i * 3 + 2];
      a[c + 3] = niveles[i] * ALTO_CIFRA * talla;
      a[c + 4] = barras ? barras[i] * ALTO_BARRA * talla : 0;
      a[c + 5] = hay[i];
      a[c + 6] = terreno ? 1 : 0;
    }
    // el cambio corre desde el centro de la vista hacia afuera
    for (let i = 0; i < n; i++) {
      demora[i] = limitar(Math.hypot(sitio[i * 3] - meta.x, sitio[i * 3 + 2] - meta.z) / (15 * talla), 0, 1) * 0.42 + Math.random() * 0.08;
    }
    cambio = quieto() ? 1 : 0;
    escribir();
  };

  const apuntarBrillo = () => {
    if (!pais) return;
    const { n, brilloMeta, regionDe } = pais;
    const pasan = pintura?.pasan;
    const deLaRegion = senalado !== null && (region === null || porRegiones) ? regionDe[senalado] : -1;
    for (let i = 0; i < n; i++) {
      let b = region === null || regionDe[i] === region ? 1 : 0;
      if (b && pasan && !pasan[i]) b = 0.08;
      if (b >= 1 && regionDe[i] === deLaRegion) b = porRegiones ? 1.45 : 1.22;
      brilloMeta[i] = b;
    }
    if (senalado !== null && !porRegiones) brilloMeta[senalado] = 2;
    if (elegido !== null) brilloMeta[elegido] = 2;
    if (quieto()) { pais.brillo.set(brilloMeta); escribir(); }
    aclarando = true;
    sucio = true;
  };
  let aclarando = false;

  // ── Señalar y elegir ────────────────────────────────────────────────────
  const v = new THREE.Vector3();
  const rayo = new THREE.Raycaster();
  const dedo = new THREE.Vector2();
  /** Altura del suelo en el sitio de un municipio, contando la cifra si el mapa la está mostrando. */
  const sueloDe = (i: number) => {
    const t = (pais!.sitio[i * 3 + 1] - comunes.uBase.value) * comunes.uVertical.value;
    const h = pais!.casillas[casilla(i) + 3];
    return THREE.MathUtils.lerp(t, h + t * 0.06, comunes.uCifra.value);
  };
  const barraDe = (i: number) => pais!.casillas[casilla(i) + ANCHO * 4 + 1];
  const enPantalla = (x: number, y: number, z: number) => {
    v.set(x, y, z).project(camara);
    return { x: (v.x * 0.5 + 0.5) * ancho, y: (-v.y * 0.5 + 0.5) * alto, fondo: v.z };
  };

  /** El municipio cuya barra pasa por ahí, si hay barras. */
  const barraTocada = (x: number, y: number, radio: number) => {
    if (!pais || !pintura?.barras) return null;
    let mejor: number | null = null;
    let menor = radio;
    for (let i = 0; i < pais.n; i++) {
      const h = barraDe(i);
      if (h <= 0.0005 || pais.brilloMeta[i] < 0.5) continue;
      const s = sueloDe(i);
      const pie = enPantalla(pais.sitio[i * 3], s, pais.sitio[i * 3 + 2]);
      const punta = enPantalla(pais.sitio[i * 3], s + h, pais.sitio[i * 3 + 2]);
      if (pie.fondo > 1 || pie.y - punta.y < 9) continue;
      const dx = punta.x - pie.x;
      const dy = punta.y - pie.y;
      const t = limitar(((x - pie.x) * dx + (y - pie.y) * dy) / (dx * dx + dy * dy), 0, 1);
      const d = Math.hypot(x - pie.x - t * dx, y - pie.y - t * dy);
      if (d < menor) { menor = d; mejor = i; }
    }
    return mejor;
  };

  /**
   * El municipio del terreno que se ve en ese punto: se avanza por la mirada hasta tocar el suelo. Los puntos
   * van encima de cada municipio, y a los de afuera de la región abierta se los ve al fondo; por eso gana el
   * primero suyo al que la mirada le llegue desde arriba, y si no hay, lo primero que haya tocado.
   */
  const sueloTocado = (x: number, y: number) => {
    if (!pais) return null;
    dedo.set((x / ancho) * 2 - 1, 1 - (y / alto) * 2);
    rayo.setFromCamera(dedo, camara);
    const { origin: o, direction: d } = rayo.ray;
    if (d.y > -0.02) return null;
    const { uBase, uVertical, uCifra } = comunes;
    const capas = fino && fino.uniformes.uNace.value > 0.5 ? [fino.rejilla, pais.capa.rejilla] : [pais.capa.rejilla];
    const techo = Math.max(...capas.map((c) => (c.maximo - uBase.value) * uVertical.value)) * (1 - uCifra.value) + ALTO_CIFRA * talla * 1.3 * uCifra.value + 0.01;
    const piso = Math.min(0, (pais.capa.rejilla.minimo - uBase.value) * uVertical.value) * (1 - uCifra.value);
    const paso = (capas[0].p.paso * 0.45) / Math.max(0.2, Math.hypot(d.x, d.z));
    const fin = (piso - o.y) / d.y;
    // lo que baja la mirada en un paso, más el medio punto que asoma por la orilla
    const roce = capas[0].p.paso * 0.35 - d.y * paso;
    let primero: number | null = null;
    let enterrada = false;
    for (let t = Math.max(0, (techo - o.y) / d.y); t <= fin + paso; t += paso) {
      const px = o.x + d.x * t;
      const pz = o.z + d.z * t;
      const py = o.y + d.y * t;
      let i = -1;
      let h = -Infinity;
      for (const capa of capas) {
        const celda = capa.celda(px, pz);
        if (celda < 0 || capa.de[celda] < 0) continue;
        i = capa.de[celda];
        const terreno = (capa.metros[celda] - uBase.value) * uVertical.value;
        h = THREE.MathUtils.lerp(terreno, pais.casillas[casilla(i) + 3] + terreno * 0.06, uCifra.value);
        break;
      }
      if (py > h + 0.004) { enterrada = false; continue; }
      // con la altura por cifra cada municipio es un bloque, y por los costados no tiene puntos
      const desdeArriba = !enterrada && (uCifra.value < 0.5 || h - py < roce);
      if (desdeArriba && (region === null || pais.regionDe[i] === region)) return i;
      primero ??= i;
      enterrada = true;
    }
    if (primero !== null) return primero;
    // las islas y los bordes se dejan tocar aunque el dedo caiga un poco afuera
    const t = -o.y / d.y;
    const cerca = capas[0].ocupada(o.x + d.x * t, o.z + d.z * t);
    return cerca < 0 ? null : capas[0].de[cerca];
  };
  const tocado = (x: number, y: number, radio: number) => barraTocada(x, y, radio) ?? sueloTocado(x, y);

  const senalar = (i: number | null) => {
    if (i === senalado || !pais) return;
    const antes = senalado;
    senalado = i;
    lienzo.style.cursor = i === null ? '' : 'pointer';
    const { regionDe } = pais;
    if (i === null) trazar(contornoSenalado, null, null);
    else if (region === null || porRegiones || regionDe[i] !== region) {
      if (antes === null || regionDe[antes] !== regionDe[i] || !contornoSenalado.objeto.visible || contornoSenalado.sobre !== null) trazar(contornoSenalado, bordeDeRegion(regionDe[i]), null);
    } else trazar(contornoSenalado, i === elegido ? null : bordeDeMunicipio(i), i);
    apuntarBrillo();
    alSenalar(i);
  };

  // ── Ratón y dedos ───────────────────────────────────────────────────────
  const dedos = new Map<number, { x: number; y: number }>();
  /** Dónde está el ratón sobre el mapa, si no tiene nada apretado. */
  let raton: { x: number; y: number } | null = null;
  let mirado = 0;
  let recorrido = 0;
  let ultimoToque = { x: 0, y: 0, cuando: -Infinity };
  let ultimoGesto = -9;
  let reloj = 0;
  let pellizco = 0;
  const donde = (e: PointerEvent) => {
    const r = lienzo.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const acercarA = (factor: number) => {
    meta.dist = limitar(meta.dist * factor, general.dist * 0.16, general.dist * 1.35);
    vista = 'suelta';
    sucio = true;
  };
  const correr = (dx: number, dy: number) => {
    const k = porPixel(meta);
    const s = Math.sin(pose.az);
    const c = Math.cos(pose.az);
    const fondo = (dy * k) / Math.sin(meta.el);
    meta.x = limitar(meta.x - dx * k * c - fondo * s, caja.x0, caja.x1);
    meta.z = limitar(meta.z + dx * k * s - fondo * c, caja.z0, caja.z1);
    vista = 'suelta';
  };
  const abajo = (e: PointerEvent) => {
    if (e.button > 2) return;
    const p = donde(e);
    // si el mapa o la página se movieron debajo de un ratón quieto, lo señalado ya no es lo que tiene debajo
    if (e.pointerType === 'mouse' && (viaja || !raton || Math.hypot(p.x - raton.x, p.y - raton.y) > 2)) senalar(tocado(p.x, p.y, 7));
    raton = null;
    dedos.set(e.pointerId, p);
    recorrido = 0;
    pellizco = 0;
    ultimoGesto = reloj;
  };
  const mover = (e: PointerEvent) => {
    const p = donde(e);
    // si soltaron el botón encima de un panel, aquí no llegó el aviso
    if (e.pointerType === 'mouse' && !e.buttons) dedos.delete(e.pointerId);
    const antes = dedos.get(e.pointerId);
    if (!antes) {
      if (e.pointerType === 'mouse') { raton = p; mirado = reloj; senalar(tocado(p.x, p.y, 7)); }
      return;
    }
    const dx = p.x - antes.x;
    const dy = p.y - antes.y;
    dedos.set(e.pointerId, p);
    recorrido += Math.hypot(dx, dy);
    if (recorrido < 5) return;
    if (!lienzo.hasPointerCapture(e.pointerId)) lienzo.setPointerCapture(e.pointerId);
    ultimoGesto = reloj;
    if (dedos.size === 2) {
      const [a, b] = [...dedos.values()];
      const separados = Math.hypot(a.x - b.x, a.y - b.y);
      if (pellizco) acercarA(pellizco / separados);
      pellizco = separados;
      correr(dx / 2, dy / 2);
    } else if (e.buttons === 2 || e.shiftKey) {
      correr(dx, dy);
    } else {
      lienzo.style.cursor = 'grabbing';
      meta.az -= dx * 0.005;
      // con el dedo, arriba y abajo es para recorrer la página
      if (e.pointerType === 'mouse') meta.el = limitar(meta.el + dy * 0.004, 0.3, 1.5);
    }
    sucio = true;
  };
  const arriba = (e: PointerEvent) => {
    const estaba = dedos.delete(e.pointerId);
    pellizco = 0;
    lienzo.style.cursor = '';
    const p = donde(e);
    const conRaton = e.pointerType === 'mouse';
    // al soltar el mapa el ratón sigue encima: se vuelve a mirar qué le quedó debajo
    if (conRaton && document.elementFromPoint(e.clientX, e.clientY) === lienzo) { raton = p; sucio = true; }
    if (!estaba || e.type !== 'pointerup' || recorrido >= 5 || e.button !== 0) return;
    // el segundo toque de un doble clic no cuenta: abriría y cerraría el mismo municipio
    const doble = e.timeStamp - ultimoToque.cuando < 500 && Math.hypot(p.x - ultimoToque.x, p.y - ultimoToque.y) < 12;
    ultimoToque = { ...p, cuando: e.timeStamp };
    if (doble) return;
    // con el ratón se abre el que está señalado, que es el que se está leyendo
    alElegir(conRaton && senalado !== null ? senalado : tocado(p.x, p.y, conRaton ? 7 : 18));
  };
  const salir = () => { raton = null; if (!dedos.size) senalar(null); };
  const rueda = (e: WheelEvent) => {
    // la rueda sola recorre la página; con Ctrl, o con dos dedos en el panel táctil, acerca el mapa
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    ultimoGesto = reloj;
    acercarA(Math.exp(limitar(e.deltaY, -60, 60) * 0.008));
  };
  const sinMenu = (e: Event) => e.preventDefault();
  lienzo.addEventListener('pointerdown', abajo);
  lienzo.addEventListener('pointermove', mover);
  lienzo.addEventListener('pointerup', arriba);
  lienzo.addEventListener('pointercancel', arriba);
  lienzo.addEventListener('pointerleave', salir);
  lienzo.addEventListener('wheel', rueda, { passive: false });
  lienzo.addEventListener('contextmenu', sinMenu);

  // ── Rótulos ─────────────────────────────────────────────────────────────
  const anclar = (a: Ancla) => {
    // al cambiar de país, los rótulos del nuevo llegan un cuadro antes que su mapa
    if (('municipio' in a && a.municipio >= pais!.n) || ('region' in a && a.region >= pais!.centros.length)) return { x: 0, y: 0, fondo: 2 };
    if ('municipio' in a) {
      const i = a.municipio;
      const s = sueloDe(i);
      return enPantalla(pais!.sitio[i * 3], s + barraDe(i), pais!.sitio[i * 3 + 2]);
    }
    if ('region' in a) {
      const c = pais!.centros[a.region];
      return enPantalla(c.x, (c.y - comunes.uBase.value) * comunes.uVertical.value, c.z);
    }
    return enPantalla(a.x, CENTRO_ISLAS, a.z);
  };
  /** Lo que mide cada rótulo. Medirlo obliga al navegador a recalcular la página: solo se hace cuando cambia. */
  let tallas = new WeakMap<HTMLElement, { de: string; w: number; h: number }>();
  const tallaDe = (el: HTMLElement) => {
    const de = `${el.className} ${el.textContent}`;
    const ya = tallas.get(el);
    if (ya?.de === de) return ya;
    const nueva = { de, w: el.offsetWidth, h: el.offsetHeight };
    tallas.set(el, nueva);
    return nueva;
  };
  const olvidarTallas = () => { tallas = new WeakMap(); sucio = true; };
  const ponerRotulos = () => {
    const puestos: { x: number; y: number; w: number; h: number }[] = [];
    // se miden todos antes de mover el primero
    for (const { el, ancla, w, h } of Array.from(rotulos(), ([el, ancla]) => ({ el, ancla, ...tallaDe(el) }))) {
      const { x: px, y: py, fondo } = anclar(ancla);
      let x = limitar(px - w / 2, margen.izq + 6, Math.max(margen.izq + 6, ancho - margen.der - w - 6));
      const y = Math.max(py - h - ('municipio' in ancla ? 12 : -h / 2), margen.arr + 6);
      // debajo de un panel no se lee: se corre hacia el lado libre más cercano y, si queda lejos, no sale
      let corrido = 0;
      for (const t of tapas) {
        if (x >= t.x1 || x + w <= t.x0 || y >= t.y1 || y + h <= t.y0) continue;
        const dx = t.x1 - x < x + w - t.x0 ? t.x1 - x : t.x0 - x - w;
        x += dx;
        corrido += Math.abs(dx);
      }
      const fuera = fondo > 1 || corrido > w * 0.7 || px < margen.izq - 20 || px > ancho - margen.der + 20 || py > alto - margen.aba + 14 || py < margen.arr - 30;
      const tapa = puestos.some((p) => x < p.x + p.w + 6 && p.x < x + w + 6 && y < p.y + p.h + 4 && p.y < y + h + 4);
      if (!fuera && !tapa) puestos.push({ x, y, w, h });
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.opacity = fuera || tapa ? '0' : '1';
    }
  };

  // ── Bucle ───────────────────────────────────────────────────────────────
  /** Lo que espera a que se pinte el siguiente cuadro. */
  const despues: (() => void)[] = [];
  let calma = 0;
  /** La cámara va de camino a otro encuadre. */
  let viaja = false;
  const paso = (dt: number): boolean => {
    if (!pais) return false;
    reloj += dt;
    const parado = quieto();
    let sigue = !parado;
    const acercar = (u: { value: number }, a: number, ritmo: number) => {
      if (u.value === a) return;
      const falta = a - u.value;
      u.value = parado || Math.abs(falta) < Math.abs(a) * 1e-3 + 1e-7 ? a : u.value + falta * (1 - Math.exp(-dt * ritmo));
      sigue = true;
    };
    acercar(comunes.uVertical, metaDe.vertical, 3.4);
    acercar(comunes.uBase, metaDe.base, 3.4);
    acercar(comunes.uCifra, cifra, 4.5);
    acercar(comunes.uTalla, talla, 3.4);

    let escribe = false;
    if (cambio < 1) { cambio = parado ? 1 : Math.min(1, cambio + dt / 1.25); escribe = true; }
    if (aclarando) {
      const k = parado ? 1 : 1 - Math.exp(-dt * 11);
      let falta = 0;
      for (let i = 0; i < pais.n; i++) {
        const d = pais.brilloMeta[i] - pais.brillo[i];
        falta = Math.max(falta, Math.abs(d));
        pais.brillo[i] += d * k;
      }
      if (falta < 0.004) { pais.brillo.set(pais.brilloMeta); aclarando = false; }
      escribe = true;
    }
    if (escribe) { escribir(); sigue = true; }

    // las capas llegan y se van
    const capas: Capa[] = [pais.capa, ...seVan];
    if (fino) capas.push(fino);
    for (const capa of capas) {
      const u = capa.uniformes.uNace;
      if (u.value === capa.meta) continue;
      u.value = parado ? capa.meta : limitar(u.value + (Math.sign(capa.meta - u.value) * dt) / capa.dura, 0, 1);
      sigue = true;
    }
    for (let i = seVan.length - 1; i >= 0; i--) {
      if (seVan[i].uniformes.uNace.value === 0) { seVan[i].soltar(); seVan.splice(i, 1); }
    }
    pais.capa.uniformes.uTapa.value.z = fino ? limitar(fino.uniformes.uNace.value * 1.6, 0, 1) : seVan.length ? limitar(seVan[0].uniformes.uNace.value * 1.6, 0, 1) : 0;
    if (fino) fino.lineas.visible = fino.uniformes.uNace.value > 0.75;
    pais.capa.lineas.visible = pais.capa.uniformes.uNace.value > 0.8;

    const k = parado ? 1 : 1 - Math.exp(-dt * (dedos.size ? 14 : 3.2));
    for (const eje of ['az', 'el', 'dist', 'x', 'y', 'z'] as const) {
      const falta = meta[eje] - pose[eje];
      if (Math.abs(falta) > 1e-5) { pose[eje] += falta * k; sigue = true; }
    }
    viaja = Math.max(Math.abs(meta.az - pose.az), Math.abs(meta.el - pose.el), Math.hypot(meta.x - pose.x, meta.z - pose.z, meta.dist - pose.dist) / pose.dist) > 0.01;
    // el vaivén se detiene con el ratón encima, para no quitarle el blanco
    calma += ((parado || raton || dedos.size || reloj - ultimoGesto < 2.5 ? 0 : 1) - calma) * (1 - Math.exp(-dt * 1.5));
    vaiven = parado ? 0 : Math.sin(reloj * 0.17) * VAIVEN * calma;
    comunes.uOla.value = parado ? 99 : caja.z1 + 2 - ((reloj * 2.4) % (caja.z1 - caja.z0 + 12));
    comunes.uRadio.value = THREE.MathUtils.lerp(0.02, 0.07, limitar(pose.dist / 36, 0, 1)) * THREE.MathUtils.lerp(comunes.uTalla.value, 1, 0.25) * (porRegiones ? 1.7 : 1);
    deLimites.uniforms.uFuerza.value = (region === null ? 0.42 : 0.3) * (1 - 0.85 * comunes.uCifra.value);
    deLimites.uniforms.uSobre.value = 0.012 * comunes.uTalla.value;
    for (const { objeto, sobre } of contornos) {
      const c = comunes.uCifra.value;
      objeto.scale.y = comunes.uVertical.value * (1 - c * 0.94);
      objeto.position.y = -comunes.uBase.value * objeto.scale.y + 0.02 * comunes.uTalla.value + (sobre === null ? 0 : c * pais.casillas[casilla(sobre) + 3]);
    }
    return sigue;
  };
  const pintar = () => {
    colocar(camara, { ...pose, az: pose.az + vaiven });
    render.render(escena, camara);
    despues.splice(0).forEach((hacer) => hacer());
    ponerRotulos();
    sucio = false;
    // con el ratón quieto, lo que se mueve debajo es el mapa: al llegar se vuelve a mirar qué señala
    if (raton && !viaja && (quieto() || reloj - mirado > 0.12)) { mirado = reloj; senalar(tocado(raton.x, raton.y, 7)); }
  };

  let visible = false;
  let pedido = 0;
  let antes = 0;
  const seguir = (ahora: number) => {
    pedido = requestAnimationFrame(seguir);
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    if (listo && (paso(dt) || sucio)) pintar();
  };
  const encender = () => {
    cancelAnimationFrame(pedido);
    if (visible && !document.hidden) { antes = performance.now(); pedido = requestAnimationFrame(seguir); }
  };
  const dejarDeVer = vigilarVista(contenedor, (visto) => { visible = visto; encender(); });
  document.addEventListener('visibilitychange', encender);
  // cambiar de tamaño borra el lienzo, y esto corre cuando el cuadro ya se pintó: se pinta otra vez
  const regla = new ResizeObserver(() => { olvidarTallas(); medir(); if (listo && visible) pintar(); });
  regla.observe(contenedor);
  document.fonts?.addEventListener('loadingdone', olvidarTallas);
  lienzo.addEventListener('webglcontextlost', () => { if (vivo && listo) alPerder(true); });
  lienzo.addEventListener('webglcontextrestored', () => { sucio = true; if (vivo && listo) alPerder(false); });

  // ── Encuadres ───────────────────────────────────────────────────────────
  /** Escala y altura base para ver una región sin que sus montañas se la coman ni sus llanos desaparezcan. */
  const encuadrar = () => {
    const { rejilla } = pais!.capa;
    if (region === null) {
      Object.assign(metaDe, { vertical: porMetro, base: 0 });
      talla = 1;
      // los recuadros de las islas también tienen que caber
      medirMuestra(rejilla, () => true, pais!.datos.recuadros.flatMap(esquinasDe));
    } else {
      const { desde, hasta } = pais!.datos.regiones[region];
      const capa = fino?.region === region ? fino.rejilla : rejilla;
      const suyo = (d: number) => d >= desde && d < hasta;
      medirMuestra(capa, suyo);
      let menor = Infinity;
      let mayor = -Infinity;
      capa.de.forEach((d, celda) => {
        if (!suyo(d)) return;
        menor = Math.min(menor, capa.metros[celda]);
        mayor = Math.max(mayor, capa.metros[celda]);
      });
      Object.assign(metaDe, { vertical: Math.min(porMetro * 2.5, (0.15 * caja.ancho) / Math.max(1, mayor - menor)), base: menor });
      talla = limitar(caja.ancho / 18, 0.01, 1);
      medirMuestra(capa, suyo);
    }
    calcularGeneral();
  };

  const cerrarFino = () => {
    if (!fino || !pais) return;
    const { desde, hasta } = pais.datos.regiones[fino.region];
    pais.sitio.set(pais.sitioDelPais.subarray(desde * 3, hasta * 3), desde * 3);
    pais.tocarSitios();
    fino.meta = 0;
    fino.lineas.visible = false;
    if (quieto()) fino.soltar(); else seVan.push(fino);
    fino = null;
  };

  const escenaViva = {
    /** Cambia de país: los puntos del que estaba vuelan a formar el nuevo. */
    pais(datos: Territorio) {
      const viejo = pais;
      porMetro = datos.veces / (datos.km * 1000);
      if (!viejo) comunes.uVertical.value = porMetro;
      const nubes = viejo ? { p: viejo.capa.posicion, n: viejo.capa.rejilla.n, base: comunes.uBase.value, vertical: comunes.uVertical.value } : null;
      senalar(null);
      cerrarFino();
      seVan.splice(0).forEach((c) => c.soltar());
      region = elegido = null;
      contornos.forEach((c) => trazar(c, null, null));
      // el primero sale de una espiral, como una galaxia que se vuelve mapa
      const espiral = (k: number): [number, number, number] => {
        const r = 13 * Math.sqrt(Math.random());
        const t = (k % 3) * 2.094 + r * 0.44 + (Math.random() - 0.5) * 1.1;
        return [r * Math.cos(t), (Math.random() - 0.5) * 1.6 * Math.exp(-r / 5), r * Math.sin(t) * 0.95];
      };
      const capa = crearCapa(datos.puntos, datos.limites, 0, (k, x, z, total) => {
        if (!nubes) return espiral(k);
        const o = Math.floor((k / total) * nubes.n) * 3;
        return [nubes.p[o], (nubes.p[o + 1] - nubes.base) * nubes.vertical, nubes.p[o + 2]];
      }, viejo ? 1.9 : 2.3, viejo ? 1.6 : 0.9, porMetro * 4);
      const n = datos.municipios.codigo.length;
      const casillas = new Float32Array(ANCHO * Math.ceil(n / ANCHO) * 2 * 4);
      const textura = new THREE.DataTexture(casillas, ANCHO, Math.ceil(n / ANCHO) * 2, THREE.RGBAFormat, THREE.FloatType);
      const regionDe = new Int16Array(n);
      datos.regiones.forEach((r, k) => regionDe.fill(k, r.desde, r.hasta));
      const sitio = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const { x, z } = datos.municipios;
        sitio.set([x[i], capa.rejilla.altura(x[i], z[i]), z[i]], i * 3);
      }
      // el centro de cada región: el punto suyo más cercano al promedio, para que el rótulo caiga adentro
      const suma = datos.regiones.map(() => ({ x: 0, z: 0, n: 0 }));
      const { rejilla } = capa;
      rejilla.de.forEach((d, celda) => {
        if (d < 0) return;
        const [x, z] = rejilla.centro(celda);
        const s = suma[regionDe[d]];
        s.x += x; s.z += z; s.n++;
      });
      const centros = suma.map((s) => new THREE.Vector3(s.x / s.n, 0, s.z / s.n));
      const cerca = centros.map(() => Infinity);
      const elegidos = centros.map((c) => c.clone());
      rejilla.de.forEach((d, celda) => {
        if (d < 0) return;
        const r = regionDe[d];
        const [x, z] = rejilla.centro(celda);
        const dist = (x - centros[r].x) ** 2 + (z - centros[r].z) ** 2;
        if (dist < cerca[r]) { cerca[r] = dist; elegidos[r].set(x, rejilla.metros[celda], z); }
      });
      const barras = crearBarras(sitio, n);
      if (viejo) {
        // se desecha cuando la nueva ya se pintó: así heredan el sombreador y no hay que compilarlo otra vez
        escena.remove(viejo.capa.puntos, viejo.capa.lineas);
        despues.push(viejo.capa.soltar);
        viejo.soltarBarras();
      }
      viejo?.textura.dispose();
      pais = {
        datos, capa, n, textura, casillas, regionDe, sitio, sitioDelPais: sitio.slice(), centros: elegidos,
        de: new Float32Array(n * CANALES), a: new Float32Array(n * CANALES), demora: new Float32Array(n),
        brillo: new Float32Array(n).fill(1), brilloMeta: new Float32Array(n).fill(1),
        soltarBarras: barras.soltar, tocarSitios: barras.tocar,
      };
      // empieza con el color del terreno: el indicador llega después, como una onda
      for (let i = 0; i < n; i++) { pais.a[i * CANALES + 5] = 1; pais.a[i * CANALES + 6] = 1; }
      cambio = 1;
      escribir();
      comunes.uDatos.value = textura;
      pintura = null;
      recuadros.forEach((r) => { escena.remove(r); r.geometry.dispose(); });
      recuadros = datos.recuadros.map((r) => new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(esquinasDe(r)), deLimites));
      if (recuadros.length) escena.add(...recuadros);
      encuadrar();
      mirar('todo', general.az);
      medir();
      if (!viejo) {
        void preparar(render, escena, camara, () => vivo).then((bien) => {
          if (!bien) return;
          listo = true;
          sucio = true;
          alListo();
        });
      }
    },

    /** Abre una región, o vuelve al país con null. `detalle` trae sus puntos finos cuando llegan. */
    region(r: number | null, detalle: Detalle | null) {
      if (!pais) return;
      const cambia = r !== region;
      if (cambia) {
        senalar(null);
        cerrarFino();
        region = r;
        elegido = null;
        trazar(contorno, null, null);
        trazar(contornoRegion, r === null ? null : bordeDeRegion(r), null);
      }
      if (r !== null && detalle && !fino) {
        const { desde, hasta } = pais.datos.regiones[r];
        const gruesa = pais.capa.rejilla;
        // cada punto fino sale del grueso que le queda más cerca: parece que se multiplicaran
        const nace = (_: number, x: number, z: number): [number, number, number] => {
          const c = gruesa.ocupada(x, z);
          const [ox, oz] = c < 0 ? [x, z] : gruesa.centro(c);
          return [ox, ((c < 0 ? gruesa.minimo : gruesa.metros[c]) - comunes.uBase.value) * comunes.uVertical.value, oz];
        };
        const capa = crearCapa(detalle.puntos, detalle.limites, desde, nace, 1.1, 0.05 * talla * 18, 1);
        fino = Object.assign(capa, { region: r, datos: detalle });
        pais.capa.uniformes.uTapa.value.set(desde, hasta, 0);
        for (let i = desde; i < hasta; i++) pais.sitio[i * 3 + 1] = fino.rejilla.altura(pais.sitio[i * 3], pais.sitio[i * 3 + 2]);
        pais.tocarSitios();
        // con los puntos finos se sabe mejor hasta dónde llega: se afina el encuadre y la luz
        encuadrar();
        const { luz } = fino.rejilla.puntos(metaDe.vertical * 1.6);
        const atributo = fino.puntos.geometry.getAttribute('aLuz') as THREE.BufferAttribute;
        atributo.set(luz);
        atributo.needsUpdate = true;
        trazar(contornoRegion, trazos(detalle.limites, fino.rejilla, (_, b) => b < 0), null);
      } else if (cambia) encuadrar();
      if (cambia) {
        mirar('todo', r === null ? general.az : meta.az);
        repintar();
      } else acomodar();
      apuntarBrillo();
    },

    /** Marca un municipio de la región abierta; con null vuelve a verse entera. */
    elegir(i: number | null) {
      if (!pais) return;
      const cambia = i !== elegido;
      elegido = i;
      trazar(contorno, i === null ? null : bordeDeMunicipio(i), i);
      if (i === senalado) trazar(contornoSenalado, null, null);
      if (cambia) mirar(i === null ? 'todo' : 'elegido');
      apuntarBrillo();
    },

    mostrar(p: Pintura) {
      const primera = !pintura;
      pintura = p;
      // La leyenda y los controles no miden lo mismo con todos los indicadores. Quien está viendo un municipio
      // los compara mejor si el mapa no se mueve.
      if (JSON.stringify(tapados()) !== JSON.stringify(tapas)) medir(!primera && vista === 'elegido');
      comunes.uColor.value.set(p.colorBarras);
      repintar();
      apuntarBrillo();
    },
    /** Con 1 la altura es la cifra de cada municipio; con 0, la del terreno. */
    cifra(si: boolean) {
      if (cifra === Number(si)) return;
      cifra = Number(si);
      sucio = true;
      if (!pais) return;
      // cambia hasta dónde llega el mapa
      encuadrar();
      acomodar();
    },
    /** Al señalar se enciende la región entera en vez del municipio. */
    porRegiones(si: boolean) { porRegiones = si; apuntarBrillo(); },
    verTodo() { mirar('todo', general.az); },
    acercar(factor: number) { acercarA(factor); },
    margen(m: Margen) {
      if (m.izq === margen.izq && m.der === margen.der && m.arr === margen.arr && m.aba === margen.aba) return;
      margen = m;
      medir();
    },
    repintar() { sucio = true; },
    destruir() {
      vivo = false;
      cancelAnimationFrame(pedido);
      dejarDeVer();
      document.removeEventListener('visibilitychange', encender);
      document.fonts?.removeEventListener('loadingdone', olvidarTallas);
      regla.disconnect();
      contornos.forEach(({ objeto }) => objeto.geometry.dispose());
      fino?.soltar();
      seVan.forEach((c) => c.soltar());
      despues.forEach((hacer) => hacer());
      pais?.capa.soltar();
      pais?.soltarBarras();
      pais?.textura.dispose();
      recuadros.forEach((r) => r.geometry.dispose());
      cosas.forEach((c) => c.dispose());
      render.dispose();
      render.forceContextLoss();
      lienzo.remove();
    },
  };

  // Para las pruebas del navegador: dónde está cada municipio en la pantalla y avanzar sin esperar
  Object.assign(lienzo, {
    prueba: {
      donde: (codigo: string) => {
        const i = pais!.datos.municipios.codigo.indexOf(codigo);
        colocar(camara, { ...pose, az: pose.az + vaiven });
        const p = enPantalla(pais!.sitio[i * 3], sueloDe(i) + barraDe(i) * 0.5, pais!.sitio[i * 3 + 2]);
        const r = lienzo.getBoundingClientRect();
        return { x: p.x + r.left, y: p.y + r.top, i, brillo: pais!.brillo[i], barra: barraDe(i), casilla: Array.from(pais!.casillas.subarray(casilla(i), casilla(i) + 4)) };
      },
      tocado: (x: number, y: number) => { const r = lienzo.getBoundingClientRect(); return tocado(x - r.left, y - r.top, 7); },
      adelantar: (segundos: number) => { for (let t = 0; t < segundos; t += 0.04) paso(0.04); if (listo) pintar(); },
      estado: () => ({ listo, region, elegido, senalado, fino: fino?.region ?? null, puntosFinos: fino?.rejilla.n ?? 0, seVan: seVan.length, cifra: comunes.uCifra.value, pose: { ...pose }, meta: { ...meta }, general: { ...general }, talla, ancho, alto, margen, memoria: { ...render.info.memory }, programas: render.info.programs?.length }),
    },
  });

  return escenaViva;
}
