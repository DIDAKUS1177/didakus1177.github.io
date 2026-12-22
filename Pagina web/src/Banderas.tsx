// Banderas dibujadas en SVG (Windows no trae los emojis de bandera: muestra las dos
// letras del país). Cada una declara su tamaño y su dibujo; Flag la muestra suelta y
// BanderaMini la incrusta dentro de otro SVG.
import type { ReactNode } from 'react';
import type { Idioma } from './rutas';

const PAIS_EN: Record<string, string> = { 'España': 'Spain', 'México': 'Mexico', 'Colombia': 'Colombia' };
export const nombrePais = (c: string, lang: Idioma) => (lang === 'es' ? c : PAIS_EN[c] ?? c);

const BANDERAS: Record<string, { w: number; h: number; cuerpo: ReactNode }> = {
  'España': {
    w: 90, h: 60,
    cuerpo: (
      <>
        <rect width="90" height="60" fill="#AA151B" />
        <rect y="15" width="90" height="30" fill="#F1BF00" />
      </>
    ),
  },
  'México': {
    w: 105, h: 60,
    cuerpo: (
      <>
        <rect width="105" height="60" fill="#CE1126" />
        <rect width="70" height="60" fill="#FFFFFF" />
        <rect width="35" height="60" fill="#006847" />
        {/* Emblema simplificado: sin él se confunde con la bandera de Italia */}
        <circle cx="52.5" cy="30" r="8.5" fill="none" stroke="#8C6239" strokeWidth="1.8" />
        <path d="M46.5 28.5q6-6.5 12 0-6 5.5-12 0z" fill="#8C6239" />
      </>
    ),
  },
  'Colombia': {
    w: 90, h: 60,
    cuerpo: (
      <>
        <rect width="90" height="60" fill="#CE1126" />
        <rect width="90" height="45" fill="#003893" />
        <rect width="90" height="30" fill="#FCD116" />
      </>
    ),
  },
};

export const Flag = ({ country, lang, className = 'w-9' }: { country: string; lang: Idioma; className?: string }) => {
  const b = BANDERAS[country];
  if (!b) return null;
  const shell = `${className} inline-block rounded-[3px] ring-1 ring-white/25 shadow-sm align-middle`;
  return (
    <svg viewBox={`0 0 ${b.w} ${b.h}`} className={shell} role="img" aria-label={`${lang === 'es' ? 'Bandera de' : 'Flag of'} ${nombrePais(country, lang)}`}>
      {b.cuerpo}
    </svg>
  );
};

// Bandera pequeña para dentro de un <svg> (las placas del mapa), con borde fino.
export const BanderaMini = ({ country, x, y, w }: { country: string; x: number; y: number; w: number }) => {
  const b = BANDERAS[country];
  if (!b) return null;
  const s = w / b.w;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <clipPath id={`bandera-${country}`}><rect width={b.w} height={b.h} rx={4 / s} /></clipPath>
      <g clipPath={`url(#bandera-${country})`}>{b.cuerpo}</g>
      <rect width={b.w} height={b.h} rx={4 / s} fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth={1 / s} />
    </g>
  );
};
