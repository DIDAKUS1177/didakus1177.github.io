// El final de las páginas internas: la invitación a escribir.
import { Mail } from 'lucide-react';
import { BotonWhatsapp } from './BotonWhatsapp';
import { CORREO, enlaceCorreo } from './contacto';
import type { Idioma } from './rutas';

export default function Cierre({ lang, titulo, texto, mensaje, boton }: { lang: Idioma; titulo: string; texto: string; mensaje: string; boton: string }) {
  return (
    <section data-contacto className="px-5 py-20 sm:px-8 print:hidden">
      <div className="mx-auto flex max-w-[76rem] flex-col gap-8 border-t border-white/20 pt-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-balance">{titulo}</h2>
          <p className="mt-3 text-lg text-gray-400">{texto}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3">
          <BotonWhatsapp mensaje={mensaje} tamano="grande">{boton}</BotonWhatsapp>
          <a href={enlaceCorreo(lang === 'es' ? 'Consulta desde tu portafolio' : 'Inquiry from your portfolio', mensaje)} className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:text-brand hover:underline">
            <Mail size={18} />
            {CORREO}
          </a>
        </div>
      </div>
    </section>
  );
}
