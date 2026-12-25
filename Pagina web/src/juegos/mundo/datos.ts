// Los datos del juego del mundo: bajarlos, abrirlos y contar la gente de un recuadro.
// Los escribe _tools/mundo/empacar.py; allá se explica de dónde sale y cómo viene guardado cada número.
import type { Idioma } from '../../rutas';

/** Sube cuando empacar.py escribe los archivos de otra forma, para no leer uno guardado de antes. */
const VERSION = 1;
const RADIO = 6371.007;           // km, el de una esfera con la misma superficie que la Tierra
const RAD = Math.PI / 180;
const CUADROS = 720;              // celdas de medio grado alrededor del mundo
/** Kilómetros que mide un grado de norte a sur. */
export const KM = 2 * Math.PI * RADIO / 360;

export type Pais = Record<Idioma, string> & { gente: number };
export type Ciudad = Record<Idioma, string> & { lon: number; lat: number };
/** Un recuadro en grados. `oeste` va de −180 a 180; el lado este puede pasarse de 180. */
export type Caja = { oeste: number; sur: number; ancho: number; alto: number };
/** Puntos en longitud y latitud, uno tras otro. */
export type Linea = Float32Array;

export type Mundo = {
  gente: number;
  /** El número de cada país es su lugar en la lista; el 0 es el mar. */
  paises: Pais[];
  puntos: { lon: Float32Array; lat: Float32Array; alto: Float32Array };
  /** De quién es la gente de la celda c: las filas de desde[c] a desde[c + 1] de `pais` y `personas`. */
  celdas: { desde: Uint32Array; pais: Uint8Array; personas: Float64Array };
  /** El país que más ocupa cada celda de medio grado y qué parte de ella es tierra, de 0 a 255. */
  dueno: Uint8Array;
  tierra: Uint8Array;
  costas: Linea[];
  fronteras: Linea[];
  teselas: Set<string>[];
  /** Metros sobre el mar cada cuarto de grado; −1 en el agua. */
  malla: Int16Array;
};

// --- Abrir lo que viene en base64 ---------------------------------------------------------------
const bytes = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));

/** Enteros de siete bits por byte: el octavo avisa que el número sigue en el que viene. */
function numeros(t: string): Uint32Array {
  const b = bytes(t);
  let n = 0;
  for (const x of b) if (x < 128) n++;
  const v = new Uint32Array(n);
  let i = 0, x = 0, corre = 0;
  for (const y of b) {
    x |= (y & 127) << corre;
    if (y < 128) { v[i++] = x; x = 0; corre = 0; } else corre += 7;
  }
  return v;
}
/** Los negativos vienen en los impares. */
const conSigno = (v: number) => (v >>> 1) ^ -(v & 1);

/** Repetidos: cuántos seguidos y cuál. */
function tandas(t: string, total: number): Uint8Array {
  const v = numeros(t), salida = new Uint8Array(total);
  let i = 0;
  for (let k = 0; k < v.length; k += 2) { salida.fill(v[k + 1], i, i + v[k]); i += v[k]; }
  if (i !== total) throw new Error(`tandas: ${i} de ${total}`);
  return salida;
}
/** Diferencias con el anterior. */
function sumar(t: string, factor: number): Float32Array {
  const v = numeros(t), salida = new Float32Array(v.length);
  let x = 0;
  for (let i = 0; i < v.length; i++) { x += conSigno(v[i]); salida[i] = x * factor; }
  return salida;
}
function trazos(t: string, fraccion: number): Linea[] {
  const v = numeros(t), salida: Linea[] = [];
  for (let i = 0; i < v.length;) {
    const n = v[i++], linea = new Float32Array(2 * n);
    let x = 0, y = 0;
    for (let k = 0; k < n; k++) {
      x += conSigno(v[i++]);
      y += conSigno(v[i++]);
      linea[2 * k] = x / fraccion;
      linea[2 * k + 1] = y / fraccion;
    }
    salida.push(linea);
  }
  return salida;
}

// --- Bajarlos --------------------------------------------------------------------------------------
const pedidos = new Map<string, Promise<unknown>>();

/** Pide un archivo una sola vez y lo abre. Si falla, la próxima vez lo vuelve a pedir. */
function traer<D, T>(ruta: string, abrir: (d: D) => T): Promise<T> {
  const ya = pedidos.get(ruta) as Promise<T> | undefined;
  if (ya) return ya;
  const nuevo = fetch(`/datos/mundo/${ruta}.json?v=${VERSION}`).then(async (r) => {
    if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(`${ruta}: ${r.status}`);
    return abrir(await r.json() as D);
  });
  pedidos.set(ruta, nuevo);
  nuevo.catch(() => pedidos.delete(ruta));
  return nuevo;
}

/** Olvida las teselas abiertas. El navegador las tiene guardadas, así que volver a pedirlas no gasta datos. */
export const soltarTeselas = () => { for (const k of pedidos.keys()) if (k.includes('/')) pedidos.delete(k); };

export type MundoCrudo = {
  total: number;
  paises: [string, string | 0, number][];
  puntos: { filas: number; hay: string; alto: string };
  celdas: { salto: string; pais: string; gente: string };
  dueno: string;
  tierra: string;
  costas: string;
  fronteras: string;
  teselas: string[][];
};

export function abrirMundo(d: MundoCrudo): Mundo {
  // los puntos van en filas, y en cada fila hay menos cuanto más cerca del polo
  const { filas } = d.puntos;
  const porFila = Array.from({ length: filas }, (_, i) => Math.max(1, Math.round(2 * filas * Math.cos((90 - (i + 0.5) * 180 / filas) * RAD))));
  const hay = tandas(d.puntos.hay, porFila.reduce((a, b) => a + b, 0));
  const alto = sumar(d.puntos.alto, 10);
  const lon = new Float32Array(alto.length), lat = new Float32Array(alto.length);
  const malla = new Int16Array(2 * filas * filas).fill(-1);
  const enFila = new Float32Array(2 * filas);
  let i = 0, k = 0;
  porFila.forEach((n, f) => {
    for (let c = 0; c < n; c++) {
      enFila[c] = -1;
      if (!hay[i++]) continue;
      lon[k] = -180 + (c + 0.5 * (f % 2)) * 360 / n;
      lat[k] = 90 - (f + 0.5) * 180 / filas;
      enFila[c] = alto[k++];
    }
    for (let c = 0; c < 2 * filas; c++) malla[f * 2 * filas + c] = enFila[Math.round((c + 0.5) * n / (2 * filas) - 0.5 * (f % 2)) % n];
  });

  const salto = numeros(d.celdas.salto), crudo = bytes(d.celdas.gente);
  const desde = new Uint32Array(CUADROS * CUADROS / 2 + 1), personas = new Float64Array(salto.length);
  let celda = 0, siguiente = 0;
  salto.forEach((s, j) => {
    celda += s;
    while (siguiente <= celda) desde[siguiente++] = j;
    const v = crudo[2 * j] | (crudo[2 * j + 1] << 8);
    personas[j] = (v & 4095) * 2 ** (v >> 12);
  });
  desde.fill(salto.length, siguiente);

  return {
    gente: d.total,
    paises: [{ es: '', en: '', gente: 0 }, ...d.paises.map(([es, en, gente]) => ({ es, en: en || es, gente }))],
    puntos: { lon, lat, alto },
    celdas: { desde, pais: bytes(d.celdas.pais), personas },
    dueno: tandas(d.dueno, CUADROS * CUADROS / 2),
    tierra: tandas(d.tierra, CUADROS * CUADROS / 2),
    costas: trazos(d.costas, 64),
    fronteras: trazos(d.fronteras, 64),
    teselas: d.teselas.map((t) => new Set(t)),
    malla,
  };
}
export const traerMundo = () => traer('mundo', abrirMundo);
export const traerCiudades = () => traer('ciudades', (d: [string, string | 0, number, number][]): Ciudad[] =>
  d.map(([es, en, lon, lat]) => ({ es, en: en || es, lon: lon / 100, lat: lat / 100 })));

// --- Contar ----------------------------------------------------------------------------------------
/** Pasa por cada celda de medio grado del recuadro. */
export function porCelda(c: Caja, hacer: (celda: number, fila: number, columna: number) => void) {
  const f0 = Math.round((90 - c.sur - c.alto) * 2), f1 = Math.round((90 - c.sur) * 2);
  const c0 = Math.round((c.oeste + 180) * 2), n = Math.round(c.ancho * 2);
  for (let f = f0; f < f1; f++) for (let k = 0; k < n; k++) {
    const columna = (c0 + k) % CUADROS;
    hacer(f * CUADROS + columna, f, columna);
  }
}
/** Kilómetros cuadrados de una celda de medio grado de esa fila. */
export const areaDeFila = (f: number) => RADIO ** 2 * (0.5 * RAD) * (Math.sin((90 - f / 2) * RAD) - Math.sin((90 - (f + 1) / 2) * RAD));

export type Cuenta = {
  gente: number;
  /** Kilómetros cuadrados de tierra y en total. */
  tierra: number;
  area: number;
  /** Quiénes viven adentro, del país con más gente al que menos. */
  paises: { n: number; gente: number }[];
};
export function contar(m: Mundo, caja: Caja): Cuenta {
  const suma = new Map<number, number>();
  let gente = 0, tierra = 0, area = 0;
  porCelda(caja, (celda, f) => {
    const a = areaDeFila(f);
    area += a;
    tierra += a * m.tierra[celda] / 255;
    for (let j = m.celdas.desde[celda]; j < m.celdas.desde[celda + 1]; j++) {
      const n = m.celdas.pais[j], x = m.celdas.personas[j];
      gente += x;
      suma.set(n, (suma.get(n) ?? 0) + x);
    }
  });
  suma.delete(0);                        // gente de islas que no están en ningún contorno: se cuenta, sin país
  return { gente, tierra, area, paises: [...suma].map(([n, x]) => ({ n, gente: x })).sort((a, b) => b.gente - a.gente) };
}

/** Metros sobre el mar en un lugar, entre los cuatro puntos vecinos de la malla del globo. */
export function altura(m: Mundo, lon: number, lat: number): number {
  const filas = Math.sqrt(m.malla.length / 2), columnas = 2 * filas;
  const x = (lon + 180) / 360 * columnas - 0.5, y = Math.min(filas - 1.001, Math.max(0, (90 - lat) / 180 * filas - 0.5));
  const c = Math.floor(x), f = Math.floor(y);
  const de = (ff: number, cc: number) => Math.max(0, m.malla[ff * columnas + ((cc % columnas) + columnas) % columnas]);
  const arriba = de(f, c) * (1 - x + c) + de(f, c + 1) * (x - c), abajo = de(f + 1, c) * (1 - x + c) + de(f + 1, c + 1) * (x - c);
  return arriba * (1 - y + f) + abajo * (y - f);
}

// --- El detalle de cerca ------------------------------------------------------------------------------
const LADO = 320;                                    // celdas por lado de cada tesela
const POR_GRADO = [4, 8, 16];                        // celdas por grado en cada nivel
const FRACCION = [0, 128, 256];
type TeselaCruda = { columnas: number; hay: string; gente: string; alto?: string; costas?: string; fronteras?: string };
type Tesela = { hay: Uint8Array; gente: Uint8Array; alto: Float32Array | null; costas: Linea[]; fronteras: Linea[]; columnas: number };

const abrirTesela = (nivel: number) => (d: TeselaCruda): Tesela => {
  const total = d.columnas * LADO;
  const hay = tandas(d.hay, Math.min(total, d.columnas * 180 * POR_GRADO[nivel]));
  const gente = bytes(d.gente), alto = d.alto ? sumar(d.alto, 10) : null;
  if (nivel && alto?.length !== gente.length) throw new Error(`alturas: ${alto?.length} de ${gente.length}`);
  return {
    hay, columnas: d.columnas, gente, alto,
    costas: trazos(d.costas ?? '', FRACCION[nivel]), fronteras: trazos(d.fronteras ?? '', FRACCION[nivel]),
  };
};

/** Un pedazo del mundo visto de cerca: una rejilla de celdas con su altura y su gente. */
export type Detalle = {
  caja: Caja;
  porGrado: number;
  filas: number;
  columnas: number;
  hay: Uint8Array;
  /** Metros; null en los recuadros grandes, que se ven bien con los puntos del globo. */
  alto: Float32Array | null;
  /** Personas, aproximadas: sirven para poner las luces. La cuenta exacta la da `contar`. */
  gente: Float32Array;
  costas: Linea[];
  fronteras: Linea[];
};

/** Las celdas de 1/4, 1/8 o 1/16 de grado que hacen falta para un pedazo de ese ancho. */
const nivelPara = (km: number) => (km >= 1700 ? 0 : km >= 690 ? 1 : 2);

/** Baja y une las teselas de una caja. `km` es el lado del recuadro: decide con cuánto detalle. */
export async function traerDetalle(m: Mundo, caja: Caja, km: number): Promise<Detalle> {
  const nivel = nivelPara(km), g = POR_GRADO[nivel];
  const f0 = Math.max(0, Math.floor((90 - caja.sur - caja.alto) * g)), f1 = Math.min(180 * g, Math.ceil((90 - caja.sur) * g));
  const c0 = Math.floor((caja.oeste + 180) * g), columnas = Math.min(360 * g, Math.ceil(caja.ancho * g)), filas = f1 - f0;
  const d: Detalle = {
    caja: { oeste: c0 / g - 180, sur: 90 - f1 / g, ancho: columnas / g, alto: filas / g }, porGrado: g, filas, columnas,
    hay: new Uint8Array(filas * columnas), alto: nivel ? new Float32Array(filas * columnas) : null, gente: new Float32Array(filas * columnas),
    costas: nivel ? [] : m.costas, fronteras: nivel ? [] : m.fronteras,
  };
  const claves = new Set<string>();
  for (let f = Math.floor(f0 / LADO); f <= Math.floor((f1 - 1) / LADO); f++) for (let c = 0; c < columnas + LADO; c += LADO) {
    const columna = (c0 + Math.min(c, columnas - 1) + 360 * g) % (360 * g);
    claves.add(`${Math.floor(columna / LADO)}_${f}`);
  }
  await Promise.all([...claves].filter((k) => m.teselas[nivel].has(k)).map(async (k) => {
    const t = await traer(`${nivel}/${k}`, abrirTesela(nivel));
    const [tc, tf] = k.split('_').map(Number);
    let i = 0;
    for (let j = 0; j < t.hay.length; j++) {
      if (!t.hay[j]) continue;
      const cual = i++;
      const f = tf * LADO + Math.floor(j / t.columnas) - f0;
      const c = (tc * LADO + (j % t.columnas) - c0 + 720 * g) % (360 * g);
      if (f < 0 || f >= filas || c >= columnas) continue;
      const donde = f * columnas + c;
      d.hay[donde] = 1;
      d.gente[donde] = t.gente[cual] ? 2 ** (t.gente[cual] / 10) - 1 : 0;
      if (d.alto) d.alto[donde] = t.alto![cual];
    }
    d.costas.push(...(nivel ? t.costas : []));
    d.fronteras.push(...(nivel ? t.fronteras : []));
  }));
  return d;
}
