// Donde se arma la carga: cuánto va de cada material, el viento y el balance que resulta.
import { useEffect, useRef, useState } from 'react';
import { Flame, Lock, Minus, Plus, RotateCcw, Ruler } from 'lucide-react';
import { porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import BalanceEnergia from './BalanceEnergia';
import DiagramaEllingham from './DiagramaEllingham';
import { ANALISIS, CARGAS, calcular, type Especie, type MaterialId, type Receta, type Viento } from './balance';
import { FICHAS_MATERIAL, ORDEN } from './materiales';
import type { Mision } from './misiones';
import { Boton, Regla, num } from './piezas';

export const TOPE: Record<MaterialId, number> = {
  coque: 9000, sinter: 18000, mineral: 18000, pellets: 14000, oolitico: 12000, caliza: 3000, dolomita: 2000, cuarcita: 1000,
};
const PASO: Record<MaterialId, number> = { coque: 50, sinter: 500, mineral: 500, pellets: 500, oolitico: 500, caliza: 50, dolomita: 50, cuarcita: 50 };

const FORMULA: Record<Especie, string> = {
  Fe: 'Fe', SiO2: 'SiO₂', Al2O3: 'Al₂O₃', CaO: 'CaO', MgO: 'MgO', Mn: 'Mn', P: 'P', S: 'S', C: 'C', CO2: 'CO₂',
};
/** Lo que más pesa en cada material, para leerlo de un vistazo. */
const analisisDe = (m: MaterialId) => (Object.entries(ANALISIS[m]) as [Especie, number][])
  .filter(([e, x]) => x >= 0.35 || (e === 'P' && x >= 0.5))
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5);

const SOPLO: Record<keyof Viento, { es: string; en: string; min: number; max: number; paso: number; unidad: string }> = {
  temperatura: { es: 'Viento caliente', en: 'Hot blast', min: 900, max: 1250, paso: 10, unidad: '°C' },
  carbon: { es: 'Carbón inyectado', en: 'Coal injection', min: 0, max: 200, paso: 5, unidad: 'kg/t' },
  oxigeno: { es: 'Oxígeno adicional', en: 'Oxygen enrichment', min: 0, max: 6, paso: 0.5, unidad: '%' },
};

export default function PanelCarga({ lang, mision, receta, viento, elegida, onElegir, onMaterial, onViento, onReponer, onCargar }: {
  lang: Idioma;
  mision: Mision;
  receta: Receta;
  viento: Viento;
  /** La tolva que se está mirando de cerca. */
  elegida: MaterialId | null;
  onElegir: (m: MaterialId) => void;
  onMaterial: (m: MaterialId, kg: number) => void;
  onViento: (v: Viento) => void;
  onReponer: () => void;
  onCargar: () => void;
}) {
  const es = lang === 'es';
  const [ver, setVer] = useState(false);
  const [cual, setCual] = useState<'masa' | 'energia' | 'ellingham'>('masa');
  const lista = useRef<HTMLDivElement>(null);
  const balance = useRef<HTMLDivElement>(null);
  // los balances quedan al final de la lista: al abrirlos, se suben hasta que se vean
  useEffect(() => {
    if (ver && lista.current && balance.current) lista.current.scrollBy({ top: balance.current.getBoundingClientRect().top - lista.current.getBoundingClientRect().top - 12, behavior: 'smooth' });
  }, [ver, cual]);
  const r = calcular(receta, viento);
  // primero lo que se puede mover
  const visibles = [...ORDEN.filter((m) => mision.libres.includes(m)), ...ORDEN.filter((m) => !mision.libres.includes(m) && receta[m] > 0)];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={lista} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 sm:px-5">
        <div className="flex items-center justify-between py-3">
          <h3 className="text-[15px] font-semibold">{es ? 'Una carga lleva' : 'One charge holds'}</h3>
          <button type="button" onClick={onReponer} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-gray-400 transition-colors hover:bg-white/10 hover:text-white">
            <RotateCcw size={13} /> {es ? 'Como estaba' : 'Reset'}
          </button>
        </div>

        <ul className="divide-y divide-white/8 border-y border-white/8">
          {visibles.map((m) => {
            const f = FICHAS_MATERIAL[m];
            const libre = mision.libres.includes(m);
            const kg = receta[m];
            const poner = (x: number) => onMaterial(m, Math.max(0, Math.min(TOPE[m], x)));
            return (
              <li key={m} className={`-mx-2 rounded-lg px-2 py-2.5 transition-colors ${elegida === m ? 'bg-white/8' : ''}`}>
                <div className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-[4px] ring-1 ring-white/30" style={{ background: f.color }} />
                  <button
                    type="button" onClick={() => onElegir(m)} aria-pressed={elegida === m} title={`${es ? 'Ver sus tamaños' : 'See its sizes'}. ${f.hace[lang]}`}
                    className="group -my-1 inline-flex items-center gap-1.5 rounded-md py-1 text-left text-sm font-semibold hover:text-[#ffd9a8]"
                  >
                    {f[lang]} <Ruler size={14} aria-hidden="true" className="shrink-0 text-gray-500 transition-colors group-hover:text-[#ffd9a8]" />
                    <span className="sr-only">{es ? ': ver sus tamaños' : ': see its sizes'}</span>
                  </button>
                  {libre ? (
                    <span className="ml-auto flex items-center gap-1">
                      <button type="button" aria-label={`${es ? 'Quitar' : 'Remove'} ${PASO[m]} kg: ${f[lang]}`} onClick={() => poner(kg - PASO[m])} disabled={kg <= 0} className="rounded-full p-1.5 transition-colors hover:bg-white/10 disabled:opacity-30"><Minus size={15} /></button>
                      <output className="w-[4.6rem] text-center text-sm font-semibold tabular-nums">{num(kg, 0, lang)} kg</output>
                      <button type="button" aria-label={`${es ? 'Agregar' : 'Add'} ${PASO[m]} kg: ${f[lang]}`} onClick={() => poner(kg + PASO[m])} disabled={kg >= TOPE[m]} className="rounded-full p-1.5 transition-colors hover:bg-white/10 disabled:opacity-30"><Plus size={15} /></button>
                    </span>
                  ) : (
                    <span className="ml-auto inline-flex items-center gap-1.5 text-sm tabular-nums text-gray-400">
                      <Lock size={12} aria-label={es ? 'fijo en esta misión' : 'fixed in this mission'} /> {num(kg, 0, lang)} kg
                    </span>
                  )}
                </div>
                {libre && (
                  <input
                    type="range"
                    min={0}
                    max={TOPE[m]}
                    step={PASO[m]}
                    value={kg}
                    onChange={(ev) => poner(Number(ev.target.value))}
                    aria-label={`${f[lang]}, kg`}
                    className="mando mt-1.5 w-full"
                    style={{ '--lleno': `${(100 * kg) / TOPE[m]}%`, '--tinte': f.color } as object}
                  />
                )}
                <p className="mt-1 flex flex-wrap gap-x-3 text-[11.5px] tabular-nums text-gray-400">
                  {analisisDe(m).map(([e, x]) => <span key={e}>{FORMULA[e]} <span className="text-gray-300">{num(x, x < 10 ? 1 : 0)}</span></span>)}
                  <span className="text-gray-500">%</span>
                </p>
              </li>
            );
          })}
        </ul>

        {mision.soplo && (
          <div className="mt-4">
            <h3 className="text-[15px] font-semibold">{es ? 'El viento' : 'The blast'}</h3>
            {mision.soplo.map((k) => {
              const s = SOPLO[k];
              const v = viento[k];
              return (
                <label key={k} className="mt-2.5 block text-sm">
                  <span className="flex justify-between">{s[lang]} <output className="font-semibold tabular-nums">{num(v, s.paso < 1 ? 1 : 0)}{s.unidad === '%' ? porciento(lang) : `\u00a0${s.unidad}`}</output></span>
                  <input
                    type="range" min={s.min} max={s.max} step={s.paso} value={v}
                    onChange={(ev) => onViento({ ...viento, [k]: Number(ev.target.value) })}
                    className="mando mt-1.5 w-full"
                    style={{ '--lleno': `${(100 * (v - s.min)) / (s.max - s.min)}%`, '--tinte': '#ff8a4c' } as object}
                  />
                </label>
              );
            })}
            {r && <p className="mt-2 text-[12.5px] text-gray-400">{es ? 'Llama de las toberas' : 'Tuyere flame'}: <b className="font-semibold tabular-nums text-gray-200">{num(r.viento.llama)} °C</b></p>}
          </div>
        )}

        {ver && r && (
          <div ref={balance} className="entra mt-5">
            <div role="group" aria-label={es ? 'Qué balance ver' : 'Which balance to see'} className="mb-4 grid grid-cols-3 gap-1 rounded-full bg-white/8 p-1 text-[13px] font-semibold">
              {([['masa', es ? 'De masa' : 'Mass'], ['energia', es ? 'De energía' : 'Energy'], ['ellingham', 'Ellingham']] as const).map(([k, t]) => (
                <button key={k} type="button" aria-pressed={cual === k} onClick={() => setCual(k)} className="rounded-full py-1.5 transition-colors hover:bg-white/10 aria-pressed:bg-white aria-pressed:text-gray-900">{t}</button>
              ))}
            </div>
            {cual === 'masa' && <Tabla lang={lang} receta={receta} viento={viento} />}
            {cual === 'energia' && <BalanceEnergia lang={lang} r={r} receta={receta} viento={viento} />}
            {cual === 'ellingham' && <DiagramaEllingham lang={lang} r={r} />}
          </div>
        )}
      </div>

      <div className="border-t border-white/12 px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">
        {r ? (
          // en el celular no cabe todo: mientras se ve el balance (parado, solo el de Ellingham) se esconden los indicadores
          <div className={ver ? `acostado:hidden ${cual === 'ellingham' ? 'max-md:hidden' : ''}` : ''}>
            <dl className="grid grid-cols-3 gap-3 text-center">
              {([
                [es ? 'Arrabio' : 'Hot metal', `${num((r.arrabio.kg * CARGAS) / 1000, 1)} t`],
                [es ? 'Escoria' : 'Slag', `${num(r.escoria.porTonelada)} kg/t`],
                [es ? 'Coque' : 'Coke', `${num(r.coque.porTonelada)} kg/t`],
              ] as [string, string][]).map(([a, b]) => (
                <div key={a}><dt className="text-[11.5px] text-gray-400">{a}</dt><dd className="text-[15px] font-semibold tabular-nums">{b}</dd></div>
              ))}
            </dl>
            <div className="mt-3">
              <p className="mb-1.5 flex justify-between text-[12.5px]"><span className="text-gray-300">{es ? 'Basicidad, CaO/SiO₂' : 'Basicity, CaO/SiO₂'}</span><b className="font-semibold tabular-nums">{num(r.escoria.b2, 2)}</b></p>
              <Regla valor={r.escoria.b2} min={0.5} max={1.7} bueno={[1.1, 1.25]} etiqueta={`${es ? 'Basicidad' : 'Basicity'} ${num(r.escoria.b2, 2)}`} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#ffb15c]">{es ? 'Falta el mineral: sin hierro no hay arrabio.' : 'There is no ore: without iron there is no hot metal.'}</p>
        )}
        <div className={`mt-3.5 flex gap-2 ${ver ? `acostado:mt-0 ${cual === 'ellingham' ? 'max-md:mt-0' : ''}` : ''}`}>
          <Boton onClick={onCargar} disabled={!r || receta.coque <= 0} className="flex-1"><Flame size={16} /> {es ? 'Cargar el horno' : 'Charge the furnace'}</Boton>
          <Boton segundo onClick={() => setVer((v) => !v)} className="px-4!">{ver ? (es ? 'Cerrar balance' : 'Hide balance') : 'Balance'}</Boton>
        </div>
      </div>
    </div>
  );
}

const COLUMNAS: Especie[] = ['Fe', 'CaO', 'SiO2', 'Al2O3', 'MgO', 'S', 'P'];

/** El balance de carga, como se hace en planta: kg de cada óxido que pone cada material. */
function Tabla({ lang, receta, viento }: { lang: Idioma; receta: Receta; viento: Viento }) {
  const es = lang === 'es';
  const r = calcular(receta, viento)!;
  const kg = (x: number) => (x <= 0 ? '' : num(x, x < 10 ? 1 : 0, lang));
  return (
    <div>
      <h3 className="text-[15px] font-semibold">{es ? 'Balance de la carga, en kg' : 'Charge balance, in kg'}</h3>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[23rem] text-right text-[11.5px] tabular-nums">
          <thead>
            <tr className="text-gray-400">
              <th className="pb-1 text-left font-medium">{es ? 'Aporta' : 'From'}</th>
              {COLUMNAS.map((c) => <th key={c} className="pb-1 pl-2 font-medium">{FORMULA[c]}</th>)}
            </tr>
          </thead>
          <tbody>
            {ORDEN.filter((m) => r.aporta[m]).map((m) => (
              <tr key={m} className="border-t border-white/8">
                <th className="py-1 text-left font-normal text-gray-300">
                  <span aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-[2px] ring-1 ring-white/30" style={{ background: FICHAS_MATERIAL[m].color }} />
                  {FICHAS_MATERIAL[m][lang]}
                </th>
                {COLUMNAS.map((c) => <td key={c} className="py-1 pl-2">{kg(r.aporta[m]![c])}</td>)}
              </tr>
            ))}
            <tr className="border-t border-white/30 font-semibold">
              <th className="py-1 text-left">{es ? 'Entra' : 'Total in'}</th>
              {COLUMNAS.map((c) => <td key={c} className="py-1 pl-2">{kg(r.entra[c])}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-gray-400">
        {es
          ? `Basicidad = ${num(r.entra.CaO)} kg de CaO entre los ${num((r.entra.CaO) / r.escoria.b2)} kg de SiO₂ que quedan en la escoria. El resto de la sílice pasa al arrabio como silicio.`
          : `Basicity = ${num(r.entra.CaO)} kg of CaO over the ${num((r.entra.CaO) / r.escoria.b2)} kg of SiO₂ left in the slag. The rest of the silica goes into the iron as silicon.`}
      </p>
    </div>
  );
}
