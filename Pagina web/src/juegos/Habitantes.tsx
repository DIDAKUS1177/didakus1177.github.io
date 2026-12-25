// Página del juego de los habitantes: el juego arriba y, debajo, cómo se cuenta la gente y de dónde salen los datos.
import { useRef } from 'react';
import { cifra } from '../cifra';
import type { Vista } from '../paginas';
import Referencia, { type Fuente } from '../Referencia';
import type { Idioma } from '../rutas';
import { useRevelar } from '../useRevelar';
import Juego from './mundo/Juego';
import { puntos } from './mundo/recuadros';

/** Los puntos salen de la regla del juego, para que el texto diga siempre lo mismo que ella. */
const [DOBLE, CINCO, VACIO] = [puntos(2e8, 1e8), puntos(5e8, 1e8), puntos(10000, 2000)].map((x) => cifra(x));

// La comparación con el Banco Mundial la imprime _tools/mundo/verificar.py.
const COMO: Record<Idioma, [string, string][]> = {
  es: [
    ['Cuadro por cuadro', 'La Comisión Europea calcula cuánta gente vive en cada kilómetro cuadrado del planeta. El juego suma los cuadros que caen dentro del recuadro.'],
    ['Qué tan segura es la cifra', 'Las cifras hasta 2020 son estimaciones hechas con censos. La de 2025 es una proyección: sigue el ritmo al que creció cada zona entre 2000 y 2020 y las perspectivas de población de la ONU. El mundo suma aquí 8232 millones de personas y el Banco Mundial da 8216 millones para el mismo año. La diferencia es de menos de 1\u00a0% en 139 de los 216 países y territorios comparados. Entre los que pasan de un millón de habitantes, las diferencias más grandes son las de Moldavia (25\u00a0%) y Albania (18\u00a0%).'],
    ['Qué es cada luz', 'Un grupo de personas, y el juego dice de cuántas en cada recuadro. Las luces caen donde vive esa gente y en las ciudades grandes se apilan hasta formar torres.'],
    ['Cuánto vale cada respuesta', `Cada recuadro da hasta 1000 puntos y lo que cuenta es por cuántas veces fallas. Decir el doble o la mitad deja ${DOBLE}, cinco veces más o cinco veces menos deja ${CINCO} y diez veces, casi nada. En los lugares casi vacíos hay más margen: si viven 2000 personas y dices 10\u00a0000, te quedan ${VACIO}.`],
    ['Países y fronteras', 'Son los países y territorios con los que la ONU cuenta la población. Las fronteras vienen de Natural Earth, que dibuja quién administra cada lugar, con algunos cambios para seguir esa lista. No son una opinión sobre los territorios en disputa.'],
    ['Las montañas', 'Se ven entre 10 y 26 veces más altas de lo que son, porque a esta distancia no se notarían. Groenlandia y la Antártida salen sin hielo, con la altura de la roca que hay debajo.'],
  ],
  en: [
    ['Square by square', 'The European Commission estimates how many people live in every square kilometer of the planet. The game adds up the squares that fall inside the box.'],
    ['How reliable the figure is', 'The figures up to 2020 are estimates based on censuses. The 2025 one is a projection: it follows how fast each area grew between 2000 and 2020 and the UN population prospects. The world adds up to 8.232 billion people here, and the World Bank gives 8.216 billion for the same year. The gap is under 1% in 139 of the 216 countries and territories compared. Among those with more than a million people, the largest gaps are in Moldova (25%) and Albania (18%).'],
    ['What each light is', 'A group of people, and the game says how many in every box. The lights fall where those people live, and in big cities they pile up into towers.'],
    ['What each answer is worth', `Each box is worth up to 1000 points, and what counts is how many times over or under you are. Saying double or half leaves you ${DOBLE}, five times more or five times less leaves you ${CINCO}, and ten times, almost nothing. Nearly empty places are more forgiving: if 2000 people live there and you say 10,000, you keep ${VACIO}.`],
    ['Countries and borders', 'They are the countries and territories the UN uses to count population. The borders come from Natural Earth, which draws who administers each place, with some changes to follow that list. They are not an opinion on disputed territories.'],
    ['The mountains', 'They look 10 to 26 times taller than they are, because from this far away they would not show. Greenland and Antarctica appear without ice, at the height of the rock underneath.'],
  ],
};

const FUENTES: (Record<Idioma, string> & { de: Fuente[]; nota: Record<Idioma, string>; licencia?: { nombre: string; url: string } })[] = [
  {
    es: 'Población',
    en: 'Population',
    de: [
      { quien: 'European Commission, Joint Research Centre', anio: '2025', titulo: 'GHSL World Urbanisation Prospects projected gridded population estimates (GHS-WUP-POP R2025A)', url: 'https://registry.opendata.aws/ghs-wup-pop/' },
      { quien: 'World Bank', anio: '2026', titulo: 'Population, total, World Development Indicators, dato de 2025', en: 'Population, total, World Development Indicators, 2025 figure', url: 'https://data.worldbank.org/indicator/SP.POP.TOTL' },
    ],
    nota: {
      es: 'El juego usa la cuadrícula de 2025 de la Comisión Europea, sumada en celdas de medio grado. La cifra del Banco Mundial sirvió para comparar. La cuadrícula tiene licencia',
      en: 'The game uses the 2025 grid of the European Commission, added up into half-degree cells. The World Bank figure was used as a check. The grid is licensed under',
    },
    licencia: { nombre: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed' },
  },
  {
    es: 'Países, costas y ciudades',
    en: 'Countries, coasts and cities',
    de: [{ quien: 'Natural Earth', anio: 's. f.', titulo: '1:10m Cultural Vectors, versión 5.1', en: '1:10m Cultural Vectors, version 5.1', url: 'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/' }],
    nota: { es: 'De dominio público.', en: 'In the public domain.' },
  },
  {
    es: 'Relieve',
    en: 'Terrain',
    de: [{ quien: 'Mapzen', anio: 's. f.', titulo: 'Terrain Tiles', url: 'https://registry.opendata.aws/terrain-tiles/' }],
    nota: {
      es: 'Con los modelos ETOPO1, de la National Oceanic and Atmospheric Administration, y GMTED2010, del U.S. Geological Survey.',
      en: 'Built from ETOPO1, by the National Oceanic and Atmospheric Administration, and GMTED2010, by the U.S. Geological Survey.',
    },
  },
];

const Habitantes: Vista = ({ lang }) => {
  const es = lang === 'es';
  const raiz = useRef<HTMLDivElement>(null);
  useRevelar(raiz);
  const h2 = 'font-display text-[clamp(2.2rem,4.6vw,3.4rem)]! leading-[1]!';
  return (
    <div ref={raiz}>
      <Juego lang={lang} />
      <div className="mx-auto max-w-7xl px-5 pb-28 sm:px-8">
        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'Cómo se cuenta la gente' : 'How the people are counted'}</h2>
          <div className="mt-8 grid gap-x-14 gap-y-9 md:grid-cols-2">
            {COMO[lang].map(([a, b]) => (
              <div key={a}>
                <h3 className="text-lg font-semibold">{a}</h3>
                <p className="mt-1.5 text-[15.5px] leading-relaxed text-gray-300">{b}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-20" data-revela>
          <h2 className={h2}>{es ? 'De dónde salen los datos' : 'Where the data comes from'}</h2>
          <dl className="mt-7 border-t border-white/15">
            {FUENTES.map((u) => (
              <div key={u.es} className="grid gap-x-8 gap-y-1.5 border-b border-white/10 py-4 md:grid-cols-[15rem_1fr]">
                <dt className="text-[15px] font-semibold">{u[lang]}</dt>
                <dd className="space-y-1.5 text-[14.5px] leading-relaxed text-gray-300">
                  {u.de.map((f) => <Referencia key={f.url!} f={f} lang={lang} />)}
                  <p className="text-gray-400">
                    {u.nota[lang]}{u.licencia && <> <a href={u.licencia.url} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap underline underline-offset-4 hover:text-white">{u.licencia.nombre}</a>.</>}
                  </p>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
};
export default Habitantes;
