// Las cuatro escenas 3D de la muestra de analítica, cada una con sus rótulos y
// una leyenda abajo que dice qué paso del análisis se está viendo. El motor 3D
// (escenasAnalitica) solo se baja cuando la tarjeta está por verse.
import { useState } from 'react';
import Escena, { type Parte } from './Escena';
import type { Montaje } from './base';
import type { ParteIshikawa, ParteKpi, PartePareto, ParteTendencia } from './escenasAnalitica';
import { FILAS_PARETO, ISHIKAWA, KPIS, SEMANAS_PRONOSTICO, SERIE, VITALES, type FilaPareto } from '../analitica/datos';

type Lang = 'es' | 'en';
type Texto = { es: string; en: string };

const ALTURA = 'h-[320px] sm:h-[400px] lg:h-[430px]';
// La espina y la tendencia son anchas: en el celular un recuadro alto las deja chiquitas
const ALTURA_ANCHA = 'h-[270px] sm:h-[400px] lg:h-[430px]';
const FONDO = 'radial-gradient(60% 50% at 28% 18%, rgba(51,140,237,.20), transparent 70%), radial-gradient(55% 45% at 86% 92%, rgba(231,102,36,.13), transparent 70%), #0a0c14';
const cargar = () => import('./escenasAnalitica');
const espera = (lang: Lang) => (lang === 'es' ? 'Preparando la escena…' : 'Loading the scene…');

/** Puntos de avance y el texto del paso, abajo a la izquierda del recuadro. */
function Pasos({ pasos, paso, lang, texto }: { pasos: Texto[]; paso: number; lang: Lang; texto?: string }) {
  if (paso < 0) return null;
  return (
    <div className="absolute inset-x-3 bottom-3 flex items-center gap-2.5 pointer-events-none">
      <span className="flex shrink-0 gap-1" aria-hidden="true">
        {pasos.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all duration-500 ${
              i === paso ? 'w-5 bg-sky-300' : i < paso ? 'w-1.5 bg-sky-300/60' : 'w-1.5 bg-white/25'
            }`}
          />
        ))}
      </span>
      <span className="rounded-xl border border-white/15 bg-slate-950/75 px-2.5 py-1 text-xs font-semibold leading-snug text-white">
        {texto ?? pasos[paso][lang]}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ Pareto */

const PARTES_PARETO: Parte<PartePareto>[] = [
  { id: 'vitales', es: 'Pocas vitales', en: 'Vital few', siempre: true },
  { id: 'ochenta', es: 'Línea del 80\u00a0%', en: '80% line', siempre: true },
  { id: 'acumulado', es: 'Acumulado', en: 'Cumulative' },
  { id: 'triviales', es: 'Muchas triviales', en: 'Trivial many' },
];
const suman = Math.round(FILAS_PARETO.es[VITALES - 1].acumulado);
const PASOS_PARETO: Texto[] = [
  { es: '1. Medir los minutos de paro de cada causa', en: '1. Measure the downtime minutes of each cause' },
  { es: '2. Ordenarlas de mayor a menor', en: '2. Sort them from largest to smallest' },
  { es: '3. Acumular: cada escalón suma las anteriores', en: '3. Accumulate: each step adds the previous ones' },
  { es: `4. Las ${VITALES} primeras causas suman el ${suman}\u00a0% del paro`, en: `4. The top ${VITALES} causes add up to ${suman}% of downtime` },
];

/** Con `datos` arma el Pareto de esas causas; hay que darle otra `key` cuando cambien. */
export function ParetoEscena({ lang, datos }: { lang: Lang; datos?: { filas: FilaPareto[]; pasos: string[] }; key?: string }) {
  const [paso, setPaso] = useState(-1);
  const filas = datos?.filas ?? FILAS_PARETO[lang];
  const recorte = (s: string) => (s.length > 22 ? `${s.slice(0, 21).trimEnd()}…` : s);
  const partes: Parte<PartePareto>[] = datos
    ? [
      ...datos.filas.slice(0, 3).filter((f) => f.vital).map((f, i) => ({ id: `c${i}` as PartePareto, es: recorte(f.largo), en: recorte(f.largo), siempre: true })),
      PARTES_PARETO[1], PARTES_PARETO[2],
    ]
    : PARTES_PARETO;
  return (
    <Escena
      compacta
      lang={lang}
      partes={partes}
      cargar={() => cargar().then((m) => (montaje: Montaje<PartePareto>) => m.crearPareto({ ...montaje, filas, alPaso: setPaso }))}
      aria={lang === 'es'
        ? 'Animación 3D de cómo se arma el Pareto: las barras se ordenan, se apilan en una escalera acumulada y un plano en el 80\u00a0% separa las pocas causas vitales.'
        : 'Animated 3D view of how a Pareto chart is built: the bars are sorted, stacked into a cumulative staircase, and a plane at 80% separates the vital few causes.'}
      espera={espera(lang)}
      altura={ALTURA}
      fondo={FONDO}
    >
      <Pasos pasos={PASOS_PARETO} paso={paso} lang={lang} texto={datos?.pasos[paso]} />
    </Escena>
  );
}

/* ---------------------------------------------------------------- Ishikawa */

const raiz = ISHIKAWA.familias.flatMap((f) => f.causas).find((c) => c.raiz)!;
const PARTES_ISHIKAWA: Parte<ParteIshikawa>[] = [
  { id: 'efecto', es: ISHIKAWA.efecto.es, en: ISHIKAWA.efecto.en, siempre: true },
  { id: 'raiz', es: 'Causa raíz', en: 'Root cause', siempre: true },
  ...ISHIKAWA.familias.map((f, i) => ({ id: `f${i}` as ParteIshikawa, es: f.es, en: f.en })),
];
const PASOS_ISHIKAWA: Texto[] = [
  { es: `1. El efecto: ${ISHIKAWA.efecto.es.toLowerCase()}, la primera del Pareto`, en: `1. The effect: ${ISHIKAWA.efecto.en.toLowerCase()}, the top Pareto cause` },
  { es: '2. Las 6M: dónde puede estar el origen', en: '2. The 6Ms: where the origin may be' },
  { es: '3. Se revisa cada familia con datos', en: '3. Each family is checked against data' },
  { es: `4. Causa raíz: ${raiz.es.toLowerCase()}`, en: `4. Root cause: ${raiz.en.toLowerCase()}` },
];

export function IshikawaEscena({ lang }: { lang: Lang }) {
  const [paso, setPaso] = useState(-1);
  return (
    <Escena
      compacta
      lang={lang}
      partes={PARTES_ISHIKAWA}
      cargar={() => cargar().then((m) => (montaje: Montaje<ParteIshikawa>) => m.crearIshikawa({ ...montaje, alPaso: setPaso }))}
      altura={ALTURA_ANCHA}
      aria={lang === 'es'
        ? 'Animación 3D de una espina de pescado: las seis familias de causas se unen a la espina, pulsos de luz viajan hacia el efecto y al final se ilumina la causa raíz.'
        : 'Animated 3D fishbone: the six cause families join the spine, light pulses travel toward the effect and finally the root cause lights up.'}
      espera={espera(lang)}
      fondo={FONDO}
    >
      <Pasos pasos={PASOS_ISHIKAWA} paso={paso} lang={lang} />
    </Escena>
  );
}

/* ------------------------------------------------- Indicadores contra su meta */

const PARTES_KPI: Parte<ParteKpi>[] = KPIS.map((k, i) => ({ id: `k${i}` as ParteKpi, es: k.es, en: k.en }));
const PASOS_KPI: Texto[] = [
  { es: '1. Cada columna es un indicador', en: '1. Each column is an indicator' },
  { es: '2. El aro marca su meta', en: '2. The ring marks its target' },
  { es: '3. En naranja, lo que falta para llegar', en: '3. In orange, the gap to the target' },
  { es: '4. Uno por uno contra su meta', en: '4. One by one against its target' },
];

/** `alFoco`: avisa qué indicador resalta la escena (-1 si ninguno). */
export function KpiEscena({ lang, alFoco }: { lang: Lang; alFoco?: (i: number) => void }) {
  const [paso, setPaso] = useState(-1);
  const [foco, setFoco] = useState(-1);
  const k = KPIS[foco];
  const falta = k ? k.meta - k.actual : 0;
  const texto = paso === 3 && k
    ? lang === 'es'
      ? `4. ${k.es}: ${k.actual} de ${k.meta}, ${falta > 0 ? `faltan ${falta}` : 'cumple'}`
      : `4. ${k.en}: ${k.actual} of ${k.meta}, ${falta > 0 ? `${falta} short` : 'on target'}`
    : undefined;
  return (
    <Escena
      compacta
      lang={lang}
      partes={PARTES_KPI}
      cargar={() => cargar().then((m) => (montaje: Montaje<ParteKpi>) => m.crearKpi({
        ...montaje,
        alPaso: setPaso,
        alFoco: (i) => { setFoco(i); alFoco?.(i); },
      }))}
      aria={lang === 'es'
        ? 'Animación 3D de seis indicadores como columnas en círculo, cada una con un aro en su meta y en naranja lo que le falta.'
        : 'Animated 3D view of six indicators as columns in a circle, each with a ring at its target and the gap in orange.'}
      espera={espera(lang)}
      altura={ALTURA}
      fondo={FONDO}
    >
      <Pasos pasos={PASOS_KPI} paso={paso} lang={lang} texto={texto} />
    </Escena>
  );
}

/* ------------------------------------------------------------- Tendencia */

const PARTES_TENDENCIA: Parte<ParteTendencia>[] = [
  { id: 'real', es: 'Real', en: 'Actual' },
  { id: 'hoy', es: 'Hoy', en: 'Today', siempre: true },
  { id: 'pronostico', es: 'Pronóstico', en: 'Forecast', siempre: true },
  { id: 'rango', es: 'Rango probable', en: 'Likely range' },
];
const PASOS_TENDENCIA: Texto[] = [
  { es: `1. El histórico: ${SERIE.length} semanas reales`, en: `1. The history: ${SERIE.length} actual weeks` },
  { es: '2. La recta que mejor se ajusta', en: '2. The line of best fit' },
  { es: `3. Desde hoy, ${SEMANAS_PRONOSTICO} semanas de pronóstico`, en: `3. From today, a ${SEMANAS_PRONOSTICO}-week forecast` },
  { es: '4. El rango probable se abre con la distancia', en: '4. The likely range widens with distance' },
];

export function TendenciaEscena({ lang }: { lang: Lang }) {
  const [paso, setPaso] = useState(-1);
  return (
    <Escena
      compacta
      lang={lang}
      partes={PARTES_TENDENCIA}
      cargar={() => cargar().then((m) => (montaje: Montaje<ParteTendencia>) => m.crearTendencia({ ...montaje, alPaso: setPaso }))}
      altura={ALTURA_ANCHA}
      aria={lang === 'es'
        ? 'Animación 3D del pronóstico: la serie de toneladas se dibuja como un tubo, un vidrio marca hoy y el pronóstico sigue punteado dentro de un cono que se abre.'
        : 'Animated 3D forecast: the tonnage series is drawn as a tube, a glass pane marks today and the dashed forecast continues inside a widening cone.'}
      espera={espera(lang)}
      fondo={FONDO}
    >
      <Pasos pasos={PASOS_TENDENCIA} paso={paso} lang={lang} />
    </Escena>
  );
}
