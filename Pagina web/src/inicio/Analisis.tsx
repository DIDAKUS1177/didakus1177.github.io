// Cuatro análisis que cuentan la misma historia con datos de ejemplo: el Pareto
// encuentra la causa que más pesa, el Ishikawa busca su raíz, los indicadores se
// comparan con su meta y la tendencia mira hacia adelante. Se ve uno a la vez.
import { Suspense, lazy, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { IshikawaEscena, KpiEscena, ParetoEscena, TendenciaEscena } from '../espacio3d/AnalisisEscenas';
import type { Idioma } from '../rutas';

const ParetoChart = lazy(() => import('../charts').then((m) => ({ default: m.ParetoChartComponent })));
const Ishikawa = lazy(() => import('../charts').then((m) => ({ default: m.IshikawaDiagram })));
const KpiMeta = lazy(() => import('../charts').then((m) => ({ default: m.KpiMetaComponent })));
const Tendencia = lazy(() => import('../charts').then((m) => ({ default: m.TrendChartComponent })));

type Texto = Record<Idioma, string>;
const PASOS: { id: string; pregunta: Texto; nombre: Texto; texto: Texto }[] = [
  {
    id: 'pareto',
    pregunta: { es: '¿Qué pesa más?', en: 'What weighs most?' },
    nombre: { es: 'Diagrama de Pareto', en: 'Pareto chart' },
    texto: {
      es: 'Ordena las causas de paro de mayor a menor y suma su peso. Así se ve en cuáles conviene trabajar primero.',
      en: 'It sorts the causes of downtime from largest to smallest and adds up their weight, so you can see which ones to work on first.',
    },
  },
  {
    id: 'ishikawa',
    pregunta: { es: '¿Por qué pasa?', en: 'Why does it happen?' },
    nombre: { es: 'Diagrama de Ishikawa', en: 'Ishikawa diagram' },
    texto: {
      es: 'Toma la causa que más pesa en el Pareto y busca su origen en las 6M: mano de obra, maquinaria, métodos, materiales, medición y medio ambiente.',
      en: 'It takes the heaviest Pareto cause and looks for its origin in the 6Ms: manpower, machinery, methods, materials, measurement and environment.',
    },
  },
  {
    id: 'kpi',
    pregunta: { es: '¿Cuánto falta?', en: 'How far off are we?' },
    nombre: { es: 'Indicadores contra su meta', en: 'Indicators against target' },
    texto: {
      es: 'Cada indicador frente a su meta, ordenados por lo que les falta. Entrega y eficiencia son los que más se alejan.',
      en: 'Each indicator against its target, sorted by the gap. Delivery and efficiency are the furthest away.',
    },
  },
  {
    id: 'tendencia',
    pregunta: { es: '¿Qué viene?', en: 'What comes next?' },
    nombre: { es: 'Pronóstico', en: 'Forecast' },
    texto: {
      es: 'Una recta ajustada al histórico proyecta las próximas cuatro semanas. La franja es el rango probable y se abre a medida que el pronóstico se aleja de hoy.',
      en: 'A line fitted to the history projects the next four weeks. The band is the likely range, and it widens as the forecast moves away from today.',
    },
  },
];

const Cargando = () => <div className="h-[360px] w-full animate-pulse rounded-2xl bg-white/[0.04]" />;

export default function Analisis({ lang }: { lang: Idioma }) {
  const [paso, setPaso] = useState(0);
  const [foco, setFoco] = useState(-1);
  const pestanas = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const es = lang === 'es';
  const p = PASOS[paso];

  const tecla = (ev: KeyboardEvent) => {
    const salto = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!salto) return;
    ev.preventDefault();
    const n = (paso + salto + PASOS.length) % PASOS.length;
    setPaso(n);
    pestanas.current[n]?.focus();
  };

  // la escena 3D explica cómo se arma el análisis; el gráfico, cómo se entrega
  const vistas: Record<string, { escena: ReactNode; grafico: ReactNode }> = {
    pareto: { escena: <ParetoEscena lang={lang} />, grafico: <ParetoChart lang={lang} /> },
    ishikawa: { escena: <IshikawaEscena lang={lang} />, grafico: <Ishikawa lang={lang} /> },
    kpi: { escena: <KpiEscena lang={lang} alFoco={setFoco} />, grafico: <KpiMeta lang={lang} foco={foco} /> },
    tendencia: { escena: <TendenciaEscena lang={lang} />, grafico: <Tendencia lang={lang} /> },
  };

  return (
    <section id="analytics" className="px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-[76rem]">
        <h2 data-revela className="max-w-4xl text-balance">{es ? 'Así encuentro dónde está el problema' : 'How I find where the problem is'}</h2>
        <p data-revela className="mt-3 max-w-2xl text-lg text-gray-400">
          {es
            ? 'Cuatro análisis que hago antes de proponer nada, aquí con datos de ejemplo de una planta. En tu proyecto se arman con los datos de tu operación.'
            : 'Four analyses I run before proposing anything, shown here with sample data from a plant. In your project they are built from your own data.'}
        </p>

        <div data-revela className="mt-10">
          <div role="tablist" aria-label={es ? 'Análisis' : 'Analyses'} onKeyDown={tecla} className="grid grid-cols-2 gap-x-6 lg:grid-cols-4">
            {PASOS.map((x, i) => (
              <button
                key={x.id}
                ref={(el) => { pestanas.current[i] = el; }}
                type="button"
                role="tab"
                id={`${base}-t${i}`}
                aria-selected={i === paso}
                aria-controls={`${base}-panel`}
                tabIndex={i === paso ? 0 : -1}
                onClick={() => setPaso(i)}
                className={`border-t-2 py-3 text-left transition-colors ${i === paso ? 'border-brand text-brand' : 'border-white/15 hover:border-white/50'}`}
              >
                <span className="block font-display text-xl leading-tight sm:text-2xl">{x.pregunta[lang]}</span>
                <span className="mt-0.5 block text-[13px] text-gray-400">{x.nombre[lang]}</span>
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-t${paso}`} className="glass mt-3 rounded-3xl p-4 sm:p-7">
            <p className="mb-5 max-w-3xl text-[15px] leading-relaxed text-gray-300">{p.texto[lang]}</p>
            {/* sin 3D el recuadro de la escena queda vacío y el gráfico ocupa todo el ancho */}
            <div key={p.id} className="entra grid items-center gap-6 lg:grid-cols-2 lg:gap-9 lg:has-[>div:first-child:empty]:grid-cols-1">
              <div className="min-w-0 empty:hidden">{vistas[p.id].escena}</div>
              <div className="min-w-0"><Suspense fallback={<Cargando />}>{vistas[p.id].grafico}</Suspense></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
