// Nota: un alto horno por dentro.
import { useRef, useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { COLOR, Dato, Deslizador, Figura, Leyenda } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano, { trazo as unir, type Escalas } from '../Plano';

type Dos = { es: string; en: string };
const trazo = (p: [number, number][], X: Escalas['X'], Y: Escalas['Y']) => unir(p.map(([a, b]) => [X(a), Y(b)]));

// --- Figura 1: el viaje de un pellet --------------------------------------------------------------------
/** Kukioka 4 apagado: a qué profundidad estaba cada temperatura. °C, m a medio radio, m en el eje. */
const ISO: [number, number, number][] = [
  [100, 0, 0], [300, 2.9, 1.4], [480, 4, 2], [730, 6.2, 4.8], [940, 10.8, 9.2], [1000, 13.8, 11.8], [1100, 17.8, 14],
  [1200, 19.5, 14.7], [1300, 21.1, 15.5], [1400, 22.8, 19.8], [1500, 23.5, 20.6],
];
const TOBERAS = 23.6, PISO = 27.4, PARES = 14, PASO = TOBERAS / PARES;
/** Entre el eje y medio radio se interpola; de ahí a la pared el dibujo supone que la zona vuelve a subir. */
const hondo = (i: number, r: number) => ISO[i][2] + (ISO[i][1] - ISO[i][2]) * Math.sin(Math.PI * Math.min(1, Math.abs(r))) ** 2;
function gradosEn(d: number, r: number) {
  for (let i = 1; i < ISO.length; i++) {
    const b = hondo(i, r);
    if (d <= b) { const a = hondo(i - 1, r); return ISO[i - 1][0] + ((d - a) / (b - a)) * (ISO[i][0] - ISO[i - 1][0]); }
  }
  return 1500;
}
const anchoEn = (d: number) => (d < 1 ? 0.64 : d < 14 ? 0.64 + (0.36 * (d - 1)) / 13 : d < 17 ? 1 : d < 21 ? 1 - (0.12 * (d - 17)) / 4 : 0.88);

const ETAPA = [
  { color: '#d1603d', x: { es: 'hematita, Fe₂O₃', en: 'hematite, Fe₂O₃' } },
  { color: '#8f7fb5', x: { es: 'magnetita, Fe₃O₄', en: 'magnetite, Fe₃O₄' } },
  { color: '#7fb2ff', x: { es: 'wustita, FeO', en: 'wüstite, FeO' } },
  { color: '#ffffff', x: { es: 'hierro', en: 'iron' } },
];
/** En qué óxido va un punto del pellet: `hondo` es 0 en la cáscara y 1 en el centro. */
const etapa = (T: number, dentro: number, u: number) => (T < 330 + 230 * dentro + 60 * u ? 0 : T < 600 + 270 * dentro + 70 * u ? 1 : T < 880 + 430 * dentro + 80 * u ? 2 : 3);
const PASAJE: { hasta: number; x: Dos }[] = [
  { hasta: 330, x: { es: 'Se seca y se calienta con un gas que ya va de salida.', en: 'It dries and heats up in a gas that is already on its way out.' } },
  { hasta: 600, x: { es: 'La hematita suelta el primer oxígeno y pasa a magnetita. Cualquier gas con algo de CO alcanza.', en: 'Hematite gives up its first oxygen and becomes magnetite. Any gas with some CO is enough.' } },
  { hasta: 900, x: { es: 'La magnetita pasa a wustita, de afuera hacia adentro.', en: 'Magnetite turns into wüstite, from the outside in.' } },
  { hasta: 1005, x: { es: 'Meseta: la carga casi no gana temperatura, y el pellet pasa más de una hora aquí.', en: 'Plateau: the burden barely gains temperature, and the pellet spends over an hour here.' } },
  { hasta: 1100, x: { es: 'El hierro ya forma una cáscara alrededor de la wustita. El CO₂ que sale toca el coque y vuelve a ser CO.', en: 'Iron already forms a shell around the wüstite. The CO₂ that comes out touches the coke and becomes CO again.' } },
  { hasta: 1400, x: { es: 'Zona cohesiva: el pellet se ablanda y se aplasta contra los demás. El gas solo cabe por las capas de coque.', en: 'Cohesive zone: the pellet softens and squashes against the others. Gas only fits through the coke layers.' } },
  { hasta: 9999, x: { es: 'Fundido. El hierro y la escoria gotean entre el coque, que es lo único sólido que queda.', en: 'Molten. Iron and slag drip through the coke, the only solid left.' } },
];

type Trozo = { r: number; f: number; mena: boolean; u: number; cae: number };
type Gas = { r: number; d: number; meta: number; v: number };
function Viaje({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [d, setD] = useState(12);
  const T = gradosEn(d, 0.5);
  const paso = PASAJE.find((p) => T < p.hasta)!;
  const m = useRef({ clave: '', trozos: [] as Trozo[], gas: [] as Gas[], fondo: null as HTMLCanvasElement | null });
  const redonda = Math.round(T / 10) * 10;
  return (
    <Figura
      id="viaje"
      titulo={es ? 'Siete horas dentro del horno' : 'Seven hours inside the furnace'}
      pie={es ? 'Temperaturas de la carga estimadas en el horno Kukioka 4 después de apagarlo y excavarlo, leídas de la gráfica publicada con un margen de 0.3 m [@kanbara]. Hay datos en el eje y a medio radio; hacia la pared el dibujo supone. El perfil y los colores del pellet son un esquema, y la hora sale de repartir siete horas por igual.' : 'Burden temperatures estimated in the Kukioka 4 furnace after it was quenched and excavated, read from the published plot to within 0.3 m [@kanbara]. There is data on the axis and at mid-radius; toward the wall the drawing is an assumption. The profile and the pellet colors are a sketch, and the time comes from spreading seven hours evenly.'}
      datos={<>
        <Dato valor={`${cifra(redonda, 0, lang)} °C`} nombre={es ? 'temperatura de la carga' : 'burden temperature'} />
        <Dato valor={`${cifra((d / TOBERAS) * 7, 1)} h`} nombre={es ? 'desde que entró' : 'since it went in'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Profundidad bajo la línea de carga' : 'Depth below the stock line'} valor={d} min={0.4} max={23.4} paso={0.1} alMover={setD} escrito={`${cifra(d, 1)} m`} />
        <p className="min-h-[4.5em] text-[15px] leading-relaxed text-gray-200" aria-live="polite">{paso.x[lang]}</p>
      </>}
    >
      <Lienzo
        alto={500} altoCel={430}
        aria={es ? `Corte de un alto horno; a ${cifra(d, 1)} metros la carga está a ${redonda} grados` : `Section of a blast furnace; at ${cifra(d, 1)} meters the burden is at ${redonda} degrees`}
        alPunto={(_, y) => setD(Math.round(Math.max(0.4, Math.min(23.4, (y - 14) / ((document.getElementById('figura-viaje')?.querySelector('canvas')?.clientHeight ?? 500) - 24) * PISO)) * 10) / 10)}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const s = m.current;
          const [cx, medio, arr] = [cel ? w * 0.29 : w * 0.27, cel ? w * 0.265 : Math.min(150, w * 0.2), 14];
          const e = (h - 24) / PISO;
          const X = (r: number, z: number) => cx + r * medio * anchoEn(z);
          const Y = (z: number) => arr + z * e;
          const contorno = (c: CanvasRenderingContext2D) => {
            c.beginPath();
            for (let z = 0; z <= PISO; z += 0.4) c.lineTo(X(-1, z), Y(z));
            for (let z = PISO; z >= 0; z -= 0.4) c.lineTo(X(1, z), Y(z));
            c.closePath();
          };
          if (s.clave !== `${w}x${h}`) {
            s.clave = `${w}x${h}`;
            const azar = azarDe(19), cuantos = cel ? 1900 : 3700;
            s.trozos = Array.from({ length: cuantos }, () => { const f = azar() * TOBERAS; return { r: azar() * 1.96 - 0.98, f, mena: (f / PASO) % 1 < 0.52, u: azar(), cae: 0 }; });
            s.gas = Array.from({ length: cel ? 70 : 130 }, () => ({ r: (azar() < 0.5 ? -1 : 1) * (0.7 + azar() * 0.2), d: azar() * TOBERAS, meta: azar() * 1.8 - 0.9, v: 0.8 + azar() * 0.5 }));
            // el calor del horno se pinta una sola vez, columna por columna
            const c = document.createElement('canvas'), p = 2;
            c.width = w * p; c.height = h * p;
            const k = c.getContext('2d')!;
            k.scale(p, p); contorno(k); k.clip();
            const tono: [number, string][] = [[100, '#0c1222'], [480, '#1a1526'], [940, '#3b1a20'], [1100, '#6a2a1a'], [1300, '#a84a18'], [1400, '#d9741f'], [1500, '#f0a03a']];
            for (let x = cx - medio; x < cx + medio; x += 3) {
              const r = (x + 1.5 - cx) / medio;
              const deg = k.createLinearGradient(0, arr, 0, Y(PISO));
              tono.forEach(([grados, color]) => { const i = ISO.findIndex((q) => q[0] === grados); deg.addColorStop(Math.min(1, hondo(i, r) / PISO), color); });
              deg.addColorStop(1, '#f0a03a');
              k.fillStyle = deg; k.fillRect(x, arr, 3.5, h);
            }
            s.fondo = c;
          }
          if (s.fondo) g.drawImage(s.fondo, 0, 0, w, h);
          g.save(); contorno(g); g.clip();
          // la carga, trozo por trozo; las capas llegan inclinadas y se van aplanando
          const lotes: Record<string, [number, number, number][]> = {};
          const R = cel ? 1.9 : 2.3;
          s.trozos.forEach((p) => {
            p.f += dt * 0.42;
            if (p.f > TOBERAS) { p.f -= TOBERAS; p.cae = 0; }
            const z = p.f + 1.7 * (1 - p.f / TOBERAS) * (1 - Math.abs(p.r)) + p.cae;
            const grados = gradosEn(z, p.r);
            if (p.mena && grados >= 1400) { p.cae += quieto ? 0 : dt * 7; if (z < 25) (lotes['#ffe3a6'] ??= []).push([X(p.r, z), Y(z), R * 0.8]); return; }
            if (p.mena) (lotes[ETAPA[etapa(grados, p.u, 0.5)].color] ??= []).push([X(p.r, z), Y(z), R * (grados > 1100 ? 1.35 : 1)]);
            else (lotes['#414d68'] ??= []).push([X(p.r, z), Y(z), R * 1.12]);
          });
          Object.entries(lotes).forEach(([color, de]) => { g.fillStyle = color; g.beginPath(); de.forEach(([x, y, r]) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }); g.fill(); });
          // crisol: escoria encima, arrabio debajo
          g.fillStyle = '#8a6a4a'; g.fillRect(cx - medio, Y(25), medio * 2, e * 0.8);
          g.fillStyle = '#ffb54d'; g.fillRect(cx - medio, Y(25.8), medio * 2, h);
          // las toberas y el gas que sube por el coque
          [-1, 1].forEach((l) => { const [x, y] = [X(l * 0.86, TOBERAS), Y(TOBERAS)]; const luz = g.createRadialGradient(x, y, 1, x, y, cel ? 16 : 26); luz.addColorStop(0, '#fffbe8'); luz.addColorStop(0.4, 'rgba(255,214,120,.9)'); luz.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = luz; g.beginPath(); g.arc(x, y, cel ? 16 : 26, 0, 7); g.fill(); });
          g.fillStyle = 'rgba(255,244,190,.95)'; g.beginPath();
          s.gas.forEach((q) => {
            q.d -= dt * 7.4 * q.v; q.r += (q.meta - q.r) * dt * 0.7 + Math.sin(t * 9 + q.meta * 30) * dt * 0.25;
            if (q.d < 0) { q.d = TOBERAS - 0.2; q.r = (q.meta < 0 ? -1 : 1) * 0.86; }
            const [x, y] = [X(q.r, q.d), Y(q.d)]; g.moveTo(x + 1.3, y); g.arc(x, y, 1.3, 0, 7);
          });
          g.fill();
          // la zona cohesiva, entre 1100 y 1400 °C
          g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.4; g.setLineDash([5, 5]);
          [6, 9].forEach((i) => { g.beginPath(); for (let r = -1; r <= 1.001; r += 0.05) g.lineTo(X(r, hondo(i, r)), Y(hondo(i, r))); g.stroke(); });
          g.setLineDash([]); g.restore();
          g.strokeStyle = 'rgba(255,255,255,.42)'; g.lineWidth = 2; contorno(g); g.stroke();
          // rótulos a la derecha del horno
          g.font = letra(cel ? 12 : 13); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(200,208,224,.95)';
          const nombre = (x: string, z: number) => { const x0 = X(1, z) + 8; g.fillText(x, x0, Y(z)); };
          nombre('1100 °C', 14.2); nombre('1400 °C', 19.6);
          nombre(es ? 'toberas' : 'tuyeres', TOBERAS); nombre(es ? 'crisol' : 'hearth', 26);
          // la lupa: el pellet a esa profundidad
          const [px, py] = [X(0.5, d), Y(d)];
          const [lx, ly, lr] = cel ? [w * 0.79, h * 0.25, w * 0.185] : [w * 0.74, h * 0.46, Math.min(160, w * 0.2)];
          g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.2;
          const giro = Math.atan2(ly - py, lx - px);
          [-1, 1].forEach((l) => { g.beginPath(); g.moveTo(px + Math.cos(giro + (l * Math.PI) / 2) * 6, py + Math.sin(giro + (l * Math.PI) / 2) * 6); g.lineTo(lx + Math.cos(giro + l * 1.75) * lr, ly + Math.sin(giro + l * 1.75) * lr); g.stroke(); });
          g.fillStyle = '#0a0e1b'; g.beginPath(); g.arc(px, py, 7, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.stroke();
          g.save(); g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.clip();
          const calor = Math.max(0, Math.min(1, (T - 500) / 1000));
          g.fillStyle = '#0d1322'; g.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
          g.globalAlpha = calor * 0.75; g.fillStyle = '#b4531b'; g.fillRect(lx - lr, ly - lr, lr * 2, lr * 2); g.globalAlpha = 1;
          const N = cel ? 260 : 560, rp = lr * 0.74, grano = (rp / Math.sqrt(N)) * 0.86, azar = azarDe(4);
          if (T < 1400) {
            const chato = T > 1100 ? 1 - ((T - 1100) / 300) * 0.34 : 1;
            for (let i = 0; i < N; i++) {
              const ro = Math.sqrt((i + 0.5) / N), a = i * 2.39996, u = azar();
              g.fillStyle = ETAPA[etapa(T, 1 - ro, u)].color;
              g.beginPath(); g.arc(lx + (Math.cos(a) * ro * rp) / Math.sqrt(chato), ly + Math.sin(a) * ro * rp * chato, grano, 0, 7); g.fill();
            }
          } else {
            const gotas = 9;
            for (let i = 0; i < gotas; i++) {
              const [x, y] = [lx + (azar() * 1.5 - 0.75) * lr, ly - lr * 1.15 + ((azar() + t * 0.42) % 1) * lr * 2.3], r = lr * (0.07 + azar() * 0.05);
              g.fillStyle = i % 4 === 3 ? '#c69a66' : '#ffe3a6'; g.beginPath(); g.arc(x, y, r, 0, Math.PI); g.quadraticCurveTo(x - r * 0.5, y - r * 1.1, x, y - r * 2.4); g.quadraticCurveTo(x + r * 0.5, y - r * 1.1, x + r, y); g.fill();
            }
          }
          g.restore();
          g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(lx, ly, lr, 0, 7); g.stroke();
          g.textAlign = 'center'; g.fillStyle = 'rgba(200,208,224,.95)'; g.font = letra(cel ? 12.5 : 14);
          g.fillText(T < 1400 ? (es ? 'un pellet a esa altura' : 'a pellet at that level') : (es ? 'gotas de hierro y escoria' : 'drops of iron and slag'), lx, ly + lr + 18);
        }}
      />
      <Leyenda de={[...ETAPA.map((x) => ({ color: x.color, x: x.x[lang], forma: 'punto' as const })), { color: '#46526e', x: es ? 'coque' : 'coke', forma: 'punto' }]} />
    </Figura>
  );
}

// --- Figura 2: el equilibrio con el gas ----------------------------------------------------------------------
const deK = (lnK: number) => 100 / (1 + Math.exp(lnK));
const lnMagnetita = (K: number) => 3.973 * Math.log(K) - 27.24 + 485.7 / K;
const lnWustita = (K: number) => 0.9262 * Math.log(K) - 10.08 + 3218 / K;
/** % de CO, en la mezcla CO + CO₂, que hace falta para que cada óxido suelte su oxígeno. */
export const aHierro = (c: number) => deK(lnWustita(c + 273.15));
export const aWustita = (c: number) => deK(lnMagnetita(c + 273.15));
const directo = (c: number) => deK((lnMagnetita(c + 273.15) + 3 * lnWustita(c + 273.15)) / 4);
const delCoque = (c: number) => { const K = 10 ** (9.171 - 8938 / (c + 273.15)), p = 1.013; return (100 * (-K + Math.sqrt(K * K + 4 * K * p))) / (2 * p); };
const TRIPLE = (() => { let [a, b] = [450, 700]; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (aHierro(m) < aWustita(m)) a = m; else b = m; } return a; })();
/** Horno 5 de Bokaro: profundidad en m, °C y % de CO en la mezcla CO + CO₂. */
const SONDA: [number, number, number][] = [[23.3, 1085, 78.7], [22.4, 1040, 72.8], [21.7, 1035, 66.8], [19, 930, 68], [14.7, 880, 67.2], [13.6, 787, 62.9], [11.9, 544, 53.7], [9.4, 423, 56.2]];
const rango = (f: (c: number) => number, a: number, b: number): [number, number][] => Array.from({ length: 41 }, (_, i) => { const c = a + ((b - a) * i) / 40; return [c, f(c)]; });
const [L_HIERRO, L_WUSTITA, L_DIRECTO, L_COQUE] = [rango(aHierro, TRIPLE, 1100), rango(aWustita, TRIPLE, 1100), rango(directo, 400, TRIPLE), rango(delCoque, 400, 1100)];

function Equilibrio({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [{ c, co }, poner] = useState({ c: 900, co: 50 });
  const estable = c < TRIPLE ? (co > directo(c) ? 'hierro' : 'magnetita') : co > aHierro(c) ? 'hierro' : co > aWustita(c) ? 'wustita' : 'magnetita';
  const nombre = { hierro: { es: 'hierro', en: 'iron' }, wustita: { es: 'wustita', en: 'wüstite' }, magnetita: { es: 'magnetita', en: 'magnetite' } }[estable][lang];
  const pct = (v: number, d = 0) => (es ? `${cifra(v, d)}\u00a0%` : `${cifra(v, d)}%`);
  const mover = (x: number, y: number) => poner({ c: Math.round(Math.max(400, Math.min(1100, x)) / 5) * 5, co: Math.round(Math.max(1, Math.min(99, y))) });
  const falta = c < TRIPLE ? directo(c) : aHierro(c);
  return (
    <Figura
      id="equilibrio"
      titulo={es ? 'Cuánto CO hace falta para llegar a hierro' : 'How much CO it takes to reach iron'}
      pie={es ? 'Equilibrios calculados con las constantes de Usui y otros [@usui] y, para el coque, con un ajuste propio a las tablas del NIST a 1 atm [@janaf]. Los puntos son gas medido con una sonda en el horno 5 de Bokaro, leídos de la gráfica publicada [@jaffarullah]; el número es la profundidad.' : 'Equilibria calculated with the constants of Usui and others [@usui] and, for coke, with my own fit to the NIST tables at 1 atm [@janaf]. The points are gas measured with a probe in furnace 5 at Bokaro, read from the published plot [@jaffarullah]; the number is the depth.'}
      datos={<>
        <Dato valor={nombre} nombre={es ? 'lo que queda con ese gas' : 'what is left in that gas'} />
        <Dato valor={pct(falta)} nombre={es ? `de CO hace falta a ${c} °C` : `CO needed at ${c} °C`} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Temperatura' : 'Temperature'} valor={c} min={400} max={1100} paso={5} alMover={(v) => mover(v, co)} escrito={`${cifra(c, 0, lang)} °C`} />
        <Deslizador nombre={es ? 'CO en la mezcla de CO y CO₂' : 'CO in the mixture of CO and CO₂'} valor={co} min={1} max={99} alMover={(v) => mover(c, v)} escrito={pct(co)} />
      </>}
    >
      <Plano
        x={[400, 1100]} y={[0, 100]} alto={420} altoCel={360} marcasX={[400, 500, 600, 700, 800, 900, 1000, 1100]} marcasY={[0, 20, 40, 60, 80, 100]}
        nombreX={es ? 'temperatura, °C' : 'temperature, °C'} nombreY={es ? 'CO en la mezcla, %' : 'CO in the mixture, %'} alPunto={mover}
        aria={es ? `A ${c} grados y con ${co}\u00a0% de CO queda ${nombre}` : `At ${c} degrees and ${co}% CO, ${nombre} is left`}
      >
        {({ X, Y, arr, aba, cel }) => (
          <>
            <path d={`${trazo([...L_DIRECTO, ...L_HIERRO], X, Y)}L${X(1100)},${arr}L${X(400)},${arr}Z`} fill="#fff" fillOpacity={0.13} />
            <path d={`${trazo(L_HIERRO, X, Y)}${trazo([...L_WUSTITA].reverse(), X, Y).replace('M', 'L')}Z`} fill="#7fb2ff" fillOpacity={0.3} />
            <path d={`${trazo([...L_DIRECTO, ...L_WUSTITA], X, Y)}L${X(1100)},${aba}L${X(400)},${aba}Z`} fill="#8f7fb5" fillOpacity={0.32} />
            <path d={trazo([...L_DIRECTO, ...L_HIERRO], X, Y)} fill="none" stroke="#fff" strokeWidth={2.6} />
            <path d={trazo(L_WUSTITA, X, Y)} fill="none" stroke="#7fb2ff" strokeWidth={2.4} />
            <path d={trazo(L_COQUE, X, Y)} fill="none" stroke={COLOR.gris} strokeWidth={2} strokeDasharray="3 6" />
            <text x={X(cel ? 500 : 480)} y={Y(82)} textAnchor="middle" className="fill-white text-[15px] font-semibold">{es ? 'Hierro' : 'Iron'}</text>
            <text x={X(1010)} y={Y(36)} textAnchor="middle" className="fill-white text-[15px] font-semibold">{es ? 'Wustita' : 'Wüstite'}</text>
            <text x={X(760)} y={Y(11)} textAnchor="middle" className="fill-white text-[15px] font-semibold">{es ? 'Magnetita' : 'Magnetite'}</text>
            <text x={X(cel ? 758 : 742)} y={Y(93)} textAnchor={cel ? 'start' : 'end'} className="fill-gray-300 text-[13px]">{cel ? '' : es ? 'equilibrio con el coque' : 'equilibrium with coke'}</text>
            <path d={trazo(SONDA.map(([, a, b]) => [a, b] as [number, number]), X, Y)} fill="none" stroke={COLOR.naranja} strokeWidth={2} strokeOpacity={0.8} />
            {SONDA.map(([z, a, b], i) => (
              <g key={z}>
                <circle cx={X(a)} cy={Y(b)} r={5} fill={COLOR.naranja} stroke="#0a0e1b" strokeWidth={2} />
                {(!cel ? i !== 1 && i !== 2 : i === 0 || i === 4 || i === 7) && <text x={X(a) + (i === 0 ? -8 : 0)} y={Y(b) + (i === 0 ? -9 : i > 5 ? -11 : 20)} textAnchor={i === 0 ? 'end' : i === 7 && cel ? 'start' : 'middle'} className="fill-gray-200 text-[12.5px]">{cifra(z, 1)} m</text>}
              </g>
            ))}
            <path d={`M${X(c)},${aba}V${Y(co)}`} stroke="#fff" strokeOpacity={0.4} strokeDasharray="2 5" />
            <circle cx={X(c)} cy={Y(co)} r={9} fill={COLOR.azul} stroke="#fff" strokeWidth={2.5} />
          </>
        )}
      </Plano>
      <Leyenda de={[{ color: COLOR.azul, x: es ? 'tu gas (arrástralo)' : 'your gas (drag it)', forma: 'punto' }, { color: COLOR.naranja, x: es ? 'gas medido, Bokaro' : 'measured gas, Bokaro', forma: 'punto' }, { color: COLOR.gris, x: es ? 'equilibrio con el coque' : 'equilibrium with coke' }]} />
    </Figura>
  );
}

// --- Figura 3: frente a la tobera ------------------------------------------------------------------------------
const llama = (viento: number, oxigeno: number, carbon: number) => 1489 + 0.82 * viento - 5.705 * 15 + 52.778 * oxigeno - 1.81 * carbon;
type Pieza = { a: number; ro: number; r: number; u: number; vida: number };
function Llama({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [viento, setViento] = useState(1150);
  const [oxigeno, setOxigeno] = useState(3);
  const [carbon, setCarbon] = useState(150);
  const [caudal, setCaudal] = useState(4600);
  const T = Math.round(llama(viento, oxigeno, carbon) / 5) * 5;
  const bien = T >= 1900 && T <= 2300;
  const v = caudal <= 4000 ? 2.3 + (caudal - 3000) * 0.0002 : 2.5 + ((caudal - 4000) / 2200) * 11.1;
  const m = useRef({ azar: azarDe(12), piezas: [] as Pieza[], cama: null as HTMLCanvasElement | null, clave: '' });
  return (
    <Figura
      id="llama"
      titulo={es ? 'La cueva frente a la tobera' : 'The cave in front of the tuyere'}
      pie={es ? 'Temperatura de la llama con la regla empírica del texto y 15 g de agua por metro cúbico de viento; lo habitual va de 1900 a 2300 °C [@mousa]. La velocidad del coque se interpola entre las tres medidas de Kimitsu 3 [@kase]. El movimiento va unas quince veces más lento que el real y el tamaño de la cueva es aproximado.' : 'Flame temperature from the empirical rule in the text, with 15 g of water per cubic meter of blast; the usual range is 1900 to 2300 °C [@mousa]. Coke speed is interpolated between the three measurements at Kimitsu 3 [@kase]. The motion is about fifteen times slower than the real one and the size of the cave is approximate.'}
      datos={<>
        <Dato valor={<>{bien ? '✓ ' : '✕ '}{cifra(T, 0, lang)} °C</>} nombre={bien ? (es ? 'llama, dentro de lo habitual' : 'flame, within the usual range') : T > 2300 ? (es ? 'llama, demasiado caliente' : 'flame, too hot') : (es ? 'llama, demasiado fría' : 'flame, too cold')} tono={bien ? 'bien' : 'mal'} />
        <Dato valor={`${cifra(v, 1)} m/s`} nombre={es ? 'velocidad del coque' : 'coke speed'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Temperatura del viento' : 'Blast temperature'} valor={viento} min={900} max={1250} paso={10} alMover={setViento} escrito={`${cifra(viento, 0, lang)} °C`} />
        <Deslizador nombre={es ? 'Oxígeno añadido al viento' : 'Oxygen added to the blast'} valor={oxigeno} min={0} max={8} paso={0.5} alMover={setOxigeno} escrito={es ? `${cifra(oxigeno, 1)}\u00a0%` : `${cifra(oxigeno, 1)}%`} />
        <Deslizador nombre={es ? 'Carbón molido por 1000 m³ de viento' : 'Pulverized coal per 1000 m³ of blast'} valor={carbon} min={0} max={220} paso={5} alMover={setCarbon} escrito={`${carbon} kg`} />
        <Deslizador nombre={es ? 'Caudal de viento' : 'Blast volume'} valor={caudal} min={3000} max={6200} paso={100} alMover={setCaudal} escrito={`${cifra(caudal, 0, lang)} m³/min`} />
      </>}
    >
      <Lienzo
        alto={380} altoCel={290}
        aria={es ? `Trozos de coque dando vueltas frente a la tobera con la llama a ${T} grados` : `Coke lumps circling in front of the tuyere with the flame at ${T} degrees`}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const s = m.current, { azar } = s;
          const esc = cel ? 130 : 300;                                  // px por metro
          const boca = cel ? 42 : 92, cy = h * 0.58;
          const fondo = (0.95 + ((caudal - 3000) / 3200) * 0.75) * esc;
          const [a, b, cx] = [fondo / 2, Math.min(h * 0.36, fondo * 0.36), boca + fondo / 2 + 4];
          const r0 = cel ? 4.2 : 6;
          if (s.clave !== `${w}x${h}`) {
            s.clave = `${w}x${h}`;
            // la cama de coque, apretada y quieta
            const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
            const k = c.getContext('2d')!, z = azarDe(33); k.scale(2, 2);
            for (let y = 0; y < h + 9; y += r0 * 1.62) for (let x = -5; x < w + 9; x += r0 * 1.9) { k.fillStyle = ['#262e40', '#2e3850', '#1f2738'][Math.floor(z() * 3)]; k.beginPath(); k.arc(x + z() * 5, y + z() * 4, r0 * (0.85 + z() * 0.4), 0, 7); k.fill(); }
            s.cama = c;
            s.piezas = Array.from({ length: cel ? 60 : 105 }, () => ({ a: azar() * 7, ro: 0.42 + azar() * 0.56, r: r0 * (0.7 + azar() * 0.5), u: azar(), vida: azar() }));
          }
          if (s.cama) g.drawImage(s.cama, 0, 0, w, h);
          const calor = Math.max(0, Math.min(1, (T - 1700) / 800));
          const mezcla = (p: number[], q: number[]) => p.map((x, i) => Math.round(x + (q[i] - x) * calor)).join(',');
          const [fuego, brasa] = [mezcla([255, 150, 62], [255, 240, 214]), mezcla([196, 74, 22], [255, 170, 84])];
          const halo = g.createRadialGradient(cx, cy, 4, cx, cy, a * 1.75);
          halo.addColorStop(0, `rgba(${fuego},1)`); halo.addColorStop(0.42, `rgba(${brasa},.95)`); halo.addColorStop(0.66, `rgba(${brasa},.4)`); halo.addColorStop(1, `rgba(${brasa},0)`);
          g.fillStyle = halo; g.fillRect(0, 0, w, h);
          g.fillStyle = `rgba(${fuego},.92)`; g.beginPath(); g.ellipse(cx, cy, a, b, 0, 0, 7); g.fill();
          // el chorro de viento, con el carbón molido adentro
          g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.5; g.beginPath();
          for (let i = 0; i < 16; i++) { const x = boca + ((i / 16 + t * (0.9 + v * 0.11)) % 1) * fondo * 0.8, y = cy + b * 0.2 + ((i * 7.3) % 1 - 0.5) * 20; g.moveTo(x, y); g.lineTo(x + 16 + v * 1.4, y); }
          g.stroke();
          g.fillStyle = 'rgba(30,24,28,.85)'; g.beginPath();
          for (let i = 0; i < carbon * (cel ? 0.4 : 0.75); i++) { const u = (i * 0.618 + t * (0.7 + v * 0.07)) % 1; if (u > 0.55) continue; const x = boca + u * fondo, y = cy + b * 0.2 + Math.sin(i * 12.9) * (5 + u * 34); g.moveTo(x + 1.3, y); g.arc(x, y, 1.3, 0, 7); }
          g.fill();
          // los trozos: van con el chorro, suben al fondo y vuelven por arriba
          s.piezas.forEach((p) => {
            p.vida += dt * 0.1;
            if (p.vida > 1) { p.vida = 0; p.a = 1.1 + azar() * 1.2; p.ro = 0.55 + azar() * 0.42; }
            p.a += (dt * v * esc) / 15 / Math.max(30, p.ro * (a + b) * 0.5);
            const chico = 1 - p.vida * 0.62, temblor = quieto ? 0 : Math.sin(t * 13 + p.u * 40) * 1.2;
            const [x, y] = [cx + Math.cos(p.a) * a * p.ro + temblor, cy - Math.sin(p.a) * b * p.ro];
            g.fillStyle = p.u < 0.36 ? '#7a3315' : '#b9521d'; g.strokeStyle = 'rgba(60,20,8,.6)'; g.lineWidth = 1;
            g.beginPath(); for (let k = 0; k < 6; k++) { const an = p.a * 2 + (k * Math.PI) / 3, r = p.r * chico * (0.85 + ((k * 37 + p.u * 90) % 10) / 32); g.lineTo(x + Math.cos(an) * r, y + Math.sin(an) * r); } g.closePath(); g.fill(); g.stroke();
          });
          // la pared y la tobera
          g.fillStyle = '#101728'; g.fillRect(0, 0, boca - 14, h); g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(boca - 14, 0); g.lineTo(boca - 14, h); g.stroke();
          const y = cy + b * 0.2;
          g.fillStyle = '#c98a56'; g.beginPath(); g.moveTo(0, y - 26); g.lineTo(boca + 6, y - 17); g.lineTo(boca + 6, y + 17); g.lineTo(0, y + 26); g.fill();
          g.fillStyle = '#ffe9c4'; g.beginPath(); g.moveTo(0, y - 14); g.lineTo(boca + 6, y - 10); g.lineTo(boca + 6, y + 10); g.lineTo(0, y + 14); g.fill();
          // la regla de un metro
          g.fillStyle = 'rgba(8,11,21,.8)'; g.beginPath(); g.roundRect(w - esc * 1 - 34, h - 40, esc + 22, 32, 10); g.fill();
          g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(w - esc - 23, h - 18); g.lineTo(w - 23, h - 18); g.stroke();
          g.fillStyle = '#fff'; g.font = letra(12.5, 600); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('1 m', w - 23 - esc / 2, h - 24);
        }}
      />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { viaje: Viaje, equilibrio: Equilibrio, llama: Llama },
  fuentes: {
    kanbara: { quien: 'Kanbara, K. y otros', anio: '1977', titulo: 'Dissection of Blast Furnaces and Their Internal State, Transactions ISIJ 17(7)', url: 'https://doi.org/10.2355/isijinternational1966.17.371' },
    zhang: { quien: 'Zhang, W.', anio: '2016', titulo: 'A Review on the Dissection of Quenched Blast Furnaces, Spanning from the Early 1950s to the 1970s, Processes 4(4), 36', url: 'https://doi.org/10.3390/pr4040036' },
    carpenter: { quien: 'Carpenter, A. M.', anio: '2006', titulo: 'Use of PCI in blast furnaces, IEA Clean Coal Centre', url: 'https://www.sustainable-carbon.org/wp-content/uploads/dlm_uploads/reports/Combustion/use-of-pci-in-blast-furnaces-ccc-116.pdf' },
    satyendra: { quien: 'Satyendra', anio: '2022', titulo: 'Important aspects of design of Blast Furnace and associated ancillary equipments, IspatGuru', url: 'https://web.archive.org/web/20260819210113/https://www.ispatguru.com/important-aspects-of-design-of-blast-furnace-and-associated-ancillary-equipments/' },
    serizawa: { quien: 'Serizawa, M. y otros', anio: '1958', titulo: 'Determination of Gas Transit Time by Radio-Active Tracer Radon in a Driving 1,000 Ton Blast-Furnace, Tetsu-to-Hagané 44(11), en japonés', url: 'https://doi.org/10.2355/tetsutohagane1955.44.11_1251' },
    naito: { quien: 'Naito, M.', anio: '2006', titulo: 'Development of Ironmaking Technology, Nippon Steel Technical Report 94', url: 'https://www.nipponsteel.com/en/tech/report/nsc/pdf/n9402.pdf' },
    usui: { quien: 'Usui, T. y otros', anio: '1994', titulo: 'Kinetic Analysis on Gaseous Reduction of Agglomerates, Part 1, Tetsu-to-Hagané 80(6), en japonés', url: 'https://doi.org/10.2355/tetsutohagane1955.80.6_431' },
    janaf: { quien: 'NIST', anio: '1998', titulo: 'NIST-JANAF Thermochemical Tables, C-093 y C-095', url: 'https://doi.org/10.18434/T42S31' },
    jaffarullah: { quien: 'Jaffarullah, R. y otros', anio: '2008', titulo: 'Reduction and Degradation Behaviour of Sinter under Simulated Vertical Probe Trial Condition, ISIJ International 48(7)', url: 'https://doi.org/10.2355/isijinternational.48.918' },
    kase: { quien: 'Kase, M. y otros', anio: '1982', titulo: 'Analysis of Coke Behaviour in Raceway Using Endoscope and High-speed Camera, Transactions ISIJ 22(10)', url: 'https://doi.org/10.2355/isijinternational1966.22.811' },
    mousa: { quien: 'Mousa, E. A.', anio: '2019', titulo: 'Modern Blast Furnace Ironmaking Technology: Potentials to Meet the Demand of High Hot Metal Production and Lower Energy Consumption, Metallurgical and Materials Engineering 25(2)', url: 'https://doi.org/10.30544/414' },
    nippon: { quien: 'Nippon Steel', anio: '2024', titulo: 'Establishment of technology to reduce CO₂ emissions in blast furnaces using hydrogen', url: 'https://www.nipponsteel.com/en/news/20241220_100.html' },
    nedo: { quien: 'NEDO', anio: '2026', titulo: 'Visita al proyecto de hidrógeno en la siderurgia (GREINS), en japonés', en: 'Visit to the hydrogen steelmaking project (GREINS), in Japanese', url: 'https://www.nedo.go.jp/ugoki/ZZ_101512.html' },
    hyakkei: { quien: 'Nippon Steel', anio: '2026', titulo: 'Planta de Kimitsu, serie de reportajes de la empresa, en japonés', en: 'Kimitsu area, a series of company reports, in Japanese', url: 'https://www.nipponsteel.com/newsroom/stories/technology/20260529_100.html' },
    fan: { quien: 'Fan, X. y otros', anio: '2021', titulo: 'Comprehensive Research about Critical Interaction Region Named Cohesive Zone in Series of Dissected Blast Furnaces, ISIJ International 61', url: 'https://doi.org/10.2355/isijinternational.ISIJINT-2020-693' },
  },
  es: String.raw`
En 1968 una siderúrgica japonesa apagó de golpe el horno 5 de Higashida para abrirlo[@kanbara]. Cortaron el viento, sacaron el gas, lo inundaron por la boca y después bajaron excavando, nivel por nivel, como se excava una tumba antigua. Querían ver cómo está acomodado un alto horno mientras trabaja, cosa que hasta entonces se había visto sobre todo en hornos experimentales[@zhang].

Repitieron con Hirohata 1 y con Kukioka 4. En unos diez años se abrieron más de una docena de hornos, entre industriales y experimentales[@zhang]. Buena parte de lo que hoy se dibuja dentro de un alto horno viene de esas excavaciones.

## Un horno cortado por la mitad

Lo primero que se vio fue orden. El mineral y el coque se cargan por turnos, y las capas seguían ahí, una encima de otra, contables, hasta la altura donde el mineral se funde. Al bajar se adelgazaban y se iban poniendo horizontales[@kanbara].

{{viaje}}

A medio radio, los primeros 11 m llevan la carga hasta 940 °C. Los tres siguientes apenas le suman 60 °C. A una meseta así se le llama zona de reserva térmica: el gas y la carga van casi a la misma temperatura y queda poco calor por entregar. Se explicaba con dos reacciones que se compensan, una que suelta calor y otra que lo gasta. Los autores de la disección dudaban de que aquí fuera así, porque en esa zona la reducción avanzaba despacio[@kanbara].

Más abajo está lo que hizo famosas a las disecciones. Hacia 1100 °C el mineral se ablanda, y entre 1400 y 1500 °C termina de fundirse[@kanbara]. En medio queda la zona cohesiva: capas de mineral pastoso, casi cerradas al gas, separadas por rendijas de coque. Todo el gas que viene de abajo tiene que salir por esas rendijas. En Hirohata la zona tenía forma de V invertida y en Kukioka, de W.

Debajo de ella lo único sólido es el coque, que hace tres trabajos a la vez: da el gas que reduce, da calor y sostiene la columna mientras el gas y los líquidos se cruzan entre sus trozos[@carpenter]. El carbón molido que se inyecta por las toberas ayuda con los dos primeros. El tercero solo lo hace el coque, y ahí está el límite de cuánto se puede reemplazar.

## El fondo

Las gotas caen sobre un montón de coque casi quieto que se llama hombre muerto. Un trozo puede pasar ahí días o semanas[@carpenter]; en Higashida ese coque estaba flotando en el arrabio[@kanbara]. La escoria, más liviana, queda encima del metal. Los dos salen por la piquera entre 8 y 11 veces al día[@satyendra].

## Cinco segundos contra siete horas

La carga tarda entre 6 y 8 horas en bajar[@carpenter]. El gas hace el camino contrario en segundos. En 1956 lo cronometraron en Hirohata: soltaron radón, que es radiactivo, junto con el viento y lo esperaron en la boca. Tardó 4.1 s por el centro y 6.1 s pegado a la pared[@serizawa].

En ese rato el gas calienta la carga, le quita oxígeno y sale a menos de 250 °C[@naito]. Mientras un pellet baja, el gas del horno se cambia unas cinco mil veces (cálculo propio).

## Quién le quita el oxígeno al hierro

El óxido de hierro suelta su oxígeno por escalones:

$$ \text{Fe}_2\text{O}_3 \to \text{Fe}_3\text{O}_4 \to \text{FeO} \to \text{Fe} $$

En cada uno, el CO del gas se lleva un átomo de oxígeno y sale convertido en CO₂. Que el escalón ocurra depende de la temperatura y de cuánto CO quede. El primero es casi gratis, porque basta una traza. El último es el caro: a 900 °C la wustita solo pasa a hierro si al menos el 69 % de la mezcla de CO y CO₂ es CO[@usui].

{{equilibrio}}

Los puntos naranja son de un horno trabajando. Una sonda bajó por el horno 5 de Bokaro, en la India, y midió el gas a cada profundidad[@jaffarullah]. A 14.7 m el gas estaba a 880 °C con 67 % de CO, y el equilibrio pide 68. Ya le había sacado a la wustita todo el oxígeno que podía.

Esa frontera explica por qué del horno sale gas que todavía arde. Los hornos grandes convierten en CO₂ entre el 46 y el 55 % de su CO[@naito]; el resto se quema en las estufas y en la planta de fuerza.

La línea punteada es la del coque. Por encima de unos 900 °C, el CO₂ que acaba de formarse toca el carbono y vuelve a ser CO[@carpenter]. El gas queda listo para otro escalón, a costa de coque y de calor.

## Frente a la tobera

El viento entra a más de 1000 °C y a unos 200 m/s, empuja el coque y abre una cueva de entre 0.7 y 2 m[@carpenter]. En Kimitsu 3 la filmaron por la tobera a 3000 cuadros por segundo. Con 3000 m³ de viento por minuto los trozos volaban a 2.3 m/s, con 4000 a 2.5 y con 6200 a 13.6. Cada segundo entraban a la cueva entre 103 y 272 trozos y solo unas decenas se quemaban. Los demás seguían dando vueltas[@kase].

{{llama}}

La temperatura de la llama no se mide directamente, se calcula. Una de las reglas en uso es esta[@mousa]:

$$ T = 1489 + 0.82 \, V - 5.705 \, H + 52.778 \, O - 1.81 \, C $$

V es la temperatura del viento en °C; H, los gramos de agua por metro cúbico; O, el oxígeno añadido en %; y C, los kilos de carbón por cada 1000 m³. El carbón enfría la llama y el oxígeno la calienta. Por eso se suben juntos.

## Cambiar el carbono por hidrógeno

El hidrógeno también arranca oxígeno, y lo que sale es agua. En un horno de prueba de 12 m³, Nippon Steel ha bajado el CO₂ un 22 % en 2022, un 33 % en 2023 y un 43 % en 2024[@nippon]. En marzo de 2026 llegó al 45 %[@nedo].

El problema es el calor. Reducir con hidrógeno lo absorbe, y hay que traerlo de otra parte, así que el gas se inyecta caliente[@nippon]. Falta verlo a tamaño real: lo que en mayo de 2026 montaban en Kimitsu 2, de 4500 m³, es para inyectar hidrógeno sin calentar[@hyakkei].

## Lo que hay que leer con cuidado

- El agua que apagó los hornos japoneses pudo volver a oxidar el material, y la reducción pudo seguir un rato después del corte. Lo advierten los propios autores[@kanbara]. El horno experimental de Luleå, en Suecia, se apaga con nitrógeno, y ahí las reacciones se detienen en cerca de un minuto[@fan].
- La primera figura es de un horno y el gas de la segunda es de otro. Encimarlos daría un gas más frío que la carga.
- Los valores los leí de gráficas publicadas, así que traen el error de leer una gráfica.
- La regla de la llama es un ajuste a datos de planta. Sirve para comparar un día con otro.

Para ver todo esto andando está [el juego del alto horno](/juegos/alto-horno). Las cuentas de cuánto entra y cuánto sale están en [el balance de carga](/notas/balance-de-carga).

## Ejercicios

?? Un pellet pasa mucho tiempo a 800 °C en un gas con 60 % de CO, contando solo CO y CO₂. ¿Qué queda de él?
=> Wustita. A esa temperatura la magnetita pide 28 % de CO para pasar a wustita, y la wustita pide 65 % para pasar a hierro. Con 60 % solo alcanza para lo primero.

?? De la boca a las toberas hay 23.6 m. La carga los baja en 7 horas y el gas los sube en 5 segundos. ¿A qué velocidad va cada uno?
=> La carga, a 3.4 m por hora, menos de un milímetro por segundo. El gas, a 4.7 m/s. Son unas 5000 veces de diferencia.

?? Un horno quiere inyectar 50 kg más de carbón por cada 1000 m³ de viento sin que cambie la llama. ¿Cuánto oxígeno tiene que añadir?
=> El carbón la baja 1.81 × 50 = 90 °C. Cada punto de oxígeno la sube 52.8 °C, así que hacen falta 1.7 puntos más.
`,
  en: String.raw`
In 1968 a Japanese steel company quenched the Higashida No. 5 furnace in order to open it[@kanbara]. They cut the blast, drew off the gas, flooded it through the throat and then dug their way down, level by level, the way an ancient tomb is excavated. They wanted to see how a blast furnace is arranged while it works, something that until then had been seen mostly in experimental furnaces[@zhang].

They did it again with Hirohata No. 1 and Kukioka No. 4. In about ten years more than a dozen furnaces were opened, some industrial and some experimental[@zhang]. A good part of what is drawn today inside a blast furnace comes from those excavations.

## A furnace cut in half

The first thing they saw was order. Ore and coke are charged in turns, and the layers were still there, one on top of another, countable, down to the level where the ore melts. On the way down they got thinner and flatter[@kanbara].

{{viaje}}

At mid-radius, the first 11 m take the burden to 940 °C. The next three add barely 60 °C. A plateau like this is called the thermal reserve zone: gas and burden are at almost the same temperature and there is little heat left to hand over. The usual explanation was two reactions that cancel out, one giving off heat and the other using it. The authors of the dissection doubted that was the case here, because reduction moved slowly in this zone[@kanbara].

Further down is what made the dissections famous. At around 1100 °C the ore softens, and between 1400 and 1500 °C it finishes melting[@kanbara]. In between lies the cohesive zone: layers of pasty ore, almost closed to gas, separated by slits of coke. All the gas coming from below has to leave through those slits. In Hirohata the zone was shaped like an inverted V and in Kukioka, like a W.

Below it the only solid is coke, which does three jobs at once: it supplies the reducing gas, it supplies heat, and it holds up the column while gas and liquids pass each other between its lumps[@carpenter]. The pulverized coal injected through the tuyeres helps with the first two. Only coke does the third, and that sets the limit on how much of it can be replaced.

## The bottom

The drops fall on an almost motionless pile of coke called the deadman. A lump can spend days or weeks there[@carpenter]; in Higashida that coke was floating in the hot metal[@kanbara]. The slag, being lighter, stays on top of the metal. Both leave through the taphole between 8 and 11 times a day[@satyendra].

## Five seconds against seven hours

The burden takes between 6 and 8 hours to come down[@carpenter]. The gas travels the other way in seconds. In 1956 they timed it at Hirohata: they released radon, which is radioactive, into the blast and waited for it at the throat. It took 4.1 s up the center and 6.1 s along the wall[@serizawa].

In that time the gas heats the burden, takes its oxygen and leaves at less than 250 °C[@naito]. While one pellet comes down, the gas in the furnace is replaced about five thousand times (my own calculation).

## Who takes the oxygen from the iron

Iron oxide gives up its oxygen in steps:

$$ \text{Fe}_2\text{O}_3 \to \text{Fe}_3\text{O}_4 \to \text{FeO} \to \text{Fe} $$

In each one, the CO in the gas carries off an oxygen atom and leaves as CO₂. Whether the step happens depends on the temperature and on how much CO is left. The first is almost free, because a trace is enough. The last is the expensive one: at 900 °C wüstite only becomes iron if at least 69% of the mixture of CO and CO₂ is CO[@usui].

{{equilibrio}}

The orange points come from a working furnace. A probe went down furnace No. 5 at Bokaro, in India, and measured the gas at each depth[@jaffarullah]. At 14.7 m the gas was at 880 °C with 67% CO, and equilibrium asks for 68. It had already taken from the wüstite all the oxygen it could.

That border explains why the gas leaving the furnace still burns. Large furnaces turn between 46 and 55% of their CO into CO₂[@naito]; the rest is burned in the stoves and in the power plant.

The dotted line belongs to the coke. Above about 900 °C, the CO₂ that has just formed touches carbon and becomes CO again[@carpenter]. The gas is ready for another step, at the expense of coke and heat.

## In front of the tuyere

The blast comes in at over 1000 °C and about 200 m/s, pushes the coke away and opens a cave between 0.7 and 2 m deep[@carpenter]. At Kimitsu No. 3 they filmed it through the tuyere at 3000 frames per second. With 3000 m³ of blast per minute the lumps flew at 2.3 m/s, with 4000 at 2.5 and with 6200 at 13.6. Every second between 103 and 272 lumps came into the cave and only a few dozen burned. The rest kept circling[@kase].

{{llama}}

The flame temperature is calculated rather than measured. One of the rules in use is this[@mousa]:

$$ T = 1489 + 0.82 \, V - 5.705 \, H + 52.778 \, O - 1.81 \, C $$

V is the blast temperature in °C; H, the grams of water per cubic meter; O, the added oxygen in %; and C, the kilos of coal per 1000 m³. Coal cools the flame and oxygen heats it. That is why they are raised together.

## Swapping carbon for hydrogen

Hydrogen also pulls oxygen away, and what comes out is water. In a 12 m³ test furnace, Nippon Steel has cut CO₂ by 22% in 2022, 33% in 2023 and 43% in 2024[@nippon]. In March 2026 it reached 45%[@nedo].

The problem is heat. Reducing with hydrogen absorbs it, and it has to be brought from somewhere else, so the gas is injected hot[@nippon]. It still has to be seen at full size: what was being installed in May 2026 at Kimitsu No. 2, a 4500 m³ furnace, is for injecting unheated hydrogen[@hyakkei].

## What to read with care

- The water that quenched the Japanese furnaces may have oxidized the material again, and reduction may have gone on for a while after the blast was cut. The authors themselves say so[@kanbara]. The experimental furnace in Luleå, Sweden, is quenched with nitrogen, and there the reactions stop in about a minute[@fan].
- The first figure is one furnace and the gas in the second is another. Laying one over the other would give a gas colder than the burden.
- I read the values from published plots, so they carry the error of reading a plot.
- The flame rule is a fit to plant data. It is good for comparing one day with another.

To see all this running there is [the blast furnace game](/juegos/alto-horno). The sums of what goes in and what comes out are in [the burden balance](/notas/balance-de-carga).

## Exercises

?? A pellet spends a long time at 800 °C in a gas with 60% CO, counting only CO and CO₂. What is left of it?
=> Wüstite. At that temperature magnetite asks for 28% CO to become wüstite, and wüstite asks for 65% to become iron. With 60% there is only enough for the first.

?? From the throat to the tuyeres there are 23.6 m. The burden comes down in 7 hours and the gas goes up in 5 seconds. How fast does each one travel?
=> The burden, at 3.4 m per hour, less than a millimeter per second. The gas, at 4.7 m/s. That is a difference of about 5000 times.

?? A furnace wants to inject 50 kg more coal per 1000 m³ of blast without changing the flame. How much oxygen does it have to add?
=> The coal lowers it by 1.81 × 50 = 90 °C. Each point of oxygen raises it by 52.8 °C, so it takes 1.7 more points.
`,
};
export default nota;
