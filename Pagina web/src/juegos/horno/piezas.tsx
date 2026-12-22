// Piezas pequeñas de los paneles del juego: números, metas, medidores.
import { Check, Circle, Star, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Idioma } from '../../rutas';
import { cumple, type Colada, type Meta } from './misiones';
import type { Resultado } from './balance';
import { cifra as num, porciento } from '../../cifra';

export { num };
export const VIDRIO = 'border border-white/12 bg-[#090c17]/90 backdrop-blur-md';

/** El rango que pide una meta, escrito. */
export function rango(m: Meta, lang: Idioma) {
  const es = lang === 'es';
  const u = m.unidad === '%' ? porciento(lang) : m.unidad ? `\u00a0${m.unidad}` : '';
  if (m.id === 'tiempo') return ''; // se cumple o no, sin número
  if (m.min !== undefined && m.max !== undefined) return `${num(m.min, m.decimales)} ${es ? 'a' : 'to'} ${num(m.max, m.decimales)}${u}`;
  if (m.max !== undefined) return `${es ? 'máximo' : 'at most'} ${num(m.max, m.decimales)}${u}`;
  return `${es ? 'mínimo' : 'at least'} ${num(m.min!, m.decimales)}${u}`;
}

export function Metas({ metas, lang, r, colada }: { metas: Meta[]; lang: Idioma; r?: Resultado; colada?: Colada }) {
  const es = lang === 'es';
  return (
    <ul className="space-y-1.5 text-[13px] leading-snug">
      {metas.map((m) => {
        const v = r && colada ? m.valor(r, colada) : null;
        const si = v === null ? null : cumple(m, v);
        const Icono = m.extra ? Star : si === null ? Circle : si ? Check : X;
        const color = si === null ? 'text-gray-400' : si ? 'text-[#4be3ad]' : m.extra ? 'text-gray-500' : 'text-[#ff8a75]';
        return (
          <li key={m.id} className="flex items-baseline gap-2">
            <Icono size={14} strokeWidth={2.4} className={`relative top-[2px] shrink-0 ${color}`} fill={m.extra && si ? 'currentColor' : 'none'} aria-hidden="true" />
            <span className={si === false && m.extra ? 'text-gray-400' : 'text-gray-200'}>{m.texto[lang]}</span>
            <span className="ml-auto whitespace-nowrap text-right tabular-nums text-gray-400">
              {v !== null && m.id !== 'tiempo' && <b className={`mr-1.5 font-semibold ${si ? 'text-white' : color}`}>{num(v, m.decimales)}</b>}
              {rango(m, lang)}
              {si !== null && <span className="sr-only">{si ? (es ? ', cumplida' : ', met') : (es ? ', no cumplida' : ', not met')}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Estrellas({ n, de = 3, grande }: { n: number; de?: number; grande?: boolean }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`${n} / ${de}`}>
      {Array.from({ length: de }, (_, i) => (
        <Star
          key={i}
          size={grande ? 34 : 14}
          strokeWidth={1.6}
          fill={i < n ? 'currentColor' : 'none'}
          className={`${i < n ? 'text-[#ffc46b]' : 'text-white/25'} ${grande && i < n ? 'entra' : ''}`}
          style={grande ? { animationDelay: `${0.25 + i * 0.2}s`, animationFillMode: 'both' } : undefined}
        />
      ))}
    </span>
  );
}

/** Regla con una franja buena y una marca donde quedó el valor. */
export function Regla({ valor, min, max, bueno, etiqueta }: {
  valor: number; min: number; max: number; bueno: [number, number]; etiqueta: string;
}) {
  const x = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`;
  const bien = valor >= bueno[0] && valor <= bueno[1];
  return (
    <span className="relative block h-2 rounded-full bg-white/10" role="img" aria-label={etiqueta}>
      <span className="absolute inset-y-0 rounded-full bg-[#4be3ad]/35" style={{ left: x(bueno[0]), width: `calc(${x(bueno[1])} - ${x(bueno[0])})` }} />
      <span
        className={`absolute top-1/2 h-4 w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#090c17] transition-[left] duration-300 ${bien ? 'bg-[#4be3ad]' : 'bg-[#ffb15c]'}`}
        style={{ left: x(valor) }}
      />
    </span>
  );
}

export function Boton({ children, onClick, segundo, className = '', disabled, titulo }: {
  children: ReactNode; onClick: () => void; segundo?: boolean; className?: string; disabled?: boolean; titulo?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={titulo}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-40 ${
        segundo ? 'border border-white/30 hover:bg-white/10' : 'bg-white text-gray-900 hover:bg-[#ffd9a8]'
      } ${className}`}
    >
      {children}
    </button>
  );
}
