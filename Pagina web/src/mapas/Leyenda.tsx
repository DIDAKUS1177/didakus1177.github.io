// La leyenda es también un filtro: muestra cuántos municipios hay en cada tramo de la escala y
// deja apagar en el mapa los que queden por fuera de las dos marcas.
import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { cifra } from '../cifra';
import type { Idioma } from '../rutas';
import type { Indicador } from './catalogo';
import { acento, tinta, type Escala, type Tono } from './escala';
import { corta, dar } from './formato';

const TRAMOS = 40;

export type Rango = [number, number]; // de 0 a 1 en la escala

export function Leyenda({ lang, indicador, escala, tono, valores, quien, senalado, rango, alCambiar, sinDato }: {
  lang: Idioma;
  indicador: Indicador;
  escala: Escala;
  tono: Tono;
  /** Los que se ven en el mapa. */
  valores: number[];
  /** Cómo se llaman: uno y varios. */
  quien: [string, string];
  /** El valor del lugar señalado, para marcarlo. */
  senalado: number | null;
  rango: Rango;
  alCambiar: (r: Rango) => void;
  sinDato: number;
}) {
  const es = lang === 'es';
  const id = useId();
  const tramos = useMemo(() => {
    const cuenta = new Array<number>(TRAMOS).fill(0);
    valores.forEach((v) => { cuenta[Math.min(TRAMOS - 1, Math.floor(escala.t(v) * TRAMOS))]++; });
    return cuenta;
  }, [valores, escala]);
  const mayor = Math.max(1, ...tramos);
  const [a, b] = rango;
  const entero = a <= 0 && b >= 1;
  const dentro = valores.filter((v) => escala.t(v) >= a - 1e-9 && escala.t(v) <= b + 1e-9).length;
  // con el filtro en un extremo se cuentan también los que pasan de la escala
  const limite = (t: number) => dar(+escala.valor(t).toPrecision(3), indicador.unidad, lang);
  const frase = a <= 0 ? (es ? `hasta ${limite(b)}` : `up to ${limite(b)}`)
    : b >= 1 ? (es ? `desde ${limite(a)}` : `from ${limite(a)}`)
    : (es ? `de ${limite(a)} a ${limite(b)}` : `${limite(a)} to ${limite(b)}`);
  const mando = 'filtro absolute inset-x-0 top-0 h-full w-full';
  const cual = (n: number) => quien[n === 1 ? 0 : 1];
  // Las marcas de los extremos van siempre. Las demás, desde el centro, si caben: se miden ya escritas.
  const marcas = useMemo(() => escala.marcas.map((v) => ({ t: escala.t(v), texto: corta(v, indicador.unidad, lang) })), [escala, indicador, lang]);
  const fila = useRef<HTMLDivElement>(null);
  const [caben, setCaben] = useState<number[]>([]);
  useLayoutEffect(() => {
    const medir = () => {
      const cajas = Array.from(fila.current!.children, (c: Element) => c.getBoundingClientRect());
      const puestas = [0, cajas.length - 1];
      marcas.map((_, k) => k).slice(1, -1).sort((a, b) => Math.abs(marcas[a].t - 0.5) - Math.abs(marcas[b].t - 0.5))
        .forEach((k) => { if (puestas.every((j) => cajas[k].left > cajas[j].right + 5 || cajas[k].right + 5 < cajas[j].left)) puestas.push(k); });
      setCaben(puestas);
    };
    const regla = new ResizeObserver(medir); // cambia el ancho de la fila, o el de un rótulo cuando llega la letra del sitio
    [fila.current!, ...fila.current!.children].forEach((c: Element) => regla.observe(c));
    medir();
    return () => regla.disconnect();
  }, [marcas]);

  return (
    <div>
      <div className="relative">
        <div className="flex h-11 items-end gap-px" aria-hidden="true">
          {tramos.map((n, k) => {
            const t = (k + 0.5) / TRAMOS;
            return (
              <span
                key={k}
                className="flex-1 rounded-t-[2px] transition-[height,opacity] duration-300"
                style={{ height: n ? `${Math.max(5, (Math.sqrt(n) / Math.sqrt(mayor)) * 100)}%` : 0, background: tinta(tono, t), opacity: t >= a && t <= b ? 1 : 0.2 }}
              />
            );
          })}
        </div>
        <div className="relative h-2.5">
          <span aria-hidden="true" className="absolute inset-0 rounded-full" style={{ background: `linear-gradient(90deg in srgb-linear, ${Array.from({ length: 7 }, (_, k) => tinta(tono, k / 6)).join(',')})` }} />
          {!entero && <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-l-full bg-[#05070f]/75" style={{ width: `${a * 100}%` }} />}
          {!entero && <span aria-hidden="true" className="absolute inset-y-0 right-0 rounded-r-full bg-[#05070f]/75" style={{ width: `${(1 - b) * 100}%` }} />}
          {senalado !== null && (
            <span aria-hidden="true" className="absolute -top-1 h-[1.1rem] w-[3px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_2px_#05070f] transition-[left] duration-150" style={{ left: `${escala.t(senalado) * 100}%` }} />
          )}
          <input type="range" className={mando} min={0} max={100} value={Math.round(a * 100)} aria-label={es ? 'Mostrar desde' : 'Show from'} aria-valuetext={limite(a)} onChange={(e) => alCambiar([Math.min(+e.target.value / 100, b - 0.02), b])} />
          <input type="range" className={mando} min={0} max={100} value={Math.round(b * 100)} aria-label={es ? 'Mostrar hasta' : 'Show up to'} aria-valuetext={limite(b)} onChange={(e) => alCambiar([a, Math.max(+e.target.value / 100, a + 0.02)])} />
        </div>
      </div>
      <div ref={fila} className="relative mt-2 h-4 text-[11.5px] tabular-nums text-gray-400" aria-hidden="true">
        {marcas.map(({ t, texto }, k) => (
          <span key={k} className={`absolute top-0 whitespace-nowrap ${caben.includes(k) ? '' : 'invisible'}`} style={{ left: `${t * 100}%`, transform: `translateX(${t < 0.03 ? 0 : t > 0.97 ? -100 : -50}%)` }}>{texto}</span>
        ))}
      </div>
      <p id={id} className="mt-1.5 flex min-h-5 items-center gap-2 text-[12.5px] leading-snug text-gray-400" aria-live="polite">
        {entero ? (
          <span>{sinDato
            ? (es ? `En gris, ${cifra(sinDato, 0, lang)} ${cual(sinDato)} sin dato.` : `In gray, ${cifra(sinDato, 0, lang)} ${cual(sinDato)} without data.`)
            : (es ? 'Mueve los extremos para filtrar.' : 'Drag the ends to filter.')}</span>
        ) : (
          <>
            <span><b className="font-semibold" style={{ color: acento(tono) }}>{cifra(dentro, 0, lang)}</b> {cual(dentro)} {frase}</span>
            <button type="button" onClick={() => alCambiar([0, 1])} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-gray-200 hover:bg-white/10">
              <RotateCcw size={12} aria-hidden="true" />{es ? 'Todos' : 'All'}
            </button>
          </>
        )}
      </p>
    </div>
  );
}
