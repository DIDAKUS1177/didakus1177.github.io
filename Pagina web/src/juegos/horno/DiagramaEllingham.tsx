// El diagrama de Ellingham con la temperatura del arrabio marcada: a cuáles óxidos les puede quitar
// el oxígeno el carbono, cuáles se quedan en la escoria y por qué el gas necesita CO de sobra.
import { useRef, useState, type PointerEvent } from 'react';
import { porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import type { Resultado } from './balance';
import { coPorCo2, DESDE, energiaLibre, OXIDOS, puede, type Linea, type Oxido } from './ellingham';
import { num } from './piezas';

/** Los mismos del balance: azul la reducción directa y naranja la indirecta. */
const CARBONO = '#4f8fe0', GAS = '#ea7c33';
const NOMBRE: Record<Linea, string> = {
  carbono: 'C → CO', gas: 'CO → CO₂', FeO: 'FeO', P2O5: 'P₂O₅', MnO: 'MnO', SiO2: 'SiO₂', MgO: 'MgO', Al2O3: 'Al₂O₃', CaO: 'CaO',
};
/** Lo que se nombra en la frase: el elemento, que es lo que pasa al arrabio. */
const ELEMENTO: Record<Oxido, { es: string; en: string }> = {
  FeO: { es: 'el hierro', en: 'iron' }, P2O5: { es: 'el fósforo', en: 'phosphorus' }, MnO: { es: 'el manganeso', en: 'manganese' }, SiO2: { es: 'el silicio', en: 'silicon' },
  MgO: { es: 'el magnesio', en: 'magnesium' }, Al2O3: { es: 'el aluminio', en: 'aluminum' }, CaO: { es: 'el calcio', en: 'calcium' },
};
const LINEAS: Linea[] = [...OXIDOS, 'gas', 'carbono'];

// no más alta: así caben juntas, en el panel de un celular, la gráfica, la perilla y la frase
const W = 360, H = 208, IZQ = 38, DER = 288, ARR = 10, ABA = 186;
const T0 = 500, T1 = 1700, G0 = -180, G1 = -1140;
const x = (t: number) => IZQ + ((t - T0) / (T1 - T0)) * (DER - IZQ);
const y = (g: number) => ARR + ((g - G0) / (G1 - G0)) * (ABA - ARR);
const TRAZO = Object.fromEntries(LINEAS.map((l) => [
  l, Array.from({ length: 25 }, (_, i) => T0 + i * 50).map((t, i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(energiaLibre(l, t)).toFixed(1)}`).join(''),
])) as Record<Linea, string>;
/** La altura de cada letrero: la de su línea, separados para que no se pisen. */
const LETRERO = (() => {
  const v = LINEAS.map((l) => ({ l, y: y(energiaLibre(l, T1)) })).sort((a, b) => a.y - b.y);
  for (let k = 0; k < 60; k++) for (let i = 1; i < v.length; i++) {
    const falta = 13 - (v[i].y - v[i - 1].y);
    if (falta > 0) { v[i - 1].y -= falta / 2; v[i].y += falta / 2; }
  }
  return Object.fromEntries(v.map((a) => [a.l, a.y])) as Record<Linea, number>;
})();

const junta = (cosas: string[], y: string) => (cosas.length < 2 ? cosas.join('') : `${cosas.slice(0, -1).join(', ')} ${y} ${cosas[cosas.length - 1]}`);

export default function DiagramaEllingham({ lang, r }: { lang: Idioma; r: Resultado }) {
  const es = lang === 'es';
  const [suya, setSuya] = useState<number | null>(null);      // la temperatura que puso quien juega
  const antes = useRef<number | null>(null);
  const arrabio = Math.round(r.arrabio.temperatura);
  const t = suya ?? arrabio;
  const pasa: Partial<Record<Oxido, number>> = { FeO: r.reparto.Fe.arrabio, P2O5: r.reparto.P.arrabio, MnO: r.reparto.Mn.arrabio, SiO2: r.reparto.Si.arrabio };
  const listos = OXIDOS.filter((o) => puede(o, t)), sigue = OXIDOS.find((o) => !puede(o, t));
  const dice = es
    ? `${listos.length ? `el carbono ya ${listos.length > 1 ? 'les' : 'le'} puede quitar el oxígeno ${junta(listos.map((o) => ELEMENTO[o].es.replace('el ', 'al ')), 'y')}` : 'el carbono todavía no puede con el hierro: ahí trabaja el CO, en la reducción indirecta'}.`
    : `${listos.length ? `carbon can already take the oxygen from ${junta(listos.map((o) => ELEMENTO[o].en), 'and')}` : 'carbon cannot reduce iron oxide yet: there the CO does the work, in indirect reduction'}.`;
  const mover = (ev: PointerEvent<SVGSVGElement>) => {
    if (ev.type === 'pointermove' && !ev.buttons) return;
    if (ev.type === 'pointerdown') {
      antes.current = suya;
      // el dedo puede ir de paso, bajando la lista: cuenta cuando se corre de lado o cuando se levanta
      if (ev.pointerType === 'touch') return;
    }
    const caja = ev.currentTarget.getBoundingClientRect();
    const v = T0 + ((((ev.clientX - caja.left) / caja.width) * W - IZQ) / (DER - IZQ)) * (T1 - T0);
    setSuya(Math.round(Math.max(T0, Math.min(T1, v)) / 10) * 10);
  };

  return (
    <section>
      {/* en la tableta parada el panel es ancho, y la gráfica no crece más que esto */}
      <div className="max-w-[30rem]">
        <h4 className="flex items-baseline justify-between text-[15px] font-semibold">
          {es ? 'Diagrama de Ellingham' : 'Ellingham diagram'}
          <span className="text-[12px] font-normal text-gray-400">{es ? 'ΔG°, kJ por mol de O₂' : 'ΔG°, kJ per mole of O₂'}</span>
        </h4>
        <svg
          viewBox={`0 0 ${W} ${H}`} onPointerDown={mover} onPointerMove={mover} onPointerUp={mover} onPointerCancel={() => setSuya(antes.current)} className="mt-2 block w-full cursor-ew-resize select-none" style={{ touchAction: 'pan-y' }} role="img"
          aria-label={es ? `Energía libre de los óxidos del horno entre ${T0} y ${T1} °C. La tabla de abajo trae las temperaturas.` : `Free energy of the furnace oxides between ${T0} and ${T1} °C. The table below gives the temperatures.`}
        >
          {[-200, -400, -600, -800, -1000].map((g) => (
            <g key={g}><line x1={IZQ} x2={DER} y1={y(g)} y2={y(g)} stroke="rgba(255,255,255,.08)" /><text x={IZQ - 6} y={y(g) + 4} textAnchor="end" fontSize="11.5" fill="#9ca3af">−{num(-g, 0, lang)}</text></g>
          ))}
          {[500, 800, 1100, 1400, 1700].map((v) => <text key={v} x={x(v)} y={H - 6} textAnchor="middle" fontSize="11.5" fill="#9ca3af">{num(v, 0, lang)}{v === T1 ? ' °C' : ''}</text>)}
          {LINEAS.map((l) => {
            const suyo = l === 'carbono' ? CARBONO : l === 'gas' ? GAS : null;
            const si = !suyo && puede(l as Oxido, t);
            return (
              <g key={l}>
                <path d={TRAZO[l]} fill="none" stroke={suyo ?? '#e5e7eb'} strokeWidth={suyo ? 2.2 : 1.5} strokeOpacity={suyo || si ? 1 : 0.34} strokeLinejoin="round" className="transition-[stroke-opacity] duration-300" />
                <path d={`M${DER + 2} ${y(energiaLibre(l, T1))}L${DER + 8} ${LETRERO[l]}`} stroke={suyo ?? '#e5e7eb'} strokeOpacity={suyo || si ? 0.9 : 0.34} />
                <text x={DER + 11} y={LETRERO[l] + 4} fontSize="11.5" fill={suyo || si ? '#f3f4f6' : '#9ca3af'} fontWeight={suyo ? 600 : 400}>{NOMBRE[l]}</text>
              </g>
            );
          })}
          <line x1={x(t)} x2={x(t)} y1={ARR - 4} y2={ABA} stroke="#fff" strokeOpacity=".75" />
          {OXIDOS.map((o) => {
            const si = puede(o, t);
            return <circle key={o} cx={x(t)} cy={y(energiaLibre(o, t))} r="3.6" fill={si ? '#fff' : '#090c17'} stroke={si ? '#090c17' : '#9ca3af'} strokeWidth="1.5" />;
          })}
          <circle cx={x(t)} cy={y(energiaLibre('carbono', t))} r="4.6" fill={CARBONO} stroke="#090c17" strokeWidth="2" />
        </svg>
        {/* la perilla corre justo debajo de la gráfica: su centro va en la misma temperatura */}
        <input
          type="range" min={T0} max={T1} step={10} value={t} onChange={(ev) => setSuya(Number(ev.target.value))} aria-label={es ? 'Temperatura' : 'Temperature'} aria-valuetext={`${t} °C`}
          className="mando block" style={{ marginLeft: `calc(${(100 * IZQ) / W}% - 8.5px)`, width: `calc(${(100 * (DER - IZQ)) / W}% + 17px)`, '--lleno': `${(100 * (t - T0)) / (T1 - T0)}%`, '--tinte': CARBONO } as object}
        />
      </div>
      <p className="mt-1 text-[13px] leading-relaxed" aria-live="polite">
        <b className="font-semibold tabular-nums">{es ? 'A' : 'At'} {num(t, 0, lang)} °C</b>{suya === null && (es ? ', la temperatura del arrabio,' : ', the hot metal temperature,')} {dice}
        {listos.length > 0 && sigue && (es ? ` Para ${ELEMENTO[sigue].es} hacen falta unos ${num(DESDE[sigue], 0, lang)} °C.` : ` For ${ELEMENTO[sigue].en} it takes about ${num(DESDE[sigue], 0, lang)} °C.`)}
        {suya !== null && <button type="button" onClick={() => setSuya(null)} className="ml-1.5 font-semibold text-[#ffc98f] underline decoration-white/25 underline-offset-2 hover:text-white">{es ? `Volver a ${num(arrabio, 0, lang)} °C` : `Back to ${num(arrabio, 0, lang)} °C`}</button>}
      </p>
      <p className="mt-2 text-[13px] leading-relaxed text-gray-300">
        {es
          ? 'Mientras más abajo va una línea, más cuesta quitarle el oxígeno a ese óxido. El carbono puede con los que quedan por encima de la suya, la única que baja con el calor.'
          : 'The lower a line, the harder it is to take the oxygen from that oxide. Carbon can reduce the ones that lie above its own line, the only one that drops as it gets hotter.'}
      </p>

      <table className="mt-2.5 w-full text-[12.5px] tabular-nums">
        <thead>
          <tr className="text-[11.5px] text-gray-400">
            <th className="pb-1 text-left font-medium">{es ? 'Óxido' : 'Oxide'}</th>
            <th className="pb-1 text-right font-medium">{es ? 'El carbono puede desde' : 'Carbon reduces it from'}</th>
            <th className="pb-1 pl-2 text-right font-medium">{es ? 'Pasa al arrabio' : 'Goes to the metal'}</th>
          </tr>
        </thead>
        <tbody>
          {OXIDOS.map((o) => (
            <tr key={o} className={`border-t border-white/8 transition-colors ${puede(o, t) ? '' : 'text-gray-400'}`}>
              <th scope="row" className="py-1 text-left font-semibold">{NOMBRE[o]}</th>
              <td className="py-1 text-right">{num(DESDE[o], 0, lang)} °C</td>
              <td className="py-1 text-right">{pasa[o] === undefined ? (es ? 'nada' : 'none') : `${num(100 * pasa[o]!, pasa[o]! > 0.99 ? 1 : 0)}${porciento(lang)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed text-gray-400">
        <p>
          {es
            ? 'Son óxidos puros y gases a 1 atm. El arrabio lleva algo de silicio aunque salga más frío que eso: frente a las toberas hay más de 2000 °C, y al disolverse en el hierro se reduce más fácil.'
            : 'These are pure oxides and gases at 1 atm. The hot metal carries some silicon even though it comes out cooler than that: in front of the tuyeres it is above 2000 °C, and dissolving in the iron makes it easier to reduce.'}
        </p>
        <p>
          {es
            ? `El CO va por la otra línea, casi pegada a la del hierro. A 900 °C hacen falta ${num(coPorCo2(900), 1)} partes de CO por cada una de CO₂ para reducirlo, y por eso el gas siempre sale con CO de sobra.`
            : `CO follows the other line, which nearly touches the one for iron. At 900 °C it takes ${num(coPorCo2(900), 1)} parts of CO for each one of CO₂ to reduce it, so the gas always leaves with CO to spare.`}
        </p>
      </div>
    </section>
  );
}
