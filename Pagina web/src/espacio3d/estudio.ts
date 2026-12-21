// Un solo renderizador para las cosas pequeñas en 3D de la página (luna, planeta
// del fondo, los de las tarjetas y la nave): dibuja cada una por turnos y copia
// el resultado a su propio lienzo, así no hay un contexto WebGL por cada una.
import * as THREE from 'three';
import { compilados, crearMedidor, crearRender, preparar, prepararEntorno } from './comun';
import { crearCuerpo, mapaTierra, type Cuerpo, type CuerpoId } from './cuerpos';
import { distancia, enFila } from './fila';
import { crearNave } from './nave';

const LADO = 512;
const PASO = 1000 / 30;      // los planetas pequeños van a 30 cuadros por segundo

let gl: THREE.WebGLRenderer | null = null;
let sinWebGL = false;

function renderizador() {
  if (gl || sinWebGL) return gl;
  gl = crearRender({ antialias: true, alpha: true });
  sinWebGL = !gl;
  gl?.setPixelRatio(1);
  gl?.setSize(LADO, LADO, false);
  return gl;
}

// Lo que debe verse alrededor de cada cuerpo (radio 1): mitad de ancho y de alto
const ENCUADRE: Partial<Record<CuerpoId, { ancho: number; alto: number; elev: number }>> = {
  sol: { ancho: 1.55, alto: 1.55, elev: 0 },
  saturno: { ancho: 2.25, alto: 1.14, elev: 0.3 },
};
const NORMAL = { ancho: 1.14, alto: 1.14, elev: 0.14 };

type Retrato = {
  lienzo: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  escena: THREE.Scene;
  camara: THREE.PerspectiveCamera;
  cuerpo: Cuerpo;
  id: CuerpoId;
  compilado: boolean;
  visible: boolean;
  sucio: boolean;
  alListo?: () => void;
};

const retratos = new Map<Element, Retrato>();
const pausado = () => document.documentElement.dataset.movimiento === 'off';
const luz = new THREE.Vector3(-60, 34, 55);
const medidor = crearMedidor();

let raf = 0;
let anterior = 0;
let vuelta = 0;
let tiempo = 8;              // arranca avanzado para que las nubes no empiecen alineadas

function pedir() {
  if (!raf && retratos.size) raf = requestAnimationFrame(cuadro);
}

function cuadro(ms: number) {
  raf = 0;
  if (anterior && ms - anterior < PASO - 4) { pedir(); return; }
  const dt = anterior ? Math.min(0.1, (ms - anterior) / 1000) : 0;
  anterior = ms;
  const quieto = pausado();
  if (!quieto) tiempo += dt;
  let seguir = false;
  vuelta++;
  retratos.forEach((r) => {
    if (!r.visible || !r.compilado || (quieto && !r.sucio)) return;
    if (!quieto) seguir = true;
    // Los grandes del fondo giran muy despacio: con la mitad de cuadros basta
    if (!r.sucio && vuelta % 2 && medidor.de(r.lienzo).w > 115) return;
    dibujar(r);
  });
  if (seguir) pedir();
  else anterior = 0;
}

// Dibuja la escena en el renderizador compartido y la copia al lienzo pedido
function copiar(lienzo: HTMLCanvasElement, ctx: CanvasRenderingContext2D, escena: THREE.Scene, camara: THREE.Camera, w: number, h: number) {
  const render = renderizador();
  if (!render) return;
  if (lienzo.width !== w || lienzo.height !== h) {
    lienzo.width = w;
    lienzo.height = h;
  }
  render.setViewport(0, 0, w, h);
  render.setScissor(0, 0, w, h);
  render.setScissorTest(true);
  render.render(escena, camara);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(render.domElement, 0, LADO - h, w, h, 0, 0, w, h);
}

const medidas = (lienzo: HTMLCanvasElement) => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { w, h } = medidor.de(lienzo);
  return [Math.min(LADO, Math.round(w * dpr)), Math.min(LADO, Math.round(h * dpr))];
};

function dibujar(r: Retrato) {
  if (!renderizador()) return;
  const [w, h] = medidas(r.lienzo);
  if (!w || !h) return;
  const e = ENCUADRE[r.id] ?? NORMAL;
  const aspecto = w / h;
  const t = Math.tan(THREE.MathUtils.degToRad(r.camara.fov / 2));
  const dist = Math.max(e.alto / t, e.ancho / (t * aspecto));
  r.camara.aspect = aspecto;
  r.camara.position.set(0, dist * Math.sin(e.elev), dist * Math.cos(e.elev));
  r.camara.lookAt(0, 0, 0);
  r.camara.updateProjectionMatrix();
  r.cuerpo.animar(tiempo);
  // La Tierra y Júpiter se mecen para que siempre se vea América y la mancha roja
  r.cuerpo.mirar?.(Math.sin(tiempo * 0.35) * 0.65, 1);
  copiar(r.lienzo, r.ctx, r.escena, r.camara, w, h);
  r.sucio = false;
  if (r.alListo) {
    r.alListo();
    r.alListo = undefined;
  }
}

const ensuciar = () => {
  retratos.forEach((r) => { r.sucio = true; });
  pedir();
};

let vista: IntersectionObserver | null = null;
let tamano: ResizeObserver | null = null;

function vigilar() {
  if (vista) return;
  vista = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => {
      const r = retratos.get(e.target);
      if (r) { r.visible = e.isIntersecting; r.sucio = true; }
    });
    pedir();
  }, { rootMargin: '80px' });
  tamano = new ResizeObserver(ensuciar);
  new MutationObserver(() => { anterior = 0; ensuciar(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });
}

// Los que llegan juntos (los de las tarjetas) se compilan en un solo turno de la fila
let encolados = false;
function compilarNuevos() {
  if (encolados) return;
  encolados = true;
  const nuevos = () => [...retratos.values()].filter((r) => !r.compilado);
  void enFila(() => Math.min(...nuevos().map((r) => distancia(r.lienzo))), async () => {
    encolados = false;
    const lote = nuevos();
    const render = lote.length ? renderizador() : null;
    if (!render) return;
    await compilados(render, lote.flatMap((r) => [...render.compile(r.escena, r.camara)]), () => true);
    lote.forEach((r) => { r.compilado = true; });
    pedir();
  });
}

/** Dibuja un cuerpo 3D animado en `lienzo` (sin WebGL no hace nada). Devuelve cómo quitarlo. */
export function retratar(lienzo: HTMLCanvasElement, id: CuerpoId, alListo: () => void): (() => void) | null {
  const ctx = lienzo.getContext('2d');
  if (!ctx) return null;
  vigilar();
  const escena = new THREE.Scene();
  const cuerpo = crearCuerpo(id, { radio: 1, luz, segmentos: 64, haloAditivo: false });
  escena.add(cuerpo.grupo);
  const retrato: Retrato = {
    lienzo, ctx, escena, cuerpo, id,
    camara: new THREE.PerspectiveCamera(20, 1, 0.1, 100),
    compilado: false, visible: false, sucio: true, alListo,
  };
  retratos.set(lienzo, retrato);
  compilarNuevos();
  vista!.observe(lienzo);
  tamano!.observe(lienzo);
  if (id === 'tierra') mapaTierra(ensuciar);
  return () => {
    vista?.unobserve(lienzo);
    tamano?.unobserve(lienzo);
    medidor.olvidar(lienzo);
    retratos.delete(lienzo);
    cuerpo.destruir();
  };
}

// --- La nave ------------------------------------------------------------------
/** Dónde está la nave (px), hacia dónde mira (grados) y cuándo empezó su pirueta. */
export type Mando = () => { x: number; y: number; ang: number; acrobacia: number };
/** `mover` avisa que la nave cambió de sitio o de rumbo: en pausa es lo único que la despierta. */
export type Piloto = { mover: () => void; quitar: () => void; lista: Promise<void> };

const INCLINA = 0.62; // se ve un poco desde arriba para que tenga volumen
const MEDIO = 2.15;   // lo que se ve a cada lado, en unidades de la nave

export function pilotar(lienzo: HTMLCanvasElement, leer: Mando, alListo: () => void): Piloto | null {
  const render = renderizador();
  const ctx = lienzo.getContext('2d');
  if (!render || !ctx) return null;
  const escena = new THREE.Scene();
  const entorno = prepararEntorno(render);
  escena.environmentIntensity = 0.55;
  const delante = new THREE.DirectionalLight(0xfff2dd, 2.2);
  delante.position.set(-2, 3, 4);
  const atras = new THREE.DirectionalLight(0x3fd9d2, 1.7);
  atras.position.set(3, -2, -1);
  escena.add(delante, atras, new THREE.HemisphereLight(0xb7c8ff, 0x1b1420, 0.7));

  const nave = crearNave();
  const inclinada = new THREE.Group();
  inclinada.rotation.x = -INCLINA;
  const rumbo = new THREE.Group();
  const alabeo = new THREE.Group();
  alabeo.add(nave.grupo);
  rumbo.add(alabeo);
  inclinada.add(rumbo);
  escena.add(inclinada);
  const camara = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  camara.position.set(0, 0, MEDIO / Math.tan(THREE.MathUtils.degToRad(11)));

  let cuadroNave = 0;
  let viva = true;
  let compilada = false;
  let antes = 0;
  let reloj = 0;
  let previo = leer();
  let rumboPrevio = -THREE.MathUtils.degToRad(previo.ang);
  let rollo = 0;
  let empuje = 0;
  let firma = '';
  let avisar: (() => void) | null = alListo;

  const mover = () => { if (!cuadroNave && compilada) cuadroNave = requestAnimationFrame(paso); };
  const paso = (ms: number) => {
    cuadroNave = 0;
    const s = leer();
    const ahora = performance.now();
    const pirueta = s.acrobacia > 0 && ahora - s.acrobacia < 900;
    const quieto = pausado();
    if (!quieto || pirueta) mover();         // en pausa duerme hasta que algo la mueva
    const h = -THREE.MathUtils.degToRad(s.ang);
    const moviendo = pirueta || Math.hypot(s.x - previo.x, s.y - previo.y) > 0.3 || Math.abs(h - rumboPrevio) > 0.002;
    if (!moviendo && !avisar && ms - antes < 32) return; // quieta: 30 cuadros bastan para la llama
    const dt = antes ? Math.min(0.1, (ms - antes) / 1000) : 0.016;
    const giro = Math.atan2(Math.sin(h - rumboPrevio), Math.cos(h - rumboPrevio));
    const velocidad = Math.hypot(s.x - previo.x, s.y - previo.y) / dt;
    antes = ms;
    previo = s;
    rumboPrevio = h;

    const [w, alto] = medidas(lienzo);
    if (!w || !alto) return;
    if (quieto) {
      // en pausa solo se vuelve a dibujar si cambió algo
      const nueva = `${w}|${s.ang.toFixed(1)}`;
      if (nueva === firma && !pirueta) return;
      firma = nueva;
    } else {
      reloj += dt;
      firma = '';
    }
    // Se ladea hacia el lado del giro y se mece apenas
    const meta = quieto ? 0.25 : THREE.MathUtils.clamp(-(giro / dt) * 0.22, -1.1, 1.1) + 0.22 + 0.1 * Math.sin(reloj * 1.3);
    rollo += (meta - rollo) * Math.min(1, dt * 6);
    empuje += (Math.min(1, velocidad / 500) - empuje) * Math.min(1, dt * 4);
    const p = pirueta ? (ahora - s.acrobacia) / 900 : 0;
    alabeo.rotation.x = rollo + (pirueta ? Math.PI * 2 * (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2) : 0);
    // Rumbo corregido para que en pantalla apunte justo hacia donde va
    rumbo.rotation.z = Math.atan2(Math.sin(h) / Math.cos(INCLINA), Math.cos(h));
    nave.animar(reloj, quieto ? 0 : empuje);
    copiar(lienzo, ctx, escena, camara, w, alto);
    if (avisar) {
      avisar();
      avisar = null;
    }
  };
  const pausa = new MutationObserver(() => { antes = 0; mover(); });
  pausa.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });
  const lista = preparar(render, escena, camara, () => viva, entorno).then((ok) => { compilada = ok; mover(); });

  return {
    mover,
    lista,
    quitar: () => {
      viva = false;
      compilada = false;
      cancelAnimationFrame(cuadroNave);
      pausa.disconnect();
      medidor.olvidar(lienzo);
      nave.destruir();
      entorno.dispose();
    },
  };
}
