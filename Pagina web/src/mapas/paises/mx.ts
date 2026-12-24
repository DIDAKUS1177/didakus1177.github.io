// México: qué se puede ver por municipio y de dónde sale.
import type { Bilingue, Indicador, Nombres, Pais } from '../catalogo';
import { delColor, deLosPrecios, delRelieve, HABITANTES, MAYORES, MENORES, personas } from './comun';

const UNIDAD = { es: ['municipio', 'municipios'], en: ['municipality', 'municipalities'] } satisfies Nombres;
const REGION = { es: ['estado', 'estados'], en: ['state', 'states'] } satisfies Nombres;

const CONAPO = {
  proyecta: 2021,
  fuente: { es: 'CONAPO, Reconstrucción y proyecciones de la población de los municipios de México, 1990-2040', en: 'CONAPO, Reconstruction and projections of the population of Mexican municipalities, 1990-2040' },
  url: 'https://www.gob.mx/conapo/documentos/reconstruccion-y-proyecciones-de-la-poblacion-de-los-municipios-de-mexico-1990-2040',
};
const CENSO_MX = {
  fuente: { es: 'INEGI, Censo de Población y Vivienda 2020 y Encuesta Intercensal 2025', en: 'INEGI, 2020 Population and Housing Census and 2025 Intercensal Survey' },
  url: 'https://www.inegi.org.mx/programas/ccpv/2020/',
};
const FINANZAS_MX = {
  fuente: { es: 'INEGI, Estadística de Finanzas Públicas Estatales y Municipales', en: 'INEGI, State and Municipal Public Finance Statistics' },
  url: 'https://www.inegi.org.mx/programas/finanzas/',
};

const INDICADORES: Indicador[] = [
  {
    id: 'poblacion', tema: 'gente', unidad: 'personas', factor: 1, cuenta: true, ...CONAPO,
    nombre: { es: 'Población', en: 'Population' },
    que: { es: 'Personas que viven en cada municipio a mitad de año.', en: 'People living in each municipality at mid-year.' },
    nota: {
      es: 'Hasta 2020 es una reconstrucción del CONAPO y desde 2021, una proyección. En unos pocos municipios la proyección se dispara o se desploma y no parece creíble.',
      en: 'Up to 2020 it is a reconstruction by CONAPO; from 2021 on, a projection. In a few municipalities the projection soars or plunges and does not look credible.',
    },
  },
  {
    id: 'densidad', tema: 'gente', unidad: 'km2', factor: 100, forma: 'log', ...CONAPO,
    nombre: { es: 'Habitantes por km²', en: 'People per km²' },
    que: { es: 'Qué tan junta vive la gente: habitantes por cada kilómetro cuadrado.', en: 'How close together people live: residents per square kilometer.' },
    barras: HABITANTES,
    nota: { es: 'El área se midió sobre los límites oficiales del INEGI.', en: 'Areas were measured on INEGI\'s official boundaries.' },
  },
  {
    id: 'mayores60', tema: 'gente', unidad: 'pct', factor: 100, ...CONAPO,
    nombre: { es: 'Personas de 60 años o más', en: 'People aged 60 or over' },
    que: { es: 'De cada 100 habitantes, cuántos tienen 60 años o más.', en: 'Out of every 100 residents, how many are 60 or over.' },
    barras: MAYORES,
  },
  {
    id: 'menores15', tema: 'gente', unidad: 'pct', factor: 100, ...CONAPO,
    nombre: { es: 'Menores de 15 años', en: 'Children under 15' },
    que: { es: 'De cada 100 habitantes, cuántos tienen menos de 15 años.', en: 'Out of every 100 residents, how many are under 15.' },
    barras: MENORES,
  },
  {
    id: 'ingreso', tema: 'ingresos', unidad: 'mxn', factor: 1000, por: { es: 'al mes por persona', en: 'per person per month' },
    nombre: { es: 'Ingreso por persona', en: 'Income per person' },
    que: { es: 'Lo que entra al hogar en un mes, repartido entre quienes viven en él.', en: 'What a household takes in during a month, split among the people who live in it.' },
    fuente: { es: 'INEGI, Ingreso Corriente para los Municipios de México', en: 'INEGI, Household Income for the Municipalities of Mexico' },
    url: 'https://www.inegi.org.mx/investigacion/icmm/',
    nota: {
      es: 'El INEGI publica el ingreso de cada hogar por trimestre; dividirlo entre los meses y las personas es un cálculo propio. Son estimaciones de un modelo hecho con una encuesta, menos confiables en municipios con poca gente.',
      en: 'INEGI publishes household income per quarter; dividing it by months and people is my own calculation. These are model estimates based on a survey, less reliable in municipalities with few people.',
    },
  },
  {
    id: 'pobreza', tema: 'ingresos', unidad: 'pct', factor: 100,
    nombre: { es: 'Personas en pobreza', en: 'People in poverty' },
    que: { es: 'De cada 100 personas, cuántas están en situación de pobreza.', en: 'Out of every 100 people, how many live in poverty.' },
    barras: personas('personas en pobreza', 'people in poverty'),
    fuente: { es: 'CONEVAL, Medición de la pobreza 2010-2020, indicadores por municipio', en: 'CONEVAL, Poverty measurement 2010-2020, indicators by municipality' },
    url: 'https://www.coneval.org.mx/Medicion/Paginas/Pobreza-municipio-2010-2020.aspx',
    nota: {
      es: 'Cuenta a quien gana menos que la línea de pobreza y además tiene al menos una carencia en educación, salud, seguridad social, vivienda, servicios o alimentación. Después de 2020 no hay medición por municipio. La cifra del país es la suma de los municipios, 44.5\u00a0% en 2020; el CONEVAL publica 43.9\u00a0%, de otra serie. Cada país mide la pobreza de otra forma, y esta no se compara con la de los demás.',
      en: 'It counts people who earn less than the poverty line and also lack at least one of these: education, health care, social security, housing, basic services or food. There is no municipal measurement after 2020. The country figure adds up the municipalities, 44.5% in 2020; CONEVAL publishes 43.9%, from another series. Each country measures poverty differently, so this does not compare with the others.',
    },
  },
  {
    id: 'remesas', tema: 'ingresos', unidad: 'usd', factor: 1000, forma: 'raiz',
    nombre: { es: 'Remesas por habitante', en: 'Remittances per person' },
    que: { es: 'Dólares que llegaron del exterior en el año, divididos entre los habitantes.', en: 'Dollars sent from abroad during the year, divided by the number of residents.' },
    barras: { es: 'dólares recibidos', en: 'dollars received', unidad: 'usd', por: 1000 },
    fuente: { es: 'Banco de México, ingresos por remesas, distribución por municipio', en: 'Bank of Mexico, remittances, distribution by municipality' },
    url: 'https://www.banxico.org.mx/SieInternet/consultarDirectorioInternetAction.do?sector=1&accion=consultarCuadro&idCuadro=CE166&locale=es',
    nota: {
      es: 'El dinero se cuenta donde se cobra: una ciudad con bancos suma lo de los pueblos vecinos. Donde la fuente trae cero aquí sale sin dato, porque no se sabe si nadie cobró o si faltó el registro. Son dólares de cada año, sin descontar la inflación.',
      en: 'Money is counted where it is collected, so a city with banks adds what belongs to nearby towns. Where the source has a zero, the map shows no data, because there is no way to tell whether nobody collected any or the record is missing. These are dollars of each year, not adjusted for inflation.',
    },
  },
  {
    id: 'valor_agregado', tema: 'economia', unidad: 'mxn', factor: 1000, forma: 'raiz',
    nombre: { es: 'Lo que producen sus negocios', en: 'What its businesses produce' },
    que: { es: 'Valor de lo que producen en un año los negocios del municipio, menos sus insumos, por habitante.', en: 'Value of what the municipality\'s businesses produce in a year, minus their inputs, per resident.' },
    barras: { es: 'pesos de valor agregado', en: 'pesos of value added', unidad: 'mxn', por: 1000 },
    fuente: { es: 'INEGI, Censos Económicos 2004, 2009, 2014, 2019 y 2024', en: 'INEGI, Economic Censuses 2004, 2009, 2014, 2019 and 2024' },
    url: 'https://www.inegi.org.mx/programas/ce/2024/',
    nota: {
      es: 'Un campo petrolero o una planta grande disparan la cifra de un municipio pequeño, aunque ese dinero no le llegue a su gente. Los censos no cubren la agricultura ni el gobierno. Si los insumos costaron más que lo producido, la cifra es negativa.',
      en: 'An oil field or a large plant pushes up the figure of a small municipality even if its people never see that money. The censuses leave out farming and government. When inputs cost more than the output, the figure is negative.',
    },
  },
  {
    id: 'internet', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_MX,
    nombre: { es: 'Viviendas con internet', en: 'Homes with internet' },
    que: { es: 'De cada 100 viviendas habitadas, cuántas tienen internet.', en: 'Out of every 100 occupied homes, how many have internet.' },
    barras: personas('viviendas con internet', 'homes with internet'),
    nota: { es: 'El dato de 2020 es de un censo y el de 2025, de una encuesta con margen de error.', en: 'The 2020 figure comes from a census; the 2025 one, from a survey with a margin of error.' },
  },
  {
    id: 'agua', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_MX,
    nombre: { es: 'Viviendas con agua entubada', en: 'Homes with piped water' },
    que: { es: 'De cada 100 viviendas habitadas, cuántas tienen agua entubada en la casa o en su terreno.', en: 'Out of every 100 occupied homes, how many have piped water inside or on their plot.' },
    barras: personas('viviendas con agua entubada', 'homes with piped water'),
    nota: { es: 'Cuenta las que tienen la tubería, aunque el agua no llegue todos los días. El dato de 2020 es de un censo y el de 2025, de una encuesta con margen de error.', en: 'It counts homes with the pipes in place, even if water does not arrive every day. The 2020 figure comes from a census; the 2025 one, from a survey with a margin of error.' },
  },
  {
    id: 'escolaridad', tema: 'hogar', unidad: 'anios', factor: 1, ...CENSO_MX,
    nombre: { es: 'Años de escuela', en: 'Years of schooling' },
    que: { es: 'Grados que aprobaron, en promedio, las personas de 15 años o más.', en: 'Average number of grades completed by people aged 15 or over.' },
    nota: { es: 'El dato de 2020 es de un censo y el de 2025, de una encuesta con margen de error.', en: 'The 2020 figure comes from a census; the 2025 one, from a survey with a margin of error.' },
  },
  {
    id: 'predial', tema: 'cuentas', unidad: 'mxn', factor: 1000, forma: 'raiz', ...FINANZAS_MX,
    nombre: { es: 'Predial por habitante', en: 'Property tax per person' },
    que: { es: 'Impuesto predial que cobró el municipio en el año, dividido entre sus habitantes.', en: 'Property tax collected by the municipality during the year, divided by its residents.' },
    barras: { es: 'pesos de predial', en: 'pesos of property tax', unidad: 'mxn', por: 1000 },
    nota: {
      es: 'Muchos municipios reportan todos sus impuestos en un solo renglón: sin dato no quiere decir que no cobren predial. En la Ciudad de México lo cobra el gobierno central. Las cifras de 2025 son preliminares.',
      en: 'Many municipalities report all their taxes in a single line, so no data does not mean they collect no property tax. In Mexico City the central government collects it. The 2025 figures are preliminary.',
    },
  },
  {
    id: 'dinero', tema: 'cuentas', unidad: 'mxn', factor: 1000, forma: 'raiz', ...FINANZAS_MX,
    nombre: { es: 'Dinero del municipio por habitante', en: 'Municipal money per person' },
    que: { es: 'Todo lo que le entró al ayuntamiento en el año, sin préstamos ni saldos del año anterior, dividido entre sus habitantes.', en: 'Everything the local government took in during the year, without loans or money left from the year before, divided by its residents.' },
    barras: { es: 'pesos recibidos', en: 'pesos received', unidad: 'mxn', por: 1000 },
    nota: { es: 'Las alcaldías de la Ciudad de México no tienen cuentas propias. Las cifras de 2025 son preliminares.', en: 'Mexico City\'s boroughs do not keep accounts of their own. The 2025 figures are preliminary.' },
  },
  {
    id: 'propios', tema: 'cuentas', unidad: 'pct', factor: 100, ...FINANZAS_MX,
    nombre: { es: 'Dinero propio del municipio', en: 'Money the municipality raises itself' },
    que: { es: 'De cada 100 pesos que le entran al ayuntamiento, cuántos cobra él mismo en impuestos, derechos, multas y rentas. El resto llega de la federación y del estado.', en: 'Out of every 100 pesos the local government takes in, how many it collects itself in taxes, fees, fines and rents. The rest comes from the federal and state governments.' },
    nota: { es: 'Las alcaldías de la Ciudad de México no tienen cuentas propias. Las cifras de 2025 son preliminares.', en: 'Mexico City\'s boroughs do not keep accounts of their own. The 2025 figures are preliminary.' },
  },
];

const METODO: Bilingue[] = [
  delRelieve(9, 17, { es: 'un estado', en: 'a state' }),
  {
    es: 'Están los 2469 municipios del censo de 2020. Los nueve que se crearon después van dentro del municipio del que salieron, para poder comparar los años. El archipiélago de Revillagigedo y la isla Guadalupe no aparecen.',
    en: 'The map has the 2469 municipalities of the 2020 census. The nine created later are drawn within the municipality they came from, so that years can be compared. The Revillagigedo islands and Guadalupe Island are not shown.',
  },
  deLosPrecios({ es: 'pesos', en: 'Peso' }, { es: 'del INEGI', en: 'INEGI\'s' }),
  delColor(UNIDAD, REGION),
  {
    es: 'Las cifras que su propia serie desmiente no se pintan: un año muy por encima o muy por debajo de lo normal en ese municipio, un monto idéntico al del año anterior o un censo que se quedó sin los datos de muchas viviendas. La lista de arriba dice cuántas son.',
    en: 'Figures contradicted by their own series are not drawn: a year far above or far below what is normal for that municipality, an amount identical to the previous year\'s, or a census missing data for many homes. The list above says how many there are.',
  },
  {
    es: 'Las divisiones entre habitantes, los pesos constantes y los totales por estado son cálculos propios con los datos publicados. Un estado sale sin dato si los municipios que lo tienen reúnen a menos de la mitad de su gente. Ni el INEGI ni las demás entidades los avalan.',
    en: 'Per-person figures, constant pesos and state totals are my own calculations from the published data. A state shows no data when the municipalities that have it hold less than half of its people. Neither INEGI nor the other agencies endorse them.',
  },
];

export const MX: Pais = {
  nombre: { es: 'México', en: 'Mexico' },
  todo: { es: 'Todo México', en: 'All of Mexico' },
  unidad: UNIDAD,
  cuantos: 2469,
  region: REGION,
  indicadores: INDICADORES,
  cruce: ['propios', 'pobreza'],
  metodo: METODO,
  limites: { es: 'INEGI, Marco Geoestadístico, diciembre de 2025', en: 'INEGI, Geostatistical Framework, December 2025', url: 'https://www.inegi.org.mx/temas/mg/' },
  relieve: { es: 'del INEGI (Relieve continental, 2016), del U.S. Geological Survey (SRTM y GMTED2010) y de la NOAA (ETOPO1)', en: 'INEGI (Continental relief, 2016), the U.S. Geological Survey (SRTM and GMTED2010) and NOAA (ETOPO1)' },
  licencia: { es: 'La población y las edades son del CONAPO, con licencia', en: 'Population and ages come from CONAPO, licensed under', nombre: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed' },
};
