// Lo que hago, en cuatro servicios. En computador la lista queda a la izquierda y el
// detalle a la derecha; en celular cada uno se abre debajo de su nombre.
import { useId, useState } from 'react';
import { ArrowRight, Check, Plus } from 'lucide-react';
import Enlace from '../Enlace';
import type { Idioma } from '../rutas';
import { DIAGRAMAS, type Diagrama } from './diagramas';

type Texto = Record<Idioma, string>;
type Servicio = { id: Diagrama; titulo: Texto; texto: Texto; incluye: Record<Idioma, string[]>; con: string; prueba: Texto; proyecto: string };

const SERVICIOS: Servicio[] = [
  {
    id: 'sistemas',
    titulo: { es: 'Aplicaciones y sistemas a la medida', en: 'Custom apps and systems' },
    texto: {
      es: 'El sistema que necesitas cuando lo que se vende hecho no encaja: portales de trámites, ERP y CRM por módulos, aplicaciones para el trabajo en campo.',
      en: 'The system you need when off-the-shelf software does not fit: service portals, modular ERP and CRM, apps for field work.',
    },
    incluye: {
      es: [
        'Interfaz, servidor, base de datos y publicación en la nube',
        'Captura desde el celular, con fotos y firma, aunque no haya señal',
        'Usuarios, permisos y registro de quién hizo qué',
        'Conexión con lo que ya usas y con pagos en línea',
      ],
      en: [
        'Interface, backend, database and cloud deployment',
        'Phone capture with photos and signature, even with no signal',
        'Users, permissions and a record of who did what',
        'Integration with what you already use and with online payments',
      ],
    },
    con: 'React · Python · PHP · SQL · AppSheet',
    prueba: { es: 'Portal tributario municipal', en: 'Municipal tax portal' },
    proyecto: 'proyecto-6',
  },
  {
    id: 'informes',
    titulo: { es: 'Informes y procesos automáticos', en: 'Automatic reports and processes' },
    texto: {
      es: 'Lo que hoy se copia y se pega queda en un botón. El informe sale con tu plantilla y los avisos se mandan solos.',
      en: 'What today is copied and pasted becomes one button. The report comes out in your template and the notifications send themselves.',
    },
    incluye: {
      es: [
        'Informes en Excel, PDF, Word o PowerPoint con tu formato',
        'Lectura de datos desde PDF, correos y formularios',
        'Aprobaciones por niveles y avisos por correo o WhatsApp',
        'Asistentes de IA que consultan tus documentos y redactan borradores',
      ],
      en: [
        'Excel, PDF, Word or PowerPoint reports in your format',
        'Data read from PDFs, emails and forms',
        'Multi-level approvals and email or WhatsApp notifications',
        'AI assistants that search your documents and write drafts',
      ],
    },
    con: 'Python · Apps Script · Power Automate · IA',
    prueba: { es: 'Gestor de reportes de inspección', en: 'Inspection report manager' },
    proyecto: 'proyecto-2',
  },
  {
    id: 'datos',
    titulo: { es: 'Datos, tableros y estadística', en: 'Data, dashboards and statistics' },
    texto: {
      es: 'Saco la información de los archivos sueltos, la llevo a una sola base de datos y la pongo en un tablero que responde las preguntas del negocio.',
      en: 'I take the information out of scattered files, move it into a single database and put it in a dashboard that answers the business questions.',
    },
    incluye: {
      es: [
        'Paso de Excel y Sheets a una base de datos, con cargas automáticas',
        'Tableros en Power BI, Tableau o web que se actualizan solos',
        'Pareto, capacidad de proceso, cartas de control y pronósticos',
        'Capacitación para que tu equipo los mantenga',
      ],
      en: [
        'From Excel and Sheets to a database, with automatic loads',
        'Power BI, Tableau or web dashboards that refresh themselves',
        'Pareto, process capability, control charts and forecasts',
        'Training so your team can maintain them',
      ],
    },
    con: 'Power BI · Tableau · PostgreSQL · SQL Server · R',
    prueba: { es: 'BHR Country Risk Compass', en: 'BHR Country Risk Compass' },
    proyecto: 'proyecto-3',
  },
  {
    id: 'calidad',
    titulo: { es: 'Calidad e integridad de activos', en: 'Quality and asset integrity' },
    texto: {
      es: 'La parte de ingeniería: auditorías internas, documentación del sistema de gestión e inspección de equipos y tuberías bajo norma.',
      en: 'The engineering side: internal audits, management system documentation, and inspection of equipment and piping under standards.',
    },
    incluye: {
      es: [
        'Auditorías internas ISO 9001 e ISO 17025',
        'Inspección basada en riesgo, API 580 y 581',
        'Integridad de tuberías, API 570',
        'Documentos, indicadores y análisis de causa raíz',
      ],
      en: [
        'ISO 9001 and ISO 17025 internal audits',
        'Risk-based inspection, API 580 and 581',
        'Piping integrity, API 570',
        'Documents, indicators and root cause analysis',
      ],
    },
    con: 'API 580 · 581 · 570 · ISO 9001 · ISO 17025 · Minitab',
    prueba: { es: 'Programa API 581 en Python', en: 'API 581 program in Python' },
    proyecto: 'proyecto-2',
  },
];

export default function Servicios({ lang }: { lang: Idioma }) {
  const [abierto, setAbierto] = useState(0);
  const base = useId();
  const es = lang === 'es';

  return (
    <section id="solutions" className="px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-[76rem]">
        <h2 data-revela>{es ? 'Lo que puedo hacer por ti' : 'What I can do for you'}</h2>
        <p data-revela className="mt-3 max-w-2xl text-lg text-gray-400">
          {es
            ? 'Acompaño el problema desde el diagnóstico hasta que la solución queda funcionando y tu equipo sabe usarla.'
            : 'I stay with the problem from diagnosis until the solution is running and your team knows how to use it.'}
        </p>

        <div data-revela className="mt-10 lg:mt-14 lg:grid lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:grid-rows-[repeat(4,auto)_1fr] lg:gap-x-14">
          {SERVICIOS.map((s, i) => {
            const activo = i === abierto;
            const Dibujo = DIAGRAMAS[s.id];
            return (
              <div key={s.id} className="border-t border-white/15 last:border-b lg:contents">
                <h3 className="lg:col-start-1 lg:border-t lg:border-white/15" style={{ gridRowStart: i + 1 }}>
                  <button
                    type="button"
                    id={`${base}-b${i}`}
                    aria-expanded={activo}
                    aria-controls={`${base}-p${i}`}
                    onClick={() => setAbierto(activo && !window.matchMedia('(min-width: 1024px)').matches ? -1 : i)}
                    className={`group flex w-full items-center justify-between gap-4 py-5 text-left font-display text-[1.65rem] leading-[1.1] transition-colors lg:py-6 lg:text-[2rem] ${activo ? 'text-brand' : 'hover:text-brand'}`}
                  >
                    {s.titulo[lang]}
                    <Plus size={22} strokeWidth={1.5} className={`shrink-0 transition-transform duration-300 lg:hidden ${activo ? 'rotate-45' : ''}`} />
                    <ArrowRight size={22} strokeWidth={1.5} className={`hidden shrink-0 transition-[translate,opacity] duration-300 lg:block ${activo ? '' : '-translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-60'}`} />
                  </button>
                </h3>
                <div
                  id={`${base}-p${i}`}
                  role="region"
                  aria-labelledby={`${base}-b${i}`}
                  hidden={!activo}
                  className="entra pb-8 lg:col-start-2 lg:row-start-1 lg:row-end-6 lg:pb-0"
                >
                  <div className="glass rounded-3xl p-5 sm:p-8">
                    <Dibujo lang={lang} />
                    <p className="mt-6 text-[17px] leading-relaxed text-gray-200">{s.texto[lang]}</p>
                    <ul className="mt-5 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
                      {s.incluye[lang].map((x) => (
                        <li key={x} className="flex gap-2.5 text-[15px] leading-snug text-gray-400">
                          <Check size={17} className="mt-0.5 shrink-0 text-brand" />
                          {x}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-white/10 pt-4 text-sm">
                      <span className="text-gray-400">{s.con}</span>
                      <Enlace a={{ pagina: 'projects', ancla: s.proyecto }} className="group inline-flex min-h-7 items-center gap-1.5 font-semibold text-brand hover:underline underline-offset-4">
                        {es ? 'Ejemplo: ' : 'Example: '}{s.prueba[lang]}
                        <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                      </Enlace>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          <span aria-hidden="true" className="hidden border-t border-white/15 lg:col-start-1 lg:row-start-5 lg:block" />
        </div>
      </div>
    </section>
  );
}
