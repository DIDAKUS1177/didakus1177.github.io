import Enlace from './Enlace';
import { LogoDidakus } from './Marca';
import { CORREO, LINKEDIN, enlaceCorreo } from './contacto';
import type { Idioma, Lugar } from './rutas';

const PAGINAS: { a: Lugar; es: string; en: string }[] = [
  { a: { pagina: 'projects' }, es: 'Proyectos', en: 'Projects' },
  { a: { pagina: 'resume' }, es: 'Currículum', en: 'Resume' },
  { a: { pagina: 'mapas' }, es: 'Mapas', en: 'Maps' },
  { a: { pagina: 'datalab' }, es: 'Data Lab', en: 'Data Lab' },
  { a: { pagina: 'notas' }, es: 'Notas técnicas', en: 'Technical notes' },
  { a: { pagina: 'horno' }, es: 'Juego del alto horno', en: 'Blast furnace game' },
  { a: { pagina: 'nave' }, es: 'Juego de la nave', en: 'Spaceship game' },
];

export default function Pie({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  const enlace = 'hover:text-brand transition-colors';
  return (
    <footer className="border-t border-white/10 px-5 pb-24 pt-10 text-sm text-gray-400 sm:px-8 sm:pb-10 print:hidden">
      <div className="mx-auto flex max-w-[76rem] flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <Enlace a={{ pagina: 'home' }} aria-label={es ? 'Didakus, ir al inicio' : 'Didakus, go to home'}>
          <LogoDidakus className="h-11 w-auto" />
        </Enlace>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 font-medium">
          {PAGINAS.map((p) => <li key={p.es}><Enlace a={p.a} className={enlace}>{p[lang]}</Enlace></li>)}
          <li><a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className={enlace}>LinkedIn</a></li>
          <li><a href={enlaceCorreo(es ? 'Consulta desde tu portafolio' : 'Inquiry from your portfolio')} className={enlace}>{CORREO}</a></li>
        </ul>
        <p>© 2026 Diego Hernández · {es ? 'Ciudad de México' : 'Mexico City'}</p>
      </div>
    </footer>
  );
}
