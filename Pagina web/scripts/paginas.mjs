// Último paso de "npm run build": guarda un HTML por página, con su texto, su título y su
// tarjeta para compartir. Así se puede leer antes de que llegue el programa, y los
// buscadores y WhatsApp ven cada página por separado. También escribe el mapa del sitio.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DIST = 'dist';
// en desarrollo React deja anotada en la página la ruta de cada archivo en este computador
process.env.NODE_ENV = 'production';
// dentro de node_modules Node no hereda el tipo del proyecto: hay que decirle que es un módulo
writeFileSync('node_modules/.paginas/package.json', '{"type":"module"}');
const { LUGARES, escribir, SITIO } = await import(pathToFileURL(path.resolve('node_modules/.paginas/servidor.js')).href);
const molde = readFileSync(`${DIST}/index.html`, 'utf8');
const archivos = JSON.parse(readFileSync(`${DIST}/.vite/manifest.json`, 'utf8'));

const seguro = (x) => x.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Cambia algo del molde y avisa si ya no está: mejor que falle aquí y no en el sitio. */
const cambiar = (html, busca, pone) => {
  if (!busca.test(html)) throw new Error(`index.html ya no tiene ${busca}`);
  return html.replace(busca, () => pone);
};

/** Un archivo y todos los que pide para arrancar. */
function conLosSuyos(clave, van = new Set()) {
  const a = archivos[clave];
  if (!a) throw new Error(`${clave} no está en la lista de archivos`);
  if (van.has(a.file)) return van;
  van.add(a.file);
  a.imports?.forEach((i) => conLosSuyos(i, van));
  return van;
}
/** Vite junta algunas páginas con lo que comparten; entonces quedan con su nombre a secas. */
const claveDe = (origen) => (archivos[origen] ? origen
  : Object.keys(archivos).find((k) => k.startsWith(`_${path.parse(origen).name}-`) && archivos[k].isDynamicEntry) ?? origen);
const deEntrada = conLosSuyos('index.html');

const faltan = [];
const hoy = new Date().toISOString().slice(0, 10);
const mapa = [];
for (const lugar of LUGARES) {
  const p = await escribir(lugar);
  const adelanta = new Set(p.origenes.flatMap((o) => [...conLosSuyos(claveDe(o))]).filter((f) => !deEntrada.has(f)));
  let html = molde;
  if (p.camino !== '/') {
    html = cambiar(html, /<title>[^<]*<\/title>/, `<title>${seguro(p.titulo)}</title>`);
    html = cambiar(html, /<meta\s+name="description"\s+content="[^"]*"\s*\/>/, `<meta name="description" content="${seguro(p.descripcion)}" />`);
    html = cambiar(html, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${p.url}" />`);
    html = cambiar(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${p.url}" />`);
    html = cambiar(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${seguro(p.titulo)}" />`);
    html = cambiar(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${seguro(p.descripcion)}" />`);
    html = cambiar(html, /<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${p.tarjeta}" />`);
    html = cambiar(html, /<meta property="og:image:alt" content="[^"]*" \/>/, `<meta property="og:image:alt" content="${seguro(p.titulo)}" />`);
    if (p.nota) html = cambiar(html, /<meta property="og:type" content="website" \/>/, '<meta property="og:type" content="article" />');
  }
  const datos = p.datos ? `\n    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...p.datos }).replace(/</g, '\\u003c')}</script>` : '';
  html = cambiar(html, /\s*<\/head>/, `${[...adelanta].map((f) => `\n    <link rel="modulepreload" crossorigin href="/${f}">`).join('')}${datos}\n  </head>`);
  html = cambiar(html, /<div id="root"><\/div>/, `<div id="root">${p.html}</div>`);
  if (html.includes('file:///')) throw new Error(`${p.camino} lleva una ruta de este computador`);
  const sale = p.camino === '/' ? `${DIST}/index.html` : `${DIST}${p.camino}.html`;
  mkdirSync(path.dirname(sale), { recursive: true });
  writeFileSync(sale, html);
  if (lugar.pagina !== 'publicaciones') mapa.push(p.url);
  if (!existsSync(DIST + p.tarjeta.slice(SITIO.length))) faltan.push(p.tarjeta);
  console.log(`${p.camino.padEnd(46)} ${String(Math.round(html.length / 1024)).padStart(4)} KB`);
}
writeFileSync(`${DIST}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${mapa.map((u) => `  <url>\n    <loc>${u}</loc>\n    <lastmod>${hoy}</lastmod>\n  </url>`).join('\n')}
</urlset>
`);
if (faltan.length) throw new Error(`Falta la imagen para compartir: ${faltan.join(', ')}`);
rmSync(`${DIST}/.vite`, { recursive: true });
console.log(`${LUGARES.length} páginas escritas y ${mapa.length} en el mapa de ${SITIO}`);
process.exit(0);
