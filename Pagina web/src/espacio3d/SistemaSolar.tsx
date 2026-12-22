// El sistema solar del portafolio: cada planeta es un proyecto y la Tierra lleva
// a los tres países. Al tocar uno la cámara viaja hasta él, lo escanea y aparece
// un panel con lo que se encontró ahí; desde el panel se va a la tarjeta o al
// planeta vecino. Si nadie lo toca, hace solo un recorrido por los proyectos. No tiene
// marco: se funde con el fondo. La escena (three) se carga aparte para no frenar la página.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { ALTO_SISTEMA, DESTINOS, irA, type DestinoId } from './destinos';
import { distancia, enFila } from './fila';
import type { Sistema } from './sistema';

/** Lo que el panel cuenta de cada proyecto (sale de la lista de tarjetas). */
export type FichaSistema = {
  titulo: string;
  cliente: string;
  ciudad: string;
  pais: string;
  desc: { es: string; en: string };
  tags: string[];
  foto?: string;
};

const pausado = () => document.documentElement.dataset.movimiento === 'off';

const NOMBRES: Partial<Record<DestinoId, { es: string; en: string }>> = {
  tierra: { es: 'la Tierra', en: 'Earth' },
  saturno: { es: 'Saturno', en: 'Saturn' },
  titan: { es: 'Titán', en: 'Titan' },
  jupiter: { es: 'Júpiter', en: 'Jupiter' },
  neptuno: { es: 'Neptuno', en: 'Neptune' },
  marte: { es: 'Marte', en: 'Mars' },
  venus: { es: 'Venus', en: 'Venus' },
  urano: { es: 'Urano', en: 'Uranus' },
  titania: { es: 'Titania', en: 'Titania' },
  oberon: { es: 'Oberón', en: 'Oberon' },
};
const PAISES = ['España', 'México', 'Colombia'];
// Las paradas del recorrido, en el mismo orden de las tarjetas de abajo
const PARADAS: DestinoId[] = ['jupiter', 'urano', 'titania', 'oberon', 'saturno', 'neptuno', 'titan', 'venus', 'marte'];
const ESPERA_GUIA = 6500; // ms sin tocar nada antes de arrancar solo
const PAISES_EN: Record<string, string> = { España: 'Spain', México: 'Mexico', Colombia: 'Colombia' };

function irADestino(id: DestinoId) {
  const destino = DESTINOS.find((d) => d.id === id);
  if (destino) irA(destino.seccion, destino.color);
}

type Props = {
  lang: 'es' | 'en';
  bandera: (pais: string) => ReactNode;
  /** Ficha de cada proyecto, por el id de su tarjeta (proyecto-1, proyecto-2…). */
  fichas: Record<string, FichaSistema>;
};

export default function SistemaSolar({ lang, bandera, fichas }: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const botones = useRef<Partial<Record<DestinoId, HTMLButtonElement | null>>>({});
  const sistema = useRef<Sistema | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin3d'>('cargando');
  const [viajando, setViajando] = useState<DestinoId | null>(null);
  const [encontrado, setEncontrado] = useState<DestinoId | null>(null);
  // mismo corte que la escena: por debajo de 640 px el panel va abajo
  const [angosto, setAngosto] = useState(false);
  const banda = useRef<HTMLDivElement>(null);
  const [guiado, setGuiado] = useState(false);
  // `solo`: va solo ahora mismo; `tocado`: alguien ya lo usó y no vuelve a arrancar por su cuenta
  const guia = useRef({ solo: false, tocado: false, parada: 0, reloj: 0 });

  useEffect(() => {
    let vivo = true;
    import('./sistema')
      .then(({ crearSistema }) => enFila(() => (contenedor.current ? distancia(contenedor.current) : 0), async () => {
        if (!vivo || !contenedor.current) return;
        sistema.current = crearSistema({
          contenedor: contenedor.current,
          etiqueta: (id) => botones.current[id] ?? null,
          alViajar: (id) => { setViajando(id); setEncontrado(null); },
          alEncontrar: (id) => setEncontrado(id),
          pausado,
        });
        if (!sistema.current) { setEstado('sin3d'); return; }
        if (await sistema.current.lista && vivo) setEstado('listo');
      }))
      .catch(() => {
        if (!vivo) return;
        setEstado('sin3d');
        sistema.current?.destruir();
        sistema.current = null;
      });
    return () => {
      vivo = false;
      sistema.current?.destruir();
      sistema.current = null;
    };
  }, []);

  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    const medir = () => setAngosto(el.clientWidth < 640);
    medir();
    const tamano = new ResizeObserver(medir);
    tamano.observe(el);
    return () => tamano.disconnect();
  }, [estado]);

  const parar = useCallback(() => {
    window.clearTimeout(guia.current.reloj);
    guia.current.reloj = 0;
    guia.current.solo = false;
    setGuiado(false);
  }, []);
  const arrancar = useCallback(() => {
    if (!sistema.current || pausado()) return;
    window.clearTimeout(guia.current.reloj);
    guia.current.solo = true;
    setGuiado(true);
    sistema.current.viajar(PARADAS[guia.current.parada]);
  }, []);
  // Lo llama la barrita del panel cuando se llena
  const seguir = () => {
    if (!guia.current.solo) return;
    guia.current.parada = (guia.current.parada + 1) % PARADAS.length;
    if (guia.current.parada) { arrancar(); return; }
    // dio la vuelta completa: termina en la vista general
    guia.current.tocado = true;
    parar();
    sistema.current?.volver();
  };
  // Cualquier toque le devuelve el mando a la persona
  const tomarMando = (ev: { target: EventTarget }) => {
    if ((ev.target as Element).closest('[data-guia]')) return;
    guia.current.tocado = true;
    parar();
  };
  const aplazar = useCallback(() => {
    const g = guia.current;
    if (g.solo || !g.reloj) return;
    window.clearTimeout(g.reloj);
    g.reloj = window.setTimeout(arrancar, ESPERA_GUIA);
  }, [arrancar]);

  // El recorrido arranca cuando el sistema se ve casi entero y nadie lo ha tocado
  useEffect(() => {
    if (estado !== 'listo' || !banda.current) return;
    const g = guia.current;
    const ojo = new IntersectionObserver((datos) => {
      const parte = datos[datos.length - 1].intersectionRatio;
      if (parte < 0.3) parar();
      else if (parte > 0.65 && !g.tocado && !g.solo && !g.reloj && !pausado()) g.reloj = window.setTimeout(arrancar, ESPERA_GUIA);
    }, { threshold: [0, 0.3, 0.65, 0.9] });
    ojo.observe(banda.current);
    const pausa = new MutationObserver(() => { if (pausado()) parar(); });
    pausa.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });
    return () => { ojo.disconnect(); pausa.disconnect(); window.clearTimeout(g.reloj); g.reloj = 0; g.solo = false; };
  }, [estado, arrancar, parar]);

  // Escape devuelve a la vista general
  useEffect(() => {
    if (!viajando && !encontrado) return;
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  });

  // El panel recibe el foco al aparecer, para que el lector de pantalla lo lea. En el
  // recorrido automático no: nadie lo pidió
  const alAparecer = useCallback((el: HTMLElement | null) => { if (!guia.current.solo) el?.focus({ preventScroll: true }); }, []);

  if (estado === 'sin3d') return null;

  const texto = {
    es: {
      pista: 'Toca un planeta para viajar hasta él, o arrastra para girar.',
      guia: 'Recorrido guiado',
      parar: 'Detener el recorrido',
      cargando: 'Cargando el sistema solar…',
      grupo: 'Sistema solar interactivo: cada planeta con nombre, y algunas lunas, es un proyecto',
      ir: (s: string) => `Viajar a ${s}`,
      rumbo: (s: string) => `Viajando a ${s}`,
      hallazgo: (s: string) => `Lo que encontramos en ${s}`,
      ver: 'Ver el proyecto',
      mapa: 'Ver el mapa',
      cerrar: 'Volver al sistema solar',
      anterior: 'Planeta anterior',
      siguiente: 'Planeta siguiente',
      paises: 'México, Colombia y España',
      paisesTexto: 'Los tres países donde están mis proyectos. En el mapa se ve dónde queda cada uno.',
      cuenta: (n: number) => (n === 1 ? '1 proyecto' : `${n} proyectos`),
      pais: (p: string) => p,
    },
    en: {
      pista: 'Tap a planet to fly there, or drag to rotate.',
      guia: 'Guided tour',
      parar: 'Stop the tour',
      cargando: 'Loading the solar system…',
      grupo: 'Interactive solar system: each labeled planet, and some moons, is a project',
      ir: (s: string) => `Fly to ${s}`,
      rumbo: (s: string) => `Flying to ${s}`,
      hallazgo: (s: string) => `What we found on ${s}`,
      ver: 'See the project',
      mapa: 'See the map',
      cerrar: 'Back to the solar system',
      anterior: 'Previous planet',
      siguiente: 'Next planet',
      paises: 'Mexico, Colombia and Spain',
      paisesTexto: 'The three countries where my projects are. The map shows where each one is.',
      cuenta: (n: number) => (n === 1 ? '1 project' : `${n} projects`),
      pais: (p: string) => PAISES_EN[p] ?? p,
    },
  }[lang];

  const nombre = (id: DestinoId) => NOMBRES[id]?.[lang] ?? id;
  const destino = encontrado ? DESTINOS.find((d) => d.id === encontrado) : undefined;
  const ficha = destino && destino.seccion !== 'mundo' ? fichas[destino.seccion] : undefined;

  function cerrar() {
    const ultimo = encontrado ?? viajando;
    sistema.current?.volver();
    if (ultimo) botones.current[ultimo]?.focus({ preventScroll: true });
  }
  // Anterior y siguiente siguen el orden de las etiquetas y dan la vuelta
  const vecino = (paso: number) => {
    if (!encontrado) return;
    const i = DESTINOS.findIndex((d) => d.id === encontrado);
    const siguiente = DESTINOS[(i + paso + DESTINOS.length) % DESTINOS.length];
    sistema.current?.viajar(siguiente.id);
  };

  const boton = 'inline-flex items-center justify-center rounded-full border border-white/20 text-white hover:bg-white/10 hover:border-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white transition-colors';

  return (
    <div
      ref={banda}
      role="group"
      aria-label={texto.grupo}
      data-sin-disparo
      onPointerDownCapture={tomarMando}
      onKeyDownCapture={tomarMando}
      onPointerMove={aplazar}
      className={`relative overflow-hidden select-none print:hidden ${ALTO_SISTEMA}`}
    >
      {/* de cerca, el resplandor del Sol llega a los bordes: se desvanece en vez de cortarse */}
      <div ref={contenedor} className="absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,#000_14%,#000_86%,transparent)]" />

      {/* la pista se aparta mientras se está encima de un planeta */}
      <div className="absolute inset-x-0 top-1 z-10 flex flex-col items-center gap-2.5 px-4 text-center pointer-events-none">
        <p
          style={{ opacity: viajando || encontrado ? 0 : 1 }}
          className="text-sm text-balance text-slate-200 transition-opacity duration-500 [text-shadow:0_1px_10px_#05070f,0_0_4px_#05070f]"
        >
          {texto.pista}
        </p>
        {estado === 'listo' && (guiado || !(viajando || encontrado)) && (
          <button
            type="button"
            data-guia
            onClick={() => { if (guiado) { guia.current.tocado = true; parar(); } else arrancar(); }}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/25 bg-slate-950/70 px-3.5 py-1.5 text-[13px] font-semibold text-white backdrop-blur-sm transition-colors hover:border-white/60 hover:bg-slate-800/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            {guiado ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
            {guiado ? texto.parar : texto.guia}
          </button>
        )}
      </div>

      {estado === 'cargando' && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-300/80 pointer-events-none">
          {texto.cargando}
        </p>
      )}

      <div className="absolute inset-0 pointer-events-none">
        {DESTINOS.map((d) => (
          <button
            key={d.id}
            type="button"
            ref={(el) => { botones.current[d.id] = el; }}
            onClick={() => (sistema.current ? sistema.current.viajar(d.id) : irADestino(d.id))}
            aria-label={`${texto.ir(nombre(d.id))}: ${d[lang]}`}
            style={{ opacity: 0 }}
            className="absolute left-0 top-0 flex items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/70 px-2 sm:px-2.5 py-[3px] sm:py-1 text-[11px] sm:text-[13px] font-semibold text-white shadow-lg backdrop-blur-sm hover:bg-slate-800/90 hover:border-white/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.color, boxShadow: `0 0 8px 1px ${d.color}` }} />
            {d[lang]}
            {d.pais && <span className="hidden sm:inline-flex">{bandera(d.pais)}</span>}
          </button>
        ))}
      </div>

      {/* Mientras la cámara viaja y escanea */}
      <AnimatePresence>
        {viajando && !encontrado && (
          <motion.p
            key="rumbo"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute bottom-5 left-1/2 -translate-x-1/2 flex items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-slate-950/75 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-slate-200 backdrop-blur-sm pointer-events-none"
          >
            <span
              className="h-2 w-2 rounded-full animate-pulse"
              style={{ background: DESTINOS.find((d) => d.id === viajando)?.color }}
            />
            {texto.rumbo(nombre(viajando))}
          </motion.p>
        )}
      </AnimatePresence>
      <p className="sr-only" aria-live="polite">{viajando && !encontrado && !guiado ? texto.rumbo(nombre(viajando)) : ''}</p>

      {/* Lo que encontramos: al lado del planeta (o debajo, en pantallas angostas) */}
      <AnimatePresence mode="wait">
        {destino && (
          <motion.section
            key={destino.id}
            ref={alAparecer}
            tabIndex={-1}
            aria-label={texto.hallazgo(nombre(destino.id))}
            initial={{ opacity: 0, x: angosto ? 0 : 28, y: angosto ? 24 : 0 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: angosto ? 0 : 16, y: angosto ? 12 : 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className={`sostiene absolute z-10 overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/80 text-left text-white shadow-2xl backdrop-blur-md outline-none ${
              angosto
                ? 'inset-x-3 bottom-3 max-h-[50%] p-4'
                : 'right-[3%] top-1/2 -translate-y-1/2 w-[min(440px,44%)] max-h-[84%] p-5 lg:p-6'
            }`}
          >
            {guiado ? (
              <span aria-hidden="true" onAnimationEnd={seguir} className="avanza absolute inset-x-0 top-0 h-[3px] origin-left" style={{ background: destino.color }} />
            ) : (
              <span aria-hidden="true" className="absolute inset-x-6 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${destino.color}, transparent)` }} />
            )}
            <div className="flex items-start gap-3">
              <p className="flex-1 flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-slate-300">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: destino.color, boxShadow: `0 0 10px 2px ${destino.color}` }} />
                {texto.hallazgo(nombre(destino.id))}
              </p>
              <button type="button" onClick={cerrar} aria-label={texto.cerrar} title={texto.cerrar} className={`${boton} h-8 w-8 shrink-0 -mt-1 -mr-1`}>
                <X size={16} />
              </button>
            </div>

            {ficha ? (
              <>
                {ficha.foto && !angosto && (
                  <img
                    src={ficha.foto}
                    alt=""
                    loading="lazy"
                    className="mt-3 aspect-[11/4] w-full rounded-lg border border-white/10 object-cover object-top [@media(min-height:820px)]:aspect-[11/5]"
                  />
                )}
                <div className="mt-3 flex items-center gap-2 text-[11px] sm:text-xs font-semibold uppercase tracking-widest text-slate-400">
                  <span className="inline-flex shrink-0">{bandera(ficha.pais)}</span>
                  <span className="truncate">{ficha.cliente} · {ficha.ciudad}</span>
                </div>
                <h3 className={`mt-1.5 font-display font-normal leading-tight ${angosto ? 'text-xl' : 'text-2xl lg:text-[1.7rem]'}`}>{ficha.titulo}</h3>
                <p className={`mt-2 text-[13px] leading-relaxed text-slate-300 ${angosto ? 'line-clamp-3' : 'line-clamp-3 lg:line-clamp-4'}`}>{ficha.desc[lang]}</p>
                {/* las etiquetas solo caben en el panel alto */}
                {!angosto && (
                  <div className="mt-3 hidden flex-wrap gap-1.5 lg:[@media(min-height:820px)]:flex">
                    {ficha.tags.slice(0, 4).map((tag) => (
                      <span key={tag} className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-300">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h3 className={`font-display font-normal leading-tight ${angosto ? 'mt-2 text-xl' : 'mt-3 text-2xl lg:text-[1.7rem]'}`}>{texto.paises}</h3>
                <p className={`text-[13px] text-slate-300 ${angosto ? 'mt-1 leading-snug' : 'mt-2 leading-relaxed'}`}>{texto.paisesTexto}</p>
                {/* en pantallas angostas van los tres en una fila: así caben también los botones */}
                <ul className={`mt-3 grid gap-1.5 ${angosto ? 'grid-cols-3' : ''}`}>
                  {PAISES.map((p) => (
                    <li
                      key={p}
                      className={`flex items-center rounded-lg border border-white/10 bg-white/5 py-1.5 ${angosto ? 'flex-col px-1 text-xs' : 'gap-2.5 px-3 text-sm'}`}
                    >
                      <span className="inline-flex shrink-0">{bandera(p)}</span>
                      <span className="font-semibold">{texto.pais(p)}</span>
                      <span className={angosto ? 'text-xs text-slate-400' : 'ml-auto text-xs text-slate-400'}>
                        {texto.cuenta(Object.values(fichas).filter((f) => f.pais === p).length)}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => irA(destino.seccion, destino.color)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white transition-colors"
              >
                {destino.seccion === 'mundo' ? texto.mapa : texto.ver}
                <ArrowDown size={15} />
              </button>
              <div className="ml-auto flex items-center gap-1.5">
                <button type="button" onClick={() => vecino(-1)} aria-label={texto.anterior} title={texto.anterior} className={`${boton} h-9 w-9`}>
                  <ChevronLeft size={18} />
                </button>
                <button type="button" onClick={() => vecino(1)} aria-label={texto.siguiente} title={texto.siguiente} className={`${boton} h-9 w-9`}>
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
