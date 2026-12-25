// El balance de energía dibujado: lo que recibe el horno contra lo que necesita, en cascada y en
// una sola escala, quién le quita el oxígeno al mineral, el gas o el carbono del coque, y qué tan
// fácil lo suelta.
import { TriangleAlert } from 'lucide-react';
import { porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import { COQUE_POR_PUNTO, FERROSOS, REDUCIBILIDAD, type Receta, type Resultado, type Viento } from './balance';
import { porque } from './consejos';
import { calorPerdido, decena, energia, faltante, type Entrada, type Gasto } from './energia';
import { FICHAS_MATERIAL } from './materiales';
import { num } from './piezas';

/** Dos colores y siempre lo mismo: naranja lo que da calor, azul lo que lo gasta. */
const DA = '#ea7c33', GASTA = '#4f8fe0';

type Nombre<T> = { id: T; es: string; en: string };
const ENTRADAS: Nombre<Entrada>[] = [
  { id: 'coque', es: 'Coque que se quema', en: 'Coke burned' },
  { id: 'viento', es: 'Viento caliente', en: 'Hot blast' },
  { id: 'indirecta', es: 'Reducción indirecta', en: 'Indirect reduction' },
];
const GASTOS: Nombre<Gasto>[] = [
  { id: 'arrabio', es: 'Arrabio líquido', en: 'Liquid iron' },
  { id: 'directa', es: 'Reducción directa', en: 'Direct reduction' },
  { id: 'gas', es: 'Gas y humedad', en: 'Top gas and moisture' },
  { id: 'escoria', es: 'Escoria líquida', en: 'Liquid slag' },
  { id: 'paredes', es: 'Refrigeración', en: 'Wall cooling' },
  { id: 'otros', es: 'Reducir Si, Mn y P', en: 'Reducing Si, Mn and P' },
  { id: 'carbonatos', es: 'Caliza y dolomita', en: 'Limestone, dolomite' },
];

/** Cada parte empieza donde terminó la anterior. Se redondea antes de sumar, para que lo escrito cuadre. */
function cascada<T extends string>(nombres: Nombre<T>[], de: Record<T, number>) {
  let total = 0;
  const partes = nombres.map((x) => ({ ...x, mj: decena(de[x.id]) })).filter((x) => x.mj > 0).map((x) => {
    total += x.mj;
    return { ...x, desde: total - x.mj };
  });
  return { partes, total };
}

export default function BalanceEnergia({ lang, r, receta, viento }: { lang: Idioma; r: Resultado; receta: Receta; viento: Viento }) {
  const es = lang === 'es';
  const e = energia(r, receta, viento);
  const da = cascada(ENTRADAS, e.da);
  const pide = cascada(GASTOS, e.pide);
  const tope = Math.max(da.total, pide.total);
  const falta = faltante(e);
  const parejo = r.estado === 'bien';
  const mj = num(Math.abs(falta), 0, lang);
  const causa = porque(r, receta, viento);
  const sinViento = num(decena(calorPerdido(r)), 0, lang);
  const dice = {
    helado: { es: `Faltan ${mj} MJ por tonelada. Con tan poco calor el crisol se hiela.`, en: `${mj} MJ per tonne are missing. With so little heat the hearth freezes.` },
    frio: { es: `Faltan ${mj} MJ por tonelada y el horno se enfría.`, en: `${mj} MJ per tonne are missing and the furnace cools down.` },
    bien: falta > 100
      ? { es: `Faltan ${mj} MJ por tonelada. El horno aguanta, pero va para frío.`, en: `${mj} MJ per tonne are missing. The furnace holds, but it is turning cold.` }
      : falta < -100
        ? { es: `El calor alcanza y sobran ${mj} MJ por tonelada.`, en: `The heat is enough, with ${mj} MJ per tonne to spare.` }
        : { es: 'El calor alcanza: lo que recibe y lo que necesita quedan casi parejos.', en: 'The heat is enough: what comes in nearly matches what is needed.' },
    caliente: { es: `Sobran ${mj} MJ por tonelada. Parte de ese calor reduce sílice, y el silicio se va al arrabio.`, en: `${mj} MJ per tonne are left over. Part of that heat reduces silica, and the silicon goes into the iron.` },
  }[r.estado === 'pasado' ? 'caliente' : r.estado][lang];

  const fila = (id: string, nombre: string, valor: number, desde: number, color: string | null, total = false) => (
    <li key={id} className={`grid grid-cols-[8.7rem_1fr_2.9rem] items-center gap-2 text-[12.5px] sm:grid-cols-[9.4rem_1fr_3rem] ${total ? 'pt-1.5 font-semibold' : ''}`}>
      <span className={total ? '' : color ? 'text-gray-300' : 'font-semibold text-[#ffb15c]'}>{nombre}</span>
      <span aria-hidden="true" className={`relative ${total ? 'h-3' : 'h-2'}`}>
        <span
          className={`absolute inset-y-0 min-w-[2px] rounded-[3px] transition-[left,width] duration-300 ${color ? '' : 'border border-dashed border-[#ffb15c]'}`}
          style={{ left: `${(100 * desde) / tope}%`, width: `${(100 * valor) / tope}%`, background: color ?? undefined, opacity: total || !color ? 1 : 0.72 }}
        />
      </span>
      <span className={`text-right tabular-nums ${total ? '' : color ? 'text-gray-300' : 'font-semibold text-[#ffb15c]'}`}>{num(valor, 0, lang)}</span>
    </li>
  );
  const directa = Math.round(100 * e.directa);

  return (
    <section>
      <h4 className="flex items-baseline justify-between text-[15px] font-semibold">
        {es ? 'Balance de energía' : 'Energy balance'}
        <span className="text-[12px] font-normal text-gray-400">{es ? 'MJ por tonelada de arrabio' : 'MJ per tonne of hot metal'}</span>
      </h4>
      <p className={`mt-1.5 flex gap-2 text-[13px] leading-relaxed ${falta > 0 && !parejo ? 'text-[#ffb15c]' : 'text-gray-300'}`}>
        {falta > 0 && !parejo && <TriangleAlert size={15} aria-hidden="true" className="mt-[3px] shrink-0" />}
        <span>
          {dice}{causa ? ` ${causa[lang]}` : r.coque.perdida > 0 && (es ? ` Por las toberas tapadas no entró viento y se perdieron ${sinViento} MJ.` : ` No blast went in through the blocked tuyeres, and ${sinViento} MJ were lost.`)}
        </span>
      </p>
      <ul className="mt-2 space-y-[5px]">
        {fila('da', es ? 'Recibe' : 'It gets', da.total, 0, DA, true)}
        {da.partes.map((x) => fila(x.id, x.id === 'coque' && viento.carbon ? (es ? 'Coque y carbón' : 'Coke and coal') : x[lang], x.mj, x.desde, DA))}
        {falta > 0 && fila('falta', es ? 'Falta' : 'Missing', falta, da.total, null)}
        {fila('pide', es ? 'Necesita' : 'It needs', pide.total, 0, GASTA, true)}
        {pide.partes.map((x) => fila(x.id, x[lang], x.mj, x.desde, GASTA))}
        {falta < 0 && fila('sobra', es ? 'Sobra' : 'Left over', -falta, pide.total, null)}
      </ul>

      <h5 className="mt-4 text-[13px] font-semibold">{es ? 'Quién le quita el oxígeno al mineral' : 'What takes the oxygen out of the ore'}</h5>
      <div aria-hidden="true" className="mt-2 flex h-3 gap-[2px]">
        <span className="rounded-[3px] transition-[width] duration-300" style={{ width: `${100 - directa}%`, background: DA }} />
        <span className="flex-1 rounded-[3px]" style={{ background: GASTA }} />
      </div>
      <ul className="mt-2 space-y-1.5 text-[12.5px] leading-snug">
        {([
          [DA, es ? 'Reducción indirecta, con el gas' : 'Indirect reduction, by the gas', 100 - directa, 'FeO + CO → Fe + CO₂', es ? 'suelta un poco de calor' : 'gives off a little heat'],
          [GASTA, es ? 'Reducción directa, con el carbono' : 'Direct reduction, by carbon', directa, 'FeO + C → Fe + CO', es ? 'gasta mucho calor' : 'takes a lot of heat'],
        ] as const).map(([color, nombre, x, formula, nota]) => (
          <li key={formula} className="grid grid-cols-[0.625rem_1fr_auto] gap-x-2">
            <span aria-hidden="true" className="mt-[3px] h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />
            <span className="text-gray-300">{nombre}<span className="block text-[12px] text-gray-400"><span className="font-mono text-[#ffc98f]">{formula}</span>, {nota}</span></span>
            <b className="font-semibold tabular-nums">{x}{porciento(lang)}</b>
          </li>
        ))}
      </ul>

      <h5 className="mt-4 flex items-baseline justify-between text-[13px] font-semibold">
        {es ? 'Reducibilidad de la carga' : 'Reducibility of the charge'}
        <span className="tabular-nums">{num(r.reducibilidad, 1)}{porciento(lang)}</span>
      </h5>
      <ul className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-1 text-[12.5px] text-gray-300">
        {FERROSOS.filter((m) => receta[m] > 0).map((m) => (
          <li key={m} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px] ring-1 ring-white/30" style={{ background: FICHAS_MATERIAL[m].color }} />
            {FICHAS_MATERIAL[m][lang]} <b className="font-semibold tabular-nums">{num(REDUCIBILIDAD[m], 1)}</b>{m === 'oolitico' && (es ? '(supuesta)' : '(assumed)')}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[12.5px] leading-relaxed text-gray-400">
        {es
          ? `Es la parte del oxígeno que el gas alcanza a quitarle en un ensayo de tres horas a 900 °C. Lo que el gas no quita le toca al carbono, y cada punto por debajo del sínter cuesta unos ${COQUE_POR_PUNTO} kg de coque por tonelada.`
          : `It is the share of the oxygen the gas can remove in a three-hour test at 900 °C. What the gas leaves behind falls to the carbon, and every point below sinter costs about ${COQUE_POR_PUNTO} kg of coke per tonne.`}
        {r.coque.extra.reducibilidad >= 0.5 && (es ? ` En esta carga suma ${num(r.coque.extra.reducibilidad)} kg.` : ` In this charge that adds ${num(r.coque.extra.reducibilidad)} kg.`)}
      </p>
    </section>
  );
}
