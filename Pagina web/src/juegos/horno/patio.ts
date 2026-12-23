// El patio de tolvas y los dos que llenan los skips: el carro báscula, que recorre las tolvas de
// minerales y fundentes, y la tolva pesadora del coque, que está encima del foso. Los dos reciben
// el encargo de un viaje, lo juntan y lo descargan cuando el skip está abajo.
import * as THREE from 'three';
import { v3, type Taller } from '../../espacio3d/base';
import { armarCarro, X_FOSO, Y_RIEL, type Trozo } from '../../espacio3d/carroBascula';
import type { armarPlanta } from '../../espacio3d/plantaHorno';
import { ALTO_COQUE, armarPesadora, crearTolvas, X_COQUE, Y_BOCA, type Guia } from '../../espacio3d/tolvas';
import type { MaterialId } from './balance';
import { ORDEN } from './materiales';

/** La primera tolva del carro; las demás siguen hacia la izquierda. */
export const X_TOLVA = -9.2;
export const PASO_TOLVA = 1.66;
/** Cuánto más arriba está la tolva de ese material. */
export const altoDe = (m: MaterialId) => (m === 'coque' ? ALTO_COQUE : 0);

export type Parte = { m: MaterialId; kg: number };
/** Lo que saben hacer el carro báscula y la tolva pesadora. */
export type Llenador = {
  /** Junta eso y lo descarga en ese skip cuando `listo` lo permita. */
  mandar: (que: Parte[], listo: () => boolean, skip: number, prisa: number) => void;
  /** Segundos que tarda en juntarlo y descargarlo, sin prisa. */
  demora: (que: Parte[]) => number;
  /** Mientras se arma la carga: deja la aguja en esos kilos. */
  pesar: (m: MaterialId, kg: number) => void;
  soltarTodo: () => void;
  avanzar: (dt: number) => void;
  pesando: () => boolean;
  descargando: () => boolean;
  /** Cuánto del viaje ya cayó en el skip, de 0 a 1. */
  vertido: () => number;
  /** kg que marca la aguja. */
  marca: () => number;
  /** Para tocarlo en la escena. */
  zona: THREE.Mesh;
};
/** `suelta` descarga en el foso: lo del viaje, que llena el skip, o lo que sobraba en el carro. */
type Orden = { ir: number } | { toma: MaterialId; kg: number } | { espera: () => boolean } | { suelta: 'viaje' | 'sobra' };

const entre = THREE.MathUtils.clamp;
const azar = () => Math.random() - 0.5;
/** Segundos que tardan en caer esos kilos, y los que tarda en vaciarse lo que se pesó. */
const tarda = (kg: number) => 0.5 + 0.85 * Math.sqrt(kg / 9000);
const VACIA_EN = 0.95;

export function crearPatio(
  taller: Taller, planta: ReturnType<typeof armarPlanta>, trozo: Record<MaterialId, Trozo>,
  sonar: (r: 'piedras' | 'descarga' | 'carro', fuerza?: number) => void,
) {
  const { escena, guardar, poner, tactil } = taller;
  const patio = new THREE.Group();
  escena.add(patio);

  // --- Las tolvas ------------------------------------------------------------------------
  const zonaMat = guardar(new THREE.MeshBasicMaterial({ visible: false }));
  const geoZona = guardar(new THREE.BoxGeometry(1.56, 2.7, 1.7));
  const armar = crearTolvas(taller, planta);
  const tolvas = ORDEN.map((id) => {
    // la del coque se apoya en un marco encima del foso: sus patas empiezan más arriba
    const { g, boca } = armar(trozo[id], id === 'coque' ? 3.12 : 0);
    g.position.set(X_COQUE, altoDe(id), 0);
    patio.add(g);
    const zona = new THREE.Mesh(geoZona, zonaMat);
    zona.position.y = 4.1;
    zona.userData.material = id;
    g.add(zona);
    return { id, g, zona, boca, abre: 0 };
  });
  const tolvaDe = (m: MaterialId) => tolvas[ORDEN.indexOf(m)];
  let presentes: MaterialId[] = [];

  // el marco que señala la tolva escogida
  const marca = new THREE.Group();
  const luzMarca = guardar(new THREE.MeshBasicMaterial({ color: 0xffd08a }));
  [-0.83, 0.83].forEach((x) => poner(new THREE.BoxGeometry(0.045, 1.98, 0.045), luzMarca, marca, v3(x, 4.02, 0.8)));
  [3.03, 5.01].forEach((y) => poner(new THREE.BoxGeometry(1.7, 0.045, 0.045), luzMarca, marca, v3(0, y, 0.8)));
  marca.visible = false;
  patio.add(marca);

  // --- Lo que cae ---------------------------------------------------------------------------
  let tiempo = 0;
  const caen = Array.from({ length: tactil ? 60 : 110 }, () => {
    const m: THREE.Mesh = new THREE.Mesh(planta.geoPiedra, planta.oxido);
    m.visible = false;
    escena.add(m);
    return { m, vel: v3(), piso: 0, guia: null as Guia | null };
  });
  let turno = 0;
  const caer = (t: Trozo, desde: THREE.Vector3, v: THREE.Vector3, piso: number, guia: Guia | null = null, talla = 1) => {
    const p = caen[turno++ % caen.length];
    p.m.visible = true;
    p.m.material = t.material;
    p.m.geometry = t.geo;
    p.m.scale.setScalar(t.talla * talla * (0.7 + Math.random() * 0.45));
    p.m.position.copy(desde);
    p.vel.copy(v);
    p.piso = piso;
    p.guia = guia;
  };
  /** Suelta una piedra al comienzo de un tramo, un poco a un lado para que no bajen en fila. */
  const resbalar = (t: Trozo, guia: Guia, piso: number) => caer(
    t, guia.desde.clone().addScaledVector(guia.lado, azar() * 2), guia.dir.clone().multiplyScalar(guia.sale * (0.8 + Math.random() * 0.4)), piso, guia,
  );
  /** Abre la compuerta de una tolva; se cierra sola si nadie la mantiene abierta. */
  const abrir = (m: MaterialId, prisa: number) => {
    const t = tolvaDe(m);
    if (t.abre < 0.05 && prisa < 2.5) sonar('piedras', 0.7);
    t.abre = 1.12;
  };

  // --- El carro báscula ------------------------------------------------------------------------
  const crearCarro = (): Llenador & { tender: (desde: number) => void; x: () => number } => {
    const carro = armarCarro(taller, planta);
    const zona = new THREE.Mesh(guardar(new THREE.BoxGeometry(2.3, 1.3, 1.2)), zonaMat);
    zona.position.set(-0.3, 0.62, 0);
    carro.g.add(zona);
    let ordenes: Orden[] = [];
    let partes: Parte[] = [];
    let x = X_FOSO;
    let vel = 0;
    let aguja = 0;                     // llega un poco después que el peso
    let tope = 1;                      // con cuántos kilos se ve lleno
    let queda = 1;                     // mientras descarga, cuánto falta por caer
    let vertido = 0;
    let fondo = 0;
    let lado = 1;                      // hacia qué skip apunta la canaleta
    let prisa = 1;
    let resto = 0;
    const suma = () => partes.reduce((s, p) => s + p.kg, 0);
    const xDe = (m: MaterialId) => tolvaDe(m).g.position.x;

    /** De qué es la piedra `i` de `n`: lo que se cargó primero queda abajo. */
    const deQue = (i: number, n: number): MaterialId => {
      let falta = ((i + 0.5) / n) * suma();
      for (const p of partes) { falta -= p.kg; if (falta <= 0) return p.m; }
      return partes.at(-1)?.m ?? 'mineral';
    };
    /** Deja lo que estaba haciendo, menos una descarga ya pedida; si algo le queda, lo descarga. */
    const despejar = (descarga: boolean) => {
      const i = ordenes.findIndex((o) => 'suelta' in o);
      ordenes = i < 0 ? [] : ordenes.slice(0, i + 1);
      if (descarga && i < 0) ordenes.push({ ir: X_FOSO }, { suelta: 'sobra' });
    };

    const avanzar = (dt: number) => {
      const o = ordenes[0];
      let abre: MaterialId | null = null;
      let descarga = false;
      if (o && 'ir' in o) {
        const falta = o.ir - x;
        if (vel === 0 && Math.abs(falta) > 0.5 && prisa < 2.5) sonar('carro', entre(Math.abs(falta) / 5, 0.5, 1.4));
        // la aceleración va con el cuadrado, para que el viaje entero tarde `prisa` veces menos
        const acel = 9 * prisa * prisa;
        const quiere = Math.sign(falta) * Math.min(4.6 * prisa, Math.sqrt(2 * acel * Math.abs(falta)) * 0.9);
        vel += entre(quiere - vel, -acel * 1.6 * dt, acel * 1.6 * dt);
        x += vel * dt;
        const ahora = o.ir - x;
        if (Math.abs(ahora) < 0.015 || Math.sign(ahora) !== Math.sign(falta)) { x = o.ir; vel = 0; ordenes.shift(); }
      } else if (o && 'toma' in o) {
        let p = partes.find((y) => y.m === o.toma);
        if (!p) { p = { m: o.toma, kg: 0 }; partes.push(p); }
        const paso = (Math.max(1500, o.kg) / tarda(o.kg)) * prisa * dt;
        if (p.kg < o.kg) { p.kg = Math.min(o.kg, p.kg + paso); abre = o.toma; }
        else p.kg = Math.max(o.kg, p.kg - paso * 2);
        if (p.kg === o.kg) ordenes.shift();
      } else if (o && 'espera' in o) {
        if (o.espera()) ordenes.shift();
      } else if (o && 'suelta' in o) {
        descarga = true;
        if (queda === 1 && partes.length) sonar('descarga', prisa < 2.5 ? 0.7 : 0.4);
        queda = Math.max(0, queda - (dt * prisa) / VACIA_EN);
        if (o.suelta === 'viaje') vertido = 1 - queda;
        if (queda === 0) { ordenes.shift(); partes = []; queda = 1; }
      }
      fondo += ((descarga ? 1 : 0) - fondo) * Math.min(1, dt * 14 * prisa);

      if (dt > 0) resto = Math.min(6, resto + dt * 44 * Math.sqrt(prisa));
      while (resto > 1) {
        resto -= 1;
        if (abre) caer(trozo[abre], v3(x + azar() * 0.28, Y_BOCA - 0.08, azar() * 0.28), v3(0, -0.7, 0), Y_RIEL + 0.82);
        if (descarga && partes.length) caer(trozo[deQue(Math.floor(Math.random() * 20), 20)], v3(X_FOSO + azar() * 0.2, 1.62, azar() * 0.2), v3(1.6 + Math.random() * 0.45, -0.5, lado * 1.35), 0.95);
      }
      if (abre && dt > 0) abrir(abre, prisa);

      const kg = suma() * queda;
      aguja += (kg - aguja) * (1 - Math.exp(-dt * 9 * prisa));
      if (Math.abs(kg - aguja) < 2) aguja = kg;
      carro.mover(x, tiempo, Math.abs(vel) > 0.05);
      carro.llenar(entre(kg / tope, 0, 1), (i, n) => trozo[deQue(i, n)]);
      carro.pesar(aguja);
      carro.abrirFondo(fondo);
      carro.apuntar(lado);
    };
    return {
      avanzar, zona, tender: carro.tender,
      soltarTodo: () => { ordenes = []; partes = []; x = X_FOSO; vel = 0; queda = 1; vertido = 0; aguja = 0; },
      /** Empieza por el material más lejano. */
      mandar: (que, listo, skip, conPrisa) => {
        despejar(suma() > 0);
        [...que].sort((a, b) => xDe(a.m) - xDe(b.m)).forEach((p) => ordenes.push({ ir: xDe(p.m) }, { toma: p.m, kg: p.kg }));
        ordenes.push({ ir: X_FOSO }, { espera: listo }, { suelta: 'viaje' });
        tope = que.reduce((s, p) => s + p.kg, 0) || 1;
        vertido = 0;
        lado = skip ? 1 : -1;
        prisa = conPrisa;
      },
      demora: (que) => {
        const lejos = Math.max(0, ...que.map((p) => X_FOSO - xDe(p.m)));
        return (2 * lejos) / 4.6 + 0.45 * (que.length + 1) + que.reduce((s, p) => s + tarda(p.kg), 0) + VACIA_EN + 0.15;
      },
      pesar: (m, kg) => {
        prisa = 1.25;
        tope = 4500;
        despejar(partes.some((p) => p.m !== m && p.kg > 0));
        ordenes.push({ ir: xDe(m) }, { toma: m, kg });
      },
      pesando: () => ordenes.some((o) => 'toma' in o),
      descargando: () => queda < 1,
      vertido: () => vertido,
      marca: () => aguja,
      /** Dónde va, para la cámara y su rótulo. */
      x: () => x,
    };
  };

  // --- La tolva pesadora del coque -----------------------------------------------------------------
  const crearPesadora = (): Llenador & { enReloj: THREE.Vector3 } => {
    const pesadora = armarPesadora(taller, planta, trozo.coque);
    const zona = new THREE.Mesh(guardar(new THREE.BoxGeometry(1.1, 1.0, 1.2)), zonaMat);
    zona.position.set(X_COQUE - 0.2, 3.4, 0.1);
    zona.userData.material = 'coque' satisfies MaterialId;
    patio.add(zona);
    let kg = 0;
    let meta = 0;
    let tope = 1;
    let aguja = 0;
    let queda = 1;
    let vertido = 0;
    let compuerta = 0;
    let prisa = 1;
    let resto = 0;
    let puede: (() => boolean) | null = null;     // con un viaje encargado, dice si el skip ya está abajo
    const avanzar = (dt: number) => {
      const cae = kg < meta;
      let descarga = false;
      if (kg !== meta) {
        const paso = (Math.max(1500, meta) / tarda(meta)) * prisa * dt;
        kg = cae ? Math.min(meta, kg + paso) : Math.max(meta, kg - paso * 2);
      } else if (puede?.()) {
        descarga = true;
        if (queda === 1) sonar('descarga', prisa < 2.5 ? 0.6 : 0.35);
        queda = Math.max(0, queda - (dt * prisa) / VACIA_EN);
        vertido = 1 - queda;
        if (queda === 0) { kg = 0; meta = 0; queda = 1; puede = null; }
      }
      compuerta += ((descarga ? 1 : 0) - compuerta) * Math.min(1, dt * 14 * prisa);

      if (dt > 0) resto = Math.min(6, resto + dt * 46 * Math.sqrt(prisa));
      while (resto > 1) {
        resto -= 1;
        if (cae) {
          resbalar(trozo.coque, pesadora.porCriba, pesadora.fondo);
          if (Math.random() < 0.6) caer(trozo.coque, pesadora.finos.criba.clone().add(v3(azar() * 0.16, 0, azar() * 0.2)), v3(0, -0.3, 0), 3.55, null, 0.24);
          if (Math.random() < 0.35) caer(trozo.coque, pesadora.finos.cajon.clone().add(v3(azar() * 0.05, 0, azar() * 0.05)), v3(0, -0.4, 0), 0.4, null, 0.22);
        }
        if (descarga && kg > 0) resbalar(trozo.coque, pesadora.porCanaleta, 1.1);
      }
      if (cae && dt > 0) abrir('coque', prisa);

      const neto = kg * queda;
      aguja += (neto - aguja) * (1 - Math.exp(-dt * 9 * prisa));
      if (Math.abs(neto - aguja) < 2) aguja = neto;
      pesadora.pesar(aguja);
      pesadora.llenar(entre(neto / tope, 0, 1));
      pesadora.abrir(compuerta);
      pesadora.cribar(cae && dt > 0, tiempo);
    };
    return {
      avanzar, zona, enReloj: pesadora.enReloj,
      soltarTodo: () => { kg = 0; meta = 0; queda = 1; vertido = 0; aguja = 0; puede = null; },
      mandar: (que, listo, _skip, conPrisa) => {
        kg *= queda;
        meta = que[0]?.kg ?? 0;
        tope = meta || 1;
        queda = 1;
        vertido = 0;
        puede = listo;
        prisa = conPrisa;
      },
      demora: (que) => tarda(que[0]?.kg ?? 0) + VACIA_EN + 0.15,
      pesar: (_m, cuanto) => { prisa = 1.25; tope = 6500; meta = cuanto; },
      pesando: () => kg !== meta,
      descargando: () => queda < 1,
      vertido: () => vertido,
      marca: () => aguja,
    };
  };

  const carro = crearCarro();
  const pesadora = crearPesadora();
  const soltarTodo = () => { carro.soltarTodo(); pesadora.soltarTodo(); };

  return {
    carro, pesadora, soltarTodo, tolvas, tolvaDe,
    /** Quién llena el skip que lleva eso. */
    quien: (v: string): Llenador => (v === 'coque' ? pesadora : carro),
    ponerTolvas: (cuales: MaterialId[]) => {
      presentes = ORDEN.filter((m) => cuales.includes(m));
      const delCarro = presentes.filter((m) => m !== 'coque');
      tolvas.forEach((t) => {
        t.g.visible = presentes.includes(t.id);
        if (t.id !== 'coque') t.g.position.x = X_TOLVA - Math.max(0, delCarro.indexOf(t.id)) * PASO_TOLVA;
      });
      carro.tender(X_TOLVA - (delCarro.length - 1) * PASO_TOLVA - 1.7);
      soltarTodo();
    },
    avanzar: (dt: number) => {
      tiempo += dt;
      carro.avanzar(dt);
      pesadora.avanzar(dt);
      tolvas.forEach((t) => {
        t.abre = Math.max(0, t.abre - dt * 7);
        t.boca.position.z = Math.min(1, t.abre * 2) * 0.38;
      });
      caen.forEach((p) => {
        if (!p.m.visible) return;
        if (p.guia && p.m.position.y > p.guia.hasta) p.vel.addScaledVector(p.guia.dir, p.guia.acel * dt);
        else p.vel.y -= 9 * dt;
        p.m.position.addScaledVector(p.vel, dt);
        p.m.rotation.x += dt * 5;
        if (p.m.position.y < p.piso) p.m.visible = false;
      });
    },
    presentes: () => presentes,
    /** Lo que se puede tocar para escoger un material. */
    zonas: () => [...tolvas.filter((t) => t.g.visible).map((t) => t.zona), pesadora.zona],
    senalar: (m: MaterialId | null) => {
      marca.visible = m !== null;
      if (m) marca.position.set(tolvaDe(m).g.position.x, altoDe(m), 0);
    },
  };
}
