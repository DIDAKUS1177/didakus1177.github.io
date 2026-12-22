// Responde las dudas de quien contrata: cuánto cuesta, si voy a entender su negocio y
// qué pasa si desaparezco a mitad del proyecto.
import { IlustracionPaso } from '../Ilustraciones';
import type { Idioma } from '../rutas';

const PASOS: { titulo: Record<Idioma, string>; nota: Record<Idioma, string>; texto: Record<Idioma, string> }[] = [
  {
    titulo: { es: 'Diagnóstico', en: 'Diagnostic' },
    nota: { es: 'Gratis, 15 minutos', en: 'Free, 15 minutes' },
    texto: {
      es: 'Me cuentas qué te está costando tiempo o dinero. Te digo si tiene solución, por dónde empezaría y si soy la persona indicada. Si no lo soy, te lo digo.',
      en: 'You tell me what is costing you time or money. I tell you whether it has a solution, where I would start, and whether I am the right person. If I am not, I will say so.',
    },
  },
  {
    titulo: { es: 'Propuesta', en: 'Proposal' },
    nota: { es: 'Por escrito', en: 'In writing' },
    texto: {
      es: 'Alcance, tiempo y precio cerrados antes de empezar. Sabes exactamente qué recibes y cuánto cuesta.',
      en: 'Scope, timeline and price agreed before starting. You know exactly what you get and what it costs.',
    },
  },
  {
    titulo: { es: 'Construcción', en: 'Build' },
    nota: { es: 'Con entregas parciales', en: 'With partial deliveries' },
    texto: {
      es: 'Vas viendo y probando avances durante el proceso. Si algo no va por buen camino, lo corregimos a tiempo.',
      en: 'You see and try real progress along the way. If something is off track, we correct it in time.',
    },
  },
  {
    titulo: { es: 'Entrega y acompañamiento', en: 'Handover and support' },
    nota: { es: 'Sin dependencia', en: 'No lock-in' },
    texto: {
      es: 'Capacito a tu equipo y entrego la documentación. El sistema queda funcionando sin que dependas de mí para operarlo.',
      en: 'I train your team and hand over the documentation. The system keeps running without depending on me to operate it.',
    },
  },
];

export default function ComoTrabajo({ lang }: { lang: Idioma }) {
  const es = lang === 'es';
  return (
    <section id="process" className="px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-[76rem]">
        <h2 data-revela>{es ? 'Cómo trabajo' : 'How I work'}</h2>
        <p data-revela className="mt-3 max-w-2xl text-lg text-gray-400">
          {es ? 'Lo que pasa desde que me escribes hasta que el sistema queda funcionando.' : 'What happens from the moment you write to me until the system is up and running.'}
        </p>
        <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
          {PASOS.map((p, i) => (
            <li key={p.titulo.es} data-revela className="flex flex-col border-t border-white/20 pt-4">
              <div className="rounded-2xl border border-brand/10 bg-brand/[0.06] px-3 py-4"><IlustracionPaso n={i} /></div>
              <h3 className="mt-5 font-display text-[1.7rem] leading-tight"><span className="text-brand">{i + 1}.</span> {p.titulo[lang]}</h3>
              <p className="mt-0.5 text-sm font-semibold text-brand">{p.nota[lang]}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-gray-400">{p.texto[lang]}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
