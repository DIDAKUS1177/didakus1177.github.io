// El sistema solar del portafolio: planetas en órbita alrededor del Sol, cinturón
// de asteroides y estrellas. Se puede girar arrastrando y tocar un planeta para
// viajar hasta él: la cámara vuela, lo escanea y la página muestra lo que se
// encontró ahí (el proyecto). Las etiquetas son botones de la página (HTML) que
// aquí solo se colocan sobre cada planeta.
import * as THREE from 'three';
import { crearMedidor, crearRender, preparar, vigilarVista } from './comun';
import { crearCuerpo, mapaTierra, type Cuerpo, type CuerpoId } from './cuerpos';
import { DESTINOS, type DestinoId } from './destinos';
import { blancoEn } from '../Combate';

// r: radio de la órbita; radio: tamaño; ang: posición inicial; vel: rad/s
const ORBITAS: { id: CuerpoId; r: number; radio: number; ang: number; vel: number }[] = [
  { id: 'mercurio', r: 4.6, radio: 0.55, ang: 4.3, vel: 0.075 },
  { id: 'venus', r: 6.4, radio: 0.9, ang: 5.05, vel: 0.056 },
  { id: 'tierra', r: 8.6, radio: 1.18, ang: 1.15, vel: 0.043 },
  { id: 'marte', r: 10.7, radio: 0.88, ang: 3.55, vel: 0.035 },
  { id: 'jupiter', r: 15.4, radio: 2.35, ang: 5.7, vel: 0.019 },
  { id: 'saturno', r: 19.4, radio: 1.85, ang: 2.35, vel: 0.015 },
  { id: 'urano', r: 22.4, radio: 1.25, ang: 4.55, vel: 0.011 },
  { id: 'neptuno', r: 25, radio: 1.3, ang: 0.7, vel: 0.009 },
];
// Lunas que también llevan a un proyecto. Giran en el plano del ecuador de su
// planeta, por fuera de los anillos: las de Urano casi de pie, como las de verdad.
// r: radio de la órbita alrededor del planeta
const LUNAS: { id: CuerpoId; planeta: CuerpoId; r: number; radio: number; ang: number; vel: number }[] = [
  { id: 'titan', planeta: 'saturno', r: 4.75, radio: 0.44, ang: 0.5, vel: 0.12 },
  { id: 'titania', planeta: 'urano', r: 2.75, radio: 0.36, ang: 2.1, vel: 0.17 },
  { id: 'oberon', planeta: 'urano', r: 3.35, radio: 0.34, ang: 4.9, vel: 0.13 },
];
const RADIO_SOL = 2.8;
const CINTURON = { desde: 12.2, hasta: 13.4 };

/** `lista` se cumple cuando ya se puede ver; da false si se cerró antes. */
export type Sistema = { viajar: (id: DestinoId) => void; volver: () => void; destruir: () => void; lista: Promise<boolean> };

type Opciones = {
  contenedor: HTMLElement;
  etiqueta: (id: DestinoId) => HTMLElement | null;
  /** Empieza un viaje: hacia un proyecto o, con null, de vuelta a la vista general. */
  alViajar: (id: DestinoId | null) => void;
  /** Terminó el escaneo: hay que mostrar lo encontrado (o esconderlo, con null). */
  alEncontrar: (id: DestinoId | null) => void;
  pausado: () => boolean;
};

// Lo que hace falta para poner la cámara: hacia dónde mira, a qué distancia y
// desde qué ángulo; `corre` aparta el planeta para dejar sitio al panel y
// `enfo` vale 1 cuando se está encima de un cuerpo (las etiquetas se apagan).
type Vista = { o: THREE.Vector3; dist: number; az: number; elev: number; corre: number; enfo: number };
const nuevaVista = (): Vista => ({ o: new THREE.Vector3(), dist: 1, az: 0, elev: 0, corre: 0, enfo: 0 });
const copiar = (a: Vista, b: Vista) => {
  b.o.copy(a.o); b.dist = a.dist; b.az = a.az; b.elev = a.elev; b.corre = a.corre; b.enfo = a.enfo;
  return b;
};

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const angulo = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));

export function crearSistema({ contenedor, etiqueta, alViajar, alEncontrar, pausado }: Opciones): Sistema | null {
  const renderer = crearRender({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  if (!renderer) return null;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tactil ? 1.6 : 2));
  const lienzo = renderer.domElement;
  lienzo.className = 'absolute inset-0 w-full h-full cursor-grab';
  lienzo.style.touchAction = 'pan-y';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(lienzo);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(42, 1, 0.1, 700);
  const luz = new THREE.Vector3(0, 0, 0);
  const desechar: { dispose: () => void }[] = [];

  // --- Cuerpos ----------------------------------------------------------------
  const sol = crearCuerpo('sol', { radio: RADIO_SOL, luz, segmentos: 72 });
  escena.add(sol.grupo);
  const planetas = ORBITAS.map((o) => {
    const cuerpo = crearCuerpo(o.id, { radio: o.radio, luz, segmentos: o.radio > 1.5 ? 72 : 56 });
    escena.add(cuerpo.grupo);
    return { ...o, cuerpo };
  });
  const luna = crearCuerpo('luna', { radio: 0.3, luz, segmentos: 32 });
  escena.add(luna.grupo);
  const lunas = LUNAS.map((l) => {
    const cuerpo = crearCuerpo(l.id, { radio: l.radio, luz, segmentos: 40 });
    escena.add(cuerpo.grupo);
    return { ...l, cuerpo };
  });
  const cuerpos: Record<string, Cuerpo> = { sol };
  planetas.forEach((p) => { cuerpos[p.id] = p.cuerpo; });
  lunas.forEach((l) => { cuerpos[l.id] = l.cuerpo; });

  // --- Órbitas ----------------------------------------------------------------
  const circulo = new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 200 }, (_, i) => {
      const a = (i / 200) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    }),
  );
  desechar.push(circulo);
  const conSeccion = new Set<string>(DESTINOS.map((d) => d.id));
  const lineas = planetas.map((p) => {
    const material = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: conSeccion.has(p.id) ? 0.22 : 0.1 });
    const linea = new THREE.LineLoop(circulo, material);
    escena.add(linea);
    desechar.push(material);
    return { id: p.id, r: p.r, linea, material };
  });
  // la órbita de cada luna, más tenue, alrededor de su planeta
  const orbitasLunas = lunas.map((l) => {
    const material = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.16 });
    const linea = new THREE.LineLoop(circulo, material);
    escena.add(linea);
    desechar.push(material);
    return { l, linea };
  });

  // --- Cinturón de asteroides -------------------------------------------------
  // Una sola roca irregular, repetida con distintos tamaños y giros
  const roca = new THREE.IcosahedronGeometry(1, 1);
  const vertices = roca.attributes.position;
  const punta = new THREE.Vector3();
  for (let i = 0; i < vertices.count; i++) {
    punta.fromBufferAttribute(vertices, i);
    punta.multiplyScalar(1 + 0.32 * Math.sin(punta.x * 7.1 + punta.y * 3.3) * Math.sin(punta.z * 5.7 - punta.x * 2.1));
    vertices.setXYZ(i, punta.x, punta.y, punta.z);
  }
  roca.computeVertexNormals();
  const materialRoca = new THREE.MeshStandardMaterial({ color: 0x93857a, roughness: 1, flatShading: true });
  const cantidad = tactil ? 380 : 750;
  const cinturon = new THREE.InstancedMesh(roca, materialRoca, cantidad);
  const molde = new THREE.Object3D();
  for (let i = 0; i < cantidad; i++) {
    const r = THREE.MathUtils.lerp(CINTURON.desde, CINTURON.hasta, (Math.random() + Math.random()) / 2);
    const a = Math.random() * Math.PI * 2;
    molde.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 0.45, Math.sin(a) * r);
    molde.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    const s = 0.035 + Math.pow(Math.random(), 3) * 0.16;
    molde.scale.set(s, s * (0.6 + Math.random() * 0.7), s);
    molde.updateMatrix();
    cinturon.setMatrixAt(i, molde.matrix);
  }
  escena.add(cinturon);
  const focoSol = new THREE.PointLight(0xfff0d2, 2.6, 0, 0);
  const relleno = new THREE.HemisphereLight(0x8ea2d8, 0x1b140f, 0.55);
  escena.add(focoSol, relleno);
  desechar.push(roca, materialRoca, cinturon);

  // --- Estrellas --------------------------------------------------------------
  const nEstrellas = tactil ? 1100 : 2200;
  const posiciones = new Float32Array(nEstrellas * 3);
  const tamanos = new Float32Array(nEstrellas);
  const fases = new Float32Array(nEstrellas);
  for (let i = 0; i < nEstrellas; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(220 + Math.random() * 120);
    posiciones.set([v.x, v.y, v.z], i * 3);
    tamanos[i] = Math.random() < 0.04 ? 2.6 : 0.7 + Math.random() * 1.1;
    fases[i] = Math.random() * Math.PI * 2;
  }
  const geoEstrellas = new THREE.BufferGeometry();
  geoEstrellas.setAttribute('position', new THREE.BufferAttribute(posiciones, 3));
  geoEstrellas.setAttribute('aTam', new THREE.BufferAttribute(tamanos, 1));
  geoEstrellas.setAttribute('aFase', new THREE.BufferAttribute(fases, 1));
  const uEstrellas = { uTiempo: { value: 0 }, uDpr: { value: renderer.getPixelRatio() }, uAlto: { value: 1 } };
  const materialEstrellas = new THREE.ShaderMaterial({
    uniforms: uEstrellas,
    vertexShader: /* glsl */ `
      attribute float aTam; attribute float aFase;
      uniform float uTiempo; uniform float uDpr;
      varying float vBrillo;
      void main() {
        vBrillo = 0.65 + 0.35 * sin(uTiempo * 1.6 + aFase);
        gl_PointSize = aTam * uDpr;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    // arriba y abajo se desvanecen, para que no se note dónde termina el panel
    fragmentShader: /* glsl */ `
      uniform float uAlto;
      varying float vBrillo;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float y = gl_FragCoord.y / uAlto;
        float borde = smoothstep(0.0, 0.18, y) * smoothstep(0.0, 0.18, 1.0 - y);
        gl_FragColor = vec4(0.86, 0.91, 1.0, smoothstep(0.5, 0.1, d) * vBrillo * borde);
      }`,
    transparent: true, depthWrite: false,
  });
  const estrellas = new THREE.Points(geoEstrellas, materialEstrellas);
  escena.add(estrellas);
  desechar.push(geoEstrellas, materialEstrellas);

  // --- Rayas de velocidad -----------------------------------------------------
  // Solo se ven en pleno viaje. Van pegadas a la cámara: pasan de largo hacia atrás
  const nRayas = tactil ? 90 : 170;
  const posRayas = new Float32Array(nRayas * 6);
  const colaRayas = new Float32Array(nRayas * 2);
  for (let i = 0; i < nRayas; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 2.6 + Math.pow(Math.random(), 0.8) * 17;
    const z = -Math.random() * 80;
    posRayas.set([Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * r, Math.sin(a) * r, z], i * 6);
    colaRayas[i * 2 + 1] = 1;
  }
  const geoRayas = new THREE.BufferGeometry();
  geoRayas.setAttribute('position', new THREE.BufferAttribute(posRayas, 3));
  geoRayas.setAttribute('aCola', new THREE.BufferAttribute(colaRayas, 1));
  const uRayas = { uAvance: { value: 0 }, uFuerza: { value: 0 } };
  const matRayas = new THREE.ShaderMaterial({
    uniforms: uRayas,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aCola; uniform float uAvance; uniform float uFuerza; varying float vA;
      void main() {
        vec3 p = position;
        p.z = -80.0 + mod(p.z + 80.0 + uAvance, 80.0);
        vA = uFuerza * (1.0 - aCola) * smoothstep(-80.0, -40.0, p.z) * smoothstep(0.0, -10.0, p.z);
        p.z -= aCola * (1.5 + 13.0 * uFuerza);
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() { gl_FragColor = vec4(0.66, 0.82, 1.0, vA * 0.55); }`,
  });
  const rayas = new THREE.LineSegments(geoRayas, matRayas);
  rayas.frustumCulled = false;
  rayas.renderOrder = 5;
  escena.add(rayas);
  desechar.push(geoRayas, matRayas);

  // --- Escáner ----------------------------------------------------------------
  // Al llegar a un planeta, una banda de luz con retícula lo recorre de polo a
  // polo (lo ya escaneado queda con un brillo tenue) y al final un aro se abre
  // desde el borde; entonces aparece lo que se encontró.
  const uEscaner = {
    uY: { value: 1.2 },
    uColor: { value: new THREE.Color(0x7dd3fc) },
    uOpacidad: { value: 0 },
  };
  const geoEscaner = new THREE.SphereGeometry(1, 64, 40);
  const matEscaner = new THREE.ShaderMaterial({
    uniforms: uEscaner,
    vertexShader: /* glsl */ `
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        vLocal = position;
        vec4 mundo = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vVista = normalize(cameraPosition - mundo.xyz);
        gl_Position = projectionMatrix * viewMatrix * mundo;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uY;
      uniform vec3 uColor;
      uniform float uOpacidad;
      varying vec3 vLocal;
      varying vec3 vNormal;
      varying vec3 vVista;
      void main() {
        float d = vLocal.y - uY;
        float qb = d / 0.045, qr = d / 0.32;
        float banda = exp(-qb * qb);
        float estela = smoothstep(0.0, 0.5, d) * 0.09 * step(0.0, d);
        // retícula de meridianos y paralelos, solo cerca de la banda
        float lon = atan(vLocal.z, vLocal.x) / 6.2831853 * 36.0;
        float lat = vLocal.y * 9.0;
        float rejilla = max(smoothstep(0.43, 0.49, abs(fract(lon) - 0.5)),
                            smoothstep(0.43, 0.49, abs(fract(lat) - 0.5)));
        rejilla *= exp(-qr * qr) * 0.45;
        float borde = pow(1.0 - max(dot(vNormal, vVista), 0.0), 2.0);
        float a = (banda * 0.95 + estela + rejilla) * (0.55 + borde * 0.9);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), banda * 0.55) * a * uOpacidad, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const escaner = new THREE.Mesh(geoEscaner, matEscaner);
  escaner.visible = false;
  const geoAro = new THREE.TorusGeometry(1, 0.012, 8, 160);
  const matDestello = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const destello = new THREE.Mesh(geoAro, matDestello);
  destello.visible = false;
  escena.add(escaner, destello);
  desechar.push(geoEscaner, matEscaner, geoAro, matDestello);

  // --- Cámara y medidas -------------------------------------------------------
  let ancho = 1;
  let alto = 1;
  let vertical = false;
  // por debajo de 640 px el panel de lo encontrado va abajo (SistemaSolar usa el mismo corte)
  let panelAbajo = false;
  let fovBase = 42;
  let compacto = 1;    // en celular las órbitas se juntan para caber
  let escalaPlaneta = 1;
  let distBase = 45;
  let corrimiento = 0;  // la cámara mira un poco por delante del Sol para centrar el conjunto
  let elevBase = 0.44;
  let az = -0.12;
  let elevacion = 0.44;
  let velAz = 0;
  let paralaje = { x: 0, y: 0 };
  let raton = { x: 0, y: 0 };

  const medir = () => {
    ancho = contenedor.clientWidth || 1;
    alto = contenedor.clientHeight || 1;
    renderer.setSize(ancho, alto, false);
    uEstrellas.uAlto.value = alto * renderer.getPixelRatio();
    const aspecto = ancho / alto;
    vertical = aspecto < 0.95;
    panelAbajo = ancho < 640;
    fovBase = vertical ? 50 : 42;
    camara.fov = fovBase;
    camara.aspect = aspecto;
    camara.updateProjectionMatrix();
    compacto = vertical ? 0.55 : aspecto < 1.35 ? 0.8 : 1;
    escalaPlaneta = vertical ? 1.3 : 1;
    elevBase = vertical ? 0.84 : 0.44;
    elevacion = elevBase;
    // Distancia para que quepa el sistema (en celular un poco más apretado) a lo
    // ancho y el borde cercano de su órbita a lo alto, contando la perspectiva
    const t = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    const borde = radioOrbital(vertical ? 22.6 : 25) + 1.6;
    const c = Math.cos(elevBase);
    corrimiento = vertical ? 0 : borde * 0.22;
    const porAncho = borde * Math.hypot(1 / (t * aspecto * 0.95), c) - corrimiento * c;
    const porAlto = (borde - corrimiento) * (Math.sin(elevBase) / (t * 0.93) + c);
    distBase = Math.max(porAncho, porAlto);
    planetas.forEach((p) => p.cuerpo.grupo.scale.setScalar(escalaPlaneta));
    lunas.forEach((l) => l.cuerpo.grupo.scale.setScalar(escalaPlaneta));
    orbitasLunas.forEach(({ l, linea }) => linea.scale.setScalar(l.r * escalaPlaneta));
    lineas.forEach((l) => l.linea.scale.setScalar(radioOrbital(l.r)));
    const medio = (CINTURON.desde + CINTURON.hasta) / 2;
    cinturon.scale.set(radioOrbital(medio) / medio, 1, radioOrbital(medio) / medio);
  };
  const radioOrbital = (r: number) => RADIO_SOL + (r - RADIO_SOL) * compacto;

  // --- Estado de la escena ----------------------------------------------------
  let tiempo = 0;
  let intro = pausado() ? 1 : 0;       // entrada: la cámara baja desde arriba
  let rapidez = 0;                     // de 0 a 1, para las rayas de velocidad
  let meta: CuerpoId | null = null;    // adónde va la cámara (o dónde está); null = vista general
  // viaje en curso: sale de una foto fija de la cámara y llega a la vista de `meta`
  let viaje: { desde: Vista; de: CuerpoId | null; t: number; dur: number; salto: number } | null = null;
  let escaneo = -1;                    // de 0 a 1 mientras el aro recorre el planeta
  let chispa = -1;                     // destello del final del escaneo
  let encontrado: CuerpoId | null = null;
  let regreso = 0;
  const cam = nuevaVista();            // la vista de este cuadro
  const destino = nuevaVista();

  const radioDe = (id: CuerpoId) => (id === 'sol'
    ? RADIO_SOL
    : ((planetas.find((p) => p.id === id) ?? lunas.find((l) => l.id === id))?.radio ?? 0.3) * escalaPlaneta);
  const tieneProyecto = (id: CuerpoId | null): id is DestinoId => id !== null && conSeccion.has(id);
  const colorDe = (id: CuerpoId) => DESTINOS.find((d) => d.id === id)?.color ?? '#7dd3fc';

  const mostrar = (id: CuerpoId | null) => {
    if (encontrado === id) return;
    encontrado = id;
    alEncontrar(tieneProyecto(id) ? id : null);
  };
  // Al terminar el viaje: si hay proyecto se escanea; si no, se vuelve solo
  const llegar = () => {
    if (!meta) return;
    if (!tieneProyecto(meta)) {
      regreso = window.setTimeout(volver, 2600);
    } else if (pausado()) {
      mostrar(meta);
    } else {
      escaneo = 0;
      // el color del planeta, aclarado para que se vea sobre cualquier superficie
      uEscaner.uColor.value.set(colorDe(meta)).lerp(new THREE.Color(0xffffff), 0.25);
      matDestello.color.copy(uEscaner.uColor.value);
    }
  };
  const partir = (id: CuerpoId | null, dur: number, salto: number) => {
    window.clearTimeout(regreso);
    escaneo = -1;
    chispa = -1;
    mostrar(null);
    const de = meta;
    meta = id;
    alViajar(tieneProyecto(id) ? id : null);
    // con las animaciones en pausa el viaje es inmediato
    viaje = pausado() ? null : { desde: copiar(cam, nuevaVista()), de, t: 0, dur, salto };
    if (!viaje) llegar();
    pedir();
  };
  const viajar = (id: CuerpoId) => {
    if (id === meta) {
      // ya está ahí: si el panel se había cerrado, se abre otra vez
      if (!viaje && escaneo < 0 && tieneProyecto(id)) mostrar(id);
      return;
    }
    // de un planeta a otro la cámara se aleja un poco a mitad de camino
    const desdeCuerpo = meta !== null;
    partir(id, desdeCuerpo ? 2.7 : 2.3, desdeCuerpo ? 0.7 : 0.1);
  };
  const volver = () => {
    if (meta !== null) partir(null, 1.7, 0.08);
  };

  // Vista general: el sistema entero, girando despacio
  const vistaGeneral = (salida: Vista) => {
    const ki = suave(intro);
    salida.az = az + paralaje.x * 0.14 + (1 - ki) * 0.7;
    salida.o.set(Math.sin(salida.az) * corrimiento, 0, Math.cos(salida.az) * corrimiento);
    salida.dist = distBase * (1 + (1 - ki) * 0.85);
    salida.elev = limitar(elevacion + (1 - ki) * 0.55 + paralaje.y * 0.09, 0.05, 1.35);
    salida.corre = 0;
    salida.enfo = 0;
    return salida;
  };
  // Encima de un cuerpo: se le mira desde el lado del Sol, un poco de costado,
  // para verlo iluminado. Si es una luna, la cámara se corre hacia afuera de su
  // planeta para que este quede detrás y nunca se meta en él.
  const haciaSol = new THREE.Vector3();
  const afuera = new THREE.Vector3();
  const vistaCuerpo = (id: CuerpoId, salida: Vista) => {
    const p = cuerpos[id].grupo.position;
    salida.o.copy(p);
    // Tamaño en pantalla: q es el radio como parte de media altura. Con el panel al
    // lado el planeta no debe pasar de su mitad; con el panel abajo, más pequeño.
    const q = panelAbajo ? 0.3 : Math.min(0.56, (0.24 * ancho - 16) / (alto / 2));
    const extra = id === 'sol' ? 1.5 : id === 'saturno' ? 1.65 : 1;   // anillos y corona
    salida.dist = (radioDe(id) * extra) / (q * Math.tan(THREE.MathUtils.degToRad(fovBase / 2)));
    // A Júpiter se le mira más de costado y desde más arriba: de frente, la cámara
    // quedaría dentro del cinturón de asteroides, con rocas tapando la vista
    const jupiter = id === 'jupiter';
    let a = Math.atan2(-p.x, -p.z) + (jupiter ? 1.35 : 0.9);
    let e = jupiter ? 0.34 : 0.2;
    const luna = LUNAS.find((l) => l.id === id);
    if (luna) {
      afuera.subVectors(p, cuerpos[luna.planeta].grupo.position).normalize();
      haciaSol.set(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)).addScaledVector(afuera, 1.6).normalize();
      a = Math.atan2(haciaSol.x, haciaSol.z);
      e = limitar(Math.asin(haciaSol.y), -1.05, 1.05);
    }
    // de cerca la cámara sigue dando una vuelta lenta, como en un documental
    salida.az = a + paralaje.x * 0.12 + Math.sin(tiempo * 0.23) * 0.13;
    salida.elev = e + paralaje.y * 0.06 + Math.sin(tiempo * 0.17) * 0.035;
    salida.corre = tieneProyecto(id) ? 1 : 0;
    salida.enfo = 1;
    return salida;
  };
  // Mezcla dos vistas: la distancia en escala logarítmica para que el acercamiento
  // se sienta parejo, y `salto` aleja la cámara a mitad de camino
  const mezclar = (a: Vista, b: Vista, s: number, salto: number, salida: Vista) => {
    salida.o.lerpVectors(a.o, b.o, s);
    salida.dist = Math.exp(THREE.MathUtils.lerp(Math.log(a.dist), Math.log(b.dist), s)) * (1 + salto * Math.sin(Math.PI * s));
    salida.az = a.az + angulo(b.az - a.az) * s;
    salida.elev = THREE.MathUtils.lerp(a.elev, b.elev, s) + salto * 0.3 * Math.sin(Math.PI * s);
    salida.corre = THREE.MathUtils.lerp(a.corre, b.corre, s);
    salida.enfo = THREE.MathUtils.lerp(a.enfo, b.enfo, s);
  };

  const enOrbita = new THREE.Vector3();

  const actualizar = (dt: number, quieto: boolean) => {
    planetas.forEach((p) => {
      const a = p.ang + tiempo * p.vel;
      const r = radioOrbital(p.r);
      p.cuerpo.grupo.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      p.cuerpo.animar(tiempo);
    });
    orbitasLunas.forEach(({ l, linea }) => {
      const padre = cuerpos[l.planeta].grupo;
      const a = l.ang + tiempo * l.vel;
      enOrbita.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(l.r * escalaPlaneta).applyQuaternion(padre.quaternion);
      l.cuerpo.grupo.position.copy(padre.position).add(enOrbita);
      l.cuerpo.animar(tiempo);
      linea.position.copy(padre.position);
      linea.quaternion.copy(padre.quaternion);
    });
    sol.animar(tiempo);
    const tierra = cuerpos.tierra.grupo.position;
    const am = tiempo * 0.55 + 1;
    luna.grupo.position.set(tierra.x + Math.cos(am) * 1.85 * escalaPlaneta, Math.sin(am) * 0.35, tierra.z + Math.sin(am) * 1.85 * escalaPlaneta);
    luna.grupo.scale.setScalar(escalaPlaneta);
    luna.animar(tiempo);
    cinturon.rotation.y = tiempo * 0.012;
    uEstrellas.uTiempo.value = tiempo;

    intro = Math.min(1, intro + dt / 2.6);
    if (!arrastre) {
      az += velAz;
      velAz *= 0.92;
      if (!quieto) az += dt * 0.008;
    }
    paralaje.x += (raton.x - paralaje.x) * Math.min(1, dt * 4);
    paralaje.y += (raton.y - paralaje.y) * Math.min(1, dt * 4);

    // Hacia dónde va la cámara y por dónde va del viaje
    if (meta) vistaCuerpo(meta, destino); else vistaGeneral(destino);
    let s = 1;
    if (viaje) {
      viaje.t = Math.min(1, viaje.t + dt / viaje.dur);
      s = suave(viaje.t);
      mezclar(viaje.desde, destino, s, viaje.salto, cam);
      // el planeta que se deja vuelve poco a poco a su giro
      if (viaje.de && viaje.de !== meta) cuerpos[viaje.de].mirar?.(cam.az, 1 - s);
    } else {
      copiar(destino, cam);
    }
    // el planeta enseña su rasgo principal (la Tierra, sus tres países)
    if (meta) cuerpos[meta].mirar?.(cam.az, s);
    const warp = viaje ? Math.sin(Math.PI * s) : 0;
    if (viaje && viaje.t >= 1) { viaje = null; llegar(); }

    camara.position.set(
      cam.o.x + cam.dist * Math.cos(cam.elev) * Math.sin(cam.az),
      cam.o.y + cam.dist * Math.sin(cam.elev),
      cam.o.z + cam.dist * Math.cos(cam.elev) * Math.cos(cam.az),
    );
    camara.lookAt(cam.o);
    // en pleno viaje el campo de visión se abre un poco y pasan rayas de luz: velocidad
    camara.fov = fovBase + warp * 9;
    rapidez += ((quieto ? 0 : warp) - rapidez) * Math.min(1, dt * 7);
    uRayas.uFuerza.value = rapidez;
    uRayas.uAvance.value += dt * (12 + 95 * rapidez);
    rayas.visible = rapidez > 0.02;
    // con el panel abierto el planeta se corre a la izquierda (o arriba, en celular)
    if (panelAbajo) camara.setViewOffset(ancho, alto, 0, alto * 0.2 * cam.corre, ancho, alto);
    else camara.setViewOffset(ancho, alto, ancho * 0.21 * cam.corre, 0, ancho, alto);
    camara.updateMatrixWorld();

    // Escáner: la banda baja por el planeta y al final suelta un destello
    if (escaneo >= 0 && meta) {
      escaneo = Math.min(1, escaneo + dt / 1.5);
      escaner.position.copy(cuerpos[meta].grupo.position);
      escaner.scale.setScalar(radioDe(meta) * 1.012);
      uEscaner.uY.value = 1.12 - 2.3 * suave(escaneo);
      uEscaner.uOpacidad.value = Math.min(1, escaneo * 6) * Math.min(1, (1 - escaneo) * 5);
      escaner.visible = true;
      if (escaneo >= 1) {
        escaneo = -1;
        chispa = 0;
        mostrar(meta);
      }
    }
    if (escaneo < 0) escaner.visible = false;
    if (chispa >= 0 && meta) {
      chispa = Math.min(1, chispa + dt / 0.8);
      destello.position.copy(cuerpos[meta].grupo.position);
      destello.quaternion.copy(camara.quaternion);
      destello.scale.setScalar(radioDe(meta) * (1.02 + suave(chispa) * 0.7));
      matDestello.opacity = (1 - chispa) * 0.9;
      destello.visible = true;
      if (chispa >= 1) chispa = -1;
    }
    if (chispa < 0) destello.visible = false;
  };

  // --- Etiquetas --------------------------------------------------------------
  const medidor = crearMedidor();
  desechar.push(medidor);
  const v = new THREE.Vector3();
  const enPantalla = (pos: THREE.Vector3) => {
    v.copy(pos).project(camara);
    return { x: (v.x * 0.5 + 0.5) * ancho, y: (-v.y * 0.5 + 0.5) * alto, z: v.z };
  };
  const radioPx = (radio: number, dist: number) => (radio / (dist * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)))) * (alto / 2);

  const colocarEtiquetas = () => {
    const solPx = enPantalla(sol.grupo.position);
    const distSol = camara.position.distanceTo(sol.grupo.position);
    const solR = radioPx(RADIO_SOL, distSol);
    const lista = DESTINOS.map((d) => {
      const el = etiqueta(d.id);
      const pos = cuerpos[d.id].grupo.position;
      const p = enPantalla(pos);
      const dist = camara.position.distanceTo(pos);
      const r = radioPx(radioDe(d.id), dist);
      const { w, h } = el ? medidor.de(el) : { w: 90, h: 34 };
      let opacidad = p.z > 1 ? 0 : 1;
      // detrás del Sol se atenúa; en pausa poco, porque de ahí no va a salir
      if (dist > distSol && Math.hypot(p.x - solPx.x, p.y - solPx.y) < solR) opacidad = pausado() ? 0.75 : 0.25;
      // encima de un planeta las etiquetas se apagan (pronto, para no estorbar el viaje)
      opacidad *= Math.max(0, 1 - cam.enfo * 2.2);
      return {
        el, w, h, opacidad,
        x: limitar(p.x - w / 2, 8, ancho - w - 8),
        // arriba queda libre para el título
        y: limitar(p.y + r * (d.id === 'saturno' ? 1.25 : 1.15) + 6, 66, alto - h - 8),
      };
    }).sort((a, b) => a.y - b.y);
    // Si dos se pisan, la de abajo baja
    for (let i = 1; i < lista.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = lista[i], b = lista[j];
        if (a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 3 && b.y < a.y + a.h + 3) {
          a.y = Math.min(alto - a.h - 4, b.y + b.h + 3);
        }
      }
    }
    lista.forEach((l) => {
      if (!l.el) return;
      l.el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
      l.el.style.opacity = String(l.opacidad * suave(intro));
      l.el.style.pointerEvents = l.opacidad > 0.2 ? 'auto' : 'none';
    });
  };

  // --- Bucle ------------------------------------------------------------------
  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  let arrastre: { x: number; y: number; movido: number; id: number } | null = null;

  const cuadro = (ms: number) => {
    raf = 0;
    if (!visible) return;
    const dt = anterior ? limitar((ms - anterior) / 1000, 0.001, 0.05) : 0.016;
    anterior = ms;
    const quieto = pausado();
    if (!quieto) tiempo += dt;
    else intro = 1;
    actualizar(dt, quieto);
    renderer.render(escena, camara);
    colocarEtiquetas();
    const moviendo = viaje !== null || escaneo >= 0 || chispa >= 0 || arrastre !== null || Math.abs(velAz) > 0.0005;
    if (!quieto || moviendo) pedir();
    else anterior = 0;
  };
  const pedir = () => { if (!raf && visible && compilada) raf = requestAnimationFrame(cuadro); };
  medidor.alCambiar = pedir;

  // --- Ratón y dedo -----------------------------------------------------------
  const rayo = new THREE.Raycaster();
  const punto = new THREE.Vector2();
  const tocado = (ev: PointerEvent): CuerpoId | null => {
    const caja = lienzo.getBoundingClientRect();
    punto.set(((ev.clientX - caja.left) / caja.width) * 2 - 1, -((ev.clientY - caja.top) / caja.height) * 2 + 1);
    rayo.setFromCamera(punto, camara);
    let mejor: CuerpoId | null = null;
    let cerca = Infinity;
    for (const id of Object.keys(cuerpos) as CuerpoId[]) {
      const centro = cuerpos[id].grupo.position;
      const r = radioDe(id) * (id === 'sol' ? 1.05 : 1.45);
      if (rayo.ray.distanceSqToPoint(centro) > r * r) continue;
      const d = rayo.ray.origin.distanceTo(centro);
      if (d < cerca) { cerca = d; mejor = id; }
    }
    return mejor;
  };

  const abajo = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    arrastre = { x: ev.clientX, y: ev.clientY, movido: 0, id: ev.pointerId };
    velAz = 0;
    pedir();
  };
  const mover = (ev: PointerEvent) => {
    // soltaron el botón encima de un rótulo: aquí nunca llegó el aviso
    if (arrastre && ev.pointerType === 'mouse' && !(ev.buttons & 1)) cancelar();
    const caja = lienzo.getBoundingClientRect();
    if (ev.pointerType === 'mouse') {
      raton = { x: (ev.clientX - caja.left) / caja.width - 0.5, y: (ev.clientY - caja.top) / caja.height - 0.5 };
    }
    if (arrastre && arrastre.id === ev.pointerId) {
      const dx = ev.clientX - arrastre.x;
      const dy = ev.clientY - arrastre.y;
      arrastre.movido += Math.abs(dx) + Math.abs(dy);
      arrastre.x = ev.clientX;
      arrastre.y = ev.clientY;
      // Con el dedo, deslizar en vertical es bajar la página: solo se gira de lado
      const dedo = ev.pointerType === 'touch';
      if (arrastre.movido > 6 && (!dedo || Math.abs(dx) > Math.abs(dy))) {
        if (!lienzo.hasPointerCapture(ev.pointerId)) lienzo.setPointerCapture(ev.pointerId);
        lienzo.style.cursor = 'grabbing';
        if (meta) volver();
        az -= dx * 0.005;
        velAz = -dx * 0.0016;
        if (!dedo) elevacion = limitar(elevacion + dy * 0.004, 0.08, 1.25);
      }
    } else if (ev.pointerType === 'mouse') {
      lienzo.style.cursor = tocado(ev) ? 'pointer' : 'grab';
    }
    pedir();
  };
  const arriba = (ev: PointerEvent) => {
    if (!arrastre || arrastre.id !== ev.pointerId) return;
    const fueToque = arrastre.movido <= 6;
    arrastre = null;
    lienzo.style.cursor = 'grab';
    // si bajo el dedo hay algo volando, ese toque es un disparo, no un viaje
    if (fueToque && !blancoEn(ev.clientX, ev.clientY)) {
      const id = tocado(ev);
      if (id) viajar(id);
      else if (meta) volver();
    }
    pedir();
  };
  const cancelar = () => { arrastre = null; lienzo.style.cursor = 'grab'; };
  const salir = () => { raton = { x: 0, y: 0 }; pedir(); };
  lienzo.addEventListener('pointerdown', abajo);
  lienzo.addEventListener('pointermove', mover);
  lienzo.addEventListener('pointerup', arriba);
  lienzo.addEventListener('pointercancel', cancelar);
  lienzo.addEventListener('pointerleave', salir);

  // Solo dibuja mientras el panel está a la vista
  const dejarDeVer = vigilarVista(contenedor, (visto) => {
    visible = visto;
    if (visible) { anterior = 0; pedir(); }
    else if (meta || viaje) {
      // al salir de pantalla vuelve a la vista general para la próxima vez
      window.clearTimeout(regreso);
      viaje = null;
      meta = null;
      escaneo = chispa = -1;
      mostrar(null);
      alViajar(null);
    }
  }, { threshold: 0.02 });
  const tamano = new ResizeObserver(() => { medir(); pedir(); });
  tamano.observe(contenedor);
  // Pausa de la barra y cambio de idioma
  const atributos = new MutationObserver(() => { anterior = 0; pedir(); });
  atributos.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento', 'lang'] });
  mapaTierra(() => pedir());

  medir();
  const lista = preparar(renderer, escena, camara, () => viva).then((ok) => {
    compilada = ok;
    pedir();
    return ok;
  });

  const api: Sistema = {
    lista,
    viajar: (id) => viajar(id),
    volver: () => volver(),
    destruir: () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(regreso);
      viva = false;
      dejarDeVer();
      tamano.disconnect();
      atributos.disconnect();
      lienzo.removeEventListener('pointerdown', abajo);
      lienzo.removeEventListener('pointermove', mover);
      lienzo.removeEventListener('pointerup', arriba);
      lienzo.removeEventListener('pointercancel', cancelar);
      lienzo.removeEventListener('pointerleave', salir);
      visible = false;
      [sol, luna, ...planetas.map((p) => p.cuerpo), ...lunas.map((l) => l.cuerpo)].forEach((c) => c.destruir());
      desechar.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
  // Para revisar el comportamiento desde la consola
  (lienzo as unknown as Record<string, unknown>).__sistema = {
    ...api,
    estado: () => ({ meta, viaje: viaje ? viaje.t : null, escaneo, encontrado, enfo: cam.enfo, corre: cam.corre, az, elevacion, tiempo, distBase }),
    // avanza `veces` pasos (el viaje y las órbitas) y pinta el último
    dibujar: (dt = 0.016, veces = 1) => {
      for (let i = 0; i < veces; i++) {
        if (!pausado()) tiempo += dt;
        actualizar(dt, pausado());
      }
      renderer.render(escena, camara);
      colocarEtiquetas();
    },
  };
  return api;
}
