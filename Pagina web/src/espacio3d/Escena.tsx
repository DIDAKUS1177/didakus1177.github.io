// Marco de las escenas 3D de las tarjetas: título, fondo, rótulos con su línea y
// carga diferida (el motor 3D solo se baja cuando la tarjeta está por verse).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Escena3D, Montaje } from './base';
import { distancia, enFila } from './fila';

export type Parte<P extends string> = { id: P; es: string; en: string; siempre?: boolean };

const pausado = () => document.documentElement.dataset.movimiento === 'off';

// Un navegador solo deja abiertos unos cuantos lienzos WebGL a la vez (ocho en
// Android) y, al pasarse, cierra el más viejo: el sistema solar se quedaba en blanco.
// En pantallas táctiles quedan armadas las tres tarjetas más cercanas; las demás se
// sueltan y se arman otra vez al volver a ellas. En computador caben todas.
const CUPO = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? 3 : 8;

type Puesto = { marco: HTMLElement; cerca: boolean; armada: boolean; armar: () => void; soltar: () => void };
const puestos = new Set<Puesto>();

function repartir() {
  const orden = [...puestos]
    .filter((p) => p.cerca || p.armada)
    .map((p) => ({ p, lejos: distancia(p.marco) }))
    .sort((a, b) => a.lejos - b.lejos);
  // lo que se está viendo nunca se queda sin puesto (en una tableta caben cuatro)
  const cupo = Math.max(CUPO, orden.filter((o) => o.lejos === 0).length);
  // primero se suelta y luego se arma, para no pasarse ni un momento
  orden.slice(cupo).forEach(({ p }) => { if (p.armada) p.soltar(); });
  orden.slice(0, cupo).forEach(({ p }) => { if (p.cerca && !p.armada) p.armar(); });
}

/** Le guarda puesto a una escena mientras la tarjeta esté en la página. */
function registrar(puesto: Puesto) {
  puestos.add(puesto);
  const cerca = new IntersectionObserver((datos) => {
    puesto.cerca = datos[datos.length - 1].isIntersecting;
    repartir();
  }, { rootMargin: '500px 0px' });
  // al entrar o salir de la pantalla cambia cuáles son las más cercanas
  const vista = new IntersectionObserver(repartir);
  cerca.observe(puesto.marco);
  vista.observe(puesto.marco);
  return () => {
    puestos.delete(puesto);
    cerca.disconnect();
    vista.disconnect();
  };
}

export default function Escena<P extends string, S extends Escena3D>({
  lang, partes, cargar, alCrear, titulo, texto, aria, espera, altura, fondo, compacta, children,
}: {
  lang: 'es' | 'en';
  partes: Parte<P>[];
  /** Trae el módulo 3D y devuelve cómo crear la escena. */
  cargar: () => Promise<(montaje: Montaje<P>) => S | null>;
  alCrear?: (escena: S | null) => void;
  titulo?: string;
  texto?: string;
  aria: string;
  espera: string;
  altura: string;
  fondo: CSSProperties['background'];
  /** Solo el recuadro, sin título ni texto (va dentro de otra tarjeta). */
  compacta?: boolean;
  children?: ReactNode;
}) {
  const marco = useRef<HTMLDivElement>(null);
  const contenedor = useRef<HTMLDivElement>(null);
  const etiquetas = useRef<Partial<Record<P, HTMLSpanElement | null>>>({});
  const lineas = useRef<Partial<Record<P, SVGLineElement | null>>>({});
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin3d'>('cargando');
  // la escena no depende de cada render; estas referencias traen siempre la versión al día
  const pedirRef = useRef(cargar);
  const crearRef = useRef(alCrear);
  pedirRef.current = cargar;
  crearRef.current = alCrear;

  useEffect(() => {
    if (!marco.current) return;
    let escena: S | null = null;
    let turno = 0;                 // cada vez que se suelta, lo que venía en camino ya no vale
    const soltar = () => {
      turno++;
      puesto.armada = false;
      escena?.destruir();
      escena = null;
      crearRef.current?.(null);
    };
    const puesto: Puesto = {
      marco: marco.current,
      cerca: false,
      armada: false,
      armar: () => {
        puesto.armada = true;
        const mio = ++turno;
        const vale = () => mio === turno;
        const fallo = () => { if (vale()) { quitar(); soltar(); setEstado('sin3d'); } };
        pedirRef.current()
          .then((crear) => enFila(() => distancia(puesto.marco), async () => {
            if (!vale() || !contenedor.current) return;
            escena = crear({
              contenedor: contenedor.current,
              etiqueta: (p) => etiquetas.current[p] ?? null,
              linea: (p) => lineas.current[p] ?? null,
              pausado,
            });
            if (!escena) { fallo(); return; }
            crearRef.current?.(escena);
            if (await escena.lista && vale()) setEstado('listo');
          }))
          .catch(fallo);
      },
      soltar: () => {
        soltar();
        partes.forEach(({ id }) => {
          etiquetas.current[id]?.style.setProperty('opacity', '0');
          lineas.current[id]?.style.setProperty('opacity', '0');
        });
        setEstado('cargando');
      },
    };
    const quitar = registrar(puesto);
    return () => { quitar(); soltar(); };
    // las partes de cada escena son una lista fija: basta con montarla una vez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (estado === 'sin3d') return null;

  return (
    <div className={compacta ? 'print:hidden' : 'mt-8 print:hidden'}>
      {!compacta && (
        <>
          <p className="font-display text-2xl sm:text-3xl font-normal leading-tight">{titulo}</p>
          <p className="text-sm text-gray-400 leading-relaxed mt-1 max-w-3xl">{texto}</p>
        </>
      )}
      <div
        ref={marco}
        data-sin-disparo
        role="group"
        aria-label={aria}
        className={`relative overflow-hidden rounded-2xl select-none ${compacta ? '' : 'mt-3'} ${altura}`}
        style={{ background: fondo }}
      >
        <div ref={contenedor} className="absolute inset-0" />
        <svg aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none">
          {partes.map((p) => (
            <line
              key={p.id}
              ref={(el) => { lineas.current[p.id] = el; }}
              stroke="rgba(255,226,190,0.6)"
              strokeWidth="1"
              className={p.siempre ? '' : 'hidden sm:block'}
              style={{ opacity: 0 }}
            />
          ))}
        </svg>
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          {partes.map((p) => (
            <span
              key={p.id}
              ref={(el) => { etiquetas.current[p.id] = el; }}
              style={{ opacity: 0 }}
              className={`absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/75 px-2 sm:px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-white ${p.siempre ? '' : 'hidden sm:block'}`}
            >
              {p[lang]}
            </span>
          ))}
        </div>
        {children}
        {estado === 'cargando' && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-slate-300/80 pointer-events-none">
            {espera}
          </p>
        )}
      </div>
    </div>
  );
}
