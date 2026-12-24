// Una figura de puntos chica y viva: se arma al aparecer y se mece despacio. Va en un lienzo corriente,
// sin WebGL, porque en el índice salen once a la vez y en los mapas, una por país. El fondo es negro y se
// suma con lo de atrás (mix-blend-screen), así los puntos se ven como luz.
import { useEffect, useRef } from 'react';
import { sembrado, type Hacer } from './espacio3d/obra';

const PUNTOS = 1000;
const ARMA = 0.9;          // s que tarda en armarse
// los mismos colores de las figuras grandes (enjambreNotas.ts)
const AZUL = [110, 168, 255], VERDE = [94, 234, 212], BLANCO = [240, 247, 255], FUEGO = [255, 154, 77];

const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const paso = (a: number, b: number, v: number) => { const u = entre((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const color = (tono: number) => {
  if (tono > 0.9) return FUEGO;
  if (tono > 0.84) return BLANCO;
  const u = paso(0.2, 0.75, tono);
  return AZUL.map((c, i) => c + (VERDE[i] - c) * u);
};

const DE_LADO: [number, number] = [0.45, 0.5];

export default function Miniatura({ figura, ladeo = 0.34, mece = DE_LADO, className = '' }: {
  /** Trae la figura; se pide al mostrarse por primera vez. */
  figura: () => Promise<Hacer>;
  /** Cuánto se mira desde arriba, en radianes. */
  ladeo?: number;
  /** Hacia dónde mira y cuánto gira a cada lado, en radianes. */
  mece?: [centro: number, vaiven: number];
  className?: string;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [centro, vaiven] = mece;

  useEffect(() => {
    const c = lienzo.current!;
    const g = c.getContext('2d', { alpha: false })!;
    const quieto = () => document.documentElement.dataset.movimiento === 'off';
    let raf = 0, vivo = true, antes = 0, t = 0;
    let dibujar: (() => void) | null = null;

    const cuadro = (ms: number) => {
      raf = requestAnimationFrame(cuadro);
      if (ms - antes < 30) return;                     // con 30 por segundo alcanza
      t += antes ? Math.min(0.06, (ms - antes) / 1000) : 0;
      antes = ms;
      dibujar?.();
    };
    const arrancar = () => {
      cancelAnimationFrame(raf);
      antes = 0;
      if (quieto()) dibujar?.(); else raf = requestAnimationFrame(cuadro);
    };

    void figura().then((hacer) => {
      if (!vivo) return;
      // en un lienzo más grande los puntos crecen con él, para que no se vean apagados
      const lado = Math.min(168, Math.round(c.clientWidth * 2));
      c.width = c.height = lado;
      const foto = g.createImageData(lado, lado);
      const todo = new Uint32Array(foto.data.buffer);
      const azar = sembrado(41);
      const { a, b } = hacer(PUNTOS, azar);
      const luz = Float32Array.from({ length: PUNTOS * 3 }, (_, k) => color(b[((k / 3) | 0) * 4 + 2])[k % 3] * b[((k / 3) | 0) * 4 + 1]);
      const suelto = Float32Array.from({ length: PUNTOS * 3 }, () => (azar() - 0.5) * 5);
      const espera = Float32Array.from({ length: PUNTOS }, () => azar() * 0.5);
      const escala = lado / 3.9, [cl, sl] = [Math.cos(ladeo), Math.sin(ladeo)];
      dibujar = () => {
        const fijo = quieto(), giro = centro + (fijo ? 0 : Math.sin(t * 0.7) * vaiven);
        const [cg, sg] = [Math.cos(giro), Math.sin(giro)];
        const armado = fijo ? 2 : t / ARMA;
        todo.fill(0xff000000);
        for (let i = 0; i < PUNTOS; i++) {
          const k = paso(0, 0.5, armado - espera[i]);
          const X = a[i * 4] * k + suelto[i * 3] * (1 - k), Y = a[i * 4 + 1] * k + suelto[i * 3 + 1] * (1 - k), Z = a[i * 4 + 2] * k + suelto[i * 3 + 2] * (1 - k);
          const x = X * cg + Z * sg, z0 = Z * cg - X * sg;
          const y = Y * cl - z0 * sl, z = Y * sl + z0 * cl;
          const cerca = 7 / (7 - z);
          const sx = lado / 2 + x * cerca * escala, sy = lado / 2 - y * cerca * escala;
          const x0 = Math.floor(sx), y0 = Math.floor(sy);
          if (x0 < 0 || y0 < 0 || x0 >= lado - 1 || y0 >= lado - 1) continue;
          // reparte la luz entre los cuatro píxeles vecinos: así se mueve sin saltos
          const fx = sx - x0, fy = sy - y0, fuerza = (0.55 + 0.6 * paso(-1.4, 1.2, z)) * (0.35 + 0.65 * k) * 1.35;
          for (let q = 0; q < 4; q++) {
            const peso = (q & 1 ? fx : 1 - fx) * (q & 2 ? fy : 1 - fy) * fuerza;
            const p = ((y0 + (q >> 1)) * lado + x0 + (q & 1)) * 4;
            for (let j = 0; j < 3; j++) foto.data[p + j] += luz[i * 3 + j] * peso;
          }
        }
        g.putImageData(foto, 0, 0);
      };
      arrancar();
    }).catch(() => { /* sin la figura queda el nombre, que es lo que importa */ });

    const pausa = new MutationObserver(arrancar);
    pausa.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });
    return () => { vivo = false; cancelAnimationFrame(raf); pausa.disconnect(); };
  }, [figura, ladeo, centro, vaiven]);

  return <canvas ref={lienzo} width={2} height={2} aria-hidden="true" className={`aspect-square mix-blend-screen ${className}`} />;
}
