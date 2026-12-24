// Las notas técnicas: la ficha de cada una (lo que se ve en la lista) y de dónde se trae
// su texto. Para agregar una: escribir su archivo en notas/articulos y añadirla aquí.
import type { ComponentType } from 'react';
import type { FiguraNota } from '../espacio3d/figurasNotas';
import type { Fuente } from '../Referencia';
import type { Idioma } from '../rutas';

export type Articulo = {
  /** El texto, en el marcado de texto.tsx. */
  es: string;
  en: string;
  /** Las figuras que el texto llama con {{nombre}}. */
  figuras: Record<string, ComponentType<{ lang: Idioma }>>;
  /** Las fuentes, en el orden en que se citan: ese es su número. */
  fuentes: Record<string, Fuente>;
};

export const TEMAS = {
  metalurgia: { es: 'Metalurgia', en: 'Metallurgy' },
  inspeccion: { es: 'Inspección', en: 'Inspection' },
  datos: { es: 'Estadística y datos', en: 'Statistics and data' },
  software: { es: 'Software', en: 'Software' },
  gestion: { es: 'Calidad y gestión', en: 'Quality and management' },
  economia: { es: 'Economía', en: 'Economics' },
};
export type Tema = keyof typeof TEMAS;

type Ficha = { titulo: string; resumen: string };
export type Nota = {
  id: string; figura: FiguraNota; tema: Tema; minutos: number;
  es: Ficha; en: Ficha;
  /** Nombre del archivo en src/notas/articulos. */ archivo: string; traer: () => Promise<{ default: Articulo }>;
};

export const NOTAS: Nota[] = [
  {
    id: 'origen-del-hierro', figura: 'estrella', tema: 'metalurgia', minutos: 9,
    es: {
      titulo: 'De una estrella al alto horno: el viaje del hierro',
      resumen: 'El hierro de un clavo se formó en estrellas que explotaron, se salvó de hundirse en el núcleo de la Tierra recién hecha y pasó un tiempo disuelto en el mar. Qué se sabe de cada etapa y cómo se sabe.',
    },
    en: {
      titulo: 'From a star to the blast furnace: the journey of iron',
      resumen: 'The iron in a nail was made in stars that blew up, escaped sinking into the core of the newborn Earth and spent a while dissolved in the sea. What is known about each stage, and how.',
    },
    archivo: 'hierro', traer: () => import('./articulos/hierro'),
  },
  {
    id: 'alto-horno-por-dentro', figura: 'horno', tema: 'metalurgia', minutos: 8,
    es: {
      titulo: 'Un alto horno por dentro',
      resumen: 'Nadie ha visto por dentro un alto horno entero mientras trabaja. Lo que se sabe salió de hornos apagados de golpe y abiertos capa por capa, de sondas y de la termodinámica. Un recorrido desde la boca hasta el crisol.',
    },
    en: {
      titulo: 'Inside a blast furnace',
      resumen: 'Nobody has seen the whole inside of a working blast furnace. What is known came from furnaces quenched and opened layer by layer, from probes and from thermodynamics. A trip from the throat to the hearth.',
    },
    archivo: 'horno', traer: () => import('./articulos/horno'),
  },
  {
    id: 'balance-de-carga', figura: 'balanza', tema: 'metalurgia', minutos: 8,
    es: {
      titulo: 'El balance de carga, kilo por kilo',
      resumen: 'Cuánto mineral, coque y caliza hacen falta para una tonelada de arrabio, y a dónde va a parar cada elemento. La cuenta completa, hecha a mano y con un modelo que se puede mover.',
    },
    en: {
      titulo: 'The burden balance, kilo by kilo',
      resumen: 'How much ore, coke and limestone it takes to make a tonne of hot metal, and where each element ends up. The whole calculation, by hand and with a model you can move.',
    },
    archivo: 'carga', traer: () => import('./articulos/carga'),
  },
  {
    id: 'diagrama-hierro-carbono', figura: 'cristal', tema: 'metalurgia', minutos: 7,
    es: {
      titulo: 'El mapa del acero: hierro, carbono y la regla de la palanca',
      resumen: 'Un diagrama con más de cien años explica por qué un alambre se dobla y una tapa de alcantarilla se parte. Cómo leerlo, cómo sacarle porcentajes y qué cosas no dice.',
    },
    en: {
      titulo: 'The map of steel: iron, carbon and the lever rule',
      resumen: 'A diagram more than a century old explains why a wire bends and a manhole cover cracks. How to read it, how to get percentages out of it, and what it leaves out.',
    },
    archivo: 'acero', traer: () => import('./articulos/acero'),
  },
  {
    id: 'medicion-de-espesores', figura: 'tubo', tema: 'inspeccion', minutos: 10,
    es: {
      titulo: 'Medir una pared sin cortarla',
      resumen: 'Un eco que vuelve en tres millonésimas de segundo dice cuánto acero queda en un tubo. De ahí a la fecha de la próxima inspección hay cuatro cuentas, y en cada una se puede uno equivocar.',
    },
    en: {
      titulo: 'Measuring a wall without cutting it',
      resumen: 'An echo that comes back in three millionths of a second tells how much steel is left in a pipe. From there to the date of the next inspection there are four calculations, and each one can go wrong.',
    },
    archivo: 'espesores', traer: () => import('./articulos/espesores'),
  },
  {
    id: 'inspeccion-basada-en-riesgo', figura: 'matriz', tema: 'inspeccion', minutos: 8,
    es: {
      titulo: 'Qué revisar primero: probabilidad por consecuencia',
      resumen: 'Ninguna planta alcanza a inspeccionarlo todo. Cómo se calcula el riesgo de un equipo, por qué una inspección baja la probabilidad de falla sin quitar un gramo de corrosión y qué esconde la matriz de colores.',
    },
    en: {
      titulo: 'What to inspect first: probability times consequence',
      resumen: 'No plant can inspect everything. How the risk of a piece of equipment is calculated, why an inspection lowers the probability of failure without removing a gram of corrosion, and what the colored matrix hides.',
    },
    archivo: 'riesgo', traer: () => import('./articulos/riesgo'),
  },
  {
    id: 'prediccion-conforme', figura: 'banda', tema: 'datos', minutos: 8,
    es: {
      titulo: 'Cuándo un modelo debe decir no sé',
      resumen: 'La predicción conforme le pone a cualquier modelo un intervalo con garantía, aunque el modelo sea malo. Cómo funciona, qué promete de verdad y dónde deja de cumplirlo.',
    },
    en: {
      titulo: 'When a model should say I don’t know',
      resumen: 'Conformal prediction gives any model an interval with a guarantee, even if the model is bad. How it works, what it really promises and where the promise breaks.',
    },
    archivo: 'conforme', traer: () => import('./articulos/conforme'),
  },
  {
    id: 'capacidad-de-proceso', figura: 'campana', tema: 'datos', minutos: 7,
    es: {
      titulo: 'Cp, Cpk y de dónde salen los 3.4 defectos por millón',
      resumen: 'Dos números resumen si un proceso cabe en su tolerancia. También se calculan con muy pocos datos, sobre procesos que cambian y con un 3.4 que casi nadie explica.',
    },
    en: {
      titulo: 'Cp, Cpk and where the 3.4 defects per million come from',
      resumen: 'Two numbers sum up whether a process fits its tolerance. They are also calculated with too little data, on processes that drift, and with a 3.4 that hardly anyone explains.',
    },
    archivo: 'capacidad', traer: () => import('./articulos/capacidad'),
  },
  {
    id: 'apps-sin-internet', figura: 'telefonos', tema: 'software', minutos: 8,
    es: {
      titulo: 'Una app que sigue trabajando sin señal',
      resumen: 'Dentro de un tanque o en una vereda no hay cobertura, y el informe hay que llenarlo igual. Qué pasa cuando dos personas editan lo mismo sin verse y cómo evitar que se pierda o se duplique.',
    },
    en: {
      titulo: 'An app that keeps working without a signal',
      resumen: 'Inside a tank or out in the countryside there is no coverage, and the report still has to be filled in. What happens when two people edit the same thing without seeing each other, and how to keep it from getting lost or duplicated.',
    },
    archivo: 'sinsenal', traer: () => import('./articulos/sinsenal'),
  },
  {
    id: 'modelos-de-inferencia', figura: 'galton', tema: 'datos', minutos: 7,
    es: {
      titulo: 'Modelos de inferencia: los más estudiados y cuándo usar cada uno',
      resumen: 'Un mapa de los modelos estadísticos y de aprendizaje que más se estudian para sacar conclusiones de los datos, con la pregunta que responde cada uno y su trampa más común.',
    },
    en: {
      titulo: 'Inference models: the most studied ones and when to use each',
      resumen: 'A map of the statistical and learning models most often studied to draw conclusions from data, with the question each one answers and its most common pitfall.',
    },
    archivo: 'inferencia', traer: () => import('./articulos/inferencia'),
  },
  {
    id: 'escorias-de-alto-horno', figura: 'silicatos', tema: 'metalurgia', minutos: 8,
    es: {
      titulo: 'Escorias de alto horno: teoría básica',
      resumen: 'Qué es la escoria, de qué está hecha, cómo se controlan su basicidad y su viscosidad, cómo retiene el azufre y para qué se usa después.',
    },
    en: {
      titulo: 'Blast furnace slag: basic theory',
      resumen: 'What slag is, what it is made of, how its basicity and viscosity are controlled, how it holds sulfur and what it is used for afterwards.',
    },
    archivo: 'escorias', traer: () => import('./articulos/escorias'),
  },
  {
    id: 'sistemas-integrados-de-gestion', figura: 'aros', tema: 'gestion', minutos: 7,
    es: {
      titulo: 'Sistemas Integrados de Gestión (SIG): calidad, ambiente y seguridad en uno solo',
      resumen: 'Cómo se integran ISO 9001, 14001 y 45001 en un solo sistema, qué comparten y qué hace falta para que funcione y no se vuelva papeleo.',
    },
    en: {
      titulo: 'Integrated Management Systems (IMS): quality, environment and safety in one',
      resumen: 'How ISO 9001, 14001 and 45001 are combined into a single system, what they share and what it takes for it to work instead of turning into paperwork.',
    },
    archivo: 'gestion', traer: () => import('./articulos/gestion'),
  },
  {
    id: 'tasas-de-interes', figura: 'tasas', tema: 'economia', minutos: 9,
    es: {
      titulo: 'El precio del dinero: las tasas de interés en América Latina',
      resumen: 'La tasa que fija un banco central dura un día y termina en la cuota de una hipoteca. Cómo llega hasta ahí, cuánto tarda, qué queda al descontar la inflación y por qué en América Latina suele costar más.',
    },
    en: {
      titulo: 'The price of money: interest rates in Latin America',
      resumen: 'The rate a central bank sets lasts one day and ends up in a mortgage payment. How it gets there, how long it takes, what is left after inflation and why it tends to cost more in Latin America.',
    },
    archivo: 'tasas', traer: () => import('./articulos/tasas'),
  },
  {
    id: 'salario-minimo', figura: 'salario', tema: 'economia', minutos: 9,
    es: {
      titulo: 'Qué pasa cuando sube el salario mínimo',
      resumen: 'Dos modelos dan respuestas opuestas y los estudios llevan treinta años midiendo cuál acierta. Qué dicen del empleo, los precios y los sueldos en América Latina, y a quién no le llega el alza.',
    },
    en: {
      titulo: 'What happens when the minimum wage goes up',
      resumen: 'Two models give opposite answers and studies have spent thirty years testing which one holds. What they say about jobs, prices and pay in Latin America, and who the raise does not reach.',
    },
    archivo: 'salario', traer: () => import('./articulos/salario'),
  },
  {
    id: 'productividad', figura: 'engranajes', tema: 'economia', minutos: 9,
    es: {
      titulo: 'Cómo aumentar la productividad, del país a la planta',
      resumen: 'En México se trabajan más horas que en Alemania y cada una produce menos de la tercera parte. De dónde sale la distancia, qué ha funcionado en experimentos con fábricas y por qué mejorar la estación equivocada no sube la salida.',
    },
    en: {
      titulo: 'How to raise productivity, from the country to the factory floor',
      resumen: 'Mexico works more hours than Germany and each one produces less than a third as much. Where the gap comes from, what has worked in factory experiments, and why improving the wrong station adds no output.',
    },
    archivo: 'productividad', traer: () => import('./articulos/productividad'),
  },
];

const llegaron: Record<string, Articulo> = {};
export const notaDe = (id?: string) => NOTAS.find((n) => n.id === id);
export const articuloDe = (id: string) => llegaron[id] as Articulo | undefined;
export const traerNota = async (id: string) => {
  const nota = notaDe(id);
  if (nota) llegaron[id] ??= (await nota.traer()).default;
};
