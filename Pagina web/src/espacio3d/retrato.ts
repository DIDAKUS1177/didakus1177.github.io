// El retrato del inicio en 3D: un anillo de partículas inclinado gira alrededor
// de la foto, como los de Saturno, y cuatro emblemas (ingeniería de datos,
// automatización, integridad de activos y analítica) van en órbita con él.
// La foto sigue siendo la imagen de la página: esta escena se dibuja encima, en
// un lienzo transparente, y un disco invisible del tamaño de la foto tapa lo que
// pasa por detrás. Al cargar, las partículas llegan en remolino y forman el anillo.
// Unidades: el radio de la foto vale 1.
import * as THREE from 'three';
import { crearMedidor, crearRender, preparar, prepararEntorno, vigilarVista } from './comun';

type Opciones = {
  contenedor: HTMLElement;
  /** Radio de la foto en píxeles para un ancho dado del contenedor. */
  radioFoto: (ancho: number) => number;
  etiqueta: () => HTMLElement | null;
  nombres: () => string[];
  pausado: () => boolean;
};

const FOV = 28;
// cuánto se ve el anillo desde arriba: así el emblema de adelante pasa por debajo
// de la cara y no encima
const INCLINACION = 0.48;
const LADEO = -0.3;              // el anillo va un poco cruzado
const ORBITA = 1.95;             // radio de la órbita de los emblemas
const TAMANO_EMBLEMA = 0.34;
// El anillo tiene tres bandas con huecos entre ellas, como los de Saturno
const BANDAS = [
  { desde: 1.3, hasta: 1.52, peso: 0.2, brillo: 0.55 },
  { desde: 1.6, hasta: 1.98, peso: 0.52, brillo: 1 },
  { desde: 2.06, hasta: 2.34, peso: 0.28, brillo: 0.75 },
];
const TONOS = {
  claro: { a: '#1d4ed8', b: '#0f766e', linea: '#475569' },
  oscuro: { a: '#60a5fa', b: '#5eead4', linea: '#93c5fd' },
};

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const salida = (t: number) => 1 - Math.pow(1 - limitar(t, 0, 1), 3);
const oscuro = () => document.documentElement.classList.contains('dark');

export function crearRetrato({ contenedor, radioFoto, etiqueta, nombres, pausado }: Opciones): { destruir: () => void; lista: Promise<void> } | null {
  const renderer = crearRender({ antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!renderer) return null;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tactil ? 1.5 : 2));
  const lienzo = renderer.domElement;
  lienzo.className = 'absolute inset-0 w-full h-full';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.prepend(lienzo);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const desechar: { dispose: () => void }[] = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { desechar.push(x); return x; };

  const entorno = guardar(prepararEntorno(renderer));
  escena.environmentIntensity = 0.55;
  const clave = new THREE.DirectionalLight(0xfff4e6, 2.2);
  clave.position.set(-4, 6, 7);
  const contra = new THREE.DirectionalLight(0x7aa4ff, 1.3);
  contra.position.set(5, 2, -4);
  escena.add(clave, contra, new THREE.HemisphereLight(0xdbe6ff, 0x334155, 0.9));

  // El disco que tapa lo que pasa por detrás de la foto: solo escribe profundidad
  const tapa = new THREE.Mesh(
    guardar(new THREE.CircleGeometry(1, 96)),
    guardar(new THREE.MeshBasicMaterial({ colorWrite: false })),
  );
  tapa.renderOrder = -1;
  escena.add(tapa);

  // El plano del anillo, inclinado y ladeado; se mece un poco con el tiempo y el ratón
  const ladeo = new THREE.Group();
  const plano = new THREE.Group();
  ladeo.add(plano);
  escena.add(ladeo);

  // --- Partículas ---------------------------------------------------------------
  const cantidad = tactil || contenedor.clientWidth < 420 ? 2300 : 4200;
  const radio = new Float32Array(cantidad);
  const angulo = new Float32Array(cantidad);
  const alto = new Float32Array(cantidad);
  const tam = new Float32Array(cantidad);
  const tono = new Float32Array(cantidad);
  const brillo = new Float32Array(cantidad);
  const inicio = new Float32Array(cantidad);
  const lejos = new Float32Array(cantidad * 3);
  const posicion = new Float32Array(cantidad * 3);   // three la pide; el sombreador no la usa
  const azar = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  for (let i = 0; i < cantidad; i++) {
    let u = azar();
    const banda = BANDAS.find((b) => (u -= b.peso) < 0) ?? BANDAS[1];
    radio[i] = banda.desde + (banda.hasta - banda.desde) * Math.pow(azar(), 0.9);
    angulo[i] = azar() * Math.PI * 2;
    alto[i] = (azar() - 0.5) * 0.06;
    const chispa = azar() > 0.97;
    tam[i] = chispa ? 1.7 + azar() * 1.1 : 0.45 + azar() * 0.8;
    tono[i] = chispa ? 0.97 : azar() * 0.9;
    brillo[i] = chispa ? 1 : banda.brillo * (0.55 + azar() * 0.45);
    inicio[i] = azar();
    // Antes de la entrada, cada partícula está suelta lejos de la foto
    const t = azar() * Math.PI * 2;
    const f = Math.acos(2 * azar() - 1);
    const r = 3 + azar() * 2.6;
    lejos[i * 3] = Math.sin(f) * Math.cos(t) * r;
    lejos[i * 3 + 1] = Math.cos(f) * r * 0.75;
    lejos[i * 3 + 2] = Math.min(Math.sin(f) * Math.sin(t) * r, 2.5);
  }
  const geoPuntos = guardar(new THREE.BufferGeometry());
  geoPuntos.setAttribute('position', new THREE.BufferAttribute(posicion, 3));
  geoPuntos.setAttribute('aRadio', new THREE.BufferAttribute(radio, 1));
  geoPuntos.setAttribute('aAng', new THREE.BufferAttribute(angulo, 1));
  geoPuntos.setAttribute('aAlto', new THREE.BufferAttribute(alto, 1));
  geoPuntos.setAttribute('aTam', new THREE.BufferAttribute(tam, 1));
  geoPuntos.setAttribute('aTono', new THREE.BufferAttribute(tono, 1));
  geoPuntos.setAttribute('aBrillo', new THREE.BufferAttribute(brillo, 1));
  geoPuntos.setAttribute('aInicio', new THREE.BufferAttribute(inicio, 1));
  geoPuntos.setAttribute('aLejos', new THREE.BufferAttribute(lejos, 3));
  geoPuntos.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 6);

  const uPuntos = {
    uTiempo: { value: 0 },
    uEntrada: { value: 0 },
    uPx: { value: 1 },
    uColorA: { value: new THREE.Color() },
    uColorB: { value: new THREE.Color() },
    uBlanco: { value: 0 },
    uOpacidad: { value: 1 },
  };
  const matPuntos = guardar(new THREE.ShaderMaterial({
    uniforms: uPuntos,
    vertexShader: /* glsl */ `
      attribute float aRadio;
      attribute float aAng;
      attribute float aAlto;
      attribute float aTam;
      attribute float aTono;
      attribute float aBrillo;
      attribute float aInicio;
      attribute vec3 aLejos;
      uniform float uTiempo;
      uniform float uEntrada;
      uniform float uPx;
      varying float vTono;
      varying float vBrillo;
      varying float vLlegada;
      void main() {
        vBrillo = aBrillo;
        // las de adentro van más rápido (como en una órbita de verdad)
        float w = 0.62 * pow(aRadio, -1.5);
        float k = clamp((uEntrada - aInicio * 0.42) / 0.58, 0.0, 1.0);
        k = 1.0 - pow(1.0 - k, 3.0);
        float ang = aAng + uTiempo * w + (1.0 - k) * 2.8;   // remolino de entrada
        vec3 orbita = vec3(cos(ang) * aRadio, aAlto, sin(ang) * aRadio);
        vec4 mv = modelViewMatrix * vec4(mix(aLejos, orbita, k), 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aTam * uPx / -mv.z;
        vTono = aTono;
        vLlegada = k;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uBlanco;
      uniform float uOpacidad;
      varying float vTono;
      varying float vBrillo;
      varying float vLlegada;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.08, d);
        vec3 c = mix(uColorA, uColorB, smoothstep(0.15, 0.85, vTono));
        c = mix(c, vec3(1.0), step(0.95, vTono) * uBlanco);
        gl_FragColor = vec4(c, a * vBrillo * uOpacidad * (0.3 + 0.7 * vLlegada));
      }`,
    transparent: true,
    depthWrite: false,
  }));
  const puntos = new THREE.Points(geoPuntos, matPuntos);
  puntos.frustumCulled = false;
  plano.add(puntos);

  // La órbita de los emblemas, punteada
  const geoOrbita = guardar(new THREE.BufferGeometry().setFromPoints(
    Array.from({ length: 161 }, (_, i) => {
      const a = (i / 160) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * ORBITA, 0, Math.sin(a) * ORBITA);
    }),
  ));
  const matOrbita = guardar(new THREE.LineDashedMaterial({ dashSize: 0.05, gapSize: 0.07, transparent: true, opacity: 0 }));
  const orbita = new THREE.Line(geoOrbita, matOrbita);
  orbita.computeLineDistances();
  plano.add(orbita);

  // --- Emblemas -----------------------------------------------------------------
  const material = (color: string, p: THREE.MeshStandardMaterialParameters = {}) =>
    guardar(new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.42, ...p }));
  const pieza = (geo: THREE.BufferGeometry, mat: THREE.Material, padre: THREE.Object3D) => {
    const m = new THREE.Mesh(guardar(geo), mat);
    padre.add(m);
    return m;
  };

  // Ingeniería de datos: el cilindro de una base de datos
  const datos = new THREE.Group();
  {
    const cuerpo = material('#3b82f6');
    const borde = material('#bfdbfe', { metalness: 0.2 });
    for (let i = 0; i < 3; i++) {
      const y = -0.34 + i * 0.34;
      pieza(new THREE.CylinderGeometry(0.5, 0.5, 0.26, 40), cuerpo, datos).position.y = y;
      const aro = pieza(new THREE.TorusGeometry(0.5, 0.028, 8, 48), borde, datos);
      aro.rotation.x = Math.PI / 2;
      aro.position.y = y + 0.13;
    }
  }

  // Automatización: un engranaje que gira sobre su eje
  const automatizacion = new THREE.Group();
  const rueda = new THREE.Group();
  {
    const forma = new THREE.Shape();
    const dientes = 9;
    for (let i = 0; i < dientes * 2; i++) {
      const r = i % 2 === 0 ? 0.58 : 0.45;
      const a0 = (i / (dientes * 2)) * Math.PI * 2;
      const a1 = ((i + 1) / (dientes * 2)) * Math.PI * 2;
      if (i === 0) forma.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
      else forma.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
      forma.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    }
    forma.closePath();
    const hueco = new THREE.Path();
    hueco.absarc(0, 0, 0.17, 0, Math.PI * 2, true);
    forma.holes.push(hueco);
    const geo = new THREE.ExtrudeGeometry(forma, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 18 });
    geo.center();
    pieza(geo, material('#14b8a6'), rueda);
    automatizacion.add(rueda);
  }

  // Integridad de activos: un tanque de almacenamiento con su faja y una boquilla
  const integridad = new THREE.Group();
  {
    const acero = material('#cbd5e1', { metalness: 0.65, roughness: 0.28 });
    pieza(new THREE.CylinderGeometry(0.46, 0.46, 0.66, 40), acero, integridad);
    const techo = pieza(new THREE.SphereGeometry(0.46, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2), acero, integridad);
    techo.scale.y = 0.36;
    techo.position.y = 0.33;
    const faja = pieza(new THREE.TorusGeometry(0.47, 0.04, 8, 48), material('#f59e0b', { metalness: 0.3 }), integridad);
    faja.rotation.x = Math.PI / 2;
    faja.position.y = -0.06;
    const boquilla = pieza(new THREE.CylinderGeometry(0.075, 0.075, 0.26, 16), acero, integridad);
    boquilla.rotation.z = Math.PI / 2;
    boquilla.position.set(0.54, -0.2, 0);
  }

  // Analítica: tres barras que crecen
  const analitica = new THREE.Group();
  {
    const colores = ['#7c3aed', '#8b5cf6', '#a78bfa'];
    [0.42, 0.7, 1].forEach((h, i) => {
      const barra = pieza(new THREE.BoxGeometry(0.24, h, 0.24), material(colores[i]), analitica);
      barra.position.set(-0.32 + i * 0.32, -0.5 + h / 2, 0);
    });
    pieza(new THREE.BoxGeometry(1.02, 0.05, 0.4), material('#64748b'), analitica).position.y = -0.53;
  }

  const emblemas = [datos, automatizacion, integridad, analitica].map((grupo, i) => {
    escena.add(grupo);
    // el primero empieza al frente (en la parte de abajo del anillo)
    return { grupo, fase: Math.PI / 2 + (i * Math.PI) / 2 };
  });

  // --- Medidas -----------------------------------------------------------------
  let ancho = 1;
  let altoPx = 1;
  let radioPx = 1;
  const medir = () => {
    ancho = contenedor.clientWidth || 1;
    altoPx = contenedor.clientHeight || 1;
    radioPx = Math.max(1, radioFoto(ancho));
    renderer.setSize(ancho, altoPx, false);
    camara.aspect = ancho / altoPx;
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    // a la distancia de la foto, un radio de foto mide lo mismo que en la página
    camara.position.set(0, 0, altoPx / radioPx / (2 * t));
    camara.lookAt(0, 0, 0);
    camara.updateProjectionMatrix();
    uPuntos.uPx.value = ((altoPx * renderer.getPixelRatio()) / (2 * t)) * 0.034;
  };

  const tema = () => {
    const o = oscuro();
    const t = o ? TONOS.oscuro : TONOS.claro;
    uPuntos.uColorA.value.set(t.a);
    uPuntos.uColorB.value.set(t.b);
    uPuntos.uBlanco.value = o ? 1 : 0;
    uPuntos.uOpacidad.value = o ? 0.9 : 0.85;
    // En oscuro las partículas brillan (se suman); en claro se pintan encima
    matPuntos.blending = o ? THREE.AdditiveBlending : THREE.NormalBlending;
    matPuntos.needsUpdate = true;
    matOrbita.color.set(t.linea);
  };

  // --- Estado y dibujo ------------------------------------------------------------
  let tiempo = 0;
  let entrada = pausado() ? 1 : 0;
  let raton = { x: 0, y: 0 };
  let suave = { x: 0, y: 0 };
  let textoEtiqueta = '';
  const medidor = guardar(crearMedidor());
  const local = new THREE.Vector3();
  const v = new THREE.Vector3();

  const actualizar = (dt: number) => {
    entrada = Math.min(1, entrada + dt / 2.6);
    suave.x += (raton.x - suave.x) * Math.min(1, dt * 3);
    suave.y += (raton.y - suave.y) * Math.min(1, dt * 3);
    ladeo.rotation.z = LADEO + Math.sin(tiempo * 0.21) * 0.05 - suave.x * 0.1;
    plano.rotation.x = INCLINACION + Math.sin(tiempo * 0.17) * 0.04 + suave.y * 0.08;
    escena.updateMatrixWorld(true);
    uPuntos.uTiempo.value = tiempo;
    uPuntos.uEntrada.value = entrada;
    matOrbita.opacity = salida((entrada - 0.5) / 0.5) * (oscuro() ? 0.38 : 0.32);

    // Los emblemas llegan desde afuera, uno tras otro, y luego dan la vuelta
    let frente = -1;
    let zMax = -Infinity;
    emblemas.forEach((e, i) => {
      const a = e.fase + tiempo * 0.24;
      local.set(Math.cos(a) * ORBITA, 0, Math.sin(a) * ORBITA).applyMatrix4(plano.matrixWorld);
      const k = salida((entrada - 0.3 - i * 0.1) / 0.45);
      e.grupo.position.copy(local).multiplyScalar(1 + (1 - k) * 1.6);
      e.grupo.scale.setScalar(TAMANO_EMBLEMA * Math.max(0.001, k));
      e.grupo.rotation.set(0.32, tiempo * 0.6 + i * 1.3, 0);
      if (local.z > zMax) { zMax = local.z; frente = i; }
    });
    // el engranaje se balancea de frente y gira sobre su eje
    automatizacion.rotation.set(0.25, Math.sin(tiempo * 0.5) * 0.55, 0);
    rueda.rotation.z = -tiempo * 1.1;

    // El nombre del emblema que pasa por delante
    const el = etiqueta();
    if (el && frente >= 0) {
      const texto = nombres()[frente] ?? '';
      if (texto !== textoEtiqueta) { el.textContent = texto; textoEtiqueta = texto; }
      const maximo = ORBITA * Math.cos(plano.rotation.x);
      const op = limitar((zMax / maximo - 0.8) / 0.16, 0, 1) * salida((entrada - 0.75) / 0.25);
      v.copy(emblemas[frente].grupo.position).project(camara);
      const x = (v.x * 0.5 + 0.5) * ancho;
      const y = (-v.y * 0.5 + 0.5) * altoPx;
      const { w } = medidor.de(el);
      const cerca = camara.position.z / (camara.position.z - zMax);
      el.style.transform = `translate(${limitar(x - w / 2, 4, ancho - w - 4).toFixed(1)}px, ${(y + radioPx * TAMANO_EMBLEMA * 0.62 * cerca + 2).toFixed(1)}px)`;
      el.style.opacity = op.toFixed(3);
    }
  };

  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  const cuadro = (ms: number) => {
    raf = 0;
    if (!visible) return;
    const dt = anterior ? limitar((ms - anterior) / 1000, 0.001, 0.05) : 0.016;
    anterior = ms;
    const quieto = pausado();
    if (quieto) entrada = 1;
    else tiempo += dt;
    actualizar(quieto ? 0 : dt);
    renderer.render(escena, camara);
    if (!quieto) pedir();
    else anterior = 0;
  };
  const pedir = () => { if (!raf && visible && compilada) raf = requestAnimationFrame(cuadro); };
  medidor.alCambiar = pedir;

  // El ratón sobre el inicio inclina un poco el anillo
  const zona = contenedor.closest('section') ?? document.body;
  const mover = (ev: PointerEvent) => {
    if (ev.pointerType !== 'mouse') return;
    const caja = zona.getBoundingClientRect();
    raton = { x: (ev.clientX - caja.left) / caja.width - 0.5, y: (ev.clientY - caja.top) / caja.height - 0.5 };
  };
  const salir = () => { raton = { x: 0, y: 0 }; };
  zona.addEventListener('pointermove', mover as EventListener);
  zona.addEventListener('pointerleave', salir);

  const dejarDeVer = vigilarVista(contenedor, (visto) => {
    visible = visto;
    if (visible) { anterior = 0; pedir(); }
  });
  const tamano = new ResizeObserver(() => { medir(); pedir(); });
  tamano.observe(contenedor);
  const atributos = new MutationObserver(() => { tema(); anterior = 0; pedir(); });
  atributos.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-movimiento', 'lang'] });

  medir();
  tema();
  const lista = preparar(renderer, escena, camara, () => viva, entorno).then((ok) => { compilada = ok; pedir(); });

  const destruir = () => {
    cancelAnimationFrame(raf);
    viva = false;
    visible = false;
    dejarDeVer();
    tamano.disconnect();
    atributos.disconnect();
    zona.removeEventListener('pointermove', mover as EventListener);
    zona.removeEventListener('pointerleave', salir);
    desechar.forEach((d) => d.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    lienzo.remove();
  };
  // Para revisar desde la consola
  (lienzo as unknown as Record<string, unknown>).__retrato = {
    estado: () => ({ tiempo, entrada, cantidad }),
    entrada: (e: number) => { entrada = e; },
    dibujar: (dt = 0.05, veces = 1) => {
      for (let i = 0; i < veces; i++) { tiempo += dt; actualizar(dt); }
      renderer.render(escena, camara);
    },
  };
  return { destruir, lista };
}
