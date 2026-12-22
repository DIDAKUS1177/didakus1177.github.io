// Nota: el viaje del hierro, de las estrellas al alto horno.
import { useRef, useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe } from '../azar';
import { COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Lienzo, { letra } from '../Lienzo';
import Plano, { trazo } from '../Plano';

// --- Figura 1: qué tan firme es cada núcleo ----------------------------------------------------
/** Energía de ligadura por partícula, MeV (AME2020). */
const NUCLEOS: [number, string, string, number][] = [
  [2, 'hidrógeno', 'hydrogen', 1.1123], [3, 'helio', 'helium', 2.5727], [4, 'helio', 'helium', 7.0739], [6, 'litio', 'lithium', 5.3323], [7, 'litio', 'lithium', 5.6064], [9, 'berilio', 'beryllium', 6.4627],
  [11, 'boro', 'boron', 6.9277], [12, 'carbono', 'carbon', 7.6801], [14, 'nitrógeno', 'nitrogen', 7.4756], [16, 'oxígeno', 'oxygen', 7.9762], [19, 'flúor', 'fluorine', 7.779], [20, 'neón', 'neon', 8.0322],
  [24, 'magnesio', 'magnesium', 8.2607], [27, 'aluminio', 'aluminum', 8.3316], [28, 'silicio', 'silicon', 8.4477], [32, 'azufre', 'sulfur', 8.4931], [36, 'argón', 'argon', 8.5199], [40, 'calcio', 'calcium', 8.5513],
  [48, 'titanio', 'titanium', 8.723], [52, 'cromo', 'chromium', 8.776], [56, 'hierro', 'iron', 8.7904], [62, 'níquel', 'nickel', 8.7946], [64, 'zinc', 'zinc', 8.7359], [74, 'germanio', 'germanium', 8.7252],
  [84, 'kriptón', 'krypton', 8.7174], [90, 'circonio', 'zirconium', 8.71], [98, 'molibdeno', 'molybdenum', 8.6352], [107, 'plata', 'silver', 8.5539], [120, 'estaño', 'tin', 8.5045], [132, 'xenón', 'xenon', 8.4276],
  [138, 'bario', 'barium', 8.3934], [144, 'neodimio', 'neodymium', 8.3269], [158, 'gadolinio', 'gadolinium', 8.2018], [184, 'wolframio', 'tungsten', 8.0051], [197, 'oro', 'gold', 7.9157], [208, 'plomo', 'lead', 7.8675],
  [232, 'torio', 'thorium', 7.615], [235, 'uranio', 'uranium', 7.5909], [238, 'uranio', 'uranium', 7.5701],
];
const CON_NOMBRE = new Set([4, 12, 56, 107, 197, 238]);

function Ligadura({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [i, setI] = useState(2);
  const [A, nes, nen, E] = NUCLEOS[i];
  const nombre = `${es ? nes : nen} ${A}`;
  const falta = 8.7946 - E;
  return (
    <Figura
      id="ligadura"
      titulo={es ? 'La cima donde termina toda la energía nuclear' : 'The summit where all nuclear energy ends up'}
      pie={es ? 'Energía que costaría separar cada núcleo, repartida entre sus partículas. Valores de la tabla de masas AME2020[@ame]. Arrastra sobre la curva para cambiar de núcleo.' : 'Energy it would take to pull each nucleus apart, shared among its particles. Values from the AME2020 mass table[@ame]. Drag along the curve to change nucleus.'}
      datos={<>
        <Dato valor={nombre[0].toUpperCase() + nombre.slice(1)} nombre={es ? 'núcleo elegido' : 'chosen nucleus'} />
        <Dato valor={`${cifra(E, 2)} MeV`} nombre={es ? 'por partícula' : 'per particle'} />
        <Dato valor={falta < 0.006 ? '0' : `${cifra(falta, 2)} MeV`} nombre={es ? 'le falta para lo más firme' : 'short of the firmest'} />
      </>}
      controles={<p className="text-[15.5px] leading-relaxed text-gray-200 sm:col-span-2" aria-live="polite">
        {A < 56
          ? (es ? 'Está a la izquierda del hierro: juntarlo con otros núcleos libera energía. De eso viven las estrellas.' : 'It sits to the left of iron: joining it with other nuclei releases energy. Stars live on that.')
          : A <= 62
            ? (es ? 'Está en lo más alto. Ni juntarlo ni partirlo da energía: para una estrella es ceniza.' : 'It is at the very top. Neither joining nor splitting it gives energy: to a star it is ash.')
            : (es ? 'Está a la derecha del hierro: partirlo libera energía. Con los más pesados funciona una central nuclear.' : 'It sits to the right of iron: splitting it releases energy. A nuclear power station runs on the heaviest ones.')}
      </p>}
    >
      <Plano
        x={[0, 242]} y={[0, 9.4]} alto={360} marcasX={[0, 40, 80, 120, 160, 200, 240]} marcasY={[0, 2, 4, 6, 8]} margen={{ izq: 30, der: 20 }}
        nombreX={es ? 'partículas del núcleo (protones y neutrones)' : 'particles in the nucleus (protons and neutrons)'} nombreY={es ? 'MeV por partícula' : 'MeV per particle'}
        alPunto={(x) => setI(NUCLEOS.reduce((m, n, k) => (Math.abs(n[0] - x) < Math.abs(NUCLEOS[m][0] - x) ? k : m), 0))}
        aria={`${nombre}: ${cifra(E, 2)} MeV`}
      >
        {({ X, Y, aba, cel }) => (
          <>
            <path d={trazo(NUCLEOS.map((n) => [X(n[0]), Y(n[3])]))} fill="none" stroke={COLOR.azul} strokeWidth={2} />
            {NUCLEOS.map((n, k) => <circle key={k} cx={X(n[0])} cy={Y(n[3])} r={3} fill={n[0] === 56 ? COLOR.naranja : COLOR.azul} />)}
            <circle cx={X(56)} cy={Y(8.7904)} r={6.5} fill={COLOR.naranja} stroke="#0a0e1b" strokeWidth={2} />
            {NUCLEOS.filter((n) => CON_NOMBRE.has(n[0])).map((n) => (
              <text key={n[0]} x={X(n[0]) + (n[0] < 20 ? 9 : 0)} y={Y(n[3]) + (n[0] < 20 ? 14 : n[0] === 56 ? -14 : 22)} textAnchor={n[0] < 20 ? 'start' : 'middle'} className={n[0] === 56 ? 'fill-white text-[13px] font-semibold' : 'fill-gray-300 text-[12.5px]'}>{es ? n[1] : n[2]}</text>
            ))}
            {!cel && <text x={X(24)} y={aba - 52} className="fill-gray-300 text-[13.5px]">{es ? 'juntar da energía →' : 'joining gives energy →'}</text>}
            {!cel && <text x={X(238)} y={aba - 52} textAnchor="end" className="fill-gray-300 text-[13.5px]">{es ? '← partir da energía' : '← splitting gives energy'}</text>}
            <line x1={X(A)} x2={X(A)} y1={Y(E)} y2={aba} stroke="#fff" strokeOpacity={0.5} strokeDasharray="3 4" />
            <circle cx={X(A)} cy={Y(E)} r={7} fill="none" stroke="#fff" strokeWidth={2.2} />
          </>
        )}
      </Plano>
    </Figura>
  );
}

// --- Figura 2: las capas de una estrella -----------------------------------------------------------
type Dos = { es: string; en: string };
/** Una estrella de 15 soles, en el centro (Woosley, Heger y Weaver, 2002, tabla I). T en millones de K. */
const ETAPAS: { n: Dos; da: Dos; T: number; rho: string; dura: Dos; escala: Dos }[] = [
  { n: { es: 'Hidrógeno', en: 'Hydrogen' }, da: { es: 'helio', en: 'helium' }, T: 35, rho: '5.8', dura: { es: '11.1 millones de años', en: '11.1 million years' }, escala: { es: '310 días', en: '310 days' } },
  { n: { es: 'Helio', en: 'Helium' }, da: { es: 'carbono y oxígeno', en: 'carbon and oxygen' }, T: 178, rho: '1390', dura: { es: '1.97 millones de años', en: '1.97 million years' }, escala: { es: '55 días', en: '55 days' } },
  { n: { es: 'Carbono', en: 'Carbon' }, da: { es: 'neón y magnesio', en: 'neon and magnesium' }, T: 834, rho: '239 mil', dura: { es: '2030 años', en: '2030 years' }, escala: { es: '1 h 22 min', en: '1 h 22 min' } },
  { n: { es: 'Neón', en: 'Neon' }, da: { es: 'oxígeno y magnesio', en: 'oxygen and magnesium' }, T: 1630, rho: '7.2 M', dura: { es: '9 meses', en: '9 months' }, escala: { es: '1.8 s', en: '1.8 s' } },
  { n: { es: 'Oxígeno', en: 'Oxygen' }, da: { es: 'silicio y azufre', en: 'silicon and sulfur' }, T: 1940, rho: '6.7 M', dura: { es: '2.6 años', en: '2.6 years' }, escala: { es: '6 s', en: '6 s' } },
  { n: { es: 'Silicio', en: 'Silicon' }, da: { es: 'hierro y níquel', en: 'iron and nickel' }, T: 3340, rho: '43 M', dura: { es: '18 días', en: '18 days' }, escala: { es: '0.1 s', en: '0.1 s' } },
  { n: { es: 'Colapso', en: 'Collapse' }, da: { es: '', en: '' }, T: 0, rho: '', dura: { es: 'menos de 1 s', en: 'under 1 s' }, escala: { es: 'nada', en: 'nothing' } },
];
const CAPA = [COLOR.azul, COLOR.verde, '#aab4c8', COLOR.violeta, '#e58fae', '#e7c35a', COLOR.naranja];
const BORDES = [1, 0.8, 0.65, 0.52, 0.4, 0.28, 0.15];
const GRANOS = (() => { const a = azarDe(41); return Array.from({ length: 1900 }, () => ({ r: Math.sqrt(a()) , f: a() * Math.PI * 2, v: 0.5 + a(), s: a() })); })();

function Estrella({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [k, setK] = useState(5);
  const desde = useRef({ k: -1, t: 0 });
  const e = ETAPAS[k];
  return (
    <Figura
      id="estrella"
      titulo={es ? 'Una estrella de quince soles, combustible por combustible' : 'A star of fifteen suns, fuel by fuel'}
      pie={es ? 'Temperaturas, densidades y tiempos de Woosley, Heger y Weaver[@woosley]. Las capas no están a escala: el núcleo de hierro real es del tamaño de la Tierra, y la estrella, de cientos de soles de ancho.' : 'Temperatures, densities and times from Woosley, Heger and Weaver[@woosley]. The layers are not to scale: the real iron core is the size of the Earth, and the star is hundreds of suns wide.'}
      datos={<>
        <Dato valor={e.dura[lang]} nombre={es ? 'dura' : 'it lasts'} />
        <Dato valor={e.escala[lang]} nombre={es ? 'si la vida entera durara un año' : 'if its whole life lasted one year'} />
        {k < 6 && <Dato valor={`${cifra(e.T, 0, lang)} M K`} nombre={es ? 'en el centro (M = millones)' : 'at the center (M = million)'} />}
        {k < 6 && <Dato valor={`${lang === 'en' ? e.rho.replace('mil', 'k') : e.rho} g/cm³`} nombre={es ? 'de densidad' : 'density'} />}
      </>}
      controles={<div className="sm:col-span-2"><Opciones nombre={es ? 'Qué se quema en el centro' : 'What burns at the center'} valor={k} alElegir={setK} de={ETAPAS.map((x, v) => ({ v, x: x.n[lang] }))} /></div>}
    >
      <Lienzo
        alto={400} altoCel={290}
        aria={k < 6 ? (es ? `En el centro el ${e.n.es.toLowerCase()} se convierte en ${e.da.es}` : `At the center ${e.n.en.toLowerCase()} turns into ${e.da.en}`) : (es ? 'El núcleo se derrumba y la estrella explota' : 'The core collapses and the star explodes')}
        pintar={(g, { w, h, t, cel, quieto }) => {
          if (desde.current.k !== k) desde.current = { k, t };
          const R = Math.min(h * 0.46, w * 0.31);
          const [cx, cy] = [cel ? R + 12 : w * 0.34, h / 2];
          const capas = k === 6 ? 7 : k + 1;
          const borde = (j: number) => BORDES[j];
          const capaDe = (r: number) => { let c = 0; while (c + 1 < capas && r < borde(c + 1)) c++; return c; };
          // el derrumbe se repite cada siete segundos
          const T = k === 6 ? (quieto ? 2.6 : (t - desde.current.t) % 7) : 0;
          const frente = T > 1.3 ? 0.03 + (T - 1.3) * 0.62 : 0;
          const apaga = k === 6 ? Math.min(1, Math.max(0, (6.9 - T) / 0.9)) : 1;
          // brillo del centro
          const brillo = k === 6 && T > 0.9 ? Math.max(0, 1.5 - Math.abs(T - 1.35) * 1.6) + 0.25 * apaga : 0.55 + 0.1 * Math.sin(t * 2.2);
          const rc = R * (k === 6 ? 0.5 : borde(capas - 1) * 1.15 + 0.06);
          const halo = g.createRadialGradient(cx, cy, 0, cx, cy, rc * (1 + brillo * 0.5));
          halo.addColorStop(0, `rgba(255,236,205,${Math.min(0.95, 0.6 * brillo)})`);
          halo.addColorStop(1, 'rgba(255,200,140,0)');
          g.fillStyle = halo;
          g.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
          GRANOS.forEach((p) => {
            const c = capaDe(p.r);
            let r = p.r;
            let color = CAPA[c];
            let alfa = 0.5 + 0.5 * p.s;
            if (k === 6) {
              if (c === 6) { const u = Math.min(1, Math.max(0, (T - 0.45) / 0.5)); r *= 1 - 0.86 * u * u; if (T > 1.3) color = '#ffffff'; }
              else {
                if (T > 0.8 && p.r < 0.45) r -= Math.min(0.1, (T - 0.8) * 0.2) * (0.45 - p.r) * 2;
                if (frente > r) { r = r * 0.25 + frente * (0.45 + 0.42 * p.s); if (p.r < 0.36) color = CAPA[6]; }
              }
              alfa *= apaga;
            }
            if (r > 2.4) return;
            const giro = p.f + (k === 6 ? 0 : t * 0.05 * p.v * (1.3 - p.r));
            const late = c === capas - 1 && k < 6 ? 1 + 0.02 * Math.sin(t * 5 + p.s * 9) : 1;
            g.globalAlpha = alfa;
            g.fillStyle = color;
            g.beginPath();
            g.arc(cx + Math.cos(giro) * r * R * late, cy + Math.sin(giro) * r * R * late, 1.1 + p.s * 0.9 + (k === 6 && T > 1.3 && p.r < 0.36 ? 0.5 : 0), 0, 7);
            g.fill();
          });
          g.globalAlpha = 1;
          if (k < 6 || T < 1.3) {
            g.lineWidth = 1;
            for (let j = 0; j < capas; j++) { g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(cx, cy, borde(j) * R, 0, 7); g.stroke(); }
          }
          // nombres, con su línea hacia la capa
          const xt = cx + R + (cel ? 18 : 44);
          g.textBaseline = 'middle'; g.textAlign = 'left';
          const nombres = [...ETAPAS.slice(0, 6).map((x) => x.n[lang]), es ? 'Hierro' : 'Iron'];
          const alto = cel ? 26 : 34;
          const y0 = cy - ((capas - 1) * alto) / 2;
          if (k < 6 || T < 1.3) for (let j = 0; j < capas; j++) {
            const y = y0 + j * alto;
            const rm = j === capas - 1 ? borde(j) * 0.5 : (borde(j) + borde(j + 1)) / 2;
            const a = Math.asin(Math.max(-0.9, Math.min(0.9, (y - cy) / (R * Math.max(rm, 0.3)))) * 0.62);
            const [px, py] = [cx + Math.cos(a) * rm * R, cy + Math.sin(a) * rm * R];
            g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
            g.beginPath(); g.moveTo(px, py); g.lineTo(xt - 22, y); g.lineTo(xt - 12, y); g.stroke();
            g.fillStyle = '#fff'; g.beginPath(); g.arc(px, py, 2.2, 0, 7); g.fill();
            g.fillStyle = CAPA[j]; g.beginPath(); g.arc(xt - 5, y, 4.5, 0, 7); g.fill();
            const centro = j === capas - 1 && k < 6;
            g.fillStyle = centro ? '#fff' : 'rgba(214,220,234,.9)'; g.font = letra(cel ? 13 : 15, centro ? 600 : 400);
            g.fillText(nombres[j], xt + 6, y + 1);
            if (centro && !cel) { const an = g.measureText(nombres[j]).width; g.fillStyle = 'rgba(190,198,214,.95)'; g.font = letra(13.5); g.fillText(`→ ${e.da[lang]}`, xt + 14 + an, y + 1); }
          } else {
            g.font = letra(cel ? 13 : 15); g.fillStyle = 'rgba(224,229,240,.95)';
            const lineas = es ? ['El centro queda convertido en', 'una estrella de neutrones.', 'Alrededor nace níquel 56,', 'que se volverá hierro.'] : ['The center is left as', 'a neutron star. Around it', 'nickel-56 is born,', 'which will turn into iron.'];
            lineas.forEach((l, i) => g.fillText(l, cel ? w * 0.56 : xt, cy - 34 + i * (cel ? 20 : 24)));
          }
        }}
      />
    </Figura>
  );
}

// --- Figura 3: níquel, cobalto, hierro ---------------------------------------------------------------
const [L1, L2] = [Math.LN2 / 6.075, Math.LN2 / 77.236];
const quedaNi = (d: number) => Math.exp(-L1 * d);
const quedaCo = (d: number) => (L1 / (L2 - L1)) * (Math.exp(-L1 * d) - Math.exp(-L2 * d));

function Decaimiento({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [d, setD] = useState(60);
  const [ni, co] = [quedaNi(d), quedaCo(d)];
  const parte = (x: number) => `${cifra(x * 100, x < 0.1 && x > 0 ? 1 : 0)}${es ? '\u00a0' : ''}%`;
  const FIN = 400;
  const pasos = Array.from({ length: 201 }, (_, i) => (i * FIN) / 200);
  return (
    <Figura
      id="decaimiento"
      titulo={es ? 'El hierro recién nacido todavía es otra cosa' : 'Newborn iron is still something else'}
      pie={es ? 'Qué pasa con cada cien átomos de níquel 56 fabricados en la explosión. La mitad se vuelve cobalto en 6 días, y la mitad del cobalto se vuelve hierro en 77[@nubase]. Arrastra para mover el tiempo.' : 'What becomes of every hundred nickel-56 atoms made in the explosion. Half turn into cobalt in 6 days, and half of the cobalt turns into iron in 77[@nubase]. Drag to move time.'}
      datos={<>
        <Dato valor={parte(ni)} nombre={es ? 'níquel 56' : 'nickel-56'} />
        <Dato valor={parte(co)} nombre={es ? 'cobalto 56' : 'cobalt-56'} />
        <Dato valor={parte(1 - ni - co)} nombre={es ? 'hierro 56' : 'iron-56'} />
      </>}
      controles={<div className="sm:col-span-2"><Deslizador nombre={es ? 'Días desde la explosión' : 'Days since the explosion'} valor={d} min={0} max={FIN} alMover={setD} escrito={String(d)} /></div>}
    >
      <Plano
        x={[0, FIN]} y={[0, 1]} alto={310} marcasX={[0, 50, 100, 150, 200, 250, 300, 350, 400]} marcasY={[0, 0.25, 0.5, 0.75, 1]} escribeY={(v) => `${v * 100}${es ? '\u00a0' : ''}%`} margen={{ izq: 50, der: 20 }}
        nombreX={es ? 'días desde la explosión' : 'days since the explosion'} alPunto={(x) => setD(Math.round(x))} aria={es ? `A los ${d} días: ${parte(ni)} níquel, ${parte(co)} cobalto, ${parte(1 - ni - co)} hierro` : `On day ${d}: ${parte(ni)} nickel, ${parte(co)} cobalt, ${parte(1 - ni - co)} iron`}
      >
        {({ X, Y, arr, aba, cel }) => {
          const area = (abajo: (v: number) => number, arriba: (v: number) => number) => `${trazo([...pasos.map((v): [number, number] => [X(v), Y(arriba(v))]), ...[...pasos].reverse().map((v): [number, number] => [X(v), Y(abajo(v))])])}Z`;
          const hierro = (v: number) => 1 - quedaNi(v) - quedaCo(v);
          return (
            <>
              <path d={area(() => 0, hierro)} fill={COLOR.naranja} fillOpacity={0.85} stroke="#0a0e1b" strokeWidth={2} />
              <path d={area(hierro, (v) => 1 - quedaNi(v))} fill={COLOR.azul} fillOpacity={0.8} stroke="#0a0e1b" strokeWidth={2} />
              <path d={area((v) => 1 - quedaNi(v), () => 1)} fill={COLOR.violeta} fillOpacity={0.85} stroke="#0a0e1b" strokeWidth={2} />
              <g className="text-[14px] font-semibold" fill="#060a14">
                <text x={X(cel ? 260 : 250)} y={Y(0.36)}>{es ? 'hierro' : 'iron'}</text>
                <text x={X(cel ? 88 : 84)} y={Y(0.84)}>{es ? 'cobalto' : 'cobalt'}</text>
              </g>
              <line x1={X(d)} x2={X(d)} y1={arr} y2={aba} stroke="#fff" strokeWidth={2} />
              <circle cx={X(d)} cy={Y(1 - ni - co)} r={6} fill="#fff" stroke="#0a0e1b" strokeWidth={2} />
            </>
          );
        }}
      </Plano>
      <Leyenda de={[{ x: es ? 'Níquel 56' : 'Nickel-56', color: COLOR.violeta, forma: 'zona' }, { x: es ? 'Cobalto 56' : 'Cobalt-56', color: COLOR.azul, forma: 'zona' }, { x: es ? 'Hierro 56' : 'Iron-56', color: COLOR.naranja, forma: 'zona' }]} />
    </Figura>
  );
}

// --- Figura 4: la edad de cada ingrediente ------------------------------------------------------------
type Hito = { id: string; clase: 0 | 1 | 2; a: number; b?: number; n: Dos; ver: Dos };
const HITOS: Hito[] = [
  { id: 'atomos', clase: 0, a: 1.3e10, b: 4.57e9, n: { es: 'Los átomos de hierro', en: 'The iron atoms' }, ver: { es: 'Salieron de muchas estrellas distintas durante miles de millones de años, todas anteriores al Sol.', en: 'They came out of many different stars over billions of years, all of them older than the Sun.' } },
  { id: 'tierra', clase: 0, a: 4.54e9, n: { es: 'La Tierra y su núcleo', en: 'The Earth and its core' }, ver: { es: 'El planeta se forma hace 4540 millones de años y casi todo el hierro se hunde.', en: 'The planet forms 4.54 billion years ago and almost all the iron sinks.' } },
  { id: 'bandeado', clase: 1, a: 3.8e9, b: 1.8e9, n: { es: 'Hierro bandeado', en: 'Banded iron' }, ver: { es: 'El hierro disuelto en el mar cae al fondo en capas. Las mayores tienen entre 2600 y 2400 millones de años.', en: 'Iron dissolved in the sea falls to the bottom in layers. The largest are between 2.6 and 2.4 billion years old.' } },
  { id: 'caliza', clase: 1, a: 132.6e6, b: 100.5e6, n: { es: 'Caliza de la Formación Tibasosa', en: 'Limestone, Tibasosa Formation' }, ver: { es: 'Roca hecha en buena parte de conchas y esqueletos marinos. En el horno será el fundente.', en: 'Rock made largely of marine shells and skeletons. In the furnace it will be the flux.' } },
  { id: 'carbon', clase: 1, a: 72.2e6, b: 66e6, n: { es: 'Carbón de la Formación Guaduas', en: 'Coal, Guaduas Formation' }, ver: { es: 'Pantanos enterrados al final del Cretácico, cuando todavía había dinosaurios. Ese carbón se vuelve coque.', en: 'Swamps buried at the end of the Cretaceous, while there were still dinosaurs. That coal becomes coke.' } },
  { id: 'mena', clase: 1, a: 39e6, n: { es: 'Mineral de Paz de Río', en: 'Paz de Río ore' }, ver: { es: 'Bolitas de óxido y carbonato de hierro formadas en una costa de lagunas. La fecha es aproximada.', en: 'Small balls of iron oxide and carbonate formed on a coast of lagoons. The date is approximate.' } },
  { id: 'punal', clase: 2, a: 3380, n: { es: 'Puñal de Tutankamón', en: 'Tutankhamun’s dagger' }, ver: { es: 'Hierro de meteorito, trabajado antes de que Egipto supiera sacarlo del mineral.', en: 'Meteorite iron, worked before Egypt knew how to get it out of ore.' } },
  { id: 'song', clase: 2, a: 1066, b: 747, n: { es: 'Altos hornos con carbón mineral en China', en: 'Coal-fired blast furnaces in China' }, ver: { es: 'La dinastía Song trabaja con altos hornos y carbón mineral, probablemente ya como coque.', en: 'The Song dynasty runs blast furnaces on mineral coal, probably already as coke.' } },
  { id: 'darby', clase: 2, a: 317, n: { es: 'Coque en Coalbrookdale', en: 'Coke at Coalbrookdale' }, ver: { es: 'Abraham Darby funde hierro con coque en Inglaterra en 1709.', en: 'Abraham Darby smelts iron with coke in England in 1709.' } },
];
const CLASE = [COLOR.violeta, COLOR.azul, COLOR.naranja];

function Linea({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [id, setId] = useState('mena');
  const elegido = HITOS.find((x) => x.id === id)!;
  const escribe = (v: number) => (v >= 1e9 ? `${cifra(v / (es ? 1e6 : 1e9), 0, lang)}${es ? ' M' : ' bn'}` : v >= 1e6 ? `${v / 1e6} M` : v >= 1e4 ? `${v / 1000}${es ? ' mil' : 'k'}` : String(v));
  return (
    <Figura
      id="linea"
      titulo={es ? 'La edad de lo que entra al horno' : 'The age of what goes into the furnace'}
      pie={es ? 'Cada marca del eje es diez veces más reciente que la anterior (M = millones). Las rocas son las de la hoja geológica de Paz de Río[@plancha;@ics].' : 'Each mark on the axis is ten times more recent than the one before (M = million, bn = billion). The rocks are those on the Paz de Río geological sheet[@plancha;@ics].'}
      controles={<p className="text-[15.5px] leading-relaxed text-gray-200 sm:col-span-2" aria-live="polite"><b className="font-semibold text-white">{elegido.n[lang]}.</b> {elegido.ver[lang]}</p>}
    >
      <Plano x={[2e10, 100]} y={[-0.4, HITOS.length - 0.35]} logX alto={452} altoCel={470} marcasX={[1e10, 1e9, 1e8, 1e7, 1e6, 1e5, 1e4, 1e3, 1e2]} marcasY={[]} escribeX={escribe} nombreX={es ? 'años atrás' : 'years ago'} margen={{ izq: 12, der: 20 }}
        aria={es ? 'Línea de tiempo del hierro, de los átomos al coque' : 'Timeline of iron, from the atoms to coke'}
      >
        {({ X, Y, izq, der }) => HITOS.map((m, i) => {
          const y = Y(HITOS.length - 1 - i);
          const [x1, x2] = [X(m.a), X(m.b ?? m.a)];
          const fin = (x1 + x2) / 2 > (izq + der) / 2;
          return (
            <g key={m.id} role="button" tabIndex={0} aria-label={m.n[lang]} className="cursor-pointer" onClick={() => setId(m.id)} onFocus={() => setId(m.id)}>
              <rect x={izq} y={y - 25} width={der - izq} height={40} rx={8} fill="#fff" fillOpacity={m.id === id ? 0.08 : 0} />
              <line x1={izq + 6} x2={der - 6} y1={y + 4} y2={y + 4} stroke="#fff" strokeOpacity={0.08} />
              <text x={fin ? x2 + 6 : x1 - 6} y={y - 9} textAnchor={fin ? 'end' : 'start'} className={`text-[13.5px] ${m.id === id ? 'fill-white font-semibold' : 'fill-gray-300'}`}>{m.n[lang]}</text>
              <line x1={x1} x2={x2} y1={y + 4} y2={y + 4} stroke={CLASE[m.clase]} strokeWidth={9} strokeLinecap="round" />
            </g>
          );
        })}
      </Plano>
      <Leyenda de={[{ x: es ? 'Espacio' : 'Space', color: CLASE[0], forma: 'zona' }, { x: es ? 'Rocas' : 'Rocks', color: CLASE[1], forma: 'zona' }, { x: es ? 'Gente' : 'People', color: CLASE[2], forma: 'zona' }]} />
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { ligadura: Ligadura, estrella: Estrella, decaimiento: Decaimiento, linea: Linea },
  fuentes: {
    ame: { quien: 'Wang, M. y otros', anio: '2021', titulo: 'The AME 2020 atomic mass evaluation (II). Tables, graphs and references, Chinese Physics C 45(3), 030003', url: 'https://doi.org/10.1088/1674-1137/abddaf' },
    woosley: { quien: 'Woosley, S. E., Heger, A. y Weaver, T. A.', anio: '2002', titulo: 'The evolution and explosion of massive stars, Reviews of Modern Physics 74(4), 1015-1071', url: 'https://doi.org/10.1103/RevModPhys.74.1015' },
    janka: { quien: 'Woosley, S. y Janka, T.', anio: '2005', titulo: 'The physics of core-collapse supernovae, Nature Physics 1(3), 147-154', url: 'https://arxiv.org/abs/astro-ph/0601261' },
    burrows: { quien: 'Burrows, A. y Vartanyan, D.', anio: '2021', titulo: 'Core-collapse supernova explosion theory, Nature 589, 29-39', url: 'https://arxiv.org/abs/2009.14157' },
    nubase: { quien: 'Kondev, F. G. y otros', anio: '2021', titulo: 'The NUBASE2020 evaluation of nuclear physics properties, Chinese Physics C 45(3), 030001', url: 'https://doi.org/10.1088/1674-1137/abddae' },
    matz: { quien: 'Matz, S. M. y otros', anio: '1988', titulo: 'Gamma-ray line emission from SN1987A, Nature 331, 416-418', url: 'https://doi.org/10.1038/331416a0' },
    fransson: { quien: 'Fransson, C. y otros', anio: '2007', titulo: 'Twenty Years of Supernova 1987A, The Messenger 127, 44-48', url: 'https://www.eso.org/sci/publications/messenger/archive/no.127-mar07/messenger-no127-44-48.pdf' },
    seitenzahl: { quien: 'Seitenzahl, I. R., Timmes, F. X. y Magkotsios, G.', anio: '2014', titulo: 'The light curve of SN 1987A revisited: constraining production masses of radioactive nuclides, The Astrophysical Journal 792(1), 10', url: 'https://arxiv.org/abs/1408.5986' },
    churazov: { quien: 'Churazov, E. y otros', anio: '2014', titulo: 'Cobalt-56 gamma-ray emission lines from the type Ia supernova 2014J', url: 'https://arxiv.org/abs/1405.3332' },
    usgs: { quien: 'U.S. Geological Survey', anio: '2007', titulo: 'Age of the Earth', url: 'https://pubs.usgs.gov/gip/geotime/age.html' },
    fischer: { quien: 'Fischer, R. A. y McDonough, W. F.', anio: '2025', titulo: 'Earth’s core composition and core formation, Treatise on Geochemistry, 3ª edición, 17-71', url: 'https://doi.org/10.1016/B978-0-323-99762-1.00116-9' },
    rudnick: { quien: 'Rudnick, R. L. y Gao, S.', anio: '2003', titulo: 'Composition of the Continental Crust, Treatise on Geochemistry, 1-64', url: 'https://doi.org/10.1016/B0-08-043751-6/03016-4' },
    bekker: { quien: 'Bekker, A. y otros', anio: '2010', titulo: 'Iron Formation: The Sedimentary Product of a Complex Interplay among Mantle, Tectonic, Oceanic, and Biospheric Processes, Economic Geology 105(3), 467-508', url: 'https://doi.org/10.2113/gsecongeo.105.3.467' },
    gumsley: { quien: 'Gumsley, A. P. y otros', anio: '2017', titulo: 'Timing and tempo of the Great Oxidation Event, PNAS 114(8), 1811-1816', url: 'https://doi.org/10.1073/pnas.1608824114' },
    ulloa: { quien: 'Ulloa, C.', anio: '2019', titulo: 'Hierro, en Recursos minerales de Colombia, volumen 2, Servicio Geológico Colombiano', url: 'https://libros.sgc.gov.co/index.php/editorial/catalog/book/37' },
    ochoa: { quien: 'Ochoa, D. y otros', anio: '2012', titulo: 'The final phase of tropical lowland conditions in the axial zone of the Eastern Cordillera of Colombia: Evidence from three palynological records, Journal of South American Earth Sciences 39, 157-169', url: 'https://doi.org/10.1016/j.jsames.2012.04.010' },
    plancha: { quien: 'Ulloa, C., Rodríguez, E. y Rodríguez, G. I.', anio: '2003', titulo: 'Geología de la Plancha 172 Paz de Río, memoria explicativa, Ingeominas', url: 'https://recordcenter.sgc.gov.co/B4/13010010024481/documento/pdf/0101244811102000.pdf' },
    ics: { quien: 'International Commission on Stratigraphy', anio: '2024', titulo: 'International Chronostratigraphic Chart, v2024/12', url: 'https://stratigraphy.org/ICSchart/ChronostratChart2024-12.pdf' },
    comelli: { quien: 'Comelli, D. y otros', anio: '2016', titulo: 'The meteoritic origin of Tutankhamun’s iron dagger blade, Meteoritics & Planetary Science 51(7), 1301-1309', url: 'https://doi.org/10.1111/maps.12664' },
    eos: { quien: 'Deatrick, E.', anio: '2016', titulo: 'Pharaoh’s Iron Dagger Made from a Meteorite, Study Confirms, Eos', url: 'https://eos.org/articles/pharaohs-iron-dagger-made-from-a-meteorite-study-confirms' },
    wagner: { quien: 'Wagner, D. B.', anio: '2003', titulo: 'Chinese blast furnaces from the 10th to the 14th century, Historical Metallurgy 37, 25-37', url: 'https://www.hmsjournal.org/index.php/home/article/view/259' },
    unesco: { quien: 'UNESCO', anio: 's. f.', titulo: 'Ironbridge Gorge', url: 'https://whc.unesco.org/en/list/371/' },
    lpi: { quien: 'Linus Pauling Institute', anio: 's. f.', titulo: 'Iron, Oregon State University', url: 'https://lpi.oregonstate.edu/mic/minerals/iron' },
  },
  es: String.raw`
Toma un clavo. Casi todo lo que pesa es hierro, y ninguno de esos átomos se hizo en la Tierra. Se formaron en estrellas que explotaron antes de que existiera el Sol, viajaron como polvo y llegaron a un planeta a medio derretir, donde casi todo el hierro se hundió. Una parte muy pequeña se quedó arriba, al alcance de una pala.

Este artículo sigue ese camino hasta la boca de un alto horno. En cada etapa cuenta qué se sabe y de dónde se sabe.

## La ceniza de las estrellas

Los protones y neutrones de un núcleo están pegados, y separarlos cuesta energía. Repartida entre las partículas, esa energía dice qué tan firme es el núcleo.

{{ligadura}}

La curva sube de golpe, alcanza su tope cerca del hierro y baja despacio hacia el uranio. De ahí sale toda la energía nuclear: juntar núcleos ligeros la libera, partir los pesados también, y los dos caminos terminan en la misma zona. Una estrella vive del primero. Fusionar un kilo de hidrógeno en helio da tanta energía como quemar 22 000 toneladas de carbón (cálculo propio). Cuando el centro de la estrella llega al hierro, ya no hay nada que quemar.

Se suele leer que el hierro 56 es el núcleo más firme que existe. Le gana el níquel 62, por muy poco: 8.795 contra 8.790 MeV[@ame].

## Once millones de años y dieciocho días

Una estrella con quince veces la masa del Sol quema hidrógeno durante 11 millones de años. Cuando se le acaba, el centro se encoge, se calienta y empieza a quemar el helio que quedó. Luego el carbono, el neón, el oxígeno y el silicio, cada uno más caliente y casi siempre más rápido que el anterior[@woosley].

{{estrella}}

Si toda esa vida durara un año, el hierro del centro se haría en la última décima de segundo.

El último paso no es silicio que choca con silicio. A más de tres mil millones de grados la luz tiene tanta energía que rompe una parte de los núcleos, y los pedazos de helio se van pegando a los demás, peldaño por peldaño, hasta el hierro y el níquel[@woosley].

El núcleo de hierro crece hasta cerca de una vez y media la masa del Sol y deja de sostenerse. Los núcleos atrapan electrones, la radiación deshace hierro en helio, y una bola del tamaño de la Tierra se encoge a unos 30 km de radio cayendo a la cuarta parte de la velocidad de la luz[@janka]. Todo ocurre en menos de un segundo[@burrows].

## El hierro que sale no es el del centro

El centro queda atrapado en una estrella de neutrones o en un agujero negro. El hierro que llega al espacio nace en la explosión misma, y al principio ni siquiera es hierro: es níquel 56, que se vuelve cobalto y después hierro[@woosley].

{{decaimiento}}

Hay una prueba con fecha. En febrero de 1987 se vio explotar una estrella en la Gran Nube de Magallanes. Seis meses después un satélite detectó los rayos gamma del cobalto 56[@matz], y durante más de un año el brillo bajó al mismo ritmo al que decae el cobalto[@fransson]. Con esa curva se pudo pesar el níquel que salió: 0.071 masas del Sol[@seitenzahl], unas 23 600 Tierras.

Otra clase de explosión, la de una enana blanca, fabrica todavía más. En la supernova que se vio en 2014 en la galaxia M82, el cobalto delató cerca de 0.6 soles de níquel 56[@churazov].

## Un planeta que guardó casi todo abajo

Restos de muchas estrellas terminaron en la nube de la que salieron el Sol y los planetas, hace unos 4550 millones de años[@usgs]. La Tierra recién hecha estaba tan caliente que el hierro, más pesado, se fue al centro. Hoy el núcleo tiene un 32 % de la masa del planeta[@fischer] y cerca de 86 % de todo su hierro (cálculo propio). En la corteza de los continentes queda un 5 %, en cuarto lugar después del oxígeno, el silicio y el aluminio[@rudnick].

Con un 5 % no hay mina. Para que valga la pena excavar, algo tiene que concentrar ese hierro unas diez veces.

## El mar que se oxidó

Ese algo fue el agua. Durante la primera mitad de la historia del planeta el mar casi no tenía oxígeno y llevaba hierro disuelto, que salía sobre todo de fuentes calientes del fondo. Al oxidarse dejó de ser soluble y cayó en capas. Las mayores formaciones de hierro bandeado tienen entre 2600 y 2400 millones de años y son la principal fuente de mineral de la siderurgia[@bekker].

La explicación más conocida es que las cianobacterias soltaron oxígeno y oxidaron el mar. Es una entre varias. Hay bacterias que oxidan hierro sin producir oxígeno[@bekker], y buena parte de las formaciones gigantes es más vieja que el momento en que el oxígeno empezó a quedarse en el aire, hace unos 2450 millones de años[@gumsley].

## Un mapa en Boyacá

En Paz de Río el hierro llegó por otro camino. La capa está hacia la base de la Formación Concentración, que se depositó hace entre 39 y 31 millones de años, y la forman bolitas de hasta 2 mm, los oolitos, que crecieron en una costa de lagunas y estuarios[@ulloa;@ochoa]. Tiene 47 % de hierro y 1 % de fósforo[@ulloa], que en el acero estorba y hay que quitar. De dónde vino ese hierro todavía se discute.

En la misma hoja del mapa geológico están el carbón de la Formación Guaduas y la caliza de la Tibasosa[@plancha]. Son los tres materiales sólidos que pide un alto horno.

{{linea}}

## Antes del horno, piedras del cielo

La gente usó hierro antes de saber sacarlo del mineral. El puñal de Tutankamón, del siglo XIV antes de nuestra era, tiene 10.8 % de níquel y 0.58 % de cobalto, una mezcla de meteorito[@comelli]. El hierro sacado de mineral en la antigüedad no pasaba de 4 % de níquel[@eos].

Para producirlo en cantidad hacían falta un horno alto, aire a presión y un carbón que aguantara el peso de la carga. China ya trabajaba con altos hornos y carbón mineral, probablemente como coque, entre los años 960 y 1279[@wagner]. En Inglaterra, Abraham Darby fundió hierro con coque en Coalbrookdale en 1709[@unesco].

Lo que pasa después, cuando la carga entra por la boca, está en [la nota sobre el alto horno por dentro](/notas/alto-horno-por-dentro). Y no todo el hierro terminó en clavos: en el cuerpo de una persona hay entre 2 y 4 gramos, dos tercios de ellos en la hemoglobina[@lpi], trabajando en llevar oxígeno, el mismo que quizá lo sacó del mar.

## Ejercicios

?? Con los valores de la curva, ¿cuánta energía por partícula da pasar de helio 4 a carbono 12? ¿Y de silicio 28 (8.448 MeV) a níquel 56 (8.643 MeV)?
=> 7.680 − 7.074 = 0.61 MeV y 8.643 − 8.448 = 0.20 MeV: tres veces menos. Con un combustible tan pobre, y una estrella que a esas temperaturas pierde muchísima energía en neutrinos, el silicio se acaba en días.

?? ¿Qué parte del cobalto 56 queda un año después, si cada 77.2 días se va la mitad?
=> 365 / 77.2 = 4.73 mitades, y 0.5 elevado a 4.73 da 0.038. Queda un 3.8 %.

?? La corteza tiene 5.2 % de hierro y el mineral de Paz de Río, 47.3 %. ¿Cuántas veces se concentró? ¿Cuánto mineral hace falta para una tonelada de arrabio con 94 % de hierro, si se aprovechara todo?
=> 47.3 / 5.2 = 9 veces. Y 940 kg de hierro entre 0.473 son 1990 kg de mineral, casi dos toneladas. La cuenta completa, con el coque y la caliza, está en [la nota del balance de carga](/notas/balance-de-carga).
`,
  en: String.raw`
Take a nail. Almost everything it weighs is iron, and none of those atoms were made on Earth. They formed in stars that exploded before the Sun existed, traveled as dust and reached a half-molten planet, where almost all the iron sank. A very small part stayed up top, within reach of a shovel.

This article follows that road to the mouth of a blast furnace. At each stage it tells what is known and how it is known.

## The ash of the stars

The protons and neutrons in a nucleus are stuck together, and pulling them apart takes energy. Shared among the particles, that energy tells how firm the nucleus is.

{{ligadura}}

The curve shoots up, reaches its top near iron and comes down slowly toward uranium. All nuclear energy comes from there: joining light nuclei releases it, splitting heavy ones does too, and both roads end in the same place. A star lives on the first. Fusing one kilo of hydrogen into helium gives as much energy as burning 22,000 tonnes of coal (my own calculation). When the center of the star reaches iron, there is nothing left to burn.

It is common to read that iron-56 is the firmest nucleus there is. Nickel-62 beats it, by very little: 8.795 against 8.790 MeV[@ame].

## Eleven million years and eighteen days

A star with fifteen times the mass of the Sun burns hydrogen for 11 million years. When it runs out, the center shrinks, heats up and starts burning the helium that was left. Then carbon, neon, oxygen and silicon, each one hotter and almost always faster than the one before[@woosley].

{{estrella}}

If that whole life lasted one year, the iron in the center would be made in the last tenth of a second.

The last step is not silicon crashing into silicon. Above three billion degrees light carries so much energy that it breaks up some of the nuclei, and the helium fragments keep sticking to the others, rung by rung, up to iron and nickel[@woosley].

The iron core grows to about one and a half times the mass of the Sun and stops holding itself up. Nuclei capture electrons, radiation breaks iron down into helium, and a ball the size of the Earth shrinks to about 30 km in radius, falling at a quarter of the speed of light[@janka]. It all happens in less than a second[@burrows].

## The iron that gets out is not the iron in the center

The center stays trapped in a neutron star or a black hole. The iron that reaches space is born in the explosion itself, and at first it is not even iron: it is nickel-56, which turns into cobalt and then into iron[@woosley].

{{decaimiento}}

There is a proof with a date on it. In February 1987 a star was seen exploding in the Large Magellanic Cloud. Six months later a satellite detected the gamma rays of cobalt-56[@matz], and for more than a year the brightness dropped at the same pace at which cobalt decays[@fransson]. That curve made it possible to weigh the nickel that came out: 0.071 times the mass of the Sun[@seitenzahl], some 23,600 Earths.

Another kind of explosion, that of a white dwarf, makes even more. In the supernova seen in 2014 in the galaxy M82, cobalt gave away about 0.6 suns of nickel-56[@churazov].

## A planet that kept almost all of it below

Remains of many stars ended up in the cloud that the Sun and the planets came from, about 4.55 billion years ago[@usgs]. The newly made Earth was so hot that iron, being heavier, went to the center. Today the core holds 32% of the planet’s mass[@fischer] and about 86% of all its iron (my own calculation). In the continental crust there is 5% left, in fourth place after oxygen, silicon and aluminum[@rudnick].

There is no mine at 5%. For digging to be worthwhile, something has to concentrate that iron about ten times.

## The sea that rusted

That something was water. During the first half of the planet’s history the sea had almost no oxygen and carried dissolved iron, which came mostly from hot springs on the sea floor. Once oxidized it stopped being soluble and fell in layers. The largest banded iron formations are between 2.6 and 2.4 billion years old and are the main source of ore for steelmaking[@bekker].

The best-known explanation is that cyanobacteria released oxygen and rusted the sea. It is one among several. Some bacteria oxidize iron without producing oxygen[@bekker], and many of the giant formations are older than the moment when oxygen began to stay in the air, about 2.45 billion years ago[@gumsley].

## A map in Boyacá

In Paz de Río, Colombia, iron arrived by another road. The layer lies near the base of the Concentración Formation, laid down between 39 and 31 million years ago, and it is made of little balls up to 2 mm across, called ooliths, that grew on a coast of lagoons and estuaries[@ulloa;@ochoa]. It has 47% iron and 1% phosphorus[@ulloa], which is a nuisance in steel and has to be removed. Where that iron came from is still debated.

The same sheet of the geological map holds the coal of the Guaduas Formation and the limestone of the Tibasosa Formation[@plancha]. Those are the three solid materials a blast furnace asks for.

{{linea}}

## Before the furnace, stones from the sky

People used iron before they knew how to get it out of ore. Tutankhamun’s dagger, from the 14th century BC, has 10.8% nickel and 0.58% cobalt, a meteorite mix[@comelli]. Iron obtained from ore in antiquity had no more than 4% nickel[@eos].

Making it in quantity took a tall furnace, pressurized air and a coal that could bear the weight of the burden. China was already running blast furnaces on mineral coal, probably as coke, between 960 and 1279[@wagner]. In England, Abraham Darby smelted iron with coke at Coalbrookdale in 1709[@unesco].

What happens next, when the burden goes in through the mouth, is in [the note on the inside of a blast furnace](/notas/alto-horno-por-dentro). And not all the iron ended up in nails: a person’s body has between 2 and 4 grams, two thirds of it in hemoglobin[@lpi], busy carrying oxygen, the very thing that may have taken it out of the sea.

## Exercises

?? With the values on the curve, how much energy per particle comes from going from helium-4 to carbon-12? And from silicon-28 (8.448 MeV) to nickel-56 (8.643 MeV)?
=> 7.680 − 7.074 = 0.61 MeV and 8.643 − 8.448 = 0.20 MeV: three times less. With such a poor fuel, and a star that at those temperatures loses a huge amount of energy in neutrinos, silicon runs out in days.

?? How much of the cobalt-56 is left after one year, if half of it goes every 77.2 days?
=> 365 / 77.2 = 4.73 halvings, and 0.5 to the power of 4.73 gives 0.038. There is 3.8% left.

?? The crust has 5.2% iron and the Paz de Río ore has 47.3%. How many times was it concentrated? How much ore does it take to make a tonne of hot metal with 94% iron, if everything were used?
=> 47.3 / 5.2 = 9 times. And 940 kg of iron divided by 0.473 is 1990 kg of ore, almost two tonnes. The full calculation, with coke and limestone, is in [the note on the burden balance](/notas/balance-de-carga).
`,
};
export default nota;
