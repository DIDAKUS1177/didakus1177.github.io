// Página del juego del alto horno: el juego arriba y, debajo, las misiones, las materias
// primas y cómo se hacen las cuentas.
import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Vista } from '../paginas';
import { useRevelar } from '../useRevelar';
import { ANALISIS, calcular, VACIA, type Especie } from './horno/balance';
import Referencia from '../Referencia';
import { FUENTES, USOS } from './horno/fuentes';
import Juego from './horno/Juego';
import { FICHAS_MATERIAL, ORDEN } from './horno/materiales';
import { LIBRE, MISIONES } from './horno/misiones';
import { num } from './horno/piezas';

const COLUMNAS: [Especie, string][] = [['Fe', 'Fe'], ['CaO', 'CaO'], ['SiO2', 'SiO₂'], ['Al2O3', 'Al₂O₃'], ['MgO', 'MgO'], ['Mn', 'Mn'], ['P', 'P'], ['S', 'S'], ['C', 'C'], ['CO2', 'CO₂']];

const cifra = (x: number) => num(x, x < 0.1 ? 3 : x < 1 ? 2 : 1);

/** Un balance publicado (Harvey, 2020): con esa carga salieron 1000 kg de arrabio y 308 de escoria. */
const CASO = calcular({ ...VACIA, sinter: 1120, pellets: 352, mineral: 125, coque: 355, cuarcita: 11, caliza: 13 }, { temperatura: 1200, carbon: 152, oxigeno: 3 })!;

const REGLAS = {
  es: [
    ['Lo que entra tiene que salir', 'Cada elemento se sigue por separado. El hierro pasa casi todo al arrabio (más del 99 %), la cal, la alúmina y la magnesia van completas a la escoria y el fósforo se queda con el metal. La suma de lo que sale siempre da lo que entró.', 'Σ entra = arrabio + escoria + gas'],
    ['La escoria se define por su basicidad', 'Es la cal dividida entre la sílice que queda en la escoria. De ella dependen el azufre que retiene y qué tan fluida es. Lo normal es trabajar entre 1.1 y 1.25.', 'B₂ = CaO / SiO₂'],
    ['El azufre se reparte', 'Una escoria básica y caliente retiene decenas de veces más azufre que el arrabio. El juego calcula el equilibrio con la basicidad óptica de la escoria, la temperatura y el carbono del metal, y toma el 22 %, porque en planta no hay tiempo de llegar más lejos.', '[S] = S total / (arrabio + L · escoria)'],
    ['El calor manda en el silicio', 'Una carga normal pide unos 480 kg de coque por tonelada. Son 2 kg más por cada 10 de escoria, unos 30 más por cada 100 de caliza cruda y 11 menos por cada 100 °C de viento. Si sobra calor, parte de la sílice se reduce y el silicio entra al arrabio.', 'SiO₂ + 2 C → [Si] + 2 CO'],
    ['El carbono llega casi hasta saturarse', 'El arrabio gotea sobre coque, así que disuelve todo el carbono que puede. Cuánto cabe depende de la temperatura y de los demás elementos.', '%C = 1.30 + 0.00257 T − 0.31 %Si − 0.33 %P + 0.027 %Mn'],
    ['El calor también se cuenta', 'Lo ponen el coque que arde frente a las toberas y el viento caliente. Se gasta en fundir el arrabio y la escoria, en el gas que sale por arriba, en las paredes y en la reducción directa, la que hace el carbono del coque. El gas se encarga de cerca del 70 % de la reducción y hasta suelta un poco de calor. Con mucha escoria y poco coque no alcanza, y el horno se enfría.', 'FeO + CO → Fe + CO₂,  FeO + C → Fe + CO'],
    ['Ellingham dice qué se puede reducir', 'La energía libre de cada óxido depende de la temperatura, y el carbono les quita el oxígeno a los que quedan por encima de su línea. Al hierro puede desde unos 720 °C y al manganeso desde 1410. El silicio pide cerca de 1660, así que solo entra una parte. La cal, la magnesia y la alúmina quedan muy abajo y van completas a la escoria.', 'ΔG° = ΔH° − T ΔS°'],
    ['La reducibilidad dice qué tan fácil', 'Es la parte de su oxígeno que el gas alcanza a quitarle a un mineral en un ensayo de tres horas a 900 °C: 65.6 % al sínter, 66.5 a los pellets y 58.2 al mineral en trozos. Lo que el gas no quita le toca al carbono, que gasta calor. Por cada punto por debajo del sínter, el juego cobra 3 kg de coque por tonelada.', 'R = O quitado / O que tenía'],
  ],
  en: [
    ['What goes in must come out', 'Each element is tracked on its own. Nearly all the iron goes to the hot metal (over 99%), the lime, alumina and magnesia go entirely to the slag and the phosphorus stays with the metal. What comes out always adds up to what went in.', 'Σ in = hot metal + slag + gas'],
    ['Basicity defines the slag', 'It is the lime divided by the silica left in the slag. It sets how much sulfur the slag holds and how fluid it is. The normal range is 1.1 to 1.25.', 'B₂ = CaO / SiO₂'],
    ['Sulfur is shared out', 'A hot, basic slag holds dozens of times more sulfur than the iron does. The game works out the equilibrium from the optical basicity of the slag, the temperature and the carbon in the metal, and takes 22% of it, because a real furnace has no time to get further.', '[S] = total S / (hot metal + L · slag)'],
    ['Heat controls silicon', 'A normal charge needs about 480 kg of coke per tonne. That is 2 kg more for every 10 of slag, about 30 more for every 100 of raw limestone and 11 less for every 100 °C of blast. If there is heat to spare, part of the silica is reduced and silicon enters the iron.', 'SiO₂ + 2 C → [Si] + 2 CO'],
    ['Carbon gets close to saturation', 'The iron drips over coke, so it dissolves as much carbon as it can. How much fits depends on the temperature and the other elements.', '%C = 1.30 + 0.00257 T − 0.31 %Si − 0.33 %P + 0.027 %Mn'],
    ['Heat is counted too', 'It comes from the coke burning at the tuyeres and from the hot blast. It goes into melting the iron and the slag, into the gas leaving at the top, into the walls and into direct reduction, the part done by the carbon in the coke. The gas does about 70% of the reduction and even gives off a little heat. With a lot of slag and little coke it falls short, and the furnace cools down.', 'FeO + CO → Fe + CO₂,  FeO + C → Fe + CO'],
    ['Ellingham tells what can be reduced', 'The free energy of each oxide depends on the temperature, and carbon takes the oxygen from those that lie above its own line. It can reduce iron from about 720 °C and manganese from 1410. Silicon needs close to 1660, so only part of it goes in. Lime, magnesia and alumina lie far below and go entirely to the slag.', 'ΔG° = ΔH° − T ΔS°'],
    ['Reducibility tells how easily', 'It is the share of its oxygen that the gas can remove from an ore in a three-hour test at 900 °C: 65.6% for sinter, 66.5 for pellets and 58.2 for lump ore. What the gas leaves behind falls to the carbon, which takes heat. For every point below sinter the game charges 3 kg of coke per tonne.', 'R = O removed / O it had'],
  ],
} as const;

const AltoHorno: Vista = ({ lang }) => {
  const es = lang === 'es';
  const [pedida, setPedida] = useState<{ id: string; vez: number } | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  useRevelar(raiz);
  const h2 = 'font-display text-[clamp(2.2rem,4.6vw,3.4rem)]! leading-[1]!';

  return (
    <div ref={raiz}>
      <Juego lang={lang} pedida={pedida} />

      <div className="mx-auto max-w-7xl px-5 pb-28 sm:px-8">
        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'Siete misiones y un horno libre' : 'Seven missions and a free furnace'}</h2>
          <ol className="mt-8 border-t border-white/15">
            {[...MISIONES, LIBRE].map((m, i) => (
              <li key={m.id} className="border-b border-white/15">
                <button type="button" onClick={() => setPedida((p) => ({ id: m.id, vez: (p?.vez ?? 0) + 1 }))} className="group grid w-full gap-x-8 gap-y-1 py-5 text-left transition-colors hover:bg-white/[0.04] md:grid-cols-[2.5rem_19rem_1fr_auto] md:items-baseline md:px-3">
                  <span className="text-sm tabular-nums text-gray-400">{m === LIBRE ? '' : i + 1}</span>
                  <span className="font-display text-[1.7rem] leading-tight transition-colors group-hover:text-brand">{m.titulo[lang]}</span>
                  <span className="max-w-2xl text-[15px] leading-relaxed text-gray-300">{m.encargo[lang]}</span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-brand md:mt-0">{es ? 'Jugar' : 'Play'} <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" /></span>
                </button>
              </li>
            ))}
          </ol>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'De qué está hecha la carga' : 'What the charge is made of'}</h2>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-gray-300">
            {es ? 'Composición típica en porcentaje del peso seco. Cada planta analiza sus lotes, porque un punto de sílice cambia toda la cuenta.' : 'Typical composition as a percentage of dry weight. Every plant analyzes its own lots, because one point of silica changes the whole calculation.'}
          </p>
          <ul className="mt-6 divide-y divide-white/10 border-y border-white/15 md:hidden">
            {ORDEN.map((m) => (
              <li key={m} className="py-3.5">
                <p className="flex items-center gap-2.5 font-semibold"><span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-[4px] ring-1 ring-white/30" style={{ background: FICHAS_MATERIAL[m].color }} />{FICHAS_MATERIAL[m][lang]}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-gray-300">{FICHAS_MATERIAL[m].hace[lang]}</p>
                <p className="mt-1.5 flex flex-wrap gap-x-3.5 gap-y-0.5 text-[13px] tabular-nums text-gray-400">
                  {COLUMNAS.filter(([c]) => ANALISIS[m][c]).map(([c, f]) => <span key={c}>{f} <b className="font-semibold text-gray-200">{cifra(ANALISIS[m][c])}</b></span>)}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-7 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[52rem] text-right text-sm tabular-nums">
              <thead>
                <tr className="border-b border-white/25 text-gray-400">
                  <th className="py-2.5 text-left font-medium">{es ? 'Material' : 'Material'}</th>
                  {COLUMNAS.map(([c, f]) => <th key={c} className="px-2 py-2.5 font-medium">{f}</th>)}
                </tr>
              </thead>
              <tbody>
                {ORDEN.map((m) => (
                  <tr key={m} className="border-b border-white/10 align-top">
                    <th className="max-w-[22rem] py-3 pr-6 text-left font-normal">
                      <span className="flex items-center gap-2.5 font-semibold"><span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-[4px] ring-1 ring-white/30" style={{ background: FICHAS_MATERIAL[m].color }} />{FICHAS_MATERIAL[m][lang]}</span>
                      <span className="mt-1 block text-[13px] leading-relaxed text-gray-400">{FICHAS_MATERIAL[m].hace[lang]}</span>
                    </th>
                    {COLUMNAS.map(([c]) => {
                      const x = ANALISIS[m][c];
                      return <td key={c} className={`px-2 py-3 ${x ? '' : 'text-white/20'}`}>{x ? cifra(x) : '·'}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'Cómo se hacen las cuentas' : 'How the numbers are worked out'}</h2>
          <div className="mt-8 grid gap-x-14 gap-y-9 md:grid-cols-2">
            {REGLAS[lang].map(([t, x, f]) => (
              <div key={t}>
                <h3 className="text-lg font-semibold">{t}</h3>
                <p className="mt-1.5 text-[15.5px] leading-relaxed text-gray-300">{x}</p>
                <p className="mt-2.5 font-mono text-[13px] text-[#ffc98f]">{f}</p>
              </div>
            ))}
            <div className="border-l-2 border-[#ff9d45] pl-5 md:col-span-2">
              <h3 className="text-lg font-semibold">{es ? 'Hasta dónde llega' : 'How far it goes'}</h3>
              <div className="mt-1.5 grid gap-x-14 gap-y-3 text-[15.5px] leading-relaxed text-gray-300 md:grid-cols-2">
                <p>
                  {es
                    ? 'Es un modelo para aprender. La masa cierra exacta, y las reglas de calor y de azufre son aproximaciones publicadas. Los tamaños de la carga se ven en cada tolva, pero no entran en las cuentas. La escoria de este horno tiene su propia boca, como en los de antes; en los de hoy sale por la misma piquera y se separa en el canal, porque flota sobre el arrabio. Perforar tarde también tapa y quema toberas en la planta, pero los 5 kg de coque por tonelada que aquí cuesta cada una son una regla del juego. El balance de calor está armado con datos publicados y es de todo el horno; para operarlo se hace por zonas y con los análisis de cada lote.'
                    : 'It is a model for learning. The mass balance closes exactly, and the heat and sulfur rules are published approximations. The burden sizes are shown at each bin, but they are left out of the sums. The slag in this furnace has its own notch, as in older ones; in today’s furnaces it leaves through the same taphole and is separated in the trough, because it floats on the iron. Drilling late blocks and burns tuyeres in a real plant too, but the 5 kg of coke per tonne each one costs here is a rule of the game. The heat balance is put together from published data and covers the whole furnace; in a working furnace it is done zone by zone, with the analysis of every lot.'}
                </p>
                <p>
                  {es
                    ? <>Una prueba: <a className="text-brand hover:underline" href={FUENTES.harvey.url} target="_blank" rel="noopener noreferrer">Harvey (2020)</a> publica un balance con 1120 kg de sínter, 352 de pellets, 125 de mineral, 355 de coque y 152 de carbón, y reporta 1000 kg de arrabio y 308 de escoria. Con esa carga, el modelo da {num(CASO.arrabio.kg)} y {num(CASO.escoria.kg)}.</>
                    : <>A check: <a className="text-brand hover:underline" href={FUENTES.harvey.url} target="_blank" rel="noopener noreferrer">Harvey (2020)</a> publishes a balance with 1120 kg of sinter, 352 of pellets, 125 of lump ore, 355 of coke and 152 of coal, and reports 1000 kg of hot metal and 308 of slag. With that charge, the model gives {num(CASO.arrabio.kg)} and {num(CASO.escoria.kg)}.</>}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'De dónde salen los números' : 'Where the numbers come from'}</h2>
          <dl className="mt-7 border-t border-white/15">
            {USOS.map((u) => (
              <div key={u.es} className="grid gap-x-8 gap-y-1.5 border-b border-white/10 py-4 md:grid-cols-[17rem_1fr]">
                <dt className="text-[15px] font-semibold">{u[lang]}</dt>
                <dd className="space-y-1.5 text-[14.5px] leading-relaxed text-gray-300">
                  {u.de.map((id) => <Referencia key={id} f={FUENTES[id]} lang={lang} />)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
};
export default AltoHorno;
