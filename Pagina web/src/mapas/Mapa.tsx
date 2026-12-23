// La escena 3D dentro de la página: la crea, le pasa lo que hay que ver y pone los rótulos encima.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import type { Idioma } from '../rutas';
import type { Ancla, Escena, Margen, Pintura } from './escena';
import type { Detalle, Territorio } from './geografia';

export type Rotulo = { clave: string; ancla: Ancla; titulo: string; valor?: string; tenue?: boolean };

type Props = {
  lang: Idioma;
  territorio: Territorio | null;
  pintura: Pintura | null;
  region: number | null;
  detalle: Detalle | null;
  elegido: number | null;
  cifra: boolean;
  porRegiones: boolean;
  /** Lo que tapan la barra y los paneles. */
  margen: Margen;
  rotulos: Rotulo[];
  /** Qué dice el rótulo del municipio señalado. */
  describir: (i: number) => Omit<Rotulo, 'clave' | 'ancla'>;
  alSenalar: (i: number | null) => void;
  alElegir: (i: number | null) => void;
  mando: RefObject<Escena | null>;
  descripcion: string;
  /** No llegaron los datos: lo dice la página, y aquí ya no se espera nada. */
  sinDatos: boolean;
};

const enPausa = () => document.documentElement.dataset.movimiento === 'off';

export function Mapa({ lang, territorio, pintura, region, detalle, elegido, cifra, porRegiones, margen, rotulos, describir, alSenalar, alElegir, mando, descripcion, sinDatos }: Props) {
  const es = lang === 'es';
  const marco = useRef<HTMLDivElement>(null);
  const [escena, setEscena] = useState<Escena | null>(null);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'sin3d' | 'falla'>('cargando');
  const [senalado, setSenalado] = useState<number | null>(null);
  const elementos = useRef(new Map<string, HTMLElement>());
  const lista = useRef<{ clave: string; ancla: Ancla }[]>([]);
  const avisos = useRef({ alSenalar, alElegir });
  avisos.current = { alSenalar, alElegir };

  useEffect(() => {
    let vivo = true;
    let nueva: Escena | null = null;
    import('./escena').then(({ crearEscena }) => {
      if (!vivo || !marco.current) return;
      nueva = crearEscena({
        contenedor: marco.current,
        rotulos: function* () {
          for (const { clave, ancla } of lista.current) {
            const el = elementos.current.get(clave);
            if (el) yield [el, ancla];
          }
        },
        alSenalar: (i) => { setSenalado(i); avisos.current.alSenalar(i); },
        alElegir: (i) => avisos.current.alElegir(i),
        alListo: () => setEstado('listo'),
        alPerder: (perdido) => setEstado(perdido ? 'falla' : 'listo'),
        quieto: enPausa,
        encima: () => Array.from(marco.current?.closest('section')?.querySelectorAll('[data-encima]') ?? [], (x: Element) => x.getBoundingClientRect()),
      });
      mando.current = nueva;
      setEscena(nueva);
      if (!nueva) setEstado('sin3d');
    }).catch(() => { if (vivo) setEstado('falla'); });
    return () => { vivo = false; mando.current = null; nueva?.destruir(); };
  }, [mando]);

  // El orden importa: primero el país, luego la región y al final lo que se pinta
  useEffect(() => { escena?.margen(margen); }, [escena, margen]);
  useEffect(() => { if (escena && territorio) { setSenalado(null); escena.pais(territorio); } }, [escena, territorio]);
  useEffect(() => { if (escena && territorio) escena.region(region, detalle); }, [escena, territorio, region, detalle]);
  useEffect(() => { if (escena && territorio && pintura) escena.mostrar(pintura); }, [escena, territorio, pintura]);
  useEffect(() => { if (escena && territorio) escena.elegir(elegido); }, [escena, territorio, elegido, detalle]);
  useEffect(() => { escena?.cifra(cifra); }, [escena, cifra]);
  useEffect(() => { escena?.porRegiones(porRegiones); }, [escena, porRegiones]);
  useEffect(() => { escena?.repintar(); });

  const vistos: Rotulo[] = [
    ...(senalado !== null && territorio && senalado < territorio.municipios.codigo.length
      ? [{ clave: 'senalado', ancla: { municipio: senalado }, ...describir(senalado) }] : []),
    ...rotulos,
  ];
  useLayoutEffect(() => { lista.current = vistos.map(({ clave, ancla }) => ({ clave, ancla })); });

  const boton = 'grid size-11 place-items-center text-gray-300 transition-colors hover:bg-white/10 hover:text-white';
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div ref={marco} className="absolute inset-0" role="img" aria-label={descripcion} />
      {estado === 'listo' && vistos.map(({ clave, titulo, valor, tenue }) => (
        <div
          key={clave}
          aria-hidden="true"
          ref={(el) => { if (el) elementos.current.set(clave, el); else elementos.current.delete(clave); }}
          className={`pointer-events-none absolute left-0 top-0 max-w-[15rem] whitespace-nowrap text-center opacity-0 transition-opacity duration-200 ${
            clave === 'senalado' ? 'z-10 rounded-lg border border-white/20 bg-[#0b1020]/95 px-3 py-1.5 shadow-xl'
              : tenue ? 'text-gray-200 [text-shadow:0_0_2px_#05070f,0_0_4px_#05070f,0_0_8px_#05070f,0_0_8px_#05070f]' : 'rounded-lg bg-[#05070f]/80 px-2 py-0.5'}`}
        >
          <span className={`block truncate leading-tight ${clave === 'senalado' ? 'text-sm font-medium text-white' : tenue ? 'text-[11.5px]' : 'text-[13px] text-white'}`}>{titulo}</span>
          {valor && <span className={`block text-xs tabular-nums ${tenue ? 'text-gray-400' : 'text-gray-300'}`}>{valor}</span>}
        </div>
      ))}

      {/* están desde el principio, aunque no se vean, porque el encuadre cuenta con el lugar que ocupan */}
      <div data-encima className={`glass absolute right-3 top-3 z-10 flex flex-col overflow-hidden rounded-xl lg:bottom-4 lg:right-[404px] lg:top-auto ${estado === 'listo' ? '' : 'invisible'}`}>
        <button type="button" className={boton} aria-label={es ? 'Acercar' : 'Zoom in'} title={es ? 'Acercar' : 'Zoom in'} onClick={() => mando.current?.acercar(0.66)}><Plus size={19} aria-hidden="true" /></button>
        <button type="button" className={boton} aria-label={es ? 'Alejar' : 'Zoom out'} title={es ? 'Alejar' : 'Zoom out'} onClick={() => mando.current?.acercar(1.5)}><Minus size={19} aria-hidden="true" /></button>
        <button type="button" className={boton} aria-label={es ? 'Volver a centrar el mapa' : 'Re-center the map'} title={es ? 'Volver a centrar el mapa' : 'Re-center the map'} onClick={() => mando.current?.verTodo()}><Maximize size={17} aria-hidden="true" /></button>
      </div>

      {estado !== 'listo' && !(sinDatos && estado === 'cargando') && (
        <p className="absolute inset-0 grid place-items-center px-8 text-center text-gray-400" style={{ paddingLeft: margen.izq + 32, paddingRight: margen.der + 32 }}>
          <span className={estado === 'cargando' ? 'animate-pulse' : 'max-w-sm'}>
            {estado === 'cargando' ? (es ? 'Armando el relieve…' : 'Building the terrain…')
              : estado === 'sin3d' ? (es ? 'Este navegador no puede dibujar el mapa en 3D. Las cifras y las listas funcionan igual.' : 'This browser cannot draw the 3D map. The figures and lists still work.')
              : (es ? 'No se pudo cargar el mapa. Recarga la página para intentarlo otra vez.' : 'The map could not be loaded. Reload the page to try again.')}
          </span>
        </p>
      )}
    </div>
  );
}
