// Nota: las tasas de interés en América Latina.
// Los datos mensuales están en tasas.datos.ts y los baja _tools/notas/tasas.py.
import { useEffect, useRef, useState } from 'react';
import { cifra, cifraCorta, porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano, { trazo } from '../Plano';
import { DESDE, INFLACION, TASA, type Pais } from './tasas.datos';

type Dos = { es: string; en: string };
type Punto = [number, number];
const PAIS: Record<Pais, Dos> = {
  CO: { es: 'Colombia', en: 'Colombia' }, MX: { es: 'México', en: 'Mexico' }, BR: { es: 'Brasil', en: 'Brazil' },
  CL: { es: 'Chile', en: 'Chile' }, PE: { es: 'Perú', en: 'Peru' }, AR: { es: 'Argentina', en: 'Argentina' },
};
const PAISES = Object.keys(PAIS) as Pais[];
const FONDO = '#0a0e1b';

/** Tasa real con la inflación que ya pasó, en %. */
const real = (tasa: number, inflacion: number) => ((1 + tasa / 100) / (1 + inflacion / 100) - 1) * 100;
/** Un número con el signo menos de verdad; con `mas`, también lleva el + adelante. */
const num = (x: number, d = 1, mas = false) => {
  const r = Number(x.toFixed(d));
  return `${r < 0 ? '−' : mas && r > 0 ? '+' : ''}${cifra(Math.abs(r), d)}`;
};
const MESES = { es: 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' '), en: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ') };
/** Los meses se cuentan desde enero de DESDE. */
const nombreMes = (k: number, lang: Idioma) => `${MESES[lang][k % 12]} ${DESDE + Math.floor(k / 12)}`;
const mesDe = (anio: number, mes: number) => (anio - DESDE) * 12 + mes - 1;
const ULTIMO = TASA.CO.length - 1;

const pausado = () => document.documentElement.dataset.movimiento === 'off';

/** Un número entre 0 y 1 que va llegando a su meta. */
function useSuave(meta: number) {
  const [v, setV] = useState(meta);
  const aqui = useRef(meta);
  useEffect(() => {
    let raf = 0, antes = 0;
    const paso = (ms: number) => {
      const falta = meta - aqui.current;
      const llego = pausado() || Math.abs(falta) < 0.002;
      aqui.current = llego ? meta : aqui.current + falta * Math.min(1, antes ? (ms - antes) / 170 : 0);
      antes = ms;
      setV(aqui.current);
      if (!llego) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [meta]);
  return v;
}

/** Mueve un control solo, hasta el final. */
function useMarcha(valor: number, pon: (v: number) => void, desde: number, hasta: number, segundos: number) {
  const [anda, setAnda] = useState(false);
  const aqui = useRef(valor);
  aqui.current = valor;
  useEffect(() => {
    if (!anda) return;
    let raf = 0, antes = 0;
    const paso = (ms: number) => {
      const dt = antes ? Math.min(0.05, (ms - antes) / 1000) : 0;
      antes = ms;
      const v = pausado() ? hasta : Math.min(hasta, aqui.current + ((hasta - desde) / segundos) * dt);
      pon(v);
      if (v < hasta) raf = requestAnimationFrame(paso); else setAnda(false);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [anda]);
  return { anda, tocar: () => { if (!anda && valor >= hasta) pon(desde); setAnda(!anda); } };
}

// --- Figura 1: el recorrido de un punto -------------------------------------------------------------
type Credito = 'vivienda' | 'consumo' | 'empresas';
const CREDITO: Record<Credito, Dos> = {
  vivienda: { es: 'Vivienda', en: 'Mortgages' }, consumo: { es: 'Consumo', en: 'Consumer' }, empresas: { es: 'Empresas', en: 'Business' },
};
/** Cuánto cambia la tasa de cada crédito nuevo por un punto de la de política, a los 0, 6, 12 y 18 meses. */
const REPASO: Record<string, Partial<Record<Credito, number[]>>> = {
  CO: { vivienda: [0, 0, 0.18, 0.28], consumo: [0, -0.52, 0.09, 0.59], empresas: [0, 0.38, 0.69, 0.94] },
  MX: { vivienda: [0, 0.17, 0.32, 0.31], consumo: [0, 1.05, 1.11, 1.14] },
  BR: { vivienda: [0, 0.25, 0.31, 0.34], consumo: [0, 1.54, 1.59, 1.81], empresas: [0, 0.85, 0.91, 0.87] },
  CL: { vivienda: [0, 0.29, 0.24, 0.23], consumo: [0, 0.97, 0.87, 0.94], empresas: [0, 0.89, 0.87, 0.89] },
};
/** Modelo del Banco Central de Brasil: puntos que le quita a la inflación anual, por trimestre. */
const TODO = [0, 0.0925, 0.1471, 0.2012, 0.2661, 0.2345, 0.2368, 0.2425, 0.2408, 0.2437, 0.2517, 0.2575, 0.2609, 0.2638, 0.2644, 0.2626, 0.2598];
const SIN_DOLAR = [0, 0.0017, 0.0184, 0.046, 0.0839, 0.1305, 0.1707, 0.2069, 0.2374, 0.2609, 0.2787, 0.2914, 0.2989, 0.3023, 0.3029, 0.3, 0.2954];
const SOLO_GASTO = [0, 0.0003, 0.0141, 0.0376, 0.0704, 0.1124, 0.1468, 0.1762, 0.1986, 0.2141, 0.2227, 0.2256, 0.2239, 0.2181, 0.2101, 0.1997, 0.1876];
const CAMINOS: { id: string; color: string; x: Dos; pone: number[] }[] = [
  { id: 'gasto', color: COLOR.azul, x: { es: 'Gasto', en: 'Spending' }, pone: SOLO_GASTO },
  { id: 'dolar', color: COLOR.naranja, x: { es: 'Dólar', en: 'Dollar' }, pone: TODO.map((v, i) => v - SIN_DOLAR[i]) },
  { id: 'expectativas', color: COLOR.verde, x: { es: 'Expectativas', en: 'Expectations' }, pone: SIN_DOLAR.map((v, i) => v - SOLO_GASTO[i]) },
  { id: 'todo', color: COLOR.violeta, x: { es: 'Todo junto', en: 'All together' }, pone: TODO },
];
/** Lee una lista a mitad de camino entre dos datos. */
const entre = (s: number[], x: number) => { const i = Math.min(s.length - 2, Math.floor(x)); return s[i] + (s[i + 1] - s[i]) * Math.min(1, x - i); };

const DIBUJO: Record<string, string> = {
  banco: 'M4 10 12 4.5 20 10zM6 10v7M10 10v7M14 10v7M18 10v7M4 19.5h16',
  dia: 'M12 4.5a7.5 7.5 0 1 0 .01 0M12 8v4l2.8 1.8',
  vivienda: 'M4.5 11.5 12 5l7.5 6.5M6.5 10v9h11v-9M10.3 19v-5h3.4v5',
  consumo: 'M6.5 9h11l1 10.5h-13zM9 9V8a3 3 0 0 1 6 0v1',
  empresas: 'M4.5 19V10l5 3.5V10l5 3.5V6h5v13z',
  dolar: 'M12 4a8 8 0 1 0 .01 0M14.7 9.7c-.4-1-1.4-1.4-2.7-1.4-1.5 0-2.6.7-2.6 1.9 0 2.5 5.3 1.2 5.3 3.7 0 1.2-1.2 1.9-2.7 1.9-1.4 0-2.4-.5-2.8-1.5M12 6.8v10.4',
  expectativas: 'M4.5 6h15v9.5h-8L7.5 19v-3.5h-3zM8.5 9.3h7M8.5 12.2h4',
  gasto: 'M4 5.5h2.3l2.2 9h8.6l1.9-6.5H7.2M9.8 17.7a.8.8 0 1 0 .01 0M15.8 17.7a.8.8 0 1 0 .01 0',
  precios: 'M5 5h7l7.5 7.5-7 7L5 12zM8.7 8.7h.01',
};
const HECHOS: Record<string, Path2D> = {};
const GOTAS = (() => { const a = azarDe(7); return Array.from({ length: 90 }, () => ({ s: a(), l: a() - 0.5, v: 0.1 + a() * 0.09, r: 0.9 + a() * 0.8 })); })();

const ETAPAS: { hasta: number; x: Dos }[] = [
  { hasta: 1, x: { es: 'El mismo día cambia la tasa a la que los bancos se prestan de un día para otro. Lo que paga la gente todavía no se mueve.', en: 'On the same day, the rate banks charge each other overnight changes. What people pay has not moved yet.' } },
  { hasta: 6, x: { es: 'El dólar es el atajo: en el modelo casi toda la rebaja de la inflación en estos meses viene de ahí. Los créditos nuevos empiezan a salir con otra tasa.', en: 'The dollar is the shortcut: in the model, almost all of the drop in inflation in these months comes from it. New loans start to come out at a different rate.' } },
  { hasta: 18, x: { es: 'Cada crédito recoge el cambio a su paso. A los 18 meses el de vivienda es el que menos se ha movido, porque mira las tasas a largo plazo.', en: 'Each loan picks up the change at its own pace. After 18 months mortgages have moved the least, because they follow long-term rates.' } },
  { hasta: 27, x: { es: 'El gasto toma el relevo. Quien iba a comprar o a invertir a crédito lo aplaza, y los precios suben más despacio.', en: 'Spending takes over. People who were going to buy or invest on credit put it off, and prices rise more slowly.' } },
  { hasta: 99, x: { es: 'El gasto llega a su máximo casi tres años después de la decisión. El dólar ya se devolvió y ahora empuja un poco al revés.', en: 'Spending peaks almost three years after the decision. The dollar has swung back and now pushes slightly the other way.' } },
];

function Recorrido({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [pais, setPais] = useState('CO');
  const [mes, setMes] = useState(12);
  const marcha = useMarcha(mes, setMes, 0, 48, 16);
  const creditos = Object.keys(REPASO[pais]) as Credito[];
  const llega = (c: Credito) => entre(REPASO[pais][c]!, Math.min(18, mes) / 6);
  const quita = (id: string) => entre(CAMINOS.find((c) => c.id === id)!.pone, mes / 3);
  const puntos = (x: number) => `${num(x, 2, true)} ${es ? 'puntos' : 'points'}`;
  const m = Math.round(mes);
  return (
    <Figura
      id="recorrido"
      titulo={es ? 'Un punto más, mes a mes' : 'One more point, month by month'}
      pie={es
        ? 'Dos estudios del Banco Central de Brasil en la misma línea de tiempo. Hasta los créditos: cuánto cambia en promedio su tasa por cada punto de la tasa de política, medido en cada país a 6, 12 y 18 meses y unido con rectas; después se deja el último dato[@canal]. El estudio advierte que los primeros seis meses recogen rezagos; ahí el consumo de Colombia sale negativo. En México, consumo son solo los créditos personales. De ahí a la inflación: un modelo para Brasil, con un punto más durante un año que luego se retira poco a poco[@caja]. El reparto entre gasto, dólar y expectativas es un cálculo propio, la resta entre las tres simulaciones publicadas. El ancho de cada corriente es su cifra, salvo en las dos que salen hacia el dólar y las expectativas, y cada mitad tiene su escala. Valores leídos de las gráficas publicadas.'
        : 'Two studies by the Central Bank of Brazil on the same timeline. Up to the loans: how much their rate changes on average for each point of the policy rate, measured in each country at 6, 12 and 18 months and joined with straight lines; after that the last value is kept[@canal]. The study warns that the first six months pick up lags; that is where consumer credit in Colombia comes out negative. In Mexico, consumer means personal loans only. From there to inflation: a model for Brazil, with one more point for a year that is then withdrawn little by little[@caja]. The split between spending, dollar and expectations is my own calculation, the difference between the three published simulations. The width of each stream is its value, except in the two leaving for the dollar and expectations, and each half has its own scale. Values read from the published charts.'}
      datos={<>
        <Dato valor={`${es ? 'mes' : 'month'} ${m}`} nombre={es ? 'desde la decisión' : 'since the decision'} />
        <Dato valor={num(-quita('todo'), 2, true)} nombre={es ? 'puntos de inflación (Brasil)' : 'points of inflation (Brazil)'} />
      </>}
      controles={<>
        <div className="space-y-4">
          <Deslizador nombre={es ? 'Meses desde la decisión' : 'Months since the decision'} valor={mes} min={0} max={48} alMover={setMes} escrito={String(m)} />
          <BotonFigura onClick={marcha.tocar}>{marcha.anda ? (es ? 'Pausar' : 'Pause') : (es ? 'Ver los 48 meses' : 'Watch all 48 months')}</BotonFigura>
        </div>
        <div className="space-y-4">
          <Opciones nombre={es ? 'Créditos en' : 'Loans in'} valor={pais} alElegir={setPais} de={Object.keys(REPASO).map((p) => ({ v: p, x: PAIS[p as Pais][lang] }))} />
          <p className="min-h-[7em] text-[15px] leading-relaxed text-gray-200 sm:min-h-[5em]">{ETAPAS.find((e) => mes < e.hasta)!.x[lang]}</p>
        </div>
      </>}
    >
      <Lienzo
        alto={432} altoCel={552}
        aria={`${es ? 'Mes' : 'Month'} ${m}. ${creditos.map((c) => `${CREDITO[c][lang]}: ${puntos(llega(c))}`).join('. ')}. ${es ? 'Inflación en el modelo de Brasil' : 'Inflation in the model for Brazil'}: ${puntos(-quita('todo'))}.`}
        pintar={(g, { w, h, t, cel }) => {
          // el dibujo avanza en `u` y se reparte en `v`: de izquierda a derecha, o de arriba abajo en un celular
          const U = cel ? [34, 124, 252, 404, 512] : [52, 190, 424, 650, w - 62];
          const V = (i: number) => (cel ? w * (0.1 + 0.2 * i) : 40 + 83 * i);
          const centro = cel ? w / 2 : V(2);
          const banco: Punto = [U[0], centro], dia: Punto = [U[1], centro], gasto: Punto = [U[3], V(1)], precios: Punto = [U[4], cel ? w * 0.6 : V(2)];
          const dolar: Punto = [U[2], V(3)], expectativas: Punto = [U[2], V(4)];
          const abre = Math.min(1, mes);
          const rios = [
            { de: banco, a: dia, ancho: 22, color: COLOR.gris },
            ...creditos.flatMap((c, i) => {
              const aqui: Punto = [U[2], V(i)], ancho = 22 * Math.max(0, llega(c));
              return [{ de: dia, a: aqui, ancho, color: COLOR.azul }, { de: aqui, a: gasto, ancho, color: COLOR.azul }];
            }),
            { de: dia, a: dolar, ancho: 10 * abre, color: COLOR.naranja }, { de: dia, a: expectativas, ancho: 10 * abre, color: COLOR.verde },
            { de: gasto, a: precios, ancho: 170 * quita('gasto'), color: COLOR.azul },
            { de: dolar, a: precios, ancho: 170 * Math.max(0, quita('dolar')), color: COLOR.naranja },
            { de: expectativas, a: precios, ancho: 170 * quita('expectativas'), color: COLOR.verde },
          ];
          rios.forEach((r, i) => {
            if (r.ancho < 0.05) return;
            const punto = (s: number, l: number): Punto => {
              const u = r.de[0] + (r.a[0] - r.de[0]) * s, v = r.de[1] + (r.a[1] - r.de[1]) * s * s * (3 - 2 * s) + l * r.ancho;
              return cel ? [v, u] : [u, v];
            };
            g.beginPath();
            for (let s = 0; s <= 1.001; s += 0.04) g.lineTo(...punto(s, -0.5));
            for (let s = 1; s >= -0.001; s -= 0.04) g.lineTo(...punto(s, 0.5));
            g.globalAlpha = 0.24; g.fillStyle = r.color; g.fill();
            g.globalAlpha = 0.95; g.beginPath();
            GOTAS.slice(0, Math.ceil(r.ancho * 2.4)).forEach((q) => { const [x, y] = punto((q.s + i * 0.31 + t * q.v) % 1, q.l * 0.86); g.moveTo(x + q.r, y); g.arc(x, y, q.r, 0, 7); });
            g.fill(); g.globalAlpha = 1;
          });
          const R = cel ? 17 : 20;
          const nodo = (p: Punto, id: string, color: string, nombre: string, valor: string, lado = false) => {
            const [x, y] = cel ? [p[1], p[0]] : p;
            const halo = g.createRadialGradient(x, y, R * 0.7, x, y, R * 2);
            halo.addColorStop(0, `${color}66`); halo.addColorStop(1, `${color}00`);
            g.fillStyle = halo; g.beginPath(); g.arc(x, y, R * 2, 0, 7); g.fill();
            g.fillStyle = '#0d1326'; g.strokeStyle = color; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.stroke();
            g.save(); g.translate(x, y); g.scale(R / 17, R / 17); g.translate(-12, -12);
            g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(HECHOS[id] ??= new Path2D(DIBUJO[id])); g.restore();
            const [px, py] = lado ? [x + R + 10, y - 3] : [x, y + R + 15];
            const renglon = (texto: string, dy: number, peso: number, tinta: string) => {
              g.font = letra(cel ? 12.5 : 13.5, peso);
              const largo = g.measureText(texto).width, x0 = lado ? px : Math.max(2, Math.min(w - largo - 2, px - largo / 2));
              g.fillStyle = `${FONDO}b8`; g.fillRect(x0 - 3, py + dy - 11, largo + 6, 15);
              g.fillStyle = tinta; g.fillText(texto, x0, py + dy);
            };
            g.textAlign = 'left'; g.textBaseline = 'alphabetic';
            renglon(nombre, 0, 600, '#fff');
            if (valor) renglon(valor, 16, 400, '#cbd3e3');
          };
          const uno = es ? '+1 punto' : '+1 point';
          nodo(banco, 'banco', COLOR.gris, es ? 'Banco central' : 'Central bank', uno, cel);
          nodo(dia, 'dia', COLOR.gris, es ? 'Tasa de un día' : 'One-day rate', uno, cel);
          creditos.forEach((c, i) => nodo([U[2], V(i)], c, COLOR.azul, CREDITO[c][lang], num(llega(c), 2, true)));
          nodo(dolar, 'dolar', COLOR.naranja, es ? 'Dólar' : 'Dollar', '');
          nodo(expectativas, 'expectativas', COLOR.verde, es ? 'Expectativas' : 'Expectations', '');
          nodo(gasto, 'gasto', COLOR.azul, es ? 'Gasto' : 'Spending', '', cel);
          nodo(precios, 'precios', COLOR.violeta, es ? 'Inflación' : 'Inflation', num(-quita('todo'), 2, true), cel);
        }}
      />
      <Plano
        x={[0, 48]} y={[-0.3, 0.05]} alto={208} altoCel={212} marcasX={[0, 6, 12, 18, 24, 30, 36, 42, 48]} marcasY={[-0.3, -0.2, -0.1, 0]}
        nombreX={es ? 'meses desde la decisión' : 'months since the decision'} nombreY={es ? 'Cambio en la inflación anual según el modelo, puntos' : 'Change in annual inflation in the model, points'}
        escribeY={(v) => num(v, 1)} alPunto={(x) => setMes(Math.round(x))}
        aria={`${es ? 'Aporte de cada camino en el mes' : 'Contribution of each path in month'} ${m}: ${CAMINOS.map((c) => `${c.x[lang]} ${num(-quita(c.id), 2)}`).join(', ')}`}
      >
        {({ X, Y, arr, aba }) => (
          <>
            <line x1={X(mes)} x2={X(mes)} y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.4} strokeDasharray="3 4" />
            {CAMINOS.map((c) => (
              <g key={c.id}>
                <path d={trazo(c.pone.map((v, i) => [X(i * 3), Y(-v)]))} fill="none" stroke={c.color} strokeWidth={c.id === 'todo' ? 3 : 2} strokeLinejoin="round" />
                <circle cx={X(mes)} cy={Y(-quita(c.id))} r={5} fill={c.color} stroke={FONDO} strokeWidth={2} />
              </g>
            ))}
          </>
        )}
      </Plano>
      <Leyenda de={CAMINOS.map((c) => ({ color: c.color, x: `${c.x[lang]} ${num(-quita(c.id), 2)}` }))} />
    </Figura>
  );
}

// --- Figura 2: seis países, con la inflación y sin ella -----------------------------------------------
const X_MES = (m: number) => DESDE + (m + 0.5) / 12;
/** Argentina publicaba una tasa nominal que se pagaba a plazos cortos: sin sumar la reinversión, su tasa real saldría mal. */
const CON_REAL: Pais[] = PAISES.filter((q) => q !== 'AR');

function Historia({ lang }: { lang: Idioma }) {
  const es = lang === 'es', p = porciento(lang);
  const [pais, setPais] = useState<Pais>('CO');
  const [ver, setVer] = useState('politica');
  const [mes, setMes] = useState(mesDe(2023, 10));
  const k = useSuave(ver === 'real' ? 1 : 0);
  const lejos = useSuave(pais === 'AR' && ver === 'politica' ? 1 : 0);
  const valor = (q: Pais, m: number, parte: number) => (q === 'AR' ? TASA[q][m] : TASA[q][m] + (real(TASA[q][m], INFLACION[q][m]) - TASA[q][m]) * parte);
  const hay = CON_REAL.filter((q) => TASA[q][mes] !== undefined);
  const enOrden = (parte: number) => [...hay].sort((a, b) => valor(b, mes, parte) - valor(a, mes, parte));
  const [porTasa, porReal] = [enOrden(0), enOrden(1)];
  const dato = (q: Pais, parte: number) => (parte ? num(valor(q, mes, 1)) : cifraCorta(TASA[q][mes])) + p;
  const lista = (orden: Pais[], parte: number) => orden.map((q) => `${PAIS[q][lang]} ${dato(q, parte)}`).join(', ');
  const sitio = useRef<Partial<Record<Pais, Punto>>>({});
  const tiene = TASA[pais][mes] !== undefined;
  const [antes, luego] = [porTasa.indexOf(pais) + 1, porReal.indexOf(pais) + 1];
  const dice = !tiene ? (es ? `${PAIS[pais].es} no tiene tasa de política en este mes.` : `${PAIS[pais].en} has no policy rate in this month.`)
    : pais === 'AR' ? (es ? 'La tasa de Argentina es nominal y se pagaba a plazos cortos. Sin sumar la reinversión de los intereses no se puede comparar, así que aquí no lleva tasa real.' : 'Argentina’s rate is nominal and was paid over short terms. It cannot be compared without adding the reinvested interest, so it gets no real rate here.')
    : antes === luego ? (es ? `${PAIS[pais].es} ocupa el mismo puesto, el ${antes}, en las dos listas.` : `${PAIS[pais].en} holds the same place, number ${antes}, on both lists.`)
    : es ? `${PAIS[pais].es} pasa del puesto ${antes} al ${luego} al descontar la inflación.` : `${PAIS[pais].en} moves from number ${antes} to ${luego} once inflation is taken out.`;
  return (
    <Figura
      id="historia"
      titulo={es ? 'Tasas de política, con la inflación y sin ella' : 'Policy rates, before and after inflation'}
      pie={es
        ? 'Tasa de política al cierre de cada mes[@bpitasa] e inflación de los doce meses anteriores[@bpiprecios], de enero de 2005 a noviembre de 2026. La tasa real es un cálculo propio con la fórmula de Fisher. La de Argentina se deja fuera porque su tasa es nominal y a plazos cortos; al elegir el país, el eje se estira para que quepa, y desde julio de 2025 no tiene tasa de política. Las otras cinco se toman como las publica cada banco: a las que no cuentan la reinversión diaria les sumaría menos de un punto.'
        : 'Policy rate at the end of each month[@bpitasa] and inflation over the previous twelve months[@bpiprecios], from January 2005 to November 2026. The real rate is my own calculation with the Fisher formula. Argentina’s is left out because its rate is nominal and for short terms; choosing the country stretches the axis, and since July 2025 it has had no policy rate. The other five are taken as each bank publishes them: counting daily reinvestment would add less than one point to those that leave it out.'}
      datos={tiene ? <>
        <Dato valor={dato(pais, 0)} nombre={es ? 'tasa de política' : 'policy rate'} />
        <Dato valor={num(INFLACION[pais][mes]) + p} nombre={es ? 'inflación' : 'inflation'} />
        {pais !== 'AR' && <Dato valor={dato(pais, 1)} nombre={es ? 'tasa real' : 'real rate'} />}
      </> : <Dato valor={es ? 'sin tasa' : 'no rate'} nombre={`${PAIS[pais][lang]}, ${nombreMes(mes, lang)}`} />}
      controles={<>
        <Opciones nombre={es ? 'País resaltado' : 'Highlighted country'} valor={pais} alElegir={setPais} de={PAISES.map((q) => ({ v: q, x: PAIS[q][lang] }))} />
        <div className="space-y-4">
          <Opciones nombre={es ? 'Qué dibujar' : 'What to draw'} valor={ver} alElegir={setVer} de={[{ v: 'politica', x: es ? 'Tasa de política' : 'Policy rate' }, { v: 'real', x: es ? 'Tasa real' : 'Real rate' }]} />
          <p className="min-h-[3.3em] text-[15px] leading-relaxed text-gray-200 sm:min-h-0">{dice}</p>
        </div>
        <Deslizador nombre={es ? 'Mes' : 'Month'} valor={mes} min={0} max={ULTIMO} alMover={setMes} escrito={nombreMes(mes, lang)} />
        <Opciones nombre={es ? 'Meses para mirar' : 'Months to look at'} valor={mes} alElegir={setMes} de={[mesDe(2021, 6), mesDe(2023, 6), mesDe(2023, 10), ULTIMO].map((m) => ({ v: m, x: nombreMes(m, lang) }))} />
      </>}
    >
      <Plano
        x={[DESDE, 2028.6]} y={[-8 - 62 * lejos, 20 + 120 * lejos]} alto={390} altoCel={320}
        marcasX={[2005, 2008, 2011, 2014, 2017, 2020, 2023, 2026]} marcasY={pais === 'AR' && ver === 'politica' ? [-50, 0, 50, 100] : [-5, 0, 5, 10, 15, 20]}
        nombreX={es ? 'año' : 'year'} nombreY={es ? '% anual' : '% a year'} escribeY={(v) => num(v, 0)}
        alPunto={(x) => setMes(Math.max(0, Math.min(ULTIMO, Math.round((x - DESDE) * 12 - 0.5))))}
        aria={`${es ? 'Tasas de seis países de 2005 a 2026' : 'Rates in six countries from 2005 to 2026'}. ${nombreMes(mes, lang)}: ${lista(ver === 'real' ? porReal : porTasa, ver === 'real' ? 1 : 0)}`}
      >
        {({ X, Y, izq, der, arr, aba, cel }) => {
          // el nombre de cada país va donde termina su línea, sin montarse con el vecino; con el eje estirado solo cabe el de Argentina
          const rotulos = PAISES.filter((q) => (q === 'AR') === (pais === 'AR' && ver === 'politica')).map((q) => { const m = TASA[q].length - 1; return { q, x: X(X_MES(m)) + 8, y: Y(valor(q, m, k)) + 4 }; }).sort((a, b) => a.y - b.y);
          rotulos.forEach((r, i) => { if (i) r.y = Math.max(r.y, rotulos[i - 1].y + 14); });
          return (
          <>
            <clipPath id="recorte-historia"><rect x={izq} y={arr} width={der - izq} height={aba - arr} /></clipPath>
            <line x1={izq} x2={der} y1={Y(0)} y2={Y(0)} stroke="#fff" strokeOpacity={0.45} />
            <line x1={X(X_MES(mes))} x2={X(X_MES(mes))} y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.4} strokeDasharray="3 4" />
            <g clipPath="url(#recorte-historia)">
              {[...PAISES.filter((q) => q !== pais), pais].map((q) => {
                const suyo = q === pais, d = trazo(TASA[q].map((_, m) => [X(X_MES(m)), Y(valor(q, m, k))]));
                return (
                  <g key={q} opacity={q === 'AR' ? 1 - k : 1}>
                    {suyo && <path d={d} fill="none" stroke={COLOR.azul} strokeOpacity={0.22} strokeWidth={9} strokeLinejoin="round" />}
                    <path d={d} fill="none" stroke={suyo ? COLOR.azul : COLOR.gris} strokeOpacity={suyo ? 1 : 0.5} strokeWidth={suyo ? 2.6 : 1.4} strokeLinejoin="round" />
                    {TASA[q][mes] !== undefined && <circle cx={X(X_MES(mes))} cy={Y(valor(q, mes, k))} r={suyo ? 6 : 4} fill={suyo ? COLOR.azul : COLOR.gris} stroke={FONDO} strokeWidth={2} />}
                  </g>
                );
              })}
            </g>
            <g stroke={FONDO} strokeWidth={4} paintOrder="stroke" className="fill-gray-300 text-[12.5px]">
              {rotulos.map((r) => <text key={r.q} x={r.x} y={r.y} className={r.q === pais ? 'fill-white font-semibold' : ''}>{cel ? r.q : PAIS[r.q][lang]}</text>)}
              <text x={X(2014) - 6} y={arr + 13} textAnchor="end" opacity={(1 - k) * (1 - lejos)}>Argentina ↑</text>
              <text x={X(2009)} y={Y(-24)} opacity={lejos}>{es ? 'en gris, los otros cinco países' : 'in gray, the other five countries'}</text>
              <text x={cel ? izq + 6 : X(2007.4)} y={aba - 9} opacity={k}>{es ? 'bajo cero, pierde quien presta' : 'below zero, the lender loses'}</text>
            </g>
          </>
          );
        }}
      </Plano>
      <Lienzo
        alto={180} altoCel={176}
        aria={`${nombreMes(mes, lang)}. ${es ? 'Por tasa de política' : 'By policy rate'}: ${lista(porTasa, 0)}. ${es ? 'Por tasa real' : 'By real rate'}: ${lista(porReal, 1)}.`}
        pintar={(g, { w, dt, t, cel, quieto }) => {
          const [a, b, y0, alto] = [w * (cel ? 0.41 : 0.36), w * (cel ? 0.59 : 0.64), 48, 27];
          g.textBaseline = 'middle';
          g.font = letra(13); g.fillStyle = '#9aa3b5';
          g.textAlign = 'right'; g.fillText(es ? 'Por tasa de política' : 'By policy rate', a, 14);
          g.textAlign = 'left'; g.fillText(es ? 'Por tasa real' : 'By real rate', b, 14);
          if (!cel) { g.textAlign = 'center'; g.fillText(nombreMes(mes, lang), w / 2, 14); }
          [...hay.filter((q) => q !== pais), ...hay.filter((q) => q === pais)].forEach((q) => {
            const meta: Punto = [porTasa.indexOf(q), porReal.indexOf(q)];
            const va = sitio.current[q] ?? meta, paso = quieto ? 1 : Math.min(1, dt * 7);
            const [i, j] = sitio.current[q] = [va[0] + (meta[0] - va[0]) * paso, va[1] + (meta[1] - va[1]) * paso];
            const [ya, yb, suyo, color] = [y0 + i * alto, y0 + j * alto, q === pais, q === pais ? COLOR.azul : COLOR.gris];
            const xm = (a + b) / 2;
            g.strokeStyle = color; g.globalAlpha = suyo ? 1 : 0.55; g.lineWidth = suyo ? 3 : 1.6;
            g.beginPath(); g.moveTo(a + 12, ya); g.bezierCurveTo(xm, ya, xm, yb, b - 12, yb); g.stroke();
            g.globalAlpha = 1; g.fillStyle = color;
            [[a + 12, ya], [b - 12, yb]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, suyo ? 5 : 4, 0, 7); g.fill(); });
            if (suyo && !quieto) for (let n = 0; n < 4; n++) {
              const s = (t * 0.35 + n / 4) % 1, r = 1 - s;
              g.fillStyle = '#fff'; g.beginPath();
              g.arc((a + 12) * (r ** 3) + 3 * xm * r * s + (b - 12) * s ** 3, ya * (r ** 3 + 3 * r * r * s) + yb * (3 * r * s * s + s ** 3), 1.8, 0, 7); g.fill();
            }
            g.font = letra(cel ? 12.5 : 14, suyo ? 700 : 500); g.fillStyle = suyo ? '#fff' : '#cbd3e3';
            g.textAlign = 'right'; g.fillText(`${PAIS[q][lang]}  ${dato(q, 0)}`, a, ya);
            g.textAlign = 'left'; g.fillText(`${dato(q, 1)}  ${PAIS[q][lang]}`, b, yb);
          });
          PAISES.filter((q) => !hay.includes(q)).forEach((q) => { delete sitio.current[q]; });
        }}
      />
    </Figura>
  );
}

// --- Figura 3: la regla de Taylor ---------------------------------------------------------------------
const META = 3, INICIO = mesDe(2021, 1);
/** Lo que publica cada banco central: tasa real neutral, %, y brecha de producto del segundo semestre de 2026, %. */
const BANCO: Partial<Record<Pais, { neutral: number; brecha: number }>> = {
  CO: { neutral: 3.1, brecha: 0.4 }, MX: { neutral: 2.7, brecha: 0 }, BR: { neutral: 5, brecha: 0.1 }, CL: { neutral: 1.25, brecha: 0 },
};
const taylor = (inflacion: number, neutral: number, brecha: number) => inflacion + neutral + 0.5 * (inflacion - META) + 0.5 * brecha;

function Regla({ lang }: { lang: Idioma }) {
  const es = lang === 'es', p = porciento(lang);
  const [pais, setPais] = useState<Pais>('CO');
  const [mes, setMes] = useState(ULTIMO);
  const [{ neutral, brecha }, setBanco] = useState(BANCO.CO!);
  const marcha = useMarcha(mes, setMes, INICIO, ULTIMO, 14);
  const m = Math.round(mes);
  const [infl, tasa] = [entre(INFLACION[pais], mes), entre(TASA[pais], mes)];
  const pide = taylor(infl, neutral, brecha), va = tasa - pide;
  return (
    <Figura
      id="regla"
      titulo={es ? 'Lo que pedía la regla y lo que hizo el banco' : 'What the rule asked for and what the bank did'}
      pie={es
        ? 'Inflación anual[@bpiprecios] y tasa de política[@bpitasa] de cada mes desde enero de 2021. La recta es la regla de Taylor[@taylor] con una meta de 3 %, cálculo propio, y es la misma para todos los meses. Arranca con la tasa neutral que publica cada banco central y con la brecha que estiman el de Colombia para el segundo semestre de 2026, leída de una gráfica[@banreppres], y el de Brasil para el cuarto trimestre[@brrpm]. En México, que la estima negativa sin dar la cifra[@banxicoit], y en Chile[@bcch] empieza en cero. Los puntos blancos marcan cada enero.'
        : 'Annual inflation[@bpiprecios] and policy rate[@bpitasa] for each month since January 2021. The line is the Taylor rule[@taylor] with a 3% target, my own calculation, and it is the same for every month. It starts from the neutral rate published by each central bank and from the output gap estimated by Colombia’s for the second half of 2026, read from a chart[@banreppres], and by Brazil’s for the fourth quarter[@brrpm]. In Mexico, which puts it below zero without giving the figure[@banxicoit], and in Chile[@bcch] it starts at zero. The white dots mark each January.'}
      datos={<>
        <Dato valor={num(tasa, 2) + p} nombre={`${es ? 'tasa del banco' : 'bank’s rate'}, ${nombreMes(m, lang)}`} />
        <Dato valor={num(pide) + p} nombre={es ? 'pide la regla' : 'the rule asks for'} />
        <Dato valor={num(va, 1, true)} nombre={es ? 'puntos de diferencia' : 'points of difference'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'País' : 'Country'} valor={pais} alElegir={(q) => { setPais(q); setBanco(BANCO[q]!); }} de={(Object.keys(BANCO) as Pais[]).map((q) => ({ v: q, x: PAIS[q][lang] }))} />
        <div className="space-y-4">
          <Deslizador nombre={es ? 'Mes' : 'Month'} valor={mes} min={INICIO} max={ULTIMO} alMover={setMes} escrito={nombreMes(m, lang)} />
          <BotonFigura onClick={marcha.tocar}>{marcha.anda ? (es ? 'Pausar' : 'Pause') : (es ? 'Recorrer desde 2021' : 'Play from 2021')}</BotonFigura>
        </div>
        <Deslizador nombre={es ? 'Brecha de producto' : 'Output gap'} valor={brecha} min={-4} max={4} paso={0.1} alMover={(v) => setBanco({ neutral, brecha: v })} escrito={num(brecha, 1, true) + p} />
        <Deslizador nombre={es ? 'Tasa real neutral' : 'Neutral real rate'} valor={neutral} min={0} max={6} paso={0.05} alMover={(v) => setBanco({ neutral: v, brecha })} escrito={cifraCorta(neutral) + p} />
      </>}
    >
      <Plano
        x={[0, 15]} y={[0, 20]} alto={440} altoCel={360} marcasX={[0, 3, 6, 9, 12, 15]} marcasY={[0, 5, 10, 15, 20]}
        nombreX={es ? 'inflación de los últimos doce meses, %' : 'inflation over the last twelve months, %'} nombreY={es ? 'Tasa de política, %' : 'Policy rate, %'}
        aria={`${PAIS[pais][lang]}, ${nombreMes(m, lang)}: ${es ? 'inflación' : 'inflation'} ${num(infl)}${p}, ${es ? 'tasa' : 'rate'} ${num(tasa, 2)}${p}, ${es ? 'la regla pide' : 'the rule asks for'} ${num(pide)}${p}`}
      >
        {({ X, Y, izq, der, arr, aba, cel }) => {
          const camino = (de: number, a: number) => trazo([...Array.from({ length: Math.max(0, Math.floor(a) - de + 1) }, (_, i): Punto => [X(INFLACION[pais][de + i]), Y(TASA[pais][de + i])]), [X(entre(INFLACION[pais], a)), Y(entre(TASA[pais], a))]]);
          const corto = cel ? '' : es ? ' que la regla' : ' than the rule';
          const recta: Punto[] = [[X(0), Y(taylor(0, neutral, brecha))], [X(15), Y(taylor(15, neutral, brecha))]];
          const eneros = [2021, 2022, 2023, 2024, 2025, 2026].filter((a) => mesDe(a, 1) <= mes).map((a) => ({ a, x: X(INFLACION[pais][mesDe(a, 1)]), y: Y(TASA[pais][mesDe(a, 1)]) }));
          // cada año va en el primer lado libre de su punto; si no hay ninguno, queda solo el punto
          const ocupado = [{ x: X(infl), y: Y(tasa), medio: 12 }, ...eneros.map((e) => ({ ...e, medio: 6 }))];
          const rotulos = eneros.flatMap((e) => {
            const libre = [[-23, -9], [23, -9], [-23, 11], [23, 11]].map(([dx, dy]) => ({ x: e.x + dx, y: e.y + dy, medio: 16 }))
              .find((c) => c.x > izq + 14 && ocupado.every((o) => Math.abs(o.x - c.x) > 16 + o.medio || Math.abs(o.y - c.y) > 13));
            if (!libre) return [];
            ocupado.push(libre);
            return [{ ...libre, a: e.a }];
          });
          return (
            <>
              <clipPath id="recorte-regla"><rect x={izq} y={arr} width={der - izq} height={aba - arr} /></clipPath>
              <line x1={X(META)} x2={X(META)} y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.4} strokeDasharray="3 4" />
              <text x={X(META) - 6} y={arr + 18} textAnchor="end" className="fill-gray-300 text-[12.5px]">{es ? 'meta: 3 %' : 'target: 3%'}</text>
              <g clipPath="url(#recorte-regla)">
                <path d={`${trazo(recta)}L${der},${aba}L${izq},${aba}Z`} fill={COLOR.naranja} fillOpacity={0.07} />
                <path d={trazo(recta)} fill="none" stroke={COLOR.naranja} strokeWidth={2.8} />
                <path d={camino(INICIO, mes)} fill="none" stroke={COLOR.azul} strokeOpacity={0.45} strokeWidth={2.2} strokeLinejoin="round" />
                {[0, 1, 2].map((n) => <path key={n} d={camino(Math.max(INICIO, Math.floor(mes) - 9 + 3 * n), mes)} fill="none" stroke={COLOR.azul} strokeOpacity={0.35 + 0.2 * n} strokeWidth={3 + 1.6 * n} strokeLinejoin="round" strokeLinecap="round" />)}
                <line x1={X(infl)} x2={X(infl)} y1={Y(tasa)} y2={Y(Math.min(20, pide))} stroke="#fff" strokeOpacity={0.75} strokeWidth={1.5} strokeDasharray="4 4" />
              </g>
              {rotulos.map((r) => <text key={r.a} x={r.x} y={r.y + 4} textAnchor="middle" className="fill-gray-200 text-[12.5px] font-medium tabular-nums" stroke={FONDO} strokeWidth={4} paintOrder="stroke">{r.a}</text>)}
              {eneros.map((e) => <circle key={e.a} cx={e.x} cy={e.y} r={3.5} fill="#fff" stroke={FONDO} strokeWidth={1.5} />)}
              {pide <= 20 && <circle cx={X(infl)} cy={Y(pide)} r={6} fill={COLOR.naranja} stroke={FONDO} strokeWidth={2} />}
              <circle cx={X(infl)} cy={Y(tasa)} r={13} fill={COLOR.azul} fillOpacity={0.3} />
              <circle cx={X(infl)} cy={Y(tasa)} r={7} fill={COLOR.azul} stroke="#fff" strokeWidth={2} />
              <text x={X(META) + 8} y={arr + 18} className="fill-gray-300 text-[12.5px]">{(es ? 'aprieta más' : 'tighter') + corto}</text>
              <text x={der - 10} y={aba - 27} textAnchor="end" className="fill-gray-300 text-[12.5px]">{(es ? 'aprieta menos' : 'looser') + corto}</text>
            </>
          );
        }}
      </Plano>
      <Leyenda de={[{ color: COLOR.azul, x: es ? 'Lo que hizo el banco central' : 'What the central bank did' }, { color: COLOR.naranja, x: es ? 'Lo que pide la regla' : 'What the rule asks for' }]} />
    </Figura>
  );
}

// --- Figura 4: un crédito, casa por casa ----------------------------------------------------------------
/** La tasa de un mes, en fracción. Efectiva: doce meses compuestos dan la anual. Nominal: la anual entre doce. */
const mensual = (anual: number, forma: string) => (forma === 'ea' ? (1 + anual / 100) ** (1 / 12) - 1 : anual / 1200);
const cuotaDe = (i: number, n: number) => (100 * i) / (1 - (1 + i) ** -n);
/** Cuánto capital se ha devuelto, de 100, después de k cuotas. */
const devuelto = (i: number, n: number, k: number) => (100 * ((1 + i) ** k - 1)) / ((1 + i) ** n - 1);
const USURA = 29.27;
type Trato = { tasa: number; forma: string; anios: number };
const CREDITOS: (Trato & { x: Dos })[] = [
  { x: { es: 'Vivienda, Colombia', en: 'Mortgage, Colombia' }, tasa: 15.4, forma: 'ea', anios: 20 },
  { x: { es: 'Vivienda, México', en: 'Mortgage, Mexico' }, tasa: 9.7, forma: 'nominal', anios: 20 },
  { x: { es: 'Libre inversión, Colombia', en: 'Personal loan, Colombia' }, tasa: 22.9, forma: 'ea', anios: 5 },
  { x: { es: 'Nómina, México', en: 'Payroll loan, Mexico' }, tasa: 27.4, forma: 'nominal', anios: 3 },
];
/** Los ladrillos de una casa de 12 de ancho, de abajo arriba. Se saltan la puerta y las ventanas. */
const LADRILLOS = (() => {
  const s: { x: number; y: number; w: number }[] = [];
  for (let f = 0; f < 15; f++) {
    const [a, b] = f < 9 ? [1, 11] : [(f - 9) * 1.05, 12 - (f - 9) * 1.05];
    const huecos: Punto[] = f < 4 ? [[5, 7]] : f > 4 && f < 8 ? [[2.4, 4.4], [7.6, 9.6]] : [];
    for (let x = f % 2 ? -0.75 : 0; x < 12; x += 1.5) {
      let trozos: Punto[] = [[Math.max(a, x), Math.min(b, x + 1.5)]];
      huecos.forEach(([c, d]) => { trozos = trozos.flatMap(([u, v]): Punto[] => [[u, Math.min(v, c)], [Math.max(u, d), v]]); });
      trozos.forEach(([u, v]) => { if (v - u > 0.2) s.push({ x: u, y: f, w: v - u }); });
    }
  }
  return s;
})();

function Cuota({ lang }: { lang: Idioma }) {
  const es = lang === 'es', p = porciento(lang);
  const [{ tasa, forma, anios }, setCredito] = useState<Trato>(CREDITOS[0]);
  const [parte, setParte] = useState(0.25);
  const marcha = useMarcha(parte, setParte, 0, 1, 12);
  const [i, n] = [mensual(tasa, forma), anios * 12];
  const [cuota, mas] = [cuotaDe(i, n), cuotaDe(mensual(tasa + 1, forma), n)];
  const k = Math.round(parte * n);
  const capital = devuelto(i, n, k), intereses = cuota * k - capital, total = cuota * n - 100;
  const interesDe = (c: number) => 1 - (1 + i) ** -(n - c + 1);
  const efectiva = ((1 + i) ** 12 - 1) * 100;
  const cambia = (x: Partial<Trato>) => setCredito({ tasa, forma, anios, ...x });
  const puestos = useRef<number[]>([]);
  return (
    <Figura
      id="cuota"
      titulo={es ? 'Cuántas casas pagas para quedarte con una' : 'How many houses you pay for to keep one'}
      pie={es
        ? 'Cálculo propio con cuota fija, sin seguros ni comisiones. Cada casa vale lo que te prestaron. Las tasas de los botones son promedios: en Colombia, cálculo propio según el monto prestado en la semana del 11 de diciembre de 2026, en pesos y sin vivienda de interés social[@sfc]; en México, vivienda en septiembre, leída de una gráfica, y nómina en abril de 2026[@banxicoit]. Los plazos son de ejemplo.'
        : 'My own calculation with a fixed payment, without insurance or fees. Each house is worth what you borrowed. The rates on the buttons are averages: in Colombia, my own calculation weighted by the amount lent in the week of December 11, 2026, in pesos and excluding social housing[@sfc]; in Mexico, mortgages in September, read from a chart, and payroll loans in April 2026[@banxicoit]. The terms are examples.'}
      datos={<>
        <Dato valor={cifra(cuota, 2)} nombre={es ? 'cuota al mes por cada 100' : 'monthly payment per 100'} />
        <Dato valor={cifra(total, 0)} nombre={es ? 'intereses en total' : 'interest in total'} />
        <Dato valor={num((mas - cuota) * n, 0, true)} nombre={es ? 'con un punto más' : 'with one more point'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'Créditos de hoy' : 'Loans today'} valor={CREDITOS.findIndex((c) => c.tasa === tasa && c.forma === forma && c.anios === anios)} alElegir={(c) => setCredito(CREDITOS[c])} de={CREDITOS.map((c, v) => ({ v, x: c.x[lang] }))} />
        <div className="space-y-4">
          <Deslizador nombre={es ? 'Cuotas pagadas' : 'Payments made'} valor={k} min={0} max={n} alMover={(v) => setParte(v / n)} escrito={`${k} ${es ? 'de' : 'of'} ${n}`} />
          <BotonFigura onClick={marcha.tocar}>{marcha.anda ? (es ? 'Pausar' : 'Pause') : (es ? 'Pagar todo el crédito' : 'Pay the whole loan')}</BotonFigura>
        </div>
        <Deslizador nombre={es ? 'Tasa anual' : 'Annual rate'} valor={tasa} min={1} max={50} paso={0.1} alMover={(v) => cambia({ tasa: v })} escrito={num(tasa) + p} />
        <Deslizador nombre={es ? 'Plazo' : 'Term'} valor={anios} min={1} max={30} alMover={(v) => cambia({ anios: v })} escrito={`${anios} ${es ? (anios > 1 ? 'años' : 'año') : (anios > 1 ? 'years' : 'year')}`} />
        <Opciones nombre={es ? 'Cómo está escrita la tasa' : 'How the rate is quoted'} valor={forma} alElegir={(v) => cambia({ forma: v })} de={[{ v: 'ea', x: es ? 'Efectiva anual' : 'Effective annual' }, { v: 'nominal', x: es ? 'Nominal anual' : 'Nominal annual' }]} />
        <p className="min-h-[5em] text-[15px] leading-relaxed text-gray-200">
          {es
            ? `Son ${cifra(i * 100, 2) + p} al mes, ${cifra(i * 1200, 1) + p} nominal anual y ${cifra(efectiva, 1) + p} efectivo anual.`
            : `That is ${cifra(i * 100, 2)}% a month, ${cifra(i * 1200, 1)}% nominal annual and ${cifra(efectiva, 1)}% effective annual.`}
          {efectiva > USURA && (es ? ` En Colombia pasaría el tope de consumo de diciembre de 2026, ${USURA + p}.` : ` In Colombia it would exceed the consumer cap for December 2026, ${USURA}%.`)}
        </p>
      </>}
    >
      <Lienzo
        alto={236} altoCel={296}
        aria={es ? `Tras ${k} cuotas has devuelto ${cifra(capital)} de cada 100 y has pagado ${cifra(intereses)} en intereses, de ${cifra(total)}` : `After ${k} payments you have returned ${cifra(capital)} of every 100 and paid ${cifra(intereses)} in interest, out of ${cifra(total)}`}
        pintar={(g, { w, h, dt, cel, quieto }) => {
          const casas = 1 + Math.ceil(total / 100 - 0.005);
          // el tamaño de casa que mejor llena el lienzo
          let lado = 0, col = 1;
          for (let c = 1; c <= casas; c++) { const s = Math.min((w - 8) / (c * 13.5), (h - 8) / (Math.ceil(casas / c) * 11.6)); if (s > lado) [lado, col] = [s, c]; }
          lado = Math.min(lado, cel ? 12 : 19);
          const [filas, alto] = [Math.ceil(casas / col), lado * 0.62];
          const [x0, y0] = [(w - col * lado * 13.5) / 2 + lado * 0.75, (h - filas * lado * 11.6) / 2];
          for (let c = 0; c < casas; c++) {
            const X = x0 + (c % col) * lado * 13.5, Y = y0 + Math.floor(c / col) * lado * 11.6 + lado * 9.6;
            const color = c ? COLOR.naranja : COLOR.azul;
            const llena = Math.max(0, Math.min(1, c ? intereses / 100 - (c - 1) : capital / 100));
            const existe = Math.min(1, c ? total / 100 - (c - 1) : 1);
            g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(X - lado * 0.4, Y, lado * 12.8, 1.5);
            LADRILLOS.forEach((b, j) => {
              const q = c * LADRILLOS.length + j, donde = j / LADRILLOS.length;
              if (donde > existe) return;
              const meta = donde < llena ? 1 : 0;
              const v = puestos.current[q] = quieto ? meta : (puestos.current[q] ?? 0) + (meta - (puestos.current[q] ?? 0)) * Math.min(1, dt * 7);
              const [bx, by, bw, bh] = [X + b.x * lado, Y - (b.y + 1) * alto, b.w * lado - 1.2, alto - 1.2];
              g.globalAlpha = 0.1; g.fillStyle = '#fff'; g.fillRect(bx, by, bw, bh);
              if (v > 0.02) { g.globalAlpha = v * (0.78 + 0.22 * ((j * 7) % 5) / 4); g.fillStyle = color; g.fillRect(bx, by - (1 - v) * lado * 2.2, bw, bh); }
              g.globalAlpha = 1;
            });
            const luz = existe > 0.7 ? puestos.current[Math.floor((c + 0.7) * LADRILLOS.length)] : 0;
            if (luz > 0.02) { g.globalAlpha = 0.85 * luz; g.fillStyle = '#fff'; [2.55, 7.75].forEach((v) => g.fillRect(X + v * lado, Y - 7.8 * alto, 1.7 * lado, 2.6 * alto)); g.globalAlpha = 1; }
          }
        }}
      />
      <Plano
        x={[0, anios]} y={[0, 100]} alto={206} altoCel={206} marcasX={Array.from({ length: 6 }, (_, j) => j * Math.ceil(anios / 5)).filter((v) => v <= anios)} marcasY={[0, 25, 50, 75, 100]}
        nombreX={es ? 'año del crédito' : 'year of the loan'} nombreY={es ? 'En qué se va cada cuota, %' : 'Where each payment goes, %'}
        alPunto={(x) => setParte(Math.round(x * 12) / n)}
        aria={es ? `En la cuota ${Math.max(1, k)}, ${cifra(interesDe(Math.max(1, k)) * 100)} % son intereses` : `In payment ${Math.max(1, k)}, ${cifra(interesDe(Math.max(1, k)) * 100)}% is interest`}
      >
        {({ X, Y, izq, der, arr, aba, cel }) => {
          const borde: Punto[] = Array.from({ length: n }, (_, j) => [X((j + 1) / 12), Y(interesDe(j + 1) * 100)]);
          const c = Math.max(1, k), [cx, cy] = [X(c / 12), Y(interesDe(c) * 100)];
          // la frontera siempre baja: el rótulo no la cruza si va abajo a la izquierda o arriba a la derecha del punto
          const cabe = cx - izq > 125;
          const ty = cabe ? (cy + 34 < aba ? cy + 26 : arr + 22) : cy - arr > 20 ? Math.max(arr + 12, cy - 14) : cy + (cel ? 50 : 26);
          return (
            <>
              <rect x={izq} y={arr} width={der - izq} height={aba - arr} fill={COLOR.azul} fillOpacity={0.55} />
              <path d={`M${izq},${aba}L${izq},${borde[0][1]}${trazo(borde).replace('M', 'L')}L${der},${aba}Z`} fill={COLOR.naranja} fillOpacity={0.8} stroke={FONDO} strokeWidth={2} />
              <line x1={cx} x2={cx} y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.85} strokeDasharray="3 4" />
              <circle cx={cx} cy={cy} r={6} fill="#fff" stroke={FONDO} strokeWidth={2} />
              <text x={cx + (cabe ? -12 : 12)} y={ty} textAnchor={cabe ? 'end' : 'start'} stroke={FONDO} strokeWidth={4} paintOrder="stroke" className="fill-white text-[13px] font-semibold">
                {es ? `${cifra(interesDe(c) * 100)} % son intereses` : `${cifra(interesDe(c) * 100)}% is interest`}
              </text>
            </>
          );
        }}
      </Plano>
      <Leyenda de={[
        { color: COLOR.azul, x: `${es ? 'Préstamo devuelto' : 'Loan paid back'}: ${cifra(capital)} ${es ? 'de' : 'of'} 100`, forma: 'zona' },
        { color: COLOR.naranja, x: `${es ? 'Intereses pagados' : 'Interest paid'}: ${cifra(intereses)} ${es ? 'de' : 'of'} ${cifra(total)}`, forma: 'zona' },
      ]} />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { recorrido: Recorrido, historia: Historia, regla: Regla, cuota: Cuota },
  fuentes: {
    bpitasa: { quien: 'Bank for International Settlements', anio: '2026', titulo: 'Central bank policy rates, CBPOL, datos al 22 de diciembre', en: 'Central bank policy rates, CBPOL, data as of December 22', url: 'https://data.bis.org/topics/CBPOL' },
    sgs: { quien: 'Banco Central do Brasil', anio: '2026', titulo: 'Tasa media de interés de la tarjeta de crédito rotativa, serie 22022, octubre', en: 'Average interest rate on revolving credit cards, series 22022, October, in Portuguese', url: 'https://dadosabertos.bcb.gov.br/dataset/22022-taxa-media-de-juros-das-operacoes-de-credito-com-recursos-livres---pessoas-fisicas---cartao-d' },
    banrep: { quien: 'Banco de la República', anio: '2026', titulo: 'Decisión de la Junta Directiva del 18 de diciembre', en: 'Board of Directors decision of December 18, in Spanish', url: 'https://banrep.gov.co/es/noticias/junta-directiva/junta-directiva-diciembre-2026' },
    bpiprecios: { quien: 'Bank for International Settlements', anio: '2026', titulo: 'Consumer prices, CPI, datos al 22 de diciembre', en: 'Consumer prices, CPI, data as of December 22', url: 'https://data.bis.org/topics/CPI' },
    bcra: { quien: 'Banco Central de la República Argentina', anio: '2025', titulo: 'Objetivos y planes para el año 2026', en: 'Objectives and plans for 2026, in Spanish', url: 'https://www.bcra.gob.ar/archivos/Pdfs/Institucional/objetivos-planes-bcra-2026.pdf' },
    bcra2023: { quien: 'Banco Central de la República Argentina', anio: '2023', titulo: 'Informe Monetario Mensual, octubre', en: 'Monthly Monetary Report, October, in Spanish', url: 'https://www.bcra.gob.ar/publicaciones/informe-monetario-mensual-octubre-de-2023/' },
    canal: { quien: 'Banco Central do Brasil', anio: '2026', titulo: 'Transmissão da Política Monetária por meio do Crédito, capítulo 3', en: 'Transmissão da Política Monetária por meio do Crédito, chapter 3, in Portuguese', url: 'https://www.bcb.gov.br/content/publicacoes/outras_pub_alfa/relatorio_canal_transmissao_politica_monetaria.pdf' },
    efectos: { quien: 'Banco de México', anio: 's. f.', titulo: 'Efectos de la Política Monetaria sobre la Economía', en: 'Effects of Monetary Policy on the Economy, in Spanish', url: 'https://www.banxico.org.mx/politica-monetaria/d/%7BCE7DEA10-0015-1138-4A2F-F3580416D34F%7D.pdf' },
    banxicoviv: { quien: 'Banco de México', anio: '2026', titulo: 'Tasa de interés anual del crédito a la vivienda, Informe Trimestral de enero a marzo', en: 'Annual interest rate on housing credit, Quarterly Report for January to March, in Spanish', url: 'https://www.banxico.org.mx/TablasWeb/informes-trimestrales/enero-marzo-2026/E820CCE7-110C-43A7-A36A-1A7BA6A5F8C3.html' },
    caja: { quien: 'Banco Central do Brasil', anio: '2024', titulo: 'Atualização dos modelos semiestruturais de pequeno porte, Relatório de Inflação de junio', en: 'Atualização dos modelos semiestruturais de pequeno porte, June Inflation Report, in Portuguese', url: 'https://www.bcb.gov.br/content/ri/relatorioinflacao/202406/ri202406b12p.pdf' },
    havranek: { quien: 'Havránek, T. y Rusnák, M.', anio: '2012', titulo: 'Transmission Lags of Monetary Policy: A Meta-Analysis, CNB Working Paper 10/2012', url: 'https://www.cnb.cz/export/sites/cnb/en/economic-research/.galleries/research_publications/cnb_wp/cnbwp_2012_10.pdf' },
    fisher: { quien: 'Fisher, I.', anio: '1930', titulo: 'The Theory of Interest, capítulo II, Macmillan', en: 'The Theory of Interest, chapter II, Macmillan', url: 'https://www.econlib.org/library/YPDBooks/Fisher/fshToI.html?chapter_num=6' },
    banxicoit: { quien: 'Banco de México', anio: '2026', titulo: 'Informe Trimestral de julio a septiembre, cuadro 3 y gráficas 61 y 63', en: 'Quarterly Report for July to September, table 3 and charts 61 and 63, in Spanish', url: 'https://www.banxico.org.mx/publicaciones-y-prensa/informes-trimestrales/%7B86A3ED7D-A51D-F541-E160-2FF96DFF2373%7D.pdf' },
    taylor: { quien: 'Taylor, J. B.', anio: '1993', titulo: 'Discretion versus Policy Rules in Practice, Carnegie-Rochester Conference Series on Public Policy 39, 195-214', url: 'https://web.stanford.edu/~johntayl/Onlinepaperscombinedbyyear/1993/Discretion_versus_Policy_Rules_in_Practice.pdf' },
    banreppres: { quien: 'Banco de la República', anio: '2026', titulo: 'Presentación del Informe de Política Monetaria de octubre', en: 'Presentation of the October Monetary Policy Report, in Spanish', url: 'https://www.banrep.gov.co/sites/default/files/publicaciones/archivos/presentacion-informe-politica-monetaria-octubre-2026.pdf' },
    brrpm: { quien: 'Banco Central do Brasil', anio: '2026', titulo: 'Relatório de Política Monetária, diciembre', en: 'Relatório de Política Monetária, December, in Portuguese', url: 'https://www.bcb.gov.br/content/ri/relatorioinflacao/202612/rpm202612p.pdf' },
    bcch: { quien: 'Naudon, A.', anio: '2026', titulo: 'Chile’s economic outlook, discurso del Banco Central de Chile', en: 'Chile’s economic outlook, Central Bank of Chile speech', url: 'https://www.bis.org/speeches/20260218-chiles-economic-outlook' },
    segura: { quien: 'Segura-Ubiergo, A.', anio: '2012', titulo: 'The Puzzle of Brazil’s High Interest Rates, IMF Working Paper 12/62', url: 'https://www.imf.org/en/publications/wp/issues/2016/12/31/the-puzzle-of-brazil-s-high-interest-rates-25751' },
    bm: { quien: 'World Bank', anio: '2026', titulo: 'Gross savings (% of GDP), World Development Indicators, dato de 2024', en: 'Gross savings (% of GDP), World Development Indicators, 2024 figure', url: 'https://data.worldbank.org/indicator/NY.GNS.ICTR.ZS' },
    bref: { quien: 'Banco Central do Brasil', anio: '2026', titulo: 'Relatório de Estabilidade Financeira, mayo, página 62', en: 'Relatório de Estabilidade Financeira, May, page 62, in Portuguese', url: 'https://www.bcb.gov.br/content/publicacoes/ref/202605/RELESTAB202605-refPub.pdf' },
    fusion: { quien: 'Joaquim, G., van Doornik, B. y Ornelas, J. R.', anio: '2019', titulo: 'Bank Competition, Cost of Credit and Economic Activity: Evidence from Brazil, Banco Central do Brasil Working Paper 508', url: 'https://www.bcb.gov.br/pec/wps/ingl/wps508.pdf' },
    abl: { quien: 'Arida, P., Bacha, E. L. y Lara-Resende, A.', anio: '2005', titulo: 'Credit, Interest, and Jurisdictional Uncertainty: Conjectures on the Case of Brazil, IEPE/CdG Texto para Discussão 2', url: 'https://iepecdg.com.br/wp-content/uploads/2016/03/TPD2IEPE.pdf' },
    ghs: { quien: 'Gonçalves, F. M., Holland, M. y Spacov, A. D.', anio: '2007', titulo: 'Can Jurisdictional Uncertainty and Capital Controls Explain the High Level of Real Interest Rates in Brazil?, Revista Brasileira de Economia 61(1), 49-75', url: 'https://periodicos.fgv.br/rbe/article/download/1015/211/716' },
    copom: { quien: 'Banco Central do Brasil', anio: '2026', titulo: 'Acta 283 del Copom, 8 y 9 de diciembre, párrafo 7', en: 'Copom minutes 283, December 8 and 9, paragraph 7, in Portuguese', url: 'https://www.bcb.gov.br/content/copom/atascopom/Copom283-not20261209283.pdf' },
    sfc: { quien: 'Superintendencia Financiera de Colombia', anio: '2026', titulo: 'Tasas y desembolsos por modalidad de crédito, semana del 11 de diciembre', en: 'Rates and disbursements by type of loan, week of December 11, in Spanish', url: 'https://www.datos.gov.co/d/qzsc-9esp' },
    usura: { quien: 'Superintendencia Financiera de Colombia', anio: '2026', titulo: 'Interés bancario corriente de diciembre, Resolución 1908', en: 'Certified bank interest rate for December, Resolution 1908, in Spanish', url: 'https://www.superfinanciera.gov.co/publicaciones/10116342/superfinanciera-certifica-el-interes-bancario-corriente/' },
    tope: { quien: 'Conselho Monetário Nacional', anio: '2023', titulo: 'Resolución CMN 5.112, del 21 de diciembre', en: 'CMN Resolution 5,112, of December 21, in Portuguese', url: 'https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?tipo=Resolu%C3%A7%C3%A3o%20CMN&numero=5112' },
    cuesta: { quien: 'Cuesta, J. I. y Sepúlveda, A.', anio: '2021', titulo: 'Price Regulation in Credit Markets: A Trade-off between Consumer Protection and Credit Access, Stanford GSB Working Paper 3999', url: 'https://www.gsb.stanford.edu/faculty-research/working-papers/price-regulation-credit-markets-trade-between-consumer-protection' },
    agarwal: { quien: 'Agarwal, S. y otros', anio: '2014', titulo: 'Regulating Consumer Financial Products: Evidence from Credit Cards, NBER Working Paper 19484', url: 'https://www.nber.org/papers/w19484' },
    cat: { quien: 'Banco de México', anio: '2010', titulo: 'Crédito y Costo Anual Total, página 33', en: 'Credit and Total Annual Cost, page 33, in Spanish', url: 'https://www.banxico.org.mx/sistema-financiero/d/%7B349E4818-3B3C-C6AA-F91E-337D0686A9A1%7D.pdf' },
    bpidoc: { quien: 'Bank for International Settlements', anio: '2026', titulo: 'Long series on consumer prices, data documentation', url: 'https://www.bis.org/statistics/cp/cp_long_documentation.pdf' },
    sgsviv: { quien: 'Banco Central do Brasil', anio: '2026', titulo: 'Tasa media de interés del crédito para vivienda, serie 20774, octubre', en: 'Average interest rate on housing loans, series 20774, October, in Portuguese', url: 'https://dadosabertos.bcb.gov.br/dataset/20774-taxa-media-de-juros-das-operacoes-de-credito-com-recursos-direcionados---pessoas-fisicas---fi' },
  },
  es: String.raw`
En octubre de 2026 el Banco Central de Brasil tenía su tasa en 13.75 % al año[@bpitasa]. Ese mismo mes, lo que la gente dejó sin pagar en la tarjeta de crédito costaba en promedio 446 %[@sgs]. Las dos son tasas de interés, en el mismo país y en la misma moneda.

Esta nota sigue el camino de una a la otra y averigua por qué en América Latina el dinero suele costar más.

## Una tasa de un día

Cada tarde a unos bancos les sobra dinero y a otros les falta, y se lo prestan hasta el día siguiente. El banco central decide alrededor de qué precio se hacen esos préstamos. Ese precio es la **tasa de política**, y lo vota una junta en fechas anunciadas. En la reunión de Colombia del 18 de diciembre hubo cuatro votos por subirlo 0.25 puntos, dos por dejarlo quieto y uno por bajarlo 0.50[@banrep]. Un punto es lo que va de 12 a 13 %.

| País | Tasa, % | Rige desde | Inflación, % | Tasa real, % |
| Brasil | 13.75 | 17 sep 2026 | 4.8 | 8.5 |
| Colombia | 12.50 | 21 dic 2026 | 6.6 | 5.5 |
| México | 6.25 | 6 nov 2026 | 3.9 | 2.3 |
| Chile | 4.75 | 16 dic 2026 | 4.8 | −0.1 |
| Perú | 4.50 | 13 nov 2026 | 6.3 | −1.7 |
| Argentina | no fija | 10 jul 2025 | 33.0 | no hay |
^ Tasas vigentes el 23 de diciembre de 2026[@bpitasa] e inflación de doce meses a noviembre, o a octubre en Argentina[@bpiprecios]. La tasa real es un cálculo propio que se explica más abajo. El banco central argentino controla la cantidad de dinero y deja que el mercado ponga la tasa[@bcra].

## Del banco central a la cuota

Nadie compra casa con un préstamo de un día, pero ese precio marca lo que le cuesta al banco conseguir dinero. Cuando sube, el banco paga más por los depósitos y cobra más por lo que presta. Un estudio del Banco Central de Brasil midió cuánto más en nueve países. En Colombia, por cada punto de la tasa de política, los créditos a empresas suben en promedio cerca de 0.94 puntos en los 18 meses siguientes y los de vivienda, 0.28[@canal].

Las hipotecas se mueven menos porque duran años, y su tasa depende de lo que se espera para todos esos años[@canal;@efectos]. Entre junio de 2021 y marzo de 2023 la tasa de política de México subió 7.25 puntos y la de los créditos nuevos de vivienda, 1.3[@banxicoviv]. La gran mayoría de las hipotecas es a tasa fija, 83 % en Colombia y 99.6 % en México a finales de 2022[@canal], así que la subida la paga quien firma después.

Hay otros dos caminos. Una tasa más alta suele atraer dinero de fuera, el dólar baja y lo importado se abarata. Y si la gente espera menos inflación, las empresas ponen sus precios con esa idea[@efectos].

{{recorrido}}

En el modelo de la [[recorrido]], un punto más durante un año le quita a la inflación anual 0.27 puntos como máximo, en el cuarto trimestre[@caja]. El nivel de los precios tarda más: en una revisión de 67 estudios de muchos países, la mayor rebaja frente a lo que habrían sido llega en promedio a los 29 meses[@havranek].

## Quitarle la inflación

Presta 100 pesos al 12.5 %. En un año te devuelven 112.50. Si la inflación fue de 6.6 %, lo que costaba 100 ahora cuesta 106.60, y con lo devuelto compras un 5.5 % más que al principio:

$$ \frac{112.50}{106.60} - 1 = 0.055 $$

Esa es la **tasa real**. La **nominal** es la que está escrita en el contrato. Irving Fisher explicó la diferencia en un libro de 1930[@fisher]. Restar 12.5 menos 6.6 da 5.9, un atajo que sirve con cifras pequeñas y engaña con las grandes. En octubre de 2023 la tasa de Argentina era 133 %, pero se pagaba cada 28 días, y reinvertir esos intereses equivalía a ganar 254.8 % en un año[@bcra2023]. La inflación iba en 142.9 %. La resta da 111.9 y la cuenta completa, 46 %.

Ese mes Colombia tenía la tasa de política más alta de los otros cinco países, 13.25 %, y la tasa real más baja, 2.5 %.

{{historia}}

Falta decidir cuál inflación se descuenta. La figura usa la de los últimos doce meses, pero a quien presta le importa la que viene. En noviembre la tasa real de Chile era −0.3 % con la inflación pasada y 1.2 % con la que esperaban los analistas; la de Colombia, 5.3 y 6.2 %. Es un cálculo propio con las expectativas que recoge el Banco de México[@banxicoit].

## Cómo decide el banco

Los bancos centrales de Colombia, México, Brasil y Chile buscan que la inflación ande cerca de 3 %, y el de Perú, de 2 %[@banxicoit]. En 1993 John Taylor escribió una regla que se parecía mucho a lo que venía haciendo la Reserva Federal de Estados Unidos[@taylor]:

$$ i = p + r + \frac{p - m}{2} + \frac{b}{2} $$

La $i$ es la tasa de política, la $p$ es la inflación y la $m$, su meta. La $r$ es la **tasa real neutral**, que no frena la economía ni la empuja, y la $b$ es la **brecha de producto**, el porcentaje en que el país produce por encima o por debajo de su capacidad. Si la inflación sube un punto, la regla pide punto y medio más de tasa. Con uno solo, la tasa real quedaría casi donde estaba.

A mediados de 2021 la tasa real era negativa en los seis países. Brasil había empezado a subir su tasa de política en marzo; México lo hizo en junio, Chile en julio, Perú en agosto y Colombia desde el 1 de octubre. La Reserva Federal esperó hasta marzo de 2022. Los picos de esos cinco países llegaron entre agosto de 2022 y mayo de 2023: 13.75 % en Brasil, 13.25 en Colombia, 11.25 en México y en Chile y 7.75 en Perú. Después bajaron, pero Brasil volvió a subir hasta 15 % en junio de 2025 y Colombia pasó de 9.25 a 12.50 % durante 2026[@bpitasa].

{{regla}}

En noviembre la regla pedía 11.7 % en Colombia y 10.8 % en Brasil; los bancos tenían 12.25 y 13.75 %. La comparación es frágil. La tasa neutral y la brecha se estiman, nadie las ve, y al moverlas la recta se corre varios puntos. Taylor ya advertía que ningún banco central sigue una regla así de forma mecánica[@taylor].

## Por qué aquí cuesta más

Entre 2010 y 2019 la tasa real de política promedió 3.9 % en Brasil, 1.0 en México, 0.8 en Colombia y −1.1 en Estados Unidos (cálculo propio con datos del Banco de Pagos Internacionales[@bpitasa;@bpiprecios]).

Pesa la memoria. En 1990 la inflación de doce meses llegó a 20 263 % en Argentina, 12 377 % en Perú y 6821 % en Brasil[@bpiprecios]. Según un estudio publicado por el Fondo Monetario Internacional (FMI), Brasil pudo vivir con tasas reales más bajas cuando la inflación se volvió más estable y mejoraron sus cuentas públicas y externas, y lo que más las bajaría de ahí en adelante sería ahorrar más[@segura]. En 2024 América Latina y el Caribe ahorraron 16.9 % de su PIB (lo que producen en un año); Asia oriental y el Pacífico, 37 %[@bm].

El resto se agrega dentro del banco. El crédito en Brasil costó en promedio 20.9 % en 2025: 8.3 puntos por el dinero captado, 4.6 por quienes no pagan, 2.9 de gastos, 2.6 de impuestos y seguro de depósitos, y 2.5 de margen[@bref]. La competencia también cuenta. En los municipios brasileños donde dos bancos grandes se volvieron uno, la distancia entre lo que los bancos privados les cobran a las empresas y lo que se paga por los depósitos creció 5.9 puntos en tres años frente a otros municipios, y sus préstamos nuevos bajaron 17 %[@fusion].

No hay acuerdo sobre por qué la tasa real de Brasil es tan alta. Arida, Bacha y Lara-Resende la atribuyen a la desconfianza en que las leyes y los jueces protejan a quien presta[@abl]. Gonçalves, Holland y Spacov pusieron a prueba la idea con unos 50 países y los datos, en general, no la respaldaron; pesaban más los factores fiscales y monetarios, como la deuda pública. Ellos mismos reconocen que falta una medida limpia de esa desconfianza[@ghs]. El estudio del FMI cuenta el ahorro y aun así deja unos dos puntos sin explicar[@segura]. El banco central señala también el aumento del crédito con destino o tasa fijados por norma, que puede subir la tasa neutral[@copom].

## Lo que paga la gente

En la semana del 11 de diciembre de 2026 las entidades de crédito colombianas prestaron en promedio al 15.4 % para vivienda en pesos, sin contar la de interés social, y al 22.9 % para libre inversión[@sfc]. Allí el consumo tiene un techo legal, la **tasa de usura**: 1.5 veces el promedio que certifica la Superintendencia Financiera, 29.27 % en diciembre[@usura]. En México las tarjetas cobraban 50.5 % en abril, sin contar promociones[@banxicoit]. El 446 % de Brasil es una tasa de 15.2 % al mes llevada a un año, y desde enero de 2024 los intereses y cargos no pueden pasar del valor de la deuda original[@tope].

Los topes también se discuten. En Chile, bajar el máximo 20 puntos redujo 9 % las tasas y 19 % el número de préstamos. Los autores calculan que los deudores salieron perdiendo, y que un tope protege más donde hay menos competencia entre bancos[@cuesta]. En Estados Unidos, limitar las comisiones de las tarjetas abarató el crédito sin señales de que se prestara menos[@agarwal].

Queda una trampa de escritura. Un 2 % al mes, multiplicado por doce, es un 24 % **nominal anual** (la misma palabra de antes, pero aquí nada tiene que ver con la inflación). Los intereses que no se pagan también generan intereses, y al cabo de un año la deuda ha crecido 26.8 %, que es la tasa **efectiva anual**:

$$ 1.02^{12} - 1 = 0.268 $$

Colombia certifica sus tasas en efectiva anual[@usura]. En México se divide la anual: 10 000 pesos al 35 % pagan 291.67 el primer mes[@cat].

{{cuota}}

Con los valores iniciales de la [[cuota]], cada 100 prestados cuestan 1.27 al mes y, en 20 años, 206 de intereses. En la cuota 60 ya se pagaron 70 de intereses y se devolvieron 6. Un punto más en la tasa agrega otros 15.

## Lo que hay que leer con cuidado

- Las series largas tienen costuras: México publica una tasa objetivo desde 2008, Argentina cambió varias veces de instrumento[@bpitasa] y sus precios juntan dos mediciones[@bpidoc].
- El paso a los créditos se estima con mucho margen de error. El del consumo en Colombia va, más o menos, de 0.15 a 1.05 puntos[@canal].
- Un promedio junta créditos muy distintos. En Brasil el de vivienda salió en 10.7 % en octubre[@sgsviv], menos que la tasa de política, porque buena parte de esos créditos tiene tasas reguladas[@canal].

## Ejercicios

?? Un banco ofrece 1.5 % al mes y otro, 19 % efectivo anual. ¿Cuál cobra menos?
=> El segundo. El primero cobra $1.015^{12} - 1$, 19.6 % efectivo anual.

?? La tasa de política es 8 % y la inflación, 5 %. La inflación sube a 9 % y el banco lleva la tasa a 11 %. ¿Aprieta más que antes?
=> No. La tasa real pasa de 2.9 a 1.8 %. La regla de Taylor, con punto y medio por cada uno de inflación, habría llevado la de política a 14 %.

?? Pides 100 y los pagas en doce cuotas iguales al 2 % mensual. ¿Por qué los intereses suman 13.5 y no 24?
=> Porque la deuda baja con cada cuota. Todas son de 9.46: en la primera, 2 son intereses; en la última, menos de 0.2.
`,
  en: String.raw`
In October 2026 the Central Bank of Brazil had its rate at 13.75% a year[@bpitasa]. That same month, the average rate on unpaid credit card balances was 446%[@sgs]. Both are interest rates, in the same country and the same currency.

This note follows the path from one to the other and looks into why money tends to cost more in Latin America.

## A one-day rate

Every afternoon some banks have money left over and others are short, and they lend it to each other until the next day. The central bank decides the price those loans hover around. That price is the **policy rate**, and a board votes on it on dates announced in advance. At Colombia’s meeting on December 18 there were four votes to raise it by 0.25 points, two to leave it alone and one to cut it by 0.50[@banrep]. A point is the step from 12 to 13%.

| Country | Rate, % | In force since | Inflation, % | Real rate, % |
| Brazil | 13.75 | Sep 17, 2026 | 4.8 | 8.5 |
| Colombia | 12.50 | Dec 21, 2026 | 6.6 | 5.5 |
| Mexico | 6.25 | Nov 6, 2026 | 3.9 | 2.3 |
| Chile | 4.75 | Dec 16, 2026 | 4.8 | −0.1 |
| Peru | 4.50 | Nov 13, 2026 | 6.3 | −1.7 |
| Argentina | not set | Jul 10, 2025 | 33.0 | none |
^ Rates in force on December 23, 2026[@bpitasa] and twelve-month inflation to November, or to October in Argentina[@bpiprecios]. The real rate is my own calculation, explained further down. Argentina’s central bank controls the amount of money and lets the market set the rate[@bcra].

## From the central bank to the loan payment

Nobody buys a house with a one-day loan, but that price marks what it costs a bank to get money. When it goes up, the bank pays more for deposits and charges more for what it lends. A study by the Central Bank of Brazil measured how much more in nine countries. In Colombia, for each point of the policy rate, business loans go up by about 0.94 points on average over the following 18 months, and mortgages by 0.28[@canal].

Mortgages move less because they last for years, and their rate depends on what is expected for all those years[@canal;@efectos]. Between June 2021 and March 2023 Mexico’s policy rate rose by 7.25 points and the rate on new mortgages by 1.3[@banxicoviv]. The great majority of mortgages have a fixed rate, 83% in Colombia and 99.6% in Mexico at the end of 2022[@canal], so the increase is paid by whoever signs afterwards.

There are two other paths. A higher rate usually attracts money from abroad, the dollar falls and imports get cheaper. And if people expect less inflation, companies set their prices with that in mind[@efectos].

{{recorrido}}

In the model in [[recorrido]], one more point for a year takes at most 0.27 points off annual inflation, in the fourth quarter[@caja]. The price level takes longer: in a review of 67 studies from many countries, the largest drop compared with where prices would have been comes after 29 months on average[@havranek].

## Taking out inflation

Lend 100 pesos at 12.5%. A year later you get 112.50 back. If inflation was 6.6%, what used to cost 100 now costs 106.60, and with the money returned you can buy 5.5% more than at the start:

$$ \frac{112.50}{106.60} - 1 = 0.055 $$

That is the **real rate**. The **nominal** rate is the one written in the contract. Irving Fisher explained the difference in a 1930 book[@fisher]. Subtracting 6.6 from 12.5 gives 5.9, a shortcut that works with small numbers and misleads with large ones. In October 2023 Argentina’s rate was 133%, but it was paid every 28 days, and reinvesting that interest was equal to earning 254.8% in a year[@bcra2023]. Inflation was running at 142.9%. Subtraction gives 111.9 and the full calculation, 46%.

That month Colombia had the highest policy rate of the other five countries, 13.25%, and the lowest real rate, 2.5%.

{{historia}}

There is still the question of which inflation to take out. The figure uses the last twelve months, but what matters to a lender is the inflation to come. In November Chile’s real rate was −0.3% with past inflation and 1.2% with the inflation analysts expected; Colombia’s was 5.3 and 6.2%. This is my own calculation with the expectations gathered by the Bank of Mexico[@banxicoit].

## How the bank decides

The central banks of Colombia, Mexico, Brazil and Chile aim for inflation close to 3%, and Peru’s for 2%[@banxicoit]. In 1993 John Taylor wrote a rule that looked a lot like what the United States Federal Reserve had been doing[@taylor]:

$$ i = p + r + \frac{p - t}{2} + \frac{g}{2} $$

Here $i$ is the policy rate, $p$ is inflation and $t$ is its target. The $r$ is the **neutral real rate**, which neither slows the economy nor pushes it, and $g$ is the **output gap**, the percentage by which the country produces above or below its capacity. If inflation rises by one point, the rule asks for a point and a half more on the rate. With just one, the real rate would stay about where it was.

In mid-2021 the real rate was negative in all six countries. Brazil had started raising its policy rate in March; Mexico did so in June, Chile in July, Peru in August and Colombia from October 1. The Federal Reserve waited until March 2022. The peaks in those five countries came between August 2022 and May 2023: 13.75% in Brazil, 13.25 in Colombia, 11.25 in Mexico and in Chile and 7.75 in Peru. Then rates came down, but Brazil went back up to 15% in June 2025 and Colombia went from 9.25 to 12.50% during 2026[@bpitasa].

{{regla}}

In November the rule asked for 11.7% in Colombia and 10.8% in Brazil; the banks were at 12.25 and 13.75%. The comparison is fragile. The neutral rate and the gap are estimated, nobody sees them, and moving them shifts the line by several points. Taylor himself warned that no central bank follows a rule like this mechanically[@taylor].

## Why it costs more here

Between 2010 and 2019 the real policy rate averaged 3.9% in Brazil, 1.0 in Mexico, 0.8 in Colombia and −1.1 in the United States (my own calculation with data from the Bank for International Settlements[@bpitasa;@bpiprecios]).

Memory carries weight. In 1990 twelve-month inflation reached 20,263% in Argentina, 12,377% in Peru and 6821% in Brazil[@bpiprecios]. According to a study published by the International Monetary Fund (IMF), Brazil was able to live with lower real rates once inflation became more stable and its public and external accounts improved, and what would bring them down the most from there is saving more[@segura]. In 2024 Latin America and the Caribbean saved 16.9% of their GDP (what they produce in a year); East Asia and the Pacific, 37%[@bm].

The rest is added inside the bank. Credit in Brazil cost 20.9% on average in 2025: 8.3 points for the money raised, 4.6 for people who do not pay, 2.9 for expenses, 2.6 for taxes and deposit insurance, and 2.5 of margin[@bref]. Competition counts too. In Brazilian municipalities where two large banks became one, the gap between what private banks charge firms and what deposits pay grew by 5.9 points in three years compared with other municipalities, and their new loans fell by 17%[@fusion].

There is no agreement on why Brazil’s real rate is so high. Arida, Bacha and Lara-Resende put it down to distrust that laws and judges will protect the lender[@abl]. Gonçalves, Holland and Spacov put the idea to the test with some 50 countries and the data, on the whole, did not support it; fiscal and monetary factors, such as public debt, mattered more. They themselves admit that a clean measure of that distrust is missing[@ghs]. The study published by the IMF accounts for savings and still leaves about two points unexplained[@segura]. The central bank also points to the growth of credit whose use or rate is set by regulation, which can raise the neutral rate[@copom].

## What people pay

In the week of December 11, 2026, Colombian lenders charged on average 15.4% for housing loans in pesos, not counting social housing, and 22.9% for personal loans[@sfc]. Consumer credit there has a legal ceiling, the **usury rate**: 1.5 times the average certified by the Financial Superintendence, 29.27% in December[@usura]. In Mexico credit cards charged 50.5% in April, not counting promotions[@banxicoit]. Brazil’s 446% is a rate of 15.2% a month stretched over a year, and since January 2024 interest and charges cannot exceed the value of the original debt[@tope].

Caps are debated too. In Chile, lowering the maximum by 20 points cut rates by 9% and the number of loans by 19%. The authors calculate that borrowers ended up worse off, and that a cap protects more where banks compete less[@cuesta]. In the United States, limiting credit card fees made credit cheaper with no sign of less lending[@agarwal].

There is one last trap, in how rates are written. Multiply 2% a month by twelve and you get 24% **nominal annual** (the same word as before, but here it has nothing to do with inflation). Unpaid interest also earns interest, and after a year the debt has grown by 26.8%, which is the **effective annual** rate:

$$ 1.02^{12} - 1 = 0.268 $$

Colombia certifies its rates as effective annual[@usura]. In Mexico the annual rate is divided: 10,000 pesos at 35% pay 291.67 in the first month[@cat].

{{cuota}}

With the initial values in [[cuota]], every 100 borrowed costs 1.27 a month and, over 20 years, 206 in interest. By payment 60, 70 has been paid in interest and 6 has been returned. One more point on the rate adds another 15.

## What to read with care

- Long series have seams: Mexico has published a target rate since 2008, Argentina changed instruments several times[@bpitasa] and its prices join two measurements[@bpidoc].
- The step to loan rates is estimated with a wide margin of error. For consumer credit in Colombia it runs, roughly, from 0.15 to 1.05 points[@canal].
- An average mixes very different loans. In Brazil housing came out at 10.7% in October[@sgsviv], below the policy rate, because many of those loans have regulated rates[@canal].

## Exercises

?? One bank offers 1.5% a month and another, 19% effective annual. Which one charges less?
=> The second. The first charges $1.015^{12} - 1$, 19.6% effective annual.

?? The policy rate is 8% and inflation is 5%. Inflation rises to 9% and the bank takes the rate to 11%. Is it tighter than before?
=> No. The real rate goes from 2.9 to 1.8%. The Taylor rule, with a point and a half for each point of inflation, would have taken the policy rate to 14%.

?? You borrow 100 and pay it back in twelve equal payments at 2% a month. Why does the interest add up to 13.5 and not 24?
=> Because the debt shrinks with every payment. They are all 9.46: in the first, 2 is interest; in the last, less than 0.2.
`,
};
export default nota;
