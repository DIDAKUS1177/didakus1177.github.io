// Nota: cómo se aumenta la productividad, del país a la planta.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cifra, porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe, normal, type Azar } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano from '../Plano';
import { EEUU, PARTES, SERIES } from './productividad.datos';

type Dos = { es: string; en: string };
type Lapiz = CanvasRenderingContext2D;
const pct = (v: number, lang: Idioma) => `${cifra(v, 0, lang)}${porciento(lang)}`;
const conSigno = (v: number, lang: Idioma) => `${Math.round(v) ? (v < 0 ? '−' : '+') : ''}${cifra(Math.abs(v), 0, lang)}`;
/** El mismo color con más o menos luz, para dar volumen. */
const tono = (hex: string, k: number) => `rgb(${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).join()})`;
const TENUE = 'rgba(200,208,224,.95)';

/** Botones que se prenden y se apagan por separado. */
const Interruptores = ({ nombre, de, alTocar }: { nombre: string; de: { x: string; si: boolean }[]; alTocar: (i: number) => void }) => (
  <fieldset>
    <legend className="mb-2 text-[14.5px] text-gray-300">{nombre}</legend>
    <div className="flex flex-wrap gap-1.5">
      {de.map((o, i) => (
        <button
          key={o.x} type="button" aria-pressed={o.si} onClick={() => alTocar(i)}
          className="rounded-full border border-white/25 px-3.5 py-1.5 text-[13.5px] font-medium text-gray-200 transition-colors hover:border-white/60 aria-pressed:border-transparent aria-pressed:bg-white aria-pressed:text-gray-900"
        >
          {o.x}
        </button>
      ))}
    </div>
  </fieldset>
);

// --- Figura 1: setenta años frente a Estados Unidos ----------------------------------------------------
const PAIS: Record<string, Dos> = {
  MEX: { es: 'México', en: 'Mexico' }, COL: { es: 'Colombia', en: 'Colombia' }, BRA: { es: 'Brasil', en: 'Brazil' }, CHL: { es: 'Chile', en: 'Chile' },
  PER: { es: 'Perú', en: 'Peru' }, ARG: { es: 'Argentina', en: 'Argentina' }, KOR: { es: 'Corea', en: 'Korea' },
};
const LATINOS = ['MEX', 'COL', 'BRA', 'CHL', 'PER', 'ARG'];
const deLatinos = (lang: Idioma) => LATINOS.map((v) => ({ v, x: PAIS[v][lang] }));
type Vara = 'fijos' | 'epoca' | 'hora';

function Brecha({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [pais, setPais] = useState('MEX');
  const [vara, setVara] = useState<Vara>('fijos');
  const [anio, setAnio] = useState(2023);
  const [corre, setCorre] = useState(false);
  const desde = vara === 'hora' ? 2005 : 1950, hasta = desde + EEUU[vara].length - 1;
  useEffect(() => {
    if (!corre) return;
    const quieto = document.documentElement.dataset.movimiento === 'off';
    const reloj = setTimeout(() => (anio < hasta ? setAnio(quieto ? hasta : anio + 1) : setCorre(false)), quieto ? 0 : 80);
    return () => clearTimeout(reloj);
  }, [corre, anio, hasta]);
  const en = (p: string, a = anio) => SERIES[p][vara][a - desde] ?? null;
  const mio = en(pais), corea = en('KOR');
  const dolares = mio === null ? 0 : (mio / 100) * EEUU[vara][anio - desde];
  const sin = es ? 'sin dato' : 'no data';
  /** El trazo se corta en los años sin dato, y un año suelto queda como un punto. */
  const camino = (p: string, tope: number, X: (v: number) => number, Y: (v: number) => number) =>
    SERIES[p][vara].slice(0, tope - desde + 1).map((v, i, s) => (v === null ? '' : `${(s[i - 1] ?? null) === null ? 'M' : 'L'}${X(desde + i).toFixed(1)} ${Y(v).toFixed(1)}h0`)).join('');
  return (
    <Figura
      id="brecha"
      titulo={vara === 'hora' ? (es ? 'Lo que produce una hora de trabajo, con Estados Unidos en 100' : 'What an hour of work produces, with the United States at 100') : (es ? 'Lo que produce un trabajador, con Estados Unidos en 100' : 'What a worker produces, with the United States at 100')}
      pie={es
        ? 'Por trabajador: cálculo propio con la Penn World Table 11.0, producto entre personas ocupadas, de 1950 a 2023 [@pwt]. Con precios de 2021 se usa la serie rgdpna y con los de cada época, rgdpo, sin los años que la tabla marca como atípicos (Argentina, hasta 1971). Por hora: OIT, de 2005 a 2024, solo los años con datos nacionales de horas [@oit]. Dólares internacionales de 2021.'
        : 'Per worker: my own calculation with the Penn World Table 11.0, output over persons engaged, from 1950 to 2023 [@pwt]. The 2021-price option uses the series rgdpna and the prices-of-the-time option, rgdpo, without the years the table flags as outliers (Argentina, up to 1971). Per hour: ILO, from 2005 to 2024, only the years with national data on hours [@oit]. International dollars of 2021.'}
      datos={<>
        <Dato valor={mio === null ? sin : pct(mio, lang)} nombre={`${PAIS[pais][lang]}, ${anio}`} />
        <Dato valor={corea === null ? sin : pct(corea, lang)} nombre={`${es ? 'Corea del Sur' : 'South Korea'}, ${anio}`} />
        <Dato
          valor={mio === null ? sin : vara === 'hora' ? cifra(dolares, 1, lang) : cifra(Math.round(dolares * 10) * 100, 0, lang)}
          nombre={vara === 'hora' ? (es ? `dólares por hora, ${PAIS[pais].es}` : `dollars per hour, ${PAIS[pais].en}`) : (es ? `dólares al año por trabajador, ${PAIS[pais].es}` : `dollars a year per worker, ${PAIS[pais].en}`)}
        />
      </>}
      controles={<>
        <Opciones nombre={es ? 'País' : 'Country'} valor={pais} de={deLatinos(lang)} alElegir={setPais} />
        <Opciones
          nombre={es ? 'Con qué vara se mide' : 'Which yardstick'} valor={vara}
          de={[{ v: 'fijos', x: es ? 'Por trabajador, precios de 2021' : 'Per worker, 2021 prices' }, { v: 'epoca', x: es ? 'Por trabajador, precios de cada época' : 'Per worker, prices of the time' }, { v: 'hora', x: es ? 'Por hora' : 'Per hour' }]}
          alElegir={(v) => { setVara(v); setAnio(2023); }}
        />
        <Deslizador nombre={es ? 'Año' : 'Year'} valor={anio} min={desde} max={hasta} alMover={(v) => { setCorre(false); setAnio(v); }} escrito={String(anio)} />
        <BotonFigura disabled={corre} onClick={() => { setAnio(desde); setCorre(true); }}>{es ? 'Recorrer los años' : 'Play the years'}</BotonFigura>
      </>}
    >
      <Plano
        x={[desde, hasta]} y={[0, 100]} alto={430} altoCel={360} margen={{ izq: 34, der: 66 }}
        marcasX={vara === 'hora' ? [2005, 2010, 2015, 2020, 2024] : [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]} marcasY={[0, 20, 40, 60, 80, 100]}
        nombreX={es ? 'año' : 'year'} nombreY={es ? 'producto, % del de Estados Unidos' : 'output, % of the United States'}
        alPunto={(x) => { setCorre(false); setAnio(Math.round(x)); }}
        aria={es ? `En ${anio}, ${PAIS[pais].es} estaba en ${mio === null ? sin : pct(mio, lang)} de Estados Unidos y Corea del Sur en ${corea === null ? sin : pct(corea, lang)}` : `In ${anio}, ${PAIS[pais].en} was at ${mio === null ? sin : pct(mio, lang)} of the United States and South Korea at ${corea === null ? sin : pct(corea, lang)}`}
      >
        {({ X, Y, der, arr, aba }) => {
          const orden = [...LATINOS.filter((p) => p !== pais), 'KOR', pais];
          // los nombres: el del país elegido va junto a su punto y los demás se apartan de él sin montarse
          const nombres = [...orden].sort((a, b) => en(b, hasta)! - en(a, hasta)!), yo = nombres.indexOf(pais), alto = nombres.map((p) => Y(en(p, hasta)!) + 4);
          for (let i = yo - 1; i >= 0; i--) alto[i] = Math.min(alto[i], alto[i + 1] - 15);
          for (let i = yo + 1; i < alto.length; i++) alto[i] = Math.max(alto[i], alto[i - 1] + 15);
          const pinta = (p: string) => (p === pais ? { stroke: COLOR.azul, strokeWidth: 3.2 } : p === 'KOR' ? { stroke: COLOR.naranja, strokeWidth: 2.4 } : { stroke: COLOR.gris, strokeWidth: 1.6 });
          return (
            <>
              <line x1={X(desde)} x2={der} y1={Y(100)} y2={Y(100)} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.5} />
              <text x={der + 7} y={Y(100) + 4} className="fill-gray-200 text-[12.5px]">{es ? 'EE. UU.' : 'US'}</text>
              <line x1={X(anio)} x2={X(anio)} y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.45} strokeDasharray="2 5" />
              {orden.map((p) => (
                <g key={p} fill="none" strokeLinejoin="round" strokeLinecap="round" {...pinta(p)}>
                  <path d={camino(p, hasta, X, Y)} strokeOpacity={0.24} />
                  <path d={camino(p, anio, X, Y)} strokeOpacity={p === pais || p === 'KOR' ? 1 : 0.6} />
                </g>
              ))}
              {['KOR', pais].map((p) => en(p) !== null && <circle key={p} cx={X(anio)} cy={Y(en(p)!)} r={6} fill={pinta(p).stroke} stroke="#0a0e1b" strokeWidth={2.5} />)}
              {nombres.map((p, i) => <text key={p} x={der + 7} y={alto[i]} className={`text-[12.5px] ${p === pais ? 'fill-white font-semibold' : p === 'KOR' ? 'fill-gray-200' : 'fill-gray-400'}`}>{PAIS[p][lang]}</text>)}
            </>
          );
        }}
      </Plano>
      <Leyenda de={[{ color: COLOR.azul, x: PAIS[pais][lang] }, { color: COLOR.naranja, x: es ? 'Corea del Sur' : 'South Korea' }, { color: COLOR.gris, x: es ? 'los demás de América Latina' : 'the others in Latin America' }]} />
    </Figura>
  );
}

// --- Figura 2: las tres palancas ------------------------------------------------------------------------
const LADO = 5, PISOS = 4;
/** Las celdas de un piso de la tarima, de atrás hacia adelante: en ese orden se llenan y se pintan. */
const CELDAS = Array.from({ length: LADO * LADO }, (_, n) => [Math.floor(n / LADO), n % LADO]).sort((a, b) => a[0] + a[1] - b[0] - b[1]);
const PALANCA: { id: 'k' | 'h' | 'A'; color: string; x: Dos }[] = [
  { id: 'k', color: COLOR.azul, x: { es: 'capital', en: 'capital' } },
  { id: 'h', color: COLOR.naranja, x: { es: 'educación', en: 'education' } },
  { id: 'A', color: COLOR.verde, x: { es: 'eficiencia', en: 'efficiency' } },
];
/** Por cuánto multiplica cada palanca el producto de un trabajador: capital^alfa, educación^(1 − alfa) y lo que sobra. */
const palancas = (pais: string, alfa: number) => {
  const { y, k, h } = PARTES[pais], [ck, ch] = [k ** alfa, h ** (1 - alfa)];
  return { k: 1 / ck, h: 1 / ch, A: (ck * ch) / y };
};
/** Pasa de la tarima a la pantalla: `a` es la mitad del ancho de una caja. */
const enTarima = (x: number, y: number, a: number) => (i: number, j: number, k: number): [number, number] => [x + (i - j) * a, y + (i + j) * a * 0.5 - k * a * 1.08];
const poligono = (g: Lapiz, relleno: string | CanvasGradient, p: [number, number][]) => { g.fillStyle = relleno; g.beginPath(); p.forEach(([u, v]) => g.lineTo(u, v)); g.closePath(); g.fill(); };
/** Un bloque de la tarima con las tres caras que se ven. */
function bloque(g: Lapiz, P: ReturnType<typeof enTarima>, [i, j, k]: number[], [di, dj, dk]: number[], color: string) {
  poligono(g, tono(color, 1.1), [P(i, j, k + dk), P(i + di, j, k + dk), P(i + di, j + dj, k + dk), P(i, j + dj, k + dk)]);
  poligono(g, tono(color, 0.6), [P(i, j + dj, k + dk), P(i + di, j + dj, k + dk), P(i + di, j + dj, k), P(i, j + dj, k)]);
  poligono(g, tono(color, 0.8), [P(i + di, j, k + dk), P(i + di, j + dj, k + dk), P(i + di, j + dj, k), P(i + di, j, k)]);
}
/** Una persona con casco. (x, y) es donde pisa. */
function obrero(g: Lapiz, x: number, y: number, alto: number, color: string) {
  g.save(); g.translate(x, y); g.scale(alto / 40, alto / 40);
  g.fillStyle = '#5d6a86'; g.beginPath(); g.roundRect(-6, -15, 5, 15, 2); g.roundRect(1, -15, 5, 15, 2); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect(-8, -29, 16, 16, 4); g.fill();
  g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(-8, -22, 16, 2.4);
  g.fillStyle = '#d9b79a'; g.beginPath(); g.arc(0, -33, 4.6, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, -34, 5.4, Math.PI, 0); g.rect(-7.4, -34.6, 14.8, 1.8); g.fill();
  g.restore();
}

function Palancas({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [pais, setPais] = useState('MEX');
  const [alfa, setAlfa] = useState(1 / 3);
  const [orden, setOrden] = useState<('k' | 'h' | 'A')[]>([]);
  const por = palancas(pais, alfa);
  // dónde termina cada color: primero lo que ya produce y después lo que suma cada palanca, en su orden
  let va = 100 * PARTES[pais].y;
  const cortes = [Math.round(va), ...orden.map((p) => Math.round((va *= por[p])))];
  const total = cortes[cortes.length - 1];
  const suma = orden.map((p, i) => `${PALANCA.find((q) => q.id === p)!.x[lang]} ${conSigno(cortes[i + 1] - cortes[i], lang)}`).join(', ');
  const m = useRef({ cae: new Float32Array(200) });
  return (
    <Figura
      id="palancas"
      titulo={es ? 'Dos trabajadores y un año de trabajo' : 'Two workers, one year of work'}
      pie={es
        ? 'Cálculo propio con la Penn World Table 11.0 para 2023: producto (cgdpo) y servicios de capital (ck) por persona ocupada, e índice de capital humano, que sale de los años de estudio [@pwt]. A precios comparables de ese año México queda en 29; con la serie de la [[brecha]], en 30. La eficiencia es lo que falta para que la cuenta cierre. La tabla publica la suya, con otro peso del capital en cada país, y a México le da 66 %. Cada caja es un centésimo de lo que produce el trabajador de Estados Unidos.'
        : 'My own calculation with the Penn World Table 11.0 for 2023: output (cgdpo) and capital services (ck) per person engaged, and the human capital index, which comes from years of schooling [@pwt]. At that year’s comparable prices Mexico stands at 29; with the series in [[brecha]], at 30. Efficiency is whatever it takes for the numbers to add up. The table publishes its own, with a different weight of capital for each country, and gives Mexico 66%. Each box is one hundredth of what the US worker produces.'}
      datos={<>
        <Dato valor={cifra(total, 0, lang)} nombre={es ? 'cajas de cada 100' : 'boxes out of 100'} />
        <Dato valor={pct(100 / por.A, lang)} nombre={es ? `eficiencia de ${PAIS[pais].es} frente a EE. UU.` : `efficiency of ${PAIS[pais].en} against the US`} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'País' : 'Country'} valor={pais} de={deLatinos(lang)} alElegir={setPais} />
        <Interruptores
          nombre={es ? 'Dale lo que tiene un trabajador en Estados Unidos' : 'Give them what a US worker has'}
          de={PALANCA.map((p) => ({ x: `${p.x[lang][0].toUpperCase()}${p.x[lang].slice(1)}`, si: orden.includes(p.id) }))}
          alTocar={(i) => { const { id } = PALANCA[i]; setOrden((o) => (o.includes(id) ? o.filter((p) => p !== id) : [...o, id])); }}
        />
        <Deslizador nombre={es ? 'Parte del ingreso que se lleva el capital' : 'Share of income that goes to capital'} valor={alfa * 100} min={30} max={55} alMover={(v) => setAlfa(v / 100)} escrito={pct(alfa * 100, lang)} />
        <p className="min-h-[3em] text-[15px] leading-relaxed text-gray-200" aria-live="polite">
          {orden.length ? (es ? `En ese orden suman: ${suma}.` : `In that order they add: ${suma}.`) : (es ? 'Préndelas en distinto orden: la misma palanca suma más cuando llega después.' : 'Switch them on in a different order: the same lever adds more when it comes later.')}
        </p>
      </>}
    >
      <Lienzo
        alto={380} altoCel={214}
        aria={es ? `Dos tarimas de cajas: ${total} de ${PAIS[pais].es} junto a 100 de Estados Unidos` : `Two pallets of boxes: ${total} from ${PAIS[pais].en} next to 100 from the United States`}
        pintar={(g, { w, h, dt, cel, quieto }) => {
          const { cae } = m.current;
          const a = Math.min((w * (cel ? 0.45 : 0.38)) / (2 * LADO), (h - (cel ? 66 : 84)) / (LADO + PISOS * 1.08));
          const base = h - (cel ? 46 : 56) - LADO * a;
          // las cajas caen una tras otra; las que sobran se levantan
          const antes = cae.slice();
          for (let n = 0; n < 200; n++) {
            const va = n >= 100 || n < total;
            if (quieto) cae[n] = va ? 1 : 0;
            else if (va && (n % 100 === 0 || antes[n - 1] > 0.03)) cae[n] = Math.min(1, cae[n] + dt * 2.4);
            else if (!va && (n === 99 || antes[n + 1] < 0.9)) cae[n] = Math.max(0, cae[n] - dt * 4);
          }
          [0, 1].forEach((lado) => {
            const cx = w * (cel ? [0.25, 0.75] : [0.28, 0.72])[lado], P = enTarima(cx, base, a);
            // la tarima de madera y el hueco de lo que falta
            bloque(g, P, [-0.12, -0.12, -0.42], [LADO + 0.24, LADO + 0.24, 0.32], '#7a5c3c');
            g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 1.2; g.setLineDash([3, 5]); g.beginPath();
            [[0, 0], [LADO, 0], [LADO, LADO], [0, LADO], [0, 0]].forEach(([i, j], n) => { const [x, y] = P(i, j, PISOS); if (n) g.lineTo(x, y); else g.moveTo(x, y); });
            [[LADO, 0], [LADO, LADO], [0, LADO]].forEach(([i, j]) => { g.moveTo(...P(i, j, PISOS)); g.lineTo(...P(i, j, 0)); });
            g.stroke(); g.setLineDash([]);
            for (let n = 0; n < 100; n++) {
              const p = cae[lado * 100 + n];
              if (!p) continue;
              const [i, j] = CELDAS[n % 25], color = lado || n < cortes[0] ? COLOR.gris : (PALANCA.find((q) => q.id === orden[cortes.findIndex((c) => n < c) - 1]) ?? PALANCA[0]).color;
              g.globalAlpha = Math.min(1, p * 2.5);
              bloque(g, P, [i + 0.05, j + 0.05, Math.floor(n / 25) + 0.03 + 3.4 * (1 - p * p)], [0.9, 0.9, 0.9], color);
              g.globalAlpha = 1;
            }
            obrero(g, cx - a * LADO * 0.78, base + LADO * a + (cel ? 6 : 8), a * 2.5, lado ? COLOR.gris : COLOR.violeta);
            // cuántas cajas y de quién, en el mismo renglón
            const cuantas = lado ? '100' : cifra(total, 0, lang), quien = lado ? (es ? 'Estados Unidos' : 'United States') : PAIS[pais][lang], [grande, chica] = [letra(cel ? 22 : 30, 600), letra(cel ? 13.5 : 16)];
            g.textAlign = 'left'; g.textBaseline = 'alphabetic';
            g.font = chica; const an = g.measureText(quien).width; g.font = grande; const ac = g.measureText(cuantas).width + 8;
            g.fillStyle = '#fff'; g.fillText(cuantas, cx - (an + ac) / 2, h - 8);
            g.fillStyle = TENUE; g.font = chica; g.fillText(quien, cx - (an + ac) / 2 + ac, h - 8);
          });
        }}
      />
      <Leyenda de={[{ color: COLOR.gris, x: es ? 'lo que ya produce' : 'already produced', forma: 'zona' }, ...PALANCA.map((p) => ({ color: p.color, x: es ? `lo que suma ${p.id === 'k' ? 'el capital' : `la ${p.x.es}`}` : `added by ${p.x.en}`, forma: 'zona' as const }))]} />
    </Figura>
  );
}

// --- Figura 3: quién trabaja dónde ----------------------------------------------------------------------
type Mezcla = 'MEX' | 'ESP' | 'DEU';
/** Empresas chicas, medianas y grandes: personas ocupadas y valor agregado. México en %; España y Alemania en miles de personas y miles de millones de euros. */
const EMPRESAS: Record<Mezcla, { gente: number[]; valor: number[] }> = {
  MEX: { gente: [41.4, 29.9, 28.7], valor: [16.0, 29.7, 54.3] },
  ESP: { gente: [4211.5, 4622.1, 4708.2], valor: [167.9, 265.4, 319.0] },
  DEU: { gente: [5759.7, 11868.0, 13001.7], valor: [333.5, 760.3, 1183.0] },
};
/** Miles de pesos por persona en las grandes: 54.3 % de 15 667 990 millones entre 28.7 % de 27 965 433 personas. */
const GRANDE = 1060;
const reparto = (z: Mezcla) => { const { gente } = EMPRESAS[z], t = gente[0] + gente[1] + gente[2]; return gente.map((v) => v / t); };
const rinden = (z: Mezcla) => { const { gente, valor } = EMPRESAS[z]; return valor.map((v, i) => (GRANDE * (v / gente[i])) / (valor[2] / gente[2])); };
const promedio = (r: Mezcla, q: Mezcla) => { const v = rinden(q); return reparto(r).reduce((s, p, i) => s + p * v[i], 0); };
const ORIGEN = Array.from({ length: 100 }, (_, i) => (i < 41 ? 0 : i < 71 ? 1 : 2));
/** Dónde trabaja cada una de cien personas: las que sobran entre las chicas pasan a donde faltan. */
const destino = (z: Mezcla) => {
  const p = reparto(z), falta = [0, Math.round(p[1] * 100) - 30, Math.round(p[2] * 100) - 29];
  return ORIGEN.map((o, i) => { const salto = 41 - falta[1] - falta[2]; return o || i < salto ? o : i < salto + falta[1] ? 1 : 2; });
};
const TAMANO: { color: string; x: Dos; cel: Dos; de: Dos }[] = [
  { color: COLOR.azul, x: { es: 'Micro', en: 'Micro' }, cel: { es: 'Micro', en: 'Micro' }, de: { es: 'micro: hasta 10 personas', en: 'micro: up to 10 people' } },
  { color: COLOR.naranja, x: { es: 'Pequeñas y medianas', en: 'Small and medium' }, cel: { es: 'Pymes', en: 'SMEs' }, de: { es: 'pequeñas y medianas: 11 a 250', en: 'small and medium: 11 to 250' } },
  { color: COLOR.verde, x: { es: 'Grandes', en: 'Large' }, cel: { es: 'Grandes', en: 'Large' }, de: { es: 'grandes: más de 250', en: 'large: over 250' } },
];

function Empresas({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [quienes, setQuienes] = useState<Mezcla>('MEX');
  const [cuanto, setCuanto] = useState<Mezcla>('MEX');
  const prom = promedio(quienes, cuanto), sube = 100 * (prom / promedio('MEX', 'MEX') - 1);
  const donde = useMemo(() => destino(quienes), [quienes]);
  const cambian = donde.filter((d, i) => d !== ORIGEN[i]).length;
  const m = useRef({ clave: '', gente: [] as { x: number; y: number }[], ancho: [0, 0, 0], alto: [0, 0, 0], prom: 0 });
  const paises = [{ v: 'MEX' as const, x: es ? 'México' : 'Mexico' }, { v: 'ESP' as const, x: es ? 'España' : 'Spain' }, { v: 'DEU' as const, x: es ? 'Alemania' : 'Germany' }];
  return (
    <Figura
      id="empresas"
      titulo={es ? 'Cien trabajadores del censo económico de México, según el tamaño de su empresa' : 'One hundred workers in Mexico’s economic census, by the size of their firm'}
      pie={es
        ? 'Cálculo propio con los Censos Económicos 2024 del INEGI, que miden 2023 [@inegi], y las estadísticas de empresas por tamaño de la OCDE para 2024 [@tamano]. El ancho de cada edificio es su parte de los trabajadores, la altura es el valor agregado por persona y el área, lo que aporta. Los cortes no son idénticos (la OCDE usa 9 y 249 personas) y el censo mexicano, que cubre el sector privado y las empresas paraestatales, incluye la banca. Es aritmética: supone que quien se cambia rinde como los que ya estaban.'
        : 'My own calculation with INEGI’s 2024 Economic Census, which measures 2023 [@inegi], and the OECD business statistics by size for 2024 [@tamano]. The width of each building is its share of workers, the height is value added per person and the area, what it contributes. The cut-offs are not identical (the OECD uses 9 and 249 people) and the Mexican census, which covers the private sector and state-owned companies, includes banks. This is arithmetic: it assumes that whoever moves produces as much as those already there.'}
      datos={<>
        <Dato valor={cifra(prom, 0, lang)} nombre={es ? 'miles de pesos por persona, promedio' : 'thousand pesos per person, average'} />
        <Dato valor={conSigno(sube, lang) + porciento(lang)} nombre={es ? 'frente al México de 2023' : 'against Mexico in 2023'} tono={sube < 0.5 ? undefined : 'bien'} />
        <Dato valor={cifra(cambian, 0, lang)} nombre={es ? 'de cada 100 cambian de empresa' : 'in 100 change firm'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'Repartir a los trabajadores como en' : 'Spread workers as in'} valor={quienes} de={paises} alElegir={setQuienes} />
        <Opciones nombre={es ? 'Que las demás rindan, frente a las grandes, como en' : 'Let the rest produce, relative to large firms, as in'} valor={cuanto} de={paises} alElegir={setCuanto} />
      </>}
    >
      <Lienzo
        alto={430} altoCel={400}
        aria={es ? `Tres edificios según el tamaño de la empresa; el promedio es de ${cifra(prom, 0, lang)} mil pesos por persona` : `Three buildings by firm size; the average is ${cifra(prom, 0, lang)} thousand pesos per person`}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const s = m.current;
          const [izq, der, arr, suelo, hueco] = [cel ? 34 : 44, w - (cel ? 4 : 10), 34, h - (cel ? 106 : 112), cel ? 6 : 12];
          const Y = (v: number) => suelo - (v / 1100) * (suelo - arr);
          const util = der - izq - 2 * hueco, altos = rinden(cuanto), partes = reparto(quienes);
          const nuevo = s.clave !== `${w}x${h}` || quieto;
          const hacia = (de: number, a: number) => (nuevo ? a : de + (a - de) * Math.min(1, dt * 3.5));
          s.ancho = s.ancho.map((v, i) => hacia(v, partes[i] * util));
          s.alto = s.alto.map((v, i) => hacia(v, altos[i]));
          s.prom = hacia(s.prom, prom);
          const x0 = [izq, izq + s.ancho[0] + hueco, izq + s.ancho[0] + s.ancho[1] + 2 * hueco];
          // la escala
          g.font = letra(12); g.textBaseline = 'middle'; g.textAlign = 'right'; g.lineWidth = 1;
          [250, 500, 750, 1000].forEach((v) => { g.strokeStyle = 'rgba(255,255,255,.09)'; g.beginPath(); g.moveTo(izq, Y(v)); g.lineTo(der, Y(v)); g.stroke(); g.fillStyle = COLOR.gris; g.fillText(cifra(v, 0, lang), izq - 6, Y(v)); });
          g.textAlign = 'left'; g.font = letra(13); g.fillStyle = '#d1d5db'; g.fillText(es ? 'valor agregado, miles de pesos por persona' : 'value added, thousand pesos per person', 0, 10);
          // los edificios: muchos locales chicos, varios talleres y una sola torre
          TAMANO.forEach(({ color }, b) => {
            const [an, al] = [s.ancho[b], suelo - Y(s.alto[b])], locales = Math.max(1, Math.round(an / [cel ? 17 : 26, cel ? 46 : 84, 9999][b])), paso = an / locales;
            for (let l = 0; l < locales; l++) {
              const [x, y, lw] = [x0[b] + l * paso, suelo - al, paso - (locales > 1 ? 2.5 : 0)];
              const muro = g.createLinearGradient(0, y, 0, suelo); muro.addColorStop(0, tono(color, 0.5)); muro.addColorStop(1, tono(color, 0.26));
              g.fillStyle = muro; g.beginPath(); g.roundRect(x, y, lw, al, [3, 3, 0, 0]); g.fill();
              g.fillStyle = color; g.fillRect(x, y, lw, 3);
              // ventanas: siempre las mismas prendidas, y de vez en cuando una se apaga
              const [cw, ch] = cel ? [8, 11] : [12, 15], cols = Math.max(1, Math.floor((lw - 5) / cw)), filas = Math.floor((al - (b ? 10 : 20)) / ch), mx = x + (lw - cols * cw) / 2;
              for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
                const u = Math.abs(Math.sin(b * 91.7 + l * 37.3 + f * 12.9898 + c * 78.233) * 43758.5453) % 1;
                g.fillStyle = u < 0.74 && Math.sin(t * (0.2 + u * 0.4) + u * 90) > -0.93 ? tono(color, 1.25) : tono(color, 0.2);
                g.fillRect(mx + c * cw + cw * 0.18, y + 9 + f * ch, cw * 0.64, ch * 0.56);
              }
              // los locales chicos tienen toldo
              if (!b) for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#e8edf8' : color; g.fillRect(x + (k * lw) / 4, suelo - 11, lw / 4, 5); }
            }
          });
          g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(izq, suelo + 0.5); g.lineTo(der, suelo + 0.5); g.stroke();
          // los dos promedios
          const linea = (v: number, color: string, guion: number[]) => { g.strokeStyle = color; g.lineWidth = 2; g.setLineDash(guion); g.beginPath(); g.moveTo(izq, Y(v)); g.lineTo(der, Y(v)); g.stroke(); g.setLineDash([]); };
          const placa = (x: string, cx: number, y: number, peso = 600) => { g.font = letra(cel ? 12.5 : 14, peso); const an = g.measureText(x).width; g.fillStyle = 'rgba(8,11,21,.86)'; g.beginPath(); g.roundRect(cx - an / 2 - 5, y - 9.5, an + 10, 19, 6); g.fill(); g.fillStyle = '#fff'; g.fillText(x, cx, y); };
          linea(promedio('MEX', 'MEX'), COLOR.gris, [4, 5]); linea(s.prom, '#fff', []);
          g.textAlign = 'center';
          s.alto.forEach((v, b) => placa(cifra(v, 0, lang), x0[b] + s.ancho[b] / 2, Y(v) - 14));
          const dice = `${es ? 'promedio' : 'average'} ${cifra(s.prom, 0, lang)}`; g.font = letra(cel ? 12.5 : 14, 600);
          placa(dice, izq + g.measureText(dice).width / 2 + 8, Y(s.prom) - (cel ? 14 : 15));
          // la gente, del color de la empresa donde empezó
          const hileras = cel ? 4 : 3, cuantos = [0, 0, 0], total = [0, 1, 2].map((b) => donde.filter((d) => d === b).length);
          if (s.clave === '') s.gente = ORIGEN.map(() => ({ x: -1, y: 0 }));
          s.gente.forEach((p, i) => {
            const b = donde[i], n = cuantos[b]++, cols = Math.ceil(total[b] / hileras), ancho = s.ancho[b] / cols;
            const [mx, my] = [x0[b] + (Math.floor(n / hileras) + 0.5) * ancho + ((n % hileras) % 2 ? ancho * 0.18 : -ancho * 0.18), suelo + (cel ? 16 : 19) + (n % hileras) * (cel ? 12 : 17)];
            const lejos = Math.hypot(mx - p.x, my - p.y), v = nuevo || p.x < 0 ? 1e9 : (cel ? 80 : 150) * dt * (1 + lejos / 160);
            const k = lejos > v ? v / lejos : 1; p.x += (mx - p.x) * k; p.y += (my - p.y) * k;
            const anda = lejos > 2 && !nuevo, brinco = anda ? Math.abs(Math.sin(t * 11 + i)) * 2 : 0, e = cel ? 0.72 : 1;
            g.fillStyle = tono(TAMANO[ORIGEN[i]].color, ORIGEN[i] !== b ? 1.35 : 0.95);
            g.beginPath(); g.arc(p.x, p.y - 6.4 * e - brinco, 2.9 * e, 0, 7); g.roundRect(p.x - 3.1 * e, p.y - 2.9 * e - brinco, 6.2 * e, 8.4 * e, [3 * e, 3 * e, 1, 1]); g.fill();
          });
          s.clave = `${w}x${h}`;
          TAMANO.forEach(({ x, cel: corto }, b) => {
            const cx = x0[b] + s.ancho[b] / 2;
            g.fillStyle = '#fff'; g.font = letra(cel ? 13 : 14.5, 600); g.fillText((s.ancho[b] < 150 ? corto : x)[lang], cx, h - 30);
            g.fillStyle = TENUE; g.font = letra(cel ? 12 : 13); g.fillText(es ? `${total[b]} de 100` : `${total[b]} in 100`, cx, h - 11);
          });
        }}
      />
      <Leyenda de={[...TAMANO.map((z) => ({ color: z.color, x: z.de[lang], forma: 'zona' as const })), { color: COLOR.gris, x: es ? 'promedio de México en 2023' : 'Mexico’s average in 2023' }]} />
    </Figura>
  );
}

// --- Figura 4: una línea de producción ------------------------------------------------------------------
const ESTACION: { x: Dos; s: number }[] = [
  { x: { es: 'Corte', en: 'Cutting' }, s: 40 }, { x: { es: 'Doblado', en: 'Bending' }, s: 50 }, { x: { es: 'Soldadura', en: 'Welding' }, s: 75 },
  { x: { es: 'Pintura', en: 'Painting' }, s: 60 }, { x: { es: 'Empaque', en: 'Packing' }, s: 45 },
];
const N = ESTACION.length;
/** Lo que tarda una pieza: la media de la estación, repartida con una lognormal de coeficiente de variación `cv`. */
const tarda = (media: number, cv: number, azar: Azar) => { const v = Math.log(1 + cv * cv); return media * Math.exp(Math.sqrt(v) * normal(azar) - v / 2); };

/** Pasa 6000 piezas por la línea y mide lo que ocurre cuando ya tomó ritmo. Una pieza empieza cuando llegó de la estación anterior
 *  y la suya quedó libre, y solo sale de ella cuando hay lugar adelante: `espacio` piezas en el estante más la que está en la máquina. */
function medir(medias: number[], cv: number, espacio: number) {
  const azar = azarDe(170), total = 6000, desde = 1000, ultima = medias.length - 1;
  const sale = medias.map(() => new Float64Array(total)), trabaja = medias.map(() => 0), llena = medias.map(() => 0);
  let dentro = 0;
  for (let n = 0; n < total; n++) {
    for (let j = 0; j <= ultima; j++) {
      const empieza = Math.max(j ? sale[j - 1][n] : 0, n ? sale[j][n - 1] : 0), dura = tarda(medias[j], cv, azar), atras = n - espacio - 1;
      sale[j][n] = Math.max(empieza + dura, j < ultima && atras >= 0 ? sale[j + 1][atras] : 0);
      if (n < desde) continue;
      trabaja[j] += dura; llena[j] += sale[j][n] - empieza - dura;
      if (!j) dentro -= empieza;
      if (j === ultima) dentro += sale[j][n];
    }
  }
  const rato = sale[ultima][total - 1] - sale[ultima][desde - 1], piezas = total - desde;
  return { porHora: (3600 * piezas) / rato, enLinea: dentro / rato, minutos: dentro / piezas / 60, trabaja: trabaja.map((v) => v / rato), llena: llena.map((v) => v / rato) };
}

type Pieza = { x: number; y: number; hecha: number };
type Puesto = { pieza: Pieza | null; falta: number; total: number; ve: 'trabaja' | 'espera' | 'llena' };
type Taller = { clave: string; azar: Azar; puestos: Puesto[]; estantes: Pieza[][]; salen: Pieza[]; hechas: number; reloj: number; cuello: number };
const abrir = (clave: string): Taller => ({
  clave, azar: azarDe(5), estantes: ESTACION.map(() => []), salen: [], hechas: 0, reloj: 0, cuello: -1,
  puestos: ESTACION.map(() => ({ pieza: null, falta: 0, total: 1, ve: 'espera' })),
});
/** La misma regla de `medir`, paso a paso: de la última estación a la primera, cada una suelta su pieza si hay lugar y toma la siguiente. */
function avanzar(s: Taller, dt: number, medias: number[], cv: number, espacio: number) {
  s.reloj += dt;
  for (let j = N - 1; j >= 0; j--) {
    const p = s.puestos[j], estante = s.estantes[j], sigue = s.puestos[j + 1];
    if (p.pieza) {
      p.falta -= dt;
      if (p.falta > 0) continue;
      if (sigue && estante.length >= espacio && (sigue.pieza || estante.length)) { p.ve = 'llena'; continue; }
      p.pieza.hecha = j + 1;
      (sigue ? estante : s.salen).push(p.pieza);
      if (!sigue) s.hechas++;
      p.pieza = null;
    }
    const nueva = j ? s.estantes[j - 1].shift() : { x: -40, y: -1, hecha: 0 };
    if (!nueva) { p.ve = 'espera'; continue; }
    p.pieza = nueva; p.total = p.falta = tarda(medias[j], cv, s.azar); p.ve = 'trabaja';
  }
}

const LAMINA = '#a9b4cc';
/** Una pieza según por cuántas estaciones pasó; `f` es lo que lleva hecho la siguiente. El origen es el centro de su base. */
function pieza(g: Lapiz, hecha: number, f = 0) {
  if (hecha >= 5) { g.fillStyle = '#c79a64'; g.fillRect(-12, -14, 24, 14); g.fillStyle = '#e6c493'; g.fillRect(-2, -14, 4, 14); g.fillRect(-12, -14, 24, 2); return; }
  if (hecha < 2) {
    const [medio, giro] = [hecha ? 7 : 12, hecha ? f * Math.PI / 2 : 0];
    g.fillStyle = LAMINA; g.fillRect(-medio, -3.5, medio * 2, 3.5);
    if (!hecha) { g.globalAlpha = 1 - Math.max(0, f - 0.7) * 3.3; g.fillRect(-19 - f * 3, -3.5, 6.5, 3.5); g.fillRect(12.5 + f * 3, -3.5, 6.5, 3.5); g.globalAlpha = 1; return; }
    [-1, 1].forEach((l) => { g.save(); g.translate(l * 7, -1.7); g.scale(l, 1); g.rotate(-giro); g.fillRect(0, -1.8, 9, 3.5); g.restore(); });
    return;
  }
  const color = hecha === 4 ? COLOR.azul : LAMINA, pinta = hecha === 3 ? f : 0;
  const cuerpo = (c: string) => { g.fillStyle = c; g.fillRect(-9, -3.5, 18, 3.5); g.fillRect(-10, -11, 3.5, 11); g.fillRect(6.5, -11, 3.5, 11); if (hecha > 2 || f > 0) g.fillRect(-10, -12.5, 20 * (hecha > 2 ? 1 : f), 3); };
  cuerpo(color);
  if (pinta) { g.globalAlpha = pinta; cuerpo(COLOR.azul); g.globalAlpha = 1; }
  if (hecha === 3) { g.fillStyle = COLOR.naranja; g.globalAlpha = 1 - pinta; [[-8.2, -9.5], [8.2, -9.5]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill(); }); g.globalAlpha = 1; }
}
const ACERO = '#6d7b9a', OSCURO = '#2a3552';
const portico = (g: Lapiz) => { g.fillStyle = OSCURO; g.fillRect(-32, -80, 7, 80); g.fillRect(25, -80, 7, 80); g.fillStyle = ACERO; g.beginPath(); g.roundRect(-35, -88, 70, 12, 3); g.fill(); };
/** Las cinco máquinas. El origen es el centro de la mesa, `f` es lo que lleva de la pieza y `si` dice si está trabajando. */
const MAQUINA: ((g: Lapiz, f: number, si: boolean, t: number) => void)[] = [
  (g, f, si) => {                                                            // cizalla
    portico(g);
    const y = -44 + (si ? Math.max(0, Math.sin(f * Math.PI * 3)) ** 2 * 38 : 0);
    g.fillStyle = OSCURO; g.fillRect(-3, -76, 6, y + 60);
    g.fillStyle = ACERO; g.fillRect(-24, y - 18, 48, 10);
    g.fillStyle = '#e8edf8'; g.beginPath(); g.moveTo(-24, y - 8); g.lineTo(24, y - 8); g.lineTo(24, y - 5); g.lineTo(-24, y + 3); g.closePath(); g.fill();
  },
  (g, f, si) => {                                                            // plegadora
    portico(g);
    const y = -44 + (si ? Math.sin(f * Math.PI) * 26 : 0);
    g.fillStyle = OSCURO; g.fillRect(-18, -76, 5, y + 58); g.fillRect(13, -76, 5, y + 58);
    g.fillStyle = ACERO; g.fillRect(-22, y - 20, 44, 11);
    g.fillStyle = '#e8edf8'; g.beginPath(); g.moveTo(-7, y - 9); g.lineTo(7, y - 9); g.lineTo(5, y + 13); g.lineTo(-5, y + 13); g.closePath(); g.fill();
  },
  (g, f, si, t) => {                                                         // brazo que suelda
    const x = -9 + 18 * f, y = -13, codo = [-20 + f * 7, -66 + Math.sin(f * 6) * 3];
    g.fillStyle = OSCURO; g.fillRect(27, -88, 5, 88); g.fillRect(-3, -88, 35, 4);
    if (si) { const luz = g.createRadialGradient(x, y, 0, x, y, 34); luz.addColorStop(0, 'rgba(255,244,214,.95)'); luz.addColorStop(0.25, 'rgba(255,180,90,.5)'); luz.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = luz; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = COLOR.naranja; g.lineWidth = 8; g.beginPath(); g.moveTo(-30, -8); g.lineTo(codo[0], codo[1]); g.lineTo(x + 2, y - 22); g.stroke();
    g.strokeStyle = '#e8edf8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 2, y - 20); g.lineTo(x, y - 2); g.stroke();
    g.fillStyle = OSCURO; g.beginPath(); g.arc(codo[0], codo[1], 4.5, 0, 7); g.arc(x + 2, y - 22, 3.6, 0, 7); g.fill(); g.beginPath(); g.roundRect(-39, -12, 18, 12, 3); g.fill();
    if (!si) return;
    g.lineWidth = 1.3; g.strokeStyle = '#ffd9a0'; g.beginPath();
    for (let i = 0; i < 13; i++) { const u = (t * (2.2 + (i % 4) * 0.5) + i * 0.37) % 1, a = -0.25 - ((i * 0.77) % 2.7), r = 5 + u * 24; g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r + u * u * 22); g.lineTo(x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4) + u * u * 26); }
    g.stroke();
  },
  (g, f, si, t) => {                                                         // cabina de pintura
    g.fillStyle = 'rgba(77,143,240,.10)'; g.strokeStyle = ACERO; g.lineWidth = 3; g.beginPath(); g.roundRect(-33, -84, 66, 84, [10, 10, 0, 0]); g.fill(); g.stroke();
    const x = si ? Math.sin(f * Math.PI * 5) * 13 : 0;
    g.fillStyle = OSCURO; g.fillRect(-26, -72, 52, 4);
    if (si) {
      const niebla = g.createLinearGradient(0, -52, 0, -4); niebla.addColorStop(0, 'rgba(120,175,255,.75)'); niebla.addColorStop(1, 'rgba(77,143,240,.12)');
      poligono(g, niebla, [[x - 2, -52], [x + 2, -52], [x + 14, -3], [x - 14, -3]]);
      g.fillStyle = 'rgba(190,215,255,.9)'; for (let i = 0; i < 12; i++) { const u = (t * 1.7 + i * 0.31) % 1; g.fillRect(x + Math.sin(i * 5.1) * 13 * u, -52 + u * 48, 1.4, 1.4); }
    }
    g.fillStyle = '#e8edf8'; g.beginPath(); g.roundRect(x - 5, -70, 10, 13, 2); g.fill(); g.fillRect(x - 2, -57, 4, 5);
  },
  (g, f, si) => {                                                            // empacadora
    portico(g);
    const y = si ? -50 + 22 * Math.min(1, f * 1.6) : -50;
    g.fillStyle = OSCURO; g.fillRect(-3, -76, 6, y + 66); g.fillStyle = ACERO; g.beginPath(); g.roundRect(-16, y - 12, 32, 7, 2); g.fill();
    if (!si) return;
    // la caja se cierra sobre la pieza
    g.fillStyle = 'rgba(199,154,100,.88)'; g.fillRect(-14, -16, 28, 16);
    g.strokeStyle = '#e6c493'; g.lineWidth = 2.4; const a = 2.3 * (1 - Math.min(1, f * 1.5));
    [-1, 1].forEach((l) => { g.beginPath(); g.moveTo(l * 14, -16); g.lineTo(l * (14 - Math.cos(a) * 13), -16 - Math.sin(a) * 13); g.stroke(); });
  },
];

function Linea({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [mejor, setMejor] = useState<boolean[]>(ESTACION.map(() => false));
  const [cv, setCv] = useState(0.2);
  const [espacio, setEspacio] = useState(3);
  const medias = ESTACION.map((e, j) => e.s * (mejor[j] ? 0.6 : 1));
  const r = useMemo(() => medir(ESTACION.map((e, j) => e.s * (mejor[j] ? 0.6 : 1)), cv, espacio), [mejor, cv, espacio]);
  const antes = useMemo(() => medir(ESTACION.map((e) => e.s), cv, espacio).porHora, [cv, espacio]);
  const sube = 100 * (r.porHora / antes - 1), cuello = medias.indexOf(Math.max(...medias));
  const cambiar = (j: number) => setMejor((a) => a.map((v, i) => (i === j ? !v : v)));
  const m = useRef<Taller>(abrir(''));
  const dibujo = useRef({ lado: 0, paso: 1 });
  return (
    <Figura
      id="linea"
      titulo={es ? 'Cinco estaciones y un cuello de botella' : 'Five stations and one bottleneck'}
      pie={es
        ? 'Simulación con tiempos inventados. Una estación mejorada tarda 40 % menos. Los números de arriba y las barras salen de pasar 5000 piezas por el mismo modelo, después de descartar las primeras mil; el tiempo de cada pieza sigue una distribución lognormal. En el dibujo, un segundo son 45 de la planta.'
        : 'Simulation with made-up times. An improved station takes 40% less. The numbers above and the bars come from running 5000 pieces through the same model, after dropping the first thousand; the time of each piece follows a lognormal distribution. In the drawing, one second is 45 seconds in the plant.'}
      datos={<>
        <Dato valor={cifra(r.porHora, 0, lang)} nombre={es ? 'piezas por hora' : 'pieces per hour'} />
        <Dato valor={conSigno(sube, lang) + porciento(lang)} nombre={es ? 'frente a la línea sin mejoras' : 'against the unimproved line'} tono={mejor.includes(true) ? (sube > 3 ? 'bien' : 'mal') : undefined} />
        <Dato valor={cifra(r.enLinea, 0, lang)} nombre={es ? 'piezas dentro de la línea' : 'pieces inside the line'} />
        <Dato valor={`${cifra(r.minutos, 0, lang)} min`} nombre={es ? 'tarda cada una en cruzarla' : 'for each one to get through'} />
      </>}
      controles={<>
        <Interruptores nombre={es ? 'Mejorar una estación (o tócala en el dibujo)' : 'Improve a station (or tap it in the drawing)'} de={ESTACION.map((e, j) => ({ x: e.x[lang], si: mejor[j] }))} alTocar={cambiar} />
        <div className="grid gap-y-5">
          <Deslizador nombre={es ? 'Cuánto varía el tiempo de cada pieza' : 'How much the time of each piece varies'} valor={cv * 100} min={0} max={100} paso={10} alMover={(v) => setCv(v / 100)} escrito={pct(cv * 100, lang)} />
          <Deslizador nombre={es ? 'Lugares en el estante entre estaciones' : 'Slots on the rack between stations'} valor={espacio} min={0} max={6} alMover={setEspacio} escrito={cifra(espacio, 0, lang)} />
        </div>
      </>}
    >
      <Lienzo
        alto={352} altoCel={238}
        aria={es ? `Línea de cinco estaciones que saca ${cifra(r.porHora, 0, lang)} piezas por hora; el cuello de botella es ${ESTACION[cuello].x.es.toLowerCase()}` : `Five-station line putting out ${cifra(r.porHora, 0, lang)} pieces per hour; the bottleneck is ${ESTACION[cuello].x.en.toLowerCase()}`}
        alPunto={(x, y, tipo) => { const j = Math.floor((x - dibujo.current.lado) / dibujo.current.paso); if (tipo === 'toca' && y > 30 && j >= 0 && j < N) cambiar(j); }}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const [lado, u0] = [cel ? 0 : 12, (w - (cel ? 0 : 24)) / N];
          dibujo.current = { lado, paso: u0 };
          const u = Math.min(1.4, u0 / 112), mesa = h - (cel ? 90 : 126), piso = mesa + 26 * u;
          const xM = (j: number) => lado + u0 * (j + 0.38), xE = (j: number) => lado + u0 * (j + 0.89);
          const clave = `${w}x${h}${quieto ? `${mejor}${cv}${espacio}` : ''}`;
          let nuevo = false;
          if (m.current.clave !== clave) {                                   // arranca con una hora ya trabajada
            nuevo = true; m.current = abrir(clave);
            for (let i = 0; i < 3600; i++) avanzar(m.current, 1, medias, cv, espacio);
            m.current.salen = []; m.current.hechas = 0; m.current.reloj = 0;
          }
          const s = m.current;
          for (let i = 0; i < 3; i++) if (dt) avanzar(s, dt * 15, medias, cv, espacio);
          // el piso, los rodillos y los estantes
          g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, piso, w, h - piso);
          g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, piso); g.lineTo(w, piso); g.stroke();
          g.fillStyle = OSCURO; g.fillRect(0, mesa, w, 5 * u);
          g.fillStyle = ACERO; g.beginPath(); for (let x = 5; x < w; x += 9 * u) { g.moveTo(x + 2 * u, mesa + 2.5 * u); g.arc(x, mesa + 2.5 * u, 1.7 * u, 0, 7); } g.fill();
          const alto = 14.5 * u;
          for (let j = 0; j < N - 1; j++) {
            const x = xE(j), sitios = Math.max(espacio, s.estantes[j].length), arriba = mesa - sitios * alto;
            if (!sitios) continue;
            g.strokeStyle = 'rgba(200,208,224,.5)'; g.lineWidth = 1.4; g.beginPath();
            [-1, 1].forEach((l) => { g.moveTo(x + l * 17.5 * u, mesa); g.lineTo(x + l * 17.5 * u, arriba); });
            for (let k = 1; k <= sitios; k++) { g.moveTo(x - 17.5 * u, mesa - k * alto); g.lineTo(x + 17.5 * u, mesa - k * alto); }
            g.stroke();
          }
          // las piezas van hacia su lugar
          const poner = (p: Pieza, x: number, y: number, f = 0) => {
            const k = quieto || nuevo || p.y < 0 ? 1 : Math.min(1, dt * 11);
            p.x += (x - p.x) * k; p.y += (y - p.y) * k;
            g.save(); g.translate(p.x, p.y); g.scale(u, u); pieza(g, p.hecha, f); g.restore();
          };
          s.estantes.forEach((e, j) => e.forEach((p, k) => poner(p, xE(j), mesa - k * alto - 0.5)));
          s.salen = s.salen.filter((p) => p.x < w + 20); s.salen.forEach((p) => { p.x += dt * 150; poner(p, p.x, mesa); });
          s.puestos.forEach((p, j) => {
            const x = xM(j), f = Math.max(0, Math.min(1, 1 - p.falta / p.total)), si = p.ve === 'trabaja';
            if (p.pieza) poner(p.pieza, x, mesa, f);
            g.save(); g.translate(x, mesa); g.scale(u, u);
            g.fillStyle = OSCURO; g.fillRect(-28, 5, 6, 21); g.fillRect(22, 5, 6, 21);
            MAQUINA[j](g, f, si, t);
            // la lámpara: encendida si trabaja, un aro si espera, un cuadro si no tiene dónde dejar la pieza
            const color = si ? COLOR.bien : p.ve === 'llena' ? COLOR.mal : COLOR.gris;
            g.strokeStyle = ACERO; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -86); g.lineTo(0, -96); g.stroke();
            if (si) { const luz = g.createRadialGradient(0, -101, 1, 0, -101, 15); luz.addColorStop(0, 'rgba(75,227,173,.6)'); luz.addColorStop(1, 'rgba(75,227,173,0)'); g.fillStyle = luz; g.beginPath(); g.arc(0, -101, 15, 0, 7); g.fill(); }
            g.beginPath(); if (p.ve === 'llena') g.rect(-5, -106, 10, 10); else g.arc(0, -101, 5, 0, 7);
            if (p.ve === 'espera') { g.strokeStyle = color; g.lineWidth = 2; g.stroke(); } else { g.fillStyle = color; g.fill(); }
            g.restore();
            // nombre, tiempo y en qué se le va el rato
            const cx = x + (cel ? 6 : 0), ancho = u0 * (cel ? 0.78 : 0.72), by = piso + (cel ? 44 : 54);
            g.textAlign = 'center'; g.textBaseline = 'alphabetic';
            g.fillStyle = '#fff'; g.font = letra(cel ? 12.5 : 15, 600); g.fillText(ESTACION[j].x[lang], cx, piso + (cel ? 19 : 24));
            g.fillStyle = mejor[j] ? COLOR.bien : TENUE; g.font = letra(cel ? 12 : 13.5, mejor[j] ? 600 : 400); g.fillText(`${mejor[j] ? '✓ ' : ''}${cifra(medias[j], 0, lang)} s`, cx, piso + (cel ? 35 : 43));
            let va = cx - ancho / 2;
            [[r.trabaja[j], COLOR.bien], [r.llena[j], COLOR.mal], [Math.max(0, 1 - r.trabaja[j] - r.llena[j]), '#48536d']].forEach(([v, c]) => { g.fillStyle = c as string; const an = (v as number) * ancho; if (an > 0.6) g.fillRect(va, by, an - 0.6, cel ? 6 : 8); va += an; });
            g.fillStyle = TENUE; g.font = letra(cel ? 12 : 13); g.fillText(cel ? pct(r.trabaja[j] * 100, lang) : `${es ? 'trabaja' : 'busy'} ${pct(r.trabaja[j] * 100, lang)}`, cx, by + (cel ? 21 : 24));
          });
          g.textAlign = 'right'; g.fillStyle = TENUE; g.font = letra(cel ? 12.5 : 14);
          if (!quieto) g.fillText(es ? `${s.hechas} terminadas en ${Math.round(s.reloj / 60)} min` : `${s.hechas} finished in ${Math.round(s.reloj / 60)} min`, w - 4, 14);
          g.textAlign = 'center';
          // el letrero del cuello camina hasta la estación más lenta
          const meta = xM(cuello); s.cuello = s.cuello < 0 || quieto ? meta : s.cuello + (meta - s.cuello) * Math.min(1, dt * 4);
          const dice = es ? 'cuello de botella' : 'bottleneck'; g.font = letra(cel ? 12.5 : 14, 600);
          const an = g.measureText(dice).width + 18, cy = mesa - 128 * u, cx = Math.max(an / 2 + 2, Math.min(w - an / 2 - 2, s.cuello));
          g.fillStyle = '#fff'; g.beginPath(); g.roundRect(cx - an / 2, cy - 22, an, 23, 8); g.moveTo(s.cuello - 6, cy + 0.5); g.lineTo(s.cuello + 6, cy + 0.5); g.lineTo(s.cuello, cy + 8); g.fill();
          g.fillStyle = '#0a0e1b'; g.textBaseline = 'middle'; g.fillText(dice, cx, cy - 10);
        }}
      />
      <Leyenda de={[{ color: COLOR.bien, x: es ? 'trabajando' : 'working', forma: 'punto' }, { color: COLOR.gris, x: es ? 'esperando pieza' : 'waiting for a piece', forma: 'aro' }, { color: COLOR.mal, x: es ? 'sin dónde dejar la pieza' : 'nowhere to put the piece', forma: 'zona' }]} />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { brecha: Brecha, palancas: Palancas, empresas: Empresas, linea: Linea },
  fuentes: {
    oit: { quien: 'ILOSTAT', anio: '2025', titulo: 'Estimaciones modeladas de la OIT: producto por hora y horas semanales', en: 'ILO modelled estimates: output per hour and weekly hours', url: 'https://rshiny.ilo.org/dataexplorer42/?lang=en&id=GDP_2HRW_NOC_NB_A' },
    hall: { quien: 'Hall, R. E. y Jones, C. I.', anio: '1999', titulo: 'Why Do Some Countries Produce So Much More Output per Worker than Others?, Quarterly Journal of Economics 114(1), 83-116', url: 'https://web.stanford.edu/~chadj/pon400.pdf' },
    pwt: { quien: 'Feenstra, R. C., Inklaar, R. y Timmer, M. P.', anio: '2015', titulo: 'The Next Generation of the Penn World Table, American Economic Review 105(10), 3150-3182; datos: Penn World Table 11.0 (2025), DataverseNL', en: 'The Next Generation of the Penn World Table, American Economic Review 105(10), 3150-3182; data: Penn World Table 11.0 (2025), DataverseNL', url: 'https://doi.org/10.34894/FABVLR' },
    cepal: { quien: 'CEPAL', anio: '2026', titulo: 'Panorama de las Políticas de Desarrollo Productivo en América Latina y el Caribe, 2026, capítulo I', en: 'Panorama of Productive Development Policies in Latin America and the Caribbean, 2026, chapter I, in Spanish', url: 'https://repositorio.cepal.org/server/api/core/bitstreams/5169ac4c-605b-40c6-ac25-2c8a5fd76151/content' },
    caselli: { quien: 'Caselli, F.', anio: '2004', titulo: 'Accounting for Cross-Country Income Differences, NBER Working Paper 10828', url: 'https://www.nber.org/papers/w10828' },
    hendricks: { quien: 'Hendricks, L. y Schoellman, T.', anio: '2018', titulo: 'Human Capital and Development Accounting: New Evidence from Wage Gains at Migration, Quarterly Journal of Economics 133(2), 665-700', url: 'https://econpapers.repec.org/RePEc:oup:qjecon:v:133:y:2018:i:2:p:665-700' },
    hsieh: { quien: 'Hsieh, C.-T. y Klenow, P. J.', anio: '2009', titulo: 'Misallocation and Manufacturing TFP in China and India, Quarterly Journal of Economics 124(4), 1403-1448', url: 'http://klenow.com/MMTFP.pdf' },
    busso: { quien: 'Busso, M., Madrigal, L. y Pagés, C.', anio: '2012', titulo: 'Productivity and Resource Misallocation in Latin America, Inter-American Development Bank, IDB-WP-306', url: 'https://econpapers.repec.org/RePEc:idb:wpaper:4753' },
    bils: { quien: 'Bils, M., Klenow, P. J. y Ruane, C.', anio: '2020', titulo: 'Misallocation or Mismeasurement?, NBER Working Paper 26711', url: 'https://www.nber.org/papers/w26711' },
    haltiwanger: { quien: 'Haltiwanger, J., Kulick, R. y Syverson, C.', anio: '2018', titulo: 'Misallocation Measures: The Distortion That Ate the Residual, NBER Working Paper 24199', url: 'https://www.nber.org/papers/w24199' },
    inegi: { quien: 'INEGI', anio: '2025', titulo: 'Censos Económicos 2024, resultados definitivos, comunicado 79/25', en: 'Economic Census 2024, final results, press release 79/25, in Spanish', url: 'https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2025/ce/CE2024_def.pdf' },
    tamano: { quien: 'OECD', anio: '2026', titulo: 'Structural business statistics by size class and economic activity (ISIC Rev. 4)', url: 'https://data-explorer.oecd.org/vis?df%5Bds%5D=dsDisseminateFinalDMZ&df%5Bid%5D=DSD_SDBSBSC_ISIC4%40DF_SDBS_ISIC4&df%5Bag%5D=OECD.SDD.TPS' },
    laporta: { quien: 'La Porta, R. y Shleifer, A.', anio: '2014', titulo: 'Informality and Development, NBER Working Paper 20205', url: 'https://www.nber.org/papers/w20205' },
    ulyssea: { quien: 'Ulyssea, G.', anio: '2018', titulo: 'Firms, Informality, and Development: Theory and Evidence from Brazil, American Economic Review 108(8), 2015-2047', url: 'https://discovery.ucl.ac.uk/10131617/1/Ulyssea_aer.20141745.pdf' },
    wms: { quien: 'Bloom, N., Sadun, R. y Van Reenen, J.', anio: '2017', titulo: 'Management as a Technology?, CEP Discussion Paper 1433, London School of Economics', url: 'https://cep.lse.ac.uk/pubs/download/dp1433.pdf' },
    iacovone: { quien: 'Iacovone, L., Maloney, W. y McKenzie, D.', anio: '2022', titulo: 'Improving Management with Individual and Group-Based Consulting: Results from a Randomized Experiment in Colombia, Review of Economic Studies 89(1), 346-371', url: 'https://poverty-action.org/sites/default/files/ColombiaManagementPaper_ReStud_RevisionSept2020.pdf' },
    india: { quien: 'Bloom, N., Eifert, B., Mahajan, A., McKenzie, D. y Roberts, J.', anio: '2013', titulo: 'Does Management Matter? Evidence from India, Quarterly Journal of Economics 128(1), 1-51', url: 'https://econpapers.repec.org/RePEc:oup:qjecon:v:128:y:2013:i:1:p:1-51' },
    despues: { quien: 'Bloom, N., Mahajan, A., McKenzie, D. y Roberts, J.', anio: '2018', titulo: 'Do Management Interventions Last? Evidence from India, World Bank Policy Research Working Paper 8339', url: 'https://documents1.worldbank.org/curated/en/346001518549616744/pdf/WPS8339.pdf' },
    decada: { quien: 'Iacovone, L., McKenzie, D. y Maloney, W.', anio: '2026', titulo: 'Group Consulting Continues to Benefit Firms after a Decade: Experimental Evidence from Colombian Auto Parts Firms, World Bank Policy Research Working Paper 11278', url: 'https://poverty-action.org/sites/default/files/2026-06/Iacovone%2C%20McKenzie%2C%20Maloney%202026.pdf' },
    cursos: { quien: 'McKenzie, D.', anio: '2020', titulo: 'Small Business Training to Improve Management Practices in Developing Countries: Reassessing the Evidence for Training Doesn’t Work, World Bank Policy Research Working Paper 9408', url: 'https://documents1.worldbank.org/curated/en/593081600709463800/pdf/Small-Business-Training-to-Improve-Management-Practices-in-Developing-Countries-Reassessing-the-Evidence-for-39-Training-Doesn-t-Work-39.pdf' },
    atkin: { quien: 'Atkin, D. y otros', anio: '2015', titulo: 'Organizational Barriers to Technology Adoption: Evidence from Soccer-Ball Producers in Pakistan, NBER Working Paper 21417', url: 'https://www.nber.org/papers/w21417' },
    brynjolfsson: { quien: 'Brynjolfsson, E., Li, D. y Raymond, L.', anio: '2025', titulo: 'Generative AI at Work, Quarterly Journal of Economics 140(2), 889-942', url: 'https://econpapers.repec.org/RePEc:oup:qjecon:v:140:y:2025:i:2:p:889-942.' },
    metr: { quien: 'Becker, J. y otros', anio: '2025', titulo: 'Measuring the Impact of Early-2025 AI on Experienced Open-Source Developer Productivity', url: 'https://arxiv.org/abs/2507.09089' },
    metr26: { quien: 'Becker, J. y otros', anio: '2026', titulo: 'We are Changing our Developer Productivity Experiment Design, METR', url: 'https://metr.org/blog/2026-02-24-uplift-update/' },
    schmitz: { quien: 'Schmitz, J. A.', anio: '2005', titulo: 'What Determines Productivity? Lessons from the Dramatic Recovery of the U.S. and Canadian Iron Ore Industries Following Their Early 1980s Crisis, Journal of Political Economy 113(3), 582-625', url: 'https://web.stanford.edu/~klenow/Schmitz.pdf' },
    lineas: { quien: 'Gershwin, S. B.', anio: '2016', titulo: 'Introduction to Manufacturing Systems, Single-part-type, multiple stage systems, MIT OpenCourseWare 2.854', url: 'https://ocw.mit.edu/courses/2-854-introduction-to-manufacturing-systems-fall-2016/872f23705b7d329bfd6a4df923e01045_MIT2_854F16_SinglePart.pdf' },
    oee: { quien: 'Bengtsson, M., Andersson, L.-G. y Ekström, P.', anio: '2020', titulo: 'Misconceptions Within the Use of Overall Equipment Effectiveness, SPS2020, IOS Press, 36-47', url: 'https://doi.org/10.3233/ATDE200141' },
    burman: { quien: 'Burman, M., Gershwin, S. B. y Suyematsu, C.', anio: '1998', titulo: 'Hewlett-Packard Uses Operations Research to Improve the Design of a Printer Production Line, Interfaces 28(1), 24-36', url: 'https://ocw.mit.edu/courses/15-763j-manufacturing-system-and-supply-chain-design-spring-2005/927f8afe974aa94c4237ce29084982de_burman_inter_art.pdf' },
    little: { quien: 'Gershwin, S. B.', anio: '2016', titulo: 'Introduction to Manufacturing Systems, Markov Processes and Queues, MIT OpenCourseWare 2.854', url: 'https://ocw.mit.edu/courses/2-854-introduction-to-manufacturing-systems-fall-2016/5d3e9532c2ff6e156d48e41f9bd9576f_MIT2_854F16_Queueing.pdf' },
    horas: { quien: 'OECD', anio: '2026', titulo: 'Average annual hours actually worked per worker', url: 'https://data-explorer.oecd.org/vis?df%5Bds%5D=dsDisseminateFinalDMZ&df%5Bid%5D=DSD_HW%40DF_AVG_ANN_HRS_WKD&df%5Bag%5D=OECD.ELS.SAE' },
    niveles: { quien: 'OECD', anio: '2026', titulo: 'Productivity levels', url: 'https://data-explorer.oecd.org/vis?df%5Bds%5D=dsDisseminateFinalDMZ&df%5Bid%5D=DSD_PDB%40DF_PDB_LV&df%5Bag%5D=OECD.SDD.TPS' },
  },
  es: String.raw`
En 2023, una persona ocupada trabajó en México unas 41 horas por semana. En Alemania, menos de 30. Cada hora mexicana produjo 22.6 dólares y cada hora alemana, 79[@oit]. Al cerrar la semana eran 935 dólares contra 2349. Para empatar, la semana mexicana tendría que durar 104 horas. Son dólares internacionales de 2021, que descuentan la diferencia de precios entre países.

## Dos productividades

Un taller saca 480 piezas con 64 horas de trabajo. Su productividad laboral es una división, piezas entre horas: 7.5. Si alarga los turnos a 80 horas y saca 560, produce 17 % más y su productividad baja a 7.

En vez de piezas, un país cuenta su producto interno bruto, el valor de lo que produce:

| País | Horas por semana | Dólares por hora | Frente a EE. UU. |
| México | 41.4 | 22.6 | 29 % |
| Colombia | 42.8 | 18.1 | 23 % |
| Brasil | 37.8 | 20.9 | 27 % |
| Chile | 37.4 | 32.8 | 42 % |
| Perú | 37.2 | 15.1 | 19 % |
| Argentina | 35.6 | 32.3 | 41 % |
| Estados Unidos | 36.4 | 78.1 | 100 % |
| Alemania | 29.7 | 79.0 | 101 % |
^ Por persona ocupada, en 2023, el último año con datos nacionales de horas en los ocho países. Estimaciones de la Organización Internacional del Trabajo (OIT)[@oit].

Al año siguiente el taller compra máquinas. Por cada hora de trabajo hay 50 % más capital y salen 25 % más piezas. Al capital se le suele dar un peso de un tercio, más o menos la parte del ingreso que recibía en los países desarrollados a finales del siglo XX[@hall]. Va de exponente: $1.5^{1/3} = 1.145$. Lo que sobra es $1.25 / 1.145 = 1.09$.

Ese 9 % es lo que creció la productividad total de los factores (PTF), la parte del aumento que no explican las horas ni el capital. Se calcula por descarte, y ahí caen la tecnología, el orden del taller y los errores de medida.

## Setenta años

La Penn World Table lleva la comparación hasta 1950, contada por trabajador[@pwt]. En 1980 un mexicano producía 72 % de lo que producía un estadounidense; en 2023, 30 %. También bajó en dinero, de 55 500 a 45 200 dólares al año. Colombia pasó de 36 a 27 %. Chile cayó a 30 % en 1985 y subió a 42 %. Corea del Sur salió de 12 % en 1953 y llegó a 69 %.

{{brecha}}

Con Brasil y Argentina importa la vara: a precios de 2021 caen desde 1980, y con los de cada época suben. En 2025, según la CEPAL, el producto por hora de la región creció 0.7 % y la distancia con el resto del mundo siguió aumentando[@cepal].

## De dónde sale la diferencia

La primera sospecha es que falta capital. En 2023 un trabajador mexicano tenía 27 % del capital de uno de Estados Unidos y 74 % de su índice de capital humano, que valora los años de escuela. Con los pesos de antes:

$$ 0.27^{1/3} \times 0.74^{2/3} = 0.53 $$

Debería producir 53 de cada 100 y produce 29. Ese 55 % es su eficiencia, otra vez la PTF.

{{palancas}}

Las palancas se multiplican. Por sí solo, el capital agrega 16 cajas; si llega cuando las otras dos ya están, 35.

Cuánto pesa cada una se discute. En 2004 Caselli resumía que la eficiencia pesaba al menos tanto como el capital físico y el humano juntos[@caselli]. Hendricks y Schoellman compararon lo que ganaba la misma gente antes y después de migrar a Estados Unidos, y le dan 60 % de la distancia al capital humano[@hendricks]. También cambia con el peso del capital: con un tercio, la eficiencia de Chile es 75 % de la de Estados Unidos; con 55 %, cerca del peso que la Penn World Table le calcula a Chile, sube a 98 %.

### Quién trabaja dónde

Un país también rinde poco si la gente y las máquinas están en las empresas que menos producen. Hsieh y Klenow calcularon que repartirlas como en Estados Unidos subiría la PTF manufacturera de China entre 30 y 50 % y la de India entre 40 y 60 %[@hsieh]. En diez países de América Latina, un estudio del BID calculó de 45 a 127 %, según el país y el año, con una vara más exigente: un reparto del todo eficiente[@busso]. La medida tiene críticos: corregir errores en los datos quita 20 % de la ganancia en India[@bils], y un cambio en la demanda o en los costos puede pasar por mal reparto[@haltiwanger].

En México una pista es el tamaño. En 2023, el censo económico encontró a 41 de cada 100 trabajadores en negocios de hasta diez personas, y cada uno agregó 217 mil pesos de valor (lo que produce menos lo que gasta en materiales y servicios). En los de más de 250 fueron 1060 mil[@inegi].

{{empresas}}

Con los trabajadores repartidos como en Alemania, el promedio sube 26 %. Si además las empresas menores rindieran frente a las grandes como allá, 55 %. Un trabajador alemán produce 151 % más que uno mexicano[@oit], así que a las grandes también les falta.

En ese censo, 64 % de los negocios son informales[@inegi]. La Porta y Shleifer sostienen que producen demasiado poco para prosperar como formales[@laporta]. En Brasil, Ulyssea calculó que eso vale para cerca de la mitad: 42 % podría formalizarse y prefiere no hacerlo, y a 9 % lo frena el costo de entrar[@ulyssea].

### Cómo se dirigen las empresas

La Encuesta Mundial de Gestión califica de 1 a 5 si una empresa mide lo que hace, fija metas y premia a quien las cumple. Entre 2004 y 2014, las manufacturas de Estados Unidos sacaron 3.31, las de México 2.90 y las de Colombia 2.58. Con la PTF de 2011, sus autores le atribuyen a la gestión 30 % de la distancia entre México y Estados Unidos, y 17 % de la de Colombia[@wms]. Desde adentro se nota poco: en 2014 las empresas colombianas se ponían 3.76 y sacaban 2.50[@iacovone].

## Lo que se ha probado

Para saber qué funciona se sortea: unas fábricas reciben ayuda y otras sirven de comparación.

En India, plantas textiles recibieron cinco meses de consultoría gratis. Casi todas anotaban sus defectos y ninguna tenía un sistema para analizarlos. La productividad subió 17 % en el primer año[@india]. En 2017 habían dejado cerca de la mitad de los cambios y seguían rindiendo más que las otras[@despues].

En Colombia, a unos fabricantes de autopartes les tocó un consultor propio (29 000 dólares por empresa), a otros uno para cada cuatro a seis empresas (10 000) y al resto, solo un diagnóstico. Siete u ocho años después, las del consultor compartido vendían 55 % más que las del diagnóstico, en parte porque habían cerrado menos. El efecto del consultor propio fue cerca de la mitad y no se distingue de cero ni del otro[@decada]. Los cursos para dueños de negocios pequeños dan menos: 4.7 % más ventas en promedio[@cursos].

En Sialkot, Pakistán, unos investigadores regalaron a fabricantes de balones una técnica de corte que ahorra material, y quince meses después pocos la usaban. A los cortadores les pagaban por pieza y la técnica los atrasaba, al menos al principio. Ofrecerles cerca de un mes de ingresos por dominarla subió la adopción[@atkin].

Según datos de 5172 agentes de soporte, un asistente de inteligencia artificial introducido por etapas subió 15 % los casos resueltos por hora, y más entre los novatos[@brynjolfsson]. En otra prueba, de comienzos de 2025, 16 programadores con experiencia tardaron 19 % más con ella, y creían haber ahorrado 20 %[@metr]. En febrero de 2026 sus autores creían que ya ayudaba más, pero no lograban medirlo bien: cada vez más programadores se quedaban fuera de la prueba por no trabajar sin ella[@metr26].

Un caso, sin sorteo, muestra lo que hace la competencia. A comienzos de los ochenta, Brasil ofreció mineral de hierro más barato a los clientes de las minas de Estados Unidos y Canadá. En pocos años esas minas duplicaron su productividad laboral, sobre todo por quitar reglas como la que prohibía al operador reparar su propia máquina[@schmitz].

## Dentro de la planta

Primero se mide el ritmo de cada estación. La más lenta es el cuello de botella: la línea no puede ir más rápido que ella, y lo que las anteriores hagan de más se acumula enfrente[@lineas].

{{linea}}

La línea de la figura saca 48 piezas por hora, el ritmo de la soldadura (3600 / 75). Mejorar el corte no agrega ninguna. La misma mejora en la soldadura la lleva a 60 y pasa el cuello a la pintura.

La eficiencia global del equipo (OEE, por sus siglas en inglés) dice a dónde se van los minutos del cuello. En un turno de 480 minutos la máquina paró 60: disponibilidad de 87.5 %. En los otros 420, a 30 segundos por pieza, cabían 840 y salieron 714: desempeño de 85 %. De esas, 700 quedaron bien: calidad de 98 %.

$$ 0.875 \times 0.85 \times 0.98 = 0.729 $$

Dio 73 de cada 100 piezas buenas posibles. En 98 empresas suecas, con datos de 2006 a 2012, el promedio fue 51.5 %, aunque no hay una definición única[@oee].

[La variabilidad](/notas/capacidad-de-proceso) cuesta aunque los promedios estén bien. Si una estación se atrasa y no hay piezas guardadas, la siguiente se queda sin trabajo y ese rato no se recupera. Con mucha variación y sin lugar en los estantes, la línea de la figura baja de 48 a 31. En 1993 Hewlett-Packard montó una línea para 300 000 impresoras al mes y, con los paros reales, el cálculo daba 125 000. Con inventario en unos pocos puntos llegó a entre 250 000 y 300 000[@burman].

En una oficina la pieza es un trámite. Con 30 expedientes abiertos y 6 cerrados por semana, cada uno tarda en promedio 5 semanas. Es la ley de Little: lo que hay adentro es igual al ritmo por el tiempo[@little]. Abrir menos a la vez acorta la espera, si el ritmo no baja.

## Lo que hay que leer con cuidado

- La OCDE advierte que sus horas sirven para seguir tendencias y no para comparar niveles entre países[@horas].
- Importa a quién se cuenta. En 2023, una hora mexicana valía 40 % de una estadounidense según la OCDE y 29 % según la OIT. Ese año la OCDE contó 40.5 millones de ocupados en México y la Penn World Table, 59.5[@niveles;@pwt;@oit].
- Cada experimento cubre un ramo y pocas empresas. En otro podría salir distinto.

## Ejercicios

?? Una línea tiene estaciones de 30, 48 y 40 segundos por pieza. ¿Cuántas saca por hora? ¿Y si la primera baja a 20?
=> 3600 / 48 = 75. Con la primera en 20 siguen siendo 75, y crece el montón frente a la segunda.

?? El producto por hora de un país creció 6 % y su capital por hora, 9 %. Si el capital pesa un tercio, ¿cuánto creció la PTF?
=> Con cambios pequeños, el exponente multiplica y la división se vuelve resta: 6 − 9 / 3 = 3 %.

?? La mitad de los trabajadores está en empresas donde cada uno produce 10 por hora y la otra mitad, donde produce 30. Diez de cada cien pasan a las segundas. ¿Cuánto sube el promedio?
=> Si rinden como los de allá, pasa de 20 a 0.4 × 10 + 0.6 × 30 = 22, un 10 % más. Si siguen en 10, no sube. La [[empresas]] supone lo primero.
`,
  en: String.raw`
In 2023 the average worker in Mexico put in about 41 hours a week. In Germany, fewer than 30. Each Mexican hour produced 22.6 dollars and each German hour, 79[@oit]. By the end of the week that was 935 dollars against 2349. To catch up, the Mexican week would have to last 104 hours. These are 2021 international dollars, which strip out price differences between countries.

## Two kinds of productivity

A workshop turns out 480 pieces with 64 hours of work. Its labor productivity is a division, pieces over hours: 7.5. If it stretches its shifts to 80 hours and turns out 560, it produces 17% more and its productivity falls to 7.

Instead of pieces, a country counts its gross domestic product, the value of what it produces:

| Country | Hours per week | Dollars per hour | Against the US |
| Mexico | 41.4 | 22.6 | 29% |
| Colombia | 42.8 | 18.1 | 23% |
| Brazil | 37.8 | 20.9 | 27% |
| Chile | 37.4 | 32.8 | 42% |
| Peru | 37.2 | 15.1 | 19% |
| Argentina | 35.6 | 32.3 | 41% |
| United States | 36.4 | 78.1 | 100% |
| Germany | 29.7 | 79.0 | 101% |
^ Per person employed, in 2023, the latest year with national data on hours in all eight countries. International Labour Organization (ILO) estimates[@oit].

The next year the workshop buys machines. For each hour of work there is 50% more capital and 25% more pieces come out. Capital is usually given a weight of one third, roughly the share of income it received in developed countries in the late twentieth century[@hall]. It goes in as an exponent: $1.5^{1/3} = 1.145$. That leaves $1.25 / 1.145 = 1.09$.

That 9% is the growth of total factor productivity (TFP), the part of the increase that neither hours nor capital explain. It is worked out by elimination, so technology, shop-floor order and measurement errors all end up in it.

## Seventy years

The Penn World Table takes the comparison back to 1950, counted per worker[@pwt]. In 1980 a Mexican worker produced 72% of what an American did; in 2023, 30%. It also fell in money, from 55,500 to 45,200 dollars a year. Colombia went from 36 to 27%. Chile dropped to 30% in 1985 and climbed to 42%. South Korea started at 12% in 1953 and reached 69%.

{{brecha}}

With Brazil and Argentina the yardstick matters: at 2021 prices they fall from 1980 on, and at the prices of each period they rise. In 2025, according to ECLAC (CEPAL), the region’s output per hour grew 0.7% and the gap with the rest of the world kept widening[@cepal].

## Where the difference comes from

The first suspect is a lack of capital. In 2023 a Mexican worker had 27% of a US worker’s capital and 74% of their human capital index, which values years of schooling. With the weights from before:

$$ 0.27^{1/3} \times 0.74^{2/3} = 0.53 $$

They should produce 53 out of every 100 and produce 29. That 55% is their efficiency, TFP again.

{{palancas}}

The levers multiply. On its own, capital adds 16 boxes; once the other two are in place, 35.

Their weights are disputed. In 2004 Caselli summed up that efficiency weighed at least as much as physical and human capital together[@caselli]. Hendricks and Schoellman compared what the same people earned before and after migrating to the United States, and credit human capital with 60% of the gap[@hendricks]. It also changes with the weight of capital: at one third, Chile’s efficiency is 75% of the US level; at 55%, close to the weight the Penn World Table calculates for Chile, it rises to 98%.

### Who works where

A country also produces little if its people and machines are in the firms that produce least. Hsieh and Klenow worked out that spreading them as in the United States would raise manufacturing TFP by 30 to 50% in China and 40 to 60% in India[@hsieh]. In ten Latin American countries, an IDB study put it at 45 to 127%, depending on the country and year, against a tougher yardstick: a fully efficient allocation[@busso]. The measure has critics: correcting errors in the data removes 20% of the gain in India[@bils], and a shift in demand or in costs can pass for bad allocation[@haltiwanger].

In Mexico one clue is size. In 2023 the economic census found 41 out of every 100 workers in businesses of up to ten people, and each added 217 thousand pesos of value (what it produces minus what it spends on materials and services). In those with more than 250 it was 1060 thousand[@inegi].

{{empresas}}

With workers spread as in Germany, the average rises 26%. If the smaller firms also produced as much relative to the large ones as they do there, 55%. A German worker produces 151% more than a Mexican one[@oit], so the large firms fall short too.

In that census, 64% of businesses are informal[@inegi]. La Porta and Shleifer argue that they produce too little to thrive as formal firms[@laporta]. In Brazil, Ulyssea worked out that this holds for about half of them: 42% could become formal and would rather not, and 9% are held back by the cost of entry[@ulyssea].

### How firms are run

The World Management Survey grades from 1 to 5 whether a firm measures what it does, sets targets and rewards those who meet them. Between 2004 and 2014, manufacturers in the United States scored 3.31, in Mexico 2.90 and in Colombia 2.58. Using TFP for 2011, its authors attribute to management 30% of the gap between Mexico and the United States, and 17% of Colombia’s[@wms]. It is hard to notice from the inside: in 2014 Colombian firms gave themselves 3.76 and scored 2.50[@iacovone].

## What has been tested

To find out what works, researchers draw lots: some factories get help and others serve as the comparison.

In India, textile plants got five months of free consulting. Almost all recorded their defects and none had a system to analyze them. Productivity rose 17% in the first year[@india]. By 2017 they had dropped about half the changes and were still doing better than the others[@despues].

In Colombia, some auto parts makers got their own consultant (29,000 dollars per firm), others shared one among four to six firms (10,000) and the rest got only a diagnosis. Seven or eight years later, the firms with the shared consultant sold 55% more than those with the diagnosis, partly because fewer had closed. The individual consultant’s effect was about half of that and cannot be told apart from zero or from the other[@decada]. Courses for small business owners give less: 4.7% more sales on average[@cursos].

In Sialkot, Pakistan, researchers gave soccer-ball makers a cutting technique that saves material, and fifteen months later few were using it. The cutters were paid by the piece and the technique slowed them down, at least at first. Offering them about a month’s earnings for mastering it raised adoption[@atkin].

In data from 5172 support agents, an artificial intelligence assistant introduced in stages raised the cases solved per hour by 15%, and by more among novices[@brynjolfsson]. In another test, in early 2025, 16 experienced programmers took 19% longer with it, while believing they had saved 20%[@metr]. In February 2026 its authors thought it was already helping more but could not measure it well: a growing number of programmers stayed out of the test rather than work without it[@metr26].

One case, with no lottery, shows what competition can do. In the early eighties, Brazil offered cheaper iron ore to the customers of the mines in the United States and Canada. Within a few years those mines doubled their labor productivity, mostly by dropping rules like the one that kept operators from repairing their own machines[@schmitz].

## Inside the plant

First, measure the pace of each station. The slowest one is the bottleneck: the line cannot go any faster, and whatever the earlier ones make in excess piles up in front of it[@lineas].

{{linea}}

The line in the figure turns out 48 pieces per hour, the pace of welding (3600 / 75). Improving cutting adds none. The same improvement in welding takes it to 60 and moves the bottleneck to painting.

Overall equipment effectiveness (OEE) shows where the bottleneck’s minutes go. In a 480-minute shift the machine stopped for 60: availability of 87.5%. In the other 420, at 30 seconds per piece, there was room for 840 and 714 came out: performance of 85%. Of those, 700 were good: quality of 98%.

$$ 0.875 \times 0.85 \times 0.98 = 0.729 $$

It delivered 73 of every 100 good pieces it could have. In 98 Swedish companies, with data from 2006 to 2012, the average was 51.5%, although there is no single definition[@oee].

[Variability](/notas/capacidad-de-proceso) costs output even when the averages are right. If a station falls behind and no pieces are stored, the next one runs out of work, and that time does not come back. With a lot of variation and no room on the racks, the line in the figure drops from 48 to 31. In 1993 Hewlett-Packard set up a line for 300,000 printers a month and, with the real stoppages, the calculation gave 125,000. With inventory at a few points it reached between 250,000 and 300,000[@burman].

In an office the piece is a case file. With 30 open files and 6 closed per week, each takes 5 weeks on average. This is Little’s law: what is inside equals the rate times the time[@little]. Opening fewer at once shortens the wait, if the rate does not drop.

## What to read with care

- The OECD warns that its hours are meant for following trends and not for comparing levels between countries[@horas].
- It matters who gets counted. In 2023 a Mexican hour was worth 40% of an American one by the OECD’s numbers and 29% by the ILO’s. That year the OECD counted 40.5 million people employed in Mexico and the Penn World Table, 59.5[@niveles;@pwt;@oit].
- Each experiment covers one trade and few firms. In another it could turn out differently.

## Exercises

?? A line has stations of 30, 48 and 40 seconds per piece. How many does it turn out per hour? What if the first drops to 20?
=> 3600 / 48 = 75. With the first at 20 it is still 75, and the pile in front of the second grows.

?? A country’s output per hour grew 6% and its capital per hour, 9%. If capital has a weight of one third, how much did TFP grow?
=> With small changes, the exponent multiplies and the division turns into a subtraction: 6 − 9 / 3 = 3%.

?? Half of the workers are in firms where each produces 10 per hour and the other half, where each produces 30. Ten in every hundred move to the second kind. How much does the average rise?
=> If they produce like those already there, it goes from 20 to 0.4 × 10 + 0.6 × 30 = 22, 10% more. If they stay at 10, it does not rise. The first case is what [[empresas]] assumes.
`,
};
export default nota;
