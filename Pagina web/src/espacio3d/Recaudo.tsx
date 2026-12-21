// La plaza del pueblo en 3D de la tarjeta del Portal Tributario: las casas y la
// tienda le pagan a la Alcaldía y ella les devuelve el paz y salvo.
import { useState } from 'react';
import Escena, { type Parte } from './Escena';
import type { Pagador, ParteRecaudo, PasoRecaudo } from './escenaRecaudo';

const PARTES: Parte<ParteRecaudo>[] = [
  { id: 'alcaldia', es: 'Alcaldía', en: 'City hall', siempre: true },
  { id: 'predio', es: 'Predio', en: 'Property' },
  { id: 'comercio', es: 'Comercio · ICA', en: 'Shop · ICA tax' },
  { id: 'pse', es: 'Pago por PSE', en: 'PSE payment', siempre: true },
  { id: 'paz', es: 'Paz y salvo', en: 'Tax clearance', siempre: true },
];

const TEXTOS = {
  es: {
    titulo: 'Del predio a la Alcaldía',
    texto: 'Cada casa consulta su predial en el portal y lo paga por PSE. El pago llega a la Alcaldía y la casa recibe su paz y salvo. La tienda hace lo mismo con Industria y Comercio. Montos ilustrativos.',
    aria: 'Plaza de pueblo en 3D: tres casas y una tienda le pagan a la Alcaldía, el pago vuela hasta el portal y de vuelta sale un paz y salvo',
    espera: 'Abriendo la Alcaldía…',
    recaudado: 'Recaudado',
    pagos: 'Pagos recibidos',
    paso: {
      casa: 'Una casa paga su predial por PSE',
      tienda: 'La tienda paga Industria y Comercio por PSE',
      llega: 'El pago llega a la Alcaldía',
      paz: 'La Alcaldía devuelve el paz y salvo',
    },
  },
  en: {
    titulo: 'From each home to City Hall',
    texto: 'Each household looks up its property tax on the portal and pays it through PSE. The payment reaches City Hall and the household gets its tax clearance. The shop does the same with the business tax (ICA). Illustrative amounts.',
    aria: '3D town square: three houses and a shop pay City Hall, the payment flies to its arcade and a tax clearance comes back',
    espera: 'Opening City Hall…',
    recaudado: 'Collected',
    pagos: 'Payments received',
    paso: {
      casa: 'A household pays its property tax through PSE',
      tienda: 'The shop pays its business tax (ICA) through PSE',
      llega: 'The payment reaches City Hall',
      paz: 'City Hall sends back the tax clearance',
    },
  },
};

export default function Recaudo({ lang }: { lang: 'es' | 'en' }) {
  const t = TEXTOS[lang];
  const [paso, setPaso] = useState<{ paso: PasoRecaudo; quien: Pagador }>({ paso: 'paga', quien: 'casa' });
  const [cuenta, setCuenta] = useState({ recaudado: 0, pagos: 0 });
  const pesos = new Intl.NumberFormat(lang === 'es' ? 'es-CO' : 'en-US').format(cuenta.recaudado);

  return (
    <Escena
      lang={lang}
      partes={PARTES}
      cargar={() => import('./escenaRecaudo').then((m) => (montaje) => m.crearRecaudo({
        ...montaje,
        alPaso: (p, quien) => setPaso({ paso: p, quien }),
        alPago: (recaudado, pagos) => setCuenta({ recaudado, pagos }),
      }))}
      titulo={t.titulo}
      texto={t.texto}
      aria={t.aria}
      espera={t.espera}
      altura="h-[360px] sm:h-[560px]"
      fondo="radial-gradient(60% 40% at 50% 62%, rgba(255,150,80,.22), transparent 70%), linear-gradient(180deg, #0b1230 0%, #1d2350 42%, #4a3456 68%, #1a1220 84%, #0a0910 100%)"
    >
      <div className="absolute left-2 top-2 sm:left-3 sm:top-3 rounded-xl border border-white/15 bg-slate-950/85 px-3 py-2 text-[10px] sm:text-xs text-slate-300">
        <p className="font-bold uppercase tracking-wider text-amber-300">{t.recaudado}</p>
        <p className="text-base sm:text-xl font-bold text-white tabular-nums leading-tight">
          $ {pesos} <span className="text-[10px] sm:text-xs font-semibold text-slate-400">COP</span>
        </p>
        <p>
          {t.pagos} <b className="text-white tabular-nums">{cuenta.pagos}</b>
        </p>
      </div>
      <p className="absolute inset-x-2 bottom-2 mx-auto w-fit max-w-[calc(100%-1rem)] rounded-lg bg-slate-950/85 px-3 py-1.5 text-center text-[11px] sm:text-xs text-slate-100 pointer-events-none">
        {paso.paso === 'paga' ? t.paso[paso.quien] : t.paso[paso.paso]}
      </p>
    </Escena>
  );
}
