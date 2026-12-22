// El diagrama hierro-carbono (Fe-Fe3C) con las tablas de Chipman (1972): fronteras de cada
// fase, qué hay en un punto y cuánto de cada cosa. No depende de React.

export type Fase = 'alfa' | 'gamma' | 'delta' | 'liquido' | 'cementita';
export const CEM = 6.69;
/** [°C, % de carbono] en cada línea. */
const GAMMA_SOLIDO: [number, number][] = [[1148, 2.11], [1200, 1.85], [1250, 1.59], [1300, 1.3], [1350, 1.01], [1400, 0.71], [1450, 0.42], [1495, 0.17]];
const GAMMA_LIQUIDO: [number, number][] = [[1148, 4.3], [1200, 3.93], [1250, 3.5], [1300, 3.02], [1350, 2.47], [1400, 1.88], [1450, 1.21], [1495, 0.53]];
const ACM: [number, number][] = [[727, 0.77], [800, 0.94], [900, 1.22], [1000, 1.55], [1100, 1.92], [1148, 2.11]];
const ALFA_FRIA: [number, number][] = [[400, 0.0002], [450, 0.00057], [500, 0.0013], [550, 0.0028], [600, 0.0057], [650, 0.0102], [700, 0.016], [727, 0.0218]];

const en = (t: [number, number][]) => (T: number) => {
  if (T <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (T <= t[i][0]) { const [a, b] = [t[i - 1], t[i]]; return a[1] + ((b[1] - a[1]) * (T - a[0])) / (b[0] - a[0]); }
  return t[t.length - 1][1];
};
export const solidoGamma = en(GAMMA_SOLIDO);
export const liquidoGamma = en(GAMMA_LIQUIDO);
export const acm = en(ACM);
export const alfaFria = en(ALFA_FRIA);
/** Ferrita en contacto con austenita, de 727 a 912 °C. */
export const alfaAlta = (T: number) => (0.0218 * (912 - T)) / 185;
/**
 * Línea A3: austenita en contacto con ferrita. Chipman la da en una gráfica, así que se calcula
 * con su ecuación para la actividad del hierro en la austenita, amarrada a los dos extremos.
 */
export function a3(T: number) {
  const d = 912 - T;
  if (d <= 0) return 0;
  const K = T + 273.15;
  const energia = 0.8 * d + ((345.5 - 0.8 * 185) / 185 ** 2) * d * d;            // J/mol, de ferrita a austenita
  const meta = -energia / (2.302585 * 8.314 * K) + Math.log10(1 - alfaAlta(T) / 21.5);
  let [a, b] = [0, 0.06];
  for (let i = 0; i < 40; i++) { const y = (a + b) / 2; if (-(1930 / K) * y * y + Math.log10(1 - y) > meta) a = y; else b = y; }
  return (100 * a * 12.011) / (55.847 + a * 12.011);
}
/** Temperatura a la que un acero de menos de 0.77 % empieza a soltar ferrita. */
export function tA3(C: number) { let [a, b] = [727, 912]; for (let i = 0; i < 40; i++) { const T = (a + b) / 2; if (a3(T) > C) a = T; else b = T; } return a; }
const solidoDelta = (T: number) => (0.09 * (1538 - T)) / 43;
const liquidoDelta = (T: number) => (0.53 * (1538 - T)) / 43;
const deltaGamma = (T: number) => (0.09 * (T - 1394)) / 101;
const gammaDelta = (T: number) => (0.17 * (T - 1394)) / 101;
/** Aproximada: la cementita se funde alrededor de 1250 °C. */
const liquidoCem = (T: number) => 4.3 + (2.39 * (T - 1148)) / 102;

/** Fases presentes, con su parte del peso y su carbono. Sale de la regla de la palanca. */
export function fases(C: number, T: number): { fase: Fase; parte: number; c: number }[] {
  const una = (fase: Fase) => [{ fase, parte: 1, c: C }];
  const dos = (a: Fase, ca: number, b: Fase, cb: number) => { const p = (cb - C) / (cb - ca); return [{ fase: a, parte: p, c: ca }, { fase: b, parte: 1 - p, c: cb }]; };
  if (T >= 1538) return una('liquido');
  if (T >= 1495) return C < solidoDelta(T) ? una('delta') : C < liquidoDelta(T) ? dos('delta', solidoDelta(T), 'liquido', liquidoDelta(T)) : una('liquido');
  if (T >= 1394 && C < gammaDelta(T)) return C < deltaGamma(T) ? una('delta') : dos('delta', deltaGamma(T), 'gamma', gammaDelta(T));
  if (T >= 1148) {
    if (C < solidoGamma(T)) return una('gamma');
    if (C < liquidoGamma(T)) return dos('gamma', solidoGamma(T), 'liquido', liquidoGamma(T));
    return T < 1250 && C > liquidoCem(T) ? dos('liquido', liquidoCem(T), 'cementita', CEM) : una('liquido');
  }
  if (T >= 727) {
    if (T < 912 && C < a3(T)) return C < alfaAlta(T) ? una('alfa') : dos('alfa', alfaAlta(T), 'gamma', a3(T));
    return C <= acm(T) ? una('gamma') : dos('gamma', acm(T), 'cementita', CEM);
  }
  return C <= alfaFria(T) ? una('alfa') : dos('alfa', alfaFria(T), 'cementita', CEM);
}

/** Las líneas del diagrama, en [% de carbono, °C]. */
const recorre = (f: (T: number) => number, a: number, b: number, n = 24): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const T = a + ((b - a) * i) / n; return [f(T), T]; });
export const LINEAS: { id: string; p: [number, number][]; aprox?: boolean }[] = [
  { id: 'liquido', p: [[0, 1538], [0.53, 1495], ...GAMMA_LIQUIDO.map(([T, c]): [number, number] => [c, T]).reverse()] },
  { id: 'liquido-cementita', p: [[4.3, 1148], [CEM, 1250]], aprox: true },
  { id: 'solido-delta', p: [[0, 1538], [0.09, 1495], [0, 1394], [0.17, 1495]] },
  { id: 'peritectico', p: [[0.09, 1495], [0.53, 1495]] },
  { id: 'solido', p: GAMMA_SOLIDO.map(([T, c]): [number, number] => [c, T]) },
  { id: 'eutectico', p: [[2.11, 1148], [CEM, 1148]] },
  { id: 'acm', p: ACM.map(([T, c]): [number, number] => [c, T]) },
  { id: 'a3', p: recorre(a3, 727, 912) },
  { id: 'alfa', p: [[0, 912], [0.0218, 727], ...ALFA_FRIA.map(([T, c]): [number, number] => [c, T]).reverse()] },
  { id: 'eutectoide', p: [[0.0218, 727], [CEM, 727]] },
];

/** Lo que se ve al microscopio después de enfriar despacio hasta T. Cada pieza con su parte. */
export type Pieza = 'ferrita' | 'perlita' | 'cementita' | 'austenita' | 'delta' | 'liquido' | 'ledeburita';
export type Vista = { forma: 'granos' | 'mezcla' | 'borde' | 'ramas' | 'placas'; piezas: { pieza: Pieza; parte: number }[] };
export function alMicroscopio(C: number, T: number): Vista {
  const f = fases(C, T);
  const NOMBRE: Record<Fase, Pieza> = { alfa: 'ferrita', gamma: 'austenita', delta: 'delta', liquido: 'liquido', cementita: 'cementita' };
  const sola = (pieza: Pieza): Vista => ({ forma: 'granos', piezas: [{ pieza, parte: 1 }] });
  if (T < 1148 && C > 2.11) {
    const dendrita: Pieza = T < 727 ? 'perlita' : 'austenita';
    if (Math.abs(C - 4.3) < 0.02) return sola('ledeburita');
    if (C < 4.3) { const p = (4.3 - C) / (4.3 - 2.11); return { forma: 'ramas', piezas: [{ pieza: dendrita, parte: p }, { pieza: 'ledeburita', parte: 1 - p }] }; }
    const p = (C - 4.3) / (CEM - 4.3);
    return { forma: 'placas', piezas: [{ pieza: 'cementita', parte: p }, { pieza: 'ledeburita', parte: 1 - p }] };
  }
  if (T < 727 && C > 0.0218) {
    if (Math.abs(C - 0.77) < 0.006) return sola('perlita');
    if (C < 0.77) { const p = (C - 0.0218) / (0.77 - 0.0218); return { forma: 'mezcla', piezas: [{ pieza: 'ferrita', parte: 1 - p }, { pieza: 'perlita', parte: p }] }; }
    const p = (C - 0.77) / (CEM - 0.77);
    return { forma: 'borde', piezas: [{ pieza: 'cementita', parte: p }, { pieza: 'perlita', parte: 1 - p }] };
  }
  if (f.length === 1 || T < 727) return sola(NOMBRE[f[0].fase]);
  const [a, b] = f;
  if (b.fase === 'liquido') return { forma: 'ramas', piezas: [{ pieza: NOMBRE[a.fase], parte: a.parte }, { pieza: 'liquido', parte: b.parte }] };
  if (a.fase === 'liquido') return { forma: 'placas', piezas: [{ pieza: 'cementita', parte: b.parte }, { pieza: 'liquido', parte: a.parte }] };
  if (b.fase === 'cementita') return { forma: 'borde', piezas: [{ pieza: 'cementita', parte: b.parte }, { pieza: 'austenita', parte: a.parte }] };
  return { forma: 'borde', piezas: a.fase === 'delta' ? [{ pieza: 'austenita', parte: b.parte }, { pieza: 'delta', parte: a.parte }] : [{ pieza: 'ferrita', parte: a.parte }, { pieza: 'austenita', parte: b.parte }] };
}
