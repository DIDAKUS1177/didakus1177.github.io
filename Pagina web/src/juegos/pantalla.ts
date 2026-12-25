// Lo que comparten los juegos: pantalla completa dentro de la página, salir con
// "atrás" o con Escape, y los récords guardados en el navegador.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

/** El segundo toque de un doble toque en "Salir" caería en lo que hay debajo: en el celular, el logo, que lleva al inicio. */
function sinClics(ms: number) {
  const parar = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); };
  window.addEventListener('click', parar, true);
  window.setTimeout(() => window.removeEventListener('click', parar, true), ms);
}

/** Mientras se juega, la página de atrás no se mueve ni se dibuja (ver .jugando en index.css). */
export function useJuegoAbierto(marco: RefObject<HTMLElement | null>) {
  const [abierto, setAbierto] = useState(false);
  const puesto = useRef(false);
  const antes = useRef<Element | null>(null);           // desde dónde se abrió

  useEffect(() => {
    document.documentElement.classList.toggle('jugando', abierto);
    return () => document.documentElement.classList.remove('jugando');
  }, [abierto]);

  useEffect(() => {
    const juego = marco.current;
    if (!abierto || !juego) return;
    // la página tapada queda fuera del teclado y de los lectores de pantalla
    const fuera: Element[] = [];
    for (let e: Element = juego; e.parentElement && e !== document.body; e = e.parentElement) {
      for (const h of e.parentElement.children) if (h !== e && !h.hasAttribute('inert')) { h.setAttribute('inert', ''); fuera.push(h); }
    }
    juego.focus({ preventScroll: true });
    return () => {
      fuera.forEach((h) => h.removeAttribute('inert'));
      const vuelve = antes.current?.isConnected ? antes.current : juego.querySelector('button');
      if (vuelve instanceof HTMLElement) vuelve.focus({ preventScroll: true });
    };
  }, [abierto, marco]);

  useEffect(() => {
    // "atrás" cierra el juego y deja a la persona en la página
    const alVolver = () => { puesto.current = false; setAbierto(false); };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  const abrir = useCallback(() => {
    antes.current = document.activeElement;
    if (!puesto.current) { window.history.pushState({ juego: true }, ''); puesto.current = true; }
    setAbierto(true);
  }, []);
  const cerrar = useCallback(() => {
    sinClics(450);
    if (puesto.current) window.history.back();
    else setAbierto(false);
  }, []);
  return { abierto, abrir, cerrar };
}

/** Lo guardado en el navegador; lo que falte o no sea del mismo tipo que en `vacio` queda como en `vacio`. */
export function leerGuardado<T extends object>(clave: string, vacio: T): T {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(clave) ?? 'null');
    if (!x || typeof x !== 'object') return vacio;
    const sirve = ([k, v]: [string, unknown]) => v !== null && typeof v === typeof (vacio as Record<string, unknown>)[k] && (typeof v !== 'number' || Number.isFinite(v));
    return { ...vacio, ...Object.fromEntries(Object.entries(x).filter(sirve)) };
  } catch { return vacio; }
}
export const guardarEn = (clave: string, valor: object) => {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento */ }
};
