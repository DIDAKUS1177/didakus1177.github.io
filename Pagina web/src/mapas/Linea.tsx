// La historia de un lugar en una línea, contra su región y su país.
import { useId } from 'react';

export type Trazo = { nombre: string; valores: (number | null)[]; color: string; fino?: boolean };

const W = 332;
const H = 78;
const M = { izq: 3, der: 3, arr: 7, aba: 16 };

export function Linea({ anios, trazos, k, sobre, alPasar, alEscoger, proyecta }: {
  anios: number[];
  /** El primero es el lugar elegido. */
  trazos: Trazo[];
  k: number;
  /** El año que se señala con el ratón; las cifras de al lado lo siguen. */
  sobre: number | null;
  alPasar: (k: number | null) => void;
  alEscoger: (k: number) => void;
  proyecta?: number;
}) {
  const id = useId();
  const todos = trazos.flatMap((t) => t.valores.filter((v): v is number => v !== null));
  if (todos.length < 2) return null;
  // siempre desde cero: sin números en el eje, empezar más arriba exageraría los cambios. Solo baja de
  // ahí si hay valores negativos
  const techo = Math.max(...todos, 0) * 1.06 || 1;
  const piso = Math.min(...todos, 0) * 1.06;
  const x = (i: number) => M.izq + ((anios[i] - anios[0]) / (anios[anios.length - 1] - anios[0])) * (W - M.izq - M.der);
  const y = (v: number) => H - M.aba - ((v - piso) / (techo - piso)) * (H - M.arr - M.aba);
  const camino = (valores: (number | null)[]) => {
    let d = '';
    let sigue = false;
    valores.forEach((v, i) => {
      if (v === null) { sigue = false; return; }
      // con h0, un año suelto entre dos sin dato se ve como un punto
      d += `${sigue ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}${sigue ? '' : 'h0'}`;
      sigue = true;
    });
    return d;
  };
  const visto = sobre ?? k;
  const corte = proyecta === undefined ? -1 : anios.findIndex((a) => a >= proyecta);
  const mover = (ev: { clientX: number; currentTarget: SVGSVGElement }) => {
    const r = ev.currentTarget.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    let mejor = 0;
    anios.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(mejor) - px)) mejor = i; });
    return mejor;
  };
  const primero = trazos[0].valores;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block w-full cursor-pointer touch-pan-y"
      aria-hidden="true"
      onPointerMove={(ev) => alPasar(mover(ev))}
      onPointerLeave={() => alPasar(null)}
      onClick={(ev) => alEscoger(mover(ev))}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={trazos[0].color} stopOpacity="0.28" />
          <stop offset="1" stopColor={trazos[0].color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="transparent" />
      {corte > 0 && <rect x={x(corte)} y={M.arr} width={W - M.der - x(corte)} height={H - M.arr - M.aba} fill="rgba(148,163,255,0.07)" />}
      <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,0.16)" />
      {trazos.slice(1).reverse().map((t) => <path key={t.nombre} d={camino(t.valores)} fill="none" stroke={t.color} strokeWidth={1.4} strokeLinejoin="round" />)}
      {!primero.includes(null) && <path d={`${camino(primero)}L${x(anios.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={`url(#${id})`} />}
      <path d={camino(primero)} fill="none" stroke={trazos[0].color} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
      <line x1={x(visto)} x2={x(visto)} y1={M.arr - 4} y2={H - M.aba} stroke="rgba(255,255,255,0.35)" />
      {trazos.map((t) => (t.valores[visto] === null ? null : <circle key={t.nombre} cx={x(visto)} cy={y(t.valores[visto]!)} r={t === trazos[0] ? 4.2 : 3} fill={t.color} stroke="#0a0e1c" strokeWidth={1.6} />))}
      <text x={0} y={H - 4} fill="#9ca3af" fontSize="11.5">{anios[0]}</text>
      <text x={W} y={H - 4} fill="#9ca3af" fontSize="11.5" textAnchor="end">{anios[anios.length - 1]}</text>
    </svg>
  );
}
