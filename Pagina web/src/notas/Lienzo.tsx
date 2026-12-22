// Un lienzo para las figuras animadas. Se pinta en cada cuadro mientras está a la vista;
// con las animaciones en pausa se pinta una vez cada vez que algo cambia.
import { useEffect, useRef, type PointerEvent } from 'react';

export type Cuadro = { w: number; h: number; t: number; dt: number; cel: boolean; quieto: boolean };

export default function Lienzo({ alto, altoCel = alto, aria, pintar, alPunto, className = '' }: {
  alto: number; altoCel?: number; aria: string;
  pintar: (g: CanvasRenderingContext2D, c: Cuadro) => void;
  /** Dónde se toca o se arrastra, en px del lienzo. */
  alPunto?: (x: number, y: number, tipo: 'toca' | 'mueve') => void;
  className?: string;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const pintarRef = useRef(pintar);
  const pedir = useRef(() => {});
  pintarRef.current = pintar;

  useEffect(() => {
    const c = lienzo.current!;
    const g = c.getContext('2d')!;
    let raf = 0, visible = false, antes = 0, t = 0, w = 1, h = 1;
    const quieto = () => document.documentElement.dataset.movimiento === 'off';
    const cuadro = (ms: number) => {
      raf = 0;
      const parado = quieto();
      const dt = antes && !parado ? Math.min(0.05, (ms - antes) / 1000) : 0;
      antes = ms;
      t += dt;
      g.clearRect(0, 0, w, h);
      if (w > 20 && h > 20) pintarRef.current(g, { w, h, t: parado ? 1.2 : t, dt, cel: w < 540, quieto: parado });
      if (visible && !parado) pide();
      else antes = 0;
    };
    const pide = () => { if (!raf) raf = requestAnimationFrame(cuadro); };
    pedir.current = pide;
    const medir = () => {
      const p = Math.min(window.devicePixelRatio || 1, 2);
      w = c.clientWidth || 1;
      h = c.clientHeight || 1;
      c.width = Math.round(w * p);
      c.height = Math.round(h * p);
      g.setTransform(p, 0, 0, p, 0, 0);
      pide();
    };
    const tam = new ResizeObserver(medir);
    tam.observe(c);
    const vista = new IntersectionObserver((d) => { visible = d[d.length - 1].isIntersecting; if (visible) pide(); }, { rootMargin: '80px' });
    vista.observe(c);
    const pausa = new MutationObserver(pide);
    pausa.observe(document.documentElement, { attributes: true, attributeFilter: ['data-movimiento'] });
    void document.fonts?.ready.then(pide);
    return () => { cancelAnimationFrame(raf); tam.disconnect(); vista.disconnect(); pausa.disconnect(); };
  }, []);
  useEffect(() => { pedir.current(); });

  const avisar = (ev: PointerEvent<HTMLCanvasElement>) => {
    if (!alPunto || (ev.type === 'pointermove' && !ev.currentTarget.hasPointerCapture(ev.pointerId))) return;
    if (ev.type === 'pointerdown') ev.currentTarget.setPointerCapture(ev.pointerId);
    const r = ev.currentTarget.getBoundingClientRect();
    alPunto(ev.clientX - r.left, ev.clientY - r.top, ev.type === 'pointerdown' ? 'toca' : 'mueve');
  };
  return (
    <canvas
      ref={lienzo} role="img" aria-label={aria} onPointerDown={avisar} onPointerMove={avisar}
      className={`alto-figura block w-full ${alPunto ? 'cursor-pointer touch-pan-y' : ''} ${className}`}
      style={{ '--alto': `${alto}px`, '--alto-cel': `${altoCel}px` } as Record<string, string>}
    />
  );
}

/** Letra del sitio para escribir dentro de un lienzo. */
export const letra = (px: number, peso = 400) => `${peso} ${px}px Outfit, "Outfit de paso", system-ui, sans-serif`;
