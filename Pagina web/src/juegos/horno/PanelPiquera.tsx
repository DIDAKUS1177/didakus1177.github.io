// Los paneles de la piquera: cuándo perforarla, qué va saliendo y cuándo taparla.
import { Drill, ShieldCheck } from 'lucide-react';
import { porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import { estadoCon, type Resultado } from './balance';
import type { Aviso } from './escena';
import { ESCORIA } from './Informe';
import { Boton, VIDRIO, num } from './piezas';
import { ABRIR, DESBORDE, LARGO_PIQUERA, LISTA, perdidaPor, TAPAR, TOBERAS, TURNO_TOBERA } from './tiempos';

const ABAJO = `absolute inset-x-3 bottom-3 rounded-2xl p-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:p-5 ${VIDRIO}`;

export default function PanelPiquera({ lang, paso, aviso, r, sola, onPerforar, onTapar }: {
  lang: Idioma; paso: 'lleno' | 'perforar' | 'colar' | 'tapar'; aviso: Aviso; r: Resultado; onPerforar: () => void; onTapar: () => void;
  /** Nadie alcanzó a taparla. */
  sola: boolean;
}) {
  const es = lang === 'es';
  const { nivel, sopla, perfora, toberas, quemada, dano } = aviso;

  if (paso === 'lleno' || paso === 'perforar') return (
    <div data-tapa="aba" className={`${ABAJO} flex items-center gap-5 sm:w-[min(38rem,94vw)]`}>
      <Nivel nivel={nivel} franja={ABRIR} lang={lang} peligro />
      {paso === 'lleno' ? (
        <div>
          <p className="text-[15px] leading-relaxed">
            {nivel < ABRIR[0]
              ? (es ? 'El crisol se está llenando. Espera a que el nivel entre en la franja verde.' : 'The hearth is filling. Wait until the level reaches the green band.')
              : nivel <= ABRIR[1]
                ? (es ? 'Está lleno. Manda la perforadora antes de que la escoria llegue a las toberas.' : 'It is full. Send in the drill before the slag reaches the tuyeres.')
                : quemada
                  ? (es ? 'Se quemó una tobera y le está entrando agua al horno. Ya bajaron el viento y viene la perforadora: primero se vacía el crisol y después se para.' : 'A tuyere burned and water is getting into the furnace. The blast has been turned down and the drill is on its way: first the hearth is drained, then the furnace stops.')
                  : toberas
                    ? (es ? '¡La escoria está tapando las toberas! Por ahí ya no entra viento y el horno se enfría.' : 'The slag is blocking the tuyeres! No blast goes in through them and the furnace is cooling down.')
                    : (es ? '¡La escoria está llegando a las toberas! Perfora ya.' : 'The slag is reaching the tuyeres! Drill now.')}
          </p>
          <Toberas lang={lang} tapadas={toberas} quemada={quemada} />
          <Boton onClick={onPerforar} className={`mt-3 ${nivel >= ABRIR[0] ? 'ilu-pulso-boton' : ''}`}><Drill size={16} /> {es ? 'Perforar la piquera' : 'Drill the taphole'}</Boton>
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-relaxed">{quemada
            ? (es ? `Se quemó una tobera: le entra agua al horno y hay que vaciar el crisol antes de parar. Con las ${toberas} tapadas se perdió el calor de ${perdidaPor(toberas)} kg de coque por tonelada.` : `A tuyere burned: water is getting into the furnace and the hearth has to be drained before stopping. With all ${toberas} blocked, the heat of ${perdidaPor(toberas)} kg of coke per tonne was lost.`)
            : toberas > 0
            ? (es ? `La escoria tapó ${toberas} de ${TOBERAS} toberas. El horno perdió el calor de ${perdidaPor(toberas)} kg de coque por tonelada.` : `The slag blocked ${toberas} of ${TOBERAS} tuyeres. The furnace lost the heat of ${perdidaPor(toberas)} kg of coke per tonne.`)
            : perfora > 0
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
      {toberas > 0 && estadoCon(r.coque.sobra + r.coque.perdida) !== 'helado'
        ? (es ? `La piquera está abierta y no sale nada. Con ${toberas} de ${TOBERAS} toberas tapadas faltó viento, y el crisol se heló.` : `The taphole is open and nothing comes out. With ${toberas} of ${TOBERAS} tuyeres blocked there was too little blast, and the hearth froze.`)
        : (es ? 'La piquera está abierta y no sale nada. El crisol se heló: al horno le faltó calor para mantenerlo líquido.' : 'The taphole is open and nothing comes out. The hearth froze: the furnace did not have enough heat to keep it liquid.')}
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
              ? sola
                ? (es ? 'Nadie la tapó a tiempo. El turno la cierra mientras sopla gas.' : 'Nobody plugged it in time. The crew is closing it while it blows gas.')
                : dano > 0
                  ? (es ? 'El gas dejó la piquera más ancha y la arcilla se sale. Hay que empujar más para que selle.' : 'The gas left the taphole wider and the clay leaks out. It takes a longer push to seal it.')
                  : (es ? 'La taponadora se aprieta contra la piquera y le mete la arcilla con un pistón.' : 'The mud gun presses against the taphole and rams the clay in with a piston.')
              : dano > 0.3
                ? (es ? '¡El gas está agrandando la piquera y riega metal por el piso! Tápala ya.' : 'The gas is widening the taphole and spraying metal over the floor! Plug it now.')
                : sopla2
                ? (es ? '¡Ya sale puro gas con chispas! Tápala antes de que la dañe.' : 'Only gas and sparks are coming out! Plug it before it does damage.')
                : vacio
                  ? (es ? 'Ya casi no queda líquido. Tapa la piquera.' : 'There is hardly any liquid left. Plug the taphole.')
                  : (es ? 'El arrabio sale por la piquera y la escoria por otra boca, más arriba. Tapa cuando el crisol quede casi vacío.' : 'The iron leaves through the taphole and the slag through its own notch, higher up. Plug it when the hearth is almost empty.')}
          </p>
          {dano > 0 && (
            <span className="mt-2 flex items-center gap-2.5 text-[12.5px] text-gray-300">
              {es ? 'Desgaste de la piquera' : 'Taphole wear'}
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-[#ff8a75] transition-[width] duration-150" style={{ width: `${100 * dano}%` }} /></span>
            </span>
          )}
          <Boton onClick={onTapar} disabled={paso === 'tapar' || aviso.corre < LISTA} segundo={!vacio} className={`mt-2.5 ${vacio && paso === 'colar' ? 'ilu-pulso-boton' : ''}`}>
            <ShieldCheck size={16} /> {es ? 'Tapar con la taponadora' : 'Plug with the mud gun'}
          </Boton>
        </div>
      </div>
      <Analisis lang={lang} r={r} />
    </div>
  );
}

/** Las nueve toberas vistas de frente: encendida la que sopla, apagada la que tapó la escoria y roja la que se quemó. */
function Toberas({ lang, tapadas, quemada }: { lang: Idioma; tapadas: number; quemada: boolean }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-gray-300">
      <span aria-hidden="true" className="inline-flex gap-1">
        {TURNO_TOBERA.map((_, k) => TOBERAS - 1 - k).map((i) => (
          <span key={i} className={`h-2.5 w-2.5 rounded-full transition-colors duration-300 ${quemada && i === 0 ? 'bg-[#ff5a47]' : TURNO_TOBERA.indexOf(i) < tapadas ? 'bg-white/10 ring-1 ring-white/30' : 'bg-[#ffc46b]'}`} />
        ))}
      </span>
      {TOBERAS - tapadas} {lang === 'es' ? `de ${TOBERAS} toberas soplan` : `of ${TOBERAS} tuyeres blowing`}
    </p>
  );
}

/** El nivel del crisol, con la franja en la que toca actuar y, en rojo, la altura de las toberas. */
function Nivel({ nivel, franja, lang, peligro }: { nivel: number; franja: readonly [number, number]; lang: Idioma; peligro?: boolean }) {
  const y = (v: number) => `${Math.min(100, (v / DESBORDE) * 100)}%`;
  return (
    <span role="img" aria-label={`${lang === 'es' ? 'Nivel del crisol' : 'Hearth level'} ${Math.round(nivel * 100)}${porciento(lang)}`} className="relative h-28 w-9 shrink-0 overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/20">
      <span className="absolute inset-x-0 bottom-0 bg-[linear-gradient(to_top,#ff7a1c,#ffd277)]" style={{ height: y(nivel) }} />
      {peligro && <span className="absolute inset-x-0 top-0 bg-[#ff5a47]/35" style={{ bottom: y(franja[1]) }} />}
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
