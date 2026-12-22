// La medición de espesores por ultrasonido de la tarjeta de reportes de
// inspección, con la pantalla del equipo y los puntos medidos.
import { useRef, useState } from 'react';
import Escena, { type Parte } from './Escena';
import type { Nivel, ParteEspesor } from './escenaEspesores';

const PARTES: Parte<ParteEspesor>[] = [
  { id: 'sonda', es: 'Sonda de ultrasonido', en: 'Ultrasonic probe', siempre: true },
  { id: 'onda', es: 'Onda y eco', en: 'Wave and echo' },
  { id: 'picadura', es: 'Picadura', en: 'Pit', siempre: true },
  { id: 'corrosion', es: 'Corrosión interna', en: 'Internal corrosion', siempre: true },
  { id: 'original', es: 'Cara interna original', en: 'Original inner face' },
];

const TEXTOS = {
  es: {
    titulo: 'Medición de espesores por ultrasonido',
    texto: 'La sonda envía un pulso que rebota en la cara interna del tubo, y el tiempo que tarda en volver da el espesor. Arrastra la sonda para buscar dónde la corrosión dejó la pared más delgada. Valores ilustrativos.',
    aria: 'Medición de espesores en 3D: una sonda recorre un tubo abierto con corrosión interna y muestra el espesor en cada punto',
    espera: 'Preparando la sonda…',
    senal: 'A-scan', lupa: 'Bajo la sonda', minimo: 'mín. 4.8', arrastra: 'Arrastra la sonda', vuelo: 'ida y vuelta',
    nivel: { bien: 'Dentro del margen', vigilar: 'Hay que vigilar', bajo: 'Bajo el mínimo' },
  },
  en: {
    titulo: 'Ultrasonic thickness measurement',
    texto: 'The probe sends a pulse that bounces off the inner face of the pipe, and the time it takes to come back gives the thickness. Drag the probe to find where corrosion left the thinnest wall. Illustrative values.',
    aria: '3D thickness measurement: a probe moves along a cut-open pipe with internal corrosion and shows the thickness at each point',
    espera: 'Getting the probe ready…',
    senal: 'A-scan', lupa: 'Under the probe', minimo: 'min. 4.8', arrastra: 'Drag the probe', vuelo: 'round trip',
    nivel: { bien: 'Within margin', vigilar: 'Keep an eye on it', bajo: 'Below minimum' },
  },
};

const COLOR: Record<Nivel, string> = {
  bien: 'bg-emerald-400 text-emerald-950',
  vigilar: 'bg-amber-400 text-amber-950',
  bajo: 'bg-red-400 text-red-950',
};

export default function Espesores({ lang }: { lang: 'es' | 'en' }) {
  const t = TEXTOS[lang];
  const [nivel, setNivel] = useState<Nivel>('bien');
  const pantalla = useRef<HTMLCanvasElement>(null);
  const lupa = useRef<HTMLCanvasElement>(null);
  const datos = useRef<Record<string, HTMLElement | null>>({});

  return (
    <Escena
      lang={lang}
      partes={PARTES}
      cargar={() => import('./escenaEspesores').then((m) => (montaje) => m.crearEspesores({
        ...montaje,
        pantalla: () => pantalla.current,
        lupa: () => lupa.current,
        dato: (id) => datos.current[id] ?? null,
        alNivel: setNivel,
      }))}
      titulo={t.titulo}
      texto={t.texto}
      aria={t.aria}
      espera={t.espera}
      altura="h-[500px] sm:h-[600px]"
      fondo="radial-gradient(60% 45% at 50% 66%, rgba(56,140,255,.18), transparent 70%), radial-gradient(55% 50% at 12% 10%, rgba(86,108,196,.2), transparent 70%), #0a0c14"
    >
      {/* La pared ampliada, para ver la onda bajar, rebotar y volver */}
      <div className="absolute left-2 top-2 sm:left-3 sm:top-3 w-[38%] sm:w-[240px] lg:w-[290px] rounded-xl border border-white/15 bg-slate-950/85 p-2 sm:p-2.5 pointer-events-none">
        <p className="text-[10.5px] sm:text-[11.5px] font-bold uppercase tracking-wider text-slate-400">{t.lupa}</p>
        <canvas ref={lupa} aria-hidden="true" className="mt-1 block w-full h-[98px] sm:h-[118px] lg:h-[134px]" />
      </div>

      {/* Pantalla del equipo */}
      <div className="absolute right-2 top-2 sm:right-3 sm:top-3 w-[55%] sm:w-[270px] lg:w-[310px] rounded-xl border border-white/15 bg-slate-950/85 p-2 sm:p-2.5 text-slate-200 pointer-events-none">
        <div className="flex items-center justify-between gap-1">
          <p className="text-[10.5px] sm:text-[11.5px] font-bold uppercase tracking-wider text-slate-400">{t.senal}</p>
          <p className={`rounded-full px-2 py-0.5 text-[10.5px] sm:text-[11.5px] font-bold ${COLOR[nivel]}`}>{t.nivel[nivel]}</p>
        </div>
        <canvas ref={pantalla} aria-hidden="true" className="mt-1 block w-full h-[62px] sm:h-[78px] lg:h-[92px]" />
        <div className="mt-1 flex items-end justify-between gap-2">
          <p className="text-xl sm:text-3xl font-black leading-none tabular-nums text-white">
            <span ref={(el) => { datos.current.mm = el; }}>…</span>
            <span className="ml-1 text-xs font-semibold text-slate-400">mm</span>
          </p>
          <p className="hidden sm:block text-right text-[11.5px] leading-tight text-slate-400 tabular-nums">
            {t.vuelo} <span ref={(el) => { datos.current.us = el; }}>…</span> µs<br />v = 5920 m/s · {t.minimo} mm
          </p>
        </div>
      </div>

      {/* Lo medido en cada punto, como llegaría al informe */}
      <div className="absolute inset-x-2 bottom-2 flex flex-col items-center gap-1.5 pointer-events-none">
        <p className="rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[11px] sm:text-xs text-slate-300">{t.arrastra}</p>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1">
          {Array.from({ length: 8 }, (_, i) => (
            <p
              key={i}
              className="rounded-lg border border-white/15 bg-slate-950/85 px-2 py-1 text-center text-[11px] sm:text-xs text-slate-400 tabular-nums data-[nivel=bien]:border-emerald-400/60 data-[nivel=vigilar]:border-amber-400/70 data-[nivel=bajo]:border-red-400 data-[nivel=bajo]:bg-red-950/85"
            >
              P{i + 1} <b ref={(el) => { datos.current[`p${i}`] = el; }} className="text-white">…</b>
            </p>
          ))}
        </div>
      </div>
    </Escena>
  );
}
