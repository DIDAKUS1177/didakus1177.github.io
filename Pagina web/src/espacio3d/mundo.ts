// El globo de «Dónde he trabajado»: la Tierra con México, Colombia y España
// encendidos, un punto por ciudad, las rutas entre los tres países y la nave que
// las recorre. Las etiquetas son de la página (HTML); aquí solo se colocan. Al elegir
// un país la cámara viaja con la nave: se aleja del globo, sigue el arco y baja.
// El mapa (public/planetas/mundo.png) lo genera _tools/planetas/mascara_tierra.py
// con un canal para la tierra, otro para los tres países y otro para las fronteras.
import * as THREE from 'three';
import { crearMedidor, crearMirada, crearRender, preparar, prepararEntorno, vigilarVista } from './comun';
import { crearNave } from './nave';
import { blancoEn } from '../Combate';
import type { Pais } from './destinos';

export type Region = 'todos' | Pais;
/** `lista` se cumple cuando el globo ya se puede ver; da false si se cerró antes. */
export type Mundo = { ver: (region: Region) => void; destruir: () => void; lista: Promise<boolean> };

export const CIUDADES: Record<string, [number, number]> = { // latitud, longitud
  'Madrid': [40.4168, -3.7038],
  'Ciudad de México': [19.4326, -99.1332],
  'Chiapas': [16.7531, -93.1156],   // Tuxtla Gutiérrez
  'Bogotá': [4.711, -74.0721],
  'Sogamoso': [5.7145, -72.9339],
  'Paipa': [5.7799, -73.1183],
  'Palmira': [3.5394, -76.3036],
};

export const COLOR_PAIS: Record<Pais, string> = { 'España': '#f87171', 'México': '#34d399', 'Colombia': '#fbbf24' };

// Cómo se mira cada país (latitud, longitud, distancia) y su recuadro para el clic.
// «bajo»: en celular su cartel va debajo del país (si no, encima), para no taparlo.
const VISTAS: Record<Pais, { lat: number; lon: number; dist: number; caja: [number, number, number, number]; bajo?: boolean }> = {
  'México': { lat: 23, lon: -102, dist: 2.35, caja: [14, 33, -118, -86] },
  'Colombia': { lat: 4.6, lon: -74, dist: 1.72, caja: [-4.5, 13, -79.5, -66.5], bajo: true },
  'España': { lat: 39.8, lon: -4, dist: 1.74, caja: [36, 44, -9.6, 3.6] },
};
const GENERAL = { lat: 22, lon: -52 };
const RUTA: Pais[] = ['Colombia', 'México', 'España'];

const aVector = (lat: number, lon: number, r = 1) => {
  const a = THREE.MathUtils.degToRad(lat), o = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)).multiplyScalar(r);
};
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
type Lugar = { lat: number; lon: number; dist: number };

type Opciones = {
  contenedor: HTMLElement;
  etiqueta: (clave: string) => HTMLElement | null;
  linea: (clave: string) => SVGLineElement | null;
  ciudades: { nombre: string; pais: Pais }[];
  pausado: () => boolean;
  alElegir: (pais: Pais) => void;
};

export function crearMundo({ contenedor, etiqueta, linea, ciudades, pausado, alElegir }: Opciones): Mundo | null {
  const renderer = crearRender({ antialias: true, alpha: true });
  if (!renderer) return null;
  const tactil = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tactil ? 1.6 : 2));
  const lienzo = renderer.domElement;
  lienzo.className = 'absolute inset-0 w-full h-full cursor-grab';
  lienzo.style.touchAction = 'pan-y';
  lienzo.setAttribute('aria-hidden', 'true');
  contenedor.appendChild(lienzo);

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
  const desechar: { dispose: () => void }[] = [];
  const guardar = <T extends { dispose: () => void }>(x: T) => { desechar.push(x); return x; };

  const entorno = guardar(prepararEntorno(renderer));
  escena.environmentIntensity = 0.6;
  const sol = new THREE.DirectionalLight(0xfff2dd, 2);
  sol.position.set(-2, 3, 4);
  escena.add(sol, new THREE.HemisphereLight(0x9db4ff, 0x24160f, 0.6));

  // --- El globo -----------------------------------------------------------------
  const globo = new THREE.Group();
  escena.add(globo);
  const mapa = guardar(new THREE.TextureLoader().load('/planetas/mundo.png', () => pedir()));
  mapa.wrapS = THREE.RepeatWrapping;
  mapa.anisotropy = 8;
  const colores = (['España', 'México', 'Colombia'] as Pais[]).map((p) => new THREE.Color(COLOR_PAIS[p]));
  const uGlobo = { uMapa: { value: mapa }, uTiempo: { value: 0 }, uFoco: { value: 0 }, uColores: { value: colores } };
  const matGlobo = guardar(new THREE.ShaderMaterial({
    uniforms: uGlobo,
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPosW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vPosW = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMapa; uniform float uTiempo; uniform float uFoco; uniform vec3 uColores[3];
      varying vec2 vUv; varying vec3 vNormalW; varying vec3 vPosW;
      void main() {
        vec3 m = texture2D(uMapa, vUv).rgb;
        float at = fwidth(m.r) * 0.7 + 0.002, ap = fwidth(m.g) * 0.7 + 0.002;
        float tierra = smoothstep(0.5 - at, 0.5 + at, m.r);
        float pais = smoothstep(0.5 - ap, 0.5 + ap, m.g);
        float borde = smoothstep(0.2, 0.65, m.b);
        vec2 grados = vec2((vUv.x - 0.5) * 360.0, (vUv.y - 0.5) * 180.0);
        float cual = grados.x > -20.0 ? 0.0 : (grados.x < -84.0 ? 1.0 : 2.0);
        vec3 cPais = cual < 0.5 ? uColores[0] : (cual < 1.5 ? uColores[1] : uColores[2]);
        float activo = (uFoco < -0.5 || abs(uFoco - cual) < 0.5) ? 1.0 : 0.3;

        // mar profundo con meridianos y paralelos finos
        vec2 g = grados / 15.0;
        vec2 r = abs(fract(g - 0.5) - 0.5) / max(fwidth(g), vec2(0.0001));
        float rejilla = 1.0 - clamp(min(r.x, r.y), 0.0, 1.0);
        vec3 col = mix(vec3(0.025, 0.075, 0.17), vec3(0.10, 0.25, 0.45), rejilla * 0.55 * (1.0 - tierra));
        col = mix(col, vec3(0.15, 0.25, 0.40), tierra);
        col = mix(col, cPais * (0.82 + 0.08 * sin(uTiempo * 2.0)), pais * activo);
        col = mix(col, vec3(0.45, 0.63, 0.92), borde * (1.0 - pais) * 0.6);
        col = mix(col, vec3(1.0), borde * pais * 0.7);

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vPosW);
        float luz = 0.6 + 0.5 * max(dot(N, normalize(vec3(-0.45, 0.55, 0.75))), 0.0);
        col *= mix(luz, 1.05, pais * activo);
        float filo = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
        col += vec3(0.22, 0.52, 1.0) * filo * 0.75;
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  uGlobo.uFoco.value = -1;
  // phiStart = -PI/2 deja el meridiano 0 mirando a +Z
  globo.add(new THREE.Mesh(guardar(new THREE.SphereGeometry(1, 128, 96, -Math.PI / 2)), matGlobo));

  const atmosfera = new THREE.Mesh(
    guardar(new THREE.SphereGeometry(1.07, 64, 48)),
    guardar(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide,
      vertexShader: /* glsl */ `
        varying vec3 vPosW;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vPosW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vPosW;
        void main() {
          float g = clamp(-dot(normalize(vPosW), normalize(cameraPosition - vPosW)) * 3.2, 0.0, 1.0);
          gl_FragColor = vec4(0.3, 0.62, 1.0, pow(g, 1.6) * 0.9);
        }`,
    })),
  );
  escena.add(atmosfera);

  // --- Estrellas tenues ----------------------------------------------------------
  const nEstrellas = 420;
  const posEstrellas = new Float32Array(nEstrellas * 3);
  for (let i = 0; i < nEstrellas; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(30 + Math.random() * 20);
    v.z = -Math.abs(v.z); // solo por detrás del globo
    posEstrellas.set([v.x, v.y, v.z], i * 3);
  }
  const geoEstrellas = guardar(new THREE.BufferGeometry());
  geoEstrellas.setAttribute('position', new THREE.BufferAttribute(posEstrellas, 3));
  escena.add(new THREE.Points(geoEstrellas, guardar(new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.55 }))));

  // --- Puntos de ciudad ------------------------------------------------------------
  const geoPunto = guardar(new THREE.SphereGeometry(1, 16, 12));
  const geoAro = guardar(new THREE.RingGeometry(0.72, 1, 40));
  const blanco = guardar(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const puntos = ciudades.filter((c) => CIUDADES[c.nombre]).map((c) => {
    const [lat, lon] = CIUDADES[c.nombre];
    const sitio = new THREE.Group();
    sitio.position.copy(aVector(lat, lon, 1.002));
    sitio.lookAt(sitio.position.clone().multiplyScalar(2));
    const punto = new THREE.Mesh(geoPunto, blanco);
    const matAro = guardar(new THREE.MeshBasicMaterial({ color: COLOR_PAIS[c.pais], transparent: true, depthWrite: false }));
    const aro = new THREE.Mesh(geoAro, matAro);
    sitio.add(punto, aro);
    globo.add(sitio);
    return { ...c, punto, aro, matAro, fase: Math.random(), lat, lon };
  });

  const centroDe = (pais: Pais) => {
    const suyas = puntos.filter((p) => p.pais === pais);
    const v = new THREE.Vector3();
    suyas.forEach((p) => v.add(aVector(p.lat, p.lon)));
    return suyas.length ? v.normalize() : aVector(VISTAS[pais].lat, VISTAS[pais].lon);
  };

  // --- Rutas entre países -----------------------------------------------------------
  const uRuta = { uTiempo: { value: 0 }, uAlfa: { value: 1 } };
  const matRuta = guardar(new THREE.ShaderMaterial({
    uniforms: uRuta, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTiempo; uniform float uAlfa; varying vec2 vUv;
      void main() {
        float d = fract(vUv.x * 18.0 - uTiempo * 0.9);
        float trazo = smoothstep(0.0, 0.12, d) * (1.0 - smoothstep(0.5, 0.62, d));
        float puntas = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.08, 1.0 - vUv.x);
        gl_FragColor = vec4(0.62, 0.95, 1.0, (0.18 + 0.82 * trazo) * puntas * uAlfa);
      }`,
  }));
  const curvas = RUTA.map((desde, i) => {
    const a = centroDe(desde), b = centroDe(RUTA[(i + 1) % RUTA.length]);
    const angulo = a.angleTo(b);
    const eje = a.clone().cross(b).normalize();
    const alto = 0.05 + 0.2 * (angulo / Math.PI);
    const curva = new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, k) => {
      const t = k / 32;
      return a.clone().applyAxisAngle(eje, angulo * t).multiplyScalar(1.004 + alto * Math.sin(Math.PI * t));
    }));
    globo.add(new THREE.Mesh(guardar(new THREE.TubeGeometry(curva, 90, 0.0036, 6)), matRuta));
    return curva;
  });

  const nave = crearNave();
  const vehiculo = new THREE.Group();
  vehiculo.add(nave.grupo);
  globo.add(vehiculo);
  let recorrido = 0; // vueltas de la nave: cada tramo entero es un país más
  let ronda = 0;     // de 0 (va por la ruta) a 1 (da vueltas sobre un país)
  let rondado: Pais = 'Colombia';
  const base = new THREE.Matrix4();
  const delante = new THREE.Vector3(), lado = new THREE.Vector3(), arriba = new THREE.Vector3();
  const norte = new THREE.Vector3(), este = new THREE.Vector3(), hacia = new THREE.Vector3(), sitio = new THREE.Vector3();
  const moverNave = (reves = false) => {
    const vuelta = ((recorrido % curvas.length) + curvas.length) % curvas.length;
    const curva = curvas[Math.floor(vuelta)];
    curva.getPointAt(vuelta % 1, vehiculo.position);
    curva.getTangentAt(vuelta % 1, delante);
    if (reves) delante.negate();
    if (ronda > 0) {
      // un círculo sobre el país, a poca altura y del tamaño de lo que se ve
      const v = VISTAS[rondado];
      const centro = aVector(v.lat, v.lon);
      norte.set(0, 1, 0).addScaledVector(centro, -centro.y).normalize();
      este.crossVectors(norte, centro);
      const a = tiempo * 0.55, r = 0.13 * (v.dist - 1);
      sitio.copy(centro).addScaledVector(este, Math.cos(a) * r).addScaledVector(norte, Math.sin(a) * r * 0.8).normalize().multiplyScalar(1.035);
      hacia.copy(este).multiplyScalar(-Math.sin(a)).addScaledVector(norte, Math.cos(a) * 0.8).normalize();
      vehiculo.position.lerp(sitio, ronda);
      delante.lerp(hacia, ronda).normalize();
    }
    arriba.copy(vehiculo.position).normalize();
    lado.crossVectors(arriba, delante).normalize();
    arriba.crossVectors(delante, lado);
    vehiculo.quaternion.setFromRotationMatrix(base.makeBasis(delante, lado, arriba));
  };

  // --- Cámara y vistas ------------------------------------------------------------------
  let ancho = 1;
  let alto = 1;
  let distGeneral = 4;
  let region: Region = 'todos';
  const actual = { lat: GENERAL.lat + 18, lon: GENERAL.lon - 70, dist: 5 }; // entra girando
  const extra = { lat: 0, lon: 0, vel: 0 };                                  // lo que se arrastra
  let tiempo = 0;
  let empezo = false;                                                        // la entrada espera a que se vea
  const mirada = crearMirada(contenedor);
  // Viaje en curso: de dónde salió la cámara y qué parte de la ruta hace la nave
  let viaje: { desde: Lugar; t: number; dur: number; salto: number; nave: number; tramo: number } | null = null;

  const medir = () => {
    ancho = contenedor.clientWidth || 1;
    alto = contenedor.clientHeight || 1;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    const medio = Math.atan(t * Math.min(1, camara.aspect) * 0.86);
    distGeneral = 1 / Math.sin(medio);
  };

  const meta = () => {
    if (region === 'todos') {
      return { lat: GENERAL.lat, lon: GENERAL.lon + (pausado() ? 0 : Math.sin(tiempo * 0.22) * 16), dist: distGeneral };
    }
    const v = VISTAS[region];
    // en pantallas angostas hace falta alejarse un poco más
    return { lat: v.lat, lon: v.lon, dist: 1 + (v.dist - 1) * (camara.aspect < 1 ? 1.45 : 1) };
  };

  // Un punto del camino más corto entre dos lugares, sin despegarse de la superficie
  const eje = new THREE.Vector3(), rumbo = new THREE.Vector3();
  const enMedio = (a: Lugar, b: Lugar, s: number) => {
    rumbo.copy(aVector(a.lat, a.lon));
    const fin = aVector(b.lat, b.lon);
    const angulo = rumbo.angleTo(fin);
    if (angulo > 0.001) rumbo.applyAxisAngle(eje.crossVectors(rumbo, fin).normalize(), angulo * s);
    return { lat: THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(rumbo.y, -1, 1))), lon: THREE.MathUtils.radToDeg(Math.atan2(rumbo.x, rumbo.z)) };
  };

  const actualizar = (dt: number, quieto: boolean) => {
    const m = meta();
    if (quieto) { viaje = null; empezo = true; } else mirada.avanzar(dt, !!arrastre);
    empezo ||= mirada.visto() > 0.35;
    let ida = 1;
    if (viaje) {
      viaje.t = Math.min(1, viaje.t + dt / viaje.dur);
      ida = suave(viaje.t);
      const { lat, lon } = enMedio(viaje.desde, m, ida);
      actual.lat = lat;
      actual.lon = lon;
      // la distancia en escala logarítmica, para que el acercamiento se sienta parejo
      actual.dist = Math.exp(THREE.MathUtils.lerp(Math.log(viaje.desde.dist), Math.log(m.dist), ida)) * (1 + viaje.salto * Math.sin(Math.PI * ida));
    } else if (empezo) {
      const k = quieto ? 1 : 1 - Math.exp(-dt * 3.2);
      actual.lat += (m.lat - actual.lat) * k;
      // por el lado corto: tras un viaje la longitud puede venir con una vuelta de más
      actual.lon += (THREE.MathUtils.euclideanModulo(m.lon - actual.lon + 180, 360) - 180) * k;
      actual.dist += (m.dist - actual.dist) * k;
    }
    if (!arrastre) {
      extra.lon += extra.vel;
      extra.vel *= 0.92;
    }
    // el ratón y el paso de la página lo mecen; de cerca, mucho menos
    const mece = Math.min(1, (actual.dist - 1) / 2.6) ** 2;
    const lat = THREE.MathUtils.clamp(actual.lat + extra.lat + (mirada.va.y * 5 + mirada.va.s * 14) * mece, -70, 70);
    const lon = actual.lon + extra.lon + mirada.va.x * 10 * mece;
    // girar primero en longitud y luego en latitud deja el norte arriba
    globo.rotation.set(THREE.MathUtils.degToRad(lat), THREE.MathUtils.degToRad(-lon), 0, 'XYZ');
    camara.position.set(0, 0, actual.dist);
    camara.lookAt(0, 0, 0);

    uGlobo.uTiempo.value = tiempo;
    uRuta.uTiempo.value = tiempo;
    uRuta.uAlfa.value += ((region === 'todos' ? 1 : 0.14) - uRuta.uAlfa.value) * (quieto ? 1 : Math.min(1, dt * 4));

    // los puntos conservan su tamaño en pantalla aunque se acerque la cámara
    const escala = (actual.dist - 1) / 3;
    puntos.forEach((p) => {
      const suyo = region === 'todos' || p.pais === region;
      p.punto.scale.setScalar(0.011 * escala + 0.0016);
      const pulso = quieto ? 0.4 : (tiempo * 0.7 + p.fase) % 1;
      p.aro.scale.setScalar((0.02 + 0.045 * pulso) * (escala + 0.15));
      p.matAro.opacity = (1 - pulso) * (suyo ? 1 : 0.35);
    });

    const reves = !!viaje && viaje.tramo < 0;
    if (quieto) {
      if (!recorrido) recorrido = 0.4;
      ronda = region === 'todos' ? 0 : 1;
      if (region !== 'todos') rondado = region;
    } else {
      if (viaje && region !== 'todos') recorrido = viaje.nave + viaje.tramo * ida;
      else if (region === 'todos') recorrido += dt * 0.17;
      // primero deja la ronda del país de donde sale; la del nuevo empieza al llegar
      if (!ronda && region !== 'todos') rondado = region;
      const llego = rondado === region && (!viaje || viaje.t > 0.8);
      ronda = THREE.MathUtils.clamp(ronda + (llego ? dt / 0.9 : -dt / 0.45), 0, 1);
    }
    if (viaje && viaje.t >= 1) viaje = null;
    moverNave(reves);
    vehiculo.scale.setScalar(0.05 * (0.35 + 0.65 * Math.min(1, escala)));
    nave.animar(tiempo, viaje ? 1 : 0.7);
  };

  // --- Etiquetas -----------------------------------------------------------------------
  const medidor = guardar(crearMedidor());
  const v = new THREE.Vector3();
  const enPantalla = (local: THREE.Vector3) => {
    v.copy(local).applyMatrix4(globo.matrixWorld);
    const alFrente = v.dot(camara.position) > v.lengthSq() * 1.04; // no está al otro lado
    v.project(camara);
    return { x: (v.x * 0.5 + 0.5) * ancho, y: (-v.y * 0.5 + 0.5) * alto, alFrente };
  };

  const colocar = () => {
    globo.updateMatrixWorld();
    camara.updateMatrixWorld();
    const llegando = !viaje || viaje.t > 0.68; // los rótulos del destino esperan al final del viaje
    const paises = (Object.keys(VISTAS) as Pais[]).map((p) => ({ clave: p as string, pos: centroDe(p), ver: region === 'todos' && llegando }));
    const lasCiudades = puntos.map((p) => ({ clave: p.nombre, pos: aVector(p.lat, p.lon), ver: region === p.pais && llegando }));
    const lista = [...paises, ...lasCiudades].map((d) => {
      const el = etiqueta(d.clave);
      const p = enPantalla(d.pos);
      const visible = d.ver && p.alFrente && p.x > 0 && p.x < ancho && p.y > 0 && p.y < alto;
      const { w, h } = el ? medidor.de(el) : { w: 100, h: 30 };
      const derecha = p.x > ancho / 2 - 1 ? 1 : -1;
      const sep = ancho < 500 ? 16 : 46;
      const vertical = ancho < 500 && region === 'todos' ? (VISTAS[d.clave as Pais]?.bajo ? 1 : -1) : 0;
      const x = vertical ? p.x - w / 2 + derecha * 14 : derecha > 0 ? p.x + sep : p.x - sep - w;
      const y = vertical ? p.y + (vertical > 0 ? 30 : -30 - h) : p.y - h / 2 - (region === 'todos' ? 22 : 0);
      return {
        clave: d.clave, el, w, h, visible, px: p.x, py: p.y, derecha, vertical,
        x: THREE.MathUtils.clamp(x, 4, ancho - w - 4),
        y: THREE.MathUtils.clamp(y, 4, alto - h - 4),
      };
    });
    // las del mismo lado no se pisan: se apilan
    const visibles = lista.filter((l) => l.visible).sort((a, b) => a.y - b.y);
    for (let i = 1; i < visibles.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = visibles[i], b = visibles[j];
        if (a.x < b.x + b.w + 6 && b.x < a.x + a.w + 6 && a.y < b.y + b.h + 5) a.y = b.y + b.h + 5;
      }
    }
    const sobra = visibles.length ? Math.max(...visibles.map((l) => l.y + l.h)) - (alto - 4) : 0;
    if (sobra > 0) visibles.forEach((l) => { l.y -= sobra; });

    lista.forEach((l) => {
      const raya = linea(l.clave);
      if (l.el) {
        l.el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
        l.el.style.opacity = l.visible ? '1' : '0';
        l.el.style.visibility = l.visible ? 'visible' : 'hidden';
      }
      if (raya) {
        raya.style.opacity = l.visible ? '1' : '0';
        raya.setAttribute('x1', l.px.toFixed(1));
        raya.setAttribute('y1', l.py.toFixed(1));
        raya.setAttribute('x2', (l.vertical ? l.x + l.w / 2 : l.derecha > 0 ? l.x : l.x + l.w).toFixed(1));
        raya.setAttribute('y2', (l.y + (l.vertical ? (l.vertical > 0 ? 0 : l.h) : l.h / 2)).toFixed(1));
      }
    });
  };

  // --- Bucle ----------------------------------------------------------------------------
  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  let arrastre: { x: number; y: number; movido: number; id: number } | null = null;

  const pintar = () => {
    renderer.render(escena, camara);
    colocar();
  };
  const cuadro = (ms: number) => {
    raf = 0;
    if (!visible) return;
    const dt = anterior ? Math.min(0.05, Math.max(0.001, (ms - anterior) / 1000)) : 0.016;
    anterior = ms;
    const quieto = pausado();
    if (!quieto) tiempo += dt;
    actualizar(dt, quieto);
    pintar();
    if (!quieto || arrastre || Math.abs(extra.vel) > 0.01) pedir();
    else anterior = 0;
  };
  const pedir = () => { if (!raf && visible && compilada) raf = requestAnimationFrame(cuadro); };
  medidor.alCambiar = pedir;

  // --- Ratón y dedo ---------------------------------------------------------------------
  const rayo = new THREE.Raycaster();
  const punto2 = new THREE.Vector2();
  const bola = new THREE.Sphere(new THREE.Vector3(), 1);
  const paisEn = (ev: PointerEvent): Pais | null => {
    const caja = lienzo.getBoundingClientRect();
    punto2.set(((ev.clientX - caja.left) / caja.width) * 2 - 1, -((ev.clientY - caja.top) / caja.height) * 2 + 1);
    rayo.setFromCamera(punto2, camara);
    const toque = rayo.ray.intersectSphere(bola, new THREE.Vector3());
    if (!toque) return null;
    globo.worldToLocal(toque).normalize();
    const lat = THREE.MathUtils.radToDeg(Math.asin(toque.y));
    const lon = THREE.MathUtils.radToDeg(Math.atan2(toque.x, toque.z));
    return (Object.keys(VISTAS) as Pais[]).find((p) => {
      const [s, n, o, e] = VISTAS[p].caja;
      return lat >= s && lat <= n && lon >= o && lon <= e;
    }) ?? null;
  };

  const abajo = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    arrastre = { x: ev.clientX, y: ev.clientY, movido: 0, id: ev.pointerId };
    extra.vel = 0;
    pedir();
  };
  const mover = (ev: PointerEvent) => {
    // soltaron el botón encima de un rótulo: aquí nunca llegó el aviso
    if (arrastre && ev.pointerType === 'mouse' && !(ev.buttons & 1)) cancelar();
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
        const k = 0.09 * (actual.dist - 1);
        extra.lon -= dx * k;
        extra.vel = -dx * k * 0.4;
        if (!dedo) extra.lat = THREE.MathUtils.clamp(extra.lat + dy * k, -60, 60);
      }
    } else if (ev.pointerType === 'mouse') {
      lienzo.style.cursor = paisEn(ev) ? 'pointer' : 'grab';
    }
    pedir();
  };
  const soltar = (ev: PointerEvent) => {
    if (!arrastre || arrastre.id !== ev.pointerId) return;
    const fueToque = arrastre.movido <= 6;
    arrastre = null;
    lienzo.style.cursor = 'grab';
    if (fueToque && !blancoEn(ev.clientX, ev.clientY)) {
      const pais = paisEn(ev);
      if (pais) alElegir(pais);
    }
    pedir();
  };
  const cancelar = () => { arrastre = null; lienzo.style.cursor = 'grab'; };
  lienzo.addEventListener('pointerdown', abajo);
  lienzo.addEventListener('pointermove', mover);
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', cancelar);

  const dejarDeVer = vigilarVista(contenedor, (visto) => {
    visible = visto;
    if (visible) { anterior = 0; pedir(); }
  }, { threshold: 0.02 });
  const tamano = new ResizeObserver(() => { medir(); actualizar(0.001, pausado()); pedir(); });
  tamano.observe(contenedor);
  const atributos = new MutationObserver(() => { anterior = 0; pedir(); });
  atributos.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento', 'lang'] });
  medir();
  const lista = preparar(renderer, escena, camara, () => viva, entorno).then((ok) => {
    compilada = ok;
    pedir();
    return ok;
  });

  const api: Mundo = {
    lista,
    ver: (r) => {
      const antes = region;
      const giro = Math.abs(extra.lat) + Math.abs(extra.lon);
      region = r;
      // lo que se había girado con la mano entra en el viaje: así no hay salto
      actual.lat = THREE.MathUtils.clamp(actual.lat + extra.lat, -70, 70);
      actual.lon += extra.lon;
      extra.lat = 0;
      extra.lon = 0;
      extra.vel = 0;
      if (!pausado() && empezo && (antes !== r || giro > 1)) {
        // la nave va al país por el lado más corto de la ruta
        const vuelta = THREE.MathUtils.euclideanModulo(recorrido, RUTA.length);
        let tramo = r === 'todos' ? 0 : THREE.MathUtils.euclideanModulo(RUTA.indexOf(r) - vuelta, RUTA.length);
        if (tramo > RUTA.length / 2) tramo -= RUTA.length;
        const entrePaises = antes !== 'todos' && r !== 'todos' && antes !== r;
        viaje = { desde: { ...actual }, t: 0, dur: entrePaises ? 2.7 : 2, salto: entrePaises ? 0.62 : 0, nave: vuelta, tramo };
      }
      uGlobo.uFoco.value = r === 'todos' ? -1 : r === 'España' ? 0 : r === 'México' ? 1 : 2;
      anterior = 0;
      pedir();
    },
    destruir: () => {
      cancelAnimationFrame(raf);
      viva = false;
      visible = false;
      dejarDeVer();
      tamano.disconnect();
      atributos.disconnect();
      mirada.dispose();
      lienzo.removeEventListener('pointerdown', abajo);
      lienzo.removeEventListener('pointermove', mover);
      lienzo.removeEventListener('pointerup', soltar);
      lienzo.removeEventListener('pointercancel', cancelar);
      nave.destruir();
      desechar.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
  // Para revisar el comportamiento desde la consola
  (lienzo as unknown as Record<string, unknown>).__mundo = {
    ...api,
    estado: () => ({ ...actual, region, tiempo, recorrido, ronda, viaje: viaje ? viaje.t : null }),
    dibujar: (dt = 0.05, veces = 1) => {
      for (let i = 0; i < veces; i++) { if (!pausado()) tiempo += dt; empezo = true; actualizar(dt, pausado()); }
      pintar();
    },
  };
  return api;
}
