// Las páginas del sitio y sus direcciones. Cada una tiene la suya (/proyectos,
// /curriculum…) para poder enviarla, abrirla en otra pestaña y que Google la
// encuentre. Los enlaces de antes, con #, siguen sirviendo: están impresos en el
// QR y escritos en la hoja de vida, en LinkedIn y en las propuestas.
import { createContext, useContext } from 'react';

export type Idioma = 'es' | 'en';
export type Pagina = 'home' | 'projects' | 'resume' | 'datalab' | 'mapas' | 'notas' | 'publicaciones' | 'horno' | 'nave' | 'mundo';
/** Una página y, si hace falta, la nota abierta, el punto de la página al que se va o lo que
 *  se le pide en la dirección (`pais=mx` en los mapas, `tema=economia` en las notas). */
export type Lugar = { pagina: Pagina; nota?: string; ancla?: string; consulta?: string };

export const SITIO = 'https://didakus-portafolio.web.app';

const CAMINOS: Record<Pagina, string> = {
  home: '/',
  projects: '/proyectos',
  resume: '/curriculum',
  datalab: '/datalab',
  mapas: '/mapas',
  notas: '/notas',
  publicaciones: '/publicaciones',
  horno: '/juegos/alto-horno',
  nave: '/juegos/nave',
  mundo: '/juegos/mundo',
};
const PAGINAS = Object.keys(CAMINOS) as Pagina[];

export const direccion = ({ pagina, nota, ancla, consulta }: Lugar) =>
  `${CAMINOS[pagina]}${nota ? `/${nota}` : ''}${consulta ? `?${consulta}` : ''}${ancla ? `#${ancla}` : ''}`;

/** Qué hay que mostrar en esa dirección. */
export function leerLugar(camino: string, hash: string): Lugar {
  const ancla = decodeURIComponent(hash.replace(/^#/, ''));
  const limpio = camino.replace(/(\/index)?\.html$/, '').replace(/\/+$/, '') || '/';
  if (limpio === '/') {
    // didakus-portafolio.web.app/#resume, la forma de antes
    const deAntes = PAGINAS.find((p) => p !== 'home' && p === ancla);
    return deAntes ? { pagina: deAntes } : { pagina: 'home', ancla: ancla || undefined };
  }
  const nota = limpio.match(/^\/notas\/([\w-]+)$/)?.[1];
  if (nota) return { pagina: 'notas', nota };
  const pagina = PAGINAS.find((p) => CAMINOS[p] === limpio) ?? 'home';
  return { pagina, ancla: ancla || undefined };
}

/** Si ese enlace lleva a la página que ya se está viendo. */
export const esAqui = (a: Lugar, lugar: Lugar) => !a.ancla && a.pagina === lugar.pagina;

/** Título de la pestaña y descripción de cada página, para el navegador y los buscadores. */
export const FICHAS: Record<Pagina, Record<Idioma, { titulo: string; descripcion: string }>> = {
  home: {
    es: {
      titulo: 'Diego Hernández | Software a la medida, informes automáticos y tableros',
      descripcion: 'Aplicaciones de campo, portales de trámites e informes que se generan solos. Ingeniero metalúrgico y desarrollador de software en Ciudad de México, con proyectos en Colombia, México y España.',
    },
    en: {
      titulo: 'Diego Hernández | Custom software, automatic reports and dashboards',
      descripcion: 'Field apps, online service portals and reports that write themselves. Metallurgical engineer and software developer in Mexico City, with projects in Colombia, Mexico and Spain.',
    },
  },
  projects: {
    es: {
      titulo: 'Proyectos de Diego Hernández: inspección, impuestos municipales y datos',
      descripcion: 'Nueve proyectos de software en Colombia, México y España: informes de inspección, portales para pagar impuestos, plataformas de derechos humanos y formación en línea.',
    },
    en: {
      titulo: 'Projects by Diego Hernández: inspection, municipal taxes and data',
      descripcion: 'Nine software projects in Colombia, Mexico and Spain: inspection reports, tax payment portals, human rights platforms and online training.',
    },
  },
  resume: {
    es: {
      titulo: 'Currículum de Diego Alejandro Hernández Blanco',
      descripcion: 'Desarrollador de software e ingeniero metalúrgico. Experiencia, formación, cursos e idiomas, con la hoja de vida en PDF para descargar.',
    },
    en: {
      titulo: 'Resume of Diego Alejandro Hernández Blanco',
      descripcion: 'Software developer and metallurgical engineer. Experience, education, courses and languages, with a PDF resume to download.',
    },
  },
  datalab: {
    es: {
      titulo: 'Data Lab: Pareto y regresión a partir de tu archivo CSV',
      descripcion: 'Carga un CSV y obtén el diagrama de Pareto, la regresión y las estadísticas. El archivo se procesa en tu navegador y no se envía a ningún lado.',
    },
    en: {
      titulo: 'Data Lab: Pareto and regression from your CSV file',
      descripcion: 'Load a CSV and get the Pareto chart, the regression and the statistics. The file is processed in your browser and is never sent anywhere.',
    },
  },
  mapas: {
    es: {
      titulo: 'Mapas de Colombia, México, España, Argentina y EE. UU. con datos oficiales',
      descripcion: 'Más de 15 000 municipios, departamentos y condados de cinco países en un mapa 3D: población, ingresos, pobreza, internet e impuestos, con datos oficiales.',
    },
    en: {
      titulo: 'Maps of Colombia, Mexico, Spain, Argentina and the US from official data',
      descripcion: 'More than 15,000 municipalities, departments and counties in five countries on a 3D map: population, income, poverty, internet and taxes, from official data.',
    },
  },
  notas: {
    es: {
      titulo: 'Notas técnicas de Diego Hernández: ingeniería, estadística y economía',
      descripcion: 'Quince artículos con figuras que se mueven y fuentes verificadas: alto horno, medición de espesores, inspección basada en riesgo, predicción conforme, tasas de interés, salario mínimo y más.',
    },
    en: {
      titulo: 'Technical notes by Diego Hernández: engineering, statistics and economics',
      descripcion: 'Fifteen articles with moving figures and verified sources: blast furnace, thickness measurement, risk-based inspection, conformal prediction, interest rates, the minimum wage and more.',
    },
  },
  publicaciones: {
    es: { titulo: 'Publicaciones de Diego Hernández', descripcion: 'Artículos, ponencias y trabajos de investigación de Diego Hernández.' },
    en: { titulo: 'Publications by Diego Hernández', descripcion: 'Articles, conference papers and research work by Diego Hernández.' },
  },
  horno: {
    es: {
      titulo: 'Juego del alto horno: arma la carga y mira qué arrabio sale',
      descripcion: 'Juego en 3D para aprender el balance de carga de un alto horno. Pesa coque, mineral y caliza, súbelos en los skips, perfora la piquera y mira de qué salieron hechos el arrabio y la escoria.',
    },
    en: {
      titulo: 'Blast furnace game: build the charge and see what iron comes out',
      descripcion: 'A 3D game to learn the burden calculation of a blast furnace. Weigh coke, ore and limestone, send them up in the skips, drill the taphole and see what the hot metal and slag are made of.',
    },
  },
  nave: {
    es: {
      titulo: 'De galaxia en galaxia: juego de naves en 3D con datos reales del universo',
      descripcion: 'Cruza seis galaxias que existen, rompe asteroides con cinco armas y desarma planetas copiados de mundos reales. Cada dato lleva su fuente. Se juega en el navegador, en computador o celular.',
    },
    en: {
      titulo: 'Galaxy to galaxy: a 3D spaceship game with real facts about the universe',
      descripcion: 'Cross six galaxies that exist, break asteroids with five weapons and take apart planets copied from real worlds. Every fact has its source. Play it in the browser, on a computer or a phone.',
    },
  },
  mundo: {
    es: {
      titulo: '¿Cuántos habitantes hay en el recuadro? Juego en 3D con la población del mundo',
      descripcion: 'Un recuadro cae al azar en algún lugar del mundo y tú calculas cuánta gente vive adentro. Con la población de 2025 según la Comisión Europea, kilómetro a kilómetro. Se juega en el navegador, en computador o celular.',
    },
    en: {
      titulo: 'How many people live in the box? A 3D game with the population of the world',
      descripcion: 'A box lands at random somewhere in the world and you estimate how many people live inside. With the 2025 population according to the European Commission, kilometer by kilometer. Play it in the browser, on a computer or a phone.',
    },
  },
};

/** Cambia de página sin recargar. Lo da App.tsx. */
export const Navegar = createContext<(lugar: Lugar) => void>(() => {});
export const useIr = () => useContext(Navegar);
