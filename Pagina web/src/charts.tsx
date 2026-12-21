/**
 * Graficos y Laboratorio de Datos.
 *
 * Viven en su propio modulo para que Recharts y PapaParse (las dependencias
 * mas pesadas del proyecto) no entren en el paquete inicial: se descargan
 * solo cuando el visitante llega a la seccion de analitica o abre el Data Lab.
 */
import React, { useState } from 'react';
import { motion } from 'motion/react';
import Papa from 'papaparse';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Crosshair,
  Database,
  FileJson,
  TrendingUp} from 'lucide-react';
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
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis} from 'recharts';

import { translations } from './translations';
import { FILAS_PARETO, ISHIKAWA, KPIS, PARETO, TOTAL_PARETO, VITALES, tendencia } from './analitica/datos';

// --- Analytics Components ---

const pausado = () => typeof document !== 'undefined' && document.documentElement.dataset.movimiento === 'off';

// Colores de los gráficos según el tema. Azul y naranja son las dos primeras
// posiciones de la paleta categórica, revisadas con el validador de paletas sobre
// el fondo de las tarjetas (en claro el naranja va un paso más oscuro para llegar
// a 3:1 de contraste). El gris es el de "contexto": lo que no es la historia.
const useChartTheme = () => {
  const [dark, setDark] = useState(
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  React.useEffect(() => {
    const obs = new MutationObserver(() =>
      setDark(document.documentElement.classList.contains('dark'))
    );
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return {
    dark,
    grid: dark ? '#232b3e' : '#e4e6ea',
    axis: dark ? '#9ca3af' : '#6b7280',
    tooltipBg: dark ? '#121212' : '#ffffff',
    tooltipBorder: dark ? '1px solid #333' : '1px solid #e4e4e7',
    tooltipText: dark ? '#fff' : '#18181b',
    texto: dark ? '#f3f4f6' : '#111827',
    texto2: dark ? '#9ca3af' : '#6b7280',
    superficie: dark ? '#0a0d1a' : '#fafaf9',
    azul: dark ? '#338ced' : '#257de0',
    naranja: dark ? '#e76624' : '#e4621f',
    gris: dark ? '#3a4356' : '#c5cad3',
    linea: dark ? '#475569' : '#9ca3af',
  };
};
type Tema = ReturnType<typeof useChartTheme>;

// Leyenda: el color va en la marca (barra, línea o tramo), nunca en el texto
type Clave = { tipo: 'barra' | 'linea' | 'punteada' | 'mancha' | 'marca'; color: string; texto: string };
const Leyenda = ({ claves }: { claves: Clave[] }) => (
  <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600 dark:text-gray-400">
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
  <div className="min-w-[10rem] rounded-xl border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-lg dark:border-white/10 dark:bg-slate-950/95">
    <p className="mb-1 font-semibold text-gray-500 dark:text-gray-400">{titulo}</p>
    {filas.map((f) => (
      <p key={f.nombre} className="flex items-center gap-2 py-0.5">
        <span
          className={`w-3 shrink-0 ${f.punteada ? 'border-t-2 border-dashed' : 'h-0.5 rounded-full'}`}
          style={f.punteada ? { borderColor: f.color } : { background: f.color }}
        />
        <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">{f.valor}</span>
        <span className="text-gray-500 dark:text-gray-400">{f.nombre}</span>
      </p>
    ))}
  </div>
);

const Nota = ({ children }: { children: React.ReactNode }) => (
  <figcaption className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">{children}</figcaption>
);

// Eje y rejilla discretos: rayas finas y continuas, texto en gris
const ejes = (ct: Tema) => ({
  rejilla: <CartesianGrid stroke={ct.grid} vertical={false} />,
  tick: { fill: ct.texto2, fontSize: 11 },
});

/* ------------------------------------------------------------------ Pareto */

export const ParetoChartComponent = ({ lang }: { lang: 'es' | 'en' }) => {
  const ct = useChartTheme();
  const t = lang === 'es'
    ? { vitales: 'Pocas vitales', resto: 'Resto de causas', acumulado: 'Acumulado', parte: 'del paro', min: 'min', nota: `Datos de ejemplo: ${TOTAL_PARETO.toLocaleString('es')} minutos de paro en el mes.`, tabla: 'Minutos de paro por causa' }
    : { vitales: 'Vital few', resto: 'Other causes', acumulado: 'Cumulative', parte: 'of downtime', min: 'min', nota: `Sample data: ${TOTAL_PARETO.toLocaleString('en')} minutes of downtime in the month.`, tabla: 'Downtime minutes by cause' };
  const datos = PARETO.map((c, i) => ({
    nombre: c.corto[lang],
    largo: c[lang],
    minutos: c.minutos,
    parte: Math.round(FILAS_PARETO[i].parte),
    acumulado: Math.round(FILAS_PARETO[i].acumulado),
    vital: i < VITALES,
  }));
  const { rejilla, tick } = ejes(ct);
  const animar = !pausado();
  // en español el signo va separado (45 %); en inglés, pegado (45%)
  const pct = (v: unknown) => (lang === 'es' ? `${v} %` : `${v}%`);

  return (
    <figure className="w-full">
      <Leyenda claves={[
        { tipo: 'barra', color: ct.azul, texto: t.vitales },
        { tipo: 'barra', color: ct.gris, texto: t.resto },
        { tipo: 'linea', color: ct.naranja, texto: t.acumulado },
      ]} />
      <div className="mt-3 h-[250px] sm:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={datos} margin={{ top: 22, right: 12, bottom: 0, left: 0 }}>
            {rejilla}
            <XAxis dataKey="nombre" tickLine={false} axisLine={{ stroke: ct.grid }} tick={{ ...tick, fontSize: 12 }} interval={0} />
            <YAxis domain={[0, 100]} ticks={[0, 20, 40, 60, 80, 100]} tickFormatter={pct} tickLine={false} axisLine={false} tick={tick} width={44} />
            <Tooltip
              cursor={{ fill: ct.dark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
              content={({ active, payload }) => {
                const d = (active ? payload?.[0]?.payload : undefined) as (typeof datos)[number] | undefined;
                if (!d) return null;
                return (
                  <Globo titulo={d.largo} filas={[
                    { color: d.vital ? ct.azul : ct.gris, valor: pct(d.parte), nombre: `${t.parte} · ${d.minutos} ${t.min}` },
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
                if (!datos[i]?.vital) return null;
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
                if (Number(p.index) !== VITALES - 1) return null;
                return <text x={Number(p.x) + 9} y={Number(p.y) + 19} textAnchor="start" fill={ct.texto} fontSize={12} fontWeight={600}>{pct(p.value)}</text>;
              }} />
            </Line>
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <Nota>{t.nota}</Nota>
      <div className="sr-only"><table>
        <caption>{t.tabla}</caption>
        <tbody>
          {datos.map((d) => (
            <tr key={d.nombre}><th scope="row">{d.largo}</th><td>{d.minutos} {t.min}</td><td>{pct(d.parte)}</td><td>{t.acumulado} {pct(d.acumulado)}</td></tr>
          ))}
        </tbody>
      </table></div>
    </figure>
  );
};

/* ---------------------------------------------------------------- Ishikawa */

// La espina de pescado como tal está en la escena 3D de al lado; aquí van las
// mismas causas en tarjetas, que se leen bien a cualquier ancho
export const IshikawaDiagram = ({ lang }: { lang: 'es' | 'en' }) => {
  const ct = useChartTheme();
  const t = lang === 'es'
    ? { efecto: 'Efecto', raiz: 'Causa raíz', delParo: 'del paro del mes', nota: 'Ejemplo aplicado a la primera causa del Pareto: cada familia de las 6M con sus causas posibles.' }
    : { efecto: 'Effect', raiz: 'Root cause', delParo: "of the month's downtime", nota: 'Example applied to the top cause from the Pareto: each of the 6M families with its possible causes.' };
  const peso = Math.round(FILAS_PARETO[0].parte);

  return (
    <figure className="w-full">
      <div
        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-2xl border px-4 py-3"
        style={{ borderColor: ct.azul, background: ct.dark ? 'rgba(51,140,237,0.10)' : 'rgba(37,125,224,0.07)' }}
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">{t.efecto}</span>
        <span className="font-semibold">{ISHIKAWA.efecto[lang]}</span>
        <span className="text-xs text-gray-500 dark:text-gray-400">{peso}{lang === 'es' ? ' %' : '%'} {t.delParo}</span>
      </div>
      <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {ISHIKAWA.familias.map((f) => {
          const conRaiz = f.causas.some((c) => c.raiz);
          return (
            <li
              key={f.es}
              className={`rounded-2xl border px-4 py-3 ${conRaiz ? '' : 'border-gray-200 dark:border-white/10'}`}
              style={conRaiz ? { borderColor: ct.naranja, borderWidth: 1.5 } : undefined}
            >
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">{f[lang]}</p>
              <ul className="mt-1.5 space-y-1">
                {f.causas.map((c) => (
                  <li key={c.es} className="flex items-start gap-2 text-sm leading-snug">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c.raiz ? ct.naranja : ct.linea }} />
                    <span className={c.raiz ? 'font-semibold' : 'text-gray-700 dark:text-gray-300'}>{c[lang]}</span>
                  </li>
                ))}
              </ul>
              {conRaiz && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-700 dark:text-gray-300">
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
  const ct = useChartTheme();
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
            className={`rounded-lg px-2 py-1 -mx-2 transition-colors duration-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${
              k.es === enFoco ? 'bg-black/[0.04] dark:bg-white/[0.06]' : ''
            }`}
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{k[lang]}</span>
              <span className="flex items-baseline gap-2">
                {k.brecha === 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-700 dark:text-gray-300">
                    <CheckCircle2 size={13} className="text-[#0aac23]" aria-hidden="true" />{t.cumple}
                  </span>
                ) : (
                  <span className="text-xs text-gray-500 dark:text-gray-400">{t.faltan(k.brecha)}</span>
                )}
                <span className="tabular-nums"><span className="font-semibold">{k.actual}</span><span className="text-gray-500 dark:text-gray-400"> / {k.meta}</span></span>
              </span>
            </div>
            <div className="relative mt-1.5 h-2.5 rounded-full" style={{ background: ct.dark ? 'rgba(51,140,237,0.14)' : 'rgba(37,125,224,0.12)' }}>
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
  const ct = useChartTheme();
  const t = lang === 'es'
    ? { real: 'Real', pronostico: 'Pronóstico', rango: 'Rango probable (80 %)', hoy: 'Hoy', semana: 'Semana', s: 'S', unidad: 't', tabla: 'Toneladas por semana: lo real y el pronóstico', nota: 'Datos de ejemplo: toneladas por semana. Recta de mínimos cuadrados con su intervalo de predicción del 80 %.' }
    : { real: 'Actual', pronostico: 'Forecast', rango: 'Likely range (80%)', hoy: 'Today', semana: 'Week', s: 'W', unidad: 't', tabla: 'Tonnes per week: actual and forecast', nota: 'Sample data: tonnes per week. Least-squares line with its 80% prediction interval.' };
  const datos = tendencia();
  const hoy = datos.filter((d) => d.real !== undefined).length;
  const ultimo = datos[datos.length - 1];
  const { rejilla, tick } = ejes(ct);
  const animar = !pausado();

  return (
    <figure className="w-full">
      <Leyenda claves={[
        { tipo: 'linea', color: ct.azul, texto: t.real },
        { tipo: 'punteada', color: ct.azul, texto: t.pronostico },
        { tipo: 'mancha', color: ct.azul, texto: t.rango },
      ]} />
      <div className="mt-3 h-[250px] sm:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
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

// Serie simulada de cada indicador: 12 lecturas, la última es la del turno. Es la
// misma planta de analitica/datos.ts: eficiencia de 65 con meta de 85, calidad de 96
// con meta de 90, y 625 t en la semana, que en 15 turnos son unas 42 por turno
type Indicador = {
  etiqueta: string;
  unidad: string;
  meta: number;
  escala: number;   // la barra va de 0 a este valor
  mejorEsMayor: boolean;
  decimales: number;
  centro: number;   // hacia dónde vuelve la simulación
  paso: number;     // cuánto puede moverse en cada lectura
  minimo: number;
  maximo: number;
  serie: number[];
};

const INDICADORES_BASE = (t: (typeof translations)['es']['analytics']['dashboard']): Indicador[] => [
  { etiqueta: t.efficiency, unidad: '%', meta: 85, escala: 100, mejorEsMayor: true, decimales: 1, centro: 65.5, paso: 0.7, minimo: 58, maximo: 74, serie: [60.4, 61, 61.7, 61.3, 62.4, 63.1, 62.7, 63.6, 64.2, 63.9, 64.5, 65.2] },
  { etiqueta: t.quality, unidad: '%', meta: 90, escala: 100, mejorEsMayor: true, decimales: 1, centro: 96, paso: 0.3, minimo: 93.5, maximo: 98, serie: [94.1, 94.4, 94.9, 94.6, 95.1, 95.4, 95.2, 95.7, 95.5, 95.9, 95.8, 96.1] },
  { etiqueta: t.downtime, unidad: 'min', meta: 20, escala: 30, mejorEsMayor: false, decimales: 0, centro: 14, paso: 1.6, minimo: 6, maximo: 28, serie: [26, 25, 24, 22, 21, 19, 18, 17, 15, 14, 14, 12] },
  { etiqueta: t.throughput, unidad: 't', meta: 40, escala: 50, mejorEsMayor: true, decimales: 1, centro: 41.7, paso: 0.5, minimo: 37, maximo: 46, serie: [37.9, 38.3, 38.1, 38.9, 39.4, 39.2, 40, 40.4, 40.2, 40.9, 41.3, 41.7] },
];

// Una lectura nueva: un paso al azar que tiende a volver al centro
const siguiente = (k: Indicador) => {
  const ultimo = k.serie[k.serie.length - 1];
  const nuevo = ultimo + (k.centro - ultimo) * 0.25 + (Math.random() - 0.5) * 2 * k.paso;
  const f = 10 ** k.decimales;
  return Math.round(Math.min(k.maximo, Math.max(k.minimo, nuevo)) * f) / f;
};

// La línea se estira con la tarjeta; el punto final va aparte para que siga redondo
const Linea = ({ serie, color, fin, superficie }: { serie: number[]; color: string; fin: string; superficie: string }) => {
  const min = Math.min(...serie);
  const max = Math.max(...serie);
  const x = (i: number) => (i / (serie.length - 1)) * 100;
  const y = (v: number) => (max === min ? 50 : 90 - ((v - min) / (max - min)) * 80);
  const puntos = serie.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(' ');
  const u = serie.length - 1;
  return (
    <div className="relative h-10 mr-1.5" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <polyline points={puntos} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[top] duration-500"
        style={{ left: `${x(u)}%`, top: `${y(serie[u])}%`, background: fin, boxShadow: `0 0 0 2px ${superficie}` }}
      />
    </div>
  );
};

export const LiveDashboard = ({ lang }: { lang: 'es' | 'en' }) => {
  const t = translations[lang].analytics.dashboard;
  const ct = useChartTheme();
  const caja = React.useRef<HTMLDivElement>(null);
  const [series, setSeries] = useState(() => INDICADORES_BASE(t).map((k) => k.serie));
  const kpis = INDICADORES_BASE(t).map((k, i) => ({ ...k, serie: series[i] }));
  const anterior = lang === 'es' ? 'vs. lectura anterior' : 'vs. previous reading';

  // Cada 2.5 s llega una lectura nueva, solo con la tarjeta a la vista, la
  // pestaña activa y las animaciones encendidas
  React.useEffect(() => {
    let visible = false;
    const vista = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    if (caja.current) vista.observe(caja.current);
    const reloj = window.setInterval(() => {
      if (!visible || document.hidden || pausado()) return;
      setSeries((todas) => todas.map((s, i) => [...s.slice(1), siguiente({ ...INDICADORES_BASE(t)[i], serie: s })]));
    }, 2500);
    return () => { window.clearInterval(reloj); vista.disconnect(); };
  }, [lang]);

  return (
    <div ref={caja}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k, i) => {
          const actual = k.serie[k.serie.length - 1];
          const previo = k.serie[k.serie.length - 2];
          const delta = ((actual - previo) / previo) * 100;
          const cumple = k.mejorEsMayor ? actual >= k.meta : actual <= k.meta;
          const igual = Math.abs(delta) < 0.05;      // redondeado da 0,0: ni sube ni baja
          const buenoDelta = k.mejorEsMayor ? delta >= 0 : delta <= 0;
          const local = lang === 'es' ? 'es' : 'en';
          // Barra desde cero con una raya en la meta: se ve cuánto sobra o falta
          const ancho = Math.min(100, (actual / k.escala) * 100);
          const marca = (k.meta / k.escala) * 100;
          const valor = actual.toLocaleString(local, { minimumFractionDigits: k.decimales, maximumFractionDigits: k.decimales });

          return (
            <motion.div
              key={k.etiqueta}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05, duration: 0.35 }}
              className="glass p-5 rounded-3xl flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-gray-600 dark:text-gray-400 leading-tight">{k.etiqueta}</span>
                <span
                  title={anterior}
                  className={`shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
                    igual
                      ? 'text-gray-600 bg-gray-500/15 dark:text-gray-300'
                      : buenoDelta
                        ? 'text-teal-700 bg-teal-500/15 dark:text-teal-300'
                        : 'text-orange-700 bg-orange-500/15 dark:text-orange-300'
                  }`}
                >
                  {igual ? '=' : delta > 0 ? '▲' : '▼'} {Math.abs(delta).toLocaleString(local, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{lang === 'es' ? ' %' : '%'}
                </span>
              </div>

              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-semibold leading-none">{valor}</span>
                <span className="text-sm font-semibold text-gray-500 dark:text-gray-400">{k.unidad}</span>
              </div>

              {/* Las últimas 12 lecturas: el contexto en gris y la última en el color de acento */}
              <Linea serie={k.serie} color={ct.dark ? '#4b5563' : '#b6bcc6'} fin={ct.azul} superficie={ct.dark ? '#0b0f1e' : '#ffffff'} />

              {/* Avance contra la meta, con su estado en texto y no solo en color */}
              <div>
                <div className="relative h-1.5 rounded-full bg-gray-200 dark:bg-white/10">
                  <div
                    style={{ width: `${ancho}%` }}
                    className={`h-full rounded-full transition-[width] duration-700 ${cumple ? 'bg-teal-500' : 'bg-orange-500'}`}
                  />
                  <span className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded-full bg-gray-500 dark:bg-gray-400" style={{ left: `${marca}%` }} aria-hidden="true" />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-gray-500 dark:text-gray-400">
                  <span className="inline-flex items-center gap-1">
                    {cumple
                      ? <CheckCircle2 size={12} className="text-teal-600 dark:text-teal-400" aria-hidden="true" />
                      : <AlertTriangle size={12} className="text-orange-600 dark:text-orange-400" aria-hidden="true" />}
                    {cumple ? (lang === 'es' ? 'En meta' : 'On target') : (lang === 'es' ? 'Fuera de meta' : 'Off target')}
                  </span>
                  <span>{t.objetivo}: {k.meta}{k.unidad === '%' && lang === 'en' ? '%' : ` ${k.unidad}`}</span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <p className="mt-4 text-center text-[11px] text-gray-500 dark:text-gray-400">
        {t.demo}
      </p>
    </div>
  );
};

// --- Data Analyzer Component ---

export const DataAnalyzer = ({ lang }: { lang: 'es' | 'en' }) => {
  const ct = useChartTheme();
  const t = translations[lang].analyzer;
  const [data, setData] = useState<any[]>([]);
  const [paretoData, setParetoData] = useState<any[]>([]);
  const [regressionData, setRegressionData] = useState<any[]>([]);
  const [regressionLine, setRegressionLine] = useState<{ m: number, b: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => leer(e.target.files?.[0]);
  const leer = (file?: File) => {
    if (!file) return;

    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      complete: (results) => {
        try {
          // Case-insensitive header check
          const raw = results.data.map((row: any) => {
            const normalizedRow: any = {};
            Object.keys(row).forEach(key => {
              const lowerKey = key.toLowerCase();
              if (lowerKey === 'causa' || lowerKey === 'cause') normalizedRow.Causa = row[key];
              if (lowerKey === 'valor' || lowerKey === 'value') normalizedRow.Valor = row[key];
            });
            return normalizedRow;
          }).filter((row: any) => row.Causa !== undefined && row.Valor !== undefined);

          if (raw.length === 0) throw new Error("No data");

          // Process Pareto
          const sorted = [...raw].sort((a, b) => b.Valor - a.Valor);
          const total = sorted.reduce((acc, curr) => acc + curr.Valor, 0);
          let runningTotal = 0;
          const pareto = sorted.map(item => {
            runningTotal += item.Valor;
            return {
              name: item.Causa,
              value: item.Valor,
              cumulative: Math.round((runningTotal / total) * 100)
            };
          });

          // Process Regression (assuming X is index, Y is Valor)
          const regression = raw.map((item, i) => ({ x: i, y: item.Valor, name: item.Causa }));
          const n = regression.length;
          const sumX = regression.reduce((acc, curr) => acc + curr.x, 0);
          const sumY = regression.reduce((acc, curr) => acc + curr.y, 0);
          const sumXY = regression.reduce((acc, curr) => acc + curr.x * curr.y, 0);
          const sumXX = regression.reduce((acc, curr) => acc + curr.x * curr.x, 0);

          const denominator = (n * sumXX - sumX * sumX);
          const m = denominator !== 0 ? (n * sumXY - sumX * sumY) / denominator : 0;
          const b = (sumY - m * sumX) / n;

          setData(raw);
          setParetoData(pareto);
          setRegressionData(regression);
          setRegressionLine({ m, b });
          setError(null);
        } catch (err) {
          setError(t.error);
        }
      }
    });
  };

  const stats = data.length > 0 ? {
    count: data.length,
    sum: data.reduce((acc, curr) => acc + curr.Valor, 0),
    avg: data.reduce((acc, curr) => acc + curr.Valor, 0) / data.length,
    max: Math.max(...data.map(d => d.Valor)),
    min: Math.min(...data.map(d => d.Valor))
  } : null;

  const downloadTemplate = () => {
    const csvContent = "Causa,Valor\nCausa A,450\nCausa B,300\nCausa C,150\nCausa D,60\nCausa E,40";
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla_base.csv';
    a.click();
  };

  return (
    <section id="analyzer" className="py-14">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-14">
          <p className="text-[11px] uppercase tracking-[0.22em] text-gray-500 dark:text-gray-400 mb-3">Data Lab</p>
          <h2 className="mb-4">{t.title}</h2>
          <p className="text-gray-600 dark:text-gray-400 text-lg">{t.subtitle}</p>
        </div>

        <div className="flex flex-wrap justify-center gap-4 mb-12">
          <label className="px-7 py-3 brand-gradient text-white rounded-full font-semibold cursor-pointer hover:scale-[1.03] transition-transform flex items-center gap-2">
            <Database size={20} />
            {t.upload}
            <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
          </label>
          <button 
            onClick={downloadTemplate}
            className="px-7 py-3 rounded-full border border-gray-900/60 dark:border-white/60 font-semibold hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-gray-900 transition-colors flex items-center gap-2"
          >
            <FileJson size={20} />
            {t.downloadTemplate}
          </button>
        </div>

        {error && (
          <div className="glass p-6 rounded-2xl border-brand/50 text-brand text-center mb-8">
            {error}
          </div>
        )}

        {data.length > 0 ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
              {[
                { label: lang === 'es' ? 'Muestra' : 'Sample', value: stats?.count },
                { label: lang === 'es' ? 'Total' : 'Total', value: stats?.sum.toLocaleString() },
                { label: lang === 'es' ? 'Promedio' : 'Average', value: stats?.avg.toFixed(2) },
                { label: lang === 'es' ? 'Máximo' : 'Maximum', value: stats?.max.toLocaleString() },
                { label: lang === 'es' ? 'Mínimo' : 'Minimum', value: stats?.min.toLocaleString() },
              ].map((s, i) => (
                <div key={i} className="glass p-4 rounded-2xl text-center">
                  <div className="text-brand font-black text-xl">{s.value}</div>
                  <div className="text-[10px] font-bold text-gray-500 dark:text-gray-500 uppercase tracking-widest">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="glass p-8 rounded-3xl border-gray-200 dark:border-white/5"
            >
              <h3 className="font-display text-3xl font-normal mb-6 flex items-center gap-3">
                <BarChart3 className="text-brand" size={20} />
                {t.pareto}
              </h3>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={paretoData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={ct.grid} vertical={false} />
                    <XAxis
                      dataKey="name"
                      stroke={ct.axis}
                      fontSize={12}
                      interval={0}
                      angle={paretoData.length > 4 ? -30 : 0}
                      textAnchor={paretoData.length > 4 ? 'end' : 'middle'}
                      height={paretoData.length > 4 ? 70 : 30}
                    />
                    <YAxis yAxisId="left" stroke={ct.axis} fontSize={12} />
                    <YAxis yAxisId="right" orientation="right" stroke="#2563EB" fontSize={12} unit="%" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: ct.tooltipBg, border: ct.tooltipBorder, borderRadius: '8px' }}
                      itemStyle={{ color: ct.tooltipText }}
                    />
                    <Bar yAxisId="left" dataKey="value" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="cumulative" stroke={ct.axis} strokeWidth={3} dot={{ fill: '#2563EB', stroke: '#fff', strokeWidth: 2 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 }}
              className="glass p-8 rounded-3xl border-gray-200 dark:border-white/5"
            >
              <h3 className="font-display text-3xl font-normal mb-6 flex items-center gap-3">
                <TrendingUp className="text-brand" size={20} />
                {t.regression}
              </h3>
              <div className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke={ct.grid} />
                    <XAxis type="number" dataKey="x" name="Index" stroke={ct.axis} />
                    <YAxis type="number" dataKey="y" name="Valor" stroke={ct.axis} />
                    <ZAxis range={[60, 100]} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter name="Data" data={regressionData} fill="#2563EB" />
                    {regressionLine && (
                      <Line 
                        type="monotone" 
                        data={[
                          { x: 0, y: regressionLine.b },
                          { x: regressionData.length - 1, y: regressionLine.m * (regressionData.length - 1) + regressionLine.b }
                        ]} 
                        dataKey="y" 
                        stroke={ct.axis} 
                        strokeWidth={2} 
                        dot={false}
                        activeDot={false}
                      />
                    )}
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 p-4 glass rounded-2xl text-xs font-mono text-gray-600 dark:text-gray-400">
                y = {regressionLine?.m.toFixed(4)}x + {regressionLine?.b.toFixed(4)}
              </div>
            </motion.div>
          </div>
          </>
        ) : (
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); leer(e.dataTransfer.files[0]); }}
            className="block rounded-3xl border-2 border-dashed border-gray-300 dark:border-white/10 hover:border-brand/50 bg-white dark:bg-white/[0.02] cursor-pointer transition-colors group overflow-hidden">
            <div className="p-10 md:p-14 text-center">
              <div className="w-20 h-20 mx-auto rounded-2xl bg-brand/10 flex items-center justify-center group-hover:bg-brand/20 group-hover:scale-105 transition-all mb-6">
                <Database className="text-brand" size={34} />
              </div>
              <p className="text-lg font-bold mb-2">
                {lang === 'es' ? 'Arrastra tu CSV o haz clic aquí' : 'Drop your CSV or click here'}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 max-w-md mx-auto mb-8">
                {lang === 'es'
                  ? 'Al cargarlo se calculan automáticamente el diagrama de Pareto, la regresión lineal y las estadísticas descriptivas.'
                  : 'Once loaded, the Pareto chart, linear regression and descriptive statistics are computed automatically.'}
              </p>

              {/* Formato esperado, para que se entienda sin tener que probar */}
              <div className="max-w-xs mx-auto text-left">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2">
                  {lang === 'es' ? 'Formato esperado' : 'Expected format'}
                </p>
                <div className="rounded-xl border border-gray-200 dark:border-white/10 overflow-hidden font-mono text-xs">
                  <div className="grid grid-cols-2 bg-gray-100 dark:bg-white/5 font-bold text-gray-700 dark:text-gray-300">
                    <span className="px-3 py-2 border-r border-gray-200 dark:border-white/10">Causa</span>
                    <span className="px-3 py-2">Valor</span>
                  </div>
                  {[['Causa A', '450'], ['Causa B', '300'], ['Causa C', '150']].map(([a, b]) => (
                    <div key={a} className="grid grid-cols-2 border-t border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400">
                      <span className="px-3 py-1.5 border-r border-gray-200 dark:border-white/10">{a}</span>
                      <span className="px-3 py-1.5">{b}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-gray-500 mt-3">
                  {lang === 'es'
                    ? '¿No tienes un archivo? Descarga la plantilla base de arriba.'
                    : 'No file yet? Download the base template above.'}
                </p>
              </div>
            </div>
            <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" />
          </label>
        )}
      </div>
    </section>
  );
};
