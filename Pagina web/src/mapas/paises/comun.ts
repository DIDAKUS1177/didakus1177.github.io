// Lo que se dice igual en todos los países: qué son las barras y cómo se lee el mapa.
import type { Bilingue, Nombres, Unidad } from '../catalogo';

export const personas = (es: string, en: string): Bilingue & { unidad: Unidad; por: number } => ({ es, en, unidad: 'personas', por: 1 });
export const HABITANTES = personas('habitantes', 'residents');
export const MAYORES = personas('personas de 60 años o más', 'people aged 60 or over');
export const MENORES = personas('menores de 15 años', 'children under 15');

/** Qué es cada punto y cuánto se exagera la altura. Los números son los de _tools/mapas/territorio.py. */
export const delRelieve = (km: number, veces: number, abrir: Bilingue): Bilingue => ({
  es: `Cada punto es un pedazo de terreno de unos ${km} kilómetros de lado, a su altura sobre el nivel del mar. En el mapa del país las montañas están exageradas unas ${veces} veces para que se noten. Al abrir ${abrir.es} llegan puntos más finos y el relieve se ajusta: se exagera más en el llano que en la montaña.`,
  en: `Each dot is a patch of land about ${km} kilometers across, at its height above sea level. On the country map, mountains are exaggerated about ${veces} times so they stand out. Opening ${abrir.en} brings finer dots and adjusts the terrain, which is exaggerated more on the plains than in the mountains.`,
});

export const deLosPrecios = (moneda: Bilingue, quien: Bilingue): Bilingue => ({
  es: `Las cifras en ${moneda.es} están a precios del último año de cada serie, corregidas con el índice de precios ${quien.es}. Por eso el dato más reciente es el de la fuente y los anteriores salen más altos que en ella.`,
  en: `${moneda.en} figures are in prices of the latest year of each series, adjusted with ${quien.en} price index. That is why the latest figure matches the source and earlier ones are higher than published.`,
});

export const delColor = ({ es, en }: Nombres, region: Nombres & { ella?: boolean }): Bilingue => ({
  es: `El color termina cerca del valor que solo el 1 % de los ${es[1]} supera. Empieza en cero o, si casi ninguno baja de cierta cifra, en esa cifra. Es el mismo todos los años, y por ${region.es[1]} se calcula con las cifras de ${region.ella ? 'las' : 'los'} ${region.es[1]}.`,
  en: `Color ends near the value only 1% of ${en[1]} exceed. It starts at zero or, when almost none fall below a certain figure, at that figure. It is the same every year, and by ${region.en[0]} it is worked out from the ${region.en[0]} figures.`,
});
