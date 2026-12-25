// La granulometría: la ficha de una tolva y el resumen de lo que lleva un skip.
import { ArrowUpFromLine, X } from 'lucide-react';
import { cifraCorta, porciento } from '../../cifra';
import { firma, type Fuente } from '../../Referencia';
import type { Idioma } from '../../rutas';
import { REDUCIBILIDAD, type Ferroso, type MaterialId } from './balance';
import { FUENTES } from './fuentes';
import { FICHAS_MATERIAL } from './materiales';
import { Boton, VIDRIO, num } from './piezas';
import { mediaDe, pasa, TAMANOS, type Fraccion } from './tamanos';

const NARANJA = '#e07b39';
const mm = (x: number) => cifraCorta(x, 1);
const parte = (pct: number, lang: Idioma) => `${cifraCorta(pct, 1)}${porciento(lang)}`;
/** El tamaño de una fracción, escrito. */
export function tramo(f: Fraccion, lang: Idioma) {
  const es = lang === 'es';
  if (f.abierta) return `${es ? 'más de' : 'over'} ${mm(f.de)}`;
  if (f.de === 0) return `${es ? 'menos de' : 'under'} ${mm(f.a)}`;
  return `${mm(f.de)} ${es ? 'a' : 'to'} ${mm(f.a)}`;
}

type Azar = (i: number) => number;
/** Una piedra de `d` px con el centro en (x, y): los pellets y lo muy chico van redondos. */
function Piedra({ x, y, d, i, m, azar }: { x: number; y: number; d: number; i: number; m: MaterialId; azar: Azar; key?: number }) {
  const { color } = FICHAS_MATERIAL[m];
  if (m === 'pellets' || d < 4) return <circle cx={x} cy={y} r={d / 2} fill={color} stroke="rgba(255,255,255,.45)" strokeWidth={d < 4 ? 0.3 : 0.6} />;
  const puntos = Array.from({ length: 8 }, (_, j) => {
    const a = (j / 8) * Math.PI * 2 + azar(i + 3);
    const r = (d / 2) * (0.78 + 0.26 * azar(i * 9 + j));
    return `${(x + Math.cos(a) * r * 1.04).toFixed(1)},${(y + Math.sin(a) * r * 0.94).toFixed(1)}`;
  });
  return <polygon points={puntos.join(' ')} fill={color} stroke="rgba(255,255,255,.45)" strokeWidth="0.6" />;
}
const sorteo = (semilla: number): Azar => (i) => { const x = Math.sin(i * 91.7 + semilla) * 43758.5; return x - Math.floor(x); };

/** Un montoncito de una fracción, a escala: 10 mm miden 3 px. */
function Piedras({ f, m }: { f: Fraccion; m: MaterialId }) {
  const W = 64, H = 30;
  // de lo más fino no se sabe el promedio: se dibuja a dos tercios de la malla
  const d = Math.max(1.5, (f.de ? (f.de + f.a) / 2 : (f.a * 2) / 3) * 0.3);
  const azar = sorteo(f.a * 3.1 + m.length * 17);
  // un montoncito: cada fila lleva menos piedras que la de abajo
  const paso = d * 1.06;
  const abajo = Math.max(1, Math.floor(W / paso));
  const quita = Math.max(1, Math.round(abajo / 5));
  const piedras: { x: number; y: number; i: number }[] = [];
  for (let fila = 0; fila < 5; fila++) {
    const n = abajo - fila * quita;
    const y = H - 1 - d / 2 - fila * paso * 0.88;
    if (n < 1 || y < d / 2) break;
    for (let j = 0; j < n; j++) {
      const i = piedras.length;
      piedras.push({ x: W / 2 + (j - (n - 1) / 2) * paso + (azar(i) - 0.5) * d * 0.3, y: y + (fila ? (azar(i + 50) - 0.5) * d * 0.3 : 0), i });
    }
  }
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="shrink-0">
      {piedras.map((p) => <Piedra key={p.i} {...p} d={d} m={m} azar={azar} />)}
    </svg>
  );
}

/** Cuando solo se conoce la franja: la piedra más chica y la más grande que se aceptan, a la misma escala. */
function Franja({ f, m, lang }: { f: Fraccion; m: MaterialId; lang: Idioma }) {
  const azar = sorteo(m.length * 5);
  const D = f.a * 0.62, d = f.de * 0.62;
  const W = 210, piso = D + 6;
  return (
    <svg
      role="img" viewBox={`0 0 ${W} ${piso + 20}`} width={W} height={piso + 20} className="mx-auto mt-3 block"
      aria-label={lang === 'es' ? `Una piedra de ${f.de} mm al lado de una de ${f.a} mm, a la misma escala` : `A ${f.de} mm stone next to a ${f.a} mm one, to the same scale`}
    >
      <line x1="0" x2={W} y1={piso} y2={piso} stroke="rgba(255,255,255,.18)" />
      <Piedra x={42} y={piso - d / 2} d={d} i={1} m={m} azar={azar} />
      <Piedra x={138} y={piso - D / 2 + 2} d={D} i={2} m={m} azar={azar} />
      <g fill="#e5e7eb" fontSize="12.5" textAnchor="middle" className="tabular-nums"><text x="42" y={piso + 16}>{f.de} mm</text><text x="138" y={piso + 16}>{f.a} mm</text></g>
    </svg>
  );
}

/** Una fila por tamiz: lo que se queda en él y lo que sigue pasando. */
function Tabla({ fracciones, m, lang, sobre, onSobre }: {
  fracciones: Fraccion[]; m: MaterialId; lang: Idioma; sobre: number | null; onSobre: (i: number | null) => void;
}) {
  const es = lang === 'es';
  const mayor = Math.max(...fracciones.map((f) => f.pct));
  let queda = 100;
  return (
    <table className="mt-1.5 w-full border-separate border-spacing-y-[2px] text-[12.5px] tabular-nums">
      <caption className="sr-only">{es ? 'Cuánto se queda en cada tamiz' : 'How much stays on each sieve'}</caption>
      <thead className="text-[11px] text-gray-400">
        <tr>
          <th className="pb-0.5 text-left font-medium" colSpan={2}>{es ? 'Tamaño, mm' : 'Size, mm'}</th>
          <th className="pb-0.5 pl-2 text-left font-medium">{es ? 'Se queda' : 'Retained'}</th>
          <th className="pb-0.5 pl-2 text-right font-medium">{es ? 'Pasa' : 'Passing'}</th>
        </tr>
      </thead>
      <tbody onMouseLeave={() => onSobre(null)}>
        {fracciones.map((f, i) => {
          queda = Math.max(0, queda - f.pct);
          return (
            <tr key={f.a} onMouseEnter={() => onSobre(i)} className={sobre === i ? 'bg-white/8' : ''}>
              <th scope="row" className="whitespace-nowrap rounded-l-md py-0.5 pl-1 text-left font-normal text-gray-200">{tramo(f, lang)}</th>
              <td className="w-[64px] py-0.5 pl-1.5"><Piedras f={f} m={m} /></td>
              <td className="w-full py-0.5 pl-2">
                <span className="flex items-center gap-1.5">
                  <span className="entra-barra block h-2.5 min-w-[2px] rounded-r-[4px]" style={{ width: `calc((100% - 3rem) * ${(f.pct / mayor).toFixed(3)})`, background: NARANJA, animationDelay: `${0.25 + i * 0.12}s` }} />
                  <b className="whitespace-nowrap font-semibold">{parte(f.pct, lang)}</b>
                </span>
              </td>
              <td className="whitespace-nowrap rounded-r-md py-0.5 pl-2 pr-1 text-right text-gray-400">{parte(queda, lang)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function FichaTolva({ lang, m, sobre, onSobre, onCerrar, onSubir }: {
  lang: Idioma; m: MaterialId; sobre: number | null; onSobre: (i: number | null) => void; onCerrar: () => void; onSubir: () => void;
}) {
  const es = lang === 'es';
  const f = FICHAS_MATERIAL[m];
  const t = TAMANOS[m];
  const media = mediaDe(m);
  const datos = [
    media !== null && { que: es ? 'Tamaño medio' : 'Mean size', cuanto: `${num(media)} mm` },
    t.corte && { que: `${es ? 'Por debajo de' : 'Under'} ${mm(t.corte)} mm`, cuanto: parte(pasa(m, t.corte), lang) },
  ].filter((d) => !!d);
  const fuente = FUENTES[t.de];
  const reduce = m in REDUCIBILIDAD ? REDUCIBILIDAD[m as Ferroso] : null;
  const enlace = (f: Fuente) => <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline decoration-white/25 underline-offset-2 transition-colors hover:text-gray-200">{firma(f, lang).slice(0, -1)}</a>;
  return (
    <aside
      data-tapa="izq"
      aria-label={`${es ? 'Granulometría' : 'Size distribution'}: ${f[lang]}`}
      className={`entra absolute inset-x-0 bottom-0 flex max-h-[62%] flex-col rounded-t-2xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 lg:inset-x-auto lg:bottom-auto lg:left-4 lg:top-[4.25rem] lg:max-h-[calc(100%-5.25rem)] lg:w-[21rem] lg:rounded-2xl lg:p-5 ${VIDRIO}`}
    >
      <div className="flex items-start gap-2.5">
        <span aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 rounded-[4px] ring-1 ring-white/30" style={{ background: f.color }} />
        <h2 className="font-display text-[1.75rem]! leading-[1.05]!">{f[lang]}</h2>
        <button type="button" onClick={onCerrar} aria-label={es ? 'Cerrar la ficha' : 'Close the card'} className="-mr-1.5 -mt-1 ml-auto rounded-full p-1.5 transition-colors hover:bg-white/10"><X size={18} /></button>
      </div>
      <div className="-mx-4 min-h-0 overflow-y-auto overscroll-contain px-4 lg:-mx-5 lg:px-5">
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-gray-300">{f.hace[lang]}</p>
        <h3 className="mt-3.5 flex items-baseline justify-between text-[15px] font-semibold">
          {es ? 'Granulometría' : 'Size distribution'}
          <span className="text-[12px] font-normal text-gray-400">{es ? 'piedras a escala' : 'stones to scale'}</span>
        </h3>
        {t.soloFranja ? <Franja f={t.fracciones[0]} m={m} lang={lang} /> : <Tabla fracciones={t.fracciones} m={m} lang={lang} sobre={sobre} onSobre={onSobre} />}
        {datos.length > 0 && (
          <dl className="mt-2.5 grid grid-cols-2 gap-3 border-t border-white/10 pt-2.5">
            {datos.map((d) => <div key={d.que}><dt className="text-[11.5px] text-gray-400">{d.que}</dt><dd className="text-[15px] font-semibold tabular-nums">{d.cuanto}</dd></div>)}
          </dl>
        )}
        <p className="mt-2.5 text-[13px] leading-relaxed text-gray-300">{t.porque[lang]}</p>
        {reduce !== null && (
          <div className="mt-2.5 border-t border-white/10 pt-2.5">
            <h3 className="flex items-baseline justify-between text-[15px] font-semibold">{es ? 'Reducibilidad' : 'Reducibility'} <span className="tabular-nums">{num(reduce, 1)}{porciento(lang)}</span></h3>
            <p className="mt-0.5 text-[13px] leading-relaxed text-gray-300">
              {es ? 'De su oxígeno, lo que alcanza a quitarle el gas en tres horas a 900 °C.' : 'The share of its oxygen that the gas can remove in three hours at 900 °C.'}
              {m === 'oolitico' && (es ? ' Es supuesta: no encontré un ensayo publicado del de Paz de Río.' : ' It is assumed: I found no published test of the Paz de Río ore.')}
            </p>
          </div>
        )}
        <p className="mt-2 text-[11.5px] text-gray-400">
          {es ? 'Tamaños según' : 'Sizes from'} {enlace(fuente)}
          {reduce !== null && m !== 'oolitico' && <>{es ? '; reducibilidad según' : '; reducibility from'} {enlace(FUENTES.sasaki)}</>}
        </p>
      </div>
      <Boton onClick={onSubir} className="mt-3.5 w-full shrink-0"><ArrowUpFromLine size={16} /> {es ? 'Ver cómo sube' : 'Watch it go up'}</Boton>
    </aside>
  );
}

/** Lo que lleva el skip, por tamaños: una columna por tramo. */
export function Histograma({ fracciones, lang }: { fracciones: Fraccion[]; lang: Idioma }) {
  const mayor = Math.max(...fracciones.map((f) => f.pct));
  const deChicoAGrande = [...fracciones].reverse();
  const pct = (f: Fraccion) => `${f.pct < 0.95 ? cifraCorta(f.pct, 1) : num(f.pct)}${porciento(lang)}`;
  return (
    <div className="flex items-end gap-[3px]" role="img" aria-label={deChicoAGrande.map((f) => `${tramo(f, lang)} mm: ${pct(f)}`).join(', ')}>
      {deChicoAGrande.map((f) => (
        <span key={f.a} className="flex min-w-0 flex-1 flex-col items-center text-[11px] leading-tight tabular-nums" title={`${tramo(f, lang)} mm: ${pct(f)}`}>
          <b className="font-semibold text-gray-200">{pct(f)}</b>
          <span className="mt-0.5 block w-full rounded-t-[4px] transition-[height] duration-300" style={{ height: `${Math.max(2, (44 * f.pct) / mayor)}px`, background: NARANJA }} />
          <span className="mt-1 whitespace-nowrap text-gray-400">{f.abierta ? `>${mm(f.de)}` : f.de === 0 ? `<${mm(f.a)}` : `${mm(f.de)}–${mm(f.a)}`}</span>
        </span>
      ))}
    </div>
  );
}
