// El botón para escribir por WhatsApp, igual en todas las páginas, con el mensaje
// ya empezado según de dónde salga.
import { useState, type ReactNode } from 'react';
import { siWhatsapp } from 'simple-icons';
import { enlaceWhatsApp, lineaCercana, type Linea } from './contacto';

export const IconoWhatsApp = ({ size = 20, className = '' }: { size?: number; className?: string }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={`shrink-0 ${className}`} aria-hidden="true">
    <path d={siWhatsapp.path} fill="currentColor" />
  </svg>
);

/** La línea más cercana a quien visita; no cambia mientras la página está abierta. */
export const useLineaCercana = () => useState(lineaCercana)[0];

export function BotonWhatsapp({ mensaje, children, linea, tamano = 'normal', className = '' }: {
  mensaje: string;
  children: ReactNode;
  linea?: Linea;
  tamano?: 'normal' | 'grande';
  className?: string;
}) {
  const cercana = useLineaCercana();
  return (
    <a
      href={enlaceWhatsApp(mensaje, linea ?? cercana)}
      target="_blank"
      rel="noopener noreferrer"
      className={`boton-whatsapp inline-flex items-center justify-center gap-2.5 rounded-full font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-0.5 active:translate-y-0 ${
        tamano === 'grande' ? 'px-4 py-3.5 text-[15px] sm:px-6 sm:text-base' : 'px-5 py-2.5 text-sm'
      } ${className}`}
    >
      <IconoWhatsApp size={tamano === 'grande' ? 21 : 18} />
      <span>{children}</span>
    </a>
  );
}
