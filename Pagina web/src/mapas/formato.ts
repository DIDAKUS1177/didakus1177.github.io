// Cómo se escribe cada cifra, según lo que mide.
import { cifra, cifraCorta, porciento } from '../cifra';
import type { Idioma } from '../rutas';
import type { Unidad } from './catalogo';

const FIJO = '\u00a0';
type Dinero = Extract<Unidad, 'cop' | 'mxn' | 'eur' | 'ars' | 'usd'>;
const MONEDA: Record<Dinero, Record<Idioma, string>> = {
  cop: { es: '$', en: `COP${FIJO}` },
  mxn: { es: '$', en: `MXN${FIJO}` },
  ars: { es: '$', en: `ARS${FIJO}` },
  // en español el euro va después de la cifra
  eur: { es: '', en: '€' },
  usd: { es: 'US$', en: 'US$' },
};
const DETRAS = (u: Unidad, lang: Idioma) => (u === 'eur' && lang === 'es' ? `${FIJO}€` : '');

/** Cómo se llama la moneda: "en pesos de 2024". */
export const moneda = (u: Unidad, lang: Idioma) => (u === 'eur' ? 'euros' : u === 'usd' ? (lang === 'es' ? 'dólares' : 'dollars') : 'pesos');

/** Dinero para leer de un vistazo: $5 648, $1.2 millones, $13.8 billones, 1.2 millones de €. */
function dinero(v: number, u: Dinero, lang: Idioma): string {
  const signo = `${v < 0 ? '-' : ''}${MONEDA[u][lang]}`;
  const a = Math.abs(v);
  const es = lang === 'es';
  const detras = DETRAS(u, lang);
  const con = (x: number, unidad: string) => `${signo}${x >= 100 ? cifra(x, 0, lang) : cifraCorta(x, x >= 10 ? 1 : 2, lang)}${FIJO}${unidad}${detras && ` de${detras}`}`;
  // en español un billón es un millón de millones; en inglés se cuenta de mil en mil
  if (a >= 1e12) return con(a / 1e12, es ? 'billones' : 'trillion');
  if (!es && a >= 1e9) return con(a / 1e9, 'billion');
  if (a >= 1e6) return con(a / 1e6, es ? (a < 1.005e6 ? 'millón' : 'millones') : 'million');
  if (a >= 100) return `${signo}${cifra(+a.toPrecision(4), 0, lang)}${detras}`;
  if (a > 0 && a < 0.005) return `${es ? 'menos de' : 'under'}${FIJO}${MONEDA[u][lang]}0.01${detras}`;
  return `${signo}${cifraCorta(a, a >= 10 ? 0 : a >= 1 ? 1 : 2, lang)}${detras}`;
}

/** La cifra con su unidad: 43.9 %, 9.7 años, $5 648. */
export function dar(v: number, u: Unidad, lang: Idioma): string {
  if (u === 'personas') return cifra(v, 0, lang);
  if (u === 'pct') return `${cifraCorta(v, v < 1 && v > 0 ? 2 : 1, lang)}${porciento(lang)}`;
  if (u === 'anios') return `${cifraCorta(v, 1, lang)}${FIJO}${lang === 'es' ? 'años' : 'years'}`;
  if (u === 'km2') return `${cifraCorta(v, v < 0.1 ? 2 : v < 10 ? 1 : 0, lang)}${FIJO}${lang === 'es' ? 'hab/km²' : 'per km²'}`;
  if (u === 'cada100') return `${cifraCorta(v, 1, lang)} ${lang === 'es' ? 'por cada' : 'per'}${FIJO}100`;
  return dinero(v, u, lang);
}

/** Para los ejes y los rótulos, donde sobra la unidad y falta espacio: 1.2 M, 43 %, $5 k. */
export function corta(v: number, u: Unidad, lang: Idioma): string {
  if (u === 'pct') return `${cifraCorta(v, 1, lang)}${porciento(lang)}`;
  if (u === 'anios' || u === 'cada100') return cifraCorta(v, 1, lang);
  const signo = `${v < 0 ? '-' : ''}${u === 'personas' || u === 'km2' ? '' : u === 'eur' ? MONEDA.eur[lang] : MONEDA[u].es}`;
  const detras = DETRAS(u, lang);
  const a = Math.abs(v);
  if (a >= 1e6) return `${signo}${cifraCorta(a / 1e6, a >= 1e7 ? 0 : 1, lang)}${FIJO}M${detras}`;
  if (a >= 1e4) return `${signo}${cifraCorta(a / 1e3, 0, lang)}${FIJO}${lang === 'es' ? 'mil' : 'k'}${detras}`;
  if (a > 0 && a < 0.005) return `<${signo}0.01${detras}`;
  return `${signo}${cifraCorta(a, a < 1 ? 2 : a < 10 ? 1 : 0, lang)}${detras}`;
}

/** El puesto de un valor, del más alto al más bajo: "3 de 2469". Los que empatan comparten puesto. */
export function puesto(valor: number, todos: number[], lang: Idioma): string {
  const es = lang === 'es';
  const otros = todos.filter((v) => v === valor).length - 1;
  const empate = otros < 1 ? '' : es ? ` (empatado con ${otros === 1 ? 'otro' : `otros ${cifra(otros, 0, lang)}`})` : ` (tied with ${cifra(otros, 0, lang)} other${otros === 1 ? '' : 's'})`;
  return `${cifra(todos.filter((v) => v > valor).length + 1, 0, lang)} ${es ? 'de' : 'of'} ${cifra(todos.length, 0, lang)}${empate}`;
}
