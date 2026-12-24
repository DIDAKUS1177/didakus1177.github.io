// Los años de un indicador: se recorren con la barra o solos, con el botón.
import type { CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import type { Idioma } from '../rutas';
import { useMedia } from './usar';

export function Tiempo({ lang, anios, k, alCambiar, corriendo, alCorrer, color, proyecta, censos }: {
  lang: Idioma;
  anios: number[];
  k: number;
  alCambiar: (k: number) => void;
  corriendo: boolean;
  alCorrer: () => void;
  color: string;
  /** Desde este año son proyecciones. */
  proyecta?: number;
  /** Los de antes son censos y no estimaciones. */
  censos?: boolean;
}) {
  const es = lang === 'es';
  const nota = corriendo ? (es ? 'Detener' : 'Stop') : (es ? 'Ver pasar los años' : 'Play the years');
  const ultimo = anios.length - 1;
  // cuántas marcas caben sin montarse: siempre la primera y la última
  const trechos = useMedia('(max-width: 374px)') ? 4 : 5;
  const salto = Math.max(1, Math.ceil(ultimo / trechos));
  const futuro = proyecta !== undefined && anios[k] >= proyecta;
  return (
    <div className="flex items-center gap-3" style={{ '--tinta': color } as CSSProperties}>
      <button type="button" onClick={alCorrer} aria-label={nota} title={nota} className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20">
        {corriendo ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" className="translate-x-px" />}
      </button>
      <p className="w-[4.4rem] shrink-0 leading-tight" aria-hidden="true">
        <span className="block text-xl font-semibold tabular-nums text-white">{anios[k]}</span>
        {proyecta !== undefined && <span className="block text-[11px] text-gray-400">{futuro ? (es ? 'proyección' : 'projection') : censos ? (es ? 'censo' : 'census') : (es ? 'estimación' : 'estimate')}</span>}
      </p>
      <div className="min-w-0 flex-1">
        <input
          type="range"
          className="anios"
          min={0}
          max={ultimo}
          value={k}
          aria-label={es ? 'Año' : 'Year'}
          aria-valuetext={String(anios[k])}
          onChange={(e) => alCambiar(+e.target.value)}
        />
        <div className="relative mx-2 h-4 text-[11.5px] text-gray-400" aria-hidden="true">
          {anios.map((a, i) => (i % salto === 0 && (i === 0 || ultimo - i >= ultimo / trechos)) || i === ultimo ? (
            <span key={a} className={`absolute top-0 -translate-x-1/2 tabular-nums ${i === k ? 'text-white' : ''}`} style={{ left: `${(i / ultimo) * 100}%` }}>{a}</span>
          ) : null)}
        </div>
      </div>
    </div>
  );
}
