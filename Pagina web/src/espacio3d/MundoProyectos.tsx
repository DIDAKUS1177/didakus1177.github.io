// «Dónde he trabajado»: un globo 3D con los tres países y, al lado, los proyectos
// del país elegido. Sin WebGL se muestra el mapa plano que se le pase.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { irA, planetaDeProyecto, type Pais } from './destinos';
import { distancia, enFila } from './fila';
import type { Mundo, Region } from './mundo';

export type ProyectoMundo = { id: string; titulo: string; ciudad: string; pais: Pais };

const PAISES: Pais[] = ['México', 'Colombia', 'España'];
const EN: Record<Pais, string> = { 'España': 'Spain', 'México': 'Mexico', 'Colombia': 'Colombia' };
const pausado = () => document.documentElement.dataset.movimiento === 'off';

export default function MundoProyectos({ lang, proyectos, bandera, respaldo }: {
  lang: 'es' | 'en';
  proyectos: ProyectoMundo[];
  bandera: (pais: string, clase?: string) => ReactNode;
  respaldo: ReactNode;
}) {
  const contenedor = useRef<HTMLDivElement>(null);
  const etiquetas = useRef<Record<string, HTMLButtonElement | null>>({});
  const lineas = useRef<Record<string, SVGLineElement | null>>({});
  const mundo = useRef<Mundo | null>(null);
  const [region, setRegion] = useState<Region>('todos');
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin3d'>('cargando');

  // aunque sea el mismo país: si giraron el globo, vuelve a mostrarlo
  const elegir = (r: Region) => { mundo.current?.ver(r); setRegion(r); };

  const ciudades = [...new Map(proyectos.map((p) => [p.ciudad, { nombre: p.ciudad, pais: p.pais }])).values()];

  useEffect(() => {
    let vivo = true;
    import('./mundo')
      .then(({ crearMundo }) => enFila(() => (contenedor.current ? distancia(contenedor.current) : 0), async () => {
        if (!vivo || !contenedor.current) return;
        mundo.current = crearMundo({
          contenedor: contenedor.current,
          etiqueta: (c) => etiquetas.current[c] ?? null,
          linea: (c) => lineas.current[c] ?? null,
          ciudades,
          pausado,
          alElegir: elegir,
        });
        if (!mundo.current) { setEstado('sin3d'); return; }
        if (await mundo.current.lista && vivo) setEstado('listo');
      }))
      .catch(() => {
        if (!vivo) return;
        setEstado('sin3d');
        mundo.current?.destruir();
        mundo.current = null;
      });
    return () => {
      vivo = false;
      mundo.current?.destruir();
      mundo.current = null;
    };
    // las ciudades salen de una lista fija: basta con montarlo una vez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { mundo.current?.ver(region); }, [region, estado]);

  const es = lang === 'es';
  const nombre = (p: Pais) => (es ? p : EN[p]);
  const cuantos = (n: number) => `${n} ${es ? (n === 1 ? 'proyecto' : 'proyectos') : (n === 1 ? 'project' : 'projects')}`;
  const delPais = region === 'todos' ? [] : proyectos.filter((p) => p.pais === region);

  const chip = (activo: boolean) =>
    `inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-bold uppercase tracking-widest transition-colors ${
      activo ? 'bg-white text-slate-900 border-white' : 'bg-slate-900/85 text-slate-200 border-white/15 hover:bg-slate-800'
    }`;

  return (
    <div id="mundo" tabIndex={-1} className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 text-white outline-none">
      {/* la sombra mantiene legible el título cuando la nave pasa por detrás */}
      <div className="text-center mb-5 [text-shadow:0_1px_10px_#05070f,0_0_4px_#05070f]">
        <h2 className="font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.05] tracking-[-0.015em]">{es ? 'Dónde he trabajado' : 'Where I have worked'}</h2>
        <p className="mt-1 text-sm text-slate-300">
          {es ? 'Toca un país y la nave te lleva, o gira el globo.' : 'Tap a country and the ship takes you there, or spin the globe.'}
        </p>
      </div>

      {estado === 'sin3d' ? (
        <div className="text-white">{respaldo}</div>
      ) : (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => elegir('todos')} className={chip(region === 'todos')}>
              {es ? 'Ver todo' : 'View all'}
            </button>
            {PAISES.map((p) => (
              <button key={p} type="button" onClick={() => elegir(p)} className={chip(region === p)}>
                {bandera(p, 'w-5')}
                {nombre(p)}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-4 items-center">
            <div data-sin-disparo className="relative h-[390px] sm:h-[520px] lg:h-[580px] overflow-hidden select-none print:hidden">
              {/* al acercarse a un país, los bordes se desvanecen en vez de cortarse */}
              <div ref={contenedor} className="absolute inset-0 [mask-image:radial-gradient(ellipse_closest-side,#000_80%,transparent_100%)]" />
              <svg aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none">
                {[...PAISES, ...ciudades.map((c) => c.nombre)].map((c) => (
                  <line key={c} ref={(el) => { lineas.current[c] = el; }} stroke="rgba(226,240,255,0.65)" strokeWidth="1" style={{ opacity: 0 }} />
                ))}
              </svg>
              <div className="absolute inset-0 pointer-events-none">
                {PAISES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    ref={(el) => { etiquetas.current[p] = el; }}
                    onClick={() => elegir(p)}
                    style={{ opacity: 0, visibility: 'hidden' }}
                    className="pointer-events-auto absolute left-0 top-0 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-xl border border-white/20 bg-slate-950/75 px-2 py-1 sm:px-2.5 sm:py-1.5 text-left shadow-lg backdrop-blur-sm hover:border-white/60"
                  >
                    {bandera(p, 'w-5 sm:w-6')}
                    <span className="leading-tight">
                      <span className="block font-display text-sm sm:text-lg">{nombre(p)}</span>
                      {/* en celular el conteo ya se ve en la lista de abajo */}
                      <span className="hidden sm:block text-xs font-bold uppercase tracking-wider text-sky-300">
                        {cuantos(proyectos.filter((x) => x.pais === p).length)}
                      </span>
                    </span>
                  </button>
                ))}
                {ciudades.map((c) => (
                  <button
                    key={c.nombre}
                    type="button"
                    tabIndex={-1}
                    ref={(el) => { etiquetas.current[c.nombre] = el; }}
                    style={{ opacity: 0, visibility: 'hidden' }}
                    className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/75 px-3 py-1 font-display text-sm sm:text-base shadow-lg backdrop-blur-sm"
                  >
                    {c.nombre}
                  </button>
                ))}
              </div>
              {estado === 'cargando' && (
                <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-300/80 pointer-events-none">
                  {es ? 'Cargando el mundo…' : 'Loading the globe…'}
                </p>
              )}
            </div>

            {/* Proyectos del país elegido */}
            <div aria-live="polite" className="space-y-2">
              {region === 'todos'
                ? PAISES.map((p) => {
                    const suyos = proyectos.filter((x) => x.pais === p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => elegir(p)}
                        className="w-full flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left hover:bg-white/10 transition-colors"
                      >
                        {bandera(p, 'w-9 shrink-0')}
                        <span className="min-w-0">
                          <span className="block font-display text-xl leading-tight">{nombre(p)}</span>
                          <span className="block text-xs text-slate-400">
                            {cuantos(suyos.length)} · {[...new Set(suyos.map((x) => x.ciudad))].join(', ')}
                          </span>
                        </span>
                      </button>
                    );
                  })
                : delPais.map((p) => {
                    const planeta = planetaDeProyecto(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => irA(`proyecto-${p.id}`, planeta?.color ?? '#60a5fa')}
                        className="w-full flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-left hover:bg-white/10 transition-colors"
                      >
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: planeta?.color, boxShadow: `0 0 8px 1px ${planeta?.color}` }} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold leading-snug">{p.titulo}</span>
                          <span className="block text-xs text-slate-400">{p.ciudad}</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-400">↓</span>
                      </button>
                    );
                  })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
