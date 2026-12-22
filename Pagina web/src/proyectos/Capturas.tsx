// Las capturas de un proyecto. Se ve una grande y las demás en miniatura; al tocar la
// grande se abre a pantalla completa, donde se pasa con las flechas del teclado.
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import type { Idioma } from '../rutas';

const TEXTOS = {
  es: { ampliar: 'Ampliar la captura', ver: 'Ver la captura', cerrar: 'Cerrar', antes: 'Captura anterior', luego: 'Captura siguiente', de: 'de', captura: 'captura' },
  en: { ampliar: 'Enlarge the screenshot', ver: 'View screenshot', cerrar: 'Close', antes: 'Previous screenshot', luego: 'Next screenshot', de: 'of', captura: 'screenshot' },
};

export default function Capturas({ fotos, titulo, lang, soloTira = false }: {
  fotos: string[];
  titulo: string;
  lang: Idioma;
  /** Solo las miniaturas: la escena 3D ya es la imagen principal. */
  soloTira?: boolean;
}) {
  const t = TEXTOS[lang];
  const [i, setI] = useState(0);
  const [abierta, setAbierta] = useState(false);
  const visor = useRef<HTMLDialogElement>(null);
  const n = fotos.length;
  const pasar = (d: number) => setI((x) => (x + d + n) % n);

  useEffect(() => { if (abierta) visor.current?.showModal(); }, [abierta]);

  const nombre = (k: number) => `${titulo}, ${t.captura} ${k + 1}`;
  const redondo = 'grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/30';

  return (
    <div>
      {!soloTira && (
        <button
          type="button"
          onClick={() => setAbierta(true)}
          aria-label={`${t.ampliar}: ${nombre(i)}`}
          className="group relative block aspect-[2/1] w-full overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-[0_24px_50px_-30px_rgba(0,0,0,0.55)]"
        >
          {/* las capturas miden 2 a 1, así se ven completas; todas quedan puestas y solo cambia la opacidad */}
          {fotos.map((f, k) => (
            <img
              key={f}
              src={f}
              alt={k === i ? nombre(k) : ''}
              loading="lazy"
              className={`absolute inset-0 h-full w-full object-cover object-top transition-[opacity,scale] duration-500 group-hover:scale-[1.02] ${k === i ? '' : 'opacity-0'}`}
            />
          ))}
          <span className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white transition-colors group-hover:bg-black/80"><Maximize2 size={16} /></span>
        </button>
      )}

      {(soloTira || n > 1) && (
        <ul className="mt-3 flex gap-2.5 overflow-x-auto">
          {fotos.map((f, k) => (
            <li key={f} className="min-w-[4.5rem] max-w-40 flex-1">
              <button
                type="button"
                aria-label={`${soloTira ? t.ampliar : t.ver}: ${nombre(k)}`}
                aria-pressed={soloTira ? undefined : k === i}
                onClick={() => { setI(k); if (soloTira) setAbierta(true); }}
                className={`block w-full overflow-hidden rounded-lg border transition-[border-color,opacity] hover:opacity-100 ${!soloTira && k === i ? 'border-brand' : 'border-white/15 opacity-75'}`}
              >
                <img src={f} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover object-top" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {abierta && (
        <dialog
          ref={visor}
          aria-label={nombre(i)}
          onClose={() => setAbierta(false)}
          onClick={(ev) => { if (ev.target === ev.currentTarget) visor.current?.close(); }}
          onKeyDown={(ev) => {
            if (n < 2) return;
            if (ev.key === 'ArrowRight') pasar(1);
            if (ev.key === 'ArrowLeft') pasar(-1);
          }}
          className="visor m-auto max-h-none max-w-none bg-transparent p-0"
        >
          <figure className="flex flex-col items-center gap-3">
            <img src={fotos[i]} alt={nombre(i)} className="max-h-[calc(100svh-8rem)] max-w-[94vw] rounded-xl object-contain" />
            <figcaption className="flex items-center gap-3 text-sm font-medium text-white">
              {n > 1 && <button type="button" onClick={() => pasar(-1)} aria-label={t.antes} className={redondo}><ChevronLeft size={22} /></button>}
              <span className="max-w-[46vw] text-center" aria-live="polite">{titulo}{n > 1 && `, ${i + 1} ${t.de} ${n}`}</span>
              {n > 1 && <button type="button" onClick={() => pasar(1)} aria-label={t.luego} className={redondo}><ChevronRight size={22} /></button>}
              <button type="button" onClick={() => visor.current?.close()} aria-label={t.cerrar} className={redondo}><X size={20} /></button>
            </figcaption>
          </figure>
        </dialog>
      )}
    </div>
  );
}
