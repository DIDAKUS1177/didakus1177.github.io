// Lo que comparten todas las escenas 3D: cómo arrancan sin congelar la página,
// cómo se miden los rótulos sin costo y cuándo están a la vista.
//
// Compilar un sombreador puede tardar medio segundo y three espera a que termine
// en el momento de pintar: con veinte, la página se traba varios segundos. Aquí
// se mandan a compilar todos juntos, en segundo plano, y la escena se pinta
// cuando ya están listos.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Un renderizador, o null si el equipo no tiene WebGL. */
export function crearRender(opciones: THREE.WebGLRendererParameters) {
  try {
    const render = new THREE.WebGLRenderer(opciones);
    // preguntar por errores obliga a esperar a la tarjeta gráfica: solo al desarrollar
    render.debug.checkShaderErrors = import.meta.env.DEV;
    // esto también se le pregunta a la tarjeta: mejor aquí, que todavía está desocupada
    render.capabilities.getMaxAnisotropy();
    // un lienzo al que el equipo le quita el 3D se pinta de blanco: mejor que no se vea
    const lienzo = render.domElement;
    lienzo.addEventListener('webglcontextlost', () => { lienzo.style.visibility = 'hidden'; });
    lienzo.addEventListener('webglcontextrestored', () => { lienzo.style.visibility = ''; });
    return render;
  } catch {
    return null;
  }
}

const LIMITE = 15000; // ms; pasado ese tiempo se pinta igual, aunque toque esperar

/** Espera a que estén listos los sombreadores de esos materiales. Da false si la escena se cerró antes. */
export function compilados(render: THREE.WebGLRenderer, materiales: Iterable<THREE.Material>, vivo: () => boolean) {
  const faltan = new Set(materiales);
  const listo = (m: THREE.Material) => {
    // sin programas: el material ya se desechó, no hay nada que esperar
    const { programs } = render.properties.get(m) as { programs?: Map<string, { isReady: () => boolean }> };
    return !programs || [...programs.values()].every((p) => p.isReady());
  };
  const inicio = performance.now();
  return new Promise<boolean>((resolver) => {
    const mirar = () => {
      if (!vivo()) { resolver(false); return; }
      faltan.forEach((m) => { if (listo(m)) faltan.delete(m); });
      if (faltan.size && performance.now() - inicio < LIMITE) window.setTimeout(mirar, 16);
      else resolver(true);
    };
    mirar();
  });
}

export type Entorno = {
  /** Mapa vacío, igual por fuera al definitivo: sirve para compilar la escena. */
  provisional: THREE.Texture;
  /** Los que hacen falta para pintar el mapa; hay que esperar a que compilen. */
  materiales: Set<THREE.Material>;
  /** Pinta el mapa de verdad (cuando los sombreadores ya están) y lo devuelve. */
  armar: () => THREE.Texture;
  dispose: () => void;
};

/**
 * Un cuarto con luces, para que los metales tengan qué reflejar. three lo pinta en
 * las seis caras de un cubo y luego lo desenfoca; la primera pasada se hace en seco:
 * en vez de pintar, solo pide compilar lo que va a necesitar.
 */
export function prepararEntorno(render: THREE.WebGLRenderer): Entorno {
  const generador = new THREE.PMREMGenerator(render);
  const cuarto = new RoomEnvironment();
  const materiales = new Set<THREE.Material>();
  const pintar = render.render;
  let mapa: { texture: THREE.Texture; dispose: () => void };
  render.render = (escena, camara) => { render.compile(escena, camara).forEach((m) => materiales.add(m)); };
  try {
    mapa = generador.fromScene(cuarto, 0.04);
  } finally {
    render.render = pintar;
  }
  let armado = false;
  const recoger = () => {
    if (armado) return;
    armado = true;
    generador.dispose();
    cuarto.dispose();
  };
  return {
    provisional: mapa.texture,
    materiales,
    armar: () => {
      const vacio = mapa;
      mapa = generador.fromScene(cuarto, 0.04);
      vacio.dispose();
      recoger();
      return mapa.texture;
    },
    dispose: () => { recoger(); mapa.dispose(); },
  };
}

/** Compila la escena y, cuando todo está listo, arma su entorno. Da false si se cerró antes. */
export async function preparar(
  render: THREE.WebGLRenderer, escena: THREE.Scene, camara: THREE.Camera, vivo: () => boolean, entorno?: Entorno,
) {
  if (entorno) escena.environment = entorno.provisional;
  const materiales = render.compile(escena, camara);
  if (!(await compilados(render, [...materiales, ...(entorno?.materiales ?? [])], vivo))) return false;
  if (entorno) escena.environment = entorno.armar();
  return true;
}

/**
 * Tamaño de los rótulos. Preguntarlo en cada cuadro obliga al navegador a recalcular
 * la página entera; aquí se mide una vez y se corrige solo cuando de verdad cambia.
 */
export function crearMedidor() {
  const tamanos = new WeakMap<Element, { w: number; h: number }>();
  const medir = (el: HTMLElement) => {
    const t = { w: el.offsetWidth, h: el.offsetHeight };
    tamanos.set(el, t);
    return t;
  };
  const ojo = new ResizeObserver((cambios) => {
    let otro = false;
    cambios.forEach(({ target }) => {
      const antes = tamanos.get(target);
      const { w, h } = medir(target as HTMLElement);
      if (antes?.w !== w || antes?.h !== h) otro = true;
    });
    if (otro) medidor.alCambiar();
  });
  const medidor = {
    /** La escena pone aquí cómo volver a pintarse: en pausa nadie más lo haría. */
    alCambiar: () => {},
    de: (el: HTMLElement) => {
      const t = tamanos.get(el);
      if (t) return t;
      ojo.observe(el);
      return medir(el);
    },
    olvidar: (el: HTMLElement) => { ojo.unobserve(el); tamanos.delete(el); },
    dispose: () => ojo.disconnect(),
  };
  return medidor;
}

/**
 * Si el equipo no alcanza a dibujar, baja la nitidez de a poco. Primero prueba si eso sirve, de ida y vuelta: la baja, la
 * devuelve y mira si otra vez va más lento. No sirve cuando lo que falta es procesador, ni en los celulares que no pasan de
 * 30 cuadros por segundo para cuidar la batería: ahí solo se vería borroso. `cuadro` se llama cada vez que se pinta, con
 * los segundos que pasaron desde la vez anterior.
 */
export function crearNitidez(
  densidad: number, { piso, lento, cuadros }: { piso: number; lento: number; cuadros: number }, poner: (densidad: number) => void,
) {
  const deFabrica = lento;
  let medidos = 0, suma = 0, sirve = false, descansa = 0, reposo = 6;
  /** Lo que tardaba un cuadro antes de probar, con qué nitidez, y lo que tardó con menos. */
  let prueba: { antes: number; densidad: number; baja?: number } | null = null;
  const cambiar = (d: number) => { densidad = d; poner(d); };
  return {
    cuadro: (paso: number) => {
      if (paso > 0.2) return;                        // la página estuvo quieta
      suma += paso;
      if (++medidos < cuadros) return;
      const media = suma / medidos;
      medidos = suma = 0;
      if (prueba) {
        const { antes, densidad: previa, baja } = prueba;
        if (!baja) {
          cambiar(previa);
          if (media < 0.85 * antes) { prueba.baja = media; return; }
          // con menos píxeles sigue en 30 por segundo: el tope es del equipo, y desde ahí lento es ir más despacio que eso
          if (media > 0.031 && media < 0.0355) lento = 0.0355;
        }
        prueba = null;
        sirve = !!baja && baja < 0.85 * media;
        if (sirve) cambiar(Math.max(piso, previa * 0.82));
        else descansa = reposo *= 4;                 // lo que falta es procesador: se vuelve a probar cada vez más tarde
      } else if (descansa > 0) descansa--;
      else if (media > lento && densidad > piso) {
        if (!sirve) prueba = { antes: media, densidad };
        cambiar(Math.max(piso, densidad * (sirve ? 0.82 : 0.6)));
      }
    },
    /**
     * Cuando el movimiento se detiene: olvida lo medido y, si estaba probando, devuelve la nitidez. Con `otraCosa`, porque
     * lo que se dibuja ya no pesa lo mismo, vuelve a probar sin esperar. Dice si cambió la nitidez: eso borra el lienzo.
     */
    deCero: (otraCosa = false) => {
      if (otraCosa) { descansa = 0; reposo = 6; lento = deFabrica; }
      medidos = suma = 0;
      const previa = prueba?.densidad ?? densidad;
      prueba = null;
      if (previa === densidad) return false;
      cambiar(previa);
      return true;
    },
  };
}

/** Avisa cuando el elemento entra o sale de la vista, siempre con el dato más reciente. */
export function vigilarVista(el: Element, avisar: (visto: boolean) => void, opciones?: IntersectionObserverInit) {
  const ojo = new IntersectionObserver((datos) => avisar(datos[datos.length - 1].isIntersecting), opciones);
  ojo.observe(el);
  return () => ojo.disconnect();
}

/**
 * Lo que mueve la cámara sin que nadie la arrastre: el ratón (x, y) y el lugar que
 * ocupa la escena en la ventana (s). Todo va de −1 a 1 y llega suavizado. Medir la
 * página cuesta, así que solo se hace al pintar y si algo cambió.
 */
export function crearMirada(contenedor: HTMLElement) {
  const va = { x: 0, y: 0, s: 0 };
  const meta = { x: 0, y: 0, s: 0 };
  let raton: { x: number; y: number } | null = null;
  let sucio = true;
  let visto = 0;
  const alMover = (ev: PointerEvent) => {
    if (ev.pointerType !== 'mouse') return;
    raton = { x: ev.clientX, y: ev.clientY };
    sucio = true;
  };
  const alCorrer = () => { sucio = true; };
  window.addEventListener('pointermove', alMover, { passive: true });
  window.addEventListener('scroll', alCorrer, { passive: true });
  window.addEventListener('resize', alCorrer, { passive: true });
  const entre = (v: number) => Math.max(-1, Math.min(1, v));
  const medir = () => {
    sucio = false;
    const caja = contenedor.getBoundingClientRect();
    const altoVentana = window.innerHeight || 1;
    const medio = caja.top + caja.height / 2;
    visto = Math.max(0, Math.min(caja.bottom, altoVentana) - Math.max(caja.top, 0)) / Math.min(caja.height || 1, altoVentana);
    meta.s = entre((medio - altoVentana / 2) / ((altoVentana + caja.height) / 2));
    if (raton) {
      meta.x = entre((raton.x - caja.left - caja.width / 2) / (window.innerWidth / 2));
      meta.y = entre((raton.y - medio) / (altoVentana / 2));
    }
  };
  return {
    va,
    /** Parte de la escena que está a la vista, de 0 a 1. */
    visto: () => { if (sucio) medir(); return visto; },
    /** `firme`: alguien está arrastrando algo de la escena y la cámara no debe moverse. */
    avanzar: (dt: number, firme = false) => {
      if (sucio) medir();
      if (firme) return;
      const k = 1 - Math.exp(-dt * 4.5);
      va.x += (meta.x - va.x) * k;
      va.y += (meta.y - va.y) * k;
      va.s += (meta.s - va.s) * k;
    },
    dispose: () => {
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('scroll', alCorrer);
      window.removeEventListener('resize', alCorrer);
    },
  };
}
