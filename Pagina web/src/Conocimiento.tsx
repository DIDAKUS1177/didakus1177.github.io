// Biblioteca: notas técnicas y publicaciones de investigación.
// Las notas viven en src/notas (indice.ts es la lista) y las publicaciones en
// src/data/publicaciones.json (ver PUBLICACIONES.md para agregar una).
import { useEffect, useState } from 'react';
import { BookOpen, FileText, ExternalLink } from 'lucide-react';
import Enlace from './Enlace';
import publicacionesData from './data/publicaciones.json';
import Enjambre from './notas/Enjambre';
import { NOTAS, articuloDe, notaDe } from './notas/indice';
import Lectura from './notas/Lectura';
import Lista from './notas/Lista';
import type { Vista } from './paginas';
import { FICHAS, type Idioma } from './rutas';

interface Publicacion {
  id: string;
  tipo: 'articulo' | 'ponencia' | 'tesis' | 'preprint' | 'capitulo';
  titulo: string;
  autores: string[];
  ano: number;
  medio: string;
  estado?: 'publicado' | 'en revision';
  resumen?: string;
  pdf?: string;
  doi?: string;
  url?: string;
}

const PUBLICACIONES = publicacionesData as Publicacion[];

const TIPOS: Record<Publicacion['tipo'], { es: string; en: string }> = {
  articulo: { es: 'Artículo', en: 'Article' },
  ponencia: { es: 'Ponencia', en: 'Conference paper' },
  tesis: { es: 'Tesis', en: 'Thesis' },
  preprint: { es: 'Preprint', en: 'Preprint' },
  capitulo: { es: 'Capítulo', en: 'Chapter' },
};

const T = {
  es: {
    notas: 'Notas técnicas',
    publicaciones: 'Publicaciones',
    notasIntro: 'Artículos sobre los temas con los que trabajo (metalurgia, inspección, estadística y software) y sobre la economía de América Latina. Las figuras se mueven, los ejercicios traen su respuesta y cada dato lleva su fuente.',
    pubIntro: 'Artículos, ponencias y trabajos de investigación.',
    vacioTitulo: 'Aquí irán mis artículos de investigación',
    vacioTexto: 'Estoy cursando la Maestría en Informática en el Instituto Politécnico Nacional (2026 a 2028). Las publicaciones, ponencias y preprints se irán agregando aquí a medida que salgan.',
    todos: 'Todos',
    enRevision: 'En revisión',
    resumen: 'Resumen',
  },
  en: {
    notas: 'Technical notes',
    publicaciones: 'Publications',
    notasIntro: 'Articles on the topics I work with (metallurgy, inspection, statistics and software) and on the economy of Latin America. The figures move, the exercises come with answers and every fact has its source.',
    pubIntro: 'Articles, conference papers and research work.',
    vacioTitulo: 'My research articles will go here',
    vacioTexto: 'I am studying the Master in Informatics at the Instituto Politécnico Nacional (2026 to 2028). Publications, conference papers and preprints will be added here as they come out.',
    todos: 'All',
    enRevision: 'Under review',
    resumen: 'Abstract',
  },
};

const ListaPublicaciones = ({ lang }: { lang: Idioma }) => {
  const t = T[lang];
  const [tipo, setTipo] = useState<'todos' | Publicacion['tipo']>('todos');

  if (PUBLICACIONES.length === 0) {
    return (
      <div
        className="max-w-2xl mx-auto text-center border border-dashed border-white/25 rounded-3xl px-6 py-14 sm:px-12">
        <BookOpen size={34} strokeWidth={1.3} className="mx-auto text-brand mb-5" />
        <h2 className="font-display text-3xl sm:text-4xl mb-3">{t.vacioTitulo}</h2>
        <p className="text-gray-400 leading-relaxed">{t.vacioTexto}</p>
      </div>
    );
  }

  const tipos = Array.from(new Set(PUBLICACIONES.map((p) => p.tipo)));
  const lista = PUBLICACIONES.filter((p) => tipo === 'todos' || p.tipo === tipo).sort((a, b) => b.ano - a.ano);

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-8">
        {(['todos', ...tipos] as const).map((k) => (
          <button key={k} onClick={() => setTipo(k)}
            className={`px-4 py-1.5 rounded-full text-sm border transition-colors ${tipo === k ? 'bg-white text-gray-900 border-transparent' : 'border-white/25 hover:border-brand'}`}>
            {k === 'todos' ? t.todos : TIPOS[k][lang]}
          </button>
        ))}
      </div>
      <ul className="border-t border-white/20">
        {lista.map((p) => (
          <li key={p.id}
            className="grid sm:grid-cols-[110px_1fr] gap-x-8 gap-y-2 py-7 border-b border-white/20">
            <div className="text-xs uppercase tracking-[0.16em] text-gray-400 sm:pt-2">
              <div className="font-display text-3xl normal-case tracking-normal text-white">{p.ano}</div>
              {TIPOS[p.tipo][lang]}
            </div>
            <div>
              <h3 className="font-display text-2xl sm:text-3xl leading-tight">{p.titulo}</h3>
              <p className="mt-2 text-sm text-gray-400">
                {p.autores.join(', ')} · <span className="italic">{p.medio}</span>
                {p.estado === 'en revision' && <span className="ml-2 px-2 py-0.5 rounded-full border border-brand text-brand text-[11px] uppercase tracking-wider">{t.enRevision}</span>}
              </p>
              {p.resumen && (
                <details className="mt-3 group">
                  <summary className="cursor-pointer text-sm font-medium text-brand">{t.resumen}</summary>
                  <p className="mt-2 text-[15px] leading-relaxed text-gray-300">{p.resumen}</p>
                </details>
              )}
              <div className="mt-4 flex flex-wrap gap-3 text-sm font-medium">
                {p.pdf && <a href={p.pdf} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-brand"><FileText size={16} /> PDF</a>}
                {p.doi && <a href={`https://doi.org/${p.doi}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-brand"><ExternalLink size={16} /> DOI</a>}
                {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-brand"><ExternalLink size={16} /> Web</a>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

// --- Página ----------------------------------------------------------------

const Conocimiento: Vista = ({ lang, lugar }) => {
  const t = T[lang];
  const notas = lugar.pagina === 'notas';
  const nota = notas ? notaDe(lugar.nota) : undefined;
  const articulo = nota && articuloDe(nota.id);
  const [mirada, setMirada] = useState(NOTAS[0]);

  // el título de la pestaña y la descripción son los de la nota abierta
  useEffect(() => {
    if (!notas) return;
    const { titulo, descripcion } = nota ? { titulo: `${nota[lang].titulo} | Diego Hernández`, descripcion: nota[lang].resumen } : FICHAS.notas[lang];
    document.title = titulo;
    document.querySelector('meta[name="description"]')?.setAttribute('content', descripcion);
  }, [notas, nota, lang]);

  return (
    <div className="relative mx-auto max-w-7xl px-5 pb-24 pt-6 sm:px-8 sm:pt-10">
      {notas && (
        // el mismo lienzo para la lista y la lectura: solo cambia de lugar y de figura
        <div className={nota
          ? 'relative -mx-5 h-[42svh] max-h-[26rem] sm:-mx-8 lg:absolute lg:right-0 lg:top-4 lg:mx-0 lg:h-[36rem] lg:max-h-none lg:w-[46%] print:hidden'
          : 'sticky top-16 z-10 -mx-5 h-[35svh] sm:-mx-8 lg:absolute lg:inset-y-0 lg:right-0 lg:z-0 lg:mx-0 lg:h-auto lg:w-[44%] print:hidden'}
        >
          <Enjambre figura={(nota ?? mirada).figura} className={nota ? 'h-full' : 'velo h-full lg:sticky lg:top-20 lg:h-[calc(100svh-6rem)]'} />
        </div>
      )}
      {nota && articulo ? (
        <Lectura key={nota.id} nota={nota} articulo={articulo} lang={lang} />
      ) : (
        <div className={notas ? 'lg:w-[54%]' : ''}>
          <header className={notas ? '' : 'mb-10'}>
            <h1 className="font-display text-[clamp(2.8rem,7vw,5rem)] leading-[0.95] tracking-[-0.015em]">
              {notas ? t.notas : t.publicaciones}
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-gray-300">{notas ? t.notasIntro : t.pubIntro}</p>
            {/* mientras no haya publicaciones no hay entre qué escoger */}
            {PUBLICACIONES.length > 0 && (
              <div className="mt-6 flex gap-2">
                {(['notas', 'publicaciones'] as const).map((k) => (
                  <Enlace key={k} a={{ pagina: k }} aria-current={lugar.pagina === k ? 'page' : undefined}
                    className="rounded-full border border-white/60 px-5 py-2 text-sm font-semibold transition-colors hover:bg-white/10 aria-[current=page]:border-transparent aria-[current=page]:bg-white aria-[current=page]:text-gray-900">
                    {k === 'notas' ? t.notas : t.publicaciones}
                  </Enlace>
                ))}
              </div>
            )}
          </header>
          {notas ? <Lista lang={lang} alMirar={setMirada} /> : <ListaPublicaciones lang={lang} />}
        </div>
      )}
    </div>
  );
};
export default Conocimiento;
