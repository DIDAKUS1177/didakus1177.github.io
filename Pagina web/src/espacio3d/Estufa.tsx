// La estufa del alto horno en 3D, con botones para saltar entre sus dos fases.
import { useRef, useState } from 'react';
import Escena, { type Parte } from './Escena';
import type { Estufa3D, FaseEstufa, ParteEstufa } from './escenaEstufa';

const PARTES: Parte<ParteEstufa>[] = [
  { id: 'cupula', es: 'Cúpula', en: 'Dome' },
  { id: 'camara', es: 'Cámara de combustión', en: 'Combustion chamber', siempre: true },
  { id: 'enrejado', es: 'Enrejado de ladrillo', en: 'Checker bricks', siempre: true },
  { id: 'quemador', es: 'Quemador', en: 'Burner' },
  { id: 'gas', es: 'Gas de alto horno', en: 'Blast furnace gas' },
  { id: 'aire', es: 'Aire de combustión', en: 'Combustion air' },
  { id: 'caliente', es: 'Aire caliente al horno', en: 'Hot blast to furnace', siempre: true },
  { id: 'frio', es: 'Aire frío', en: 'Cold blast', siempre: true },
  { id: 'humos', es: 'Humos a chimenea', en: 'Flue gas to stack' },
];

const TEXTOS = {
  es: {
    titulo: 'La estufa por dentro',
    texto: 'Trabaja en dos turnos. En el primero quema gas y calienta los ladrillos; en el segundo pasa aire frío por ellos y lo entrega caliente a las toberas. Un alto horno suele tener tres o cuatro para alternarlas. Temperaturas ilustrativas.',
    aria: 'Estufa de alto horno en 3D: cortada por la mitad, alterna entre quemar gas para calentar los ladrillos y soplar aire a través de ellos',
    espera: 'Encendiendo la estufa…',
    gas: 'En gas', viento: 'En viento', cupula: 'Cúpula', humos: 'Humos', aire: 'Aire caliente',
    fase: {
      gas: 'El gas quema, los humos bajan por el enrejado y el ladrillo guarda el calor',
      viento: 'El aire frío sube por el ladrillo caliente y sale hacia el alto horno',
      cambio: 'Cambio de válvulas',
    },
  },
  en: {
    titulo: 'Inside the stove',
    texto: 'It works in two turns. First it burns gas and heats the bricks; then cold air goes through them and leaves hot for the tuyeres. A blast furnace usually has three or four, taking turns. Illustrative temperatures.',
    aria: '3D hot blast stove cut in half, alternating between burning gas to heat the bricks and blowing air through them',
    espera: 'Lighting the stove…',
    gas: 'On gas', viento: 'On blast', cupula: 'Dome', humos: 'Flue gas', aire: 'Hot blast',
    fase: {
      gas: 'Gas burns, the fumes go down through the checkers and the bricks store the heat',
      viento: 'Cold air rises through the hot bricks and leaves for the blast furnace',
      cambio: 'Valve changeover',
    },
  },
};

export default function Estufa({ lang }: { lang: 'es' | 'en' }) {
  const t = TEXTOS[lang];
  const [fase, setFase] = useState<FaseEstufa>('gas');
  const escena = useRef<Estufa3D | null>(null);
  const cupula = useRef<HTMLElement>(null);
  const salida = useRef<HTMLElement>(null);

  return (
    <Escena
      lang={lang}
      partes={PARTES}
      cargar={() => import('./escenaEstufa').then((m) => (montaje) => m.crearEstufa({
        ...montaje,
        alFase: setFase,
        dato: (id) => (id === 'cupula' ? cupula.current : salida.current),
      }))}
      alCrear={(s: Estufa3D | null) => { escena.current = s; }}
      titulo={t.titulo}
      texto={t.texto}
      aria={t.aria}
      espera={t.espera}
      altura="h-[470px] sm:h-[580px]"
      fondo="radial-gradient(45% 55% at 38% 46%, rgba(255,116,32,.17), transparent 70%), radial-gradient(60% 55% at 84% 18%, rgba(86,108,196,.22), transparent 70%), #0a0c14"
    >
      <div className="absolute left-2 top-2 sm:left-3 sm:top-3 flex flex-col items-start gap-1.5">
        <div className="flex rounded-full border border-white/15 bg-slate-950/85 p-0.5">
          {(['gas', 'viento'] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={fase === f}
              onClick={() => escena.current?.fase(f)}
              className={`rounded-full px-3 py-1 text-[11px] sm:text-xs font-bold transition-colors ${
                fase === f ? (f === 'gas' ? 'bg-orange-400 text-slate-950' : 'bg-sky-400 text-slate-950') : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {t[f]}
            </button>
          ))}
        </div>
        <p className="rounded-lg bg-slate-950/75 px-2 py-1 text-[10px] sm:text-xs leading-relaxed text-slate-300">
          {t.cupula} <b ref={cupula} className="text-white tabular-nums">…</b>
          <br />
          {fase === 'viento' ? t.aire : t.humos} <b ref={salida} className="text-white tabular-nums">…</b>
        </p>
      </div>
      <p className="absolute inset-x-2 bottom-2 mx-auto w-fit max-w-[calc(100%-1rem)] rounded-lg bg-slate-950/85 px-3 py-1.5 text-center text-[11px] sm:text-xs text-slate-100 pointer-events-none">
        {t.fase[fase]}
      </p>
    </Escena>
  );
}
