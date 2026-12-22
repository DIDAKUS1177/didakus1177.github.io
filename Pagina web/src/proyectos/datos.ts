// Los proyectos del portafolio. Reglas para agregar o cambiar uno:
// - `fotos` son los archivos de /public/proyectos/{id}/. Antes de subir una captura
//   hay que ampliarla y leerla: nada de nombres de clientes, proveedores, empleados,
//   equipos ni cifras internas. Un proyecto puede ir sin fotos si tiene escena 3D.
// - `cliente` lleva un nombre propio solo si ese cliente lo ha autorizado o ya es
//   público. Si no, se dice a qué se dedica.
import type { Idioma } from '../rutas';

export type Pais = 'España' | 'México' | 'Colombia';
type Texto = Record<Idioma, string>;

export type Proyecto = {
  id: string;
  titulo: Texto;
  cliente: Texto;
  pais: Pais;
  ciudad: string;
  /** Lo que se necesitaba. */
  encargo: Texto;
  /** Lo que hizo Diego. */
  hecho: Texto;
  /** En qué está hoy. */
  estado: Texto;
  etiquetas: Texto[];
  fotos: string[];
  /** `abierta`: cualquiera puede entrar. Sin marcar, pide usuario. */
  enlace?: { url: string; abierta?: boolean };
};

const t = (es: string, en = es): Texto => ({ es, en });

export const PROYECTOS: Proyecto[] = [
  {
    id: '2',
    titulo: t('Gestor de reportes de inspección', 'Inspection report manager'),
    cliente: t('Empresa de inspección industrial', 'Industrial inspection company'),
    pais: 'Colombia',
    ciudad: 'Bogotá',
    encargo: t(
      'Pasar de los datos tomados en campo al informe normalizado sin volver a escribirlos.',
      'Go from field data to the standardized report without typing it all again.',
    ),
    hecho: t(
      '20 aplicaciones móviles para tomar datos y fotos en campo, y una plataforma en FastAPI, PostgreSQL y React que arma el informe de cada técnica en Excel y PDF. También lleva los equipos, los certificados y el personal.',
      '20 mobile apps to capture data and photos in the field, and a FastAPI, PostgreSQL and React platform that builds each technique’s report in Excel and PDF. It also tracks equipment, certificates and staff.',
    ),
    estado: t(
      'En uso. El programa de inspección basada en riesgo (API 581) que migré a Python coincidió en las 433 variables del caso de referencia.',
      'In use. The risk-based inspection program (API 581) I migrated to Python matched all 433 variables of the reference case.',
    ),
    etiquetas: [t('Python'), t('PostgreSQL'), t('Apps de campo', 'Field apps'), t('API 570 · 581')],
    fotos: [],
  },
  {
    id: '6',
    titulo: t('Portal tributario municipal', 'Municipal tax portal'),
    cliente: t('ERPSoft S.A.S. para la Alcaldía de Paipa y 3 más', 'ERPSoft S.A.S. for the Municipality of Paipa and 3 more'),
    pais: 'Colombia',
    ciudad: 'Paipa',
    encargo: t(
      'Que los comerciantes declaren y paguen Industria y Comercio por internet.',
      'Let shops and companies file and pay the local business tax (ICA) online.',
    ),
    hecho: t(
      'La declaración de ICA, retención y autorretención, con la liquidación automática, el formulario oficial en PDF con firma y código de barras, y el pago por PSE o Wompi. La alcaldía ve el recaudo por documento y saca sus informes.',
      'Filing for business tax, withholding and self-withholding, with automatic calculation, the official PDF form with signature and barcode, and payment through PSE or Wompi. The municipality sees what comes in by document and runs its own reports.',
    ),
    estado: t('Funciona en Paipa, Guateque, Macanal y Sutatenza.', 'It runs in Paipa, Guateque, Macanal and Sutatenza.'),
    etiquetas: [t('PHP'), t('SQL Server'), t('Pagos PSE y Wompi', 'PSE and Wompi payments'), t('PDF con firma', 'Signed PDF')],
    fotos: ['1.webp', '2.webp', '3.webp'],
    enlace: { url: 'https://industria-comercio-paipa.erpsoftsas.com/erpsoftsas/dist/reteicaPresentar.php' },
  },
  {
    id: '8',
    titulo: t('Portal de pago del predial', 'Property tax payment portal'),
    cliente: t('ERPSoft S.A.S. para la Alcaldía de Paipa y 4 más', 'ERPSoft S.A.S. for the Municipality of Paipa and 4 more'),
    pais: 'Colombia',
    ciudad: 'Paipa',
    encargo: t(
      'Que cada contribuyente sepa lo que deben sus predios y lo pague sin hacer filas.',
      'Let every taxpayer see what their properties owe and pay it without standing in line.',
    ),
    hecho: t(
      'La persona escoge las vigencias que va a pagar, descarga la factura con código de barras y paga por PSE. Lo construí en PHP y SQL Server sobre la liquidación oficial de cada municipio.',
      'People pick the years they want to pay, download a barcoded invoice and pay through PSE. I built it in PHP and SQL Server on top of each municipality’s official tax calculation.',
    ),
    estado: t(
      'Funciona en Paipa, Guateque, Sutatenza, La Capilla y Santa Rosa de Viterbo, con pago en línea en cuatro de ellos y paz y salvo con firma en Paipa.',
      'It runs in Paipa, Guateque, Sutatenza, La Capilla and Santa Rosa de Viterbo, with online payment in four of them and a signed clearance certificate in Paipa.',
    ),
    etiquetas: [t('PHP'), t('SQL Server'), t('Pagos PSE', 'PSE payments'), t('Paz y salvo', 'Tax clearance')],
    fotos: ['1.webp'],
    enlace: { url: 'https://psepaipa.erpsoftsas.com/' },
  },
  {
    id: '9',
    titulo: t('Gestión predial municipal', 'Municipal property tax system'),
    cliente: t('ERPSoft S.A.S. para la Alcaldía de Paipa y 4 más', 'ERPSoft S.A.S. for the Municipality of Paipa and 4 more'),
    pais: 'Colombia',
    ciudad: 'Paipa',
    encargo: t(
      'Que los funcionarios de Hacienda consulten predios, gestionen el cobro y lleven la fiscalización en un solo sistema.',
      'Give treasury staff one system to look up properties, manage collections and run tax audits.',
    ),
    hecho: t(
      'Lo mantengo y lo amplío en Laravel y SQL Server: rediseñé la interfaz y la factura oficial, y agregué informes en Excel y PDF, permisos por proceso y la carga de las resoluciones catastrales del IGAC.',
      'I maintain and extend it in Laravel and SQL Server: I redesigned the interface and the official invoice, and added Excel and PDF reports, permissions by process and loading of IGAC cadastral resolutions.',
    ),
    estado: t('Lo usan cinco alcaldías de Boyacá.', 'Five municipalities in Boyacá use it.'),
    etiquetas: [t('Laravel'), t('SQL Server'), t('Informes', 'Reports'), t('Permisos por proceso', 'Permissions by process')],
    fotos: ['1.webp'],
    enlace: { url: 'https://predialdocumentos.erpsoftsas.com/gestionmorosos/' },
  },
  {
    id: '1',
    titulo: t('BHR Due Diligence'),
    cliente: t('Business & Human Rights'),
    pais: 'España',
    ciudad: 'Madrid',
    encargo: t(
      'Evaluar en derechos humanos y medio ambiente a los proveedores de una cadena de suministro, en varios idiomas.',
      'Assess a supply chain’s suppliers on human rights and the environment, in several languages.',
    ),
    hecho: t(
      'Formularios multiidioma, tableros que comparan proveedores y países, e informes en Word y PowerPoint que se generan con ayuda de IA. Está hecha en React, Express y PostgreSQL sobre Google Cloud.',
      'Multilingual forms, dashboards that compare suppliers and countries, and Word and PowerPoint reports generated with the help of AI. Built with React, Express and PostgreSQL on Google Cloud.',
    ),
    estado: t(
      'La usa la consultora en sus evaluaciones. Después le agregué la parte ambiental a la evaluación de madurez.',
      'The consultancy uses it in its assessments. I later added the environmental side to the maturity assessment.',
    ),
    etiquetas: [t('React'), t('PostgreSQL'), t('Google Cloud'), t('Informes con IA', 'AI-assisted reports')],
    fotos: ['2.webp', '4.webp'],
    enlace: { url: 'https://fiery-airlock-499117-u7.ue.r.appspot.com/login' },
  },
  {
    id: '3',
    titulo: t('BHR Country Risk Compass'),
    cliente: t('Business & Human Rights'),
    pais: 'España',
    ciudad: 'Madrid',
    encargo: t(
      'Saber qué tan expuesta está una empresa a riesgos de derechos humanos en cada país donde opera.',
      'Know how exposed a company is to human rights risks in each country where it operates.',
    ),
    hecho: t(
      'Un tablero con 194 países y 16 indicadores que cruza esos riesgos con los mercados de la empresa y genera informes en PDF a la medida.',
      'A dashboard with 194 countries and 16 indicators that sets those risks against the company’s markets and generates custom PDF reports.',
    ),
    estado: t(
      'Cada empresa entra a su propia versión, con acceso privado. Por eso aquí no hay capturas.',
      'Each company has its own version with private access, so there are no screenshots here.',
    ),
    etiquetas: [t('Análisis de riesgo', 'Risk analysis'), t('Tableros', 'Dashboards'), t('Informes en PDF', 'PDF reports')],
    fotos: [],
  },
  {
    id: '10',
    titulo: t('Encuesta café México', 'Mexico coffee survey'),
    cliente: t('Business & Human Rights'),
    pais: 'México',
    ciudad: 'Chiapas',
    encargo: t('Encuestar a trabajadores del café en zonas sin internet.', 'Survey coffee workers in areas with no internet.'),
    hecho: t(
      'Una app de campo en AppSheet que los encuestadores llenan en el celular sin conexión, cada uno con su código. También preparé el manual de encuestadores y el tablero de control de calidad con el que se sigue el avance.',
      'An AppSheet field app that enumerators fill in offline on their phones, each with their own code. I also prepared the enumerator manual and the quality-control dashboard used to track progress.',
    ),
    estado: t('Cubre Chiapas y Veracruz.', 'It covers Chiapas and Veracruz.'),
    etiquetas: [t('AppSheet'), t('Sin conexión', 'Offline'), t('Control de calidad', 'Quality control')],
    fotos: ['2.webp', '1.webp'],
  },
  {
    id: '5',
    titulo: t('KG Academy'),
    cliente: t('KG Gestión Integral S.A.S.'),
    pais: 'Colombia',
    ciudad: 'Palmira',
    encargo: t(
      'Dar cursos virtuales de seguridad y salud en el trabajo a varias empresas y certificar a quien los aprueba.',
      'Run online occupational health and safety courses for several companies and certify those who pass.',
    ),
    hecho: t(
      'Catálogo de cursos, constructor de contenido, banco de preguntas con evaluaciones y certificados con un código que cualquiera puede verificar. Cada empresa administra a su gente, sus planes y sus permisos.',
      'Course catalog, content builder, question bank with assessments, and certificates with a code anyone can check. Each company manages its own people, plans and permissions.',
    ),
    estado: t('Está en línea y el catálogo se puede ver sin registrarse.', 'It is online and the catalog is open without signing up.'),
    etiquetas: [t('Next.js'), t('Cursos en línea', 'Online courses'), t('Certificados verificables', 'Verifiable certificates')],
    fotos: ['inicio.webp', 'catalogo.webp', 'curso.webp', 'verificar.webp'],
    enlace: { url: 'https://kg-academy.vercel.app/', abierta: true },
  },
  {
    id: '4',
    titulo: t('Plataforma académica del alto horno', 'Blast furnace learning platform'),
    cliente: t('Acerías Paz del Río'),
    pais: 'Colombia',
    ciudad: 'Sogamoso',
    encargo: t(
      'Enseñar el proceso completo de un alto horno con modelos que se puedan girar y ver por dentro.',
      'Teach the full blast furnace process with models you can rotate and look inside.',
    ),
    hecho: t(
      'Modelos 3D interactivos del cuerpo, las estufas y el escoriadero, con los flujos de aire y gas, la carga por campanas y la salida de escoria.',
      'Interactive 3D models of the furnace body, the stoves and the slag runner, with air and gas flows, bell charging and slag tapping.',
    ),
    estado: t('La entregué también como aplicación de escritorio, para instalarla en planta.', 'I also delivered it as a desktop app, to install it at the plant.'),
    etiquetas: [t('Blender'), t('Modelado 3D', '3D modeling'), t('Python'), t('App de escritorio', 'Desktop app')],
    fotos: ['1.webp', '2.webp', '3.webp', '4.webp'],
  },
];

export const foto = (p: Proyecto, archivo = p.fotos[0]) => (archivo ? `/proyectos/${p.id}/${archivo}` : undefined);
