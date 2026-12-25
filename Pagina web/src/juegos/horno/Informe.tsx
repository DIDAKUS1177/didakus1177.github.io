// El informe de la colada: cuánto arrabio y cuánta escoria salieron, de qué están hechos,
// a dónde se fue cada elemento y qué conviene cambiar.
import { ArrowRight, Check, Info, RotateCcw, TriangleAlert } from 'lucide-react';
import { porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import BalanceEnergia from './BalanceEnergia';
import { CARGAS, type EnArrabio, type EnEscoria, type Receta, type Resultado, type Viento } from './balance';
import { explicar } from './consejos';
import DiagramaEllingham from './DiagramaEllingham';
import { premio, type Colada, type Mision } from './misiones';
import { Boton, Estrellas, Metas, num } from './piezas';

const ARRABIO: { e: EnArrabio; es: string; en: string; min: number; max: number; tipico: [number, number]; d: number }[] = [
  { e: 'Fe', es: 'Hierro', en: 'Iron', min: 90, max: 97, tipico: [93.7, 95.5], d: 2 },
  { e: 'C', es: 'Carbono', en: 'Carbon', min: 3.5, max: 5.3, tipico: [4, 5], d: 2 },
  { e: 'Si', es: 'Silicio', en: 'Silicon', min: 0, max: 3.6, tipico: [0.3, 0.66], d: 2 },
  { e: 'Mn', es: 'Manganeso', en: 'Manganese', min: 0, max: 1, tipico: [0.1, 0.5], d: 2 },
  { e: 'P', es: 'Fósforo', en: 'Phosphorus', min: 0, max: 0.4, tipico: [0.08, 0.15], d: 3 },
  { e: 'S', es: 'Azufre', en: 'Sulfur', min: 0, max: 0.12, tipico: [0.015, 0.04], d: 3 },
];
export const ESCORIA: { e: EnEscoria; f: string; es: string; en: string; color: string }[] = [
  { e: 'CaO', f: 'CaO', es: 'Cal', en: 'Lime', color: '#e6dcc3' },
  { e: 'SiO2', f: 'SiO₂', es: 'Sílice', en: 'Silica', color: '#5b8fd9' },
  { e: 'Al2O3', f: 'Al₂O₃', es: 'Alúmina', en: 'Alumina', color: '#c98a4b' },
  { e: 'MgO', f: 'MgO', es: 'Magnesia', en: 'Magnesia', color: '#3fae8c' },
  { e: 'S', f: 'S', es: 'Azufre', en: 'Sulfur', color: '#d6c53a' },
  { e: 'MnO', f: 'MnO', es: 'Óxido de manganeso', en: 'Manganese oxide', color: '#a06bc4' },
  { e: 'FeO', f: 'FeO', es: 'Óxido de hierro', en: 'Iron oxide', color: '#b5533c' },
];
const REPARTO: { e: keyof Resultado['reparto']; es: string; en: string }[] = [
  { e: 'Fe', es: 'Hierro', en: 'Iron' }, { e: 'P', es: 'Fósforo', en: 'Phosphorus' }, { e: 'Mn', es: 'Manganeso', en: 'Manganese' },
  { e: 'Si', es: 'Silicio', en: 'Silicon' }, { e: 'S', es: 'Azufre', en: 'Sulfur' }, { e: 'C', es: 'Carbono', en: 'Carbon' },
];
const DESTINO = { arrabio: '#ff9d45', escoria: '#8c9bb5', gas: '#4aa8d8' } as const;

/** Cuando la colada da menos estrellas de las que dicen sus metas. */
const PORQUE_MENOS: Record<'quemada' | 'enfriada' | 'tarde', (c: Colada) => { es: string; en: string }> = {
  quemada: () => ({
    es: 'Hay que parar el horno para cambiar la tobera, así que esta colada no da estrellas.',
    en: 'The furnace has to stop to replace the tuyere, so this cast earns no stars.',
  }),
  enfriada: () => ({
    es: 'Cumplió porque las toberas tapadas le quitaron calor. Con la piquera a tiempo esta carga no llega, así que no da estrellas.',
    en: 'It met the goals because the blocked tuyeres took heat away. With the taphole opened on time this charge falls short, so it earns no stars.',
  }),
  tarde: (c) => {
    const que = [
      ...(c.abierta === 'tarde' ? [{ es: 'perforaste tarde', en: 'you drilled late' }] : []),
      ...(c.tapada === 'tarde' ? [c.sola ? { es: 'nadie tapó la piquera', en: 'nobody plugged the taphole' } : { es: 'tapaste tarde', en: 'you plugged late' }] : []),
    ];
    const frase = (x: string) => x[0].toUpperCase() + x.slice(1);
    return {
      es: `${frase(que.map((x) => x.es).join(' y '))}, así que esta colada da dos estrellas como mucho.`,
      en: `${frase(que.map((x) => x.en).join(' and '))}, so this cast earns two stars at most.`,
    };
  },
};

export default function Informe({ lang, mision, r, receta, viento, colada, intento, hayOtra, onAjustar, onSeguir }: {
  lang: Idioma; mision: Mision; r: Resultado; receta: Receta; viento: Viento; colada: Colada; intento: number;
  hayOtra: boolean; onAjustar: () => void; onSeguir: () => void;
}) {
  const es = lang === 'es';
  const { n, motivo } = premio(mision, r, colada, viento);
  const libre = mision.metas.length === 0;
  const frases = explicar(r, receta, viento, colada);
  const helado = r.estado === 'helado';
  const toneladas = (kg: number) => num((kg * CARGAS * (helado ? 1 : colada.salio)) / 1000, 1);
  const calor = <div className="mt-6"><BalanceEnergia lang={lang} r={r} receta={receta} viento={viento} /></div>;
  const titulo = helado ? (es ? 'El horno se heló' : 'The furnace froze') : colada.quemada ? (es ? 'Se quemó una tobera' : 'A tuyere burned') : libre
    ? (es ? 'Así salió la colada' : 'Here is your cast')
    : n > 0 ? (es ? '¡Buena colada!' : 'Good cast!') : (es ? 'Todavía no' : 'Not yet');

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-4 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12.5px] text-gray-400">{es ? 'Colada' : 'Cast'} {intento} · {mision.titulo[lang]}</p>
            <h3 className="mt-0.5 font-display text-[2rem] leading-none">{titulo}</h3>
          </div>
          {!libre && <Estrellas n={n} grande />}
        </div>
        {!libre && <div className="mt-4"><Metas metas={mision.metas} lang={lang} r={r} colada={colada} /></div>}
        {motivo && <p className="mt-3 text-[13px] leading-relaxed text-[#ffb15c]">{PORQUE_MENOS[motivo](colada)[lang]}</p>}
        {helado && calor}

        <section className="mt-6">
          <h4 className="flex items-baseline justify-between text-[15px] font-semibold">
            {helado ? (es ? 'Hierro atrapado' : 'Trapped iron') : (es ? 'Arrabio' : 'Hot metal')}
            <span className="tabular-nums">{toneladas(r.arrabio.kg)} t <span className="font-normal text-gray-400">{es ? 'a' : 'at'} {num(r.arrabio.temperatura)} °C</span></span>
          </h4>
          {helado && <p className="mt-1.5 text-[13px] leading-relaxed text-[#ffb15c]">{es ? 'No salió nada por la piquera. Esto es lo que quedó pegado adentro.' : 'Nothing came out of the taphole. This is what stayed stuck inside.'}</p>}
          <ul className="mt-2 space-y-[7px]">
            {ARRABIO.map((x) => {
              const v = r.arrabio.pct[x.e];
              const pos = (y: number) => `${Math.max(0, Math.min(100, ((y - x.min) / (x.max - x.min)) * 100))}%`;
              return (
                <li key={x.e} className="grid grid-cols-[1.6rem_5.2rem_1fr_3.9rem] items-center gap-2 text-[13px]">
                  <b className="font-semibold">{x.e}</b>
                  <span className="text-gray-400">{x[lang]}</span>
                  <span className="relative h-1.5 rounded-full bg-white/10">
                    <span className="absolute inset-y-0 rounded-full bg-white/25" style={{ left: pos(x.tipico[0]), width: `calc(${pos(x.tipico[1])} - ${pos(x.tipico[0])})` }} />
                    <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ff9d45] ring-2 ring-[#090c17]" style={{ left: pos(v) }} />
                  </span>
                  <span className="text-right font-semibold tabular-nums">{num(v, x.d)}{porciento(lang)}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[11.5px] text-gray-500">{es ? 'La franja clara es lo usual en un arrabio para acería.' : 'The light band is the usual range for steelmaking hot metal.'}</p>
        </section>

        <section className="mt-6">
          <h4 className="flex items-baseline justify-between text-[15px] font-semibold">
            {es ? 'Escoria' : 'Slag'}
            <span className="tabular-nums">{toneladas(r.escoria.kg)} t <span className="font-normal text-gray-400">{num(r.escoria.porTonelada)} kg/t</span></span>
          </h4>
          <div className="mt-2.5 flex h-7 gap-[2px] overflow-hidden rounded-[6px]" role="img" aria-label={ESCORIA.map((x) => `${x[lang]} ${num(r.escoria.pct[x.e], 1)}${porciento(lang)}`).join(', ')}>
            {ESCORIA.map((x) => <span key={x.e} style={{ width: `${r.escoria.pct[x.e]}%`, background: x.color }} title={`${x[lang]}: ${num(r.escoria.pct[x.e], 1)}${porciento(lang)}`} />)}
          </div>
          <ul className="mt-2.5 grid grid-cols-2 gap-x-5 gap-y-1 text-[13px]">
            {ESCORIA.map((x) => (
              <li key={x.e} className="flex items-center gap-2">
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: x.color }} />
                <span className="text-gray-300" title={x[lang]}>{x.f}</span>
                <span className="ml-auto font-semibold tabular-nums">{num(r.escoria.pct[x.e], x.e === 'CaO' || x.e === 'SiO2' ? 1 : 2)}{porciento(lang)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-[12px]">
            <div><dt className="text-gray-400">CaO/SiO₂</dt><dd className="text-[15px] font-semibold tabular-nums">{num(r.escoria.b2, 2)}</dd></div>
            <div><dt className="text-gray-400">{es ? 'Cuaternaria' : 'Quaternary'}</dt><dd className="text-[15px] font-semibold tabular-nums">{num(r.escoria.b4, 2)}</dd></div>
            <div><dt className="text-gray-400">{es ? 'Viscosidad' : 'Viscosity'}<span className="hidden sm:inline">{es ? ' a 1500 °C' : ' at 1500 °C'}</span></dt><dd className="text-[15px] font-semibold tabular-nums">{num(r.escoria.viscosidad, 2)} <span className="text-xs font-normal text-gray-400">Pa·s</span></dd></div>
          </dl>
        </section>

        {!helado && calor}

        <section className="mt-6">
          <h4 className="text-[15px] font-semibold">{es ? 'A dónde se fue cada elemento' : 'Where each element went'}</h4>
          <p className="mt-1.5 flex gap-4 text-[12px] text-gray-300">
            {([['arrabio', es ? 'Arrabio' : 'Hot metal'], ['escoria', es ? 'Escoria' : 'Slag'], ['gas', 'Gas']] as const).map(([k, t]) => (
              <span key={k} className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: DESTINO[k] }} />{t}</span>
            ))}
          </p>
          <ul className="mt-2 space-y-[5px]">
            {REPARTO.map((x) => {
              const p = r.reparto[x.e];
              return (
                <li key={x.e} className="grid grid-cols-[5.2rem_1fr_6.6rem] items-center gap-2 text-[13px]">
                  <span className="text-gray-300">{x[lang]}</span>
                  <span className="flex h-3 gap-[2px] overflow-hidden rounded-[4px]">
                    {(['arrabio', 'escoria', 'gas'] as const).filter((k) => p[k] > 0.004).map((k) => <span key={k} style={{ width: `${100 * p[k]}%`, background: DESTINO[k] }} />)}
                  </span>
                  <span className="text-right text-[12px] tabular-nums text-gray-300">{num(100 * p.arrabio, p.arrabio > 0.99 ? 1 : 0)}{porciento(lang)} {es ? 'arrabio' : 'metal'}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-6">
          <h4 className="text-[15px] font-semibold">{es ? 'Qué pasó' : 'What happened'}</h4>
          <ul className="mt-2 space-y-2.5 text-[13.5px] leading-relaxed text-gray-200">
            {frases.map((f) => {
              const Icono = f.tono === 'bien' ? Check : f.tono === 'ojo' ? TriangleAlert : Info;
              return (
                <li key={f.es} className="flex gap-2.5">
                  <Icono size={16} aria-hidden="true" className={`mt-[3px] shrink-0 ${f.tono === 'bien' ? 'text-[#4be3ad]' : f.tono === 'ojo' ? 'text-[#ffb15c]' : 'text-gray-400'}`} />
                  <span>{f[lang]}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[13px] text-gray-400">
            {es ? 'Por cada tonelada de arrabio salieron' : 'Each tonne of hot metal released'} <b className="font-semibold tabular-nums text-gray-200">{num(r.co2)} kg {es ? 'de' : 'of'} CO₂</b>
            {es ? ', contando la combustión de todo el gas.' : ', counting the combustion of all the gas.'}
          </p>
        </section>

        <div className="mt-6"><DiagramaEllingham lang={lang} r={r} /></div>
      </div>

      <div className="flex gap-2 border-t border-white/12 px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-3.5 sm:px-5">
        <Boton segundo={n > 0 && hayOtra} onClick={onAjustar} className="flex-1"><RotateCcw size={15} /> {es ? 'Ajustar la carga' : 'Adjust the charge'}</Boton>
        {n > 0 && hayOtra && <Boton onClick={onSeguir} className="flex-1">{es ? 'Siguiente misión' : 'Next mission'} <ArrowRight size={16} /></Boton>}
      </div>
    </div>
  );
}
