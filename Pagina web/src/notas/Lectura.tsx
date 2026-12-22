// Una nota abierta: título, índice, texto con sus figuras, fuentes y la que sigue.
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import Enlace from '../Enlace';
import Referencia from '../Referencia';
import type { Idioma } from '../rutas';
import { NOTAS, TEMAS, type Articulo, type Nota } from './indice';
import { BloqueVista, Pagina, partir } from './texto';

/** El índice de la izquierda, con la parte que se está leyendo encendida. */
function Indice({ partes, lang }: { partes: { id: string; x: string }[]; lang: Idioma }) {
  const [va, setVa] = useState('');
  useEffect(() => {
    let raf = 0;
    const mirar = () => {
      raf = 0;
      // la última que ya pasó por el primer tercio de la pantalla
      const tope = window.innerHeight * 0.32;
      setVa(partes.filter((p) => (document.getElementById(p.id)?.getBoundingClientRect().top ?? Infinity) < tope).pop()?.id ?? '');
    };
    const correr = () => { raf ||= requestAnimationFrame(mirar); };
    window.addEventListener('scroll', correr, { passive: true });
    mirar();
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', correr); };
  }, [partes]);
  return (
    <nav aria-label={lang === 'es' ? 'En esta nota' : 'In this note'} className="sticky top-28 hidden w-52 shrink-0 self-start text-[14px] leading-snug xl:block print:hidden">
      <p className="mb-3 text-gray-400">{lang === 'es' ? 'En esta nota' : 'In this note'}</p>
      <ol className="space-y-2.5 border-l border-white/15">
        {partes.map((p) => (
          <li key={p.id}>
            <a href={`#${p.id}`} aria-current={va === p.id ? 'true' : undefined} className="-ml-px block border-l-2 border-transparent pl-4 text-gray-400 transition-colors hover:text-white aria-[current]:border-brand aria-[current]:text-white">{p.x}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default function Lectura({ nota, articulo, lang }: { nota: Nota; articulo: Articulo; lang: Idioma; key?: string }) {
  const es = lang === 'es';
  const bloques = useMemo(() => partir(articulo[lang]), [articulo, lang]);
  const figuras = useMemo(() => bloques.flatMap((b) => (b.t === 'figura' && b.x !== 'foto' ? [b.x] : [])), [bloques]);
  const partes = useMemo(() => bloques.flatMap((b) => (b.t === 'h2' ? [{ id: b.id, x: b.x }] : [])), [bloques]);
  const contexto = useMemo(() => ({ lang, figuras, fuentes: articulo.fuentes }), [lang, figuras, articulo]);
  const sigue = NOTAS[(NOTAS.indexOf(nota) + 1) % NOTAS.length];
  const dibujar = (id: string) => {
    const Dibujo = articulo.figuras[id];
    return <Dibujo lang={lang} />;
  };

  return (
    <Pagina.Provider value={contexto}>
      <article>
        <header className="flex flex-col justify-center lg:min-h-[34rem] lg:w-[54%]">
          <Enlace a={{ pagina: 'notas' }} className="mb-7 inline-flex items-center gap-2 self-start text-sm font-medium text-gray-300 transition-colors hover:text-brand">
            <ArrowLeft size={16} /> {es ? 'Todas las notas' : 'All notes'}
          </Enlace>
          <p className="mb-3 text-[15px] font-medium text-brand">{TEMAS[nota.tema][lang]} <span className="font-normal text-gray-400">· {nota.minutos} {es ? 'min de lectura' : 'min read'}</span></p>
          <h1 className="font-display text-[clamp(2.6rem,5.6vw,4.3rem)] leading-[0.98] tracking-[-0.015em]">{nota[lang].titulo}</h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-gray-300">{nota[lang].resumen}</p>
        </header>
        <div className="mt-10 flex gap-14 border-t border-white/15 pt-4 lg:mt-6">
          <Indice partes={partes} lang={lang} />
          <div className="min-w-0 flex-1 xl:max-w-[60rem]">
            {bloques.map((b, i) => <BloqueVista key={`${nota.id}${i}`} b={b} figura={dibujar} />)}

            <section className="mt-16 max-w-[52rem] border-t border-white/15 pt-6">
              <h2 className="mb-5 text-[2rem]!">{es ? 'Fuentes' : 'Sources'}</h2>
              <ol className="space-y-3 text-[15px] leading-relaxed text-gray-300">
                {Object.entries(articulo.fuentes).map(([id, f], i) => (
                  <li key={id} id={`fuente-${i + 1}`} className="grid grid-cols-[1.9rem_1fr] rounded-lg target:bg-brand/15">
                    <span className="tabular-nums text-gray-500">{i + 1}</span>
                    <Referencia f={f} lang={lang} />
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      </article>
      <Enlace a={{ pagina: 'notas', nota: sigue.id }} className="group mt-20 flex flex-wrap items-end justify-between gap-6 border-t border-white/25 pt-7 print:hidden">
        <span>
          <span className="text-sm text-gray-400">{es ? 'La siguiente' : 'Next'}</span>
          <span className="mt-1 block max-w-3xl font-display text-[clamp(2rem,4.4vw,3.2rem)] leading-[1.02] transition-colors group-hover:text-brand">{sigue[lang].titulo}</span>
        </span>
        <ArrowRight size={34} strokeWidth={1.4} aria-hidden="true" className="mb-2 transition-transform duration-300 group-hover:translate-x-2" />
      </Enlace>
    </Pagina.Provider>
  );
}
