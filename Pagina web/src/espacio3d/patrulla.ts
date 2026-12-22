// La ronda de la nave. En la portada no cruza el texto: le da vueltas a la figura.
// Portada.tsx dice alrededor de qué y FondoEspacial.tsx la mueve.
export type Ronda = { x: number; y: number; rx: number; ry: number; ladeo: number };

let ronda: (() => Ronda | null) | null = null;

/** Deja (o quita, con null) por dónde da vueltas la nave. */
export function rondar(cual: (() => Ronda | null) | null) {
  ronda = cual;
  window.dispatchEvent(new Event('ronda'));
}
export const rondaActual = () => ronda?.() ?? null;

/** Un punto de la ronda: `a` es el ángulo. Lo de arriba queda lejos y se ve más pequeño. */
export function puntoRonda({ x, y, rx, ry, ladeo }: Ronda, a: number) {
  const [c, s] = [Math.cos(ladeo), Math.sin(ladeo)];
  const [ex, ey] = [Math.cos(a) * rx, Math.sin(a) * ry];
  const [dx, dy] = [-Math.sin(a) * rx, Math.cos(a) * ry];
  return {
    x: x + ex * c - ey * s,
    y: y + ex * s + ey * c,
    ang: (Math.atan2(dx * s + dy * c, dx * c - dy * s) * 180) / Math.PI,
    escala: 0.78 + 0.24 * Math.sin(a),
  };
}
