// La barra de arriba, igual en todas las páginas: el nombre, las páginas principales,
// el índice con lo demás y los controles de nave, pausa e idioma.
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Pause, Play, Rocket } from 'lucide-react';
import { BotonWhatsapp } from './BotonWhatsapp';
import Enlace from './Enlace';
import { Monograma } from './Marca';
import { MENSAJES } from './contacto';
import type { Idioma, Lugar } from './rutas';

type Entrada = { a: Lugar; es: string; en: string };

// Las de la izquierda están siempre a la vista en computador; el índice las repite en celular
const PRINCIPALES: Entrada[] = [
  { a: { pagina: 'projects' }, es: 'Proyectos', en: 'Projects' },
  { a: { pagina: 'home', ancla: 'solutions' }, es: 'Servicios', en: 'Services' },
  { a: { pagina: 'resume' }, es: 'Currículum', en: 'Resume' },
];
const RESTO: Entrada[] = [
  { a: { pagina: 'home', ancla: 'process' }, es: 'Cómo trabajo', en: 'How I work' },
  { a: { pagina: 'home', ancla: 'about' }, es: 'Quién soy', en: 'About me' },
  { a: { pagina: 'mapas' }, es: 'Mapas', en: 'Maps' },
  { a: { pagina: 'datalab' }, es: 'Data Lab', en: 'Data Lab' },
  { a: { pagina: 'notas' }, es: 'Notas técnicas', en: 'Technical notes' },
  { a: { pagina: 'horno' }, es: 'Juego: alto horno', en: 'Game: blast furnace' },
  { a: { pagina: 'nave' }, es: 'Juego: nave espacial', en: 'Game: spaceship' },
  { a: { pagina: 'home', ancla: 'contact' }, es: 'Contacto', en: 'Contact' },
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
  const es = lang === 'es';

  useEffect(() => setAbierto(false), [lugar]);

  // se cierra con Escape o tocando fuera
  useEffect(() => {
    if (!abierto) return;
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setAbierto(false); };
    const fuera = (ev: PointerEvent) => { if (!barra.current?.contains(ev.target as Node)) setAbierto(false); };
    window.addEventListener('keydown', tecla);
    window.addEventListener('pointerdown', fuera);
    return () => {
      window.removeEventListener('keydown', tecla);
      window.removeEventListener('pointerdown', fuera);
    };
  }, [abierto]);

  const aqui = (a: Lugar) => !a.ancla && a.pagina === lugar.pagina;
  const control = 'rounded-full p-1.5 min-[380px]:p-2 transition-colors hover:bg-white/10';
  const textoNave = nave ? (es ? 'Quitar la nave' : 'Hide the ship') : (es ? 'Volver a poner la nave' : 'Bring back the ship');
  const textoPausa = movimiento ? (es ? 'Pausar las animaciones' : 'Pause animations') : (es ? 'Activar las animaciones' : 'Turn animations on');

  return (
    <nav ref={barra} className="barra fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#05070f]/80 backdrop-blur-md print:hidden">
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
            <li key={e.es}>
              <Enlace
                a={e.a}
                aria-current={aqui(e.a) ? 'page' : undefined}
                className="rounded-full px-3.5 py-2 text-sm font-semibold transition-colors hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-gray-900"
              >
                {e[lang]}
              </Enlace>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-controls="indice"
          className="flex items-center gap-1.5 rounded-full px-2.5 py-2 text-sm font-semibold transition-colors hover:bg-white/10 min-[380px]:px-3"
        >
          <span className="lg:hidden">{es ? 'Índice' : 'Menu'}</span>
          <span className="hidden lg:inline">{es ? 'Más' : 'More'}</span>
          <ChevronDown size={15} className={`transition-transform ${abierto ? 'rotate-180' : ''}`} />
        </button>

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

      {abierto && (
        <div id="indice" className="max-h-[calc(100svh-4rem)] overflow-y-auto border-t border-white/10 bg-[#05070f]">
          <ul className="mx-auto grid max-w-7xl px-5 py-3 sm:grid-cols-2 sm:gap-x-16 sm:px-8">
            {[...PRINCIPALES, ...RESTO].map((e, i) => (
              <li key={e.es} className={i < PRINCIPALES.length ? 'lg:hidden' : ''}>
                <Enlace
                  a={e.a}
                  onClick={() => setAbierto(false)}
                  aria-current={aqui(e.a) ? 'page' : undefined}
                  className="flex w-full items-center justify-between border-b border-white/10 py-3 font-display text-[1.7rem] leading-tight transition-colors hover:text-brand aria-[current=page]:text-brand sm:py-3.5 sm:text-3xl"
                >
                  {e[lang]}
                  <ArrowUpRight size={20} />
                </Enlace>
              </li>
            ))}
          </ul>
        </div>
      )}
    </nav>
  );
}
