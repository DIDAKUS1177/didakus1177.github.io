import Enlace from './Enlace';
import { LogoDidakus } from './Marca';
import { CORREO, LINKEDIN, enlaceCorreo } from './contacto';
import { GRUPOS } from './queHacer';
import type { Idioma } from './rutas';

export default function Pie({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const enlace = 'hover:text-brand transition-colors';
  return (
    <footer className="border-t border-white/10 px-5 pb-24 pt-10 text-sm text-gray-400 sm:px-8 sm:pb-10 print:hidden">
      <div className="mx-auto max-w-[76rem]">
        <div className="flex flex-col gap-9 lg:flex-row lg:justify-between lg:gap-16">
          <Enlace a={{ pagina: 'home' }} aria-label={es ? 'Didakus, ir al inicio' : 'Didakus, go to home'} className="w-fit">
            <LogoDidakus className="h-11 w-auto" />
          </Enlace>
          <nav aria-label={es ? 'Todas las páginas' : 'All pages'} className="grid grid-cols-2 gap-x-8 gap-y-7 sm:grid-cols-3 md:grid-cols-5">
            {GRUPOS.map((g) => (
              <div key={g.hacer.es}>
                <p className="font-semibold text-gray-200">{g.hacer[lang]}</p>
                <ul className="mt-1.5">
                  {g.destinos.map((d) => <li key={d.nombre.es}><Enlace a={d.a} className={`block py-1 ${enlace}`}>{d.nombre[lang]}</Enlace></li>)}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-9 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-white/10 pt-5">
          <p>© 2026 Diego Hernández · {es ? 'Ciudad de México' : 'Mexico City'}</p>
          <p className="flex flex-wrap gap-x-6 gap-y-2 font-medium">
            <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className={enlace}>LinkedIn</a>
            <a href={enlaceCorreo(es ? 'Consulta desde tu portafolio' : 'Inquiry from your portfolio')} className={enlace}>{CORREO}</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
