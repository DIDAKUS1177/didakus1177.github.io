import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

/** Si la pantalla cumple una condición de CSS. Al armar las páginas, sin navegador, dice que sí. */
export function useMedia(consulta: string): boolean {
  return useSyncExternalStore(
    useCallback((avisar: () => void) => {
      const m = window.matchMedia(consulta);
      m.addEventListener('change', avisar);
      return () => m.removeEventListener('change', avisar);
    }, [consulta]),
    () => window.matchMedia(consulta).matches,
    () => true,
  );
}

type Archivo<T> = { clave: string | null; dato: T | null; falla: boolean; reintentar: () => void };

/**
 * Baja un archivo cuando cambia su clave. Mientras llega el nuevo sigue dando el de antes, con su
 * clave, para que la página no quede vacía entre uno y otro.
 */
export function useArchivo<T>(clave: string | null, pedir: () => Promise<T>): Archivo<T> {
  const [listo, setListo] = useState<{ clave: string | null; dato: T | null }>({ clave: null, dato: null });
  const [falla, setFalla] = useState(false);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (clave === null) return;
    let sigue = true;
    setFalla(false);
    pedir().then((dato) => { if (sigue) setListo({ clave, dato }); }, () => { if (sigue) setFalla(true); });
    return () => { sigue = false; };
    // lo que se pide lo dice la clave
  }, [clave, vez]);
  return { ...listo, falla, reintentar: useCallback(() => setVez((v) => v + 1), []) };
}
