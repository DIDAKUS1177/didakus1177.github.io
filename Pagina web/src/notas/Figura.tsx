// El marco de las figuras que se mueven y sus controles.
import { useContext, useId, type CSSProperties, type ReactNode } from 'react';
import { Linea, Pagina } from './texto';

/** Los colores de las figuras, en orden. Pasan la prueba de daltonismo sobre este fondo. */
export const COLOR = { azul: '#4d8ff0', naranja: '#e07b39', verde: '#23a884', violeta: '#b07de8', gris: '#8b93a7', bien: '#4be3ad', mal: '#ff8a75' };

export function Figura({ id, titulo, pie, controles, datos, children }: {
  id: string; titulo: string; pie: string; controles?: ReactNode; datos?: ReactNode; children: ReactNode;
}) {
  const { lang, figuras } = useContext(Pagina);
  return (
    <figure id={`figura-${id}`} aria-labelledby={`titulo-${id}`} data-sin-disparo className="my-12 overflow-hidden rounded-3xl border border-white/12 bg-[#0a0e1b]/90">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-5 pt-5 sm:px-7 sm:pt-6">
        <div>
          <p className="text-[13.5px] text-gray-400">{lang === 'es' ? 'Figura' : 'Figure'} {figuras.indexOf(id) + 1}</p>
          <p id={`titulo-${id}`} className="mt-0.5 text-lg font-semibold leading-snug">{titulo}</p>
        </div>
        {datos && <div className="flex flex-wrap gap-x-8 gap-y-3" aria-live="polite">{datos}</div>}
      </div>
      <div className="px-3 pb-4 pt-4 sm:px-6">{children}</div>
      {controles && <div className="grid items-start gap-x-9 gap-y-5 border-t border-white/10 bg-white/[0.025] px-5 py-5 sm:grid-cols-2 sm:px-7">{controles}</div>}
      <figcaption className="border-t border-white/10 px-5 py-4 text-[14.5px] leading-relaxed text-gray-400 sm:px-7"><Linea x={pie} /></figcaption>
    </figure>
  );
}

/** Un número grande con su nombre debajo. */
export const Dato = ({ valor, nombre, tono }: { valor: ReactNode; nombre: string; tono?: 'bien' | 'mal'; key?: string }) => (
  <div>
    <div className={`text-[1.45rem] font-semibold leading-tight tabular-nums ${tono === 'mal' ? 'text-[#ff8a75]' : tono === 'bien' ? 'text-[#4be3ad]' : 'text-white'}`}>{valor}</div>
    <div className="text-[13px] leading-snug text-gray-400">{nombre}</div>
  </div>
);

export function Deslizador({ nombre, valor, min, max, paso = 1, alMover, escrito }: {
  nombre: string; valor: number; min: number; max: number; paso?: number; alMover: (v: number) => void; escrito: string; key?: string;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-[14.5px]">
        <label htmlFor={id} className="text-gray-300">{nombre}</label>
        <output htmlFor={id} className="whitespace-nowrap font-semibold tabular-nums">{escrito}</output>
      </div>
      <input
        id={id} type="range" min={min} max={max} step={paso} value={valor} aria-valuetext={escrito}
        onChange={(ev) => alMover(Number(ev.target.value))}
        className="corre mt-1 w-full" style={{ '--v': `${((valor - min) / (max - min)) * 100}%` } as CSSProperties}
      />
    </div>
  );
}

export function Opciones<T extends string | number>({ nombre, valor, de, alElegir }: {
  nombre: string; valor: T; de: { v: T; x: string }[]; alElegir: (v: T) => void; key?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-[14.5px] text-gray-300">{nombre}</legend>
      <div className="flex flex-wrap gap-1.5">
        {de.map((o) => (
          <button
            key={o.v} type="button" aria-pressed={o.v === valor} onClick={() => alElegir(o.v)}
            className="rounded-full border border-white/25 px-3.5 py-1.5 text-[13.5px] font-medium text-gray-200 transition-colors hover:border-white/60 aria-pressed:border-transparent aria-pressed:bg-white aria-pressed:text-gray-900"
          >
            {o.x}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export const BotonFigura = ({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean; key?: string }) => (
  <button
    type="button" onClick={onClick} disabled={disabled}
    className="inline-flex items-center justify-center gap-2 justify-self-start self-end rounded-full bg-white px-4.5 py-2 text-[14px] font-semibold text-gray-900 transition-colors hover:bg-blue-100 disabled:opacity-40"
  >
    {children}
  </button>
);

/** La leyenda: una muestra de color y su nombre. */
export const Leyenda = ({ de }: { de: { color: string; x: string; forma?: 'linea' | 'punto' | 'zona' | 'aro' }[] }) => (
  <ul className="flex flex-wrap gap-x-5 gap-y-1.5 px-2 pt-2 text-[13.5px] text-gray-300">
    {de.map((d) => (
      <li key={d.x} className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={d.forma === 'aro' ? 'h-3 w-3 rounded-full border-[1.5px]' : d.forma === 'punto' ? 'h-2.5 w-2.5 rounded-full' : d.forma === 'zona' ? 'h-3 w-4 rounded-[3px]' : 'h-[3px] w-5 rounded-full'}
          style={d.forma === 'aro' ? { borderColor: d.color } : { background: d.color }}
        />
        {d.x}
      </li>
    ))}
  </ul>
);
