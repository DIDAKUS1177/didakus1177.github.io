// De dónde salen los datos que cuenta el juego de la nave. Todas se abrieron y se leyeron,
// y los títulos son los que trae cada página.
import type { Fuente } from '../../Referencia';


const FUENTES = {
  viaLactea: { quien: 'NASA, Imagine the Universe', titulo: 'The Milky Way Galaxy', anio: 's. f.', url: 'https://imagine.gsfc.nasa.gov/science/objects/milkyway1.html' },
  estrellas: { quien: 'Spitzer, NASA/JPL-Caltech', titulo: 'Stars in Andromeda', anio: '2006', url: 'https://www.spitzer.caltech.edu/image/ssc2006-14a2-stars-in-andromeda' },
  m31: { quien: 'NASA', titulo: 'Messier 31 (The Andromeda Galaxy)', anio: '2017', url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-31/' },
  m31polvo: { quien: 'Spitzer, NASA/JPL-Caltech', titulo: 'Andromeda Adrift in Sea of Dust in New NASA Image', anio: '2006', url: 'https://www.spitzer.caltech.edu/news/ssc2006-14-andromeda-adrift-in-sea-of-dust-in-new-nasa-image' },
  choque: { quien: 'ESA', titulo: 'Hubble and Gaia revisit fate of our galaxy', anio: '2025', url: 'https://www.esa.int/Science_Exploration/Space_Science/Hubble_and_Gaia_revisit_fate_of_our_galaxy' },
  cenA: { quien: 'ESO', titulo: 'A Deeper Look at Centaurus A', anio: '2012', url: 'https://www.eso.org/public/news/eso1221/' },
  cenAtamano: { quien: 'NASA, Astronomy Picture of the Day', titulo: 'Centaurus A', anio: '2022', url: 'https://apod.nasa.gov/apod/ap220317.html' },
  cenAchorros: { quien: 'NASA', titulo: 'Radio Telescopes Capture Best-Ever Snapshot of a Black Hole’s Jets', anio: '2011', url: 'https://science.nasa.gov/svs/radio-telescopes-capture-best-ever-snapshot-of-a-black-holes-jets' },
  m104: { quien: 'NASA/STScI', titulo: 'M104: The Sombrero Galaxy', anio: '2004', url: 'https://science.nasa.gov/wp-content/uploads/2023/07/hubble-litho-m104-sombrero-galaxy.pdf' },
  m104foto: { quien: 'NASA', titulo: 'The Majestic Sombrero Galaxy (M104)', anio: 's. f.', url: 'https://science.nasa.gov/asset/hubble/the-majestic-sombrero-galaxy-m104/' },
  m51: { quien: 'NASA', titulo: 'Messier 51 (The Whirlpool Galaxy)', anio: '2017', url: 'https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51' },
  m51tamano: { quien: 'ESA', titulo: 'Whirlpool Galaxy M51', anio: 's. f.', url: 'https://www.esa.int/Science_Exploration/Space_Science/Space_sensations/Whirlpool_Galaxy_M51' },
  m51estrellas: { quien: 'ESA', titulo: 'The whirl of stellar life', anio: '2014', url: 'https://www.esa.int/ESA_Multimedia/Images/2014/01/The_whirl_of_stellar_life' },
  m51planeta: { quien: 'Observatorio Chandra', titulo: 'Whirlpool Galaxy', anio: '2021', url: 'https://chandra.si.edu/photo/2021/m51/' },
  m87: { quien: 'NASA', titulo: 'Hubble ACS Image of Elliptical Galaxy M87', anio: '2008', url: 'https://science.nasa.gov/asset/hubble/hubble-acs-image-of-elliptical-galaxy-m87' },
  sombra: { quien: 'ESO', titulo: 'Astronomers Capture First Image of a Black Hole', anio: '2019', url: 'https://www.eso.org/public/news/eso1907/' },
  cancri: { quien: 'NASA', titulo: 'NASA’s Webb Hints at Possible Atmosphere Surrounding Rocky Exoplanet', anio: '2024', url: 'https://science.nasa.gov/webb/news/nasas-webb-hints-at-possible-atmosphere-surrounding-rocky-exoplanet/' },
  hd: { quien: 'NASA', titulo: 'NASA Hubble Finds a True Blue Planet', anio: '2013', url: 'https://www.nasa.gov/news-release/nasa-hubble-finds-a-true-blue-planet/' },
  hdViento: { quien: 'NASA', titulo: 'Rains of Terror on Exoplanet HD 189733b', anio: '2016', url: 'https://www.nasa.gov/image-article/rains-of-terror-exoplanet-hd-189733b/' },
  wasp: { quien: 'ESO', titulo: 'ESO Telescope Observes Exoplanet Where It Rains Iron', anio: '2020', url: 'https://www.eso.org/public/news/eso2005/' },
  waspDuda: { quien: 'Savel, A. B. et al.', titulo: 'No umbrella needed: Confronting the hypothesis of iron rain on WASP-76b with post-processed general circulation models', anio: '2021', url: 'https://arxiv.org/abs/2109.00163' },
  ogle: { quien: 'ESO', titulo: 'It’s Far, It’s Small, It’s Cool: It’s an Icy Exoplanet!', anio: '2006', url: 'https://www.eso.org/public/news/eso0603/' },
  cha: { quien: 'ESO', titulo: 'Six billion tonnes a second: Rogue planet found growing at record rate', anio: '2025', url: 'https://www.eso.org/public/news/eso2516/' },
  chemcam: { quien: 'NASA/JPL', titulo: 'PIA16075: First Laser-Zapped Rock on Mars', anio: '2012', url: 'https://photojournal.jpl.nasa.gov/catalog/PIA16075' },
  nif: { quien: 'Lawrence Livermore National Laboratory', titulo: 'Achieving Fusion Ignition', anio: '2025', url: 'https://lasers.llnl.gov/science/achieving-fusion-ignition' },
  dartGolpe: { quien: 'NASA', titulo: 'NASA’s DART Mission Hits Asteroid in First-Ever Planetary Defense Test', anio: '2022', url: 'https://www.nasa.gov/news-release/nasas-dart-mission-hits-asteroid-in-first-ever-planetary-defense-test/' },
  dartPrimera: { quien: 'NASA', titulo: 'NASA Confirms DART Mission Impact Changed Asteroid’s Motion in Space', anio: '2022', url: 'https://www.nasa.gov/news-release/nasa-confirms-dart-mission-impact-changed-asteroids-motion-in-space/' },
  dart: { quien: 'NASA/JPL', titulo: 'NASA Study: Asteroid’s Orbit, Shape Changed After DART Impact', anio: '2024', url: 'https://www.jpl.nasa.gov/news/nasa-study-asteroids-orbit-shape-changed-after-dart-impact/' },
  dawn: { quien: 'NASA', titulo: 'Dawn: Ion Propulsion', anio: '2018', url: 'https://science.nasa.gov/mission/dawn/technology/ion-propulsion/' },
  asteroides: { quien: 'NASA', titulo: 'Asteroid Facts', anio: '2017', url: 'https://science.nasa.gov/solar-system/asteroids/facts/' },
  psyche: { quien: 'NASA', titulo: 'Asteroid Psyche', anio: '2017', url: 'https://science.nasa.gov/solar-system/asteroids/16-psyche/' },
  cometas: { quien: 'NASA', titulo: 'Comet Facts', anio: '2017', url: 'https://science.nasa.gov/solar-system/comets/facts/' },
  glicina: { quien: 'ESA', titulo: 'Rosetta’s comet contains ingredients for life', anio: '2016', url: 'https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Rosetta_s_comet_contains_ingredients_for_life' },
  cinturon: { quien: 'Knudsen, I., misión Lucy', titulo: 'The Density of the Asteroid Belt', anio: '2025', url: 'https://lucy.swri.edu/MainBeltDensity.html' },
  quimica: { quien: 'Observatorio Chandra', titulo: 'Chemistry of the Universe', anio: 's. f.', url: 'https://chandra.si.edu/chemistry/' },
  prem: { quien: 'Dziewonski, A. M. y Anderson, D. L.', titulo: 'Preliminary reference Earth model', anio: '1981', url: 'https://doi.org/10.1016/0031-9201(81)90046-7' },
  sol: { quien: 'NASA', titulo: 'Sun Fact Sheet', anio: 's. f.', url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html' },
  tierra: { quien: 'McDonough, W. F.', titulo: 'Earth’s composition: origin, evolution and energy budget', anio: '2025', url: 'https://arxiv.org/abs/2505.02641' },
} satisfies Record<string, Fuente>;
type Id = keyof typeof FUENTES;

const USOS: { es: string; en: string; de: Id[] }[] = [
  { es: 'Las seis galaxias', en: 'The six galaxies', de: ['viaLactea', 'estrellas', 'm31', 'm31polvo', 'choque', 'cenA', 'cenAtamano', 'cenAchorros', 'm104', 'm104foto', 'm51', 'm51tamano', 'm51estrellas', 'm87', 'sombra'] },
  { es: 'Los planetas', en: 'The planets', de: ['cancri', 'hd', 'hdViento', 'wasp', 'waspDuda', 'ogle', 'cha', 'm51planeta'] },
  { es: 'Las armas', en: 'The weapons', de: ['chemcam', 'nif', 'dartGolpe', 'dartPrimera', 'dart', 'dawn'] },
  { es: 'Asteroides, cometas y elementos', en: 'Asteroids, comets and elements', de: ['asteroides', 'psyche', 'cinturon', 'cometas', 'glicina', 'quimica'] },
  { es: 'La Tierra y el Sol', en: 'The Earth and the Sun', de: ['prem', 'sol', 'tierra'] },
];
export const LISTA = USOS.map((u) => ({ ...u, de: u.de.map((id) => FUENTES[id] as Fuente) }));
