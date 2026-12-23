// Nota: predicción conforme. La receta, lo que garantiza y dónde deja de cumplirlo.
import { useMemo, useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe, normal, Phi, type Azar } from '../azar';
import { COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Plano, { curva, trazo } from '../Plano';

/** El lugar de la lista de errores que da el margen. */
const lugar = (n: number, nivel: number) => Math.ceil((n + 1) * nivel - 1e-9);
const pct = (x: number, lang: Idioma, d = 0) => `${cifra(x * 100, d)}${lang === 'es' ? '\u00a0' : ''}%`;

// --- Figura 1: la receta en marcha ----------------------------------------------------------
const REAL = (x: number) => 4 + 1.7 * Math.sin(x * 0.95) + 0.28 * x;
const MODELO: Record<string, (x: number) => number> = {
  bueno: (x) => REAL(x) + 0.22 * Math.cos(x * 1.7),
  malo: (x) => 4.2 + 0.33 * x,
};
const caso = (a: Azar, cambio: boolean) => { const x = a() * 10; return { x, y: REAL(x) + (cambio ? 0.5 : 0) + normal(a) * (cambio ? 1.15 : 0.7) }; };
const TAMANOS = [8, 9, 19, 50, 100, 300, 1000];

function Intervalos({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [nivel, setNivel] = useState(0.9);
  const [cual, setCual] = useState(4);
  const [modelo, setModelo] = useState('bueno');
  const [cambio, setCambio] = useState('no');
  const [semilla, setSemilla] = useState(17);
  const n = TAMANOS[cual];
  const k = lugar(n, nivel);
  const f = MODELO[modelo];
  const { margen, nuevos, cubre } = useMemo(() => {
    const a = azarDe(semilla);
    const errores = Array.from({ length: n }, () => { const c = caso(a, false); return Math.abs(c.y - f(c.x)); }).sort((p, q) => p - q);
    const m = k <= n ? errores[k - 1] : Infinity;
    const b = azarDe(semilla + 77);
    const casos = Array.from({ length: 3000 }, () => { const c = caso(b, cambio === 'si'); return { ...c, dentro: Math.abs(c.y - f(c.x)) <= m }; });
    return { margen: m, nuevos: casos.slice(0, 130), cubre: casos.filter((c) => c.dentro).length / casos.length };
  }, [n, k, f, cambio, semilla]);
  const alcanza = Number.isFinite(margen);

  return (
    <Figura
      id="intervalos"
      titulo={es ? 'Un margen sacado de los errores pasados' : 'A margin taken from past errors'}
      pie={es
        ? 'Datos simulados. La línea blanca es el modelo y la franja, el intervalo. Se dibujan 130 casos nuevos y la cobertura se cuenta con 3000. Con otra muestra cambian los casos apartados y los nuevos.'
        : 'Simulated data. The white line is the model and the band is the interval. 130 new cases are drawn and the coverage is counted on 3000. Another sample changes both the cases set aside and the new ones.'}
      datos={<>
        <Dato valor={alcanza ? pct(cubre, lang, 1) : '—'} nombre={es ? 'quedaron dentro' : 'fell inside'} tono={alcanza ? (cubre > nivel - 0.012 - 2 * Math.sqrt((nivel * (1 - nivel)) / (n + 2)) ? 'bien' : 'mal') : undefined} />
        <Dato valor={alcanza ? `± ${cifra(margen, 2)}` : '∞'} nombre={es ? 'margen' : 'margin'} tono={alcanza ? undefined : 'mal'} />
        <Dato valor={es ? `${k} de ${cifra(n)}` : `${k} of ${cifra(n, 0, 'en')}`} nombre={es ? 'lugar del error elegido' : 'rank of the chosen error'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'El modelo' : 'The model'} valor={modelo} alElegir={setModelo} de={[{ v: 'bueno', x: es ? 'Bueno' : 'Good' }, { v: 'malo', x: es ? 'Malo, una recta' : 'Bad, a straight line' }]} />
        <Opciones nombre={es ? 'Cobertura que se pide' : 'Requested coverage'} valor={nivel} alElegir={setNivel} de={[0.8, 0.9, 0.95].map((v) => ({ v, x: pct(v, lang) }))} />
        <Deslizador nombre={es ? 'Casos apartados para calibrar' : 'Cases set aside to calibrate'} valor={cual} min={0} max={TAMANOS.length - 1} alMover={setCual} escrito={cifra(n, 0, lang)} />
        <Opciones nombre={es ? '¿Cambió el proceso después de calibrar?' : 'Did the process change after calibrating?'} valor={cambio} alElegir={setCambio} de={[{ v: 'no', x: 'No' }, { v: 'si', x: es ? 'Sí, cambió' : 'Yes, it changed' }]} />
        <button type="button" onClick={() => setSemilla(semilla + 1)} className="justify-self-start rounded-full border border-white/30 px-4 py-2 text-[14px] font-medium transition-colors hover:bg-white/10">{es ? 'Otra muestra' : 'Another sample'}</button>
        {!alcanza && <p className="text-[15px] leading-relaxed text-white" aria-live="polite">{es ? `Con ${n} casos no se puede prometer ${pct(nivel, lang)}: el lugar ${k} no existe en la lista.` : `With ${n} cases ${pct(nivel, lang)} cannot be promised: rank ${k} does not exist in the list.`}</p>}
      </>}
    >
      <Plano
        x={[0, 10]} y={[0, 12]} alto={360} marcasX={[0, 2, 4, 6, 8, 10]} marcasY={[0, 3, 6, 9, 12]}
        nombreX={es ? 'dato que ve el modelo' : 'input the model sees'} nombreY={es ? 'valor que hay que predecir' : 'value to predict'}
        aria={alcanza ? (es ? `De los casos nuevos, ${pct(cubre, lang, 1)} quedó dentro del intervalo` : `${pct(cubre, lang, 1)} of the new cases fell inside the interval`) : (es ? 'El intervalo es infinito' : 'The interval is infinite')}
      >
        {(e) => {
          const { X, Y, izq, der, arr, aba } = e;
          const m = alcanza ? margen : 20;
          const orilla = (signo: number) => Array.from({ length: 81 }, (_, i): [number, number] => [X(i / 8), Y(f(i / 8) + signo * m)]);
          return (
            <>
              <clipPath id="recorte-banda"><rect x={izq} y={arr} width={der - izq} height={aba - arr} /></clipPath>
              <g clipPath="url(#recorte-banda)">
                <path d={`${trazo([...orilla(1), ...orilla(-1).reverse()])}Z`} fill={COLOR.azul} fillOpacity={0.2} />
                {alcanza && [1, -1].map((s) => <path key={s} d={trazo(orilla(s))} fill="none" stroke={COLOR.azul} strokeWidth={1.5} />)}
                {nuevos.map((c, i) => (c.dentro
                  ? <circle key={i} cx={X(c.x)} cy={Y(c.y)} r={3.2} fill={COLOR.bien} fillOpacity={0.85} />
                  : <path key={i} d={`M${X(c.x) - 4.5},${Y(c.y) - 4.5}l9,9m0,-9l-9,9`} stroke={COLOR.mal} strokeWidth={2.2} strokeLinecap="round" />))}
                <path d={curva(f, 0, 10, e)} fill="none" stroke="#fff" strokeWidth={2} />
              </g>
            </>
          );
        }}
      </Plano>
      <Leyenda de={[{ x: es ? 'Modelo' : 'Model', color: '#fff' }, { x: es ? 'Intervalo' : 'Interval', color: '#2c4a80', forma: 'zona' }, { x: es ? 'Caso nuevo dentro' : 'New case inside', color: COLOR.bien, forma: 'punto' }, { x: es ? 'Fuera (cruz)' : 'Outside (cross)', color: COLOR.mal, forma: 'punto' }]} />
    </Figura>
  );
}

// --- Figura 2: cada calibración sale distinta -------------------------------------------------
const CUANTOS = [9, 19, 50, 100, 200, 500, 1000, 3000];
const NIVEL = 0.9;

function Cobertura({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [cual, setCual] = useState(3);
  const n = CUANTOS[cual];
  const k = lugar(n, NIVEL);
  const d = useMemo(() => {
    // la cobertura verdadera sigue una distribución Beta(k, n + 1 - k); basta su forma
    const forma = (c: number) => (k - 1) * Math.log(c) + (n - k) * Math.log(1 - c);
    const pasos = Array.from({ length: 1600 }, (_, i) => 0.6 + (0.4 * (i + 0.5)) / 1600);
    const tope = Math.max(...pasos.map(forma));
    const alto = (c: number) => Math.exp(forma(Math.min(0.99999, c)) - tope);
    let suma = 0;
    const junta = pasos.map((c) => (suma += alto(c)));
    const cuantil = (q: number) => pasos[junta.findIndex((s) => s >= q * suma)];
    const a = azarDe(n);
    const gamma = (m: number) => { let s = 0; for (let i = 0; i < m; i++) s -= Math.log(1 - a()); return s; };
    const puntos = Array.from({ length: 420 }, () => { const g = gamma(k); const c = g / (g + gamma(n + 1 - k)); return { c, y: a() * 0.94 * alto(c) + 0.015 }; });
    return { alto, bajo: cuantil(0.05), arriba: cuantil(0.95), menos: junta[pasos.findIndex((c) => c >= NIVEL)] / suma, puntos };
  }, [n, k]);
  return (
    <Figura
      id="cobertura"
      titulo={es ? 'La misma receta, 420 calibraciones distintas' : 'The same recipe, 420 different calibrations'}
      pie={es
        ? 'Cada punto es alguien que aplicó la receta con sus propios casos para prometer 90 %. Su lugar en el eje es la cobertura que consiguió de verdad. La curva es la distribución exacta[@intro].'
        : 'Each dot is someone who applied the recipe with their own cases to promise 90%. Its place on the axis is the coverage they really got. The curve is the exact distribution[@intro].'}
      datos={<>
        <Dato valor={`${cifra(d.bajo * 100, 0)}–${cifra(d.arriba * 100, 0)}${es ? ' ' : ''}%`} nombre={es ? 'donde caen 9 de cada 10' : 'where 9 out of 10 fall'} />
        <Dato valor={pct(d.menos, lang)} nombre={es ? 'quedó debajo de lo prometido' : 'ended below the promise'} />
      </>}
      controles={<Deslizador nombre={es ? 'Casos apartados para calibrar' : 'Cases set aside to calibrate'} valor={cual} min={0} max={CUANTOS.length - 1} alMover={setCual} escrito={cifra(n, 0, lang)} />}
    >
      <Plano
        x={[0.6, 1]} y={[0, 1.04]} alto={300} marcasX={[0.6, 0.7, 0.8, 0.9, 1]} marcasY={[]} escribeX={(v) => pct(v, lang)} margen={{ izq: 14 }}
        nombreX={es ? 'cobertura verdadera' : 'true coverage'} aria={es ? `Con ${n} casos, 9 de cada 10 calibraciones cubren entre ${pct(d.bajo, lang)} y ${pct(d.arriba, lang)}` : `With ${n} cases, 9 out of 10 calibrations cover between ${pct(d.bajo, lang)} and ${pct(d.arriba, lang)}`}
      >
        {(e) => (
          <>
            {d.puntos.map((p, i) => p.c > 0.6 && <circle key={i} cx={e.X(p.c)} cy={e.Y(p.y)} r={2.6} fill={p.c < NIVEL ? COLOR.naranja : COLOR.azul} fillOpacity={0.85} />)}
            <path d={curva(d.alto, 0.6, 0.99999, e, 400)} fill="none" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.5} />
            <line x1={e.X(NIVEL)} x2={e.X(NIVEL)} y1={e.arr} y2={e.aba} stroke="#fff" strokeDasharray="4 4" strokeOpacity={0.75} />
            <text x={e.X(NIVEL) - 8} y={e.arr + 12} textAnchor="end" className="fill-gray-200 text-[13px]">{es ? 'lo prometido' : 'the promise'}</text>
          </>
        )}
      </Plano>
      <Leyenda de={[{ x: es ? 'Cubrió menos de 90 %' : 'Covered less than 90%', color: COLOR.naranja, forma: 'punto' }, { x: es ? 'Cubrió 90 % o más' : 'Covered 90% or more', color: COLOR.azul, forma: 'punto' }]} />
    </Figura>
  );
}

// --- Figura 3: el promedio esconde un grupo ---------------------------------------------------
const FACIL = [0.92, 1, 1.05, 0.96, 1.08, 0.99];
const GRUPOS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const cubreCon = (q: number, s: number) => 2 * Phi(q / s) - 1;

function Grupos({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [dificil, setDificil] = useState(2.5);
  const [parte, setParte] = useState(14);
  const [modo, setModo] = useState('uno');
  const s = [...FACIL, dificil];
  const peso = s.map((_, i) => (i === 6 ? parte / 100 : (1 - parte / 100) / 6));
  let [a, b] = [0, 12];
  for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (s.reduce((t, x, j) => t + peso[j] * cubreCon(m, x), 0) < 0.9) a = m; else b = m; }
  const q = s.map((x) => (modo === 'uno' ? a : 1.6449 * x));
  const c = s.map((x, i) => cubreCon(q[i], x));
  return (
    <Figura
      id="grupos"
      titulo={es ? 'Noventa por ciento en total, y un grupo muy por debajo' : 'Ninety percent overall, and one group far below'}
      pie={es
        ? 'Siete grupos inventados, con errores en forma de campana. El grupo G es más difícil de predecir. El número bajo cada letra es el margen que recibe.'
        : 'Seven made-up groups with bell-shaped errors. Group G is harder to predict. The number under each letter is the margin it gets.'}
      datos={<>
        <Dato valor={pct(c.reduce((t, x, i) => t + x * peso[i], 0), lang)} nombre={es ? 'en total' : 'overall'} />
        <Dato valor={pct(c[6], lang)} nombre={es ? 'en el grupo G' : 'in group G'} tono={c[6] < 0.85 ? 'mal' : 'bien'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Tamaño del error en G, contra los demás' : 'Error size in G, against the others'} valor={dificil} min={1} max={4} paso={0.1} alMover={setDificil} escrito={`${cifra(dificil, 1)}×`} />
        <Deslizador nombre={es ? 'Casos que son del grupo G' : 'Cases that belong to group G'} valor={parte} min={2} max={40} alMover={setParte} escrito={pct(parte / 100, lang)} />
        <Opciones nombre={es ? 'Cómo se calibra' : 'How it is calibrated'} valor={modo} alElegir={setModo} de={[{ v: 'uno', x: es ? 'Un margen para todos' : 'One margin for all' }, { v: 'cada', x: es ? 'Un margen por grupo' : 'One margin per group' }]} />
      </>}
    >
      <Plano
        x={[-0.5, 6.5]} y={[0.3, 1.06]} alto={330} marcasX={[]} marcasY={[0.4, 0.6, 0.8, 1]} escribeY={(v) => pct(v, lang)} nombreX="" nombreY={es ? 'cobertura de cada grupo' : 'coverage of each group'} margen={{ izq: 52 }}
        aria={es ? `El grupo G cubre ${pct(c[6], lang)}` : `Group G covers ${pct(c[6], lang)}`}
      >
        {({ X, Y, izq, der, aba, cel }) => (
          <>
            <line x1={izq} x2={der} y1={Y(0.9)} y2={Y(0.9)} stroke="#fff" strokeDasharray="4 4" strokeOpacity={0.75} />
            <text x={izq + 4} y={Y(0.9) + 17} className="fill-gray-200 text-[13px]">{es ? 'lo prometido' : 'the promise'}</text>
            {c.map((v, i) => {
              const color = i === 6 ? COLOR.naranja : COLOR.azul;
              return (
                <g key={i}>
                  <line x1={X(i)} x2={X(i)} y1={Y(0.9)} y2={Y(v)} stroke={color} strokeWidth={5} strokeOpacity={0.5} style={{ transition: 'all .35s' }} />
                  <circle cx={X(i)} cy={Y(v)} r={8} fill={color} stroke="#0a0e1b" strokeWidth={2} style={{ transition: 'cy .35s' }} />
                  <text x={X(i)} y={v < 0.9 ? Y(v) + 24 : Y(v) - 14} textAnchor="middle" className="fill-gray-100 text-[13px] font-semibold tabular-nums">{Math.round(v * 100)}</text>
                  <text x={X(i)} y={aba + 18} textAnchor="middle" className="fill-gray-100 text-[14px] font-semibold">{GRUPOS[i]}</text>
                  <text x={X(i)} y={aba + 36} textAnchor="middle" className="fill-gray-400 text-[12.5px] tabular-nums">{cel ? '' : '± '}{cifra(q[i], 1)}</text>
                </g>
              );
            })}
          </>
        )}
      </Plano>
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { intervalos: Intervalos, cobertura: Cobertura, grupos: Grupos },
  fuentes: {
    intro: { quien: 'Angelopoulos, A. N. y Bates, S.', anio: '2023', titulo: 'Conformal Prediction: A Gentle Introduction, Foundations and Trends in Machine Learning 16(4), 494-591', url: 'https://arxiv.org/abs/2107.07511' },
    lei: { quien: 'Lei, J. y otros', anio: '2018', titulo: 'Distribution-Free Predictive Inference for Regression, Journal of the American Statistical Association 113(523), 1094-1111', url: 'https://arxiv.org/abs/1604.04173' },
    limites: { quien: 'Barber, R. F. y otros', anio: '2021', titulo: 'The limits of distribution-free conditional predictive inference, Information and Inference 10(2), 455-482', url: 'https://doi.org/10.1093/imaiai/iaaa017' },
    chow57: { quien: 'Chow, C. K.', anio: '1957', titulo: 'An optimum character recognition system using decision functions, IRE Transactions on Electronic Computers EC-6(4), 247-254', url: 'https://doi.org/10.1109/TEC.1957.5222035' },
    chow: { quien: 'Chow, C. K.', anio: '1970', titulo: 'On optimum recognition error and reject tradeoff, IEEE Transactions on Information Theory 16(1), 41-46', url: 'https://doi.org/10.1109/TIT.1970.1054406' },
    selectiva: { quien: 'Geifman, Y. y El-Yaniv, R.', anio: '2017', titulo: 'Selective Classification for Deep Neural Networks, NeurIPS', url: 'https://arxiv.org/abs/1705.08500' },
    jackknife: { quien: 'Barber, R. F. y otros', anio: '2021', titulo: 'Predictive inference with the jackknife+, Annals of Statistics 49(1), 486-507', url: 'https://arxiv.org/abs/1905.02928' },
    vovk: { quien: 'Vovk, V., Gammerman, A. y Shafer, G.', anio: '2022', titulo: 'Algorithmic Learning in a Random World, 2ª edición, Springer', url: 'https://doi.org/10.1007/978-3-031-06649-8' },
  },
  es: String.raw`
Un modelo anuncia que la próxima colada del alto horno saldrá con 0.62 % de silicio. ¿Más o menos cuánto? La mayoría de los modelos no lo dice. Entrega el número con dos decimales si ha visto mil casos parecidos, y lo entrega igual si no ha visto ninguno.

La predicción conforme agrega la parte que falta. Toma cualquier modelo ya entrenado y le pone alrededor un intervalo que acierta con la frecuencia que uno pida. No necesita saber cómo es el modelo por dentro ni que los errores sigan una campana. Pide una sola condición, y casi todo el cuidado al usarla se va en comprobar que se cumpla.

## La receta

1. Se entrena el modelo como siempre y se apartan *n* casos que no vio, con su respuesta verdadera.
2. Se calcula el error de cada caso apartado: $s = |y - \hat{y}|$.
3. Se ordenan los errores de menor a mayor y se toma el que quede en el lugar *k*.
4. Ese error es el margen. El intervalo de un caso nuevo va de la predicción menos el margen a la predicción más el margen.

$$ k = \lceil (n + 1)(1 - \alpha) \rceil $$

La letra α es la fracción de fallas que se acepta. Con α = 0.1 y 100 casos apartados, el margen es el error número 91 de la lista. A cambio de esa cuenta se recibe una garantía[@intro;@lei]:

$$ 1 - \alpha \le P(\text{acertar}) \le 1 - \alpha + \frac{1}{n + 1} $$

La parte izquierda vale para cualquier modelo y cualquier forma de los datos. La derecha pide además que no haya errores empatados, y con 100 casos dice que la cobertura promedio no pasa de 91 %.

{{intervalos}}

Cambia el modelo de la [[intervalos]] por el malo, una recta que ignora las curvas. La cobertura sigue cerca de 90 % y el margen casi se duplica. Ese es el trato: un modelo malo se paga con intervalos anchos, y el ancho queda a la vista.

### Por qué funciona

Supongamos que llega un caso nuevo de la misma fuente que los 100 apartados. Su error es uno más del montón. Si se ordenaran los 101 errores, el nuevo tendría la misma probabilidad de caer en cualquiera de los 101 lugares, así que queda entre los primeros 91 con probabilidad de 91/101, un 90.1 %. El argumento nunca menciona al modelo.

El mismo conteo pone un piso. Con 8 casos apartados no se puede prometer 90 %, porque la fórmula pide el lugar 9 y la lista se acaba antes. El mínimo es de 9 casos para 90 % y de 19 para 95 %.

## Qué tan firme es el 90 %

La garantía es un promedio sobre todas las calibraciones posibles, y cada quien hace una sola. Los 100 casos que tocaron pudieron salir un poco más fáciles o más difíciles que lo normal, y la cobertura verdadera se mueve con ellos.

{{cobertura}}

Con 100 casos, la cobertura de una calibración cualquiera tiene una desviación estándar de 3 puntos y cerca de la mitad de las veces queda por debajo de lo prometido (cálculo propio). Con 1000 casos queda casi siempre entre 88 y 92 %[@intro]. Para decidir cuántos datos apartar, esta es la figura que hay que mirar.

## ¿Noventa por ciento de quiénes?

La promesa se hace sobre el conjunto. Un modelo puede cubrir 95 % de los casos en seis grupos y 60 % en el séptimo: el promedio da 90 y el informe sale limpio. Si el séptimo es la máquina más vieja de la planta, ahí era donde hacía falta el aviso.

{{grupos}}

Calibrar cada grupo por separado le da a cada uno su 90 %[@intro]. El precio es un intervalo más ancho en el grupo difícil, y hacen falta suficientes casos de todos. Llevar la idea al extremo no se puede: prometer 90 % para cada caso particular, sin suponer nada de los datos, es imposible en general[@limites].

## La única condición

Los casos apartados y los nuevos tienen que ser intercambiables: si alguien los barajara, nadie lo notaría. Los datos tomados al azar de una misma fuente cumplen. Dejan de cumplir el día que cambia el proveedor del mineral, se recalibra un sensor o el modelo se lleva a otra planta. Una serie de tiempo tampoco cumple sin más, porque el martes se parece al lunes.

Vuelve a la primera figura y activa el cambio en el proceso. El margen es el mismo de antes, los datos ya son otros, y la cobertura cae sin que nada avise. Por eso, con el modelo ya en uso, conviene contar cuántos casos van quedando dentro. Si se prometió 90 % y solo van 78 de los últimos 100, toca calibrar de nuevo. Hay versiones del método que dan más peso a los casos recientes o a los más parecidos al que llega[@intro].

## Decir no sé

Con el intervalo en la mano aparece una opción nueva: que el modelo se calle y el caso pase a una persona. Para eso el ancho tiene que cambiar de un caso a otro, y la receta de arriba les da el mismo margen a todos. Se arregla dividiendo cada error entre una medida de lo difícil que es el caso[@lei;@intro]:

$$ s = \frac{|y - \hat{y}|}{\hat{\sigma}(x)} $$

Los casos fáciles reciben intervalos angostos y los difíciles, anchos. Si el ancho pasa de lo que la decisión aguanta, el modelo se abstiene.

Rechazar casos es una idea de hace más de medio siglo. Chow demostró en 1957 cuál es la regla que menos se equivoca para cada cantidad de rechazos[@chow57], y en 1970 publicó cómo se cambia una cosa por la otra[@chow]. En 2017, una red que clasifica imágenes de ImageNet pudo garantizar, con probabilidad de 99.9 %, un error de 2 % respondiendo cerca de 60 % de los casos, contando como acierto que la respuesta estuviera entre sus cinco primeras opciones[@selectiva].

Queda una trampa. El 90 % se calibró con todos los casos, y al responder solo los de intervalo angosto esa cifra deja de valer para los respondidos. Hay que medirla aparte (lectura propia).

## Qué preguntar antes de creerle a un intervalo

- ¿Cuántos casos se apartaron, y de verdad el modelo no los vio?
- ¿Se parecen a los que van a llegar?
- ¿Cuánto cubre en cada grupo que importa?
- ¿Qué tan ancho es? Un intervalo de 0 a 100 % siempre acierta y no ayuda a decidir nada.
- ¿Quién cuenta los aciertos ahora que el modelo está en uso?

Cuando los datos son tan pocos que apartar cien duele, existe el jackknife+: entrena el modelo muchas veces, dejando un caso fuera cada vez, y aprovecha todos los datos para entrenar y para calibrar. Su garantía formal es más floja, $1 - 2 \alpha$, aunque con modelos estables suele quedar cerca de $1 - \alpha$[@jackknife]. La teoría completa está en el libro de Vovk, Gammerman y Shafer[@vovk].

## Ejercicios

?? Hay 40 casos apartados y se quiere una cobertura de 95 %. ¿Qué error de la lista es el margen?
=> (40 + 1) × 0.95 = 38.95, que se redondea hacia arriba: el error número 39 de los 40, casi el más grande.

?? Alguien promete 95 % de cobertura con 15 casos de calibración. ¿Se puede?
=> La fórmula pide el lugar 16 (16 × 0.95 = 15.2, hacia arriba) y solo hay 15 errores. Lo más que se puede prometer con 15 casos es 15/16, un 93.75 %, usando el error más grande como margen.

?? Un modelo cubre 90 % en total. La planta grande trae 80 % de los casos y ahí cubre 94 %. ¿Cuánto cubre en la planta pequeña?
=> (0.90 − 0.80 × 0.94) / 0.20 = 0.74. Uno de cada cuatro intervalos falla ahí, y el total sigue diciendo 90 %.
`,
  en: String.raw`
A model announces that the next cast from the blast furnace will have 0.62% silicon. Give or take how much? Most models do not say. They hand over the number with two decimals if they have seen a thousand similar cases, and they hand it over just the same if they have seen none.

Conformal prediction adds the missing part. It takes any model that has already been trained and puts an interval around its answer that is right as often as you ask. It does not need to know what the model looks like inside, nor does it need the errors to follow a bell curve. It asks for a single condition, and most of the care in using it goes into checking that the condition holds.

## The recipe

1. Train the model as usual and set aside *n* cases it did not see, with their true answer.
2. Work out the error of each case set aside: $s = |y - \hat{y}|$.
3. Sort the errors from smallest to largest and take the one in place *k*.
4. That error is the margin. The interval for a new case goes from the prediction minus the margin to the prediction plus the margin.

$$ k = \lceil (n + 1)(1 - \alpha) \rceil $$

The letter α is the fraction of misses you accept. With α = 0.1 and 100 cases set aside, the margin is error number 91 on the list. In exchange for that calculation you get a guarantee[@intro;@lei]:

$$ 1 - \alpha \le P(\text{right}) \le 1 - \alpha + \frac{1}{n + 1} $$

The left side holds for any model and any shape of data. The right side also asks for no tied errors and, with 100 cases, says the average coverage does not go above 91%.

{{intervalos}}

Switch the model in [[intervalos]] to the bad one, a straight line that ignores the curves. The coverage stays near 90% and the margin nearly doubles. That is the deal: a bad model is paid for with wide intervals, and the width is there for everyone to see.

### Why it works

Suppose a new case arrives from the same source as the 100 that were set aside. Its error is one more in the pile. If the 101 errors were sorted, the new one would be equally likely to land in any of the 101 places, so it ends up among the first 91 with probability 91/101, that is 90.1%. The argument never mentions the model.

The same count sets a floor. With 8 cases set aside you cannot promise 90%, because the formula asks for place 9 and the list ends before that. The minimum is 9 cases for 90% and 19 for 95%.

## How firm the 90% is

The guarantee is an average over all possible calibrations, and each of us does only one. The 100 cases you happened to get may have been a little easier or harder than usual, and the true coverage moves with them.

{{cobertura}}

With 100 cases, the coverage of any one calibration has a standard deviation of 3 points, and about half the time it ends up below the promise (my own calculation). With 1000 cases it is almost always between 88 and 92%[@intro]. To decide how much data to set aside, this is the figure to look at.

## Ninety percent of whom?

The promise is made about the whole. A model can cover 95% of the cases in six groups and 60% in the seventh: the average gives 90 and the report comes out clean. If the seventh is the oldest machine in the plant, that was exactly where the warning was needed.

{{grupos}}

Calibrating each group separately gives each one its 90%[@intro]. The price is a wider interval in the difficult group, and you need enough cases from all of them. The idea cannot be taken to the extreme: promising 90% for each particular case, without assuming anything about the data, is impossible in general[@limites].

## The only condition

The cases set aside and the new ones must be exchangeable: if somebody shuffled them, nobody would notice. Data drawn at random from a single source qualify. They stop qualifying the day the ore supplier changes, a sensor is recalibrated or the model is taken to another plant. A time series does not qualify as it is either, because Tuesday looks like Monday.

Go back to the first figure and switch on the process change. The margin is the same as before, the data are different, and the coverage drops without any warning. That is why, once the model is in use, it pays to count how many cases keep falling inside. If 90% was promised and only 78 of the last 100 made it, it is time to calibrate again. Some versions of the method give more weight to recent cases or to those most similar to the one arriving[@intro].

## Saying I don’t know

With the interval at hand a new option appears: the model stays quiet and the case goes to a person. For that the width has to change from one case to another, and the recipe above gives everyone the same margin. The fix is to divide each error by a measure of how hard the case is[@lei;@intro]:

$$ s = \frac{|y - \hat{y}|}{\hat{\sigma}(x)} $$

Easy cases get narrow intervals and hard ones get wide ones. If the width goes beyond what the decision can bear, the model abstains.

Rejecting cases is an idea more than half a century old. In 1957 Chow proved which rule makes the fewest mistakes for each amount of rejections[@chow57], and in 1970 he worked out the trade-off between the two[@chow]. In 2017, a network that classifies ImageNet pictures could guarantee, with 99.9% probability, an error of 2% while answering nearly 60% of the cases, counting as right any answer among its first five options[@selectiva].

There is one trap left. The 90% was calibrated on all cases, and once only those with narrow intervals are answered, that figure no longer holds for the answered ones. It has to be measured separately (my own reading).

## What to ask before trusting an interval

- How many cases were set aside, and did the model really not see them?
- Do they look like the ones that will arrive?
- How much does it cover in each group that matters?
- How wide is it? An interval from 0 to 100% is always right and does not help anyone decide.
- Who counts the hits now that the model is in use?

When data are so scarce that setting aside a hundred hurts, there is the jackknife+: it trains the model many times, leaving one case out each time, and uses all the data both to train and to calibrate. Its formal guarantee is weaker, $1 - 2 \alpha$, although with stable models it usually stays close to $1 - \alpha$[@jackknife]. The full theory is in the book by Vovk, Gammerman and Shafer[@vovk].

## Exercises

?? There are 40 cases set aside and you want 95% coverage. Which error on the list is the margin?
=> (40 + 1) × 0.95 = 38.95, rounded up: error number 39 out of 40, almost the largest.

?? Someone promises 95% coverage with 15 calibration cases. Is that possible?
=> The formula asks for place 16 (16 × 0.95 = 15.2, rounded up) and there are only 15 errors. The most that can be promised with 15 cases is 15/16, or 93.75%, using the largest error as the margin.

?? A model covers 90% overall. The large plant brings 80% of the cases and coverage there is 94%. How much does it cover in the small plant?
=> (0.90 − 0.80 × 0.94) / 0.20 = 0.74. One interval in four misses there, and the total still says 90%.
`,
};
export default nota;
