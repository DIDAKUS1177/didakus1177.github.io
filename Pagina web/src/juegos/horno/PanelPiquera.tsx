// Los paneles de la piquera: cuándo perforarla, qué va saliendo y cuándo taparla.
import { Drill, ShieldCheck } from 'lucide-react';
import { porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import type { Resultado } from './balance';
import type { Aviso } from './escena';
import { ESCORIA } from './Informe';
import { Boton, VIDRIO, num } from './piezas';
import { ABRIR, DESBORDE, LARGO_PIQUERA, LISTA, TAPAR } from './tiempos';

const ABAJO = `absolute inset-x-3 bottom-3 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:p-5 ${VIDRIO}`;

export default function PanelPiquera({ lang, paso, aviso, r, onPerforar, onTapar }: {
  lang: Idioma; paso: 'lleno' | 'perforar' | 'colar' | 'tapar'; aviso: Aviso; r: Resultado; onPerforar: () => void; onTapar: () => void;
}) {
  const es = lang === 'es';
  const { nivel, sopla, perfora } = aviso;

  if (paso === 'lleno' || paso === 'perforar') return (
    <div data-tapa="aba" className={`${ABAJO} flex items-center gap-5 sm:w-[min(38rem,94vw)]`}>
      <Nivel nivel={nivel} franja={ABRIR} lang={lang} />
      {paso === 'lleno' ? (
        <div>
          <p className="text-[15px] leading-relaxed">
            {nivel < ABRIR[0]
              ? (es ? 'El crisol se está llenando. Espera a que el nivel entre en la franja verde.' : 'The hearth is filling. Wait until the level reaches the green band.')
              : nivel <= ABRIR[1]
                ? (es ? 'Está lleno. Manda la perforadora antes de que la escoria llegue a las toberas.' : 'It is full. Send in the drill before the slag reaches the tuyeres.')
                : (es ? '¡La escoria está por tapar las toberas!' : 'The slag is about to block the tuyeres!')}
          </p>
          <Boton onClick={onPerforar} className={`mt-3 ${nivel >= ABRIR[0] ? 'ilu-pulso-boton' : ''}`}><Drill size={16} /> {es ? 'Perforar la piquera' : 'Drill the taphole'}</Boton>
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-relaxed">{perfora > 0
            ? (es ? 'La barra gira y golpea para atravesar la arcilla. Cuando toque el metal, la máquina se devuelve.' : 'The rod turns and hammers its way through the clay. When it reaches the metal, the machine pulls back.')
            : (es ? 'La perforadora gira sobre su columna hasta quedar frente a la piquera.' : 'The drill swings on its post until it faces the taphole.')}</p>
          <p className="mt-3 flex justify-between text-[12.5px] text-gray-300">
            {es ? 'Arcilla perforada' : 'Clay drilled'}
            <b className="font-semibold tabular-nums text-white">{num(perfora * LARGO_PIQUERA, 1)} {es ? 'de' : 'of'} {num(LARGO_PIQUERA, 1)} m</b>
          </p>
          <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-[#ff9d45] transition-[width] duration-150" style={{ width: `${100 * perfora}%` }} /></span>
        </div>
      )}
    </div>
  );

  if (r.estado === 'helado') return (
    <p data-tapa="aba" className={`${ABAJO} text-[15px] leading-relaxed sm:w-[min(38rem,94vw)]`}>
      {es ? 'La piquera está abierta y no sale nada. El crisol se heló: al horno le faltó coque para mantener el calor.' : 'The taphole is open and nothing comes out. The hearth froze: the furnace did not have enough coke to stay hot.'}
    </p>
  );

  const vacio = nivel <= TAPAR;
  const sopla2 = sopla > 0.3;
  return (
    <div data-tapa="aba" className={`${ABAJO} grid gap-x-8 gap-y-3.5 sm:w-[min(56rem,94vw)] md:grid-cols-[1fr_1.15fr] md:items-center`}>
      <div className="flex items-center gap-4">
        <Nivel nivel={nivel} franja={[0.05, TAPAR]} lang={lang} />
        <div className="min-w-0">
          <p className="text-[14.5px] leading-relaxed sm:text-[15px]">
            {paso === 'tapar'
              ? (es ? 'La taponadora se aprieta contra la piquera y le mete la arcilla con un pistón.' : 'The mud gun presses against the taphole and rams the clay in with a piston.')
              : sopla2
                ? (es ? '¡Ya está soplando gas! Tápala antes de que se dañe.' : 'It is blowing gas! Plug it before it gets damaged.')
                : vacio
                  ? (es ? 'Ya casi no queda líquido. Tapa la piquera.' : 'There is hardly any liquid left. Plug the taphole.')
                  : (es ? 'El arrabio sale por la piquera y la escoria por otra boca, más arriba. Tapa cuando el crisol quede casi vacío.' : 'The iron leaves through the taphole and the slag through its own notch, higher up. Plug it when the hearth is almost empty.')}
          </p>
          <Boton onClick={onTapar} disabled={paso === 'tapar' || aviso.corre < LISTA} segundo={!vacio} className={`mt-2.5 ${vacio && paso === 'colar' ? 'ilu-pulso-boton' : ''}`}>
            <ShieldCheck size={16} /> {es ? 'Tapar con la taponadora' : 'Plug with the mud gun'}
          </Boton>
        </div>
      </div>
      <Analisis lang={lang} r={r} />
    </div>
  );
}

/** El nivel del crisol, con la franja en la que toca actuar. */
function Nivel({ nivel, franja, lang }: { nivel: number; franja: readonly [number, number]; lang: Idioma }) {
  const y = (v: number) => `${Math.min(100, (v / DESBORDE) * 100)}%`;
  return (
    <span role="img" aria-label={`${lang === 'es' ? 'Nivel del crisol' : 'Hearth level'} ${Math.round(nivel * 100)}${porciento(lang)}`} className="relative h-28 w-9 shrink-0 overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/20">
      <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(to_top,#ff7a1c,#ffd277)]" style={{ height: y(nivel) }} />
      <span className="absolute inset-x-0 border-y-2 border-[#4be3ad] bg-[#4be3ad]/25" style={{ bottom: y(franja[0]), height: `calc(${y(franja[1])} - ${y(franja[0])})` }} />
    </span>
  );
}

/** Mientras cuela, los resultados del laboratorio van llegando de a uno. */
function Analisis({ lang, r }: { lang: Idioma; r: Resultado }) {
  const es = lang === 'es';
  const metal = (['Fe', 'C', 'Si', 'Mn', 'P', 'S'] as const).map((e) => [e, num(r.arrabio.pct[e], e === 'P' || e === 'S' ? 3 : 2)] as const);
  const caja = (titulo: string, datos: readonly (readonly [string, string])[], desde: number) => (
    <div>
      <p className="text-[12.5px] text-gray-400">{titulo}</p>
      <dl className="mt-1 flex justify-between gap-1">
        {datos.map(([e, v], i) => (
          <div key={e} className="entra text-center tabular-nums" style={{ animationDelay: `${desde + i * 0.42}s`, animationFillMode: 'both' }}>
            <dt className="text-[12px] text-gray-400">{e}</dt>
            <dd className="text-[14px] font-semibold sm:text-[15px]">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
  return (
    <div className="grid gap-2.5">
      {caja(es ? 'Muestra del arrabio, %' : 'Hot metal sample, %', metal, 0.8)}
      {caja(es ? 'Muestra de la escoria, %' : 'Slag sample, %', ESCORIA.map((x) => [x.f, num(r.escoria.pct[x.e], 1)] as const), 4)}
    </div>
  );
}
