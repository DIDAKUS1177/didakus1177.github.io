// Lo que se puede ver de cada país: sus indicadores, cómo se llaman sus lugares y cómo se leen los datos.
import type { Idioma } from '../rutas';
import type { PaisId } from './datos';
import type { Forma, Tono } from './escala';
import { AR } from './paises/ar';
import { CO } from './paises/co';
import { ES } from './paises/es';
import { MX } from './paises/mx';
import { US } from './paises/us';

export type Bilingue = Record<Idioma, string>;
/** Cómo se llama algo cuando es uno y cuando son varios. */
export type Nombres = Record<Idioma, [string, string]>;
export type Unidad = 'personas' | 'pct' | 'cada100' | 'km2' | 'anios' | 'cop' | 'mxn' | 'eur' | 'ars' | 'usd';
export type Tema = 'gente' | 'ingresos' | 'economia' | 'hogar' | 'cuentas';

export const TEMAS: Record<Tema, Bilingue & { tono: Tono }> = {
  gente: { es: 'Gente', en: 'People', tono: 'azul' },
  ingresos: { es: 'Ingresos y pobreza', en: 'Income and poverty', tono: 'ambar' },
  economia: { es: 'Economía', en: 'Economy', tono: 'violeta' },
  hogar: { es: 'Hogar y escuela', en: 'Home and school', tono: 'verde' },
  cuentas: { es: 'Cuentas públicas', en: 'Public finances', tono: 'coral' },
};

export type Indicador = {
  id: string;
  tema: Tema;
  nombre: Bilingue;
  /** Lo que mide, en una frase. */
  que: Bilingue;
  unidad: Unidad;
  /** Entre qué se reparte el dinero, si no es entre los habitantes: "al mes por persona". O qué se cuenta por cada 100. */
  por?: Bilingue;
  /** Valor = numerador / denominador * factor. El dinero viaja en miles. Lo que es una cuenta no tiene denominador y se ve en barras. */
  factor: number;
  cuenta?: boolean;
  /** Qué son las barras cuando se piden: "personas en pobreza". Sin esto no hay barras. */
  barras?: Bilingue & { unidad: Unidad; por: number };
  /** Con `raiz` o `log`, para cuando casi todos los valores son pequeños y unos pocos, enormes. */
  forma?: Forma;
  /** Desde este año son proyecciones. */
  proyecta?: number;
  /** Lo anterior a `proyecta` lo contó un censo; si no, son estimaciones. */
  censos?: boolean;
  fuente: Bilingue;
  url: string;
  /** Con qué cuidado hay que leerlo. */
  nota?: Bilingue;
};

export type Pais = {
  nombre: Bilingue;
  /** Cómo se dice dentro de una frase, si cambia: "in the United States". */
  enFrase?: Bilingue;
  /** Lo que se lee cuando no hay una región abierta. */
  todo: Bilingue;
  /** Lo que se pinta: municipios, departamentos o condados. */
  unidad: Nombres;
  cuantos: number;
  /** Lo que los reúne. `ella` si en español es femenino. */
  region: Nombres & { ella?: boolean };
  indicadores: Indicador[];
  /** La leyenda y los controles van abajo a la derecha, si en su lugar de siempre taparían parte del mapa. */
  aLaDerecha?: boolean;
  /** Con qué dos empieza la comparación: el de abajo y el de la izquierda. */
  cruce: [string, string];
  /** Lo que hay que saber para leer el mapa. */
  metodo: Bilingue[];
  limites: Bilingue & { url: string };
  /** De quién son las alturas del terreno. */
  relieve: Bilingue;
  /** `enLaTabla` si la licencia también va en lo que se descarga. */
  licencia: Bilingue & { nombre: string; url: string; enLaTabla?: boolean };
};

export const enFrase = (p: Pais, lang: Idioma) => (p.enFrase ?? p.nombre)[lang];

/** En el orden en que se ofrecen. */
export const PAISES: Record<PaisId, Pais> = { co: CO, mx: MX, es: ES, ar: AR, us: US };
