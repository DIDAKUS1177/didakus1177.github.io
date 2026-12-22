// Quién soy, con hechos de la hoja de vida. Las fotos son de public/ y se mueven un
// poco al bajar (index.css, .deriva), sin JavaScript.
import { ArrowRight } from 'lucide-react';
import Enlace from '../Enlace';
import type { Idioma } from '../rutas';

const TEXTOS: Record<Idioma, { titulo: string; parrafos: string[]; datos: [string, string][]; ver: string; pie: string }> = {
  es: {
    titulo: 'Quién soy',
    parrafos: [
      'Soy ingeniero metalúrgico y especialista en gestión de la productividad. Empecé en mejora continua en el alto horno de Acerías Paz del Río, buscando con Minitab y Python dónde se frenaba la producción.',
      'Al mismo tiempo estudiaba desarrollo de software en el SENA, y desde entonces me dedico a las dos cosas. Hoy hago sistemas para inspección industrial, impuestos municipales y derechos humanos.',
      'Vivo en Ciudad de México, donde curso la maestría en informática del IPN, y trabajo a distancia con equipos de Colombia y España.',
    ],
    datos: [
      ['Maestría en Informática', 'IPN, México · en curso'],
      ['Especialización en Gestión de la Productividad', 'UPTC, Colombia'],
      ['Ingeniería Metalúrgica', 'UPTC, Colombia'],
      ['Desarrollo de sistemas y aplicaciones en la nube', 'SENA, Colombia'],
    ],
    ver: 'Ver la hoja de vida completa',
    pie: 'Alto horno de Acerías Paz del Río',
  },
  en: {
    titulo: 'About me',
    parrafos: [
      'I am a metallurgical engineer with a specialization in productivity management. I started in continuous improvement at the Acerías Paz del Río blast furnace, using Minitab and Python to find what was holding production back.',
      'At the same time I was studying software development at SENA, and I have done both ever since. Today I build systems for industrial inspection, municipal taxes and human rights.',
      'I live in Mexico City, where I am doing a master’s in informatics at IPN, and I work remotely with teams in Colombia and Spain.',
    ],
    datos: [
      ['Master’s in Informatics', 'IPN, Mexico · in progress'],
      ['Specialization in Productivity Management', 'UPTC, Colombia'],
      ['Metallurgical Engineering', 'UPTC, Colombia'],
      ['Systems development and cloud applications', 'SENA, Colombia'],
    ],
    ver: 'See the full resume',
    pie: 'Acerías Paz del Río blast furnace',
  },
};

export default function QuienSoy({ lang }: { lang: Idioma }) {
  const t = TEXTOS[lang];
  return (
    <section id="about" className="overflow-hidden px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto grid max-w-[76rem] items-center gap-14 lg:grid-cols-[1fr_0.8fr] lg:gap-20">
        <div className="max-w-xl">
          <h2 data-revela>{t.titulo}</h2>
          <div data-revela className="mt-6 space-y-4 text-lg leading-relaxed text-gray-300">
            {t.parrafos.map((p) => <p key={p}>{p}</p>)}
          </div>
          <dl data-revela className="mt-8 border-b border-white/15">
            {t.datos.map(([que, donde]) => (
              <div key={que} className="flex flex-col gap-x-6 border-t border-white/15 py-2.5 text-[15px] sm:flex-row sm:justify-between">
                <dt className="font-semibold">{que}</dt>
                <dd className="text-gray-400 sm:text-right">{donde}</dd>
              </div>
            ))}
          </dl>
          <Enlace a={{ pagina: 'resume' }} className="group mt-6 inline-flex items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline">
            {t.ver}
            <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
          </Enlace>
        </div>

        <div data-revela className="relative mx-auto w-full max-w-md pb-16 sm:pb-20 lg:ml-auto lg:mr-0">
          <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-gray-800 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.55)]">
            <img src="/sobre-mi.webp" alt="Diego Hernández" loading="lazy" className="deriva absolute inset-x-0 -top-[7%] h-[114%] w-full object-cover object-[50%_30%]" />
          </div>
          <figure className="absolute -left-3 bottom-0 w-[58%] sm:-left-14 sm:w-[62%]">
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border-4 border-[#05070f] shadow-[0_24px_50px_-20px_rgba(0,0,0,0.6)]">
              <img src="/experiencia/paz-del-rio/6.webp" alt="" loading="lazy" className="deriva deriva-inversa absolute inset-x-0 -top-[10%] h-[120%] w-full object-cover" />
            </div>
            <figcaption className="mt-1.5 pl-1 text-xs text-gray-400">{t.pie}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
