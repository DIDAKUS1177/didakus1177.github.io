// Datos de ejemplo de la muestra de analítica: una planta ficticia. Los usan los
// gráficos y las escenas 3D, para que los cuatro análisis cuenten la misma
// historia: el Pareto encuentra la causa que más pesa, el Ishikawa busca su raíz,
// la matriz compara los indicadores con su meta y la tendencia mira hacia adelante.
// No importa nada pesado: lo comparten el paquete de gráficos y el de 3D.

type Texto = { es: string; en: string };

/** Minutos de paro del mes por causa (de ejemplo), ya de mayor a menor. */
export const PARETO: (Texto & { corto: Texto; minutos: number })[] = [
  { es: 'Falla de bomba', en: 'Pump failure', corto: { es: 'Bomba', en: 'Pump' }, minutos: 450 },
  { es: 'Cambio de formato', en: 'Changeover', corto: { es: 'Formato', en: 'Changeover' }, minutos: 300 },
  { es: 'Falta de material', en: 'Material shortage', corto: { es: 'Material', en: 'Material' }, minutos: 150 },
  { es: 'Ajuste de calidad', en: 'Quality adjustment', corto: { es: 'Calidad', en: 'Quality' }, minutos: 60 },
  { es: 'Otras', en: 'Other', corto: { es: 'Otras', en: 'Other' }, minutos: 40 },
];
export const TOTAL_PARETO = PARETO.reduce((s, c) => s + c.minutos, 0);

/** Una causa ya ordenada: su valor, su parte del total y lo que se lleva acumulado, en porcentaje. */
export type FilaPareto = { corto: string; largo: string; valor: number; parte: number; acumulado: number; vital: boolean };

/**
 * Ordena las causas de mayor a menor y calcula el peso y el acumulado de cada una. Si
 * son muchas, la cola queda junta en una sola fila al final. Las pocas vitales son las
 * que entran completas antes del 80 %; siempre hay al menos una.
 */
export function armarPareto(causas: { corto: string; largo: string; valor: number }[], junta: (cuantas: number) => string, tope = 8): FilaPareto[] {
  const orden = causas.filter((c) => c.valor > 0).sort((a, b) => b.valor - a.valor);
  const total = orden.reduce((s, c) => s + c.valor, 0);
  const cola = orden.length > tope ? orden.splice(tope - 1) : [];
  if (cola.length) orden.push({ corto: junta(cola.length), largo: junta(cola.length), valor: cola.reduce((s, c) => s + c.valor, 0) });
  let suma = 0;
  return orden.map((c, i) => {
    suma += c.valor;
    const acumulado = (suma / total) * 100;
    const esCola = cola.length > 0 && i === orden.length - 1;
    return { ...c, parte: (c.valor / total) * 100, acumulado, vital: i === 0 || (!esCola && acumulado <= 80.0001) };
  });
}

/** El Pareto de la muestra en cada idioma. */
export const FILAS_PARETO = {
  es: armarPareto(PARETO.map((c) => ({ corto: c.corto.es, largo: c.es, valor: c.minutos })), String),
  en: armarPareto(PARETO.map((c) => ({ corto: c.corto.en, largo: c.en, valor: c.minutos })), String),
};
export const VITALES = FILAS_PARETO.es.filter((f) => f.vital).length;

/** Ishikawa de la primera causa del Pareto, con las 6M. */
export const ISHIKAWA: { efecto: Texto; familias: (Texto & { causas: (Texto & { raiz?: boolean })[] })[] } = {
  efecto: PARETO[0],
  familias: [
    { es: 'Mano de obra', en: 'People', causas: [{ es: 'Arranque sin purga', en: 'Start-up without venting' }, { es: 'Turno sin inducción', en: 'Shift without training' }] },
    { es: 'Maquinaria', en: 'Machinery', causas: [{ es: 'Sello mecánico gastado', en: 'Worn mechanical seal', raiz: true }, { es: 'Desalineación', en: 'Misalignment' }] },
    { es: 'Métodos', en: 'Methods', causas: [{ es: 'Sin plan de lubricación', en: 'No lubrication plan' }] },
    { es: 'Materiales', en: 'Materials', causas: [{ es: 'Agua con sólidos', en: 'Water with solids' }] },
    { es: 'Medición', en: 'Measurement', causas: [{ es: 'Sin monitoreo de vibración', en: 'No vibration monitoring' }] },
    { es: 'Medio ambiente', en: 'Environment', causas: [{ es: 'Sala de bombas caliente', en: 'Hot pump room' }] },
  ],
};

/** Indicadores de la planta, de 0 a 100 puntos, con su meta. */
export const KPIS: (Texto & { actual: number; meta: number })[] = [
  { es: 'Calidad', en: 'Quality', actual: 96, meta: 90 },
  { es: 'Costo', en: 'Cost', actual: 72, meta: 85 },
  { es: 'Entrega', en: 'Delivery', actual: 68, meta: 90 },
  { es: 'Seguridad', en: 'Safety', actual: 97, meta: 100 },
  { es: 'Moral', en: 'Morale', actual: 84, meta: 88 },
  { es: 'Eficiencia', en: 'Efficiency', actual: 65, meta: 85 },
];

/** Toneladas producidas por semana (de ejemplo): 8 semanas de histórico. */
export const SERIE = [410, 330, 480, 455, 590, 560, 640, 625];
export const SEMANAS_PRONOSTICO = 4;

export type PuntoTendencia = {
  semana: number;
  real?: number;
  pronostico?: number;
  /** rango probable del 80 %: [bajo, alto] */
  rango?: [number, number];
  ajuste: number;
};

/**
 * Recta de mínimos cuadrados sobre el histórico y su intervalo de predicción
 * del 80 % (t de Student con n - 2 grados de libertad). El pronóstico arranca
 * en el último dato real para que la línea no se corte.
 */
export function tendencia(): PuntoTendencia[] {
  const n = SERIE.length;
  const xs = SERIE.map((_, i) => i + 1);
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = SERIE.reduce((s, y) => s + y, 0) / n;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const pendiente = xs.reduce((s, x, i) => s + (x - mx) * (SERIE[i] - my), 0) / sxx;
  const corte = my - pendiente * mx;
  const ajuste = (x: number) => corte + pendiente * x;
  const error = Math.sqrt(SERIE.reduce((s, y, i) => s + (y - ajuste(xs[i])) ** 2, 0) / (n - 2));
  const T80 = 1.44; // t(0.90; 6 g.l.)
  const puntos: PuntoTendencia[] = xs.map((x, i) => ({ semana: x, real: SERIE[i], ajuste: ajuste(x) }));
  puntos[n - 1].pronostico = SERIE[n - 1];
  puntos[n - 1].rango = [SERIE[n - 1], SERIE[n - 1]];
  for (let h = 1; h <= SEMANAS_PRONOSTICO; h++) {
    const x = n + h;
    const y = ajuste(x);
    const margen = T80 * error * Math.sqrt(1 + 1 / n + (x - mx) ** 2 / sxx);
    puntos.push({ semana: x, pronostico: Math.round(y), rango: [Math.round(y - margen), Math.round(y + margen)], ajuste: ajuste(x) });
  }
  return puntos;
}
