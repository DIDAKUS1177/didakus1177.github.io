/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useEffect, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { 
  Briefcase,
  BarChart3, 
  Bot, 
  Database, 
  Mail, 
  MessageCircle,
  User,
  Zap, 
  Cpu, 
  FileJson, 
  LineChart, 
  ChevronRight, 
  ChevronLeft,
  Languages,
  Linkedin,
  MapPin,
  CheckCircle2,
  ArrowRight,
  Activity,
  TrendingUp,
  Target,
  ShieldCheck,
  Lightbulb,
  Github,
  Loader2,
  Code,
  Plus,
  Sun,
  Moon,
  ChevronDown,
  ArrowUpRight,
  Pause,
  Play,
  Brain,
  Boxes,
  Workflow,
  Smartphone
} from 'lucide-react';
import {
  siPython, siR, siPostgresql, siReact, siFastapi, siPhp, siDocker, siFirebase, siGooglecloud, siGooglesheets
} from 'simple-icons';
import { translations } from './translations';

// Cargados en diferido: Recharts y PapaParse pesan mas que todo el resto
// del sitio junto, y solo hacen falta al llegar a la analitica o al Data Lab.
import { SobreMi } from './SobreMi';
import { BarraPagina, BotonNave } from './BarraPagina';
import { FondoEspacial } from './FondoEspacial';
import { IlustracionPaso, NaveTrazo } from './Ilustraciones';
import { LogoDidakus, Monograma } from './Marca';
import SistemaSolar, { type FichaSistema } from './espacio3d/SistemaSolar';
import RetratoOrbital from './espacio3d/RetratoOrbital';
import MundoProyectos, { type ProyectoMundo } from './espacio3d/MundoProyectos';
import AltoHorno from './espacio3d/AltoHorno';
import Estufa from './espacio3d/Estufa';
import Espesores from './espacio3d/Espesores';
import Brujula from './espacio3d/Brujula';
import Recaudo from './espacio3d/Recaudo';
import Planeta3D from './espacio3d/Planeta3D';
import { IshikawaEscena, KpiEscena, ParetoEscena, TendenciaEscena } from './espacio3d/AnalisisEscenas';
import { planetaDeProyecto } from './espacio3d/destinos';
const Conocimiento = React.lazy(() => import('./Conocimiento').then(m => ({ default: m.Conocimiento })));
const Resume = React.lazy(() => import('./Resume').then(m => ({ default: m.Resume })));
const ParetoChartComponent = React.lazy(() => import('./charts').then(m => ({ default: m.ParetoChartComponent })));
const IshikawaDiagram = React.lazy(() => import('./charts').then(m => ({ default: m.IshikawaDiagram })));
const KpiMetaComponent = React.lazy(() => import('./charts').then(m => ({ default: m.KpiMetaComponent })));
const TrendChartComponent = React.lazy(() => import('./charts').then(m => ({ default: m.TrendChartComponent })));
const LiveDashboard = React.lazy(() => import('./charts').then(m => ({ default: m.LiveDashboard })));
const DataAnalyzer = React.lazy(() => import('./charts').then(m => ({ default: m.DataAnalyzer })));
import type { PaisMapa } from './data/mapaPaises';

// --- Translations ---

const CONTACT_WEBHOOK_URL = import.meta.env.VITE_CONTACT_WEBHOOK_URL as string | undefined;

// --- Palabra motivacional rotativa del inicio ---
const MOTIVATION = {
  es: ['INNOVAR', 'AUTOMATIZAR', 'OPTIMIZAR', 'PREDECIR', 'TRANSFORMAR'],
  en: ['INNOVATE', 'AUTOMATE', 'OPTIMIZE', 'PREDICT', 'TRANSFORM'],
};

const RotatingWord = ({ lang }: { lang: 'es' | 'en' }) => {
  const words = MOTIVATION[lang];
  const [i, setI] = useState(0);

  React.useEffect(() => {
    const timer = setInterval(() => setI((p) => (p + 1) % words.length), 2600);
    return () => clearInterval(timer);
  }, [words.length]);

  return (
    <div className="flex items-center justify-center gap-3 h-12 mb-2 overflow-hidden">
      <span className="h-px w-10 bg-brand/50" />
      <AnimatePresence mode="wait">
        <motion.span
          key={`${lang}-${i}`}
          initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -24, filter: 'blur(6px)' }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="text-2xl md:text-4xl font-black text-brand tracking-[0.2em]"
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
      <span className="h-px w-10 bg-brand/50" />
    </div>
  );
};

// --- Proyectos ---
// `shots` = número de capturas disponibles en /proyectos/{id}/{1..n}.webp
// Para añadir una imagen: colócala como el siguiente número y sube `shots`.
interface Project {
  id: string;
  shots: number;
  title: string;
  client: string;
  country: 'España' | 'México' | 'Colombia';
  city: string;
  desc: { es: string; en: string };
  tags: string[];
  url?: string; // plataforma en linea, para que se pueda comprobar que existe
}

const COUNTRIES = ['España', 'México', 'Colombia'] as const;

// Banderas dibujadas como SVG: Windows no trae los glifos de emoji de bandera
// y los renderiza como las dos letras del país ("ES" en vez de 🇪🇸).
// Banderas dibujadas en SVG (los emojis de bandera no se ven en Windows).
// Cada una declara su tamaño y su dibujo; Flag la muestra suelta y BanderaMini
// la incrusta dentro del mapa.
const BANDERAS: Record<string, { w: number; h: number; cuerpo: React.ReactNode }> = {
  'España': {
    w: 90, h: 60,
    cuerpo: (
      <>
        <rect width="90" height="60" fill="#AA151B" />
        <rect y="15" width="90" height="30" fill="#F1BF00" />
      </>
    ),
  },
  'México': {
    w: 105, h: 60,
    cuerpo: (
      <>
        <rect width="105" height="60" fill="#CE1126" />
        <rect width="70" height="60" fill="#FFFFFF" />
        <rect width="35" height="60" fill="#006847" />
        {/* Emblema simplificado: sin él se confunde con la bandera de Italia */}
        <circle cx="52.5" cy="30" r="8.5" fill="none" stroke="#8C6239" strokeWidth="1.8" />
        <path d="M46.5 28.5q6-6.5 12 0-6 5.5-12 0z" fill="#8C6239" />
      </>
    ),
  },
  'Colombia': {
    w: 90, h: 60,
    cuerpo: (
      <>
        <rect width="90" height="60" fill="#CE1126" />
        <rect width="90" height="45" fill="#003893" />
        <rect width="90" height="30" fill="#FCD116" />
      </>
    ),
  },
};

const Flag = ({ country, lang, className = 'w-9' }: { country: string; lang: 'es' | 'en'; className?: string }) => {
  const b = BANDERAS[country];
  if (!b) return null;
  const shell = `${className} inline-block rounded-[3px] ring-1 ring-black/15 dark:ring-white/25 shadow-sm align-middle`;
  return (
    <svg viewBox={`0 0 ${b.w} ${b.h}`} className={shell} role="img" aria-label={`${lang === 'es' ? 'Bandera de' : 'Flag of'} ${nombrePais(country, lang)}`}>
      {b.cuerpo}
    </svg>
  );
};

// Bandera pequeña para dentro de un <svg> (las placas del mapa), con borde fino.
const BanderaMini = ({ country, x, y, w }: { country: string; x: number; y: number; w: number }) => {
  const b = BANDERAS[country];
  if (!b) return null;
  const s = w / b.w;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <clipPath id={`bandera-${country}`}><rect width={b.w} height={b.h} rx={4 / s} /></clipPath>
      <g clipPath={`url(#bandera-${country})`}>{b.cuerpo}</g>
      <rect width={b.w} height={b.h} rx={4 / s} fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth={1 / s} />
    </g>
  );
};

const PROJECTS: Project[] = [
  {
    id: '1',
    shots: 4,
    title: 'BHR Due Diligence',
    url: 'https://fiery-airlock-499117-u7.ue.r.appspot.com/login',
    client: 'Business & Human Rights',
    country: 'España',
    city: 'Madrid',
    desc: {
      es: 'Plataforma de gestión de evaluaciones de derechos humanos y medio ambiente para cadenas de suministro. Incluye formularios multiidioma, base de datos PostgreSQL, dashboards comparativos por proveedor y país, y generación automática de informes en Word y PowerPoint asistida por IA. Diseñada para manejar grandes volúmenes de datos con despliegue en la nube.',
      en: 'Human rights and environmental due-diligence platform for supply chains. Multilingual assessment forms, PostgreSQL database, comparative dashboards by supplier and country, and AI-assisted automatic report generation in Word and PowerPoint. Built to handle large data volumes with cloud deployment.',
    },
    tags: ['PostgreSQL', 'Dashboards', 'IA Generativa', 'Cloud'],
  },
  {
    // Las capturas del AppSheet llevan tapados los nombres y las respuestas
    id: '10',
    shots: 2,
    title: 'Encuesta Café México',
    client: 'Business & Human Rights',
    country: 'México',
    city: 'Chiapas',
    desc: {
      es: 'App de campo en AppSheet para las encuestas a trabajadores del café en Chiapas y Veracruz. Los encuestadores la llenan en el celular sin conexión a internet, cada uno con su código. Para el mismo proyecto preparé el manual de encuestadores y el tablero de control de calidad con el que se sigue el avance.',
      en: 'AppSheet field app for the surveys of coffee workers in Chiapas and Veracruz. Enumerators fill it in on their phones with no internet connection, each with their own code. For the same project I prepared the enumerator manual and the quality-control dashboard used to track progress.',
    },
    tags: ['AppSheet', 'Trabajo de Campo', 'Sin Conexión', 'Control de Calidad'],
  },
  {
    id: '2',
    shots: 4,
    title: 'Gestor de Reportes de Inspección',
    client: 'ADEMINCOL',
    country: 'Colombia',
    city: 'Bogotá',
    desc: {
      es: 'Sistema integral para una empresa de inspección industrial: gestión de almacenes y equipos, control de certificados y personal, y captura de información en campo mediante aplicaciones móviles con registro fotográfico. Automatiza la generación de informes normalizados de todas las técnicas de ensayo, optimizando drásticamente los tiempos de entrega.',
      en: 'End-to-end system for an industrial inspection company: warehouse and equipment management, certificate and personnel tracking, and field data capture through mobile apps with photographic records. Automates standardized report generation across all testing techniques, drastically cutting delivery times.',
    },
    tags: ['Python', 'Bases de Datos', 'Apps de Campo', 'Automatización'],
  },
  {
    id: '3',
    shots: 2,
    title: 'BHR Country Risk Compass',
    url: 'https://bhr-risk-compass-hortifrut.web.app/',
    client: 'Repsol · Inditex',
    country: 'España',
    city: 'Madrid',
    desc: {
      es: 'Dashboard de inteligencia de riesgo país en derechos humanos, desarrollado para analizar y comparar cómo Repsol e Inditex gestionan los derechos humanos en cada territorio donde operan. Cubre 194 países y 16 indicadores de riesgo, permitiendo contrastar la exposición de cada compañía frente a sus mercados de operación.',
      en: 'Human rights country-risk intelligence dashboard, built to analyze and compare how Repsol and Inditex manage human rights across every territory where they operate. Covers 194 countries and 16 risk indicators, benchmarking each company\'s exposure against its operating markets.',
    },
    tags: ['Análisis de Riesgo', 'Dashboards', 'Benchmarking', 'Multiempresa'],
  },
  {
    id: '4',
    shots: 4,
    title: 'Plataforma Académica Alto Horno',
    client: 'Acerías Paz del Río',
    country: 'Colombia',
    city: 'Sogamoso',
    desc: {
      es: 'Plataforma educativa con modelos 3D interactivos del alto horno: cuerpo, estufas y escoriadero. Simula los flujos de aire y gas, la fuente de aire de soplo, el sistema de carga por campanas y la salida de escoria, explicando el proceso completo de reducción. Se entregó además como aplicativo de escritorio para su despliegue sencillo en planta.',
      en: 'Educational platform with interactive 3D models of the blast furnace: body, stoves and slag runner. Simulates air and gas flows, the blast air source, the bell charging system and slag tapping, explaining the full reduction process. Also delivered as a desktop application for easy on-site deployment.',
    },
    tags: ['Blender', 'Modelado 3D', 'Python', 'App de Escritorio'],
  },
  {
    id: '5',
    shots: 4,
    title: 'KG Academy',
    url: 'https://kg-academy.vercel.app/',
    client: 'KG Gestión Integral S.A.S.',
    country: 'Colombia',
    city: 'Palmira',
    desc: {
      es: 'Plataforma académica de formación virtual en Seguridad y Salud en el Trabajo, dirigida a organizaciones. Incluye catálogo de cursos por categoría, constructor de contenido, banco de preguntas y evaluaciones diagnósticas y finales, emisión de certificados con código único y verificación pública, además de gestión de empresas, planes, roles y auditoría.',
      en: 'Virtual training platform for Occupational Health and Safety, aimed at organizations. Features a course catalog by category, content builder, question bank with diagnostic and final assessments, certificate issuing with unique codes and public verification, plus company, plan, role and audit management.',
    },
    tags: ['LMS', 'Certificación', 'Roles y Permisos', 'Full-Stack'],
  },
  {
    id: '6',
    shots: 3,
    title: 'Portal Tributario Municipal',
    url: 'https://industria-comercio-paipa.erpsoftsas.com/erpsoftsas/dist/reteicaPresentar.php',
    client: 'Alcaldía de Paipa (+3 municipios)',
    country: 'Colombia',
    city: 'Paipa',
    desc: {
      es: 'Plataforma de recaudo de impuestos municipales (Industria y Comercio, Predial y Retenciones): liquidación automática de impuestos, pagos en línea por PSE, generación de formularios oficiales en PDF con código de barras y firma digital. La solución se replicó posteriormente en tres municipios adicionales.',
      en: 'Municipal tax collection platform (Business, Property and Withholding taxes): automatic tax calculation, online PSE payments, official PDF form generation with barcodes and digital signature. The solution was later replicated across three additional municipalities.',
    },
    tags: ['GovTech', 'Pagos PSE', 'PDF + Código de Barras', 'Firma Digital'],
  },
  {
    id: '8',
    shots: 1,
    title: 'Portal de Pago del Predial',
    url: 'https://psepaipa.erpsoftsas.com/',
    client: 'Alcaldía de Paipa (+4 municipios)',
    country: 'Colombia',
    city: 'Paipa',
    desc: {
      es: 'Portal donde cada contribuyente consulta lo que deben sus predios, escoge las vigencias que va a pagar, descarga la factura con código de barras y paga por PSE sin hacer filas. Lo construí en PHP y SQL Server sobre la liquidación oficial de cada municipio. Funciona en Paipa, Guateque, Sutatenza, La Capilla y Santa Rosa de Viterbo, con pago en línea en cuatro de ellos y paz y salvo con firma en Paipa.',
      en: 'Portal where each taxpayer checks what their properties owe, picks the years to pay, downloads a barcoded invoice and pays through PSE without standing in line. I built it in PHP and SQL Server on top of each municipality\'s official tax calculation. It runs in Paipa, Guateque, Sutatenza, La Capilla and Santa Rosa de Viterbo, with online payment in four of them and a signed clearance certificate in Paipa.',
    },
    tags: ['PHP', 'SQL Server', 'Pagos PSE', 'Paz y Salvo'],
  },
  {
    id: '9',
    shots: 1,
    title: 'Gestión Predial Municipal',
    url: 'https://predialdocumentos.erpsoftsas.com/gestionmorosos/',
    client: 'Alcaldía de Paipa (+4 municipios)',
    country: 'Colombia',
    city: 'Paipa',
    desc: {
      es: 'Sistema con el que los funcionarios de Hacienda consultan predios, gestionan el cobro y llevan la fiscalización del impuesto predial. Lo mantengo y lo amplío en Laravel y SQL Server: rediseñé la interfaz y la factura oficial en PDF, y agregué informes en Excel y PDF, roles con permisos por proceso y la carga de las resoluciones catastrales del IGAC. Lo usan cinco alcaldías de Boyacá.',
      en: 'System that treasury staff use to look up properties, manage collections and run property tax audits. I maintain and extend it in Laravel and SQL Server: I redesigned the interface and the official PDF invoice, and added Excel and PDF reports, role-based permissions by process and loading of IGAC cadastral resolutions. Five municipalities in Boyacá use it.',
    },
    tags: ['Laravel', 'SQL Server', 'Informes', 'Roles y Permisos'],
  },
];

// Títulos, clientes y etiquetas en inglés. Lo que no está aquí se escribe igual.
const EN_INGLES: Record<string, string> = {
  'Encuesta Café México': 'Mexico Coffee Survey',
  'Gestor de Reportes de Inspección': 'Inspection Report Manager',
  'Plataforma Académica Alto Horno': 'Blast Furnace Learning Platform',
  'Portal Tributario Municipal': 'Municipal Tax Portal',
  'Portal de Pago del Predial': 'Property Tax Payment Portal',
  'Gestión Predial Municipal': 'Municipal Property Tax System',
  'Alcaldía de Paipa (+3 municipios)': 'Municipality of Paipa (+3 municipalities)',
  'Alcaldía de Paipa (+4 municipios)': 'Municipality of Paipa (+4 municipalities)',
  'IA Generativa': 'Generative AI',
  'Trabajo de Campo': 'Fieldwork',
  'Sin Conexión': 'Offline',
  'Control de Calidad': 'Quality Control',
  'Bases de Datos': 'Databases',
  'Apps de Campo': 'Field Apps',
  'Automatización': 'Automation',
  'Análisis de Riesgo': 'Risk Analysis',
  'Multiempresa': 'Multi-company',
  'Modelado 3D': '3D Modeling',
  'App de Escritorio': 'Desktop App',
  'Certificación': 'Certification',
  'Roles y Permisos': 'Roles & Permissions',
  'Pagos PSE': 'PSE Payments',
  'PDF + Código de Barras': 'PDF + Barcode',
  'Firma Digital': 'Digital Signature',
  'Paz y Salvo': 'Tax Clearance',
  'Informes': 'Reports',
};
const enIdioma = (texto: string, lang: 'es' | 'en') => (lang === 'es' ? texto : EN_INGLES[texto] ?? texto);

// Carrusel que va pasando las capturas de cada proyecto automáticamente.
const ProjectCarousel = ({ project, lang }: { project: Project; lang: 'es' | 'en' }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const es = lang === 'es';

  React.useEffect(() => {
    if (project.shots < 2 || paused) return;
    const timer = setInterval(() => {
      // con las animaciones en pausa la captura se queda quieta
      if (document.documentElement.dataset.movimiento === 'off') return;
      setIndex((prev) => (prev + 1) % project.shots);
    }, 3500);
    return () => clearInterval(timer);
  }, [project.shots, paused]);

  const go = (dir: number) =>
    setIndex((prev) => (prev + dir + project.shots) % project.shots);

  if (project.shots === 0) {
    return (
      <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-gray-100 dark:bg-white/[0.03] border border-gray-200 dark:border-white/10 flex items-center justify-center">
        <div className="text-center px-6">
          <Lightbulb className="text-brand/40 mx-auto mb-3" size={40} />
          <p className="text-xs text-gray-500 dark:text-gray-500 uppercase tracking-widest font-bold">{es ? 'Capturas próximamente' : 'Screenshots coming soon'}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-gray-200 dark:bg-black/40 border border-gray-200 dark:border-white/10 group/carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Todas las capturas quedan montadas y sólo cambia la opacidad por CSS.
          Con AnimatePresence las imágenes se acumulaban y podían quedarse
          congeladas en opacity 0; así el cambio nunca puede fallar. */}
      {Array.from({ length: project.shots }).map((_, i) => (
        <img
          key={i}
          src={`/proyectos/${project.id}/${i + 1}.webp`}
          alt={`${enIdioma(project.title, lang)}, ${es ? 'captura' : 'screenshot'} ${i + 1}`}
          loading={i === 0 ? 'eager' : 'lazy'}
          aria-hidden={i !== index}
          className={`absolute inset-0 w-full h-full object-cover object-top transition-opacity duration-500 ease-in-out ${
            i === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {project.shots > 1 && (
        <>
          {/* Flechas semitransparentes: se marcan al pasar el mouse */}
          <button
            onClick={() => go(-1)}
            aria-label={es ? 'Captura anterior' : 'Previous screenshot'}
            className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/30 hover:bg-black/60 backdrop-blur-sm text-white/70 hover:text-white flex items-center justify-center transition-all opacity-60 group-hover/carousel:opacity-100"
          >
            <ChevronLeft size={22} />
          </button>
          <button
            onClick={() => go(1)}
            aria-label={es ? 'Captura siguiente' : 'Next screenshot'}
            className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/30 hover:bg-black/60 backdrop-blur-sm text-white/70 hover:text-white flex items-center justify-center transition-all opacity-60 group-hover/carousel:opacity-100"
          >
            <ChevronRight size={22} />
          </button>

          <div className="absolute bottom-3 right-3 z-10 px-2 py-0.5 rounded-full bg-black/40 backdrop-blur-sm text-[10px] font-bold text-white/80">
            {index + 1} / {project.shots}
          </div>

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2 z-10">
            {Array.from({ length: project.shots }).map((_, i) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                aria-label={`${es ? 'Ver captura' : 'View screenshot'} ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-6 bg-brand' : 'w-1.5 bg-white/50 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// Panel de países: reemplaza el mapa abstracto anterior, que no dejaba claro
// dónde se hicieron los proyectos.
// Coordenadas ya proyectadas (Mercator) sobre el lienzo de mapaPaises.ts.
const CITY_XY: Record<string, { x: number; y: number }> = {
  'Madrid': { x: 821.5, y: 245.3 },
  'Ciudad de México': { x: 158.8, y: 415.0 },
  'Chiapas': { x: 200.6, y: 435.3 },   // Tuxtla Gutiérrez
  'Bogotá': { x: 332.8, y: 519.9 },
  'Sogamoso': { x: 340.7, y: 512.9 },
  'Paipa': { x: 339.5, y: 512.5 },
  'Palmira': { x: 317.3, y: 528.1 },
};

// Recuadros de encuadre por región, en coordenadas del mapa.
// Los tres recuadros de pais miden lo mismo (300x210), asi que el zoom es
// identico en los tres: k = 2.67. Antes cada uno tenia su propio tamano y
// Colombia llegaba a 6.7x, donde la geometria de Natural Earth 110m (baja
// resolucion, pensada para vista mundial) se deforma y parece una mancha.
const MAP_VIEWS: Record<string, { x: number; y: number; w: number; h: number }> = {
  todos:      { x: 110, y: 200, w: 780, h: 370 },
  'España':   { x: 671, y: 140, w: 300, h: 210 },
  'México':   { x: 9,   y: 310, w: 300, h: 210 },
  'Colombia': { x: 179, y: 415, w: 300, h: 210 },
};

// --- Mapa de proyectos -------------------------------------------------------
// Un contorno por país (src/data/mapaPaises.ts, Natural Earth 50m). Los tres
// países con proyectos se resaltan y se pueden tocar; el resto da contexto con
// su nombre en letra fina. Los datos se cargan solo al abrir el portafolio.
const MAPA_LON0 = -122, MAPA_LON1 = 22, MAPA_LAT0 = -30, MAPA_LAT1 = 62;
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const mapaX = (lon: number) => ((lon - MAPA_LON0) / (MAPA_LON1 - MAPA_LON0)) * 1000;
const mapaY = (lat: number) => ((mercY(MAPA_LAT1) - mercY(lat)) / (mercY(MAPA_LAT1) - mercY(MAPA_LAT0))) * 771.3;

// País del portafolio -> código ISO numérico del contorno
const ID_PAIS: Record<string, string> = { 'España': '724', 'México': '484', 'Colombia': '170' };
const REGION_DE_ID: Record<string, string> = Object.fromEntries(Object.entries(ID_PAIS).map(([r, id]) => [id, r]));
const PAIS_EN: Record<string, string> = { 'España': 'Spain', 'México': 'Mexico', 'Colombia': 'Colombia' };
const nombrePais = (c: string, lang: 'es' | 'en') => (lang === 'es' ? c : PAIS_EN[c] ?? c);

// Países con rótulo de contexto (clave: nombre en inglés de Natural Earth)
const ROTULOS: Record<string, { es: string; en: string }> = {
  'United States of America': { es: 'Estados Unidos', en: 'United States' },
  'Canada': { es: 'Canadá', en: 'Canada' },
  'Greenland': { es: 'Groenlandia', en: 'Greenland' },
  'Iceland': { es: 'Islandia', en: 'Iceland' },
  'Ireland': { es: 'Irlanda', en: 'Ireland' },
  'United Kingdom': { es: 'Reino Unido', en: 'United Kingdom' },
  'France': { es: 'Francia', en: 'France' },
  'Portugal': { es: 'Portugal', en: 'Portugal' },
  'Germany': { es: 'Alemania', en: 'Germany' },
  'Italy': { es: 'Italia', en: 'Italy' },
  'Switzerland': { es: 'Suiza', en: 'Switzerland' },
  'Belgium': { es: 'Bélgica', en: 'Belgium' },
  'Netherlands': { es: 'Países Bajos', en: 'Netherlands' },
  'Norway': { es: 'Noruega', en: 'Norway' },
  'Sweden': { es: 'Suecia', en: 'Sweden' },
  'Poland': { es: 'Polonia', en: 'Poland' },
  'Morocco': { es: 'Marruecos', en: 'Morocco' },
  'Algeria': { es: 'Argelia', en: 'Algeria' },
  'Tunisia': { es: 'Túnez', en: 'Tunisia' },
  'Libya': { es: 'Libia', en: 'Libya' },
  'Mauritania': { es: 'Mauritania', en: 'Mauritania' },
  'Mali': { es: 'Malí', en: 'Mali' },
  'Niger': { es: 'Níger', en: 'Niger' },
  'Senegal': { es: 'Senegal', en: 'Senegal' },
  'Nigeria': { es: 'Nigeria', en: 'Nigeria' },
  'Cuba': { es: 'Cuba', en: 'Cuba' },
  'Guatemala': { es: 'Guatemala', en: 'Guatemala' },
  'Honduras': { es: 'Honduras', en: 'Honduras' },
  'Nicaragua': { es: 'Nicaragua', en: 'Nicaragua' },
  'Costa Rica': { es: 'Costa Rica', en: 'Costa Rica' },
  'Panama': { es: 'Panamá', en: 'Panama' },
  'Venezuela': { es: 'Venezuela', en: 'Venezuela' },
  'Guyana': { es: 'Guyana', en: 'Guyana' },
  'Ecuador': { es: 'Ecuador', en: 'Ecuador' },
  'Peru': { es: 'Perú', en: 'Peru' },
  'Brazil': { es: 'Brasil', en: 'Brazil' },
  'Bolivia': { es: 'Bolivia', en: 'Bolivia' },
  'Paraguay': { es: 'Paraguay', en: 'Paraguay' },
  'Chile': { es: 'Chile', en: 'Chile' },
  'Argentina': { es: 'Argentina', en: 'Argentina' },
  'Uruguay': { es: 'Uruguay', en: 'Uruguay' },
  'Dominican Rep.': { es: 'Rep. Dominicana', en: 'Dominican Rep.' },
  'Haiti': { es: 'Haití', en: 'Haiti' },
  'Jamaica': { es: 'Jamaica', en: 'Jamaica' },
};

const MARES = [
  { es: 'Océano Atlántico', en: 'Atlantic Ocean', lon: -42, lat: 24 },
  { es: 'Mar Caribe', en: 'Caribbean Sea', lon: -75.5, lat: 14.6 },
  { es: 'Océano Pacífico', en: 'Pacific Ocean', lon: -112, lat: 1 },
];

const VB_W = 1000;
const VB_H = 560;

const WorldMap = ({ lang }: { lang: 'es' | 'en' }) => {
  const [region, setRegion] = useState<string>('todos');
  const [paises, setPaises] = useState<PaisMapa[] | null>(null);

  useEffect(() => {
    let vivo = true;
    import('./data/mapaPaises').then((m) => { if (vivo) setPaises(m.PAISES_MAPA); });
    return () => { vivo = false; };
  }, []);

  const view = MAP_VIEWS[region];
  const k = Math.min(VB_W / view.w, VB_H / view.h);
  const tx = VB_W / 2 - (view.x + view.w / 2) * k;
  const ty = VB_H / 2 - (view.y + view.h / 2) * k;
  const to = (p: { x: number; y: number }) => ({ x: p.x * k + tx, y: p.y * k + ty });
  const enPantalla = (p: { x: number; y: number }, margen = 14) =>
    p.x > margen && p.x < VB_W - margen && p.y > margen && p.y < VB_H - margen;
  const proyectosTxt = (n: number) =>
    `${n} ${lang === 'es' ? (n === 1 ? 'proyecto' : 'proyectos') : (n === 1 ? 'project' : 'projects')}`;

  // Vista mundial: un pin por país. Vista de país: un pin por ciudad.
  const pins =
    region === 'todos'
      ? COUNTRIES.map((c) => {
          const cities = [...new Set(PROJECTS.filter((p) => p.country === c).map((p) => p.city))];
          const pts = cities.map((n) => CITY_XY[n]).filter(Boolean);
          const avg = {
            x: pts.reduce((a, b) => a + b.x, 0) / pts.length,
            y: pts.reduce((a, b) => a + b.y, 0) / pts.length,
          };
          const n = PROJECTS.filter((p) => p.country === c).length;
          return {
            key: c,
            label: nombrePais(c, lang),
            pais: c as string | null,
            sub: proyectosTxt(n),
            ...to(avg),
            onClick: () => setRegion(c),
          };
        })
      : [...new Set(PROJECTS.filter((p) => p.country === region).map((p) => p.city))].map((city) => {
          const n = PROJECTS.filter((p) => p.city === city).length;
          return {
            key: city,
            label: city,
            pais: null as string | null,
            sub: proyectosTxt(n),
            ...to(CITY_XY[city]),
            onClick: () => {},
          };
        });

  // Colocacion de etiquetas. Paipa y Sogamoso estan a 0.4 unidades una de
  // otra en el mapa: a cualquier zoom caen sobre el mismo punto, asi que
  // ningun ajuste de "arriba o abajo" las separa. En vez de eso, cada
  // etiqueta es una placa al costado del pin y se apilan en columna,
  // unidas al pin por una linea guia.
  const ALTO_PLACA = 46;
  const SEPARACION = 8;

  const placed = [...pins]
    .sort((a, b) => a.y - b.y)
    .map((p) => {
      const anchoTexto = Math.max(p.label.length * 9.4, p.sub.length * 6.4);
      const w = Math.round(anchoTexto + 26 + (p.pais ? 38 : 0));
      // Si no cabe a la derecha, la placa se voltea al otro lado del pin.
      const cabeDerecha = p.x + 22 + w < VB_W - 12;
      return { ...p, w, lado: cabeDerecha ? 1 : -1, cy: p.y };
    });

  // Empuja hacia abajo cada placa que invada la anterior.
  for (let i = 1; i < placed.length; i++) {
    const minimo = placed[i - 1].cy + ALTO_PLACA + SEPARACION;
    if (placed[i].cy < minimo) placed[i].cy = minimo;
  }

  // Si la columna se sale por abajo, se sube el bloque completo.
  const desborde = placed.length
    ? placed[placed.length - 1].cy + ALTO_PLACA / 2 - (VB_H - 12)
    : 0;
  if (desborde > 0) placed.forEach((p) => { p.cy -= desborde; });

  // Los países con proyectos se dibujan al final para que su borde quede encima.
  const ordenados = paises
    ? [...paises].sort((a, b) => Number(!!REGION_DE_ID[a.id]) - Number(!!REGION_DE_ID[b.id]))
    : [];

  return (
    <div className="mb-20">
      {/* Selector de región */}
      <div className="flex flex-wrap justify-center gap-2 mb-6">
        <button
          onClick={() => setRegion('todos')}
          className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all ${
            region === 'todos'
              ? 'bg-brand text-white dark:text-brand-black'
              : 'bg-gray-200/70 dark:bg-white/5 text-gray-600 dark:text-gray-400 hover:bg-gray-300 dark:hover:bg-white/10'
          }`}
        >
          {lang === 'es' ? 'Ver todo' : 'View all'}
        </button>
        {COUNTRIES.map((c) => (
          <button
            key={c}
            onClick={() => setRegion(c)}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2 ${
              region === c
                ? 'bg-brand text-white dark:text-brand-black'
                : 'bg-gray-200/70 dark:bg-white/5 text-gray-600 dark:text-gray-400 hover:bg-gray-300 dark:hover:bg-white/10'
            }`}
          >
            <Flag country={c} lang={lang} className="w-5" />
            {nombrePais(c, lang)}
          </button>
        ))}
      </div>

      <div className="relative rounded-[32px] overflow-hidden border border-black/10 dark:border-white/10" style={{ background: 'var(--mapa-mar)' }}>
        <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="w-full h-auto block" role="img"
             aria-label={lang === 'es' ? 'Mapa de países donde se han realizado proyectos' : 'Map of countries where projects were delivered'}>
          {/* Tierra firme: un contorno por país, se escala con el zoom */}
          <g style={{ transform: `translate(${tx}px, ${ty}px) scale(${k})`, transition: 'transform 700ms cubic-bezier(0.4,0,0.2,1)' }}>
            {ordenados.map((p) => {
              const r = REGION_DE_ID[p.id];
              const clase = r ? `mapa-pais mapa-pais-activo${region === r ? ' mapa-pais-actual' : ''}` : 'mapa-pais';
              return (
                <path
                  key={p.id}
                  d={p.d}
                  className={clase}
                  onClick={r && region === 'todos' ? () => setRegion(r) : undefined}
                />
              );
            })}
          </g>

          {/* Nombres de mares y de países vecinos: fuera del grupo escalado, así
              mantienen su tamaño y solo aparecen cuando caben en su país. */}
          {region === 'todos' && MARES.map((m) => {
            const pos = to({ x: mapaX(m.lon), y: mapaY(m.lat) });
            return enPantalla(pos, 60) ? (
              <text key={m.es} x={pos.x} y={pos.y} textAnchor="middle" fontSize="21" fontStyle="italic"
                    letterSpacing="3" className="fill-gray-500/45 dark:fill-white/20 pointer-events-none"
                    style={{ fontFamily: 'var(--font-display)' }}>
                {m[lang]}
              </text>
            ) : null;
          })}
          {paises && paises.filter((p) => ROTULOS[p.en] && !REGION_DE_ID[p.id]).map((p) => {
            const texto = ROTULOS[p.en][lang];
            const pos = to(p);
            if (p.w * k < texto.length * 6.6 + 12 || !enPantalla(pos, 26)) return null;
            return (
              <text key={p.id} x={pos.x} y={pos.y} textAnchor="middle" fontSize="9.5" fontWeight="600"
                    letterSpacing="1.8" className="fill-gray-500/80 dark:fill-gray-400/55 pointer-events-none">
                {texto.toUpperCase()}
              </text>
            );
          })}

          {/* Vida en el océano: una ruta con un cohete que une los tres países, una
              idea que flota y un engranaje que gira. Solo en la vista mundial. */}
          {region === 'todos' && (() => {
            const pc = pins.find((p) => p.key === 'Colombia');
            const pm = pins.find((p) => p.key === 'México');
            const pe = pins.find((p) => p.key === 'España');
            if (!pc || !pm || !pe) return null;
            const ctrl = (a: { x: number; y: number }, b: { x: number; y: number }) => {
              const dx = b.x - a.x, dy = b.y - a.y;
              return `${(a.x + b.x) / 2 + dy * 0.28} ${(a.y + b.y) / 2 - dx * 0.28}`;
            };
            const d = `M ${pc.x} ${pc.y} Q ${ctrl(pc, pm)} ${pm.x} ${pm.y} Q ${ctrl(pm, pe)} ${pe.x} ${pe.y} Q ${ctrl(pe, pc)} ${pc.x} ${pc.y}`;
            const bombilla = to({ x: mapaX(-58), y: mapaY(41) });
            const engranaje = to({ x: mapaX(-24), y: mapaY(7) });
            return (
              <g className="text-brand pointer-events-none">
                <path d={d} fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.4" strokeDasharray="3 7" className="ruta-fluye" />
                <g style={{ offsetPath: `path("${d}")`, offsetRotate: 'auto', animation: 'viajarRuta 22s linear infinite' } as React.CSSProperties}>
                  <g transform="scale(0.55)"><NaveTrazo /></g>
                </g>

                <g transform={`translate(${bombilla.x} ${bombilla.y})`} opacity="0.65">
                  <g className="mapa-flota" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                    <circle r="11" fill="currentColor" fillOpacity="0.1" />
                    <path d="M-5 14h10M-3.5 19h7M0 -18v-5M-15 -12l-3-3M15 -12l3-3" />
                  </g>
                </g>

                <g transform={`translate(${engranaje.x} ${engranaje.y})`} opacity="0.55">
                  <g className="mapa-gira" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <circle r="9" fill="currentColor" fillOpacity="0.1" />
                    <circle r="3" />
                    {[0, 60, 120, 180, 240, 300].map((a) => (
                      <rect key={a} x="-2.2" y="-15" width="4.4" height="6" rx="1" transform={`rotate(${a})`} fill="currentColor" fillOpacity="0.3" />
                    ))}
                  </g>
                </g>
              </g>
            );
          })()}

          {/* Pines: fuera del grupo escalado para que no crezcan con el zoom */}
          {placed.map((p, i) => (
            <g
              key={p.key}
              onClick={p.onClick}
              className={region === 'todos' ? 'cursor-pointer' : ''}
            >
              {/* Halo que late. La animacion arranca escalonada por pin. */}
              <circle cx={p.x} cy={p.y} r="14" fill="#2563EB" opacity="0.18">
                <animate attributeName="r" values="10;20;10" dur="2.6s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.28;0;0.28" dur="2.6s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
              </circle>
              <circle cx={p.x} cy={p.y} r="6" fill="#2563EB" stroke="var(--map-halo)" strokeWidth="2.5" />

              {/* Linea guia del pin a su placa */}
              <path
                d={`M ${p.x + p.lado * 7} ${p.y} L ${p.x + p.lado * 16} ${p.cy}`}
                stroke="#2563EB" strokeWidth="1.5" opacity="0.55" fill="none"
              />

              {/* Placa: bandera (si es un país), nombre en serif y conteo */}
              <g transform={`translate(${p.x + p.lado * 16 - (p.lado < 0 ? p.w : 0)}, ${p.cy - ALTO_PLACA / 2})`}>
                <rect
                  width={p.w} height={ALTO_PLACA} rx="12"
                  className="fill-white/95 dark:fill-[#1b1d22]/95 stroke-black/15 dark:stroke-white/15"
                  strokeWidth="1"
                />
                {p.pais && <BanderaMini country={p.pais} x={12} y={(ALTO_PLACA - 20) / 2} w={30} />}
                <text
                  x={p.pais ? 52 : 14} y="21"
                  className="fill-gray-900 dark:fill-white"
                  fontSize="20"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {p.label}
                </text>
                <text x={p.pais ? 52 : 14} y="36" fill="#2563EB" fontSize="10.5" fontWeight="700" letterSpacing="1">
                  {p.sub.toUpperCase()}
                </text>
              </g>
            </g>
          ))}
        </svg>

        {/* Título de la vista de país: bandera y nombre grande en serif */}
        {region !== 'todos' && (
          <div className="absolute top-4 left-5 flex items-center gap-3 pl-3 pr-5 py-2 rounded-2xl bg-white/80 dark:bg-black/50 backdrop-blur-sm border border-black/10 dark:border-white/10 pointer-events-none">
            <Flag country={region} lang={lang} className="w-10" />
            <span className="font-display text-4xl leading-none">{nombrePais(region, lang)}</span>
          </div>
        )}

        <p className="absolute bottom-3 left-5 text-[10px] text-gray-500 dark:text-gray-500">
          {region === 'todos'
            ? (lang === 'es' ? 'Toca un país para ver sus ciudades' : 'Tap a country to see its cities')
            : (lang === 'es' ? 'Ciudades donde se ejecutaron los proyectos' : 'Cities where projects were delivered')}
        </p>
        <p className="absolute bottom-3 right-5 text-[10px] text-gray-500/80 dark:text-gray-500">Natural Earth</p>
      </div>
    </div>
  );
};


// Banda de cierre del inicio: lleva a la pagina de Proyectos.
// Antes habia una franja de cifras (proyectos / paises / certificaciones);
// se quito porque resultaba poco creible.
const CLIENT_LOGOS: { file: string; name: string }[] = [
  // { file: 'ademincol.png', name: 'ADEMINCOL' },
  // Cada logo va en public/logos/clientes/ y requiere permiso de la marca.
];

// Boton de volver compartido por las paginas internas.
export const BackButton = ({ onBack, lang }: { onBack: () => void; lang: 'es' | 'en' }) => (
  <button
    onClick={onBack}
    className="group inline-flex items-center gap-2.5 pl-3 pr-5 py-2.5 rounded-full glass border-gray-200 dark:border-white/10 hover:border-brand/50 text-sm font-bold text-gray-700 dark:text-gray-300 hover:text-brand transition-all hover:-translate-x-0.5"
  >
    <span className="w-7 h-7 rounded-full bg-brand/10 group-hover:bg-brand flex items-center justify-center transition-colors">
      <ChevronLeft size={16} className="text-brand group-hover:text-white transition-colors" />
    </span>
    {lang === 'es' ? 'Volver al portafolio' : 'Back to portfolio'}
  </button>
);

// --- Servicios ---
// Cada tarjeta se despliega para mostrar entregables concretos y herramientas,
// en vez de quedarse en una sola linea generica.
interface Service {
  icon: typeof Bot;
  title: { es: string; en: string };
  desc: { es: string; en: string };
  items: { es: string[]; en: string[] };
  tools: string[];
}

const SERVICES: Service[] = [
  {
    icon: Code,
    title: { es: 'Desarrollo Web y de Software', en: 'Web & Software Development' },
    desc: {
      es: 'Aplicaciones y portales a la medida, del diseño de la interfaz a la base de datos y la puesta en producción.',
      en: 'Custom applications and portals, from interface design to the database and going live.',
    },
    items: {
      es: [
        'Aplicaciones web completas: interfaz, servidor, base de datos y despliegue',
        'Portales de consulta y trámites para entidades públicas',
        'Plataformas internas de gestión con roles, permisos y trazabilidad',
        'Integración con sistemas existentes por API y publicación en la nube',
      ],
      en: [
        'Full web applications: interface, backend, database and deployment',
        'Public-facing portals for citizen services and procedures',
        'Internal management platforms with roles, permissions and audit trails',
        'Integration with existing systems via API and cloud deployment',
      ],
    },
    tools: ['React', 'TypeScript', 'Python', 'SQL', 'FastAPI', 'Firebase'],
  },
  {
    icon: Bot,
    title: { es: 'Agentes de IA', en: 'AI Agents' },
    desc: {
      es: 'Asistentes que leen tus propios documentos y bases de datos, y responden o redactan por ti.',
      en: 'Assistants that read your own documents and databases, then answer or draft on your behalf.',
    },
    items: {
      es: [
        'Asistentes que consultan tus manuales, informes y bases de datos internas',
        'Clasificación y extracción automática de datos desde PDF, correos y formularios',
        'Redacción automática de informes en Word y PowerPoint a partir de los resultados',
        'Integración con las herramientas que ya usa tu equipo',
      ],
      en: [
        'Assistants that query your manuals, reports and internal databases',
        'Automatic classification and extraction from PDFs, emails and forms',
        'Automatic drafting of Word and PowerPoint reports from the results',
        'Integration with the tools your team already uses',
      ],
    },
    tools: ['LLMs', 'RAG', 'Python', 'APIs'],
  },
  {
    icon: FileJson,
    title: { es: 'Automatización de Formatos', en: 'Form & Report Automation' },
    desc: {
      es: 'Del formato en papel o Excel a la captura digital en campo con generación automática del informe.',
      en: 'From paper or Excel forms to digital field capture with automatic report generation.',
    },
    items: {
      es: [
        'Captura en campo desde el celular, con fotos, firma y funcionamiento sin señal',
        'Generación del informe final en Excel o PDF con tu plantilla corporativa',
        'Consolidación de toda la información en una sola base de datos',
        'Trazabilidad de quién registró qué y cuándo',
      ],
      en: [
        'Field capture from a phone, with photos, signature and offline support',
        'Final report generated in Excel or PDF using your corporate template',
        'All information consolidated into a single database',
        'Full traceability of who recorded what and when',
      ],
    },
    tools: ['AppSheet', 'Python', 'Apps Script', 'openpyxl'],
  },
  {
    icon: BarChart3,
    title: { es: 'Business Intelligence', en: 'Business Intelligence' },
    desc: {
      es: 'Tableros que se actualizan solos y responden las preguntas que de verdad mueven el negocio.',
      en: 'Dashboards that refresh themselves and answer the questions that actually move the business.',
    },
    items: {
      es: [
        'Definición de indicadores junto con las áreas que los van a usar',
        'Modelo de datos y limpieza de las fuentes existentes',
        'Tableros en Power BI o Tableau con actualización automática',
        'Permisos por rol y capacitación al equipo para que no dependan de mí',
      ],
      en: [
        'KPI definition together with the teams that will use them',
        'Data model and cleanup of existing sources',
        'Power BI or Tableau dashboards with automatic refresh',
        'Role-based access and team training so they do not depend on me',
      ],
    },
    tools: ['Power BI', 'Tableau', 'SQL', 'DAX'],
  },
  {
    icon: Zap,
    title: { es: 'AppSheet & Power Automate', en: 'AppSheet & Power Automate' },
    desc: {
      es: 'Aplicaciones internas y flujos de aprobación sin montar un desarrollo a la medida desde cero.',
      en: 'Internal apps and approval flows without building custom software from scratch.',
    },
    items: {
      es: [
        'Aplicaciones internas para solicitudes, inventarios o inspecciones',
        'Flujos de aprobación por niveles con notificaciones automáticas',
        'Integración con Google Sheets, SharePoint, correo y WhatsApp',
        'Puesta en marcha en semanas, no en meses',
      ],
      en: [
        'Internal apps for requests, inventories or inspections',
        'Multi-level approval flows with automatic notifications',
        'Integration with Google Sheets, SharePoint, email and WhatsApp',
        'Live in weeks, not months',
      ],
    },
    tools: ['AppSheet', 'Power Automate', 'Google Workspace'],
  },
  {
    icon: Database,
    title: { es: 'Big Data & SQL', en: 'Big Data & SQL' },
    desc: {
      es: 'Sacar la información de archivos de Excel dispersos y ponerla en una base de datos que aguante.',
      en: 'Getting information out of scattered Excel files and into a database that holds up.',
    },
    items: {
      es: [
        'Diseño del modelo de datos y migración desde hojas de cálculo',
        'Procesos de carga y transformación automáticos (ETL)',
        'Optimización de consultas lentas y de reportes que tardan',
        'Respaldos, control de acceso y registro de auditoría',
      ],
      en: [
        'Data model design and migration from spreadsheets',
        'Automated load and transformation processes (ETL)',
        'Optimization of slow queries and slow reports',
        'Backups, access control and audit logging',
      ],
    },
    tools: ['PostgreSQL', 'SQL Server', 'Python', 'Docker'],
  },
  {
    icon: LineChart,
    title: { es: 'Análisis Estadístico en R', en: 'Statistical Analysis in R' },
    desc: {
      es: 'Cuando la pregunta no se responde con un promedio: estadística aplicada al proceso industrial.',
      en: 'When an average will not answer the question: statistics applied to industrial processes.',
    },
    items: {
      es: [
        'Pareto, capacidad de proceso y cartas de control',
        'Regresión y series de tiempo para proyectar comportamiento',
        'Diseño de experimentos para encontrar la causa real de un problema',
        'Modelos de riesgo bajo API 581 e integridad de activos',
      ],
      en: [
        'Pareto, process capability and control charts',
        'Regression and time series to project behavior',
        'Design of experiments to find the real root cause',
        'Risk models under API 581 and asset integrity',
      ],
    },
    tools: ['R', 'Shiny', 'Minitab', 'Python'],
  },
];

// --- Areas de servicio con diagramas ---
// Diagramas propios en SVG en vez de imagenes de internet: se adaptan al
// tema, se ven nitidos a cualquier tamaño y no dependen de licencias ajenas.
const D = {
  caja: 'fill-white dark:fill-white/[0.06] stroke-gray-300 dark:stroke-white/15',
  cajaRoja: 'fill-brand/10 stroke-brand/50',
  texto: 'fill-gray-700 dark:fill-gray-300',
  textoTenue: 'fill-gray-500',
  linea: 'stroke-gray-400 dark:stroke-white/25',
};

const Flecha = ({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) => (
  <>
    <line x1={x1} y1={y1} x2={x2 - 7} y2={y2} className={D.linea} strokeWidth="1.5" strokeDasharray="4 3" />
    <polygon points={`${x2},${y2} ${x2 - 8},${y2 - 4} ${x2 - 8},${y2 + 4}`} className="fill-brand" />
  </>
);

// `tx` escoge el texto en español o en inglés
type Tx = (es: string, en: string) => string;
const DIAGRAMS: Record<string, (tx: Tx) => React.ReactNode> = {
  // ERP / CRM: modulos -> aplicacion -> base de datos
  desarrollo: (tx) => (
    <svg viewBox="0 0 420 190" className="w-full h-auto">
      {[tx('Clientes', 'Customers'), tx('Inventario', 'Inventory'), tx('Facturación', 'Invoicing')].map((m, i) => (
        <g key={m}>
          <rect x="6" y={18 + i * 52} width="104" height="38" rx="8" className={D.caja} strokeWidth="1.5" />
          <text x="58" y={41 + i * 52} textAnchor="middle" fontSize="12" fontWeight="700" className={D.texto}>{m}</text>
        </g>
      ))}
      <Flecha x1={114} y1={95} x2={150} y2={95} />
      <rect x="152" y="52" width="112" height="86" rx="12" className={D.cajaRoja} strokeWidth="2" />
      <text x="208" y="88" textAnchor="middle" fontSize="13" fontWeight="900" className="fill-brand">ERP / CRM</text>
      <text x="208" y="106" textAnchor="middle" fontSize="10" className={D.textoTenue}>{tx('web + móvil', 'web + mobile')}</text>
      <Flecha x1={268} y1={95} x2={304} y2={95} />
      <ellipse cx="356" cy="64" rx="48" ry="12" className={D.caja} strokeWidth="1.5" />
      <path d="M308 64v62c0 6.6 21.5 12 48 12s48-5.4 48-12V64" className={D.caja} strokeWidth="1.5" />
      <text x="356" y="106" textAnchor="middle" fontSize="11" fontWeight="700" className={D.texto}>{tx('Base de datos', 'Database')}</text>
    </svg>
  ),

  // Fuentes dispersas -> proceso de carga -> almacen unico
  datos: (tx) => (
    <svg viewBox="0 0 420 190" className="w-full h-auto">
      {['Excel', 'Sheets', tx('Sensores', 'Sensors'), tx('Formularios', 'Forms')].map((m, i) => (
        <g key={m}>
          <rect x="6" y={10 + i * 44} width="92" height="32" rx="7" className={D.caja} strokeWidth="1.5" />
          <text x="52" y={30 + i * 44} textAnchor="middle" fontSize="11" fontWeight="700" className={D.texto}>{m}</text>
          <line x1="100" y1={26 + i * 44} x2="140" y2="95" className={D.linea} strokeWidth="1.2" strokeDasharray="3 3" />
        </g>
      ))}
      <polygon points="142,58 214,58 186,100 186,132 170,124 170,100" className={D.cajaRoja} strokeWidth="2" />
      <text x="178" y="84" textAnchor="middle" fontSize="11" fontWeight="900" className="fill-brand">ETL</text>
      <Flecha x1={220} y1={95} x2={258} y2={95} />
      <ellipse cx="312" cy="62" rx="52" ry="13" className={D.caja} strokeWidth="1.5" />
      <path d="M260 62v66c0 7.2 23.3 13 52 13s52-5.8 52-13V62" className={D.caja} strokeWidth="1.5" />
      <text x="312" y="106" textAnchor="middle" fontSize="11" fontWeight="700" className={D.texto}>PostgreSQL</text>
      <text x="312" y="122" textAnchor="middle" fontSize="9" className={D.textoTenue}>{tx('una sola fuente', 'a single source')}</text>
    </svg>
  ),

  // Antes: cadena manual larga. Despues: un solo paso automatico.
  automatizacion: (tx) => (
    <svg viewBox="0 0 420 190" className="w-full h-auto">
      <text x="8" y="20" fontSize="10" fontWeight="900" className={D.textoTenue}>{tx('ANTES · manual', 'BEFORE · manual')}</text>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={8 + i * 62} y="30" width="48" height="30" rx="6" className={D.caja} strokeWidth="1.4" />
          <text x={32 + i * 62} y="49" textAnchor="middle" fontSize="10" className={D.textoTenue}>{i + 1}</text>
          {i < 4 && <line x1={58 + i * 62} y1="45" x2={68 + i * 62} y2="45" className={D.linea} strokeWidth="1.4" />}
        </g>
      ))}
      <text x="330" y="49" fontSize="11" fontWeight="700" className={D.textoTenue}>3 h</text>

      <text x="8" y="104" fontSize="10" fontWeight="900" className="fill-brand">{tx('DESPUÉS · automático', 'AFTER · automatic')}</text>
      <rect x="8" y="114" width="110" height="38" rx="8" className={D.cajaRoja} strokeWidth="2" />
      <text x="63" y="138" textAnchor="middle" fontSize="11" fontWeight="900" className="fill-brand">{tx('1 clic', '1 click')}</text>
      <Flecha x1={122} y1={133} x2={160} y2={133} />
      <rect x="164" y="114" width="140" height="38" rx="8" className={D.caja} strokeWidth="1.5" />
      <text x="234" y="138" textAnchor="middle" fontSize="11" fontWeight="700" className={D.texto}>{tx('Informe generado', 'Report generated')}</text>
      <text x="330" y="138" fontSize="11" fontWeight="900" className="fill-brand">2 min</text>
    </svg>
  ),

  // Datos crudos -> indicadores -> decision
  analitica: (tx) => (
    <svg viewBox="0 0 420 190" className="w-full h-auto">
      <rect x="8" y="26" width="120" height="138" rx="10" className={D.caja} strokeWidth="1.5" />
      <text x="68" y="20" textAnchor="middle" fontSize="10" fontWeight="900" className={D.textoTenue}>{tx('DATOS CRUDOS', 'RAW DATA')}</text>
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <g key={r}>
          {[0, 1, 2].map((c) => (
            <rect key={c} x={20 + c * 34} y={38 + r * 20} width="26" height="9" rx="2"
                  className="fill-gray-300 dark:fill-white/15" />
          ))}
        </g>
      ))}
      <Flecha x1={134} y1={95} x2={168} y2={95} />

      {/* barras + tendencia */}
      <rect x="176" y="26" width="128" height="138" rx="10" className={D.caja} strokeWidth="1.5" />
      <text x="240" y="20" textAnchor="middle" fontSize="10" fontWeight="900" className="fill-brand">{tx('INDICADORES', 'INDICATORS')}</text>
      {[38, 62, 30, 76, 52].map((h, i) => (
        <rect key={i} x={190 + i * 23} y={146 - h} width="15" height={h} rx="3"
              className={i === 3 ? 'fill-brand' : 'fill-brand/35'} />
      ))}
      <polyline points="197,112 220,92 243,120 266,76 289,100" fill="none" className="stroke-blue-500" strokeWidth="2" />
      <Flecha x1={310} y1={95} x2={344} y2={95} />

      <rect x="348" y="60" width="66" height="70" rx="10" className={D.cajaRoja} strokeWidth="2" />
      <text x="381" y="88" textAnchor="middle" fontSize="11" fontWeight="900" className="fill-brand">{tx('Decisión', 'Decision')}</text>
      <text x="381" y="106" textAnchor="middle" fontSize="9" className={D.textoTenue}>{tx('con evidencia', 'with evidence')}</text>
    </svg>
  ),

  // Ciclo PDCA con las normas alrededor.
  // Los cuatro tramos van separados y con su propia punta de flecha; antes
  // era un unico arco de 270 grados y las etiquetas caian encima de el.
  calidad: (tx) => (
    <svg viewBox="0 0 420 190" className="w-full h-auto">
      {/* anillo de referencia */}
      <circle cx="132" cy="95" r="46" className={D.caja} strokeWidth="1.2" strokeDasharray="2 4" fillOpacity="0" />

      {/* cada etapa: un arco con su flecha, girando en sentido horario */}
      {[
        { d: 'M150.7 53.0 A46 46 0 0 1 174.0 76.3', f: '177.7,84.5 178.6,74.3 169.5,78.3' },
        { d: 'M174.0 113.7 A46 46 0 0 1 150.7 137.0', f: '142.5,140.7 152.7,141.6 148.7,132.5' },
        { d: 'M113.3 137.0 A46 46 0 0 1 90.0 113.7', f: '86.3,105.5 85.4,115.7 94.5,111.7' },
        { d: 'M90.0 76.3 A46 46 0 0 1 113.3 53.0', f: '121.5,49.3 111.3,48.4 115.3,57.5' },
      ].map((tramo, i) => (
        <g key={i}>
          <path d={tramo.d} fill="none" stroke="#2563EB" strokeWidth="3.5" strokeLinecap="round" />
          <polygon points={tramo.f} fill="#2563EB" />
        </g>
      ))}

      {/* etapas, fuera del anillo para que no lo pisen */}
      {[
        { t: tx('PLANEAR', 'PLAN'), x: 132, y: 29 },
        { t: tx('HACER', 'DO'), x: 202, y: 99 },
        { t: tx('VERIFICAR', 'CHECK'), x: 132, y: 173 },
        { t: tx('ACTUAR', 'ACT'), x: 62, y: 99 },
      ].map((q) => (
        <text key={q.t} x={q.x} y={q.y} textAnchor="middle" fontSize="11" fontWeight="900"
              fill="#2563EB">{q.t}</text>
      ))}

      <text x="132" y="92" textAnchor="middle" fontSize={tx('11.5', '9.5')} fontWeight="900" className={D.texto}>{tx('MEJORA', 'CONTINUOUS')}</text>
      <text x="132" y="106" textAnchor="middle" fontSize={tx('11.5', '9.5')} fontWeight="900" className={D.texto}>{tx('CONTINUA', 'IMPROVEMENT')}</text>

      {['ISO 9001', 'ISO 14001', 'ISO 45001', 'ISO 17025', 'API 580 / 581'].map((n, i) => (
        <g key={n}>
          <rect x="248" y={16 + i * 32} width="164" height="24" rx="12" className={D.cajaRoja} strokeWidth="1.5" />
          <text x="330" y={32 + i * 32} textAnchor="middle" fontSize="11" fontWeight="700" fill="#2563EB">{n}</text>
        </g>
      ))}
    </svg>
  ),
};

interface Area {
  key: string;
  icon: typeof Bot;
  title: { es: string; en: string };
  desc: { es: string; en: string };
  bullets: { es: string[]; en: string[] };
}

const AREAS: Area[] = [
  {
    key: 'desarrollo',
    icon: Code,
    title: { es: 'Desarrollo de Software a la Medida', en: 'Custom Software Development' },
    desc: {
      es: 'Construyo el sistema que tu operación necesita cuando el software del mercado no encaja: ERP, CRM, portales de trámites o aplicaciones de campo.',
      en: 'I build the system your operation needs when off-the-shelf software does not fit: ERP, CRM, service portals or field applications.',
    },
    bullets: {
      es: ['ERP y CRM por módulos', 'Portales de atención y trámites', 'Aplicaciones de campo con foto y firma', 'Roles, permisos y auditoría'],
      en: ['Modular ERP and CRM', 'Service and request portals', 'Field apps with photo and signature', 'Roles, permissions and audit trail'],
    },
  },
  {
    key: 'datos',
    icon: Database,
    title: { es: 'Infraestructura y Arquitectura de Datos', en: 'Data Infrastructure & Architecture' },
    desc: {
      es: 'Saco la información de decenas de archivos sueltos y la llevo a una base de datos única, con procesos de carga automáticos.',
      en: 'I take information out of dozens of scattered files into a single database, with automated load processes.',
    },
    bullets: {
      es: ['Diseño del modelo de datos', 'Migración desde Excel y Sheets', 'Procesos ETL automáticos', 'Respaldos, accesos y seguridad'],
      en: ['Data model design', 'Migration from Excel and Sheets', 'Automated ETL processes', 'Backups, access control and security'],
    },
  },
  {
    key: 'automatizacion',
    icon: Zap,
    title: { es: 'Automatización de Procesos', en: 'Process Automation' },
    desc: {
      es: 'Lo que hoy toma horas de copiar y pegar queda en un botón: informes, flujos de aprobación y notificaciones.',
      en: 'What today takes hours of copy-paste becomes a single button: reports, approval flows and notifications.',
    },
    bullets: {
      es: ['Generación automática de informes', 'Flujos de aprobación por niveles', 'Notificaciones por correo y WhatsApp', 'Integración entre sistemas'],
      en: ['Automatic report generation', 'Multi-level approval flows', 'Email and WhatsApp notifications', 'System-to-system integration'],
    },
  },
  {
    key: 'analitica',
    icon: BarChart3,
    title: { es: 'Analítica, BI e Inteligencia Artificial', en: 'Analytics, BI & Artificial Intelligence' },
    desc: {
      es: 'Convierto la tabla en una respuesta: qué está fallando, por qué, y qué va a pasar si no se corrige.',
      en: 'I turn the table into an answer: what is failing, why, and what happens if it is not fixed.',
    },
    bullets: {
      es: ['Tableros en Power BI y Tableau', 'Estadística aplicada al proceso', 'Modelos predictivos y machine learning', 'Agentes de IA sobre tus documentos'],
      en: ['Power BI and Tableau dashboards', 'Statistics applied to the process', 'Predictive models and machine learning', 'AI agents over your documents'],
    },
  },
  {
    key: 'calidad',
    icon: ShieldCheck,
    title: { es: 'Calidad y Sistemas Integrados de Gestión', en: 'Quality & Integrated Management Systems' },
    desc: {
      es: 'Mi base de ingeniería: auditorías internas, documentación e integridad de activos bajo norma, no solo la parte de software.',
      en: 'My engineering foundation: internal audits, documentation and asset integrity under standards, not just the software side.',
    },
    bullets: {
      es: ['Auditorías internas ISO 9001, 14001, 45001', 'Laboratorios bajo ISO 17025', 'Integridad de activos API 580 / 581 / 570', 'Documentación e indicadores del SIG'],
      en: ['Internal audits ISO 9001, 14001, 45001', 'Laboratories under ISO 17025', 'Asset integrity API 580 / 581 / 570', 'IMS documentation and indicators'],
    },
  },
];

const ServiceAreas = ({ lang }: { lang: 'es' | 'en' }) => (
  <div className="space-y-6 mb-24">
    {AREAS.map((area, i) => {
      const Icono = area.icon;
      return (
        <motion.div
          key={area.key}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35 }}
          className="glass rounded-[28px] p-6 md:p-9 border-gray-200 dark:border-white/5 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center hover:border-brand/30 transition-colors"
        >
          <div className={i % 2 === 1 ? 'lg:order-2' : ''}>
            <div className="rounded-2xl bg-gray-50 dark:bg-white/[0.02] border border-gray-200 dark:border-white/5 p-4">
              {DIAGRAMS[area.key]((es, en) => (lang === 'es' ? es : en))}
            </div>
          </div>

          <div className={i % 2 === 1 ? 'lg:order-1' : ''}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-xl bg-brand/10 flex items-center justify-center shrink-0">
                <Icono className="text-brand" size={22} />
              </div>
              <span className="text-[10px] font-black text-brand uppercase tracking-[0.2em]">
                {String(i + 1).padStart(2, '0')} · {lang === 'es' ? 'Área de servicio' : 'Service area'}
              </span>
            </div>
            <h3 className="text-2xl md:text-3xl font-black mb-3">{area.title[lang]}</h3>
            <p className="text-gray-600 dark:text-gray-400 leading-relaxed mb-5">{area.desc[lang]}</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2">
              {area.bullets[lang].map((b) => (
                <li key={b} className="flex gap-2 text-sm text-gray-600 dark:text-gray-400">
                  <CheckCircle2 size={15} className="text-brand shrink-0 mt-0.5" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      );
    })}
  </div>
);

const ServiceCard: React.FC<{ service: Service; lang: 'es' | 'en'; index: number }> = ({ service, lang, index }) => {
  const [open, setOpen] = useState(false);
  const Icono = service.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ delay: (index % 3) * 0.05 }}
      viewport={{ once: true }}
      className={`glass rounded-3xl transition-all group border-gray-200 dark:border-white/5 ${
        open ? 'border-brand/40' : 'hover:border-brand/40'
      }`}
    >
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full text-left p-7 cursor-pointer"
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div
            className={`w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center transition-colors ${
              open ? 'bg-brand' : 'bg-brand/10 group-hover:bg-brand'
            }`}
          >
            <Icono
              className={`transition-colors ${open ? 'text-brand-black' : 'text-brand group-hover:text-brand-black'}`}
              size={26}
            />
          </div>
          <span
            className={`mt-1 text-gray-400 transition-transform duration-300 ${open ? 'rotate-45' : ''}`}
            aria-hidden
          >
            <Plus size={20} />
          </span>
        </div>

        <h3 className="text-xl font-bold mb-2">{service.title[lang]}</h3>
        <p className="text-gray-600 dark:text-gray-400 leading-relaxed text-sm">{service.desc[lang]}</p>

        {/* Despliegue con grid 0fr -> 1fr: anima la altura sin saber cuánto mide */}
        <div
          className={`grid transition-[grid-template-rows] duration-500 ease-out ${
            open ? 'grid-rows-[1fr] mt-6' : 'grid-rows-[0fr]'
          }`}
        >
          <div className="overflow-hidden">
            <ul className="space-y-2.5 mb-5">
              {service.items[lang].map((it) => (
                <li key={it} className="flex gap-2.5 text-sm text-gray-600 dark:text-gray-400">
                  <CheckCircle2 size={16} className="text-brand shrink-0 mt-0.5" />
                  <span>{it}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-1.5">
              {service.tools.map((tool) => (
                <span
                  key={tool}
                  className="px-2.5 py-1 rounded-full bg-gray-200/70 dark:bg-white/5 border border-gray-300 dark:border-white/10 text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider"
                >
                  {tool}
                </span>
              ))}
            </div>
          </div>
        </div>

        <span className="mt-5 inline-block text-[10px] font-black uppercase tracking-widest text-brand">
          {open
            ? (lang === 'es' ? 'Ocultar detalle' : 'Hide detail')
            : (lang === 'es' ? 'Ver qué incluye' : 'See what is included')}
        </span>
      </button>
    </motion.div>
  );
};

// --- Como trabajo ---
// Responde las tres dudas de quien contrata: cuanto cuesta, si voy a entender
// su negocio, y que pasa si desaparezco a mitad del proyecto.
const STEPS = [
  {
    icon: MessageCircle,
    title: { es: 'Diagnóstico', en: 'Diagnostic' },
    badge: { es: 'Gratis · 15 min', en: 'Free · 15 min' },
    desc: {
      es: 'Me cuentas qué te está costando tiempo o dinero. Te digo si tiene solución, por dónde empezaría y si soy la persona indicada. Si no lo soy, te lo digo.',
      en: 'You tell me what is costing you time or money. I tell you whether it has a solution, where I would start, and whether I am the right person. If I am not, I will say so.',
    },
  },
  {
    icon: FileJson,
    title: { es: 'Propuesta', en: 'Proposal' },
    badge: { es: 'Por escrito', en: 'In writing' },
    desc: {
      es: 'Alcance, tiempo y precio cerrados antes de empezar. Sabes exactamente qué recibes y cuánto cuesta, sin sorpresas a mitad de camino.',
      en: 'Scope, timeline and price agreed before starting. You know exactly what you get and what it costs, with no surprises halfway through.',
    },
  },
  {
    icon: Code,
    title: { es: 'Construcción', en: 'Build' },
    badge: { es: 'Con entregas parciales', en: 'With partial deliveries' },
    desc: {
      es: 'Vas viendo avances reales durante el proceso, no una caja negra que aparece al final. Si algo no va por buen camino, lo corregimos a tiempo.',
      en: 'You see real progress along the way, not a black box that shows up at the end. If something is off track, we correct it in time.',
    },
  },
  {
    icon: ShieldCheck,
    title: { es: 'Entrega y acompañamiento', en: 'Handover & support' },
    badge: { es: 'Sin dependencia', en: 'No lock-in' },
    desc: {
      es: 'Capacito a tu equipo y entrego la documentación. El sistema queda funcionando sin que dependas de mí para operarlo.',
      en: 'I train your team and hand over the documentation. The system keeps running without depending on me to operate it.',
    },
  },
];

const HowIWork = ({ lang }: { lang: 'es' | 'en' }) => (
  <section id="process" className="py-28 px-6 relative overflow-hidden">
    <div className="tech-grid opacity-60" />
    <div className="max-w-6xl mx-auto relative">
      <div className="text-center mb-16">
        <h2 className="text-4xl md:text-5xl font-black mb-4">
          {lang === 'es' ? 'Cómo trabajo' : 'How I work'}
        </h2>
        <p className="text-gray-600 dark:text-gray-400 text-lg max-w-2xl mx-auto">
          {lang === 'es'
            ? 'Para que sepas exactamente qué pasa desde que me escribes hasta que el sistema queda funcionando.'
            : 'So you know exactly what happens from the moment you write to me until the system is up and running.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {STEPS.map((step, i) => {
          const Icono = step.icon;
          return (
            <motion.div
              key={step.title.en}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              className="glass rounded-3xl p-6 border-gray-200 dark:border-white/5 relative flex flex-col"
            >
              <span className="absolute top-5 right-6 text-4xl font-black text-brand/12 dark:text-brand/20 leading-none">
                {i + 1}
              </span>
              <div className="w-11 h-11 rounded-xl bg-brand/10 flex items-center justify-center mb-4">
                <Icono className="text-brand" size={21} />
              </div>
              <h3 className="text-lg font-black mb-1.5">{step.title[lang]}</h3>
              <span className="inline-block self-start text-[9px] font-black uppercase tracking-widest text-brand bg-brand/10 border border-brand/25 px-2 py-1 rounded-full mb-3">
                {step.badge[lang]}
              </span>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed flex-1">{step.desc[lang]}</p>
              <div className="mt-5 rounded-2xl bg-brand/[0.06] border border-brand/10 px-3 py-3">
                <IlustracionPaso n={i} />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  </section>
);


// Marcador mientras se descarga un bloque diferido. Mantiene la altura para
// que el contenido de abajo no salte cuando termina de cargar.
const CargandoBloque = ({ alto = 'h-[300px]' }: { alto?: string }) => (
  <div className={`${alto} w-full rounded-2xl bg-gray-100 dark:bg-white/[0.03] animate-pulse flex items-center justify-center`}>
    <Loader2 className="text-brand/50 animate-spin" size={26} />
  </div>
);

// Una tarjeta de la muestra de analítica: la escena 3D explica cómo se arma el
// análisis y el gráfico de al lado lo muestra como se entrega. Si el navegador no
// tiene 3D, la escena no se pinta y el gráfico ocupa todo el ancho.
const TarjetaAnalisis = ({ icono, titulo, desc, escena, grafico, invertida = false }: {
  icono: React.ReactNode;
  titulo: string;
  desc: string;
  escena: React.ReactNode;
  grafico: React.ReactNode;
  invertida?: boolean;
}) => (
  <motion.article
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: '-60px' }}
    transition={{ duration: 0.5 }}
    className="glass p-5 sm:p-8 rounded-[32px] sm:rounded-[40px] border-gray-200 dark:border-white/5"
  >
    <header className="flex items-start gap-3 mb-6">
      <div className="w-10 h-10 shrink-0 rounded-xl bg-brand/10 flex items-center justify-center">{icono}</div>
      <div>
        <h3 className="text-xl font-bold leading-tight">{titulo}</h3>
        <p className="text-gray-600 dark:text-gray-400 text-sm mt-1.5 max-w-3xl">{desc}</p>
      </div>
    </header>
    <div className="grid grid-cols-1 lg:grid-cols-2 lg:has-[>div:first-child:empty]:grid-cols-1 gap-6 lg:gap-10 items-center">
      <div className={`empty:hidden ${invertida ? 'lg:order-2' : ''}`}>{escena}</div>
      {/* hasta 1344 px los botones de contacto quedan encima del borde derecho: se les deja su espacio */}
      <div className={`min-w-0 ${invertida ? '' : 'lg:pr-7 min-[84rem]:pr-0'}`}>{grafico}</div>
    </div>
  </motion.article>
);

// La de indicadores comparte con su gráfico el indicador que la escena resalta
const TarjetaKpi = ({ lang, titulo, desc }: { lang: 'es' | 'en'; titulo: string; desc: string }) => {
  const [foco, setFoco] = React.useState(-1);
  return (
    <TarjetaAnalisis
      icono={<Target className="text-brand" size={20} />}
      titulo={titulo}
      desc={desc}
      escena={<KpiEscena lang={lang} alFoco={setFoco} />}
      grafico={<Suspense fallback={<CargandoBloque alto="h-[360px]" />}><KpiMetaComponent lang={lang} foco={foco} /></Suspense>}
    />
  );
};

const PantallaCargando = () => (
  <div className="min-h-screen bg-gray-50 dark:bg-[#05070f] flex items-center justify-center">
    <Loader2 className="text-brand animate-spin" size={34} />
  </div>
);


// Barra de progreso de lectura: indica cuanto queda de pagina.
const BarraProgreso = () => {
  const [pct, setPct] = useState(0);

  React.useEffect(() => {
    let frame = 0;
    const calcular = () => {
      frame = 0;
      const alto = document.documentElement.scrollHeight - window.innerHeight;
      setPct(alto > 0 ? Math.min(100, (window.scrollY / alto) * 100) : 0);
    };
    // requestAnimationFrame evita recalcular en cada pixel de scroll
    const alScroll = () => { if (!frame) frame = requestAnimationFrame(calcular); };
    window.addEventListener('scroll', alScroll, { passive: true });
    window.addEventListener('resize', alScroll);
    calcular();
    return () => {
      window.removeEventListener('scroll', alScroll);
      window.removeEventListener('resize', alScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="fixed top-0 left-0 right-0 h-[3px] z-[60] pointer-events-none">
      <div
        className="h-full bg-gradient-to-r from-[#1c58b8] via-[#19acd0] to-[#26d8a6] transition-[width] duration-150 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

const ProjectsCta = ({ lang, onVerProyectos }: { lang: 'es' | 'en'; onVerProyectos: () => void }) => (
  <section className="py-24 px-6 border-y border-gray-200 dark:border-white/5">
    <div className="max-w-4xl mx-auto text-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
      >
        <h2 className="text-3xl md:text-4xl font-black mb-4">
          {lang === 'es' ? 'Mira lo que he construido' : 'See what I have built'}
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mb-10">
          {lang === 'es'
            ? 'Plataformas, dashboards y automatizaciones en producción en España, México y Colombia.'
            : 'Platforms, dashboards and automations running in production across Spain, Mexico and Colombia.'}
        </p>
        <button
          onClick={onVerProyectos}
          className="inline-flex items-center gap-3 px-8 py-4 brand-gradient rounded-xl font-bold text-sm uppercase tracking-widest hover:scale-105 transition-transform text-white"
        >
          {lang === 'es' ? 'Ver todos los proyectos' : 'View all projects'}
          <ArrowRight size={20} />
        </button>
      </motion.div>

      {CLIENT_LOGOS.length > 0 && (
        <div className="mt-20">
          <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.3em] mb-10">
            {lang === 'es' ? 'Organizaciones con las que he trabajado' : 'Organizations I have worked with'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-14 gap-y-8">
            {CLIENT_LOGOS.map((logo) => (
              <img
                key={logo.file}
                src={`/logos/clientes/${logo.file}`}
                alt={logo.name}
                title={logo.name}
                className="h-10 max-w-[150px] object-contain grayscale opacity-60 hover:grayscale-0 hover:opacity-100 transition-all"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  </section>
);

const proyectosMundo = (lang: 'es' | 'en'): ProyectoMundo[] =>
  PROJECTS.map((p) => ({ id: p.id, titulo: enIdioma(p.title, lang), ciudad: p.city, pais: p.country }));
const PROYECTOS_MUNDO = { es: proyectosMundo('es'), en: proyectosMundo('en') };

// Lo que muestra el panel del sistema solar al llegar a cada planeta
const fichasSistema = (lang: 'es' | 'en'): Record<string, FichaSistema> => Object.fromEntries(PROJECTS.map((p) => [`proyecto-${p.id}`, {
  titulo: enIdioma(p.title, lang),
  cliente: enIdioma(p.client, lang),
  ciudad: p.city,
  pais: p.country,
  desc: p.desc,
  tags: p.tags.map((tag) => enIdioma(tag, lang)),
  foto: p.shots > 0 ? `/proyectos/${p.id}/1.webp` : undefined,
}]));
const FICHAS_SISTEMA = { es: fichasSistema('es'), en: fichasSistema('en') };

const ProjectsSection = ({ lang }: { lang: 'es' | 'en' }) => (
  <section id="projects" className="py-16 px-5 sm:px-8">
    <div className="max-w-7xl mx-auto text-center">
      <h2 className="text-4xl md:text-5xl font-black mb-4">
        {lang === 'es' ? 'Proyectos y Trayectoria' : 'Projects & Track Record'}
      </h2>
      <p className="text-gray-600 dark:text-gray-400 text-lg">
        {lang === 'es'
          ? 'Soluciones diseñadas, construidas y puestas en producción en España, México y Colombia.'
          : 'Solutions designed, built and shipped to production across Spain, Mexico and Colombia.'}
      </p>
    </div>

    {/* El espacio: sistema solar y globo, sin marco, fundidos con el fondo de la
        página (su color tapa la luna y el planeta del fondo, pero la nave pasa por delante) */}
    <div className="relative -mx-5 sm:-mx-8 mt-4 mb-10 pt-24 pb-28">
      <div aria-hidden="true" className="espacio absolute inset-0 -z-[9] pointer-events-none" />
      <SistemaSolar lang={lang} fichas={FICHAS_SISTEMA[lang]} bandera={(pais) => <Flag country={pais} lang={lang} className="w-4" />} />
      <MundoProyectos
        lang={lang}
        proyectos={PROYECTOS_MUNDO[lang]}
        bandera={(pais, clase) => <Flag country={pais} lang={lang} className={clase} />}
        respaldo={<WorldMap lang={lang} />}
      />
    </div>

    {/* Dos columnas: la captura arriba y el texto debajo, para que las tarjetas se
        comparen de un vistazo. Las que tienen escenas 3D van a lo ancho. */}
    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 lg:grid-flow-row-dense gap-8">
      {PROJECTS.map((project, i) => {
        const planeta = planetaDeProyecto(project.id);
        const conHorno = project.id === '4';
        const conSonda = project.id === '2';
        const conBrujula = project.id === '3';
        const conRecaudo = project.id === '6';
        // KG Academy también va a lo ancho: son cinco tarjetas angostas y así no queda un hueco
        const ancha = conHorno || conSonda || conBrujula || conRecaudo || project.id === '5';
        const datos = (
          <>
            <div className={`flex items-center gap-3 mb-3 ${ancha ? '' : 'mt-6'}`}>
              <Flag country={project.country} lang={lang} className="w-9 shrink-0" />
              <div className="flex flex-col min-w-0">
                <span className="text-[10px] font-black text-brand uppercase tracking-[0.2em] truncate">
                  {enIdioma(project.client, lang)}
                </span>
                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                  {project.city} · {nombrePais(project.country, lang)}
                </span>
              </div>
              {planeta && (
                <Planeta3D cuerpo={planeta.id} className={`ml-auto ${planeta.id === 'saturno' ? 'w-20 h-10' : 'w-12 h-12'}`}>
                  <span className="h-3 w-3 rounded-full" style={{ background: planeta.color }} />
                </Planeta3D>
              )}
            </div>

            <h3 className="font-display text-3xl font-normal leading-tight mb-3">{enIdioma(project.title, lang)}</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed mb-5 flex-1">
              {project.desc[lang]}
            </p>

            {project.url && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mb-5">
                <a
                  href={project.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/enlace inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-900 text-sm font-semibold hover:opacity-85 transition-opacity"
                >
                  {lang === 'es' ? 'Ver plataforma en línea' : 'View live platform'}
                  <ArrowUpRight size={16} className="transition-transform group-hover/enlace:translate-x-0.5 group-hover/enlace:-translate-y-0.5" />
                </a>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 break-all">{new URL(project.url).hostname}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {project.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 rounded-full bg-gray-200/70 dark:bg-white/5 border border-gray-300 dark:border-white/10 text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-wider"
                >
                  {enIdioma(tag, lang)}
                </span>
              ))}
            </div>
          </>
        );
        return (
          <motion.article
            key={project.id}
            id={`proyecto-${project.id}`}
            tabIndex={-1}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.35, delay: (i % 2) * 0.06 }}
            className={`glass rounded-[32px] p-5 md:p-7 border-gray-200 dark:border-white/5 flex flex-col outline-none hover:border-brand/30 transition-colors ${ancha ? 'lg:col-span-2' : ''}`}
          >
            {ancha ? (
              <div className="lg:grid lg:grid-cols-2 lg:gap-8">
                <ProjectCarousel project={project} lang={lang} />
                <div className="flex flex-col mt-6 lg:mt-0">{datos}</div>
              </div>
            ) : (
              <>
                <ProjectCarousel project={project} lang={lang} />
                {datos}
              </>
            )}
            {conSonda && <Espesores lang={lang} />}
            {conBrujula && <Brujula lang={lang} />}
            {conRecaudo && <Recaudo lang={lang} />}
            {conHorno && <AltoHorno lang={lang} />}
            {conHorno && <Estufa lang={lang} />}
          </motion.article>
        );
      })}
    </div>
  </section>
);

// --- Components ---

// --- Contact Form Component ---

const ContactForm = ({ lang }: { lang: 'es' | 'en' }) => {
  const t = translations[lang].contact;
  // `empresa` es la trampa antispam: va oculta y una persona nunca la llena,
  // asi que si llega con texto el backend descarta el envio.
  const [form, setForm] = useState({ name: '', email: '', message: '', empresa: '' });
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');

  if (!CONTACT_WEBHOOK_URL) return null;

  // Si el envio falla, el mensaje no se pierde: se abre el correo con todo
  // ya escrito para que baste con darle enviar.
  const respaldoMailto = () => {
    const asunto = encodeURIComponent(`Contacto desde tu sitio — ${form.name || ''}`.trim());
    const cuerpo = encodeURIComponent(`${form.message}\n\n---\n${form.name}\n${form.email}`);
    return `mailto:diealeherbla.dh@gmail.com?subject=${asunto}&body=${cuerpo}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    try {
      const res = await fetch(CONTACT_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...form, lang, page: 'didakus1177.github.io' }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setStatus('success');
      setForm({ name: '', email: '', message: '', empresa: '' });
    } catch (err) {
      console.error('Contact form error:', err);
      setStatus('error');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-10 pt-10 border-t border-gray-200 dark:border-white/10">
      <h3 className="text-lg font-bold mb-6">{t.formTitle}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        <input
          type="text"
          required
          placeholder={t.formName}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="bg-gray-100 dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-brand transition-colors"
        />
        <input
          type="email"
          required
          placeholder={t.formEmail}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="bg-gray-100 dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-brand transition-colors"
        />
      </div>
      <textarea
        required
        rows={4}
        placeholder={t.formMessage}
        value={form.message}
        onChange={(e) => setForm({ ...form, message: e.target.value })}
        className="w-full bg-gray-100 dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-brand transition-colors mb-4 resize-none"
      />
      {/* Trampa antispam. Oculta con CSS en vez de type="hidden" porque los
          robots que llenan formularios sí escriben en los campos ocultos por
          atributo. aria-hidden y tabIndex la sacan del paso de los lectores
          de pantalla y del recorrido con Tab. */}
      <input
        type="text"
        name="empresa"
        value={form.empresa}
        onChange={(e) => setForm({ ...form, empresa: e.target.value })}
        className="absolute w-px h-px -left-[9999px] opacity-0"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      <button
        type="submit"
        disabled={status === 'sending'}
        className="w-full sm:w-auto px-8 py-3 brand-gradient text-white rounded-xl font-bold text-sm uppercase tracking-widest hover:scale-105 transition-transform disabled:opacity-60 disabled:hover:scale-100"
      >
        {status === 'sending' ? t.formSending : t.formSubmit}
      </button>
      {status === 'success' && <p className="mt-4 text-sm font-bold text-teal-500">{t.formSuccess}</p>}
      {status === 'error' && (
        <p className="mt-4 text-sm font-bold text-brand">
          {t.formError}{' '}
          <a href={respaldoMailto()} className="underline hover:no-underline">
            {t.formErrorLink}
          </a>
        </p>
      )}
    </form>
  );
};


// Logos de la tira de herramientas. Power BI, Tableau, AppSheet y Power
// Automate no estan en la libreria de logos, asi que llevan un icono propio.
const Marca = ({ path, color }: { path: string; color: string }) => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true"><path d={path} fill={`#${color}`} /></svg>
);
const IconoPowerBI = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
    <rect x="3" y="12" width="4.5" height="9" rx="1" fill="#F2C811" opacity=".55" />
    <rect x="9.75" y="7" width="4.5" height="14" rx="1" fill="#F2C811" opacity=".8" />
    <rect x="16.5" y="2" width="4.5" height="19" rx="1" fill="#F2C811" />
  </svg>
);
const IconoTableau = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" aria-hidden="true">
    {[[12, 4, '#1F3A6B'], [12, 12, '#E97627'], [12, 20, '#1F3A6B'], [4, 12, '#5B879B'], [20, 12, '#5B879B']].map(([x, y, c], i) => (
      <path key={i} d={`M${Number(x) - 1} ${Number(y) - 3}h2v2h2v2h-2v2h-2v-2H${Number(x) - 3}v-2h2z`} fill={c as string} />
    ))}
  </svg>
);
const HERRAMIENTAS: { nombre: string; icono: React.ReactNode }[] = [
  { nombre: 'Power BI', icono: <IconoPowerBI /> },
  { nombre: 'SQL', icono: <Database size={24} color="#CC2927" /> },
  { nombre: 'Python', icono: <Marca path={siPython.path} color={siPython.hex} /> },
  { nombre: 'R', icono: <Marca path={siR.path} color={siR.hex} /> },
  { nombre: 'AppSheet', icono: <Smartphone size={24} color="#1A73E8" /> },
  { nombre: 'Power Automate', icono: <Workflow size={24} color="#0B6FDE" /> },
  { nombre: 'Tableau', icono: <IconoTableau /> },
  { nombre: 'PostgreSQL', icono: <Marca path={siPostgresql.path} color={siPostgresql.hex} /> },
  { nombre: 'React', icono: <Marca path={siReact.path} color={siReact.hex} /> },
  { nombre: 'FastAPI', icono: <Marca path={siFastapi.path} color={siFastapi.hex} /> },
  { nombre: 'PHP', icono: <Marca path={siPhp.path} color={siPhp.hex} /> },
  { nombre: 'Docker', icono: <Marca path={siDocker.path} color={siDocker.hex} /> },
  { nombre: 'Google Cloud', icono: <Marca path={siGooglecloud.path} color={siGooglecloud.hex} /> },
  { nombre: 'Firebase', icono: <Marca path={siFirebase.path} color={siFirebase.hex} /> },
  { nombre: 'Google Sheets', icono: <Marca path={siGooglesheets.path} color={siGooglesheets.hex} /> },
  { nombre: 'Machine Learning', icono: <Brain size={24} color="#7C3AED" /> },
  { nombre: 'AI Agents', icono: <Bot size={24} color="#0EA5E9" /> },
  { nombre: 'Big Data', icono: <Boxes size={24} color="#0F766E" /> },
];

// Fotos del alto horno que pasan despacio por el fondo del inicio, en dos
// tiras que van en sentidos opuestos. Son versiones livianas (640 px) de las
// fotos de Paz del Rio y de los fondos, en public/fondo/cinta.
const CINTAS_INICIO: { fotos: string[]; top: string; inversa: boolean; seg: number; giro: string }[] = [
  { fotos: ['a1', 'a2', 'a3', 'a4'], top: '9%', inversa: false, seg: 110, giro: '-2.5deg' },
  { fotos: ['b1', 'b2', 'b3'], top: '63%', inversa: true, seg: 100, giro: '2deg' },
];

// Capturas de proyectos que flotan a los lados del inicio (solo pantallas
// anchas). Son las versiones publicables de public/proyectos.
const CAPTURAS_INICIO: { src: string; lado: 'left' | 'right'; x: string; y: string; giro: string; dur: string; ret: string }[] = [
  { src: '/proyectos/4/1.webp', lado: 'left', x: '3%', y: '47%', giro: '-5deg', dur: '9s', ret: '0s' },
  { src: '/proyectos/2/1.webp', lado: 'left', x: '5%', y: '70%', giro: '4deg', dur: '11s', ret: '-3s' },
  { src: '/proyectos/6/2.webp', lado: 'right', x: '3%', y: '17%', giro: '5deg', dur: '10s', ret: '-1s' },
  { src: '/proyectos/1/2.webp', lado: 'right', x: '5%', y: '43%', giro: '-4deg', dur: '12s', ret: '-5s' },
  { src: '/proyectos/5/1.webp', lado: 'right', x: '2.5%', y: '69%', giro: '6deg', dur: '9.5s', ret: '-2s' },
];

type Pagina = 'home' | 'resume' | 'datalab' | 'projects' | 'notas' | 'publicaciones';
const PAGINAS_INTERNAS: Pagina[] = ['resume', 'datalab', 'projects', 'notas', 'publicaciones'];
const paginaDesdeHash = (): Pagina => {
  const hash = window.location.hash.replace('#', '') as Pagina;
  return PAGINAS_INTERNAS.includes(hash) ? hash : 'home';
};

function Sitio({ movimiento, setMovimiento, nave, setNave }: {
  movimiento: boolean;
  setMovimiento: (v: boolean) => void;
  nave: boolean;
  setNave: (v: boolean) => void;
}) {
  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [currentPage, setCurrentPageState] = useState<Pagina>(paginaDesdeHash());
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [pasoElInicio, setPasoElInicio] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const t = translations[lang];

  // Cambiar de pagina deja una entrada en el historial: asi el boton "atras"
  // del navegador vuelve al inicio en vez de salir del sitio, y se puede
  // enviar un enlace directo al curriculum (#resume).
  const setCurrentPage = (page: Pagina) => {
    setCurrentPageState(page);
    setMenuAbierto(false);
    window.history.pushState(null, '', page === 'home' ? window.location.pathname : `#${page}`);
    window.scrollTo(0, 0);
  };

  React.useEffect(() => {
    const alCambiarHistorial = () => {
      setCurrentPageState(paginaDesdeHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('popstate', alCambiarHistorial);
    return () => window.removeEventListener('popstate', alCambiarHistorial);
  }, []);

  React.useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const enlacesIndice: { label: string; href?: string; page?: Pagina; soloMovil?: boolean }[] = [
    { label: t.nav.portfolio, page: 'projects', soloMovil: true },
    { label: t.nav.resume, page: 'resume', soloMovil: true },
    { label: t.nav.about, href: '#about' },
    { label: t.nav.solutions, href: '#solutions' },
    { label: lang === 'es' ? 'Cómo trabajo' : 'How I work', href: '#process' },
    { label: lang === 'es' ? 'Notas técnicas' : 'Technical notes', page: 'notas' },
    { label: lang === 'es' ? 'Publicaciones' : 'Publications', page: 'publicaciones' },
    { label: 'Data Lab', page: 'datalab' },
    { label: t.nav.contact, href: '#contact' },
  ];

  // Anillo 3D alrededor de la foto; si el equipo no tiene 3D vuelve el de texto
  const [retrato3d, setRetrato3d] = React.useState(true);

  // El disco del inicio se inclina siguiendo el cursor (solo con raton).
  const inclinarDisco = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty('--ry', `${x * 16}deg`);
    e.currentTarget.style.setProperty('--rx', `${-y * 16}deg`);
  };
  const reponerDisco = (e: React.MouseEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--ry', '0deg');
    e.currentTarget.style.setProperty('--rx', '0deg');
  };

  // Revelado al hacer scroll: los titulos y las tarjetas que estan debajo de
  // la pantalla entran con un fundido suave. Si algo falla, quedan visibles.
  React.useEffect(() => {
    if (currentPage !== 'home' || !movimiento) return;
    const objetivos = Array.from(
      document.querySelectorAll<HTMLElement>('#solutions h2, #solutions h2 + p, #process h2, #process h2 + p, #contact h2, #contact h2 + p, #solutions .glass, #process .glass, #contact .glass, #analytics h3')
    ).filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    objetivos.forEach((el) => el.classList.add('reveal'));
    const observador = new IntersectionObserver((entradas) => {
      let orden = 0;
      entradas.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target as HTMLElement;
        el.style.transitionDelay = `${orden++ * 70}ms`;
        el.classList.add('reveal-in');
        observador.unobserve(el);
        window.setTimeout(() => {
          el.classList.remove('reveal', 'reveal-in');
          el.style.transitionDelay = '';
        }, 1200 + orden * 70);
      });
    }, { rootMargin: '0px 0px -60px 0px', threshold: 0.08 });
    objetivos.forEach((el) => observador.observe(el));
    return () => observador.disconnect();
  }, [currentPage, lang, movimiento]);

  // Los botones flotantes aparecen al salir del inicio: ahi tapaban las
  // entradas de portafolio y curriculum.
  React.useEffect(() => {
    const alDesplazar = () => setPasoElInicio(window.scrollY > 500);
    alDesplazar();
    window.addEventListener('scroll', alDesplazar, { passive: true });
    return () => window.removeEventListener('scroll', alDesplazar);
  }, []);

  React.useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuAbierto(false);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, []);

  // El idioma actual queda en <html lang>; la nave del fondo lo lee para su texto.
  React.useEffect(() => {
    document.documentElement.lang = lang;
    window.dispatchEvent(new Event('idioma'));
  }, [lang]);

  const toggleLang = () => setLang(prev => prev === 'es' ? 'en' : 'es');

  const openGmail = () => {
    window.open('https://mail.google.com/mail/?view=cm&fs=1&to=dialhebl.dh@gmail.com', '_blank');
  };

  const barra = (
    <BarraPagina
      actual={currentPage}
      onIr={setCurrentPage}
      lang={lang}
      theme={theme}
      onTema={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      onIdioma={toggleLang}
      movimiento={movimiento}
      onMovimiento={() => setMovimiento(!movimiento)}
      nave={nave}
      onNave={() => setNave(!nave)}
    />
  );

  if (currentPage === 'resume') {
    return (
      <>
        {barra}
        <Suspense fallback={<PantallaCargando />}>
          <Resume onBack={() => setCurrentPage('home')} lang={lang} />
        </Suspense>
      </>
    );
  }

  if (currentPage === 'notas' || currentPage === 'publicaciones') {
    return (
      <>
        {barra}
        <Suspense fallback={<PantallaCargando />}>
          <Conocimiento tab={currentPage} onCambiarTab={setCurrentPage} onBack={() => setCurrentPage('home')} lang={lang} />
        </Suspense>
      </>
    );
  }

  if (currentPage === 'datalab') {
    return (
      <>
        {barra}
        <div className="min-h-screen text-gray-900 dark:text-white transition-colors duration-300 pb-20 px-5 sm:px-8">
          <div className="max-w-7xl mx-auto">
            <Suspense fallback={<CargandoBloque alto="h-[420px]" />}>
              <DataAnalyzer lang={lang} />
            </Suspense>
          </div>
        </div>
      </>
    );
  }

  if (currentPage === 'projects') {
    return (
      <div className="min-h-screen text-gray-900 dark:text-white transition-colors duration-300">
        {barra}
        <ProjectsSection lang={lang} />
      </div>
    );
  }

  return (
    <div className="min-h-screen selection:bg-brand selection:text-white text-gray-900 dark:text-brand-white transition-colors duration-300 relative">
      <BarraProgreso />

      {/* --- Navbar: minima. Portafolio y Curriculum son lo unico visible; el
          resto de las secciones vive en el indice desplegable. --- */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-[#efefec]/85 dark:bg-[#05070f]/80 border-b border-black/10 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-3 min-[360px]:px-5 sm:px-8 h-16 flex items-center justify-between gap-1 min-[360px]:gap-3">
          <a href="#hero" aria-label="Diego Hernández" onClick={() => setMenuAbierto(false)} className="flex items-center gap-2.5 font-display text-[1.7rem] leading-none whitespace-nowrap">
            <Monograma className="h-8 w-auto shrink-0" />
            <span className="hidden min-[520px]:inline">Diego Hernández</span>
          </a>

          <div className="hidden md:flex items-center gap-2">
            <button
              onClick={() => setCurrentPage('projects')}
              className="px-5 py-2 rounded-full text-sm font-semibold bg-gray-900 text-white dark:bg-white dark:text-gray-900 hover:opacity-85 transition-opacity"
            >
              {t.nav.portfolio}
            </button>
            <button
              onClick={() => setCurrentPage('resume')}
              className="px-5 py-2 rounded-full text-sm font-semibold border border-gray-900/70 dark:border-white/70 hover:bg-gray-900 hover:text-white dark:hover:bg-white dark:hover:text-gray-900 transition-colors"
            >
              {t.nav.resume}
            </button>
          </div>

          <div className="flex items-center gap-1 min-[360px]:gap-2">
            <button
              onClick={() => setMenuAbierto(!menuAbierto)}
              aria-expanded={menuAbierto}
              aria-label={lang === 'es' ? 'Abrir el índice de secciones' : 'Open the section index'}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              {lang === 'es' ? 'Índice' : 'Index'}
              <ChevronDown size={15} className={`transition-transform ${menuAbierto ? 'rotate-180' : ''}`} />
            </button>
            <BotonNave nave={nave} onNave={() => setNave(!nave)} lang={lang} />
            <button
              onClick={() => setMovimiento(!movimiento)}
              aria-label={movimiento ? (lang === 'es' ? 'Pausar las animaciones' : 'Pause animations') : (lang === 'es' ? 'Activar las animaciones' : 'Turn animations on')}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              {movimiento ? <Pause size={17} /> : <Play size={17} />}
            </button>
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label={lang === 'es' ? 'Cambiar entre tema claro y oscuro' : 'Switch between light and dark theme'}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              onClick={toggleLang}
              aria-label={lang === 'es' ? 'Cambiar idioma a inglés' : 'Switch language to Spanish'}
              className="px-2.5 py-2 rounded-full text-xs font-bold uppercase tracking-widest hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              {lang}
            </button>
          </div>
        </div>

        {menuAbierto && (
          <div className="border-t border-black/10 dark:border-white/10 bg-[#efefec] dark:bg-[#05070f] max-h-[calc(100vh-4rem)] overflow-y-auto">
            <ul className="max-w-7xl mx-auto px-5 sm:px-8 py-3 grid sm:grid-cols-2 sm:gap-x-16">
              {enlacesIndice.map((it) => {
                const clases = `${it.soloMovil ? 'md:hidden' : ''} w-full flex items-center justify-between py-3.5 border-b border-black/10 dark:border-white/10 font-display text-3xl text-left hover:text-brand transition-colors`;
                return (
                  <li key={it.label} className={it.soloMovil ? 'md:hidden' : ''}>
                    {it.page ? (
                      <button onClick={() => setCurrentPage(it.page!)} className={clases}>
                        {it.label}
                        <ArrowUpRight size={20} />
                      </button>
                    ) : (
                      <a href={it.href} onClick={() => setMenuAbierto(false)} className={clases}>
                        {it.label}
                        <ArrowUpRight size={20} />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      {/* --- Hero: fondo liso, un solo objeto protagonista (la foto como disco
          que gira, con texto alrededor y un trazo a mano) y dos entradas
          grandes: portafolio y curriculum. --- */}
      <section
        id="hero"
        onMouseMove={inclinarDisco}
        onMouseLeave={reponerDisco}
        className="relative min-h-screen pt-24 pb-12 px-5 sm:px-8 flex items-center overflow-hidden"
      >
        {/* Fotos del alto horno pasando por el fondo, muy tenues para no
            competir con el texto */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none">
          {CINTAS_INICIO.map((c) => (
            <div
              key={c.top}
              className="absolute -left-[8%] -right-[8%] [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]"
              style={{ top: c.top, transform: `rotate(${c.giro})` }}
            >
              <div
                className="flex w-max cinta-fondo"
                style={{ animationDuration: `${c.seg}s`, animationDirection: c.inversa ? 'reverse' : 'normal' }}
              >
                {Array.from({ length: 4 }).flatMap(() => c.fotos).map((f, i) => (
                  <img
                    key={i}
                    src={`/fondo/cinta/${f}.webp`}
                    alt=""
                    decoding="async"
                    fetchPriority="low"
                    className="mr-6 shrink-0 h-36 sm:h-52 w-auto aspect-[8/5] object-cover rounded-2xl opacity-[0.3] dark:opacity-[0.28] saturate-[0.8]"
                  />
                ))}
              </div>
            </div>
          ))}
          {/* Velo detras del texto: las fotos se ven a los lados y el centro queda limpio */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_58%_at_50%_58%,rgba(239,239,236,0.9),rgba(239,239,236,0.55)_60%,transparent_100%)] dark:bg-[radial-gradient(ellipse_62%_58%_at_50%_58%,rgba(5,7,15,0.88),rgba(5,7,15,0.5)_60%,transparent_100%)]" />
        </div>

        <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[620px] rounded-full bg-blue-500/[0.06] blur-3xl" />
          <div className="absolute inset-0 grano" />
        </div>

        <div className="max-w-7xl mx-auto w-full flex flex-col items-center text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="relative w-[190px] h-[190px] sm:w-[240px] sm:h-[240px] lg:w-[260px] lg:h-[260px]"
            style={{
              transform: 'perspective(900px) rotateY(var(--ry, 0deg)) rotateX(var(--rx, 0deg))',
              transition: 'transform 0.3s ease-out',
            }}
          >
            {/* Sin 3D queda el anillo de texto de antes */}
            {!retrato3d && (
              <svg className="absolute inset-0 w-full h-full ring-spin" viewBox="0 0 400 400" aria-hidden="true">
                <defs>
                  <path id="anillo-hero" d="M200,200 m-176,0 a176,176 0 1,1 352,0 a176,176 0 1,1 -352,0" />
                </defs>
                <text fontSize="14" fill="currentColor" className="uppercase">
                  <textPath href="#anillo-hero" textLength="1100" lengthAdjust="spacing">
                    {lang === 'es'
                      ? 'Ingeniería de datos · Automatización · Integridad de activos · Analítica · '
                      : 'Data engineering · Automation · Asset integrity · Analytics · '}
                  </textPath>
                </text>
              </svg>
            )}
            {/* Halo detrás de la foto, como la atmósfera de un planeta */}
            <div
              aria-hidden="true"
              className="absolute inset-[9%] rounded-full blur-2xl bg-[radial-gradient(circle,rgba(29,78,216,0.16),transparent_70%)] dark:bg-[radial-gradient(circle,rgba(96,165,250,0.34),transparent_70%)]"
            />
            <img
              src="/profile.webp"
              alt="Diego Hernández"
              className="absolute rounded-full object-cover shadow-[0_30px_60px_-20px_rgba(0,0,0,0.45)]"
              style={{ inset: '17%', width: '66%', height: '66%' }}
            />
            {retrato3d ? (
              <RetratoOrbital lang={lang} alFallar={() => setRetrato3d(false)} />
            ) : (
              <svg className="absolute -inset-7 w-[calc(100%+3.5rem)] h-[calc(100%+3.5rem)] scribble text-brand pointer-events-none" viewBox="0 0 440 440" fill="none" aria-hidden="true">
                <path
                  d="M62,250 C28,130 150,28 264,44 C386,62 428,176 392,276 C358,372 228,424 128,388 C48,356 14,268 58,186 C104,102 222,64 306,112"
                  pathLength="1"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            )}
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15, duration: 0.7, ease: 'easeOut' }}
            className="font-display mt-8 text-[clamp(2.4rem,6vw,5rem)] leading-[0.98] tracking-tight"
          >
            Diego Alejandro
            <br />
            <span className="italic text-brand">Hernández Blanco</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28, duration: 0.7 }}
            className="mt-4 max-w-xl text-base text-gray-600 dark:text-gray-400 leading-relaxed"
          >
            {t.hero.description}
          </motion.p>

          {/* Las dos entradas principales: grandes y con la misma jerarquia */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.7 }}
            className="mt-7 w-full max-w-3xl grid sm:grid-cols-2 border-t border-black/20 dark:border-white/20"
          >
            <button
              onClick={() => setCurrentPage('projects')}
              className="group flex items-center justify-between gap-4 py-5 sm:pr-8 text-left border-b border-black/20 dark:border-white/20 sm:border-r hover:text-brand transition-colors"
            >
              <span>
                <span className="block text-[11px] uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">01</span>
                <span className="font-display text-3xl sm:text-4xl leading-tight">{t.nav.portfolioFull}</span>
              </span>
              <ArrowUpRight size={30} strokeWidth={1.4} className="shrink-0 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
            </button>
            <button
              onClick={() => setCurrentPage('resume')}
              className="group flex items-center justify-between gap-4 py-5 sm:pl-8 text-left border-b border-black/20 dark:border-white/20 hover:text-brand transition-colors"
            >
              <span>
                <span className="block text-[11px] uppercase tracking-[0.2em] text-gray-500 dark:text-gray-400">02</span>
                <span className="font-display text-3xl sm:text-4xl leading-tight">{t.nav.resume}</span>
              </span>
              <ArrowUpRight size={30} strokeWidth={1.4} className="shrink-0 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.55, duration: 0.7 }}
            className="mt-6 flex flex-col items-center gap-2"
          >
            <button
              onClick={openGmail}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-full brand-gradient text-white text-sm font-semibold hover:scale-[1.03] transition-transform"
            >
              {t.hero.cta}
              <ArrowRight size={16} />
            </button>
            <p className="text-xs text-gray-500 dark:text-gray-400">{t.hero.freeConsult}</p>
          </motion.div>
        </div>

        {/* Ficha de datos, como la de los creditos de una pelicula. En pantallas
            grandes flota arriba a la izquierda; en celular queda al final. */}
        <dl className="hidden lg:block absolute top-28 left-8 w-64 text-left text-[11px] uppercase tracking-[0.14em]">
          {[
            [lang === 'es' ? 'Rol' : 'Role', lang === 'es' ? 'Desarrollador y analista de datos' : 'Developer and data analyst'],
            [lang === 'es' ? 'Base' : 'Based in', lang === 'es' ? 'Ciudad de México · remoto' : 'Mexico City · remote'],
            [lang === 'es' ? 'Enfoque' : 'Focus', lang === 'es' ? 'Datos, automatización, integridad de activos' : 'Data, automation, asset integrity'],
            [lang === 'es' ? 'Idiomas' : 'Languages', lang === 'es' ? 'Español · Inglés' : 'Spanish · English'],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 py-2 border-t border-black/25 dark:border-white/25 last:border-b">
              <dt className="text-gray-500 dark:text-gray-400">{k}</dt>
              <dd className="text-right max-w-[9.5rem] normal-case tracking-normal text-[12px] leading-snug">{v}</dd>
            </div>
          ))}
        </dl>

        <div aria-hidden="true" className="hidden xl:block absolute inset-0 pointer-events-none">
          {CAPTURAS_INICIO.map((c) => (
            <img
              key={c.src}
              src={c.src}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute rounded-lg border border-black/10 dark:border-white/10 shadow-[0_24px_50px_-24px_rgba(0,0,0,0.5)] flota"
              style={{
                [c.lado]: c.x,
                top: c.y,
                width: 'clamp(170px, 14vw, 300px)',
                animationDuration: c.dur,
                animationDelay: c.ret,
                ['--giro' as string]: c.giro,
              }}
            />
          ))}
        </div>
      </section>

      {/* --- Herramientas: tira con el logo de cada una --- */}
      <div className="py-10 border-y border-black/10 dark:border-white/10">
        <p className="text-center text-[11px] uppercase tracking-[0.22em] text-gray-500 dark:text-gray-400 mb-6">
          {lang === 'es' ? 'Herramientas y tecnologías con las que trabajo' : 'Tools and technologies I work with'}
        </p>
        <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
          <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
            {[...HERRAMIENTAS, ...HERRAMIENTAS].map((h, i) => (
              <div key={i} className="flex items-center gap-3 pr-14 shrink-0">
                <span style={{ ['--i' as string]: i % HERRAMIENTAS.length }} className="bob w-11 h-11 rounded-xl bg-white dark:bg-white/10 border border-black/10 dark:border-white/10 flex items-center justify-center shadow-sm">
                  {h.icono}
                </span>
                <span className="text-sm font-semibold tracking-wide text-gray-700 dark:text-gray-300 whitespace-nowrap">{h.nombre}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* --- About --- */}
      <SobreMi titulo={t.nav.about} lang={lang} />

      {/* --- Muestra de analisis (parte de Servicios) --- */}
      <section id="analytics" className="pb-32 px-6 bg-gray-100/50 dark:bg-white/[0.01]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="text-[10px] font-black text-brand uppercase tracking-[0.25em]">
              {lang === 'es' ? 'Muestra de trabajo' : 'Work sample'}
            </span>
            <h3 className="font-display text-4xl md:text-5xl font-normal tracking-tight mb-4 mt-3">{t.analytics.title}</h3>
            <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              {lang === 'es'
                ? 'Estos son los tipos de análisis que entrego dentro de los proyectos para encontrar dónde está el problema. Aquí se muestran con datos de ejemplo; en un proyecto se construyen con los datos de tu operación.'
                : 'These are the kinds of analyses I deliver inside projects to find where the problem is. They are shown here with sample data; in a project they are built from the data of your own operation.'}
            </p>
          </div>

          {/* Cuatro análisis que cuentan la misma historia con datos de ejemplo: el
              Pareto encuentra la causa que más pesa, el Ishikawa busca su raíz, los
              indicadores se comparan con su meta y la tendencia mira hacia adelante */}
          <div className="space-y-8">
            <TarjetaAnalisis
              icono={<BarChart3 className="text-brand" size={20} />}
              titulo={t.analytics.pareto.title}
              desc={t.analytics.pareto.desc}
              escena={<ParetoEscena lang={lang} />}
              grafico={<Suspense fallback={<CargandoBloque alto="h-[360px]" />}><ParetoChartComponent lang={lang} /></Suspense>}
            />
            <TarjetaAnalisis
              invertida
              icono={<Target className="text-brand" size={20} />}
              titulo={t.analytics.ishikawa.title}
              desc={t.analytics.ishikawa.desc}
              escena={<IshikawaEscena lang={lang} />}
              grafico={<Suspense fallback={<CargandoBloque alto="h-[360px]" />}><IshikawaDiagram lang={lang} /></Suspense>}
            />
            <TarjetaKpi lang={lang} titulo={t.analytics.radar.title} desc={t.analytics.radar.desc} />
            <TarjetaAnalisis
              invertida
              icono={<TrendingUp className="text-brand" size={20} />}
              titulo={t.analytics.trends.title}
              desc={t.analytics.trends.desc}
              escena={<TendenciaEscena lang={lang} />}
              grafico={<Suspense fallback={<CargandoBloque alto="h-[360px]" />}><TrendChartComponent lang={lang} /></Suspense>}
            />
          </div>

          <div className="mt-8">
            {/* Dashboard */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="glass p-8 rounded-[40px] border-brand/20 bg-brand/[0.02]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-brand/10 flex items-center justify-center">
                    <Activity className="text-brand" size={20} />
                  </div>
                  <h3 className="text-xl font-bold">{t.analytics.dashboard.title}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true" />
                  <span className="text-[10px] font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
                    {lang === 'es' ? 'Simulación' : 'Simulation'}
                  </span>
                </div>
              </div>
              <Suspense fallback={<CargandoBloque alto="h-[150px]" />}><LiveDashboard lang={lang} /></Suspense>
            </motion.div>
          </div>
        </div>
      </section>

      {/* --- Data Analyzer --- */}
      {/* Moved to separate page */}

      {/* --- Servicios: areas, detalle y muestra de analisis --- */}
      <section id="solutions" className="pt-32 pb-24 px-6 relative overflow-hidden bg-gray-100/50 dark:bg-white/[0.01]">
        <div className="tech-grid opacity-70" />
        <div className="section-halo float-slow w-[500px] h-[500px] bg-brand/10 dark:bg-brand/[0.07] top-1/4 -right-40" />

        <div className="max-w-7xl mx-auto relative">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-black mb-4">{t.services.title}</h2>
            <p className="text-gray-600 dark:text-gray-400 text-lg max-w-2xl mx-auto">
              {lang === 'es'
                ? 'No vendo herramientas sueltas: acompaño el problema desde el diagnóstico hasta que la solución queda funcionando y el equipo sabe usarla.'
                : 'I do not sell isolated tools: I follow the problem from diagnosis until the solution is running and the team knows how to use it.'}
            </p>
          </div>

          <ServiceAreas lang={lang} />

          <div className="text-center mb-12">
            <h3 className="text-2xl md:text-3xl font-black mb-3">
              {lang === 'es' ? 'El detalle de cada servicio' : 'The detail of each service'}
            </h3>
            <p className="text-[11px] font-bold uppercase tracking-widest text-brand">
              {lang === 'es' ? 'Toca cada tarjeta para desplegarla' : 'Tap each card to expand it'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
            {SERVICES.map((service, i) => (
              <ServiceCard key={service.title.en} service={service} lang={lang} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* --- Impacto (propuesta) --- */}
      <HowIWork lang={lang} />

      <ProjectsCta lang={lang} onVerProyectos={() => setCurrentPage('projects')} />

      {/* --- Success Map --- */}
      {/* Moved to separate page */}

      {/* --- Contact --- */}
      <section id="contact" className="py-32 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-4xl md:text-5xl font-black mb-4">{t.contact.title}</h2>
            <p className="text-lg text-gray-600 dark:text-gray-400 max-w-xl mx-auto">
              {t.contact.subtitle}
            </p>
          </div>

          {/* Canales de contacto en rejilla; antes habia un recuadro vacio
              con un icono de chip que no aportaba nada. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            {[
              { onClick: openGmail, icon: Mail, bg: 'bg-brand',
                title: t.contact.gmail, sub: 'dialhebl.dh@gmail.com' },
              { href: 'https://wa.me/573337279204', icon: MessageCircle, bg: 'bg-[#25D366]',
                title: t.contact.whatsapp, sub: '+57 333 727 9204' },
              { href: 'https://wa.me/573216291861', icon: MessageCircle, bg: 'bg-[#25D366]',
                title: t.contact.whatsappPersonal, sub: '+57 321 629 1861' },
              { href: 'https://wa.me/525647901745', icon: MessageCircle, bg: 'bg-[#25D366]',
                title: t.contact.whatsappMx, sub: '+52 56 4790 1745' },
              { href: 'https://www.linkedin.com/in/diego-alejandro-hernandez-blanco-08b64120b',
                icon: Linkedin, bg: 'bg-[#0A66C2]', title: t.contact.linkedin, sub: 'Diego A. Hernández Blanco' },
            ].map((c) => {
              const Icono = c.icon;
              const contenido = (
                <>
                  <div className="flex items-center gap-4 min-w-0">
                    <div className={`w-12 h-12 shrink-0 rounded-xl ${c.bg} flex items-center justify-center`}>
                      <Icono className="text-white" size={22} />
                    </div>
                    <div className="text-left min-w-0">
                      <p className="font-bold truncate">{c.title}</p>
                      <p className="text-sm text-gray-500 truncate">{c.sub}</p>
                    </div>
                  </div>
                  <ChevronRight className="shrink-0 text-gray-400 group-hover:text-brand group-hover:translate-x-1 transition-all" />
                </>
              );
              const clase = "flex items-center justify-between gap-3 p-5 glass rounded-2xl border-gray-200 dark:border-white/5 hover:border-brand/40 transition-all group w-full";
              return c.href ? (
                <a key={c.sub} href={c.href} target="_blank" rel="noreferrer" className={clase}>{contenido}</a>
              ) : (
                <button key={c.sub} onClick={c.onClick} className={clase}>{contenido}</button>
              );
            })}
          </div>

          {/* Disponibilidad: da contexto util antes de que escriban */}
          <div className="glass rounded-2xl border-gray-200 dark:border-white/5 p-5 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm">
            <span className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              {lang === 'es' ? 'Disponible para nuevos proyectos' : 'Available for new projects'}
            </span>
            <span className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
              <MapPin size={15} className="text-brand" />
              {lang === 'es' ? 'Ciudad de México · remoto' : 'Mexico City · remote'}
            </span>
            <span className="flex items-center gap-2 text-gray-600 dark:text-gray-400">
              <Languages size={15} className="text-brand" />
              {lang === 'es' ? 'Español · Inglés' : 'Spanish · English'}
            </span>
          </div>

          <div className="max-w-2xl mx-auto">
            <ContactForm lang={lang} />
          </div>
        </div>
      </section>

      {/* --- Footer --- */}
      <footer className="py-12 px-6 border-t border-gray-200 dark:border-white/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <a href="#hero" aria-label="Didakus · Diego Hernández" className="block">
            <LogoDidakus className="h-12 w-auto" />
          </a>
          
          <p className="text-gray-500 dark:text-gray-500 text-sm">
            {t.footer}
          </p>

          <div className="flex items-center gap-4">
            <a
              href="https://www.linkedin.com/in/diego-alejandro-hernandez-blanco-08b64120b"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn"
              className="p-2 glass rounded-lg hover:text-brand transition-colors"
            >
              <Linkedin size={18} />
            </a>
            <button
              onClick={openGmail}
              aria-label={t.contact.gmail}
              className="p-2 glass rounded-lg hover:text-brand transition-colors"
            >
              <Mail size={18} />
            </button>
          </div>
        </div>
      </footer>

      {/* --- Floating Action Buttons --- */}
      <div className={`fixed bottom-4 right-4 sm:bottom-8 sm:right-8 flex flex-col gap-2.5 z-[100] transition-opacity duration-300 ${pasoElInicio ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <a 
          href="https://wa.me/573337279204" 
          target="_blank"
          rel="noreferrer"
          className="w-11 h-11 bg-gray-900 dark:bg-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform group relative"
          title={t.contact.whatsapp}
        >
          <MessageCircle className="text-white dark:text-gray-900" size={20} />
          <span className="absolute right-full mr-4 glass px-3 py-1 rounded-lg text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            {t.contact.whatsapp}
          </span>
        </a>
        
        <a 
          href="https://www.linkedin.com/in/diego-alejandro-hernandez-blanco-08b64120b" 
          target="_blank"
          rel="noreferrer"
          className="w-11 h-11 bg-gray-900 dark:bg-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform group relative"
          title={t.contact.linkedin}
        >
          <Linkedin className="text-white dark:text-gray-900" size={20} />
          <span className="absolute right-full mr-4 glass px-3 py-1 rounded-lg text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            LinkedIn
          </span>
        </a>

        <a 
          href="https://github.com/DIDAKUS1177/didakus1177.github.io" 
          target="_blank"
          rel="noreferrer"
          className="w-11 h-11 bg-gray-900 dark:bg-white rounded-full hidden sm:flex items-center justify-center shadow-lg hover:scale-110 transition-transform group relative"
          title="GitHub"
        >
          <Github className="text-white dark:text-gray-900" size={20} />
          <span className="absolute right-full mr-4 glass px-3 py-1 rounded-lg text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            GitHub
          </span>
        </a>

        {/* Este boton usaba `glass`, que en modo claro es bg-white/70, con el
            icono en text-white: blanco sobre blanco, desaparecia. Ahora lleva
            fondo solido como los otros cuatro, asi un unico icono blanco
            funciona en ambos temas sin depender de la variante dark. */}
        <button
          onClick={openGmail}
          className="w-11 h-11 bg-gray-900 dark:bg-white rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform group relative"
          title={t.contact.gmail}
        >
          <Mail className="text-white dark:text-gray-900" size={20} />
          <span className="absolute right-full mr-4 glass px-3 py-1 rounded-lg text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            Email
          </span>
        </button>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 30s linear infinite;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(37, 99, 235, 0.5);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(37, 99, 235, 0.8);
        }
      `}} />
    </div>
  );
}

// El movimiento va encendido por defecto, sin depender de la preferencia del
// sistema; el boton de pausa lo apaga y la eleccion se recuerda.
export default function App() {
  const [movimiento, setMovimiento] = useState<boolean>(() => {
    try { return localStorage.getItem('movimiento') !== 'off'; } catch { return true; }
  });

  useEffect(() => {
    document.documentElement.dataset.movimiento = movimiento ? 'on' : 'off';
    try { localStorage.setItem('movimiento', movimiento ? 'on' : 'off'); } catch { /* sin almacenamiento */ }
  }, [movimiento]);

  // La nave y lo que vuela: quien no los quiera los quita con el cohete de arriba
  const [nave, setNave] = useState<boolean>(() => {
    try { return localStorage.getItem('nave') !== 'off'; } catch { return true; }
  });
  useEffect(() => {
    try { localStorage.setItem('nave', nave ? 'on' : 'off'); } catch { /* sin almacenamiento */ }
  }, [nave]);

  return (
    <MotionConfig reducedMotion={movimiento ? 'never' : 'always'}>
      <FondoEspacial nave={nave} />
      <Sitio movimiento={movimiento} setMovimiento={setMovimiento} nave={nave} setNave={setNave} />
    </MotionConfig>
  );
}
