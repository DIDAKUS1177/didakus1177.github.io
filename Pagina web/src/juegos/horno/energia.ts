// El balance de energía del horno: cuánto calor recibe la carga y en qué se le va, en MJ por
// tonelada de arrabio. Va encima del balance de masa (balance.ts) y usa la misma regla del coque
// justo: con esa cantidad, lo que entra y lo que se gasta tienen que dar igual, y de ahí se
// despeja cuánto hierro se redujo con el carbono del coque (directa) y cuánto con el gas
// (indirecta). No depende de React ni del 3D. Las fuentes están en fuentes.ts.
import type { Receta, Resultado, Viento } from './balance';

export type Entrada = 'coque' | 'viento' | 'indirecta';
export type Gasto = 'directa' | 'arrabio' | 'escoria' | 'carbonatos' | 'gas' | 'otros' | 'paredes';
export type Energia = {
  /** MJ por tonelada de arrabio. */
  da: Record<Entrada, number>;
  pide: Record<Gasto, number>;
  totalDa: number;
  totalPide: number;
  /** Lo que sobra; negativo si falta y el horno tiene que poner de lo suyo. */
  sobra: number;
  /** Qué parte del oxígeno del mineral quitó el carbono y qué parte el gas; suman 1. */
  directa: number;
  indirecta: number;
};

const entre = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** A la decena, que es como se escribe cada parte. */
export const decena = (mj: number) => Math.round(mj / 10) * 10;
/** El calor que falta (negativo si sobra), sumando las partes ya redondeadas: lo mismo que se lee en pantalla. */
export const faltante = ({ da, pide }: Pick<Energia, 'da' | 'pide'>) => {
  const suma = (x: Record<string, number>) => Object.values(x).reduce((s, mj) => s + Math.max(0, decena(mj)), 0);
  return suma(pide) - suma(da);
};
const FE = 55.85, C = 12.01, SI = 28.09, MN = 54.94, P = 61.95;

// kJ por mol
const POR_CARBONO = 155;                // FeO + C → Fe + CO, gasta
const POR_GAS = 17.3;                   // FeO + CO → Fe + CO2, suelta
const HASTA_FEO = 5;                    // Fe2O3 → FeO con gas, gasta un poco
// MJ por kg
const AL_QUEMARSE = 9.2;                // C + ½ O2 → CO
const ESCORIA = 1.7;                    // fundida, a unos 1500 °C
const ARRABIO = 1.35;                   // fundido, con su carbono disuelto
const HUMEDAD = 13.4;                   // partir el agua que trae el viento
const CARBON = 0.3;                     // calentar y partir el carbón inyectado
/** m³ de oxígeno por kg de carbono que se quema a CO. */
const OXIGENO = 22.4 / 2 / C;
/** Calor que se llevan el agua de refrigeración y la coraza, por tonelada. */
const PAREDES = 500;
/** Cuánta reducción directa deja de hacerse por cada mol de carbono de más (diagrama de Rist). */
const MENOS_DIRECTA = 0.27;
/** Lo que vale en calor un kg de coque que falta o que sobra, MJ. */
const POR_COQUE = 20;
/** El calor que dejó de entrar por las toberas tapadas, MJ por tonelada. */
export const calorPerdido = (r: Resultado) => r.coque.perdida * POR_COQUE;

export function energia(r: Resultado, receta: Receta, viento: Viento): Energia {
  const { sobra, perdida } = r.coque;
  const t = r.arrabio.kg / 1000;
  const hierro = (10 * r.arrabio.pct.Fe) / FE;                                  // kmol por tonelada
  // el carbono que se vuelve gas: el que entra menos el que se disuelve en el arrabio
  const carbono = Math.max(60, r.entra.C / t + 0.79 * viento.carbon - 10 * r.arrabio.pct.C);
  const justo = Math.max(60, carbono - 0.875 * (sobra + perdida));              // con el coque que pedía
  // el silicio se cuenta en 0.5 %: el que sube por encima lo paga el calor que sobra
  const si = 5, mn = 10 * r.arrabio.pct.Mn, p = 10 * r.arrabio.pct.P;
  const deOtros = (si * 2 * C) / SI + (mn * C) / MN + (p * 5 * C) / P;
  const carbonatos = (receta.caliza * 0.43 * 4.05 + receta.dolomita * 0.45 * 3.4) / t;

  const cuenta = (rd: number, c: number, noEntro = 0) => {
    const oxigeno = 0.21 + viento.oxigeno / 100 + 0.0062;                       // el de la humedad también quema
    const abajo = Math.max(0, c - rd * hierro * C - deOtros);                   // carbono que llega a las toberas
    const m3 = (abajo * OXIGENO) / oxigeno;
    const gas = m3 * (1 - oxigeno) + (c / C) * 22.4 + m3 * 0.0124 + viento.carbon * 0.5;
    const quemado = Math.max(0, abajo * AL_QUEMARSE - viento.carbon * CARBON), caliente = (m3 * 1.44 * viento.temperatura) / 1000;
    // por una tobera tapada no entra viento, y ahí tampoco se quema coque
    const queda = 1 - Math.min(1, noEntro / Math.max(1, quemado + caliente));
    const da: Energia['da'] = {
      coque: quemado * queda,
      viento: caliente * queda,
      indirecta: Math.max(0, hierro * ((1 - rd) * POR_GAS - HASTA_FEO)),
    };
    const pide: Energia['pide'] = {
      directa: rd * hierro * POR_CARBONO,
      arrabio: 1000 * ARRABIO,
      escoria: r.escoria.porTonelada * ESCORIA,
      carbonatos,
      // el gas sale a unos 170 °C; además hay que secar la carga y partir el agua del viento
      gas: (gas * 1.37 * 170) / 1000 + 130 + m3 * 0.01 * HUMEDAD,
      otros: (si * 655.5) / SI + (mn * 282.4) / MN + p * 25,                    // reducir Si, Mn y P
      paredes: PAREDES,
    };
    const suma = (x: Record<string, number>) => Object.values(x).reduce((a, b) => a + b, 0);
    return { da, pide, totalDa: suma(da), totalPide: suma(pide) };
  };

  // con el coque justo no falta ni sobra: la cuenta es una recta en rd, así que bastan dos puntos
  const falta = (rd: number) => { const x = cuenta(rd, justo); return x.totalDa - x.totalPide; };
  const [a, b] = [falta(0.3), falta(0.6)];
  const cierra = 0.3 + (0.3 * a) / (a - b);
  // con menos coque hay menos gas, el mineral llega abajo sin reducir y le toca al carbono
  const rd = entre(cierra - (MENOS_DIRECTA * (carbono - justo)) / C / hierro, 0.25, 0.85);
  const x = cuenta(rd, carbono, calorPerdido(r));
  return { ...x, sobra: x.totalDa - x.totalPide, directa: rd / 1.5, indirecta: 1 - rd / 1.5 };
}
