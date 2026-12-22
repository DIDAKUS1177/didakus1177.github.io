// La hoja de vida: primero lo que hace, dónde ha trabajado y qué estudió; los cursos van
// al final, con los de más peso a la vista. El PDF que se descarga trae lo mismo, resumido.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Papa from 'papaparse';
import { ArrowRight, ArrowUpRight, ChevronDown, Download, Linkedin, Mail, MapPin, Search } from 'lucide-react';
import { BotonWhatsapp } from './BotonWhatsapp';
import Cierre from './Cierre';
import Enlace from './Enlace';
import { CORREO, LINEAS, LINKEDIN, MENSAJES, enlaceCorreo } from './contacto';
import CURSOS_LOCALES from './data/curriculum.json';
import type { Vista } from './paginas';
import Capturas from './proyectos/Capturas';
import type { Idioma, Lugar } from './rutas';
import { useRevelar } from './useRevelar';

type Texto = Record<Idioma, string>;
type Curso = { id: string; topic: string; institute: string; type: string; name: string; hours: string; year: string; month: string };

const CV_PDF = '/Diego_Hernandez_Blanco_Hoja_de_Vida.pdf';

// --- Cursos --------------------------------------------------------------------------
const HOJA_CSV = import.meta.env.VITE_CURRICULUM_SHEET_CSV_URL as string | undefined;

/** Los nombres de la hoja de cálculo vienen en mayúsculas y con el prefijo del SENA. */
const legible = (nombre: string) => {
  const sin = nombre.replace(/^(COMPLEMENTARIA VIRTUAL|CURSO ESPECIAL) EN /i, '').trim();
  return sin === sin.toUpperCase() ? sin.charAt(0) + sin.slice(1).toLowerCase() : sin;
};

/** Los cursos salen de una hoja de Google publicada como CSV, si está configurada; si no, de data/curriculum.json. */
function useCursos() {
  const [cursos, setCursos] = useState(CURSOS_LOCALES as Curso[]);
  useEffect(() => {
    if (!HOJA_CSV) return;
    let vivo = true;
    fetch(HOJA_CSV)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((texto) => {
        const { data } = Papa.parse<Curso>(texto, { header: true, skipEmptyLines: true });
        if (vivo && data.length) setCursos(data.map((c) => ({ ...c, name: legible(c.name) })));
      })
      .catch((e) => console.warn('No se pudo leer la hoja de cursos; se usa la copia local.', e));
    return () => { vivo = false; };
  }, []);
  return cursos;
}

// Los que más dicen para el trabajo que busca
const DESTACADOS: { nombre: Texto; donde: string; horas: number; ano: number }[] = [
  { nombre: { es: 'Auditor interno integral ISO 9001', en: 'ISO 9001 integrated internal auditor' }, donde: 'UPTC', horas: 32, ano: 2024 },
  { nombre: { es: 'Bases para analítica y ciencia de datos', en: 'Foundations of analytics and data science' }, donde: 'Platzi', horas: 40, ano: 2025 },
  { nombre: { es: 'Calidad del software en el proceso de desarrollo', en: 'Software quality in the development process' }, donde: 'SENA', horas: 40, ano: 2023 },
  { nombre: { es: 'Códigos y normas de soldadura', en: 'Welding codes and standards' }, donde: 'SENA', horas: 40, ano: 2022 },
  { nombre: { es: 'Bases de datos con SQL', en: 'Databases with SQL' }, donde: 'Platzi', horas: 24, ano: 2025 },
  { nombre: { es: 'Power BI', en: 'Power BI' }, donde: 'Platzi', horas: 17, ano: 2025 },
  { nombre: { es: 'Aplicaciones sin código con AppSheet', en: 'No-code apps with AppSheet' }, donde: 'Platzi', horas: 17, ano: 2025 },
  { nombre: { es: 'Trabajo en alturas, trabajador autorizado', en: 'Authorized worker for work at heights' }, donde: 'SENA', horas: 32, ano: 2022 },
];

// --- Experiencia -----------------------------------------------------------------------
type Cargo = {
  id: string; cargo: Texto; donde: string; cuando: Texto; hechos: Record<Idioma, string[]>;
  /** Cuántas fotos hay en public/experiencia/{id}/ (1.webp, 2.webp…). */
  fotos?: number;
  proyecto?: Lugar;
};
const EXPERIENCIA: Cargo[] = [
  {
    id: 'erpsoft',
    cargo: { es: 'Desarrollador de software PHP (prestación de servicios)', en: 'PHP software developer (contractor)' },
    donde: 'ERPSOFT S.A.S.',
    cuando: { es: 'Mar 2026 – hoy', en: 'Mar 2026 – present' },
    hechos: {
      es: [
        'Desarrollo en PHP y SQL Server el sistema con el que Paipa, Guateque, Macanal y Sutatenza reciben la declaración de Industria y Comercio (ICA), la retención y la autorretención, con el formulario firmado en PDF.',
        'Pagos en línea con Wompi y PSE, pago manual con cálculo de intereses, recaudo por documento e informes.',
        'Portal para pagar el predial en Paipa, Guateque, Sutatenza, La Capilla y Santa Rosa de Viterbo: consulta, factura con código de barras, PSE en cuatro municipios y paz y salvo con firma en Paipa.',
        'Mantengo y amplío el sistema con el que esas cinco alcaldías liquidan y recaudan el predial (Laravel y SQL Server): informes en Excel y PDF, permisos y carga de resoluciones catastrales del IGAC.',
      ],
      en: [
        'I develop in PHP and SQL Server the system Paipa, Guateque, Macanal and Sutatenza use to receive business tax (ICA), withholding and self-withholding returns, with the signed PDF form.',
        'Online payments with Wompi and PSE, manual payment with interest calculation, collection by document and reports.',
        'Property tax payment portal for Paipa, Guateque, Sutatenza, La Capilla and Santa Rosa de Viterbo: lookup, barcoded invoice, PSE in four municipalities and a signed clearance certificate in Paipa.',
        'I maintain and extend the system those five municipalities use to assess and collect property tax (Laravel and SQL Server): Excel and PDF reports, permissions and loading of IGAC cadastral resolutions.',
      ],
    },
    proyecto: { pagina: 'projects', ancla: 'proyecto-6' },
  },
  {
    id: 'ademincol',
    cargo: { es: 'Ingeniero desarrollador, integridad de activos', en: 'Developer engineer, asset integrity' },
    donde: 'ADEMINCOL',
    cuando: { es: 'Jul 2024 – hoy', en: 'Jul 2024 – present' },
    hechos: {
      es: [
        'Integridad de activos industriales con las normas API 570, 580 y 581, y ASME.',
        'Integré 20 aplicaciones móviles de inspección en una plataforma propia (FastAPI, PostgreSQL y React) que genera los informes técnicos en Excel y PDF.',
        'Pasé a Python el programa de inspección basada en riesgo (API 581) y lo validé en 433 de 433 variables contra el caso de referencia.',
        'Tableros en Power BI para ver los riesgos y planear con ellos la inspección.',
      ],
      en: [
        'Industrial asset integrity under API 570, 580 and 581, and ASME.',
        'I integrated 20 mobile inspection apps into an in-house platform (FastAPI, PostgreSQL and React) that generates the technical reports in Excel and PDF.',
        'I moved the risk-based inspection program (API 581) to Python and validated it on 433 of 433 variables against the reference case.',
        'Power BI dashboards to see the risks and plan inspections around them.',
      ],
    },
  },
  {
    id: 'bhr',
    cargo: { es: 'Desarrollador de software y analista de datos', en: 'Software developer and data analyst' },
    donde: 'Business and Human Rights (BHR)',
    cuando: { es: 'Por proyecto', en: 'Project-based' },
    hechos: {
      es: [
        'Plataforma para evaluar la debida diligencia de proveedores de café (React, Express, PostgreSQL y Google Cloud). Amplié su evaluación de madurez en derechos humanos con la parte ambiental.',
        'Encuestas a trabajadores del café en México (Chiapas y Veracruz) y Colombia (Huila y Risaralda). Para México hice la app de campo sin internet, el manual de encuestadores y el tablero de control de calidad.',
        'Country Risk Compass: riesgo país en derechos humanos con 194 países, 16 indicadores e informes en PDF a la medida.',
      ],
      en: [
        'Platform to assess the due diligence of coffee suppliers (React, Express, PostgreSQL and Google Cloud). I extended its human rights maturity assessment with the environmental side.',
        'Surveys of coffee workers in Mexico (Chiapas and Veracruz) and Colombia (Huila and Risaralda). For Mexico I built the offline field app, the enumerator manual and the quality-control dashboard.',
        'Country Risk Compass: human rights country risk with 194 countries, 16 indicators and custom PDF reports.',
      ],
    },
    proyecto: { pagina: 'projects', ancla: 'proyecto-1' },
  },
  {
    id: 'ccd-uptc',
    cargo: { es: 'Gestor de proyectos y procesos (prestación de servicios)', en: 'Project and process manager (contractor)' },
    donde: 'Cámara de Comercio de Duitama · UPTC',
    cuando: { es: 'Sep 2025 – Feb 2026', en: 'Sep 2025 – Feb 2026' },
    hechos: {
      es: [
        'Reorganicé y estandaricé los procesos operativos entre las dos instituciones, y con eso mejoraron los tiempos de respuesta.',
        'Llevé los proyectos conjuntos con metodologías ágiles, cuidando cronogramas y entregas.',
        'Hice los tableros e indicadores para seguir en tiempo real los proyectos a mi cargo.',
      ],
      en: [
        'I reorganized and standardized the operating processes between the two institutions, which improved response times.',
        'I ran the joint projects with agile methods, keeping track of schedules and deliverables.',
        'I built the dashboards and indicators to follow my projects in real time.',
      ],
    },
  },
  {
    id: 'laboratorio',
    cargo: { es: 'Auditor de calidad y procesos', en: 'Quality and process auditor' },
    donde: 'Laboratorio de Pruebas Electromecánicas',
    cuando: { es: 'Feb – Abr 2024', en: 'Feb – Apr 2024' },
    hechos: {
      es: [
        'Auditorías internas con las normas ISO 17025 e ISO 9001, y mejoras al sistema de gestión documental.',
        'Controles en Power BI para seguir los indicadores de calidad en tiempo real.',
      ],
      en: [
        'Internal audits under ISO 17025 and ISO 9001, and improvements to the document management system.',
        'Power BI controls to follow the quality indicators in real time.',
      ],
    },
  },
  {
    id: 'paz-del-rio',
    cargo: { es: 'Ingeniero de mejora continua, alto horno', en: 'Continuous improvement engineer, blast furnace' },
    donde: 'Acerías Paz del Río',
    cuando: { es: 'Ene – Dic 2023', en: 'Jan – Dec 2023' },
    hechos: {
      es: [
        'Proyectos de mejora continua con Minitab y Python para encontrar y quitar los cuellos de botella de producción.',
        'Herramientas de control en Power BI y Excel para ver cómo iba la operación y decidir con datos.',
        'Apoyé la implementación y el mantenimiento de los sistemas de gestión integral (Hitch) bajo normas ISO.',
      ],
      en: [
        'Continuous improvement projects with Minitab and Python to find and remove production bottlenecks.',
        'Control tools in Power BI and Excel to see how the operation was running and decide with data.',
        'I supported the implementation and upkeep of the integrated management systems (Hitch) under ISO standards.',
      ],
    },
    fotos: 7,
    proyecto: { pagina: 'projects', ancla: 'proyecto-4' },
  },
];

// --- Formación --------------------------------------------------------------------------
const FORMACION: { logo: string; titulo: Texto; donde: string; cuando: string; estado?: Texto; temas: Texto }[] = [
  {
    logo: 'ipn',
    titulo: { es: 'Maestría en Informática', en: 'Master’s in Informatics' },
    donde: 'Instituto Politécnico Nacional (IPN), México',
    cuando: '2026 – 2028',
    estado: { es: 'En curso', en: 'In progress' },
    temas: { es: 'Investigación aplicada, sistemas inteligentes, ingeniería de software y datos a gran escala.', en: 'Applied research, intelligent systems, software engineering and large-scale data.' },
  },
  {
    logo: 'sena',
    titulo: { es: 'Tecnólogo en Aplicaciones para Cloud', en: 'Technologist in Cloud Applications' },
    donde: 'SENA, Colombia',
    cuando: '2025 – 2026',
    estado: { es: 'En certificación', en: 'Awaiting certification' },
    temas: { es: 'Contenedores y Docker, servicios administrados, integración continua y despliegue en la nube.', en: 'Containers and Docker, managed services, continuous integration and cloud deployment.' },
  },
  {
    logo: 'uptc',
    titulo: { es: 'Especialización en Gestión de la Productividad y Mejoramiento Continuo', en: 'Postgraduate specialization in Productivity Management and Continuous Improvement' },
    donde: 'Universidad Pedagógica y Tecnológica de Colombia (UPTC)',
    cuando: '2023 – 2024',
    temas: { es: 'Lean Manufacturing, Six Sigma, Kaizen, medición de la productividad y estandarización de procesos.', en: 'Lean Manufacturing, Six Sigma, Kaizen, productivity measurement and process standardization.' },
  },
  {
    logo: 'sena',
    titulo: { es: 'Tecnólogo en Análisis y Desarrollo de Sistemas de Información', en: 'Technologist in Information Systems Analysis and Development' },
    donde: 'SENA, Colombia',
    cuando: '2022 – 2024',
    temas: { es: 'Análisis de requisitos, modelado de bases de datos, SQL y ciclo de vida del software.', en: 'Requirements analysis, database modeling, SQL and the software life cycle.' },
  },
  {
    logo: 'uptc',
    titulo: { es: 'Ingeniería Metalúrgica', en: 'Metallurgical Engineering' },
    donde: 'Universidad Pedagógica y Tecnológica de Colombia (UPTC)',
    cuando: '2018 – 2023',
    temas: { es: 'Siderurgia, ciencia de materiales, ensayos no destructivos e integridad de activos. Grupos de investigación INCITEMA y GIMEP.', en: 'Steelmaking, materials science, non-destructive testing and asset integrity. INCITEMA and GIMEP research groups.' },
  },
];

// Los puntajes salen de la constancia del CENLEX, que se puede verificar en el sitio del IPN
const INGLES: { que: Texto; v: number }[] = [
  { que: { es: 'Lectura', en: 'Reading' }, v: 90 },
  { que: { es: 'Escucha', en: 'Listening' }, v: 90 },
  { que: { es: 'Escritura', en: 'Writing' }, v: 90 },
  { que: { es: 'Conversación', en: 'Speaking' }, v: 65 },
];
const VERIFICAR = 'https://www.servicios.cenlexz.ipn.mx/examenes/valida';

// Sin teléfonos ni correos: son datos de otras personas y aquí los leería cualquiera
const REFERENCIAS: { nombre: string; cargo: Texto; donde?: string; linkedin?: string }[] = [
  { nombre: 'María Prandi', cargo: { es: 'Gerente general', en: 'General manager' }, donde: 'Business and Human Rights' },
  { nombre: 'Iván Numpaké', cargo: { es: 'Especialista en sostenibilidad', en: 'Sustainability specialist' }, donde: 'BHR Colombia', linkedin: 'https://www.linkedin.com/in/ivan-numpake/' },
  { nombre: 'Rocío Téllez', cargo: { es: 'Consultora especialista en calidad', en: 'Quality consultant' }, linkedin: 'https://www.linkedin.com/in/rocio-tellez-plazas-9912983aa/' },
  { nombre: 'Felipe Torres', cargo: { es: 'Especialista API, integridad de activos', en: 'API specialist, asset integrity' }, donde: 'ADEMINCOL', linkedin: 'https://www.linkedin.com/in/felipe-torres-888066268/' },
  { nombre: 'Javier Carvajal', cargo: { es: 'Coordinador de mejora continua', en: 'Continuous improvement coordinator' }, donde: 'Acerías Paz del Río' },
  { nombre: 'Carlos Falcão', cargo: { es: 'Director de alto horno', en: 'Blast furnace director' }, donde: 'Acerías Paz del Río', linkedin: 'https://www.linkedin.com/in/carlos-eduardo-falcao-de-lima-3ba44422/' },
];

const T = {
  es: {
    oficio: 'Desarrollador de software e ingeniero metalúrgico',
    lugar: 'Ciudad de México', bajar: 'Descargar en PDF', escribir: 'Escríbeme',
    perfil: 'Perfil',
    parrafos: [
      'Hago software para trabajos que todavía dependen de formatos, Excel y correos: aplicaciones de campo, informes que se arman solos, portales de pago y tableros.',
      'Soy ingeniero metalúrgico y especialista en gestión de la productividad. Empecé en el alto horno de Acerías Paz del Río y hoy desarrollo para inspección industrial, alcaldías y una consultora de derechos humanos. Vivo en Ciudad de México, donde curso la Maestría en Informática del IPN.',
    ],
    datos: [
      ['Desarrollo', 'Python y FastAPI, React, PHP y Laravel, AppSheet, Google Cloud'],
      ['Datos', 'SQL Server, PostgreSQL, Power BI, Tableau, R y Minitab'],
      ['Normas', 'API 570, 580 y 581, ASME, ISO 9001 e ISO 17025'],
    ],
    experiencia: 'Experiencia', proyecto: 'Ver el proyecto', planta: 'Alto horno de Acerías Paz del Río',
    formacion: 'Formación', cursos: 'Cursos',
    todos: (n: number) => `Ver los ${n} cursos`, menos: 'Mostrar menos', buscar: 'Buscar un curso', todas: 'Todos los temas', nada: 'Ningún curso coincide con esa búsqueda.',
    curso: 'Curso', institucion: 'Institución', horas: 'Horas', fecha: 'Fecha',
    idiomas: 'Idiomas', materna: 'Español, lengua materna', ingles: 'Inglés B1',
    inglesTexto: 'Examen del CENLEX Zacatenco (IPN) para maestría, junio de 2026. Puntaje sobre 100:', verificar: 'Verificar la constancia en el IPN',
    referencias: 'Referencias', referenciasTexto: 'Comparto sus teléfonos y correos cuando el proceso llegue a ese punto.', perfilDe: 'LinkedIn de',
    codigo: 'Este código abre el portafolio en el celular.', codigoAlt: 'Código QR del portafolio de Diego Hernández',
    cierre: '¿Buscas a alguien con este perfil?', cierreTexto: 'Cuéntame de la vacante o del proyecto. Respondo por WhatsApp o por correo.', cierreBoton: 'Hablemos',
  },
  en: {
    oficio: 'Software developer and metallurgical engineer',
    lugar: 'Mexico City', bajar: 'Download as PDF', escribir: 'Message me',
    perfil: 'Profile',
    parrafos: [
      'I build software for work that still depends on forms, spreadsheets and email: field apps, reports that write themselves, payment portals and dashboards.',
      'I am a metallurgical engineer with a specialization in productivity management. I started at the Acerías Paz del Río blast furnace and today I develop for industrial inspection, municipalities and a human rights consultancy. I live in Mexico City, where I am doing a master’s in informatics at IPN.',
    ],
    datos: [
      ['Development', 'Python and FastAPI, React, PHP and Laravel, AppSheet, Google Cloud'],
      ['Data', 'SQL Server, PostgreSQL, Power BI, Tableau, R and Minitab'],
      ['Standards', 'API 570, 580 and 581, ASME, ISO 9001 and ISO 17025'],
    ],
    experiencia: 'Experience', proyecto: 'See the project', planta: 'Acerías Paz del Río blast furnace',
    formacion: 'Education', cursos: 'Courses',
    todos: (n: number) => `See all ${n} courses`, menos: 'Show less', buscar: 'Search a course', todas: 'All topics', nada: 'No course matches that search.',
    curso: 'Course', institucion: 'Institution', horas: 'Hours', fecha: 'Date',
    idiomas: 'Languages', materna: 'Spanish, native', ingles: 'English B1',
    inglesTexto: 'CENLEX Zacatenco (IPN) exam for master’s admission, June 2026. Scores out of 100:', verificar: 'Verify the certificate at IPN',
    referencias: 'References', referenciasTexto: 'I share their phone numbers and emails when the process gets to that point.', perfilDe: 'LinkedIn of',
    codigo: 'This code opens the portfolio on your phone.', codigoAlt: 'QR code to Diego Hernández’s portfolio',
    cierre: 'Looking for someone with this profile?', cierreTexto: 'Tell me about the position or the project. I reply by WhatsApp or email.', cierreBoton: 'Let’s talk',
  },
};

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-white/15 py-12 lg:grid lg:grid-cols-[14rem_1fr] lg:gap-14 lg:py-16 print:py-6!">
      <h2 className="text-[clamp(2rem,3vw,2.6rem)]! lg:sticky lg:top-24 lg:self-start">{titulo}</h2>
      <div className="mt-6 min-w-0 lg:mt-1.5">{children}</div>
    </section>
  );
}

function Cursos({ lang }: { lang: Idioma }) {
  const t = T[lang];
  const cursos = useCursos();
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState('');
  const [tema, setTema] = useState('');
  const temas = [...new Set<string>(cursos.map((c: Curso) => c.topic))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'es'));
  const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cuando = (c: Curso) => (Number(c.year) || 0) * 12 + (Number(c.month) || 0);
  const lista = cursos
    .filter((c: Curso) => (!tema || c.topic === tema) && plano(`${c.name} ${c.institute} ${c.topic}`).includes(plano(busca.trim())))
    .sort((a, b) => cuando(b) - cuando(a));          // los más recientes primero

  return (
    <>
      <ul className="grid gap-x-10 sm:grid-cols-2">
        {DESTACADOS.map((c) => (
          <li key={c.nombre.es} className="border-b border-white/10 py-3">
            <p className="font-semibold leading-snug">{c.nombre[lang]}</p>
            <p className="text-sm text-gray-400">{c.donde} · {c.horas} h · {c.ano}</p>
          </li>
        ))}
      </ul>
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls="todos-los-cursos"
        onClick={() => setAbierto((v) => !v)}
        className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-2.5 text-sm font-semibold transition-colors hover:border-white/70 print:hidden"
      >
        {abierto ? t.menos : t.todos(cursos.length)}
        <ChevronDown size={17} className={`transition-transform ${abierto ? 'rotate-180' : ''}`} />
      </button>

      {abierto && (
        <div id="todos-los-cursos" className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">{t.buscar}</span>
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="search"
                value={busca}
                onChange={(ev) => setBusca(ev.target.value)}
                placeholder={t.buscar}
                className="w-full rounded-xl border border-white/20 bg-white/5 py-2.5 pl-10 pr-4 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/25"
              />
            </label>
            <label>
              <span className="sr-only">{t.todas}</span>
              <select
                value={tema}
                onChange={(ev) => setTema(ev.target.value)}
                className="w-full rounded-xl border border-white/20 bg-slate-900 px-4 py-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/25 sm:w-auto"
              >
                <option value="">{t.todas}</option>
                {temas.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          </div>
          {/* en celular cada fila se parte en dos renglones; los nombres están como los dan las instituciones */}
          <table className="mt-4 w-full text-left text-[15px]" lang="es">
            <thead className="max-sm:sr-only">
              <tr className="text-sm text-gray-400">
                <th className="py-2 pr-4 font-medium">{t.curso}</th>
                <th className="py-2 pr-4 font-medium">{t.institucion}</th>
                <th className="py-2 pr-4 text-right font-medium">{t.horas}</th>
                <th className="py-2 text-right font-medium">{t.fecha}</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id} className="border-t border-white/10 max-sm:flex max-sm:flex-wrap max-sm:gap-x-3 max-sm:py-2.5">
                  <td className="py-2.5 pr-4 font-medium leading-snug max-sm:w-full max-sm:p-0">{c.name}</td>
                  <td className="py-2.5 pr-4 text-gray-400 max-sm:p-0 max-sm:text-sm">{c.institute}</td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-gray-400 max-sm:p-0 max-sm:text-sm">{/^\d/.test(c.hours) ? `${c.hours} h` : ''}</td>
                  <td className="py-2.5 text-right tabular-nums text-gray-400 max-sm:p-0 max-sm:text-sm">{c.month}/{c.year}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!lista.length && <p className="py-6 text-gray-400">{t.nada}</p>}
        </div>
      )}
    </>
  );
}

const Resume: Vista = ({ lang }) => {
  const t = T[lang];
  const raiz = useRef<HTMLDivElement>(null);
  useRevelar(raiz);

  return (
    <div ref={raiz}>
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <header className="grid gap-x-14 gap-y-8 pb-14 pt-10 sm:grid-cols-[1fr_auto] sm:items-end sm:pt-14">
          <div>
            <h1 className="font-display text-[clamp(2.7rem,6.6vw,5.2rem)] leading-[0.95] tracking-[-0.015em] text-balance">Diego Alejandro Hernández Blanco</h1>
            <p className="mt-4 text-xl font-medium text-brand">{t.oficio}</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-gray-400"><MapPin size={17} />{t.lugar}</p>
            <p className="mt-3 hidden print:block">
              {CORREO} · {LINEAS.mx.texto} ({LINEAS.mx.pais[lang]}) · {LINEAS.co.texto} ({LINEAS.co.pais[lang]})
              <br />
              {LINKEDIN.replace('https://www.', '')}
            </p>
            <div data-contacto className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 print:hidden">
              <a
                href={CV_PDF}
                download="Diego_Hernandez_Blanco_Hoja_de_Vida.pdf"
                className="inline-flex items-center gap-2.5 rounded-full bg-white px-6 py-3 text-sm font-semibold text-gray-900 transition-[translate,opacity] hover:-translate-y-0.5"
              >
                <Download size={18} />
                {t.bajar}
              </a>
              <BotonWhatsapp mensaje={MENSAJES.curriculum[lang]} className="py-3!">{t.escribir}</BotonWhatsapp>
              <a href={enlaceCorreo(lang === 'es' ? 'Sobre tu hoja de vida' : 'About your resume')} className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:text-brand hover:underline"><Mail size={18} />{CORREO}</a>
              <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold underline-offset-4 hover:text-brand hover:underline"><Linkedin size={18} />LinkedIn</a>
            </div>
          </div>
          <img
            src="/profile.webp"
            alt={lang === 'es' ? 'Retrato de Diego Hernández' : 'Portrait of Diego Hernández'}
            width={700}
            height={673}
            className="aspect-[4/5] w-36 rounded-2xl object-cover object-[42%_30%] shadow-[0_30px_60px_-28px_rgba(0,0,0,0.6)] max-sm:order-first sm:w-52 lg:w-60"
          />
        </header>

        <Bloque titulo={t.perfil}>
          <div className="max-w-3xl space-y-4 text-lg leading-relaxed text-gray-200">
            {t.parrafos.map((p) => <p key={p}>{p}</p>)}
          </div>
          <dl className="mt-7 max-w-3xl">
            {t.datos.map(([que, cuales]) => (
              <div key={que} className="grid gap-x-6 border-t border-white/10 py-2.5 sm:grid-cols-[8rem_1fr]">
                <dt className="font-semibold">{que}</dt>
                <dd className="text-gray-300">{cuales}</dd>
              </div>
            ))}
          </dl>
        </Bloque>

        <Bloque titulo={t.experiencia}>
          <ol className="space-y-12">
            {EXPERIENCIA.map((e) => (
              <li key={e.id} data-revela className="grid gap-x-8 gap-y-1 md:grid-cols-[9.5rem_1fr]">
                <p className="text-[15px] text-gray-400 md:pt-1">{e.cuando[lang]}</p>
                <div className="min-w-0 max-w-3xl">
                  <h3 className="text-xl font-semibold leading-snug">{e.cargo[lang]}</h3>
                  <p className="font-medium text-brand">{e.donde}</p>
                  <ul className="mt-3 list-disc space-y-1.5 pl-4 leading-relaxed text-gray-300 marker:text-gray-400">
                    {e.hechos[lang].map((h) => <li key={h}>{h}</li>)}
                  </ul>
                  {e.fotos && <Capturas fotos={Array.from({ length: e.fotos }, (_, i) => `/experiencia/${e.id}/${i + 1}.webp`)} titulo={t.planta} lang={lang} soloTira />}
                  {e.proyecto && (
                    <Enlace a={e.proyecto} className="group mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold text-brand underline-offset-4 hover:underline print:hidden">
                      {t.proyecto}
                      <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                    </Enlace>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Bloque>

        <Bloque titulo={t.formacion}>
          <ol className="space-y-9">
            {FORMACION.map((f) => (
              <li key={f.titulo.es} data-revela className="grid gap-x-8 gap-y-1 md:grid-cols-[9.5rem_1fr]">
                <p className="text-[15px] text-gray-400 md:pt-1">
                  {f.cuando}
                  {f.estado && <span className="font-medium text-brand md:block"><span className="md:hidden"> · </span>{f.estado[lang]}</span>}
                </p>
                <div className="flex min-w-0 max-w-3xl items-start justify-between gap-6">
                  <div>
                    <h3 className="text-xl font-semibold leading-snug text-balance">{f.titulo[lang]}</h3>
                    <p className="font-medium text-brand">{f.donde}</p>
                    <p className="mt-1.5 leading-relaxed text-gray-300">{f.temas[lang]}</p>
                  </div>
                  <span className="mt-1 grid h-14 w-16 shrink-0 place-items-center rounded-lg bg-white p-1.5 ring-1 ring-black/10 max-sm:hidden">
                    <img src={`/logos/${f.logo}.png`} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </Bloque>

        <Bloque titulo={t.cursos}><Cursos lang={lang} /></Bloque>

        <Bloque titulo={t.idiomas}>
          <p className="text-xl font-semibold">{t.materna}</p>
          <p className="mt-6 text-xl font-semibold">{t.ingles}</p>
          <p className="mt-1 text-gray-300">{t.inglesTexto}</p>
          <dl className="mt-3 grid max-w-3xl grid-cols-2 gap-x-8 sm:grid-cols-4">
            {INGLES.map((p) => (
              <div key={p.que.es} className="border-t border-white/15 py-2">
                <dt className="text-sm text-gray-400">{p.que[lang]}</dt>
                <dd className="font-display text-4xl leading-none">{p.v}</dd>
              </div>
            ))}
          </dl>
          <a href={VERIFICAR} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-7 items-center gap-1 text-[15px] font-semibold text-brand underline-offset-4 hover:underline">
            {t.verificar}<ArrowUpRight size={16} />
          </a>
        </Bloque>

        <Bloque titulo={t.referencias}>
          <ul className="grid max-w-4xl gap-x-10 sm:grid-cols-2">
            {REFERENCIAS.map((r) => (
              <li key={r.nombre} className="flex items-start justify-between gap-4 border-b border-white/10 py-3">
                <p>
                  <span className="block font-semibold">{r.nombre}</span>
                  <span className="block text-[15px] leading-snug text-gray-400">{r.cargo[lang]}{r.donde && `, ${r.donde}`}</span>
                </p>
                {r.linkedin && (
                  <a href={r.linkedin} target="_blank" rel="noopener noreferrer" aria-label={`${t.perfilDe} ${r.nombre}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-gray-400 transition-colors hover:bg-white/10 hover:text-brand">
                    <Linkedin size={19} />
                  </a>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex max-w-4xl flex-wrap items-center justify-between gap-6">
            <p className="text-gray-400">{t.referenciasTexto}</p>
            {/* para mostrarla en una pantalla o impresa; en el mismo celular no sirve */}
            <div className="flex items-center gap-3 max-sm:hidden">
              <p className="max-w-36 text-right text-sm leading-snug text-gray-400">{t.codigo}</p>
              <img src="/qr-sitio.svg" alt={t.codigoAlt} width={96} height={96} loading="lazy" className="h-24 w-24 rounded-xl bg-white p-1.5 ring-1 ring-black/15" />
            </div>
          </div>
        </Bloque>
      </div>

      <Cierre lang={lang} titulo={t.cierre} texto={t.cierreTexto} mensaje={MENSAJES.curriculum[lang]} boton={t.cierreBoton} />
    </div>
  );
};
export default Resume;
