// Una foto dentro de una nota, con el crédito que pide su licencia.
import type { Idioma } from '../rutas';

type Dos = Record<Idioma, string>;
export const foto = (src: string, alt: Dos, credito: Dos, url: string) => ({ lang }: { lang: Idioma }) => (
  <figure className="mb-10 mt-4 max-w-[52rem]">
    <div className="aspect-[16/9] overflow-hidden rounded-2xl bg-white/5">
      <img src={src} alt={alt[lang]} loading="lazy" className="h-full w-full object-cover" />
    </div>
    <figcaption className="mt-2 text-[13px] text-gray-400">
      <a href={url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-brand">{credito[lang]}</a>
    </figcaption>
  </figure>
);
