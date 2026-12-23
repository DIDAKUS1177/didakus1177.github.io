// El viaje: seis galaxias ordenadas por distancia, el mundo que cuida cada una, las armas y
// los elementos que sueltan las rocas. Los números salen de las fuentes de fuentes.ts.
import type { FormaGalaxia } from './galaxias';
import type { TipoMundo } from './planeta';

type Texto = { es: string; en: string };

/** De qué están hechas las rocas: carbono, silicatos, metal y hielo. */
export type TipoRoca = 'C' | 'S' | 'M' | 'H';
export const ELEMENTOS = [
  { s: 'H', es: 'Hidrógeno', en: 'Hydrogen', color: '#7cc4ff' },
  { s: 'He', es: 'Helio', en: 'Helium', color: '#ffe08a' },
  { s: 'C', es: 'Carbono', en: 'Carbon', color: '#c3ccdd' },
  { s: 'O', es: 'Oxígeno', en: 'Oxygen', color: '#ff8585' },
  { s: 'Si', es: 'Silicio', en: 'Silicon', color: '#c9a8ff' },
  { s: 'Fe', es: 'Hierro', en: 'Iron', color: '#ff9d45' },
] as const;
/** Qué suelta cada roca al romperse (posiciones de ELEMENTOS; las repetidas salen más). */
export const SUELTA: Record<TipoRoca, number[]> = { C: [2, 3, 4, 2], S: [4, 3, 5, 3], M: [5, 5, 5, 4], H: [0, 3, 0, 2] };

export type Arma = Texto & { gasto: number; color: string; hace: Texto; real: Texto };
export const ARMAS: Arma[] = [
  {
    es: 'Láser', en: 'Laser', gasto: 0, color: '#5fd4ff',
    hace: { es: 'Rápido y sin gasto. Rebota un poco en el metal.', en: 'Fast and free. Metal shrugs some of it off.' },
    real: {
      es: 'El robot Curiosity lleva uno en Marte. Cada pulso pasa de un millón de watts durante 5 milmillonésimas de segundo y vaporiza un punto de la roca para saber de qué está hecha.',
      en: 'The Curiosity rover carries one on Mars. Each pulse tops one million watts for 5 billionths of a second and vaporizes a spot of rock to find out what it is made of.',
    },
  },
  {
    es: 'Plasma', en: 'Plasma', gasto: 4, color: '#ff8b3d',
    hace: { es: 'Esferas que estallan y dañan lo que esté cerca. Buenas contra el metal.', en: 'Orbs that burst and damage whatever is near. Good against metal.' },
    real: {
      es: 'El plasma es gas tan caliente que sus átomos pierden electrones. En abril de 2025, la Instalación Nacional de Ignición sacó 8.6 megajoules de fusión con un pulso láser de 2.08.',
      en: 'Plasma is gas so hot that its atoms lose electrons. In April 2025 the National Ignition Facility got 8.6 megajoules of fusion out of a 2.08 megajoule laser shot.',
    },
  },
  {
    es: 'Misiles', en: 'Missiles', gasto: 11, color: '#ffd166',
    hace: { es: 'Buscan solos lo que tengas más cerca de la mira.', en: 'They home in on whatever is closest to your sight.' },
    real: {
      es: 'En 2022 la sonda DART se estrelló a unos 22 500 km/h contra el asteroide Dimorphos. Le acortó la órbita 33 minutos. Fue la primera vez que alguien cambió a propósito el movimiento de un cuerpo celeste.',
      en: 'In 2022 the DART probe crashed into the asteroid Dimorphos at about 22,500 km/h. It cut 33 minutes off its orbit, the first time anyone changed the motion of a celestial body on purpose.',
    },
  },
  {
    es: 'Haz de iones', en: 'Ion beam', gasto: 15, color: '#9d8bff',
    hace: { es: 'Un rayo continuo que atraviesa todo lo que esté en fila.', en: 'A steady beam that goes through everything in line.' },
    real: {
      es: 'Un motor de iones llevó a la sonda Dawn hasta Vesta y Ceres. Empujaba con la fuerza que hace una hoja de papel sobre la mano, así que tardaba cuatro días en pasar de 0 a 97 km/h.',
      en: 'An ion engine took the Dawn probe to Vesta and Ceres. It pushed as hard as a sheet of paper presses on your hand, so going from 0 to 60 mph took four days.',
    },
  },
  {
    es: 'Bomba de gravedad', en: 'Gravity bomb', gasto: 60, color: '#ff5f9e',
    hace: { es: 'Abre un pozo que traga rocas durante dos segundos y luego estalla.', en: 'Opens a well that swallows rocks for two seconds and then blows up.' },
    real: {
      es: 'Esta sí es ciencia ficción. Lo más parecido que existe pesa demasiado para cargarlo: el agujero negro de M87 tiene la masa de 6500 millones de soles.',
      en: 'This one is science fiction. The closest real thing is too heavy to carry: the black hole in M87 has the mass of 6.5 billion suns.',
    },
  },
];

/** En qué galaxia se consigue cada arma. */
export const DESDE = [0, 0, 0, 1, 2];

export type Jefe = {
  tipo: TipoMundo;
  nombre: string;
  apodo: Texto;
  /** Lo que se sabe del mundo de verdad en que se basa. */
  dato: Texto;
  ataque: 'lava' | 'vidrio' | 'hierro' | 'hielo' | 'gas';
  aviso: Texto;
  corteza: number;                       // golpes que aguanta cada placa
  nucleo: number;
};

export type Galaxia = {
  id: string;
  forma: FormaGalaxia;
  nombre: Texto;
  catalogo?: string;
  clase: Texto;
  distancia: Texto;
  tamano: Texto;
  estrellas?: Texto;
  dato: Texto;
  /** Colores de la nebulosa del fondo. */
  cielo: [number, number, number];
  /** Dónde queda la galaxia en el cielo y qué tan grande se ve al llegar. */
  sitio: [number, number, number];
  /** Cuánto sale de cada roca. */
  rocas: Record<TipoRoca, number>;
  /** La nota más grave de su música, en hercios. */
  nota: number;
  /** Segundos de campo de asteroides antes del jefe. */
  campo: number;
  jefe: Jefe | null;
};

export const GALAXIAS: Galaxia[] = [
  {
    id: 'via-lactea', forma: 'barrada',
    nombre: { es: 'Vía Láctea', en: 'Milky Way' },
    clase: { es: 'Espiral barrada', en: 'Barred spiral' },
    distancia: { es: 'Es la nuestra: el centro queda a unos 26 000 años luz', en: 'Our own: the center is about 26,000 light-years away' },
    tamano: { es: '100 000 años luz de lado a lado', en: '100,000 light-years across' },
    estrellas: { es: 'Entre 100 000 y 400 000 millones de estrellas', en: 'Between 100 and 400 billion stars' },
    dato: { es: 'El Sol tarda unos 250 millones de años en darle una vuelta.', en: 'The Sun takes about 250 million years to go around it once.' },
    cielo: [0x17306b, 0x4a2a6b, 0x7a5a8a], sitio: [34, 22, 62],
    rocas: { C: 0.62, S: 0.34, M: 0.04, H: 0 }, campo: 36, nota: 110,
    jefe: {
      tipo: 'lava', nombre: '55 Cancri e', apodo: { es: 'El planeta de lava', en: 'The lava planet' }, ataque: 'lava', corteza: 5, nucleo: 300,
      dato: { es: 'Está a 41 años luz y mide casi el doble que la Tierra. Su cara de día ronda los 1540 °C y puede tener un océano de magma.', en: 'It is 41 light-years away and almost twice as wide as Earth. Its day side is around 1540 °C and it may have an ocean of magma.' },
      aviso: { es: 'Lanza rocas de lava. Puedes romperlas en el aire.', en: 'It throws lava rocks. You can break them in flight.' },
    },
  },
  {
    id: 'andromeda', forma: 'espiral', catalogo: 'M31',
    nombre: { es: 'Andrómeda', en: 'Andromeda' },
    clase: { es: 'Espiral', en: 'Spiral' },
    distancia: { es: 'A 2.5 millones de años luz', en: '2.5 million light-years away' },
    tamano: { es: 'Unos 260 000 años luz de lado a lado', en: 'About 260,000 light-years across' },
    estrellas: { es: 'Cerca de un billón de estrellas', en: 'About a trillion stars' },
    dato: { es: 'La probabilidad de que choque con la Vía Láctea en los próximos 10 000 millones de años es cercana al 50\u00a0%.', en: 'The odds that it will collide with the Milky Way in the next 10 billion years are close to 50%.' },
    cielo: [0x12336e, 0x25507a, 0x5b7fb8], sitio: [-30, 20, 66],
    rocas: { C: 0.4, S: 0.44, M: 0.14, H: 0.02 }, campo: 38, nota: 98,
    jefe: {
      tipo: 'vidrio', nombre: 'HD 189733 b', apodo: { es: 'El planeta donde llovería vidrio', en: 'The planet where it may rain glass' }, ataque: 'vidrio', corteza: 6, nucleo: 390,
      dato: { es: 'Es azul por las partículas de silicato de sus nubes. Sus vientos llegan a 8700 km/h y arrastrarían el vidrio de lado.', en: 'It is blue because of the silicate particles in its clouds. Its winds reach 8700 km/h and would blow the glass sideways.' },
      aviso: { es: 'El vidrio llega de lado. Muévete arriba o abajo.', en: 'The glass comes in sideways. Move up or down.' },
    },
  },
  {
    id: 'centauro-a', forma: 'polvo', catalogo: 'NGC 5128',
    nombre: { es: 'Centauro A', en: 'Centaurus A' },
    clase: { es: 'Elíptica peculiar', en: 'Peculiar elliptical' },
    distancia: { es: 'A unos 12 millones de años luz', en: 'About 12 million light-years away' },
    tamano: { es: 'Más de 60 000 años luz de lado a lado', en: 'More than 60,000 light-years across' },
    dato: { es: 'Sus chorros inflan nubes que brillan en radio y llegan a casi un millón de años luz de la galaxia.', en: 'Its jets blow up clouds that glow in radio and reach almost a million light-years from the galaxy.' },
    cielo: [0x4a2413, 0x6b2a3d, 0xa06a45], sitio: [30, 17, 60],
    rocas: { C: 0.26, S: 0.4, M: 0.31, H: 0.03 }, campo: 40, nota: 116.5,
    jefe: {
      tipo: 'hierro', nombre: 'WASP-76 b', apodo: { es: 'El planeta de las nubes de hierro', en: 'The planet with iron clouds' }, ataque: 'hierro', corteza: 7, nucleo: 480,
      dato: { es: 'Está a 640 años luz. De día pasa de 2400 °C, suficiente para evaporar metales. Una idea que se discute dice que de noche llueve hierro.', en: 'It is 640 light-years away. By day it tops 2400 °C, enough to vaporize metals. One debated idea says it rains iron at night.' },
      aviso: { es: 'Cae hierro líquido desde arriba. Busca los huecos.', en: 'Liquid iron falls from above. Look for the gaps.' },
    },
  },
  {
    id: 'sombrero', forma: 'canto', catalogo: 'M104',
    nombre: { es: 'Sombrero', en: 'Sombrero' },
    clase: { es: 'Espiral vista casi de canto', en: 'Spiral seen nearly edge-on' },
    distancia: { es: 'A unos 30 millones de años luz', en: 'About 30 million light-years away' },
    tamano: { es: 'Entre 50 000 y 60 000 años luz de lado a lado', en: 'Between 50,000 and 60,000 light-years across' },
    estrellas: { es: 'Varios cientos de miles de millones de estrellas', en: 'Several hundred billion stars' },
    dato: { es: 'La rodean casi 2000 cúmulos globulares de estrellas, diez veces más que a la Vía Láctea.', en: 'Almost 2000 globular star clusters surround it, ten times more than the Milky Way has.' },
    cielo: [0x3a2c4f, 0x24446b, 0x8a7a92], sitio: [-26, 19, 60],
    rocas: { C: 0.3, S: 0.26, M: 0.16, H: 0.28 }, campo: 42, nota: 103.8,
    jefe: {
      tipo: 'hielo', nombre: 'OGLE-2005-BLG-390Lb', apodo: { es: 'El planeta helado', en: 'The frozen planet' }, ataque: 'hielo', corteza: 9, nucleo: 530,
      dato: { es: 'Está a unos 20 000 años luz, hacia el centro de la Vía Láctea. Tiene cinco veces la masa de la Tierra y está a 220 °C bajo cero.', en: 'It is about 20,000 light-years away, toward the center of the Milky Way. It has five times the mass of Earth and sits at 220 °C below zero.' },
      aviso: { es: 'Suelta bloques de hielo que se parten en más bloques.', en: 'It drops ice blocks that split into more blocks.' },
    },
  },
  {
    id: 'remolino', forma: 'remolino', catalogo: 'M51',
    nombre: { es: 'Remolino', en: 'Whirlpool' },
    clase: { es: 'Espiral con una compañera', en: 'Spiral with a companion' },
    distancia: { es: 'A unos 31 millones de años luz', en: 'About 31 million light-years away' },
    tamano: { es: 'Unos 60 000 años luz de lado a lado', en: 'About 60,000 light-years across' },
    estrellas: { es: 'Más de 100 000 millones de estrellas', en: 'More than 100 billion stars' },
    dato: { es: 'Aquí se vio el primer posible planeta fuera de la Vía Láctea. Todavía nadie ha podido confirmarlo.', en: 'This is where the first possible planet outside the Milky Way was seen. Nobody has been able to confirm it yet.' },
    cielo: [0x1c2f6e, 0x6b2458, 0x9a5a9a], sitio: [28, 18, 58],
    rocas: { C: 0.26, S: 0.3, M: 0.3, H: 0.14 }, campo: 44, nota: 87.3,
    jefe: {
      tipo: 'errante', nombre: 'Cha 1107-7626', apodo: { es: 'El planeta sin estrella', en: 'The planet without a star' }, ataque: 'gas', corteza: 9, nucleo: 590,
      dato: { es: 'Flota solo a unos 620 años luz, con entre 5 y 10 veces la masa de Júpiter. En agosto de 2025 tragaba 6000 millones de toneladas de gas y polvo por segundo.', en: 'It drifts alone about 620 light-years away, with 5 to 10 times the mass of Jupiter. In August 2025 it was swallowing 6 billion tonnes of gas and dust per second.' },
      aviso: { es: 'Sus esferas de gas te siguen. Dispárales antes de que lleguen.', en: 'Its gas orbs follow you. Shoot them before they arrive.' },
    },
  },
  {
    id: 'm87', forma: 'eliptica', catalogo: 'M87',
    nombre: { es: 'M87', en: 'M87' },
    clase: { es: 'Elíptica gigante', en: 'Giant elliptical' },
    distancia: { es: 'A unos 54 millones de años luz', en: 'About 54 million light-years away' },
    tamano: { es: 'Unos 120 000 años luz de lado a lado', en: 'About 120,000 light-years across' },
    estrellas: { es: 'Varios billones de estrellas', en: 'Several trillion stars' },
    dato: { es: 'En su centro está el primer agujero negro del que hubo imagen, publicada en 2019. Tiene la masa de 6500 millones de soles.', en: 'At its center is the first black hole ever imaged; the picture came out in 2019. It has the mass of 6.5 billion suns.' },
    cielo: [0x3d2410, 0x2a1b3d, 0x8a5a2e], sitio: [0, 14, 74],
    rocas: { C: 0.3, S: 0.3, M: 0.3, H: 0.1 }, campo: 60, nota: 73.4,
    jefe: null,
  },
];

/** Lo que se cuenta la primera vez que pasa algo en el juego. */
export const DATOS: Record<string, Texto> = {
  C: { es: 'Asteroide de carbono: arcilla y silicatos, muy oscuro. Son los más comunes.', en: 'Carbon asteroid: clay and silicates, very dark. They are the most common.' },
  S: { es: 'Asteroide rocoso: silicatos con níquel y hierro.', en: 'Stony asteroid: silicates with nickel and iron.' },
  M: { es: 'Asteroide metálico, de níquel y hierro. El láser le hace poco: prueba el plasma.', en: 'Metal asteroid, made of nickel and iron. The laser does little to it: try plasma.' },
  H: { es: 'Cometa: gases congelados, roca y polvo. En el cometa 67P se halló glicina, un aminoácido.', en: 'Comet: frozen gases, rock and dust. Glycine, an amino acid, was found on comet 67P.' },
  gigante: { es: 'Este es de los grandes. Psyche, el más famoso de los que tienen mucho metal, mide 280 km y una sonda llega a él en 2029.', en: 'This is one of the big ones. Psyche, the most famous metal-rich asteroid, is 280 km wide and a probe reaches it in 2029.' },
  placa: { es: 'Se soltó un pedazo de corteza. Lo que brilla debajo es el manto: dispárale ahí.', en: 'A piece of crust broke off. What glows underneath is the mantle: shoot it there.' },
  agujero: { es: 'Dispararle no sirve: todo lo que entra lo hace más pesado.', en: 'Shooting it is useless: everything that goes in makes it heavier.' },
};
