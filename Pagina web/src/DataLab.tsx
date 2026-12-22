// Data Lab: un Pareto con los datos de quien visita. Abre con un ejemplo ya armado; al
// cargar un CSV se lee en el navegador y no sale de su equipo.
import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Download, FileUp, RotateCcw } from 'lucide-react';
import { armarPareto } from './analitica/datos';
import { adivinar, agrupar, ajustar, leerArchivo, leerTexto, type Fallo, type Tabla } from './analitica/tabla';
import { GraficoPareto, GraficoSerie } from './charts';
import Cierre from './Cierre';
import { cifraCorta } from './cifra';
import { MENSAJES } from './contacto';
import { ParetoEscena } from './espacio3d/AnalisisEscenas';
import type { Vista } from './paginas';
import type { Idioma } from './rutas';
import { useRevelar } from './useRevelar';

// El ejemplo, que también es la plantilla para descargar: los paros de un mes de la
// misma planta ficticia que usa la portada
const EJEMPLO: Record<Idioma, string> = {
  es: `fecha,causa,minutos
2026-11-02,Falla de bomba,95
2026-11-03,Cambio de formato,40
2026-11-04,Cambio de formato,35
2026-11-05,Falta de material,50
2026-11-06,Falla de bomba,80
2026-11-09,Ajuste de calidad,15
2026-11-10,Cambio de formato,45
2026-11-11,Falla de bomba,110
2026-11-12,Otras,10
2026-11-13,Cambio de formato,40
2026-11-16,Falta de material,60
2026-11-17,Ajuste de calidad,20
2026-11-18,Falla de bomba,75
2026-11-19,Cambio de formato,50
2026-11-20,Otras,15
2026-11-23,Falla de bomba,90
2026-11-24,Cambio de formato,45
2026-11-25,Falta de material,40
2026-11-26,Ajuste de calidad,25
2026-11-27,Cambio de formato,45
2026-11-30,Otras,15`,
  en: '',
};
const EN: Record<string, string> = {
  'fecha,causa,minutos': 'date,cause,minutes', 'Falla de bomba': 'Pump failure', 'Cambio de formato': 'Changeover',
  'Falta de material': 'Material shortage', 'Ajuste de calidad': 'Quality adjustment', Otras: 'Other',
};
EJEMPLO.en = Object.entries(EN).reduce((s, [de, a]) => s.replaceAll(de, a), EJEMPLO.es);
const MUESTRA = { es: leerTexto(EJEMPLO.es, '')!, en: leerTexto(EJEMPLO.en, '')! };

const T = {
  es: {
    titulo: 'Un Pareto con tus datos',
    texto: 'Sube un archivo CSV con las causas y sus cantidades, y mira cuáles pesan más. El archivo se lee en tu navegador y no sale de tu equipo.',
    suelta: 'Arrastra tu CSV hasta aquí', soltar: 'Suéltalo', elegir: 'Elegir archivo', plantilla: 'Bajar el ejemplo',
    ejemplo: 'Ejemplo con los paros de una planta ficticia durante un mes.', filas: (n: string) => `${n} filas`, volver: 'Volver al ejemplo',
    causa: 'Columna de causas', cantidad: 'Columna de cantidades', contar: 'Contar filas', sinDato: 'Sin dato',
    fallo: {
      excel: 'Ese archivo es de una hoja de cálculo. Ábrelo, guárdalo como CSV y vuelve a subirlo.',
      grande: 'El archivo pesa más de 25 MB. Prueba con una parte de los datos.',
      vacio: 'No encontré filas con datos. La primera línea debe tener los nombres de las columnas.',
      lectura: 'No pude leer ese archivo. Revisa que sea un CSV.',
    } as Record<Fallo, string>,
    junta: (n: number) => `Otras ${n}`,
    una: (a: string, pct: string) => `${a} pesa el ${pct} del total`,
    dos: (a: string, b: string, pct: string) => `${a} y ${b} suman el ${pct} del total`,
    varias: (n: number, de: number, pct: string) => `${n} de las ${de} causas suman el ${pct} del total`,
    pocas: 'Hacen falta al menos dos causas con cantidades mayores que cero. Prueba con otra columna.',
    pasos: (n: number, pct: string) => ['1. Sumar la cantidad de cada causa', '2. Ordenarlas de mayor a menor', '3. Acumular: cada escalón suma las anteriores', n === 1 ? `4. La primera causa pesa el ${pct}` : `4. Las ${n} primeras suman el ${pct}`],
    del: 'del total', tabla: 'Cantidad por causa',
    orden: 'En el orden del archivo',
    sube: (m: string) => `Cada fila sube ${m} en promedio frente a la anterior.`,
    baja: (m: string) => `Cada fila baja ${m} en promedio frente a la anterior.`,
    igual: 'Los datos no muestran una tendencia clara: la recta puede deberse al azar.',
    ordenTexto: 'Sirve cuando las filas vienen por fecha.',
    resumen: 'Resumen', registros: 'Registros', total: 'Total', promedio: 'Promedio', mediana: 'Mediana', minimo: 'Mínimo', maximo: 'Máximo',
    ajuste: 'Ajuste (R²)',
    cierre: '¿Tus datos están en varios archivos?', cierreTexto: 'Los junto en un tablero que se actualiza solo. Cuéntame qué tienes y te digo por dónde empezaría.', cierreBoton: 'Cuéntame tu caso',
  },
  en: {
    titulo: 'A Pareto chart from your data',
    texto: 'Load a CSV file with causes and amounts, and see which ones weigh most. The file is read in your browser and never leaves your computer.',
    suelta: 'Drag your CSV here', soltar: 'Drop it', elegir: 'Choose a file', plantilla: 'Download the sample',
    ejemplo: 'Sample with one month of downtime from a made-up plant.', filas: (n: string) => `${n} rows`, volver: 'Back to the sample',
    causa: 'Causes column', cantidad: 'Amounts column', contar: 'Count rows', sinDato: 'No data',
    fallo: {
      excel: 'That is a spreadsheet file. Open it, save it as CSV and load it again.',
      grande: 'The file is larger than 25 MB. Try with part of the data.',
      vacio: 'I found no rows with data. The first line must have the column names.',
      lectura: 'I could not read that file. Check that it is a CSV.',
    } as Record<Fallo, string>,
    junta: (n: number) => `Other ${n}`,
    una: (a: string, pct: string) => `${a} is ${pct} of the total`,
    dos: (a: string, b: string, pct: string) => `${a} and ${b} add up to ${pct} of the total`,
    varias: (n: number, de: number, pct: string) => `${n} of the ${de} causes add up to ${pct} of the total`,
    pocas: 'At least two causes with amounts above zero are needed. Try another column.',
    pasos: (n: number, pct: string) => ['1. Add up the amount of each cause', '2. Sort them from largest to smallest', '3. Accumulate: each step adds the previous ones', n === 1 ? `4. The first cause is ${pct}` : `4. The first ${n} add up to ${pct}`],
    del: 'of the total', tabla: 'Amount by cause',
    orden: 'In file order',
    sube: (m: string) => `Each row goes up ${m} on average from the previous one.`,
    baja: (m: string) => `Each row goes down ${m} on average from the previous one.`,
    igual: 'The data shows no clear trend: the line may be due to chance.',
    ordenTexto: 'Useful when the rows are sorted by date.',
    resumen: 'Summary', registros: 'Records', total: 'Total', promedio: 'Average', mediana: 'Median', minimo: 'Minimum', maximo: 'Maximum',
    ajuste: 'Fit (R²)',
    cierre: 'Is your data spread over several files?', cierreTexto: 'I bring it together in a dashboard that updates itself. Tell me what you have and I tell you where I would start.', cierreBoton: 'Tell me about your case',
  },
};

const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  const m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};

const DataLab: Vista = ({ lang }) => {
  const t = T[lang];
  const raiz = useRef<HTMLDivElement>(null);
  useRevelar(raiz);
  const [propia, setPropia] = useState<Tabla | null>(null);
  const [elegidas, setElegidas] = useState<{ causa: string; cantidad: string } | null>(null);
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const [encima, setEncima] = useState(false);

  const tabla = propia ?? MUESTRA[lang];
  const { causa, cantidad } = elegidas ?? adivinar(tabla);

  const cargar = async (archivo?: File) => {
    if (!archivo) return;
    const r = await leerArchivo(archivo);
    if (typeof r === 'string') { setFallo(r); return; }
    setFallo(null);
    setElegidas(null);
    setPropia(r);
  };

  const a = useMemo(() => {
    const { registros, causas } = agrupar(tabla, causa, cantidad, t.sinDato);
    const filas = armarPareto(causas, t.junta);
    const valores = registros.map((r) => r.valor);
    const recta = cantidad ? ajustar(valores) : null;
    // con miles de filas el dibujo lleva una de cada tantas; las cuentas usan todas
    const salto = Math.ceil(registros.length / 400);
    const puntos = registros
      .map((r, i) => ({ ...r, ajuste: recta ? recta.corte + recta.pendiente * (i + 1) : undefined }))
      .filter((_, i) => i % salto === 0);
    let minimo = Infinity;
    let maximo = -Infinity;
    valores.forEach((v) => { minimo = Math.min(minimo, v); maximo = Math.max(maximo, v); });
    const total = valores.reduce((s, v) => s + v, 0);
    return { filas, cuantas: causas.filter((c) => c.valor > 0).length, recta, puntos, n: valores.length, total, promedio: total / valores.length, mediana: mediana(valores), minimo, maximo };
  }, [tabla, causa, cantidad, t]);

  const num = (v: number, d = 2) => cifraCorta(v, d, lang);
  const pct = (v: number) => (lang === 'es' ? `${Math.round(v)}\u00a0%` : `${Math.round(v)}%`);
  const vitales = a.filas.filter((f) => f.vital);
  const suma = pct(vitales[vitales.length - 1]?.acumulado ?? 0);
  // "minutos" cabe en la etiqueta; un nombre de columna largo estorba
  const unidad = cantidad && cantidad.length <= 12 ? cantidad.toLowerCase() : '';
  const hay = a.filas.length > 1;
  const titular = vitales.length === 1 ? t.una(vitales[0].largo, suma)
    : vitales.length === 2 ? t.dos(vitales[0].largo, vitales[1].largo, suma)
      : t.varias(vitales.length, a.cuantas, suma);

  const bajarEjemplo = () => {
    // con la marca inicial, Excel abre bien los acentos
    const url = URL.createObjectURL(new Blob(['\uFEFF', EJEMPLO[lang]], { type: 'text/csv;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = lang === 'es' ? 'ejemplo_paros.csv' : 'downtime_sample.csv';
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const soltar = {
    onDragOver: (ev: DragEvent) => { ev.preventDefault(); setEncima(true); },
    onDragLeave: (ev: DragEvent) => { if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setEncima(false); },
    onDrop: (ev: DragEvent) => { ev.preventDefault(); setEncima(false); void cargar(ev.dataTransfer.files[0]); },
  };
  const lista = 'mt-1 w-full rounded-xl border border-white/20 bg-slate-900 px-3.5 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/25';

  return (
    <div ref={raiz} {...soltar}>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <header className="grid items-end gap-x-14 gap-y-8 pb-10 pt-10 lg:grid-cols-[1fr_26rem] lg:pt-14">
          <div>
            <h1 className="font-display text-[clamp(2.8rem,6vw,4.6rem)] leading-[0.95] tracking-[-0.015em] text-balance">{t.titulo}</h1>
            <p className="mt-4 max-w-2xl text-lg text-gray-400">{t.texto}</p>
          </div>
          <div className={`rounded-3xl border-2 border-dashed p-6 transition-colors ${encima ? 'border-brand bg-brand/10' : 'border-white/25'}`}>
            <p className="font-semibold">{encima ? t.soltar : t.suelta}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-gray-900 transition-[translate] hover:-translate-y-0.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                <FileUp size={18} />
                {t.elegir}
                <input type="file" accept=".csv,.tsv,.txt,text/csv" className="sr-only" onChange={(ev) => { void cargar(ev.target.files?.[0]); ev.target.value = ''; }} />
              </label>
              <button type="button" onClick={bajarEjemplo} className="inline-flex min-h-8 items-center gap-2 text-sm font-semibold underline-offset-4 hover:text-brand hover:underline"><Download size={17} />{t.plantilla}</button>
            </div>
            {fallo && <p role="alert" className="mt-4 text-[15px] font-medium text-red-300">{t.fallo[fallo]}</p>}
          </div>
        </header>

        <section aria-live="polite" className="border-t border-white/15 pt-8">
          <div className="grid items-end gap-x-14 gap-y-5 lg:grid-cols-[1fr_26rem]">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-gray-400">
                {propia ? <span className="break-all"><strong className="font-semibold text-white">{propia.nombre}</strong>, {t.filas(num(propia.filas.length))}</span> : t.ejemplo}
                {propia && (
                  <button type="button" onClick={() => { setPropia(null); setElegidas(null); setFallo(null); }} className="inline-flex items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline">
                    <RotateCcw size={15} />{t.volver}
                  </button>
                )}
              </p>
              <h2 className="mt-2 text-balance text-[clamp(1.9rem,3.6vw,3rem)]!">{hay ? titular : t.pocas}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="min-w-0 text-sm text-gray-400">
                {t.causa}
                <select value={causa} onChange={(ev) => setElegidas({ causa: ev.target.value, cantidad: ev.target.value === cantidad ? '' : cantidad })} className={`${lista} text-white`}>
                  {tabla.columnas.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="min-w-0 text-sm text-gray-400">
                {t.cantidad}
                <select value={cantidad} onChange={(ev) => setElegidas({ causa, cantidad: ev.target.value })} className={`${lista} text-white`}>
                  <option value="">{t.contar}</option>
                  {tabla.numericas.filter((c) => c !== causa).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
            </div>
          </div>

          {hay && (
            <div className="mt-8 grid items-center gap-8 lg:grid-cols-2 lg:gap-10 lg:has-[>div:first-child:empty]:grid-cols-1">
              <div className="min-w-0 empty:hidden">
                <ParetoEscena
                  key={`${tabla.nombre}|${tabla.filas.length}|${causa}|${cantidad}|${lang}`}
                  lang={lang}
                  datos={{ filas: a.filas, pasos: t.pasos(vitales.length, suma) }}
                />
              </div>
              <div className="min-w-0"><GraficoPareto lang={lang} filas={a.filas} unidad={unidad} de={t.del} tabla={t.tabla} /></div>
            </div>
          )}
        </section>

        {a.n > 0 && cantidad && (
          <section data-revela className="mt-16 grid gap-x-14 gap-y-10 border-t border-white/15 pt-10 lg:grid-cols-[1.45fr_1fr]">
            <div className="min-w-0">
              <h2 className="text-[clamp(1.7rem,2.6vw,2.2rem)]!">{t.orden}</h2>
              <p className="mb-5 mt-1.5 max-w-2xl text-gray-400">
                {a.recta && `${a.recta.clara ? (a.recta.pendiente > 0 ? t.sube : t.baja)(`${num(Math.abs(a.recta.pendiente))} ${unidad}`.trim()) : t.igual} `}
                {t.ordenTexto}
              </p>
              <GraficoSerie lang={lang} puntos={a.puntos} unidad={unidad} clara={!!a.recta?.clara} />
            </div>
            <div>
              <h2 className="text-[clamp(1.7rem,2.6vw,2.2rem)]!">{t.resumen}</h2>
              <dl className="mt-3">
                {([[t.registros, num(a.n)], [t.total, num(a.total)], [t.promedio, num(a.promedio)], [t.mediana, num(a.mediana)], [t.minimo, num(a.minimo)], [t.maximo, num(a.maximo)], ...(a.recta ? [[t.ajuste, num(a.recta.r2)]] : [])] as [string, string][]).map(([que, cuanto]) => (
                  <div key={que} className="flex items-baseline justify-between gap-4 border-b border-white/10 py-2.5">
                    <dt className="text-gray-400">{que}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{cuanto}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}
      </div>

      <Cierre lang={lang} titulo={t.cierre} texto={t.cierreTexto} mensaje={MENSAJES.consultoras[lang]} boton={t.cierreBoton} />
    </div>
  );
};
export default DataLab;
