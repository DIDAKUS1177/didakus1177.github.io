// El armazón del sitio: qué página se ve, el idioma, la pausa y la nave.
// Las páginas viven en su propio archivo y se piden en paginas.ts.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MotionConfig } from 'motion/react';
import Aviso from './Aviso';
import Barra from './Barra';
import Flotante from './Flotante';
import { FondoEspacial } from './FondoEspacial';
import Pie from './Pie';
import { irA, planetaDeProyecto } from './espacio3d/destinos';
import { Movimiento } from './movimiento';
import { traer, vista } from './paginas';
import { FICHAS, Navegar, SITIO, direccion, leerLugar, type Idioma, type Lugar } from './rutas';

const navegador = typeof window !== 'undefined';
const quieto = () => document.documentElement.dataset.movimiento === 'off';

/** Lo que el visitante dejó escogido la última vez. */
const guardado = (clave: string) => {
  if (!navegador) return null;
  try { return localStorage.getItem(clave); } catch { return null; }
};
const guardar = (clave: string, valor: string) => {
  try { localStorage.setItem(clave, valor); } catch { /* sin almacenamiento */ }
};

/** Si el idioma venía escrito en la dirección, cambia con la página: el enlace copiado abre lo que se ve. */
function idiomaEnLaDireccion(lang: string) {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('lang') || url.searchParams.get('lang') === lang) return;
  url.searchParams.set('lang', lang);
  window.history.replaceState(window.history.state, '', url);
}

/** Lo que la dirección le pide a la página (un país, un tema), sin contar el idioma. */
function consultaActual() {
  const q = new URLSearchParams(window.location.search);
  q.delete('lang');
  return q.toString();
}

/** Cambia algo de la página con un paso suave entre lo de antes y lo nuevo. */
function conPaso(cambio: () => void) {
  if (quieto() || !document.startViewTransition || document.hidden) flushSync(cambio);
  else document.startViewTransition(() => flushSync(cambio));
}

/** Baja hasta un punto de la página. Las tarjetas de proyectos se marcan al llegar. */
function bajarA(ancla?: string, suave = false) {
  const el = ancla ? document.getElementById(ancla) : null;
  if (!el) { window.scrollTo({ top: 0, behavior: 'instant' }); return; }
  const proyecto = ancla?.match(/^proyecto-(\d+)$/)?.[1];
  if (proyecto) { irA(ancla!, planetaDeProyecto(proyecto)?.color ?? '#38bdf8', suave); return; }
  el.scrollIntoView({ behavior: suave && !quieto() ? 'smooth' : 'instant', block: 'start' });
}

export default function App({ inicial }: { inicial: Lugar }) {
  const [lugar, setLugar] = useState(inicial);
  const [lang, setLang] = useState<Idioma>(() => {
    if (navegador) {
      const pedido = new URLSearchParams(window.location.search).get('lang');
      if (pedido === 'en' || pedido === 'es') return pedido;
    }
    return guardado('idioma') === 'en' ? 'en' : 'es';
  });
  // El movimiento va encendido aunque el sistema pida menos: el botón de pausa lo apaga
  const [movimiento, setMovimiento] = useState(() => guardado('movimiento') !== 'off');
  // La nave: quien no la quiera la quita con el cohete de arriba
  const [nave, setNave] = useState(() => guardado('nave') !== 'off');

  const actual = useRef(lugar);
  const pedido = useRef(0);

  const mostrar = useCallback(async (destino: Lugar, alLlegar: () => void) => {
    const mio = ++pedido.current;
    try {
      await traer(destino);
    } catch {
      // hay una versión nueva publicada (o se fue la red): que el navegador la pida entera
      window.location.assign(direccion(destino));
      return;
    }
    if (mio !== pedido.current) return;                // ya pidieron otra
    actual.current = destino;
    conPaso(() => { setLugar(destino); alLlegar(); });
  }, []);

  const ir = useCallback((destino: Lugar) => {
    const a = actual.current;
    if (destino.pagina === a.pagina && destino.nota === a.nota) {
      if ((destino.consulta ?? '') !== consultaActual()) {
        // la página lee lo que se le pide (o que ya no se le pide nada) igual que al volver con "atrás"
        window.history.pushState(null, '', direccion(destino));
        window.dispatchEvent(new PopStateEvent('popstate'));
      } else if (destino.ancla !== a.ancla) window.history.pushState(null, '', direccion(destino));
      actual.current = destino;
      bajarA(destino.ancla, true);
      if (!destino.ancla) {
        window.scrollTo({ top: 0, behavior: quieto() ? 'instant' : 'smooth' });
        document.getElementById('contenido')?.focus({ preventScroll: true });
      }
      return;
    }
    // para volver con "atrás" al mismo punto
    window.history.replaceState({ y: window.scrollY }, '');
    void mostrar(destino, () => window.history.pushState(null, '', direccion(destino)));
  }, [mostrar]);

  // El botón "atrás" del navegador
  useEffect(() => {
    const alVolver = (ev: PopStateEvent) => {
      idiomaEnLaDireccion(document.documentElement.lang);
      const destino = leerLugar(window.location.pathname, window.location.hash);
      const y = (ev.state as { y?: number } | null)?.y;
      const a = actual.current;
      if (destino.pagina === a.pagina && destino.nota === a.nota) { actual.current = destino; return; }
      void mostrar(destino, () => {
        if (y === undefined) return;
        // el alto de la página ya es el de antes: se vuelve al punto exacto
        requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
      });
    };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, [mostrar]);

  // Al cambiar de página se empieza arriba, o en el punto pedido
  const primera = useRef(true);
  useLayoutEffect(() => {
    if (primera.current) {
      primera.current = false;
      if (inicial.ancla) bajarA(inicial.ancla);
      return;
    }
    bajarA(lugar.ancla);
    // el foco pasa a la página nueva: así el lector de pantalla empieza por ella
    document.getElementById('contenido')?.focus({ preventScroll: true });
  }, [lugar, inicial.ancla]);

  // Título de la pestaña y datos para los buscadores
  useEffect(() => {
    if (lugar.pagina !== 'notas') {                    // cada nota pone los suyos
      const { titulo, descripcion } = FICHAS[lugar.pagina][lang];
      document.title = titulo;
      document.querySelector('meta[name="description"]')?.setAttribute('content', descripcion);
    }
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', SITIO + direccion({ pagina: lugar.pagina, nota: lugar.nota }));
  }, [lugar, lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    guardar('idioma', lang);
    idiomaEnLaDireccion(lang);
    window.dispatchEvent(new Event('idioma'));         // la nave lo oye para sus textos
  }, [lang]);
  useEffect(() => {
    document.documentElement.dataset.movimiento = movimiento ? 'on' : 'off';
    guardar('movimiento', movimiento ? 'on' : 'off');
  }, [movimiento]);
  useEffect(() => guardar('nave', nave ? 'on' : 'off'), [nave]);

  const Vista = vista(lugar.pagina);
  const alternar = () => setMovimiento((m) => !m);

  return (
    <Navegar.Provider value={ir}>
      <MotionConfig reducedMotion={movimiento ? 'never' : 'always'}>
        {/* los juegos y los mapas traen lo suyo y al leer una nota la nave pasaría por encima del texto */}
        <FondoEspacial nave={nave && !['horno', 'nave', 'mundo', 'mapas'].includes(lugar.pagina) && !lugar.nota} calma={lugar.pagina === 'notas' || lugar.pagina === 'mapas'} />
        <div className="min-h-screen text-brand-white selection:bg-brand selection:text-white">
          <a href="#contenido" onClick={(ev) => { ev.preventDefault(); document.getElementById('contenido')?.focus(); }} className="sr-only focus:not-sr-only focus:fixed! focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-white focus:px-5! focus:py-2.5! focus:text-sm focus:font-semibold focus:text-gray-900">
            {lang === 'es' ? 'Saltar al contenido' : 'Skip to content'}
          </a>
          <Barra
            lugar={lugar}
            lang={lang}
            onIdioma={() => setLang((l) => (l === 'es' ? 'en' : 'es'))}
            movimiento={movimiento}
            onMovimiento={alternar}
            nave={nave}
            onNave={() => setNave((n) => !n)}
          />
          <main id="contenido" tabIndex={-1} className={`outline-none! ${lugar.pagina === 'home' ? '' : 'pt-16'}`}>
            <Movimiento.Provider value={{ va: movimiento, cambiar: alternar }}>
              {Vista && <Aviso lang={lang} lugar={lugar}><Vista lang={lang} lugar={lugar} /></Aviso>}
            </Movimiento.Provider>
          </main>
          <Pie lang={lang} />
          <Flotante lang={lang} lugar={lugar} />
        </div>
      </MotionConfig>
    </Navegar.Provider>
  );
}
