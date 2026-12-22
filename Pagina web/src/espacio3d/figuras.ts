// Las cuatro figuras del enjambre del inicio: el anillo del retrato, la tubería con
// su sonda, la alcaldía con las casas que le pagan y el globo con los tres países.
// Cada figura reparte las mismas partículas de otra manera. Aquí solo se decide dónde
// va cada una; el sombreador de enjambre.ts las mueve.
//
// Cada partícula lleva dos grupos de cuatro números por figura:
//   a = posición (o los datos con los que se calcula) y, al final, el tipo
//   b = tamaño, brillo, tono y un dato extra
// El tono va de 0 (azul) a 0.8 (verde); de 0.9 en adelante es naranja.
import { Vector3 } from 'three';

export type Nube = { a: Float32Array; b: Float32Array };
export type Azar = () => number;
export type Punto = [x: number, y: number, z: number, tipo: number, tam: number, brillo: number, tono: number, extra: number];

export const sembrado = (semilla: number): Azar => {
  let s = semilla;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};

/** Ordena los puntos con `clave` para que, al cambiar de figura, los vecinos viajen juntos. */
export function nube(puntos: Punto[], clave: (p: Punto) => number): Nube {
  const orden = puntos.map((p) => ({ p, k: clave(p) })).sort((x, y) => x.k - y.k);
  const a = new Float32Array(puntos.length * 4);
  const b = new Float32Array(puntos.length * 4);
  orden.forEach(({ p }, i) => {
    a.set(p.slice(0, 4), i * 4);
    b.set(p.slice(4), i * 4);
  });
  return { a, b };
}

// --- 0. El anillo --------------------------------------------------------------
// Tres bandas con huecos entre ellas, como las de Saturno, y un polvo que se abre
// hacia afuera. Unidades: el radio de la foto vale 1. a = radio, ángulo, altura, tono.
const BANDAS = [
  { desde: 1.3, hasta: 1.54, peso: 0.2, brillo: 0.6 },
  { desde: 1.62, hasta: 2.04, peso: 0.5, brillo: 1 },
  { desde: 2.12, hasta: 2.42, peso: 0.3, brillo: 0.78 },
];
export function anillo(n: number, azar: Azar): Nube {
  const puntos: Punto[] = [];
  for (let i = 0; i < n; i++) {
    const ang = azar() * Math.PI * 2;
    const chispa = azar() > 0.975;
    if (azar() < 0.34) {
      const r = 2.5 + 4.2 * Math.pow(azar(), 1.7);
      const lejos = (r - 2.5) / 4.2;
      puntos.push([r, ang, (azar() - 0.5) * (0.1 + lejos * 0.7), azar() * 0.8, (chispa ? 1.7 : 0.55) + azar() * 0.6, (1 - lejos * 0.75) * (0.35 + azar() * 0.4), 0, 0]);
      continue;
    }
    let u = azar();
    const banda = BANDAS.find((b) => (u -= b.peso) < 0) ?? BANDAS[1];
    const r = banda.desde + (banda.hasta - banda.desde) * Math.pow(azar(), 0.9);
    puntos.push([r, ang, (azar() - 0.5) * 0.06, chispa ? 0.88 : azar() * 0.8, chispa ? 1.7 + azar() : 0.5 + azar() * 0.75, chispa ? 1 : banda.brillo * (0.55 + azar() * 0.45), 0, 0]);
  }
  // el ángulo decide el puesto: el anillo se desenrolla y queda la tubería
  return nube(puntos, (p) => p[1]);
}

// --- 1. La tubería ---------------------------------------------------------------
// Un tubo abierto por el frente, con picaduras por dentro. La sonda la recorre por
// arriba y la onda baja por la pared cortada, rebota y vuelve.
export const TUBO = { largo: 3.1, fuera: 1.2, dentro: 0.94, corte: [0.12, 2.12] as const };
type Picadura = { x: number; ang: number; radio: number; hondo: number };
const PICADURAS: Picadura[] = [
  // sobre la pared cortada, donde pasa la sonda
  { x: -2.25, ang: 0.1, radio: 0.3, hondo: 0.1 },
  { x: -0.95, ang: 0.02, radio: 0.2, hondo: 0.055 },
  { x: 0.3, ang: 0.12, radio: 0.46, hondo: 0.165 },
  { x: 1.55, ang: 0.02, radio: 0.24, hondo: 0.08 },
  { x: 2.4, ang: 0.1, radio: 0.28, hondo: 0.12 },
  // y por el fondo
  { x: -1.7, ang: -1.5, radio: 0.42, hondo: 0.12 }, { x: -0.4, ang: -1.95, radio: 0.34, hondo: 0.1 },
  { x: 0.95, ang: -1.35, radio: 0.5, hondo: 0.15 }, { x: 2.05, ang: -2.1, radio: 0.36, hondo: 0.11 },
  { x: -2.5, ang: -2.5, radio: 0.3, hondo: 0.09 }, { x: 0.2, ang: -2.9, radio: 0.4, hondo: 0.12 },
];
/** Cuánto metal se perdió en ese punto de la cara interna. */
export const picado = (x: number, ang: number) => PICADURAS.reduce((suma, p) => {
  const d = Math.atan2(Math.sin(ang - p.ang), Math.cos(ang - p.ang)) * TUBO.dentro;
  return suma + p.hondo * Math.exp(-((x - p.x) ** 2 + d * d) / (p.radio * p.radio));
}, 0);

export function tuberia(n: number, azar: Azar): Nube {
  const { largo, fuera, dentro, corte } = TUBO;
  const abierto = corte[1] - corte[0];
  // un ángulo cualquiera fuera de la abertura
  const pared = () => corte[1] + azar() * (Math.PI * 2 - abierto);
  const naranja = (hondo: number, base: number) => (hondo > 0.03 ? 0.95 : base);
  const puntos: Punto[] = [];
  const poner = (x: number, r: number, ang: number, tipo: number, tam: number, brillo: number, tono: number) =>
    puntos.push([x, r * Math.cos(ang), r * Math.sin(ang), tipo, tam, brillo, tono, azar()]);
  while (puntos.length < n) {
    const u = azar();
    const x = (azar() * 2 - 1) * largo;
    if (u < 0.3) {
      poner(x, fuera, pared(), 0, 0.55 + azar() * 0.6, 0.5 + azar() * 0.4, azar() * 0.35);
    } else if (u < 0.55) {
      const ang = pared();
      const h = picado(x, ang);
      // donde hay picadura se juntan más partículas, para que se note
      if (h < 0.02 && azar() < 0.35) continue;
      poner(x, dentro + h, ang, 1, 0.55 + azar() * 0.6 + (h > 0.03 ? 0.35 : 0), h > 0.03 ? 1 : 0.42 + azar() * 0.35, naranja(h, 0.45 + azar() * 0.35));
    } else if (u < 0.76) {
      // las dos caras del corte: ahí se ve el espesor
      const arriba = azar() < 0.72;
      const ang = arriba ? corte[0] : corte[1];
      const h = picado(x, ang);
      const v = azar();
      const orilla = azar() < 0.4 ? (azar() < 0.5 ? 0 : 1) : v;
      poner(x, dentro + h + (fuera - dentro - h) * orilla, ang, 2, 0.6 + azar() * 0.5, 0.85 + azar() * 0.15, orilla < 0.12 ? naranja(h, 0.7) : azar() * 0.3);
    } else if (u < 0.86) {
      // bridas en las puntas, con sus pernos
      const lado = azar() < 0.5 ? -1 : 1;
      const perno = azar() < 0.3;
      const a = perno ? (Math.floor(azar() * 10) / 10) * Math.PI * 2 + (azar() - 0.5) * 0.09 : azar() * Math.PI * 2;
      const r = perno ? 1.44 + (azar() - 0.5) * 0.09 : azar() < 0.55 ? 1.66 : fuera + azar() * 0.46;
      poner(lado * (largo + (azar() < 0.5 ? 0 : 0.17)), r, a, 2, 0.55 + azar() * 0.5, perno ? 1 : 0.7, perno ? 0.7 : 0.05 + azar() * 0.2);
    } else if (u < 0.905) {
      // la sonda (se corre con uSonda): cuerpo, zapata y cable
      const parte = azar();
      const a = azar() * Math.PI * 2;
      if (parte < 0.68) {
        const h = azar() < 0.35 ? (azar() < 0.5 ? 0.05 : 0.52) : 0.05 + azar() * 0.47;
        puntos.push([Math.cos(a) * 0.17, h, Math.sin(a) * 0.17, 3, 0.7 + azar() * 0.5, 1, 0.95, azar()]);
      } else if (parte < 0.82) {
        const r = Math.sqrt(azar()) * 0.27;
        puntos.push([Math.cos(a) * r, 0.03, Math.sin(a) * r, 3, 0.6, 0.9, 0.95, azar()]);
      } else {
        const c = azar();
        puntos.push([c * 0.9, 0.52 + c * 0.95 - c * c * 0.25, -c * 0.5, 3, 0.6, 0.7, 0.2, azar()]);
      }
    } else if (u < 0.945) {
      // la onda en la pared: a.x es su dirección
      puntos.push([(azar() - 0.5) * 1.5, 0, 0.16 + azar() * 0.02, 4, 0.75 + azar() * 0.4, 1, 0.75, Math.floor(azar() * 3) / 3 + azar() * 0.05]);
    } else {
      // lo que va por dentro
      const r = Math.sqrt(azar()) * 0.62;
      poner(x, r, azar() * Math.PI * 2, 5, 0.5 + azar() * 0.5, 0.35 + azar() * 0.3, 0.6);
    }
  }
  return nube(puntos, (p) => p[0]);
}

// --- 2. La alcaldía -----------------------------------------------------------------
// Tipo 0: quieto. Tipo 1: la bandera. Tipo 2: un pago que va de una casa a la puerta
// (a = casa, en qué punto del camino va y dos números al azar).
export const CASAS = [
  new Vector3(-3.05, -1.3, 0.55), new Vector3(-2.05, -1.45, 1.75), new Vector3(0.1, -1.5, 2.35),
  new Vector3(2.15, -1.45, 1.8), new Vector3(3.15, -1.3, 0.6),
];
export const PUERTA = new Vector3(0, -0.55, -0.15);
export const MASTIL = new Vector3(0, 1.42, 0.1);
const SUELO = -1.72;

export function alcaldia(n: number, azar: Azar): Nube {
  type Pieza = { peso: number; punto: () => Punto };
  const piezas: Pieza[] = [];
  const quieto = (x: number, y: number, z: number, tam: number, brillo: number, tono: number): Punto => [x, y, z, 0, tam, brillo, tono, azar()];
  const arista = (p: number[], q: number[], brillo: number, tono: number, peso = 1) => {
    const largo = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    piezas.push({ peso: largo * peso, punto: () => {
      const u = azar();
      const j = () => (azar() - 0.5) * 0.018;
      return quieto(p[0] + (q[0] - p[0]) * u + j(), p[1] + (q[1] - p[1]) * u + j(), p[2] + (q[2] - p[2]) * u + j(), 0.6 + azar() * 0.45, brillo, tono);
    } });
  };
  const cara = (p: number[], u: number[], v: number[], brillo: number, tono: number, peso = 0.5) => {
    piezas.push({ peso, punto: () => {
      const s = azar(), t = azar();
      return quieto(p[0] + u[0] * s + v[0] * t, p[1] + u[1] * s + v[1] * t, p[2] + u[2] * s + v[2] * t, 0.45 + azar() * 0.5, brillo * (0.5 + azar() * 0.5), tono);
    } });
  };
  const caja = (cx: number, y0: number, cz: number, w: number, h: number, d: number, brillo: number, tono: number, peso = 1) => {
    const [x0, x1, y1, z0, z1] = [cx - w / 2, cx + w / 2, y0 + h, cz - d / 2, cz + d / 2];
    [[y0, z1], [y1, z1], [y1, z0]].forEach(([y, z]) => arista([x0, y, z], [x1, y, z], brillo, tono, peso));
    [[x0, z1], [x1, z1]].forEach(([x, z]) => arista([x, y0, z], [x, y1, z], brillo, tono, peso));
    [x0, x1].forEach((x) => arista([x, y1, z0], [x, y1, z1], brillo, tono, peso));
  };

  // el edificio: gradas, columnas, frontón y puerta
  caja(0, SUELO, 0, 4.1, 0.12, 1.9, 0.75, 0.1);
  caja(0, SUELO + 0.12, 0, 3.8, 0.12, 1.65, 0.8, 0.1);
  caja(0, SUELO + 0.24, 0, 3.5, 0.12, 1.4, 0.85, 0.1);
  const piso = SUELO + 0.36;
  const alto = 1.62;
  for (let i = 0; i < 6; i++) {
    const x = -1.5 + i * 0.6;
    piezas.push({ peso: 1.9, punto: () => {
      const a = azar() * Math.PI * 2;
      const h = azar() < 0.22 ? (azar() < 0.5 ? 0 : 1) : azar();
      const r = h < 0.04 || h > 0.96 ? 0.155 : 0.105;
      return quieto(x + Math.cos(a) * r, piso + h * alto, 0.52 + Math.sin(a) * r, 0.6 + azar() * 0.5, 0.65 + azar() * 0.35, 0.02 + azar() * 0.25);
    } });
  }
  cara([-1.6, piso, -0.3], [3.2, 0, 0], [0, alto, 0], 0.3, 0.45, 1.6);
  caja(0, piso + alto, 0.1, 3.6, 0.17, 1.3, 1, 0.1, 1.15);
  const techo = piso + alto + 0.17;
  arista([-1.85, techo, 0.75], [0, techo + 0.78, 0.75], 1, 0.12, 1.6);
  arista([1.85, techo, 0.75], [0, techo + 0.78, 0.75], 1, 0.12, 1.6);
  arista([-1.85, techo, 0.75], [1.85, techo, 0.75], 1, 0.12, 1.2);
  arista([-1.5, techo + 0.07, 0.75], [0, techo + 0.68, 0.75], 0.7, 0.5, 0.8);
  arista([1.5, techo + 0.07, 0.75], [0, techo + 0.68, 0.75], 0.7, 0.5, 0.8);
  arista([0, techo + 0.78, 0.75], [0, techo + 0.78, -0.55], 0.6, 0.1);
  cara([-1.2, techo + 0.05, 0.74], [2.4, 0, 0], [0, 0.02, 0], 0.4, 0.4, 0.2);
  piezas.push({ peso: 1, punto: () => { const a = azar() * Math.PI * 2; const r = azar() < 0.7 ? 0.17 : azar() * 0.17; return quieto(Math.cos(a) * r, techo + 0.3 + Math.sin(a) * r, 0.76, 0.65, 1, 0.95); } });
  // la puerta, a donde llega el pago
  arista([-0.26, piso, -0.28], [-0.26, piso + 1.05, -0.28], 1, 0.95, 1.5);
  arista([0.26, piso, -0.28], [0.26, piso + 1.05, -0.28], 1, 0.95, 1.5);
  arista([-0.26, piso + 1.05, -0.28], [0.26, piso + 1.05, -0.28], 1, 0.95, 1.5);
  cara([-0.24, piso, -0.29], [0.48, 0, 0], [0, 1.02, 0], 0.8, 0.95, 0.6);
  // asta y bandera
  arista([MASTIL.x, techo + 0.78, MASTIL.z], [MASTIL.x, techo + 1.75, MASTIL.z], 0.8, 0.1, 1.1);
  piezas.push({ peso: 1.7, punto: () => {
    const v = azar();
    return [MASTIL.x + 0.02 + azar() * 0.72, techo + 1.3 + v * 0.44, MASTIL.z, 1, 0.6 + azar() * 0.4, 1, v > 0.5 ? 0.95 : v > 0.25 ? 0.1 : 0.7, 0];
  } });

  // las casas: paredes azules y techo de teja
  CASAS.forEach((c) => {
    const [w, h, d] = [0.78, 0.44, 0.56];
    const y = SUELO;
    caja(c.x, y, c.z, w, h, d, 0.8, 0.15, 0.95);
    const [x0, x1, z0, z1, a, cumbre] = [c.x - w / 2 - 0.07, c.x + w / 2 + 0.07, c.z - d / 2 - 0.05, c.z + d / 2 + 0.05, y + h, y + h + 0.34];
    arista([x0, cumbre, c.z], [x1, cumbre, c.z], 1, 0.95, 1.6);
    [x0, x1].forEach((x) => { arista([x, a, z1], [x, cumbre, c.z], 1, 0.95, 1.2); arista([x, a, z0], [x, cumbre, c.z], 0.7, 0.95, 0.8); });
    arista([x0, a, z1], [x1, a, z1], 1, 0.95, 1.2);
    cara([x0, a, z1], [x1 - x0, 0, 0], [0, cumbre - a, c.z - z1], 0.85, 0.95, 1);
    caja(c.x - 0.18, y, z1 - 0.05, 0.16, 0.27, 0.01, 0.8, 0.7, 0.8);
    caja(c.x + 0.16, y + 0.15, z1 - 0.05, 0.17, 0.14, 0.01, 1, 0.7, 0.8);
  });

  // la plaza: círculos de puntos en el piso
  for (let i = 0; i < 7; i++) {
    const r = 2 + i * 0.42;
    piezas.push({ peso: 0.35 + r * 0.42, punto: () => {
      const pasos = Math.round(r * 46);
      const a = (Math.floor(azar() * pasos) / pasos) * Math.PI * 2;
      return quieto(Math.cos(a) * r * 1.12, SUELO - 0.02, 0.5 + Math.sin(a) * r * 0.86, 0.5 + azar() * 0.3, 0.42 - i * 0.045, 0.3);
    } });
  }
  // los pagos
  CASAS.forEach((_, i) => {
    piezas.push({ peso: 3.1, punto: () => [i, azar(), azar(), 2, 0.75 + azar() * 0.7, 0.9, azar() < 0.4 ? 0.95 : 0.72, azar()] });
  });

  const total = piezas.reduce((s, p) => s + p.peso, 0);
  const puntos: Punto[] = [];
  piezas.forEach((p, i) => {
    const cuantos = i === piezas.length - 1 ? n - puntos.length : Math.round((p.peso / total) * n);
    for (let j = 0; j < cuantos && puntos.length < n; j++) puntos.push(p.punto());
  });
  while (puntos.length < n) puntos.push(piezas[0].punto());
  return nube(puntos, (p) => (p[3] === 2 ? CASAS[p[0]].x * (1 - p[1]) : p[0]));
}

// --- 3. El globo ---------------------------------------------------------------------
// Tipo 0: la superficie. Tipo 1: los arcos entre países. Tipo 2: los aros de cada
// ciudad. Tipo 3: el aro que rodea el globo. Unidades: el radio del globo vale 1.
const enEsfera = (lon: number, lat: number) => {
  const [o, a] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  return new Vector3(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o));
};
/** Ciudad de México, Bogotá y Madrid. */
export const CIUDADES = [enEsfera(-99.1, 19.4), enEsfera(-74.1, 4.7), enEsfera(-3.7, 40.4)];
/** El meridiano que queda al frente para ver los tres a la vez. */
export const MERIDIANO = -52;

export function globo(n: number, azar: Azar, mascara: ImageData | null): Nube {
  const puntos: Punto[] = [];
  const arcos = Math.round(n * 0.13);
  const aros = Math.round(n * 0.035);
  const vuelta = Math.round(n * 0.09);
  const red = Math.round(n * 0.13);
  for (let i = 0; i < arcos; i++) puntos.push([i % 3, azar(), azar(), 1, 0.65 + azar() * 0.6, 0.95, azar() < 0.6 ? 0.95 : 0.72, azar()]);
  for (let i = 0; i < aros; i++) puntos.push([i % 3, azar() * Math.PI * 2, Math.floor(azar() * 3) / 3, 2, 0.6 + azar() * 0.4, 1, 0.95, 0]);
  for (let i = 0; i < vuelta; i++) puntos.push([1.32 + Math.pow(azar(), 2) * 0.2, azar() * Math.PI * 2, (azar() - 0.5) * 0.02, 3, 0.5 + azar() * 0.6, 0.35 + azar() * 0.4, azar() * 0.8, 0]);
  // la cuadrícula: un paralelo o un meridiano cada 20 grados
  for (let i = 0; i < red; i++) {
    const p = azar() < 0.5
      ? enEsfera(azar() * 360, -60 + 20 * Math.floor(azar() * 8))
      : enEsfera(20 * Math.floor(azar() * 18), azar() * 150 - 75);
    puntos.push([p.x, p.y, p.z, 0, 0.5, 0.34, 0.1, 0]);
  }
  // la tierra firme, repartida pareja
  const faltan = n - puntos.length;
  const dorado = Math.PI * (3 - Math.sqrt(5));
  const firme = (x: number, y: number, z: number) => {
    if (!mascara) return true;
    const px = Math.floor((Math.atan2(x, z) / (Math.PI * 2) + 0.5) * mascara.width) % mascara.width;
    const py = Math.min(mascara.height - 1, Math.floor((0.5 - Math.asin(y) / Math.PI) * mascara.height));
    return mascara.data[(py * mascara.width + px) * 4] > 127;
  };
  const tierra: Punto[] = [];
  // cerca de la cuarta parte de la esfera es tierra: con ese dato se escoge cuántos probar
  const total = Math.round(faltan / (mascara ? 0.262 : 0.93));
  for (let i = 0; i < total; i++) {
    const y = 1 - (2 * (i + 0.5)) / total;
    if (y < -0.86) break;                                     // sin la Antártida
    const r = Math.sqrt(1 - y * y);
    const [x, z] = [Math.cos(dorado * i) * r, Math.sin(dorado * i) * r];
    if (firme(x, y, z)) tierra.push([x, y, z, 0, 0.75 + azar() * 0.45, mascara ? 0.95 : 0.4, azar() * 0.5, 0]);
  }
  for (let i = 0; i < faltan; i++) puntos.push(tierra[Math.floor((i / faltan) * tierra.length)]);
  return nube(puntos, (p) => {
    if (p[3] === 0) return p[0];
    if (p[3] === 3) return Math.sin(p[1]);
    return CIUDADES[p[0]].x;
  });
}
