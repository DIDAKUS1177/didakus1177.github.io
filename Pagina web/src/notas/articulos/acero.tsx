// Nota: el diagrama hierro-carbono y la regla de la palanca.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { alMicroscopio, a3, CEM, fases, LINEAS, tA3, alfaAlta, type Fase, type Pieza } from '../diagrama';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Microscopio, { TONO } from '../Microscopio';
import Plano, { trazo } from '../Plano';

type Dos = { es: string; en: string };
const FASE: Record<Fase, Dos> = {
  alfa: { es: 'ferrita', en: 'ferrite' }, gamma: { es: 'austenita', en: 'austenite' }, delta: { es: 'ferrita delta', en: 'delta ferrite' },
  liquido: { es: 'líquido', en: 'liquid' }, cementita: { es: 'cementita', en: 'cementite' },
};
const PIEZA: Record<Pieza, Dos> = {
  ferrita: FASE.alfa, austenita: FASE.gamma, delta: FASE.delta, liquido: FASE.liquido, cementita: FASE.cementita,
  perlita: { es: 'perlita', en: 'pearlite' }, ledeburita: { es: 'ledeburita', en: 'ledeburite' },
};
const grande = (s: string) => s[0].toUpperCase() + s.slice(1);
const rgb = (p: Pieza) => `rgb(${TONO[p].join(',')})`;
const signo = (lang: Idioma) => (lang === 'es' ? '\u00a0%' : '%');

// --- Figura 1: el mapa y el microscopio ---------------------------------------------------------------
type Zona = 'todo' | 'acero';
const DOMINIO: Record<Zona, { x: [number, number]; y: [number, number]; mx: number[]; my: number[] }> = {
  todo: { x: [0, 6.7], y: [500, 1600], mx: [0, 1, 2, 3, 4, 5, 6], my: [600, 800, 1000, 1200, 1400, 1600] },
  acero: { x: [0, 1.5], y: [600, 960], mx: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5], my: [600, 700, 800, 900] },
};
const ROTULOS: Record<Zona, { es: string[]; en: string[]; C: number; T: number; hacia?: [number, number] }[]> = {
  todo: [
    { es: ['Líquido'], en: ['Liquid'], C: 3.7, T: 1470 },
    { es: ['Austenita'], en: ['Austenite'], C: 0.98, T: 1060 },
    { es: ['austenita', '+ líquido'], en: ['austenite', '+ liquid'], C: 2.42, T: 1250 },
    { es: ['líquido + cementita'], en: ['liquid + cementite'], C: 5.55, T: 1330, hacia: [6.2, 1185] },
    { es: ['austenita + cementita'], en: ['austenite + cementite'], C: 4.1, T: 930 },
    { es: ['ferrita + cementita'], en: ['ferrite + cementite'], C: 3.6, T: 610 },
  ],
  acero: [
    { es: ['Austenita'], en: ['Austenite'], C: 0.66, T: 880 },
    { es: ['ferrita +', 'austenita'], en: ['ferrite +', 'austenite'], C: 0.19, T: 768 },
    { es: ['austenita +', 'cementita'], en: ['austenite +', 'cementite'], C: 1.26, T: 800 },
    { es: ['ferrita + cementita'], en: ['ferrite + cementite'], C: 0.75, T: 655 },
  ],
};
const linea = (id: string) => LINEAS.find((l) => l.id === id)!.p;
const AUSTENITA: [number, number][] = [...linea('a3').slice().reverse(), ...linea('acm'), ...linea('solido'), [0, 1394]];
const LIQUIDO: [number, number][] = [...linea('liquido'), [CEM, 1250], [CEM, 1600], [0, 1600]];

function Mapa({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [{ C, T }, poner] = useState({ C: 0.4, T: 700 });
  const [zona, setZona] = useState<Zona>('todo');
  const [baja, setBaja] = useState(false);
  const d = DOMINIO[zona];
  // enfriar despacio: la temperatura baja sola y el dibujo la sigue
  useEffect(() => {
    if (!baja) return;
    let [raf, antes, v] = [0, 0, d.y[1]];
    const paso = (ms: number) => {
      v -= antes ? (Math.min(60, ms - antes) / 1000) * (d.y[1] - d.y[0]) * 0.1 : 0;
      antes = ms;
      const fin = Math.max(d.y[0], v);
      poner((p) => ({ ...p, T: Math.round(fin) }));
      if (fin > d.y[0] + 40) raf = requestAnimationFrame(paso); else setBaja(false);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [baja]);
  const f = fases(C, T);
  const v = alMicroscopio(C, T);
  const mover = (c: number, t: number) => { setBaja(false); poner({ C: Math.round(Math.min(CEM, c) * (zona === 'acero' ? 200 : 50)) / (zona === 'acero' ? 200 : 50), T: Math.round(t / 2) * 2 }); };
  const pc = signo(lang);
  const cual = (x: number) => (x < 0.1 && x > 0 ? cifra(x, 3) : cifra(x, 2));
  return (
    <Figura
      id="mapa"
      titulo={es ? 'El mapa y lo que se vería al microscopio' : 'The map and what a microscope would show'}
      pie={es ? 'Líneas trazadas con las tablas de Chipman[@chipman]. La que baja del 912 al 727 está calculada con su ecuación de actividad, y la punteada es aproximada. El dibujo de la derecha supone enfriamiento lento; el área de cada parte corresponde a su cantidad.' : 'Lines drawn from Chipman’s tables[@chipman]. The one going down from 912 to 727 is calculated with his activity equation, and the dotted one is approximate. The drawing on the right assumes slow cooling; the area of each part matches its amount.'}
      controles={<>
        <Deslizador nombre={es ? 'Carbono' : 'Carbon'} valor={C} min={0} max={d.x[1] > 6 ? 6.6 : 1.5} paso={zona === 'acero' ? 0.005 : 0.02} alMover={(c) => mover(c, T)} escrito={`${cifra(C, 2)}${pc}`} />
        <Deslizador nombre={es ? 'Temperatura' : 'Temperature'} valor={T} min={d.y[0]} max={d.y[1]} paso={2} alMover={(t) => mover(C, t)} escrito={`${cifra(T, 0, lang)} °C`} />
        <Opciones nombre={es ? 'Parte del mapa' : 'Part of the map'} valor={zona} alElegir={(z) => { setBaja(false); setZona(z); poner((p) => ({ C: Math.min(p.C, DOMINIO[z].x[1]), T: Math.max(DOMINIO[z].y[0], Math.min(DOMINIO[z].y[1], p.T)) })); }} de={[{ v: 'todo', x: es ? 'Completo' : 'Whole map' }, { v: 'acero', x: es ? 'Solo aceros' : 'Steels only' }]} />
        <BotonFigura onClick={() => setBaja(!baja)}>{baja ? (es ? 'Detener' : 'Stop') : (es ? 'Enfriar despacio desde arriba' : 'Cool slowly from the top')}</BotonFigura>
      </>}
    >
      <div className="grid items-center gap-x-6 gap-y-3 lg:grid-cols-[1.62fr_1fr]">
        <Plano
          x={d.x} y={d.y} alto={430} altoCel={360} marcasX={d.mx} marcasY={d.my} nombreX={es ? '% de carbono' : '% carbon'} nombreY="°C" margen={{ izq: 42, der: 16 }}
          escribeY={(n) => cifra(n, 0, lang)} alPunto={mover}
          aria={`${cifra(C, 2)}${pc} C, ${T} °C: ${f.map((x) => `${FASE[x.fase][lang]} ${cifra(x.parte * 100, 1)}${pc}`).join(', ')}`}
        >
          {({ X, Y, izq, der, arr, aba, cel }) => {
            const pasa = (p: [number, number][]) => trazo(p.map(([c, t]) => [X(c), Y(t)]));
            const extremos = f.length === 2 ? f.map((x) => X(x.c)) : null;
            return (
              <>
                <clipPath id="recorte-mapa"><rect x={izq} y={arr} width={der - izq} height={aba - arr} /></clipPath>
                <g clipPath="url(#recorte-mapa)">
                  <path d={`${pasa(AUSTENITA)}Z`} fill={rgb('austenita')} fillOpacity={0.24} />
                  <path d={`${pasa(LIQUIDO)}Z`} fill={rgb('liquido')} fillOpacity={0.19} />
                  {LINEAS.map((l) => <path key={l.id} d={pasa(l.p)} fill="none" stroke="#dfe6f5" strokeOpacity={l.aprox ? 0.5 : 0.85} strokeWidth={1.7} strokeDasharray={l.aprox ? '3 5' : undefined} strokeLinejoin="round" />)}
                </g>
                {ROTULOS[zona].map((r) => r.hacia && <path key={`g${r.C}`} d={`M${X(r.C)},${Y(r.T) + 7}L${X(r.hacia[0])},${Y(r.hacia[1])}`} stroke="#dfe6f5" strokeOpacity={0.6} fill="none" />)}
                {ROTULOS[zona].map((r) => (
                  <text key={r.es[0] + r.C} x={X(r.C)} y={Y(r.T)} textAnchor="middle" className={`${r[lang].length === 1 && r[lang][0][0] === r[lang][0][0].toUpperCase() ? 'fill-white font-medium' : 'fill-gray-300'} ${cel ? 'text-[12px]' : 'text-[13.5px]'}`}>
                    {r[lang].map((s, i) => <tspan key={s} x={X(r.C)} dy={i ? 16 : 0}>{s}</tspan>)}
                  </text>
                ))}
                {extremos && (
                  <g>
                    <line x1={Math.max(izq, extremos[0])} x2={Math.min(der, extremos[1])} y1={Y(T)} y2={Y(T)} stroke="#fff" strokeWidth={2.4} />
                    {extremos.map((x, i) => x <= der + 1 && <circle key={i} cx={x} cy={Y(T)} r={4.5} fill={rgb(({ alfa: 'ferrita', gamma: 'austenita', delta: 'delta', liquido: 'liquido', cementita: 'cementita' } as const)[f[i].fase])} stroke="#0a0e1b" strokeWidth={1.5} />)}
                    {extremos[1] > der + 1 && <path d={`M${der - 9},${Y(T) - 5}L${der},${Y(T)}L${der - 9},${Y(T) + 5}`} fill="none" stroke="#fff" strokeWidth={2} />}
                  </g>
                )}
                <circle cx={X(C)} cy={Y(T)} r={8} fill={COLOR.azul} stroke="#fff" strokeWidth={2.6} />
              </>
            );
          }}
        </Plano>
        <div>
          <Microscopio vista={v} caliente={T >= 727} aria={v.piezas.map((p) => `${PIEZA[p.pieza][lang]} ${cifra(p.parte * 100, 1)}${pc}`).join(', ')} />
          <ul className="mx-auto mt-3 max-w-[270px] space-y-1.5 text-[15px]" aria-live="polite">
            {v.piezas.filter((p) => p.parte > 0.0004).map((p) => (
              <li key={p.pieza} className="flex items-center gap-2.5">
                <span aria-hidden="true" className="h-3.5 w-3.5 rounded-[4px]" style={{ background: p.pieza === 'perlita' ? `repeating-linear-gradient(45deg, ${rgb('perlita')} 0 3px, #d6e1f3 3px 4.5px)` : p.pieza === 'ledeburita' ? `radial-gradient(circle at 35% 40%, ${T >= 727 ? rgb('austenita') : rgb('perlita')} 0 3px, #f0f4fb 3.4px)` : rgb(p.pieza) }} />
                <span className="text-gray-200">{grande(PIEZA[p.pieza][lang])}</span>
                <b className="ml-auto font-semibold tabular-nums">{cifra(p.parte * 100, p.parte > 0.9995 ? 0 : 1)}{pc}</b>
              </li>
            ))}
          </ul>
          <p className="mx-auto mt-2.5 max-w-[270px] text-[13.5px] leading-relaxed text-gray-400">
            {f.length === 1
              ? (es ? 'Una sola fase.' : 'A single phase.')
              : (es ? `Fases: ${FASE[f[0].fase].es} con ${cual(f[0].c)}${pc} de carbono y ${FASE[f[1].fase].es} con ${cual(f[1].c)}${pc}.` : `Phases: ${FASE[f[0].fase].en} with ${cual(f[0].c)}${pc} carbon and ${FASE[f[1].fase].en} with ${cual(f[1].c)}${pc}.`)}
          </p>
        </div>
      </div>
    </Figura>
  );
}

// --- Figura 2: el balancín ------------------------------------------------------------------------------
function Palanca({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [C, setC] = useState(0.4);
  const [T, setT] = useState(728);
  const [n, setN] = useState(20);
  const tope = Math.floor(tA3(C)) - 3;
  const t = Math.min(T, tope);
  const [ca, cg] = [alfaAlta(t), a3(t)];
  const mezcla = (n * ca + (100 - n) * cg) / 100;
  const justo = Math.round((100 * (cg - C)) / (cg - ca));
  const bien = n === justo;
  const giro = useRef(0);
  const vuelo = useRef(0);
  useEffect(() => () => cancelAnimationFrame(vuelo.current), []);
  const equilibrar = () => { let x = n; const paso = () => { x += Math.sign(justo - x) * Math.min(1, Math.abs(justo - x)); setN(x); if (x !== justo) vuelo.current = requestAnimationFrame(paso); }; paso(); };
  const pc = signo(lang);
  const tocar = (f: () => void) => { cancelAnimationFrame(vuelo.current); f(); };
  return (
    <Figura
      id="palanca"
      titulo={es ? 'Reparte cien puntos hasta que quede a nivel' : 'Share out a hundred dots until it is level'}
      pie={es ? 'Cada punto es un 1 % del peso del acero. El apoyo está en el carbono del acero y los platos, en el carbono de cada fase a esa temperatura.' : 'Each dot is 1% of the weight of the steel. The support sits at the carbon of the steel, and the pans at the carbon of each phase at that temperature.'}
      datos={<>
        <Dato valor={`${cifra(C, 2)}${pc}`} nombre={es ? 'carbono del acero' : 'carbon in the steel'} />
        <Dato valor={<>{cifra(mezcla, 2)}{pc} {bien ? '✓' : ''}</>} nombre={es ? 'carbono de tu mezcla' : 'carbon in your mix'} tono={bien ? 'bien' : undefined} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Puntos de ferrita' : 'Dots of ferrite'} valor={n} min={0} max={100} alMover={(v) => tocar(() => setN(v))} escrito={String(n)} />
        <Deslizador nombre={es ? 'Carbono del acero' : 'Carbon in the steel'} valor={C} min={0.05} max={0.74} paso={0.01} alMover={(v) => tocar(() => setC(v))} escrito={`${cifra(C, 2)}${pc}`} />
        <Deslizador nombre={es ? 'Temperatura' : 'Temperature'} valor={t} min={728} max={Math.max(729, tope)} alMover={(v) => tocar(() => setT(v))} escrito={`${t} °C`} />
        <BotonFigura onClick={equilibrar} disabled={bien}>{es ? 'Equilibrar' : 'Balance it'}</BotonFigura>
      </>}
    >
      <Lienzo
        alto={292} altoCel={272}
        aria={es ? `${n} puntos de ferrita y ${100 - n} de austenita: ${bien ? 'en equilibrio' : mezcla > C ? 'sobra austenita' : 'sobra ferrita'}` : `${n} dots of ferrite and ${100 - n} of austenite: ${bien ? 'balanced' : mezcla > C ? 'too much austenite' : 'too much ferrite'}`}
        pintar={(g, { w, h, dt, cel, quieto }) => {
          const [x0, x1] = [cel ? 52 : w * 0.16, w - (cel ? 52 : w * 0.16)];
          const X = (c: number) => x0 + (c / 0.8) * (x1 - x0);
          const meta = bien ? 0 : Math.max(-0.2, Math.min(0.2, (mezcla - C) * 0.85));
          giro.current = quieto ? meta : giro.current + (meta - giro.current) * (1 - Math.exp(-dt * 7));
          const a = giro.current;
          const [px, py] = [X(C), h - 74];
          // eje de carbono
          g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1;
          g.beginPath(); g.moveTo(X(0), h - 34); g.lineTo(X(0.8), h - 34); g.stroke();
          g.fillStyle = 'rgba(170,178,196,.95)'; g.font = letra(12); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          [0, 0.2, 0.4, 0.6, 0.8].forEach((c) => { g.beginPath(); g.moveTo(X(c), h - 34); g.lineTo(X(c), h - 29); g.stroke(); g.fillText(String(c), X(c), h - 16); });
          g.fillText(es ? '% de carbono' : '% carbon', (x0 + x1) / 2, h - 2);
          // apoyo
          g.fillStyle = '#e8edf7';
          g.beginPath(); g.moveTo(px, py + 3); g.lineTo(px - 13, h - 36); g.lineTo(px + 13, h - 36); g.closePath(); g.fill();
          // la barra con sus dos montones
          g.save(); g.translate(px, py); g.rotate(a);
          const [l, r] = [X(ca) - px, X(cg) - px];
          g.strokeStyle = '#e8edf7'; g.lineWidth = 4; g.lineCap = 'round';
          g.beginPath(); g.moveTo(l - 22, 0); g.lineTo(r + 22, 0); g.stroke();
          const monton = (x: number, cuantos: number, color: string, nombre: string) => {
            const [col, s] = [8, cel ? 9 : 10.5];
            g.fillStyle = color;
            for (let i = 0; i < cuantos; i++) { g.beginPath(); g.arc(x + ((i % col) - (col - 1) / 2) * s, -9 - Math.floor(i / col) * s, s * 0.41, 0, 7); g.fill(); }
            const y = -9 - Math.ceil(cuantos / col) * s;
            g.fillStyle = '#fff'; g.font = letra(cel ? 13 : 14.5, 600); g.fillText(String(cuantos), x, y - 18);
            g.fillStyle = 'rgba(214,220,234,.95)'; g.font = letra(cel ? 12.5 : 13.5); g.fillText(nombre, x, y - 2);
          };
          // si los platos quedan muy juntos, los montones se abren para no encimarse
          const falta = Math.max(0, (cel ? 84 : 100) - (r - l)) / 2;
          monton(l - falta, n, rgb('ferrita'), FASE.alfa[lang]);
          monton(r + falta, 100 - n, rgb('austenita'), FASE.gamma[lang]);
          g.restore();
          if (bien) { g.fillStyle = COLOR.bien; g.font = letra(cel ? 14 : 15.5, 600); g.fillText(es ? '✓ En equilibrio' : '✓ Balanced', w / 2, 20); }
        }}
      />
    </Figura>
  );
}

// --- Figura 3: resistencia contra alargamiento ------------------------------------------------------------
/** Aceros al carbono como salen de laminación: SAE, % de carbono, ksi y % de alargamiento. */
const ACEROS: [string, number, number, number][] = [['1015', 0.15, 61, 39], ['1020', 0.2, 65, 36], ['1022', 0.22, 73, 35], ['1030', 0.3, 80, 32], ['1040', 0.4, 90, 25], ['1050', 0.5, 105, 20], ['1060', 0.6, 118, 17]];
const mpa = (ksi: number) => ksi * 6.894757;
const perlita = (c: number) => (c - 0.0218) / (0.77 - 0.0218);

function Resistencia({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [i, setI] = useState(4);
  const [sae, c, k, e] = ACEROS[i];
  const pc = signo(lang);
  const cerca = (x: number) => setI(ACEROS.reduce((m, a, j) => (Math.abs(a[1] - x) < Math.abs(ACEROS[m][1] - x) ? j : m), 0));
  const graficas = useMemo(() => [
    { n: { es: 'Resistencia a la tracción', en: 'Tensile strength' }, f: (a: typeof ACEROS[number]) => mpa(a[2]), y: [300, 900] as [number, number], my: [300, 500, 700, 900], u: ' MPa', color: COLOR.azul },
    { n: { es: 'Alargamiento hasta la rotura', en: 'Elongation at break' }, f: (a: typeof ACEROS[number]) => a[3], y: [0, 45] as [number, number], my: [0, 15, 30, 45], u: '', color: COLOR.naranja },
  ], []);
  return (
    <Figura
      id="resistencia"
      titulo={es ? 'Más perlita, más fuerte y menos dúctil' : 'More pearlite, stronger and less ductile'}
      pie={es ? 'Aceros al carbono tal como salen de la laminación[@thomas]. La perlita está calculada con la palanca (cálculo propio): el enfriamiento real del taller se aparta un poco de esa cuenta.' : 'Carbon steels as they leave the rolling mill[@thomas]. Pearlite is calculated with the lever rule (my own calculation): real cooling in a shop departs a little from it.'}
      datos={<>
        <Dato valor={`SAE ${sae}`} nombre={`${cifra(c, 2)}${pc} ${es ? 'de carbono' : 'carbon'}`} />
        <Dato valor={`${cifra(perlita(c) * 100)}${pc}`} nombre={es ? 'de perlita' : 'pearlite'} />
      </>}
      controles={<div className="sm:col-span-2"><Opciones nombre={es ? 'Acero' : 'Steel'} valor={i} alElegir={setI} de={ACEROS.map((a, v) => ({ v, x: a[0] }))} /></div>}
    >
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {graficas.map((q) => (
          <div key={q.n.en}>
            <div className="mb-1 flex items-baseline justify-between gap-3 px-2">
              <span className="text-[14.5px] text-gray-300">{q.n[lang]}</span>
              <span className="text-[1.15rem] font-semibold tabular-nums">{cifra(q.f(ACEROS[i]))}{q.u || pc}</span>
            </div>
            <Plano x={[0.1, 0.65]} y={q.y} alto={230} altoCel={190} marcasX={[0.1, 0.2, 0.3, 0.4, 0.5, 0.6]} marcasY={q.my} nombreX={es ? '% de carbono' : '% carbon'} margen={{ izq: 40, der: 16, arr: 12 }} alPunto={cerca} aria={`${q.n[lang]}: ${ACEROS.map((a) => `${a[0]} ${cifra(q.f(a))}`).join(', ')}`}>
              {({ X, Y, aba }) => (
                <>
                  <path d={trazo(ACEROS.map((a) => [X(a[1]), Y(q.f(a))]))} fill="none" stroke={q.color} strokeWidth={2.2} />
                  {ACEROS.map((a, m) => <circle key={a[0]} cx={X(a[1])} cy={Y(q.f(a))} r={m === i ? 7.5 : 4.5} fill={q.color} stroke={m === i ? '#fff' : '#0a0e1b'} strokeWidth={2} />)}
                  <line x1={X(c)} x2={X(c)} y1={Y(q.f(ACEROS[i])) + 10} y2={aba} stroke="#fff" strokeOpacity={0.35} strokeDasharray="3 4" />
                </>
              )}
            </Plano>
          </div>
        ))}
      </div>
      <div className="mt-5 px-2">
        <p className="text-[14px] text-gray-300">{es ? 'Una probeta de 50 mm, justo antes de romperse' : 'A 50 mm specimen, just before it breaks'}</p>
        <div className="mt-2 flex h-6 items-stretch" aria-hidden="true">
          <div className="rounded-l-md bg-[#e8edf7]" style={{ width: '68%' }} />
          <div className="rounded-r-md bg-[#e07b39] transition-[width] duration-500" style={{ width: `${(68 * e) / 100}%` }} />
          <span className="ml-3 whitespace-nowrap text-[14px] font-semibold leading-6 tabular-nums">{cifra(50 * (1 + e / 100), 1)} mm</span>
        </div>
      </div>
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { mapa: Mapa, palanca: Palanca, resistencia: Resistencia },
  fuentes: {
    cambridge: { quien: 'Yescas-Gonzalez, M. A. y Bhadeshia, H. K. D. H.', anio: '2001', titulo: 'Cast Irons, University of Cambridge', url: 'https://www.phase-trans.msm.cam.ac.uk/2001/adi/cast.iron.html' },
    chipman: { quien: 'Chipman, J.', anio: '1972', titulo: 'Thermodynamics and phase diagram of the Fe-C system, Metallurgical Transactions 3, 55-64', url: 'https://escholarship.org/uc/item/7wn8478n' },
    thomas: { quien: 'Thomas, J.', anio: 's. f.', titulo: 'Material Property References for Steel, Missouri University of Science and Technology', url: 'https://web.mst.edu/~jthomas/classes/2211/lessons/hardness/materials/st_properties.html' },
    digges: { quien: 'Digges, T. G. y otros', anio: '1966', titulo: 'Heat Treatment and Properties of Iron and Steel, NBS Monograph 88', url: 'https://nvlpubs.nist.gov/nistpubs/Legacy/MONO/nbsmonograph88.pdf' },
    iima: { quien: 'International Iron Metallics Association', anio: 's. f.', titulo: 'Pig iron', url: 'https://www.metallics.org/pig-iron/' },
    foll: { quien: 'Föll, H.', anio: 's. f.', titulo: 'Kinds of Cast Iron, en Iron, Steel and Swords, Universität Kiel', url: 'https://www.tf.uni-kiel.de/matwis/amat/iss/kap_9/backbone/r9_5_2.html' },
    en124: { quien: 'CEN', anio: '2015', titulo: 'EN 124-2: Gully tops and manhole tops made of cast iron', url: 'https://www.din.de/en/wdc-beuth:din21:222303314' },
    uw: { quien: 'University of Washington', anio: '2008', titulo: 'MSE 170, Lecture 18: Phase diagrams', url: 'https://courses.washington.edu/mse170/lecture_notes/rolandiF08/Lecture18-MR2008.pdf' },
  },
  es: String.raw`
Un alambre de amarrar varilla se dobla, se retuerce y aguanta un nudo. Una tapa de alcantarilla de hierro gris, si cae de un camión, se parte. Las dos cosas son casi puro hierro. Las separa el carbono: 0.1 % o menos en el alambre, entre 2 y 4 % en la tapa[@cambridge].

El mapa que explica esa diferencia se llama diagrama hierro-carbono. Aquí está el que publicó John Chipman en 1972, dibujado con sus tablas[@chipman].

## Cómo se lee

Hacia la derecha hay más carbono; hacia arriba, más calor. Cada zona dice qué fases quedan si se le da al metal todo el tiempo que pida.

{{mapa}}

Para empezar bastan cuatro nombres. La **ferrita** es hierro casi puro: a 727 °C acepta 0.0218 % de carbono, y menos al enfriarse. La **austenita** aparece en caliente y acepta hasta 2.11 %, casi cien veces más. La **cementita** es un compuesto, Fe₃C, con 6.69 % de carbono, duro y quebradizo. El cuarto es el líquido.

Cuando la austenita se enfría tiene que soltar el carbono que ya no le cabe, y ahí se decide cómo va a ser el acero.

| Punto | Temperatura | Carbono | Qué pasa al enfriar |
| Eutectoide | 727 °C | 0.77 % | La austenita se divide en capas de ferrita y cementita: es la perlita |
| Máximo de la austenita | 1148 °C | 2.11 % | Frontera entre los aceros y las fundiciones |
| Eutéctico | 1148 °C | 4.30 % | El líquido se vuelve sólido de una vez: es la ledeburita |
| Hierro puro | 1538 °C | 0 % | Se solidifica |

## La regla de la palanca

En una zona de dos fases el mapa también da las cantidades. Se traza una horizontal a la temperatura que interesa. Sus extremos dicen cuánto carbono lleva cada fase, y el acero queda en medio, como el apoyo de un balancín.

{{palanca}}

El plato que está más cerca del apoyo necesita más peso para equilibrar. Por eso la cantidad de cada fase se mide con el brazo contrario. Para un acero con 0.40 % de carbono, apenas arriba de 727 °C:

$$ \text{ferrita} = \frac{0.77 - 0.40}{0.77 - 0.0218} = 0.495 $$

El resto es austenita con 0.77 %, y al bajar de 727 °C se convierte en perlita. El acero termina con 49.5 % de ferrita y 50.5 % de perlita. Detrás de la palanca hay un balance de masa: el carbono de las dos partes tiene que sumar el del acero.

## Lo que compra el carbono

Más carbono es más perlita, y la perlita viene cargada de láminas de cementita.

{{resistencia}}

Del acero 1015 al 1060 la perlita pasa de 17 a 77 %. La resistencia casi se duplica, de 421 a 814 MPa, y el alargamiento cae de 39 a 17 %[@thomas]. En esta serie, cada diez puntos más de perlita suman unos 65 MPa (cálculo propio).

Con esa regla se escoge el acero para cada trabajo. Un manual de la Oficina Nacional de Normas de Estados Unidos reparte así los aceros al carbono[@digges]:

| Para qué | Carbono |
| Piezas trabajadas en caliente o en frío, y piezas para cementar | Hasta 0.25 % |
| Cinceles y cuchillas de cizalla | 0.75 a 0.90 % |
| Navajas de afeitar | 1.10 a 1.40 % |

El cincel recibe martillazos y la navaja casi no recibe golpes. Por eso la navaja puede llevar más carbono y quedarse con el filo.

## Cuando hay prisa

El mapa supone que el carbono tiene tiempo de moverse. Si la austenita se mete en agua, no lo tiene: queda atrapado, la red del hierro se estira para hacerle lugar y sale martensita, muy dura y muy frágil. Con 0.8 % de carbono empieza a formarse cerca de los 220 °C y sigue hasta la temperatura ambiente, donde suele quedar un poco de austenita[@digges].

Un cincel templado y sin más tratamiento se astilla al primer golpe. Por eso después se calienta un poco, para que parte del carbono salga y el metal recupere tenacidad. A eso se le llama revenido.

## Más allá del 2.11 %

El hierro puro funde a 1538 °C. Con 4.3 % de carbono, a 1148 °C: casi 400 menos. Gracias a eso un alto horno puede soltar hierro líquido, que sale con 3.5 a 4.5 % de carbono[@iima], y las piezas de forma complicada se vacían en hierro fundido.

El precio también se lee en el mapa. Si el carbono de una fundición con 3.5 % se queda como cementita, la palanca da un 52 %: más de la mitad del metal es cementita. Eso es hierro blanco, duro, quebradizo y muy difícil de maquinar[@cambridge].

Con silicio y enfriamiento lento el carbono sale como grafito, y queda hierro gris. Entre las láminas hay un buen acero perlítico, pero cada lámina trabaja como una grieta[@foll]. Por eso se recomienda cargarlo a solo un cuarto de su resistencia[@cambridge]. Un poco de magnesio cambia las láminas por esferas y el hierro se vuelve tenaz[@cambridge]. La norma europea de tapas de alcantarilla acepta las dos clases[@en124].

Hay entonces dos mapas casi iguales:

| | Con cementita | Con grafito |
| Eutectoide | 727 °C y 0.77 % | 738 °C y 0.68 % |
| Eutéctico | 1148 °C y 4.30 % | 1154 °C y 4.26 % |
| Máximo de la austenita | 2.11 % | 2.08 % |
^ Valores de Chipman. La cementita es metaestable: con tiempo suficiente termina en grafito.

## Cuando hay silicio

Un arrabio de fundición trae silicio y algo de fósforo, y los dos corren el eutéctico hacia la izquierda. Se corrige con el carbono equivalente[@cambridge]:

$$ CE = \text{C} + \frac{\text{Si} + \text{P}}{3} $$

Con 4.0 % de carbono, 2.0 % de silicio y 0.1 % de fósforo da 4.7. En el mapa de dos elementos ese hierro parece quedar antes del eutéctico, y en realidad ya lo pasó.

## Lo que el mapa calla

- El tiempo. La martensita no aparece en ninguna zona, y es de lo que está hecho casi todo el acero que corta.
- La forma. Dice cuánta cementita hay, pero no si está en láminas o en bolitas, y eso cambia mucho al acero.
- Los demás elementos. El manganeso, el cromo y el níquel mueven todas las líneas.
- La edición. Otros cursos usan 0.76, 0.022 y 2.14 %[@uw]. La diferencia no importa en el taller, pero en una misma cuenta no conviene mezclar series.

## Ejercicios

?? Un acero con 0.20 % de carbono se enfría despacio hasta 700 °C. ¿Cuánta perlita tiene? ¿Y cuánta cementita en total, si se usa el 0.0218 % para la ferrita?
=> (0.20 − 0.0218) / (0.77 − 0.0218) = 23.8 % de perlita. (0.20 − 0.0218) / (6.69 − 0.0218) = 2.7 % de cementita.

?? Al microscopio, un acero sin identificar muestra 70 % de perlita y 30 % de ferrita. ¿Cuánto carbono tiene?
=> 0.0218 + 0.70 × (0.77 − 0.0218) = 0.55 %. Puede ser un 1055.

?? Una lima lleva 1.2 % de carbono. ¿Cuánta cementita suelta antes de llegar a 727 °C y dónde queda?
=> (1.2 − 0.77) / (6.69 − 0.77) = 7.3 %. Queda en los bordes de los granos, como una red, y por esa red se rompe.
`,
  en: String.raw`
Rebar tie wire bends, twists and holds a knot. A gray iron manhole cover, if it falls off a truck, breaks. Both are almost pure iron. What sets them apart is carbon: 0.1% or less in the wire, between 2 and 4% in the cover[@cambridge].

The map that explains the difference is called the iron-carbon diagram. Here is the one John Chipman published in 1972, drawn from his tables[@chipman].

## How to read it

To the right there is more carbon; upwards, more heat. Each area tells which phases remain if the metal is given all the time it asks for.

{{mapa}}

Four names are enough to start. **Ferrite** is almost pure iron: at 727 °C it accepts 0.0218% carbon, and less as it cools. **Austenite** appears when hot and accepts up to 2.11%, almost a hundred times more. **Cementite** is a compound, Fe₃C, with 6.69% carbon, hard and brittle. The fourth is the liquid.

When austenite cools it has to let go of the carbon that no longer fits, and that is where the steel gets its character.

| Point | Temperature | Carbon | What happens on cooling |
| Eutectoid | 727 °C | 0.77% | Austenite splits into layers of ferrite and cementite: that is pearlite |
| Austenite maximum | 1148 °C | 2.11% | Border between steels and cast irons |
| Eutectic | 1148 °C | 4.30% | The liquid turns solid all at once: that is ledeburite |
| Pure iron | 1538 °C | 0% | It solidifies |

## The lever rule

In an area with two phases the map also gives the amounts. Draw a horizontal line at the temperature you care about. Its ends tell how much carbon each phase has, and the steel sits in between, like the support of a seesaw.

{{palanca}}

The pan closer to the support needs more weight to balance. That is why the amount of each phase is measured with the opposite arm. For a steel with 0.40% carbon, just above 727 °C:

$$ \text{ferrite} = \frac{0.77 - 0.40}{0.77 - 0.0218} = 0.495 $$

The rest is austenite with 0.77%, and below 727 °C it turns into pearlite. The steel ends up with 49.5% ferrite and 50.5% pearlite. Behind the lever there is a mass balance: the carbon in the two parts has to add up to the carbon in the steel.

## What carbon buys

More carbon is more pearlite, and pearlite comes loaded with layers of cementite.

{{resistencia}}

From 1015 to 1060 steel, pearlite goes from 17 to 77%. Strength almost doubles, from 421 to 814 MPa, and elongation drops from 39 to 17%[@thomas]. In this series, every ten more points of pearlite add about 65 MPa (my own calculation).

That rule is how a steel gets chosen for each job. A handbook from the US National Bureau of Standards splits plain carbon steels like this[@digges]:

| What for | Carbon |
| Hot- or cold-worked parts, and parts for carburizing | Up to 0.25% |
| Chisels and shear blades | 0.75 to 0.90% |
| Razors | 1.10 to 1.40% |

A chisel gets hammered and a razor hardly takes any blows. That is why the razor can carry more carbon and keep its edge.

## In a hurry

The map assumes that carbon has time to move. If austenite goes into water, it does not: carbon gets trapped, the iron lattice stretches to make room for it, and the result is martensite, very hard and very brittle. With 0.8% carbon it starts to form near 220 °C and keeps forming down to room temperature, where a little austenite is usually left[@digges].

A chisel that is quenched and left like that chips at the first blow. So afterwards it is heated a little, to let some of the carbon out and give the metal its toughness back. That is called tempering.

## Beyond 2.11%

Pure iron melts at 1538 °C. With 4.3% carbon, at 1148 °C: almost 400 less. Thanks to that a blast furnace can pour liquid iron, which comes out with 3.5 to 4.5% carbon[@iima], and parts with complicated shapes are cast in iron.

The price can also be read on the map. If the carbon in a cast iron with 3.5% stays as cementite, the lever gives 52%: more than half of the metal is cementite. That is white iron: hard, brittle and very difficult to machine[@cambridge].

With silicon and slow cooling the carbon comes out as graphite, and the result is gray iron. Between the flakes there is good pearlitic steel, but each flake works like a crack[@foll]. That is why the advice is to load it to only a quarter of its strength[@cambridge]. A little magnesium turns the flakes into spheres and the iron becomes tough[@cambridge]. The European standard for manhole covers accepts both kinds[@en124].

So there are two maps, almost the same:

| | With cementite | With graphite |
| Eutectoid | 727 °C and 0.77% | 738 °C and 0.68% |
| Eutectic | 1148 °C and 4.30% | 1154 °C and 4.26% |
| Austenite maximum | 2.11% | 2.08% |
^ Values from Chipman. Cementite is metastable: given enough time it ends up as graphite.

## When there is silicon

Foundry iron carries silicon and some phosphorus, and both push the eutectic to the left. It is corrected with the carbon equivalent[@cambridge]:

$$ CE = \text{C} + \frac{\text{Si} + \text{P}}{3} $$

With 4.0% carbon, 2.0% silicon and 0.1% phosphorus it gives 4.7. On the two-element map that iron seems to sit before the eutectic, when it has already gone past it.

## What the map keeps quiet about

- Time. Martensite does not appear in any area, and it is what almost all the steel that cuts is made of.
- Shape. It tells how much cementite there is, but not whether it comes in layers or in little balls, and that changes the steel a lot.
- The other elements. Manganese, chromium and nickel move every line.
- The edition. Other courses use 0.76, 0.022 and 2.14%[@uw]. The difference does not matter in the workshop, but it is better not to mix series in one calculation.

## Exercises

?? A steel with 0.20% carbon is cooled slowly to 700 °C. How much pearlite does it have? And how much cementite in total, using 0.0218% for the ferrite?
=> (0.20 − 0.0218) / (0.77 − 0.0218) = 23.8% pearlite. (0.20 − 0.0218) / (6.69 − 0.0218) = 2.7% cementite.

?? Under the microscope, an unidentified steel shows 70% pearlite and 30% ferrite. How much carbon does it have?
=> 0.0218 + 0.70 × (0.77 − 0.0218) = 0.55%. It could be a 1055.

?? A file has 1.2% carbon. How much cementite does it release before reaching 727 °C, and where does it stay?
=> (1.2 − 0.77) / (6.69 − 0.77) = 7.3%. It stays at the edges of the grains, like a net, and that net is where it breaks.
`,
};
export default nota;
