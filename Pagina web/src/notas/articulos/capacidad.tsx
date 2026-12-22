// Nota: capacidad de proceso. Cp, Cpk, el corrimiento de 1.5 y lo que el índice no ve.
import { useMemo, useState } from 'react';
import { cifra } from '../../cifra';
import type { Idioma } from '../../rutas';
import { azarDe, normal, Phi } from '../azar';
import { COLOR, Dato, Deslizador, Figura, Leyenda, Opciones } from '../Figura';
import type { Articulo } from '../indice';
import Plano, { curva } from '../Plano';

const [LIE, LSE] = [24.94, 25.06];                // mm
/** Piezas malas por millón, contando las dos colas. */
const malas = (media: number, s: number) => 1e6 * (Phi((LIE - media) / s) + Phi((media - LSE) / s));
const cpk = (media: number, s: number) => Math.min(LSE - media, media - LIE) / (3 * s);
const escribePpm = (x: number, lang: Idioma) => (x < 0.0005 ? '< 0.001' : x < 0.1 ? cifra(x, 3) : x < 10 ? cifra(x, 1) : cifra(x, 0, lang));

// puntos que rellenan una campana de altura 1: su lugar no cambia al mover los controles
const RELLENO = (() => { const a = azarDe(5); return Array.from({ length: 700 }, () => { const z = normal(a); return { z, y: a() * 0.95 * Math.exp((-z * z) / 2) + 0.012 }; }); })();

// --- Figura 1: la campana y sus límites -------------------------------------------------------
function Campana({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [centro, setCentro] = useState(25);
  const [s, setS] = useState(0.015);
  const [corre, setCorre] = useState('no');
  const media = centro + (corre === 'si' ? 1.5 * s : 0);
  const ppm = malas(media, s);
  const [Cp, Ck] = [(LSE - LIE) / (6 * s), cpk(centro, s)];
  const mm = (x: number) => `${cifra(x, 3)} mm`;
  return (
    <Figura
      id="campana"
      titulo={es ? 'Un proceso contra su tolerancia' : 'A process against its tolerance'}
      pie={es
        ? `Ejes de 25 mm con límites de ${cifra(LIE, 2)} y ${cifra(LSE, 2)} mm. Hay 700 piezas dibujadas y la cuenta por millón sale de la campana exacta.`
        : `25 mm shafts with limits at ${cifra(LIE, 2)} and ${cifra(LSE, 2)} mm. 700 parts are drawn, and the count per million comes from the exact bell curve.`}
      datos={<>
        <Dato valor={cifra(Cp, 2)} nombre="Cp" />
        <Dato valor={cifra(Ck, 2)} nombre="Cpk" tono={Ck < 1 ? 'mal' : 'bien'} />
        <Dato valor={escribePpm(ppm, lang)} nombre={es ? 'piezas malas por millón' : 'bad parts per million'} tono={ppm > 1350 ? 'mal' : undefined} />
      </>}
      controles={<>
        <Deslizador nombre={es ? 'Promedio del proceso' : 'Process average'} valor={centro} min={24.95} max={25.05} paso={0.002} alMover={setCentro} escrito={mm(centro)} />
        <Deslizador nombre={es ? 'Desviación estándar' : 'Standard deviation'} valor={s} min={0.008} max={0.035} paso={0.001} alMover={setS} escrito={mm(s)} />
        <Opciones nombre={es ? '¿Sumar el corrimiento de 1.5 desviaciones?' : 'Add the shift of 1.5 standard deviations?'} valor={corre} alElegir={setCorre} de={[{ v: 'no', x: 'No' }, { v: 'si', x: es ? 'Sí' : 'Yes' }]} />
        <button type="button" onClick={() => { setCentro(25); setS(0.01); setCorre('no'); }} className="justify-self-start self-end rounded-full border border-white/30 px-4 py-2 text-[14px] font-medium transition-colors hover:bg-white/10">{es ? 'Ver un proceso seis sigma' : 'Show a six sigma process'}</button>
      </>}
    >
      <Plano
        x={[24.9, 25.1]} y={[0, 1.12]} alto={330} marcasX={[24.9, 24.94, 24.98, 25.02, 25.06, 25.1]} marcasY={[]} escribeX={(v) => cifra(v, 2)} margen={{ izq: 20, der: 22 }}
        nombreX={es ? 'diámetro, mm' : 'diameter, mm'} aria={es ? `Cp ${cifra(Cp, 2)}, Cpk ${cifra(Ck, 2)}, ${escribePpm(ppm, lang)} piezas malas por millón` : `Cp ${cifra(Cp, 2)}, Cpk ${cifra(Ck, 2)}, ${escribePpm(ppm, lang)} bad parts per million`}
      >
        {(e) => {
          const { X, Y, izq, der, arr, aba } = e;
          return (
            <>
              <rect x={izq} y={arr} width={X(LIE) - izq} height={aba - arr} fill={COLOR.mal} fillOpacity={0.1} />
              <rect x={X(LSE)} y={arr} width={der - X(LSE)} height={aba - arr} fill={COLOR.mal} fillOpacity={0.1} />
              {RELLENO.map((p, i) => {
                const x = media + p.z * s;
                if (x < 24.9 || x > 25.1) return null;
                return x < LIE || x > LSE
                  ? <path key={i} d={`M${X(x) - 4},${Y(p.y) - 4}l8,8m0,-8l-8,8`} stroke={COLOR.mal} strokeWidth={2} strokeLinecap="round" />
                  : <circle key={i} cx={X(x)} cy={Y(p.y)} r={2.5} fill={COLOR.azul} fillOpacity={0.85} />;
              })}
              <path d={curva((v) => Math.exp(-(((v - media) / s) ** 2) / 2), 24.9, 25.1, e, 300)} fill="none" stroke="#fff" strokeOpacity={0.8} strokeWidth={1.5} />
              {[LIE, LSE].map((v, i) => (
                <g key={v}>
                  <line x1={X(v)} x2={X(v)} y1={arr} y2={aba} stroke={COLOR.mal} strokeWidth={2} />
                  <text x={X(v) + (i ? -7 : 7)} y={arr + 13} textAnchor={i ? 'end' : 'start'} className="fill-gray-200 text-[13px]">{i ? (es ? 'límite superior' : 'upper limit') : (es ? 'límite inferior' : 'lower limit')}</text>
                </g>
              ))}
              <line x1={X(media)} x2={X(media)} y1={Y(1)} y2={aba} stroke="#fff" strokeOpacity={0.5} strokeDasharray="3 4" />
            </>
          );
        }}
      </Plano>
      <Leyenda de={[{ x: es ? 'Pieza buena' : 'Good part', color: COLOR.azul, forma: 'punto' }, { x: es ? 'Pieza fuera de límites (cruz)' : 'Part outside the limits (cross)', color: COLOR.mal, forma: 'punto' }]} />
    </Figura>
  );
}

// --- Figura 2: el índice también tiene error ----------------------------------------------------
const PIEZAS = [10, 20, 30, 50, 100, 200, 400];
const VERDAD = 1.33;
/** Calcula el Cpk de `veces` muestras de n piezas de un proceso cuyo límite cercano está a 3·1.33 desviaciones. */
const muestrear = (n: number, veces: number) => {
  const a = azarDe(n * 31 + 7);
  return Array.from({ length: veces }, () => {
    let suma = 0, cuad = 0;
    for (let i = 0; i < n; i++) { const z = normal(a); suma += z; cuad += z * z; }
    const m = suma / n;
    const s = Math.sqrt((cuad - n * m * m) / (n - 1));
    return Math.min(3 * VERDAD - m, m + 3 * VERDAD + 1.6) / (3 * s);
  });
};

function Muestra({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [cual, setCual] = useState(2);
  const n = PIEZAS[cual];
  const d = useMemo(() => {
    const v = muestrear(n, 3000);
    const o = [...v].sort((p, q) => p - q);
    // alto de la nube: cuántos vecinos tiene cada valor
    const caja = (x: number) => Math.floor(x / 0.05);
    const cuenta = new Map<number, number>();
    v.forEach((x) => cuenta.set(caja(x), (cuenta.get(caja(x)) ?? 0) + 1));
    const tope = Math.max(...cuenta.values());
    const suave = (x: number) => { const f = x / 0.05 - 0.5; const i = Math.floor(f); const u = f - i; return ((cuenta.get(i) ?? 0) * (1 - u) + (cuenta.get(i + 1) ?? 0) * u) / tope; };
    const a = azarDe(n);
    return {
      bajo: o[150], alto: o[2850],
      pierde: v.filter((x) => x < VERDAD).length / v.length,
      puntos: v.slice(0, 520).map((x) => ({ x, y: a() * 0.92 * suave(x) + 0.015 })),
    };
  }, [n]);
  return (
    <Figura
      id="muestra"
      titulo={es ? 'Un solo proceso, 520 personas que lo miden' : 'One single process, 520 people measuring it'}
      pie={es
        ? 'Simulación propia. El Cpk verdadero es 1.33 para todos. Cada punto es el valor que calculó alguien con su muestra; los porcentajes salen de 3000 repeticiones.'
        : 'My own simulation. The true Cpk is 1.33 for everyone. Each dot is the value someone calculated from their sample; the percentages come from 3,000 repetitions.'}
      datos={<>
        <Dato valor={`${cifra(d.bajo, 2)}–${cifra(d.alto, 2)}`} nombre={es ? 'lo que calculan 9 de cada 10' : 'what 9 out of 10 calculate'} />
        <Dato valor={`${cifra(d.pierde * 100, 0)}${es ? ' ' : ''}%`} nombre={es ? 'dice menos de 1.33' : 'say less than 1.33'} />
      </>}
      controles={<Deslizador nombre={es ? 'Piezas que mide cada quien' : 'Parts each person measures'} valor={cual} min={0} max={PIEZAS.length - 1} alMover={setCual} escrito={String(n)} />}
    >
      <Plano
        x={[0.6, 2.4]} y={[0, 1.04]} alto={300} marcasX={[0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4]} marcasY={[]} escribeX={(v) => cifra(v, 1)} margen={{ izq: 14 }}
        nombreX={es ? 'Cpk calculado con la muestra' : 'Cpk calculated from the sample'} aria={es ? `Con ${n} piezas, 9 de cada 10 calculan entre ${cifra(d.bajo, 2)} y ${cifra(d.alto, 2)}` : `With ${n} parts, 9 out of 10 calculate between ${cifra(d.bajo, 2)} and ${cifra(d.alto, 2)}`}
      >
        {({ X, Y, arr, aba }) => (
          <>
            {d.puntos.map((p, i) => p.x > 0.6 && p.x < 2.4 && <circle key={i} cx={X(p.x)} cy={Y(p.y)} r={2.6} fill={p.x < VERDAD ? COLOR.naranja : COLOR.azul} fillOpacity={0.88} />)}
            <line x1={X(VERDAD)} x2={X(VERDAD)} y1={arr} y2={aba} stroke="#fff" strokeDasharray="4 4" strokeOpacity={0.8} />
            <text x={X(VERDAD) + 8} y={arr + 12} className="fill-gray-200 text-[13px]">{es ? 'el verdadero, 1.33' : 'the true one, 1.33'}</text>
          </>
        )}
      </Plano>
      <Leyenda de={[{ x: es ? 'Calculó menos de 1.33' : 'Calculated less than 1.33', color: COLOR.naranja, forma: 'punto' }, { x: es ? 'Calculó 1.33 o más' : 'Calculated 1.33 or more', color: COLOR.azul, forma: 'punto' }]} />
    </Figura>
  );
}

// --- Figura 3: las mismas medidas en otro orden --------------------------------------------------
const N = 120;
const ORDEN = (() => {
  const a = azarDe(23);
  const tendencia = (i: number) => 25 + (0.045 * (i - (N - 1) / 2)) / N;
  const corre = Array.from({ length: N }, (_, i) => tendencia(i) + normal(a) * 0.0075);
  const lugares = corre.map((_, i) => i);
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(a() * (i + 1)); [lugares[i], lugares[j]] = [lugares[j], lugares[i]]; }
  const media = corre.reduce((s, v) => s + v, 0) / N;
  const s = Math.sqrt(corre.reduce((t, v) => t + (v - media) ** 2, 0) / (N - 1));
  return {
    corre, lugares, media, s,
    sigue: { corre: Array.from({ length: N }, (_, i) => tendencia(N + i) + normal(a) * 0.0075), quieto: Array.from({ length: N }, () => media + normal(a) * s) },
  };
})();

function Orden({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const [cual, setCual] = useState<'quieto' | 'corre'>('quieto');
  const [mas, setMas] = useState('no');
  const futuro = ORDEN.sigue[cual];
  const fuera = futuro.filter((v) => v < LIE || v > LSE).length;
  const cajas = Array.from({ length: 28 }, (_, i) => { const y = 24.93 + i * 0.005; return { y, n: ORDEN.corre.filter((v) => v >= y && v < y + 0.005).length }; });
  const tope = Math.max(...cajas.map((c) => c.n));
  return (
    <Figura
      id="orden"
      titulo={es ? 'Las mismas 120 medidas, en otro orden' : 'The same 120 measurements, in another order'}
      pie={es
        ? 'Datos simulados. Las 120 primeras piezas tienen los mismos diámetros en los dos procesos, y por eso el histograma de la derecha no cambia. Las siguientes salen de seguir cada proceso como venía.'
        : 'Simulated data. The first 120 parts have the same diameters in both processes, which is why the histogram on the right does not change. The next ones come from letting each process carry on as it was.'}
      datos={<>
        <Dato valor={cifra(cpk(ORDEN.media, ORDEN.s), 2)} nombre={es ? 'Cpk de las 120' : 'Cpk of the 120'} />
        <Dato valor={mas === 'si' ? String(fuera) : '?'} nombre={es ? 'malas en las 120 siguientes' : 'bad ones in the next 120'} tono={mas === 'si' ? (fuera > 3 ? 'mal' : 'bien') : undefined} />
      </>}
      controles={<>
        <Opciones nombre={es ? 'En qué orden salieron de la máquina' : 'The order they left the machine in'} valor={cual} alElegir={setCual} de={[{ v: 'quieto', x: es ? 'Proceso estable' : 'Stable process' }, { v: 'corre', x: es ? 'Herramienta que se gasta' : 'Tool wearing out' }]} />
        <Opciones nombre={es ? '¿Seguir fabricando?' : 'Keep producing?'} valor={mas} alElegir={setMas} de={[{ v: 'no', x: es ? 'Solo las 120 medidas' : 'Only the 120 measured' }, { v: 'si', x: es ? 'Otras 120 piezas' : 'Another 120 parts' }]} />
      </>}
    >
      <Plano
        x={[0, mas === 'si' ? 240 : 120]} y={[24.92, 25.1]} alto={360} marcasX={mas === 'si' ? [0, 60, 120, 180, 240] : [0, 30, 60, 90, 120]} marcasY={[24.94, 24.97, 25, 25.03, 25.06]} escribeY={(v) => cifra(v, 2)}
        nombreX={es ? 'número de pieza, en orden de fabricación' : 'part number, in production order'} nombreY={es ? 'diámetro, mm' : 'diameter, mm'} margen={{ der: 92 }}
        aria={es ? `${cual === 'corre' ? 'Los diámetros suben pieza tras pieza' : 'Los diámetros van parejos'}; ${mas === 'si' ? `${fuera} de las siguientes salen malas` : 'se ven las 120 medidas'}` : `${cual === 'corre' ? 'Diameters climb part after part' : 'Diameters stay level'}; ${mas === 'si' ? `${fuera} of the next ones are bad` : 'the 120 measured parts are shown'}`}
      >
        {({ X, Y, izq, der, arr }) => {
          const punto = (x: number, v: number, k: string) => {
            const malo = v < LIE || v > LSE;
            return (
              <g key={k} style={{ transform: `translate(${x}px, ${Y(Math.min(25.098, v))}px)`, transition: 'transform .9s cubic-bezier(.3,.7,.2,1)' }}>
                {malo ? <path d="M-4,-4l8,8m0,-8l-8,8" stroke={COLOR.mal} strokeWidth={2.2} strokeLinecap="round" /> : <circle r={3.2} fill={COLOR.azul} fillOpacity={0.9} />}
              </g>
            );
          };
          return (
            <>
              <rect x={izq} y={arr} width={der - izq} height={Y(LSE) - arr} fill={COLOR.mal} fillOpacity={0.09} />
              {[LIE, LSE].map((v) => <line key={v} x1={izq} x2={der + 84} y1={Y(v)} y2={Y(v)} stroke={COLOR.mal} strokeWidth={1.8} />)}
              <text x={izq + 6} y={Y(LSE) - 8} className="fill-gray-200 text-[13px]">{es ? 'límite superior' : 'upper limit'}</text>
              {ORDEN.corre.map((v, i) => punto(X((cual === 'corre' ? i : ORDEN.lugares[i]) + 0.5), v, `a${i}`))}
              {mas === 'si' && <line x1={X(120)} x2={X(120)} y1={arr} y2={Y(24.92)} stroke="#fff" strokeOpacity={0.5} strokeDasharray="4 4" />}
              {mas === 'si' && futuro.map((v, i) => punto(X(N + i + 0.5), v, `${cual}${i}`))}
              {cajas.map((c) => c.n > 0 && <rect key={c.y} x={der + 14} y={Y(c.y + 0.005) + 1} width={(c.n / tope) * 68} height={Math.max(1, Y(c.y) - Y(c.y + 0.005) - 2)} rx={2} fill={COLOR.azul} fillOpacity={0.6} />)}
            </>
          );
        }}
      </Plano>
    </Figura>
  );
}

const nota: Articulo = {
  figuras: { campana: Campana, muestra: Muestra, orden: Orden },
  fuentes: {
    nist: { quien: 'NIST/SEMATECH', anio: 's. f.', titulo: 'e-Handbook of Statistical Methods, 6.1.6. What is Process Capability?', url: 'https://www.itl.nist.gov/div898/handbook/pmc/section1/pmc16.htm' },
    montgomery: { quien: 'Montgomery, D. C. y Woodall, W. H.', anio: '2008', titulo: 'An Overview of Six Sigma, International Statistical Review 76(3), 329-346', url: 'https://doi.org/10.1111/j.1751-5823.2008.00061.x' },
    bothe: { quien: 'Bothe, D. R.', anio: '2002', titulo: 'Statistical Reason for the 1.5σ Shift, Quality Engineering 14(3), 479-487', url: 'https://doi.org/10.1081/QEN-120001884' },
    coskun: { quien: 'Coskun, A. y Ialongo, C.', anio: '2020', titulo: 'Six Sigma revisited: We need evidence to include a 1.5 SD shift in the extraanalytical phase of the total testing process, Biochemia Medica 30(1), 010901', url: 'https://doi.org/10.11613/BM.2020.010901' },
    bissell: { quien: 'Bissell, A. F.', anio: '1990', titulo: 'How Reliable is Your Capability Index?, Journal of the Royal Statistical Society Series C 39(3), 331-340', url: 'https://doi.org/10.2307/2347383' },
  },
  es: String.raw`
Un taller fabrica ejes de 25 mm y el plano acepta 0.06 mm de más o de menos. Se miden treinta piezas, se hacen dos divisiones y sale un 1.33. Con ese número se aprueban proveedores y se firman contratos.

Calcularlo toma un minuto. Saber cuándo creerle toma más. Este artículo muestra qué mide el índice, de dónde salió la famosa cifra de 3.4 defectos por millón y tres maneras en que un buen número puede tapar un mal proceso.

## Dos anchos que se comparan

El *Cp* compara lo que pide el cliente con lo que hace la máquina[@nist]:

$$ C_{p} = \frac{LSE - LIE}{6 \sigma} $$

Arriba va la tolerancia, de un límite de especificación al otro: 0.12 mm en el ejemplo. Abajo va el ancho natural del proceso, seis desviaciones estándar, donde cae 99.73 % de las piezas cuando las medidas siguen una campana. Con un Cp de 1 el proceso cabe justo, sin un pelo de sobra.

El Cp no mira dónde está el centro. Un proceso angosto y mal apuntado saca un Cp excelente y piezas malas. El *Cpk* toma la distancia entre el promedio y el límite más cercano y la divide entre tres desviaciones:

$$ C_{pk} = \frac{\text{distancia al límite más cercano}}{3 \sigma} $$

{{campana}}

Con los valores iniciales de la [[campana]] los dos índices valen 1.33. Mueve el promedio 0.02 mm: el Cp no se entera y el Cpk baja a 0.89.

| Límites a | Cp | Malas por millón, proceso centrado | Con el promedio corrido 1.5 desviaciones |
| 3 desviaciones | 1.00 | 2700 | 66 811 |
| 4 desviaciones | 1.33 | 63 | 6210 |
| 5 desviaciones | 1.67 | 0.57 | 233 |
| 6 desviaciones | 2.00 | 0.002 | 3.4 |
^ Cálculo propio con la campana normal, sumando las dos colas.

## De dónde sale el 3.4

Seis Sigma toma su nombre de la última fila: un proceso con los límites a seis desviaciones del centro. Si se queda quieto, deja fuera dos piezas de cada mil millones. La cifra que se repite en los cursos es otra, 3.4 por millón, y es unas 1700 veces más grande. Sale de suponer que a la larga el promedio se corre 1.5 desviaciones hacia un lado, con lo que el límite cercano queda a 4.5[@montgomery].

¿Por qué 1.5? Bothe publicó en 2002 una razón estadística. Una carta de control hecha con subgrupos de pocas piezas tarda en detectar los corrimientos pequeños, así que conviene contar con que haya alguno escondido, y su tamaño depende de cuántas piezas lleve cada subgrupo[@bothe]. Coskun e Ialongo concluyen que el 1.5 ya no debería tratarse como una constante universal y que incluirlo o no pide evidencia de cada proceso[@coskun].

Hay además una contradicción. Los índices solo dicen algo cuando el proceso es estable[@montgomery], y un promedio que se anda corriendo no lo es. En la práctica el 1.5 funciona como un colchón. Vale la pena preguntar si está puesto cuando alguien promete un nivel de sigmas: a cuatro, contarlo o no cambia los defectos casi cien veces, y a cinco, cuatrocientas.

## Treinta piezas son pocas

El índice se calcula con una muestra, y otra muestra del mismo proceso daría otro número. El intervalo aproximado de 95 % es[@nist;@bissell]:

$$ \hat{C}_{pk} \pm 1.96 \sqrt{\frac{1}{9 n} + \frac{\hat{C}_{pk}^{2}}{2 (n - 1)}} $$

Con 30 piezas y un 1.33 calculado, el valor verdadero puede estar entre 0.97 y 1.69. En un extremo hay un proceso que no cabe en su tolerancia y en el otro uno excelente.

{{muestra}}

La [[muestra]] mira la cuenta desde el otro lado: el proceso es siempre el mismo y lo que cambia es la suerte de quien lo mide. Si un contrato pide sacar 1.33 o más, un proceso que vale exactamente eso reprueba cerca de la mitad de las veces, por más piezas que se midan. Para asegurar que el verdadero llega a 1.33 hay que sacar bastante más:

| Piezas medidas | Intervalo de 95 % para un 1.33 calculado | Lo que tendría que salir para asegurar 1.33 |
| 30 | 0.97 a 1.69 | 1.72 |
| 50 | 1.05 a 1.61 | 1.61 |
| 100 | 1.13 a 1.53 | 1.52 |
| 200 | 1.19 a 1.47 | 1.46 |
| 400 | 1.23 a 1.43 | 1.42 |
^ Cálculo propio con la fórmula anterior. La última columna usa 95 % de confianza de un solo lado.

## El orden que se perdió

Para calcular un promedio y una desviación da igual en qué orden llegaron los datos. Para entender una máquina, no.

{{orden}}

En la [[orden]] las 120 medidas son las mismas en los dos casos. En el proceso estable el orden es pura casualidad. En el otro la herramienta se está gastando y cada eje tiende a salir un poco más grueso que el anterior. Los dos entregan el mismo Cpk. Pide otras 120 piezas en cada uno y compara.

Por eso primero va la carta de control, que dibuja las piezas en el orden en que salieron, y después el índice.

## Cuando la campana no es campana

Hay medidas que no pueden bajar de cero, como la redondez de un eje o los días que tarda una entrega. Su histograma suele tener una cola larga hacia la derecha, y la campana normal la ignora.

Un caso calculado: si los tiempos de entrega siguen una distribución exponencial con promedio de un día y el límite es de cuatro, la desviación también vale uno y el Cpk sale (4 − 1) / 3 = 1.00. La campana predice 1350 entregas tarde por millón. La cuenta exacta da 18 316, más de trece veces esa cifra (cálculo propio). Ver el histograma antes de dividir evita este error.

## Qué debe acompañar a un buen Cpk

- Cuántas piezas se midieron y en cuántos días.
- El intervalo de confianza junto al número.
- La carta de control del mismo periodo.
- El histograma con los límites dibujados.
- Qué desviación se usó. Esta nota usa la de todas las piezas juntas, como el manual del NIST[@nist]. Muchos programas llaman *Ppk* a esa cuenta y dejan el nombre *Cpk* para la desviación de dentro de cada subgrupo.

## Ejercicios

?? Los límites son 9.90 y 10.10 mm, el promedio es 10.02 y la desviación, 0.02. ¿Cuánto valen el Cp y el Cpk?
=> Cp = 0.20 / 0.12 = 1.67. El límite más cercano es el de arriba, a 0.08 mm, así que Cpk = 0.08 / 0.06 = 1.33.

?? Un proveedor dice que trabaja a cuatro sigmas. ¿Cuántas piezas malas por millón hay que esperar?
=> Depende de si está contando el corrimiento. Centrado y quieto, 63. Con el promedio corrido 1.5 desviaciones, 6210. Hay que preguntarle cuál de las dos cuentas hizo.

?? Con 50 piezas sale un Cpk de 1.45 y el contrato pide un proceso de 1.33. ¿Alcanza para asegurarlo?
=> No con 95 % de confianza: con 50 piezas tendría que salir 1.61. Si el 1.45 se mantiene, hacen falta unas 220 para poder afirmarlo.
`,
  en: String.raw`
A workshop makes 25 mm shafts and the drawing allows plus or minus 0.06 mm. Thirty parts are measured, two divisions are made and out comes a 1.33. Suppliers are approved and contracts signed with that number.

Calculating it takes a minute. Knowing when to believe it takes longer. This article shows what the index measures, where the famous figure of 3.4 defects per million came from, and three ways a good number can cover up a bad process.

## Two widths compared

The *Cp* compares what the customer asks for with what the machine does[@nist]:

$$ C_{p} = \frac{USL - LSL}{6 \sigma} $$

On top goes the tolerance, from one specification limit to the other: 0.12 mm in the example. Below goes the natural width of the process, six standard deviations, where 99.73% of the parts fall when the measurements follow a bell curve. With a Cp of 1 the process just fits, without a hair to spare.

The Cp does not look at where the center is. A narrow, badly aimed process gets an excellent Cp and bad parts. The *Cpk* takes the distance between the average and the nearest limit and divides it by three standard deviations:

$$ C_{pk} = \frac{\text{distance to the nearest limit}}{3 \sigma} $$

{{campana}}

With the initial values in [[campana]] both indices are 1.33. Move the average by 0.02 mm: the Cp does not notice and the Cpk drops to 0.89.

| Limits at | Cp | Bad per million, centered process | With the average shifted 1.5 standard deviations |
| 3 standard deviations | 1.00 | 2700 | 66,811 |
| 4 standard deviations | 1.33 | 63 | 6210 |
| 5 standard deviations | 1.67 | 0.57 | 233 |
| 6 standard deviations | 2.00 | 0.002 | 3.4 |
^ My own calculation with the normal curve, adding both tails.

## Where the 3.4 comes from

Six Sigma takes its name from the last row: a process with its limits six standard deviations from the center. If it stays put, only two parts in every billion fall outside. The figure repeated in courses is a different one, 3.4 per million, and it is about 1700 times larger. It comes from assuming that in the long run the average shifts 1.5 standard deviations to one side, which leaves the nearest limit at 4.5[@montgomery].

Why 1.5? In 2002 Bothe published a statistical reason. A control chart made with subgroups of a few parts is slow to detect small shifts, so it is wise to assume one may be hiding, and its size depends on how many parts each subgroup has[@bothe]. Coskun and Ialongo conclude that the 1.5 should no longer be treated as a universal constant, and that including it or not calls for evidence from each process[@coskun].

There is also a contradiction. The indices only mean something when the process is stable[@montgomery], and an average that keeps drifting is not. In practice the 1.5 works as a cushion. It is worth asking whether it is in there when someone promises a sigma level: at four, counting it or not changes the defects almost a hundredfold, and at five, four hundredfold.

## Thirty parts are few

The index is calculated from a sample, and another sample from the same process would give another number. The approximate 95% interval is[@nist;@bissell]:

$$ \hat{C}_{pk} \pm 1.96 \sqrt{\frac{1}{9 n} + \frac{\hat{C}_{pk}^{2}}{2 (n - 1)}} $$

With 30 parts and a calculated 1.33, the true value may be anywhere between 0.97 and 1.69. At one end there is a process that does not fit its tolerance, and at the other an excellent one.

{{muestra}}

Look at the calculation from the other side in [[muestra]]: the process is always the same, and what changes is the luck of whoever measures it. If a contract asks for a result of 1.33 or more, a process whose true Cpk is exactly that fails about half the time, no matter how many parts are measured. To be sure the true one reaches 1.33 the result has to be quite a bit higher:

| Parts measured | 95% interval for a calculated 1.33 | Result needed to be sure of 1.33 |
| 30 | 0.97 to 1.69 | 1.72 |
| 50 | 1.05 to 1.61 | 1.61 |
| 100 | 1.13 to 1.53 | 1.52 |
| 200 | 1.19 to 1.47 | 1.46 |
| 400 | 1.23 to 1.43 | 1.42 |
^ My own calculation with the formula above. The last column uses one-sided 95% confidence.

## The order that got lost

For calculating an average and a standard deviation, the order in which the data arrived makes no difference. For understanding a machine, it does.

{{orden}}

In [[orden]] the 120 measurements are the same in both cases. In the stable process the order is pure chance. In the other one the tool is wearing out and each shaft tends to come out a little thicker than the one before. Both give the same Cpk. Ask for another 120 parts from each and compare.

That is why the control chart, which draws the parts in the order they came out, goes first, and the index goes after.

## When the bell is not a bell

Some measurements cannot go below zero, such as the roundness of a shaft or the days a delivery takes. Their histogram usually has a long tail to the right, and the normal curve ignores it.

A worked case: if delivery times follow an exponential distribution with an average of one day and the limit is four, the standard deviation is also one and the Cpk comes out as (4 − 1) / 3 = 1.00. The bell curve predicts 1350 late deliveries per million. The exact calculation gives 18,316, more than thirteen times that figure (my own calculation). Looking at the histogram before dividing prevents this error.

## What should come with a good Cpk

- How many parts were measured, and over how many days.
- The confidence interval next to the number.
- The control chart for the same period.
- The histogram with the limits drawn on it.
- Which standard deviation was used. This note uses the one for all parts together, as the NIST handbook does[@nist]. Many programs call that the *Ppk* and keep the name *Cpk* for the one within each subgroup.

## Exercises

?? The limits are 9.90 and 10.10 mm, the average is 10.02 and the standard deviation is 0.02. What are the Cp and the Cpk?
=> Cp = 0.20 / 0.12 = 1.67. The nearest limit is the upper one, 0.08 mm away, so Cpk = 0.08 / 0.06 = 1.33.

?? A supplier says they work at four sigma. How many bad parts per million should be expected?
=> It depends on whether they are counting the shift. Centered and steady, 63. With the average shifted 1.5 standard deviations, 6210. They have to be asked which of the two calculations they did.

?? With 50 parts the Cpk comes out as 1.45 and the contract asks for a process at 1.33. Is that enough to be sure?
=> Not with 95% confidence: with 50 parts it would have to come out as 1.61. If the 1.45 holds, it takes about 220 parts to be able to claim it.
`,
};
export default nota;
