// Con qué se arman las figuras de puntos: el formato de una nube y las piezas (líneas,
// bolas, aros, cajas) que se juntan para formarla. Lo usan las figuras del inicio, las de
// las notas y las miniaturas del índice.
//
// Cada partícula lleva dos grupos de cuatro números:
//   a = posición (o los datos con los que se calcula) y, al final, el tipo de movimiento
//   b = tamaño, brillo, tono y un dato extra
// El tono va de 0 (azul) a 0.8 (verde); 0.87 es blanco y de 0.9 en adelante, naranja.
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

/** Reparte n partículas en una figura. */
export type Hacer = (n: number, azar: Azar) => Nube;

export type V = [number, number, number];
type Luz = { tam?: number; brillo?: number; tono?: number; tipo?: number; extra?: () => number };
const { PI, cos, sin, sqrt, hypot, cbrt } = Math;
export const TAU = PI * 2;
export const AZUL = 0.1, VERDE = 0.74, BLANCO = 0.87, FUEGO = 0.95;

/** Junta piezas (cada una con su peso) y al final reparte las n partículas entre todas. */
export function obra(n: number, azar: Azar) {
  const piezas: { peso: number; punto: () => Punto }[] = [];
  const mas = (peso: number, donde: () => V, l: Luz = {}) => {
    piezas.push({ peso, punto: () => {
      const [x, y, z] = donde();
      return [x, y, z, l.tipo ?? 0, (l.tam ?? 0.8) * (0.7 + azar() * 0.6), (l.brillo ?? 0.8) * (0.62 + azar() * 0.38), l.tono ?? AZUL, l.extra ? l.extra() : azar()];
    } });
  };
  const linea = (a: V, b: V, l: Luz = {}, peso = 1) => mas(hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * peso, () => {
    const u = azar();
    const j = () => (azar() - 0.5) * 0.014;
    return [a[0] + (b[0] - a[0]) * u + j(), a[1] + (b[1] - a[1]) * u + j(), a[2] + (b[2] - a[2]) * u + j()];
  }, l);
  const bola = (c: V, r: number, l: Luz = {}, peso = r * r * 16, llena = false) => mas(peso, () => {
    const z = 2 * azar() - 1, a = azar() * TAU, s = sqrt(1 - z * z), q = llena ? r * cbrt(azar()) : r;
    return [c[0] + q * s * cos(a), c[1] + q * z, c[2] + q * s * sin(a)];
  }, l);
  const aro = (c: V, r: number, eje: 'y' | 'z', l: Luz = {}, peso = r * 4) => mas(peso, () => {
    const a = azar() * TAU, j = (azar() - 0.5) * 0.016;
    return eje === 'y' ? [c[0] + cos(a) * r, c[1] + j, c[2] + sin(a) * r] : [c[0] + cos(a) * r, c[1] + sin(a) * r, c[2] + j];
  }, l);
  const caja = (c: V, w: number, h: number, d: number, l: Luz = {}, peso = 1) => {
    const [x0, x1, y0, y1, z0, z1] = [c[0] - w / 2, c[0] + w / 2, c[1] - h / 2, c[1] + h / 2, c[2] - d / 2, c[2] + d / 2];
    [y0, y1].forEach((y) => { [z0, z1].forEach((z) => linea([x0, y, z], [x1, y, z], l, peso)); [x0, x1].forEach((x) => linea([x, y, z0], [x, y, z1], l, peso)); });
    [x0, x1].forEach((x) => [z0, z1].forEach((z) => linea([x, y0, z], [x, y1, z], l, peso)));
  };
  const cerrar = (clave: (p: Punto) => number = (p) => p[0]): Nube => {
    const total = piezas.reduce((s, p) => s + p.peso, 0);
    const puntos: Punto[] = [];
    let van = 0;
    piezas.forEach((p) => {
      van += p.peso;
      while (puntos.length < Math.round((van / total) * n)) puntos.push(p.punto());
    });
    while (puntos.length < n) puntos.push(piezas[0].punto());
    return nube(puntos, clave);
  };
  return { mas, linea, bola, aro, caja, cerrar };
}
