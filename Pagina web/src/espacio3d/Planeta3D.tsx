// Un planeta 3D pequeño. Carga el motor 3D cuando el navegador está libre;
// mientras tanto (o si no hay WebGL) se ve lo que se le pase como hijo.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CuerpoId } from './cuerpos';
import { mostrada } from './fila';

export default function Planeta3D({ cuerpo, className = '', children }: {
  cuerpo: CuerpoId;
  className?: string;
  children?: ReactNode;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    let vivo = true;
    let quitar: (() => void) | null = null;
    const cargar = () => {
      mostrada
        .then(() => import('./estudio'))
        .then(({ retratar }) => {
          if (!vivo || !lienzo.current) return;
          quitar = retratar(lienzo.current, cuerpo, () => { if (vivo) setListo(true); });
        })
        .catch(() => {});
    };
    const conEspera = typeof window.requestIdleCallback === 'function';
    const id = conEspera ? window.requestIdleCallback(cargar, { timeout: 2000 }) : window.setTimeout(cargar, 500);
    return () => {
      vivo = false;
      if (conEspera) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      quitar?.();
      setListo(false);
    };
  }, [cuerpo]);

  return (
    <span aria-hidden="true" className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {!listo && children}
      <canvas
        ref={lienzo}
        className={`absolute inset-0 w-full h-full transition-opacity duration-700 ${listo ? 'opacity-100' : 'opacity-0'}`}
      />
    </span>
  );
}
