// Nota: medición de espesores por ultrasonido, velocidad de corrosión y vida remanente.
import { useMemo, useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { BotonFigura, COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano, { trazo } from '../Plano';

// --- Figura 1: el eco ---------------------------------------------------------------------
/** Velocidad del sonido en acero de bajo carbono, m/s: recta entre los dos extremos de Tai y otros (2023). */
const velocidad = (celsius: number) => 5915.8 - ((5915.8 - 5696.9) / 220) * (celsius - 30);
const VENTANA = 12;                             // µs que caben en la pantalla

function Eco({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [e, setE] = useState(10);
  const [T, setT] = useState(20);
  const [corrige, setCorrige] = useState('no');
  const v = velocidad(T);
  const t1 = (2 * e * 1000) / v;                // µs
  const lee = (t1 * (corrige === 'si' ? v : velocidad(20))) / 2000;
  const error = lee - e;

  return (
    <Figura
      id="eco"
      titulo={es ? 'El pulso va, rebota y vuelve' : 'The pulse goes down, bounces and comes back'}
      pie={es
        ? 'La pared está vista de lado: los puntos son el metal y se mueven cuando pasa el pulso. La curva es lo que muestra la pantalla del equipo. La velocidad del sonido sale de las mediciones de Tai y otros[@tai] en un acero de bajo carbono.'
        : 'The wall is seen from the side: the dots are the metal, and they move as the pulse goes by. The curve is what the gauge shows on its screen. The speed of sound comes from the measurements by Tai et al.[@tai] on a low-carbon steel.'}
      datos={<>
        <Dato valor={`${cifra(e, 1)} mm`} nombre={es ? 'espesor real' : 'real thickness'} />
        <Dato valor={`${cifra(lee, 2)} mm`} nombre={es ? 'marca el equipo' : 'the gauge reads'} tono={Math.abs(error) < 0.03 ? 'bien' : 'mal'} />
        <Dato valor={`${cifra(t1, 2)} µs`} nombre={es ? 'ida y vuelta' : 'round trip'} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Espesor de la pared' : 'Wall thickness'} valor={e} min={4} max={20} paso={0.5} alMover={setE} escrito={`${cifra(e, 1)} mm`} />
        <Deslizador nombre={es ? 'Temperatura del metal' : 'Metal temperature'} valor={T} min={20} max={250} paso={5} alMover={setT} escrito={`${T} °C`} />
        <Opciones nombre={es ? '¿El equipo corrige la velocidad por temperatura?' : 'Does the gauge correct the speed for temperature?'} valor={corrige} alElegir={setCorrige}
          de={[{ v: 'no', x: es ? 'No, se calibró a 20 °C' : 'No, it was calibrated at 20 °C' }, { v: 'si', x: es ? 'Sí' : 'Yes' }]} />
      </>}
    >
      <Lienzo
        alto={330} altoCel={398}
        aria={es ? `Un pulso baja por una pared de ${e} mm y vuelve a los ${cifra(t1, 2)} microsegundos` : `A pulse travels down a ${e} mm wall and comes back after ${cifra(t1, 2)} microseconds`}
        pintar={(g, { w, h, t, cel }) => {
          const pared = cel ? { x: 8, y: 48, w: w - 16, h: 138 } : { x: 6, y: 56, w: w * 0.4, h: h - 84 };
          const porMm = pared.h / 21;
          const fondo = pared.y + e * porMm;
          const cx = pared.x + pared.w / 2;
          // el pulso: por dónde va y qué tan fuerte llega
          const u = (t * 1.9) % (VENTANA + 1.2);
          const camino = (u * v) / 1000;
          const rebotes = Math.floor(camino / e);
          const resto = camino - rebotes * e;
          const hondo = rebotes % 2 ? e - resto : resto;
          const fuerza = u > VENTANA ? 0 : 0.8 ** rebotes;
          const ancho = 26 + camino * 0.9;
          const calor = (T - 20) / 230;
          const paso = 8.6;
          for (let y = pared.y + 4; y < fondo - 1; y += paso) {
            for (let x = pared.x + 4; x < pared.x + pared.w; x += paso) {
              const d = (y - pared.y) / porMm - hondo;
              const lado = Math.exp(-(((x - cx) / ancho) ** 2));
              const onda = fuerza * lado * Math.exp(-((d / 0.95) ** 2));
              const sube = fuerza * lado * Math.exp(-((d / 1.5) ** 2)) * Math.cos(d * 2.4) * 5;
              const tiembla = calor * 1.5;
              const px = x + Math.sin(t * 21 + x * 3 + y) * tiembla;
              const py = y + sube + Math.cos(t * 19 + y * 5 + x) * tiembla;
              g.fillStyle = onda > 0.1 ? `rgba(${200 + 55 * onda | 0},${236 | 0},255,${Math.min(1, 0.35 + onda)})` : `rgba(${118 + 120 * calor | 0},${150 - 14 * calor | 0},${205 - 110 * calor | 0},.62)`;
              g.beginPath();
              g.arc(px, py, 1.35 + onda * 2.1, 0, 7);
              g.fill();
            }
          }
          // caras de la pared
          g.strokeStyle = 'rgba(200,214,240,.8)';
          g.lineWidth = 1.5;
          [pared.y, fondo].forEach((y) => { g.beginPath(); g.moveTo(pared.x, y); g.lineTo(pared.x + pared.w, y); g.stroke(); });
          // la sonda
          g.fillStyle = COLOR.naranja;
          g.beginPath(); g.roundRect(cx - 27, pared.y - 25, 54, 24, 5); g.fill();
          g.strokeStyle = 'rgba(224,123,57,.75)'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(cx + 14, pared.y - 25); g.quadraticCurveTo(cx + 22, pared.y - 46, cx + 62, pared.y - 46); g.stroke();
          // la cota del espesor
          g.font = letra(13, 600); g.fillStyle = '#e8edf8'; g.textAlign = 'left'; g.textBaseline = 'middle';
          const xc = pared.x + 14;
          g.strokeStyle = '#e8edf8'; g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(xc, pared.y + 3); g.lineTo(xc, fondo - 3); g.stroke();
          const texto = `${cifra(e, 1)} mm`;
          const medio = (pared.y + fondo) / 2;
          g.fillStyle = '#0a0e1b'; g.fillRect(xc - 4, medio - 10, g.measureText(texto).width + 12, 20);
          g.fillStyle = '#e8edf8'; g.fillText(texto, xc + 2, medio + 1);

          // la pantalla del equipo
          const p = cel ? { x: 10, y: 222, w: w - 20, h: 126 } : { x: w * 0.46, y: 30, w: w * 0.54 - 10, h: h - 78 };
          const X = (us: number) => p.x + (us / VENTANA) * p.w;
          const cero = p.y + p.h * 0.55;
          g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1;
          g.fillStyle = 'rgba(170,180,200,.95)'; g.font = letra(12); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
          for (let us = 0; us <= VENTANA; us += 2) {
            g.beginPath(); g.moveTo(X(us), p.y); g.lineTo(X(us), p.y + p.h); g.stroke();
            g.fillText(String(us), X(us), p.y + p.h + 17);
          }
          g.fillText(es ? 'tiempo, en millonésimas de segundo' : 'time, in millionths of a second', p.x + p.w / 2, p.y + p.h + 36);
          const senal = (us: number) => {
            let a = Math.exp(-((us / 0.16) ** 2)) * Math.cos(us * 17);
            for (let k = 1; k * t1 < VENTANA + 1; k++) a += 0.86 * 0.78 ** (k - 1) * Math.exp(-(((us - k * t1) / 0.17) ** 2)) * Math.cos((us - k * t1) * 17);
            return a;
          };
          const dibuja = (hasta: number, color: string, grueso: number) => {
            g.strokeStyle = color; g.lineWidth = grueso; g.lineJoin = 'round';
            g.beginPath();
            for (let us = 0; us <= hasta; us += 0.03) g.lineTo(X(us), cero - senal(us) * p.h * 0.42);
            g.stroke();
          };
          dibuja(VENTANA, 'rgba(77,143,240,.34)', 1.5);
          dibuja(Math.min(u, VENTANA), '#8fc0ff', 2);
          if (u <= VENTANA) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(u), cero - senal(u) * p.h * 0.42, 3.6, 0, 7); g.fill(); }
          // lo que se mide: del disparo al primer eco
          const yc = p.y + 6;
          g.strokeStyle = COLOR.naranja; g.lineWidth = 2;
          g.beginPath(); g.moveTo(X(0), yc); g.lineTo(X(t1), yc); g.moveTo(X(0), yc - 5); g.lineTo(X(0), yc + 5); g.moveTo(X(t1), yc - 5); g.lineTo(X(t1), yc + 5); g.stroke();
          g.fillStyle = '#e8edf8'; g.font = letra(13, 600); g.textAlign = 'center';
          g.fillText(`t = ${cifra(t1, 2)}`, Math.max(X(t1 / 2), p.x + 32), yc - 10);
        }}
      />
    </Figura>
  );
}

// --- Figura 2: de las lecturas a la fecha ---------------------------------------------------
const PLAZO: Record<string, number> = { 1: 5, 2: 10, 3: 10 };
const HOY = 20;
const NUEVO = 9.5;

function Vida({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [ahora, setAhora] = useState(7.1);
  const [antes, setAntes] = useState(8.1);
  const [hace, setHace] = useState(5);
  const [pide, setPide] = useState(4);
  const [clase, setClase] = useState('1');
  const larga = (NUEVO - ahora) / HOY;
  const corta = (antes - ahora) / hace;
  const V = Math.max(larga, corta, 0);
  const vida = V > 0.001 ? Math.max(0, (ahora - pide) / V) : Infinity;
  const plazo = Math.min(vida / 2, PLAZO[clase]);
  const FIN = 60;
  const anios = (x: number) => `${cifra(x, x < 30 ? 1 : 0)} ${es ? 'años' : 'years'}`;
  const color = { larga: COLOR.azul, corta: COLOR.naranja };

  return (
    <Figura
      id="vida"
      titulo={es ? 'Cuándo hay que volver a medir' : 'When to measure again'}
      pie={es
        ? 'Tubo inventado: 9.5 mm cuando era nuevo y 20 años en servicio. La figura toma la mayor de las dos velocidades. El año cero es el de la instalación.'
        : 'Made-up pipe: 9.5 mm when new and 20 years in service. The figure takes the larger of the two rates. Year zero is the year of installation.'}
      datos={<>
        <Dato valor={`${cifra(V, 2)} mm`} nombre={es ? 'se pierden por año' : 'lost per year'} />
        <Dato valor={Number.isFinite(vida) ? anios(vida) : '—'} nombre={es ? 'de vida remanente' : 'of remaining life'} tono={vida < 4 ? 'mal' : undefined} />
        <Dato valor={anios(plazo)} nombre={es ? 'para volver a medir' : 'until the next reading'} tono="bien" />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Lectura de hoy' : 'Today’s reading'} valor={ahora} min={3} max={9.4} paso={0.1} alMover={(x) => { setAhora(x); if (x > antes) setAntes(x); }} escrito={`${cifra(ahora, 1)} mm`} />
        <Deslizador nombre={es ? 'Lectura anterior' : 'Previous reading'} valor={antes} min={3} max={9.5} paso={0.1} alMover={(x) => setAntes(Math.max(x, ahora))} escrito={`${cifra(antes, 1)} mm`} />
        <Deslizador nombre={es ? 'Años entre esas dos lecturas' : 'Years between those two readings'} valor={hace} min={1} max={12} alMover={setHace} escrito={String(hace)} />
        <Deslizador nombre={es ? 'Espesor requerido' : 'Required thickness'} valor={pide} min={2} max={7} paso={0.1} alMover={setPide} escrito={`${cifra(pide, 1)} mm`} />
        <Opciones nombre={es ? 'Clase de la tubería' : 'Piping class'} valor={clase} alElegir={setClase}
          de={['1', '2', '3'].map((c) => ({ v: c, x: es ? `Clase ${c}, tope ${PLAZO[c]} años` : `Class ${c}, limit ${PLAZO[c]} years` }))} />
      </>}
    >
      <Plano
        x={[0, FIN]} y={[0, 10]} alto={360} marcasX={[0, 10, 20, 30, 40, 50, 60]} marcasY={[0, 2, 4, 6, 8, 10]}
        nombreX={es ? 'años de servicio' : 'years in service'} nombreY={es ? 'espesor de la pared, mm' : 'wall thickness, mm'}
        aria={es ? `La pared llega al espesor requerido en ${Number.isFinite(vida) ? cifra(vida, 1) : 'más de 60'} años` : `The wall reaches the required thickness in ${Number.isFinite(vida) ? cifra(vida, 1) : 'over 60'} years`}
      >
        {({ X, Y, arr, aba, der, cel }) => {
          const recta = (tasa: number, tono: string, fuerte: boolean) => {
            const llega = tasa > 0.001 ? Math.min(FIN, HOY + ahora / tasa) : FIN;
            return <path d={trazo([[X(HOY), Y(ahora)], [X(llega), Y(Math.max(0, ahora - tasa * (llega - HOY)))]])} stroke={tono} strokeWidth={fuerte ? 2.5 : 1.5} strokeDasharray={fuerte ? undefined : '5 5'} fill="none" />;
          };
          const fin = HOY + vida;
          return (
            <>
              <rect x={X(0)} y={Y(pide)} width={der - X(0)} height={aba - Y(pide)} fill={COLOR.mal} opacity={0.1} />
              <line x1={X(0)} x2={der} y1={Y(pide)} y2={Y(pide)} stroke={COLOR.mal} strokeWidth={1.5} />
              <text x={X(0) + 8} y={Y(pide) + 18} className="fill-gray-200 text-[13px]">{es ? 'debajo de aquí no cumple' : 'too thin from here down'}</text>
              <path d={trazo([[X(0), Y(NUEVO)], [X(HOY), Y(ahora)]])} stroke={color.larga} strokeWidth={1.5} strokeOpacity={0.6} fill="none" />
              <path d={trazo([[X(HOY - hace), Y(antes)], [X(HOY), Y(ahora)]])} stroke={color.corta} strokeWidth={1.5} strokeOpacity={0.6} fill="none" />
              {recta(larga, color.larga, larga >= corta)}
              {recta(corta, color.corta, corta > larga)}
              <line x1={X(HOY + plazo)} x2={X(HOY + plazo)} y1={arr} y2={aba} stroke={COLOR.bien} strokeWidth={1.5} strokeDasharray="3 4" />
              <text x={X(HOY + plazo) + 7} y={arr + 14} className="fill-gray-100 text-[13px] font-semibold">{es ? 'volver a medir' : 'measure again'}</text>
              {fin <= FIN && <circle cx={X(fin)} cy={Y(pide)} r={5} fill={COLOR.mal} stroke="#0a0e1b" strokeWidth={2} />}
              {([[0, NUEVO, es ? 'nuevo' : 'new'], [HOY - hace, antes, ''], [HOY, ahora, es ? 'hoy' : 'today']] as [number, number, string][]).map(([a, b, n], i) => (
                <g key={i}>
                  <circle cx={X(a)} cy={Y(b)} r={5.5} fill="#fff" stroke="#0a0e1b" strokeWidth={2} />
                  {n && <text x={X(a) + (i ? -9 : 9)} y={Y(b) + (i ? 22 : -10)} textAnchor={i ? 'end' : 'start'} className="fill-gray-200 text-[13px]">{n}{cel ? '' : `, ${cifra(b, 1)} mm`}</text>}
                </g>
              ))}
            </>
          );
        }}
      </Plano>
      <Leyenda de={[
        { color: color.larga, x: `${es ? 'Velocidad larga' : 'Long-term rate'}: ${cifra(larga, 2)} mm/${es ? 'año' : 'year'}` },
        { color: color.corta, x: `${es ? 'Velocidad corta' : 'Short-term rate'}: ${cifra(corta, 2)} mm/${es ? 'año' : 'year'}` },
      ]} />
    </Figura>
  );
}

// --- Figura 3: la picadura más honda --------------------------------------------------------
const [COLS, FILS] = [24, 12];
const ZONAS = COLS * FILS;
const [LAMBDA, ALFA] = [0.736, 0.541];           // los del tanque de Shibata, mm
const sortear = (semilla: number) => { const a = azarDe(semilla); return Array.from({ length: ZONAS }, () => Math.max(0.05, LAMBDA - ALFA * Math.log(-Math.log(a())))); };
/** Ajuste por momentos: media y desviación de los máximos medidos. */
const ajustar = (x: number[]) => {
  const media = x.reduce((s, v) => s + v, 0) / x.length;
  const desv = Math.sqrt(x.reduce((s, v) => s + (v - media) ** 2, 0) / (x.length - 1));
  const alfa = (desv * Math.sqrt(6)) / Math.PI;
  return { alfa, lambda: media - 0.5772 * alfa };
};
const escoger = (semilla: number, cuantas: number) => {
  const a = azarDe(semilla + 999);
  const s = new Set<number>();
  while (s.size < cuantas) s.add(Math.floor(a() * ZONAS));
  return s;
};
const TONOS = ['#1d2b4d', '#234780', '#2f69b8', '#4d8ff0', '#8bb8ff', '#d3e4ff'];
const tono = (d: number) => TONOS[Math.min(TONOS.length - 1, Math.floor(d / 0.7))];

function Picaduras({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [semilla, setSemilla] = useState(7);
  const [elegidas, setElegidas] = useState(() => escoger(7, 10));
  const [ver, setVer] = useState(false);
  const [muchos, setMuchos] = useState<{ modo: number; p90: number } | null>(null);
  const fondo = useMemo(() => sortear(semilla), [semilla]);
  const medidas = [...elegidas].map((i) => fondo[i]);
  const { alfa, lambda } = medidas.length > 2 ? ajustar(medidas) : { alfa: 0, lambda: 0 };
  const espera = lambda + alfa * Math.log(ZONAS);
  const peor = fondo.indexOf(Math.max(...fondo));
  const otro = () => { const s = semilla + 1; setSemilla(s); setElegidas(escoger(s, 10)); setVer(false); };
  const repetir = () => {
    let [a, b] = [0, 0];
    for (let k = 0; k < 1000; k++) {
      const f = sortear(5000 + k);
      const aj = ajustar([...escoger(5000 + k, 10)].map((i) => f[i]));
      const m = Math.max(...f);
      if (m > aj.lambda + aj.alfa * Math.log(ZONAS)) a++;
      if (m > aj.lambda + aj.alfa * (Math.log(ZONAS) + 2.25)) b++;
    }
    setMuchos({ modo: a / 10, p90: b / 10 });
  };
  const alternar = (i: number) => setElegidas((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });

  return (
    <Figura
      id="picaduras"
      titulo={es ? 'Adivinar la picadura más honda con diez zonas' : 'Guessing the deepest pit from ten zones'}
      pie={es
        ? `Fondo simulado de ${ZONAS} zonas, con los parámetros que Shibata[@shibata] ajustó en un tanque real. Cada cuadro guarda su picadura más honda. Toca un cuadro para inspeccionarlo o para dejarlo sin inspeccionar.`
        : `Simulated tank bottom with ${ZONAS} zones, using the parameters Shibata[@shibata] fitted on a real tank. Each square holds its deepest pit. Tap a square to inspect it or to leave it out.`}
      datos={<>
        <Dato valor={`${cifra(medidas.length ? Math.max(...medidas) : 0, 1)} mm`} nombre={es ? 'la más honda medida' : 'deepest one measured'} />
        <Dato valor={medidas.length > 2 ? `${cifra(espera, 1)} mm` : '—'} nombre={es ? 'se espera en todo el fondo' : 'expected on the whole bottom'} />
        <Dato valor={ver ? `${cifra(fondo[peor], 1)} mm` : '?'} nombre={es ? 'la más honda de verdad' : 'the real deepest one'} tono={ver ? (fondo[peor] > espera ? 'mal' : 'bien') : undefined} />
      </>}
      controles={<>
        <div className="flex flex-wrap items-center gap-2.5">
          <BotonFigura onClick={() => setVer(!ver)}>{ver ? (es ? 'Volver a tapar' : 'Cover again') : (es ? 'Destapar el fondo' : 'Uncover the bottom')}</BotonFigura>
          <button type="button" onClick={otro} className="rounded-full border border-white/30 px-4 py-2 text-[14px] font-medium transition-colors hover:bg-white/10">{es ? 'Otro tanque' : 'Another tank'}</button>
        </div>
        <div className="text-[14.5px] leading-relaxed text-gray-300">
          {muchos
            ? (es
              ? <>En 1000 tanques simulados, la picadura real superó la esperada en el <b className="text-white">{cifra(muchos.modo, 0)} %</b> de los casos. Contra el percentil 90, en el <b className="text-white">{cifra(muchos.p90, 0)} %</b>.</>
              : <>In 1000 simulated tanks, the real pit went past the expected one in <b className="text-white">{cifra(muchos.modo, 0)}%</b> of cases. Against the 90th percentile, in <b className="text-white">{cifra(muchos.p90, 0)}%</b>.</>)
            : <button type="button" onClick={repetir} className="rounded-full border border-white/30 px-4 py-2 text-[14px] font-medium text-white transition-colors hover:bg-white/10">{es ? 'Repetir con 1000 tanques' : 'Repeat with 1000 tanks'}</button>}
        </div>
      </>}
    >
      <svg viewBox={`0 0 ${COLS * 10} ${FILS * 10}`} className="block w-full touch-manipulation" role="img" aria-label={es ? `Mapa del fondo: ${elegidas.size} zonas inspeccionadas de ${ZONAS}` : `Map of the bottom: ${elegidas.size} zones inspected out of ${ZONAS}`}>
        {fondo.map((d, i) => {
          const si = elegidas.has(i);
          const [x, y] = [(i % COLS) * 10, Math.floor(i / COLS) * 10];
          return (
            <g key={i} onClick={() => alternar(i)} className="cursor-pointer">
              <rect x={x + 0.5} y={y + 0.5} width={9} height={9} rx={1.4} fill={si || ver ? tono(d) : '#121829'} stroke={si ? '#fff' : 'none'} strokeWidth={0.7} className="transition-[fill] duration-500" style={{ transitionDelay: ver ? `${(i % COLS) * 18}ms` : '0ms' }} />
              {si && <text x={x + 5} y={y + 6.4} textAnchor="middle" className="pointer-events-none font-semibold max-sm:hidden" fontSize={3.8} fill={d > 2.1 ? '#0a0e1b' : '#fff'}>{cifra(d, 1)}</text>}
            </g>
          );
        })}
        {ver && <circle cx={(peor % COLS) * 10 + 5} cy={Math.floor(peor / COLS) * 10 + 5} r={6.4} fill="none" stroke={COLOR.naranja} strokeWidth={1.3} className="pointer-events-none" />}
      </svg>
      <Leyenda de={[...TONOS.slice(0, 5).map((c, i) => ({ color: c, x: `${cifra(i * 0.7, 1)}–${cifra((i + 1) * 0.7, 1)} mm`, forma: 'zona' as const })), { color: TONOS[5], x: es ? 'más de 3.5 mm' : 'over 3.5 mm', forma: 'zona' }]} />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { eco: Eco, vida: Vida, picaduras: Picaduras },
  fuentes: {
    evident: { quien: 'Evident Scientific', anio: 's. f.', titulo: 'Material Sound Velocities', url: 'https://ims.evidentscientific.com/en/learn/ndt-tutorials/thickness-gauge/appendices-velocities' },
    tai: { quien: 'Tai, J. L. y otros', anio: '2023', titulo: 'Ultrasonic Velocity and Attenuation of Low-Carbon Steel at High Temperatures, Materials 16(14), 5123', url: 'https://doi.org/10.3390/ma16145123' },
    e797: { quien: 'ASTM International', anio: '2021', titulo: 'E797/E797M-21, Standard Practice for Measuring Thickness by Manual Ultrasonic Pulse-Echo Contact Method', url: 'https://store.astm.org/e0797_e0797m-21.html' },
    thuy: { quien: 'Thuy, L. T. M. y otros', anio: '2017', titulo: 'Temperature Dependence of Ultrasonic Waves Properties Propagated in Some Types of Carbon Steels, VNU Journal of Science: Mathematics - Physics 33(2), 66-73', url: 'https://doi.org/10.25073/2588-1124/vnumap.4205' },
    api570: { quien: 'American Petroleum Institute', anio: '2021', titulo: 'API 570, borrador público de la quinta edición para votación, marzo de 2021', en: 'API 570, public ballot draft of the fifth edition, March 2021', url: 'https://eballotprodstorage.blob.core.windows.net/eballotscontainer/570%20March%202021%201st%20Ballot%20Final.pdf' },
    dual: { quien: 'Evident Scientific', anio: 's. f.', titulo: 'Corrosion gaging with dual element transducers', url: 'https://ims.evidentscientific.com/en/applications/corrosion-gaging-dual-element-transducers' },
    vigente: { quien: 'American Petroleum Institute', anio: '2026', titulo: 'API 570 Exam Publications Effectivity Sheet, exámenes de febrero y junio de 2027', en: 'API 570 Exam Publications Effectivity Sheet, February and June 2027 exams', url: 'https://www.api.org/-/media/Files/Certification/ICP/ICP-Certification-Programs/570/2027/570_Publications%20EffectivitySheet_Final_Feb_June%202027.pdf' },
    b313: { quien: 'Projectmaterials', anio: '2025', titulo: 'Minimum Wall Thickness (ASME B31.3)', url: 'https://blog.projectmaterials.com/quick-answers/pipes/minimum-wall-thickness-asme-b31-3/' },
    zou: { quien: 'Zou, F. y Cegla, F. B.', anio: '2018', titulo: 'High-Accuracy Ultrasonic Corrosion Rate Monitoring, Corrosion 74(3), 372-382', url: 'https://doi.org/10.5006/2586' },
    shibata: { quien: 'Shibata, T.', anio: '1991', titulo: 'Evaluation of Corrosion Failure by Extreme Value Statistics, ISIJ International 31(2), 115-121', url: 'https://doi.org/10.2355/isijinternational.31.115' },
    twi: { quien: 'Schneider, C.', anio: '2009', titulo: 'Extreme Value Analysis and Corrosion Mapping Data, TWI', url: 'https://www.twi-global.com/technical-knowledge/published-papers/application-of-extreme-value-analysis-to-corrosion-mapping-data-june-2009' },
  },
  es: String.raw`
Un tubo de proceso lleva veinte años en servicio. Por fuera tiene su pintura y su número de línea. Por dentro, la corrosión le ha ido quitando metal. Para saber cuánto queda se apoya una sonda del tamaño de una moneda, se lee un número en una pantalla y se anota. Con ese número y otro de hace unos años se decide cuándo volver.

La decisión parece sencilla. Este artículo sigue la cuenta completa, del eco a la fecha, y se detiene en los tres lugares donde más fácil se cuela un error.

## Un eco dentro del acero

La sonda manda un pulso de ultrasonido que atraviesa la pared, rebota en la cara de adentro y regresa. El equipo cronometra el viaje. Si se conoce la velocidad del sonido en ese material, el espesor sale de una división:

$$ e = \frac{v \cdot t}{2} $$

El dos está ahí porque el pulso recorre la pared dos veces. En acero al carbono el sonido viaja a unos 5900 m/s[@evident;@tai], así que una pared de 10 mm devuelve el eco en 3.4 millonésimas de segundo. ASTM describe el procedimiento en la práctica E797: contacto directo, acceso por un solo lado, caras más o menos paralelas y metal hasta 93 °C[@e797].

{{eco}}

En la [[eco]] el pulso sigue rebotando después del primer eco, por eso la pantalla muestra una fila de picos cada vez más débiles y separados por el mismo tiempo. El equipo solo mide ese tiempo. Los milímetros aparecen al multiplicarlo por la velocidad que alguien le dio al calibrarlo.

## Primer error: el metal caliente

Con el calor el sonido va más despacio. En un acero de bajo carbono medido en laboratorio bajó de 5916 m/s a 30 °C a 5697 m/s a 250 °C[@tai], cerca de un metro por segundo por cada grado. Si el equipo se calibró en el taller a 20 °C y el tubo está a 150 °C, el eco tarda más y la pantalla muestra una pared más gruesa que la real: entre 1.2 y 2.2 %, según la serie de datos que se use (cálculo propio con las mediciones de [Tai](https://doi.org/10.3390/ma16145123) y de Thuy[@thuy]; las de Thuy llegan a 50 °C y se extrapolaron).

Ese error empuja hacia el lado peligroso, porque el tubo parece más sano de lo que está. El borrador público de 2021 de API 570 pide un procedimiento especial o un factor de corrección cuando el metal pasa de 65 °C[@api570]. Sube la temperatura en la figura con la corrección apagada y compara lo que marca el equipo con el espesor real.

El mismo documento enumera otras fuentes de error más mundanas: la calibración, la pintura, la rugosidad, la colocación de la sonda, las laminaciones internas del acero, el gel de acople y las paredes de menos de 3.2 mm. Para tubos corroídos se usan sondas de dos cristales, uno que emite y otro que recibe, inclinados para enfocar a cierta profundidad. Trabajan mejor sobre picaduras y superficies ásperas, con una trampa: por debajo de su rango mínimo pueden leer más espesor del que hay[@dual].

## De dos lecturas a una fecha

Una lectura dice cómo está la pared hoy. Con dos ya se puede hablar de velocidad, y la práctica de inspección compara dos velocidades distintas:

$$ V_{\text{larga}} = \frac{e_{\text{inicial}} - e_{\text{hoy}}}{\text{años en servicio}} \,\,\,\, \,\,\,\, V_{\text{corta}} = \frac{e_{\text{anterior}} - e_{\text{hoy}}}{\text{años desde la anterior}} $$

La larga promedia toda la historia del tubo. La corta solo mira las dos últimas lecturas, y por eso avisa primero cuando algo cambió en el proceso. El inspector y el especialista en corrosión escogen la que mejor refleje el proceso actual[@api570]. Con ella se calcula la vida remanente:

$$ \text{vida} = \frac{e_{\text{hoy}} - e_{\text{requerido}}}{V} $$

La siguiente medición se programa a la mitad de esa vida o en el plazo máximo de la clase de la tubería, lo que llegue primero.

| Clase | Qué servicio lleva | Medir espesores, máximo cada | Inspección visual, máximo cada |
| 1 | Una fuga sería una emergencia inmediata | 5 años | 5 años |
| 2 | La mayoría de las líneas de proceso | 10 años | 5 años |
| 3 | Inflamables que casi no se vaporizan al fugar, o inflamables en zonas remotas por debajo de su punto de ebullición | 10 años | 10 años |
| 4 | Ni inflamables ni tóxicos | opcional | opcional |
^ Plazos del borrador de 2021[@api570]. La edición que rige es la quinta, de febrero de 2024[@vigente], y un estudio de riesgo puede cambiarlos.

{{vida}}

Un ejemplo con los valores de la [[vida]]: 7.1 mm medidos, 4.0 requeridos y 0.2 mm por año dan 15.5 años de vida. La mitad son 7.75. En una línea de clase 1 manda el tope de 5 años; en una de clase 2, los 7.75.

El espesor requerido sale de la presión, el diámetro y el material. Para tubería de proceso, ASME B31.3 usa esta fórmula[@b313], donde *P* es la presión de diseño, *D* el diámetro exterior, *S* el esfuerzo admisible y *E*, *W* y *Y* son factores de la soldadura y del material:

$$ t = \frac{P \cdot D}{2 (S E W + P Y)} $$

Un tubo de 168.3 mm con 5 MPa y un esfuerzo admisible de 137.9 MPa necesita 3.01 mm para aguantar la presión, sin contar lo que se agrega por corrosión (ejemplo propio, con *E* y *W* iguales a 1 y *Y* de 0.4).

## Segundo error: restar dos números que se parecen

La velocidad sale de una resta, y la resta carga con el error de las dos lecturas. Supongamos que cada una tiene ±0.2 mm. La diferencia queda con ±0.28 mm, que es 0.2 por la raíz de dos. Si pasaron cinco años, la velocidad queda con ±0.06 mm por año. Cuando la corrosión real es de 0.05 mm por año, esa medición no alcanza a distinguirla de cero.

De ahí salen los tubos que engordan: la segunda lectura dio más que la primera y la velocidad resulta negativa. Repetir en el mismo punto, con la misma sonda y a la misma temperatura quita parte del ruido. En laboratorio, con sensores fijos, la medida de una pieza de acero de 10 mm se ha repetido durante un día con unos 40 nanómetros de diferencia[@zou].

## Tercer error: el punto que nadie midió

Una línea tiene unos cuantos puntos de medición y miles de sitios donde pudo formarse una picadura. La fuga llega por la más honda, y lo normal es que no esté debajo de la sonda.

La estadística de valores extremos se ocupa de ese problema. Se divide la superficie en zonas iguales, se inspeccionan unas cuantas a fondo y se anota solo la picadura más honda de cada una. Esos máximos suelen seguir la distribución de Gumbel:

$$ F(x) = \exp (-\exp (-\frac{x - \lambda}{\alpha})) $$

Con λ y α ajustados a lo medido, la picadura que cabe esperar como la más honda de *N* zonas es:

$$ x_{\text{máx}} = \lambda + \alpha \ln N $$

Shibata publicó un caso real. En el fondo de un tanque de 1040 m² se midieron diez zonas de 1.85 m². El ajuste dio λ = 0.736 mm y α = 0.541 mm, y para las 562 zonas del fondo una picadura esperada de 4.16 mm. La probabilidad de que alguna pasara los 6 mm de la lámina era de 3.3 %[@shibata].

{{picaduras}}

Al destapar varios tanques aparece algo que la fórmula no anuncia: la picadura real suele ser más honda que la esperada. Tiene explicación. El valor que da la fórmula es el más probable, y el máximo verdadero lo supera con una probabilidad de $1 - e^{-1}$, un 63 %, aun conociendo λ y α sin error (cálculo propio a partir de la distribución). Para decidir conviene un percentil más alto. El de 90 % se consigue sumando 2.25 α. Como λ y α también se estiman, en la simulación con diez zonas ese percentil todavía se queda corto una de cada tres veces; con treinta zonas, una de cada cinco.

El método pide una condición: que las zonas sin inspeccionar se corroan igual que las inspeccionadas[@twi]. Si el agua se junta en un rincón del tanque y nadie midió ahí, la estadística no se entera.

## Qué mirar en un informe de espesores

- La temperatura del metal, y si la velocidad del sonido se corrigió.
- El tipo de sonda y su rango mínimo, sobre todo en paredes delgadas.
- Que las dos lecturas comparadas sean del mismo punto.
- Cuál de las dos velocidades se usó y quién la escogió.
- De dónde salió el espesor requerido.
- Qué parte de la superficie se miró de verdad.

Con el riesgo de cada línea en la mano, los plazos fijos de la tabla dejan de ser la única opción. Esa cuenta está en [la nota sobre inspección basada en riesgo](/notas/inspeccion-basada-en-riesgo).

## Ejercicios

?? Un tubo medía 8.2 mm en 2016 y mide 7.4 mm en 2026. El requerido es 5.0 mm y la línea es de clase 2. ¿Cuándo hay que volver a medir?
=> Perdió 0.8 mm en 10 años, o sea 0.08 mm por año. Le quedan (7.4 − 5.0) / 0.08 = 30 años y la mitad son 15. Manda el tope de la clase 2: 10 años, en 2036.

?? El equipo se calibró a 20 °C, el tubo está a 200 °C y la pantalla marca 6.0 mm. ¿Cuánto mide en realidad?
=> Con los datos de la figura 1, la velocidad baja de 5926 a 5747 m/s. El espesor real es 6.0 × 5747 / 5926 = 5.82 mm, un 3 % menos.

?? Dos lecturas separadas por un año, cada una con ±0.2 mm, muestran 0.3 mm de pérdida. ¿El tubo pierde 0.3 mm por año?
=> Puede ser cualquier cosa entre 0.02 y 0.58 mm por año, porque la diferencia tiene ±0.28 mm. Alcanza para repetir la medición pronto. Para fijar una fecha hacen falta más lecturas o más tiempo entre ellas.
`,
  en: String.raw`
A process pipe has been in service for twenty years. On the outside it has its paint and its line number. On the inside, corrosion has been taking metal away. To find out how much is left, someone rests a coin-sized probe on it, reads a number on a screen and writes it down. With that number and another one from a few years ago, they decide when to come back.

The decision looks simple. This article follows the whole calculation, from the echo to the date, and stops at the three places where an error slips in most easily.

## An echo inside the steel

The probe sends an ultrasonic pulse that crosses the wall, bounces off the inner face and returns. The gauge times the trip. If the speed of sound in that material is known, the thickness comes from a division:

$$ e = \frac{v \cdot t}{2} $$

The two is there because the pulse crosses the wall twice. In carbon steel sound travels at about 5900 m/s[@evident;@tai], so a 10 mm wall returns the echo in 3.4 millionths of a second. ASTM describes the procedure in practice E797: direct contact, access from one side only, roughly parallel faces and metal up to 93 °C[@e797].

{{eco}}

In [[eco]] the pulse keeps bouncing after the first echo, which is why the screen shows a row of weaker and weaker peaks separated by the same time. The gauge only measures that time. The millimeters appear when it is multiplied by the speed somebody gave it during calibration.

## First error: hot metal

Sound slows down with heat. In a low-carbon steel measured in the laboratory it dropped from 5916 m/s at 30 °C to 5697 m/s at 250 °C[@tai], close to one meter per second per degree. If the gauge was calibrated in the workshop at 20 °C and the pipe is at 150 °C, the echo takes longer and the screen shows a wall thicker than the real one: between 1.2 and 2.2%, depending on the data series used (my own calculation with the measurements by [Tai](https://doi.org/10.3390/ma16145123) and by Thuy[@thuy]; Thuy’s stop at 50 °C and were extrapolated).

That error pushes toward the dangerous side, because the pipe looks healthier than it is. The public 2021 draft of API 570 asks for a special procedure or a correction factor when the metal goes above 65 °C[@api570]. Raise the temperature in the figure with the correction off and compare the gauge with the real thickness.

The same document lists other, more mundane sources of error: calibration, paint, roughness, probe placement, internal laminations in the steel, the coupling gel and walls thinner than 3.2 mm. Corroded pipes are measured with dual-element probes, one crystal to send and one to receive, tilted to focus at a certain depth. They work better on pits and rough surfaces, with a catch: below their minimum range they can read more thickness than there is[@dual].

## From two readings to a date

One reading says how the wall is today. With two you can talk about a rate, and inspection practice compares two different ones:

$$ V_{\text{long}} = \frac{e_{\text{initial}} - e_{\text{today}}}{\text{years in service}} \,\,\,\, \,\,\,\, V_{\text{short}} = \frac{e_{\text{previous}} - e_{\text{today}}}{\text{years since the previous one}} $$

The long-term rate averages the whole history of the pipe. The short-term one looks only at the last two readings, so it is the first to warn when something changed in the process. The inspector and the corrosion specialist choose the one that best reflects the current process[@api570]. With it they calculate the remaining life:

$$ \text{life} = \frac{e_{\text{today}} - e_{\text{required}}}{V} $$

The next measurement is scheduled at half that life or at the maximum interval for the piping class, whichever comes first.

| Class | What service it carries | Thickness, at most every | Visual inspection, at most every |
| 1 | A leak would be an immediate emergency | 5 years | 5 years |
| 2 | Most process lines | 10 years | 5 years |
| 3 | Flammables that hardly vaporize when they leak, or flammables in remote areas below their boiling point | 10 years | 10 years |
| 4 | Neither flammable nor toxic | optional | optional |
^ Intervals from the 2021 draft[@api570]. The edition in force is the fifth, from February 2024[@vigente], and a risk study can change them.

{{vida}}

An example with the values in [[vida]]: 7.1 mm measured, 4.0 required and 0.2 mm per year give 15.5 years of life. Half of that is 7.75. On a class 1 line the 5-year limit rules; on a class 2 line, the 7.75.

The required thickness comes from the pressure, the diameter and the material. For process piping, ASME B31.3 uses this formula[@b313], where *P* is the design pressure, *D* the outside diameter, *S* the allowable stress and *E*, *W* and *Y* are factors for the weld and the material:

$$ t = \frac{P \cdot D}{2 (S E W + P Y)} $$

A 168.3 mm pipe at 5 MPa with an allowable stress of 137.9 MPa needs 3.01 mm to hold the pressure, before adding anything for corrosion (my own example, with *E* and *W* equal to 1 and *Y* of 0.4).

## Second error: subtracting two similar numbers

The rate comes from a subtraction, and the subtraction carries the error of both readings. Suppose each one has ±0.2 mm. The difference ends up with ±0.28 mm, which is 0.2 times the square root of two. If five years went by, the rate has ±0.06 mm per year. When the real corrosion is 0.05 mm per year, that measurement cannot tell it apart from zero.

That is where pipes that grow come from: the second reading was higher than the first and the rate turns out negative. Repeating at the same spot, with the same probe and at the same temperature removes part of the noise. In the laboratory, with fixed sensors, readings of a 10 mm steel part have repeated to within about 40 nanometers over a day[@zou].

## Third error: the spot nobody measured

A line has a handful of measuring points and thousands of places where a pit may have formed. The leak comes through the deepest one, and that one is usually not under the probe.

Extreme value statistics deals with this problem. The surface is divided into equal zones, a few of them are inspected thoroughly, and only the deepest pit in each is written down. Those maxima tend to follow the Gumbel distribution:

$$ F(x) = \exp (-\exp (-\frac{x - \lambda}{\alpha})) $$

With λ and α fitted to the measurements, the pit to expect as the deepest of *N* zones is:

$$ x_{\text{max}} = \lambda + \alpha \ln N $$

Shibata published a real case. On the bottom of a 1040 m² tank, ten zones of 1.85 m² were measured. The fit gave λ = 0.736 mm and α = 0.541 mm and, for the 562 zones of the bottom, an expected pit of 4.16 mm. The probability that one of them went through the 6 mm plate was 3.3%[@shibata].

{{picaduras}}

Uncover several tanks and something shows up that the formula does not announce: the real pit is usually deeper than the expected one. There is a reason. The value given by the formula is the most likely one, and the true maximum exceeds it with a probability of $1 - e^{-1}$, that is 63%, even when λ and α are known without error (my own calculation from the distribution). A higher percentile is safer for decisions. Adding 2.25 α gives the 90% one. Since λ and α are also estimated, in the simulation with ten zones that percentile still falls short one time in three; with thirty zones, one in five.

The method has one condition: the zones that were not inspected must corrode like the ones that were[@twi]. If water collects in one corner of the tank and nobody measured there, the statistics will not know.

## What to look for in a thickness report

- The metal temperature, and whether the speed of sound was corrected.
- The type of probe and its minimum range, above all on thin walls.
- That the two readings compared are from the same spot.
- Which of the two rates was used and who chose it.
- Where the required thickness came from.
- How much of the surface was really looked at.

With the risk of each line at hand, the fixed intervals in the table stop being the only option. That calculation is in [the note on risk-based inspection](/notas/inspeccion-basada-en-riesgo).

## Exercises

?? A pipe measured 8.2 mm in 2016 and measures 7.4 mm in 2026. The required thickness is 5.0 mm and the line is class 2. When should it be measured again?
=> It lost 0.8 mm in 10 years, that is 0.08 mm per year. It has (7.4 − 5.0) / 0.08 = 30 years left, and half of that is 15. The class 2 limit rules: 10 years, in 2036.

?? The gauge was calibrated at 20 °C, the pipe is at 200 °C and the screen reads 6.0 mm. How thick is it really?
=> With the data in figure 1, the speed drops from 5926 to 5747 m/s. The real thickness is 6.0 × 5747 / 5926 = 5.82 mm, 3% less.

?? Two readings one year apart, each with ±0.2 mm, show a loss of 0.3 mm. Is the pipe losing 0.3 mm per year?
=> It could be anything between 0.02 and 0.58 mm per year, because the difference has ±0.28 mm. That is enough to repeat the measurement soon. Setting a date takes more readings or more time between them.
`,
};
export default nota;
