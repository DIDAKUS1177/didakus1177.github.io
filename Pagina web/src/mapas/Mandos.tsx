// Los controles de arriba: país, indicador, región y buscador.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cifra } from '../cifra';
import Miniatura from '../Miniatura';
import type { Idioma } from '../rutas';
import { buscar, indiceDe, type Hallazgo } from './buscar';
import { PAISES, TEMAS, type Indicador, type Tema } from './catalogo';
import type { PaisId } from './datos';
import { acento } from './escala';
import type { Territorio } from './geografia';
import { silueta } from './siluetas';

export const mayuscula = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Dos o tres opciones una al lado de la otra. */
export function Opciones<T extends string>({ titulo, opciones, valor, alCambiar, chico = false, className = '' }: {
  titulo: string;
  opciones: { valor: T; nombre: string }[];
  valor: T;
  alCambiar: (v: T) => void;
  chico?: boolean;
  className?: string;
}) {
  return (
    <div role="group" aria-label={titulo} className={`flex rounded-xl border border-white/12 bg-white/[0.04] p-1 ${chico ? 'text-[13px]' : 'text-[15px]'} ${className}`}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          onClick={() => { if (o.valor !== valor) alCambiar(o.valor); }}
          className={`flex-1 whitespace-nowrap rounded-lg font-medium transition-colors ${chico ? 'min-h-8 px-2.5' : 'min-h-9 px-3.5'} ${o.valor === valor ? 'bg-white text-gray-900' : 'text-gray-300 hover:text-white'}`}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );
}

/** Un botón que dice qué está escogido y abre debajo todo lo que se puede escoger. */
function Desplegable({ rotulo, valor, color, className, children }: {
  rotulo: string;
  valor: string;
  /** La raya del tema, si la lleva. */
  color?: string;
  /** Para la hoja que se abre. */
  className: string;
  /** Lo escogido lleva aria-current: ahí empieza el foco. */
  children: (cerrar: () => void) => ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!abierto) return;
    const fuera = (ev: PointerEvent) => { if (!caja.current?.contains(ev.target as Node)) setAbierto(false); };
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { setAbierto(false); boton.current?.focus(); } };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', tecla);
    caja.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', tecla); };
  }, [abierto]);

  return (
    <div ref={caja} className="relative min-w-0" onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setAbierto(false); }}>
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        onClick={() => setAbierto((a) => !a)}
        className="glass group flex h-full w-full min-w-0 items-center gap-3 rounded-xl py-2 pl-3.5 pr-3 text-left transition-colors hover:border-white/30"
      >
        {color && <span aria-hidden="true" className="h-9 w-1 shrink-0 rounded-full" style={{ background: color }} />}
        <span className="min-w-0 flex-1">
          <span className="block text-xs text-gray-400">{rotulo}</span>
          <span className="block truncate text-[17px] font-semibold leading-tight text-white">{valor}</span>
        </span>
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-gray-400 transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>
      {abierto && (
        <div id={id} className={`absolute left-0 top-[calc(100%+0.5rem)] z-40 max-h-[min(34rem,70svh)] overflow-y-auto overscroll-contain rounded-2xl border border-white/15 bg-[#0a0e1c]/98 p-3 shadow-2xl ${className}`}>
          {children(() => { setAbierto(false); boton.current?.focus(); })}
        </div>
      )}
    </div>
  );
}

/** El país del mapa: cada uno se escoge por su silueta, en puntos y con sus montañas. */
export function MenuPais({ lang, pais, alCambiar }: { lang: Idioma; pais: PaisId; alCambiar: (p: PaisId) => void }) {
  return (
    <Desplegable rotulo={lang === 'es' ? 'País' : 'Country'} valor={PAISES[pais].nombre[lang]} className="w-[min(47rem,calc(100vw-2rem))] max-lg:left-auto max-lg:right-0">
      {(cerrar) => (
        <ul className="grid gap-1.5 sm:grid-cols-5">
          {(Object.keys(PAISES) as PaisId[]).map((x) => (
            <li key={x}>
              <button
                type="button"
                aria-current={x === pais}
                onClick={() => { if (x !== pais) alCambiar(x); cerrar(); }}
                className="group flex h-full w-full items-center gap-4 rounded-xl border border-transparent px-3 py-1.5 text-left transition-colors hover:bg-white/[0.07] aria-[current=true]:border-white/20 aria-[current=true]:bg-white/[0.08] sm:flex-col sm:gap-1 sm:px-1.5 sm:pb-3 sm:pt-1.5 sm:text-center"
              >
                <Miniatura figura={silueta(x)} ladeo={0.98} mece={[0, 0.3]} className="w-16 shrink-0 transition-transform duration-300 group-hover:scale-110 sm:w-full" />
                <span>
                  <span className="block text-[15px] font-semibold leading-tight text-white">{PAISES[x].nombre[lang]}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-gray-400">{cifra(PAISES[x].cuantos, 0, lang)} {PAISES[x].unidad[lang][1]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Desplegable>
  );
}

/** El indicador del mapa. Al tocarlo se abre la lista completa, por temas. */
export function MenuIndicador({ lang, pais, indicador, alCambiar }: { lang: Idioma; pais: PaisId; indicador: Indicador; alCambiar: (id: string) => void }) {
  const lista = PAISES[pais].indicadores;
  const temas = (Object.keys(TEMAS) as Tema[]).filter((t) => lista.some((x) => x.tema === t));
  return (
    <Desplegable rotulo={lang === 'es' ? 'Indicador' : 'Indicator'} valor={indicador.nombre[lang]} color={acento(TEMAS[indicador.tema].tono)} className="w-[min(40rem,calc(100vw-2.5rem))] sm:columns-2 sm:gap-3">
      {(cerrar) => temas.map((t) => (
        <section key={t} className="mb-3 break-inside-avoid">
          <h3 className="flex items-center gap-2 px-3 pb-1 pt-1.5 text-[13px] font-medium text-gray-400">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ background: acento(TEMAS[t].tono) }} />
            {TEMAS[t][lang]}
          </h3>
          <ul>
            {lista.filter((x) => x.tema === t).map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  aria-current={x.id === indicador.id}
                  onClick={() => { alCambiar(x.id); cerrar(); }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[15px] text-gray-200 transition-colors hover:bg-white/10 aria-[current=true]:bg-white/10 aria-[current=true]:text-white"
                >
                  <span className="flex-1">{x.nombre[lang]}</span>
                  {x.id === indicador.id && <Check size={16} aria-hidden="true" className="shrink-0 text-white" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Desplegable>
  );
}

/** La lista de departamentos, estados o provincias: el selector del sistema, que en el celular ya es cómodo. */
export function MenuRegion({ lang, pais, territorio, region, alCambiar }: { lang: Idioma; pais: PaisId; territorio: Territorio | null; region: number | null; alCambiar: (r: number | null) => void }) {
  const p = PAISES[pais];
  // las provincias de España van dentro de su comunidad, menos la que es una sola provincia
  const grupos = useMemo(() => {
    const salida = new Map<string, { nombre: string; suyas: { codigo: string; nombre: string; i: number }[] }>();
    territorio?.regiones.forEach(({ codigo, nombre, grupo }, i) => {
      const clave = grupo ?? codigo;
      if (!salida.has(clave)) salida.set(clave, { nombre: grupo ?? nombre, suyas: [] });
      salida.get(clave)!.suyas.push({ codigo, nombre, i });
    });
    const abc = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');
    salida.forEach((g) => { g.suyas.sort(abc); if (g.suyas.length === 1) g.nombre = g.suyas[0].nombre; });
    return [...salida.values()].sort(abc);
  }, [territorio]);
  return (
    <label className="glass relative flex min-w-0 items-center rounded-xl transition-colors hover:border-white/30">
      <span className="pointer-events-none absolute left-3.5 top-2 text-xs text-gray-400">{mayuscula(p.region[lang][0])}</span>
      <select
        value={region ?? ''}
        onChange={(e) => alCambiar(e.target.value === '' ? null : +e.target.value)}
        className="w-full min-w-0 cursor-pointer appearance-none truncate rounded-xl bg-transparent pb-2 pl-3.5 pr-9 pt-[1.45rem] text-[15px] font-medium leading-tight text-white [&_optgroup]:bg-[#0a0e1c] [&_option]:bg-[#0a0e1c]"
      >
        <option value="">{p.todo[lang]}</option>
        {grupos.map((g) => {
          const suyas = g.suyas.map((r) => <option key={r.codigo} value={r.i}>{r.nombre}</option>);
          return suyas.length > 1 ? <optgroup key={g.nombre} label={g.nombre}>{suyas}</optgroup> : suyas;
        })}
      </select>
      <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3 text-gray-400" />
    </label>
  );
}

/** Busca un municipio (o condado) o una región por su nombre en cualquiera de los dos idiomas, por su ciudad o por
 *  el nombre que tuvo, con o sin tildes. */
export function Buscador({ lang, pais, territorio, tierra, gente, alElegir }: {
  lang: Idioma;
  pais: PaisId;
  /** Con los nombres en el idioma de la página. */
  territorio: Territorio | null;
  /** El mismo, con todos sus nombres. */
  tierra: Territorio | null;
  /** Cuántos viven en cada municipio, para poner primero los más poblados. */
  gente: (number | null)[] | null;
  alElegir: (region: number, municipio: number | null) => void;
}) {
  const es = lang === 'es';
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [activo, setActivo] = useState(0);
  const [con, setCon] = useState(false);
  const indice = useMemo(
    () => (territorio && tierra ? indiceDe(territorio, tierra, pais, lang, gente ? (i) => gente[i] ?? 0 : () => 0) : []),
    [territorio, tierra, pais, lang, gente],
  );
  const resultados = useMemo(() => buscar(indice, texto), [indice, texto]);

  const abierto = con && !!texto.trim();
  const escoger = (x: Hallazgo) => { setTexto(''); setCon(false); campo.current?.blur(); alElegir(x.region, x.municipio); };
  const [uno] = PAISES[pais].unidad[lang];
  const nombre = es ? `Buscar un ${uno}` : `Search for a ${uno}`;
  return (
    <div className="relative min-w-0">
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-gray-400" />
      <input
        ref={campo}
        type="text"
        role="combobox"
        aria-label={nombre}
        aria-expanded={abierto}
        aria-controls={`${id}-lista`}
        aria-activedescendant={abierto && resultados[activo] ? `${id}-${activo}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={nombre}
        value={texto}
        disabled={!territorio}
        onChange={(e) => { setTexto(e.target.value); setActivo(0); setCon(true); }}
        onFocus={() => setCon(true)}
        onBlur={() => setCon(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') { setTexto(''); return; }
          if (!resultados.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setActivo((a) => (a + 1) % resultados.length); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => (a + resultados.length - 1) % resultados.length); }
          if (e.key === 'Enter') { e.preventDefault(); escoger(resultados[activo]); }
        }}
        className="h-13 w-full min-w-0 bg-transparent pl-11 pr-11 text-[15px] text-white outline-offset-[-3px]! placeholder:text-gray-400"
      />
      {texto && (
        <button type="button" aria-label={es ? 'Borrar' : 'Clear'} onMouseDown={(e) => e.preventDefault()} onClick={() => { setTexto(''); campo.current?.focus(); }} className="absolute right-2.5 top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-gray-400 hover:text-white">
          <X size={16} aria-hidden="true" />
        </button>
      )}
      {abierto && (
        <ul id={`${id}-lista`} role="listbox" aria-label={nombre} className="absolute inset-x-2 top-[calc(100%+0.25rem)] z-40 overflow-hidden rounded-xl border border-white/15 bg-[#0a0e1c] py-1.5 shadow-2xl">
          {resultados.map((x, k) => (
            <li
              key={x.clave}
              id={`${id}-${k}`}
              role="option"
              aria-selected={k === activo}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActivo(k)}
              onClick={() => escoger(x)}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-4 py-2 ${k === activo ? 'bg-white/10' : ''}`}
            >
              <span className="min-w-0 truncate text-[15px] text-white">{x.nombre}{x.otro && <span className="text-gray-400"> ({x.otro})</span>}</span>
              <span className="max-w-[45%] shrink-0 truncate text-[13px] text-gray-400">{x.detalle}</span>
            </li>
          ))}
          {!resultados.length && <li className="px-4 py-2 text-sm text-gray-400">{es ? `Ningún ${uno} se llama así.` : `No ${uno} matches.`}</li>}
        </ul>
      )}
    </div>
  );
}
