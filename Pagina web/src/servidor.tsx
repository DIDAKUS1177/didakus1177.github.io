// Las páginas del sitio escritas de antemano. scripts/paginas.mjs llama a esto al compilar
// y guarda un HTML por dirección, para que se lea algo antes de que llegue el programa.
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { NOTAS, TEMAS } from './notas/indice';
import { traer } from './paginas';
import { FICHAS, SITIO, direccion, type Lugar, type Pagina } from './rutas';

export { SITIO };

/** De dónde sale cada página: con esto se sabe qué archivos adelantar. */
const ORIGEN: Record<Pagina, string> = {
  home: 'src/inicio/Inicio.tsx',
  projects: 'src/proyectos/Proyectos.tsx',
  resume: 'src/Resume.tsx',
  datalab: 'src/DataLab.tsx',
  mapas: 'src/mapas/Mapas.tsx',
  notas: 'src/Conocimiento.tsx',
  publicaciones: 'src/Conocimiento.tsx',
  horno: 'src/juegos/AltoHorno.tsx',
  nave: 'src/juegos/NaveEspacial.tsx',
  mundo: 'src/juegos/Habitantes.tsx',
};

/** Imagen que se ve al compartir el enlace, en public/tarjetas. */
const TARJETA: Partial<Record<Pagina, string>> = { projects: 'proyectos', resume: 'curriculum', datalab: 'datalab', mapas: 'mapas', notas: 'notas', horno: 'alto-horno', nave: 'nave', mundo: 'mundo' };

export const LUGARES: Lugar[] = [
  ...(Object.keys(FICHAS) as Pagina[]).map((pagina) => ({ pagina })),
  ...NOTAS.map((n) => ({ pagina: 'notas' as const, nota: n.id })),
];

export async function escribir(lugar: Lugar) {
  await traer(lugar);
  const nota = NOTAS.find((n) => n.id === lugar.nota);
  const url = SITIO + direccion(lugar);
  const { titulo, descripcion } = nota
    ? { titulo: `${nota.es.titulo} | Diego Hernández`, descripcion: nota.es.resumen }
    : FICHAS[lugar.pagina].es;
  const origenes = [ORIGEN[lugar.pagina]];
  if (nota) origenes.push(`src/notas/articulos/${nota.archivo}.tsx`);
  const tarjeta = `${SITIO}/tarjetas/${nota?.id ?? TARJETA[lugar.pagina] ?? 'inicio'}.jpg`;
  const autor = { '@id': `${SITIO}/#diego` };
  // lo que leen los buscadores, además del texto
  const datos = nota
    ? { '@type': 'TechArticle', headline: nota.es.titulo, description: nota.es.resumen, about: TEMAS[nota.tema].es, url, image: tarjeta, inLanguage: ['es', 'en'], timeRequired: `PT${nota.minutos}M`, author: autor }
    : ['horno', 'nave', 'mundo'].includes(lugar.pagina)
      ? { '@type': 'VideoGame', name: titulo.split(/:|(?<=\?) /)[0], description: descripcion, url, image: tarjeta, inLanguage: ['es', 'en'], gamePlatform: 'Navegador web', isAccessibleForFree: true, author: autor }
      : lugar.pagina === 'mapas'
        ? { '@type': 'WebApplication', name: titulo.split(':')[0], description: descripcion, url, image: tarjeta, inLanguage: ['es', 'en'], applicationCategory: 'EducationalApplication', operatingSystem: 'Navegador web', isAccessibleForFree: true, author: autor }
        : undefined;
  return { camino: direccion(lugar), url, titulo, descripcion, tarjeta, origenes, nota: Boolean(nota), datos, html: renderToString(<StrictMode><App inicial={lugar} /></StrictMode>) };
}
