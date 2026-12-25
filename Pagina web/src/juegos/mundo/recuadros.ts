// Las reglas del juego: dónde cae cada recuadro, cuántos puntos vale una respuesta y cómo se dicen los números.
import type { Idioma } from '../../rutas';
import { cifra, cifraCorta } from '../../cifra';
import { areaDeFila, contar, KM, porCelda, type Caja, type Ciudad, type Cuenta, type Mundo } from './datos';

export type Recuadro = { caja: Caja; km: number; lon: number; lat: number; cuenta: Cuenta };
export const POR_PARTIDA = 5;
export const MAXIMO = 1000;

const RAD = Math.PI / 180;
/** Kilómetros de lado: en cada partida sale uno de cada tamaño, sin orden. */
const TAMANOS = [[3000, 4200], [1800, 2600], [1100, 1600], [700, 1000], [400, 650]];
const SUR = -56, NORTE = 72;
const LEJOS = 18;                  // grados entre los centros de dos recuadros de la misma partida

const medio = (x: number) => Math.round(x * 2) / 2;
/** El mismo recuadro con lo de alrededor, para que el relieve fino no se corte en la orilla. */
export function conAlrededores({ caja, km }: Recuadro): Caja {
  if (km >= 1700) return caja;                      // los grandes se ven con los puntos del globo
  const sur = Math.max(-85, Math.floor(2 * (caja.sur - 0.7 * caja.alto)) / 2), norte = Math.min(85, Math.ceil(2 * (caja.sur + 1.7 * caja.alto)) / 2);
  const ancho = Math.min(360, Math.ceil(2 * 2.4 * caja.ancho) / 2);
  return { oeste: enVuelta(Math.round(2 * (caja.oeste + caja.ancho / 2 - ancho / 2)) / 2), sur, ancho, alto: norte - sur };
}

/** La longitud entre −180 y 180. */
export const enVuelta = (lon: number) => ((lon + 540) % 360) - 180;
export function separados(a: { lon: number; lat: number }, b: { lon: number; lat: number }) {
  const c = Math.sin(a.lat * RAD) * Math.sin(b.lat * RAD) + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((a.lon - b.lon) * RAD);
  return Math.acos(Math.min(1, Math.max(-1, c))) / RAD;
}

/** Un recuadro de ese lado alrededor de un punto, con las orillas en medios grados. */
export function recuadroEn(m: Mundo, lon: number, lat: number, km: number): Recuadro {
  const alto = Math.max(1, medio(km / KM));
  const sur = medio(Math.min(NORTE - alto, Math.max(SUR, lat - alto / 2)));
  const centro = sur + alto / 2;
  const ancho = Math.max(1, medio(km / (KM * Math.cos(centro * RAD))));
  const oeste = medio(enVuelta(lon - ancho / 2));
  const caja = { oeste, sur, ancho, alto };
  const real = Math.sqrt(alto * KM * ancho * KM * Math.cos(centro * RAD));
  return { caja, km: Math.round(real / 50) * 50, lon: enVuelta(oeste + ancho / 2), lat: centro, cuenta: contar(m, caja) };
}

/** Cinco recuadros al azar. Unos caen parejo sobre la tierra firme; otros, donde vive una persona cualquiera. */
export function sortear(m: Mundo, azar: () => number = Math.random, evitar: { lon: number; lat: number }[] = []): Recuadro[] {
  const celdas = m.tierra.length, columnas = Math.sqrt(celdas * 2);
  const suelo = new Float64Array(celdas), gente = new Float64Array(celdas);
  let s = 0, g = 0;
  for (let c = 0; c < celdas; c++) {
    s += areaDeFila(Math.floor(c / columnas)) * m.tierra[c];
    for (let j = m.celdas.desde[c]; j < m.celdas.desde[c + 1]; j++) g += m.celdas.personas[j];
    suelo[c] = s;
    gente[c] = g;
  }
  const escoger = (acumulado: Float64Array) => {
    const x = azar() * acumulado[celdas - 1];
    let a = 0, b = celdas - 1;
    while (a < b) { const h = (a + b) >> 1; if (acumulado[h] > x) b = h; else a = h + 1; }
    return { lon: -180 + ((a % columnas) + azar()) * 360 / columnas, lat: 90 - (Math.floor(a / columnas) + azar()) * 360 / columnas };
  };
  const barajar = <T,>(v: T[]) => {
    for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
    return v;
  };
  const partida: Recuadro[] = [];
  const donde = barajar([true, true, true, false, false]);     // tres donde hay gente, dos en cualquier tierra
  barajar([...TAMANOS]).forEach(([menos, mas], i) => {
    for (let intento = 0; ; intento++) {
      const km = menos + azar() * (mas - menos);
      const p = escoger(donde[i] ? gente : suelo);
      // corrido hasta un cuarto del lado, para que lo más poblado no quede siempre en el centro
      const lat = p.lat + (azar() - 0.5) * km / KM / 2;
      const r = recuadroEn(m, p.lon + (azar() - 0.5) * km / (KM * Math.cos(p.lat * RAD)) / 2, lat, km);
      const lejos = [...partida, ...evitar].every((o) => separados(o, r) > LEJOS);
      const enTierra = r.cuenta.tierra / r.cuenta.area > 0.35;
      if ((enTierra && lejos && r.cuenta.gente >= 1) || intento > 300) { partida.push(r); break; }
    }
  });
  return partida;
}

// --- Puntos ------------------------------------------------------------------------------------------
const FONDO = 20000;               // en los lugares casi vacíos, unos miles de más o de menos no cuentan
/** Cuántas veces se pasó o se quedó corto. */
export const veces = (dijo: number, hay: number) => (dijo + FONDO) / (hay + FONDO);
/** Mil si queda a menos del 5 %; cero desde diez veces y media. */
export function puntos(dijo: number, hay: number) {
  const r = veces(dijo, hay);
  const lejos = Math.log10(Math.max(r, 1 / r) / 1.05);
  return lejos <= 0 ? MAXIMO : Math.round(MAXIMO * Math.max(0, 1 - lejos) ** 1.3);
}

// --- La regla: de mil a cinco mil millones, en potencias de diez -----------------------------------------
export const MENOS = 1e3, MAS = 5e9;
const DECADAS = Math.log10(MAS / MENOS);
/** Lugar en la regla, de 0 a 1. */
export const enRegla = (x: number) => Math.min(1, Math.max(0, Math.log10(Math.max(x, 1) / MENOS) / DECADAS));
/** El número que corresponde a un lugar de la regla, con dos cifras. */
export const deRegla = (t: number) => dosCifras(MENOS * 10 ** (t * DECADAS));
export function dosCifras(x: number) {
  const paso = 10 ** (Math.floor(Math.log10(x) + 1e-9) - 1);
  return Math.min(MAS, Math.max(MENOS, Math.round(x / paso) * paso));
}
/** El número redondo que sigue o el anterior: de 1.0 a 1.1 millones, de 98 a 99 mil. */
export function vecino(x: number, sentido: 1 | -1) {
  const paso = 10 ** (Math.floor(Math.log10(x) + 1e-9) - 1);
  const abajo = 10 ** (Math.floor(Math.log10(x - paso / 2) + 1e-9) - 1);
  return dosCifras(sentido > 0 ? x + paso : x - abajo);
}

// --- Decirlo -----------------------------------------------------------------------------------------------
/** Tres cifras y la palabra: 27.3 millones, 1 340 millones, 350 000. */
export function decir(x: number, lang: Idioma): string {
  if (x < 999500) {
    const paso = x < 1000 ? 1 : 10 ** (Math.floor(Math.log10(x)) - 2);
    return cifra(Math.round(x / paso) * paso, 0, lang);
  }
  if (lang === 'en' && x >= 999.5e6) return `${cifraCorta(x / 1e9, 2, lang)} billion`;
  const n = x / 1e6;
  const t = cifraCorta(n, n < 9.995 ? 2 : n < 99.95 ? 1 : 0, lang);
  return `${t} ${lang === 'en' ? 'million' : t === '1' ? 'millón' : 'millones'}`;
}

/** Los que caben en un estadio grande; con menos gente que eso no se compara con ningún país. */
export const ESTADIO = 80000;
/** El país que tiene más o menos esa gente, para tener con qué comparar. */
export function parecido(m: Mundo, x: number): number | null {
  let mejor = 0, menos = 0.12;       // hasta un 12 % de diferencia
  m.paises.forEach((p, i) => {
    const d = Math.abs(Math.log(p.gente / x));
    if (i && p.gente > ESTADIO && d < menos) { menos = d; mejor = i; }
  });
  return mejor || null;
}

const CON_ARTICULO: Record<Idioma, [string, RegExp][]> = {
  es: [['las', /^(Islas|Tierras) /], ['los', /^(Países Bajos|Emiratos)/], ['la', /^(R\. D\.|República|Guayana|Polinesia|Isla) /], ['el', /^(Reino Unido|Caribe|Sahara|Vaticano|Congo)/]],
  en: [['the', /^(United |US |British |Caribbean |French S|Central African|Dominican R|DR Congo|Congo|Isle of|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles)| Islands$/]],
};
/** El nombre de un país dentro de una frase: la R. D. del Congo, the United States. */
export const enFrase = (nombre: string, lang: Idioma) => {
  const a = CON_ARTICULO[lang].find(([, cuales]) => cuales.test(nombre))?.[0];
  return a ? `${a} ${nombre}` : nombre;
};

/** Personas por luz, de la serie 1, 2, 5: la menor que no pide más de `tope` luces. */
export function porLuz(gente: number, tope: number) {
  for (let k = 1; ; k *= 10) for (const x of [k, 2 * k, 5 * k]) if (gente / x <= tope) return x;
}

/** Una lista escrita: hasta `tope` nombres y cuántos más faltan. */
export function enLista(nombres: string[], lang: Idioma, tope: number): string {
  const es = lang === 'es', van = nombres.length > tope + 1 ? nombres.slice(0, tope) : nombres, faltan = nombres.length - van.length;
  const ultimo = faltan ? (es ? `otros ${faltan}` : `${faltan} more`) : van[van.length - 1];
  const antes = faltan ? van : van.slice(0, -1);
  if (!antes.length) return ultimo ?? '';
  return `${antes.join(', ')} ${es ? (/^h?i(?![aeo])/i.test(ultimo) ? 'e' : 'y') : 'and'} ${ultimo}`;
}
/** Los países donde vive la gente de un recuadro, para nombrarlo: India, Nepal y otros 3. */
export const lugar = (m: Mundo, c: Cuenta, lang: Idioma) =>
  enLista(c.paises.filter((p) => p.gente >= 1).map((p) => m.paises[p.n][lang]), lang, 2) || (lang === 'es' ? 'Sin habitantes' : 'Nobody');

/** Los países de un recuadro, del que más tierra tiene adentro al que menos, y dónde escribir cada nombre: los de la gente
 *  que vive ahí y los que ponen un buen pedazo de tierra vacía, como Groenlandia. Los chicos no alcanzan a llenar una celda
 *  de medio grado, como Singapur o las Canarias: su nombre va donde vive más gente. */
export function paisesDentro(m: Mundo, { caja, cuenta }: Recuadro): { n: number; lon: number; lat: number; chico: boolean }[] {
  type Lugar = { x: number; y: number };
  type Suma = Lugar & { area: number; de: Lugar[]; gente: number; poblado: Lugar };
  const nada = (): Suma => ({ area: 0, x: 0, y: 0, de: [], gente: 0, poblado: { x: 0, y: 0 } });
  const suma = new Map(cuenta.paises.filter((p) => p.gente >= 1).map((p) => [p.n, nada()])), habitados = new Set(suma.keys());
  let tierra = 0;
  porCelda(caja, (celda, f, c) => {
    const x = (-180 + (c + 0.5) / 2 - caja.oeste + 720) % 360, y = 90 - (f + 0.5) / 2;
    const n = m.dueno[celda], a = areaDeFila(f) * m.tierra[celda] / 255;
    tierra += a;
    if (n && a && !suma.has(n)) suma.set(n, nada());
    const s = a ? suma.get(n) : undefined;
    if (s) {
      s.area += a;
      s.x += a * x;
      s.y += a * y;
      if (m.tierra[celda] > 120) s.de.push({ x, y });
    }
    for (let j = m.celdas.desde[celda]; j < m.celdas.desde[celda + 1]; j++) {
      const q = suma.get(m.celdas.pais[j]);
      if (q && m.celdas.personas[j] > q.gente) { q.gente = m.celdas.personas[j]; q.poblado = { x, y }; }
    }
  });
  return [...suma].filter(([n, s]) => habitados.has(n) || s.area > tierra * 0.02).sort(([, a], [, b]) => b.area - a.area).map(([n, s]) => {
    const chico = !s.de.length || s.area < tierra * 0.004;
    // el medio de un país curvo puede caer en el vecino: se busca la celda propia más cercana
    const x = s.x / s.area, y = s.y / s.area, lejos = (p: Lugar) => (p.x - x) ** 2 + (p.y - y) ** 2;
    const mejor = chico ? s.poblado : s.de.reduce((a, b) => (lejos(b) < lejos(a) ? b : a));
    return { n, chico, lon: enVuelta(caja.oeste + mejor.x), lat: mejor.y };
  });
}

/** Las ciudades de un recuadro, de la más importante a la menos. */
export const ciudadesDentro = (ciudades: Ciudad[], { oeste, sur, ancho, alto }: Caja) =>
  ciudades.filter((c) => c.lat > sur && c.lat < sur + alto && (c.lon - oeste + 720) % 360 < ancho);
