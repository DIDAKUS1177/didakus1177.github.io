// Escenas 3D de la muestra de analítica: cada una explica, paso a paso, cómo se
// arma el gráfico que tiene al lado. Usan los mismos datos de ejemplo que los
// gráficos (analitica/datos.ts) y el mismo marco que las escenas de los proyectos.
import * as THREE from 'three';
import { crearTaller, rodar, v3, type Escena3D, type Montaje } from './base';
import { ISHIKAWA, KPIS, tendencia, type FilaPareto } from '../analitica/datos';

const AZUL = 0x338ced;
const AZUL_CLARO = 0x93c5fd;
const NARANJA = 0xe76624;
const GRIS = 0x566176;
const ACERO = 0x8ea3bd;

const limitar = (x: number) => Math.min(1, Math.max(0, x));
const tramo = (t: number, a: number, b: number) => limitar((t - a) / (b - a));
const suave = (x: number) => x * x * (3 - 2 * x);
const salida = (x: number) => 1 - (1 - x) ** 3;

// En pausa la escena nunca queda vacía: si iba empezando o recogiéndose, pasa al
// momento en que se ve completa
const quieta = (pausa: boolean, t: number, T: number, completa: number) => (pausa && (t < 4 || t > T - 1.8) ? completa : t);

type Extra = { alPaso: (paso: number) => void };

/** Avisa a la página cuando cambia el paso de la explicación. */
const avisador = (alPaso: (paso: number) => void) => {
  let actual = -1;
  return (paso: number) => { if (paso !== actual) { actual = paso; alPaso(paso); } };
};

/* ------------------------------------------------------------------ Pareto */

export type PartePareto = 'vitales' | 'ochenta' | 'acumulado' | 'triviales' | 'c0' | 'c1' | 'c2';

/** Hacen falta al menos dos causas. */
export function crearPareto(m: Montaje<PartePareto> & Extra & { filas: FilaPareto[] }): Escena3D | null {
  const taller = crearTaller(m.contenedor);
  if (!taller) return null;
  const { escena, std, poner, resplandor, suelo, guardar } = taller;
  suelo(7.5, 0);

  const FILAS = m.filas;
  const N = FILAS.length;
  const VITALES = FILAS.filter((f) => f.vital).length;
  const ALTO = 4;                           // el total (100 %) mide 4 de alto
  const PASO = N <= 5 ? 1.02 : Math.max(0.64, 5.6 / N);
  const ANCHO = 0.6 * PASO;
  const xOrden = (i: number) => (i - (N - 1) / 2) * PASO;
  // dónde aparece cada causa antes de ordenar: siempre el mismo desorden
  const DESORDEN = FILAS.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % 11) - ((b * 7 + 3) % 11));
  const FONDO_Z = -0.9;

  const geoBarra = guardar(new THREE.BoxGeometry(ANCHO, 1, 0.62));
  geoBarra.translate(0, 0.5, 0);
  const vital = new THREE.Color(AZUL);
  const resto = new THREE.Color(GRIS);
  const neutro = new THREE.Color(ACERO);
  const barras = FILAS.map((f) => {
    const mat = std(ACERO, { roughness: 0.35, metalness: 0.3, emissive: AZUL, emissiveIntensity: 0 });
    const barra = poner(geoBarra, mat);
    return { barra, mat, alto: (f.parte / 100) * ALTO };
  });

  // El acumulado detrás: una escalera de vidrio en la misma escala
  const matEscalon = std(AZUL_CLARO, { transparent: true, opacity: 0.16, depthWrite: false, roughness: 0.2 });
  const escalones = FILAS.map((f, i) => {
    const e = poner(geoBarra, matEscalon);
    e.position.set(xOrden(i), 0, FONDO_Z);
    return { e, alto: (f.acumulado / 100) * ALTO };
  });
  const puntos = FILAS.map((f, i) => v3(xOrden(i), (f.acumulado / 100) * ALTO, FONDO_Z));
  const camino = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < puntos.length; i++) camino.add(new THREE.LineCurve3(puntos[i - 1], puntos[i]));
  const geoLinea = guardar(new THREE.TubeGeometry(camino, 120, 0.04, 8, false));
  const totalIndices = geoLinea.index?.count ?? 0;
  const matNaranja = std(NARANJA, { emissive: NARANJA, emissiveIntensity: 0.9, roughness: 0.4 });
  const linea = poner(geoLinea, matNaranja);
  const marcas = puntos.map((p) => poner(new THREE.SphereGeometry(0.09, 16, 12), matNaranja, escena, p));

  // La línea del 80 %: un plano de luz que corta la escalera
  const Y80 = 0.8 * ALTO;
  const LARGO = N * PASO + 0.5;
  const plano = new THREE.Group();
  plano.position.set(0, Y80, -0.4);
  escena.add(plano);
  const matPlano = guardar(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const hoja = poner(new THREE.PlaneGeometry(LARGO, 2.1), matPlano, plano);
  hoja.rotation.x = -Math.PI / 2;
  const matBorde = guardar(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  const borde = new THREE.LineSegments(guardar(new THREE.EdgesGeometry(hoja.geometry)), matBorde);
  borde.rotation.x = -Math.PI / 2;
  plano.add(borde);

  const medioVital = (xOrden(0) + xOrden(VITALES - 1)) / 2;
  const brillo = resplandor(v3(medioVital, 1.4, 0), 3.2, AZUL, 0);

  const T = 15;
  const T_QUIETO = 10.5;
  let t = 0;
  const paso = avisador(m.alPaso);
  let realce = 0;
  let trazo = 0;
  let corte = 0;

  const avanzar = (dt: number) => {
    t = quieta(m.pausado(), (t + dt) % T, T, T_QUIETO);
    const fin = 1 - suave(tramo(t, 13.2, 14.6));          // al final todo baja y vuelve a empezar
    const orden = suave(tramo(t, 2.2, 3.9));
    realce = suave(tramo(t, 8.2, 9.2)) * fin;
    barras.forEach((b, i) => {
      const crece = salida(tramo(t, 0.2 + i * (1.12 / N), 1.1 + i * (1.12 / N)));
      b.barra.scale.y = Math.max(0.001, b.alto * crece * fin);
      b.barra.visible = crece * fin > 0.002;
      const k = limitar(orden * 1.4 - i * (0.5 / N));
      const x0 = xOrden(DESORDEN[i]);
      b.barra.position.set(x0 + (xOrden(i) - x0) * suave(k), Math.sin(Math.PI * suave(k)) * 0.5, 0);
      const destino = i < VITALES ? vital : resto;
      b.mat.color.copy(neutro).lerp(destino, realce);
      b.mat.emissiveIntensity = i < VITALES ? realce * 0.55 : 0;
    });
    escalones.forEach((e, i) => {
      const crece = salida(tramo(t, 4 + i * (1.5 / N), 4.9 + i * (1.5 / N)));
      e.e.scale.y = Math.max(0.001, e.alto * crece * fin);
      e.e.visible = crece * fin > 0.002;
    });
    trazo = suave(tramo(t, 4.6, 7)) * fin;
    geoLinea.setDrawRange(0, Math.floor(totalIndices * trazo / 6) * 6);
    linea.visible = trazo > 0.001;
    marcas.forEach((mk, i) => {
      const lugar = i / (N - 1);
      const sale = salida(tramo(trazo, Math.max(0, lugar - 0.05), lugar + 0.08));
      mk.scale.setScalar(Math.max(0.001, sale));
      mk.visible = sale > 0.002;
    });
    corte = suave(tramo(t, 7, 8.2)) * fin;
    plano.scale.set(Math.max(0.001, corte), 1, 1);
    plano.visible = corte > 0.002;
    matPlano.opacity = 0.1 * corte;
    matBorde.opacity = 0.55 * corte;
    brillo.material.opacity = 0.35 * realce;
    paso(t < 2.2 ? 0 : t < 4 ? 1 : t < 7 ? 2 : 3);
  };

  return rodar(taller, m, {
    nombre: 'pareto',
    encuadre: {
      objetivo: v3(0, 2.0, -0.35),
      medioAlto: 2.95,
      medioAncho: (a) => (a < 1.1 ? 3.4 : 3.3) * Math.max(1, LARGO / 5.6),
      azimut: 0.42, elevacion: 0.28, vaiven: 0.12, limite: 0.7,
    },
    rotulos: [
      { parte: 'vitales', punto: () => v3(medioVital, barras[0].alto + 0.25, 0), dx: -30, dy: -34, opacidad: () => realce },
      { parte: 'ochenta', punto: () => v3(LARGO / 2, Y80, -0.4), dx: 18, dy: -26, opacidad: () => corte },
      { parte: 'acumulado', punto: () => puntos[puntos.length - 1], dx: 16, dy: -20, opacidad: () => tramo(trazo, 0.9, 1) },
      { parte: 'triviales', punto: () => v3(xOrden(Math.min(N - 1, VITALES + 1)), 0.55, 0), dx: 22, dy: 22, opacidad: () => realce },
      // en el Data Lab las primeras causas llevan su nombre
      ...(['c0', 'c1', 'c2'] as const).slice(0, N).map((parte, i) => ({
        parte, punto: () => v3(xOrden(i), barras[i].alto + 0.1, 0.3), dx: -22 + i * 26, dy: -46 - i * 6, opacidad: () => realce,
      })),
    ],
    avanzar,
    estado: () => ({ t, realce, trazo, corte }),
  });
}

/* ---------------------------------------------------------------- Ishikawa */

export type ParteIshikawa = 'efecto' | 'raiz' | 'f0' | 'f1' | 'f2' | 'f3' | 'f4' | 'f5';

export function crearIshikawa(m: Montaje<ParteIshikawa> & Extra): Escena3D | null {
  const taller = crearTaller(m.contenedor);
  if (!taller) return null;
  const { escena, std, poner, barra, resplandor, guardar } = taller;

  const COLA = v3(-4.2, 0, 0);
  const CUELLO = v3(2.7, 0, 0);
  const matEspina = std(AZUL, { emissive: AZUL, emissiveIntensity: 0.7, roughness: 0.4 });
  const espina = barra(COLA, CUELLO, 0.06, matEspina);
  const cabeza = poner(new THREE.ConeGeometry(0.4, 0.9, 32), matEspina, escena, v3(3.13, 0, 0));
  cabeza.rotation.z = -Math.PI / 2;
  const luzCabeza = resplandor(v3(3.1, 0, 0), 2.2, AZUL, 0);

  // Seis espinas, tres arriba y tres abajo, unidas a la central en el mismo punto
  const UNIONES = [-2.8, -1.0, 0.8];
  const huesos = ISHIKAWA.familias.map((f, i) => {
    const arriba = i < 3;
    const union = v3(UNIONES[i % 3], 0, 0);
    const punta = v3(UNIONES[i % 3] - 1.2, arriba ? 1.9 : -1.9, arriba ? -0.45 : 0.45);
    const mat = std(0x64748b, { emissive: AZUL_CLARO, emissiveIntensity: 0, roughness: 0.5 });
    const hueso = barra(punta, union, 0.035, mat);
    const causas = f.causas.map((c, j) => {
      const k = f.causas.length === 1 ? 0.45 : 0.3 + j * 0.4;
      const p = punta.clone().lerp(union, k);
      const raiz = !!c.raiz;
      const matNodo = std(raiz ? 0xe2e8f0 : 0xcbd5e1, { emissive: raiz ? NARANJA : AZUL_CLARO, emissiveIntensity: 0.15, roughness: 0.3 });
      const nodo = poner(new THREE.SphereGeometry(raiz ? 0.13 : 0.1, 20, 14), matNodo, escena, p);
      return { p, raiz, nodo, matNodo };
    });
    return { union, punta, hueso, mat, causas };
  });
  const raiz = huesos.flatMap((h) => h.causas.map((c) => ({ ...c, hueso: h }))).find((c) => c.raiz)!;
  const luzRaiz = resplandor(raiz.p, 1.4, NARANJA, 0);

  // Pulsos: viajan de cada causa a su espina y de ahí a la cabeza
  const geoPulso = guardar(new THREE.SphereGeometry(0.08, 12, 10));
  const matPulso = guardar(new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const matPulsoRaiz = guardar(new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const pulsos = huesos.flatMap((h, i) => h.causas.map((c, j) => {
    const malla = new THREE.Mesh(geoPulso, c.raiz ? matPulsoRaiz : matPulso);
    malla.scale.setScalar(c.raiz ? 1.5 : 1);
    escena.add(malla);
    return { malla, desde: c.p, union: h.union, fase: (i * 0.37 + j * 0.53) % 1, raiz: c.raiz };
  }));
  const enCamino = (desde: THREE.Vector3, union: THREE.Vector3, k: number, salidaV: THREE.Vector3) => {
    // primer tramo hasta la espina central, luego por ella hasta la cabeza
    const l1 = desde.distanceTo(union);
    const l2 = union.distanceTo(CUELLO);
    const d = k * (l1 + l2);
    return d < l1 ? salidaV.copy(desde).lerp(union, d / l1) : salidaV.copy(union).lerp(CUELLO, (d - l1) / l2);
  };

  // El aro que revisa cada familia
  const matAro = guardar(new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const aro = poner(new THREE.TorusGeometry(0.2, 0.018, 8, 40), matAro);

  const T = 16;
  const T_QUIETO = 14;
  let t = 0;
  const paso = avisador(m.alPaso);
  let hallazgo = 0;
  let armado = 0;
  const auxV = v3();
  const eje = v3(1, 0, 0);

  const avanzar = (dt: number) => {
    t = quieta(m.pausado(), (t + dt) % T, T, T_QUIETO);
    const fin = 1 - suave(tramo(t, 15.3, 16));
    const crece = salida(tramo(t, 0.1, 1.8));
    espina.scale.set(1, Math.max(0.001, crece * fin), 1);
    // el cilindro crece desde la cola: se corre su centro a medida que se alarga
    espina.position.copy(COLA).addScaledVector(eje, (CUELLO.x - COLA.x) * 0.5 * crece * fin);
    cabeza.scale.setScalar(Math.max(0.001, salida(tramo(t, 1.5, 2.3)) * fin));
    armado = tramo(t, 2.4, 4.4) * fin;
    huesos.forEach((h, i) => {
      const k = salida(tramo(armado, i * 0.12, i * 0.12 + 0.4));
      h.hueso.scale.set(1, Math.max(0.001, k), 1);
      h.hueso.position.copy(h.union).lerp(h.punta, 0.5 * k);
      h.causas.forEach((c) => c.nodo.scale.setScalar(Math.max(0.001, salida(tramo(k, 0.6, 1)))));
    });

    // pulsos en la fase de las familias, y el de la raíz al final
    const flujo = tramo(t, 4.4, 4.9) * (1 - tramo(t, 7.6, 8.1));
    hallazgo = suave(tramo(t, 12.8, 13.6)) * fin;
    matPulso.opacity = 0.9 * flujo;
    matPulsoRaiz.opacity = 0.95 * Math.max(flujo, hallazgo);
    pulsos.forEach((p) => {
      const ver = p.raiz ? Math.max(flujo, hallazgo) : flujo;
      p.malla.visible = ver > 0.01;
      if (!p.malla.visible) return;
      const k = (t * 0.42 + p.fase) % 1;
      enCamino(p.desde, p.union, k, auxV);
      p.malla.position.copy(auxV);
    });

    // revisión: el aro recorre una espina tras otra
    const revision = tramo(t, 8.0, 12.8);
    const actual = revision > 0 && revision < 1 ? Math.floor(revision * huesos.length) : -1;
    huesos.forEach((h, i) => {
      const encendido = i === actual ? 1 : 0;
      h.mat.emissiveIntensity += (encendido * 0.9 - h.mat.emissiveIntensity) * 0.15;
      h.causas.forEach((c) => {
        const meta = c.raiz ? 0.15 + hallazgo * 1.2 : 0.15 * (1 - hallazgo * 0.8);
        c.matNodo.emissiveIntensity = meta;
      });
    });
    if (actual >= 0) {
      const h = huesos[actual];
      const k = (revision * huesos.length) % 1;
      aro.position.copy(h.punta).lerp(h.union, k);
      aro.lookAt(auxV.copy(h.union).sub(h.punta).add(aro.position));
      matAro.opacity = Math.sin(Math.PI * k) * 0.9;
    } else {
      matAro.opacity = 0;
    }
    luzRaiz.material.opacity = 0.8 * hallazgo * (0.75 + 0.25 * Math.sin(t * 5));
    luzCabeza.material.opacity = 0.25 * crece * fin + 0.25 * hallazgo;
    paso(t < 2.4 ? 0 : t < 8 ? 1 : t < 12.8 ? 2 : 3);
  };

  const rotulosFamilias = huesos.map((h, i) => ({
    parte: `f${i}` as ParteIshikawa,
    punto: () => h.punta,
    dx: -10,
    dy: i < 3 ? -16 : 12,
    // al encontrar la raíz las familias se atenúan, salvo en pausa (ahí es la única vista)
    opacidad: () => tramo(armado, i * 0.1 + 0.3, i * 0.1 + 0.45) * (1 - hallazgo * (m.pausado() ? 0 : 0.6)),
  }));

  return rodar(taller, m, {
    nombre: 'ishikawa',
    encuadre: {
      objetivo: v3(-0.35, -0.38, 0),
      medioAlto: 2.85,
      medioAncho: (a) => (a < 1.1 ? 4.55 : 4.45),
      azimut: 0.24, elevacion: 0.17, vaiven: 0.14, limite: 0.7,
    },
    rotulos: [
      { parte: 'efecto', punto: () => v3(3.2, 0.42, 0), dx: -16, dy: -30 },
      { parte: 'raiz', punto: () => raiz.p, dx: 24, dy: -26, opacidad: () => hallazgo },
      ...rotulosFamilias,
    ],
    avanzar,
    estado: () => ({ t, hallazgo, armado }),
  });
}

/* ------------------------------------------------- Indicadores contra su meta */

export type ParteKpi = 'k0' | 'k1' | 'k2' | 'k3' | 'k4' | 'k5';

export function crearKpi(m: Montaje<ParteKpi> & Extra & { alFoco: (i: number) => void }): Escena3D | null {
  const taller = crearTaller(m.contenedor);
  if (!taller) return null;
  const { escena, std, poner, resplandor, guardar } = taller;

  const grupo = new THREE.Group();
  escena.add(grupo);
  const ALTO = 3.2;                       // 100 puntos
  const R = 1.95;
  const base = poner(new THREE.CylinderGeometry(2.8, 2.9, 0.16, 72), std(0x1b2333, { roughness: 0.8, metalness: 0.2 }), grupo, v3(0, -0.08, 0));
  void base;
  // tres anillos en el piso, solo de adorno
  [0.9, 1.8, 2.6].forEach((r) => {
    const anillo = new THREE.LineLoop(
      guardar(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => v3(Math.cos((i / 96) * Math.PI * 2) * r, 0.005, Math.sin((i / 96) * Math.PI * 2) * r)))),
      guardar(new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.35 })),
    );
    grupo.add(anillo);
  });

  const geoColumna = guardar(new THREE.CylinderGeometry(0.24, 0.24, 1, 36));
  geoColumna.translate(0, 0.5, 0);
  const geoAro = guardar(new THREE.TorusGeometry(0.35, 0.017, 8, 48));
  const columnas = KPIS.map((k, i) => {
    const a = (i / KPIS.length) * Math.PI * 2 + Math.PI / 6;
    const pos = v3(Math.cos(a) * R, 0, Math.sin(a) * R);
    const mat = std(AZUL, { roughness: 0.3, metalness: 0.35, emissive: AZUL, emissiveIntensity: 0.05 });
    const columna = poner(geoColumna, mat, grupo, pos);
    const matAro = std(0xe2e8f0, { emissive: 0xcbd5e1, emissiveIntensity: 0.35, roughness: 0.3 });
    const aroMeta = poner(geoAro, matAro, grupo, pos.clone());
    aroMeta.rotation.x = Math.PI / 2;
    const falta = Math.max(0, k.meta - k.actual);
    const matBrecha = std(NARANJA, { emissive: NARANJA, emissiveIntensity: 0.7, transparent: true, opacity: 0.55, depthWrite: false });
    const brecha = falta > 0 ? poner(geoColumna, matBrecha, grupo, pos.clone()) : null;
    const cumple = falta === 0 ? resplandor(v3(pos.x, (k.actual / 100) * ALTO + 0.05, pos.z), 1.2, 0x2dd4bf, 0, grupo) : null;
    return { k, pos, mat, columna, aroMeta, brecha, cumple, alto: (k.actual / 100) * ALTO, altoMeta: (k.meta / 100) * ALTO };
  });

  // El polígono del radar: une las puntas de las columnas
  const geoRadar = guardar(new THREE.BufferGeometry().setFromPoints(columnas.map((c) => v3(c.pos.x, c.alto, c.pos.z))));
  const matRadar = guardar(new THREE.LineBasicMaterial({ color: AZUL_CLARO, transparent: true, opacity: 0 }));
  grupo.add(new THREE.LineLoop(geoRadar, matRadar));

  const T = 16.5;
  const T_QUIETO = 6;
  let t = 0;
  let giro = 0;
  const paso = avisador(m.alPaso);
  const foco = avisador(m.alFoco);
  m.alFoco(-1);
  let enFoco = -1;
  let aros = 0;
  let presencia = 1;

  const avanzar = (dt: number) => {
    t = quieta(m.pausado(), (t + dt) % T, T, T_QUIETO);
    giro += dt * 0.12;
    grupo.rotation.y = giro;
    const fin = 1 - suave(tramo(t, 15.8, 16.5));
    presencia = fin;
    aros = salida(tramo(t, 2.4, 3.6));
    const brechas = suave(tramo(t, 3.6, 4.8));
    // en pausa no se recorre: todo queda a la vista
    const ronda = !m.pausado() && t >= 4.8 && t < 15.6 ? Math.floor((t - 4.8) / 1.8) % columnas.length : -1;
    enFoco = ronda;
    columnas.forEach((c, i) => {
      const crece = salida(tramo(t, 0.2 + i * 0.3, 1.2 + i * 0.3)) * fin;
      c.columna.scale.y = Math.max(0.001, c.alto * crece);
      c.columna.visible = crece > 0.002;
      c.aroMeta.position.y = c.altoMeta + (1 - aros) * 2.2;
      c.aroMeta.scale.setScalar(Math.max(0.001, aros * fin));
      c.aroMeta.visible = aros * fin > 0.002;
      if (c.brecha) {
        c.brecha.position.y = c.alto * crece;
        c.brecha.scale.y = Math.max(0.001, (c.altoMeta - c.alto) * brechas * fin);
        c.brecha.visible = brechas * fin > 0.002;
      }
      if (c.cumple) c.cumple.material.opacity = 0.7 * brechas * fin;
      const brillo = ronda === -1 ? 0.08 : i === ronda ? 0.65 : 0.02;
      c.mat.emissiveIntensity += (brillo - c.mat.emissiveIntensity) * 0.12;
    });
    matRadar.opacity = 0.5 * tramo(t, 2.6, 3.4) * fin;
    paso(t < 2.4 ? 0 : t < 3.6 ? 1 : t < 4.8 ? 2 : 3);
    foco(ronda);
  };

  return rodar(taller, m, {
    nombre: 'kpi',
    encuadre: {
      objetivo: v3(0, 1.2, 0),
      medioAlto: 3.1,
      medioAncho: (a) => (a < 1.1 ? 3.9 : 3.8),
      azimut: 0, elevacion: 0.36, vaiven: 0.1, limite: 0.6,
    },
    rotulos: columnas.map((c, i) => ({
      parte: `k${i}` as ParteKpi,
      punto: () => v3(c.pos.x, Math.max(c.altoMeta, c.alto) + 0.3, c.pos.z).applyEuler(grupo.rotation),
      dx: 12,
      dy: -12,
      opacidad: () => aros * presencia * (enFoco === -1 || enFoco === i ? 1 : 0.35),
    })),
    avanzar,
    estado: () => ({ t, enFoco }),
  });
}

/* ------------------------------------------------------------- Tendencia */

export type ParteTendencia = 'real' | 'hoy' | 'pronostico' | 'rango';

export function crearTendencia(m: Montaje<ParteTendencia> & Extra): Escena3D | null {
  const taller = crearTaller(m.contenedor);
  if (!taller) return null;
  const { escena, std, poner, resplandor, guardar } = taller;

  const datos = tendencia();
  const n = datos.filter((d) => d.real !== undefined).length;
  const X = (s: number) => (s - 6.5) * 0.78;
  const Y = (v: number) => ((v - 250) / 700) * 3.2;

  // Piso con rejilla y tres líneas de altura al fondo
  const rejilla = new THREE.GridHelper(10.4, 26, 0x334155, 0x1e293b);
  (rejilla.material as THREE.Material).transparent = true;
  (rejilla.material as THREE.Material).opacity = 0.6;
  escena.add(rejilla);
  guardar(rejilla.geometry);
  guardar(rejilla.material as THREE.Material);
  const matGuia = guardar(new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.35 }));
  [400, 600, 800].forEach((v) => {
    const g = guardar(new THREE.BufferGeometry().setFromPoints([v3(X(1) - 0.4, Y(v), -1.3), v3(X(12) + 0.4, Y(v), -1.3)]));
    escena.add(new THREE.Line(g, matGuia));
  });

  // El histórico: un tubo que se dibuja de izquierda a derecha, con sus puntos
  const pReal = datos.slice(0, n).map((d) => v3(X(d.semana), Y(d.real!), 0));
  const geoReal = guardar(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pReal, false, 'centripetal'), 200, 0.055, 10, false));
  const indicesReal = geoReal.index?.count ?? 0;
  const matReal = std(AZUL, { emissive: AZUL, emissiveIntensity: 0.8, roughness: 0.35 });
  poner(geoReal, matReal);
  const marcas = pReal.map((p) => poner(new THREE.SphereGeometry(0.085, 16, 12), std(0xdbeafe, { emissive: AZUL, emissiveIntensity: 0.5 }), escena, p));

  // La recta ajustada, delgada y tenue, de la primera a la última semana
  const matAjuste = guardar(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  const a1 = v3(X(1), Y(datos[0].ajuste), 0);
  const a2 = v3(X(datos.length), Y(datos[datos.length - 1].ajuste), 0);
  const ajuste = poner(new THREE.CylinderGeometry(0.014, 0.014, a1.distanceTo(a2), 8), matAjuste, escena, a1.clone().lerp(a2, 0.5));
  ajuste.quaternion.setFromUnitVectors(v3(0, 1, 0), a2.clone().sub(a1).normalize());

  // El pronóstico: un tubo punteado desde el último dato real
  const pPron = datos.slice(n - 1).map((d) => v3(X(d.semana), Y(d.pronostico!), 0));
  const geoPron = guardar(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pPron, false, 'centripetal'), 120, 0.042, 8, false));
  const indicesPron = geoPron.index?.count ?? 0;
  const matPron = guardar(new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xbfdbfe) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; varying vec2 vUv; void main(){ if (fract(vUv.x * 16.0) > 0.58) discard; gl_FragColor = vec4(uColor, 1.0); }',
  }));
  poner(geoPron, matPron);

  // El margen: una trompeta translúcida que se abre hacia el futuro
  const corte0 = X(n);
  const muestras = 32;
  const lados = 28;
  const posiciones: number[] = [];
  const indices: number[] = [];
  const rango = (s: number) => {
    // interpola el rango entre las semanas pronosticadas
    const i = Math.min(datos.length - 2, Math.max(n - 1, Math.floor(s) - 1));
    const d0 = datos[i];
    const d1 = datos[i + 1];
    const k = s - d0.semana;
    const bajo = d0.rango![0] + (d1.rango![0] - d0.rango![0]) * k;
    const alto = d0.rango![1] + (d1.rango![1] - d0.rango![1]) * k;
    return { centro: (bajo + alto) / 2, medio: (alto - bajo) / 2 };
  };
  for (let i = 0; i <= muestras; i++) {
    const s = n + (i / muestras) * (datos.length - n);
    const { centro, medio } = rango(s);
    const hy = (medio / 700) * 3.2;
    const hz = 0.05 + ((s - n) / (datos.length - n)) * 0.55;
    for (let j = 0; j < lados; j++) {
      const a = (j / lados) * Math.PI * 2;
      posiciones.push(X(s) - corte0, Y(centro) + Math.sin(a) * hy, Math.cos(a) * hz);
    }
  }
  for (let i = 0; i < muestras; i++) {
    for (let j = 0; j < lados; j++) {
      const a = i * lados + j;
      const b = i * lados + ((j + 1) % lados);
      indices.push(a, a + lados, b, b, a + lados, b + lados);
    }
  }
  const geoMargen = guardar(new THREE.BufferGeometry());
  geoMargen.setAttribute('position', new THREE.Float32BufferAttribute(posiciones, 3));
  geoMargen.setIndex(indices);
  const matMargen = guardar(new THREE.MeshBasicMaterial({ color: AZUL, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const margen = poner(geoMargen, matMargen, escena, v3(corte0, 0, 0));

  // "Hoy": un vidrio vertical en la última semana real
  const matHoy = guardar(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const hoy = poner(new THREE.PlaneGeometry(2.4, 3.2), matHoy, escena, v3(corte0, 1.6, 0));
  hoy.rotation.y = Math.PI / 2;
  const matBordeHoy = guardar(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  const bordeHoy = new THREE.LineSegments(guardar(new THREE.EdgesGeometry(hoy.geometry)), matBordeHoy);
  bordeHoy.position.copy(hoy.position);
  bordeHoy.rotation.copy(hoy.rotation);
  escena.add(bordeHoy);

  // Una sonda recorre el pronóstico
  const curvaPron = new THREE.CatmullRomCurve3(pPron, false, 'centripetal');
  const sonda = resplandor(pPron[0].clone(), 0.7, 0xbfdbfe, 0);

  const T = 14;
  const T_QUIETO = 8.1;
  let t = 0;
  const paso = avisador(m.alPaso);
  let dibujo = 0;
  let futuro = 0;
  let vidrio = 0;

  const avanzar = (dt: number) => {
    t = quieta(m.pausado(), (t + dt) % T, T, T_QUIETO);
    const fin = 1 - suave(tramo(t, 13.3, 14));
    dibujo = suave(tramo(t, 0.2, 3.4)) * fin;
    geoReal.setDrawRange(0, Math.floor(indicesReal * dibujo / 6) * 6);
    marcas.forEach((mk, i) => mk.scale.setScalar(Math.max(0.001, salida(tramo(dibujo, i / (n - 1) - 0.04, i / (n - 1) + 0.06)))));
    const recta = suave(tramo(t, 3.5, 5)) * fin;
    ajuste.scale.set(1, Math.max(0.001, recta), 1);
    matAjuste.opacity = 0.45 * recta;
    vidrio = suave(tramo(t, 5, 5.6)) * fin;
    matHoy.opacity = 0.07 * vidrio;
    matBordeHoy.opacity = 0.5 * vidrio;
    futuro = suave(tramo(t, 5.6, 8)) * fin;
    geoPron.setDrawRange(0, Math.floor(indicesPron * futuro / 6) * 6);
    margen.scale.set(Math.max(0.001, futuro), 1, 1);
    margen.visible = futuro > 0.002;
    matMargen.opacity = 0.16 * futuro;
    const recorrido = tramo(t, 8.2, 12.6);
    sonda.position.copy(curvaPron.getPointAt(Math.min(1, recorrido)));
    sonda.material.opacity = recorrido > 0 && recorrido < 1 ? 0.9 * fin : 0;
    paso(t < 3.5 ? 0 : t < 5 ? 1 : t < 8 ? 2 : 3);
  };

  const ultimo = datos[datos.length - 1];
  return rodar(taller, m, {
    nombre: 'tendencia',
    encuadre: {
      objetivo: v3(0.1, 1.45, 0),
      medioAlto: 2.3,
      medioAncho: (a) => (a < 1.1 ? 5.25 : 5.05),
      azimut: -0.36, elevacion: 0.2, vaiven: 0.12, limite: 0.7,
    },
    rotulos: [
      { parte: 'real', punto: () => pReal[3], dx: -16, dy: -30, opacidad: () => tramo(dibujo, 0.5, 0.7) },
      { parte: 'hoy', punto: () => v3(corte0, 3.2, 0), dx: -10, dy: -14, opacidad: () => vidrio },
      { parte: 'pronostico', punto: () => v3(X(ultimo.semana), Y(ultimo.pronostico!), 0), dx: 14, dy: -6, opacidad: () => tramo(futuro, 0.85, 1) },
      { parte: 'rango', punto: () => v3(X(11), Y(datos[10].rango![1]), 0), dx: 10, dy: -22, opacidad: () => tramo(futuro, 0.6, 1) },
    ],
    avanzar,
    estado: () => ({ t, dibujo, futuro }),
  });
}
