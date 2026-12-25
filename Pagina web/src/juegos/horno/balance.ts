// Balance de carga de un alto horno: qué entra con cada material y cuánto arrabio y
// cuánta escoria salen, con su composición. Es un modelo de enseñanza: cierra la masa de
// cada elemento y usa reglas de operación publicadas, así que da valores realistas, pero
// no reemplaza el cálculo de una planta. Lo usan el juego y la nota técnica sobre el
// balance. No depende de React ni del 3D. Las fuentes de cada número están en la página
// del juego (src/juegos/horno/fuentes.ts).

export type MaterialId = 'sinter' | 'mineral' | 'pellets' | 'oolitico' | 'coque' | 'caliza' | 'dolomita' | 'cuarcita';
/** Lo que se sigue de cada material. El resto (oxígeno de los óxidos, humedad) no se muestra. */
export type Especie = 'Fe' | 'SiO2' | 'Al2O3' | 'CaO' | 'MgO' | 'Mn' | 'P' | 'S' | 'C' | 'CO2';
export type Analisis = Record<Especie, number>;
export const ESPECIES: Especie[] = ['Fe', 'SiO2', 'Al2O3', 'CaO', 'MgO', 'Mn', 'P', 'S', 'C', 'CO2'];

const de = (a: Partial<Analisis>): Analisis => ({ Fe: 0, SiO2: 0, Al2O3: 0, CaO: 0, MgO: 0, Mn: 0, P: 0, S: 0, C: 0, CO2: 0, ...a });

/** Composición típica, en % en peso sobre base seca. */
export const ANALISIS: Record<MaterialId, Analisis> = {
  sinter: de({ Fe: 57, SiO2: 5.4, Al2O3: 1.3, CaO: 10, MgO: 1.8, Mn: 0.35, P: 0.05, S: 0.02 }),
  mineral: de({ Fe: 63.5, SiO2: 3.5, Al2O3: 1.9, CaO: 0.3, MgO: 0.2, Mn: 0.2, P: 0.06, S: 0.01 }),
  pellets: de({ Fe: 64.5, SiO2: 5.3, Al2O3: 0.5, CaO: 0.6, MgO: 0.4, Mn: 0.1, P: 0.02, S: 0.005 }),
  oolitico: de({ Fe: 46.5, SiO2: 10, Al2O3: 5.4, CaO: 2, MgO: 0.5, Mn: 0.3, P: 1.05, S: 0.05 }),
  coque: de({ C: 87.5, Fe: 0.7, SiO2: 5.2, Al2O3: 3.2, CaO: 0.4, MgO: 0.15, P: 0.03, S: 0.65 }),
  caliza: de({ CaO: 53.5, SiO2: 1.2, Al2O3: 0.5, MgO: 0.9, Fe: 0.2, P: 0.01, CO2: 43 }),
  dolomita: de({ CaO: 30, MgO: 19.6, SiO2: 3, Al2O3: 0.3, Fe: 0.4, CO2: 45 }),
  cuarcita: de({ SiO2: 96.5, Al2O3: 2, Fe: 0.5 }),
};
/** Carbón que se inyecta por las toberas. */
const CARBON = de({ C: 79, SiO2: 5, Al2O3: 2.6, CaO: 0.4, MgO: 0.1, Fe: 0.5, P: 0.03, S: 0.5 });

export type Ferroso = 'sinter' | 'mineral' | 'pellets' | 'oolitico';
export const FERROSOS: Ferroso[] = ['sinter', 'mineral', 'pellets', 'oolitico'];
/**
 * Reducibilidad: qué parte de su oxígeno alcanza a quitarle el gas a cada mineral en el ensayo de
 * tres horas a 900 °C, en %. La del oolítico es supuesta: no hay un ensayo publicado del de Paz de Río.
 */
export const REDUCIBILIDAD: Record<Ferroso, number> = { sinter: 65.6, mineral: 58.2, pellets: 66.5, oolitico: 54 };
/** kg de coque por tonelada que pide cada punto de reducibilidad que le falta a la carga para igualar al sínter. */
export const COQUE_POR_PUNTO = 3;
/** Cargas iguales que entran entre una colada y la siguiente. */
export const CARGAS = 6;

/** kg de cada material en una carga. */
export type Receta = Record<MaterialId, number>;
export const VACIA: Receta = { sinter: 0, mineral: 0, pellets: 0, oolitico: 0, coque: 0, caliza: 0, dolomita: 0, cuarcita: 0 };

export type Viento = {
  /** Temperatura del viento caliente, °C. */
  temperatura: number;
  /** Carbón inyectado, kg por tonelada de arrabio. */
  carbon: number;
  /** Enriquecimiento con oxígeno, puntos de %. */
  oxigeno: number;
};
export const VIENTO: Viento = { temperatura: 1100, carbon: 0, oxigeno: 0 };

export type EnArrabio = 'Fe' | 'C' | 'Si' | 'Mn' | 'P' | 'S';
export type EnEscoria = 'CaO' | 'SiO2' | 'Al2O3' | 'MgO' | 'S' | 'MnO' | 'FeO';
export type Estado = 'helado' | 'frio' | 'bien' | 'caliente' | 'pasado';
/** Cómo queda el horno según los kg de coque por tonelada que le sobran o le faltan. */
export const estadoCon = (sobra: number): Estado => (sobra < -75 ? 'helado' : sobra < -22 ? 'frio' : sobra > 145 ? 'pasado' : sobra > 28 ? 'caliente' : 'bien');

export type Resultado = {
  /** kg de cada especie que entran en una carga, en total y por material. */
  entra: Analisis;
  aporta: Partial<Record<MaterialId, Analisis>>;
  arrabio: { kg: number; temperatura: number; pct: Record<EnArrabio, number> };
  escoria: { kg: number; porTonelada: number; pct: Record<EnEscoria, number>; b2: number; b4: number; viscosidad: number };
  /** kg por tonelada. `extra` es lo que esta carga pide de más, por cada motivo, y `perdida` el calor que quitaron las toberas tapadas. */
  coque: { porTonelada: number; necesario: number; sobra: number; extra: Record<'escoria' | 'carbonatos' | 'viento' | 'reducibilidad', number>; perdida: number };
  viento: { llama: number };
  /** Reducibilidad de la carga, %: el promedio de sus minerales según el hierro que pone cada uno. */
  reducibilidad: number;
  /** Fracción de cada elemento que termina en el arrabio, la escoria y el gas. */
  reparto: Record<'Fe' | 'Si' | 'Mn' | 'P' | 'S' | 'C', { arrabio: number; escoria: number; gas: number }>;
  /** kg de CO2 por tonelada de arrabio, con todo el gas quemado al final. */
  co2: number;
  estado: Estado;
};

const entre = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

// Masas: SiO2/Si, MnO/Mn, FeO/Fe
const SILICE = 60.08 / 28.09;
const MANGANOSO = 70.94 / 54.94;
const FERROSO = 71.85 / 55.85;
const CO2_C = 44.01 / 12.01;

const MOL = { CaO: 56.08, SiO2: 60.08, Al2O3: 101.96, MgO: 40.3, MnO: 70.94, FeO: 71.85 };

/**
 * Viscosidad de la escoria a 1500 °C, en Pa·s: la recta de Chen y otros (2014) para escorias
 * de alto horno del todo líquidas. No ve los cristales que aparecen cuando hay mucha cal.
 */
export const viscosidad = (pct: Pick<Record<EnEscoria, number>, 'CaO' | 'SiO2' | 'Al2O3' | 'MgO'>) =>
  Math.max(0.08, 0.005 + 0.0262 * pct.SiO2 + 0.0184 * pct.Al2O3 - 0.0172 * pct.CaO - 0.0244 * pct.MgO);

/** Cuánto azufre acepta la escoria según su basicidad óptica: óxido, átomos de oxígeno y valor. */
const OPTICA: [keyof typeof MOL, number, number][] = [['CaO', 1, 1], ['MgO', 1, 0.78], ['Al2O3', 3, 0.61], ['SiO2', 2, 0.48]];
/** En planta la escoria y el arrabio no alcanzan el equilibrio: se quedan en una quinta parte larga. */
const DEL_EQUILIBRIO = 0.22;
/**
 * Reparto de azufre entre escoria y arrabio, (%S)/[%S]. Sale de la capacidad de sulfuros de la
 * escoria y del carbono y el silicio del metal, con 1 atm de CO: crece con la cal y con el calor.
 */
export function repartoAzufre(pct: Record<EnEscoria, number>, metal: { C: number; Si: number; Mn: number; P: number; S: number }, celsius: number) {
  const T = celsius + 273.15;
  let arriba = 0, abajo = 0;
  OPTICA.forEach(([ox, oxigenos, valor]) => { const x = (oxigenos * pct[ox]) / MOL[ox]; arriba += x * valor; abajo += x; });
  const optica = arriba / Math.max(1e-6, abajo);
  const capacidad = (22690 - 54640 * optica) / T + 43.6 * optica - 25.2;
  const { C, Si, Mn, P, S } = metal;
  const actividadS = 0.111 * C + 0.075 * Si - 0.026 * Mn + 0.035 * P + (0.018 - 120 / T) * S;
  const oxigeno = -1160 / T - 2 - Math.log10(C) - 0.243 * C - (162 / T - 0.008) * Si;
  return entre(DEL_EQUILIBRIO * 10 ** (capacidad - oxigeno + actividadS - 420 / T + 1.14), 1, 120);
}

/**
 * Temperatura de la llama frente a las toberas, °C (regla de la AISI para viento con 10 g/m³ de
 * humedad). El carbón se cuenta contra el viento que hace falta para quemar el carbono que
 * llega abajo: el que no se fue en el arrabio ni en la reducción directa.
 */
function llamaDe({ temperatura, carbon, oxigeno }: Viento, carbonoPorTonelada: number) {
  const m3 = (Math.max(120, carbonoPorTonelada - 150) * 0.933) / (0.21 + oxigeno / 100);
  return 1489 + 0.82 * temperatura - 5.705 * 10 + 52.778 * oxigeno - 18.1 * ((100 * carbon) / m3);
}

/** Qué sale del horno con esta carga y este viento. `perdida`: calor que se fue por abrir tarde, en kg de coque por tonelada. */
export function calcular(receta: Receta, viento: Viento = VIENTO, analisis: Record<MaterialId, Analisis> = ANALISIS, perdida = 0): Resultado | null {
  const aporta: Partial<Record<MaterialId, Analisis>> = {};
  const entra = de({});
  (Object.keys(receta) as MaterialId[]).forEach((m) => {
    if (!receta[m]) return;
    const fila = de({});
    ESPECIES.forEach((e) => { fila[e] = (receta[m] * analisis[m][e]) / 100; entra[e] += fila[e]; });
    aporta[m] = fila;
  });
  // la ceniza del coque trae algo de hierro, pero sin mena no hay arrabio
  if (entra.Fe < 1 || !FERROSOS.some((m) => receta[m] > 0)) return null;
  const hierroDe = (m: Ferroso) => aporta[m]?.Fe ?? 0;
  const reducibilidad = FERROSOS.reduce((s, m) => s + hierroDe(m) * REDUCIBILIDAD[m], 0) / FERROSOS.reduce((s, m) => s + hierroDe(m), 0);

  // Todo depende de todo (la masa de arrabio, su silicio, la escoria, el calor), así que se
  // parte de un valor razonable y se repite hasta que deja de cambiar.
  let kg = entra.Fe / 0.945;
  let Si = 0.5, Mn = 0.3, P = 0.06, S = 0.03, C = 4.6;
  let T = 1490;
  let r: Omit<Resultado, 'entra' | 'aporta'> | null = null;
  for (let vuelta = 0; vuelta < 60; vuelta++) {
    const t = kg / 1000;
    const inyectado = viento.carbon * t;
    const suma = (e: Especie) => entra[e] + (inyectado * CARBON[e]) / 100;

    // --- Escoria
    const sobraAntes = r?.coque.sobra ?? 0;
    const feoPct = 0.45 + entre(-sobraAntes - 15, 0, 120) * 0.05;
    const siKg = (Si / 100) * kg;
    const SiO2 = Math.max(0.02 * suma('SiO2'), suma('SiO2') - siKg * SILICE);
    const { Al2O3, CaO, MgO } = { Al2O3: suma('Al2O3'), CaO: suma('CaO'), MgO: suma('MgO') };
    const MnO = Math.max(0, suma('Mn') - (Mn / 100) * kg) * MANGANOSO;
    const b2 = CaO / Math.max(0.1, SiO2);
    const b4 = (CaO + MgO) / Math.max(0.1, SiO2 + Al2O3);
    const azufre = suma('S') * 0.94;                          // un 6 % se va con el gas y el polvo
    const sEscoria = Math.max(0, azufre - (S / 100) * kg);
    // el azufre entra a la escoria en lugar de un oxígeno que pesa la mitad
    const sinHierro = SiO2 + Al2O3 + CaO + MgO + MnO + sEscoria / 2;
    const escoria = sinHierro / (1 - feoPct / 100);
    const FeO = escoria - sinHierro;
    const pct: Record<EnEscoria, number> = {
      CaO: (100 * CaO) / escoria, SiO2: (100 * SiO2) / escoria, Al2O3: (100 * Al2O3) / escoria, MgO: (100 * MgO) / escoria,
      S: (100 * sEscoria) / escoria, MnO: (100 * MnO) / escoria, FeO: feoPct,
    };
    const porTonelada = escoria / t;

    // --- Calor: el coque que hace falta para 1490 °C y 0.5 % de silicio
    const calcinado = (receta.caliza + receta.dolomita) / t;
    const extra = {
      escoria: 0.2 * (porTonelada - 300),                     // fundir la escoria: 2 kg por cada 10
      carbonatos: 0.2 * calcinado,                            // descomponer los carbonatos crudos
      viento: -0.11 * (viento.temperatura - 1100) - 2 * viento.oxigeno,
      reducibilidad: COQUE_POR_PUNTO * (REDUCIBILIDAD.sinter - reducibilidad), // lo que el gas no reduce lo hace el carbono
    };
    const necesario = 478.5 + extra.escoria + extra.carbonatos + extra.viento + extra.reducibilidad;
    const coque = receta.coque / t;
    const fijo = analisis.coque.C / 87.5;                      // un coque con más ceniza rinde menos
    const sobra = coque * fijo + 0.88 * viento.carbon - necesario - perdida;

    // --- Lo que hace ese calor: temperatura y silicio
    const nuevaT = entre(1490 + (sobra > 0 ? 48 * (1 - Math.exp(-sobra / 55)) : 1.25 * sobra), 1300, 1545);
    const nuevoSi = entre(
      (sobra > 0 ? 0.5 + 0.022 * sobra : 0.5 * Math.exp(sobra / 42)) * entre(1 - 0.9 * (b2 - 1.15), 0.4, 1.6), 0.03, 4.5,
    );
    const aMetal = entre(0.66 + 0.0015 * sobra + 0.12 * (b2 - 1.15), 0.4, 0.8);
    const nuevoMn = (100 * suma('Mn') * aMetal) / kg;
    const nuevoP = (100 * suma('P') * 0.97) / kg;
    const L = repartoAzufre(pct, { C, Si, Mn, P, S }, nuevaT);
    const nuevoS = (100 * azufre) / (kg + L * escoria);
    // saturación de carbono; el arrabio llega casi hasta ella
    const nuevoC = 0.965 * (1.3 + 0.00257 * nuevaT + 0.027 * nuevoMn - 0.31 * nuevoSi - 0.33 * nuevoP - 0.4 * nuevoS);

    const k = 0.5;                                             // a medias, para que no oscile
    T += (nuevaT - T) * k;
    Si += (nuevoSi - Si) * k;
    Mn += (nuevoMn - Mn) * k;
    P += (nuevoP - P) * k;
    S += (nuevoS - S) * k;
    C += (nuevoC - C) * k;
    const feMetal = suma('Fe') - FeO / FERROSO;
    const Fe = 100 - C - Si - Mn - P - S;
    kg += ((100 * feMetal) / Fe - kg) * k;

    const cEntra = suma('C');
    r = {
      arrabio: { kg, temperatura: T, pct: { Fe, C, Si, Mn, P, S } },
      escoria: { kg: escoria, porTonelada, pct, b2, b4, viscosidad: viscosidad(pct) },
      coque: { porTonelada: coque, necesario, sobra, extra, perdida },
      viento: { llama: llamaDe(viento, (cEntra / t)) },
      reducibilidad,
      reparto: {
        Fe: { arrabio: feMetal / suma('Fe'), escoria: FeO / FERROSO / suma('Fe'), gas: 0 },
        Si: { arrabio: (siKg * SILICE) / suma('SiO2'), escoria: SiO2 / suma('SiO2'), gas: 0 },
        Mn: { arrabio: aMetal, escoria: 1 - aMetal, gas: 0 },
        P: { arrabio: 0.97, escoria: 0.03, gas: 0 },
        S: { arrabio: ((S / 100) * kg) / suma('S'), escoria: sEscoria / suma('S'), gas: 0.06 },
        C: { arrabio: ((C / 100) * kg) / cEntra, escoria: 0, gas: 1 - ((C / 100) * kg) / cEntra },
      },
      co2: ((cEntra - (C / 100) * kg) * CO2_C + entra.CO2) / t,
      estado: 'bien',
    };
  }
  r!.estado = estadoCon(r!.coque.sobra);
  return { ...r!, entra, aporta };
}
