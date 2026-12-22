// Un enlace a otra página del sitio. Es un enlace de verdad (se puede copiar, abrir en
// otra pestaña o seguir sin JavaScript), pero al tocarlo cambia la página sin recargar.
import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { direccion, useIr, type Lugar } from './rutas';

export default function Enlace({ a, onClick, ...resto }: { a: Lugar } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  const ir = useIr();
  const alTocar = (ev: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(ev);
    // con Ctrl, Mayús o el botón del medio, que el navegador haga lo suyo
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    ir(a);
  };
  return <a href={direccion(a)} onClick={alTocar} {...resto} />;
}
