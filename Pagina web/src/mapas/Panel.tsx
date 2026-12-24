// El panel de la derecha: el lugar que se está viendo, su cifra, la lista de los más altos y más
// bajos, y todos los indicadores del lugar.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { cifra } from '../cifra';
import type { Idioma } from '../rutas';
import { enFrase, PAISES, TEMAS, type Indicador, type Tema } from './catalogo';
import { ordenar, type PaisId, type Serie, type Ultimos } from './datos';
import { acento, tinta, type Escala } from './escala';
import { dar, moneda, puesto } from './formato';
import type { Territorio } from './geografia';
import { Linea, type Trazo } from './Linea';
import { mayuscula, Opciones } from './Mandos';

const CUANTOS = 25;

export function Panel({ lang, pais, territorio, indicador, serie, k, valores, escala, ultimos, region, elegido, porRegiones, alIr, alIndicador, alAnio, sinUltimos, children }: {
  lang: Idioma;
  pais: PaisId;
  territorio: Territorio;
  indicador: Indicador;
  serie: Serie;
  k: number;
  valores: Float64Array;
  escala: Escala;
  ultimos: Ultimos | null;
  region: number | null;
  elegido: number | null;
  porRegiones: boolean;
  /** Abre un lugar y dice si cambió algo. */
  alIr: (region: number | null, municipio: number | null) => boolean;
  alIndicador: (id: string) => void;
  alAnio: (k: number) => void;
  /** Lo que se dice si los datos de los demás indicadores no llegaron. */
  sinUltimos: ReactNode;
  /** El buscador, que va arriba de todo. */
  children: ReactNode;
}) {
  const es = lang === 'es';
  const p = PAISES[pais];
  const [, lugaresDe] = p.unidad[lang];
  const [laRegion, lasRegiones] = p.region[lang];
  const tono = TEMAS[indicador.tema].tono;
  const color = acento(tono);
  const { regiones, municipios } = territorio;
  const r = region === null ? null : regiones[region];
  const [vista, setVista] = useState<'lista' | 'perfil'>('lista');
  const [abajo, setAbajo] = useState(false);
  // el año que se señala en la línea; otro indicador puede tener menos años
  const [apuntado, setSobre] = useState<number | null>(null);
  const sobre = apuntado !== null && apuntado < serie.anios.length ? apuntado : null;
  const deRegiones = porRegiones && region === null;

  // al abrir otro lugar desaparece el botón que se tocó: el foco pasa al nombre del lugar
  const titulo = useRef<HTMLHeadingElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const anterior = useRef(`${region} ${elegido}`);
  const desdeAqui = useRef(false);
  const abrir = (r: number | null, m: number | null) => { desdeAqui.current = alIr(r, m); };
  useEffect(() => {
    if (anterior.current === `${region} ${elegido}`) return;
    anterior.current = `${region} ${elegido}`;
    if (document.activeElement === document.body) titulo.current?.focus({ preventScroll: true });
    if (cuerpo.current) cuerpo.current.scrollTop = 0;
    // en el celular la lista queda debajo del nombre: si se tocó desde allá, la página sube hasta él
    if (desdeAqui.current && titulo.current && titulo.current.getBoundingClientRect().top < 64) titulo.current.scrollIntoView();
    desdeAqui.current = false;
  }, [region, elegido]);

  const nombre = elegido !== null ? municipios.nombre[elegido] : r ? r.nombre : p.nombre[lang];
  const valor = elegido !== null ? valores[elegido] : region !== null ? serie.regiones[k][region] : serie.pais[k];
  const hay = valor !== null && Number.isFinite(valor);

  // en qué puesto queda
  const lugares = useMemo(() => ordenar(valores), [valores]);
  const enMedio = valores[lugares[Math.floor(lugares.length / 2)]];
  const regionesEnOrden = useMemo(() => serie.regiones[k].map((v, i) => ({ v, i })).filter((x) => x.v !== null).sort((a, b) => b.v! - a.v!).map((x) => x.i), [serie, k]);
  const deLaRegion = useMemo(() => (r ? ordenar(valores, r.desde, r.hasta) : null), [valores, r]);

  const trazos: Trazo[] = [];
  if (elegido !== null) {
    trazos.push({
      nombre: es ? 'Aquí' : 'Here', color,
      valores: serie.anios.map((_, i) => { const n = serie.num[i][elegido]; const d = serie.den ? serie.den[i][elegido] : 1; return n === null || !d ? null : (n / d) * indicador.factor; }),
    });
  }
  if (region !== null && (elegido === null || !indicador.cuenta)) trazos.push({ nombre: r!.nombre, color: elegido === null ? color : '#b4bdd0', valores: serie.anios.map((_, i) => serie.regiones[i][region]) });
  if (region === null || !indicador.cuenta) trazos.push({ nombre: p.nombre[lang], color: region === null ? color : '#8b93a7', valores: [...serie.pais] });

  // la lista: municipios (del país o de la región abierta) o regiones
  const orden = deRegiones ? regionesEnOrden : deLaRegion ?? lugares;
  const mostrados = abajo ? orden.slice(-CUANTOS).reverse() : orden.slice(0, CUANTOS);
  const deQuien = (i: number) => (deRegiones ? serie.regiones[k][i]! : valores[i]);
  const tope = indicador.cuenta ? deQuien(orden[0] ?? 0) : escala.hi;
  const regionDe = (i: number) => regiones.findIndex((x) => i >= x.desde && i < x.hasta);
  /** "3 de 1122 en Colombia". */
  const puestoEn = (lista: number[], donde: string) => `${puesto(valor!, lista.map((i) => valores[i]), lang)} ${es ? 'en' : 'in'} ${donde}`;

  const mira = sobre ?? k;
  const visto = sobre === null || !trazos.length ? valor : trazos[0].valores[sobre];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b border-white/10">{children}</div>
      <header className="px-5 pt-3">
        {region !== null && (
          <button type="button" onClick={() => abrir(elegido !== null ? region : null, null)} className="-ml-1.5 mb-0.5 inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[13px] text-gray-300 transition-colors hover:bg-white/10 hover:text-white">
            <ArrowLeft size={14} aria-hidden="true" />{elegido !== null ? r!.nombre : p.todo[lang]}
          </button>
        )}
        <h2 ref={titulo} id="lugar" tabIndex={-1} className="text-[1.3rem]! font-semibold! leading-tight! tracking-normal! outline-none!" style={{ fontFamily: 'var(--font-sans)' }}>{nombre}</h2>
        <p className="mt-1 text-[13px] text-gray-400">{indicador.nombre[lang]}, {serie.anios[mira]}{serie.pesos && serie.pesos !== serie.anios[mira] && (es ? `, en ${moneda(indicador.unidad, lang)} de ${serie.pesos}` : `, in ${serie.pesos} ${moneda(indicador.unidad, lang)}`)}</p>
        <div className="mt-0.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5">
          <p className="whitespace-nowrap text-[2rem] font-semibold leading-none tabular-nums text-white">
            {visto !== null && Number.isFinite(visto) ? dar(visto!, indicador.unidad, lang) : <span className="text-xl font-normal text-gray-400">{es ? 'Sin dato' : 'No data'}</span>}
          </p>
          {trazos.length > 1 && (
            <ul className="text-[12.5px] leading-snug tabular-nums text-gray-300">
              {trazos.slice(1).map((t) => (
                <li key={t.nombre} className="flex items-center justify-end gap-1.5">
                  {serie.anios.length > 1 && <span aria-hidden="true" className="h-[3px] w-3 shrink-0 rounded-full" style={{ background: t.color }} />}
                  <span className="text-gray-400">{t.nombre}</span>
                  <span className="shrink-0">{t.valores[mira] === null ? '…' : dar(t.valores[mira]!, indicador.unidad, lang)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {serie.anios.length > 1 && (
          <div className="mt-2.5"><Linea anios={serie.anios} trazos={trazos} k={k} sobre={sobre} alPasar={setSobre} alEscoger={alAnio} proyecta={indicador.proyecta} /></div>
        )}
        {!hay && region !== null && elegido === null && orden.length > 0 && (
          <p className="mt-1.5 text-[13px] leading-snug text-gray-300">{es ? `Los ${lugaresDe} que reportaron reúnen a menos de la mitad de la gente ${p.region.ella ? 'de la' : 'del'} ${laRegion}.` : `The ${lugaresDe} that reported hold less than half of the ${laRegion}'s people.`}</p>
        )}
        {hay && (elegido !== null || region !== null || (!indicador.cuenta && lugares.length > 0)) && (
          // es del año escogido: mientras se señala otro en la línea, no va con la cifra que se ve
          <p className={`mt-1.5 text-[13px] leading-snug text-gray-300 ${mira === k ? '' : 'invisible'}`}>
            {elegido !== null ? (
              `${es ? 'Puesto' : 'Ranks'} ${puestoEn(lugares, enFrase(p, lang))} ${es ? 'y' : 'and'} ${puestoEn(deLaRegion!, r!.nombre)}`
            ) : region !== null ? (
              `${es ? 'Puesto' : 'Ranks'} ${puesto(valor!, regionesEnOrden.map((i) => serie.regiones[k][i]!), lang)} ${es ? `entre ${p.region.ella ? 'las' : 'los'}` : 'among'} ${lasRegiones}`
            ) : enMedio === 0 ? (
              es ? `Al menos la mitad de los ${lugaresDe} está en cero` : `At least half of the ${lugaresDe} are at zero`
            ) : (
              es ? `La mitad de los ${lugaresDe} no llega a ${dar(enMedio, indicador.unidad, lang)}` : `Half of the ${lugaresDe} are below ${dar(enMedio, indicador.unidad, lang)}`
            )}
          </p>
        )}
      </header>

      <div className="mt-2.5 border-t border-white/10 px-5 pt-2.5">
        {elegido === null ? (
          <Opciones
            chico
            titulo={es ? 'Qué ver de este lugar' : 'What to see about this place'}
            valor={vista}
            alCambiar={setVista}
            opciones={[
              { valor: 'lista', nombre: mayuscula(deRegiones ? lasRegiones : lugaresDe) },
              { valor: 'perfil', nombre: es ? 'Todos los datos' : 'All the data' },
            ]}
          />
        ) : <p className="text-[13px] font-medium text-gray-400">{es ? 'Todos sus datos' : 'All its data'}</p>}
      </div>

      <div ref={cuerpo} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-2">
        {elegido === null && vista === 'lista' ? (
          <>
            <div className="flex gap-1 px-2 pb-1 text-[13px]" role="group" aria-label={es ? 'Orden de la lista' : 'List order'}>
              {[false, true].map((v) => (
                <button key={String(v)} type="button" aria-pressed={abajo === v} onClick={() => setAbajo(v)} className={`rounded-md px-2 py-1 transition-colors ${abajo === v ? 'text-white underline decoration-2 underline-offset-[6px]' : 'text-gray-400 hover:text-white'}`} style={{ textDecorationColor: color }}>
                  {v ? (es ? 'Más bajos' : 'Lowest') : (es ? 'Más altos' : 'Highest')}
                </button>
              ))}
            </div>
            {/* en el celular la lista alarga la página: con ocho basta */}
            <ol className="max-lg:[&>li:nth-child(n+9)]:hidden">
              {mostrados.map((i) => {
                const v = deQuien(i);
                return (
                  <li key={i}>
                    <button type="button" onClick={() => (deRegiones ? abrir(i, null) : abrir(regionDe(i), i))} className="group block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.07]">
                      <span className="flex items-baseline gap-2">
                        <span className="w-9 shrink-0 text-right text-[12px] tabular-nums text-gray-500">{cifra(orden.findIndex((j) => deQuien(j) === v) + 1, 0, lang)}</span>
                        <span className="min-w-0 flex-1 truncate text-[14.5px] text-gray-100">
                          {deRegiones ? regiones[i].nombre : municipios.nombre[i]}
                          {!deRegiones && region === null && regiones[regionDe(i)].hasta - regiones[regionDe(i)].desde > 1 && <span className="text-[12.5px] text-gray-400"> {regiones[regionDe(i)].nombre}</span>}
                        </span>
                        <span className="shrink-0 text-[13.5px] tabular-nums text-gray-200">{dar(v, indicador.unidad, lang)}</span>
                      </span>
                      <span aria-hidden="true" className="ml-11 mt-1 block h-[3px] rounded-full bg-white/[0.07]">
                        <span className="block h-full rounded-full" style={{ width: `${Math.max(0.8, Math.min(100, (v / tope) * 100))}%`, background: indicador.cuenta ? color : tinta(tono, Math.max(0.25, escala.t(v))) }} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {!orden.length && <p className="px-2 py-3 text-sm text-gray-400">{es ? 'La fuente no publicó datos de este lugar en ese año.' : 'The source has no data for this place in that year.'}</p>}
          </>
        ) : (
          ultimos || !sinUltimos ? <Perfil lang={lang} pais={pais} ultimos={ultimos} region={region} elegido={elegido} actual={indicador.id} alIndicador={alIndicador} /> : sinUltimos
        )}
      </div>
    </div>
  );
}

/** Todos los indicadores de un lugar, con el puesto que ocupa en cada uno. Al tocar uno, pinta el mapa. */
function Perfil({ lang, pais, ultimos, region, elegido, actual, alIndicador }: { lang: Idioma; pais: PaisId; ultimos: Ultimos | null; region: number | null; elegido: number | null; actual: string; alIndicador: (id: string) => void }) {
  const es = lang === 'es';
  const lista = PAISES[pais].indicadores;
  const temas = (Object.keys(TEMAS) as Tema[]).filter((t) => lista.some((x) => x.tema === t));
  // de cada 100 lugares, cuántos quedan por debajo
  const parte = (id: string) => {
    const u = ultimos?.[id];
    if (!u || region === null) return null;
    const todos = elegido !== null ? u.v : u.regiones;
    const mio = todos[elegido ?? region];
    if (mio === null || mio === undefined) return null;
    const con = todos.filter((v): v is number => v !== null);
    return con.filter((v) => v < mio).length / Math.max(1, con.length - 1);
  };
  if (!ultimos) return <p className="animate-pulse px-2 py-3 text-sm text-gray-400">{es ? 'Cargando los datos…' : 'Loading the data…'}</p>;
  return (
    <>
      {region !== null && <p className="px-2 pb-1 text-[12.5px] leading-snug text-gray-400">{es ? 'La marca dice qué tan alto está frente a los demás: a la izquierda el más bajo, a la derecha el más alto.' : 'The mark shows how high it ranks: the lowest on the left, the highest on the right.'}</p>}
      {temas.map((t) => (
        <section key={t} className="pt-2">
          <h3 className="px-2 text-[12.5px] font-medium text-gray-400">{TEMAS[t][lang]}</h3>
          <ul>
            {lista.filter((x) => x.tema === t && ultimos[x.id]).map((x) => {
              const u = ultimos[x.id];
              const v = elegido !== null ? u.v[elegido] : region !== null ? u.regiones[region] : u.pais;
              const q = parte(x.id);
              const color = acento(TEMAS[t].tono);
              return (
                <li key={x.id}>
                  <button type="button" aria-current={x.id === actual} onClick={() => alIndicador(x.id)} className="group block w-full rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.07] aria-[current=true]:bg-white/[0.09]">
                    <span className="flex items-baseline gap-2">
                      <span className="min-w-0 flex-1 text-[14.5px] leading-snug text-gray-100">{x.nombre[lang]}</span>
                      <span className="shrink-0 text-[14px] font-medium tabular-nums text-white">{v === null || v === undefined ? <span className="font-normal text-gray-500">{es ? 'sin dato' : 'no data'}</span> : dar(v, x.unidad, lang)}</span>
                      <span className="w-8 shrink-0 text-right text-[11.5px] tabular-nums text-gray-500">{u.anio}</span>
                      <ChevronRight size={13} aria-hidden="true" className="shrink-0 self-center text-gray-600 transition-colors group-hover:text-white" />
                    </span>
                    {q !== null && (
                      <span aria-hidden="true" className="relative mr-[3.9rem] mt-1.5 block h-[3px] rounded-full bg-white/10">
                        <span className="absolute -top-[3px] h-[9px] w-[9px] -translate-x-1/2 rounded-full ring-2 ring-[#0b1020]" style={{ left: `${2 + q * 96}%`, background: color }} />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
