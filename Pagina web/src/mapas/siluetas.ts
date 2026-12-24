// Las siluetas del selector: cada país en puntos, con sus montañas. Se bajan al abrirlo.
import { AZUL, FUEGO, VERDE, nube, type Hacer, type Punto } from '../espacio3d/obra';
import type { PaisId } from './datos';

const LADO = 3.4;
const ALTO = 0.46; // lo que sube la montaña más alta

const formar = (puntos: string): Hacer => (n, azar) => {
  const byte = atob(puntos);
  const total = byte.length / 3;
  return nube(Array.from({ length: n }, (_, i): Punto => {
    const o = (i % total) * 3;
    // si faltan puntos se repiten, corridos un poco
    const [dx, dz] = i < total ? [0, 0] : [(azar() - 0.5) * 0.07, (azar() - 0.5) * 0.07];
    const [x, z, alto] = [0, 1, 2].map((k) => byte.charCodeAt(o + k) / 255);
    return [(x - 0.5) * LADO + dx, alto * ALTO - 0.12, (z - 0.5) * LADO + dz, 0, 0.8, 0.8 + azar() * 0.3, alto > 0.62 ? FUEGO : alto > 0.22 ? VERDE : AZUL, azar()];
  }), (p) => p[0]);
};

const hechas = new Map<PaisId, () => Promise<Hacer>>();
/** La misma función siempre para cada país, como la pide Miniatura. */
export function silueta(pais: PaisId): () => Promise<Hacer> {
  if (!hechas.has(pais)) hechas.set(pais, () => import('./siluetasPuntos').then(({ SILUETAS }) => formar(SILUETAS[pais])));
  return hechas.get(pais)!;
}
