// Lo que baja la página: el territorio de cada país, un archivo por región y uno por indicador.
// Los escriben los programas de _tools/mapas.
import type { Detalle, Territorio } from './geografia';

export type PaisId = 'co' | 'mx' | 'es' | 'ar' | 'us';
/** El año en curso, el mismo de _tools/mapas/indicadores.py. Lo que venga después son proyecciones. */
export const HOY = 2026;
/** Sube cuando los programas escriben los archivos de otra forma, para no leer uno guardado de antes. */
const VERSION = 2;

/** Un indicador en sus años publicados. Los municipios van en el orden de base.json. */
export type Serie = {
  anios: number[];
  num: (number | null)[][];
  /** Sin denominador, el indicador es una cuenta: cuántas personas. */
  den?: (number | null)[][];
  regiones: (number | null)[][];
  pais: number[];
  /** De qué año son los pesos, si la serie es de dinero. */
  pesos?: number;
};
/** El dato más reciente de cada indicador en cada municipio. `fuera` son las cifras poco creíbles que no se pintan. */
export type Ultimos = Record<string, { anio: number; desde: number; hasta: number; fuera?: number; v: (number | null)[]; regiones: (number | null)[]; pais: number }>;

const pedidos = new Map<string, Promise<unknown>>();

/** Pide un archivo una sola vez. Si falla, la próxima vez lo vuelve a pedir. */
function traer<T>(ruta: string): Promise<T> {
  const ya = pedidos.get(ruta) as Promise<T> | undefined;
  if (ya) return ya;
  const nuevo = fetch(`/datos/mapas/${ruta}.json?v=${VERSION}`).then((r) => {
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(`${ruta}: ${r.status}`);
    return r.json() as Promise<T>;
  });
  pedidos.set(ruta, nuevo);
  nuevo.catch(() => pedidos.delete(ruta));
  return nuevo;
}

export const traerPais = (p: PaisId) => traer<Territorio>(`${p}/base`);
export const traerRegion = (p: PaisId, codigo: string) => traer<Detalle>(`${p}/r/${codigo}`);
export const traerSerie = (p: PaisId, id: string) => traer<Serie>(`${p}/i/${id}`);
export const traerUltimos = (p: PaisId) => traer<Ultimos>(`${p}/ultimos`);

/** El valor de cada municipio en un año; NaN donde la fuente no publicó. */
export function valoresDe(s: Serie, k: number, factor: number): Float64Array {
  const num = s.num[k];
  const den = s.den?.[k];
  const salida = new Float64Array(num.length);
  for (let i = 0; i < num.length; i++) {
    const n = num[i];
    const d = den ? den[i] : 1;
    salida[i] = n === null || !d ? NaN : (n / d) * factor;
  }
  return salida;
}

/** Los municipios con dato, del más alto al más bajo. */
export function ordenar(valores: ArrayLike<number>, desde = 0, hasta = valores.length): number[] {
  const salida: number[] = [];
  for (let i = desde; i < hasta; i++) if (Number.isFinite(valores[i])) salida.push(i);
  return salida.sort((a, b) => valores[b] - valores[a]);
}

/** Texto sin tildes ni mayúsculas, para buscar. */
export const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
