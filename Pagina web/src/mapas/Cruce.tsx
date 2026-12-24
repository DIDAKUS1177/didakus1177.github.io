// Dos indicadores a la vez: cada municipio es un punto, y la línea dice cómo van juntos.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cifra } from '../cifra';
import type { Idioma } from '../rutas';
import { enFrase, PAISES, TEMAS, type Indicador, type Tema } from './catalogo';
import type { PaisId, Ultimos } from './datos';
import { acento, crearEscala } from './escala';
import { corta, dar } from './formato';
import { sinRepetir, type Territorio } from './geografia';

const GRUPOS = 14;

/** Puestos de menor a mayor; los empatados comparten el promedio. */
function puestos(v: number[]) {
  const orden = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
  const salida = new Array<number>(v.length);
  for (let i = 0; i < orden.length;) {
    let j = i;
    while (j + 1 < orden.length && v[orden[j + 1]] === v[orden[i]]) j++;
    for (let k = i; k <= j; k++) salida[orden[k]] = (i + j) / 2;
    i = j + 1;
  }
  return salida;
}
/** Correlación de Spearman: 1 si suben siempre juntos, -1 si uno baja siempre que el otro sube. */
function spearman(x: number[], y: number[]) {
  const a = puestos(x);
  const b = puestos(y);
  const m = (x.length - 1) / 2;
  let ab = 0, aa = 0, bb = 0;
  a.forEach((p, i) => { ab += (p - m) * (b[i] - m); aa += (p - m) ** 2; bb += (b[i] - m) ** 2; });
  return ab / Math.sqrt(aa * bb);
}
/** Va por potencias de diez lo que tiene muchos valores pequeños y unos pocos enormes. */
const porDieces = (i: Indicador) => !!(i.cuenta || i.forma);
/** Con muchos ceros, esa escala bajaría a céntimos: el dinero empieza en uno y los porcentajes, en una décima. */
const piso = (i: Indicador) => (i.unidad === 'pct' ? 0.1 : ['cop', 'mxn', 'eur', 'ars', 'usd'].includes(i.unidad) ? 1 : 0);
const mitad = (v: number[]) => { const o = [...v].sort((a, b) => a - b); return o[Math.floor(o.length / 2)]; };

function Eje({ lang, pais, titulo, valor, otro, alCambiar }: { lang: Idioma; pais: PaisId; titulo: string; valor: Indicador; otro: string; alCambiar: (id: string) => void }) {
  const lista = PAISES[pais].indicadores;
  const temas = (Object.keys(TEMAS) as Tema[]).filter((t) => lista.some((x) => x.tema === t));
  return (
    <label className="glass relative flex min-w-0 items-center rounded-xl transition-colors hover:border-white/30">
      <span className="pointer-events-none absolute left-4 top-2 text-xs text-gray-400">{titulo}</span>
      <select value={valor.id} onChange={(e) => alCambiar(e.target.value)} className="w-full min-w-0 cursor-pointer appearance-none truncate rounded-xl bg-transparent pb-2 pl-4 pr-10 pt-[1.45rem] text-base font-medium leading-tight text-white [&_optgroup]:bg-[#0a0e1c] [&_option]:bg-[#0a0e1c]">
        {temas.map((t) => (
          <optgroup key={t} label={TEMAS[t][lang]}>
            {lista.filter((x) => x.tema === t).map((x) => <option key={x.id} value={x.id} disabled={x.id === otro}>{x.nombre[lang]}</option>)}
          </optgroup>
        ))}
      </select>
      <ChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-3.5 text-gray-400" />
    </label>
  );
}

export function Cruce({ lang, pais, territorio, ultimos, region, elegido, alIr }: {
  lang: Idioma;
  pais: PaisId;
  territorio: Territorio;
  ultimos: Ultimos;
  region: number | null;
  elegido: number | null;
  /** Lleva el mapa a un municipio. */
  alIr: (region: number, municipio: number) => void;
}) {
  const es = lang === 'es';
  const p = PAISES[pais];
  const lista = p.indicadores;
  const [uno, varios] = p.unidad[lang];
  // mientras no se escojan otros, los que mejor se cuentan en cada país
  const [propios, setEjes] = useState<{ x: string; y: string } | null>(null);
  const hay = (id: string) => lista.some((i) => i.id === id && ultimos[id]);
  // y otra vez esos si el país al que se pasó no tiene los escogidos
  const ejes = propios && hay(propios.x) && hay(propios.y) ? propios : { x: p.cruce[0], y: p.cruce[1] };
  const de = (id: string, otro: string) => lista.find((i) => i.id === id && ultimos[i.id]) ?? lista.find((i) => i.id !== otro && ultimos[i.id])!;
  const ix = de(ejes.x, ejes.y);
  const iy = de(ejes.y, ix.id);
  const [visto, setVisto] = useState<number | null>(null);
  const [fijo, setFijo] = useState<number | null>(null);
  const marco = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [talla, setTalla] = useState({ w: 0, h: 0 });
  // el lienzo no espera a la letra: cuando llega, se vuelve a dibujar
  const [, setLetra] = useState(false);
  useEffect(() => { void document.fonts?.load('500 13px Outfit').then(() => setLetra(true)); }, []);

  useEffect(() => { setVisto(null); setFijo(null); }, [pais, ix.id, iy.id]);
  useEffect(() => {
    const regla = new ResizeObserver(([e]) => setTalla({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    regla.observe(marco.current!);
    return () => regla.disconnect();
  }, []);

  const { puntos, ejeX, ejeY, rho, tipica } = useMemo(() => {
    const vx = ultimos[ix.id].v;
    const vy = ultimos[iy.id].v;
    const gente = ultimos.poblacion?.v;
    const lista: { i: number; x: number; y: number; g: number }[] = [];
    vx.forEach((x, i) => { const y = vy[i]; if (x !== null && y !== null) lista.push({ i, x, y, g: gente?.[i] ?? 0 }); });
    lista.sort((a, b) => b.g - a.g); // los grandes debajo, para que no tapen a los chicos
    const escala = (ind: Indicador, v: number[]) => crearEscala(v, porDieces(ind) ? 'log' : 'lineal', ind.unidad === 'pct' ? 100 : undefined, porDieces(ind) ? 0.002 : 0, piso(ind));
    const orden = [...lista].sort((a, b) => a.x - b.x);
    const tipica = Array.from({ length: GRUPOS }, (_, k) => orden.slice(Math.floor((k * orden.length) / GRUPOS), Math.floor(((k + 1) * orden.length) / GRUPOS)))
      .filter((g) => g.length > 3).map((g) => ({ x: mitad(g.map((q) => q.x)), y: mitad(g.map((q) => q.y)) }));
    return { puntos: lista, ejeX: escala(ix, lista.map((q) => q.x)), ejeY: escala(iy, lista.map((q) => q.y)), rho: spearman(lista.map((q) => q.x), lista.map((q) => q.y)), tipica };
  }, [ultimos, ix, iy]);

  // el que se tocó se queda, para poder llegar con el ratón hasta su enlace
  const mostrado = fijo ?? visto;
  const color = acento(TEMAS[iy.tema].tono);
  const M = { izq: 58, der: 18, arr: 16, aba: 30 };
  const W = talla.w - M.izq - M.der;
  const H = talla.h - M.arr - M.aba;
  const px = (x: number) => M.izq + ejeX.t(x) * W;
  const py = (y: number) => M.arr + (1 - ejeY.t(y)) * H;
  const mayor = Math.max(1, puntos[0]?.g ?? 1);
  const radio = (g: number) => 1.7 + 13 * Math.sqrt(g / mayor);
  const nombreDe = (i: number) => territorio.municipios.nombre[i];
  const unicos = useMemo(() => sinRepetir(territorio), [territorio]);
  const regionDe = (i: number) => territorio.regiones.findIndex((r) => i >= r.desde && i < r.hasta);

  useEffect(() => {
    const c = lienzo.current;
    const g = c?.getContext('2d');
    if (!c || !g || W < 50) return;
    const d = Math.min(2, devicePixelRatio || 1);
    c.width = talla.w * d;
    c.height = talla.h * d;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, talla.w, talla.h);
    g.font = '12px Outfit, sans-serif';
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(255,255,255,0.09)';
    g.fillStyle = '#99a1af';
    g.textBaseline = 'middle';
    g.textAlign = 'right';
    ejeY.marcas.forEach((v) => { const y = Math.round(py(v)) + 0.5; g.beginPath(); g.moveTo(M.izq, y); g.lineTo(talla.w - M.der, y); g.stroke(); g.fillText(corta(v, iy.unidad, lang), M.izq - 9, y); });
    g.textBaseline = 'alphabetic';
    let libre = -Infinity;
    ejeX.marcas.forEach((v) => {
      const x = Math.round(px(v)) + 0.5;
      const texto = corta(v, ix.unidad, lang);
      const ancho = g.measureText(texto).width;
      const cx = Math.min(talla.w - ancho / 2 - 9, x);
      g.beginPath(); g.moveTo(x, M.arr); g.lineTo(x, talla.h - M.aba); g.stroke();
      if (cx - ancho / 2 < libre + 8) return;
      libre = cx + ancho / 2;
      g.textAlign = 'center';
      g.fillText(texto, cx, talla.h - 9);
    });
    const r = region === null ? null : territorio.regiones[region];
    const suyo = (i: number) => !r || (i >= r.desde && i < r.hasta);
    for (const vuelta of r ? [false, true] : [true]) {
      g.fillStyle = vuelta ? color : '#6b7590';
      g.globalAlpha = vuelta ? (r ? 0.85 : 0.5) : 0.22;
      for (const q of puntos) {
        if (suyo(q.i) !== vuelta) continue;
        g.beginPath();
        g.arc(px(q.x), py(q.y), radio(q.g), 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    if (tipica.length > 2) {
      g.lineJoin = 'round';
      const linea = () => { g.beginPath(); tipica.forEach((q, k) => (k ? g.lineTo(px(q.x), py(q.y)) : g.moveTo(px(q.x), py(q.y)))); g.stroke(); };
      g.strokeStyle = '#05070f'; g.lineWidth = 6; linea();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; linea();
    }
    // los nombres de los más poblados, si no se montan
    const puestosYa: [number, number, number][] = [];
    g.font = '500 13px Outfit, sans-serif';
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    puntos.filter((q) => suyo(q.i)).slice(0, talla.w < 560 ? 6 : 12).forEach((q) => {
      const nombre = unicos[q.i];
      const w = g.measureText(nombre).width;
      const derecha = px(q.x) + radio(q.g) + 5 + w < talla.w - 4;
      const x = derecha ? px(q.x) + radio(q.g) + 5 : px(q.x) - radio(q.g) - 5 - w;
      const y = py(q.y);
      if (puestosYa.some(([a, b, c2]) => Math.abs(b - y) < 17 && x < a + c2 + 6 && a < x + w + 6)) return;
      puestosYa.push([x, y, w]);
      g.strokeStyle = 'rgba(5,7,15,0.9)'; g.lineWidth = 3.5; g.strokeText(nombre, x, y);
      g.fillStyle = '#ffffff'; g.fillText(nombre, x, y);
    });
    for (const i of new Set([elegido, mostrado])) {
      const q = i === null ? undefined : puntos.find((x) => x.i === i);
      if (!q) continue;
      g.beginPath(); g.arc(px(q.x), py(q.y), radio(q.g) + 2.5, 0, 7);
      g.fillStyle = color; g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.stroke();
    }
  });

  const cercano = (ev: { clientX: number; clientY: number }) => {
    const r = lienzo.current!.getBoundingClientRect();
    const x = ev.clientX - r.left;
    const y = ev.clientY - r.top;
    let mejor: number | null = null;
    let menor = 22;
    for (const q of puntos) {
      const d = Math.max(0, Math.hypot(px(q.x) - x, py(q.y) - y) - radio(q.g));
      if (d < menor) { menor = d; mejor = q.i; }
    }
    return mejor;
  };
  const q = mostrado === null ? undefined : puntos.find((x) => x.i === mostrado);
  const fuerza = Math.abs(rho);
  const [a, b] = [ix.nombre[lang], iy.nombre[lang]];
  const frase = fuerza < 0.2
    ? (es ? 'Casi no tienen relación: saber uno no ayuda a adivinar el otro.' : 'They are hardly related: knowing one does not help guess the other.')
    : rho > 0
      ? (es ? `${fuerza > 0.6 ? 'Suben juntos' : 'Tienden a subir juntos'}: donde uno es alto, el otro suele serlo también.` : `They ${fuerza > 0.6 ? 'rise together' : 'tend to rise together'}: where one is high, the other usually is too.`)
      : (es ? `${fuerza > 0.6 ? 'Van en sentido contrario' : 'Tienden a ir en sentido contrario'}: donde uno es alto, el otro suele ser bajo.` : `They ${fuerza > 0.6 ? 'move in opposite directions' : 'tend to move in opposite directions'}: where one is high, the other is usually low.`);

  return (
    <section aria-labelledby="cruce" className="mx-auto grid max-w-6xl gap-x-10 px-5 pt-20 lg:grid-cols-[19rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <div>
        <h2 id="cruce" className="text-[clamp(2rem,4vw,3rem)]!">{es ? 'Cruza dos indicadores' : 'Cross two indicators'}</h2>
        <p className="mt-3 text-gray-300">{es ? `Cada punto es un ${uno}, y mientras más gente vive en él, más grande es. La línea blanca marca el valor típico.` : `Each dot is a ${uno}; the more people live there, the bigger it is. The white line marks the typical value.`}</p>
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
          <Eje lang={lang} pais={pais} titulo={es ? 'De abajo hacia arriba' : 'Bottom to top'} valor={iy} otro={ix.id} alCambiar={(y) => setEjes({ x: ix.id, y })} />
          <Eje lang={lang} pais={pais} titulo={es ? 'De izquierda a derecha' : 'Left to right'} valor={ix} otro={iy.id} alCambiar={(x) => setEjes({ x, y: iy.id })} />
        </div>
        <p className="mt-5 text-lg leading-snug text-white" aria-live="polite">{frase}</p>
      </div>
      <div ref={marco} className="relative mt-5 h-[clamp(21rem,58vw,31rem)] overflow-hidden rounded-2xl border border-white/10 bg-[#070b18] lg:row-span-2 lg:mt-0">
        <canvas
          ref={lienzo}
          role="img"
          aria-label={es ? `${b} según ${a.toLowerCase()} en ${cifra(puntos.length, 0, lang)} ${varios} de ${enFrase(p, lang)}. ${frase}` : `${b} against ${a.toLowerCase()} in ${cifra(puntos.length, 0, lang)} ${varios} of ${enFrase(p, lang)}. ${frase}`}
          className="absolute inset-0 h-full w-full"
          style={{ cursor: visto === null ? undefined : 'pointer' }}
          onPointerMove={(ev) => { if (ev.pointerType === 'mouse') setVisto(cercano(ev)); }}
          onPointerLeave={() => setVisto(null)}
          onClick={(ev) => setFijo(cercano(ev))}
        />
        {q && (
          <div
            className={`absolute z-10 w-max max-w-[17rem] rounded-xl border border-white/20 bg-[#0b1020]/97 px-3.5 py-2.5 text-sm shadow-xl ${fijo === q.i ? '' : 'pointer-events-none'}`}
            style={{
              left: Math.min(Math.max(px(q.x), 130), Math.max(130, talla.w - 130)),
              top: py(q.y),
              transform: `translate(-50%, ${py(q.y) > 150 ? `calc(-100% - ${radio(q.g) + 9}px)` : `${radio(q.g) + 9}px`})`,
            }}
          >
            <p className="font-medium text-white">{nombreDe(q.i)}<span className="font-normal text-gray-400">, {territorio.regiones[regionDe(q.i)].nombre}</span></p>
            <p className="mt-1 tabular-nums text-gray-300">{a}: {dar(q.x, ix.unidad, lang)}</p>
            <p className="tabular-nums text-gray-300">{b}: {dar(q.y, iy.unidad, lang)}</p>
            {fijo === q.i && (
              <button type="button" onClick={() => alIr(regionDe(q.i), q.i)} className="mt-1.5 font-medium text-brand underline underline-offset-4">{es ? 'Verlo en el mapa' : 'See it on the map'}</button>
            )}
          </div>
        )}
      </div>
      <p className="mt-3 text-sm leading-relaxed text-gray-400">
        {es ? `Correlación de Spearman: ${cifra(rho, 2, lang)}, con ${cifra(puntos.length, 0, lang)} ${varios}. Que dos cosas vayan juntas no dice que una cause la otra.`
          : `Spearman correlation: ${cifra(rho, 2, lang)}, across ${cifra(puntos.length, 0, lang)} ${varios}. Two things moving together does not mean one causes the other.`}
        {(porDieces(ix) || porDieces(iy)) && (es
          ? ` ${porDieces(ix) && porDieces(iy) ? 'Las dos escalas avanzan' : `La escala de ${porDieces(ix) ? 'abajo' : 'la izquierda'} avanza`} multiplicando: de 1 a 10 hay el mismo espacio que de 10 a 100.`
          : ` ${porDieces(ix) && porDieces(iy) ? 'Both scales grow' : `The ${porDieces(ix) ? 'bottom' : 'left'} scale grows`} by multiplying: 1 to 10 takes the same space as 10 to 100.`)}
        {puntos.some((q) => (porDieces(ix) && q.x < ejeX.lo) || (porDieces(iy) && q.y < ejeY.lo)) && (es ? ' Los que están en cero o no llegan al primer número van en el borde.' : ' Those at zero or below the first number sit on the edge.')}
      </p>
    </section>
  );
}
