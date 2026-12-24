// Nota: el balance de carga de un alto horno. Usa el mismo modelo que el juego.
import { useMemo, useRef, useState } from 'react';
import { cifra } from '../../cifra';
import { calcular, VACIA, type Especie, type MaterialId, type Receta } from '../../juegos/horno/balance';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano, { trazo } from '../Plano';

type Dos = { es: string; en: string };
const CLARO = '#b4bdd0';

// --- Figura 1: cada punto es un kilo ----------------------------------------------------------------
/** kg de hierro, oxígeno pegado al hierro, carbono y piedra de cada montón (Harvey, 2020, tabla 2). */
type Monton = { n: Dos; de: [number, number, number, number]; suelto?: boolean };
const ENTRA: Monton[] = [
  { n: { es: 'Sínter', en: 'Sinter' }, de: [645, 268, 0, 207] },
  { n: { es: 'Pellets', en: 'Pellets' }, de: [231, 99, 0, 22] },
  { n: { es: 'Mineral', en: 'Lump ore' }, de: [76, 32, 0, 17] },
  { n: { es: 'Coque', en: 'Coke' }, de: [1, 0, 313, 41] },
  { n: { es: 'Carbón', en: 'Coal' }, de: [1, 0, 138, 13] },
  { n: { es: 'Fundentes', en: 'Fluxes' }, de: [0, 0, 0, 24] },
];
const SALE: Monton[] = [
  { n: { es: 'Arrabio', en: 'Hot metal' }, de: [942, 0, 47, 11] },
  { n: { es: 'Escoria', en: 'Slag' }, de: [1, 0, 0, 307] },
  { n: { es: 'Polvo', en: 'Dust' }, de: [11, 8, 14, 6] },
  { n: { es: 'Gas', en: 'Gas' }, de: [0, 391, 390, 0], suelto: true },
];
const CLASES = [COLOR.naranja, COLOR.azul, CLARO, COLOR.verde];
const kilos = (m: Monton) => m.de.reduce((a, b) => a + b, 0);
const columnas = (n: number) => Math.ceil(Math.sqrt(n * 1.03));

type Punto = { clase: number; a: [number, number]; b: [number, number]; z: number; r: number };
const PUNTOS: Punto[] = (() => {
  const azar = azarDe(7);
  const baraja = <T,>(v: T[]) => { for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };
  const lugares = (ms: Monton[]) => {
    const por: [number, number][][] = [[], [], [], []];
    ms.forEach((m, k) => baraja(m.de.flatMap((n, c) => Array<number>(n).fill(c))).forEach((c, i) => por[c].push([k, i])));
    return por;
  };
  const [de, a] = [lugares(ENTRA), lugares(SALE)];
  return de.flatMap((lista, clase) => { baraja(a[clase]); return lista.map((x, i) => ({ clase, a: x, b: a[clase][i], z: azar(), r: azar() })); });
})();

function Kilos({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [sale, setSale] = useState(false);
  const solo = useRef(true);
  const u = useRef({ p: 0, desde: 0 });
  const elegir = (v: boolean) => { solo.current = false; setSale(v); };
  return (
    <Figura
      id="kilos"
      titulo={es ? 'Cada punto es un kilo' : 'Every dot is one kilo'}
      pie={es ? 'Lo que entra y lo que sale por cada tonelada de arrabio en un horno europeo representativo, según la tabla 2 de Harvey[@harvey]. El reparto del polvo y del gas está redondeado para que cierre.' : 'What goes in and what comes out per tonne of hot metal in a representative European furnace, from table 2 in Harvey[@harvey]. The split of dust and gas is rounded so that it closes.'}
      datos={<>
        <Dato valor="2128 kg" nombre={es ? 'de sólidos entran' : 'of solids go in'} />
        <Dato valor="1000 kg" nombre={es ? 'de arrabio salen' : 'of hot metal come out'} />
      </>}
      controles={<Opciones nombre={es ? 'Ver' : 'Show'} valor={sale ? 1 : 0} alElegir={(v) => elegir(v === 1)} de={[{ v: 0, x: es ? 'Lo que entra' : 'What goes in' }, { v: 1, x: es ? 'Lo que sale' : 'What comes out' }]} />}
    >
      <Lienzo
        alto={330} altoCel={400}
        aria={(sale ? SALE : ENTRA).map((m) => `${m.n[lang]}: ${kilos(m)} kg`).join('. ')}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const m = u.current;
          m.p = quieto ? (sale ? 1 : 0) : Math.max(0, Math.min(1, m.p + (sale ? dt : -dt) / 2.6));
          if (solo.current && !quieto) { m.desde += dt; if (m.desde > (sale ? 8 : 4.5)) { m.desde = 0; setSale(!sale); } }
          // dónde va cada montón: en una fila, o en dos si la pantalla es angosta
          const poner = (ms: Monton[], filas: number[][]) => {
            const s0 = Math.min(cel ? 4.5 : 6, ...filas.map((f) => (w - (cel ? 8 : 40)) / (f.reduce((a, k) => a + columnas(kilos(ms[k])) * (ms[k].suelto ? 1.25 : 1), 0) + (f.length - 1) * (cel ? 5 : 8))));
            const sitios: { x: number; y: number; c: number; s: number }[] = [];
            filas.forEach((f, i) => {
              const anchos = f.map((k) => columnas(kilos(ms[k])) * s0 * (ms[k].suelto ? 1.25 : 1));
              const hueco = f.length > 1 ? Math.min(cel ? 40 : 74, (w - (cel ? 8 : 40) - anchos.reduce((a, b) => a + b, 0)) / (f.length - 1)) : 0;
              let x = (w - anchos.reduce((a, b) => a + b, 0) - hueco * (f.length - 1)) / 2;
              const base = filas.length === 1 ? h - 52 : i ? h - 46 : h * 0.47;
              f.forEach((k, j) => { sitios[k] = { x, y: base, c: columnas(kilos(ms[k])), s: s0 * (ms[k].suelto ? 1.25 : 1) }; x += anchos[j] + hueco; });
            });
            return sitios;
          };
          const A = poner(ENTRA, cel ? [[0, 1, 2], [3, 4, 5]] : [[0, 1, 2, 3, 4, 5]]);
          const B = poner(SALE, cel ? [[0, 1, 2], [3]] : [[0, 1, 2, 3]]);
          const d = Math.max(2.6, A[0].s * 0.66);
          let color = -1;
          for (const q of PUNTOS) {
            const v = Math.max(0, Math.min(1, (m.p * 1.5 - q.z * 0.5)));
            const e = v * v * (3 - 2 * v);
            const [pa, pb] = [A[q.a[0]], B[q.b[0]]];
            const ax = pa.x + (q.a[1] % pa.c) * pa.s, ay = pa.y - Math.floor(q.a[1] / pa.c) * pa.s - pa.s;
            let bx = pb.x + (q.b[1] % pb.c) * pb.s, by = pb.y - Math.floor(q.b[1] / pb.c) * pb.s - pb.s;
            if (SALE[q.b[0]].suelto && !quieto) { bx += Math.sin(t * 0.9 + q.r * 40) * 2.4; by += Math.cos(t * 0.8 + q.z * 40) * 3.2; }
            const [cx, cy] = [w / 2 + (q.r - 0.5) * w * 0.16, h * (0.02 + 0.2 * q.z)];
            const x = (1 - e) * (1 - e) * ax + 2 * (1 - e) * e * cx + e * e * bx;
            const y = (1 - e) * (1 - e) * ay + 2 * (1 - e) * e * cy + e * e * by;
            if (color !== q.clase) { color = q.clase; g.fillStyle = CLASES[color]; }
            g.beginPath(); g.arc(x + d / 2, y + d / 2, d / 2, 0, 7); g.fill();
          }
          const nombres = (ms: Monton[], donde: typeof A, alfa: number) => {
            if (alfa <= 0) return;
            g.globalAlpha = alfa; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
            ms.forEach((x, k) => {
              const cx = Math.max(34, Math.min(w - 34, donde[k].x + (donde[k].c * donde[k].s) / 2));
              g.fillStyle = '#fff'; g.font = letra(cel ? 13 : 14.5, 600); g.fillText(x.n[lang], cx, donde[k].y + 19);
              g.fillStyle = 'rgba(190,198,214,.95)'; g.font = letra(cel ? 12.5 : 13.5); g.fillText(`${kilos(x)} kg`, cx, donde[k].y + 36);
            });
            g.globalAlpha = 1;
          };
          nombres(ENTRA, A, 1 - m.p * 4);
          nombres(SALE, B, m.p * 4 - 3);
        }}
      />
      <Leyenda de={(es ? ['Hierro', 'Oxígeno pegado al hierro', 'Carbono', 'Piedra y cal'] : ['Iron', 'Oxygen bound to the iron', 'Carbon', 'Stone and lime']).map((x, i) => ({ x, color: CLASES[i], forma: 'punto' as const }))} />
    </Figura>
  );
}

// --- Figura 2: a dónde va cada elemento -----------------------------------------------------------------
const CARGA: Receta = { ...VACIA, sinter: 700, mineral: 450, pellets: 400, coque: 480, caliza: 60 };
const MATERIALES: { id: MaterialId; n: Dos }[] = [
  { id: 'sinter', n: { es: 'Sínter', en: 'Sinter' } }, { id: 'mineral', n: { es: 'Mineral', en: 'Lump ore' } }, { id: 'pellets', n: { es: 'Pellets', en: 'Pellets' } },
  { id: 'coque', n: { es: 'Coque', en: 'Coke' } }, { id: 'caliza', n: { es: 'Caliza', en: 'Limestone' } },
];
const SALIDAS: { n: Dos; color: string }[] = [{ n: { es: 'Arrabio', en: 'Hot metal' }, color: COLOR.naranja }, { n: { es: 'Escoria', en: 'Slag' }, color: COLOR.verde }, { n: { es: 'Gas', en: 'Gas' }, color: CLARO }];
const COSAS: { id: Especie; n: Dos; dice: Dos }[] = [
  { id: 'Fe', n: { es: 'Hierro', en: 'Iron' }, dice: { es: 'Casi todo termina en el arrabio. Lo que queda en la escoria es menos de 1 %.', en: 'Almost all of it ends up in the hot metal. Less than 1% stays in the slag.' } },
  { id: 'SiO2', n: { es: 'Sílice', en: 'Silica' }, dice: { es: 'Una décima parte pierde su oxígeno y se disuelve en el arrabio como silicio. Cuánta, lo decide el calor.', en: 'About a tenth loses its oxygen and dissolves in the hot metal as silicon. How much is decided by heat.' } },
  { id: 'CaO', n: { es: 'Cal', en: 'Lime' }, dice: { es: 'Va entera a la escoria. Dos tercios ya venían dentro del sínter.', en: 'All of it goes to the slag. Two thirds were already inside the sinter.' } },
  { id: 'Al2O3', n: { es: 'Alúmina', en: 'Alumina' }, dice: { es: 'Va entera a la escoria. El coque es el que más pone.', en: 'All of it goes to the slag. Coke brings the most.' } },
  { id: 'MgO', n: { es: 'Magnesia', en: 'Magnesia' }, dice: { es: 'Va entera a la escoria y la hace más fluida.', en: 'All of it goes to the slag, and it makes it more fluid.' } },
  { id: 'Mn', n: { es: 'Manganeso', en: 'Manganese' }, dice: { es: 'Se reparte: con más calor, más manganeso en el arrabio.', en: 'It splits: with more heat, more manganese in the hot metal.' } },
  { id: 'P', n: { es: 'Fósforo', en: 'Phosphorus' }, dice: { es: 'Casi todo lo que entra sale en el arrabio. Aquí no hay forma de separarlo.', en: 'Almost everything that goes in comes out in the hot metal. There is no way to separate it here.' } },
  { id: 'S', n: { es: 'Azufre', en: 'Sulfur' }, dice: { es: 'Casi todo llega con el coque y casi todo se va en la escoria, si la escoria tiene bastante cal.', en: 'Almost all of it arrives with the coke and leaves with the slag, if the slag has enough lime.' } },
  { id: 'C', n: { es: 'Carbono', en: 'Carbon' }, dice: { es: 'Nueve décimas partes se van en el gas después de dar calor y quitarle el oxígeno al mineral.', en: 'Nine tenths leave with the gas after giving heat and taking the oxygen from the ore.' } },
];
const HILOS = (() => { const a = azarDe(23); return Array.from({ length: 620 }, () => ({ q: a(), v: 0.06 + 0.88 * a(), f: a(), s: 0.75 + a() * 0.5 })); })();

function Flujo({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [id, setId] = useState<Especie>('S');
  const r = useMemo(() => calcular(CARGA)!, []);
  const parte = (e: Especie) => {
    if (e === 'CaO' || e === 'Al2O3' || e === 'MgO') return [0, 1, 0];
    const x = r.reparto[e === 'SiO2' ? 'Si' : (e as 'Fe' | 'Mn' | 'P' | 'S' | 'C')];
    return [x.arrabio, x.escoria, x.gas];
  };
  const [partes, total] = [parte(id), r.entra[id]];
  const kg = (v: number) => `${cifra(v, v < 10 ? (v < 1 ? 2 : 1) : 0, lang)} kg`;
  const pct = (v: number) => `${cifra(v * 100, v < 0.1 || (v > 0.99 && v < 1) ? 1 : 0)}${es ? '\u00a0' : ''}%`;
  const suave = useRef<{ de: number[]; a: number[] } | null>(null);
  const cosa = COSAS.find((c) => c.id === id)!;
  return (
    <Figura
      id="flujo"
      titulo={es ? 'De dónde viene cada elemento y a dónde se va' : 'Where each element comes from and where it goes'}
      pie={es ? 'La carga del ejemplo con 60 kg de caliza. El ancho de cada corriente es su parte del total. Calculado con el modelo de esta página.' : 'The example burden with 60 kg of limestone. The width of each stream is its share of the total. Calculated with the model on this page.'}
      datos={<>
        <Dato valor={kg(total)} nombre={es ? `de ${cosa.n.es.toLowerCase()} entran` : `of ${cosa.n.en.toLowerCase()} go in`} />
        <Dato valor={pct(partes[0])} nombre={es ? 'sale en el arrabio' : 'leaves in the hot metal'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'Elige qué seguir' : 'Choose what to follow'} valor={id} alElegir={setId} de={COSAS.map((c) => ({ v: c.id, x: c.n[lang] }))} />
        <p className="self-center text-[15.5px] leading-relaxed text-gray-200" aria-live="polite">{cosa.dice[lang]}</p>
      </>}
    >
      <Lienzo
        alto={340} altoCel={330}
        aria={`${cosa.n[lang]}: ${MATERIALES.map((m) => `${m.n[lang]} ${kg(r.aporta[m.id]?.[id] ?? 0)}`).join(', ')} → ${SALIDAS.map((x, i) => `${x.n[lang]} ${pct(partes[i])}`).join(', ')}`}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const meta = { de: MATERIALES.map((m) => (r.aporta[m.id]?.[id] ?? 0) / total), a: partes };
          if (!suave.current || quieto) suave.current = { de: [...meta.de], a: [...meta.a] };
          const k = 1 - Math.exp(-dt * 6);
          suave.current.de = suave.current.de.map((v, i) => v + (meta.de[i] - v) * k);
          suave.current.a = suave.current.a.map((v, i) => v + (meta.a[i] - v) * k);
          const { de, a } = suave.current;
          const [x0, x1, alto, y0] = [cel ? 92 : w * 0.21, w - (cel ? 84 : w * 0.2), h - 34, 17];
          // reparte el alto: cada nodo ocupa lo suyo, y nunca menos de lo que pide su letrero
          const repartir = (v: number[], minimo: number) => {
            const vive = v.map((q) => Math.min(1, q / 0.004));
            const aire = 13;
            const libre = alto - vive.reduce((s, q) => s + q, 0) * aire;
            let escala = libre;
            for (let n = 0; n < 12; n++) escala *= libre / Math.max(1, v.reduce((s, q, i) => s + Math.max(q * escala, minimo * vive[i]), 0));
            let y = y0 + aire / 2;
            const sitios = v.map((q, i) => { const caja = Math.max(q * escala, minimo * vive[i]); const s = { y: y + (caja - q * escala) / 2, alto: q * escala, medio: y + caja / 2, vive: vive[i] }; y += caja + aire * vive[i]; return s; });
            return { sitios, escala };
          };
          const [L, D] = [repartir(de, 32), repartir(a, 34)];
          const xm = (x0 + x1) / 2;
          const bez = (u: number, p: number, q: number) => { const v = 1 - u; return p * (v * v * v + 3 * v * v * u) + q * (3 * v * u * u + u * u * u); };
          const corre = L.sitios.map((s) => s.y);
          const baja = D.sitios.map((s) => s.y);
          const bandas: { a: number; b: number; c: number; d: number; j: number; peso: number }[] = [];
          de.forEach((m, i) => a.forEach((o, j) => {
            const peso = m * o;
            const [ha, hb] = [peso * L.escala, peso * D.escala];
            bandas.push({ a: corre[i], b: corre[i] + ha, c: baja[j], d: baja[j] + hb, j, peso });
            corre[i] += ha; baja[j] += hb;
          }));
          bandas.forEach((b) => {
            if (b.peso < 0.0004) return;
            g.beginPath();
            g.moveTo(x0, b.a); g.bezierCurveTo(xm, b.a, xm, b.c, x1, b.c);
            g.lineTo(x1, Math.max(b.d, b.c + 1)); g.bezierCurveTo(xm, Math.max(b.d, b.c + 1), xm, Math.max(b.b, b.a + 1), x0, Math.max(b.b, b.a + 1));
            g.closePath();
            g.globalAlpha = 0.2; g.fillStyle = SALIDAS[b.j].color; g.fill();
          });
          // la gente que viaja por las corrientes
          let s = 0;
          const corte = bandas.map((b) => (s += b.peso));
          HILOS.forEach((p) => {
            const j = corte.findIndex((c) => p.q * s <= c);
            const b = bandas[j < 0 ? bandas.length - 1 : j];
            const u = (p.f + t * 0.13 * p.s) % 1;
            const x = bez(u, x0, x1) * 0.5 + (x0 + (x1 - x0) * u) * 0.5;
            const y = bez(u, b.a, b.c) * (1 - p.v) + bez(u, b.b, b.d) * p.v;
            g.globalAlpha = 0.95 * Math.min(1, u * 12, (1 - u) * 12);
            g.fillStyle = SALIDAS[b.j].color;
            g.beginPath(); g.arc(x, y, cel ? 1.25 : 1.6, 0, 7); g.fill();
          });
          g.globalAlpha = 1;
          const nodo = (x: number, q: (typeof L.sitios)[number], color: string) => { g.globalAlpha = q.vive; g.fillStyle = color; g.beginPath(); g.roundRect(x - 3, q.y, 6, Math.max(2, q.alto), 3); g.fill(); };
          g.textBaseline = 'middle';
          MATERIALES.forEach((m, i) => {
            const q = L.sitios[i];
            if (q.vive < 0.05) return;
            nodo(x0, q, '#e8edf7');
            g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = letra(cel ? 13.5 : 15, 600); g.fillText(m.n[lang], x0 - 12, q.medio - 8);
            g.fillStyle = 'rgba(190,198,214,.95)'; g.font = letra(cel ? 12.5 : 13.5); g.fillText(kg(de[i] * total), x0 - 12, q.medio + 9);
          });
          SALIDAS.forEach((o, j) => {
            const q = D.sitios[j];
            if (q.vive < 0.05) return;
            nodo(x1, q, o.color);
            g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = letra(cel ? 13.5 : 15, 600); g.fillText(o.n[lang], x1 + 12, q.medio - 8);
            g.fillStyle = 'rgba(190,198,214,.95)'; g.font = letra(cel ? 12.5 : 13.5); g.fillText(kg(a[j] * total), x1 + 12, q.medio + 9);
          });
          g.globalAlpha = 1;
        }}
      />
    </Figura>
  );
}

// --- Una gráfica pequeña con su número al lado, para comparar varias ------------------------------------
function Mini({ nombre, valor, puntos, x, y, marcasX, marcasY, banda, corte, v, nombreX, escribeX, escribeY, alX }: {
  nombre: string; valor: string; puntos: [number, number][]; x: [number, number]; y: [number, number]; marcasX: number[]; marcasY: number[];
  /** Zona habitual, y desde qué x la línea deja de valer. */
  banda?: { de: number; a: number; dice: string; izq?: boolean }; corte?: number;
  v: number; nombreX: string; escribeX?: (n: number) => string; escribeY?: (n: number) => string; alX: (n: number) => void;
}) {
  const actual = puntos.reduce((m, p) => (Math.abs(p[0] - v) < Math.abs(m[0] - v) ? p : m));
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 px-2">
        <span className="text-[14.5px] text-gray-300">{nombre}</span>
        <span className="text-[1.15rem] font-semibold tabular-nums">{valor}</span>
      </div>
      <Plano x={x} y={y} alto={190} altoCel={158} marcasX={marcasX} marcasY={marcasY} nombreX={nombreX} escribeX={escribeX} escribeY={escribeY} margen={{ izq: 44, der: 16, arr: 12 }} alPunto={alX} aria={`${nombre}: ${valor}`}>
        {({ X, Y, izq, der, arr, aba }) => (
          <>
            {banda && <rect x={izq} width={der - izq} y={Y(Math.min(banda.a, y[1]))} height={Y(Math.max(banda.de, y[0])) - Y(Math.min(banda.a, y[1]))} fill="#fff" fillOpacity={0.075} />}
            {banda && <text x={banda.izq ? izq + 26 : der - 6} y={Y(Math.min(banda.a, y[1])) + 15} textAnchor={banda.izq ? 'start' : 'end'} className="fill-gray-300 text-[12px]">{banda.dice}</text>}
            <path d={trazo(puntos.filter((p) => corte === undefined || p[0] <= corte).map((p) => [X(p[0]), Y(p[1])]))} fill="none" stroke={COLOR.azul} strokeWidth={2.4} />
            {corte !== undefined && <path d={trazo(puntos.filter((p) => p[0] >= corte).map((p) => [X(p[0]), Y(p[1])]))} fill="none" stroke={COLOR.azul} strokeWidth={2.2} strokeDasharray="2 6" strokeLinecap="round" />}
            <line x1={X(actual[0])} x2={X(actual[0])} y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.35} strokeDasharray="3 4" />
            <circle cx={X(actual[0])} cy={Y(actual[1])} r={6} fill="#fff" stroke="#0a0e1b" strokeWidth={2} />
          </>
        )}
      </Plano>
    </div>
  );
}

/** Mueve el coque hasta que el arrabio salga a 1490 °C. */
function conCoque(receta: Receta) {
  const x = { ...receta };
  let r = calcular(x)!;
  for (let i = 0; i < 14; i++) { x.coque = Math.max(150, x.coque - (r.coque.sobra * r.arrabio.kg) / 1000); r = calcular(x)!; }
  return { x, r };
}

// --- Figura 3: qué cambia con la caliza --------------------------------------------------------------------
function Caliza({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [kg, setKg] = useState(0);
  const serie = useMemo(() => Array.from({ length: 31 }, (_, i) => { const { r } = conCoque({ ...CARGA, caliza: i * 5 }); return { kg: i * 5, r }; }), []);
  const { r } = serie[Math.round(kg / 5)];
  const de = (f: (x: typeof r) => number) => serie.map((s): [number, number] => [s.kg, f(s.r)]);
  const corte = serie.find((s) => s.r.escoria.b2 > 1.35)!.kg;
  const comun = { x: [0, 150] as [number, number], marcasX: [0, 50, 100, 150], v: kg, nombreX: es ? 'kg de caliza' : 'kg of limestone', alX: (v: number) => setKg(Math.round(v / 5) * 5) };
  return (
    <Figura
      id="caliza"
      titulo={es ? 'Lo que cambia al agregar caliza' : 'What changes when you add limestone'}
      pie={es ? 'La carga del ejemplo, con el coque ajustado para que el arrabio salga siempre a 1490 °C. Sin caliza da 0.88 y no 0.85 porque aquí el silicio también cambia. En gris, los valores habituales[@bref;@naito;@shen]. La recta de la viscosidad vale con la escoria del todo líquida[@chen]: donde va punteada ya no es de fiar.' : 'The example burden, with coke adjusted so that the hot metal always comes out at 1490 °C. With no limestone it gives 0.88 rather than 0.85 because silicon changes here too. In gray, the usual values[@bref;@naito;@shen]. The viscosity line holds while the slag is fully liquid[@chen]: where it is dotted it can no longer be trusted.'}
      datos={<Dato valor={cifra(r.escoria.b2, 2)} nombre={es ? 'basicidad (cal entre sílice)' : 'basicity (lime over silica)'} tono={r.escoria.b2 >= 1.1 && r.escoria.b2 <= 1.3 ? 'bien' : undefined} />}
      controles={<div className="sm:col-span-2"><Deslizador nombre={es ? 'Caliza en la carga' : 'Limestone in the burden'} valor={kg} min={0} max={150} paso={5} alMover={setKg} escrito={`${kg} kg`} /></div>}
    >
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Mini {...comun} nombre={es ? 'Azufre en el arrabio' : 'Sulfur in the hot metal'} valor={`${cifra(r.arrabio.pct.S, 3)}${es ? '\u00a0' : ''}%`} puntos={de((x) => x.arrabio.pct.S)} y={[0, 0.08]} marcasY={[0, 0.02, 0.04, 0.06, 0.08]} banda={{ de: 0.015, a: 0.04, dice: es ? 'habitual' : 'usual' }} />
        <Mini {...comun} nombre={es ? 'Viscosidad de la escoria' : 'Slag viscosity'} valor={`${cifra(r.escoria.viscosidad, 2)} Pa·s`} puntos={de((x) => x.escoria.viscosidad)} y={[0, 0.6]} marcasY={[0, 0.2, 0.4, 0.6]} banda={{ de: 0.2, a: 0.5, dice: es ? 'habitual' : 'usual' }} corte={corte} />
        <Mini {...comun} nombre={es ? 'Escoria por tonelada' : 'Slag per tonne'} valor={`${cifra(r.escoria.porTonelada)} kg`} puntos={de((x) => x.escoria.porTonelada)} y={[150, 350]} marcasY={[150, 200, 250, 300, 350]} banda={{ de: 199, a: 315, dice: es ? 'habitual' : 'usual', izq: true }} />
        <Mini {...comun} nombre={es ? 'Coque por tonelada' : 'Coke per tonne'} valor={`${cifra(r.coque.porTonelada)} kg`} puntos={de((x) => x.coque.porTonelada)} y={[440, 540]} marcasY={[440, 465, 490, 515, 540]} />
      </div>
    </Figura>
  );
}

// --- Figura 4: el fósforo -------------------------------------------------------------------------------------
function Fosforo({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [u, setU] = useState(30);
  const serie = useMemo(() => Array.from({ length: 21 }, (_, i) => {
    const f = i / 20;
    let x: Receta = { ...VACIA, oolitico: (f * 945) / 0.465, sinter: ((1 - f) * 945) / 0.57, coque: 480 + 190 * f, caliza: 440 * f };
    let r = calcular(x)!;
    for (let k = 0; k < 7; k++) {
      const { pct, kg } = r.escoria;
      x.caliza = Math.max(0, x.caliza + (((1.2 * pct.SiO2 - pct.CaO) / 100) * kg) / 0.52);
      ({ x, r } = conCoque(x));
    }
    return { f: i * 5, r };
  }), []);
  const { r } = serie[Math.round(u / 5)];
  const de = (g: (x: typeof r) => number) => serie.map((s): [number, number] => [s.f, g(s.r)]);
  const pc = es ? '\u00a0%' : '%';
  const comun = { x: [0, 100] as [number, number], marcasX: [0, 25, 50, 75, 100], v: u, nombreX: es ? '% del hierro que pone el oolítico' : '% of the iron from oolitic ore', alX: (v: number) => setU(Math.round(v / 5) * 5) };
  return (
    <Figura
      id="fosforo"
      titulo={es ? 'Cambiar sínter por mineral oolítico' : 'Swapping sinter for oolitic ore'}
      pie={es ? 'El mineral oolítico lleva los análisis publicados de Paz de Río[@ulloa;@alvarez]; el resto del hierro lo pone el sínter. La caliza y el coque se ajustan solos para una basicidad de al menos 1.2 y 1490 °C.' : 'The oolitic ore uses the published analyses of Paz de Río[@ulloa;@alvarez]; sinter brings the rest of the iron. Limestone and coke adjust themselves for a basicity of at least 1.2 and 1490 °C.'}
      datos={<Dato valor={`${cifra(r.arrabio.pct.P, 2)}${pc}`} nombre={es ? 'de fósforo en el arrabio' : 'phosphorus in the hot metal'} tono={r.arrabio.pct.P > 0.15 ? 'mal' : 'bien'} />}
      controles={<div className="sm:col-span-2"><Deslizador nombre={es ? 'Hierro que viene del mineral oolítico' : 'Iron that comes from the oolitic ore'} valor={u} min={0} max={100} paso={5} alMover={setU} escrito={`${u}${pc}`} /></div>}
    >
      <div className="grid gap-x-5 gap-y-4 md:grid-cols-3">
        <Mini {...comun} nombre={es ? 'Fósforo' : 'Phosphorus'} valor={`${cifra(r.arrabio.pct.P, 2)}${pc}`} puntos={de((x) => x.arrabio.pct.P)} y={[0, 2.2]} marcasY={[0, 0.5, 1, 1.5, 2]} banda={{ de: 0, a: 0.15, dice: '' }} />
        <Mini {...comun} nombre={es ? 'Escoria por tonelada' : 'Slag per tonne'} valor={`${cifra(r.escoria.porTonelada)} kg`} puntos={de((x) => x.escoria.porTonelada)} y={[0, 800]} marcasY={[0, 200, 400, 600, 800]} />
        <Mini {...comun} nombre={es ? 'Coque por tonelada' : 'Coke per tonne'} valor={`${cifra(r.coque.porTonelada)} kg`} puntos={de((x) => x.coque.porTonelada)} y={[0, 800]} marcasY={[0, 200, 400, 600, 800]} />
      </div>
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { kilos: Kilos, flujo: Flujo, caliza: Caliza, fosforo: Fosforo },
  fuentes: {
    harvey: { quien: 'Harvey, L. D. D.', anio: '2020', titulo: 'From Iron Ore to Crude Steel: Mass Flows Associated with Lump, Pellet, Sinter and Scrap Iron Inputs, ISIJ International 60(6)', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2019-239' },
    bref: { quien: 'Remus, R. y otros', anio: '2013', titulo: 'Best Available Techniques Reference Document for Iron and Steel Production, Joint Research Centre', url: 'https://doi.org/10.2791/97469' },
    naito: { quien: 'Naito, M.', anio: '2006', titulo: 'Development of Ironmaking Technology, Nippon Steel Technical Report 94', url: 'https://www.nipponsteel.com/en/tech/report/nsc/pdf/n9402.pdf' },
    carpenter: { quien: 'Carpenter, A. M.', anio: '2006', titulo: 'Use of PCI in blast furnaces, IEA Clean Coal Centre', url: 'https://www.sustainable-carbon.org/wp-content/uploads/dlm_uploads/reports/Combustion/use-of-pci-in-blast-furnaces-ccc-116.pdf' },
    shen: { quien: 'Shen, F. y otros', anio: '2020', titulo: 'Proper MgO/Al₂O₃ Ratio in Blast-Furnace Slag, Metals 10(6), 784', url: 'https://doi.org/10.3390/met10060784' },
    chen: { quien: 'Chen, M. y otros', anio: '2014', titulo: 'Viscosities of Iron Blast Furnace Slags, ISIJ International 54(9)', url: 'https://doi.org/10.2355/isijinternational.54.2025' },
    bhagat: { quien: 'Bhagat, R. P., Ray, H. S. y Gupta, S. K.', anio: '1991', titulo: 'Improvement in Performance of the Blast Furnace at Bhilai through Statistical Analysis and Improvement in Burden Preparation, ISIJ International 31(7)', url: 'https://doi.org/10.2355/isijinternational.31.669' },
    satyendra: { quien: 'Satyendra', anio: '2014', titulo: 'Factors affecting coke rate in a blast furnace, IspatGuru', url: 'https://web.archive.org/web/20261110091441/https://www.ispatguru.com/factors-affecting-coke-rate-in-a-blast-furnace/' },
    kokal: { quien: 'Kokal, H. R. y Ranade, M. G.', anio: '1994', titulo: 'Fluxes for Metallurgy', url: 'https://911metallurgist.com/wp-content/uploads/2016/03/FLUXES-FOR-METALLURGY.pdf' },
    ulloa: { quien: 'Ulloa, C.', anio: '2019', titulo: 'Hierro, en Recursos minerales de Colombia, volumen 2, Servicio Geológico Colombiano', url: 'https://libros.sgc.gov.co/index.php/editorial/catalog/book/37' },
    alvarez: { quien: 'Álvarez, L. Y. y Rojas, M. A.', anio: '2009', titulo: 'Estudio de concentración de minerales de hierro por métodos físicos para el proceso de sinterización en Acerías Paz del Río S.A., Universidad Industrial de Santander', url: 'https://noesis.uis.edu.co/bitstreams/5b7a072a-d22f-4447-8cb1-150b09541224/download' },
    iima: { quien: 'International Iron Metallics Association', anio: 's. f.', titulo: 'Pig iron', url: 'https://www.metallics.org/pig-iron/' },
    triana: { quien: 'Triana Murcia, F.', anio: '1973', titulo: 'The Steel Industry in Colombia, Organización de las Naciones Unidas para el Desarrollo Industrial', url: 'https://downloads.unido.org/ot/46/91/4691761/00001-10000_04875.pdf' },
    foll: { quien: 'Föll, H.', anio: 's. f.', titulo: 'The Thomas - Gilchrist Process, en Iron, Steel and Swords, Universidad de Kiel', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_a/illustr/sa_5_1b.html' },
    guterman: { quien: 'Guterman, L.', anio: '1978', titulo: 'La industria de fertilizantes y plaguicidas, Departamento Nacional de Planeación', url: 'https://colaboracion.dnp.gov.co/CDT/RevistaPD/1978/pd_vX_n1_1978_art.2.pdf' },
  },
  es: String.raw`
En un alto horno europeo representativo entran 2128 kg de sólidos por cada tonelada de arrabio[@harvey]. Salen los 1000 kg de arrabio, 308 de escoria y unos 40 de polvo y finos. Faltan casi 800 kg.

{{kilos}}

Se fueron por arriba. En el gas van 400 kg de oxígeno que estaban pegados al hierro y casi todo el carbono que los arrancó. La figura ni siquiera cuenta el aire: para quemar la parte de ese carbono que arde frente a las toberas se sopla cerca de tonelada y media (cálculo propio).

Un balance de carga es esta misma contabilidad, hecha antes de cargar. Con ella se decide cuánto poner de cada material y se sabe qué arrabio y qué escoria van a salir. Aquí va completa, con una carga de ejemplo.

## Primero, el hierro

La carga lleva 700 kg de sínter, 450 de mineral en trozos, 400 de pellets y 480 de coque. Cada material se multiplica por su análisis:

| Material | kg | Hierro | Sílice | Cal | Alúmina | Magnesia |
| Sínter | 700 | 399 | 37.8 | 70.0 | 9.1 | 12.6 |
| Mineral | 450 | 286 | 15.8 | 1.4 | 8.6 | 0.9 |
| Pellets | 400 | 258 | 21.2 | 2.4 | 2.0 | 1.6 |
| Coque | 480 | 3 | 25.0 | 1.9 | 15.4 | 0.7 |
| **Suma** | **2030** | **946** | **99.8** | **75.7** | **35.1** | **15.8** |
^ Kilos que aporta cada material. Las composiciones son las del juego del alto horno, con sus fuentes en esa página.

Casi nada del hierro se pierde en la escoria, así que el arrabio sale de una división. Descontados el carbono (4.8 %), el silicio (0.5 %) y un poco de manganeso, fósforo y azufre, al hierro le queda un 94.3 % del peso:

$$ \text{arrabio} = \frac{946 - 1}{0.943} = 1002 \, \text{kg} $$

## Después, lo que no es hierro

En la tabla hay casi 100 kg de sílice, y una cuarta parte la puso el coque. Su ceniza también es piedra, y entra al horno cada vez que entra combustible.

Una parte pequeña de esa sílice pierde su oxígeno y se disuelve en el arrabio: 5 kg de silicio salen de 10.7 de sílice. Los otros 89 van a la escoria. Una escoria con tanta sílice fluye mal y deja el azufre en el metal, y por eso se le agrega cal. La relación entre las dos se llama basicidad:

$$ B = \frac{\text{CaO}}{\text{SiO}_2} $$

En los hornos grandes anda entre 1.1 y 1.3[@bref;@naito]. Esta carga, sin fundente, da 75.7 / 89.0 = 0.85. Para llegar a 1.2 se agrega caliza, que trae 53.5 % de cal y 1.2 % de sílice:

$$ \text{caliza} = \frac{1.2 \times 89.0 - 75.7}{0.535 - 1.2 \times 0.012} = 60 \, \text{kg} $$

Lo de abajo es la cal útil: la que queda en la piedra después de compensar su propia sílice. Con dolomita la cuenta es la misma, y de paso entra magnesia.

## A dónde va cada cosa

{{flujo}}

Hay elementos que no dan opción. El hierro se va al arrabio, y la cal, la alúmina y la magnesia a la escoria. El silicio, el manganeso y el azufre se reparten, y ese reparto es lo que se gobierna con el calor y la basicidad. En un horno francés, la escoria se llevó el 90 % del azufre, y el arrabio, el 80 % del manganeso y el 90 % del fósforo[@carpenter].

## Una piedra, cuatro efectos

{{caliza}}

Con más caliza la escoria se vuelve más fluida y se lleva más azufre. A cambio hay más escoria que fundir, y cada 10 kg piden unos 2 kg de coque[@carpenter;@bhagat]. La caliza cruda también gasta calor en soltar su CO₂: 100 kg cuestan entre 20 y 35 de coque[@satyendra]. Por eso conviene meter la cal antes, dentro del sínter.

Pasarse sale caro de otra forma. Con mucha cal aparecen en la escoria cristales de silicato dicálcico y se espesa de golpe[@kokal].

## El calor decide el silicio

Con la carga del ejemplo, 20 kg más de coque suben el arrabio de 1480 a 1499 °C y el silicio de 0.41 a 0.69 %. Con 40 kg menos baja a 1432 °C y a 0.17 %, según el modelo de esta página. Por eso el silicio se lee como un termómetro del crisol.

Ese termómetro cuesta. Cada 0.1 % más de silicio pide entre 3 y 4 kg de reductor por tonelada[@carpenter]. Un viento más caliente ahorra coque: alrededor de los 900 °C, subirlo 100 °C baja el consumo cerca de un 3 %[@bhagat].

## El fósforo no tiene salida

El mineral de Paz de Río trae alrededor de 1 % de fósforo[@ulloa;@alvarez], y en el crisol se reduce casi todo.

{{fosforo}}

Con solo ese mineral, el arrabio saldría con 2 %. Uno de acería lleva entre 0.08 y 0.15 %[@iima]. Ninguna receta de alto horno lo arregla. Queda mezclar con un mineral limpio, o quitarlo después, en la acería, con oxígeno y una escoria cargada de cal.

Paz del Río escogió lo segundo. En 1972 hacía el 85 % de su acero en convertidores Thomas[@triana], que tienen el revestimiento básico para que el fósforo se quede en la escoria como fosfato de calcio[@foll]. Esa escoria se molía y se vendía de abono: 57 860 toneladas en 1974, con 16 % de P₂O₅[@guterman].

## La prueba contra un caso publicado

Metí en el modelo las cantidades del horno europeo del principio. La tabla no dice la temperatura del viento, así que supuse 1150 °C y 3 % de oxígeno adicional.

| | Publicado | Modelo |
| Arrabio | 1000 kg | 1007 kg |
| Escoria | 308 kg | 287 kg |
| Carbono en el arrabio | 4.7 % | 4.7 % |
| Silicio en el arrabio | 0.5 % | 0.9 % |
| Cal en la escoria | 38.4 % | 43.0 % |
| Sílice en la escoria | 33.3 % | 35.5 % |

El hierro cierra a menos de 1 %. A la escoria le faltan 21 kg, y la razón está en la tabla publicada: los óxidos que detalla suman 288 de los 308. El silicio sale alto porque el modelo lo estima a partir del calor que sobra, y esa es su parte más débil.

## Lo que la cuenta no ve

- El agua. Los análisis se dan en base seca y los materiales se pesan mojados.
- El acomodo de la carga. Dos hornos con la misma receta trabajan distinto si el gas sube por el centro o pegado a la pared.
- Los álcalis y el zinc. Entran pocos, pero dan vueltas dentro del horno y se acumulan.
- El tiempo. La carga tarda entre 6 y 8 horas en bajar[@carpenter], y un cambio hecho ahora lo recibe el turno siguiente.

Para mover todo a la vez, con el horno trabajando, está [el juego del alto horno](/juegos/alto-horno). Usa esta misma cuenta.

## Ejercicios

?? Llega un coque con 12 % de ceniza en lugar de 10 %, y el 52 % de la ceniza es sílice. ¿Cuánta caliza más pide la carga del ejemplo para seguir en basicidad 1.2?
=> 480 × 0.02 × 0.52 = 5 kg más de sílice. Piden 6 kg de cal, y con 0.52 kg de cal útil por kilo de piedra son 11.5 kg de caliza.

?? Un cliente pide arrabio de fundición con 2.5 % de silicio, y al hierro le queda un 92.9 % del peso. ¿Cuánto arrabio sale y cuánta sílice deja de ir a la escoria?
=> 945 / 0.929 = 1017 kg de arrabio, con 25.4 kg de silicio. Eso consume 54 kg de sílice en lugar de 10.7, así que la escoria recibe unos 44 kg menos y también necesita menos cal.

?? Con solo sínter el arrabio lleva 0.094 % de fósforo, y con solo mineral oolítico, 2.05 %. Si el cambio es una recta, ¿qué parte del hierro puede venir del oolítico sin pasar de 0.15 %?
=> (0.15 − 0.094) / (2.05 − 0.094) = 0.029. Menos de un 3 %.
`,
  en: String.raw`
In a representative European blast furnace, 2128 kg of solids go in for every tonne of hot metal[@harvey]. Out come the 1000 kg of hot metal, 308 of slag and about 40 of dust and fines. Almost 800 kg are missing.

{{kilos}}

They left through the top. The gas carries 400 kg of oxygen that was bound to the iron and almost all the carbon that pulled it off. The figure does not even count the air: burning the part of that carbon that reaches the tuyeres takes about a tonne and a half of it (my own calculation).

A burden balance is this same bookkeeping, done before charging. It tells you how much of each material to use and what hot metal and slag to expect. Here is the whole thing, with an example burden.

## First, the iron

The burden has 700 kg of sinter, 450 of lump ore, 400 of pellets and 480 of coke. Each material is multiplied by its analysis:

| Material | kg | Iron | Silica | Lime | Alumina | Magnesia |
| Sinter | 700 | 399 | 37.8 | 70.0 | 9.1 | 12.6 |
| Lump ore | 450 | 286 | 15.8 | 1.4 | 8.6 | 0.9 |
| Pellets | 400 | 258 | 21.2 | 2.4 | 2.0 | 1.6 |
| Coke | 480 | 3 | 25.0 | 1.9 | 15.4 | 0.7 |
| **Total** | **2030** | **946** | **99.8** | **75.7** | **35.1** | **15.8** |
^ Kilos brought by each material. The compositions are those of the blast furnace game, with their sources on that page.

Almost no iron is lost in the slag, so the hot metal comes from a division. After taking away carbon (4.8%), silicon (0.5%) and a little manganese, phosphorus and sulfur, iron is left with 94.3% of the weight:

$$ \text{hot metal} = \frac{946 - 1}{0.943} = 1002 \, \text{kg} $$

## Then, what is not iron

The table has almost 100 kg of silica, and a quarter of it came with the coke. Its ash is stone too, and it enters the furnace every time fuel does.

A small part of that silica loses its oxygen and dissolves in the hot metal: 5 kg of silicon come from 10.7 of silica. The other 89 go to the slag. A slag with that much silica flows badly and leaves the sulfur in the metal, which is why lime is added. The ratio between the two is called basicity:

$$ B = \frac{\text{CaO}}{\text{SiO}_2} $$

In large furnaces it runs between 1.1 and 1.3[@bref;@naito]. This burden, with no flux, gives 75.7 / 89.0 = 0.85. To reach 1.2 you add limestone, which has 53.5% lime and 1.2% silica:

$$ \text{limestone} = \frac{1.2 \times 89.0 - 75.7}{0.535 - 1.2 \times 0.012} = 60 \, \text{kg} $$

The bottom part is the useful lime: what is left in the stone after making up for its own silica. With dolomite the calculation is the same, and magnesia comes along.

## Where everything goes

{{flujo}}

Some elements leave no choice. Iron goes to the hot metal, and lime, alumina and magnesia to the slag. Silicon, manganese and sulfur split, and that split is what heat and basicity control. In one French furnace the slag took 90% of the sulfur, and the hot metal took 80% of the manganese and 90% of the phosphorus[@carpenter].

## One stone, four effects

{{caliza}}

With more limestone the slag flows better and takes more sulfur. In exchange there is more slag to melt, and every 10 kg ask for about 2 kg of coke[@carpenter;@bhagat]. Raw limestone also spends heat on giving off its CO₂: 100 kg cost between 20 and 35 of coke[@satyendra]. That is why it pays to put the lime in earlier, inside the sinter.

Overdoing it costs in another way. With a lot of lime, crystals of dicalcium silicate appear in the slag and it thickens all at once[@kokal].

## Heat decides the silicon

With the example burden, 20 kg more of coke take the hot metal from 1480 to 1499 °C and silicon from 0.41 to 0.69%. With 40 kg less it drops to 1432 °C and 0.17%, according to the model on this page. That is why silicon is read as a thermometer of the hearth.

That thermometer has a price. Every extra 0.1% of silicon asks for 3 to 4 kg of reductant per tonne[@carpenter]. Hotter blast saves coke: at around 900 °C, raising it by 100 °C lowers consumption by about 3%[@bhagat].

## Phosphorus has no way out

Paz de Río ore has around 1% phosphorus[@ulloa;@alvarez], and almost all of it is reduced in the hearth.

{{fosforo}}

With that ore alone, the hot metal would come out with 2%. Steelmaking hot metal has between 0.08 and 0.15%[@iima]. No blast furnace recipe can fix it. What is left is to blend with a clean ore, or to remove it later, in the steel shop, with oxygen and a slag loaded with lime.

Paz del Río chose the second. In 1972 it made 85% of its steel in Thomas converters[@triana], which have a basic lining so that phosphorus stays in the slag as calcium phosphate[@foll]. That slag was ground and sold as fertilizer: 57,860 tonnes in 1974, with 16% P₂O₅[@guterman].

## The test against a published case

I put the quantities of the European furnace from the beginning into the model. The table does not give the blast temperature, so I assumed 1150 °C and 3% extra oxygen.

| | Published | Model |
| Hot metal | 1000 kg | 1007 kg |
| Slag | 308 kg | 287 kg |
| Carbon in the hot metal | 4.7% | 4.7% |
| Silicon in the hot metal | 0.5% | 0.9% |
| Lime in the slag | 38.4% | 43.0% |
| Silica in the slag | 33.3% | 35.5% |

Iron closes within 1%. The slag is 21 kg short, and the reason is in the published table: the oxides it details add up to 288 of the 308. Silicon comes out high because the model estimates it from the heat left over, and that is its weakest part.

## What the calculation does not see

- Water. Analyses are given on a dry basis and materials are weighed wet.
- How the burden is laid. Two furnaces with the same recipe work differently if the gas rises through the center or along the wall.
- Alkalis and zinc. Little of them goes in, but they circulate inside the furnace and build up.
- Time. The burden takes between 6 and 8 hours to come down[@carpenter], and a change made now is received by the next shift.

To move everything at once, with the furnace running, there is [the blast furnace game](/juegos/alto-horno). It uses this same calculation.

## Exercises

?? A coke arrives with 12% ash instead of 10%, and 52% of the ash is silica. How much more limestone does the example burden need to stay at basicity 1.2?
=> 480 × 0.02 × 0.52 = 5 kg more silica. That asks for 6 kg of lime, and with 0.52 kg of useful lime per kilo of stone it is 11.5 kg of limestone.

?? A customer wants foundry iron with 2.5% silicon, and iron is left with 92.9% of the weight. How much hot metal comes out, and how much silica stops going to the slag?
=> 945 / 0.929 = 1017 kg of hot metal, with 25.4 kg of silicon. That uses up 54 kg of silica instead of 10.7, so the slag gets about 44 kg less and also needs less lime.

?? With sinter alone the hot metal has 0.094% phosphorus, and with oolitic ore alone, 2.05%. If the change is a straight line, what share of the iron can come from the oolitic ore without going over 0.15%?
=> (0.15 − 0.094) / (2.05 − 0.094) = 0.029. Less than 3%.
`,
};
export default nota;
