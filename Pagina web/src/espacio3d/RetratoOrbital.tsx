// El anillo 3D alrededor de la foto del inicio. Se pone encima de la foto,
// centrado con ella y más grande, para que quepan el anillo y los emblemas. La
// escena (three) se carga aparte; si el equipo no tiene 3D, avisa con alFallar y
// el inicio vuelve a su anillo de texto de siempre.
import { useEffect, useRef } from 'react';
import { distancia, enFila, mostrada } from './fila';

const NOMBRES = {
  es: ['Ingeniería de datos', 'Automatización', 'Integridad de activos', 'Analítica'],
  en: ['Data engineering', 'Automation', 'Asset integrity', 'Analytics'],
};
// La foto ocupa el 66 % del disco y este lienzo mide 1.8 veces el disco
export const ANCHO_RETRATO = 1.8;
const RADIO_FOTO = 0.33 / ANCHO_RETRATO;

const pausado = () => document.documentElement.dataset.movimiento === 'off';

export default function RetratoOrbital({ lang, alFallar }: { lang: 'es' | 'en'; alFallar: () => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const etiqueta = useRef<HTMLSpanElement>(null);
  const idioma = useRef(lang);
  idioma.current = lang;
  const fallar = useRef(alFallar);
  fallar.current = alFallar;

  useEffect(() => {
    let vivo = true;
    let escena: { destruir: () => void } | null = null;
    mostrada
      .then(() => import('./retrato'))
      .then(({ crearRetrato }) => enFila(() => (caja.current ? distancia(caja.current) : 0), async () => {
        if (!vivo || !caja.current) return;
        const nueva = crearRetrato({
          contenedor: caja.current,
          radioFoto: (ancho) => ancho * RADIO_FOTO,
          etiqueta: () => etiqueta.current,
          nombres: () => NOMBRES[idioma.current],
          pausado,
        });
        escena = nueva;
        if (nueva) await nueva.lista;
        else fallar.current();
      }))
      .catch(() => { if (vivo) fallar.current(); });
    return () => {
      vivo = false;
      escena?.destruir();
    };
  }, []);

  return (
    <div
      ref={caja}
      aria-hidden="true"
      className="absolute left-1/2 top-1/2 w-[180%] h-[140%] -translate-x-1/2 -translate-y-1/2 pointer-events-none print:hidden"
    >
      <span
        ref={etiqueta}
        style={{ opacity: 0 }}
        className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-black/10 bg-white/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-gray-700 shadow-sm backdrop-blur-sm dark:border-white/15 dark:bg-slate-950/70 dark:text-slate-200"
      />
    </div>
  );
}
