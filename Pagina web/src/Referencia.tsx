// Una fuente citada: quién la firma, el año y el título con su enlace. La usan los juegos y las notas.
import type { Idioma } from './rutas';

export type Fuente = {
  quien: string; titulo: string; anio: string; url?: string;
  /** El título para la página en inglés, cuando el de arriba lo escribí en español. */
  en?: string;
};

/** Los autores y la fecha en el idioma de la página. */
export const firma = (f: Fuente, lang: Idioma) => {
  const texto = `${f.quien} (${f.anio}).`;
  return lang === 'es' ? texto : texto
    .replace(' y otros', ' et al.').replace(' y ', ' & ').replace('Observatorio Chandra', 'Chandra X-ray Observatory').replace('misión Lucy', 'Lucy mission').replace('IAF e ISO', 'IAF & ISO').replace('s. f.', 'n.d.').replace('Ministerio de Transición Ecológica de Francia', 'French Ministry for the Ecological Transition');
};
const titulo = (f: Fuente, lang: Idioma) => (lang === 'es' ? f.titulo : f.en ?? f.titulo
  .replace(', en japonés', ', in Japanese').replace('2ª edición', '2nd edition').replace('3ª edición', '3rd edition').replace(', en Iron, Steel', ', in Iron, Steel').replace('Universidad de Kiel', 'University of Kiel')
  .replace('(anuncio)', '(announcement)').replace('(borrador público para votación)', '(public ballot draft)').replace(', tesis,', ', thesis,').replace(', sección', ', section').replace('borrador del IETF', 'IETF draft').replace('Hierro, en Recursos', 'Hierro, in Recursos').replace(', volumen 2', ', volume 2').replace('C-093 y C-095', 'C-093 and C-095')
  .replace('Organización de las Naciones Unidas para el Desarrollo Industrial', 'United Nations Industrial Development Organization'));

export default function Referencia({ f, lang }: { f: Fuente; lang: Idioma; key?: string }) {
  return (
    <p>
      {firma(f, lang)}{' '}
      {f.url
        ? <a className="text-gray-200 underline decoration-white/30 underline-offset-[3px] transition-colors hover:text-brand hover:decoration-current" href={f.url} target="_blank" rel="noopener noreferrer">{titulo(f, lang)}</a>
        : titulo(f, lang)}.
    </p>
  );
}
