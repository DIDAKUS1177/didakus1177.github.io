// El índice del sitio, ordenado por lo que alguien viene a hacer. Lo usan el índice de la
// barra y el pie de página. Al agregar una página, va aquí.
import type { FiguraIndice } from './espacio3d/figurasIndice';
import type { PaisId } from './mapas/datos';
import { NOTAS, TEMAS } from './notas/indice';
import type { Idioma, Lugar } from './rutas';

type Texto = Record<Idioma, string>;
export type Destino = { a: Lugar; figura: FiguraIndice; nombre: Texto; dice: Texto };
export type Grupo = {
  hacer: Texto;
  destinos: Destino[];
  /** Atajos a una parte de la página: el mapa de un país, las notas de un tema. */
  atajos?: { rotulo: Texto; lista: { a: Lugar; nombre: Texto }[] };
};

const PAISES: [PaisId, Texto][] = [
  ['co', { es: 'Colombia', en: 'Colombia' }],
  ['mx', { es: 'México', en: 'Mexico' }],
  ['es', { es: 'España', en: 'Spain' }],
  ['ar', { es: 'Argentina', en: 'Argentina' }],
  ['us', { es: 'Estados Unidos', en: 'United States' }],
];

export const GRUPOS: Grupo[] = [
  {
    hacer: { es: 'Contratarme', en: 'Hire me' },
    destinos: [
      { a: { pagina: 'projects' }, figura: 'sistema', nombre: { es: 'Proyectos', en: 'Projects' }, dice: { es: 'Nueve casos en tres países', en: 'Nine projects in three countries' } },
      { a: { pagina: 'home', ancla: 'solutions' }, figura: 'aplicacion', nombre: { es: 'Servicios', en: 'Services' }, dice: { es: 'Aplicaciones, portales, informes y tableros', en: 'Apps, portals, reports and dashboards' } },
      { a: { pagina: 'resume' }, figura: 'hoja', nombre: { es: 'Currículum', en: 'Resume' }, dice: { es: 'Experiencia, estudios y el PDF', en: 'Experience, education and the PDF' } },
      { a: { pagina: 'home', ancla: 'contact' }, figura: 'mensaje', nombre: { es: 'Contacto', en: 'Contact' }, dice: { es: 'Por WhatsApp o por correo', en: 'On WhatsApp or by email' } },
    ],
  },
  {
    hacer: { es: 'Explorar datos', en: 'Explore data' },
    destinos: [
      { a: { pagina: 'mapas' }, figura: 'relieve', nombre: { es: 'Mapas', en: 'Maps' }, dice: { es: 'Población, ingresos y más, municipio por municipio', en: 'Population, income and more, place by place' } },
      { a: { pagina: 'datalab' }, figura: 'recta', nombre: { es: 'Data Lab', en: 'Data Lab' }, dice: { es: 'Carga un CSV y mira sus gráficas', en: 'Load a CSV and see its charts' } },
    ],
    atajos: {
      rotulo: { es: 'Mapa de', en: 'Map of' },
      lista: PAISES.map(([id, nombre]) => ({ a: { pagina: 'mapas', consulta: `pais=${id}` }, nombre })),
    },
  },
  {
    hacer: { es: 'Leer', en: 'Read' },
    destinos: [
      { a: { pagina: 'notas' }, figura: 'libro', nombre: { es: 'Notas técnicas', en: 'Technical notes' }, dice: { es: `${NOTAS.length} artículos con figuras que se mueven`, en: `${NOTAS.length} articles with moving figures` } },
    ],
    atajos: {
      rotulo: { es: 'Notas de', en: 'Notes on' },
      lista: Object.entries(TEMAS).map(([id, nombre]) => ({ a: { pagina: 'notas', consulta: `tema=${id}` }, nombre })),
    },
  },
  {
    hacer: { es: 'Jugar', en: 'Play' },
    destinos: [
      { a: { pagina: 'horno' }, figura: 'horno', nombre: { es: 'Alto horno', en: 'Blast furnace' }, dice: { es: 'Arma la carga y saca el hierro', en: 'Build the charge and tap the iron' } },
      { a: { pagina: 'nave' }, figura: 'nave', nombre: { es: 'Nave espacial', en: 'Spaceship' }, dice: { es: 'Seis galaxias y cinco armas', en: 'Six galaxies and five weapons' } },
      { a: { pagina: 'mundo' }, figura: 'mundo', nombre: { es: 'Habitantes', en: 'World population' }, dice: { es: 'Adivina cuántos viven en el recuadro', en: 'Guess how many live in the box' } },
    ],
  },
  {
    hacer: { es: 'Conocerme', en: 'Get to know me' },
    destinos: [
      { a: { pagina: 'home', ancla: 'about' }, figura: 'persona', nombre: { es: 'Quién soy', en: 'About me' }, dice: { es: 'Un ingeniero metalúrgico que programa', en: 'A metallurgical engineer who codes' } },
      { a: { pagina: 'home', ancla: 'process' }, figura: 'pasos', nombre: { es: 'Cómo trabajo', en: 'How I work' }, dice: { es: 'Del primer mensaje a la entrega', en: 'From the first message to delivery' } },
    ],
  },
];
