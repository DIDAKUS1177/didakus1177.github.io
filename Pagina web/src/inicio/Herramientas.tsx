// La tira con el logo de cada herramienta. Se detiene al pasar el mouse por encima.
import type { ReactNode } from 'react';
import { Bot, Boxes, Brain, Database, Smartphone, Workflow } from 'lucide-react';
import {
  siDocker, siFastapi, siFirebase, siGooglecloud, siGooglesheets, siPhp, siPostgresql, siPython, siR, siReact,
} from 'simple-icons';
import type { Idioma } from '../rutas';

const Logo = ({ de }: { de: { path: string; hex: string } }) => (
  <svg viewBox="0 0 24 24" className="h-6 w-6"><path d={de.path} fill={`#${de.hex}`} /></svg>
);
const PowerBI = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="#F2C811">
    <rect x="3" y="12" width="4.5" height="9" rx="1" opacity=".55" />
    <rect x="9.75" y="7" width="4.5" height="14" rx="1" opacity=".8" />
    <rect x="16.5" y="2" width="4.5" height="19" rx="1" />
  </svg>
);
const Tableau = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6">
    {([[12, 4, '#1F3A6B'], [12, 12, '#E97627'], [12, 20, '#1F3A6B'], [4, 12, '#5B879B'], [20, 12, '#5B879B']] as const).map(([x, y, c]) => (
      <path key={`${x}${y}`} d={`M${x - 1} ${y - 3}h2v2h2v2h-2v2h-2v-2H${x - 3}v-2h2z`} fill={c} />
    ))}
  </svg>
);

const HERRAMIENTAS: { nombre: string; icono: ReactNode }[] = [
  { nombre: 'Power BI', icono: <PowerBI /> },
  { nombre: 'SQL', icono: <Database size={24} color="#CC2927" /> },
  { nombre: 'Python', icono: <Logo de={siPython} /> },
  { nombre: 'R', icono: <Logo de={siR} /> },
  { nombre: 'AppSheet', icono: <Smartphone size={24} color="#1A73E8" /> },
  { nombre: 'Power Automate', icono: <Workflow size={24} color="#0B6FDE" /> },
  { nombre: 'Tableau', icono: <Tableau /> },
  { nombre: 'PostgreSQL', icono: <Logo de={siPostgresql} /> },
  { nombre: 'React', icono: <Logo de={siReact} /> },
  { nombre: 'FastAPI', icono: <Logo de={siFastapi} /> },
  { nombre: 'PHP', icono: <Logo de={siPhp} /> },
  { nombre: 'Docker', icono: <Logo de={siDocker} /> },
  { nombre: 'Google Cloud', icono: <Logo de={siGooglecloud} /> },
  { nombre: 'Firebase', icono: <Logo de={siFirebase} /> },
  { nombre: 'Google Sheets', icono: <Logo de={siGooglesheets} /> },
  { nombre: 'Machine Learning', icono: <Brain size={24} color="#7C3AED" /> },
  { nombre: 'AI Agents', icono: <Bot size={24} color="#0EA5E9" /> },
  { nombre: 'Big Data', icono: <Boxes size={24} color="#0F766E" /> },
];

const Tira = ({ copia = false }: { copia?: boolean }) => (
  <ul aria-hidden={copia || undefined} className="flex shrink-0">
    {HERRAMIENTAS.map((h, i) => (
      <li key={h.nombre} className="flex shrink-0 items-center gap-3 pr-12">
        <span aria-hidden="true" style={{ ['--i' as string]: i }} className="bob flex h-11 w-11 items-center justify-center rounded-xl border border-black/10 bg-white shadow-sm">
          {h.icono}
        </span>
        <span className="whitespace-nowrap text-sm font-semibold text-gray-300">{h.nombre}</span>
      </li>
    ))}
  </ul>
);

export default function Herramientas({ lang }: { lang: Idioma }) {
  return (
    <section aria-label={lang === 'es' ? 'Herramientas con las que trabajo' : 'Tools I work with'} className="border-y border-white/10 py-9">
      <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
        <div className="tira flex w-max"><Tira /><Tira copia /></div>
      </div>
    </section>
  );
}
