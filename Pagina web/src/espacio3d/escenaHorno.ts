// El alto horno de la tarjeta de proyectos: la planta (plantaHorno.ts) trabajando sola. El coque
// baja de su tolva al skip de adelante, el carro báscula trae el mineral y la caliza al de atrás,
// los skips suben y bajan sin parar, la colada está siempre abierta y el canal basculante va
// llenando una cuchara y luego la otra.
import * as THREE from 'three';
import { crearTaller, rodar, v3, type Escena3D, type Montaje, type Rotulo } from './base';
import { armarCarro, X_FOSO, Y_RIEL } from './carroBascula';
import { armarPlanta, BASE, CORTE, enPhi, escalon, INICIO, LARGO, RAD } from './plantaHorno';
import { ALTO_COQUE, armarPesadora, crearTolvas, X_COQUE, Y_BOCA } from './tolvas';

export type ParteHorno =
  | 'carro' | 'skips' | 'campanas' | 'tragante' | 'cuba' | 'etalajes'
  | 'toberas' | 'crisol' | 'arrabio' | 'escoria' | 'estufas';

const MEDIO_CICLO = 4.6;
const COQUE = 0;
/** Qué sube en el viaje `k`: el coque en los impares; el mineral y la caliza se turnan los pares. */
const deViaje = (k: number) => (k % 2 ? COQUE : k % 4 ? 2 : 1);

export function crearAltoHorno(montaje: Montaje<ParteHorno>): Escena3D | null {
  const taller = crearTaller(montaje.contenedor);
  if (!taller) return null;
  const planta = armarPlanta(taller);
  const { skips, polea, soltar, trozosCarga, uCarga, uCorre, brillos, luzPiquera, estufas } = planta;
  const carro = armarCarro(taller, planta);
  const pesadora = armarPesadora(taller, planta, trozosCarga[COQUE]);
  const tolva = crearTolvas(taller, planta);
  const tolvas = trozosCarga.map((trozo, i) => {
    const t = tolva(trozo, i === COQUE ? 3.12 : 0);
    t.g.position.set(i === COQUE ? X_COQUE : -7.54 - i * 1.66, i === COQUE ? ALTO_COQUE : 0, 0);
    taller.escena.add(t.g);
    return t;
  });
  carro.tender(-13);
  planta.maquinas.tapon.visible = false;
  planta.basculante.muestra(5, 2.1);                 // con la página en pausa también se ve el metal corriendo

  let tiempo = 2.1;
  let subiendo = 0; // cuál de los dos skips va para arriba
  let resto = 0;
  const boca = v3(0, 0, 0);
  const FUERZA = [1, 1, 0.55, 0.55];

  const animar = (dt: number) => {
    tiempo += dt;
    const k = Math.floor(tiempo / MEDIO_CICLO);
    const u = tiempo / MEDIO_CICLO - k;
    subiendo = k % 2;
    const viaje = THREE.MathUtils.smootherstep(Math.min(1, u / 0.66), 0, 1);
    const volteo = escalon(0.66, 0.79, u) * (1 - escalon(0.9, 1, u));
    const tonoSube = deViaje(k);

    skips.forEach((_, i) => {
      const sube = i === subiendo;
      const trozo = trozosCarga[sube ? tonoSube : deViaje(k + 1)];
      planta.ponerSkip(
        i, sube ? viaje : 1 - viaje, sube ? volteo : 0,
        sube ? 1 - escalon(0.73, 0.88, u) : escalon(0.72, 0.94, u), () => trozo,
      );
    });
    // los dos que llenan los skips trabajan en turnos de dos viajes; `c` va de 0 a 2
    const c = subiendo + u;
    // el carro báscula va por el mineral o la caliza y descarga cuando el skip de atrás está abajo
    const trae = deViaje(subiendo ? k + 1 : k + 2);
    const lejos = escalon(1.94, 2.34, c < 1.94 ? c + 2 : c) * (c < 1.94 ? 1 - escalon(1.2, 1.66, c) : 1);
    const lleva = c < 1.72 ? escalon(0.5, 1.02, c) : 1 - escalon(1.72, 1.94, c);
    const tolvaCarro = tolvas[trae].g.position.x;
    const cargando = c > 0.5 && c < 1.02;
    carro.mover(X_FOSO + (tolvaCarro - X_FOSO) * lejos, tiempo, lejos > 0.001 && lejos < 0.999);
    carro.llenar(lleva, () => trozosCarga[trae]);
    carro.pesar(lleva * (trae === 1 ? 11000 : 3000));
    carro.abrirFondo(escalon(1.7, 1.73, c) * (1 - escalon(1.94, 1.97, c)));
    carro.apuntar(-1);
    // el coque se criba y se pesa mientras sube el anterior
    const pesa = c < 1.15 ? 1 - escalon(0.72, 0.94, c) : escalon(1.15, 1.75, c);
    const cribando = c > 1.15 && c < 1.72;
    pesadora.llenar(pesa);
    pesadora.pesar(pesa * 5500);
    pesadora.abrir(escalon(0.7, 0.73, c) * (1 - escalon(0.94, 0.97, c)));
    pesadora.cribar(cribando, tiempo);
    tolvas.forEach(({ boca: compuerta }, i) => { compuerta.position.z = (i === COQUE ? cribando : cargando && i === trae) ? 0.38 : 0; });
    polea.rotation.z = -viaje * 14 * (subiendo ? -1 : 1);

    // campanas: nunca quedan las dos abiertas a la vez
    planta.abrirCampanas(
      Math.max(escalon(0.84, 0.9, u), 1 - escalon(0.08, 0.14, u)),
      escalon(0.2, 0.27, u) * (1 - escalon(0.4, 0.47, u)),
    );

    resto += dt;
    while (resto > 0.028) {
      resto -= 0.028;
      const anterior = trozosCarga[deViaje(k - 1)];
      const azar = () => (Math.random() - 0.5) * 0.2;
      if (c > 1.72 && c < 1.94) soltar(v3(X_FOSO + azar(), 1.62, azar()), v3(1.6 + Math.random() * 0.45, -0.5, -1.35), 0.95, trozosCarga[trae]);
      if (c > 0.72 && c < 0.94) soltar(v3(-7.2 + azar() * 0.5, 3.0, 0), v3(0, -0.8, 0.95), 1.1, trozosCarga[COQUE]);
      if (cribando) soltar(v3(-6.74, 3.94, azar()), v3(-1.1, -0.4, 0), pesadora.fondo, trozosCarga[COQUE]);
      if (cargando) soltar(v3(tolvaCarro + azar(), Y_BOCA - 0.08, azar()), v3(0, -0.7, 0), Y_RIEL + 0.82, trozosCarga[trae]);
      if (u > 0.73 && u < 0.88) {
        const s = skips[subiendo].g;
        s.updateMatrixWorld();
        boca.set(0.5, 0.05, (Math.random() - 0.5) * 0.25).applyMatrix4(s.matrixWorld);
        soltar(boca, v3((0.05 - boca.x) * 1.5 + Math.random() * 0.3, -0.6, -boca.z * 1.5), BASE + 10.75, trozosCarga[tonoSube]);
      }
      if (u > 0.86 || u < 0.1) {
        const a = Math.random() * Math.PI * 2;
        soltar(v3(Math.sin(a) * 0.55, BASE + 10.15, Math.cos(a) * 0.55), v3(Math.sin(a) * 0.5, -0.4, Math.cos(a) * 0.5), BASE + 9.7, u > 0.86 ? trozosCarga[tonoSube] : anterior);
      }
      if (u > 0.24 && u < 0.42) {
        const a = INICIO - 0.9 + Math.random() * (LARGO + 1.8);
        soltar(enPhi(1.15, a, BASE + 9.05), v3(Math.sin(a) * 0.7, -0.6, Math.cos(a) * 0.7), BASE + 8.55, anterior);
      }
    }
    planta.caer(dt);
    planta.alumbrar(planta.basculante.muestra(dt, tiempo));
    planta.chispear(dt, FUERZA);

    const tiembla = 0.85 + 0.15 * Math.sin(tiempo * 11) * Math.sin(tiempo * 17.3);
    brillos.forEach((b, i) => { b.material.opacity = [0.8, 0.7, 0.7, 0.6, 0.45][i] * tiembla; });
    luzPiquera.intensity = 9 * tiembla;

    planta.fluir(tiempo);
    uCarga.uTiempo.value = tiempo;
    uCorre.uTiempo.value = tiempo;
  };

  // punto al que señala cada etiqueta y hacia dónde se corre el texto (px)
  const rotulos: Rotulo<ParteHorno>[] = [
    { parte: 'carro', punto: () => v3(carro.g.position.x + 0.02, Y_RIEL + 0.5, 0.5), dx: -14, dy: 66 },
    { parte: 'skips', punto: () => skips[subiendo].g.position, dx: -46, dy: -26 },
    { parte: 'campanas', punto: () => v3(0.35, BASE + 10.4, 0.3), dx: 70, dy: -34 },
    { parte: 'tragante', punto: () => enPhi(1.82, CORTE, BASE + 8.75), dx: 80, dy: -12 },
    { parte: 'cuba', punto: () => enPhi(0.9, CORTE, BASE + 6.2), dx: 96, dy: -6 },
    { parte: 'etalajes', punto: () => enPhi(1.5, CORTE, BASE + 3.1), dx: 116, dy: -20 },
    { parte: 'toberas', punto: () => enPhi(3.3, RAD(102), BASE + 2.5), dx: 44, dy: 14 },
    { parte: 'crisol', punto: () => enPhi(1.0, -CORTE, BASE + 0.65), dx: -96, dy: 34 },
    { parte: 'arrabio', punto: () => v3(3.9, BASE + 0.42, 1.65), dx: -52, dy: 58 },
    { parte: 'escoria', punto: () => v3(-3.7, BASE + 0.05, 1.3), dx: -40, dy: 44 },
    { parte: 'estufas', punto: () => v3(estufas[2].x, BASE + 6.2, estufas[2].z), dx: 30, dy: -40 },
  ];
  return rodar(taller, montaje, {
    nombre: 'horno',
    encuadre: {
      // un poco a la izquierda, para que quepa el carro báscula debajo de sus tolvas
      objetivo: v3(-1.05, 7.05, 0),
      medioAlto: 8.1,
      medioAncho: (aspecto) => (aspecto < 1.1 ? 9.1 : 10.6),
      azimut: -0.16,
      elevacion: 0.13,
      vaiven: 0.2,
      limite: 0.85,
    },
    rotulos,
    avanzar: animar,
    estado: () => ({ tiempo, subiendo }),
  });
}
