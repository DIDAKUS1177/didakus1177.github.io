// El índice que se abre desde la barra: qué se puede hacer en el sitio y a dónde ir para eso.
// Cada destino lleva su figura de puntos (Miniatura) y la lista está en queHacer.ts.
import Enlace from './Enlace';
import type { FiguraIndice } from './espacio3d/figurasIndice';
import Miniatura from './Miniatura';
import { GRUPOS } from './queHacer';
import { esAqui, type Idioma, type Lugar } from './rutas';

const traer = (f: FiguraIndice) => () => import('./espacio3d/figurasIndice').then((m) => m.MINIATURAS[f]);
/** Cuánto ocupa cada grupo. Las filas se completan distinto en cada pantalla: en el celular van juntos los que suman cuatro
 *  destinos, y en el computador cada grupo sigue al anterior. */
const ANCHO = [
  'col-span-4 lg:col-span-10',
  'col-span-2 lg:col-span-5',
  'order-1 col-span-1 md:order-none md:col-span-2 lg:col-span-5',
  'order-1 col-span-3 md:order-none md:col-span-2 lg:col-span-6',
  'col-span-2 lg:col-span-4',
];
const COLUMNAS = ['', '', 'grid-cols-2 md:grid-cols-1 lg:grid-cols-2', 'grid-cols-3 md:grid-cols-1 lg:grid-cols-3', 'grid-cols-4 md:grid-cols-2 lg:grid-cols-4'];

const FIGURAS = Object.fromEntries(GRUPOS.flatMap((g) => g.destinos.map((d) => [d.figura, traer(d.figura)]))) as Record<FiguraIndice, ReturnType<typeof traer>>;

export default function Indice({ lugar, lang }: { lugar: Lugar; lang: Idioma }) {
  return (
    <div id="indice" className="indice absolute inset-x-0 top-full max-h-[calc(100svh-4rem)] overflow-y-auto overscroll-contain border-b border-white/10 bg-[#05070f]">
      <div className="mx-auto max-w-7xl px-4 pb-5 pt-4 sm:px-8 lg:pb-4 lg:pt-3">
        <p className="font-display text-[1.75rem] leading-none sm:text-[2.1rem]">{lang === 'es' ? '¿Qué quieres hacer?' : 'What do you want to do?'}</p>
        <div className="mt-4 grid grid-cols-4 gap-x-4 gap-y-4 sm:gap-x-8 lg:grid-cols-10 lg:gap-x-12 lg:gap-y-5">
          {GRUPOS.map((g, i) => (
            <section key={g.hacer.es} aria-label={g.hacer[lang]} className={ANCHO[i]}>
              <p className="border-b border-white/15 pb-1 font-display text-[1.25rem] leading-snug text-brand lg:text-[1.55rem]">{g.hacer[lang]}</p>
              <ul className={`mt-1.5 grid ${COLUMNAS[g.destinos.length]}`}>
                {g.destinos.map((d) => (
                  <li key={d.nombre.es}>
                    <Enlace
                      a={d.a}
                      aria-current={esAqui(d.a, lugar) ? 'page' : undefined}
                      className="group flex h-full flex-col items-center gap-1 rounded-2xl p-1.5 text-center transition-colors hover:bg-white/[0.07] aria-[current=page]:bg-white/[0.07] md:flex-row md:gap-3 md:text-left"
                    >
                      <Miniatura figura={FIGURAS[d.figura]} className="w-[4.25rem] shrink-0 transition-transform duration-300 group-hover:scale-110" />
                      <span className="max-w-full">
                        <span className="block hyphens-auto text-[13px] font-semibold wrap-anywhere leading-tight max-[339px]:text-[11.5px] max-[339px]:tracking-tight sm:text-[15px] lg:text-[16.5px]">{d.nombre[lang]}</span>
                        <span className="mt-1 hidden text-[13.5px] leading-snug text-gray-400 md:block">{d.dice[lang]}</span>
                      </span>
                    </Enlace>
                  </li>
                ))}
              </ul>
              {g.atajos && (
                <ul aria-label={g.atajos.rotulo[lang]} className="mt-2 hidden flex-wrap items-center gap-1.5 md:flex">
                  <li aria-hidden="true" className="mr-1 text-[13.5px] text-gray-400">{g.atajos.rotulo[lang]}</li>
                  {g.atajos.lista.map((x) => (
                    <li key={x.nombre.es}>
                      <Enlace a={x.a} className="block rounded-full border border-white/20 px-3 py-1 text-[13px] font-medium text-gray-200 transition-colors hover:border-white/60 hover:text-white">{x.nombre[lang]}</Enlace>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
