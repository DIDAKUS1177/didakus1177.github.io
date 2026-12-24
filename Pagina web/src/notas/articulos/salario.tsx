// Nota: qué pasa cuando sube el salario mínimo.
import { useEffect, useRef, useState } from 'react';
import { cifra, porciento } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano, { trazo } from '../Plano';
import { GENTE, MEDIANA, REAL } from './salario.datos';

type Dos = { es: string; en: string };
type Lapiz = CanvasRenderingContext2D;
const pct = (v: number, lang: Idioma, d = 0) => `${cifra(v, d, lang)}${porciento(lang)}`;
const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const TENUE = 'rgba(200,208,224,.92)';

// --- Figura 1: catorce puestos y catorce personas ------------------------------------------------------
// El puesto n le rinde 24 − n por hora a la empresa y la persona n acepta trabajar desde 6 + n.
const LUGARES = Array.from({ length: 14 }, (_, i) => i + 1);
const rinde = (n: number) => 24 - n, pide = (n: number) => 6 + n;
/** Cuántos trabajan y a cuánto, con un mínimo m y muchas empresas o una sola. */
function contratar(m: number, una: boolean) {
  const paga = Math.max(m, una ? 12 : 15);
  const empleos = paga > 15 ? 24 - paga : una ? paga - 6 : 9;
  return { paga, empleos, buscan: paga - 6 - empleos };
}
/** Lo que le cuesta a la única empresa sumar a la persona n: su sueldo más el alza a las que ya están. */
const sumar = (n: number, m: number) => (pide(n) <= m ? m : 2 * n + 5);

/** Una persona de pie: con casco si trabaja, con la mano arriba si busca. */
function persona(g: Lapiz, x: number, y: number, s: number, color: string, casco: number, saluda: number) {
  g.fillStyle = g.strokeStyle = color;
  g.lineCap = 'round'; g.lineWidth = s * 0.13;
  g.beginPath();
  [-1, 1].forEach((l) => { g.moveTo(x + l * s * 0.1, y - s * 0.06); g.lineTo(x + l * s * 0.07, y - s * 0.36); });
  g.moveTo(x - s * 0.19, y - s * 0.6); g.lineTo(x - s * 0.24, y - s * 0.36);
  g.moveTo(x + s * 0.19, y - s * 0.6); g.lineTo(x + s * (saluda ? 0.33 + 0.07 * Math.sin(saluda) : 0.24), y - s * (saluda ? 0.88 : 0.36));
  g.stroke();
  g.beginPath(); g.roundRect(x - s * 0.18, y - s * 0.68, s * 0.36, s * 0.38, s * 0.1); g.fill();
  g.beginPath(); g.arc(x, y - s * 0.85, s * 0.15, 0, 7); g.fill();
  if (casco < 0.03) return;
  const antes = g.globalAlpha;
  g.globalAlpha = antes * casco; g.fillStyle = '#e6eeff';
  g.beginPath(); g.arc(x, y - s * 0.88, s * 0.19, Math.PI, 0); g.fill();
  g.fillRect(x - s * 0.25, y - s * 0.9, s * 0.5, s * 0.055);
  g.globalAlpha = antes;
}

function Mercado({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [quien, setQuien] = useState<'muchas' | 'una'>('una');
  const [m, setM] = useState(10);
  const una = quien === 'una';
  const { paga, empleos, buscan } = contratar(m, una);
  const suma = (f: (n: number) => number) => LUGARES.slice(0, empleos).reduce((t, n) => t + f(n), 0);
  const s = useRef({ paga, m, una: 1, aba: 0, e: 1, gente: LUGARES.map((n) => ({ y: pide(n), si: 0 })) });
  return (
    <Figura
      id="mercado"
      titulo={es ? 'Catorce puestos, catorce personas y un mínimo' : 'Fourteen jobs, fourteen people and a minimum'}
      pie={es
        ? 'Ejemplo inventado, con los números del texto. En cada columna van el puesto que más rinde de los que quedan y la persona que menos pide. También puedes tocar la gráfica a la altura que quieras probar.'
        : 'Made-up example with the numbers from the text. Each column pairs the most valuable job left with the person who asks for the least. You can also touch the chart at the height you want to try.'}
      datos={<>
        <Dato valor={empleos} nombre={es ? 'empleos' : 'jobs filled'} tono={empleos < (una ? 6 : 9) ? 'mal' : empleos > 6 && una ? 'bien' : undefined} />
        <Dato valor={paga} nombre={es ? 'pesos por hora' : 'pesos an hour'} />
        <Dato valor={buscan} nombre={es ? 'aceptarían y no hay puesto' : 'would accept, but no job'} tono={buscan ? 'mal' : undefined} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Salario mínimo por hora' : 'Minimum wage per hour'} valor={m} min={10} max={20} alMover={setM} escrito={`${m}${m < paga ? (es ? ', no aprieta' : ', not binding') : ''}`} />
        <Opciones nombre={es ? '¿Quién contrata en el pueblo?' : 'Who hires in this town?'} valor={quien} alElegir={setQuien} de={[{ v: 'muchas', x: es ? 'Muchas empresas' : 'Many firms' }, { v: 'una', x: es ? 'Una sola empresa' : 'A single firm' }]} />
      </>}
    >
      <Lienzo
        alto={440} altoCel={400}
        aria={es ? `Con un mínimo de ${m} y ${una ? 'una sola empresa' : 'muchas empresas'} se paga ${paga}, trabajan ${empleos} y ${buscan} buscan sin encontrar` : `With a minimum of ${m} and ${una ? 'a single firm' : 'many firms'}, pay is ${paga}, ${empleos} people work and ${buscan} search without finding`}
        alPunto={(_, y) => setM(Math.round(entre(5 + (s.current.aba - y) / s.current.e, 10, 20)))}
        pintar={(g, { w, h, t, dt, cel, quieto }) => {
          const c = s.current;
          const [izq, der, arr, aba] = [cel ? 24 : 34, w - (cel ? 84 : 92), 26, h - 40];
          const paso = (der - izq) / 14, e = (aba - arr) / 20, S = cel ? 18 : 31;
          const X = (n: number) => izq + (n - 0.5) * paso, Y = (v: number) => aba - (v - 5) * e;
          const va = quieto ? 1 : 1 - Math.exp(-dt * 6);
          c.aba = aba; c.e = e;
          c.paga += (paga - c.paga) * va; c.m += (m - c.m) * va; c.una += ((una ? 1 : 0) - c.una) * va;

          g.font = letra(12); g.textAlign = 'right';
          [8, 12, 16, 20, 24].forEach((v) => { g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(izq, Y(v), der - izq, 1); g.fillStyle = TENUE; g.fillText(String(v), izq - 7, Y(v) + 4); });
          g.textAlign = 'left'; g.font = letra(13); g.fillText(es ? 'pesos por hora' : 'pesos an hour', 2, 13);
          g.textAlign = 'center'; g.fillText(es ? 'puesto y persona número' : 'job and person number', (izq + der) / 2, h - 5);
          g.font = letra(12);
          LUGARES.forEach((n) => { if (!cel || n % 2) g.fillText(String(n), X(n), aba + 17); });

          LUGARES.forEach((n) => {
            const p = c.gente[n - 1], trabaja = n <= empleos;
            p.si += ((trabaja ? 1 : 0) - p.si) * va;
            p.y += ((trabaja ? c.paga : pide(n)) - p.y) * va;
            const [x, ancho, alto, vale, piso] = [X(n), paso * 0.62, Y(c.paga), Y(rinde(n)), Y(pide(n))];
            // lo que le queda a la empresa, arriba del sueldo, y lo que gana la persona, debajo
            const franja = (y0: number, y1: number, color: string) => {
              if (y1 - y0 < 1) return;
              const luz = g.createLinearGradient(0, y0, 0, y1);
              luz.addColorStop(0, `${color}88`); luz.addColorStop(1, `${color}22`);
              g.globalAlpha = p.si; g.fillStyle = luz; g.fillRect(x - ancho / 2, y0, ancho, y1 - y0);
              g.fillStyle = '#fff';
              if (!quieto) for (let k = 0; k < 3; k++) {
                const u = (t * 0.32 + k / 3 + n * 0.137) % 1;
                g.globalAlpha = p.si * 0.75 * Math.sin(Math.PI * u);
                g.beginPath(); g.arc(x + (k - 1) * ancho * 0.27, y1 - u * (y1 - y0), cel ? 1 : 1.5, 0, 7); g.fill();
              }
            };
            franja(vale, alto, COLOR.azul);
            franja(alto, piso, COLOR.naranja);
            // el puesto, encendido si está ocupado, y el escalón con lo que pide la persona
            const grueso = cel ? 6 : 9;
            g.globalAlpha = 1;
            g.beginPath(); g.roundRect(x - ancho / 2, vale - grueso / 2, ancho, grueso, 3);
            g.fillStyle = '#0a0e1b'; g.fill();
            g.globalAlpha = 0.16 + 0.84 * p.si; g.fillStyle = COLOR.azul; g.fill();
            g.globalAlpha = 0.65; g.strokeStyle = COLOR.azul; g.lineWidth = 1.2; g.stroke();
            g.globalAlpha = 0.8; g.fillStyle = COLOR.naranja; g.fillRect(x - ancho / 2, piso - 1, ancho, 2);
          });
          g.globalAlpha = c.una;                  // la escalera de lo que cuesta sumar a otra persona
          g.save(); g.beginPath(); g.rect(izq, Y(24.6), der - izq, aba); g.clip();
          g.strokeStyle = COLOR.verde; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
          LUGARES.forEach((n) => { const y = Y(sumar(n, m)); g.lineTo(X(n) - paso / 2, y); g.lineTo(X(n) + paso / 2, y); });
          g.stroke(); g.restore();

          const raya = (v: number, texto: string, llena: boolean) => {
            g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = llena ? 2.2 : 1.4;
            if (llena) { g.shadowColor = '#9cc2ff'; g.shadowBlur = 12; } else g.setLineDash([5, 5]);
            g.beginPath(); g.moveTo(izq, Y(v)); g.lineTo(der + 6, Y(v)); g.stroke();
            g.shadowBlur = 0; g.setLineDash([]);
            g.font = letra(cel ? 12 : 13, llena ? 600 : 400); g.textAlign = 'left'; g.fillStyle = '#fff';
            g.beginPath(); g.arc(der + 6, Y(v), llena ? 4.5 : 3, 0, 7); g.fill();
            g.fillText(texto, der + 15, Y(v) + 4);
          };
          if (m < paga) raya(c.m, `${es ? 'mínimo' : 'minimum'} ${m}`, false);
          raya(c.paga, `${m < paga ? (es ? 'sueldo' : 'wage') : es ? 'mínimo' : 'minimum'} ${paga}`, true);

          LUGARES.forEach((n) => {
            const p = c.gente[n - 1], busca = n > empleos && pide(n) <= paga;
            const brinca = quieto || !busca ? 0 : Math.abs(Math.sin(t * 3 + n * 1.7)) * (cel ? 1.5 : 3);
            const y = Y(p.y) - brinca - 1;
            g.globalAlpha = n <= empleos || busca ? 1 : 0.38;
            persona(g, X(n), y, S, COLOR.naranja, p.si, busca ? 1 + t * 7 + n : 0);
            if (busca) {
              g.globalAlpha = 0.95; g.strokeStyle = COLOR.mal; g.lineWidth = 1.8;
              g.beginPath(); g.ellipse(X(n), y - S * 0.5, S * 0.48, S * 0.72, 0, 0, 7); g.stroke();
            }
          });
          g.globalAlpha = 1;
        }}
      />
      <Leyenda de={[
        { x: `${una ? (es ? 'Lo que le queda a la empresa' : 'What the firm keeps') : es ? 'Lo que les queda a las empresas' : 'What the firms keep'}: ${suma((n) => rinde(n) - paga)}`, color: COLOR.azul, forma: 'zona' },
        { x: `${es ? 'Lo que gana la gente sobre lo que pedía' : 'What workers gain over their asking wage'}: ${suma((n) => paga - pide(n))}`, color: COLOR.naranja, forma: 'zona' },
        { x: es ? 'Aceptaría y no hay puesto' : 'Would accept, but there is no job', color: COLOR.mal, forma: 'aro' },
        ...(una ? [{ x: es ? 'Lo que cuesta sumar a una persona más' : 'What adding one more person costs', color: COLOR.verde }] : []),
      ]} />
    </Figura>
  );
}

// --- Figura 2: los trabajadores de México, uno por cada 50 000 --------------------------------------------
type Anio = keyof typeof GENTE;
type Grupo = keyof (typeof GENTE)[Anio];
const MINIMO: Record<Anio, number> = { 2018: 3842, 2026: 9582.47 };       // al mes, en pesos de 2026
const GRUPO: Record<Grupo, Dos> = {
  formal: { es: 'Empleados formales', en: 'Formal employees' },
  informal: { es: 'Empleados informales', en: 'Informal employees' },
  propio: { es: 'Por su cuenta o con negocio', en: 'Self-employed and employers' },
};
const GRUPOS = Object.keys(GRUPO) as Grupo[];
/** Montones de mil pesos, corridos para que el mínimo de 2026 caiga justo entre dos. El último junta 30 mil o más. */
const monton = (v: number) => Math.min(30, Math.max(0, Math.floor((v - 582) / 1000) + 1));
type Lugar = { v: number; u: number; fila: number; ver: number };
/** Dónde va cada punto, en montones hacia la derecha y en filas hacia arriba. `total` es cuántos puntos se dibujan. */
function acomodar(valores: number[], total: number, columnas: number): Lugar[] {
  const cuantos = new Map<number, number>(), van = new Map<number, number>();
  valores.forEach((v) => cuantos.set(monton(v), (cuantos.get(monton(v)) ?? 0) + 1));
  const lugares = valores.map((v) => {
    const b = monton(v), i = van.get(b) ?? 0, filas = Math.ceil(cuantos.get(b)! / columnas);
    van.set(b, i + 1);
    return { v, u: b + (Math.floor(i / filas) + 0.5) / columnas, fila: (i % filas) + 0.5, ver: 1 };
  });
  // si un año tiene menos puntos, algunos comparten lugar y uno de los dos no se ve
  return Array.from({ length: total }, (_, k) => {
    const i = Math.floor((k * valores.length) / total);
    return { ...lugares[i], ver: k && Math.floor(((k - 1) * valores.length) / total) === i ? 0 : 1 };
  });
}
const CUANTOS = Object.fromEntries(GRUPOS.map((q) => [q, Math.max(GENTE[2018][q].length, GENTE[2026][q].length)])) as Record<Grupo, number>;
const RITMO = (() => { const a = azarDe(8); return Array.from({ length: 240 }, () => 2.6 + a() * 3.4); })();
const parte = (v: number[], desde: number, hasta: number) => v.filter((x) => x >= desde && x < hasta).length;

function Personas({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [anio, setAnio] = useState<Anio>(2026);
  const [sube, setSube] = useState(10.5);
  const hoy = MINIMO[anio], nuevo = hoy * (1 + sube / 100);
  const enFranja = (q: Grupo) => {
    const n = parte(GENTE[anio][q], hoy, nuevo);
    return `${n ? cifra(n * 0.05, 2) : sube ? '< 0.05' : 0} ${es ? 'millones' : 'million'}`;
  };
  const debajo = (q: Grupo) => pct((100 * parte(GENTE[anio][q], 0, hoy)) / GENTE[anio][q].length, lang);
  const s = useRef({ clave: '', hoy, nuevo, izq: 0, bw: 1, puntos: {} as Record<Grupo, Lugar[]>, metas: {} as Record<Grupo, Lugar[]> });
  return (
    <Figura
      id="personas"
      titulo={es ? 'A quién le llega el alza en México' : 'Who the rise reaches in Mexico'}
      pie={es
        ? 'Un punto son 50 000 personas que trabajan 35 horas o más a la semana. Más de un tercio no dice cuánto gana y no aparece. Cálculo propio con los microdatos de la ENOE del INEGI, tercer trimestre de 2018 y de 2026, sin los municipios de la frontera norte, que tienen otro mínimo[@enoe]. Todo en pesos de 2026: los 2651 que valía el de 2018 son 3842. Hay redondeos: con un margen de 5 %, en 2026 quedan debajo 21 % de los formales y 61 % de los informales.'
        : 'One dot is 50,000 people who work 35 hours a week or more. More than a third do not state their pay and are missing. My own calculation with microdata from INEGI’s ENOE survey, third quarters of 2018 and 2026, without the northern border municipalities, which have a different minimum[@enoe]. Everything is in 2026 pesos: the 2651 of the 2018 minimum become 3842. Some pay is rounded: allowing 5%, in 2026 it is 21% of formal and 61% of informal employees who fall below.'}
      datos={<>
        <Dato valor={enFranja('formal')} nombre={es ? 'formales que declaran un sueldo en la franja del alza' : 'formal workers who report pay within the rise'} />
        <Dato valor={enFranja('informal')} nombre={es ? 'informales que lo declaran en esa franja' : 'informal workers who report it in that band'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Subir el mínimo' : 'Raise the minimum'} valor={sube} min={0} max={30} paso={0.5} alMover={setSube} escrito={`${pct(sube, lang, 1)}, ${es ? 'a' : 'to'} ${cifra(nuevo, 0, lang)}`} />
        <Opciones nombre={es ? 'Partir de los sueldos de' : 'Start from the pay of'} valor={anio} alElegir={setAnio} de={[{ v: 2018, x: '2018' }, { v: 2026, x: '2026' }]} />
      </>}
    >
      <Lienzo
        alto={440} altoCel={400}
        aria={es
          ? `Con el mínimo de ${anio}, ganan menos que él ${debajo('formal')} de los empleados formales, ${debajo('informal')} de los informales y ${debajo('propio')} de quienes trabajan por su cuenta`
          : `With the ${anio} minimum, ${debajo('formal')} of formal employees, ${debajo('informal')} of informal ones and ${debajo('propio')} of the self-employed earn less than it`}
        alPunto={(x) => { const v = ((x - s.current.izq) / s.current.bw) * 1000 - 418; setSube(entre(Math.round((v / hoy - 1) * 200) / 2, 0, 30)); }}
        pintar={(g, { w, h, dt, cel, quieto }) => {
          const c = s.current, columnas = cel ? 2 : 3;
          const izq = 6, bw = (w - 12) / 31, d = bw / columnas;
          const X = (v: number) => izq + ((v + 418) / 1000) * bw;
          const bases = cel ? [126, 262, h - 46] : [134, 300, h - 46];
          c.izq = izq; c.bw = bw;
          if (c.clave !== `${anio}${columnas}`) {
            GRUPOS.forEach((q) => { c.metas[q] = acomodar(GENTE[anio][q], CUANTOS[q], columnas); });
            if (!c.clave || quieto) GRUPOS.forEach((q) => { c.puntos[q] = c.metas[q].map((p) => ({ ...p })); });
            c.clave = `${anio}${columnas}`;
          }
          const va = quieto ? 1 : 1 - Math.exp(-dt * 5);
          c.hoy += (hoy - c.hoy) * va; c.nuevo += (nuevo - c.nuevo) * va;

          // la franja entre el mínimo y el alza cruza los tres grupos
          g.fillStyle = `${COLOR.verde}30`; g.fillRect(X(c.hoy), 30, X(c.nuevo) - X(c.hoy), h - 76);
          GRUPOS.forEach((q, i) => {
            const y0 = bases[i];
            g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(izq, y0, w - 12, 1);
            c.metas[q].forEach((m, k) => {
              const p = c.puntos[q][k], u = quieto ? 1 : 1 - Math.exp(-dt * RITMO[k]);
              p.u += (m.u - p.u) * u; p.fila += (m.fila - p.fila) * u; p.v += (m.v - p.v) * u; p.ver += (m.ver - p.ver) * u;
              if (p.ver < 0.03) return;
              const dentro = p.v >= c.hoy && p.v < c.nuevo;
              g.globalAlpha = p.ver;
              g.beginPath(); g.arc(izq + p.u * bw, y0 - p.fila * d - 1, d * (dentro && i ? 0.34 : 0.43), 0, 7);
              if (dentro && i) { g.strokeStyle = COLOR.verde; g.lineWidth = cel ? 1.2 : 1.8; g.stroke(); return; }
              g.fillStyle = p.v < c.hoy ? COLOR.naranja : dentro ? COLOR.verde : COLOR.azul; g.fill();
            });
            g.globalAlpha = 1; g.textAlign = 'right';
            const [x, y] = [cel ? w - 6 : X(29500) - 10, y0 - (cel ? [90, 68, 62] : [72, 72, 62])[i]];     // sobre el último montón o a su izquierda
            g.font = letra(cel ? 12.5 : 14.5, 600); g.fillStyle = '#fff'; g.fillText(GRUPO[q][lang], x, y);
            g.font = letra(cel ? 12 : 13); g.fillStyle = TENUE; g.fillText(`${debajo(q)} ${es ? 'bajo el mínimo' : 'below the minimum'}`, x, y + 17);
          });

          const raya = (v: number, llena: boolean) => {
            g.strokeStyle = '#fff'; g.lineWidth = llena ? 2 : 1.4;
            if (llena) { g.shadowColor = '#7df0c6'; g.shadowBlur = 12; } else g.setLineDash([4, 4]);
            g.beginPath(); g.moveTo(X(v), 24); g.lineTo(X(v), h - 46); g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
          };
          if (sube) raya(c.hoy, false);
          raya(c.nuevo, true);
          g.fillStyle = '#fff'; g.font = letra(13); g.textAlign = 'right';
          const deHoy = `${es ? 'mínimo de' : 'minimum in'} ${anio}: ${cifra(hoy, 0, lang)}`;
          if (g.measureText(deHoy).width < X(c.hoy) - 6) g.fillText(deHoy, X(c.hoy) - 4, 15);
          g.font = letra(13, 600); g.textAlign = 'left';
          if (sube) g.fillText(`${es ? 'con el alza' : 'after the rise'}: ${cifra(nuevo, 0, lang)}`, X(c.nuevo) + 4, 15);

          g.font = letra(12); g.fillStyle = TENUE; g.textAlign = 'center';
          [0, 5, 10, 15, 20, ...(cel ? [] : [25])].forEach((v) => g.fillText(String(v), X(v * 1000), h - 28));
          g.textAlign = 'right'; g.fillText(es ? '30 o más' : '30 or more', w - 4, h - 28);
          g.font = letra(13); g.textAlign = 'center'; g.fillText(es ? 'ingreso al mes, miles de pesos' : 'monthly pay, thousands of pesos', w / 2, h - 7);
        }}
      />
      <Leyenda de={[
        { x: es ? 'Gana menos que el mínimo' : 'Earns less than the minimum', color: COLOR.naranja, forma: 'punto' },
        { x: es ? 'En la franja: le suben o arriesga el puesto' : 'In the band: gets a raise or risks the job', color: COLOR.verde, forma: 'punto' },
        { x: es ? 'En la franja, donde la ley casi no llega' : 'In the band, where the law barely reaches', color: COLOR.verde, forma: 'aro' },
        { x: es ? 'Gana más' : 'Earns more', color: COLOR.azul, forma: 'punto' },
      ]} />
    </Figura>
  );
}

// --- Figura 3: el mínimo frente al salario mediano, 33 países -------------------------------------------------
const PAIS: Record<string, Dos> = {
  MEX: { es: 'México', en: 'Mexico' }, COL: { es: 'Colombia', en: 'Colombia' }, CHL: { es: 'Chile', en: 'Chile' }, CRI: { es: 'Costa Rica', en: 'Costa Rica' },
  ESP: { es: 'España', en: 'Spain' }, USA: { es: 'EE. UU.', en: 'US' },
  BRA: { es: 'Brasil', en: 'Brazil' }, PER: { es: 'Perú', en: 'Peru' }, ARG: { es: 'Argentina', en: 'Argentina' },
};
const elegir = (de: string[], lang: Idioma) => de.map((v) => ({ v, x: PAIS[v][lang] }));
/** El dato de un año o, si no hay, el último anterior, con su año. */
const hasta = (serie: (number | null)[], i: number) => { for (let k = i; k >= 0; k--) { const v = serie[k]; if (v !== null) return { v, de: 2005 + k }; } return null; };

/** Acomoda etiquetas a lo alto para que no se monten: las separa `paso` px como mínimo. */
const separar = (de: { k: string; y: number }[], paso: number) => {
  const orden = [...de].sort((a, b) => a.y - b.y).map((o) => ({ ...o }));
  for (let vuelta = 0; vuelta < 30; vuelta++) for (let i = 1; i < orden.length; i++) {
    const falta = paso - (orden[i].y - orden[i - 1].y);
    if (falta > 0) { orden[i].y += falta / 2; orden[i - 1].y -= falta / 2; }
  }
  return Object.fromEntries(orden.map((o) => [o.k, o.y])) as Record<string, number>;
};

function Relacion({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [pais, setPais] = useState('MEX');
  const [anio, setAnio] = useState(2025);
  const [corre, setCorre] = useState(false);
  useEffect(() => {
    if (!corre) return;
    let raf = 0, inicio = 0;
    const cuadro = (ms: number) => {
      inicio ||= ms;
      const v = document.documentElement.dataset.movimiento === 'off' ? 2025 : Math.min(2025, 2005 + (ms - inicio) / 330);
      setAnio(v);
      if (v < 2025) raf = requestAnimationFrame(cuadro); else setCorre(false);
    };
    raf = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(raf);
  }, [corre]);
  const i = Math.floor(anio) - 2005;
  const dato = hasta(MEDIANA[pais], i);
  const lista = Object.values(MEDIANA).flatMap((v) => hasta(v, i)?.v ?? []);
  const lugar = dato ? lista.filter((v) => v > dato.v).length + 1 : 0;
  const nombreAnio = Math.floor(anio);
  return (
    <Figura
      id="relacion"
      titulo={es ? 'Qué tan cerca queda el mínimo del salario mediano' : 'How close the minimum sits to the median wage'}
      pie={es
        ? 'Los 33 países con dato en la OCDE; mediana de quienes trabajan tiempo completo[@ocde]. La franja es la que estudiaron Cengiz y otros[@cengiz] con los mínimos de cada estado y la mediana de todos los trabajadores, que suele dar porcentajes algo mayores[@manning]. La línea de EE. UU. es la del mínimo federal; en 2019, 29 estados ya tenían uno más alto[@dube].'
        : 'The 33 countries with OECD data; median of full-time workers[@ocde]. The band is the one studied by Cengiz et al.[@cengiz] using state minimums and the median of all workers, which tends to give somewhat higher percentages[@manning]. The US line is the federal minimum; by 2019, 29 states had a higher one[@dube].'}
      datos={<>
        <Dato valor={dato ? pct(dato.v, lang, 1) : '–'} nombre={`${es ? 'del salario mediano' : 'of the median wage'}, ${PAIS[pais][lang]} ${dato?.de ?? nombreAnio}`} />
        <Dato valor={lugar ? (es ? `${lugar}.º de ${lista.length}` : `${lugar} of ${lista.length}`) : '–'} nombre={es ? 'del más alto al más bajo' : 'from highest to lowest'} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'País' : 'Country'} valor={pais} alElegir={setPais} de={elegir(['MEX', 'COL', 'CHL', 'CRI', 'ESP', 'USA'], lang)} />
        <div className="grid gap-4">
          <Deslizador nombre={es ? 'Año' : 'Year'} valor={nombreAnio} min={2005} max={2025} alMover={(v) => { setCorre(false); setAnio(v); }} escrito={String(nombreAnio)} />
          <BotonFigura onClick={() => setCorre(!corre)}>{corre ? (es ? 'Detener' : 'Stop') : es ? 'Correr los veinte años' : 'Run the twenty years'}</BotonFigura>
        </div>
      </>}
    >
      <Plano
        x={[2005, 2025]} y={[20, 100]} alto={430} altoCel={400} marcasX={[2005, 2010, 2015, 2020, 2025]} marcasY={[20, 40, 60, 80, 100]} escribeY={(v) => pct(v, lang)}
        nombreX={es ? 'año' : 'year'} nombreY={es ? 'salario mínimo, % del salario mediano' : 'minimum wage, % of the median wage'} margen={{ der: 88 }}
        alPunto={(x) => { setCorre(false); setAnio(Math.round(x)); }}
        aria={es ? `${PAIS[pais].es}, ${dato ? `${dato.de}: el mínimo es ${pct(dato.v, lang, 1)} del salario mediano` : `${nombreAnio}: aún no hay dato`}` : `${PAIS[pais].en}, ${dato ? `${dato.de}: the minimum is ${pct(dato.v, lang, 1)} of the median wage` : `${nombreAnio}: no data yet`}`}
      >
        {({ X, Y, izq, der, arr, aba, cel }) => {
          const puntos = (v: (number | null)[]) => v.flatMap((n, k): [number, number][] => (n === null ? [] : [[X(2005 + k), Y(n)]]));
          /** Por dónde va la punta de una línea en el año que se mira. */
          const punta = (v: (number | null)[]) => {
            const p = puntos(v), x = Math.min(X(anio), p[p.length - 1][0]);
            const k = p.findIndex((q) => q[0] >= x - 0.01);
            if (k <= 0) return x < p[0][0] - 0.01 ? null : p[Math.max(0, k)];
            const [a, b] = [p[k - 1], p[k]];
            return [x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])] as [number, number];
          };
          const conNombre = [...new Set(['MEX', 'COL', 'CHL', 'CRI', 'USA', pais])].flatMap((k) => { const p = punta(MEDIANA[k]); return p ? [{ k, x: p[0], y: p[1] }] : []; });
          const alturas = separar(conNombre, 16);
          const conLetrero = (k: string) => conNombre.some((c) => c.k === k);
          return (
            <>
              <defs><clipPath id="hasta-anio"><rect x={izq - 2} y={0} width={Math.max(0, X(anio) - izq) + 2} height={aba} /></clipPath></defs>
              <rect x={izq} y={Y(59)} width={der - izq} height={Y(37) - Y(59)} fill={COLOR.verde} fillOpacity={0.17} />
              <g clipPath="url(#hasta-anio)" fill="none" strokeLinejoin="round" strokeLinecap="round">
                {Object.entries(MEDIANA).filter(([k]) => k !== pais).map(([k, v]) => <path key={k} d={trazo(puntos(v))} stroke={conLetrero(k) ? '#c3cad9' : COLOR.gris} strokeOpacity={conLetrero(k) ? 0.8 : 0.35} strokeWidth={conLetrero(k) ? 1.8 : 1.3} />)}
                <path d={trazo(puntos(MEDIANA[pais]))} stroke={COLOR.azul} strokeOpacity={0.25} strokeWidth={9} />
                <path d={trazo(puntos(MEDIANA[pais]))} stroke={COLOR.azul} strokeWidth={3} />
              </g>
              <line x1={X(anio)} x2={X(anio)} y1={arr} y2={aba} stroke="#fff" strokeOpacity={anio < 2025 ? 0.4 : 0} strokeDasharray="3 4" />
              {Object.entries(MEDIANA).filter(([k]) => k !== pais).map(([k, v]) => { const p = punta(v); return p && <circle key={k} cx={p[0]} cy={p[1]} r={conLetrero(k) ? 3.4 : 2.2} fill={conLetrero(k) ? '#c3cad9' : COLOR.gris} fillOpacity={conLetrero(k) ? 1 : 0.75} />; })}
              {conNombre.map(({ k, x, y }) => (
                <g key={k}>
                  {k === pais && <circle cx={x} cy={y} r={6} fill={COLOR.azul} stroke="#0a0e1b" strokeWidth={2} />}
                  <text x={x + 11} y={alturas[k] + 4} className={`text-[12.5px] ${k === pais ? 'fill-white font-semibold' : 'fill-gray-300'}`} style={{ paintOrder: 'stroke', stroke: '#0a0e1b', strokeWidth: 4 }}>{PAIS[k][lang]}</text>
                </g>
              ))}
              <text x={izq + 8} y={Y(59) + 16} className="fill-gray-100 text-[12.5px]" style={{ paintOrder: 'stroke', stroke: '#0f1d28', strokeWidth: 5 }}>{cel ? (es ? 'lo estudiado: 37 a 59 %' : 'studied: 37 to 59%') : es ? 'lo que cubre el estudio de 138 alzas en Estados Unidos: 37 a 59 %' : 'what the study of 138 US increases covers: 37 to 59%'}</text>
            </>
          );
        }}
      </Plano>
    </Figura>
  );
}

// --- Figura 4: el mínimo sin inflación, contado desde el año que se quiera ------------------------------------
const REALES = Object.keys(REAL);
const enAnio = (k: string, a: number) => REAL[k].v[a - REAL[k].desde] as number | undefined;

function Compra({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [base, setBase] = useState(1999);
  const [pais, setPais] = useState('MEX');
  const veces = (k: string) => { const b = enAnio(k, base); return b ? enAnio(k, 2025)! / b : 0; };
  const v = veces(pais);
  return (
    <Figura
      id="compra"
      titulo={es ? 'El mismo salario, contado desde otro año' : 'The same wage, counted from another year'}
      pie={es
        ? 'Promedio de cada año, descontada la inflación; cada renglón es el doble del de abajo. OCDE[@ocdereal]; para Argentina, cálculo propio con el mínimo mensual y el índice de precios del INDEC[@argentina]. Colombia y México van desde 1984, Chile desde 1990, Brasil y Perú desde 1995 y Argentina desde 2017. México es la zona general, sin la frontera norte.'
        : 'Yearly averages, net of inflation; each gridline is twice the one below. OECD[@ocdereal]; for Argentina, my own calculation with the monthly minimum and INDEC’s price index[@argentina]. Colombia and Mexico start in 1984, Chile in 1990, Brazil and Peru in 1995 and Argentina in 2017. Mexico is the general zone, without the northern border.'}
      datos={<>
        <Dato valor={v ? `${cifra(v, 2)} ${es ? 'veces' : 'times'}` : '–'} nombre={v ? `${PAIS[pais][lang]}, 2025 ${es ? 'frente a' : 'against'} ${base}` : `${PAIS[pais][lang]} ${es ? 'no tiene dato en' : 'has no data for'} ${base}`} tono={v ? (v < 1 ? 'mal' : 'bien') : undefined} />
        <Dato valor={v && base < 2025 ? `${v < 1 ? '−' : '+'}${pct(Math.abs((v ** (1 / (2025 - base)) - 1) * 100), lang, 1)}` : '–'} nombre={es ? 'al año, en promedio' : 'a year, on average'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Año con el que se compara' : 'Year to compare with'} valor={base} min={1984} max={2024} alMover={setBase} escrito={String(base)} />
        <Opciones nombre={es ? 'País' : 'Country'} valor={pais} alElegir={setPais} de={elegir(REALES, lang)} />
      </>}
    >
      <Plano
        x={[1984, 2025]} y={[0.23, 4.4]} logY alto={420} altoCel={390} marcasX={[1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]} marcasY={[0.25, 0.5, 1, 2, 4]} escribeY={String}
        nombreX={es ? 'año' : 'year'} nombreY={es ? `veces lo que compraba en ${base}` : `times what it bought in ${base}`} margen={{ izq: 36, der: 80 }}
        alPunto={(x) => setBase(entre(Math.round(x), 1984, 2024))}
        aria={es ? `${PAIS[pais].es}: ${v ? `el mínimo de 2025 compra ${cifra(v, 2)} veces lo que compraba en ${base}` : `sin dato en ${base}`}` : `${PAIS[pais].en}: ${v ? `the 2025 minimum buys ${cifra(v, 2)} times what it bought in ${base}` : `no data for ${base}`}`}
      >
        {({ X, Y, arr, aba }) => {
          const alturas = separar(REALES.filter(veces).map((k) => ({ k, y: Y(veces(k)) })), 15.5);
          const suave = 'transform .7s cubic-bezier(.3,.7,.2,1), opacity .4s';
          return (
            <>
              <line x1={X(1984)} x2={X(2025)} y1={Y(1)} y2={Y(1)} stroke="#fff" strokeOpacity={0.4} strokeDasharray="4 5" />
              {[...REALES].sort((a, b) => Number(a === pais) - Number(b === pais)).map((k) => {
                // la línea se dibuja contada desde 2025 y se corre hacia arriba o abajo: en esta escala la forma no cambia
                const d = trazo(REAL[k].v.map((n, j) => [X(REAL[k].desde + j), Y(n / enAnio(k, 2025)!)]));
                const mio = k === pais, hay = veces(k) > 0;
                return (
                  <g key={k}>
                    <g fill="none" strokeLinejoin="round" style={{ transform: `translateY(${hay ? Y(veces(k)) - Y(1) : 0}px)`, opacity: hay ? 1 : 0, transition: suave }}>
                      {mio && <path d={d} stroke={COLOR.azul} strokeOpacity={0.25} strokeWidth={9} />}
                      <path d={d} stroke={mio ? COLOR.azul : COLOR.gris} strokeWidth={mio ? 3 : 1.6} strokeOpacity={mio ? 1 : 0.75} />
                      <circle cx={X(2025)} cy={Y(1)} r={mio ? 5.5 : 3.2} fill={mio ? COLOR.azul : COLOR.gris} stroke="#0a0e1b" strokeWidth={1.5} />
                    </g>
                    <text x={X(2025) + 11} y={4} className={`text-[12.5px] ${mio ? 'fill-white font-semibold' : 'fill-gray-300'}`} style={{ transform: `translateY(${alturas[k] ?? Y(1)}px)`, opacity: hay ? 1 : 0, transition: suave }}>{PAIS[k][lang]}</text>
                  </g>
                );
              })}
              <g style={{ transform: `translateX(${X(base)}px)`, transition: suave }}>
                <line y1={arr} y2={aba} stroke="#fff" strokeOpacity={0.55} />
                <circle cy={Y(1)} r={15} fill="#fff" fillOpacity={0.12} />
                <circle cy={Y(1)} r={6} fill="#fff" stroke="#0a0e1b" strokeWidth={2} />
              </g>
            </>
          );
        }}
      </Plano>
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { mercado: Mercado, relacion: Relacion, personas: Personas, compra: Compra },
  fuentes: {
    dof27: { quien: 'Conasami', anio: '2026', titulo: 'Resolución que fija los salarios mínimos de 2027, Diario Oficial de la Federación, 21 de diciembre', en: 'Resolution setting the 2027 minimum wages, Diario Oficial de la Federación, December 21, in Spanish', url: 'https://dof.gob.mx/nota_detalle.php?codigo=5808309&fecha=21/12/2026' },
    br27: { quien: 'Presidência da República do Brasil', anio: '2026', titulo: 'Decreto 13.219, de 23 de dezembro de 2026', en: 'Decree 13,219 of December 23, 2026, in Portuguese', url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/D13219.htm' },
    co27: { quien: 'Ministerio del Trabajo de Colombia', anio: '2026', titulo: 'Decreto 1985 del 23 de diciembre', en: 'Decree 1985 of December 23, in Spanish', url: 'https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201985%20DEL%2023%20DE%20DICIEMBRE%20DE%202026.pdf' },
    inpc: { quien: 'INEGI', anio: '2026', titulo: 'Índice Nacional de Precios al Consumidor, noviembre, boletín 788/26', en: 'National Consumer Price Index, November, release 788/26, in Spanish', url: 'https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/inpc/inpc_2q2026_12.pdf' },
    ipc: { quien: 'DANE', anio: '2026', titulo: 'Índice de Precios al Consumidor, noviembre', en: 'Consumer Price Index, November, in Spanish', url: 'https://www.dane.gov.co/files/operaciones/IPC/nov2026/bol-IPC-nov2026.pdf' },
    dof26: { quien: 'Conasami', anio: '2025', titulo: 'Resolución que fija los salarios mínimos de 2026, Diario Oficial de la Federación, 9 de diciembre', en: 'Resolution setting the 2026 minimum wages, Diario Oficial de la Federación, December 9, in Spanish', url: 'https://dof.gob.mx/nota_detalle.php?codigo=5775534&fecha=09/12/2025' },
    d1469: { quien: 'Ministerio del Trabajo de Colombia', anio: '2025', titulo: 'Decreto 1469 del 29 de diciembre', en: 'Decree 1469 of December 29, in Spanish', url: 'https://cancilleria.gov.co/normograma/compilacion/docs/decreto_1469_2025.htm' },
    br26: { quien: 'Presidência da República do Brasil', anio: '2025', titulo: 'Decreto 12.797, de 23 de dezembro de 2025', en: 'Decree 12,797 of December 23, 2025, in Portuguese', url: 'https://www2.camara.leg.br/legin/fed/decret/2025/decreto-12797-23-dezembro-2025-798569-publicacaooriginal-177587-pe.html' },
    cl: { quien: 'Diario Oficial de Chile', anio: '2026', titulo: 'Ley 21.830, 22 de junio', en: 'Law 21,830, June 22, in Spanish', url: 'https://www.diariooficial.interior.gob.cl/publicaciones/2026/06/22/44481-B/01/2829298.pdf' },
    pe: { quien: 'Ministerio de Trabajo del Perú', anio: '2026', titulo: 'Decreto Supremo 015-2026-TR, El Peruano, 28 de septiembre', en: 'Supreme Decree 015-2026-TR, El Peruano, September 28, in Spanish', url: 'https://busquedas.elperuano.pe/api/visor_html/2559163-1' },
    ar: { quien: 'Consejo del Salario de Argentina', anio: '2026', titulo: 'Resolución 4/2026, Boletín Oficial, 2 de septiembre', en: 'Resolution 4/2026, Boletín Oficial, September 2, in Spanish', url: 'https://www.boletinoficial.gob.ar/detalleAviso/primera/346775/20260902' },
    ce: { quien: 'Consejo de Estado de Colombia', anio: '2026', titulo: 'Auto del 9 de julio sobre el Decreto 1469 de 2025, radicado 11001-03-25-000-2026-00004-00', en: 'Order of July 9 on Decree 1469 of 2025, case 11001-03-25-000-2026-00004-00, in Spanish', url: 'https://www.valoraanalitik.com/wp-content/uploads/2026/07/PQRSDFeb986e.pdf' },
    amodio: { quien: 'Amodio, F., Medina, P. y Morlacco, M.', anio: '2025', titulo: 'Labor Market Power, Self-Employment, and Development, American Economic Review 115(9), 3014-3057', url: 'https://econpapers.repec.org/RePEc:aea:aecrev:v:115:y:2025:i:9:p:3014-57' },
    estefan: { quien: 'Estefan, A. y otros', anio: '2024', titulo: 'Outsourcing Policy and Worker Outcomes: Causal Evidence from a Mexican Ban, NBER Working Paper 32024', url: 'https://www.nber.org/papers/w32024' },
    manning: { quien: 'Manning, A.', anio: '2021', titulo: 'The Elusive Employment Effect of the Minimum Wage, Journal of Economic Perspectives 35(1), 3-26', url: 'https://researchonline.lse.ac.uk/id/eprint/107415/1/manning_edit_revision.pdf' },
    ck94: { quien: 'Card, D. y Krueger, A. B.', anio: '1994', titulo: 'Minimum Wages and Employment: A Case Study of the Fast-Food Industry in New Jersey and Pennsylvania, American Economic Review 84(4), 772-793', url: 'https://davidcard.berkeley.edu/papers/njmin-aer.pdf' },
    nw95: { quien: 'Neumark, D. y Wascher, W.', anio: '1995', titulo: 'The Effect of New Jersey’s Minimum Wage Increase on Fast-Food Employment: A Re-Evaluation Using Payroll Records, NBER Working Paper 5224', url: 'https://www.nber.org/papers/w5224' },
    ck98: { quien: 'Card, D. y Krueger, A. B.', anio: '1998', titulo: 'A Reanalysis of the Effect of the New Jersey Minimum Wage Increase on the Fast-Food Industry with Representative Payroll Data, NBER Working Paper 6386', url: 'https://www.nber.org/papers/w6386' },
    cengiz: { quien: 'Cengiz, D. y otros', anio: '2018', titulo: 'The Effect of Minimum Wages on Low-Wage Jobs: Evidence from the United States Using a Bunching Estimator, CEP Discussion Paper 1531', url: 'https://cep.lse.ac.uk/pubs/download/dp1531.pdf' },
    dube: { quien: 'Dube, A.', anio: '2019', titulo: 'Impacts of Minimum Wages: Review of the International Evidence, HM Treasury', url: 'https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/844350/impacts_of_minimum_wages_review_of_the_international_evidence_Arindrajit_Dube_web.pdf' },
    ns: { quien: 'Neumark, D. y Shirley, P.', anio: '2021', titulo: 'Myth or Measurement: What Does the New Minimum Wage Research Say about Minimum Wages and Job Loss in the United States?, documento de trabajo', en: 'Myth or Measurement: What Does the New Minimum Wage Research Say about Minimum Wages and Job Loss in the United States?, working paper', url: 'https://sites.socsci.uci.edu/~dneumark/MW%20US%20literature.05.pdf' },
    campos: { quien: 'Campos-Vázquez, R. M., Delgado, V. y Rodas, A.', anio: '2020', titulo: 'The Effects of a Place-Based Tax Cut and Minimum Wage Increase on Labor Market Outcomes, IZA Journal of Labor Policy 10(12)', url: 'https://doi.org/10.2478/izajolp-2020-0012' },
    fmi: { quien: 'Lehr, N. H., Schauer, J. y Tuesta, H.', anio: '2026', titulo: 'Minimum Wages and the Informality Constraint, IMF Working Paper 26/126', url: 'https://www.imf.org/-/media/files/publications/wp/2026/english/wpiea2026126-source-pdf.pdf' },
    engbom: { quien: 'Engbom, N. y Moser, C.', anio: '2022', titulo: 'Earnings Inequality and the Minimum Wage: Evidence from Brazil, American Economic Review 112(12), 3803-3847', url: 'https://www.aeaweb.org/articles?id=10.1257/aer.20181506' },
    pp: { quien: 'Pérez Pérez, J.', anio: '2019', titulo: 'El salario mínimo en los sectores formal e informal: evidencia derivada de un choque inflacionario en Colombia, Banco de México, documento 2019-13', en: 'The minimum wage in the formal and informal sectors: evidence from an inflation shock in Colombia, Banco de México working paper 2019-13, in Spanish', url: 'https://www.banxico.org.mx/publicaciones-y-prensa/documentos-de-investigacion-del-banco-de-mexico/%7B344E41EF-5105-C5FF-74D6-8FA5D7D089AC%7D.pdf' },
    bis: { quien: 'Pulido, J., Vargas, H. y Ospina, J.', anio: '2023', titulo: 'The labour market in Colombia: trends, cyclical patterns and the role of wages in the recent inflationary surge, BIS Papers 142, 103-134', url: 'https://www.bis.org/publications/paper-142-inflation-and-labour-markets.pdf' },
    bid: { quien: 'Kaplan, D. y otros', anio: '2026', titulo: 'Efectos de los aumentos del salario mínimo sobre el mercado laboral en Chile (2023-2025), BID para el Ministerio de Hacienda', en: 'Effects of minimum wage increases on the labor market in Chile (2023-2025), IDB for the Ministry of Finance, in Spanish', url: 'https://cms.hacienda.cl/pub/asset/40603a8e07a96/archivo' },
    nmc: { quien: 'Neumark, D. y Munguía Corella, L. F.', anio: '2019', titulo: 'Do Minimum Wages Reduce Employment in Developing Countries? A Survey and Exploration of Conflicting Evidence, NBER Working Paper 26462', url: 'https://ideas.repec.org/p/nbr/nberwo/26462.html' },
    ocde: { quien: 'OECD', anio: '2026', titulo: 'Minimum relative to average wages of full-time workers, base de datos', en: 'Minimum relative to average wages of full-time workers, database', url: 'https://data-explorer.oecd.org/vis?df%5Bds%5D=dsDisseminateFinalDMZ&df%5Bid%5D=DSD_EARNINGS%40MIN2AVE&df%5Bag%5D=OECD.ELS.SAE' },
    oit: { quien: 'Organización Internacional del Trabajo', anio: '2026', titulo: 'Panorama Laboral 2026, América Latina y el Caribe, gráfico 3.6 y página 68', en: 'Panorama Laboral 2026, América Latina y el Caribe, chart 3.6 and page 68, in Spanish', url: 'https://www.ilo.org/sites/default/files/2026-12/Panorama%20Laboral%202026.pdf' },
    enoe: { quien: 'INEGI', anio: '2026', titulo: 'Encuesta Nacional de Ocupación y Empleo, microdatos del tercer trimestre de 2018 y de 2026', en: 'National Survey of Occupation and Employment, microdata for the third quarters of 2018 and 2026, in Spanish', url: 'https://www.inegi.org.mx/programas/enoe/15ymas/#microdatos' },
    dane: { quien: 'DANE', anio: '2026', titulo: 'Carta a la mesa de concertación del salario mínimo, 7 de diciembre, cuadros 7 y 8', en: 'Letter to the minimum wage negotiating board, December 7, tables 7 and 8, in Spanish', url: 'https://www.valoraanalitik.com/wp-content/uploads/2026/12/VERSION-FINAL_CARTA_SMLV_2027_7_DIC_FiltroFinal_Disenado_V2.pdf' },
    maloney: { quien: 'Maloney, W. F. y Núñez, J.', anio: '2001', titulo: 'Measuring the Impact of Minimum Wages: Evidence from Latin America, World Bank Policy Research Working Paper 2597', url: 'https://hdl.handle.net/10986/19665' },
    dere: { quien: 'Derenoncourt, E. y otros', anio: '2025', titulo: 'Minimum Wages and Informality, NBER Working Paper 34445', url: 'https://gceps.princeton.edu/wp-content/uploads/2026/07/wp351_Derenoncourt-Gerard-Lagos-Montialoux_MinimumWages.pdf' },
    bispe: { quien: 'Armas, A. y otros', anio: '2023', titulo: 'Peru: labour market, wages and monetary policy in the aftermath of Covid-19, BIS Papers 142, página 223', en: 'Peru: labour market, wages and monetary policy in the aftermath of Covid-19, BIS Papers 142, page 223', url: 'https://www.bis.org/publications/paper-142-inflation-and-labour-markets.pdf' },
    bx19: { quien: 'Banco de México', anio: '2020', titulo: 'Consideraciones sobre el efecto del incremento al salario mínimo de 2019 sobre los precios, Informe Trimestral de octubre a diciembre de 2019', en: 'Effect of the 2019 minimum wage increase on prices, Quarterly Report for October to December 2019, in Spanish', url: 'https://www.banxico.org.mx/publicaciones-y-prensa/informes-trimestrales/recuadros/%7B56780CA3-EBA3-4742-2582-A6DAF863F9DB%7D.pdf' },
    cp48: { quien: 'Constitución Política de Colombia', anio: '1991', titulo: 'Artículo 48', en: 'Article 48, in Spanish', url: 'http://www.secretariasenado.gov.co/senado/basedoc/constitucion_politica_1991_pr001.html' },
    colp: { quien: 'Colpensiones', anio: '2026', titulo: 'Reajuste de las pensiones de 2026, 28 de enero', en: 'Pension adjustment for 2026, January 28, in Spanish', url: 'https://www.colpensiones.gov.co/publicaciones/5147/pensiones-en-colombia-se-reajustan-en-2026-mas-del-60-suben-con-el-salario-minimo-y-el-resto-con-la-inflacion/' },
    uvb: { quien: 'Congreso de Colombia', anio: '2023', titulo: 'Ley 2294, artículo 313', en: 'Law 2294, article 313, in Spanish', url: 'http://www.secretariasenado.gov.co/senado/basedoc/ley_2294_2023_pr008.html' },
    uma16: { quien: 'Congreso de la Unión de México', anio: '2016', titulo: 'Decreto en materia de desindexación del salario mínimo, Diario Oficial de la Federación, 27 de enero', en: 'Decree on delinking the minimum wage, Diario Oficial de la Federación, January 27, in Spanish', url: 'https://dof.gob.mx/nota_detalle.php?codigo=5423663&fecha=27/01/2016' },
    uma26: { quien: 'INEGI', anio: '2026', titulo: 'Unidad de Medida y Actualización 2026, comunicado 1/26, 8 de enero', en: 'Unidad de Medida y Actualización 2026, release 1/26, January 8, in Spanish', url: 'https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/uma/uma2026.pdf' },
    bx25: { quien: 'Banco de México', anio: '2025', titulo: 'Puntos de referencia en las revisiones salariales, Informe Trimestral de enero a marzo', en: 'Reference points in wage revisions, Quarterly Report for January to March, in Spanish', url: 'https://www.banxico.org.mx/publicaciones-y-prensa/informes-trimestrales/recuadros/%7BF5615848-85B0-75BA-87E1-6574FD893CC1%7D.pdf' },
    esq: { quien: 'Campos-Vázquez, R. M. y Esquivel, G.', anio: '2023', titulo: 'The Effect of the Minimum Wage on Poverty: Evidence from a Quasi-Experiment in Mexico, Journal of Development Studies 59(3), 360-380', url: 'https://econpapers.repec.org/RePEc:taf:jdevst:v:59:y:2023:i:3:p:360-380' },
    ocdereal: { quien: 'OECD', anio: '2026', titulo: 'Real minimum wages at constant prices, base de datos', en: 'Real minimum wages at constant prices, database', url: 'https://data-explorer.oecd.org/vis?df%5Bds%5D=dsDisseminateFinalDMZ&df%5Bid%5D=DSD_EARNINGS%40RMW&df%5Bag%5D=OECD.ELS.SAE' },
    argentina: { quien: 'Ministerio de Economía de Argentina', anio: '2026', titulo: 'Salario mínimo vital y móvil, e IPC nacional del INDEC, series de tiempo de datos.gob.ar', en: 'Minimum wage and INDEC national CPI, time series on datos.gob.ar, in Spanish', url: 'https://apis.datos.gob.ar/series/api/series/?ids=57.1_SMVMM_0_M_34,148.3_INIVELNAL_DICI_M_26&start_date=2016-12&limit=1000' },
  },
  es: String.raw`
El 1 de enero de 2027 el salario mínimo sube 10.5 % en casi todo México[@dof27], 7.5 % en Brasil[@br27] y 10.1 % en Colombia, donde lo acordaron gobierno, empresarios y sindicatos[@co27]. En México y en Colombia es bastante más que la inflación, que en noviembre iba en 3.88 %[@inpc] y 6.62 % al año[@ipc].

¿Una subida así deja a alguien sin trabajo? Depende de cuánto poder tienen las empresas al contratar, de qué tan cerca queda el mínimo del sueldo de la mayoría y de cuánta gente trabaja por fuera de la ley.

| País | Hoy, al mes | Desde el 1 de enero de 2027 |
| México | 9582 pesos[@dof26] | 10 589 |
| Colombia | 1 750 905 pesos[@d1469] | 1 927 746 |
| Brasil | 1621 reales[@br26] | 1743 |
| Chile | 553 553 pesos[@cl] | se ajusta con la inflación de mayo a diciembre |
| Perú | 1230 soles[@pe] | igual, y 1300 antes de julio, por otro decreto |
| Argentina | 406 400 pesos[@ar] | 414 200 |
^ Montos legales al 23 de diciembre de 2026. México lo fija por día: 315.04 pesos, y más en la frontera norte. El de Colombia va sin auxilio de transporte; el decreto que fijó el de 2026 está demandado y en julio seguía sin fallo de fondo[@ce].

## Dos modelos, dos respuestas

En un *mercado competitivo* muchas empresas buscan a los mismos trabajadores y ninguna decide sola cuánto se paga. Contratan mientras lo que una persona produce valga al menos lo que cobra. Si la ley pone un piso por encima del sueldo que ya se pagaba, algunos puestos dejan de salir a cuenta y más gente busca trabajo.

El otro modelo es el *monopsonio*: una empresa que puede fijar el sueldo porque es la única del lugar o porque cambiar de trabajo cuesta. Imagina un pueblo con un solo empleador. La primera persona acepta trabajar por 7 pesos la hora, la segunda por 8, y así. Cada puesto que se suma rinde un peso menos: 23 por hora el primero, 22 el segundo. Como todos cobran lo mismo, tener a seis personas sale a 12 pesos cada una. La séptima pide 13, y habría que subirles un peso también a las otras seis:

$$ 13 + 6 \times (13 - 12) = 19 $$

Costaría 19 y su puesto rinde 17, así que no la contratan. Ahora la ley fija un mínimo de 15. Como las seis ya cobran eso, la séptima cuesta solo 15 y entra, y detrás la octava y la novena, con puestos que rinden 16 y 15. El empleo sube de seis a nueve y la ganancia de la empresa baja de 51 a 36 pesos por hora. Con 18 se vuelve a seis empleos y con 20 quedan cuatro.

{{mercado}}

¿Cuál se parece más a la realidad? Depende del lugar. En Perú, el poder de las empresas para fijar sueldos crece cuando el empleo se concentra en pocas, y menos donde abunda el trabajo por cuenta propia[@amodio]. En México, prohibir la subcontratación de personal en 2021 subió los sueldos de la industria sin bajar el empleo, señal de monopsonio según los autores, aunque también cayó la inversión y cerraron más empresas[@estefan]. Pasada cierta altura, el empleo cae en los dos modelos[@manning].

## Treinta años de estudios

En abril de 1992 Nueva Jersey subió su mínimo de 4.25 a 5.05 dólares la hora y la vecina Pensilvania no movió el suyo. Card y Krueger encuestaron 410 restaurantes de comida rápida antes y después, y el empleo de Nueva Jersey creció frente al de Pensilvania[@ck94]. Neumark y Wascher repitieron la cuenta con las nóminas de 230 restaurantes y les dio una caída de 4.6 %[@nw95]. Card y Krueger volvieron con registros oficiales: el empleo había crecido igual o un poco más en Nueva Jersey[@ck98].

Cengiz y otros aplicaron la misma idea, comparar con lugares donde la ley no cambió, a 138 alzas estatales de Estados Unidos entre 1979 y 2016. El sueldo de los trabajadores afectados subió 6.8 % y su empleo no cambió más allá del margen de error[@cengiz].

Los repasos de conjunto tampoco coinciden. Dube juntó 48 estimaciones de varios países: en la mediana, por cada 1 % que sube el sueldo de los afectados, su empleo baja 0.16 %[@dube]. Neumark y Shirley juntaron las de Estados Unidos: 79 % son negativas, y la evidencia es más fuerte para jóvenes y personas con menos estudios[@ns]. Una cuenta mide el tamaño y la otra, el signo, así que las dos pueden ser ciertas.

## En América Latina

| Dónde y cuándo | Qué midieron |
| México, frontera norte, 2019: el mínimo se duplicó y bajaron impuestos | El ingreso laboral subió 9 % más que en otros municipios; el empleo formal creció 1.6 % menos, con un margen que incluye el cero[@campos] |
| México, resto del país, 2016 a 2025: +145 % real | Sin efecto visible en el empleo y formalidad apenas menor. Donde el alza pesaba más, los formales peor pagados ganaron cerca de 4 % más[@fmi] |
| Brasil, 1996 a 2018: +128 % real | Explica 45 % de una gran caída de la desigualdad salarial. Poco efecto en el empleo: la gente pasó a empresas más productivas[@engbom] |
| Colombia, 1999: +6.75 % real | Sin efecto en el empleo formal e indicios débiles de una baja en el informal[@pp] |
| Colombia, estudio del banco central de 2022 | Cada 1 % real de alza baja 1 % el empleo formal[@bis] |
| Chile, 2023 a 2025 | Donde el alza pesaba más, los sueldos subieron 3.5 % más y el empleo formal 4 % menos; en todo el país, entre 0.2 y 0.4 % menos. Sus autores avisan que la evidencia no es concluyente[@bid] |
^ *Real* quiere decir descontada la inflación.

Un repaso de estudios en países en desarrollo encuentra resultados mezclados: las caídas de empleo aparecen más donde el mínimo queda alto, la ley se hace cumplir y se mira al empleo formal o a los más vulnerables[@nmc].

## Qué tan alto está

La altura se mide contra el *salario mediano*, el de quien queda en la mitad al ordenar a todos por lo que ganan. En Colombia, el mínimo de 2025 era 90.5 % del salario mediano de tiempo completo, la proporción más alta de los 33 países con dato en la OCDE. En México pasó de 38.7 % en 2015 a 74.9 % en 2025[@ocde]. La cifra cambia según a quién se cuente: un estudio del FMI calcula 60 % para México[@fmi].

{{relacion}}

El estudio de las 138 alzas cubre mínimos de entre 37 y 59 % de la mediana, y sus autores advierten que más arriba la pregunta sigue abierta[@cengiz]. Colombia, Costa Rica, México y Chile ya están más arriba.

## A quién le llega

Un empleo es *informal* cuando no está registrado ni da seguridad social, y ahí la ley casi no entra. En el primer semestre de 2026 lo era el 53.6 % en México, el 53.5 % en Colombia y el 25.4 % en Chile[@oit].

{{personas}}

En la [[personas]], uno de cada cuatro empleados formales y casi dos de cada tres informales dicen ganar menos que el mínimo. Con los sueldos y el mínimo de 2018, casi ningún formal quedaba por debajo. En Colombia, de enero a septiembre de 2026, el 76 % de los trabajadores informales, de cualquier jornada y también por cuenta propia, ganaba menos de 95 % del mínimo, contra 9 % de los formales[@dane].

A veces el mínimo mueve también sueldos que la ley no alcanza, porque sirve de referencia: es el *efecto faro*[@maloney]. En Brasil, entre 2000 y 2009, los informales de empresas formales recibieron 88 % del aumento que tuvieron los formales; los de empresas informales, 59 %, y quienes trabajaban por su cuenta, nada[@dere]. En México, el estudio del FMI no lo encuentra entre los empleados informales[@fmi].

## Precios, pensiones y otros sueldos

Parte del alza la pagan los clientes. En Colombia, 10 puntos más de alza le suman hasta 1.4 puntos a la inflación, según datos de 2010 a 2019[@bis]. Un alza de 10 % en Perú sube los precios 0.73 % en un año[@bispe]. La de México en 2019 sumó 0.42 puntos frente a una de 5 %[@bx19].

El mínimo arrastra además pagos que no son sueldos. En Colombia ninguna pensión puede ser menor[@cp48] y 60.8 % de las que paga Colpensiones sube con él[@colp]; las multas y los trámites dejaron de hacerlo en 2024[@uvb]. México cortó ese lazo en 2016[@uma16] con la UMA, una unidad que sigue a la inflación y en 2026 vale 117.31 pesos al día[@uma26].

Entre los sueldos hay *compresión*: los de abajo se acercan a los de en medio. De enero de 2024 a enero de 2025, los trabajadores registrados de México que ganaban entre uno y dos mínimos recibieron en promedio 15.4 % más; los que ganaban más de tres, 7.9 %[@bx25].

En la frontera norte de México, el alza de 2019 bajó entre 2.6 y 3.0 puntos la pobreza que se mide con los ingresos del trabajo. La que quedó se hizo más honda, sobre todo porque el alza no llega a los hogares donde nadie tiene sueldo[@esq].

## Cuánto compra

El mínimo de México perdió 56 % de su poder de compra entre 1984 y 1999 y casi no se movió hasta 2015. El de 2025 compra 2.64 veces lo que compraba en 1999, y 16 % más que en 1984[@ocdereal]: el año de partida cambia la historia. El de Colombia compra 52 % más que en 1984, sin una caída parecida en el camino. En Argentina, el de 2025 compraba cerca de la mitad que el de 2018[@argentina]. En el primer semestre de 2026 el mínimo compraba 8.6 % más que un año antes en México y 16.4 % más en Colombia[@oit].

{{compra}}

## Ejercicios

?? En el pueblo de la [[mercado]] la ley fija un mínimo de 16. ¿Cuántos empleos hay con muchas empresas y cuántos con una sola? ¿Cuánta gente se queda buscando?
=> Ocho en los dos casos, porque el noveno puesto solo rinde 15. A 16 aceptarían trabajar diez personas, así que dos se quedan buscando. Sin mínimo eran nueve con muchas empresas y seis con una sola.

?? De cada 100 pesos que gasta una cafetería, 40 son sueldos, y la mitad de ellos está en el mínimo. El mínimo sube 10 % y los demás sueldos no. ¿Cuánto suben sus costos?
=> 40 × 0.5 × 10 % = 2 pesos de cada 100, un 2 %. Si subiera sus precios en esa misma proporción, un café de 50 pesos costaría 51.

?? De enero a septiembre de 2026 Colombia tuvo 4.4 % más trabajadores formales que un año antes[@dane], después de un alza del mínimo de 23 %[@d1469]. ¿Prueba eso que el alza no quitó empleos?
=> No. Falta saber cuántos habría tenido sin ella, porque la economía también se movió por otras razones. Para eso los estudios buscan un grupo de comparación, como Pensilvania en 1992.
`,
  en: String.raw`
On January 1, 2027 the minimum wage goes up 10.5% in most of Mexico[@dof27], 7.5% in Brazil[@br27] and 10.1% in Colombia, where government, employers and unions agreed on it[@co27]. In Mexico and Colombia that is well above inflation, which in November was running at 3.88%[@inpc] and 6.62% a year[@ipc].

Does a rise like that put anyone out of work? It depends on how much power firms have when they hire, on how close the minimum sits to what most people earn, and on how many people work outside the law.

| Country | Today, per month | From January 1, 2027 |
| Mexico | 9582 pesos[@dof26] | 10,589 |
| Colombia | 1,750,905 pesos[@d1469] | 1,927,746 |
| Brazil | 1621 reais[@br26] | 1743 |
| Chile | 553,553 pesos[@cl] | adjusted for inflation from May to December |
| Peru | 1230 soles[@pe] | unchanged, then 1300 before July, by another decree |
| Argentina | 406,400 pesos[@ar] | 414,200 |
^ Legal amounts as of December 23, 2026. Mexico sets it by the day: 315.04 pesos, and more on the northern border. Colombia’s leaves out the transport allowance; the decree that set the 2026 amount is being challenged and in July there was still no final ruling[@ce].

## Two models, two answers

In a *competitive market* many firms look for the same workers and none of them decides alone what to pay. They hire as long as what a person produces is worth at least what that person is paid. If the law sets a floor above the wage that was already being paid, some jobs stop being worth filling and more people look for work.

The other model is *monopsony*: a firm that can set the wage because it is the only one around or because changing jobs is costly. Picture a town with a single employer. The first person will work for 7 pesos an hour, the second for 8, and so on. Each extra job yields one peso less: 23 an hour the first, 22 the second. Since everyone is paid the same, having six people costs 12 pesos each. The seventh asks for 13, and the other six would have to get one more peso too:

$$ 13 + 6 \times (13 - 12) = 19 $$

That person would cost 19 and the job yields 17, so the hire does not happen. Now the law sets a minimum of 15. As the six already earn that, the seventh costs only 15 and gets in, followed by the eighth and the ninth, with jobs that yield 16 and 15. Employment goes from six to nine and the firm’s profit drops from 51 to 36 pesos an hour. At 18 it is back to six jobs and at 20 four are left.

{{mercado}}

Which one looks more like the real world? It depends on the place. In Peru, firms’ power to set wages grows when employment is concentrated in a few of them, and less so where self-employment is common[@amodio]. In Mexico, the 2021 ban on outsourcing staff raised pay in manufacturing without lowering employment, a sign of monopsony according to the authors, although investment also fell and more firms closed[@estefan]. Beyond a certain height, employment falls in both models[@manning].

## Thirty years of studies

In April 1992 New Jersey raised its minimum from 4.25 to 5.05 dollars an hour and neighboring Pennsylvania left its own where it was. Card and Krueger surveyed 410 fast-food restaurants before and after, and employment in New Jersey grew relative to Pennsylvania[@ck94]. Neumark and Wascher repeated the calculation with payroll records from 230 restaurants and got a 4.6% drop[@nw95]. Card and Krueger came back with official records: employment had grown as much or slightly more in New Jersey[@ck98].

Cengiz and coauthors applied the same idea, comparing with places where the law did not change, to 138 state increases in the United States between 1979 and 2016. Pay for the affected workers went up 6.8% and their employment did not change beyond the margin of error[@cengiz].

The broad reviews do not agree either. Dube gathered 48 estimates from several countries: at the median, for every 1% rise in the pay of affected workers, their employment falls 0.16%[@dube]. Neumark and Shirley gathered the ones for the United States: 79% are negative, and the evidence is stronger for young people and those with less schooling[@ns]. One count measures size and the other, sign, so both can be true.

## In Latin America

| Where and when | What they measured |
| Mexico, northern border, 2019: the minimum doubled and taxes were cut | Labor income rose 9% more than in other municipalities; formal employment grew 1.6% less, with a margin that includes zero[@campos] |
| Mexico, rest of the country, 2016 to 2025: +145% real | No visible effect on employment and slightly less formality. Where the rise weighed more, the worst-paid formal workers earned about 4% more[@fmi] |
| Brazil, 1996 to 2018: +128% real | Explains 45% of a large fall in earnings inequality. Little effect on employment: people moved to more productive firms[@engbom] |
| Colombia, 1999: +6.75% real | No effect on formal employment and weak signs of a drop in informal employment[@pp] |
| Colombia, 2022 central bank study | Each 1% real increase lowers formal employment by 1%[@bis] |
| Chile, 2023 to 2025 | Where the rise weighed more, wages grew 3.5% more and formal employment 4% less; nationwide, between 0.2 and 0.4% less. Its authors warn that the evidence is not conclusive[@bid] |
^ *Real* means net of inflation.

A review of studies in developing countries finds mixed results: job losses show up more where the minimum is high, the law is enforced and the study looks at formal employment or at the most vulnerable[@nmc].

## How high it is

The height is measured against the *median wage*, that of the person who ends up in the middle when everyone is lined up by what they earn. In Colombia, the 2025 minimum was 90.5% of the median full-time wage, the highest share among the 33 countries with OECD data. In Mexico it went from 38.7% in 2015 to 74.9% in 2025[@ocde]. The number changes with who is counted: an IMF study puts Mexico at 60%[@fmi].

{{relacion}}

The study of the 138 increases covers minimums between 37 and 59% of the median, and its authors warn that higher up the question is still open[@cengiz]. Colombia, Costa Rica, Mexico and Chile are already higher.

## Who it reaches

A job is *informal* when it is not registered and carries no social security, and the law hardly gets in there. In the first half of 2026 that was the case for 53.6% of workers in Mexico, 53.5% in Colombia and 25.4% in Chile[@oit].

{{personas}}

In [[personas]], one in four formal employees and almost two in three informal ones say they earn less than the minimum. With the wages and the minimum of 2018, hardly any formal employee was below it. In Colombia, from January to September 2026, 76% of informal workers, of any hours and including the self-employed, earned less than 95% of the minimum, against 9% of formal ones[@dane].

Sometimes the minimum also moves wages the law does not reach, because it serves as a reference: the *lighthouse effect*[@maloney]. In Brazil, between 2000 and 2009, informal employees in formal firms got 88% of the increase formal workers had; those in informal firms, 59%, and the self-employed, nothing[@dere]. In Mexico, the IMF study does not find it among informal employees[@fmi].

## Prices, pensions and other wages

Customers pay for part of the rise. In Colombia, 10 more points of increase add as much as 1.4 points to inflation, according to data from 2010 to 2019[@bis]. A 10% increase in Peru raises prices 0.73% within a year[@bispe]. The one in Mexico in 2019 added 0.42 points compared with one of 5%[@bx19].

The minimum also drags along payments that are not wages. In Colombia no pension can be lower[@cp48], and 60.8% of those paid by Colpensiones rise with it[@colp]; fines and paperwork fees stopped doing so in 2024[@uvb]. Mexico cut that tie in 2016[@uma16] with the UMA, a unit that follows inflation and in 2026 is worth 117.31 pesos a day[@uma26].

Among wages there is *compression*: those at the bottom move closer to those in the middle. From January 2024 to January 2025, registered workers in Mexico who earned between one and two minimums got an average raise of 15.4%; those who earned more than three, 7.9%[@bx25].

On Mexico’s northern border, the 2019 increase lowered poverty measured by labor income by between 2.6 and 3.0 points. The poverty that remained got deeper, mainly because the rise does not reach households where nobody has a wage[@esq].

## What it buys

Mexico’s minimum lost 56% of its purchasing power between 1984 and 1999 and barely moved until 2015. The 2025 one buys 2.64 times what it bought in 1999, and 16% more than in 1984[@ocdereal]: the starting year changes the story. Colombia’s buys 52% more than in 1984, with no comparable fall along the way. In Argentina, the 2025 minimum bought about half as much as the 2018 one[@argentina]. In the first half of 2026 the minimum bought 8.6% more than a year earlier in Mexico and 16.4% more in Colombia[@oit].

{{compra}}

## Exercises

?? In the town of [[mercado]] the law sets a minimum of 16. How many jobs are there with many firms, and how many with a single one? How many people are left searching?
=> Eight in both cases, because the ninth job yields only 15. At 16, ten people would be willing to work, so two are left searching. Without a minimum it was nine with many firms and six with a single one.

?? Out of every 100 pesos a coffee shop spends, 40 are wages, and half of those are at the minimum. The minimum goes up 10% and the other wages do not. How much do its costs rise?
=> 40 × 0.5 × 10% = 2 pesos out of every 100, or 2%. If it raised its prices by that same share, a 50-peso coffee would cost 51.

?? From January to September 2026 Colombia had 4.4% more formal workers than a year earlier[@dane], after a 23% increase in the minimum[@d1469]. Does that prove the increase cost no jobs?
=> No. We would need to know how many there would have been without it, because the economy also moved for other reasons. That is why studies look for a comparison group, such as Pennsylvania in 1992.
`,
};
export default nota;
