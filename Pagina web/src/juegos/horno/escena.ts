// La escena del juego: la planta del alto horno, el patio de tolvas donde se arma la carga
// y una cámara que va de un sitio a otro según lo que esté pasando. La lógica (misiones,
// balance, puntajes) está afuera; aquí solo se ve y se avisa lo que va ocurriendo.
import * as THREE from 'three';
import { ALTO_ASTA, LARGO_TELA } from '../../espacio3d/bandera';
import { crearRotulador, crearTaller, fundir, v3, type Escena3D, type Rotulo } from '../../espacio3d/base';
import { Y_RIEL, type Trozo } from '../../espacio3d/carroBascula';
import { preparar as compilar, vigilarVista } from '../../espacio3d/comun';
import { armarPlanta, BASE, CAPAS_MAX, CORTE, enPhi, escalon, INICIO, LARGO, RAD } from '../../espacio3d/plantaHorno';
import { CARGAS, FERROSOS, VACIA, type Estado, type MaterialId, type Receta } from './balance';
import { crearColada } from './colada';
import { DE_MUESTRA, FICHAS_MATERIAL, ORDEN } from './materiales';
import { altoDe, crearPatio, PASO_TOLVA, X_TOLVA, type Parte } from './patio';
import { formaDe, tallaDe } from './piedras';
import { crearTamices, type Malla, MALLAS } from './tamices';
import { ABRIR, DESBORDE, DURA_COLADA, tapadas, TOBERAS, TOPE, TURNO_TOBERA } from './tiempos';

export type Fase = 'portada' | 'preparar' | 'subir' | 'cargar' | 'lleno' | 'perforar' | 'colar' | 'tapar' | 'informe';
export type ParteJuego =
  | MaterialId | Malla | 'carro' | 'pesadora' | 'skip' | 'perforadora' | 'taponadora'
  | 'cuba' | 'cohesiva' | 'toberas' | 'quemada' | 'crisol' | 'arrabio' | 'escoria' | 'basculante' | 'cuchara1' | 'cuchara2';
/** Lo que los paneles tapan de cada lado, en px: la cámara centra la escena en lo que queda libre. */
export type Margenes = { izq: number; der: number; arr: number; aba: number };
/** Por dónde va lo que sube: de la báscula a la capa dentro del horno. */
export type Etapa = 'pesa' | 'lleva' | 'vierte' | 'sube' | 'campanas' | 'cae';
export type Viaje = 'nada' | 'mena' | MaterialId;
export type Aviso = {
  fase: Fase; viaje: number; viajes: number; nivel: number; horas: number; etapa: Etapa;
  /** Lo que lleva el skip que sube. */
  sube: Viaje;
  /** kg que marcan el carro báscula y la tolva pesadora del coque. */
  carro: number; pesadora: number;
  /** De 0 a 1: cuánta arcilla ha pasado la barra, cuánto gas sopla y qué parte del líquido salió. */
  perfora: number; sopla: number; salio: number;
  /** Segundos desde que rompió la arcilla; negativo si no se ha abierto. */
  corre: number;
  /** Cuántas toberas tapó la escoria, si una se quemó y cuánto ha gastado el gas a la piquera, de 0 a 1. */
  toberas: number; quemada: boolean; dano: number;
  /** Lo que lleva cada cuchara, de 0 a 1. */
  cucharas: [number, number];
};
export type Ruido = 'piedras' | 'carro' | 'skip' | 'campana' | 'descarga' | 'gira' | 'perfora' | 'colada' | 'sopla' | 'tapa' | 'alarma' | 'tobera' | 'revienta' | 'bascula';
/** Lo que se puede tocar en la escena. */
export type Toque = { tolva: MaterialId } | 'carro' | 'skip' | 'perforadora' | 'taponadora';

export type Mando = Escena3D & {
  margenes: (m: Margenes) => void;
  fase: (f: 'portada' | 'preparar') => void;
  /** Qué tolvas hay en esta misión. */
  tolvas: (cuales: MaterialId[]) => void;
  /** Pesa esos kilos: el coque en su tolva pesadora y lo demás en el carro báscula. */
  pesar: (m: MaterialId, kg: number) => void;
  /** Se acerca a una tolva y le pasa una muestra por los tamices; con null vuelve a mostrarlas todas. */
  elegir: (m: MaterialId | null) => void;
  /** Sigue ese material desde su tolva hasta la capa que forma dentro del horno. */
  subir: (m: MaterialId, kg: number) => void;
  /** Sube la carga por los skips, sopla y llena el crisol. */
  cargar: (receta: Receta, estado: Estado) => void;
  /** Las toberas tapadas le quitaron calor al horno: así queda. */
  enfriar: (estado: Estado) => void;
  perforar: () => void;
  tapar: () => void;
  prisa: (x: number) => void;
};

type Plano = {
  objetivo: THREE.Vector3 | (() => THREE.Vector3);
  az: number; el: number;
  alto: number; ancho: number;           // medio alto y medio ancho que tienen que caber
  vaiven?: number;
};

const HORAS = 7;                          // lo que tarda la carga en bajar, para el reloj
/** Lo que se carga en la portada. */
const DE_PORTADA: Receta = { ...VACIA, coque: 5000, sinter: 7500, mineral: 3000 };
const MENAS: MaterialId[] = [...FERROSOS, 'caliza', 'dolomita', 'cuarcita'];

export function crearJuegoHorno({ contenedor, etiqueta, linea, avisar, tocar, sonar, pausado }: {
  contenedor: HTMLElement;
  etiqueta: (p: ParteJuego) => HTMLElement | null;
  linea: (p: ParteJuego) => SVGLineElement | null;
  avisar: (a: Aviso) => void;
  tocar: (q: Toque) => void;
  sonar: (r: Ruido, fuerza?: number) => void;
  pausado: () => boolean;
}): Mando | null {
  const taller = crearTaller(contenedor);
  if (!taller) return null;
  const { renderer, lienzo, escena, camara, entorno, medidor, desechar, guardar, std, poner, tactil } = taller;
  const planta = armarPlanta(taller, { juego: true });
  const { skips, uCarga, uCorre, soltar, lecho } = planta;
  const entre = THREE.MathUtils.clamp;
  // en la portada la planta trabaja callada
  const suena = (r: Ruido, fuerza?: number) => { if (fase !== 'portada') sonar(r, fuerza); };

  // --- Los materiales -----------------------------------------------------------------
  const piedra = Object.fromEntries(ORDEN.map((m) => [
    m, std(new THREE.Color(FICHAS_MATERIAL[m].color).getHex(), { roughness: 0.95, metalness: m === 'coque' ? 0.25 : 0, flatShading: m !== 'pellets' }),
  ])) as Record<MaterialId, THREE.MeshStandardMaterial>;
  const trozo = Object.fromEntries(ORDEN.map((m): [MaterialId, Trozo] => [
    m, { material: piedra[m], geo: guardar(formaDe(m)), talla: tallaDe(m) },
  ])) as Record<MaterialId, Trozo>;

  // --- El patio de tolvas, las dos básculas y la torre de tamices ----------------------------
  const patio = crearPatio(taller, planta, trozo, (r, f) => suena(r, f));
  patio.ponerTolvas(['coque', 'sinter', 'mineral', 'pellets', 'caliza', 'dolomita']);
  const tamices = crearTamices(taller, trozo, planta);
  const colada = crearColada(planta, (r, f) => suena(r, f));
  // cajas invisibles para poder tocar los skips
  const invisible = guardar(new THREE.MeshBasicMaterial({ visible: false }));
  const zonasSkip = skips.map((s) => poner(new THREE.BoxGeometry(1.1, 0.8, 0.6), invisible, s.g, v3(0, 0.05, 0)));

  // --- La planta alrededor: siluetas, luces, humo y la antorcha -------------------------
  // las siluetas se funden con el suelo: claras arriba, para que se note que tapan la luna, y oscuras abajo
  const cielo = new THREE.DataTexture(new Uint8Array(Array.from({ length: 32 }, (_, i) => {
    const t = i / 31;
    return [6 + 10 * t, 8 + 14 * t, 17 + 24 * t, 255];
  }).flat()), 1, 32);
  cielo.colorSpace = THREE.SRGBColorSpace;
  cielo.magFilter = THREE.LinearFilter;
  cielo.needsUpdate = true;
  const sombra = guardar(new THREE.MeshBasicMaterial({ map: guardar(cielo), toneMapped: false }));
  const lejos = new THREE.Group();
  escena.add(lejos);
  const luces: number[] = [];
  ([
    [-30, -17, 7, 5], [-23, -20, 5, 8], [-17.5, -18, 4, 4], [-12, -21, 6, 6.5], [-4, -20, 5, 4.2],
    [5, -22, 7, 7.5], [13, -19, 5, 5], [19, -21, 6, 9], [26, -18, 7, 4.5],
  ] as [number, number, number, number][]).forEach(([x, z, w, h], i) => {
    poner(new THREE.BoxGeometry(w, h, 3), sombra, lejos, v3(x, h / 2, z));
    for (let k = 0; k < 7; k++) luces.push(x - w / 2 + 0.5 + ((k * 37 + i * 13) % 10) * ((w - 1) / 10), 0.7 + ((k * 53 + i * 7) % 9) * ((h - 1.2) / 9), z + 1.55);
  });
  ([[-26, -19, 12], [-20, -22, 15], [9.5, -21, 14], [22.5, -20, 17]] as [number, number, number][]).forEach(([x, z, h]) => {
    poner(new THREE.CylinderGeometry(0.35, 0.6, h, 12), sombra, lejos, v3(x, h / 2, z));
    luces.push(x, h + 0.1, z + 0.4);
  });
  fundir(lejos, [], guardar);
  const geoLuces = guardar(new THREE.BufferGeometry());
  geoLuces.setAttribute('position', new THREE.Float32BufferAttribute(luces, 3));
  escena.add(new THREE.Points(geoLuces, guardar(new THREE.PointsMaterial({ color: 0xffc98a, size: 0.17, transparent: true, opacity: 0.75, depthWrite: false }))));

  const humos = Array.from({ length: tactil ? 7 : 12 }, (_, i) => {
    const s = taller.resplandor(v3(0, -50, 0), 1, i % 2 ? 0x9aa6c0 : 0x7d88a3, 0);
    s.material.blending = THREE.NormalBlending;
    return { s, fase: i / (tactil ? 7 : 12), de: i % 3 };
  });
  const BOCAS_HUMO = [v3(8.7, BASE + 12.3, -4.3), v3(-20, 15.2, -22), v3(22.5, 17.2, -20)];
  const antorcha = taller.resplandor(v3(8.7, BASE + 12.7, -4.3), 1.6, 0xff8a2a, 0.75);
  const suelo = taller.suelo(30);
  suelo.position.set(-5, -0.01, 0);

  // --- Las capas dentro del horno -----------------------------------------------------------
  type Capa = { tope: number; coque: number; tono: THREE.Color; veta: THREE.Vector4 };
  let capas: Capa[] = [];
  let baja = 0;
  const TONO_COQUE = new THREE.Color(0x23242a);
  let tonoMena = new THREE.Color(0x8a3b22);
  let vetaMena = new THREE.Vector4(0.86, 0.82, 0.72, 0.2);
  const alCapa = (v: Viaje, grueso: number): Capa => {
    const tope = (capas.at(-1)?.tope ?? 1.3) + grueso;
    const c = {
      tope, coque: v === 'coque' ? 1 : 0, tono: v === 'coque' ? TONO_COQUE : v === 'mena' || v === 'nada' ? tonoMena : piedra[v].color,
      veta: v === 'mena' ? vetaMena : new THREE.Vector4(0, 0, 0, 0),
    };
    capas.push(c);
    return c;
  };
  const llenarDeCapas = () => {
    capas = [];
    baja = 0;
    for (let i = 0; (capas.at(-1)?.tope ?? 0) < 8.35; i++) alCapa(i % 2 ? 'mena' : 'coque', i % 2 ? 0.42 : 0.34);
  };
  const nivelCarga = () => (capas.at(-1)?.tope ?? 0) - baja;
  const pasarCapas = () => {
    while (capas.length > 4 && (capas[0].tope - baja < 1.2 || capas.length > CAPAS_MAX)) capas.shift();
    for (let i = 0; i < CAPAS_MAX; i++) {
      const c = capas[Math.min(i, capas.length - 1)];
      uCarga.uTope.value[i] = i < capas.length ? c.tope : 1e4;
      uCarga.uCoque.value[i] = c.coque;
      uCarga.uTono.value[i].copy(c.tono);
      uCarga.uVeta.value[i].copy(c.veta);
    }
    uCarga.uBaja.value = baja;
    uCarga.uNivel.value = nivelCarga();
    lecho.position.y = nivelCarga();
    const ultima = capas.at(-1);
    if (ultima) (lecho.material as THREE.MeshStandardMaterial).color.copy(ultima.coque ? piedra.coque.color : ultima.tono);
  };
  /** Color de la mena y de las vetas según lo que lleva la receta, y de qué es cada piedra del skip. */
  let mezcla: MaterialId[] = ['mineral'];
  const leerReceta = (r: Receta) => {
    const menas = FERROSOS.filter((m) => r[m] > 0);
    const fundentes = (['caliza', 'dolomita', 'cuarcita'] as MaterialId[]).filter((m) => r[m] > 0);
    const total = [...menas, ...fundentes].reduce((s, m) => s + r[m], 0) || 1;
    const hierro = menas.reduce((s, m) => s + r[m], 0) || 1;
    tonoMena = new THREE.Color(0, 0, 0);
    menas.forEach((m) => tonoMena.add(piedra[m].color.clone().multiplyScalar(r[m] / hierro)));
    if (!menas.length) tonoMena.copy(piedra.caliza.color);
    const claro = [...fundentes].sort((a, b) => r[b] - r[a])[0] ?? [...menas].sort((a, b) => r[a] - r[b])[0] ?? 'mineral';
    const c = piedra[claro].color;
    vetaMena = new THREE.Vector4(c.r, c.g, c.b, THREE.MathUtils.clamp(0.1 + 1.1 * Math.sqrt(r[claro] / total) * 0.45, 0.12, 0.4));
    const lista: MaterialId[] = [];
    [...menas, ...fundentes].forEach((m) => { for (let i = Math.max(1, Math.round((16 * r[m]) / total)); i > 0; i--) lista.push(m); });
    mezcla = Array.from({ length: 16 }, (_, i) => lista[(i * 7) % lista.length] ?? 'mineral');
  };
  const trozoDe = (v: Viaje, i: number) => trozo[v === 'mena' || v === 'nada' ? mezcla[i % mezcla.length] : v];

  // --- El guion: en qué va el horno -----------------------------------------------------------
  let fase: Fase = 'portada';
  let tiempo = 2.1;                 // reloj de lo que siempre se mueve (gas, fuego, humo)
  let apuro = 1;
  let viajes: Viaje[] = [];
  let duraciones: number[] = [];
  let pesos: Receta = DE_PORTADA;   // kg de cada material en lo que se está subiendo
  let elegida: MaterialId | null = null;
  let ultima: MaterialId | null = null;   // lo último que se pesó armando la carga
  let k = 0;                        // viaje en curso
  let u = 0.7;                      // avance dentro del viaje, 0 a 1
  let nivel = 0.55;                 // del crisol; 1 es lleno
  let calor = 1;
  let calorMeta = 1;
  let creciendo: { capa: Capa; grueso: number; falta: number } | null = null;
  let helado = false;
  let cubiertas = 0;                // toberas que tapó la escoria
  let quemada = -1;                 // segundos desde que se quemó una; negativo si están sanas
  const soplos = new Float32Array(TOBERAS).fill(1);
  let restoPiedras = 0;
  // el coque sube siempre en el skip de adelante, que es el que queda debajo de su canaleta
  const viajeDe = (i: number): Viaje => (fase === 'portada' ? (i % 2 ? 'coque' : 'mena') : viajes[i] ?? 'nada');
  const dura = (i = k) => (fase === 'portada' ? 4.6 : duraciones[i] ?? 1.5);
  /** Qué parte de la carga ya subió, de 0 a 1. */
  const hecho = () => {
    const total = duraciones.reduce((a, b) => a + b, 0) || 1;
    return Math.min(1, (duraciones.slice(0, k).reduce((a, b) => a + b, 0) + (duraciones[k] ?? 0) * u) / total);
  };
  /**
   * Encarga lo que sube en el viaje `j`, para que esté listo cuando su skip quede abajo, dentro de
   * `hay` segundos. Devuelve los que va a tardar.
   */
  const encargar = (j: number, hay: number) => {
    const v = viajeDe(j);
    if (v === 'nada') return 0;
    const que: Parte[] = (v === 'mena' ? MENAS.filter((m) => pesos[m] > 0) : [v]).map((m) => ({ m, kg: pesos[m] }));
    const quien = patio.quien(v);
    const demora = quien.demora(que);
    // lo primero se hace despacio, para alcanzar a verlo
    const calma = j > 1 || fase === 'portada' ? 1 : v !== 'coque' ? 0.75 : fase === 'subir' ? 0.42 : 0.5;
    const prisa = Math.max(calma, hay ? demora / hay : 0);
    quien.mandar(que, () => k >= j || (k === j - 1 && u >= 0.7), j % 2, prisa);
    return demora / prisa;
  };
  /** Al empezar, el skip de adelante ya está abajo esperando el primer viaje. */
  const arrancar = () => { const tarda = encargar(1, 0); encargar(2, tarda + 0.7 * dura(1)); };

  const boca = v3();
  const moverSkips = (dt: number) => {
    // fuera de la carga los skips esperan; en la portada trabajan sin parar
    const anda = fase === 'portada' || fase === 'cargar' || fase === 'subir';
    const tarda = dura();
    const antes = u;
    const sigue = viajeDe(k + 1);
    const vertido = sigue === 'nada' ? 1 : patio.quien(sigue).vertido();
    if (anda) {
      u += dt / tarda;
      // no arranca hasta que terminen de llenar el otro
      if (vertido < 1) u = Math.max(antes, Math.min(u, 0.95));
    }
    const cruza = (x: number) => antes < x && u >= x;
    const lleva = viajeDe(k);
    const previo = viajeDe(k - 1);
    const subiendo = k % 2;
    const uu = Math.min(1, u);
    const viaje = THREE.MathUtils.smootherstep(Math.min(1, uu / 0.66), 0, 1);
    const volteo = lleva === 'nada' ? 0 : escalon(0.66, 0.79, uu) * (1 - escalon(0.9, 1, uu));
    skips.forEach((_, i) => {
      const sube = i === subiendo;
      const que = sube ? lleva : sigue;
      const lleno = que === 'nada' ? 0 : sube ? 1 - escalon(0.73, 0.88, uu) : vertido;
      planta.ponerSkip(i, sube ? viaje : 1 - viaje, sube ? volteo : 0, lleno, (j) => trozoDe(que, j));
    });
    planta.polea.rotation.z = -viaje * 14 * (subiendo ? -1 : 1);
    const abreGrande = previo === 'nada' ? 0 : escalon(0.2, 0.27, uu) * (1 - escalon(0.4, 0.47, uu));
    planta.abrirCampanas(
      Math.max(lleva === 'nada' ? 0 : escalon(0.84, 0.9, uu), previo === 'nada' ? 0 : 1 - escalon(0.08, 0.14, uu)), abreGrande,
    );
    if (!anda) return;

    if (cruza(0.02) && lleva !== 'nada') suena('skip');
    if (cruza(0.73) && lleva !== 'nada') suena('descarga', lleva === 'coque' ? 0.7 : 1);
    if (cruza(0.2) && previo !== 'nada') suena('campana');
    // la capa nueva crece mientras la campana grande está abierta
    if (cruza(0.24) && previo !== 'nada') {
      const grueso = previo === 'coque' ? 0.34 : 0.42;
      creciendo = { capa: alCapa(previo, 0.001), grueso, falta: grueso };
    }
    if (creciendo) {
      const mas = Math.min(creciendo.falta, (creciendo.grueso * dt) / (tarda * 0.2));
      creciendo.capa.tope += mas;
      creciendo.falta -= mas;
      if (creciendo.falta <= 0) creciendo = null;
    }

    restoPiedras += dt;
    while (restoPiedras > 0.026) {
      restoPiedras -= 0.026;
      const azar = Math.floor(Math.random() * 16);
      if (uu > 0.73 && uu < 0.88 && lleva !== 'nada') {
        const s = skips[subiendo].g;
        s.updateMatrixWorld();
        boca.set(0.5, 0.05, (Math.random() - 0.5) * 0.25).applyMatrix4(s.matrixWorld);
        soltar(boca, v3((0.05 - boca.x) * 1.5 + Math.random() * 0.3, -0.6, -boca.z * 1.5), BASE + 10.75, trozoDe(lleva, azar));
      }
      const deChica = uu > 0.86 ? lleva : uu < 0.1 ? previo : 'nada';
      if (deChica !== 'nada') {
        const a = Math.random() * Math.PI * 2;
        soltar(v3(Math.sin(a) * 0.55, BASE + 10.15, Math.cos(a) * 0.55), v3(Math.sin(a) * 0.5, -0.4, Math.cos(a) * 0.5), BASE + 9.7, trozoDe(deChica, azar));
      }
      if (uu > 0.24 && uu < 0.42 && previo !== 'nada') {
        const a = INICIO - 0.9 + Math.random() * (LARGO + 1.8);
        soltar(enPhi(1.15, a, BASE + 9.05), v3(Math.sin(a) * 0.7, -0.6, Math.cos(a) * 0.7), BASE + nivelCarga() - 0.05, trozoDe(previo, azar));
      }
    }
    if (u >= 1) { u = Math.min(0.3, u - 1); k += 1; encargar(k + 2, dura() + 0.7 * dura(k + 1)); }
  };

  /** Por dónde va lo primero que sube. */
  const etapa = (): Etapa => {
    if (k === 0) {
      const quien = patio.quien(viajeDe(1));
      // el coque cae al skip desde donde se pesa: nadie lo lleva
      return quien.vertido() > 0 || (viajeDe(1) === 'coque' && !quien.pesando()) ? 'vierte' : quien.pesando() ? 'pesa' : 'lleva';
    }
    if (k === 1) return u < 0.64 ? 'sube' : 'campanas';
    return u < 0.16 ? 'campanas' : 'cae';
  };
  let ultimoAviso = 0;
  let ultimaMarca = '';
  const contar = (ya = false) => {
    const ahora = performance.now();
    if (!ya && ahora - ultimoAviso < 90) return;
    const [carro, pesadora] = [patio.carro, patio.pesadora].map((b) => Math.round(b.marca() / 10) * 10);
    // armando la carga solo cambia lo que marcan las básculas
    if (!ya && fase === 'preparar' && ultimaMarca === `${carro} ${pesadora}`) return;
    ultimoAviso = ahora;
    ultimaMarca = `${carro} ${pesadora}`;
    avisar({
      fase, viaje: Math.min(k, CARGAS * 2), viajes: CARGAS * 2, nivel, etapa: etapa(), carro, pesadora,
      horas: fase === 'cargar' ? HORAS * hecho() : HORAS, sube: fase === 'cargar' || fase === 'subir' ? viajeDe(k) : 'nada',
      perfora: colada.avance(), sopla: colada.sopla(), salio: colada.salio(nivel), corre: colada.corriendo(),
      toberas: cubiertas, quemada: quemada >= 0, dano: colada.dano(), cucharas: [planta.basculante.cuanto(0), planta.basculante.cuanto(1)],
    });
  };

  /** Las toberas: la escoria las va tapando, se destapan cuando baja y la quemada no vuelve a soplar. Devuelve el viento que entra. */
  const soplar = (dt: number) => {
    if (fase === 'lleno') {
      const antes = cubiertas;
      cubiertas = tapadas(nivel);
      if (cubiertas > antes) suena('tobera');
    } else if (fase === 'colar' || fase === 'tapar') cubiertas = Math.min(cubiertas, tapadas(nivel));
    if (quemada >= 0) quemada += dt;
    let suma = 0;
    for (let i = 0; i < TOBERAS; i++) {
      const turno = TURNO_TOBERA.indexOf(i);
      // la que sigue ya parpadea: la escoria le está llegando
      const meta = (quemada >= 0 && i === 0) || turno < cubiertas ? 0
        : fase === 'lleno' && nivel > ABRIR[1] && turno === cubiertas ? 0.55 + 0.35 * Math.sin(tiempo * 19)
          // con una quemada se baja el viento para vaciar el crisol, y al tapar se para el horno
          : quemada >= 0 ? (fase === 'tapar' || fase === 'informe' ? 0 : 0.5)
            : helado && colada.corriendo() >= 0 ? 0.35 : 1;
      // se tapan de golpe y se destapan de a una
      soplos[i] += (meta - soplos[i]) * (1 - Math.exp(-dt * (meta < soplos[i] ? 5 : 1.6 - 0.12 * turno)));
      suma += soplos[i];
    }
    planta.soplar(soplos);
    planta.quemar(quemada < 0 ? 0 : Math.min(1, quemada * 9) * Math.exp(-quemada * 1.2), quemada < 0 ? 0 : escalon(0.5, 1.8, quemada), tiempo);
    return suma / TOBERAS;
  };

  const avanzar = (dt: number) => {
    tiempo += dt;
    calor += (calorMeta - calor) * (1 - Math.exp(-dt * 0.35));
    moverSkips(dt);
    patio.avanzar(dt);
    tamices.avanzar(dt);

    if (fase === 'cargar') {
      nivel += (0.12 + 0.86 * hecho() - nivel) * (1 - Math.exp(-dt * 1.4));
      if (k >= viajes.length) { viajes = []; patio.soltarTodo(); irA('lleno'); contar(true); }
    } else if (fase === 'subir') {
      if (k >= viajes.length) { aPreparar(); contar(true); }
    } else if (fase === 'lleno' || fase === 'perforar') {
      const antes = nivel;
      nivel += dt * (fase === 'lleno' ? 0.034 : 0.012);
      if (fase === 'lleno') {
        if (antes < ABRIR[1] && nivel >= ABRIR[1]) suena('alarma');
        if (antes < DESBORDE && nivel >= DESBORDE) { quemada = 0; suena('revienta'); suena('alarma'); }
        if (nivel >= TOPE) perforar();
      }
    } else if (fase === 'portada') {
      nivel = 0.72 + 0.1 * Math.sin(tiempo * 0.2);
    }
    const aire = soplar(dt) * (1 - 0.4 * colada.sopla() * (0.5 + 0.5 * colada.dano()));   // por la piquera abierta se va la presión
    nivel = colada.avanzar(dt, tiempo, nivel, helado, quemada >= 0 && quemada < 2.6 ? 3 * (1 - quemada / 2.6) : 0);
    if (fase === 'perforar' && colada.paso() === 'corre') { irA('colar'); contar(true); }
    if (fase === 'colar' && helado && colada.corriendo() > 4.4) { irA('informe'); contar(true); }
    if (fase === 'colar' && !helado && colada.agotada()) tapar();
    if (fase === 'tapar' && colada.paso() === 'tapada') { irA('informe'); contar(true); }

    // la columna de carga baja despacio, y más aprisa cuando le cae una capa encima
    if (fase === 'cargar' || fase === 'portada' || fase === 'subir') baja += Math.max(0, (nivelCarga() - 8.34) * 1.15) * dt * (fase === 'cargar' ? 1.6 : 1);
    pasarCapas();

    const metal = 0.42 + 0.6 * Math.min(nivel, 1.7);
    uCarga.uMetal.value = metal;
    uCarga.uEscoria.value = metal + 0.05 + 0.35 * Math.min(nivel, 1.7);
    uCarga.uCalor.value = calor;
    uCarga.uTiempo.value = tiempo;
    uCorre.uTiempo.value = tiempo;
    uCorre.uCalor.value = calor;
    planta.luzDentro.intensity = 6 * entre(calor, 0.2, 1.5) * (0.45 + 0.55 * aire);

    planta.caer(dt);
    planta.fluir(tiempo, aire);
    antorcha.scale.setScalar((1.3 + 0.35 * Math.sin(tiempo * 9) * Math.sin(tiempo * 5.3)) * entre(calor, 0.4, 1.4) * (0.35 + 0.65 * aire));
    antorcha.material.opacity = 0.7 * (0.85 + 0.15 * Math.sin(tiempo * 11) * Math.sin(tiempo * 17.3));
    humos.forEach((h) => {
      const t = (tiempo * 0.05 + h.fase) % 1;
      const b = BOCAS_HUMO[h.de];
      h.s.position.set(b.x + t * 5 + Math.sin(h.fase * 40 + t * 3) * 0.5, b.y + t * 5.5, b.z);
      h.s.scale.setScalar(1 + t * 5);
      h.s.material.opacity = 0.13 * Math.sin(Math.PI * t);
    });
    if (fase !== 'portada') contar();
  };

  // --- La cámara -------------------------------------------------------------------------------
  const xTolva = (m: MaterialId) => patio.tolvaDe(m).g.position.x;
  /** De la última tolva a la del coque. */
  const orillas = () => [X_TOLVA - (patio.presentes().length - 2) * PASO_TOLVA - 0.85, -6.05];
  /** El camino de lo que sube: la báscula, el foso, el skip, las campanas y la capa. */
  const siguiendo = (e: Etapa, v: Viaje): Plano => {
    if (v === 'coque' && e === 'pesa') return { objetivo: v3(-7.0, 3.4, 0), az: -0.3, el: 0.12, alto: 1.5, ancho: 1.5 };
    if (v === 'coque' && e === 'vierte') return { objetivo: v3(-7.15, 2.0, 0.1), az: -0.42, el: 0.2, alto: 1.6, ancho: 1.7 };
    switch (e) {
      case 'pesa':
      case 'lleva': return { objetivo: () => v3(patio.carro.x() + 0.15, 2.95, 0), az: 0.24, el: 0.1, alto: 2.15, ancho: 2.1 };
      // desde la izquierda, que es para donde mira la boca del skip
      case 'vierte': return { objetivo: v3(-7.45, 1.6, 0.1), az: -0.55, el: 0.24, alto: 1.5, ancho: 1.7 };
      case 'sube': return { objetivo: () => skips[k % 2].g.position, az: -0.3, el: 0.12, alto: 2.3, ancho: 2.5 };
      case 'campanas': return { objetivo: v3(0, BASE + 10.15, 0), az: -0.24, el: 0.36, alto: 2.4, ancho: 2.6 };
      default: return { objetivo: v3(0, BASE + 8.75, 0), az: -0.08, el: 0.2, alto: 2.3, ancho: 2.6 };
    }
  };
  const plano = (): Plano => {
    switch (fase) {
      case 'preparar': {
        if (!elegida) {
          const [izq, der] = orillas();
          return { objetivo: v3((izq + der) / 2, 3.15, 0), az: 0.1, el: 0.15, alto: 3.4, ancho: (der - izq) / 2 + 0.3, vaiven: 0.05 };
        }
        const sube = altoDe(elegida);
        // en el celular, solo la torre: con la tolva entera las piedras no se distinguen
        return ancho < 640
          ? { objetivo: v3(xTolva(elegida) + 0.35, 1.62, 1.0), az: 0.16, el: 0.12, alto: 1.75, ancho: 1.35, vaiven: 0.05 }
          : { objetivo: v3(xTolva(elegida) + 0.1, 2.62 + sube / 2, 0.6), az: 0.2, el: 0.13, alto: 2.85 + sube / 2, ancho: 1.7, vaiven: 0.07 };
      }
      case 'subir': return siguiendo(etapa(), viajes[1]);
      case 'cargar': {
        // el primer coque se sigue de cerca; después vuelve abajo para ver llegar el carro con el mineral
        if (k === 0 || (k === 1 && u < 0.34)) return siguiendo(etapa(), 'coque');
        if (k === 1) return siguiendo(patio.carro.vertido() > 0 ? 'vierte' : 'lleva', 'mena');
        if (k === 2 && u < 0.5) return siguiendo('campanas', 'mena');
        if (hecho() < 0.74) return { objetivo: v3(0, BASE + 5.3, 0), az: -0.02, el: 0.1, alto: 5.3, ancho: 3.5, vaiven: 0.16 };
        return { objetivo: v3(0.2, BASE + 2.4, 0), az: 0.1, el: 0.14, alto: 3.1, ancho: 3.6, vaiven: 0.12 };
      }
      case 'lleno':
        if (quemada >= 0) return { objetivo: v3(1.75, BASE + 1.95, 1.0), az: 0.22, el: 0.14, alto: 1.5, ancho: 2.4, vaiven: 0.03 };
        // cuando la escoria llega a las toberas, de cerca; en el celular solo cabe una de las dos del corte
        if (nivel > ABRIR[1]) return ancho < alto
          ? { objetivo: v3(1.2, BASE + 1.7, 0.7), az: 0.16, el: 0.13, alto: 1.35, ancho: 2.3, vaiven: 0.04 }
          : { objetivo: v3(0.7, BASE + 1.65, 0.4), az: 0.14, el: 0.15, alto: 1.8, ancho: 4.0, vaiven: 0.05 };
        return { objetivo: v3(1.6, BASE + 1.5, 0), az: 0.2, el: 0.17, alto: 2.5, ancho: 4.4, vaiven: 0.06 };
      case 'perforar':
        return { objetivo: v3(3.7, BASE + 0.55, 0.9), az: 0.42, el: 0.3, alto: 1.7, ancho: 2.5, vaiven: 0.04 };
      case 'colar': {
        const c = colada.corriendo();
        // la piquera, la escoria al otro lado, el basculante mientras cambia de cuchara y otra vez la
        // piquera, a tiempo para que la taponadora ya se vea cuando toca tapar
        if (c > 3.2 && c < 5.6) return { objetivo: v3(0.8, BASE + 0.6, 1.6), az: 0.06, el: 0.22, alto: 2.2, ancho: 6.2, vaiven: 0.05 };
        if (!helado && c >= 5.6 && c < 8.5) return { objetivo: v3(5.0, BASE + 0.05, 2.6), az: 0.3, el: 0.42, alto: 1.45, ancho: 2.15, vaiven: 0.05 };
        return { objetivo: v3(3.7, BASE + 0.55, 1.4), az: 0.4, el: 0.27, alto: 1.95, ancho: 3.0, vaiven: 0.05 };
      }
      case 'tapar':
        return { objetivo: v3(3.3, BASE + 0.6, 0.95), az: 0.34, el: 0.3, alto: 1.5, ancho: 2.2, vaiven: 0.04 };
      case 'informe':
        return { objetivo: v3(1.0, 6.9, 0), az: 0.16, el: 0.12, alto: 8.2, ancho: 7.2, vaiven: 0.22 };
      default:
        // en pantallas anchas la planta se corre a la derecha, porque el título va a la izquierda
        return { objetivo: v3(ancho >= 768 && ancho > alto ? -1.25 : 0.25, 7.3, 0), az: -0.16, el: 0.13, alto: 8.45, ancho: ancho / alto < 1.1 ? 7.4 : 8.6, vaiven: 0.24 };
    }
  };
  let ancho = 1;
  let alto = 1;
  let reloj = 0;
  const m0: Margenes = { izq: 0, der: 0, arr: 0, aba: 0 };
  let margen = { ...m0 };
  const va = { o: v3(0.25, 7.05, 0), az: -0.9, el: 0.45, d: 60, x: 0, y: 0 };
  let puesta = false;
  let giro = 0;
  let alza = 0;
  let acerca = 1;
  const encuadrar = (dt: number) => {
    const p = plano();
    if (!arrastre) {
      const suelta = Math.exp(-dt * 0.5);
      giro *= suelta;
      alza *= suelta;
    }
    const libreW = Math.max(60, ancho - margen.izq - margen.der);
    const libreH = Math.max(60, alto - margen.arr - margen.aba);
    const t = Math.tan(RAD(camara.fov / 2));
    const d = Math.max((p.alto * alto) / (t * libreH), (p.ancho * alto) / (t * libreW)) * acerca;
    const o = typeof p.objetivo === 'function' ? p.objetivo() : p.objetivo;
    const az = entre(p.az + giro + Math.sin(reloj * 0.23) * (p.vaiven ?? 0), -0.95, 0.95);
    const el = entre(p.el + alza, 0.02, 1.25);
    const x = margen.izq + libreW / 2 - ancho / 2;
    const y = margen.arr + libreH / 2 - alto / 2;
    const s = puesta && dt ? 1 - Math.exp(-dt * (typeof p.objetivo === 'function' ? 3.4 : 2.1)) : 1;
    // la primera vez entra volando desde lejos
    if (!puesta) { puesta = true; if (!pausado()) { va.o.copy(o); va.d = d * 1.7; va.x = x; va.y = y; return; } }
    va.o.lerp(o, s);
    va.az += (az - va.az) * s;
    va.el += (el - va.el) * s;
    va.d += (d - va.d) * s;
    va.x += (x - va.x) * s;
    va.y += (y - va.y) * s;
  };
  const ponerCamara = () => {
    camara.position.set(
      va.o.x + va.d * Math.cos(va.el) * Math.sin(va.az), va.o.y + va.d * Math.sin(va.el), va.o.z + va.d * Math.cos(va.el) * Math.cos(va.az),
    );
    camara.lookAt(va.o);
    camara.setViewOffset(ancho, alto, -va.x, -va.y, ancho, alto);
    camara.updateMatrixWorld();
  };
  /** Donde empiezan los paneles de los lados, px. */
  const BORDE = 68;
  const orilla = v3();
  /** Al armar la carga el horno queda detrás del panel: si el borde corta la bandera, mejor que no se vea. */
  const cuidarBandera = () => {
    const { cima } = planta;
    const enPantalla = (y: number) => cima.localToWorld(orilla.set(LARGO_TELA / 2, y, 0)).project(camara);
    const arriba = ((1 - enPantalla(ALTO_ASTA).y) * alto) / 2;
    const abajo = ((1 - enPantalla(ALTO_ASTA - 1.05).y) * alto) / 2;
    const detras = fase === 'preparar' && margen.der > 0 && ((orilla.x + 1) * ancho) / 2 > ancho - margen.der;
    cima.visible = !detras || (BORDE - arriba) / (abajo - arriba) > (cima.visible ? 0.6 : 0.8);
  };

  // --- Rótulos --------------------------------------------------------------------------------
  const dentro = () => (fase === 'cargar' && k >= 3 && hecho() < 0.8 ? 1 : 0);
  const abajo = () => ((fase === 'cargar' && hecho() > 0.55) || fase === 'lleno' ? 1 : 0);
  /** Mientras hay algo corriendo por los canales. */
  const saliendo = () => fase === 'colar' && !helado && colada.corriendo() < DURA_COLADA + 0.6;
  /** Desde que el arrabio llega al basculante. */
  const cuela = () => (fase === 'colar' || fase === 'tapar') && !helado && colada.corriendo() > 1.2;
  /** Cuál de las dos básculas se está mirando. */
  const mirando = () => {
    if (fase === 'cargar') return k === 0 ? 'pesadora' : k === 1 && u > 0.3 ? 'carro' : null;
    if (fase === 'subir') return k > 0 ? null : viajes[1] === 'coque' ? 'pesadora' : 'carro';
    return fase !== 'preparar' || elegida ? null : ultima === 'coque' ? 'pesadora' : 'carro';
  };
  const rotulos: Rotulo<ParteJuego>[] = [
    ...patio.tolvas.map((t): Rotulo<ParteJuego> => ({
      // con muchas tolvas en una pantalla angosta, los rótulos van en dos filas; el del coque ya está arriba
      parte: t.id, punto: () => v3(t.g.position.x, 5.35 + (t.id === 'coque' || (ancho < 640 && patio.presentes().length > 5 && patio.presentes().indexOf(t.id) % 2 === 0) ? 0.95 : 0), 0), dx: 0, dy: -14, centro: true,
      opacidad: () => (t.g.visible && ((fase === 'preparar' && (!elegida || elegida === t.id)) || (fase === 'subir' && k === 0)) ? 1 : 0),
    })),
    ...MALLAS.map((parte, i): Rotulo<ParteJuego> => ({
      parte, punto: () => tamices.enMalla(i), dx: 26, dy: 0, opacidad: () => (elegida && fase === 'preparar' && i < tamices.cuantas() ? 1 : 0),
    })),
    { parte: 'carro', punto: () => v3(patio.carro.x() - 0.98, Y_RIEL + 0.55, 0.36), dx: -46, get dy() { return ancho < 640 && patio.presentes().length > 5 ? 6 : 58; }, opacidad: () => (mirando() === 'carro' ? 1 : 0) },
    { parte: 'pesadora', punto: () => patio.pesadora.enReloj, get dx() { return fase === 'preparar' ? 34 : -74; }, get dy() { return fase === 'preparar' ? 96 : 34; }, opacidad: () => (mirando() === 'pesadora' ? 1 : 0) },
    { parte: 'skip', punto: () => skips[k % 2].g.position, dx: 60, dy: 46, opacidad: () => ((fase === 'cargar' && k === 1) || (fase === 'subir' && k === 1)) && u < 0.7 ? 1 : 0 },
    { parte: 'perforadora', punto: () => planta.maquinas.enPerforadora(), dx: 46, get dy() { return fase === 'perforar' ? 74 : -46; }, opacidad: () => (fase === 'lleno' || fase === 'perforar' ? 1 : 0) },
    { parte: 'taponadora', punto: () => planta.maquinas.enTaponadora(), dx: 40, dy: -58, opacidad: () => (fase === 'tapar' || (fase === 'colar' && !helado && colada.corriendo() > 1.6) ? 1 : 0) },
    { parte: 'cuba', punto: () => enPhi(1.2, CORTE, BASE + 6.6), dx: 90, dy: -10, opacidad: dentro },
    { parte: 'cohesiva', punto: () => enPhi(1.1, CORTE, BASE + 3.7), dx: 104, dy: -14, opacidad: dentro },
    { parte: 'toberas', punto: () => enPhi(1.8, -CORTE, BASE + 1.85), dx: -80, dy: -30, opacidad: () => Math.max(dentro(), abajo()) },
    { parte: 'quemada', punto: () => planta.rota.clone().setY(BASE + planta.rota.y), dx: 64, dy: -46, opacidad: () => (quemada >= 0 && fase !== 'informe' && fase !== 'preparar' ? 1 : 0) },
    { parte: 'crisol', punto: () => enPhi(1.3, CORTE, BASE + 0.75), dx: 96, dy: 30, opacidad: () => (quemada >= 0 ? 0 : abajo()) },
    { parte: 'arrabio', punto: () => v3(3.75, BASE + 0.4, 1.5), dx: 40, dy: -52, opacidad: () => (saliendo() ? 1 : 0) },
    { parte: 'basculante', punto: () => v3(5.1, BASE + 0.3, 2.95), dx: 34, dy: -64, opacidad: () => (cuela() ? 1 : 0) },
    { parte: 'cuchara1', punto: () => v3(4.1, BASE - 0.3, 3.45), dx: -40, dy: 44, opacidad: () => (cuela() ? 1 : 0) },
    { parte: 'cuchara2', punto: () => v3(6.1, BASE - 0.3, 3.45), dx: 40, dy: 44, opacidad: () => (cuela() ? 1 : 0) },
    { parte: 'escoria', punto: () => v3(-3.8, BASE + 0.02, 1.4), dx: -36, dy: 44, opacidad: () => (saliendo() && colada.corriendo() > 3 ? 1 : 0) },
  ];
  const rotular = crearRotulador(rotulos, camara, medidor, { etiqueta, linea });

  // --- Bucle, tamaño y dedos --------------------------------------------------------------------
  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  let arrastre: { id: number; x: number; y: number; x0: number; y0: number } | null = null;
  const pintar = () => { ponerCamara(); cuidarBandera(); renderer.render(escena, camara); rotular(ancho, alto, 1, margen); };
  const quieta = () => fase === 'portada' && pausado();       // jugando no hay pausa que valga
  const cuadro = (ms: number) => {
    raf = 0;
    if (!visible) return;
    const dt = anterior ? Math.min(0.05, Math.max(0.001, (ms - anterior) / 1000)) : 0.016;
    anterior = ms;
    if (quieta()) {
      avanzar(0);
      encuadrar(0);
      pintar();
      anterior = 0;
      return;
    }
    reloj += dt;
    // con prisa se dan varios pasos cortos, para que nada se salte
    const pasos = fase === 'cargar' ? apuro : 1;
    for (let i = 0; i < pasos; i++) avanzar(dt);
    encuadrar(dt);
    pintar();
    pedir();
  };
  const pedir = () => { if (!raf && visible && compilada) raf = requestAnimationFrame(cuadro); };
  medidor.alCambiar = pedir;
  const medir = () => {
    ancho = contenedor.clientWidth || 1;
    alto = contenedor.clientHeight || 1;
    renderer.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
  };
  const rayo = new THREE.Raycaster();
  const punto = new THREE.Vector2();
  /** El rótulo que quedó bajo el dedo: se toca el nombre tanto como la cosa. */
  const enRotulo = <P extends ParteJuego>(ev: PointerEvent, partes: readonly P[]): P | undefined => partes.find((p) => {
    const el = etiqueta(p);
    if (!el || Number(el.style.opacity) < 0.5) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && ev.clientX > r.left - 3 && ev.clientX < r.right + 3 && ev.clientY > r.top - 8 && ev.clientY < r.bottom + 8;
  });
  const bajo = (ev: PointerEvent): Toque | null => {
    const nombrada = fase === 'preparar' ? enRotulo(ev, patio.presentes()) : undefined;
    if (nombrada) return { tolva: nombrada };
    const cosa = fase === 'cargar' ? enRotulo(ev, ['skip', 'carro', 'pesadora'] as const)
      : fase === 'lleno' ? enRotulo(ev, ['perforadora'] as const)
        : fase === 'colar' ? enRotulo(ev, ['taponadora'] as const) : undefined;
    if (cosa) return cosa === 'pesadora' ? 'carro' : cosa;
    const r = lienzo.getBoundingClientRect();
    punto.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(punto, camara);
    const da = (cuales: THREE.Object3D[]) => rayo.intersectObjects(cuales, false)[0]?.object;
    if (fase === 'preparar') {
      const t = da(patio.zonas());
      return t ? { tolva: t.userData.material as MaterialId } : null;
    }
    if (fase === 'cargar') return da(zonasSkip) ? 'skip' : da([patio.carro.zona, patio.pesadora.zona]) ? 'carro' : null;
    const { perforadora, taponadora } = planta.maquinas.zonas;
    if (fase === 'lleno') return da([perforadora]) ? 'perforadora' : null;
    if (fase === 'colar') return da([taponadora]) ? 'taponadora' : null;
    return null;
  };
  const alBajar = (ev: PointerEvent) => {
    if (ev.button !== 0 || (fase === 'portada' && ev.pointerType === 'touch')) return;
    arrastre = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY };
  };
  const alMover = (ev: PointerEvent) => {
    if (!arrastre) {
      if (ev.pointerType === 'mouse') lienzo.style.cursor = fase !== 'portada' && bajo(ev) ? 'pointer' : 'grab';
      return;
    }
    if (arrastre.id !== ev.pointerId) return;
    if (Math.hypot(ev.clientX - arrastre.x0, ev.clientY - arrastre.y0) > 6 && !lienzo.hasPointerCapture(ev.pointerId)) {
      lienzo.setPointerCapture(ev.pointerId);
      lienzo.style.cursor = 'grabbing';
    }
    giro = entre(giro - (ev.clientX - arrastre.x) * 0.0045, -0.9, 0.9);
    if (fase !== 'portada') alza = entre(alza + (ev.clientY - arrastre.y) * 0.003, -0.2, 0.9);
    arrastre.x = ev.clientX;
    arrastre.y = ev.clientY;
    pedir();
  };
  const alSoltar = (ev: PointerEvent) => {
    if (!arrastre || arrastre.id !== ev.pointerId) return;
    const quieto = Math.hypot(ev.clientX - arrastre.x0, ev.clientY - arrastre.y0) < 7;
    arrastre = null;
    lienzo.style.cursor = 'grab';
    const q = ev.type === 'pointerup' && quieto ? bajo(ev) : null;
    if (q) tocar(q);
  };
  const alRodar = (ev: WheelEvent) => {
    if (fase === 'portada') return;             // en la página la rueda baja la página
    ev.preventDefault();
    acerca = entre(acerca * Math.exp(ev.deltaY * 0.001), 0.55, 1.6);
  };
  lienzo.addEventListener('pointerdown', alBajar);
  lienzo.addEventListener('pointermove', alMover);
  lienzo.addEventListener('pointerup', alSoltar);
  lienzo.addEventListener('pointercancel', alSoltar);
  lienzo.addEventListener('wheel', alRodar, { passive: false });

  const dejarDeVer = vigilarVista(contenedor, (visto) => {
    visible = visto;
    if (visible) { anterior = 0; pedir(); }
  }, { threshold: 0.01 });
  const tamano = new ResizeObserver(() => { medir(); if (compilada) pintar(); pedir(); });
  tamano.observe(contenedor);
  const atributos = new MutationObserver(() => { anterior = 0; pedir(); });
  atributos.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento', 'lang'] });
  medir();
  llenarDeCapas();
  arrancar();

  const lista = compilar(renderer, escena, camara, () => viva, entorno).then((ok) => {
    if (!ok) return false;
    compilada = true;
    // unos segundos de trabajo antes de mostrarse: así no se ve la planta arrancando de cero
    for (let i = 0; i < 120; i++) avanzar(0.05);
    encuadrar(0);
    pintar();
    pedir();
    return true;
  });

  // --- Mandos ------------------------------------------------------------------------------------
  const irA = (f: Fase) => {
    fase = f;
    acerca = 1;
    lienzo.style.touchAction = f === 'portada' ? 'pan-y' : 'none';
    anterior = 0;
    pedir();
  };
  /** Vuelve a las tolvas, con el horno lleno de capas y la piquera cerrada. */
  const aPreparar = () => {
    viajes = [];
    k = 0;
    u = 0.7;                       // el skip de adelante espera en el foso
    creciendo = null;
    llenarDeCapas();
    patio.soltarTodo();
    if (elegida) { patio.senalar(elegida); tamices.mostrar(elegida, xTolva(elegida), altoDe(elegida)); }
    irA('preparar');
  };
  const perforar = () => {
    if (fase !== 'lleno') return;
    irA('perforar');
    colada.perforar();
    contar(true);
  };
  const tapar = () => {
    if (fase !== 'colar' || helado) return;
    irA('tapar');
    colada.tapar();
    contar(true);
  };
  const CALOR: Record<Estado, number> = { helado: 0.2, frio: 0.62, bien: 1, caliente: 1.28, pasado: 1.55 };
  const enfriar = (estado: Estado) => { helado = estado === 'helado'; calorMeta = CALOR[estado]; };
  /** Otra vez con las nueve toberas soplando. */
  const sanar = () => { cubiertas = 0; quemada = -1; soplos.fill(1); };

  (lienzo as unknown as Record<string, unknown>).__juego = {
    estado: () => ({
      fase, k, u, nivel, calor, hecho: hecho(), etapa: etapa(), elegida, capas: capas.length, baja, carga: nivelCarga(),
      carro: { x: patio.carro.x(), marca: patio.carro.marca(), pesando: patio.carro.pesando(), vertido: patio.carro.vertido() },
      pesadora: { marca: patio.pesadora.marca(), pesando: patio.pesadora.pesando(), vertido: patio.pesadora.vertido() },
      colada: { paso: colada.paso(), corre: colada.corriendo(), avance: colada.avance(), sopla: colada.sopla(), dano: colada.dano() },
      toberas: { cubiertas, quemada: quemada >= 0, soplos: [...soplos] }, helado, calorMeta,
      basculante: { inclina: planta.basculante.inclina(), cucharas: [planta.basculante.cuanto(0), planta.basculante.cuanto(1)] },
      llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, camara: { ...va },
    }),
    dibujar: (dt = 0.05, veces = 1) => {
      for (let i = 0; i < veces; i++) { reloj += dt; avanzar(dt); encuadrar(dt); }
      pintar();
    },
  };

  return {
    lista,
    margenes: (m) => { margen = { ...m }; pedir(); },
    fase: (f) => {
      sanar();
      helado = false;
      calorMeta = 1;
      elegida = null;
      patio.senalar(null);
      tamices.ocultar();
      if (f === 'preparar') { nivel = 0.1; ultima = null; colada.cerrar(); aPreparar(); return; }
      const jugaba = fase !== 'portada';
      viajes = [];
      pesos = DE_PORTADA;
      mezcla = ['sinter', 'sinter', 'mineral'];
      k = 0;
      u = 0.7;
      patio.soltarTodo();
      colada.muestra();
      irA('portada');
      arrancar();
      // con las animaciones en pausa no se mueve más, y no puede quedar a medio colar
      if (jugaba) for (let i = 0; i < 120; i++) avanzar(0.05);
    },
    tolvas: patio.ponerTolvas,
    pesar: (m, kg) => { if (fase === 'preparar') { ultima = m; patio.quien(m).pesar(m, kg); } },
    elegir: (m) => {
      if (fase !== 'preparar') return;
      elegida = m;
      patio.senalar(m);
      if (m) { tamices.mostrar(m, xTolva(m), altoDe(m)); suena('piedras', 0.7); } else tamices.ocultar();
      acerca = 1;
      pedir();
    },
    subir: (m, kg) => {
      if (fase !== 'preparar') return;
      pesos = { ...VACIA, [m]: kg > 0 ? kg : DE_MUESTRA[m] };
      viajes = ['nada', m, 'nada'];
      duraciones = [3, 5.4, 6.5];
      k = 0;
      u = 0.7;
      patio.soltarTodo();
      tamices.ocultar();
      irA('subir');
      arrancar();
      contar(true);
    },
    cargar: (receta, estado) => {
      leerReceta(receta);
      pesos = receta;
      elegida = null;
      patio.senalar(null);
      tamices.ocultar();
      viajes = ['nada', ...Array.from({ length: CARGAS * 2 }, (_, i): Viaje => (i % 2 ? 'mena' : 'coque')), 'nada'];
      duraciones = viajes.map((_, i) => [3, 4.8, 3.9, 3.4][i] ?? Math.max(1.5, 3.65 - i * 0.25));
      k = 0;
      u = 0.7;
      nivel = 0.1;
      sanar();
      enfriar(estado);
      patio.soltarTodo();
      irA('cargar');
      arrancar();
      contar(true);
    },
    enfriar,
    perforar,
    tapar,
    prisa: (x) => { apuro = Math.max(1, Math.round(x)); },
    destruir: () => {
      cancelAnimationFrame(raf);
      viva = false;
      visible = false;
      dejarDeVer();
      tamano.disconnect();
      atributos.disconnect();
      lienzo.removeEventListener('pointerdown', alBajar);
      lienzo.removeEventListener('pointermove', alMover);
      lienzo.removeEventListener('pointerup', alSoltar);
      lienzo.removeEventListener('pointercancel', alSoltar);
      lienzo.removeEventListener('wheel', alRodar);
      desechar.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
}
