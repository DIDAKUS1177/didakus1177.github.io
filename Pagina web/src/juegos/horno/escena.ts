// La escena del juego: la planta del alto horno, el patio de tolvas donde se arma la carga
// y una cámara que va de un sitio a otro según lo que esté pasando. La lógica (misiones,
// balance, puntajes) está afuera; aquí solo se ve y se avisa lo que va ocurriendo.
import * as THREE from 'three';
import { crearRotulador, crearTaller, fundir, v3, type Escena3D, type Rotulo } from '../../espacio3d/base';
import { preparar as compilar, vigilarVista } from '../../espacio3d/comun';
import { armarPlanta, BASE, CAPAS_MAX, CORTE, enPhi, escalon, INICIO, LARGO, RAD } from '../../espacio3d/plantaHorno';
import { CARGAS, FERROSOS, type Estado, type MaterialId, type Receta } from './balance';
import { FICHAS_MATERIAL, ORDEN } from './materiales';

export type Fase = 'portada' | 'preparar' | 'cargar' | 'lleno' | 'colar' | 'informe';
export type ParteJuego = MaterialId | 'cuba' | 'cohesiva' | 'toberas' | 'crisol' | 'arrabio' | 'escoria' | 'torpedo';
/** Lo que los paneles tapan de cada lado, en px: la cámara centra la escena en lo que queda libre. */
export type Margenes = { izq: number; der: number; arr: number; aba: number };
export type Aviso = { fase: Fase; viaje: number; viajes: number; nivel: number; horas: number; sube: 'coque' | 'mena' | null };
export type Ruido = 'piedras' | 'skip' | 'campana' | 'descarga' | 'colada' | 'cierre' | 'alarma';

export type Mando = Escena3D & {
  margenes: (m: Margenes) => void;
  fase: (f: 'portada' | 'preparar' | 'informe') => void;
  /** Qué tolvas hay en esta misión. */
  tolvas: (cuales: MaterialId[]) => void;
  verter: (m: MaterialId, kg: number) => void;
  /** Sube la carga por los skips, sopla y llena el crisol. */
  cargar: (receta: Receta, estado: Estado) => void;
  abrir: () => void;
  prisa: (x: number) => void;
};

type Plano = {
  objetivo: THREE.Vector3 | (() => THREE.Vector3);
  az: number; el: number;
  alto: number; ancho: number;           // medio alto y medio ancho que tienen que caber
  vaiven?: number;
};
type Viaje = 'nada' | 'coque' | 'mena';

/** Nivel del crisol: 1 es lleno, y entre estos dos se debe abrir la piquera. */
export const VENTANA = [1.08, 1.4] as const;
const DESBORDE = 1.62;
const HORAS = 7;                          // lo que tarda la carga en bajar, para el reloj

const X_TOLVA = -10.35;
const PASO_TOLVA = 1.66;
const Y_BANDA = 2.05;

export function crearJuegoHorno({ contenedor, etiqueta, linea, avisar, tocar, sonar, pausado }: {
  contenedor: HTMLElement;
  etiqueta: (p: ParteJuego) => HTMLElement | null;
  linea: (p: ParteJuego) => SVGLineElement | null;
  avisar: (a: Aviso) => void;
  tocar: (m: MaterialId) => void;
  sonar: (r: Ruido, fuerza?: number) => void;
  pausado: () => boolean;
}): Mando | null {
  const taller = crearTaller(contenedor);
  if (!taller) return null;
  const { renderer, lienzo, escena, camara, entorno, medidor, desechar, guardar, std, poner, barra, tactil } = taller;
  const planta = armarPlanta(taller, { juego: true });
  const { skips, uCarga, uCorre, corre, brillos, soltar, lecho, geoPiedra, aceroOscuro, acero, oxido, amarillo } = planta;

  // --- Los materiales -----------------------------------------------------------------
  const piedra = Object.fromEntries(ORDEN.map((m) => [
    m, std(new THREE.Color(FICHAS_MATERIAL[m].color).getHex(), { roughness: 0.95, metalness: m === 'coque' ? 0.25 : 0, flatShading: true }),
  ])) as Record<MaterialId, THREE.MeshStandardMaterial>;

  // --- El patio de tolvas ---------------------------------------------------------------
  const patio = new THREE.Group();
  escena.add(patio);
  const chapaTolva = std(0x55607a, { side: THREE.DoubleSide, metalness: 0.55, roughness: 0.5 });
  const geoCaja = guardar(new THREE.CylinderGeometry(0.92, 0.92, 0.85, 4, 1, true).rotateY(Math.PI / 4));
  const geoEmbudo = guardar(new THREE.CylinderGeometry(0.92, 0.24, 0.8, 4, 1, true).rotateY(Math.PI / 4));
  const m4 = new THREE.Matrix4();
  const giroPiedra = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const tolvas = ORDEN.map((id) => {
    const g = new THREE.Group();
    patio.add(g);
    const caja = new THREE.Mesh(geoCaja, chapaTolva);
    caja.position.y = 3.78;
    const embudo = new THREE.Mesh(geoEmbudo, chapaTolva);
    embudo.position.y = 2.96;
    g.add(caja, embudo);
    [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].forEach(([x, z]) => barra(v3(x, 0, z), v3(x, 4.2, z), 0.045, aceroOscuro, g));
    [-0.6, 0.6].forEach((z) => barra(v3(-0.6, 1.2, z), v3(0.6, 1.2, z), 0.03, aceroOscuro, g));
    poner(new THREE.BoxGeometry(1.32, 0.07, 0.07), amarillo, g, v3(0, 4.22, 0.65));
    poner(new THREE.BoxGeometry(1.32, 0.07, 0.07), amarillo, g, v3(0, 4.22, -0.65));
    [-0.65, 0.65].forEach((x) => poner(new THREE.BoxGeometry(0.07, 0.07, 1.36), amarillo, g, v3(x, 4.22, 0)));
    // la placa con el color del material
    poner(new THREE.BoxGeometry(0.86, 0.3, 0.04), piedra[id], g, v3(0, 3.78, 0.68));
    const monton = new THREE.InstancedMesh(geoPiedra, piedra[id], 44);
    for (let i = 0; i < 44; i++) {
      const a = i * 2.39996;
      const r = 0.6 * Math.sqrt(i / 44);
      euler.set(i, i * 1.7, i * 0.6);
      m4.compose(
        v3(Math.cos(a) * r, 4.12 + (0.6 - r) * 0.75, Math.sin(a) * r), giroPiedra.setFromEuler(euler),
        v3(1, id === 'pellets' ? 1 : 0.8, 1).multiplyScalar(id === 'pellets' ? 0.1 : 0.13 + ((i * 7) % 5) * 0.012),
      );
      monton.setMatrixAt(i, m4);
    }
    guardar(monton);
    g.add(monton);
    const boca = poner(new THREE.BoxGeometry(0.42, 0.08, 0.42), oxido, g, v3(0, 2.5, 0));
    const zona = new THREE.Mesh(guardar(new THREE.BoxGeometry(1.5, 4.6, 1.7)), guardar(new THREE.MeshBasicMaterial({ visible: false })));
    zona.position.y = 2.6;
    zona.userData.material = id;
    g.add(zona);
    fundir(g, [zona, boca], guardar);
    return { id, g, zona, boca, abre: 0 };
  });
  const tolvaDe = (m: MaterialId) => tolvas[ORDEN.indexOf(m)];
  // la banda que lleva todo hasta el foso de los skips
  const banda = new THREE.Group();
  patio.add(banda);
  const tela = poner(new THREE.BoxGeometry(1, 0.05, 0.62), std(0x15171d, { roughness: 0.9, metalness: 0 }), banda);
  const costados = [-0.36, 0.36].map((z) => poner(new THREE.BoxGeometry(1, 0.16, 0.05), acero, banda, v3(0, -0.02, z)));
  const rodillos = new THREE.InstancedMesh(guardar(new THREE.CylinderGeometry(0.07, 0.07, 0.66, 10).rotateX(Math.PI / 2)), oxido, 30);
  guardar(rodillos);
  banda.add(rodillos);
  let presentes: MaterialId[] = [];
  const finBanda = -8.55;
  const ponerTolvas = (cuales: MaterialId[]) => {
    presentes = ORDEN.filter((m) => cuales.includes(m));
    tolvas.forEach((t) => {
      const i = presentes.indexOf(t.id);
      t.g.visible = i >= 0;
      t.g.position.x = X_TOLVA - Math.max(0, i) * PASO_TOLVA;
    });
    const largo = finBanda - (X_TOLVA - (presentes.length - 1) * PASO_TOLVA) + 0.8;
    [tela, ...costados].forEach((m) => { m.scale.x = largo; m.position.x = finBanda - largo / 2; });
    tela.position.y = Y_BANDA;
    costados.forEach((c) => { c.position.y = Y_BANDA - 0.05; });
    rodillos.count = Math.min(30, Math.floor(largo / 0.55));
    for (let i = 0; i < rodillos.count; i++) rodillos.setMatrixAt(i, m4.makeTranslation(finBanda - i * 0.55, Y_BANDA - 0.1, 0));
    rodillos.instanceMatrix.needsUpdate = true;
  };
  ponerTolvas(['coque', 'sinter', 'mineral', 'pellets', 'caliza', 'dolomita']);

  // piedras que caen de una tolva, viajan en la banda y se echan al foso
  const enBanda = Array.from({ length: tactil ? 60 : 110 }, () => {
    const m: THREE.Mesh = new THREE.Mesh(geoPiedra, piedra.coque);
    m.visible = false;
    escena.add(m);
    return { m, vel: v3(), paso: 0 };
  });
  let turnoBanda = 0;
  const cola: { m: MaterialId; faltan: number }[] = [];
  let restoCola = 0;
  const mover = (dt: number) => {
    restoCola += dt * 46;
    while (restoCola > 1) {
      restoCola -= 1;
      const pedido = cola[0];
      if (!pedido) { restoCola = 0; break; }
      const t = tolvaDe(pedido.m);
      t.abre = 1;
      const p = enBanda[turnoBanda++ % enBanda.length];
      p.m.visible = true;
      p.m.material = piedra[pedido.m];
      p.m.scale.setScalar(pedido.m === 'pellets' ? 0.075 : 0.07 + Math.random() * 0.055);
      p.m.position.set(t.g.position.x + (Math.random() - 0.5) * 0.26, 2.48, (Math.random() - 0.5) * 0.26);
      p.vel.set(0, -0.6, 0);
      p.paso = 0;
      if (--pedido.faltan <= 0) cola.shift();
    }
    tolvas.forEach((t) => {
      t.abre = Math.max(0, t.abre - dt * 5);
      t.boca.position.z = Math.min(1, t.abre * 2) * 0.36;
    });
    enBanda.forEach((p) => {
      if (!p.m.visible) return;
      const { position } = p.m;
      if (p.paso === 1) {
        position.x += 3.4 * dt;
        if (position.x > finBanda) { p.paso = 2; p.vel.set(1.5, 0.2, 0); }
        return;
      }
      p.vel.y -= 9 * dt;
      position.addScaledVector(p.vel, dt);
      p.m.rotation.x += dt * 5;
      if (p.paso === 0 && position.y < Y_BANDA + 0.1) { position.y = Y_BANDA + 0.1; p.paso = 1; p.m.rotation.x = Math.random() * 3; }
      if (p.paso === 2 && position.y < 1.35) p.m.visible = false;
    });
  };

  // --- La planta alrededor: siluetas, luces, humo y la antorcha -------------------------
  const sombra = guardar(new THREE.MeshBasicMaterial({ color: 0x0a0e1b }));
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
  const alCapa = (coque: boolean, grueso: number): Capa => {
    const tope = (capas.at(-1)?.tope ?? 1.3) + grueso;
    const c = { tope, coque: coque ? 1 : 0, tono: coque ? TONO_COQUE : tonoMena, veta: coque ? new THREE.Vector4(0, 0, 0, 0) : vetaMena };
    capas.push(c);
    return c;
  };
  const llenarDeCapas = () => {
    capas = [];
    baja = 0;
    for (let i = 0; (capas.at(-1)?.tope ?? 0) < 8.35; i++) alCapa(i % 2 === 0, i % 2 ? 0.42 : 0.34);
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
  const materialDe = (v: Viaje, i: number) => (v === 'coque' ? piedra.coque : piedra[mezcla[i % mezcla.length]]);

  // --- El guion: en qué va el horno -----------------------------------------------------------
  let fase: Fase = 'portada';
  let tiempo = 2.1;                 // reloj de lo que siempre se mueve (gas, fuego, humo)
  let apuro = 1;
  let viajes: Viaje[] = [];
  let duraciones: number[] = [];
  let k = 0;                        // viaje en curso
  let u = 0;                        // avance dentro del viaje, 0 a 1
  let transcurrido = 0;
  let totalCarga = 1;
  let nivel = 0.55;                 // del crisol; 1 es lleno
  let calor = 1;
  let calorMeta = 1;
  let creciendo: { capa: Capa; grueso: number; falta: number } | null = null;
  let colando = -1;                 // segundos desde que se abrió la piquera
  let nivelAbierto = 1;
  let helado = false;
  let restoPiedras = 0;
  const CICLO: Viaje[] = ['coque', 'mena'];
  const MEDIO_CICLO = 4.6;
  const viajeDe = (i: number): Viaje => (fase === 'cargar' ? viajes[i] ?? 'nada' : CICLO[((i % 2) + 2) % 2]);
  const DURA_COLADA = 9;

  const boca = v3();
  const moverSkips = (dt: number) => {
    const solo = fase === 'portada';
    // fuera de la carga los skips esperan abajo; en la portada trabajan sin parar
    const anda = solo || fase === 'cargar';
    const dura = fase === 'cargar' ? duraciones[k] ?? 1.4 : MEDIO_CICLO;
    const antes = u;
    if (anda) u += dt / dura;
    const cruza = (x: number) => antes < x && u >= x;
    const lleva = viajeDe(k);
    const sigue = viajeDe(k + 1);
    const previo = viajeDe(k - 1);
    const subiendo = k % 2;
    const uu = Math.min(1, u);
    const viaje = THREE.MathUtils.smootherstep(Math.min(1, uu / 0.66), 0, 1);
    const volteo = lleva === 'nada' ? 0 : escalon(0.66, 0.79, uu) * (1 - escalon(0.9, 1, uu));
    skips.forEach((_, i) => {
      const sube = i === subiendo;
      const que = sube ? lleva : sigue;
      const lleno = que === 'nada' ? 0 : sube ? 1 - escalon(0.73, 0.88, uu) : escalon(0.72, 0.94, uu);
      planta.ponerSkip(i, sube ? viaje : 1 - viaje, sube ? volteo : 0, lleno, (j) => materialDe(que, j));
    });
    planta.polea.rotation.z = -viaje * 14 * (subiendo ? -1 : 1);
    const abreGrande = previo === 'nada' ? 0 : escalon(0.2, 0.27, uu) * (1 - escalon(0.4, 0.47, uu));
    planta.abrirCampanas(
      Math.max(lleva === 'nada' ? 0 : escalon(0.84, 0.9, uu), previo === 'nada' ? 0 : 1 - escalon(0.08, 0.14, uu)), abreGrande,
    );
    if (!anda) return;

    if (fase === 'cargar') {
      if (cruza(0.02) && lleva !== 'nada') sonar('skip');
      if (cruza(0.73) && lleva !== 'nada') sonar('descarga', lleva === 'coque' ? 0.7 : 1);
      if (cruza(0.72) && sigue !== 'nada') sonar('piedras', 0.8);
      if (cruza(0.2) && previo !== 'nada') sonar('campana');
    }
    // la capa nueva crece mientras la campana grande está abierta
    if (cruza(0.24) && previo !== 'nada') {
      const grueso = previo === 'coque' ? 0.34 : 0.42;
      creciendo = { capa: alCapa(previo === 'coque', 0.001), grueso, falta: grueso };
    }
    if (creciendo) {
      const mas = Math.min(creciendo.falta, (creciendo.grueso * dt) / (dura * 0.2));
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
        soltar(boca, v3((0.05 - boca.x) * 1.5 + Math.random() * 0.3, -0.6, -boca.z * 1.5), BASE + 10.75, materialDe(lleva, azar));
      }
      const deChica = uu > 0.86 ? lleva : uu < 0.1 ? previo : 'nada';
      if (deChica !== 'nada') {
        const a = Math.random() * Math.PI * 2;
        soltar(v3(Math.sin(a) * 0.55, BASE + 10.15, Math.cos(a) * 0.55), v3(Math.sin(a) * 0.5, -0.4, Math.cos(a) * 0.5), BASE + 9.7, materialDe(deChica, azar));
      }
      if (uu > 0.24 && uu < 0.42 && previo !== 'nada') {
        const a = INICIO - 0.9 + Math.random() * (LARGO + 1.8);
        soltar(enPhi(1.15, a, BASE + 9.05), v3(Math.sin(a) * 0.7, -0.6, Math.cos(a) * 0.7), BASE + nivelCarga() - 0.05, materialDe(previo, azar));
      }
    }
    if (u >= 1) { u -= 1; k += 1; }
  };

  /** Hace visible un tramo de los canales: de `desde` a `hasta`, en segundos de recorrido. */
  const correr = (piezas: THREE.Mesh[], desde: number, hasta: number) => {
    const TRAMO = [0.35, 0.75, 0.3];
    let inicio = 0;
    piezas.forEach((m, i) => {
      const n = m.geometry.index!.count;
      const a = THREE.MathUtils.clamp((desde - inicio) / TRAMO[i], 0, 1);
      const b = THREE.MathUtils.clamp((hasta - inicio) / TRAMO[i], 0, 1);
      inicio += TRAMO[i];
      m.visible = b > a;
      const x = Math.floor((n * a) / 6) * 6;
      m.geometry.setDrawRange(x, Math.max(0, Math.ceil((n * b) / 6) * 6 - x));
    });
  };

  const entre = THREE.MathUtils.clamp;
  const FUERZA = [0, 0, 0, 0];
  const BRILLO = [0.8, 0.7, 0.7, 0.6, 0.45];
  let ultimoAviso = 0;
  const contar = (ya = false) => {
    const ahora = performance.now();
    if (!ya && ahora - ultimoAviso < 90) return;
    ultimoAviso = ahora;
    const lleva = viajeDe(k);
    avisar({
      fase, viaje: Math.min(k, CARGAS * 2), viajes: CARGAS * 2, nivel,
      horas: fase === 'cargar' ? (HORAS * transcurrido) / totalCarga : HORAS, sube: fase === 'cargar' && lleva !== 'nada' ? lleva : null,
    });
  };

  const avanzar = (dt: number) => {
    tiempo += dt;
    calor += (calorMeta - calor) * (1 - Math.exp(-dt * 0.35));
    moverSkips(dt);
    mover(dt);

    if (fase === 'cargar') {
      transcurrido += dt;
      const p = Math.min(1, transcurrido / totalCarga);
      nivel += (0.12 + 0.86 * p - nivel) * (1 - Math.exp(-dt * 1.4));
      if (k >= viajes.length) { fase = 'lleno'; k = 0; u = 0; contar(true); }
    } else if (fase === 'lleno') {
      const antes = nivel;
      nivel += dt * 0.034;
      if (antes < VENTANA[1] && nivel >= VENTANA[1]) sonar('alarma');
      if (nivel >= DESBORDE) abrir();
    } else if (fase === 'colar') {
      colando += dt;
      const p = entre(colando / DURA_COLADA, 0, 1);
      nivel = helado ? nivelAbierto : THREE.MathUtils.lerp(nivelAbierto, 0.08, THREE.MathUtils.smoothstep(p, 0.06, 1));
      if (colando > DURA_COLADA + 1.6) { fase = 'informe'; contar(true); }
    } else if (fase === 'portada') {
      nivel = 0.72 + 0.1 * Math.sin(tiempo * 0.2);
    }
    // la columna de carga baja despacio, y más aprisa cuando le cae una capa encima
    if (fase === 'cargar' || fase === 'portada') baja += Math.max(0, (nivelCarga() - 8.34) * 1.15) * dt * (fase === 'cargar' ? 1.6 : 1);
    pasarCapas();

    const metal = 0.42 + 0.6 * Math.min(nivel, 1.7);
    uCarga.uMetal.value = metal;
    uCarga.uEscoria.value = metal + 0.05 + 0.35 * Math.min(nivel, 1.7);
    uCarga.uCalor.value = calor;
    uCarga.uTiempo.value = tiempo;
    uCorre.uTiempo.value = tiempo;

    // los chorros: primero el arrabio y después la escoria
    const abierto = fase === 'colar' ? colando : -1;
    const portada = fase === 'portada';
    const fin = helado ? 2.4 : DURA_COLADA;
    const largo = 1.4;
    if (portada) { correr(corre.arrabio, 0, 9); correr(corre.escoria, 0, 9); }
    else {
      correr(corre.arrabio, Math.max(0, abierto - fin), helado ? Math.min(abierto, 0.8) : abierto);
      correr(corre.escoria, Math.max(0, abierto - fin), helado ? 0 : abierto - 2.2);
    }
    const metalSale = portada ? 1 : abierto > 0 && abierto < fin ? 1 : 0;
    const llegaMetal = portada ? 1 : abierto > largo && abierto < fin + 0.8 && !helado ? 1 : 0;
    const llegaEscoria = portada ? 1 : abierto > largo + 2 && abierto < fin + 0.8 && !helado ? 1 : 0;
    FUERZA[0] = metalSale * (portada ? 1 : 1.35);
    FUERZA[1] = llegaMetal;
    FUERZA[2] = metalSale * 0.7;
    FUERZA[3] = llegaEscoria * 0.55;
    planta.chispear(dt, FUERZA);
    const tiembla = 0.85 + 0.15 * Math.sin(tiempo * 11) * Math.sin(tiempo * 17.3);
    const prende = [metalSale, metalSale, llegaMetal, llegaEscoria, llegaEscoria];
    brillos.forEach((b, i) => { b.material.opacity += (BRILLO[i] * tiembla * prende[i] - b.material.opacity) * Math.min(1, dt * 6 + (dt ? 0 : 1)); });
    planta.luzPiquera.intensity = 9 * tiembla * metalSale;
    planta.luzTorpedo.intensity = 5 * llegaMetal;
    planta.luzCuchara.intensity = 4 * llegaEscoria;
    planta.luzDentro.intensity = 6 * entre(calor, 0.2, 1.5);
    const enCarro = portada || (abierto > largo && !helado) || fase === 'informe';
    planta.bocaArrabio.visible = enCarro && !helado;
    planta.bocaEscoria.visible = enCarro && !helado;
    const llenura = portada || fase === 'informe' ? 1 : entre((abierto - largo - 2) / (fin - 3), 0, 1);
    planta.bocaEscoria.position.y = -BASE + 0.5 + 0.4 * llenura;

    planta.caer(dt);
    planta.fluir(tiempo);
    antorcha.scale.setScalar((1.3 + 0.35 * Math.sin(tiempo * 9) * Math.sin(tiempo * 5.3)) * entre(calor, 0.4, 1.4));
    antorcha.material.opacity = 0.7 * tiembla;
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
  const centroTolvas = () => v3(X_TOLVA - ((presentes.length - 1) * PASO_TOLVA) / 2 + 0.55, 2.75, 0);
  const plano = (): Plano => {
    switch (fase) {
      case 'preparar':
        return { objetivo: centroTolvas(), az: 0.1, el: 0.17, alto: 2.75, ancho: (presentes.length * PASO_TOLVA) / 2 + 1.05, vaiven: 0.05 };
      case 'cargar': {
        if (k === 0 || (k === 1 && u < 0.62)) return { objetivo: () => skips[1].g.position, az: -0.3, el: 0.12, alto: 2.7, ancho: 2.9 };
        if (k === 1 || (k === 2 && u < 0.5)) return { objetivo: v3(0, BASE + 10, 0), az: -0.24, el: 0.36, alto: 2.5, ancho: 2.7 };
        if (transcurrido / totalCarga < 0.74) return { objetivo: v3(0, BASE + 5.3, 0), az: -0.02, el: 0.1, alto: 5.3, ancho: 3.5, vaiven: 0.16 };
        return { objetivo: v3(0.2, BASE + 2.4, 0), az: 0.1, el: 0.14, alto: 3.1, ancho: 3.6, vaiven: 0.12 };
      }
      case 'lleno':
        return { objetivo: v3(0.5, BASE + 1.7, 0), az: 0.16, el: 0.15, alto: 2.4, ancho: 3.6, vaiven: 0.06 };
      case 'colar':
        return { objetivo: v3(colando > 5 ? 0.4 : 3.3, BASE + 0.7, 1.5), az: colando > 5 ? 0.06 : 0.36, el: 0.2, alto: 2.2, ancho: colando > 5 ? 5.4 : 3.1, vaiven: 0.05 };
      case 'informe':
        return { objetivo: v3(0.4, 5.7, 0), az: 0.16, el: 0.12, alto: 6.8, ancho: 6, vaiven: 0.22 };
      default:
        return { objetivo: v3(0.25, 6.35, 0), az: -0.16, el: 0.13, alto: 7.35, ancho: ancho / alto < 1.1 ? 7.4 : 8.6, vaiven: 0.24 };
    }
  };
  let ancho = 1;
  let alto = 1;
  let reloj = 0;
  const m0: Margenes = { izq: 0, der: 0, arr: 0, aba: 0 };
  let margen = { ...m0 };
  const va = { o: v3(0.25, 6.35, 0), az: -0.9, el: 0.45, d: 60, x: 0, y: 0 };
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

  // --- Rótulos --------------------------------------------------------------------------------
  const siFase = (...f: Fase[]) => () => (f.includes(fase) ? 1 : 0);
  const dentro = () => (fase === 'cargar' && k >= 3 && transcurrido / totalCarga < 0.8 ? 1 : 0);
  const abajo = () => ((fase === 'cargar' && transcurrido / totalCarga > 0.55) || fase === 'lleno' ? 1 : 0);
  const rotulos: Rotulo<ParteJuego>[] = [
    ...tolvas.map((t): Rotulo<ParteJuego> => ({
      // con muchas tolvas en una pantalla angosta, los rótulos van en dos filas
      parte: t.id, punto: () => v3(t.g.position.x, 4.95 + (ancho < 640 && presentes.length > 5 && presentes.indexOf(t.id) % 2 ? 0.95 : 0), 0), dx: 0, dy: -14, centro: true,
      opacidad: () => (fase === 'preparar' && t.g.visible ? 1 : 0),
    })),
    { parte: 'cuba', punto: () => enPhi(1.2, CORTE, BASE + 6.6), dx: 90, dy: -10, opacidad: dentro },
    { parte: 'cohesiva', punto: () => enPhi(1.1, CORTE, BASE + 3.7), dx: 104, dy: -14, opacidad: dentro },
    { parte: 'toberas', punto: () => enPhi(1.8, -CORTE, BASE + 1.85), dx: -80, dy: -30, opacidad: () => Math.max(dentro(), abajo()) },
    { parte: 'crisol', punto: () => enPhi(1.3, CORTE, BASE + 0.75), dx: 96, dy: 30, opacidad: abajo },
    { parte: 'arrabio', punto: () => v3(3.75, BASE + 0.05, 1.5), dx: 40, dy: -52, opacidad: siFase('colar') },
    { parte: 'torpedo', punto: () => v3(5.6, 0.95, 2.6), dx: 40, dy: 40, opacidad: siFase('colar') },
    { parte: 'escoria', punto: () => v3(-3.8, BASE + 0.02, 1.4), dx: -36, dy: 44, opacidad: () => (fase === 'colar' && colando > 3 ? 1 : 0) },
  ];
  const rotular = crearRotulador(rotulos, camara, medidor, { etiqueta, linea });

  // --- Bucle, tamaño y dedos --------------------------------------------------------------------
  let raf = 0;
  let anterior = 0;
  let visible = false;
  let viva = true;
  let compilada = false;
  let arrastre: { id: number; x: number; y: number; x0: number; y0: number } | null = null;
  const pintar = () => { ponerCamara(); renderer.render(escena, camara); rotular(ancho, alto, 1, margen); };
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
    const pasos = fase === 'cargar' || fase === 'colar' ? apuro : 1;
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
  const bajo = (ev: PointerEvent) => {
    const r = lienzo.getBoundingClientRect();
    punto.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(punto, camara);
    const da = rayo.intersectObjects(tolvas.filter((t) => t.g.visible).map((t) => t.zona), false)[0];
    return da ? (da.object.userData.material as MaterialId) : null;
  };
  const alBajar = (ev: PointerEvent) => {
    if (ev.button !== 0 || (fase === 'portada' && ev.pointerType === 'touch')) return;
    arrastre = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY };
  };
  const alMover = (ev: PointerEvent) => {
    if (!arrastre) {
      if (ev.pointerType === 'mouse') lienzo.style.cursor = fase === 'preparar' && bajo(ev) ? 'pointer' : 'grab';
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
    if (ev.type === 'pointerup' && quieto && fase === 'preparar') {
      const m = bajo(ev);
      if (m) tocar(m);
    }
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

  const lista = compilar(renderer, escena, camara, () => viva, entorno).then((ok) => {
    if (!ok) return false;
    compilada = true;
    avanzar(0);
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
  const abrir = () => {
    if (fase !== 'lleno') return;
    nivelAbierto = nivel;
    colando = 0;
    irA('colar');
    sonar('colada');
    contar(true);
  };
  const CALOR: Record<Estado, number> = { helado: 0.2, frio: 0.62, bien: 1, caliente: 1.28, pasado: 1.55 };

  (lienzo as unknown as Record<string, unknown>).__juego = {
    estado: () => ({ fase, k, u, nivel, calor, transcurrido, totalCarga, capas: capas.length, baja, carga: nivelCarga(), llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, camara: { ...va } }),
    dibujar: (dt = 0.05, veces = 1) => {
      for (let i = 0; i < veces; i++) { reloj += dt; avanzar(dt); encuadrar(dt); }
      pintar();
    },
  };

  return {
    lista,
    margenes: (m) => { margen = { ...m }; pedir(); },
    fase: (f) => {
      if (f === 'preparar') { k = 0; u = 0.4; colando = -1; helado = false; nivel = 0.1; calorMeta = 1; cola.length = 0; llenarDeCapas(); }
      if (f === 'portada') { colando = -1; helado = false; calorMeta = 1; }
      irA(f);
    },
    tolvas: ponerTolvas,
    verter: (m, kg) => {
      const n = Math.min(16, Math.max(2, Math.round(kg / 90)));
      const ultimo = cola.at(-1);
      if (ultimo?.m === m) ultimo.faltan = Math.min(26, ultimo.faltan + n);
      else cola.push({ m, faltan: n });
      sonar('piedras', 0.5);
    },
    cargar: (receta, estado) => {
      leerReceta(receta);
      viajes = ['nada', ...Array.from({ length: CARGAS }, () => CICLO).flat(), 'nada'];
      duraciones = viajes.map((_, i) => (i === 0 ? 3 : i < 3 ? 3.7 : Math.max(1.35, 3 - i * 0.24)));
      k = 0;
      u = 0.68;
      transcurrido = 0;
      totalCarga = duraciones.reduce((a, b) => a + b, 0) - duraciones[0] * u;
      nivel = 0.1;
      helado = estado === 'helado';
      calorMeta = CALOR[estado];
      irA('cargar');
      contar(true);
    },
    abrir,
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
