// El lienzo con la figura de puntos de una nota. Es uno solo para la lista y la lectura:
// al abrir una nota las partículas siguen ahí y solo cambian de lugar.
import { useEffect, useRef } from 'react';
import type { EnjambreNotas } from '../espacio3d/enjambreNotas';
import type { FiguraNota } from '../espacio3d/figurasNotas';
import { distancia, enFila } from '../espacio3d/fila';

export default function Enjambre({ figura, className = '' }: { figura: FiguraNota; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const vivo = useRef<EnjambreNotas | null>(null);
  const pedida = useRef(figura);
  pedida.current = figura;

  useEffect(() => {
    let cerrado = false;
    import('../espacio3d/enjambreNotas')
      .then((m) => enFila(() => (caja.current ? distancia(caja.current) : 0), async () => {
        if (cerrado || !caja.current) return;
        vivo.current = m.crearEnjambreNotas({
          contenedor: caja.current, inicial: pedida.current,
          pausado: () => document.documentElement.dataset.movimiento === 'off',
        });
        await vivo.current?.lista;
      }))
      .catch(() => { /* sin 3D la nota se lee igual */ });
    return () => { cerrado = true; vivo.current?.destruir(); vivo.current = null; };
  }, []);
  useEffect(() => { vivo.current?.mostrar(figura); }, [figura]);

  return <div ref={caja} aria-hidden="true" className={`relative ${className}`} />;
}
