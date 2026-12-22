// El texto de las notas se escribe en un marcado corto y aquí se vuelve página.
// Los párrafos van separados por una línea en blanco. Un bloque puede ser:
//   ## título   ### subtítulo   - lista   1. lista numerada   > aparte   $$ fórmula $$
//   | a | b |  tabla: la primera fila es el encabezado y una línea "^ …" es su pie
//   {{figura}}  una figura del artículo   ?? pregunta   (y en la línea siguiente) => respuesta
// Dentro de una línea: *cursiva* **fuerte** $fórmula$ [@fuente;@otra] [[figura]] [texto](dirección)
import { Fragment, createContext, useContext, type ReactNode } from 'react';
import Enlace from '../Enlace';
import { leerLugar, type Idioma } from '../rutas';
import { firma, type Fuente } from '../Referencia';
import Formula from './formula';

type Bloque =
  | { t: 'h2' | 'h3'; x: string; id: string }
  | { t: 'p' | 'aparte' | 'formula' | 'figura'; x: string }
  | { t: 'ul' | 'ol'; x: string[] }
  | { t: 'tabla'; cab: string[]; filas: string[][]; pie: string }
  | { t: 'pregunta'; x: string; r: string };

const clave = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const celdas = (l: string) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const seguido = (x: string) => x.replace(/\s*\n\s*/g, ' ').trim();

// el número no se separa de su unidad ni del nombre de su norma, ni los millares entre sí
const pegar = (x: string) => x.replace(/(\d) (?=(?:%|mm|cm|m|m²|m³|km|kg|t|°C|°F|K|MPa|GPa|µs|ppm)(?![\wáéíóúñ]))/g, '$1\u00a0').replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/\b(ISO|API|ASME) (?=[A-Z]?\d)/g, '$1\u00a0');

export function partir(texto: string): Bloque[] {
  return pegar(texto).trim().split(/\n\s*\n/).map((b): Bloque => {
    const x = b.trim();
    const lineas = x.split('\n').map((l) => l.trim());
    if (x.startsWith('### ')) return { t: 'h3', x: x.slice(4), id: clave(x.slice(4)) };
    if (x.startsWith('## ')) return { t: 'h2', x: x.slice(3), id: clave(x.slice(3)) };
    if (x.startsWith('{{')) return { t: 'figura', x: x.slice(2, -2) };
    if (x.startsWith('$$')) return { t: 'formula', x: seguido(x.slice(2, -2)) };
    if (x.startsWith('> ')) return { t: 'aparte', x: seguido(x.slice(2)) };
    if (x.startsWith('?? ')) { const [p, r] = x.slice(3).split(/\n\s*=> /); return { t: 'pregunta', x: seguido(p), r: seguido(r) }; }
    if (x.startsWith('- ')) return { t: 'ul', x: x.slice(2).split(/\n\s*- /).map(seguido) };
    if (/^1\. /.test(x)) return { t: 'ol', x: x.slice(3).split(/\n\s*\d+\. /).map(seguido) };
    if (x.startsWith('|')) {
      const pie = lineas.find((l) => l.startsWith('^ '))?.slice(2) ?? '';
      const [cab, ...filas] = lineas.filter((l) => l.startsWith('|')).map(celdas);
      return { t: 'tabla', cab, filas, pie };
    }
    return { t: 'p', x: seguido(x) };
  });
}

/** Lo que necesita saber cada línea: el idioma, el número de cada figura y el de cada fuente. */
export const Pagina = createContext<{ lang: Idioma; figuras: string[]; fuentes: Record<string, Fuente> }>({ lang: 'es', figuras: [], fuentes: {} });

const MARCAS = /\*\*(.+?)\*\*|\*(.+?)\*|\$([^$]+)\$|\[@([^\]]+)\]|\[\[([\w-]+)\]\]|\[([^\]]+)\]\(([^)]+)\)/g;
const LINK = 'text-white underline decoration-brand/60 underline-offset-[3px] transition-colors hover:text-brand';

export function Linea({ x }: { x: string }): ReactNode {
  const { lang, figuras, fuentes } = useContext(Pagina);
  const partes: ReactNode[] = [];
  let va = 0;
  for (const m of x.matchAll(MARCAS)) {
    const [todo, fuerte, cursiva, formula, citas, figura, texto, hacia] = m;
    partes.push(x.slice(va, m.index));
    va = m.index + todo.length;
    const k = m.index;
    if (fuerte) partes.push(<strong key={k} className="font-semibold text-white"><Linea x={fuerte} /></strong>);
    else if (cursiva) partes.push(<em key={k}>{cursiva}</em>);
    else if (formula) partes.push(<Formula key={k} x={formula} />);
    else if (citas) {
      partes.push(
        <sup key={k} className="ml-0.5 whitespace-nowrap text-[0.68em] font-medium leading-none">
          {citas.split(';').map((c, i) => {
            const id = c.trim().replace('@', '');
            const n = Object.keys(fuentes).indexOf(id) + 1;
            const f = fuentes[id];
            return (
              <Fragment key={id}>
                {i > 0 && ', '}
                <a href={`#fuente-${n}`} title={f ? `${firma(f, lang)} ${f.titulo}` : id} className="px-px text-brand hover:underline">{n}</a>
              </Fragment>
            );
          })}
        </sup>,
      );
    } else if (figura) {
      partes.push(<a key={k} href={`#figura-${figura}`} className={LINK}>{lang === 'es' ? 'figura' : 'figure'}&nbsp;{figuras.indexOf(figura) + 1}</a>);
    } else if (hacia.startsWith('/')) partes.push(<Enlace key={k} a={leerLugar(hacia, '')} className={LINK}>{texto}</Enlace>);
    else partes.push(<a key={k} href={hacia} target="_blank" rel="noopener noreferrer" className={LINK}>{texto}</a>);
  }
  partes.push(x.slice(va));
  return partes;
}

const TEXTO = 'max-w-[44rem]';

export function BloqueVista({ b, figura }: { b: Bloque; figura: (id: string) => ReactNode; key?: string }) {
  const { lang } = useContext(Pagina);
  switch (b.t) {
    case 'h2': return <h2 id={b.id} className={`${TEXTO} mb-5 mt-16 text-[clamp(2rem,4vw,2.7rem)]!`}>{b.x}</h2>;
    case 'h3': return <h3 id={b.id} className={`${TEXTO} mb-3 mt-10 text-xl font-semibold`}>{b.x}</h3>;
    case 'p': return <p className={`${TEXTO} mb-5 text-[17.5px] leading-[1.75] text-gray-300`}><Linea x={b.x} /></p>;
    case 'aparte': return <aside className={`${TEXTO} my-9 border-l-2 border-brand pl-6 font-display text-[1.65rem] leading-snug text-gray-100`}><Linea x={b.x} /></aside>;
    case 'formula': return <div className={`${TEXTO} my-7 overflow-x-auto overflow-y-hidden py-1 text-[1.32rem] text-white`}><Formula x={b.x} bloque /></div>;
    case 'figura': return figura(b.x);
    case 'ul': return <ul className={`${TEXTO} mb-5 list-disc space-y-2.5 pl-5 text-[17.5px] leading-[1.7] text-gray-300 marker:text-brand`}>{b.x.map((l) => <li key={l}><Linea x={l} /></li>)}</ul>;
    case 'ol': return <ol className={`${TEXTO} mb-5 list-decimal space-y-2.5 pl-6 text-[17.5px] leading-[1.7] text-gray-300 marker:font-semibold marker:text-brand`}>{b.x.map((l) => <li key={l} className="pl-1"><Linea x={l} /></li>)}</ol>;
    case 'pregunta':
      return (
        <details className={`${TEXTO} group border-b border-white/12 first-of-type:border-t`}>
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-4 text-[17px] leading-relaxed text-gray-100 [&::-webkit-details-marker]:hidden">
            <span><Linea x={b.x} /></span>
            <span className="mt-0.5 shrink-0 text-sm font-medium text-brand">
              <span className="group-open:hidden">{lang === 'es' ? 'Ver respuesta' : 'Show answer'}</span>
              <span className="hidden group-open:inline">{lang === 'es' ? 'Ocultar' : 'Hide'}</span>
            </span>
          </summary>
          <p className="pb-5 pr-2 text-[16.5px] leading-[1.7] text-gray-300"><Linea x={b.r} /></p>
        </details>
      );
    case 'tabla':
      return (
        <figure className="my-8 max-w-[52rem]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-white/30">{b.cab.map((c, j) => <th key={j} scope="col" className="py-2.5 pr-5 align-bottom text-[13.5px] font-medium leading-snug text-gray-400"><Linea x={c} /></th>)}</tr>
              </thead>
              <tbody>
                {b.filas.map((f, i) => (
                  <tr key={i} className="border-b border-white/10 align-top">
                    {f.map((c, j) => <td key={j} className={`py-2.5 pr-5 leading-snug tabular-nums ${j ? 'text-gray-300' : 'font-medium text-white'}`}><Linea x={c} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {b.pie && <figcaption className="mt-3 text-sm leading-relaxed text-gray-400"><Linea x={b.pie} /></figcaption>}
        </figure>
      );
  }
}
