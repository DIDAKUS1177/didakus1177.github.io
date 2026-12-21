// Lo común de las escenas 3D de las tarjetas (alto horno, estufa y medición de
// espesores): renderizador, luces, piezas, rótulos, giro con el dedo y un bucle
// que solo corre cuando la escena se ve.
import * as THREE from 'three';
import { crearMedidor, crearRender, preparar, prepararEntorno, vigilarVista } from './comun';

export type Montaje<P extends string> = {
  contenedor: HTMLElement;
  etiqueta: (parte: P) => HTMLElement | null;
  linea: (parte: P) => SVGLineElement | null;
  pausado: () => boolean;
};

/** `lista` se cumple con el primer cuadro pintado; da false si se cerró antes. */
export type Escena3D = { destruir: () => void; lista: Promise<boolean> };

export type Rotulo<P extends string> = {
  parte: P;
  punto: () => THREE.Vector3;   // lo que señala
  dx: number;                    // hacia dónde se corre el texto (px)
  dy: number;
  opacidad?: () => number;
};

type Encuadre = {
  objetivo: THREE.Vector3;
  medioAlto: number;
  medioAncho: (aspecto: number) => number;
  azimut: number;
  elevacion: number;
  vaiven: number;                // cuánto se mece sola
  limite: number;                // cuánto deja girar con el dedo
};

/** Si la escena trae su propio arrastre (la sonda), la cámara no gira. */
type Arrastre = {
  empezar: (x: number, y: number) => void;
  mover: (x: number, y: number) => void;
  soltar: () => void;
  /** Un toque del dedo, sin deslizar. */
  tocar: (x: number, y: number) => void;
};

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function crearTaller(contenedor: HTMLElement) {
  const renderer = crearRender({ antialias: true, alpha: true });
  if (!renderer) return null;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tactil ? 1.5 : 1.75));
  const lienzo = renderer.domElement;
  lienzo.className = 'absolute inset-0 w-full h-full cursor-grab';
  lienzo.style.touchAction = 'pan-y';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(lienzo);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  const desechar: { dispose: () => void }[] = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { desechar.push(x); return x; };

  const entorno = guardar(prepararEntorno(renderer));
  const medidor = guardar(crearMedidor());
  escena.environmentIntensity = 0.4;

  const clave = new THREE.DirectionalLight(0xfff0dc, 2.1);
  clave.position.set(-7, 15, 11);
  const contra = new THREE.DirectionalLight(0x7aa4ff, 1.2);
  contra.position.set(11, 7, -9);
  escena.add(clave, contra, new THREE.HemisphereLight(0xaab8ff, 0x2b1a10, 0.8));

  const std = (color: number, p: THREE.MeshStandardMaterialParameters = {}) =>
    guardar(new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.35, ...p }));
  const poner = (geo: THREE.BufferGeometry, mat: THREE.Material, padre: THREE.Object3D = escena, pos?: THREE.Vector3) => {
    const m = new THREE.Mesh(guardar(geo), mat);
    if (pos) m.position.copy(pos);
    padre.add(m);
    return m;
  };
  // Barra o tubo recto entre dos puntos
  const barra = (a: THREE.Vector3, b: THREE.Vector3, radio: number, mat: THREE.Material, padre: THREE.Object3D = escena) => {
    const d = b.clone().sub(a);
    const m = poner(new THREE.CylinderGeometry(radio, radio, d.length(), 10), mat, padre, a.clone().addScaledVector(d, 0.5));
    m.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
    return m;
  };
  const tubo = (puntos: THREE.Vector3[], radio: number, mat: THREE.Material, padre: THREE.Object3D = escena) => {
    const curva = new THREE.CatmullRomCurve3(puntos, false, 'catmullrom', 0.12);
    poner(new THREE.TubeGeometry(curva, 90, radio, 14), mat, padre);
    return curva;
  };
  const foco = (color: number, fuerza: number, alcance: number, p: THREE.Vector3, padre: THREE.Object3D = escena) => {
    const l = new THREE.PointLight(color, fuerza, alcance, 1.6);
    l.position.copy(p);
    padre.add(l);
    return l;
  };

  // Textura redonda y difusa para los resplandores
  const degradado = (paradas: [number, string][], lado: number, interior: number) => {
    const c = document.createElement('canvas');
    c.width = c.height = lado;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(lado / 2, lado / 2, interior, lado / 2, lado / 2, lado / 2);
    paradas.forEach(([t, color]) => r.addColorStop(t, color));
    g.fillStyle = r;
    g.fillRect(0, 0, lado, lado);
    return guardar(new THREE.CanvasTexture(c));
  };
  let brillo: THREE.CanvasTexture | null = null;
  const resplandor = (p: THREE.Vector3, escala: number, color = 0xff7a18, opacidad = 0.7, padre: THREE.Object3D = escena) => {
    brillo ??= degradado([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.4)'], [1, 'rgba(255,255,255,0)']], 128, 0);
    const s = new THREE.Sprite(guardar(new THREE.SpriteMaterial({
      map: brillo, color, transparent: true, opacity: opacidad, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    s.position.copy(p);
    s.scale.setScalar(escala);
    padre.add(s);
    return s;
  };
  // Piso redondo que se desvanece en los bordes
  const suelo = (radio = 12.5, y = -0.01) => {
    const piso = poner(new THREE.CircleGeometry(radio, 64), std(0x2a2f3d, {
      roughness: 0.95, metalness: 0.05, transparent: true, depthWrite: false, alphaMap: degradado([[0, '#fff'], [1, '#000']], 256, 20),
    }), escena, v3(0, y, 0));
    piso.rotation.x = -Math.PI / 2;
    piso.renderOrder = -1;
    return piso;
  };

  return { renderer, lienzo, escena, camara, entorno, medidor, desechar, guardar, std, poner, barra, tubo, foco, resplandor, suelo, tactil };
}

export type Taller = NonNullable<ReturnType<typeof crearTaller>>;

/** Pone en marcha la escena: cámara, rótulos, arrastre y animación. */
export function rodar<P extends string>(
  { renderer, lienzo, escena, camara, entorno, medidor, desechar }: Taller,
  { contenedor, etiqueta, linea, pausado }: Montaje<P>,
  opciones: {
    nombre: string;                     // para revisarla desde la consola
    encuadre: Encuadre;
    rotulos: Rotulo<P>[];
    avanzar: (dt: number) => void;      // mueve la escena; dt = 0 en pausa
    estado?: () => Record<string, unknown>;
    arrastre?: Arrastre;
  },
): Escena3D & { pedir: () => void } {
  const { encuadre, rotulos, avanzar } = opciones;
  let ancho = 1;
  let alto = 1;
  let dist = 30;
  let giro = 0;                          // lo que se ha arrastrado
  let velGiro = 0;
  let reloj = 0;
  const limitar = (x: number) => THREE.MathUtils.clamp(x, -encuadre.limite, encuadre.limite);

  const medir = () => {
    ancho = contenedor.clientWidth || 1;
    alto = contenedor.clientHeight || 1;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    dist = Math.max(encuadre.medioAlto / t, encuadre.medioAncho(camara.aspect) / (t * camara.aspect));
  };

  const encuadrar = () => {
    const az = encuadre.azimut + giro + Math.sin(reloj * 0.2) * encuadre.vaiven;
    const o = encuadre.objetivo;
    camara.position.set(
      o.x + dist * Math.cos(encuadre.elevacion) * Math.sin(az),
      o.y + dist * Math.sin(encuadre.elevacion),
      o.z + dist * Math.cos(encuadre.elevacion) * Math.cos(az),
    );
    camara.lookAt(o);
    camara.updateMatrixWorld();
  };

  // Rótulos: cada uno junto a lo que señala, sin montarse entre sí
  const p = v3();
  const rotular = () => {
    const chico = ancho < 640;
    const lista = rotulos.map((r) => {
      const el = etiqueta(r.parte);
      p.copy(r.punto()).project(camara);
      const px = (p.x * 0.5 + 0.5) * ancho;
      const py = (-p.y * 0.5 + 0.5) * alto;
      // en pantallas angostas lo que señala puede quedar fuera del cuadro
      const fuera = px < 0 || px > ancho || py < 0 || py > alto;
      const { w, h } = el ? medidor.de(el) : { w: 0, h: 0 };
      const k = chico ? 0.45 : 1;
      const x = THREE.MathUtils.clamp(r.dx > 0 ? px + r.dx * k : px + r.dx * k - w, 4, Math.max(4, ancho - w - 4));
      const y = THREE.MathUtils.clamp(py + r.dy * k - h / 2, 4, Math.max(4, alto - h - 4));
      return { ...r, el, px, py, x, y, w, h, fuera };
    });
    const orden = lista.filter((l) => l.w && !l.fuera).sort((a, b) => a.y - b.y);
    for (let i = 1; i < orden.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = orden[i], b = orden[j];
        if (a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 4) a.y = b.y + b.h + 4;
      }
    }
    lista.forEach((l) => {
      const raya = linea(l.parte);
      const op = l.fuera ? '0' : String(l.opacidad?.() ?? 1);
      if (l.el) {
        l.el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
        l.el.style.opacity = op;
      }
      if (raya) {
        raya.style.opacity = l.w ? op : '0';
        raya.setAttribute('x1', l.px.toFixed(1));
        raya.setAttribute('y1', l.py.toFixed(1));
        raya.setAttribute('x2', THREE.MathUtils.clamp(l.px, l.x, l.x + l.w).toFixed(1));
        raya.setAttribute('y2', (l.py < l.y ? l.y : l.py > l.y + l.h ? l.y + l.h : l.y + l.h / 2).toFixed(1));
      }
    });
  };

  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  // `firme`: ya se sabe que el gesto es para la escena (con el dedo hay que esperar)
  let arrastre: { x0: number; y0: number; x: number; id: number; firme: boolean } | null = null;

  const pintar = () => {
    encuadrar();
    renderer.render(escena, camara);
    rotular();
  };
  const cuadro = (ms: number) => {
    raf = 0;
    if (!visible) return;
    const dt = anterior ? Math.min(0.05, Math.max(0.001, (ms - anterior) / 1000)) : 0.016;
    anterior = ms;
    const quieto = pausado();
    if (!quieto) reloj += dt;
    avanzar(quieto ? 0 : dt);
    if (!arrastre) {
      giro = limitar(giro + velGiro);
      velGiro *= 0.9;
    }
    pintar();
    if (!quieto || arrastre || Math.abs(velGiro) > 0.001) pedir();
    else anterior = 0;
  };
  const pedir = () => { if (!raf && visible && compilada) raf = requestAnimationFrame(cuadro); };
  medidor.alCambiar = pedir;

  const abajo = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    // Con el dedo, deslizar en vertical es bajar la página: la escena espera a que
    // el gesto vaya de lado
    const firme = ev.pointerType !== 'touch';
    // un segundo dedo se queda con el gesto: lo que llevaba el primero se suelta
    if (arrastre?.firme) opciones.arrastre?.soltar();
    arrastre = { x0: ev.clientX, y0: ev.clientY, x: ev.clientX, id: ev.pointerId, firme };
    velGiro = 0;
    lienzo.style.cursor = 'grabbing';
    if (firme) opciones.arrastre?.empezar(ev.clientX, ev.clientY);
    pedir();
  };
  const mover = (ev: PointerEvent) => {
    if (!arrastre || arrastre.id !== ev.pointerId) return;
    const lado = Math.abs(ev.clientX - arrastre.x0);
    if (!arrastre.firme) {
      if (lado <= 6 || lado < Math.abs(ev.clientY - arrastre.y0)) return;
      arrastre.firme = true;
      opciones.arrastre?.empezar(ev.clientX, ev.clientY);
    }
    const dx = ev.clientX - arrastre.x;
    arrastre.x = ev.clientX;
    if (lado > 6 && !lienzo.hasPointerCapture(ev.pointerId)) lienzo.setPointerCapture(ev.pointerId);
    if (opciones.arrastre) {
      opciones.arrastre.mover(ev.clientX, ev.clientY);
    } else {
      giro = limitar(giro - dx * 0.005);
      velGiro = -dx * 0.0016;
    }
    pedir();
  };
  const soltar = (ev: PointerEvent) => {
    if (!arrastre || arrastre.id !== ev.pointerId) return;
    if (arrastre.firme) opciones.arrastre?.soltar();
    // el dedo tocó y se levantó sin deslizar
    else if (ev.type === 'pointerup' && Math.hypot(ev.clientX - arrastre.x0, ev.clientY - arrastre.y0) < 10) {
      opciones.arrastre?.tocar(ev.clientX, ev.clientY);
    }
    arrastre = null;
    lienzo.style.cursor = 'grab';
    pedir();
  };
  lienzo.addEventListener('pointerdown', abajo);
  lienzo.addEventListener('pointermove', mover);
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
  lienzo.addEventListener('pointerleave', soltar);

  const dejarDeVer = vigilarVista(contenedor, (visto) => {
    visible = visto;
    if (visible) { anterior = 0; pedir(); }
  }, { threshold: 0.02 });
  const tamano = new ResizeObserver(() => { medir(); pedir(); });
  tamano.observe(contenedor);
  const atributos = new MutationObserver(() => { anterior = 0; pedir(); });
  atributos.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento', 'lang'] });
  medir();

  // El primer cuadro se pinta apenas compila, aunque la escena aún no se vea: así
  // ya está cargada en la tarjeta gráfica cuando la página llega a ella
  const lista = preparar(renderer, escena, camara, () => viva, entorno).then((ok) => {
    if (!ok) return false;
    compilada = true;
    avanzar(0);
    pintar();
    pedir();
    return true;
  });

  // Para revisar el comportamiento desde la consola
  (lienzo as unknown as Record<string, unknown>)[`__${opciones.nombre}`] = {
    estado: () => ({ ...opciones.estado?.(), dist }),
    // avanza `veces` pasos sin pintar los intermedios y pinta el último
    dibujar: (dt = 0.05, veces = 1) => { for (let i = 0; i < veces; i++) { reloj += dt; avanzar(dt); } pintar(); },
  };

  return {
    pedir,
    lista,
    destruir: () => {
      cancelAnimationFrame(raf);
      viva = false;
      visible = false;
      dejarDeVer();
      tamano.disconnect();
      atributos.disconnect();
      lienzo.removeEventListener('pointerdown', abajo);
      lienzo.removeEventListener('pointermove', mover);
      lienzo.removeEventListener('pointerup', soltar);
      lienzo.removeEventListener('pointercancel', soltar);
      lienzo.removeEventListener('pointerleave', soltar);
      desechar.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}
