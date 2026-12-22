// El botón de WhatsApp que acompaña en el celular (en computador está en la barra).
// Llega con su letrero y, al seguir bajando, se encoge a un círculo para no tapar lo que
// se lee. Se esconde mientras se ve otro igual, para no decir lo mismo dos veces.
import { useEffect, useState } from 'react';
import { IconoWhatsApp, useLineaCercana } from './BotonWhatsapp';
import { MENSAJES, enlaceWhatsApp } from './contacto';
import type { Idioma, Lugar } from './rutas';

export default function Flotante({ lang, lugar }: { lang: Idioma; lugar: Lugar }) {
  const [visible, setVisible] = useState(false);
  const [abierto, setAbierto] = useState(true);
  const linea = useLineaCercana();

  useEffect(() => {
    const aLaVista = new Set<Element>();
    const observador = new IntersectionObserver((datos) => {
      datos.forEach((d) => (d.isIntersecting ? aLaVista.add(d.target) : aLaVista.delete(d.target)));
      setVisible(aLaVista.size === 0);
    });
    const zonas = document.querySelectorAll('#cta-portada, [data-contacto]');
    zonas.forEach((z) => observador.observe(z));
    if (!zonas.length) setVisible(true);
    return () => observador.disconnect();
  }, [lugar]);

  // el letrero se ve al aparecer y se recoge al rato de seguir bajando
  useEffect(() => {
    if (!visible) { setAbierto(true); return; }
    const desde = window.scrollY;
    const alBajar = () => {
      if (Math.abs(window.scrollY - desde) < window.innerHeight * 0.4) return;
      setAbierto(false);
      window.removeEventListener('scroll', alBajar);
    };
    window.addEventListener('scroll', alBajar, { passive: true });
    return () => window.removeEventListener('scroll', alBajar);
  }, [visible]);

  const texto = lang === 'es' ? 'Escríbeme' : 'Message me';
  return (
    <a
      href={enlaceWhatsApp(MENSAJES[lugar.pagina === 'resume' ? 'curriculum' : 'general'][lang], linea)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${texto}${lang === 'es' ? ' por WhatsApp' : ' on WhatsApp'}`}
      inert={!visible}
      className={`boton-whatsapp fixed bottom-4 right-4 z-40 flex h-13 items-center rounded-full px-3.5 text-sm font-semibold text-white shadow-lg shadow-black/25 transition-[opacity,translate] duration-300 md:hidden print:hidden ${visible ? '' : 'pointer-events-none translate-y-3 opacity-0'}`}
    >
      <IconoWhatsApp size={24} />
      <span className={`grid transition-[grid-template-columns,opacity] duration-300 ${abierto ? 'grid-cols-[1fr]' : 'grid-cols-[0fr] opacity-0'}`}>
        <span className="overflow-hidden whitespace-nowrap"><span className="pl-2.5 pr-1.5">{texto}</span></span>
      </span>
    </a>
  );
}
