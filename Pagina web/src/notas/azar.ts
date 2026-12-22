// Números al azar que se repiten con la misma semilla, para que cada sorteo de una figura
// se pueda volver a ver igual.
export type Azar = () => number;
export const azarDe = (semilla: number): Azar => {
  let a = (semilla * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
/** Un valor de la campana normal, con media 0 y desviación 1. */
export const normal = (azar: Azar) => Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());

/** Área de la campana normal a la izquierda de z. */
export function Phi(z: number) {
  const x = Math.abs(z);
  if (x > 38) return z > 0 ? 1 : 0;
  // fracción continua de Hart: error relativo por debajo de 1e-7, también en las colas
  const e = Math.exp((-x * x) / 2);
  let c: number;
  if (x < 7.07106781186547) {
    const a = ((((((0.0352624965998911 * x + 0.700383064443688) * x + 6.37396220353165) * x + 33.912866078383) * x + 112.079291497871) * x + 221.213596169931) * x + 220.206867912376);
    const b = (((((((0.0883883476483184 * x + 1.75566716318264) * x + 16.064177579207) * x + 86.7807322029461) * x + 296.564248779674) * x + 637.333633378831) * x + 793.826512519948) * x + 440.413735824752);
    c = (e * a) / b;
  } else {
    c = e / (x + 1 / (x + 2 / (x + 3 / (x + 4 / (x + 0.65))))) / 2.506628274631;
  }
  return z > 0 ? 1 - c : c;
}
