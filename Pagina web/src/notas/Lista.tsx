// La lista de notas. Al pasar por una, las partículas de al lado forman su figura; en
// celular manda la que queda más cerca del centro de la pantalla.
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import Enlace from '../Enlace';
import type { Idioma } from '../rutas';
import { NOTAS, TEMAS, type Nota, type Tema } from './indice';

/** El tema que viene en la dirección (/notas?tema=economia). */
const temaPedido = (): Tema | 'todas' => {
  if (typeof window === 'undefined') return 'todas';
  const t = new URLSearchParams(window.location.search).get('tema') ?? '';
  return Object.hasOwn(TEMAS, t) ? (t as Tema) : 'todas';
};

export default function Lista({ lang, alMirar }: { lang: Idioma; alMirar: (n: Nota) => void }) {
  const es = lang === 'es';
  const [tema, setTema] = useState(temaPedido);
  const [mira, setMira] = useState(NOTAS[0].id);
  const lista = useRef<HTMLUListElement>(null);
  const hay = NOTAS.filter((n) => tema === 'todas' || n.tema === tema);

  const escoger = (nuevo: Tema | 'todas') => {
    setTema(nuevo);
    const url = new URL(window.location.href);
    if (nuevo === 'todas') url.searchParams.delete('tema'); else url.searchParams.set('tema', nuevo);
    window.history.replaceState(window.history.state, '', url);
  };
  useEffect(() => {
    const alVolver = () => setTema(temaPedido());
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  const mirar = (n: Nota) => { setMira(n.id); alMirar(n); };
  const mirarRef = useRef(mirar);
  mirarRef.current = mirar;

  useEffect(() => {
    if (!hay.some((n) => n.id === mira)) mirar(hay[0]);
    // sin ratón, la nota que va pasando por la mitad de la pantalla es la que se mira
    if (window.matchMedia('(hover: hover)').matches) return;
    const ojo = new IntersectionObserver((datos) => {
      const d = datos.find((x) => x.isIntersecting);
      const n = d && NOTAS.find((x) => x.id === (d.target as HTMLElement).dataset.nota);
      if (n) mirarRef.current(n);
    }, { rootMargin: '-54% 0px -40% 0px' });
    lista.current?.querySelectorAll('[data-nota]').forEach((el) => ojo.observe(el));
    return () => ojo.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tema]);

  return (
    <>
      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label={es ? 'Filtrar por tema' : 'Filter by topic'}>
        {(['todas', ...Object.keys(TEMAS)] as (Tema | 'todas')[]).map((k) => (
          <button
            key={k} type="button" aria-pressed={k === tema} onClick={() => escoger(k)}
            className="rounded-full border border-white/30 px-4 py-1.5 text-sm font-medium transition-colors hover:border-white/70 aria-pressed:border-transparent aria-pressed:bg-white aria-pressed:text-gray-900"
          >
            {k === 'todas' ? (es ? 'Todas' : 'All') : TEMAS[k][lang]}
          </button>
        ))}
      </div>
      <ul ref={lista} className="mt-9 border-t border-white/20">
        {hay.map((n) => (
          <li key={n.id} data-nota={n.id} className="border-b border-white/15">
            <Enlace
              a={{ pagina: 'notas', nota: n.id }}
              onPointerEnter={() => mirar(n)}
              onFocus={() => mirar(n)}
              className={`group block py-7 transition-opacity duration-300 ${n.id === mira ? '' : 'lg:opacity-60 lg:hover:opacity-100'}`}
            >
              <span className="flex items-baseline justify-between gap-4 text-sm">
                <span className="font-medium text-brand">{TEMAS[n.tema][lang]}</span>
                <span className="whitespace-nowrap text-gray-400">{n.minutos} min</span>
              </span>
              <span className="mt-1.5 flex items-start justify-between gap-6">
                <span className="font-display text-[1.95rem] leading-[1.08] tracking-[-0.01em] transition-colors group-hover:text-brand sm:text-[2.25rem]">{n[lang].titulo}</span>
                <ArrowUpRight size={24} strokeWidth={1.6} aria-hidden="true" className="mt-2 shrink-0 text-gray-500 transition-all duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-brand" />
              </span>
              <span className="mt-2.5 block max-w-xl text-[15.5px] leading-relaxed text-gray-300">{n[lang].resumen}</span>
            </Enlace>
          </li>
        ))}
      </ul>
    </>
  );
}
