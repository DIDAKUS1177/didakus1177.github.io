// El diagrama de Ellingham de los óxidos que pasan por el horno: la energía libre con la que se
// forma cada uno, en kJ por mol de O₂, según la temperatura. Mientras más abajo va la línea, más
// cuesta quitarle el oxígeno; el carbono puede con los que quedan por encima de la suya. Los
// valores son de las tablas NIST-JANAF y, el del manganeso, de Jacob y otros (2008). Son óxidos
// puros y gases a 1 atm. No depende de React ni del 3D. Las fuentes están en fuentes.ts.

export type Oxido = 'FeO' | 'P2O5' | 'MnO' | 'SiO2' | 'MgO' | 'Al2O3' | 'CaO';
/** `carbono` es 2 C + O₂ → 2 CO, el de la reducción directa; `gas` es 2 CO + O₂ → 2 CO₂, el de la indirecta. */
export type Linea = Oxido | 'carbono' | 'gas';
/** De la que más fácil suelta el oxígeno a la que menos. */
export const OXIDOS: Oxido[] = ['FeO', 'P2O5', 'MnO', 'SiO2', 'MgO', 'Al2O3', 'CaO'];

const CERO = 273.15;
/** Temperaturas de las tablas, K. Pasan de 2000 las líneas que se cruzan con la del carbono por allá arriba. */
const K = [800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400, 2600];
const CO = [-182.497, -200.275, -217.819, -235.149, -252.284, -269.242, -286.034, -302.672, -319.165, -335.517];
const CO2 = [-395.586, -395.886, -396.098, -396.24, -396.323, -396.353, -396.333];
/**
 * MnO, kJ por mol: la recta medida entre 980 y 1300 K. Por encima, el manganeso cambia de fase tres
 * veces y se funde a 1519 K; cada cambio la empina un poco (entropías de las tablas JANAF).
 */
const mno = (t: number) => -387.85 + 0.07536 * t
  + ([[1361, 1.559], [1412, 1.331], [1519, 7.938]]).reduce((s, [cambia, entropia]) => s + (Math.max(0, t - cambia) * entropia) / 1000, 0);
/** Cada tabla da kJ por mol de compuesto: aquí van por mol de O₂. */
const por = (veces: number, x: number[]) => x.map((v) => v * veces);
const TABLA: Record<Linea, number[]> = {
  carbono: por(2, CO),
  gas: CO2.map((v, i) => 2 * (v - CO[i])),
  FeO: por(2, [-212.071, -199.395, -186.391, -173.355, -160.561, -147.892, -133.889]),           // wustita, Fe0.947O
  P2O5: por(1 / 5, [-2264.308, -2103.459, -1939.372, -1738.001, -1538.426, -1340.429, -1143.821]), // P₄O₁₀
  MnO: por(2, K.slice(0, 7).map(mno)),
  SiO2: [-765.452, -730.256, -695.426, -660.866, -626.555, -589.059, -549.303],
  MgO: por(2, [-514.93, -492.952, -469.844, -443.575, -402.026, -360.851, -320.021, -279.51, -239.3, -199.372]),
  Al2O3: por(2 / 3, [-1424.931, -1361.437, -1295.228, -1229.393, -1163.934, -1098.841, -1034.096, -969.681, -905.582, -841.781]),
  CaO: por(2, [-551.362, -530.677, -509.239, -486.943, -464.723, -440.375, -401.713, -363.423, -325.481, -287.86]),
};

/** Energía libre a esos °C, en kJ por mol de O₂. Entre dos valores va recta, y fuera de la tabla sigue la última recta. */
export function energiaLibre(linea: Linea, celsius: number) {
  const t = celsius + CERO, v = TABLA[linea];
  let i = 0;
  while (i < v.length - 2 && t > K[i + 1]) i++;
  return v[i] + ((v[i + 1] - v[i]) * (t - K[i])) / (K[i + 1] - K[i]);
}

/** Desde cuántos °C le puede quitar el carbono el oxígeno a cada óxido puro: donde se cruzan las dos líneas, a la decena. */
export const DESDE = Object.fromEntries(OXIDOS.map((oxido) => {
  let a = 400, b = 2600;
  for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (energiaLibre('carbono', m) < energiaLibre(oxido, m)) b = m; else a = m; }
  return [oxido, Math.round(b / 10) * 10];
})) as Record<Oxido, number>;
export const puede = (oxido: Oxido, celsius: number) => celsius >= DESDE[oxido];

/** Partes de CO que hacen falta por cada una de CO₂ para que el gas reduzca el FeO a esos °C. */
export const coPorCo2 = (celsius: number) =>
  Math.exp(((energiaLibre('gas', celsius) - energiaLibre('FeO', celsius)) * 1000) / 2 / 8.314 / (celsius + CERO));
