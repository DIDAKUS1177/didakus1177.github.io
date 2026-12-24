// Del valor al color: los dos extremos de la escala, sus marcas y las rampas de cada tema.

/** Cómo se reparten los colores: por igual, separando más los valores bajos o por potencias de diez. */
export type Forma = 'lineal' | 'raiz' | 'log';

export type Escala = {
  lo: number;
  hi: number;
  /** De 0 (apagado) a 1 (encendido). */
  t: (v: number) => number;
  /** Al revés: qué valor queda en ese punto de la escala. */
  valor: (t: number) => number;
  marcas: number[];
};

/** El paso redondo (1, 2, 2.5 o 5 por una potencia de diez) que da unas `n` marcas. */
function pasoRedondo(rango: number, n: number) {
  const bruto = rango / n;
  const diez = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map((k) => k * diez).find((p) => p >= bruto * 0.999)!;
}

/**
 * La escala va del valor que solo supera por debajo el 1 % de los municipios al que solo supera por
 * arriba otro 1 %, en todos los años: así los años se comparan y un caso extremo no apaga a los demás.
 * `recorte` cambia ese 1 %, y `piso` es hasta dónde puede bajar la de potencias de diez, que nunca llega a cero.
 */
export function crearEscala(valores: number[], forma: Forma, tope = Infinity, recorte = 0.01, piso = 0): Escala {
  const orden = valores.filter((v) => Number.isFinite(v) && (forma !== 'log' || v > 0)).sort((a, b) => a - b);
  const cuantil = (q: number) => orden[Math.min(orden.length - 1, Math.floor(q * orden.length))];
  const p1 = cuantil(recorte);
  const p99 = cuantil(1 - recorte);
  if (forma === 'log') {
    // los extremos quedan en 1, 2 o 5 por una potencia de diez
    const redondos = Array.from({ length: 36 }, (_, k) => [1, 2, 5][k % 3] * 10 ** (Math.floor(k / 3) - 3));
    const lo = Math.max(piso, redondos.filter((v) => v <= p1).pop() ?? redondos[0]);
    const hi = redondos.find((v) => v >= p99 * 0.98 && v > lo)!;
    const largo = Math.log(hi / lo);
    const t = (v: number) => Math.min(1, Math.max(0, Math.log(Math.max(v, 1e-9) / lo) / largo));
    const dieces = redondos.filter((v, k) => k % 3 === 0 && v > lo && v < hi && t(v) > 0.1 && t(v) < 0.88);
    return { lo, hi, t, valor: (x) => lo * Math.exp(x * largo), marcas: [lo, ...dieces, hi] };
  }
  const raiz = forma === 'raiz';
  let paso = pasoRedondo(p99 - (raiz ? 0 : p1), 4);
  let lo = raiz ? 0 : Math.floor(p1 / paso) * paso;
  if (lo > 0 && lo <= paso * 1.01) lo = 0;
  let hi = Math.min(tope, Math.ceil(p99 / paso - 0.15) * paso);
  if (hi <= lo) hi = lo + paso;
  paso = pasoRedondo(hi - lo, 5);
  const marcas: number[] = [];
  if (raiz) {
    const q = pasoRedondo(hi, 4);
    marcas.push(0, ...[0.1, 0.25, 0.5, 1].map((f) => f * hi).map((v) => (v === hi ? hi : Math.round(v / (q / 20)) * (q / 20))));
  } else for (let v = lo; v <= hi + paso * 1e-6; v += paso) marcas.push(+v.toPrecision(10));
  const parte = (v: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return {
    lo,
    hi,
    t: raiz ? (v) => Math.sqrt(parte(v)) : parte,
    valor: (t) => lo + (raiz ? t * t : t) * (hi - lo),
    marcas,
  };
}

export type Tono = 'azul' | 'ambar' | 'violeta' | 'verde' | 'coral';
/** Un solo tono por tema, de apagado a encendido, con la claridad repartida por igual en OKLCH. */
export const RAMPAS: Record<Tono, string[]> = {
  azul: ['#19356b', '#104fa3', '#006ed0', '#1591f3', '#59b4ff', '#9dd4ff', '#def2ff'],
  ambar: ['#5a2800', '#7c4200', '#9f5e00', '#c07d00', '#dfa020', '#ebc981', '#fceec5'],
  violeta: ['#412864', '#653795', '#8b4bbe', '#b069db', '#cf8eed', '#e9b9f7', '#fce6ff'],
  verde: ['#004237', '#00624e', '#008366', '#00a77c', '#2fca93', '#91e2b8', '#d1fae1'],
  coral: ['#611b2a', '#932035', '#c13441', '#e55854', '#fc8575', '#ffbaaa', '#ffe9e2'],
};
/** Los puntos sin dato: gris, para no confundirlos con un valor bajo. */
export const SIN_DATO = '#3a3f4d';

/** Un color de la página en luz lineal, que es como lo pide la tarjeta gráfica. */
const enLuz = (hex: string) => [1, 3, 5].map((k) => {
  const c = parseInt(hex.slice(k, k + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** El color de cada municipio: rojo, verde y azul seguidos, en luz lineal. */
export function colorear(valores: ArrayLike<number>, escala: Escala, tono: Tono): Float32Array {
  const paradas = RAMPAS[tono].map(enLuz);
  const gris = enLuz(SIN_DATO);
  const salida = new Float32Array(valores.length * 3);
  for (let i = 0; i < valores.length; i++) {
    if (Number.isFinite(valores[i])) {
      const x = escala.t(valores[i]) * (paradas.length - 1);
      const k = Math.min(paradas.length - 2, Math.floor(x));
      for (let j = 0; j < 3; j++) salida[i * 3 + j] = paradas[k][j] + (paradas[k + 1][j] - paradas[k][j]) * (x - k);
    } else salida.set(gris, i * 3);
  }
  return salida;
}

/** El mismo color para la página: `t` de 0 a 1. */
export function tinta(tono: Tono, t: number): string {
  const p = RAMPAS[tono];
  const x = Math.min(1, Math.max(0, t)) * (p.length - 1);
  const k = Math.min(p.length - 2, Math.floor(x));
  return `color-mix(in srgb-linear, ${p[k + 1]} ${((x - k) * 100).toFixed(1)}%, ${p[k]})`;
}
/** Para textos y marcas de la página sobre el fondo oscuro. */
export const acento = (tono: Tono) => RAMPAS[tono][4];
