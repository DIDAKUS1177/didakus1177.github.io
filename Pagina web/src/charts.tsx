/**
 * Los gráficos de la analítica y del Data Lab.
 *
 * Viven en su propio módulo para que Recharts, que es pesado, no entre en el paquete
 * inicial: se baja cuando el visitante llega a los análisis o abre el Data Lab.
 */
import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Crosshair} from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis} from 'recharts';

import { cifra, cifraCorta } from './cifra';
import { FILAS_PARETO, ISHIKAWA, KPIS, TOTAL_PARETO, tendencia, type FilaPareto } from './analitica/datos';

// --- Analytics Components ---

const pausado = () => typeof document !== 'undefined' && document.documentElement.dataset.movimiento === 'off';

// Colores de los gráficos. Azul y naranja son las dos primeras posiciones de la paleta
// categórica, revisadas con el validador de paletas sobre el fondo de las tarjetas. El
// gris es el de "contexto": lo que no es la historia.
const ct = {
  grid: '#232b3e',
  texto: '#f3f4f6',
  texto2: '#9ca3af',
  superficie: '#0a0d1a',
  azul: '#338ced',
  naranja: '#e76624',
  gris: '#3a4356',
  linea: '#475569',
};

// Leyenda: el color va en la marca (barra, línea o tramo), nunca en el texto
type Clave = { tipo: 'barra' | 'linea' | 'punteada' | 'mancha' | 'marca'; color: string; texto: string };
const Leyenda = ({ claves }: { claves: Clave[] }) => (
  <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-400">
    {claves.map((c) => (
      <li key={c.texto} className="inline-flex items-center gap-1.5">
        {c.tipo === 'barra' && <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c.color }} />}
        {c.tipo === 'mancha' && <span className="h-2.5 w-4 rounded-[3px]" style={{ background: c.color, opacity: 0.35 }} />}
        {c.tipo === 'linea' && <span className="h-0.5 w-4 rounded-full" style={{ background: c.color }} />}
        {c.tipo === 'punteada' && <span className="w-4 border-t-2 border-dashed" style={{ borderColor: c.color }} />}
        {c.tipo === 'marca' && <span className="h-3 w-0.5 rounded-full" style={{ background: c.color }} />}
        {c.texto}
      </li>
    ))}
  </ul>
);

// Globo del cursor: el valor manda y el nombre lo acompaña; cada fila lleva una
// rayita del color de su serie
type FilaGlobo = { color: string; valor: string; nombre: string; punteada?: boolean };
const Globo = ({ titulo, filas }: { titulo: string; filas: FilaGlobo[] }) => (
  <div className="min-w-[10rem] rounded-xl border border-white/10 bg-slate-950/95 px-3 py-2 text-xs shadow-lg">
    <p className="mb-1 font-semibold text-gray-400">{titulo}</p>
    {filas.map((f) => (
      <p key={f.nombre} className="flex items-center gap-2 py-0.5">
        <span
          className={`w-3 shrink-0 ${f.punteada ? 'border-t-2 border-dashed' : 'h-0.5 rounded-full'}`}
          style={f.punteada ? { borderColor: f.color } : { background: f.color }}
        />
        <span className="font-semibold tabular-nums text-gray-100">{f.valor}</span>
        <span className="text-gray-400">{f.nombre}</span>
      </p>
    ))}
  </div>
);

const Nota = ({ children }: { children: React.ReactNode }) => (
  <figcaption className="mt-2 text-xs text-gray-400">{children}</figcaption>
);

// Medida del primer dibujo, antes de saber el ancho real del recuadro
const PRIMERA_MEDIDA = { width: 520, height: 290 };

// Eje y rejilla discretos: rayas finas y continuas, texto en gris
const rejilla = <CartesianGrid stroke={ct.grid} vertical={false} />;
const tick = { fill: ct.texto2, fontSize: 11 };

/* ------------------------------------------------------------------ Pareto */

type DatosPareto = {
  lang: 'es' | 'en';
  filas: FilaPareto[];
  /** En qué se mide: "min". */
  unidad: string;
  /** De qué es el total: "del paro". */
  de: string;
  nota?: string;
  tabla: string;
};
export const GraficoPareto = ({ lang, filas, unidad, de, nota, tabla }: DatosPareto) => {
  const t = lang === 'es'
    ? { vitales: 'Pocas vitales', resto: 'Resto de causas', acumulado: 'Acumulado' }
    : { vitales: 'Vital few', resto: 'Other causes', acumulado: 'Cumulative' };
  const datos = filas.map((f) => ({ ...f, nombre: f.corto, parte: Math.round(f.parte), acumulado: Math.round(f.acumulado) }));
  const vitales = filas.filter((f) => f.vital).length;
  const cuanto = (v: number) => `${cifraCorta(v, 2, lang)} ${unidad}`.trim();
  // los nombres van en uno o dos renglones debajo de su barra; si no caben, inclinados
  const [ancho, setAncho] = useState(PRIMERA_MEDIDA.width);
  const banda = (ancho - 56) / filas.length - 8;
  const mide = (s: string) => s.length * 6.3;
  const inclinar = filas.some((f) => mide(f.corto) > banda * 1.7 || f.corto.split(/\s+/).some((p) => mide(p) > banda));
  const dosRenglones = !inclinar && filas.some((f) => mide(f.corto) > banda);
  const animar = !pausado();
  // en español el signo va separado (45 %); en inglés, pegado (45%)
  const pct = (v: unknown) => (lang === 'es' ? `${v}\u00a0%` : `${v}%`);

  return (
    <figure className="w-full">
      <Leyenda claves={[
        { tipo: 'barra', color: ct.azul, texto: t.vitales },
        { tipo: 'barra', color: ct.gris, texto: t.resto },
        { tipo: 'linea', color: ct.naranja, texto: t.acumulado },
      ]} />
      <div className={`mt-3 ${inclinar ? 'h-[310px] sm:h-[350px]' : dosRenglones ? 'h-[270px] sm:h-[310px]' : 'h-[250px] sm:h-[290px]'}`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={PRIMERA_MEDIDA} onResize={(w) => setAncho(w)}>
          <ComposedChart data={datos} margin={{ top: 22, right: 12, bottom: 0, left: 0 }}>
            {rejilla}
            <XAxis dataKey="nombre" tickLine={false} axisLine={{ stroke: ct.grid }} interval={0}
              {...(inclinar
                ? { tick: { ...tick, fontSize: 12 }, angle: -35, textAnchor: 'end', height: 88, tickFormatter: (s: string) => (s.length > 17 ? `${s.slice(0, 16).trimEnd()}…` : s).replace(/ /g, '\u00a0') }
                : { tick: { ...tick, fontSize: 12, width: banda + 6 }, height: dosRenglones ? 46 : 30 })} />
            <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickFormatter={pct} tickLine={false} axisLine={false} tick={tick} width={44} />
            <Tooltip
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              content={({ active, payload }) => {
                const d = (active ? payload?.[0]?.payload : undefined) as (typeof datos)[number] | undefined;
                if (!d) return null;
                return (
                  <Globo titulo={d.largo} filas={[
                    { color: d.vital ? ct.azul : ct.gris, valor: pct(d.parte), nombre: `${de} · ${cuanto(d.valor)}` },
                    { color: ct.naranja, valor: pct(d.acumulado), nombre: t.acumulado },
                  ]} />
                );
              }}
            />
            {/* la línea del 80 %: referencia, no dato */}
            <ReferenceLine y={80} stroke={ct.texto2} strokeDasharray="6 4" strokeWidth={1.5} ifOverflow="extendDomain"
              label={{ value: pct(80), position: 'insideBottomRight', fill: ct.texto2, fontSize: 11, offset: 6 }} />
            <Bar dataKey="parte" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={animar} animationDuration={900}>
              {datos.map((d) => <Cell key={d.nombre} fill={d.vital ? ct.azul : ct.gris} />)}
              <LabelList dataKey="parte" content={(p) => {
                const i = Number(p.index);
                if (!datos[i]?.vital || i > 3) return null;
                // más arriba de lo normal: en la primera barra el punto del acumulado cae justo en la punta
                return <text x={Number(p.x) + Number(p.width) / 2} y={Number(p.y) - 18} textAnchor="middle" fill={ct.texto} fontSize={12} fontWeight={600}>{pct(p.value)}</text>;
              }} />
            </Bar>
            <Line dataKey="acumulado" stroke={ct.naranja} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
              dot={{ r: 4, fill: ct.naranja, stroke: ct.superficie, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: ct.naranja, stroke: ct.superficie, strokeWidth: 2 }}
              isAnimationActive={animar} animationBegin={500} animationDuration={900}>
              {/* solo el dato que cuenta la historia: hasta dónde llegan las pocas vitales */}
              <LabelList dataKey="acumulado" content={(p) => {
                if (Number(p.index) !== vitales - 1) return null;
                return <text x={Number(p.x) + 9} y={Number(p.y) + 19} textAnchor="start" fill={ct.texto} fontSize={12} fontWeight={600}>{pct(p.value)}</text>;
              }} />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {nota && <Nota>{nota}</Nota>}
      <div className="sr-only"><table>
        <caption>{tabla}</caption>
        <tbody>
          {datos.map((d) => (
            <tr key={d.nombre}><th scope="row">{d.largo}</th><td>{cuanto(d.valor)}</td><td>{pct(d.parte)}</td><td>{t.acumulado} {pct(d.acumulado)}</td></tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  );
};

export const ParetoChartComponent = ({ lang }: { lang: 'es' | 'en' }) => (
  <GraficoPareto
    lang={lang}
    filas={FILAS_PARETO[lang]}
    unidad="min"
    de={lang === 'es' ? 'del paro' : 'of downtime'}
    nota={lang === 'es' ? `Datos de ejemplo: ${cifra(TOTAL_PARETO)} minutos de paro en el mes.` : `Sample data: ${cifra(TOTAL_PARETO)} minutes of downtime in the month.`}
    tabla={lang === 'es' ? 'Minutos de paro por causa' : 'Downtime minutes by cause'}
  />
);

/* ---------------------------------------------------------------- Ishikawa */

// La espina de pescado como tal está en la escena 3D de al lado; aquí van las
// mismas causas en tarjetas, que se leen bien a cualquier ancho
export const IshikawaDiagram = ({ lang }: { lang: 'es' | 'en' }) => {
  const t = lang === 'es'
    ? { efecto: 'Efecto', raiz: 'Causa raíz', delParo: 'del paro del mes', nota: 'Ejemplo aplicado a la primera causa del Pareto: cada familia de las 6M con sus causas posibles.' }
    : { efecto: 'Effect', raiz: 'Root cause', delParo: "of the month's downtime", nota: 'Example applied to the top cause from the Pareto: each of the 6M families with its possible causes.' };
  const peso = Math.round(FILAS_PARETO.es[0].parte);

  return (
    <figure className="w-full">
      <div
        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl border px-4 py-3"
        style={{ borderColor: ct.azul, background: 'rgba(51,140,237,0.10)' }}
      >
        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{t.efecto}</span>
        <span className="font-semibold">{ISHIKAWA.efecto[lang]}</span>
        <span className="text-xs text-gray-400">{peso}{lang === 'es' ? ' %' : '%'} {t.delParo}</span>
      </div>
      <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {ISHIKAWA.familias.map((f) => {
          const conRaiz = f.causas.some((c) => c.raiz);
          return (
            <li
              key={f.es}
              className={`rounded-2xl border px-4 py-3 ${conRaiz ? '' : 'border-white/10'}`}
              style={conRaiz ? { borderColor: ct.naranja, borderWidth: 1.5 } : undefined}
            >
              <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{f[lang]}</p>
              <ul className="mt-1.5 space-y-1">
                {f.causas.map((c) => (
                  <li key={c.es} className="flex items-start gap-2 text-sm leading-snug">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c.raiz ? ct.naranja : ct.linea }} />
                    <span className={c.raiz ? 'font-semibold' : 'text-gray-300'}>{c[lang]}</span>
                  </li>
                ))}
              </ul>
              {conRaiz && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-300">
                  <Crosshair size={13} style={{ color: ct.naranja }} aria-hidden="true" />{t.raiz}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      <Nota>{t.nota}</Nota>
    </figure>
  );
};

/* ------------------------------------------------- Indicadores contra su meta */

/** `foco`: posición en KPIS del indicador que la escena 3D resalta (-1 si ninguno). */
export const KpiMetaComponent = ({ lang, foco = -1 }: { lang: 'es' | 'en'; foco?: number }) => {
  const enFoco = KPIS[foco]?.es;
  const t = lang === 'es'
    ? { actual: 'Valor actual', brecha: 'Lo que falta para la meta', meta: 'Meta', cumple: 'Cumple', faltan: (n: number) => `Faltan ${n}`, de: 'de', nota: 'Datos de ejemplo, de 0 a 100 puntos. Ordenados de mayor a menor brecha.' }
    : { actual: 'Current value', brecha: 'Gap to target', meta: 'Target', cumple: 'On target', faltan: (n: number) => `${n} short`, de: 'of', nota: 'Sample data, from 0 to 100 points. Sorted from largest to smallest gap.' };
  const filas = [...KPIS]
    .map((k) => ({ ...k, brecha: Math.max(0, k.meta - k.actual) }))
    .sort((a, b) => b.brecha - a.brecha);
  const animar = !pausado();

  return (
    <figure className="w-full">
      <Leyenda claves={[
        { tipo: 'barra', color: ct.azul, texto: t.actual },
        { tipo: 'mancha', color: ct.naranja, texto: t.brecha },
        { tipo: 'marca', color: ct.texto2, texto: t.meta },
      ]} />
      <ul className="mt-4 space-y-3.5">
        {filas.map((k, i) => (
          <li
            key={k.es}
            title={`${k[lang]}: ${k.actual} ${t.de} ${k.meta}`}
            className={`rounded-lg px-2 py-1 -mx-2 transition-colors duration-300 hover:bg-white/[0.06] ${
              k.es === enFoco ? 'bg-white/[0.06]' : ''
            }`}
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{k[lang]}</span>
              <span className="flex items-baseline gap-2">
                {k.brecha === 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-300">
                    <CheckCircle2 size={13} className="text-[#0aac23]" aria-hidden="true" />{t.cumple}
                  </span>
                ) : (
                  <span className="text-xs text-gray-400">{t.faltan(k.brecha)}</span>
                )}
                <span className="tabular-nums"><span className="font-semibold">{k.actual}</span><span className="text-gray-400"> / {k.meta}</span></span>
              </span>
            </div>
            <div className="relative mt-1.5 h-2.5 rounded-full" style={{ background: 'rgba(51,140,237,0.14)' }}>
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ background: ct.azul }}
                initial={animar ? { width: 0 } : false}
                whileInView={{ width: `${k.actual}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: i * 0.06, ease: 'easeOut' }}
              />
              {k.brecha > 0 && (
                <motion.div
                  className="absolute inset-y-0 rounded-r-full"
                  style={{ left: `calc(${k.actual}% + 2px)`, background: ct.naranja, opacity: 0.38 }}
                  initial={animar ? { width: 0 } : false}
                  whileInView={{ width: `calc(${k.brecha}% - 2px)` }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.7 + i * 0.06 }}
                />
              )}
              <span className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full" style={{ left: `${k.meta}%`, background: ct.texto2 }} aria-hidden="true" />
            </div>
          </li>
        ))}
      </ul>
      <Nota>{t.nota}</Nota>
    </figure>
  );
};

/* ------------------------------------------------------------- Tendencia */

export const TrendChartComponent = ({ lang }: { lang: 'es' | 'en' }) => {
  const t = lang === 'es'
    ? { real: 'Real', pronostico: 'Pronóstico', rango: 'Rango probable (80\u00a0%)', hoy: 'Hoy', semana: 'Semana', s: 'S', unidad: 't', tabla: 'Toneladas por semana: lo real y el pronóstico', nota: 'Datos de ejemplo: toneladas por semana. Recta de mínimos cuadrados con su intervalo de predicción del 80\u00a0%.' }
    : { real: 'Actual', pronostico: 'Forecast', rango: 'Likely range (80%)', hoy: 'Today', semana: 'Week', s: 'W', unidad: 't', tabla: 'Tonnes per week: actual and forecast', nota: 'Sample data: tonnes per week. Least-squares line with its 80% prediction interval.' };
  const datos = tendencia();
  const hoy = datos.filter((d) => d.real !== undefined).length;
  const ultimo = datos[datos.length - 1];
  const animar = !pausado();

  return (
    <figure className="w-full">
      <Leyenda claves={[
        { tipo: 'linea', color: ct.azul, texto: t.real },
        { tipo: 'punteada', color: ct.azul, texto: t.pronostico },
        { tipo: 'mancha', color: ct.azul, texto: t.rango },
      ]} />
      <div className="mt-3 h-[250px] sm:h-[290px]">
        <ResponsiveContainer width="100%" height="100%" initialDimension={PRIMERA_MEDIDA}>
          <ComposedChart data={datos} margin={{ top: 22, right: 40, bottom: 0, left: 0 }}>
            {rejilla}
            <XAxis dataKey="semana" tickFormatter={(s) => `${t.s}${s}`} tickLine={false} axisLine={{ stroke: ct.grid }} tick={tick} interval={0} />
            <YAxis domain={[200, 1000]} ticks={[200, 400, 600, 800, 1000]} tickLine={false} axisLine={false} tick={tick} width={40} />
            <Tooltip
              cursor={{ stroke: ct.texto2, strokeWidth: 1 }}
              content={({ active, payload }) => {
                const d = (active ? payload?.[0]?.payload : undefined) as (typeof datos)[number] | undefined;
                if (!d) return null;
                const filas: FilaGlobo[] = [];
                if (d.real !== undefined) filas.push({ color: ct.azul, valor: `${d.real} ${t.unidad}`, nombre: t.real });
                if (d.pronostico !== undefined && d.real === undefined) filas.push({ color: ct.azul, valor: `${d.pronostico} ${t.unidad}`, nombre: t.pronostico, punteada: true });
                if (d.rango && d.real === undefined) filas.push({ color: ct.azul, valor: `${d.rango[0]}–${d.rango[1]}`, nombre: t.rango });
                return <Globo titulo={`${t.semana} ${d.semana}`} filas={filas} />;
              }}
            />
            <Area dataKey="rango" stroke="none" fill={ct.azul} fillOpacity={0.12} isAnimationActive={animar} animationBegin={700} animationDuration={900} />
            <ReferenceLine x={hoy} stroke={ct.texto2} strokeDasharray="6 4" strokeWidth={1.5}
              label={{ value: t.hoy, position: 'insideTopLeft', fill: ct.texto2, fontSize: 11, offset: 6 }} />
            <Line dataKey="real" stroke={ct.azul} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round"
              dot={(p) => (p.index === hoy - 1
                ? <circle key="fin" cx={p.cx} cy={p.cy} r={4.5} fill={ct.azul} stroke={ct.superficie} strokeWidth={2} />
                : <g key={p.index} />)}
              activeDot={{ r: 5, fill: ct.azul, stroke: ct.superficie, strokeWidth: 2 }}
              isAnimationActive={animar} animationDuration={900}>
              <LabelList dataKey="real" content={(p) => (Number(p.index) === hoy - 1
                ? <text x={Number(p.x) - 8} y={Number(p.y) + 20} textAnchor="end" fill={ct.texto} fontSize={12} fontWeight={600}>{p.value}</text>
                : null)} />
            </Line>
            <Line dataKey="pronostico" stroke={ct.azul} strokeWidth={2} strokeDasharray="5 4" strokeLinecap="round" dot={false}
              activeDot={{ r: 5, fill: ct.azul, stroke: ct.superficie, strokeWidth: 2 }}
              isAnimationActive={animar} animationBegin={900} animationDuration={700}>
              <LabelList dataKey="pronostico" content={(p) => (Number(p.index) === datos.length - 1
                ? <text x={Number(p.x) + 6} y={Number(p.y) - 8} textAnchor="start" fill={ct.texto} fontSize={12} fontWeight={600}>{`≈ ${p.value}`}</text>
                : null)} />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <Nota>{t.nota}</Nota>
      <div className="sr-only"><table>
        <caption>{t.tabla}</caption>
        <tbody>
          {datos.map((d) => (
            <tr key={d.semana}>
              <th scope="row">{t.semana} {d.semana}</th>
              <td>{d.real !== undefined ? t.real : t.pronostico}</td>
              <td>{d.real ?? d.pronostico} {t.unidad}</td>
              <td>{d.rango && d.real === undefined ? `${t.rango}: ${d.rango[0]}–${d.rango[1]}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <span className="sr-only">{`${t.pronostico} ${t.semana} ${ultimo.semana}: ${ultimo.pronostico}`}</span>
    </figure>
  );
};

/* --------------------------------------------------- Los registros, en orden */

export type PuntoSerie = { fila: number; valor: number; que: string; ajuste?: number };

/** Cada registro en el orden del archivo, con la recta que mejor se ajusta. */
export const GraficoSerie = ({ lang, puntos, unidad, clara }: { lang: 'es' | 'en'; puntos: PuntoSerie[]; unidad: string; clara: boolean }) => {
  const t = lang === 'es'
    ? { registros: 'Registros', recta: 'Recta de ajuste', fila: 'Fila' }
    : { registros: 'Records', recta: 'Fitted line', fila: 'Row' };
  const animar = !pausado();
  const num = (v: number) => cifraCorta(v, 2, lang);
  const recta = puntos[0]?.ajuste !== undefined;

  return (
    <figure className="w-full">
      <Leyenda claves={[
        { tipo: 'barra', color: ct.azul, texto: t.registros },
        ...(recta ? [{ tipo: clara ? 'linea' as const : 'punteada' as const, color: ct.naranja, texto: t.recta }] : []),
      ]} />
      <div className="mt-3 h-[250px] sm:h-[290px]">
        <ResponsiveContainer width="100%" height="100%" initialDimension={PRIMERA_MEDIDA}>
          <ComposedChart data={puntos} margin={{ top: 12, right: 12, bottom: 0, left: 0 }}>
            {rejilla}
            <XAxis dataKey="fila" type="number" domain={['dataMin', 'dataMax']} tickLine={false} axisLine={{ stroke: ct.grid }} tick={tick} allowDecimals={false} />
            <YAxis tickFormatter={(v: number) => (Math.abs(v) >= 100000 ? v.toLocaleString(lang === 'es' ? 'es-MX' : 'en', { notation: 'compact' }) : cifraCorta(v, 2, lang))} tickLine={false} axisLine={false} tick={tick} width={52} />
            <Tooltip
              cursor={{ stroke: ct.texto2, strokeWidth: 1 }}
              content={({ active, payload }) => {
                const d = (active ? payload?.[0]?.payload : undefined) as PuntoSerie | undefined;
                if (!d) return null;
                return (
                  <Globo titulo={`${t.fila} ${d.fila}${d.que ? ` · ${d.que}` : ''}`} filas={[
                    { color: ct.azul, valor: `${num(d.valor)} ${unidad}`.trim(), nombre: '' },
                    ...(d.ajuste !== undefined ? [{ color: ct.naranja, valor: num(d.ajuste), nombre: t.recta, punteada: !clara }] : []),
                  ]} />
                );
              }}
            />
            {recta && <Line dataKey="ajuste" stroke={ct.naranja} strokeWidth={2} strokeDasharray={clara ? undefined : '5 4'} dot={false} activeDot={false} isAnimationActive={animar} animationDuration={900} />}
            <Line dataKey="valor" stroke="none" isAnimationActive={false}
              dot={{ r: puntos.length > 150 ? 2.5 : 4, fill: ct.azul, stroke: ct.superficie, strokeWidth: puntos.length > 150 ? 0 : 1.5 }}
              activeDot={{ r: 6, fill: ct.azul, stroke: ct.superficie, strokeWidth: 2 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
};
