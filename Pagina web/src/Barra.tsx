// La barra de arriba, igual en todas las páginas: el nombre, las páginas principales,
// el índice con todo lo que se puede hacer y los controles de nave, pausa e idioma.
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ChevronDown, Pause, Play, Rocket } from 'lucide-react';
import { BotonWhatsapp } from './BotonWhatsapp';
import Enlace from './Enlace';
import Indice from './Indice';
import { Monograma } from './Marca';
import { MENSAJES } from './contacto';
import { esAqui, type Idioma, type Lugar } from './rutas';

/** Las que siempre están a la vista en computador; `desde` es el ancho en que caben. */
const PRINCIPALES: { a: Lugar; es: string; en: string; desde?: string }[] = [
  { a: { pagina: 'projects' }, es: 'Proyectos', en: 'Projects' },
  { a: { pagina: 'home', ancla: 'solutions' }, es: 'Servicios', en: 'Services' },
  { a: { pagina: 'mapas' }, es: 'Mapas', en: 'Maps', desde: 'hidden xl:block' },
  { a: { pagina: 'notas' }, es: 'Notas', en: 'Notes', desde: 'hidden xl:block' },
  { a: { pagina: 'resume' }, es: 'Currículum', en: 'Resume' },
];

export default function Barra({ lugar, lang, onIdioma, movimiento, onMovimiento, nave, onNave }: {
  lugar: Lugar;
  lang: Idioma;
  onIdioma: () => void;
  movimiento: boolean;
  onMovimiento: () => void;
  nave: boolean;
  onNave: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const barra = useRef<HTMLElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const es = lang === 'es';

  useEffect(() => setAbierto(false), [lugar]);

  // se cierra con Escape, con "atrás", tocando fuera o cuando el teclado sale de la barra
  useEffect(() => {
    if (!abierto) return;
    const cerrar = () => setAbierto(false);
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { setAbierto(false); boton.current?.focus(); } };
    const fuera = (ev: Event) => { if (!barra.current?.contains(ev.target as Node)) setAbierto(false); };
    window.addEventListener('keydown', tecla);
    window.addEventListener('popstate', cerrar);
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('focusin', fuera);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('popstate', cerrar);
      window.removeEventListener('pointerdown', fuera);
      window.removeEventListener('focusin', fuera);
    };
  }, [abierto]);

  // al seguir un enlace de la barra o del índice; con Ctrl o Mayús se abre otra pestaña y no se cierra
  const alSeguir = (ev: MouseEvent) => { if (ev.defaultPrevented) setAbierto(false); };
  const control = 'rounded-full p-1.5 min-[380px]:p-2 transition-colors hover:bg-white/10';
  const textoNave = nave ? (es ? 'Quitar la nave' : 'Hide the ship') : (es ? 'Volver a poner la nave' : 'Bring back the ship');
  const textoPausa = movimiento ? (es ? 'Pausar las animaciones' : 'Pause animations') : (es ? 'Activar las animaciones' : 'Turn animations on');

  return (
    <nav ref={barra} aria-label={es ? 'Principal' : 'Main'} onClick={alSeguir} className="barra fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#05070f]/80 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 min-[380px]:px-5 sm:px-8 lg:gap-4">
        <Enlace a={{ pagina: 'home' }} aria-label={es ? 'Diego Hernández, ir al inicio' : 'Diego Hernández, go to home'} className="group mr-auto flex items-center gap-3 whitespace-nowrap">
          <Monograma className="h-[30px] w-auto shrink-0 transition-[filter] duration-300 group-hover:drop-shadow-[0_0_9px_rgba(56,230,174,0.6)]" />
          <span className="hidden border-l border-white/20 pl-3 leading-none min-[560px]:block">
            <span className="block text-[17px] font-semibold tracking-[-0.012em]">Diego Hernández</span>
            <span className="mt-[5px] block text-[11.5px] text-gray-400">{es ? 'Software e ingeniería' : 'Software and engineering'}</span>
          </span>
        </Enlace>

        <ul className="hidden items-center gap-1 lg:flex">
          {PRINCIPALES.map((e) => (
            <li key={e.es} className={e.desde}>
              <Enlace
                a={e.a}
                aria-current={esAqui(e.a, lugar) ? 'page' : undefined}
                className="rounded-full px-3.5 py-2 text-sm font-semibold transition-colors hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-gray-900"
              >
                {e[lang]}
              </Enlace>
            </li>
          ))}
        </ul>

        <button
          ref={boton}
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-controls="indice"
          className="flex items-center gap-1.5 rounded-full border border-white/30 px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-white/10 aria-expanded:border-transparent aria-expanded:bg-white aria-expanded:text-gray-900 min-[380px]:px-3.5"
        >
          {es ? 'Índice' : 'Menu'}
          <ChevronDown size={15} className={`transition-transform ${abierto ? 'rotate-180' : ''}`} />
        </button>
        {/* va enseguida del botón para que el tabulador entre en él */}
        {abierto && (
          <>
            <Indice lugar={lugar} lang={lang} />
            {/* lo de atrás se oscurece, y tocarlo cierra */}
            <div aria-hidden="true" onClick={() => setAbierto(false)} className="absolute inset-x-0 top-full -z-10 h-svh bg-black/65" />
          </>
        )}

        <div className="flex items-center min-[380px]:gap-0.5">
          <button type="button" onClick={onNave} aria-label={textoNave} title={textoNave} className={`relative ${control}`}>
            <Rocket size={17} className={nave ? '' : 'opacity-50'} />
            {!nave && <span aria-hidden="true" className="absolute left-1/2 top-1/2 h-[2px] w-[22px] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-full bg-current" />}
          </button>
          <button type="button" onClick={onMovimiento} aria-label={textoPausa} title={textoPausa} className={control}>
            {movimiento ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button type="button" onClick={onIdioma} aria-label={es ? 'Cambiar idioma a inglés' : 'Switch language to Spanish'} className={`${control} text-xs font-bold uppercase tracking-widest`}>
            {lang}
          </button>
        </div>

        <BotonWhatsapp mensaje={MENSAJES.general[lang]} className="hidden! md:inline-flex!">{es ? 'Escríbeme' : 'Message me'}</BotonWhatsapp>
      </div>

      {/* cuánto queda de página */}
      <span aria-hidden="true" className="avance-lectura absolute inset-x-0 -bottom-px h-[2px] origin-left bg-[linear-gradient(90deg,var(--dk-1),var(--dk-4),var(--dk-6))]" />
    </nav>
  );
}
