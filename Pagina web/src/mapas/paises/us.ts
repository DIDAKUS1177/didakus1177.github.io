// Estados Unidos: qué se puede ver por condado y de dónde sale.
import type { Bilingue, Indicador, Nombres, Pais } from '../catalogo';
import { delColor, deLosPrecios, delRelieve, HABITANTES, MAYORES, MENORES, personas } from './comun';

const UNIDAD = { es: ['condado', 'condados'], en: ['county', 'counties'] } satisfies Nombres;
const REGION = { es: ['estado', 'estados'], en: ['state', 'states'] } satisfies Nombres & { ella?: boolean };

const ESTIMACIONES = {
  fuente: { es: 'U.S. Census Bureau, Population Estimates Program, serie de 2025 e intercensales', en: 'U.S. Census Bureau, Population Estimates Program, Vintage 2025 and intercensal series' },
  url: 'https://www.census.gov/programs-surveys/popest.html',
};
const ACS = {
  fuente: { es: 'U.S. Census Bureau, American Community Survey, estimaciones de cinco años', en: 'U.S. Census Bureau, American Community Survey, 5-year estimates' },
  url: 'https://www.census.gov/programs-surveys/acs',
};
const CENSO_Y_ACS = {
  ...ACS,
  fuente: { es: 'U.S. Census Bureau, censos hasta 2000 y American Community Survey, estimaciones de cinco años', en: 'U.S. Census Bureau, censuses up to 2000 and American Community Survey, 5-year estimates' },
};
const GOBIERNOS = {
  fuente: { es: 'U.S. Census Bureau, Census of Governments: Finance', en: 'U.S. Census Bureau, Census of Governments: Finance' },
  url: 'https://www.census.gov/programs-surveys/gov-finances.html',
};
const CUALES = {
  es: 'Suma el condado, sus ciudades y los distritos escolares y especiales, sin el gobierno del estado. El que abarca varios condados cuenta entero donde tiene la sede, salvo la ciudad de Nueva York, que se reparte por población entre sus cinco condados. La Oficina del Censo estima lo de los gobiernos que no contestan y avisa que no revisó cada uno como una serie: puede haber errores altos.',
  en: 'It adds up the county, its cities and the school and special districts, without the state government. One that spans several counties counts in full where it is based, except New York City, which is split among its five counties by population. The Census Bureau estimates governments that do not answer and warns that it has not reviewed each one as a time series, so there may be large errors.',
};
const LOS_MISMOS = {
  es: 'Suma los mismos gobiernos que el predial, con las mismas advertencias.',
  en: 'It adds up the same governments as the property tax, with the same caveats.',
};
const con = (nota: Bilingue, cola: Bilingue): Bilingue => ({ es: `${nota.es} ${cola.es}`, en: `${nota.en} ${cola.en}` });
const JUNTOS = {
  es: 'A 53 condados y ciudades, casi todos de Virginia, la fuente los publica en grupos: cada uno lleva la cifra del suyo.',
  en: 'The source publishes 53 counties and cities, most of them in Virginia, in groups: each one carries its group\'s figure.',
};

const INDICADORES: Indicador[] = [
  {
    id: 'poblacion', tema: 'gente', unidad: 'personas', factor: 1, cuenta: true, ...ESTIMACIONES,
    nombre: { es: 'Población', en: 'Population' },
    que: { es: 'Personas que viven en cada condado a mitad de año.', en: 'People living in each county at mid-year.' },
    nota: {
      es: 'Son estimaciones de la Oficina del Censo. Las de 1970 a 2019 ya se corrigieron con el censo siguiente; las de 2020 en adelante se revisan todos los años.',
      en: 'These are Census Bureau estimates. Those from 1970 to 2019 were already corrected with the following census; from 2020 on they are revised every year.',
    },
  },
  {
    id: 'densidad', tema: 'gente', unidad: 'km2', factor: 100, forma: 'log', ...ESTIMACIONES,
    nombre: { es: 'Habitantes por km²', en: 'People per km²' },
    que: { es: 'Qué tan junta vive la gente: habitantes por cada kilómetro cuadrado.', en: 'How close together people live: residents per square kilometer.' },
    barras: HABITANTES,
    nota: { es: 'Se divide entre la tierra firme de cada condado, sin lagos ni ríos. Una milla cuadrada son 2.59 kilómetros cuadrados.', en: 'It is divided by each county\'s land area, without lakes or rivers. One square mile is 2.59 square kilometers.' },
  },
  {
    id: 'mayores60', tema: 'gente', unidad: 'pct', factor: 100, ...ESTIMACIONES,
    nombre: { es: 'Personas de 60 años o más', en: 'People aged 60 or over' },
    que: { es: 'De cada 100 habitantes, cuántos tienen 60 años o más.', en: 'Out of every 100 residents, how many are 60 or over.' },
    barras: MAYORES,
  },
  {
    id: 'menores15', tema: 'gente', unidad: 'pct', factor: 100, ...ESTIMACIONES,
    nombre: { es: 'Menores de 15 años', en: 'Children under 15' },
    que: { es: 'De cada 100 habitantes, cuántos tienen menos de 15 años.', en: 'Out of every 100 residents, how many are under 15.' },
    barras: MENORES,
  },
  {
    id: 'hispanos', tema: 'gente', unidad: 'pct', factor: 100, forma: 'raiz', ...ESTIMACIONES,
    nombre: { es: 'Población hispana', en: 'Hispanic population' },
    que: { es: 'De cada 100 habitantes, cuántos se identifican como hispanos o latinos.', en: 'Out of every 100 residents, how many identify as Hispanic or Latino.' },
    barras: personas('personas hispanas', 'Hispanic residents'),
    nota: { es: 'Es lo que cada persona responde, sea de la raza que sea.', en: 'It is what each person answers, whatever their race.' },
  },
  {
    id: 'extranjeros', tema: 'gente', unidad: 'pct', factor: 100, forma: 'raiz', ...CENSO_Y_ACS,
    nombre: { es: 'Personas nacidas en otro país', en: 'People born in another country' },
    que: { es: 'De cada 100 habitantes, cuántos nacieron en otro país.', en: 'Out of every 100 residents, how many were born in another country.' },
    barras: personas('personas nacidas en otro país', 'people born in another country'),
    nota: { es: 'No cuenta a quien nació en Puerto Rico ni a los hijos de estadounidenses nacidos fuera, que son ciudadanos desde que nacen.', en: 'It does not count people born in Puerto Rico or children of Americans born abroad, who are citizens at birth.' },
  },
  {
    id: 'ingreso', tema: 'ingresos', unidad: 'usd', factor: 1000, por: { es: 'al año por persona', en: 'per person per year' },
    nombre: { es: 'Ingreso por persona', en: 'Income per person' },
    que: { es: 'Lo que reciben los habitantes en un año por su trabajo, sus negocios, sus inversiones y las ayudas del gobierno, repartido entre todos.', en: 'What residents receive in a year from work, businesses, investments and government benefits, split among all of them.' },
    fuente: { es: 'U.S. Bureau of Economic Analysis, Personal Income by County, diciembre de 2026', en: 'U.S. Bureau of Economic Analysis, Personal Income by County, December 2026' },
    url: 'https://www.bea.gov/data/income-saving/personal-income-by-county',
    nota: {
      es: `Es el ingreso personal de las cuentas nacionales, antes de impuestos, e incluye lo que no llega en efectivo, como Medicare o el seguro médico que paga la empresa. No cuenta lo que se gana al vender acciones o casas. Donde viven unos pocos muy ricos, el promedio de todos sube. ${JUNTOS.es}`,
      en: `This is personal income from the national accounts, before taxes, and it includes what does not arrive as cash, such as Medicare or employer-paid health insurance. It leaves out gains from selling stocks or homes. Where a few very rich people live, everyone's average goes up. ${JUNTOS.en}`,
    },
  },
  {
    id: 'pobreza', tema: 'ingresos', unidad: 'pct', factor: 100,
    nombre: { es: 'Personas en pobreza', en: 'People in poverty' },
    que: { es: 'De cada 100 personas, cuántas viven con un ingreso por debajo de la línea oficial de pobreza.', en: 'Out of every 100 people, how many live on an income below the official poverty line.' },
    barras: personas('personas en pobreza', 'people in poverty'),
    fuente: { es: 'U.S. Census Bureau, Small Area Income and Poverty Estimates (SAIPE), diciembre de 2026', en: 'U.S. Census Bureau, Small Area Income and Poverty Estimates (SAIPE), December 2026' },
    url: 'https://www.census.gov/programs-surveys/saipe.html',
    nota: {
      es: 'La línea depende del tamaño de la familia. Es la estimación de un modelo que junta una encuesta con registros, y no cuenta a quienes viven en cárceles, asilos, cuarteles o residencias de estudiantes. Cada país mide la pobreza de otra forma, y esta no se compara con la de los demás.',
      en: 'The line depends on family size. This is a model estimate that combines a survey with administrative records, and it leaves out people living in prisons, nursing homes, barracks or college dorms. Each country measures poverty differently, so this does not compare with the others.',
    },
  },
  {
    id: 'sin_seguro', tema: 'ingresos', unidad: 'pct', factor: 100,
    nombre: { es: 'Personas sin seguro médico', en: 'People without health insurance' },
    que: { es: 'De cada 100 personas menores de 65 años, cuántas no tienen seguro médico.', en: 'Out of every 100 people under 65, how many have no health insurance.' },
    barras: personas('personas sin seguro médico', 'people without health insurance'),
    fuente: { es: 'U.S. Census Bureau, Small Area Health Insurance Estimates (SAHIE), agosto de 2026', en: 'U.S. Census Bureau, Small Area Health Insurance Estimates (SAHIE), August 2026' },
    url: 'https://www.census.gov/programs-surveys/sahie.html',
    nota: { es: 'No cuenta a los mayores, que casi todos tienen Medicare, ni a quienes viven en cárceles, cuarteles o residencias de estudiantes. Es la estimación de un modelo que junta una encuesta con registros.', en: 'It leaves out older people, nearly all of whom have Medicare, and people living in prisons, barracks or college dorms. This is a model estimate that combines a survey with administrative records.' },
  },
  {
    id: 'valor_agregado', tema: 'economia', unidad: 'usd', factor: 1000, forma: 'raiz',
    nombre: { es: 'Lo que produce por habitante', en: 'Output per person' },
    que: { es: 'Valor de lo que produce el condado en un año, menos los insumos, dividido entre sus habitantes.', en: 'Value of what the county produces in a year, minus inputs, divided by its residents.' },
    barras: { es: 'dólares de valor agregado', en: 'dollars of value added', unidad: 'usd', por: 1000 },
    fuente: { es: 'U.S. Bureau of Economic Analysis, GDP by County, diciembre de 2026', en: 'U.S. Bureau of Economic Analysis, GDP by County, December 2026' },
    url: 'https://www.bea.gov/data/gdp/gdp-by-county',
    nota: {
      es: `Es el producto interno bruto, y cuenta donde se produce, aunque ese dinero no les llegue a los habitantes. Los pozos de petróleo disparan la cifra donde vive poca gente: Loving, en Texas, tiene 52 habitantes. ${JUNTOS.es}`,
      en: `This is gross domestic product, counted where it is produced, even if the money does not reach residents. Oil wells push up the figure where few people live: Loving, Texas, has 52 residents. ${JUNTOS.en}`,
    },
  },
  {
    id: 'paro', tema: 'economia', unidad: 'pct', factor: 100, ...ACS,
    nombre: { es: 'Desempleo', en: 'Unemployment' },
    que: { es: 'De cada 100 personas que trabajan o buscan trabajo, cuántas no tienen empleo.', en: 'Out of every 100 people working or looking for work, how many have no job.' },
    barras: personas('personas sin empleo', 'unemployed people'),
    nota: { es: 'Cuenta a los civiles de 16 años o más, en el promedio de cinco años. La tasa oficial de cada mes es la de la Oficina de Estadísticas Laborales (BLS) y puede ser distinta.', en: 'It covers civilians aged 16 or over, averaged over five years. The official monthly rate comes from the Bureau of Labor Statistics (BLS) and may differ.' },
  },
  {
    id: 'vivienda', tema: 'hogar', unidad: 'usd', factor: 1000, por: { es: 'por casa', en: 'per home' }, ...ACS,
    nombre: { es: 'Valor de una casa', en: 'Home value' },
    que: { es: 'Valor de la casa del medio entre las que habitan sus dueños: la mitad vale más y la otra mitad, menos.', en: 'Value of the middle home among those lived in by their owners: half are worth more and the other half, less.' },
    nota: { es: 'Es lo que calcula cada dueño al contestar la encuesta.', en: 'It is each owner\'s own estimate when answering the survey.' },
  },
  {
    id: 'internet', tema: 'hogar', unidad: 'pct', factor: 100, ...ACS,
    nombre: { es: 'Hogares con internet', en: 'Homes with internet' },
    que: { es: 'De cada 100 hogares, cuántos pagan internet de banda ancha, aunque sea solo el plan de datos del celular.', en: 'Out of every 100 households, how many pay for broadband internet, even if it is only a cellphone data plan.' },
    barras: personas('hogares con internet', 'homes with internet'),
    nota: { es: 'No dice a qué velocidad llega.', en: 'It does not say how fast the connection is.' },
  },
  {
    id: 'superior', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_Y_ACS,
    nombre: { es: 'Adultos con carrera universitaria', en: 'Adults with a bachelor\'s degree' },
    que: { es: 'De cada 100 personas de 25 años o más, cuántas terminaron una carrera de cuatro años o un posgrado.', en: 'Out of every 100 people aged 25 or over, how many have a bachelor\'s degree or higher.' },
    barras: personas('adultos con carrera universitaria', 'adults with a bachelor\'s degree'),
    nota: { es: 'No cuenta las carreras técnicas de dos años.', en: 'Two-year associate degrees are not counted.' },
  },
  {
    id: 'predial', tema: 'cuentas', unidad: 'usd', factor: 1000, forma: 'raiz', ...GOBIERNOS,
    nombre: { es: 'Predial por habitante', en: 'Property tax per person' },
    que: { es: 'Impuesto a la propiedad que cobraron en el año todos los gobiernos locales del condado, dividido entre sus habitantes.', en: 'Property tax collected during the year by all the local governments in the county, divided by its residents.' },
    barras: { es: 'dólares de predial', en: 'dollars of property tax', unidad: 'usd', por: 1000 },
    nota: con({ es: 'Donde hay petróleo, una central eléctrica o casas de descanso, buena parte la paga gente de afuera. En estados como Virginia también grava los carros y la maquinaria. Ocho de las 30 áreas de Alaska no tienen un gobierno local que lo cobre. En Nevada la mayor parte del de las escuelas pasó al estado en 2021, y por eso cae en 2022.', en: 'Where there is oil, a power plant or vacation homes, much of it is paid by outsiders. In states such as Virginia it also taxes vehicles and machinery. Eight of Alaska\'s 30 areas have no local government that collects it. In Nevada most of the school share moved to the state in 2021, so it falls in 2022.' }, CUALES),
  },
  {
    id: 'dinero', tema: 'cuentas', unidad: 'usd', factor: 1000, forma: 'raiz', ...GOBIERNOS,
    nombre: { es: 'Dinero de los gobiernos locales por habitante', en: 'Local government money per person' },
    que: { es: 'Dinero que recibieron en el año los gobiernos locales del condado, sin contar préstamos, dividido entre sus habitantes.', en: 'Money the county\'s local governments took in during the year, not counting loans, divided by its residents.' },
    barras: { es: 'dólares recibidos', en: 'dollars received', unidad: 'usd', por: 1000 },
    nota: con({ es: 'No cuenta lo que cobran por el agua, la luz, el transporte o las licorerías ni lo que entra a los fondos de pensiones, y no repite lo que se pasan entre ellos. Donde el hospital es público, lo que cobra infla la cifra. La más alta de 2022 es la de Beaver, en Utah, porque el hospital de la ciudad tiene a su nombre decenas de asilos de todo el estado.', en: 'It leaves out what they charge for water, power, transit or liquor stores and what goes into pension funds, and money they pass on to one another is not counted twice. Where the hospital is public, what it charges inflates the figure. The highest for 2022 is Beaver, Utah, because the city hospital holds the licenses of dozens of nursing homes across the state.' }, LOS_MISMOS),
  },
  {
    id: 'propios', tema: 'cuentas', unidad: 'pct', factor: 100, ...GOBIERNOS,
    nombre: { es: 'Dinero propio de los gobiernos locales', en: 'Money local governments raise themselves' },
    que: { es: 'De cada 100 dólares que reciben los gobiernos locales del condado, cuántos cobran ellos mismos en impuestos, tarifas y multas. El resto llega del estado y del gobierno federal.', en: 'Out of every 100 dollars the county\'s local governments take in, how many they collect themselves in taxes, fees and fines. The rest comes from the state and federal governments.' },
    nota: con({ es: 'No cuenta lo que cobran por el agua, la luz, el transporte o las licorerías ni lo que entra a los fondos de pensiones.', en: 'It leaves out what they charge for water, power, transit or liquor stores and what goes into pension funds.' }, LOS_MISMOS),
  },
];

const METODO: Bilingue[] = [
  delRelieve(16, 30, { es: 'un estado', en: 'a state' }),
  {
    es: 'Están los 3144 condados y lo que hace sus veces: las parroquias de Luisiana, los boroughs y las áreas censales de Alaska, las 41 ciudades independientes, casi todas de Virginia, y las regiones de planificación de Connecticut. Hawái va en un recuadro a la misma escala, y Alaska en otro, a poco más de la cuarta parte: ahí cada punto abarca unos 59 kilómetros y las montañas quedan exageradas unas 100 veces. Puerto Rico y los demás territorios no aparecen.',
    en: 'The map has the 3144 counties and their equivalents: Louisiana\'s parishes, Alaska\'s boroughs and census areas, the 41 independent cities, most of them in Virginia, and Connecticut\'s planning regions. Hawaii sits in an inset at the same scale and Alaska in another, at just over a quarter of it: there, each dot covers about 59 kilometers and mountains end up exaggerated about 100 times. Puerto Rico and the other territories are not shown.',
  },
  {
    es: 'Un condado nuevo empieza el año en que la fuente lo separa, y aquel del que salió tampoco tiene dato antes si perdió más de una décima parte de su gente. Connecticut cambió en 2022 sus ocho condados por nueve regiones: donde la fuente da el dato por pueblo la serie se rehízo sumándolos, y en lo demás empieza cuando se publica por región. En Alaska, en 1970 y 1975 solo tienen dato ocho áreas: el resto del estado estaba dividido de otra forma.',
    en: 'A new county starts the year the source separates it, and the one it came from has no earlier data either if it lost more than a tenth of its people. In 2022 Connecticut replaced its eight counties with nine regions: where the source gives data by town the series was rebuilt by adding them up, and for the rest it starts when regional figures are published. In Alaska, only eight areas have data for 1970 and 1975: the rest of the state was divided differently then.',
  },
  {
    es: 'Los indicadores de la American Community Survey juntan las respuestas de cinco años: el dato de 2024 es el promedio de 2020 a 2024. Tienen margen de error, ancho donde vive poca gente. No se pintan las cifras cuyo margen supera la distancia entre un condado bajo y uno alto del país.',
    en: 'The American Community Survey indicators pool five years of answers: the 2024 figure is the average of 2020 to 2024. They have a margin of error, which is wide where few people live. Figures whose margin exceeds the distance between a low and a high county are not drawn.',
  },
  {
    es: 'Las finanzas locales vienen del censo que cada cinco años les pide las cuentas a los gobiernos. Algunos registros llegan incompletos, otros traen a nombre del condado el predial que cobró para las escuelas y las ciudades, y otros suman mucho más de lo que esos gobiernos gastaron. No se pinta la cifra que se delata al compararla con los otros censos o con el gasto, y en cada indicador dice cuántas son. Puede quedar alguna sin detectar.',
    en: 'Local finances come from the census that asks governments for their accounts every five years. Some records arrive incomplete, others credit the county with property tax it collected for schools and cities, and others add up to far more than those governments spent. A figure that gives itself away when compared with the other censuses or with spending is not drawn, and each indicator says how many there are. Some may remain undetected.',
  },
  deLosPrecios({ es: 'dólares', en: 'Dollar' }, { es: 'al consumidor del BLS', en: 'the BLS consumer' }),
  delColor(UNIDAD, REGION),
  {
    es: 'La densidad, los dólares constantes y las divisiones son cálculos propios con los datos publicados. La Oficina del Censo es la fuente solo de los datos originales, y ni ella ni las demás oficinas hicieron ni avalan estas cuentas. El índice de precios se consultó el 23 de diciembre de 2026, y BLS.gov no responde por los datos ni por lo que se calcule con ellos después de esa fecha.',
    en: 'Density, constant dollars and divisions are my own calculations from the published data. The Census Bureau is the source of the original data only, and neither it nor the other agencies made or endorse these calculations. The price index was retrieved on December 23, 2026, and BLS.gov cannot vouch for the data or analyses derived from these data after that date.',
  },
];

export const US: Pais = {
  nombre: { es: 'Estados Unidos', en: 'United States' },
  enFrase: { es: 'Estados Unidos', en: 'the United States' },
  todo: { es: 'Todo Estados Unidos', en: 'All of the United States' },
  unidad: UNIDAD,
  cuantos: 3144,
  region: REGION,
  aLaDerecha: true,
  indicadores: INDICADORES,
  cruce: ['superior', 'pobreza'],
  metodo: METODO,
  limites: {
    es: 'U.S. Census Bureau, archivo cartográfico de condados de 2025', en: 'U.S. Census Bureau, 2025 county cartographic boundary file',
    url: 'https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html',
  },
  relieve: {
    es: 'del U.S. Geological Survey (3DEP, SRTM y GMTED2010), de la NOAA (ETOPO1) y, junto a la frontera, información con la Open Government Licence – Canada', en: 'the U.S. Geological Survey (3DEP, SRTM and GMTED2010), NOAA (ETOPO1) and, along the border, information licensed under the Open Government Licence – Canada',
  },
  licencia: {
    es: 'Los datos son del gobierno federal, y en Estados Unidos son de dominio público. La Oficina del Censo lo explica en su política', en: 'The data comes from the federal government and is in the public domain in the United States. The Census Bureau explains it in its policy',
    nombre: 'DS-027', url: 'https://www2.census.gov/foia/ds_policies/ds027.pdf',
  },
};
