// El juego del mundo en 3D: el globo hecho de puntos, el vuelo hasta cada recuadro, el recuadro que se traza sobre
// el terreno y la gente que cae del cielo en forma de luces. Las reglas y los textos van en Juego.tsx.
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { crearMedidor, crearNitidez, crearRender, preparar, vigilarVista } from '../../espacio3d/comun';
import { KM, type Detalle, type Mundo } from './datos';
import { alturaDe, borde, direccion, exagerar, lucesDe, lucesDelMundo, puntosDelDetalle, puntosDelGlobo, RADIO, tramos, type Borde, type Luces, type Puntos, type Tramos } from './geometrias';
import { enVuelta, type Recuadro } from './recuadros';
import { AIRE, CORTINA, ESTELA, LINEA, LUZ, MAR, PUNTO } from './sombreadores';

/** Lo que los paneles tapan de cada lado, en píxeles. */
export type Margen = { arr: number; der: number; aba: number; izq: number };
export type Rotulo = { texto: string; lon: number; lat: number; clase: 'pais' | 'ciudad' | 'numero' };
export type Escena = {
  /** Se cumple cuando el globo ya se ve; da false si se cerró antes. */
  lista: Promise<boolean>;
  margenes: (m: Margen) => void;
  /** El globo entero, con la gente encendida. Con recuadros, los deja dibujados. */
  mundo: (recuadros?: Recuadro[]) => void;
  /** Vuela hasta un recuadro y lo traza. Da false si entretanto se pidió otra cosa. Llama a `tarda` si al llegar el
   *  relieve sigue sin bajar; lo espera hasta seis segundos después de salir y, si no, se juega con el del globo. */
  ir: (r: Recuadro, detalle: Promise<Detalle | null>, tarda: () => void) => Promise<boolean>;
  /** Suelta la gente del recuadro. `cuanta` recibe qué parte ha llegado, de 0 a 1. Devuelve cuántas personas vale cada luz. */
  contar: (cuanta: (f: number) => void) => { cada: number; termina: Promise<boolean> };
  /** Termina de una vez lo que se esté moviendo o, si ya no se mueve nada, deja de esperar el relieve. */
  saltar: () => void;
  rotular: (r: Rotulo[]) => void;
  /** Con el globo entero a la vista, lo gira hasta dejar ese lugar de frente. */
  girar: (lon: number, lat: number) => void;
  /** Deshace lo que la persona movió la cámara. */
  volver: () => void;
  destruir: () => void;
};
type Opciones = {
  contenedor: HTMLElement;
  /** Donde se ponen los nombres, encima del lienzo. */
  capa: HTMLElement;
  mundo: Mundo;
  pausado: () => boolean;
  /** La persona movió la cámara, o volvió a su lugar. */
  alMover: (movida: boolean) => void;
  /** El equipo le quitó el 3D a la página, o se lo devolvió. */
  alPerder: (perdido: boolean) => void;
  sonar: (que: 'sube' | 'trazo' | 'gota', x: number) => void;
};
type Pose = { lon: number; lat: number; dist: number; tilt: number; giro: number; piso: number };

const ANGULO = 34;
const DESDE = { lon: -75, lat: 12 };                // la portada empieza mirando a América
const CAE = 0.95, CUENTA = 3.1;                     // segundos que tarda una luz en caer y en salir todas
const AZUL = 0x9fd2ff, FUEGO = 0xffa94d;
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const mezcla = THREE.MathUtils.lerp;

export function crearEscena({ contenedor, capa, mundo: datos, pausado, alMover, alPerder, sonar }: Opciones): Escena | null {
  const render = crearRender({ antialias: true, powerPreference: 'high-performance' });
  if (!render) return null;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const chico = tactil && Math.min(window.innerWidth, window.innerHeight) < 700;
  let densidad = Math.min(window.devicePixelRatio || 1, tactil ? 1.75 : 2);
  render.setPixelRatio(densidad);
  render.setClearColor(0x05070f);
  const lienzo = render.domElement;
  lienzo.className = 'absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing';
  lienzo.style.touchAction = 'pan-y';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(lienzo);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(ANGULO, 1, 0.01, 90);
  const desechar: { dispose: () => void }[] = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { desechar.push(x); return x; };

  // --- Lo que comparten los sombreadores ------------------------------------------------------------
  const u = {
    uVertical: { value: exagerar(20000) / (RADIO * 1000) },
    uPx: { value: 1 },
    uCaja: { value: new THREE.Vector4(0, 0, 0, 0) },
    uParche: { value: new THREE.Vector4(0, 0, 0, 0) },
    uNace: { value: 0 },
    uFoco: { value: 0 },
    uAfuera: { value: 0.45 },
    uGente: { value: 0 },
    uSol: { value: new THREE.Vector3(0, 0, 1) },
    uTrazo: { value: 0 },
    uTiempo: { value: 0 },
  };

  const atributos = (que: Record<string, [Float32Array, number]>, n?: number) => {
    const g = new THREE.BufferGeometry();
    for (const [nombre, [v, lado]] of Object.entries(que)) g.setAttribute(nombre, new THREE.BufferAttribute(v, lado));
    if (n !== undefined) g.setDrawRange(0, n);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    return g;
  };

  // --- El globo ----------------------------------------------------------------------------------------
  const mar = new THREE.Mesh(guardar(new THREE.SphereGeometry(0.9985, 180, 120)), guardar(new THREE.ShaderMaterial({ uniforms: u, vertexShader: MAR.vertice, fragmentShader: MAR.color })));
  mar.renderOrder = -4;
  const luzQueSuma = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, premultipliedAlpha: true } as const;
  const aire = new THREE.Mesh(guardar(new THREE.SphereGeometry(1.4, 48, 32)), guardar(new THREE.ShaderMaterial({ uniforms: u, vertexShader: AIRE.vertice, fragmentShader: AIRE.color, side: THREE.BackSide, ...luzQueSuma })));
  aire.renderOrder = -5;
  escena.add(mar, aire);

  const deGeo = (p: Puntos) => atributos({ position: [p.sitio, 3], aGeo: [p.geo, 2], aAlto: [p.alto, 1], aLuz: [p.luz, 1], aGente: [p.gente, 1] }, p.n);
  const dePuntos = (propio: number) => {
    const uniforms = { ...u, uPropio: { value: propio }, uLado: { value: 0 } };
    return { uniforms, material: guardar(new THREE.ShaderMaterial({ uniforms, vertexShader: PUNTO.vertice, fragmentShader: PUNTO.color, transparent: true })) };
  };
  const delGlobo = dePuntos(0), delDetalle = dePuntos(1);
  delGlobo.uniforms.uLado.value = 0.0034;
  const suelo = new THREE.Points(guardar(deGeo(puntosDelGlobo(datos))), delGlobo.material);
  suelo.renderOrder = -2;
  escena.add(suelo);

  const deTramos = (t: Tramos) => atributos({ position: [t.sitio, 3], aGeo: [t.geo, 2], aAlto: [t.alto, 1] });
  const deLineas = (propio: number, color: number, fuerza: number) => {
    const uniforms = { ...u, uPropio: { value: propio }, uSobre: { value: 0.0004 }, uColor: { value: new THREE.Color(color) }, uFuerza: { value: fuerza } };
    return guardar(new THREE.ShaderMaterial({ uniforms, vertexShader: LINEA.vertice, fragmentShader: LINEA.color, transparent: true, depthTest: false, depthWrite: false }));
  };
  const deCosta = [deLineas(0, 0x86b4f2, 0.55), deLineas(1, 0x86b4f2, 0.75)];
  const deFrontera = [deLineas(0, 0xc3d3ee, 0.26), deLineas(1, 0xc3d3ee, 0.42)];
  for (const [lineas, material] of [[datos.costas, deCosta[0]], [datos.fronteras, deFrontera[0]]] as const) {
    const l = new THREE.LineSegments(guardar(deTramos(tramos(datos, lineas))), material);
    l.renderOrder = -1;
    escena.add(l);
  }

  const estrellas = new Float32Array(3 * 1100);
  for (let i = 0; i < 1100; i++) new THREE.Vector3().randomDirection().multiplyScalar(40).toArray(estrellas, 3 * i);
  const cielo = new THREE.Points(guardar(atributos({ position: [estrellas, 3] })), guardar(new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0.5, depthWrite: false })));
  cielo.renderOrder = -6;
  escena.add(cielo);

  // --- Las luces -----------------------------------------------------------------------------------------
  const crearLuces = () => {
    const uniforms = {
      uVertical: u.uVertical, uPx: u.uPx, uTiempo: u.uTiempo, uLado: { value: 0.01 }, uBrillo: { value: 0 }, uReloj: { value: 0 },
      uDesde: { value: 0.5 }, uTarda: { value: CAE }, uTorre: { value: 1 }, uColor: { value: new THREE.Color(FUEGO) },
    };
    const deLuz = guardar(new THREE.ShaderMaterial({ uniforms, vertexShader: LUZ.vertice, fragmentShader: LUZ.color, transparent: true, depthWrite: false, premultipliedAlpha: true }));
    const deEstela = guardar(new THREE.ShaderMaterial({ uniforms, vertexShader: ESTELA.vertice, fragmentShader: ESTELA.color, ...luzQueSuma }));
    const puntos = new THREE.Points(new THREE.BufferGeometry(), deLuz);
    const estela = new THREE.LineSegments(new THREE.BufferGeometry(), deEstela);
    puntos.renderOrder = 4;
    estela.renderOrder = 3;
    puntos.visible = estela.visible = false;
    escena.add(puntos, estela);
    const vaciar = () => { puntos.geometry.dispose(); estela.geometry.dispose(); };
    return {
      uniforms, puntos, estela, vaciar,
      poner: (l: Luces) => {
        vaciar();
        uniforms.uTorre.value = Math.max(1e-6, l.mayor);
        puntos.geometry = atributos({ position: [l.sitio, 3], aAlto: [l.alto, 1], aSube: [l.sube, 1], aSale: [l.sale, 1], aAzar: [l.azar, 1] }, l.n);
        const doble = (v: Float32Array, lado: number) => {
          const s = new Float32Array(2 * lado * l.n);
          for (let i = 0; i < l.n; i++) for (let k = 0; k < lado; k++) s[2 * lado * i + k] = s[2 * lado * i + lado + k] = v[lado * i + k];
          return s;
        };
        estela.geometry = atributos({ position: [doble(l.sitio, 3), 3], aAlto: [doble(l.alto, 1), 1], aSube: [doble(l.sube, 1), 1], aSale: [doble(l.sale, 1), 1], aCola: [Float32Array.from({ length: 2 * l.n }, (_, i) => i % 2), 1] });
      },
    };
  };
  const todos = crearLuces(), adentro = crearLuces();
  const TERMINO = 1e4;                              // un reloj tan adelantado que ya cayeron todas
  todos.poner(lucesDelMundo(datos));
  todos.uniforms.uLado.value = 0.0105 * (chico ? 1.4 : 1);
  todos.uniforms.uReloj.value = TERMINO;
  todos.uniforms.uBrillo.value = 1;
  todos.puntos.visible = true;

  // --- Los recuadros ----------------------------------------------------------------------------------------
  type Marco = { grupo: THREE.Group; linea: LineSegments2; partes: number; cortina: { [k: string]: THREE.IUniform }; quitar: () => void };
  const marcos: Marco[] = [];
  const crearMarco = (r: Recuadro, b: Borde, vertical: number, grueso: number): Marco => {
    const grupo = new THREE.Group();
    const partes = b.n - 1;
    const v = new Float32Array(6 * partes);
    const punto = (i: number, k: number) => { const s = 1 + b.alto[i] * vertical + 0.0006; for (let j = 0; j < 3; j++) v[k + j] = b.sitio[3 * i + j] * s; };
    for (let i = 0; i < partes; i++) { punto(i, 6 * i); punto(i + 1, 6 * i + 3); }
    const geo = new LineSegmentsGeometry();
    geo.setPositions(v);
    const material = new LineMaterial({ color: AZUL, linewidth: grueso, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -9000 });
    material.resolution.set(ancho, alto);
    const linea = new LineSegments2(geo, material);
    linea.renderOrder = 2;
    linea.frustumCulled = false;

    const c = { sitio: new Float32Array(6 * b.n), alto: new Float32Array(2 * b.n), largo: new Float32Array(2 * b.n), sube: new Float32Array(2 * b.n) };
    const indice: number[] = [];
    for (let i = 0; i < b.n; i++) for (let k = 0; k < 2; k++) {
      const j = 2 * i + k;
      c.sitio.set(b.sitio.subarray(3 * i, 3 * i + 3), 3 * j);
      c.alto[j] = b.alto[i];
      c.largo[j] = i / partes;
      c.sube[j] = k;
      if (!k && i < partes) indice.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
    const geoC = atributos({ position: [c.sitio, 3], aAlto: [c.alto, 1], aLargo: [c.largo, 1], aSube: [c.sube, 1] });
    geoC.setIndex(indice);
    const uniforms = { uVertical: { value: vertical }, uAltura: { value: r.km / RADIO * 0.075 }, uTrazo: { value: 0 }, uColor: { value: new THREE.Color(0x4f9dff) } };
    const deCortina = new THREE.ShaderMaterial({ uniforms, vertexShader: CORTINA.vertice, fragmentShader: CORTINA.color, side: THREE.DoubleSide, ...luzQueSuma });
    const cortina = new THREE.Mesh(geoC, deCortina);
    cortina.renderOrder = 2;
    grupo.add(linea, cortina);
    escena.add(grupo);
    return { grupo, linea, partes, cortina: uniforms, quitar: () => { escena.remove(grupo); geo.dispose(); material.dispose(); geoC.dispose(); deCortina.dispose(); } };
  };
  const trazar = (m: Marco, t: number) => {
    m.linea.geometry.instanceCount = Math.round(m.partes * t);
    m.cortina.uTrazo.value = t;
    m.grupo.visible = t > 0;
  };
  const quitarMarcos = () => { marcos.forEach((m) => m.quitar()); marcos.length = 0; };

  // --- El detalle de cerca -------------------------------------------------------------------------------------
  let parche: THREE.Object3D[] = [];
  const quitarParche = () => {
    parche.forEach((o) => { escena.remove(o); (o as THREE.Points).geometry.dispose(); });
    parche = [];
    u.uNace.value = 0;
  };
  const ponerParche = (r: Recuadro, d: Detalle) => {
    quitarParche();
    if (!d.alto) return;
    const paso = Math.max(KM / d.porGrado, r.km / (chico ? 52 : 74));
    const puntos = new THREE.Points(deGeo(puntosDelDetalle(datos, d, paso)), delDetalle.material);
    puntos.renderOrder = -2;
    delDetalle.uniforms.uLado.value = 0.8 * paso / RADIO;
    const costa = new THREE.LineSegments(deTramos(tramos(datos, d.costas, d)), deCosta[1]);
    const frontera = new THREE.LineSegments(deTramos(tramos(datos, d.fronteras, d)), deFrontera[1]);
    costa.renderOrder = frontera.renderOrder = -1;
    parche = [puntos, costa, frontera];
    escena.add(...parche);
    u.uParche.value.set(enVuelta(d.caja.oeste + d.caja.ancho / 2), d.caja.sur + d.caja.alto / 2, d.caja.ancho / 2, d.caja.alto / 2);
  };

  /** A dónde va cada cosa; se llega poco a poco. */
  const brilla = { todos: 1, adentro: 0, foco: 0, afuera: 0.45, vertical: u.uVertical.value, nace: 0, gente: 0 };

  // --- La cámara --------------------------------------------------------------------------------------------------
  let ancho = 1, alto = 1;
  const margen: Margen = { arr: 0, der: 0, aba: 0, izq: 0 };
  const va: Margen = { arr: 0, der: 0, aba: 0, izq: 0 };
  let margenPuesto = false;
  const arriba = new THREE.Vector3(), este = new THREE.Vector3(), norte = new THREE.Vector3(), frente = new THREE.Vector3(), mira = new THREE.Vector3();
  const colocar = (cam: THREE.PerspectiveCamera, p: Pose) => {
    const o = THREE.MathUtils.degToRad(p.lon);
    arriba.fromArray(direccion(p.lon, p.lat) as number[]);
    este.set(Math.cos(o), 0, -Math.sin(o));
    norte.crossVectors(arriba, este);
    const g = THREE.MathUtils.degToRad(p.giro), t = THREE.MathUtils.degToRad(p.tilt);
    frente.copy(norte).multiplyScalar(Math.cos(g)).addScaledVector(este, Math.sin(g));
    mira.copy(arriba).multiplyScalar(1 + p.piso);
    cam.position.copy(mira).addScaledVector(arriba, p.dist * Math.cos(t)).addScaledVector(frente, -p.dist * Math.sin(t));
    cam.up.copy(frente).multiplyScalar(Math.cos(t)).addScaledVector(arriba, Math.sin(t));
    cam.lookAt(mira);
    cam.near = Math.max(0.0015, p.dist * 0.06);
    cam.far = 90;
  };
  const conMargen = (cam: THREE.PerspectiveCamera, m: Margen) => {
    cam.aspect = ancho / alto;
    cam.setViewOffset(ancho, alto, (m.der - m.izq) / 2, (m.aba - m.arr) / 2, ancho, alto);
  };

  let vista: 'mundo' | 'recuadro' = 'mundo';
  let actual: Recuadro | null = null;
  let elBorde: Borde | null = null;
  let contada = false;
  /** Lo que la persona ha movido la cámara. */
  const mano = { giro: 0, tilt: 0, zoom: 1, lon: 0, lat: 0, vel: 0, movida: false };
  const soltar = () => { Object.assign(mano, { giro: 0, tilt: 0, zoom: 1, vel: 0 }); if (mano.movida) { mano.movida = false; alMover(false); } };
  const deLado = { lon: DESDE.lon, lat: DESDE.lat };   // hacia dónde mira el globo cuando se ve entero
  let haciaDonde: { lon: number; lat: number } | null = null;

  /** La distancia desde la que el recuadro llena lo que dejan libre los paneles. */
  const prueba = new THREE.PerspectiveCamera(ANGULO, 1, 0.001, 90);
  const punta = new THREE.Vector3(), hacia = new THREE.Vector3();
  const cabe = (p: Pose, lleno: number, torres: number, giros: number[]) => {
    if (!elBorde) return 1;
    const libreX = Math.max(120, ancho - margen.izq - margen.der), libreY = Math.max(120, alto - margen.arr - margen.aba);
    let cerca = 0.02, lejos = 6;
    prueba.aspect = ancho / alto;
    prueba.clearViewOffset();
    for (let i = 0; i < 24; i++) {
      p.dist = Math.sqrt(cerca * lejos);
      let x = 0, y = 0, atras = false;
      for (const giro of giros) {
        colocar(prueba, { ...p, giro });
        prueba.updateProjectionMatrix();
        prueba.updateMatrixWorld();
        hacia.copy(mira).sub(prueba.position);
        for (let k = 0; k < elBorde.n; k += 10) for (const sube of [0, torres]) {
          punta.fromArray(elBorde.sitio, 3 * k).multiplyScalar(1 + elBorde.alto[k] * brilla.vertical + sube);
          atras ||= punta.dot(hacia) <= prueba.position.dot(hacia);
          punta.project(prueba);
          x = Math.max(x, Math.abs(punta.x) * ancho / 2);
          y = Math.max(y, Math.abs(punta.y) * alto / 2);
        }
      }
      if (!atras && x < libreX / 2 * lleno && y < libreY / 2 * lleno) lejos = p.dist; else cerca = p.dist;
    }
    return lejos;
  };
  let caben: { clave: string; dist: number } = { clave: '', dist: 1 };

  const metaMundo = (): Pose => {
    const libre = Math.min(ancho - margen.izq - margen.der, (alto - margen.arr - margen.aba));
    const medio = Math.atan(Math.tan(THREE.MathUtils.degToRad(ANGULO / 2)) * (Math.max(160, libre) / alto) * 0.93);
    return { lon: deLado.lon + mano.lon, lat: THREE.MathUtils.clamp(deLado.lat + mano.lat, -75, 75), dist: 1 / Math.sin(medio) / mano.zoom - 1, tilt: 0, giro: 0, piso: 0 };
  };
  const metaRecuadro = (r: Recuadro): Pose => {
    const grande = r.km > 1700;
    const tilt = contada ? (grande ? 34 : 56) : (grande ? 16 : 34);
    const piso = (elBorde?.piso ?? 0) * brilla.vertical, vaiven = contada ? 18 : 6;
    const p: Pose = { lon: r.lon, lat: r.lat, dist: 1, tilt, giro: 0, piso };
    const clave = [r.lon, r.lat, r.km, contada, ancho, alto, ...Object.values(margen).map(Math.round)].join();
    if (caben.clave !== clave) caben = { clave, dist: cabe(p, contada ? 0.94 : 0.84, contada ? r.km / RADIO * 0.12 : 0, [-vaiven, 0, vaiven]) };
    // en vuelo no se mece: al llegar arranca desde el centro. En pausa se queda donde iba, porque su reloj se detiene
    const mece = mano.movida || vuelo ? 0 : Math.sin((u.uTiempo.value - meceDesde) * 0.32);
    return {
      ...p, dist: caben.dist / mano.zoom, tilt: THREE.MathUtils.clamp(tilt + mano.tilt, 0, 74),
      giro: mano.giro + mece * vaiven,
    };
  };
  let meceDesde = 0;
  const meta = () => (vista === 'mundo' || !actual ? metaMundo() : metaRecuadro(actual));

  let pose: Pose | null = null;
  let vuelo: { de: Pose; t: number; dura: number; salto: number; corto: boolean; llega: () => void } | null = null;
  const ejeA = new THREE.Vector3(), ejeB = new THREE.Vector3(), eje = new THREE.Vector3();
  /** Lleva la cámara desde donde está hasta su lugar. Si es corto, va derecho y no esconde los nombres. */
  const volar = (dura?: number, corto = false) => new Promise<void>((llega) => {
    vuelo?.llega();
    vuelo = null;
    const a = meta(), de = pose ?? a;
    ejeA.fromArray(direccion(de.lon, de.lat) as number[]);
    ejeB.fromArray(direccion(a.lon, a.lat) as number[]);
    const angulo = ejeA.angleTo(ejeB);
    vuelo = {
      de: { ...de, giro: a.giro + enVuelta(de.giro - a.giro) }, t: 0, dura: dura ?? 1.9 + 0.6 * angulo,
      salto: corto ? 0 : Math.max(0, 0.9 * Math.sin(angulo / 2) + 0.25 - 0.5 * Math.min(de.dist, a.dist)), corto, llega,
    };
    if (pausado()) alLlegar();
    pedir();
  });
  const alLlegar = () => {
    const llega = vuelo?.llega;
    vuelo = null;
    u.uVertical.value = brilla.vertical;
    meceDesde = u.uTiempo.value;
    pose = meta();
    llega?.();
  };
  const enCamino = (v: NonNullable<typeof vuelo>, a: Pose): Pose => {
    const s = suave(Math.min(1, v.t / v.dura));
    ejeA.fromArray(direccion(v.de.lon, v.de.lat) as number[]);
    ejeB.fromArray(direccion(a.lon, a.lat) as number[]);
    const angulo = ejeA.angleTo(ejeB);
    if (angulo > 1e-4) ejeA.applyAxisAngle(eje.crossVectors(ejeA, ejeB).normalize(), angulo * s);
    const sube = Math.sin(Math.PI * s);
    return {
      lon: THREE.MathUtils.radToDeg(Math.atan2(ejeA.x, ejeA.z)), lat: THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(ejeA.y, -1, 1))),
      dist: Math.exp(mezcla(Math.log(v.de.dist), Math.log(a.dist), s)) + v.salto * sube,
      tilt: mezcla(v.de.tilt, a.tilt, s) * (1 - 0.75 * sube * Math.min(1, v.salto * 3)),
      giro: mezcla(v.de.giro, a.giro, s), piso: mezcla(v.de.piso, a.piso, s),
    };
  };

  // --- Los nombres ---------------------------------------------------------------------------------------------------
  const medidor = crearMedidor();
  type Nombre = Rotulo & { el: HTMLElement; sitio: THREE.Vector3; visto: number };
  const claveDe = (r: Rotulo) => [r.clase, r.texto, r.lon, r.lat].join();   // dos países chicos pueden caer en el mismo punto
  let alturaAqui = alturaDe(datos, null);
  let luces: Luces | null = null;                    // las del recuadro
  let nombres: Nombre[] = [];
  const enPantalla = new THREE.Vector3(), haciaCamara = new THREE.Vector3();
  const rotular = (lista: Rotulo[]) => {
    const quedan = new Map(nombres.map((n) => [claveDe(n), n]));
    nombres = lista.map((r) => {
      const clave = claveDe(r);
      const ya = quedan.get(clave);
      quedan.delete(clave);
      const el = ya?.el ?? document.createElement('span');
      if (!ya) { el.textContent = r.texto; el.className = `rotulo-mundo ${r.clase}`; el.style.opacity = '0'; capa.appendChild(el); }
      return { ...r, el, sitio: ya?.sitio ?? new THREE.Vector3(), visto: ya?.visto ?? 0 };
    });
    quedan.forEach((n) => { medidor.olvidar(n.el); n.el.remove(); });
    nombres.forEach((n) => {
      const torre = n.clase === 'ciudad' ? luces?.torre(n.lon, n.lat) ?? 0 : 0;
      n.sitio.fromArray(direccion(n.lon, n.lat) as number[]).multiplyScalar(1 + Math.max(0, alturaAqui(n.lon, n.lat)) * u.uVertical.value + torre + 0.001);
    });
    pedir();
  };
  const ponerNombres = (dt: number) => {
    const puestos: { x0: number; x1: number; y0: number; y1: number }[] = [];
    for (const n of nombres) {
      enPantalla.copy(n.sitio);
      haciaCamara.copy(camara.position).sub(enPantalla).normalize();
      const deFrente = haciaCamara.dot(arriba.copy(n.sitio).normalize()) > 0.12;
      enPantalla.project(camara);
      const x = (enPantalla.x + 1) / 2 * ancho, y = (1 - enPantalla.y) / 2 * alto;
      const { w, h } = medidor.de(n.el);
      const c = n.clase !== 'ciudad' ? { x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2 } : { x0: x - w / 2, x1: x + w / 2, y0: y - h - 12, y1: y - 12 };
      const cabeAqui = c.x0 > va.izq + 6 && c.x1 < ancho - va.der - 6 && c.y0 > va.arr + 4 && c.y1 < alto - va.aba - 4;
      const libre = (!vuelo || vuelo.corto) && deFrente && enPantalla.z < 1 && cabeAqui && !puestos.some((p) => c.x0 < p.x1 + 8 && c.x1 > p.x0 - 8 && c.y0 < p.y1 + 4 && c.y1 > p.y0 - 4);
      if (libre) puestos.push(c);
      n.visto = pausado() ? Number(libre) : THREE.MathUtils.clamp(n.visto + (libre ? dt : -dt) * 4, 0, 1);
      n.el.style.opacity = n.visto.toFixed(2);
      n.el.style.transform = `translate(${c.x0.toFixed(1)}px, ${c.y0.toFixed(1)}px)`;
    }
  };

  // --- Lo que se está moviendo ------------------------------------------------------------------------------------------
  let trazo: { t: number; llega: () => void } | null = null;
  let cuenta: { l: Luces; t: number; cuanta: (f: number) => void; llega: (ok: boolean) => void; gota: number } | null = null;
  let turno = 0;
  /** Deja de esperar el relieve del recuadro que viene. */
  let noEsperar = () => {};

  const avanzar = (dt: number) => {
    const quieto = pausado();
    const k = quieto ? 1 : 1 - Math.exp(-dt * 3.4), rapido = quieto ? 1 : 1 - Math.exp(-dt * 7);
    u.uTiempo.value += quieto ? 0 : dt;
    (Object.keys(va) as (keyof Margen)[]).forEach((l) => { va[l] = margenPuesto ? mezcla(va[l], margen[l], rapido) : margen[l]; });
    margenPuesto = true;
    u.uFoco.value = mezcla(u.uFoco.value, brilla.foco, k);
    u.uAfuera.value = mezcla(u.uAfuera.value, brilla.afuera, k);
    u.uNace.value = mezcla(u.uNace.value, brilla.nace, k);
    u.uGente.value = mezcla(u.uGente.value, brilla.gente, k * 0.5);
    todos.uniforms.uBrillo.value = mezcla(todos.uniforms.uBrillo.value, brilla.todos, rapido);
    todos.puntos.visible = todos.uniforms.uBrillo.value > 0.01;
    adentro.uniforms.uBrillo.value = mezcla(adentro.uniforms.uBrillo.value, brilla.adentro, rapido);
    adentro.puntos.visible = adentro.uniforms.uBrillo.value > 0.01;
    adentro.estela.visible = adentro.puntos.visible && !!cuenta;

    if (vista === 'mundo' && haciaDonde) {
      const falta = enVuelta(haciaDonde.lon - deLado.lon);
      deLado.lon = enVuelta(deLado.lon + falta * k);
      deLado.lat = mezcla(deLado.lat, haciaDonde.lat, k);
      mano.lat = mezcla(mano.lat, 0, k);
    } else if (vista === 'mundo' && !quieto && !arrastre) {
      mano.vel = mezcla(mano.vel, 0, 1 - Math.exp(-dt * 2));
      deLado.lon = enVuelta(deLado.lon + (4.2 + mano.vel) * dt);
    }
    if (vuelo) {
      vuelo.t = quieto ? vuelo.dura : vuelo.t + dt;
      const s = suave(Math.min(1, vuelo.t / vuelo.dura));
      u.uVertical.value = mezcla(vertical0, brilla.vertical, s);
      pose = enCamino(vuelo, meta());
      if (vuelo.t >= vuelo.dura) alLlegar();
    } else {
      u.uVertical.value = brilla.vertical;
      const a = meta();
      pose = pose && !quieto ? { ...a, dist: Math.exp(mezcla(Math.log(pose.dist), Math.log(a.dist), rapido)), tilt: mezcla(pose.tilt, a.tilt, arrastre ? 1 : k), giro: a.giro, piso: a.piso } : a;
    }
    if (trazo) {
      trazo.t = quieto ? 1 : Math.min(1, trazo.t + dt / 0.95);
      marcos.forEach((m) => trazar(m, suave(trazo!.t)));
      if (trazo.t >= 1) { const { llega } = trazo; trazo = null; llega(); }
    }
    if (cuenta) {
      cuenta.t = quieto ? TERMINO : cuenta.t + dt;
      adentro.uniforms.uReloj.value = cuenta.t;
      const x = THREE.MathUtils.clamp((cuenta.t - CAE) / cuenta.l.dura, 0, 1), f = x * x * (3 - 2 * x);
      cuenta.cuanta(f);
      cuenta.gota += dt;
      if (f > 0.002 && f < 0.995 && cuenta.gota > 0.075 - 0.04 * Math.sin(Math.PI * x)) { cuenta.gota = 0; sonar('gota', f); }
      if (cuenta.t > cuenta.l.dura + CAE + 0.25) { const { llega } = cuenta; cuenta = null; adentro.uniforms.uReloj.value = TERMINO; llega(true); }
    }
  };
  let vertical0 = u.uVertical.value;

  const pintar = () => {
    if (!pose) return;
    colocar(camara, pose);
    conMargen(camara, va);
    camara.updateMatrixWorld();
    // la luz del globo entero viene de arriba a la izquierda de quien mira
    u.uSol.value.set(-0.55, 0.55, 0.75).normalize().applyQuaternion(camara.quaternion);
    render.render(escena, camara);
  };

  // --- La mano de la persona ------------------------------------------------------------------------------------------------
  const dedos = new Map<number, { x: number; y: number }>();
  let arrastre = false, separacion = 0, movio = 0;
  const seMovio = () => { if (vista === 'recuadro' && !mano.movida) { mano.movida = true; mano.giro = pose?.giro ?? 0; alMover(true); } };
  const acercar = (x: number) => { mano.zoom = THREE.MathUtils.clamp(mano.zoom * x, vista === 'mundo' ? 0.8 : 0.35, vista === 'mundo' ? 1.6 : 3.2); if (vista === 'recuadro') seMovio(); pedir(); };
  const alBajar = (ev: PointerEvent) => {
    if (ev.button) return;                           // solo el dedo o el botón principal
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    arrastre = true;
    lienzo.setPointerCapture(ev.pointerId);
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; separacion = Math.hypot(a.x - b.x, a.y - b.y); }
  };
  const alArrastrar = (ev: PointerEvent) => {
    const d = dedos.get(ev.pointerId);
    if (!d) return;
    // el botón se soltó donde no se alcanzó a ver
    if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) { alSoltar(ev); return; }
    const dx = ev.clientX - d.x, dy = ev.clientY - d.y, habia = separacion;
    d.x = ev.clientX;
    d.y = ev.clientY;
    if (dedos.size === 2) { const [a, b] = [...dedos.values()]; separacion = Math.hypot(a.x - b.x, a.y - b.y); }
    // mientras la cámara viaja no le hace caso a la mano, pero sabe dónde va: al llegar no da un brinco
    if (vuelo) return;
    if (dedos.size === 2) { if (habia) acercar(separacion / habia); return; }
    movio = ev.timeStamp;
    if (vista === 'mundo') {
      haciaDonde = null;
      const grados = 0.22 * (pose?.dist ?? 2.5) / 2.5;
      deLado.lon = enVuelta(deLado.lon - dx * grados);
      mano.vel = mezcla(mano.vel, -dx * grados * 40, 0.4);
      if (!tactil || activa) mano.lat = THREE.MathUtils.clamp(mano.lat + dy * grados, -75 - deLado.lat, 75 - deLado.lat);
    } else {
      seMovio();
      mano.giro += dx * 0.28;
      const base = actual ? (contada ? (actual.km > 1700 ? 34 : 56) : (actual.km > 1700 ? 16 : 34)) : 0;
      mano.tilt = THREE.MathUtils.clamp(mano.tilt - dy * 0.22, -base, 74 - base);
    }
    pedir();
  };
  const alSoltar = (ev: PointerEvent) => {
    dedos.delete(ev.pointerId);
    arrastre = dedos.size > 0;
    separacion = 0;
    if (ev.timeStamp - movio > 80) mano.vel = 0;     // lo dejó quieto antes de soltarlo: no sale girando
    pedir();
  };
  let activa = false;                                // jugando: la rueda y los dedos son del juego y no de la página
  const alRodar = (ev: WheelEvent) => { if (!activa || vuelo) return; ev.preventDefault(); acercar(Math.exp(-ev.deltaY * 0.0011)); };
  lienzo.addEventListener('pointerdown', alBajar);
  lienzo.addEventListener('pointermove', alArrastrar);
  lienzo.addEventListener('pointerup', alSoltar);
  lienzo.addEventListener('pointercancel', alSoltar);
  lienzo.addEventListener('wheel', alRodar, { passive: false });

  // --- El reloj ----------------------------------------------------------------------------------------------------------------
  let vivo = true, visible = true, lista = false, cuadro = 0, antes = 0;
  const andando = () => !!(vuelo || trazo || cuenta) || !pausado();
  const seguir = (ahora: number) => {
    cuadro = 0;
    const paso = (ahora - antes) / 1000;
    antes = ahora;
    nitidez.cuadro(paso);
    avanzar(Math.min(paso, 0.05));
    pintar();
    ponerNombres(Math.min(paso, 0.05));
    if (andando()) pedir();
    else if (nitidez.deCero()) pintar();
  };
  const pedir = () => {
    if (cuadro || !vivo || !lista || !visible || document.hidden) return;
    if (performance.now() - antes > 200) antes = performance.now() - 16;
    cuadro = requestAnimationFrame(seguir);
  };
  medidor.alCambiar = () => pedir();
  const medir = () => {
    const w = contenedor.clientWidth, h = contenedor.clientHeight;
    if (!w || !h) return;
    if (w !== ancho || h !== alto) { ancho = w; alto = h; }
    render.setSize(ancho, alto, false);
    u.uPx.value = alto * densidad / (2 * Math.tan(THREE.MathUtils.degToRad(ANGULO / 2)));
    marcos.forEach((m) => (m.linea.material as LineMaterial).resolution.set(ancho, alto));
    pedir();
  };
  const nitidez = crearNitidez(densidad, { piso: 0.8, lento: 0.026, cuadros: 50 }, (d) => { densidad = d; render.setPixelRatio(d); medir(); });
  // cambiar de tamaño borra el lienzo, y esto corre cuando el cuadro ya se pintó: se pinta otra vez
  const ojo = new ResizeObserver(() => { medir(); if (lista && visible) pintar(); });
  ojo.observe(contenedor);
  const noVigilar = vigilarVista(contenedor, (si) => { visible = si; pedir(); });
  const alMostrar = () => pedir();
  document.addEventListener('visibilitychange', alMostrar);
  lienzo.addEventListener('webglcontextlost', () => { if (vivo) alPerder(true); });
  lienzo.addEventListener('webglcontextrestored', () => { if (vivo) { alPerder(false); pedir(); } });
  const pausa = new MutationObserver(() => pedir());
  pausa.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });

  medir();
  // Se compila también lo que todavía no se ve, para que el juego no se trabe la primera vez. La muestra se guarda hasta el
  // final: si se borrara, se borraría también lo compilado
  const muestra = crearMarco({ km: 1000 } as Recuadro, { n: 2, sitio: new Float32Array(6), alto: new Float32Array(2), piso: 0 }, 0, 2);
  const punteado = [new THREE.Points(suelo.geometry, delDetalle.material), new THREE.LineSegments(suelo.geometry, deCosta[1]), new THREE.LineSegments(suelo.geometry, deFrontera[1])];
  escena.add(...punteado);
  adentro.puntos.visible = adentro.estela.visible = true;
  pose = meta();
  colocar(camara, pose);
  const terminada = preparar(render, escena, camara, () => vivo).then((ok) => {
    escena.remove(...punteado, muestra.grupo);
    adentro.puntos.visible = adentro.estela.visible = false;
    if (!ok) return false;
    lista = true;
    medir();
    avanzar(0);
    pintar();
    pedir();
    return true;
  });

  const nuevaVista = (v: typeof vista) => {
    vista = v;
    lienzo.style.touchAction = v === 'mundo' && !activa ? 'pan-y' : 'none';
    vertical0 = u.uVertical.value;
    trazo?.llega();
    trazo = null;
    cuenta?.llega(false);
    cuenta = null;
    soltar();
    rotular([]);
  };

  return {
    lista: terminada,
    margenes: (m) => { Object.assign(margen, m); pedir(); },
    mundo: (recuadros) => {
      turno++;
      const enVista = pose ?? meta();
      haciaDonde = null;
      activa = !!recuadros;
      nuevaVista('mundo');
      quitarMarcos();
      const cerca = brilla.foco > 0 || enVista.dist < 1.2;
      Object.assign(brilla, { todos: 1, adentro: 0, foco: 0, afuera: 0.45, nace: 0, gente: 0, vertical: exagerar(20000) / (RADIO * 1000) });
      Object.assign(mano, { lon: 0, lat: 0, vel: 0 });
      Object.assign(deLado, { lon: enVista.lon, lat: DESDE.lat });
      actual = null;
      contada = false;
      recuadros?.forEach((r) => {
        const m = crearMarco(r, borde(datos, r.caja, null, 24), brilla.vertical, 2);
        trazar(m, 1);
        marcos.push(m);
      });
      void volar(cerca ? 1.9 : 1.2).then(() => { if (vista === 'mundo') quitarParche(); });
      pedir();
    },
    ir: async (r, detalle, tarda) => {
      const mio = ++turno;
      activa = true;
      nuevaVista('recuadro');
      quitarMarcos();
      actual = r;
      contada = false;
      elBorde = borde(datos, r.caja, null);
      Object.assign(brilla, { todos: 0, adentro: 0, foco: 0, nace: 0, gente: 0, vertical: exagerar(r.km) / (RADIO * 1000) });
      sonar('sube', 1);
      let basta = () => {};
      const plazo = new Promise<null>((ya) => { basta = () => ya(null); setTimeout(basta, 6000); });
      noEsperar = () => {};
      const llegada = detalle.catch(() => null);       // si ya bajó le gana al plazo, aunque el vuelo se haya demorado más
      await volar();
      // un toque quita la espera solo si ya se avisó: el segundo de un doble toque era para el vuelo
      const aviso = setTimeout(() => { if (mio === turno && vivo) { noEsperar = basta; tarda(); } }, 1000);
      const d = await Promise.race([llegada, plazo]);
      clearTimeout(aviso);
      if (mio !== turno || !vivo) return false;
      u.uCaja.value.set(r.lon, r.lat, r.caja.ancho / 2, r.caja.alto / 2);
      if (d) ponerParche(r, d); else quitarParche();
      elBorde = borde(datos, r.caja, d);
      alturaAqui = alturaDe(datos, d);
      luces = lucesDe(datos, r, d, chico ? 3600 : 6500, CUENTA);
      adentro.poner(luces);
      adentro.uniforms.uLado.value = r.km / RADIO / 105;
      adentro.uniforms.uDesde.value = r.km / RADIO * 1.5;
      adentro.uniforms.uReloj.value = 0;
      brilla.nace = d?.alto ? 1 : 0;
      brilla.foco = 1;
      brilla.afuera = 0.5;
      marcos.push(crearMarco(r, elBorde, brilla.vertical, tactil ? 3 : 2.6));
      sonar('trazo', 1);
      await new Promise<void>((ya) => { trazo = { t: 0, llega: ya }; pedir(); });
      return mio === turno && vivo;
    },
    contar: (cuanta) => {
      const l = luces!;
      cuenta?.llega(false);
      contada = true;
      Object.assign(brilla, { adentro: 1, gente: 1, afuera: 0.3 });
      soltar();
      adentro.uniforms.uBrillo.value = 1;
      vertical0 = u.uVertical.value;
      void volar(2.6);
      const termina = new Promise<boolean>((llega) => { cuenta = { l, t: 0, cuanta, llega, gota: 0 }; });
      pedir();
      return { cada: l.cada, termina };
    },
    saltar: () => {
      if (vuelo) vuelo.t = vuelo.dura; else noEsperar();
      if (trazo) trazo.t = 1;
      if (cuenta) cuenta.t = Math.max(cuenta.t, cuenta.l.dura + CAE);
      pedir();
    },
    rotular,
    girar: (lon, lat) => { haciaDonde = { lon, lat: THREE.MathUtils.clamp(lat, -50, 50) }; pedir(); },
    volver: () => { soltar(); vertical0 = u.uVertical.value; void volar(0.9, true); },
    destruir: () => {
      vivo = false;
      cancelAnimationFrame(cuadro);
      ojo.disconnect();
      pausa.disconnect();
      noVigilar();
      medidor.dispose();
      document.removeEventListener('visibilitychange', alMostrar);
      vuelo?.llega();
      trazo?.llega();
      cuenta?.llega(false);
      quitarMarcos();
      muestra.quitar();
      quitarParche();
      todos.vaciar();
      adentro.vaciar();
      nombres.forEach((n) => n.el.remove());
      desechar.forEach((x) => x.dispose());
      render.dispose();
      render.forceContextLoss();
      lienzo.remove();
    },
  };
}
