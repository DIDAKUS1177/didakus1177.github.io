import type { Idioma } from './rutas';

/** Los números del sitio llevan punto decimal en los dos idiomas. Los de cuatro cifras van
 *  seguidos (1120) y los más largos, de tres en tres: con espacio en español y coma en inglés. */
const escribir = (x: number, min: number, max: number, lang: Idioma) => {
  const t = x.toLocaleString('en-US', { minimumFractionDigits: min, maximumFractionDigits: max });
  if (Math.abs(x) < 9999.5) return t.replace(',', '');
  return lang === 'en' ? t : t.replaceAll(',', '\u00a0');
};

/** Con sus decimales completos: 0.50. */
export const cifra = (x: number, d = 0, lang: Idioma = 'es') => escribir(x, d, d, lang);

/** Sin ceros de relleno: 0.5. */
export const cifraCorta = (x: number, d = 2, lang: Idioma = 'es') => escribir(x, 0, d, lang);

/** El signo de porcentaje va separado en español (45 %) y pegado en inglés (45%). */
export const porciento = (lang: Idioma) => (lang === 'en' ? '%' : '\u00a0%');
