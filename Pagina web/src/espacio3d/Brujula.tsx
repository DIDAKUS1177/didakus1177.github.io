// La brújula de derechos humanos en 3D de la tarjeta del Risk Compass, con los
// 16 indicadores del tablero y botones para pasar de uno a otro.
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Escena, { type Parte } from './Escena';
import type { Brujula3D, ParteBrujula } from './escenaBrujula';

const PARTES: Parte<ParteBrujula>[] = [
  { id: 'globo', es: '194 países', en: '194 countries' },
  { id: 'rosa', es: '16 indicadores', en: '16 indicators', siempre: true },
  { id: 'alto', es: 'Riesgo muy alto', en: 'Very high risk', siempre: true },
  { id: 'personas', es: 'Titulares de derechos', en: 'Rights holders' },
];

// Los nombres de los indicadores del tablero (sin las calificaciones de ningún país)
const INDICADORES: { es: string; en: string }[] = [
  { es: 'Nivel de vida adecuado', en: 'Adequate standard of living' },
  { es: 'Trabajo infantil', en: 'Child labour' },
  { es: 'Derechos ambientales', en: 'Environmental rights' },
  { es: 'Igualdad y no discriminación en el trabajo', en: 'Equality and non-discrimination at work' },
  { es: 'Trabajo forzoso', en: 'Forced labour' },
  { es: 'Libertad sindical y negociación colectiva', en: 'Freedom of association and collective bargaining' },
  { es: 'Pueblos indígenas', en: 'Indigenous peoples' },
  { es: 'Estabilidad laboral', en: 'Job security' },
  { es: 'Tierra y propiedad', en: 'Land and property' },
  { es: 'Seguridad y salud en el trabajo', en: 'Occupational health and safety' },
  { es: 'Privacidad y datos personales', en: 'Privacy and personal data' },
  { es: 'Seguridad pública', en: 'Public safety and security' },
  { es: 'Remuneración y seguridad social', en: 'Remuneration and social security' },
  { es: 'Violencia y acoso en el trabajo', en: 'Violence and harassment at work' },
  { es: 'Jornada laboral', en: 'Working time' },
  { es: 'Cambio climático', en: 'Climate change' },
];

const NIVELES = [
  { es: 'Bajo', en: 'Low', color: '#2dd4bf' },
  { es: 'Medio', en: 'Medium', color: '#facc15' },
  { es: 'Alto', en: 'High', color: '#fb923c' },
  { es: 'Muy alto', en: 'Very high', color: '#ef4444' },
];

const TEXTOS = {
  es: {
    titulo: 'La brújula del riesgo',
    texto: 'Cada punta de la rosa es uno de los 16 indicadores de derechos humanos del tablero. La aguja los recorre uno por uno y, con cada indicador, el globo sube y se pone rojo donde el riesgo es más alto. Colores ilustrativos: no corresponden a los datos del cliente.',
    aria: 'Brújula en 3D con dieciséis puntas, una por indicador de derechos humanos. La aguja pasa por cada una y un globo hecho de columnas muestra dónde el riesgo es mayor, rodeado por personas tomadas de la mano',
    espera: 'Calibrando la brújula…',
    indicador: 'Indicador',
    anterior: 'Indicador anterior',
    siguiente: 'Indicador siguiente',
    ilustrativo: 'Riesgo ilustrativo',
  },
  en: {
    titulo: 'The risk compass',
    texto: 'Each point of the rose is one of the dashboard’s 16 human rights indicators. The needle goes through them one by one, and with each indicator the globe rises and turns red where the risk is highest. Illustrative colors, not the client’s data.',
    aria: '3D compass with sixteen points, one per human rights indicator. The needle goes through each one and a globe made of columns shows where the risk is highest, surrounded by people holding hands',
    espera: 'Calibrating the compass…',
    indicador: 'Indicator',
    anterior: 'Previous indicator',
    siguiente: 'Next indicator',
    ilustrativo: 'Illustrative risk',
  },
};

export default function Brujula({ lang }: { lang: 'es' | 'en' }) {
  const t = TEXTOS[lang];
  const [indicador, setIndicador] = useState(0);
  const escena = useRef<Brujula3D | null>(null);
  const boton = 'grid h-7 w-7 place-items-center rounded-full border border-white/15 text-slate-100 hover:bg-white/10 transition-colors';

  return (
    <Escena
      lang={lang}
      partes={PARTES}
      cargar={() => import('./escenaBrujula').then((m) => (montaje) => m.crearBrujula({ ...montaje, alIndicador: setIndicador }))}
      alCrear={(s: Brujula3D | null) => { escena.current = s; }}
      titulo={t.titulo}
      texto={t.texto}
      aria={t.aria}
      espera={t.espera}
      altura="h-[430px] sm:h-[580px]"
      fondo="radial-gradient(48% 42% at 50% 34%, rgba(45,212,191,.17), transparent 70%), radial-gradient(65% 55% at 82% 92%, rgba(99,102,241,.2), transparent 70%), #0a0c14"
    >
      <div className="absolute left-2 top-2 sm:left-3 sm:top-3 flex max-w-[min(19rem,calc(100%-1rem))] items-center gap-2 rounded-xl border border-white/15 bg-slate-950/85 p-1.5 pr-2.5">
        <div className="flex shrink-0 flex-col gap-1">
          <button type="button" aria-label={t.anterior} onClick={() => escena.current?.ir(-1)} className={boton}>
            <ChevronLeft size={15} />
          </button>
          <button type="button" aria-label={t.siguiente} onClick={() => escena.current?.ir(1)} className={boton}>
            <ChevronRight size={15} />
          </button>
        </div>
        <p className="min-w-0 leading-snug">
          <span className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-teal-300 tabular-nums">
            {t.indicador} {String(indicador + 1).padStart(2, '0')} / 16
          </span>
          <span className="block text-xs sm:text-sm font-semibold text-white">{INDICADORES[indicador][lang]}</span>
        </p>
      </div>
      <div className="absolute inset-x-2 bottom-2 mx-auto flex w-fit max-w-[calc(100%-1rem)] flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-slate-950/85 px-3 py-1.5 text-[10px] sm:text-xs text-slate-200 pointer-events-none">
        <span className="font-semibold text-slate-400">{t.ilustrativo}</span>
        {NIVELES.map((n) => (
          <span key={n.color} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: n.color }} />
            {n[lang]}
          </span>
        ))}
      </div>
    </Escena>
  );
}
