// Los ejes de las figuras. Mide el ancho disponible y dibuja a ese tamaño, así las letras
// se leen igual en un celular. `alPunto` avisa qué valores se tocan o se arrastran.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

export type Escalas = {
  X: (v: number) => number; Y: (v: number) => number;
  /** El recuadro donde se dibuja, en px. */
  izq: number; der: number; arr: number; aba: number;
  cel: boolean;
};

export default function Plano({
  x, y, alto = 380, altoCel, marcasX, marcasY, nombreX, nombreY, escribeX = String, escribeY = String, logX, logY, aria, alPunto, margen, children,
}: {
  x: [number, number]; y: [number, number]; alto?: number; altoCel?: number;
  marcasX: number[]; marcasY: number[]; nombreX: string; nombreY?: string;
  escribeX?: (v: number) => string; escribeY?: (v: number) => string;
  logX?: boolean; logY?: boolean; aria: string;
  alPunto?: (x: number, y: number) => void;
  margen?: { izq?: number; der?: number; arr?: number };
  children: (e: Escalas) => ReactNode;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(760);
  useEffect(() => {
    if (!caja.current) return;
    const ojo = new ResizeObserver(([d]) => setAncho(Math.max(260, Math.round(d.contentRect.width))));
    ojo.observe(caja.current);
    return () => ojo.disconnect();
  }, []);
  const cel = ancho < 540;
  const h = cel ? altoCel ?? Math.round(alto * 0.86) : alto;
  const izq = margen?.izq ?? 46, der = ancho - (margen?.der ?? 14), arr = (margen?.arr ?? 10) + (nombreY ? 22 : 0), aba = h - 46;
  const L = Math.log10;
  const X = logX ? (v: number) => izq + ((L(v) - L(x[0])) / (L(x[1]) - L(x[0]))) * (der - izq) : (v: number) => izq + ((v - x[0]) / (x[1] - x[0])) * (der - izq);
  const Y = logY ? (v: number) => aba - ((L(v) - L(y[0])) / (L(y[1]) - L(y[0]))) * (aba - arr) : (v: number) => aba - ((v - y[0]) / (y[1] - y[0])) * (aba - arr);
  const tocar = (ev: PointerEvent<SVGSVGElement>) => {
    if (!alPunto || (ev.type === 'pointermove' && !ev.currentTarget.hasPointerCapture(ev.pointerId))) return;
    if (ev.type === 'pointerdown') ev.currentTarget.setPointerCapture(ev.pointerId);
    const r = ev.currentTarget.getBoundingClientRect();
    const u = Math.max(0, Math.min(1, (ev.clientX - r.left - izq) / (der - izq)));
    const v = Math.max(0, Math.min(1, (aba - (ev.clientY - r.top)) / (aba - arr)));
    alPunto(logX ? 10 ** (L(x[0]) + u * (L(x[1]) - L(x[0]))) : x[0] + u * (x[1] - x[0]), logY ? 10 ** (L(y[0]) + v * (L(y[1]) - L(y[0]))) : y[0] + v * (y[1] - y[0]));
  };
  // en celular caben menos números en el eje
  const quedan = cel && marcasX.length > 6 ? marcasX.filter((_, i) => i % 2 === 0) : marcasX;
  return (
    <div ref={caja} className="w-full">
      <svg
        width={ancho} height={h} viewBox={`0 0 ${ancho} ${h}`} role="img" aria-label={aria}
        className={`block max-w-full select-none font-sans ${alPunto ? 'cursor-crosshair touch-pan-y' : ''}`}
        onPointerDown={tocar} onPointerMove={tocar}
      >
        {marcasY.map((v) => (
          <g key={`y${v}`}>
            <line x1={izq} x2={der} y1={Y(v)} y2={Y(v)} stroke="#fff" strokeOpacity={0.09} />
            <text x={izq - 8} y={Y(v) + 4} textAnchor="end" className="fill-gray-400 text-[12px] tabular-nums">{escribeY(v)}</text>
          </g>
        ))}
        <line x1={izq} x2={der} y1={aba} y2={aba} stroke="#fff" strokeOpacity={0.32} />
        {quedan.map((v) => (
          <g key={`x${v}`}>
            <line x1={X(v)} x2={X(v)} y1={aba} y2={aba + 5} stroke="#fff" strokeOpacity={0.32} />
            <text x={X(v)} y={aba + 19} textAnchor="middle" className="fill-gray-400 text-[12px] tabular-nums">{escribeX(v)}</text>
          </g>
        ))}
        <text x={(izq + der) / 2} y={h - 5} textAnchor="middle" className="fill-gray-300 text-[13px]">{nombreX}</text>
        {nombreY && <text x={4} y={14} className="fill-gray-300 text-[13px]">{nombreY}</text>}
        {children({ X, Y, izq, der, arr, aba, cel })}
      </svg>
    </div>
  );
}

/** Una línea a partir de una función o de una lista de puntos. */
export const trazo = (puntos: [number, number][]) => puntos.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)},${b.toFixed(1)}`).join('');
export const curva = (f: (v: number) => number, desde: number, hasta: number, { X, Y }: Pick<Escalas, 'X' | 'Y'>, pasos = 160) =>
  trazo(Array.from({ length: pasos + 1 }, (_, i) => { const v = desde + ((hasta - desde) * i) / pasos; return [X(v), Y(f(v))]; }));
