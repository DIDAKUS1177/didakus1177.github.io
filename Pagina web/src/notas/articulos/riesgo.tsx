// Nota: inspección basada en riesgo. Probabilidad, consecuencia, Bayes y la matriz.
import { useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { Phi } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Plano, { curva } from '../Plano';

type Efectividad = 'A' | 'B' | 'C' | 'D';
/** Probabilidad de que la inspección diga "va como se esperaba" si va igual, al doble o a cuatro veces (Kaley, 2014). */
const DICE: Record<Efectividad, number[]> = { A: [0.9, 0.09, 0.01], B: [0.7, 0.2, 0.1], C: [0.5, 0.3, 0.2], D: [0.4, 0.33, 0.27] };
const INICIO = [0.5, 0.3, 0.2];
const actualizar = (p: number[], e: Efectividad) => {
  const q = p.map((x, i) => x * DICE[e][i]);
  const s = q.reduce((a, b) => a + b);
  return q.map((x) => x / s);
};
const TONO = [COLOR.azul, COLOR.verde, COLOR.naranja];
const NOMBRE = {
  es: ['va como se esperaba', 'va al doble', 'va a cuatro veces'],
  en: ['runs as expected', 'runs twice as fast', 'runs four times as fast'],
};
const pct = (x: number, lang: Idioma) => `${x < 0.001 ? '< 0.1' : cifra(x * 100, x < 0.0095 ? 1 : 0)}${lang === 'es' ? '\u00a0' : ''}%`;

// --- Figura 1: la creencia se actualiza -----------------------------------------------------
function Creencia({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [hechas, setHechas] = useState<Efectividad[]>([]);
  const pasos = hechas.reduce<number[][]>((s, e) => [...s, actualizar(s[s.length - 1], e)], [INICIO]);
  const ultima = pasos[pasos.length - 1];
  const CUPO = 6;
  return (
    <Figura
      id="creencia"
      titulo={es ? 'Cada inspección que confirma encoge la duda' : 'Every inspection that confirms shrinks the doubt'}
      pie={es
        ? 'Cada columna es lo que se cree después de una inspección que encontró la corrosión que se esperaba. La creencia inicial y la tabla de efectividad son las del ejemplo publicado por Kaley[@kaley].'
        : 'Each column is what is believed after an inspection that found the corrosion that was expected. The initial belief and the effectiveness table are the ones in the example published by Kaley[@kaley].'}
      datos={<>
        <Dato valor={pct(ultima[0], lang)} nombre={es ? 'de que va como se esperaba' : 'that it runs as expected'} />
        <Dato valor={pct(ultima[2], lang)} nombre={es ? 'de que va a cuatro veces' : 'that it runs four times as fast'} tono={ultima[2] > 0.05 ? 'mal' : 'bien'} />
      </>}
      controles={<>
        <div>
          <p className="mb-2 text-[14.5px] text-gray-300">{es ? 'Agregar una inspección' : 'Add an inspection'}</p>
          <div className="flex flex-wrap gap-2">
            {(['A', 'B', 'C', 'D'] as Efectividad[]).map((e) => (
              <BotonFigura key={e} disabled={hechas.length >= CUPO} onClick={() => setHechas([...hechas, e])}>{e}</BotonFigura>
            ))}
            <button type="button" disabled={!hechas.length} onClick={() => setHechas([])} className="rounded-full border border-white/30 px-4 py-2 text-[14px] font-medium transition-colors hover:bg-white/10 disabled:opacity-40">{es ? 'Empezar de nuevo' : 'Start over'}</button>
          </div>
        </div>
        <p className="text-[14.5px] leading-relaxed text-gray-300">
          {es ? 'A es la inspección más efectiva (por ejemplo, revisar casi toda la superficie) y D la menos efectiva (unos pocos puntos).' : 'A is the most effective inspection (for example, looking at nearly the whole surface) and D the least effective (a few points).'}
        </p>
      </>}
    >
      <Plano
        x={[-0.6, CUPO + 0.6]} y={[0, 1]} alto={330} marcasX={Array.from({ length: CUPO + 1 }, (_, i) => i)} marcasY={[0, 0.25, 0.5, 0.75, 1]}
        nombreX={es ? 'inspecciones hechas' : 'inspections done'} nombreY={es ? 'probabilidad de cada estado' : 'probability of each state'}
        escribeX={(v) => (v === 0 ? (es ? 'al inicio' : 'at first') : hechas[v - 1] ?? '')} escribeY={(v) => `${v * 100}${es ? ' ' : ''}%`}
        aria={es ? `Después de ${hechas.length} inspecciones: ${ultima.map((x) => pct(x, lang)).join(', ')}` : `After ${hechas.length} inspections: ${ultima.map((x) => pct(x, lang)).join(', ')}`}
      >
        {({ X, Y, cel }) => {
          const ancho = (X(1) - X(0)) * 0.62;
          return pasos.map((p, k) => {
            let va = 0;
            return p.map((v, i) => {
              const [y1, y0] = [Y(va), Y(va + v)];
              va += v;
              return (
                <g key={`${k}${i}`}>
                  <rect x={X(k) - ancho / 2} y={y0 + (i < 2 ? 1 : 0)} width={ancho} height={Math.max(0, y1 - y0 - 1.5)} rx={3} fill={TONO[i]} className="entra-barra" />
                  {v > 0.075 && !(cel && ancho < 34) && <text x={X(k)} y={(y0 + y1) / 2 + 5} textAnchor="middle" className="text-[13px] font-semibold" fill="#060a14">{Math.round(v * 100)}</text>}
                </g>
              );
            });
          });
        }}
      </Plano>
      <Leyenda de={NOMBRE[lang].map((x, i) => ({ x: `${es ? 'La corrosión' : 'Corrosion'} ${x}`, color: TONO[i], forma: 'zona' as const }))} />
    </Figura>
  );
}

// --- Figura 2: de la duda a la fecha --------------------------------------------------------
const MARGEN = 4;                                // mm que se pueden perder
const SIGMA = 0.6;                               // mm de incertidumbre en ese margen
const falla = (p: number[], t: number, tasa: number) => [1, 2, 4].reduce((s, m, i) => s + p[i] * Phi((m * tasa * t - MARGEN) / SIGMA), 0);
const cruce = (p: number[], tasa: number, meta: number) => { let t = 0; while (t < 60 && falla(p, t, tasa) < meta) t += 0.05; return t; };

function Plan({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [tasa, setTasa] = useState(0.1);
  const [meta, setMeta] = useState(-3);
  const [hecha, setHecha] = useState<Efectividad>('A');
  const M = 10 ** meta;
  const despues = actualizar(INICIO, hecha);
  const [sin, con] = [cruce(INICIO, tasa, M), cruce(despues, tasa, M)];
  const FIN = 30;
  const anio = (t: number) => (t >= FIN ? `> ${FIN}` : cifra(t, 1));
  const potencia = (v: number) => (v === 1 ? '1' : v === 0.1 ? '0.1' : v === 0.01 ? '0.01' : v === 0.001 ? '0.001' : `10${'⁻⁰¹²³⁴⁵⁶'[0]}${'⁰¹²³⁴⁵⁶'[-Math.log10(v)]}`);
  return (
    <Figura
      id="plan"
      titulo={es ? 'La inspección mueve la fecha sin tocar el tubo' : 'The inspection moves the date without touching the pipe'}
      pie={es
        ? `Modelo simplificado, escrito para esta nota: un tubo que puede perder ${MARGEN} mm, con ${cifra(SIGMA, 1)} mm de incertidumbre, y los tres estados de la figura 1. Sigue la lógica de API 581 y no usa sus tablas.`
        : `Simplified model written for this note: a pipe that can lose ${MARGEN} mm, with ${cifra(SIGMA, 1)} mm of uncertainty, and the three states from figure 1. It follows the logic of API 581 and does not use its tables.`}
      datos={<>
        <Dato valor={`${es ? 'año' : 'year'} ${anio(sin)}`} nombre={es ? 'sin inspeccionar' : 'without inspecting'} tono="mal" />
        <Dato valor={`${es ? 'año' : 'year'} ${anio(con)}`} nombre={es ? `con una inspección ${hecha}` : `with a type ${hecha} inspection`} tono="bien" />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Corrosión esperada' : 'Expected corrosion'} valor={tasa} min={0.04} max={0.3} paso={0.01} alMover={setTasa} escrito={`${cifra(tasa, 2)} mm/${es ? 'año' : 'year'}`} />
        <Deslizador nombre={es ? 'Probabilidad de falla que se acepta' : 'Accepted probability of failure'} valor={meta} min={-5} max={-1} paso={0.5} alMover={setMeta} escrito={es ? `1 entre ${cifra(1 / M, 0, 'es')}` : `1 in ${cifra(1 / M, 0, 'en')}`} />
        <Opciones nombre={es ? 'Inspección que confirma lo esperado' : 'Inspection that confirms what was expected'} valor={hecha} alElegir={setHecha} de={(['A', 'B', 'C', 'D'] as Efectividad[]).map((v) => ({ v, x: v }))} />
      </>}
    >
      <Plano
        x={[0, FIN]} y={[1e-6, 1]} logY alto={350} marcasX={[0, 5, 10, 15, 20, 25, 30]} marcasY={[1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1]}
        nombreX={es ? 'años desde hoy' : 'years from today'} nombreY={es ? 'probabilidad de falla' : 'probability of failure'} escribeY={potencia}
        aria={es ? `La probabilidad llega a la meta en el año ${anio(sin)} sin inspeccionar y en el ${anio(con)} con inspección` : `The probability reaches the target in year ${anio(sin)} without inspecting and in year ${anio(con)} with an inspection`}
      >
        {(e) => {
          const f = (p: number[]) => (t: number) => Math.max(1e-6, falla(p, t, tasa));
          return (
            <>
              <line x1={e.izq} x2={e.der} y1={e.Y(M)} y2={e.Y(M)} stroke="#fff" strokeOpacity={0.75} strokeDasharray="5 5" />
              <text x={e.der - 4} y={e.Y(M) + 17} textAnchor="end" className="fill-gray-200 text-[13px]">{es ? 'lo que se acepta' : 'accepted level'}</text>
              <path d={curva(f(INICIO), 0, FIN, e)} fill="none" stroke={COLOR.naranja} strokeWidth={2.5} />
              <path d={curva(f(despues), 0, FIN, e)} fill="none" stroke={COLOR.azul} strokeWidth={2.5} />
              {([[sin, COLOR.naranja], [con, COLOR.azul]] as const).map(([t, c]) => t < FIN && (
                <g key={c}>
                  <line x1={e.X(t)} x2={e.X(t)} y1={e.Y(M)} y2={e.aba} stroke={c} strokeWidth={1.5} strokeOpacity={0.6} />
                  <circle cx={e.X(t)} cy={e.Y(M)} r={5.5} fill={c} stroke="#0a0e1b" strokeWidth={2} />
                </g>
              ))}
            </>
          );
        }}
      </Plano>
      <Leyenda de={[{ x: es ? 'Sin inspeccionar' : 'Without inspecting', color: COLOR.naranja }, { x: es ? `Después de una inspección ${hecha}` : `After a type ${hecha} inspection`, color: COLOR.azul }]} />
    </Figura>
  );
}

// --- Figura 3: la matriz ---------------------------------------------------------------------
const PROB = [3.06e-6, 3.06e-5, 3.06e-4, 3.06e-3, 3.06e-2, 0.306];
const AREA = [0.929, 9.29, 92.9, 929, 9290, 92900];
const nivel = (i: number, j: number) => { const s = i + j + 2; return s <= 4 ? 0 : s <= 6 ? 1 : s <= 8 ? 2 : 3; };
const NIVELES = { es: ['Bajo', 'Medio', 'Medio alto', 'Alto'], en: ['Low', 'Medium', 'Medium high', 'High'] };
const TINTE = ['#1e4d44', '#5c5420', '#7a4522', '#7d2b2b'];
type P = { x: number; y: number };
const casilla = (p: P) => [Math.min(4, Math.max(0, Math.floor(Math.log10(p.x / AREA[0])))), Math.min(4, Math.max(0, Math.floor(Math.log10(p.y / PROB[0]))))];
const EJEMPLOS: Record<string, [P, P]> = {
  misma: [{ x: 11, y: 3.6e-4 }, { x: 80, y: 2.6e-3 }],
  reves: [{ x: 75, y: 2.6e-4 }, { x: 12, y: 4.2e-4 }],
  bien: [{ x: 30, y: 1e-4 }, { x: 2500, y: 8e-3 }],
};

function Matriz({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [par, setPar] = useState<[P, P]>(EJEMPLOS.misma);
  const riesgo = par.map((p) => p.x * p.y);
  const cas = par.map(casilla);
  const niv = cas.map(([i, j]) => nivel(i, j));
  const [mayor, menor] = riesgo[1] >= riesgo[0] ? [1, 0] : [0, 1];
  const veces = riesgo[mayor] / riesgo[menor];
  const L = Math.log10;
  const mover = (x: number, y: number) => {
    const lejos = par.map((p) => Math.hypot(L(p.x / x), L(p.y / y)));
    const cual = lejos[0] <= lejos[1] ? 0 : 1;
    setPar(par.map((p, i) => (i === cual ? { x, y } : p)) as [P, P]);
  };
  const letra = (i: number) => 'ABCDE'[i];
  const dice = niv[0] === niv[1]
    ? (es ? `Los dos caen en el nivel ${NIVELES.es[niv[0]].toLowerCase()} y uno tiene ${cifra(veces, veces < 10 ? 1 : 0)} veces más riesgo que el otro.` : `Both land in the ${NIVELES.en[niv[0]].toLowerCase()} level and one carries ${cifra(veces, veces < 10 ? 1 : 0)} times more risk than the other.`)
    : (niv[mayor] > niv[menor]
      ? (es ? `La matriz los ordena bien: ${mayor ? 'B' : 'A'} tiene ${cifra(veces, veces < 10 ? 1 : 0)} veces más riesgo.` : `The matrix ranks them correctly: ${mayor ? 'B' : 'A'} carries ${cifra(veces, veces < 10 ? 1 : 0)} times more risk.`)
      : (es ? `La matriz los ordena al revés: ${mayor ? 'B' : 'A'} tiene ${cifra(veces, 1)} veces más riesgo y un color más tranquilo.` : `The matrix ranks them backwards: ${mayor ? 'B' : 'A'} carries ${cifra(veces, 1)} times more risk and gets a calmer color.`));

  return (
    <Figura
      id="matriz"
      titulo={es ? 'Dos equipos, una matriz' : 'Two pieces of equipment, one matrix'}
      pie={es
        ? 'Los cortes de cada fila y columna son los del ejemplo de API 581[@balota]. El reparto de colores es propio, por suma de índices, y cada empresa define el suyo. Las líneas punteadas unen puntos con el mismo riesgo.'
        : 'The limits of each row and column are those in the API 581 example[@balota]. The coloring is my own, by sum of indices, and each company defines its own. Dotted lines join points with the same risk.'}
      datos={<>
        {par.map((p, i) => <Dato key={String(i)} valor={`${cifra(riesgo[i], riesgo[i] < 0.1 ? 3 : 2)} m²/${es ? 'año' : 'yr'}`} nombre={`${i ? 'B' : 'A'}: ${es ? 'casilla' : 'cell'} ${cas[i][1] + 1}${letra(cas[i][0])}`} />)}
      </>}
      controles={<>
        <div>
          <p className="mb-2 text-[14.5px] text-gray-300">{es ? 'Arrastra los puntos o mira un caso' : 'Drag the points or look at a case'}</p>
          <div className="flex flex-wrap gap-2">
            {([['misma', es ? 'Misma casilla' : 'Same cell'], ['reves', es ? 'Al revés' : 'Backwards'], ['bien', es ? 'Bien ordenados' : 'Ranked correctly']] as const).map(([k, x]) => (
              <button key={k} type="button" onClick={() => setPar(EJEMPLOS[k])} className="rounded-full border border-white/30 px-4 py-2 text-[14px] font-medium transition-colors hover:bg-white/10">{x}</button>
            ))}
          </div>
        </div>
        <p className="text-[15.5px] leading-relaxed text-white" aria-live="polite">{dice}</p>
      </>}
    >
      <Plano
        x={[AREA[0], AREA[5]]} y={[PROB[0], PROB[5]]} logX logY alto={410} altoCel={340} marcasX={AREA.slice(1, 5)} marcasY={PROB.slice(1, 5)}
        nombreX={es ? 'consecuencia: área afectada, m²' : 'consequence: affected area, m²'} nombreY={es ? 'probabilidad de falla por año' : 'probability of failure per year'}
        escribeX={(v) => cifra(v, v < 10 ? 1 : 0, lang)} escribeY={(v) => (v < 0.0003 ? '0.00003' : cifra(v, v < 0.003 ? 4 : v < 0.03 ? 3 : 2))} margen={{ izq: 62 }}
        aria={dice} alPunto={mover}
      >
        {({ X, Y, izq, der, arr, aba }) => (
          <>
            {[0, 1, 2, 3, 4].map((i) => [0, 1, 2, 3, 4].map((j) => (
              <rect key={`${i}${j}`} x={X(AREA[i]) + 1} y={Y(PROB[j + 1]) + 1} width={X(AREA[i + 1]) - X(AREA[i]) - 2} height={Y(PROB[j]) - Y(PROB[j + 1]) - 2} rx={4} fill={TINTE[nivel(i, j)]} fillOpacity={0.85} />
            )))}
            <clipPath id="recorte-matriz"><rect x={izq} y={arr} width={der - izq} height={aba - arr} /></clipPath>
            <g clipPath="url(#recorte-matriz)">
              {[1e-4, 1e-3, 1e-2, 0.1, 1, 10, 100, 1000].map((r) => (
                <line key={r} x1={X(AREA[0])} y1={Y(r / AREA[0])} x2={X(AREA[5])} y2={Y(r / AREA[5])} stroke="#fff" strokeOpacity={0.4} strokeDasharray="2 5" />
              ))}
            </g>
            {par.map((p, i) => (
              <g key={i}>
                <circle cx={X(p.x)} cy={Y(p.y)} r={13} fill="#fff" stroke="#0a0e1b" strokeWidth={2} />
                <text x={X(p.x)} y={Y(p.y) + 5} textAnchor="middle" className="text-[14px] font-bold" fill="#0a0e1b">{i ? 'B' : 'A'}</text>
              </g>
            ))}
          </>
        )}
      </Plano>
      <Leyenda de={NIVELES[lang].map((x, i) => ({ x, color: TINTE[i], forma: 'zona' as const }))} />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { creencia: Creencia, plan: Plan, matriz: Matriz },
  fuentes: {
    rp580: { quien: 'American Petroleum Institute', anio: '2023', titulo: 'API RP 580, Elements of a Risk-Based Inspection Program, 4th Edition, con la adenda 1 de 2025', en: 'API RP 580, Elements of a Risk-Based Inspection Program, 4th Edition, with Addendum 1 of 2025', url: 'https://www.api.org/-/media/Files/Certification/ICP/ICP-Certification-Programs/571_577_580/2026/580_2026_BOK_final.pdf' },
    fuji: { quien: 'Fuji, A., Kobayashi, D. y Tanaka, M.', anio: '2025', titulo: 'Revisions of Risk-Based Inspection Methodology Document API RP581 for 4th Edition, and Future Effective Use of RBI/RBM, Journal of High Pressure Institute of Japan 63(5), 155-162, en japonés', url: 'https://doi.org/10.11181/hpi.63.155' },
    balota: { quien: 'American Petroleum Institute', anio: '2021', titulo: 'API RP 581, Inspection Planning Methodology (borrador público para votación)', url: 'https://eballotprodstorage.blob.core.windows.net/eballotscontainer/API%20581%203rd%20Ballot%20Inspection%20Planning_r5.pdf' },
    quinn: { quien: 'Quinn, M.', anio: '2021', titulo: 'Probability of failure feedback loop due to internal corrosion in oil production systems, tesis, Brunel University London', url: 'https://bura.brunel.ac.uk/handle/2438/22913' },
    tukenmez: { quien: 'Tükenmez, İ. y Akinbingöl, H. B.', anio: '2022', titulo: 'Effect of Equipment Component Generic Frequency Data on Probability of Failure Calculations for Risk-Based Inspection, Gazi University Journal of Science Part A 9(1), 12-24', url: 'https://doi.org/10.54287/gujsa.1074379' },
    hse: { quien: 'Health and Safety Executive', anio: '2012', titulo: 'Failure Rate and Event Data for use within Risk Assessments', url: 'https://efcog.org/wp-content/uploads/Wgs/Operations%20Working%20Group/_Nuclear%20and%20Facility%20Safety%20Subgroup/Documents/HSE%20Failure%20Rates.pdf' },
    kaley: { quien: 'Kaley, L. C.', anio: '2014', titulo: 'API RP 581 Risk-Based Inspection Methodology: Documenting and Demonstrating the Thinning Probability of Failure Calculations, Trinity Bridge', url: 'http://www.trinity-bridge.com/sites/default/files/publications/API-581_3rd_Thinning_Example_2.pdf' },
    cox: { quien: 'Cox, L. A.', anio: '2008', titulo: 'What’s Wrong with Risk Matrices?, Risk Analysis 28(2), 497-512', url: 'https://doi.org/10.1111/j.1539-6924.2008.01030.x' },
    krisper: { quien: 'Krisper, M.', anio: '2021', titulo: 'Problems with Risk Matrices Using Ordinal Scales, arXiv 2103.05440', url: 'https://arxiv.org/abs/2103.05440' },
    duijm: { quien: 'Duijm, N. J.', anio: '2015', titulo: 'Recommendations on the use and design of risk matrices, Safety Science 76, 21-31', url: 'https://doi.org/10.1016/j.ssci.2015.02.014' },
  },
  es: String.raw`
Una planta de proceso tiene cientos de equipos y kilómetros de tubería. El equipo de inspección tiene unas cuantas personas y unas semanas al año con la planta parada. Algo se va a quedar sin revisar, y es mejor escogerlo que descubrirlo.

La inspección basada en riesgo ordena la lista con dos preguntas por equipo: qué tan probable es que falle y qué pasaría si falla. El producto de las dos respuestas es el riesgo. El Instituto Americano del Petróleo reparte el tema en dos documentos: la práctica 580 dice qué debe tener el programa[@rp580] y la 581 trae un método para sacar los números[@fuji].

## La cuenta en una línea

La probabilidad de falla de un componente se arma multiplicando tres factores[@balota], y el riesgo agrega el cuarto:

$$ \text{POF} = gff \cdot D_f \cdot F_{MS} \,\,\,\, \,\,\,\, \text{riesgo} = \text{POF} \cdot \text{COF} $$

- *gff* es la frecuencia genérica: cuántas veces al año falla un componente de ese tipo en la industria, sin contar daños específicos.
- *Df* es el factor de daño. Vale 1 si el equipo está como el promedio y mil si su probabilidad es mil veces la genérica. Aquí entran la corrosión, la edad y lo que se sabe por las inspecciones.
- *Fms* depende de qué tan bien se maneja la planta. En la tercera edición iba de 0.1 a 10[@quinn]; en la cuarta va de 0.7 a 2.4[@fuji].
- *COF* es la consecuencia: metros cuadrados afectados, dinero o, desde la cuarta edición, personas lesionadas[@fuji].

Para una tubería de una o dos pulgadas, la tabla de la tercera edición da estos valores de partida[@quinn;@tukenmez]:

| Tamaño del hueco | Frecuencia genérica por año |
| 6.4 mm | 0.000028 |
| 25 mm | 0 |
| 102 mm | 0 |
| rotura completa | 0.0000026 |
| **total** | **0.0000306** |
^ En una planta con mil componentes como ese, el total equivale a una fuga cada 33 años (cálculo propio).

Ese punto de partida es una convención y cambia según quién lo publique. La autoridad británica de seguridad da sus frecuencias por metro de tubería[@hse] y la tabla de API va por componente, así que no se pueden comparar de frente. En un estudio de 2022, cambiar la fuente de la frecuencia genérica movió la probabilidad calculada hasta 1491 % en un caso[@tukenmez]. Si todos los equipos de un mismo tipo usan la misma tabla, el error se reparte parejo y el orden entre ellos se conserva. Por eso el resultado sirve mejor para ordenar que para anunciar cuándo va a fallar algo.

## Inspeccionar quita dudas

Una inspección no le devuelve metal al tubo. La probabilidad calculada baja porque se reduce lo que no se sabe[@balota].

El método imagina tres mundos posibles: la corrosión va como se esperaba, va al doble o va a cuatro veces. Con datos poco confiables se empieza creyendo 50, 30 y 20 % en cada uno. Luego llega una inspección y dice que todo va como se esperaba. ¿Cuánto hay que creerle? Depende de qué tan buena fue. La tabla da la probabilidad de oír esa respuesta en cada mundo:

| Inspección | Si va como se esperaba | Si va al doble | Si va a cuatro veces |
| A, muy efectiva | 0.90 | 0.09 | 0.01 |
| B | 0.70 | 0.20 | 0.10 |
| C | 0.50 | 0.30 | 0.20 |
| D, poco efectiva | 0.40 | 0.33 | 0.27 |
^ Valores del ejemplo de Kaley[@kaley].

La regla para juntar lo que se creía con lo que se oyó es la de Bayes: se multiplica cada creencia por la probabilidad de la tabla y se reparte de nuevo para que sumen 100 %.

$$ p_{i}^{\text{nueva}} = \frac{p_{i} \cdot L_{i}}{\sum p_{j} \cdot L_{j}} $$

{{creencia}}

Una sola inspección A deja 94 % en el primer mundo y 0.4 % en el peor. Una D apenas mueve la aguja: el peor mundo pasa de 20 a 15 %. Revisar poco cuesta casi lo mismo en permisos y andamios, y compra muy poca certeza.

## De la duda a la fecha

Con la creencia repartida, la probabilidad de falla de cada año es la suma de los tres mundos. El mundo de las cuatro veces pesa poco, pero falla mucho antes, y por eso manda en los primeros años. La planta fija una probabilidad que acepta y la fecha de inspección es el día en que la curva la toca.

{{plan}}

Con los valores iniciales de la [[plan]], una corrosión esperada de 0.1 mm por año y una falla aceptada entre mil, el límite llega en el año 6.1. Después de una inspección A que confirma lo esperado llega en el 8.9, y con dos inspecciones A en el 16.9. El tubo es el mismo.

La figura cuenta la historia feliz. Una inspección también puede encontrar que la corrosión va al doble, y entonces la creencia se corre hacia el otro lado y la fecha se adelanta. Ese es justo el resultado que se compró.

## Lo que esconden los colores

El riesgo termina casi siempre dibujado en una matriz de cinco por cinco: probabilidad en las filas, consecuencia en las columnas, y colores del verde al rojo. Es fácil de explicar en una reunión. También pierde información, y conviene saber cuánta.

{{matriz}}

Dentro de una misma casilla la probabilidad puede variar diez veces y la consecuencia otras diez. Dos equipos con la misma etiqueta pueden tener riesgos que difieren cien veces. En los bordes pasa algo peor: un equipo con más riesgo puede quedar con un color más tranquilo.

Cox lo estudió en 2008. Una matriz típica solo compara bien y sin ambigüedad una fracción pequeña de los pares de peligros escogidos al azar, menos de 10 % en su ejemplo. Y cuando lo frecuente tiende a ser leve y lo grave tiende a ser raro, puede ordenar peor que el azar[@cox]. Una revisión de 2021 reúne 24 problemas de este tipo[@krisper].

La matriz de la figura sale mejor librada porque sus escalas crecen de diez en diez. Hice la cuenta con 400 000 pares repartidos parejo en escala logarítmica: 71 % quedan bien ordenados, 28 % quedan en el mismo color y 0.5 % quedan al revés. Aun así, casi un tercio de las comparaciones no tiene respuesta. La costumbre que lo arregla es barata: ordenar la lista con el número y dejar la matriz para contarla. Hay recomendaciones publicadas para quien tenga que diseñar una[@duijm].

## Lo que la cuenta no ve

El cálculo solo incluye los mecanismos de daño que alguien puso en la lista. Si un tubo sufre un ataque que nadie consideró, su factor de daño será bajo hasta el día de la fuga. Tampoco corrige un espesor mal medido ni una velocidad de corrosión copiada de otra línea; [medir bien](/notas/medicion-de-espesores) sigue siendo la base de todo lo demás.

Y la consecuencia es un modelo aparte, con sus propias suposiciones sobre el tamaño del hueco, el viento y la gente que hay cerca. Antes de discutir el segundo decimal de una probabilidad vale la pena revisar si esas suposiciones se parecen a la planta.

## Ejercicios

?? Un tubo tiene frecuencia genérica de 0.0000306, factor de daño de 200 y factor de gestión de 1. ¿Cuál es su probabilidad de falla y en qué fila de la figura 3 queda?
=> 0.0000306 × 200 = 0.0061 por año, una entre 163. Queda en la cuarta fila, la que va de 0.0031 a 0.031.

?? Se hacen dos inspecciones C seguidas y las dos confirman lo esperado. ¿Cómo queda la creencia si se empezó en 50, 30 y 20 %?
=> Después de la primera queda en 66, 24 y 11 %. Después de la segunda, en 78, 17 y 5 %. Todavía es menos certeza que la que da una sola inspección B: 81, 14 y 5 %.

?? El equipo A tiene probabilidad 0.00032 y consecuencia de 10 m². El B, 0.003 y 90 m². ¿En qué casilla cae cada uno y cuánto más riesgo tiene B?
=> Los dos caen en la 3B. El riesgo de A es 0.0032 m² por año y el de B 0.27: 84 veces más, con la misma etiqueta.
`,
  en: String.raw`
A process plant has hundreds of pieces of equipment and kilometers of piping. The inspection team has a handful of people and a few weeks a year with the plant shut down. Something will go unchecked, and it is better to choose it than to find out.

Risk-based inspection sorts the list with two questions per item: how likely it is to fail, and what would happen if it did. The product of the two answers is the risk. The American Petroleum Institute splits the subject into two documents: recommended practice 580 says what the program must have[@rp580] and 581 brings a method for getting the numbers[@fuji].

## The calculation in one line

The probability of failure of a component is built by multiplying three factors[@balota], and risk adds the fourth:

$$ \text{POF} = gff \cdot D_f \cdot F_{MS} \,\,\,\, \,\,\,\, \text{risk} = \text{POF} \cdot \text{COF} $$

- *gff* is the generic frequency: how many times a year a component of that type fails across the industry, leaving specific damage out.
- *Df* is the damage factor. It is 1 if the equipment is like the average and a thousand if its probability is a thousand times the generic one. Corrosion, age and what is known from inspections go in here.
- *Fms* depends on how well the plant is managed. In the third edition it went from 0.1 to 10[@quinn]; in the fourth it goes from 0.7 to 2.4[@fuji].
- *COF* is the consequence: square meters affected, money or, since the fourth edition, people injured[@fuji].

For one- or two-inch piping, the table in the third edition gives these starting values[@quinn;@tukenmez]:

| Hole size | Generic frequency per year |
| 6.4 mm | 0.000028 |
| 25 mm | 0 |
| 102 mm | 0 |
| full rupture | 0.0000026 |
| **total** | **0.0000306** |
^ In a plant with a thousand components like that one, the total amounts to one leak every 33 years (my own calculation).

That starting point is a convention, and it changes with the publisher. The British safety authority gives its frequencies per meter of pipe[@hse] while the API table goes by component, so they cannot be compared head-on. In a 2022 study, changing the source of the generic frequency moved the calculated probability by up to 1491% in one case[@tukenmez]. If all items of the same type use the same table, the error is spread evenly and their order is preserved. That is why the result is better for ranking than for announcing when something will fail.

## Inspecting removes doubt

An inspection does not give metal back to the pipe. The calculated probability goes down because there is less that is unknown[@balota].

The method imagines three possible worlds: corrosion runs as expected, twice as fast or four times as fast. With unreliable data you start out believing 50, 30 and 20% in each. Then an inspection comes in and says everything runs as expected. How much should you believe it? That depends on how good it was. The table gives the probability of hearing that answer in each world:

| Inspection | If it runs as expected | If twice as fast | If four times as fast |
| A, very effective | 0.90 | 0.09 | 0.01 |
| B | 0.70 | 0.20 | 0.10 |
| C | 0.50 | 0.30 | 0.20 |
| D, poorly effective | 0.40 | 0.33 | 0.27 |
^ Values from Kaley’s example[@kaley].

The rule for combining what was believed with what was heard is Bayes’: multiply each belief by the probability in the table and share out again so that they add up to 100%.

$$ p_{i}^{\text{new}} = \frac{p_{i} \cdot L_{i}}{\sum p_{j} \cdot L_{j}} $$

{{creencia}}

A single type A inspection leaves 94% in the first world and 0.4% in the worst one. A type D hardly moves the needle: the worst world goes from 20 to 15%. Looking at very little costs almost the same in permits and scaffolding, and buys very little certainty.

## From doubt to a date

Once the belief is shared out, the probability of failure for each year is the sum of the three worlds. The four-times world weighs little, but it fails much earlier, so it rules the first years. The plant sets a probability it accepts, and the inspection date is the day the curve touches it.

{{plan}}

With the initial values in [[plan]], an expected corrosion of 0.1 mm per year and one failure in a thousand accepted, the limit arrives in year 6.1. After a type A inspection that confirms what was expected it arrives in year 8.9, and with two type A inspections in year 16.9. The pipe is the same.

The figure tells the happy story. An inspection can also find that corrosion runs twice as fast, and then the belief shifts the other way and the date comes sooner. That is exactly the result that was paid for.

## What the colors hide

Risk almost always ends up drawn on a five-by-five matrix: probability in the rows, consequence in the columns, and colors from green to red. It is easy to explain in a meeting. It also loses information, and it helps to know how much.

{{matriz}}

Within one cell the probability can vary by a factor of ten and the consequence by another ten. Two items with the same label can have risks a hundred times apart. Something worse happens at the borders: an item with more risk can end up with a calmer color.

Cox studied this in 2008. A typical matrix can correctly and unambiguously compare only a small fraction of randomly chosen pairs of hazards, less than 10% in his example. And when frequent things tend to be mild and serious things tend to be rare, it can rank worse than chance[@cox]. A 2021 review gathers 24 problems of this kind[@krisper].

The matrix in the figure does better because its scales grow tenfold at each step. I ran the numbers with 400,000 pairs spread evenly on a logarithmic scale: 71% are ranked correctly, 28% fall in the same color and 0.5% come out backwards. Even so, almost a third of the comparisons have no answer. The habit that fixes it is cheap: sort the list by the number and keep the matrix for telling the story. There are published recommendations for anyone who has to design one[@duijm].

## What the calculation does not see

The calculation only includes the damage mechanisms somebody put on the list. If a pipe suffers an attack nobody considered, its damage factor will be low until the day it leaks. It will not fix a badly measured thickness or a corrosion rate copied from another line either; [measuring well](/notas/medicion-de-espesores) is still the base for everything else.

And the consequence is a separate model, with its own assumptions about the size of the hole, the wind and the people nearby. Before arguing over the second decimal of a probability, it is worth checking whether those assumptions look like the plant.

## Exercises

?? A pipe has a generic frequency of 0.0000306, a damage factor of 200 and a management factor of 1. What is its probability of failure and which row of figure 3 does it land in?
=> 0.0000306 × 200 = 0.0061 per year, one in 163. It lands in the fourth row, which goes from 0.0031 to 0.031.

?? Two type C inspections are done in a row and both confirm what was expected. What is the belief if it started at 50, 30 and 20%?
=> After the first one it is 66, 24 and 11%. After the second, 78, 17 and 5%. That is still less certainty than a single type B inspection gives: 81, 14 and 5%.

?? Item A has a probability of 0.00032 and a consequence of 10 m². Item B, 0.003 and 90 m². Which cell does each one land in, and how much more risk does B carry?
=> Both land in 3B. The risk of A is 0.0032 m² per year and that of B is 0.27: 84 times more, with the same label.
`,
};
export default nota;
