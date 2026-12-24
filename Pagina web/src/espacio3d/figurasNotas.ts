// Las figuras de puntos de las notas técnicas: cada nota tiene la suya. Igual que en el
// inicio, cada partícula lleva su lugar, un tipo de movimiento, tamaño, brillo, tono y un
// dato extra. Caben en un cuadro de unas 3 unidades de lado, con el centro en cero.
//
// Tipos (los mueve enjambreNotas.ts): 0 quieto, 1 gira sobre el eje vertical (extra =
// velocidad), 2 sube o baja (extra = velocidad), 3 sale del centro, 4 parpadea, 5 baja y
// vuelve, 6 viaja del teléfono a la nube y al otro teléfono, 7 cae por el tablero de
// Galton, 8 corre por uno de los tres aros (x = ángulo, y = radio, z = cuál), 9 gira con uno
// de los tres engranajes (lo mismo, y los decimales de z son la profundidad).
import { TASA } from '../notas/articulos/tasas.datos';
import { AZUL, BLANCO, FUEGO, TAU, VERDE, obra, type Hacer, type V } from './obra';

export type FiguraNota =
  | 'estrella' | 'horno' | 'balanza' | 'tubo' | 'matriz' | 'banda' | 'cristal' | 'campana' | 'telefonos'
  | 'galton' | 'silicatos' | 'aros' | 'tasas' | 'salario' | 'engranajes';

const { PI, cos, sin, sqrt, exp, hypot } = Math;

/** Una estrella masiva al final de su vida: capas de cebolla y un núcleo de hierro. */
const estrella: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const capas: [number, number][] = [[0.38, FUEGO], [0.58, BLANCO], [0.82, VERDE], [1.08, 0.45], [1.42, 0.05]];
  o.bola([0, 0, 0], 0.2, { tono: FUEGO, tam: 1.3, brillo: 1 }, 1.5, true);
  capas.forEach(([r, tono], i) => {
    // media cáscara: el cuarto de adelante queda abierto
    o.mas(r * r * 2.6 + 0.4, () => {
      for (;;) {
        const z = 2 * azar() - 1, a = azar() * TAU, s = sqrt(1 - z * z);
        const p: V = [r * s * cos(a), r * z, r * s * sin(a)];
        if (!(p[2] > 0 && p[0] > -0.02)) return p;
      }
    }, { tono, tam: 0.7, brillo: i === 4 ? 0.85 : 0.62 });
    // y en el corte se ve cada capa
    const dentro = i ? capas[i - 1][0] : 0.22;
    o.mas((r * r - dentro * dentro) * 1.5, () => {
      const q = sqrt(dentro * dentro + azar() * (r * r - dentro * dentro));
      const a = -PI / 2 + azar() * PI;
      return azar() < 0.5 ? [0, q * sin(a), q * cos(a)] : [q * cos(a), q * sin(a), 0];
    }, { tono, tam: 0.8, brillo: 0.85 });
    o.mas(r * 0.55, () => { const a = -PI / 2 + azar() * PI; return azar() < 0.5 ? [0, r * sin(a), r * cos(a)] : [r * cos(a), r * sin(a), 0]; }, { tono, tam: 0.8, brillo: 1 });
  });
  o.mas(1.7, () => { const z = 2 * azar() - 1, a = azar() * TAU, s = sqrt(1 - z * z); return [2.1 * s * cos(a), 2.1 * z, 2.1 * s * sin(a)]; }, { tipo: 3, tono: FUEGO, tam: 0.8 });
  return o.cerrar((p) => hypot(p[0], p[1], p[2]));
};

/** El perfil del horno: radio según la altura. */
const PERFIL: [number, number][] = [[1.32, 0.42], [1.1, 0.42], [-0.2, 0.74], [-0.42, 0.74], [-0.82, 0.58], [-1.35, 0.58]];
const radio = (y: number) => {
  for (let i = 1; i < PERFIL.length; i++) {
    const [[y0, r0], [y1, r1]] = [PERFIL[i - 1], PERFIL[i]];
    if (y >= y1) return r0 + ((r1 - r0) * (y0 - y)) / (y0 - y1);
  }
  return PERFIL[PERFIL.length - 1][1];
};
const horno: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const atras = () => 0.42 * PI + azar() * 1.66 * PI + 0.0;            // el frente queda abierto
  const enPared = (y: number, a: number): V => [radio(y) * sin(a - 0.25 * PI), y, radio(y) * cos(a - 0.25 * PI)];
  o.mas(5.4, () => enPared(-1.35 + azar() * 2.67, atras()), { tono: AZUL, tam: 0.62, brillo: 0.5 });
  PERFIL.forEach(([y]) => o.mas(0.75, () => enPared(y, atras()), { tono: 0.3, brillo: 1 }));
  [0.42 * PI, 2.08 * PI].forEach((a) => o.mas(1.5, () => enPared(-1.35 + azar() * 2.67, a), { tono: 0.3, brillo: 1 }));
  // las capas de la carga: mineral y coque
  for (let i = 0; i < 9; i++) {
    const y = 1.0 - i * 0.165;
    const coque = i % 2 === 0;
    o.mas(1.05, () => { const r = sqrt(azar()) * (radio(y) - 0.05), a = azar() * TAU; return [r * cos(a), y + (azar() - 0.5) * 0.07 - 0.14 * (1 - (r / radio(y)) ** 2), r * sin(a)]; },
      { tono: coque ? BLANCO : FUEGO, brillo: coque ? 0.42 : 0.75 - i * 0.02, tam: 0.85 });
  }
  // el gas sube, las gotas bajan y abajo espera el arrabio
  o.mas(2.2, () => { const r = sqrt(azar()) * 0.36, a = azar() * TAU; return [r * cos(a), azar() * 3 - 1.5, r * sin(a)]; }, { tipo: 2, tono: VERDE, tam: 0.6, brillo: 0.7, extra: () => 0.5 + azar() * 0.4 });
  o.mas(3.2, () => { const r = sqrt(azar()) * 0.54, a = azar() * TAU; return [r * cos(a), -1.33 + azar() * 0.26, r * sin(a)]; }, { tono: FUEGO, tam: 1.1, brillo: 1 });
  o.aro([0, -0.66, 0], 0.98, 'y', { tono: 0.35, brillo: 0.9 }, 2.2);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    o.linea([0.98 * cos(a), -0.68, 0.98 * sin(a)], [0.62 * cos(a), -0.9, 0.62 * sin(a)], { tono: 0.35, brillo: 0.9 });
    o.bola([0.54 * cos(a), -0.92, 0.54 * sin(a)], 0.05, { tono: FUEGO, brillo: 1, tipo: 4 }, 0.18, true);
  }
  // el puente de los skips
  [-0.09, 0.09].forEach((z) => o.linea([-1.75, -1.35, z], [-0.32, 1.52, z], { tono: AZUL, brillo: 0.75 }, 0.62));
  for (let i = 0; i < 10; i++) { const u = i / 10; o.linea([-1.75 + 1.43 * u, -1.35 + 2.87 * u, -0.09], [-1.75 + 1.43 * u, -1.35 + 2.87 * u, 0.09], { tono: AZUL, brillo: 0.6 }, 0.8); }
  o.caja([-1.12, 0.08, 0], 0.24, 0.2, 0.2, { tono: FUEGO, brillo: 1 }, 0.8);
  return o.cerrar((p) => p[1]);
};

/** La balanza: de un lado lo que se carga, del otro lo que sale. */
const balanza: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const [cae, alza] = [-0.12, 0.12];
  o.linea([0, -1.25, 0], [0, 1.12, 0], { tono: AZUL, brillo: 1 }, 1.9);
  [0.62, 0.5, 0.36].forEach((r, i) => o.aro([0, -1.32 + i * 0.05, 0], r, 'y', { tono: AZUL, brillo: 0.9 }));
  o.linea([-1.25, 1.0 + cae, 0], [1.25, 1.0 + alza, 0], { tono: 0.25, brillo: 1 }, 1.7);
  o.bola([0, 1.14, 0], 0.09, { tono: FUEGO, brillo: 1 }, 0.35);
  ([[-1.25, 1 + cae], [1.25, 1 + alza]] as const).forEach(([x, y]) => {
    const plato = y - 1.35;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; o.linea([x, y, 0], [x + 0.52 * cos(a), plato, 0.52 * sin(a)], { tono: 0.3, brillo: 0.7 }, 0.45); }
    o.aro([x, plato, 0], 0.54, 'y', { tono: 0.3, brillo: 1 }, 1.5);
    o.mas(1.2, () => { const r = sqrt(azar()) * 0.54, a = azar() * TAU; return [x + r * cos(a), plato - 0.12 * (1 - (r / 0.54) ** 2), r * sin(a)]; }, { tono: AZUL, brillo: 0.6, tam: 0.6 });
  });
  // izquierda: trozos de mineral, coque y caliza
  const suelo = 1 + cae - 1.35;
  for (let i = 0; i < 26; i++) {
    const nivel = i < 13 ? 0 : i < 21 ? 1 : 2;
    const r = (0.4 - nivel * 0.13) * sqrt(azar()), a = azar() * TAU;
    const tono = [FUEGO, BLANCO, FUEGO, AZUL][i % 4];
    o.bola([-1.25 + r * cos(a), suelo + 0.06 + nivel * 0.14, r * sin(a)], 0.075 + azar() * 0.03, { tono, brillo: tono === BLANCO ? 0.6 : 0.95, tam: 0.75 }, 0.24);
  }
  // derecha: lingotes de arrabio y escoria
  const base = 1 + alza - 1.35;
  [[-0.17, 0.07, 0.08], [0.17, 0.07, 0.08], [0, 0.21, 0.08]].forEach(([dx, y, z]) => {
    o.caja([1.25 + dx, base + y, z], 0.3, 0.13, 0.5, { tono: FUEGO, brillo: 1 }, 0.62);
    o.mas(0.3, () => [1.25 + dx + (azar() - 0.5) * 0.3, base + y + 0.065, z + (azar() - 0.5) * 0.5], { tono: FUEGO, brillo: 0.7 });
  });
  o.mas(0.9, () => { const r = sqrt(azar()) * 0.2, a = azar() * TAU; return [1.25 + r * cos(a), base + 0.02 + (0.2 - r) * 0.8, -0.34 + r * sin(a) * 0.6]; }, { tono: VERDE, brillo: 0.9 });
  return o.cerrar();
};

/** Un tubo visto de frente, con la pared comida por dentro y la sonda encima. */
const tubo: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const comido = (a: number) => 0.13 * exp(-(((a - 0.5 * PI) / 0.34) ** 2)) + 0.17 * exp(-(((a - 1.28 * PI) / 0.3) ** 2)) + 0.09 * exp(-(((a - 1.8 * PI) / 0.22) ** 2)) + 0.012 * sin(a * 13);
  const punto = (a: number, r: number, z: number): V => [r * cos(a), r * sin(a) - 0.12, z];
  const tono = (a: number) => (comido(a) > 0.045 ? FUEGO : VERDE);
  [-0.55, 0.55].forEach((z) => o.mas(2.4, () => punto(azar() * TAU, 1.2, z), { tono: AZUL, brillo: 1 }));
  o.mas(3.6, () => punto(azar() * TAU, 1.2, azar() * 1.1 - 0.55), { tono: AZUL, tam: 0.6, brillo: 0.4 });
  for (let k = 0; k < 48; k++) {
    const a0 = (k / 48) * TAU;
    const a = () => a0 + azar() * (TAU / 48);
    const t = tono(a0 + TAU / 96);
    o.mas(0.11, () => { const b = a(); return punto(b, 0.9 + comido(b), azar() * 1.1 - 0.55); }, { tono: t, tam: t === FUEGO ? 0.95 : 0.65, brillo: t === FUEGO ? 0.95 : 0.55 });
    o.mas(0.06, () => { const b = a(); return punto(b, 0.9 + comido(b), 0.55); }, { tono: t, brillo: 1 });
    // la cara cortada: ahí se ve cuánta pared queda
    o.mas(0.14, () => { const b = a(), r0 = 0.9 + comido(b); return punto(b, r0 + azar() * (1.2 - r0), 0.55); }, { tono: 0.3, tam: 0.75, brillo: 0.75 });
  }
  // la sonda, su cable y el pulso que baja y vuelve
  o.caja([0, 1.24, 0.3], 0.24, 0.28, 0.24, { tono: FUEGO, brillo: 1 }, 1.1);
  o.mas(0.9, () => [(azar() - 0.5) * 0.24, 1.1 + azar() * 0.28, 0.42], { tono: FUEGO, brillo: 0.8 });
  o.mas(0.6, () => { const u = azar(); return [0.12 * sin(u * 6) + u * 0.5, 1.38 + u * 0.28 - u * u * 0.1, 0.3 - u * 0.3]; }, { tono: BLANCO, brillo: 0.6 });
  o.mas(0.85, () => [(azar() - 0.5) * 0.2, 1.07, 0.5 + azar() * 0.05], { tipo: 5, tono: BLANCO, tam: 1.1, brillo: 1, extra: () => ((azar() * 3) | 0) / 3 + azar() * 0.05 });
  // los otros puntos de medición
  for (let k = 1; k < 8; k++) { const a = PI / 2 + (k / 8) * TAU; o.bola(punto(a, 1.31, 0.3), 0.045, { tono: BLANCO, brillo: 0.9, tipo: 4 }, 0.1); }
  return o.cerrar();
};

/** La matriz de riesgo, cinco por cinco: la altura es probabilidad por consecuencia. */
const matriz: Hacer = (n, azar) => {
  const o = obra(n, azar);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const riesgo = ((i + 1) * (j + 1)) / 25;
    const h = 0.06 + riesgo * 1.7;
    const tono = riesgo < 0.2 ? AZUL : riesgo < 0.48 ? VERDE : FUEGO;
    const [x, z] = [(i - 2) * 0.52, (2 - j) * 0.52];
    o.caja([x, -0.95 + h / 2, z], 0.4, h, 0.4, { tono, brillo: 0.95, tam: 0.7 }, 0.3);
    o.mas(0.32, () => [x + (azar() - 0.5) * 0.4, -0.95 + h, z + (azar() - 0.5) * 0.4], { tono, brillo: 0.95 });
    o.mas(0.3 * h, () => { const u = (azar() - 0.5) * 0.4; return azar() < 0.5 ? [x + u, -0.95 + azar() * h, z + 0.2] : [x + 0.2, -0.95 + azar() * h, z + u]; }, { tono, brillo: 0.35, tam: 0.6 });
  }
  o.mas(0.5, () => { const a = azar() * TAU; return [1.95 * cos(a), -0.97, 1.95 * sin(a)]; }, { tipo: 1, tono: 0.3, brillo: 0.6, extra: () => 0.14 });
  return o.cerrar((p) => p[0] + p[2] * 0.3);
};

/** Una predicción con su banda: casi todos los datos caen dentro y unos pocos se salen. */
const banda: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const f = (x: number) => 0.42 * sin(x * 1.9) + 0.16 * x;
  const g = () => { let s = 0; for (let i = 0; i < 6; i++) s += azar(); return (s - 3) / 0.707; };
  const x = () => (azar() * 2 - 1) * 1.72;
  o.mas(2.6, () => { const u = x(); return [u, f(u), (azar() - 0.5) * 0.9]; }, { tono: BLANCO, brillo: 0.55, tam: 0.6 });
  o.mas(1.1, () => { const u = x(); return [u, f(u), 0.45]; }, { tono: BLANCO, brillo: 1 });
  [-0.46, 0.46].forEach((d) => {
    o.mas(1.6, () => { const u = x(); return [u, f(u) + d, 0.45]; }, { tono: AZUL, brillo: 1 });
    o.mas(1.1, () => { const u = x(); return [u, f(u) + d, -0.45]; }, { tono: AZUL, brillo: 0.6 });
    for (let k = 0; k <= 16; k++) { const u = -1.72 + (k / 16) * 3.44; o.linea([u, f(u) + d, -0.45], [u, f(u) + d, 0.45], { tono: AZUL, brillo: 0.5, tam: 0.6 }, 0.34); }
  });
  for (let k = 0; k < 90; k++) {
    const u = x(), d = g() * 0.27, fuera = Math.abs(d) > 0.46;
    o.bola([u, f(u) + d, (azar() - 0.5) * 0.8], fuera ? 0.05 : 0.032, { tono: fuera ? FUEGO : VERDE, brillo: 1, tipo: fuera ? 4 : 0, tam: fuera ? 1.1 : 0.8 }, fuera ? 0.16 : 0.075, true);
  }
  return o.cerrar();
};

/** Hierro a más de 912 °C: átomos en las esquinas y las caras del cubo, y el carbono en los huecos. */
const cristal: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const L = 0.56;
  const sitio = (i: number, j: number, k: number): V => [(i - 2) * L, (j - 2) * L, (k - 2) * L];
  const carbonos = new Set(['1,2,2', '2,3,2', '3,2,2', '2,2,1', '1,0,2', '3,4,4', '4,1,2', '0,2,3']);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 5; k++) {
    const p = sitio(i, j, k);
    if ((i + j + k) % 2 === 0) o.bola(p, 0.115, { tono: i % 2 || j % 2 || k % 2 ? 0.42 : AZUL, brillo: 0.9, tam: 0.7 }, 0.2);
    else if (carbonos.has(`${i},${j},${k}`)) o.bola(p, 0.07, { tono: FUEGO, brillo: 1, tam: 1.1 }, 0.24, true);
  }
  for (let i = 0; i < 5; i += 2) for (let j = 0; j < 5; j += 2) {
    o.linea(sitio(i, j, 0), sitio(i, j, 4), { tono: AZUL, brillo: 0.5, tam: 0.5 }, 0.2);
    o.linea(sitio(i, 0, j), sitio(i, 4, j), { tono: AZUL, brillo: 0.5, tam: 0.5 }, 0.2);
    o.linea(sitio(0, i, j), sitio(4, i, j), { tono: AZUL, brillo: 0.5, tam: 0.5 }, 0.2);
  }
  return o.cerrar((p) => p[1]);
};

/** La campana de Gauss, con los dos límites que pide el cliente. */
const campana: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const alto = (r: number) => 1.85 * exp(-(r * r) / (2 * 0.46 * 0.46)) - 0.95;
  const luz = (x: number) => (Math.abs(x) > 1.02 ? FUEGO : x < 0 ? 0.3 : VERDE);
  for (let i = 0; i < 22; i++) {
    const r = 0.03 + (i / 21) * 1.5;
    for (let k = 0; k < 12; k++) {
      const a0 = (k / 12) * TAU, medio = a0 + TAU / 24;
      o.mas((r * 4.2 + 0.25) / 12, () => { const a = a0 + azar() * (TAU / 12); return [r * cos(a), alto(r), r * sin(a)]; }, { tono: luz(r * cos(medio)), brillo: 0.9, tam: 0.7 });
    }
  }
  o.mas(1.6, () => { const r = sqrt(azar()) * 1.5, a = azar() * TAU; return [r * cos(a), alto(r), r * sin(a)]; }, { tono: AZUL, brillo: 0.5, tam: 0.6 });
  [-1.02, 1.02].forEach((x) => {
    for (let k = 0; k < 7; k++) { o.linea([x, -0.95, -0.75 + k * 0.25], [x, 0.75, -0.75 + k * 0.25], { tono: FUEGO, brillo: 0.6, tam: 0.6 }, 0.22); }
    [-0.95, 0.75].forEach((y) => o.linea([x, y, -0.75], [x, y, 0.75], { tono: FUEGO, brillo: 1 }, 0.6));
    [-0.75, 0.75].forEach((z) => o.linea([x, -0.95, z], [x, 0.75, z], { tono: FUEGO, brillo: 1 }, 0.6));
  });
  return o.cerrar();
};

/** Dos teléfonos y un servidor: lo que se captura espera y viaja cuando hay señal. */
const telefonos: Hacer = (n, azar) => {
  const o = obra(n, azar);
  [-1.15, 1.15].forEach((x, i) => {
    o.caja([x, -0.4, 0], 0.72, 1.4, 0.09, { tono: AZUL, brillo: 1 }, 0.9);
    o.caja([x, -0.36, 0.05], 0.6, 1.12, 0.01, { tono: 0.35, brillo: 0.7, tam: 0.6 }, 0.35);
    [0.02, -0.16, -0.34, -0.52].forEach((y, k) => {
      const largo = [0.42, 0.3, 0.46, 0.24][k];
      o.linea([x - 0.23, y, 0.07], [x - 0.23 + largo, y, 0.07], { tono: k === 1 ? FUEGO : VERDE, brillo: 0.95, tipo: 4, extra: () => k * 0.22 }, 1.1);
    });
    o.mas(0.5, () => [x + (azar() - 0.5) * 0.4, -0.83 + azar() * 0.16, 0.07], { tono: i ? VERDE : FUEGO, brillo: 0.9 });
    o.aro([x, -1.02, 0.05], 0.05, 'z', { tono: BLANCO }, 0.16);
    // las ondas de la señal
    [0.16, 0.27, 0.38].forEach((r) => o.mas(r * 1.5, () => { const a = PI / 4 + azar() * (PI / 2); return [x + r * cos(a), 0.36 + r * sin(a), 0]; }, { tono: i ? VERDE : FUEGO, tipo: 4, extra: () => r * 2, brillo: 1 }));
  });
  [0.82, 1.02, 1.22].forEach((y) => {
    [-0.075, 0.075].forEach((d) => o.aro([0, y + d, 0], 0.36, 'y', { tono: 0.3, brillo: 1 }, 1.0));
    o.mas(0.75, () => { const a = azar() * TAU; return [0.36 * cos(a), y + (azar() - 0.5) * 0.15, 0.36 * sin(a)]; }, { tono: AZUL, brillo: 0.6, tam: 0.6 });
    o.bola([0.16, y, 0.33], 0.025, { tono: VERDE, tipo: 4, brillo: 1 }, 0.07);
  });
  o.mas(3.4, () => [azar() * 2 - 1, azar() * 2 - 1, azar() * 2 - 1], { tipo: 6, tono: VERDE, tam: 0.95, brillo: 1 });
  return o.cerrar();
};

/** El tablero de Galton: cada bola escoge izquierda o derecha y abajo aparece la campana. */
const galton: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const FILAS = 8;
  for (let i = 0; i < FILAS; i++) for (let k = 0; k <= i; k++) o.bola([(k - i / 2) * 0.32, 1.12 - i * 0.17, 0], 0.03, { tono: AZUL, brillo: 1, tam: 0.8 }, 0.07);
  const combina = [1, 8, 28, 56, 70, 56, 28, 8, 1];
  combina.forEach((c, k) => {
    const x = (k - 4) * 0.32, h = (c / 70) * 0.98;
    o.mas(0.15 + h * 2.1, () => [x + (azar() - 0.5) * 0.24, -1.3 + azar() * h, (azar() - 0.5) * 0.24], { tono: k === 4 ? FUEGO : VERDE, brillo: 0.85 });
    o.mas(c / 30, () => [x + (azar() - 0.5) * 0.05, -1.3 + h, (azar() - 0.5) * 0.12], { tipo: 7, tono: BLANCO, tam: 1.1, brillo: 1 });
  });
  for (let k = 0; k <= 9; k++) o.linea([(k - 4.5) * 0.32, -1.32, 0.14], [(k - 4.5) * 0.32, -0.28, 0.14], { tono: AZUL, brillo: 0.6, tam: 0.6 }, 0.35);
  o.linea([-1.5, -1.32, 0.14], [1.5, -1.32, 0.14], { tono: AZUL, brillo: 0.9 }, 0.6);
  return o.cerrar();
};

/** La red de la escoria: tetraedros de sílice en cadena y, sueltos, el calcio y el magnesio que la cortan. */
const silicatos: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const ESQUINAS: V[] = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];
  const L = 0.24;
  for (let i = 0; i < 7; i++) {
    const giro = i * 1.9;
    const c: V = [-1.35 + i * 0.45, 0.34 * sin(i * 1.15), 0.3 * cos(i * 1.15)];
    const esq = ESQUINAS.map(([x, y, z]): V => [c[0] + L * x, c[1] + L * (y * cos(giro) - z * sin(giro)), c[2] + L * (y * sin(giro) + z * cos(giro))]);
    o.bola(c, 0.06, { tono: BLANCO, brillo: 1 }, 0.16, true);
    esq.forEach((p, k) => {
      o.bola(p, 0.075, { tono: AZUL, brillo: 0.95 }, 0.3);
      esq.slice(k + 1).forEach((q) => o.linea(p, q, { tono: 0.35, brillo: 0.7, tam: 0.6 }, 0.42));
    });
  }
  for (let i = 0; i < 16; i++) {
    const a = azar() * TAU, r = 0.75 + azar() * 0.5, calcio = i % 3 > 0;
    o.bola([(azar() * 2 - 1) * 1.6, r * sin(a), r * cos(a) * 0.8], calcio ? 0.085 : 0.06, { tono: calcio ? FUEGO : VERDE, brillo: 0.95, tipo: 1, extra: () => 0.06 }, calcio ? 0.26 : 0.18);
  }
  return o.cerrar();
};

/** Tres sistemas de gestión que giran sobre el mismo centro. */
const aros: Hacer = (n, azar) => {
  const o = obra(n, azar);
  [AZUL, VERDE, FUEGO].forEach((tono, i) => {
    o.mas(3, () => [azar() * TAU, 1.3 + (azar() - 0.5) * 0.09, i], { tipo: 8, tono, brillo: 0.85 });
    o.mas(1, () => [azar() * TAU, 1.3 + (azar() < 0.5 ? -0.06 : 0.06), i], { tipo: 8, tono, brillo: 1, tam: 1.1 });
  });
  o.bola([0, 0, 0], 0.34, { tono: BLANCO, brillo: 0.6, tam: 0.7 }, 1.3);
  o.bola([0, 0, 0], 0.16, { tono: FUEGO, brillo: 1 }, 0.5, true);
  return o.cerrar();
};

/** La tasa de cinco bancos centrales, mes por mes desde 2005: Brasil atrás y Perú adelante. */
const tasas: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const alto = (tasa: number) => -1.12 + tasa * 0.112;
  (['BR', 'CO', 'MX', 'CL', 'PE'] as const).forEach((pais, fila) => {
    const serie = TASA[pais], z = -0.92 + fila * 0.46;
    const x = (k: number) => -1.62 + (k / (serie.length - 1)) * 3.24;
    for (let k = 0; k < serie.length - 1; k += 3) {
      const j = Math.min(k + 3, serie.length - 1), [a, b] = [alto(serie[k]), alto(serie[j])];
      const tono = serie[k] >= 9 ? FUEGO : serie[k] >= 5 ? VERDE : AZUL;
      o.linea([x(k), a, z], [x(j), b, z], { tono, brillo: 1, tam: 0.95 }, 1.5);
      o.mas((j - k) * 0.0125 * ((a + b) / 2 + 1.12) * 2.6, () => { const u = azar(); return [x(k + (j - k) * u), -1.12 + azar() * (a + (b - a) * u + 1.12), z]; }, { tono, brillo: 0.75, tam: 0.62 });
    }
    o.linea([-1.62, -1.12, z], [1.62, -1.12, z], { tono: AZUL, brillo: 0.7, tam: 0.7 }, 0.4);
    o.bola([1.62, alto(serie[serie.length - 1]), z], 0.05, { tono: BLANCO, brillo: 1, tipo: 4, extra: () => fila * 0.2 }, 0.14, true);
  });
  return o.cerrar();
};

/** Siete personas sobre lo que ganan; la rejilla es el salario mínimo, y no todas la alcanzan. */
const salario: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const PISO = -1.2, MINIMO = -0.52;
  [0.16, 0.32, 0.48, 0.68, 0.84, 1.16, 1.72].forEach((gana, i) => {
    const x = -1.5 + i * 0.5, tono = PISO + gana < MINIMO ? FUEGO : i === 3 ? BLANCO : VERDE;
    for (let y = 0.04; y <= gana + 0.001; y += 0.08) {
      o.aro([x, PISO + y, 0], 0.18, 'y', { tono, brillo: 0.95, tam: 0.7 }, 0.42);
      o.mas(0.16, () => { const a = azar() * TAU; return [x + 0.18 * cos(a), PISO + y - azar() * 0.05, 0.18 * sin(a)]; }, { tono, brillo: 0.4, tam: 0.6 });
    }
    const pies = PISO + gana;
    o.mas(1.05, () => { const u = azar(), r = 0.13 * (1 - u) ** 0.7 + 0.035, a = azar() * TAU; return [x + r * cos(a), pies + 0.02 + u * 0.32, r * sin(a)]; }, { tono: AZUL, brillo: 0.85, tam: 0.7 });
    o.bola([x, pies + 0.43, 0], 0.085, { tono: AZUL, brillo: 1, tam: 0.75 }, 0.55);
  });
  for (let k = 0; k <= 16; k++) o.linea([-1.75 + k * 0.21875, MINIMO, -0.55], [-1.75 + k * 0.21875, MINIMO, 0.55], { tono: BLANCO, brillo: 0.5, tam: 0.6 }, 0.4);
  for (let k = 0; k <= 5; k++) o.linea([-1.75, MINIMO, -0.55 + k * 0.22], [1.75, MINIMO, -0.55 + k * 0.22], { tono: BLANCO, brillo: k % 5 ? 0.5 : 1, tam: k % 5 ? 0.6 : 0.8 }, k % 5 ? 0.4 : 0.7);
  o.linea([-1.75, PISO, 0.3], [1.75, PISO, 0.3], { tono: AZUL, brillo: 0.6, tam: 0.6 }, 0.4);
  return o.cerrar();
};

/** Tres engranajes que encajan: el mismo giro, repartido mejor, rinde más. */
const engranajes: Hacer = (n, azar) => {
  const o = obra(n, azar);
  const M = 0.1;                                   // cuánto mide cada diente: el radio es M por la mitad de los dientes
  const dientes = [16, 12, 8], haciaB = 0.35, haciaC = -PI / 3;
  // el giro inicial con el que el diente de uno cae en el hueco del otro
  const vuelta = (v: number) => v - Math.floor(v);
  const giroB = haciaB + PI - TAU / 24;
  const giroC = haciaC + PI - (0.5 - vuelta((haciaC - giroB) / (TAU / 12))) * (TAU / 8);
  [haciaB, giroB, giroC].forEach((giro, i) => {
    const N = dientes[i], medio = (M * N) / 2, tono = [AZUL, VERDE, FUEGO][i];
    // el borde: sube al diente y baja al hueco
    const borde = (a: number) => medio + M * 0.95 * Math.max(-1, Math.min(1, 2.4 * cos(N * a)));
    const poner = (a: number, r: number, hondo: number): V => [a + giro, r, i + hondo * 0.2];
    [-1, 1].forEach((cara) => {
      o.mas(medio * 5.2, () => { const a = azar() * TAU; return poner(a, borde(a), cara); }, { tipo: 9, tono, brillo: 1, tam: 0.85 });
      o.mas(medio * medio * 5, () => { const a = azar() * TAU, r0 = medio * 0.42; return poner(a, sqrt(r0 * r0 + azar() * ((medio - M) ** 2 - r0 * r0)), cara); }, { tipo: 9, tono, brillo: 0.4, tam: 0.6 });
      o.mas(medio * 1.5, () => poner(azar() * TAU, medio * 0.36, cara), { tipo: 9, tono: BLANCO, brillo: 0.85, tam: 0.75 });
    });
    o.mas(medio * 3.6, () => { const a = azar() * TAU; return poner(a, borde(a), azar() * 2 - 1); }, { tipo: 9, tono, brillo: 0.6, tam: 0.65 });
    // los brazos, para que se note que gira
    for (let k = 0; k < 4; k++) o.mas(medio * 0.8, () => poner((k / 4) * TAU + (azar() - 0.5) * 0.12, medio * (0.36 + azar() * 0.5), azar() < 0.5 ? -1 : 1), { tipo: 9, tono: BLANCO, brillo: 0.8, tam: 0.75 });
  });
  return o.cerrar();
};

export const FIGURAS: Record<FiguraNota, Hacer> = {
  estrella, horno, balanza, tubo, matriz, banda, cristal, campana, telefonos, galton, silicatos, aros, tasas, salario, engranajes,
};

/** De dónde salen al abrir la página: polvo repartido en una esfera grande. */
export const polvo: Hacer = (n, azar) => {
  const o = obra(n, azar);
  o.bola([0, 0, 0], 3, { tam: 0.7, brillo: 0.2, tipo: 1, extra: () => 0.1 }, 1, true);
  return o.cerrar();
};
