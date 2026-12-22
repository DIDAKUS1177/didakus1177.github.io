// Nota: los modelos de inferencia más estudiados y cuándo usar cada uno.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe, normal } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Opciones } from '../Figura';
import { foto } from '../Foto';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano from '../Plano';

type Dos = { es: string; en: string };
const TOPE = 600;
const FILAS = 11;

// --- Figura 1: el tablero de Galton -------------------------------------------------------------------
type Bola = { camino: number[]; t: number };
function Galton({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [p, setP] = useState(0.5);
  const [total, setTotal] = useState(0);
  const [vuelta, setVuelta] = useState(0);
  const e = useRef({ azar: azarDe(3), bolas: [] as Bola[], cuenta: Array<number>(FILAS + 1).fill(0), lleva: 0, sale: 0, clave: '' });
  const m = e.current;
  const clave = `${p}|${vuelta}`;
  if (m.clave !== clave) { m.clave = clave; m.azar = azarDe(3 + vuelta * 17 + Math.round(p * 100)); m.bolas = []; m.cuenta = Array<number>(FILAS + 1).fill(0); m.lleva = 0; }
  const tirar = () => { const camino = [0]; for (let i = 0; i < FILAS; i++) camino.push(camino[i] + (m.azar() < p ? 1 : 0)); return camino; };
  const suma = m.cuenta.reduce((a, c, i) => a + c * i, 0);
  const estimada = total ? suma / (total * FILAS) : 0;
  const margen = total ? 1.96 * Math.sqrt(Math.max(1e-6, estimada * (1 - estimada)) / (total * FILAS)) : 0;
  return (
    <Figura
      id="galton"
      titulo={es ? 'De un montón de bolas a la inclinación del tablero' : 'From a heap of balls to the tilt of the board'}
      pie={es ? 'Simulación. Cada bola choca con once clavos y en cada uno se va a la izquierda o a la derecha. El intervalo es del 95 % y se calcula solo con las bolas que ya cayeron.' : 'Simulation. Each ball hits eleven pins and goes left or right at every one. The interval is 95% and uses only the balls that have already landed.'}
      datos={<>
        <Dato valor={String(total)} nombre={es ? 'bolas en el fondo' : 'balls at the bottom'} />
        <Dato valor={total < 8 ? '…' : `${cifra(Math.max(0, estimada - margen), 2)} – ${cifra(estimada + margen, 2)}`} nombre={es ? 'inclinación, según las bolas' : 'tilt, according to the balls'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Inclinación real: probabilidad de ir a la derecha' : 'Real tilt: probability of going right'} valor={p} min={0.25} max={0.75} paso={0.01} alMover={(v) => { setTotal(0); setP(v); }} escrito={cifra(p, 2)} />
        <BotonFigura onClick={() => { setTotal(0); setVuelta(vuelta + 1); }}>{es ? 'Soltar otras 600' : 'Drop another 600'}</BotonFigura>
      </>}
    >
      <Lienzo
        alto={420} altoCel={390}
        aria={es ? `Tablero de Galton con ${total} bolas; la inclinación estimada es ${cifra(estimada, 2)}` : `Galton board with ${total} balls; the estimated tilt is ${cifra(estimada, 2)}`}
        pintar={(g, { w, h, dt, cel, quieto }) => {
          const paso = Math.min(cel ? 27 : 38, (w - 20) / (FILAS + 2));
          const alto = cel ? 15 : 17.5;
          const [cx, y0] = [w / 2, 26];
          const suelo = h - 26;
          const X = (fila: number, der: number) => cx + (der - fila / 2) * paso;
          const Y = (fila: number) => y0 + fila * alto;
          // sueltan bolas hasta llegar al tope
          if (quieto) while (m.lleva < TOPE) { m.cuenta[tirar()[FILAS]]++; m.lleva++; }
          else {
            m.sale += dt * 60;
            while (m.sale > 1) { m.sale -= 1; if (m.lleva + m.bolas.length < TOPE) m.bolas.push({ camino: tirar(), t: 0 }); }
            m.bolas.forEach((b) => { b.t += dt * 8.5; });
            m.bolas = m.bolas.filter((b) => { if (b.t < FILAS + 1) return true; m.cuenta[b.camino[FILAS]]++; m.lleva++; return false; });
          }
          if (m.lleva !== total && (quieto || m.lleva % 5 === 0 || m.lleva === TOPE)) setTotal(m.lleva);
          // clavos
          g.fillStyle = 'rgba(190,200,220,.75)';
          for (let f = 0; f < FILAS; f++) for (let k = 0; k <= f; k++) { g.beginPath(); g.arc(X(f, k), Y(f) + 6, 1.9, 0, 7); g.fill(); }
          // casillas llenas: cada punto es una bola
          const porFila = 6, s = Math.min((paso - 4) / porFila, (suelo - Y(FILAS) - 20) / 30);
          g.fillStyle = COLOR.azul;
          m.cuenta.forEach((c, k) => {
            const x = X(FILAS, k);
            for (let i = 0; i < c; i++) { g.beginPath(); g.arc(x + ((i % porFila) - (porFila - 1) / 2) * s, suelo - 3 - (Math.floor(i / porFila) + 0.5) * s, s * 0.42, 0, 7); g.fill(); }
          });
          g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1;
          for (let k = 0; k <= FILAS + 1; k++) { const x = X(FILAS, k - 0.5); g.beginPath(); g.moveTo(x, Y(FILAS) + 14); g.lineTo(x, suelo); g.stroke(); }
          g.strokeStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(X(FILAS, -0.5), suelo); g.lineTo(X(FILAS, FILAS + 0.5), suelo); g.stroke();
          // la curva normal que le toca a este tablero
          if (m.lleva > 20) {
            const [mu, sd] = [FILAS * p, Math.sqrt(FILAS * p * (1 - p))];
            g.strokeStyle = COLOR.naranja; g.lineWidth = 2.4; g.beginPath();
            for (let i = 0; i <= 120; i++) { const k = -0.5 + ((FILAS + 1) * i) / 120; const c = (m.lleva * Math.exp(-0.5 * ((k - mu) / sd) ** 2)) / (sd * Math.sqrt(2 * Math.PI)); const [x, y] = [X(FILAS, k), suelo - 3 - (c / porFila) * s]; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
            g.stroke();
          }
          // las que van cayendo
          g.fillStyle = '#fff';
          m.bolas.forEach((b) => {
            const f = Math.min(FILAS - 1e-6, b.t);
            const i = Math.floor(f), u = f - i;
            const x = X(i, b.camino[i]) + (X(i + 1, b.camino[i + 1]) - X(i, b.camino[i])) * u;
            const y = b.t < FILAS ? Y(i) + (Y(i + 1) - Y(i)) * u - Math.sin(u * Math.PI) * 4 : Y(FILAS) + (b.t - FILAS) * (suelo - Y(FILAS) - 20);
            g.beginPath(); g.arc(x, y, cel ? 2.3 : 2.8, 0, 7); g.fill();
          });
          g.fillStyle = 'rgba(190,198,214,.95)'; g.font = letra(13); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          g.fillText(es ? 'cada punto es una bola; la línea es la curva normal' : 'each dot is a ball; the line is the normal curve', w / 2, h - 6);
        }}
      />
    </Figura>
  );
}

// --- Figura 2: veinte pruebas sin ningún efecto ------------------------------------------------------------
const POR_GRUPO = 25;
const ERROR = Math.sqrt(2 / POR_GRUPO);
function Veinte({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [tanda, setTanda] = useState(1);
  const [corrige, setCorrige] = useState(0);
  const z = corrige ? 3.0233 : 1.96;                                  // 1 - 0.05/20 en dos colas: 99.75 %
  const tandas = useMemo(() => Array.from({ length: 200 }, (_, k) => { const azar = azarDe(900 + k * 13); return Array.from({ length: 20 }, () => normal(azar) * ERROR); }), []);
  const falsas = (k: number) => tandas[k].filter((d) => Math.abs(d) > z * ERROR).length;
  const [ahora, suma] = [falsas(tanda), Array.from({ length: tanda + 1 }, (_, k) => falsas(k)).reduce((a, b) => a + b, 0)];
  return (
    <Figura
      id="veinte"
      titulo={es ? 'Veinte comparaciones donde no pasa nada' : 'Twenty comparisons where nothing happens'}
      pie={es ? 'Simulación: en cada renglón se comparan dos grupos de 25 piezas sacadas del mismo proceso, así que la diferencia verdadera es cero. La raya es el intervalo de la diferencia, en desviaciones estándar.' : 'Simulation: each row compares two groups of 25 parts taken from the same process, so the true difference is zero. The bar is the interval for the difference, in standard deviations.'}
      datos={<>
        <Dato valor={<>{ahora > 0 ? '✕ ' : '✓ '}{ahora}</>} nombre={es ? 'falsas alarmas en esta tanda' : 'false alarms in this batch'} tono={ahora ? 'mal' : 'bien'} />
        <Dato valor={cifra(suma / (tanda + 1), 2)} nombre={es ? `por tanda, después de ${tanda + 1}` : `per batch, after ${tanda + 1}`} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'Umbral de cada prueba' : 'Threshold of each test'} valor={corrige} alElegir={setCorrige} de={[{ v: 0, x: es ? '5 % en cada una' : '5% for each one' }, { v: 1, x: es ? '5 % entre las veinte' : '5% among the twenty' }]} />
        <BotonFigura onClick={() => setTanda((tanda + 1) % 200)}>{es ? 'Repetir las veinte' : 'Repeat the twenty'}</BotonFigura>
      </>}
    >
      <Plano x={[-1.35, 1.35]} y={[0, 20]} alto={370} altoCel={350} marcasX={[-1, -0.5, 0, 0.5, 1]} marcasY={[]} escribeX={(v) => cifra(v, 1)} nombreX={es ? 'diferencia entre los dos grupos' : 'difference between the two groups'} margen={{ izq: 14, der: 14 }} aria={es ? `${ahora} de 20 intervalos no tocan el cero` : `${ahora} of 20 intervals do not touch zero`}>
        {({ X, Y, arr, aba }) => (
          <>
            <line x1={X(0)} x2={X(0)} y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.6} />
            {tandas[tanda].map((d, i) => {
              const mal = Math.abs(d) > z * ERROR;
              const y = Y(19.5 - i);
              return (
                <g key={i}>
                  <line x1={X(d - z * ERROR)} x2={X(d + z * ERROR)} y1={y} y2={y} stroke={mal ? COLOR.mal : COLOR.azul} strokeWidth={mal ? 4 : 2.6} strokeLinecap="round" />
                  <circle cx={X(d)} cy={y} r={4} fill={mal ? COLOR.mal : COLOR.azul} stroke="#0a0e1b" strokeWidth={1.5} />
                  {mal && <text x={X(0) + (d > 0 ? -10 : 10)} y={y + 5} textAnchor={d > 0 ? 'end' : 'start'} className="fill-white text-[13px] font-semibold">{es ? '✕ falsa' : '✕ false'}</text>}
                </g>
              );
            })}
          </>
        )}
      </Plano>
    </Figura>
  );
}

// --- Figura 3: qué modelo para qué pregunta ----------------------------------------------------------------
const trazo = (f: (x: number) => number, n = 60, x0 = 0, x1 = 260) => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return `${i ? 'L' : 'M'}${x.toFixed(1)},${f(x).toFixed(1)}`; }).join('');
const joroba = (m: number, s: number, h: number) => (x: number) => 138 - h * Math.exp(-0.5 * ((x - m) / s) ** 2);
const NUBE = (() => { const a = azarDe(8); return Array.from({ length: 34 }, () => { const x = 14 + a() * 232; return [x, 120 - x * 0.38 + (a() - 0.5) * 44] as [number, number]; }); })();
const SERIE = (() => { const a = azarDe(21); return Array.from({ length: 41 }, (_, i) => 96 - i * 0.7 + 17 * Math.sin(i / 2.4) + (a() - 0.5) * 12); })();
const DIBUJO: Record<string, ReactNode> = {
  regresion: <>{NUBE.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3.2} fill={COLOR.azul} />)}<path d="M10,116.2L250,25" stroke={COLOR.naranja} strokeWidth={3} /></>,
  grupos: <><path d={trazo(joroba(98, 30, 96))} fill={COLOR.azul} fillOpacity={0.35} stroke={COLOR.azul} strokeWidth={2.4} /><path d={trazo(joroba(162, 30, 96))} fill={COLOR.naranja} fillOpacity={0.35} stroke={COLOR.naranja} strokeWidth={2.4} /><path d="M98,24H162M98,18v12M162,18v12" stroke="#fff" strokeWidth={1.8} /></>,
  verosimilitud: <><path d={trazo((x) => 136 - 108 * Math.exp(-0.5 * ((x - 150) / 40) ** 2) + 10 * Math.sin(x / 26))} stroke={COLOR.azul} strokeWidth={2.6} /><path d="M146,138V34" stroke="#fff" strokeOpacity={0.6} strokeDasharray="3 5" /><circle cx={146} cy={31} r={6.5} fill={COLOR.naranja} /></>,
  bayes: <><path d={trazo(joroba(88, 54, 48))} stroke={COLOR.gris} strokeWidth={2.4} strokeDasharray="5 5" /><path d={trazo(joroba(172, 32, 78))} stroke={COLOR.azul} strokeWidth={2.4} /><path d={trazo(joroba(150, 24, 112))} fill={COLOR.naranja} fillOpacity={0.3} stroke={COLOR.naranja} strokeWidth={2.8} /></>,
  tiempo: <><path d={`M160,${SERIE[27].toFixed(1)}L252,20L252,112Z`} fill={COLOR.naranja} fillOpacity={0.25} /><path d={SERIE.slice(0, 28).map((y, i) => `${i ? 'L' : 'M'}${(i * 160) / 27},${y.toFixed(1)}`).join('')} stroke={COLOR.azul} strokeWidth={2.6} /><path d={`M160,${SERIE[27].toFixed(1)}L252,66`} stroke={COLOR.naranja} strokeWidth={2.6} strokeDasharray="5 5" /></>,
  muchas: <><path d="M130,16L74,58M130,16L186,58M74,58L42,102M74,58L106,102M186,58L154,102M186,58L218,102" stroke="#fff" strokeOpacity={0.5} strokeWidth={2} />{([[130, 16], [74, 58], [186, 58]] as const).map(([x, y]) => <circle key={x} cx={x} cy={y} r={8} fill={COLOR.azul} />)}{[42, 106, 154, 218].map((x, i) => <rect key={x} x={x - 13} y={102} width={26} height={12 + i * 7} rx={3} fill={COLOR.naranja} />)}</>,
  causa: <><path d="M56,92H196M126,30L62,82M134,30L198,82" stroke="#fff" strokeOpacity={0.65} strokeWidth={2.4} /><path d="M188,85l9,7l-9,7M66,69l-5,14l14,-3M185,80l14,3l-5,-14" stroke="#fff" strokeOpacity={0.65} strokeWidth={2.4} fill="none" /><circle cx={40} cy={92} r={16} fill={COLOR.azul} /><circle cx={214} cy={92} r={16} fill={COLOR.naranja} /><circle cx={130} cy={20} r={13} fill={COLOR.gris} /></>,
};
const GUIA: { id: string; pregunta: Dos; modelo: Dos; supone: Dos; cuidado: Dos; ejemplo: Dos; con: string }[] = [
  {
    id: 'regresion', pregunta: { es: 'Cómo influye una variable', en: 'What effect a variable has' }, modelo: { es: 'Regresión lineal y modelos lineales generalizados', en: 'Linear regression and generalized linear models' },
    supone: { es: 'Que la relación es lineal en los parámetros y que los errores son independientes.', en: 'That the relation is linear in the parameters and the errors are independent.' },
    cuidado: { es: 'Usarla fuera del rango de los datos, o meter variables que dicen lo mismo.', en: 'Using it outside the range of the data, or adding variables that say the same thing.' },
    ejemplo: { es: 'Cuánto sube la dureza por cada décima de carbono.', en: 'How much hardness rises for every tenth of carbon.' }, con: 'statsmodels, R (lm, glm), Minitab',
  },
  {
    id: 'grupos', pregunta: { es: 'Si dos grupos son distintos', en: 'Whether two groups differ' }, modelo: { es: 'Pruebas de hipótesis y análisis de varianza', en: 'Hypothesis tests and analysis of variance' },
    supone: { es: 'Muestras independientes, varianzas parecidas y promedios más o menos normales.', en: 'Independent samples, similar variances and roughly normal averages.' },
    cuidado: { es: 'Hacer muchas pruebas y contar solo la que salió, o leer el valor p sin mirar el tamaño del efecto.', en: 'Running many tests and reporting only the one that worked, or reading the p-value without looking at the effect size.' },
    ejemplo: { es: 'Si el turno de noche suelda con más poros que el de día.', en: 'Whether the night shift welds with more pores than the day shift.' }, con: 'scipy.stats, R (t.test, aov), Minitab',
  },
  {
    id: 'verosimilitud', pregunta: { es: 'Cuánto vale un parámetro', en: 'What value a parameter has' }, modelo: { es: 'Máxima verosimilitud', en: 'Maximum likelihood' },
    supone: { es: 'Que la familia de distribuciones está bien escogida.', en: 'That the family of distributions is well chosen.' },
    cuidado: { es: 'Muestras pequeñas: el mejor ajuste puede estar lejos del valor verdadero.', en: 'Small samples: the best fit can be far from the true value.' },
    ejemplo: { es: 'La vida característica de un rodamiento con una distribución de Weibull.', en: 'The characteristic life of a bearing with a Weibull distribution.' }, con: 'scipy.optimize, R (fitdistrplus)',
  },
  {
    id: 'bayes', pregunta: { es: 'Qué creer, con lo que ya sabía', en: 'What to believe, given what I knew' }, modelo: { es: 'Inferencia bayesiana', en: 'Bayesian inference' },
    supone: { es: 'Una distribución previa que se pueda defender.', en: 'A prior distribution you can defend.' },
    cuidado: { es: 'Previas puestas sin explicar, y el tiempo de cómputo.', en: 'Priors set without explaining them, and computing time.' },
    ejemplo: { es: 'Cómo cambia la creencia sobre la corrosión de un tubo después de una inspección.', en: 'How belief about the corrosion of a pipe changes after an inspection.' }, con: 'PyMC, Stan, R (brms)',
  },
  {
    id: 'tiempo', pregunta: { es: 'Qué viene después', en: 'What comes next' }, modelo: { es: 'Series de tiempo: ARIMA y suavizamiento exponencial', en: 'Time series: ARIMA and exponential smoothing' },
    supone: { es: 'Que la tendencia y la estacionalidad de antes van a seguir.', en: 'That the trend and the seasonality from before will go on.' },
    cuidado: { es: 'Los cambios de régimen: una parada de planta rompe cualquier patrón.', en: 'Regime changes: a plant shutdown breaks any pattern.' },
    ejemplo: { es: 'Los informes que habrá que entregar el próximo trimestre.', en: 'The reports due next quarter.' }, con: 'statsforecast, R (fable)',
  },
  {
    id: 'muchas', pregunta: { es: 'Predecir con muchas variables', en: 'Predicting with many variables' }, modelo: { es: 'Regularización (Ridge, Lasso) y conjuntos de árboles', en: 'Regularization (Ridge, Lasso) and tree ensembles' },
    supone: { es: 'Que los datos nuevos se parecen a los de entrenamiento.', en: 'That new data looks like the training data.' },
    cuidado: { es: 'Sobreajuste sin validación, y no poder explicar por qué predijo eso.', en: 'Overfitting without validation, and not being able to explain a prediction.' },
    ejemplo: { es: 'Qué piezas van a salir mal, con sesenta señales del horno.', en: 'Which parts will come out wrong, from sixty furnace signals.' }, con: 'scikit-learn, XGBoost, R (glmnet, ranger)',
  },
  {
    id: 'causa', pregunta: { es: 'Qué pasa si intervengo', en: 'What happens if I intervene' }, modelo: { es: 'Inferencia causal: experimentos, diferencias en diferencias, variables instrumentales', en: 'Causal inference: experiments, difference in differences, instrumental variables' },
    supone: { es: 'Asignación al azar o, si no la hay, supuestos escritos y discutibles.', en: 'Random assignment or, without it, assumptions that are written down and open to debate.' },
    cuidado: { es: 'Una tercera variable que mueve a las otras dos.', en: 'A third variable that moves the other two.' },
    ejemplo: { es: 'Si la capacitación bajó los accidentes, o bajaron porque hubo menos trabajo.', en: 'Whether training lowered accidents, or they dropped because there was less work.' }, con: 'DoWhy, R (fixest, MatchIt)',
  },
];

function Elige({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [id, setId] = useState('regresion');
  const g = GUIA.find((x) => x.id === id)!;
  return (
    <Figura
      id="elige"
      titulo={es ? 'Empieza por la pregunta' : 'Start with the question'}
      pie={es ? 'Los siete grupos de modelos de esta nota. Los dibujos son esquemas y los ejemplos son inventados.' : 'The seven groups of models in this note. The drawings are sketches and the examples are made up.'}
      controles={<div className="sm:col-span-2"><Opciones nombre={es ? 'Quiero saber…' : 'I want to know…'} valor={id} alElegir={setId} de={GUIA.map((x) => ({ v: x.id, x: x.pregunta[lang] }))} /></div>}
    >
      <div className="grid items-center gap-x-8 gap-y-5 px-2 sm:grid-cols-[260px_1fr]" aria-live="polite">
        <svg key={id} viewBox="0 0 260 144" className="entra-barra mx-auto w-full max-w-[260px]" fill="none" aria-hidden="true">
          <path d="M4,139H256" stroke="#fff" strokeOpacity={0.3} />
          {DIBUJO[id]}
        </svg>
        <div>
          <p className="text-[1.25rem] font-semibold leading-snug">{g.modelo[lang]}</p>
          <dl className="mt-3 space-y-2.5 text-[15.5px] leading-relaxed">
            {([[es ? 'Supone' : 'It assumes', g.supone], [es ? 'Cuidado con' : 'Watch out for', g.cuidado], [es ? 'Por ejemplo' : 'For example', g.ejemplo]] as [string, Dos][]).map(([n, x]) => (
              <div key={n} className="sm:grid sm:grid-cols-[7.2rem_1fr]"><dt className="text-gray-400">{n}</dt><dd className="text-gray-200">{x[lang]}</dd></div>
            ))}
            <div className="sm:grid sm:grid-cols-[7.2rem_1fr]"><dt className="text-gray-400">{es ? 'Con' : 'Using'}</dt><dd className="text-gray-200">{g.con}</dd></div>
          </dl>
        </div>
      </div>
    </Figura>
  );
}

const nota: Articulo = {
  figuras: {
    galton: Galton, veinte: Veinte, elige: Elige,
    foto: foto('/biblioteca/modelos-de-inferencia.webp', { es: 'Tablero de Galton con la curva normal dibujada sobre las bolas', en: 'Galton board with the normal curve drawn over the balls' }, { es: 'Mark Hebner, CC BY-SA 4.0, vía Wikimedia Commons (recortada)', en: 'Mark Hebner, CC BY-SA 4.0, via Wikimedia Commons (cropped)' }, 'https://commons.wikimedia.org/wiki/File:GaltonBoard.png'),
  },
  fuentes: {
    galton: { quien: 'Galton, F.', anio: '1889', titulo: 'Natural Inheritance, capítulo V, Macmillan', en: 'Natural Inheritance, chapter V, Macmillan', url: 'https://galton.org/books/natural-inheritance/' },
    breiman: { quien: 'Breiman, L.', anio: '2001', titulo: 'Statistical Modeling: The Two Cultures, Statistical Science 16(3), 199-231', url: 'https://doi.org/10.1214/ss/1009213726' },
    asa: { quien: 'Wasserstein, R. L. y Lazar, N. A.', anio: '2016', titulo: 'The ASA Statement on p-Values: Context, Process, and Purpose, The American Statistician 70(2), 129-133', url: 'https://doi.org/10.1080/00031305.2016.1154108' },
    salmon: { quien: 'Bennett, C. M. y otros', anio: '2010', titulo: 'Neural Correlates of Interspecies Perspective Taking in the Post-Mortem Atlantic Salmon, Journal of Serendipitous and Unexpected Results 1(1), 1-5', url: 'https://w.mriquestions.com/uploads/3/4/5/7/34572113/bennett_salmon_journal_serendipity.pdf' },
    cartel: { quien: 'Bennett, C. M. y otros', anio: '2009', titulo: 'Cartel del mismo trabajo, con el conteo de puntos activos', en: 'Poster of the same work, with the count of active points', url: 'http://prefrontal.org/files/posters/Bennett-Salmon-2009.pdf' },
    ignobel: { quien: 'Improbable Research', anio: '2012', titulo: 'Ganadores del premio Ig Nobel', en: 'Winners of the Ig Nobel Prize', url: 'https://www.improbable.com/ig/winners/' },
    enfermeras: { quien: 'Grodstein, F. y otros', anio: '2000', titulo: 'A Prospective, Observational Study of Postmenopausal Hormone Therapy and Primary Prevention of Cardiovascular Disease, Annals of Internal Medicine 133(12), 933-941', url: 'https://doi.org/10.7326/0003-4819-133-12-200012190-00008' },
    whi: { quien: 'Writing Group for the Women’s Health Initiative Investigators', anio: '2002', titulo: 'Risks and Benefits of Estrogen Plus Progestin in Healthy Postmenopausal Women, JAMA 288(3), 321-333', url: 'https://doi.org/10.1001/jama.288.3.321' },
    humphrey: { quien: 'Humphrey, L. L., Chan, B. K. S. y Sox, H. C.', anio: '2002', titulo: 'Postmenopausal Hormone Replacement Therapy and the Primary Prevention of Cardiovascular Disease, Annals of Internal Medicine 137(4), 273-284', url: 'https://doi.org/10.7326/0003-4819-137-4-200208200-00012' },
    hernan: { quien: 'Hernán, M. A. y otros', anio: '2008', titulo: 'Observational Studies Analyzed Like Randomized Experiments, Epidemiology 19(6), 766-779', url: 'https://doi.org/10.1097/EDE.0b013e3181875e61' },
    whatif: { quien: 'Hernán, M. A. y Robins, J. M.', anio: '2020', titulo: 'Causal Inference: What If, Chapman & Hall/CRC, sección 1.5', url: 'https://miguelhernan.org/whatifbook' },
    islr: { quien: 'James, G., Witten, D., Hastie, T. y Tibshirani, R.', anio: '2021', titulo: 'An Introduction to Statistical Learning, 2ª edición, Springer', url: 'https://www.statlearning.com/' },
    fpp: { quien: 'Hyndman, R. J. y Athanasopoulos, G.', anio: '2021', titulo: 'Forecasting: Principles and Practice, 3ª edición, OTexts', url: 'https://otexts.com/fpp3/' },
    bda: { quien: 'Gelman, A. y otros', anio: '2013', titulo: 'Bayesian Data Analysis, 3ª edición, CRC Press', url: 'https://sites.stat.columbia.edu/gelman/book/' },
  },
  es: String.raw`
En 1889 Francis Galton publicó el dibujo de una caja con filas de clavos y un puñado de perdigones[@galton]. Cada perdigón cae dando tumbos, a la izquierda o a la derecha, y nadie puede decir dónde va a parar. El montón del fondo, en cambio, sale casi igual todas las veces. A esa regularidad la llamó "la ley suprema de la Sinrazón".

Inferir es hacer el camino contrario. Se tiene el montón y se quiere saber cómo es la caja.

{{galton}}

Con 20 bolas, la inclinación se conoce con un margen de ±0.07. Con 600 baja a ±0.01, y nadie tuvo que medir el tablero. Los datos cuestan: para partir el margen a la mitad hacen falta cuatro veces más bolas.

{{foto}}

## Tres tareas

Casi todo el trabajo cae en una de estas, y confundirlas es una fuente común de errores:

- **Estimar** un valor que no se ve, como la media de un proceso o la inclinación del tablero.
- **Contrastar** una hipótesis: si algo cambió o si dos grupos son distintos.
- **Predecir** la siguiente observación.

Leo Breiman lo contó como dos culturas. Una supone cómo se generaron los datos y se califica por el ajuste. La otra trata el mecanismo como una caja negra y se califica por cuánto acierta. En 2001 él calculaba que el 98 % de los estadísticos vivía en la primera, y pedía usar más herramientas[@breiman].

{{elige}}

## La regresión, base de casi todo

La regresión lineal es el punto de partida de la mayoría de esa lista. Los modelos lineales generalizados cambian el tipo de respuesta, que puede ser un sí o no, o un conteo, y conservan la lógica. La regularización agrega un castigo para que el modelo no persiga el ruido cuando hay muchas variables. Una red neuronal, vista de cerca, es una pila de regresiones con un doblez entre una y otra.

Por eso rinde aprenderla bien: qué dicen los residuos, qué supone y cómo se lee un coeficiente cuando hay otros en la misma ecuación.

## Qué contesta un valor p

En 2016 la asociación de estadísticos de Estados Unidos fijó por primera vez su postura sobre un asunto concreto de práctica, y el asunto fue el valor p[@asa]. La definición cabe en una pregunta: si el modelo de partida fuera cierto, ¿qué tan seguido saldría un resultado como este, o más extremo? De ahí salen sus límites:

- Habla de los datos suponiendo la hipótesis. La probabilidad de que la hipótesis sea cierta es otra cosa y necesita otra cuenta.
- No mide el tamaño del efecto. Con datos de sobra, una diferencia ridícula da un p diminuto.
- Pierde el sentido si se hicieron veinte pruebas y solo se cuenta la que salió.

{{veinte}}

Con el umbral de siempre, el 5 %, veinte pruebas donde no pasa nada dan al menos una falsa alarma el 64 % de las veces (cálculo propio). Repartir ese 5 % entre las veinte lo arregla, a cambio de necesitar efectos más grandes para notarlos.

## El salmón que reconocía emociones

En 2005 un equipo metió un salmón muerto en un resonador, le mostró fotos de personas y le pidió adivinar qué sentían. El análisis sin corregir encontró 16 puntos activos entre 8064, un grupo en la cavidad del cerebro y otro en la médula. Con la corrección por comparaciones múltiples no quedó ninguno[@salmon;@cartel].

Les dieron un Ig Nobel[@ignobel], y la lección iba en serio. En 2008, uno de cada cuatro estudios de resonancia funcional de la revista NeuroImage no hacía esa corrección[@salmon].

## Cuando la correlación apuntaba al revés

El estudio de las enfermeras siguió a 70 533 mujeres hasta por veinte años. Las que tomaban hormonas después de la menopausia tenían un 39 % menos de riesgo coronario[@enfermeras]. En 2002 se publicó un ensayo que había repartido al azar estrógeno con progestina o un placebo entre 16 608 mujeres. Dio un 29 % más de riesgo coronario. Se detuvo antes de tiempo, sobre todo por los casos de cáncer de mama[@whi].

Una parte de la diferencia puede ser confusión: quienes tomaban hormonas vivían en mejores condiciones, y en los estudios que lo tuvieron en cuenta el beneficio desaparecía[@humphrey]. Otra parte, quizá la mayor, está en a quién se miró y cuándo. Al analizar los datos de las enfermeras como si fueran un ensayo, el riesgo de los dos primeros años también salió más alto: 1.42 veces, con un intervalo de 0.92 a 2.20. Sus autores creen que el tiempo desde la menopausia y la duración del seguimiento explican gran parte de la diferencia[@hernan].

Una asociación compara a dos grupos distintos. Una causa compara al mismo grupo con y sin tratamiento[@whatif]. El segundo mundo no se puede visitar, y sortear es lo que más se le parece.

## Cómo elegir

1. Empieza por la pregunta: estimar, contrastar o predecir.
2. Mira los datos antes de modelar. Un diagrama de dispersión y un conteo de los faltantes evitan la mitad de los sustos.
3. Usa el modelo más simple que responda. Con uno más flexible, el error en los datos conocidos siempre baja; en los nuevos suele bajar y después subir[@islr].
4. Prueba con datos que el modelo no vio. En pronósticos se aparta cerca del 20 %, y un método complicado tiene que ganarle a uno ingenuo[@fpp].
5. Revisa y vuelve a empezar. En un análisis bayesiano eso es parte de la receta: escribir el modelo, condicionarlo a lo observado y comprobar si ajusta[@bda].
6. Entrega un intervalo. Para predicciones hay una forma con garantía, y tiene [su propia nota](/notas/prediccion-conforme).

> En la industria el modelo casi nunca es el problema. Lo son los datos malos y las preguntas mal hechas. Rinde más una mañana entendiendo el proceso que una semana probando algoritmos.

## Ejercicios

?? Al tablero de once filas le caen 100 bolas y en promedio dan 6.6 pasos a la derecha. ¿Qué inclinación tiene y con qué margen?
=> 6.6 / 11 = 0.60. El margen del 95 % es 1.96 × √(0.60 × 0.40 / 1100) = 0.03. Va de 0.57 a 0.63, así que el tablero está torcido.

?? Haces 50 pruebas con un umbral del 1 % y en ninguna hay efecto. ¿Qué tan probable es tener al menos una falsa alarma? ¿Qué umbral por prueba la deja cerca del 5 %?
=> 1 − 0.99⁵⁰ = 39.5 %. Repartir el 5 % entre las 50 da un 0.1 % para cada una.

?? En una planta, las cuadrillas que usan más equipo de protección tienen más accidentes. ¿Qué variable puede mover las dos cosas?
=> El riesgo de la tarea. Donde hay más peligro se exige más equipo y también ocurren más accidentes. Para saber si el equipo protege hay que comparar cuadrillas que hagan la misma tarea.
`,
  en: String.raw`
In 1889 Francis Galton published the drawing of a box with rows of pins and a handful of lead shot[@galton]. Each pellet tumbles down, left or right, and nobody can say where it will end up. The heap at the bottom, however, comes out almost the same every time. He called that regularity "the supreme law of Unreason".

To infer is to travel the other way. You have the heap and want to know what the box is like.

{{galton}}

With 20 balls, the tilt is known to within ±0.07. With 600 it drops to ±0.01, and nobody had to measure the board. Data is expensive: cutting the margin in half takes four times as many balls.

{{foto}}

## Three tasks

Almost all the work falls into one of these, and mixing them up is a common source of mistakes:

- **Estimating** a value you cannot see, such as the mean of a process or the tilt of the board.
- **Testing** a hypothesis: whether something changed or two groups differ.
- **Predicting** the next observation.

Leo Breiman described it as two cultures. One assumes how the data was generated and is graded on fit. The other treats the mechanism as a black box and is graded on how often it is right. In 2001 he reckoned that 98% of statisticians lived in the first one, and he asked for more tools to be used[@breiman].

{{elige}}

## Regression, the base of almost everything

Linear regression is the starting point for most of that list. Generalized linear models change the type of response, which can be a yes or no, or a count, and keep the logic. Regularization adds a penalty so that the model does not chase noise when there are many variables. A neural network, seen up close, is a stack of regressions with a bend between one and the next.

That is why it pays to learn it well: what the residuals say, what it assumes, and how to read a coefficient when there are others in the same equation.

## What a p-value answers

In 2016 the American Statistical Association took a position on a specific matter of practice for the first time, and the matter was the p-value[@asa]. The definition fits in one question: if the starting model were true, how often would a result like this one, or a more extreme one, come up? Its limits follow from there:

- It speaks about the data assuming the hypothesis. The probability that the hypothesis is true is something else and needs another calculation.
- It does not measure the size of the effect. With data to spare, a ridiculous difference gives a tiny p.
- It loses its meaning if twenty tests were run and only the one that worked gets reported.

{{veinte}}

With the usual threshold, 5%, twenty tests where nothing happens give at least one false alarm 64% of the time (my own calculation). Splitting that 5% among the twenty fixes it, at the cost of needing larger effects to notice them.

## The salmon that recognized emotions

In 2005 a team put a dead salmon in an MRI scanner, showed it photos of people and asked it to guess what they were feeling. The uncorrected analysis found 16 active points out of 8064, one group in the brain cavity and another in the spinal cord. After correcting for multiple comparisons there were none left[@salmon;@cartel].

They were given an Ig Nobel[@ignobel], and the lesson was serious. In 2008, one in four functional MRI studies in the journal NeuroImage did not make that correction[@salmon].

## When correlation pointed the other way

The nurses' study followed 70,533 women for up to twenty years. Those who took hormones after menopause had 39% less coronary risk[@enfermeras]. In 2002 came the results of a trial that had randomly assigned estrogen plus progestin or a placebo to 16,608 women. It showed 29% more coronary risk. It was stopped early, mainly because of breast cancer cases[@whi].

Part of the difference may be confounding: the women who took hormones lived in better conditions, and in the studies that took this into account the benefit vanished[@humphrey]. Another part, perhaps the larger one, lies in who was looked at, and when. When the nurses' data was analyzed as if it were a trial, the risk in the first two years also came out higher: 1.42 times, with an interval from 0.92 to 2.20. The authors believe that time since menopause and length of follow-up largely explain the difference[@hernan].

An association compares two different groups. A cause compares the same group with and without treatment[@whatif]. That second world cannot be visited, and drawing lots is the closest thing to it.

## How to choose

1. Start with the question: estimate, test or predict.
2. Look at the data before modeling. A scatter plot and a count of missing values prevent half of the scares.
3. Use the simplest model that answers. With a more flexible one, the error on known data always goes down; on new data it usually goes down and then up[@islr].
4. Test on data the model has not seen. In forecasting about 20% is set aside, and a complicated method has to beat a naive one[@fpp].
5. Check and start over. In a Bayesian analysis that is part of the recipe: write the model, condition it on what was observed and see whether it fits[@bda].
6. Hand over an interval. For predictions there is a way that comes with a guarantee, and it has [its own note](/notas/prediccion-conforme).

> In industry the model is almost never the problem. Bad data and badly asked questions are. A morning spent understanding the process pays more than a week trying algorithms.

## Exercises

?? One hundred balls fall down the eleven-row board and on average they take 6.6 steps to the right. What is its tilt, and with what margin?
=> 6.6 / 11 = 0.60. The 95% margin is 1.96 × √(0.60 × 0.40 / 1100) = 0.03. It goes from 0.57 to 0.63, so the board is tilted.

?? You run 50 tests with a 1% threshold and none of them has an effect. How likely is at least one false alarm? What threshold per test brings it close to 5%?
=> 1 − 0.99⁵⁰ = 39.5%. Splitting the 5% among the 50 gives 0.1% for each.

?? In a plant, the crews that use more protective equipment have more accidents. What variable could be moving both?
=> The risk of the task. Where there is more danger, more equipment is required and more accidents happen too. To find out whether the equipment protects, compare crews that do the same task.
`,
};
export default nota;
