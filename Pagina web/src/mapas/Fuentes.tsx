// De dónde sale cada dato, qué años tiene y con qué cuidado hay que leerlo. También se descarga.
import { Download } from 'lucide-react';
import { cifra } from '../cifra';
import type { Idioma } from '../rutas';
import { CATALOGO, METODO, PAISES, TEMAS, type Indicador } from './catalogo';
import { valoresDe, type PaisId, type Serie, type Ultimos } from './datos';
import { acento } from './escala';
import type { Territorio } from './geografia';

/** En qué viene la cifra, para la tabla que se descarga. */
function medida(x: Indicador, pesos: number | undefined, lang: Idioma): string {
  const es = lang === 'es';
  const persona = x.id === 'ingreso' ? (es ? 'al mes por persona' : 'per person per month') : es ? 'por habitante' : 'per person';
  return {
    personas: es ? 'personas' : 'people',
    pct: '%',
    cada100: es ? 'conexiones por cada 100 habitantes' : 'connections per 100 residents',
    km2: es ? 'habitantes por km²' : 'people per km²',
    anios: es ? 'años' : 'years',
    mxn: es ? `pesos mexicanos de ${pesos} ${persona}` : `${pesos} Mexican pesos ${persona}`,
    cop: es ? `pesos colombianos de ${pesos} ${persona}` : `${pesos} Colombian pesos ${persona}`,
    usd: es ? `dólares ${persona}` : `US dollars ${persona}`,
  }[x.unidad];
}

/** La tabla del indicador que está en el mapa: una fila por municipio y una columna por año, con su unidad y su fuente. */
function descargar(pais: PaisId, territorio: Territorio, indicador: Indicador, serie: Serie, lang: Idioma) {
  const { municipios, regiones } = territorio;
  const region = municipios.codigo.map((_, i) => regiones.find((r) => i >= r.desde && i < r.hasta)!.nombre);
  const anios = serie.anios.map((_, k) => valoresDe(serie, k, indicador.factor));
  const celda = (s: string) => (/[",]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s);
  const es = lang === 'es';
  const unidad = celda(medida(indicador, serie.pesos, lang));
  // los nombres de los municipios de Colombia salen de datos.gov.co, que pide compartir igual
  const fuente = celda(`${es ? 'Elaboración propia con datos de' : 'Compiled from'} ${indicador.fuente[lang]}. ${indicador.url}${pais === 'co' ? ` (${PAISES.co.licencia.nombre})` : ''}`);
  const filas = [
    [es ? 'codigo' : 'code', es ? 'municipio' : 'municipality', PAISES[pais].region[lang], ...serie.anios, es ? 'unidad' : 'unit', es ? 'fuente' : 'source'].join(','),
    ...municipios.codigo.map((c, i) => [c, celda(municipios.nombre[i]), celda(region[i]), ...anios.map((v) => (Number.isFinite(v[i]) ? +v[i].toPrecision(7) : '')), unidad, fuente].join(',')),
  ];
  // la marca del principio es para que Excel lea bien las tildes
  const url = URL.createObjectURL(new Blob([`\ufeff${filas.join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: `${pais}-${indicador.id}.csv` }).click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Fuentes({ lang, pais, territorio, indicador, serie, ultimos }: {
  lang: Idioma;
  pais: PaisId;
  territorio: Territorio | null;
  /** El que está en el mapa. */
  indicador: Indicador;
  /** Mientras llegan los datos se ve la lista, sin los años. */
  serie: Serie | null;
  ultimos: Ultimos | null;
}) {
  const es = lang === 'es';
  const p = PAISES[pais];
  return (
    <section aria-labelledby="fuentes" className="mx-auto max-w-6xl px-5 pt-20">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h2 id="fuentes" className="text-[clamp(2rem,4vw,3rem)]!">{es ? 'De dónde sale cada dato' : 'Where each figure comes from'}</h2>
        <button type="button" disabled={!territorio || !serie} onClick={() => { if (territorio && serie) descargar(pais, territorio, indicador, serie, lang); }} className="glass inline-flex min-h-11 items-center gap-2.5 rounded-xl px-4 py-2 text-left text-[15px] font-medium leading-snug text-white transition-colors hover:border-white/30">
          <Download size={17} aria-hidden="true" />{es ? 'Descargar en CSV: ' : 'Download as CSV: '}{indicador.nombre[lang]}
        </button>
      </div>
      <ul className="mt-6 border-t border-white/15">
        {CATALOGO[pais].map((x) => {
          const u = ultimos?.[x.id];
          const total = u?.v.length ?? 0;
          const con = u?.v.filter((v) => v !== null).length ?? 0;
          return (
            <li key={x.id} className="grid gap-x-8 gap-y-1.5 border-b border-white/10 py-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              <div>
                <h3 className="flex items-start gap-2.5 text-base font-semibold leading-snug text-white">
                  <span aria-hidden="true" className="mt-[0.45rem] size-2 shrink-0 rounded-full" style={{ background: acento(TEMAS[x.tema].tono) }} />{x.nombre[lang]}
                </h3>
                {u && (
                  <p className="mt-1 pl-[1.125rem] text-sm tabular-nums text-gray-400">
                    {u.desde === u.hasta ? u.anio : `${u.desde} ${es ? 'a' : 'to'} ${u.hasta}`}
                    {con < total && <span className="block">{es ? `${cifra(con, 0, lang)} de ${cifra(total, 0, lang)} municipios en ${u.anio}` : `${cifra(con, 0, lang)} of ${cifra(total, 0, lang)} municipalities in ${u.anio}`}</span>}
                    {u.fuera && <span className="block">{es ? `${cifra(u.fuera, 0, lang)} cifras apartadas` : `${cifra(u.fuera, 0, lang)} figures set aside`}</span>}
                  </p>
                )}
              </div>
              <div className="max-w-[44rem] text-[15px] leading-relaxed text-gray-300">
                <p>{x.que[lang]}{x.nota && ` ${x.nota[lang]}`}</p>
                <p className="mt-1"><a href={x.url} target="_blank" rel="noreferrer" className="text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">{x.fuente[lang]}</a></p>
              </div>
            </li>
          );
        })}
      </ul>
      <h3 className="mt-10 text-xl font-semibold text-white">{es ? 'Cómo está hecho el mapa' : 'How the map is made'}</h3>
      <div className="mt-3 grid gap-x-10 gap-y-3 text-[15px] leading-relaxed text-gray-300 md:grid-cols-2">
        {METODO[pais].map((t) => <p key={t.es}>{t[lang]}</p>)}
      </div>
      <p className="mt-6 text-sm leading-relaxed text-gray-400">
        {es ? 'Límites: ' : 'Boundaries: '}
        <a href={p.limites.url} target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-white">{p.limites[lang]}</a>.{' '}
        {es ? 'Relieve: ' : 'Terrain: '}
        <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-white">Terrain Tiles</a>
        {es ? ', con datos de elevación ' : ', with elevation data from '}
        {pais === 'mx' && (es ? 'del INEGI (Relieve continental, 2016), ' : 'INEGI (Continental relief, 2016), ')}
        {es ? 'del U.S. Geological Survey (SRTM y GMTED2010) y de la NOAA (ETOPO1).' : 'the U.S. Geological Survey (SRTM and GMTED2010) and NOAA (ETOPO1).'}{' '}
        {p.licencia[lang]} <a href={p.licencia.url} target="_blank" rel="noreferrer" className="whitespace-nowrap underline underline-offset-4 hover:text-white">{p.licencia.nombre}</a>.
      </p>
    </section>
  );
}
