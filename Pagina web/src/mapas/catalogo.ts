// Los indicadores de cada país: qué mide cada uno, en qué unidad y de dónde sale.
import type { Idioma } from '../rutas';
import type { PaisId } from './datos';
import type { Forma, Tono } from './escala';

export type Bilingue = Record<Idioma, string>;
export type Unidad = 'personas' | 'pct' | 'cada100' | 'km2' | 'anios' | 'mxn' | 'cop' | 'usd';
export type Tema = 'gente' | 'ingresos' | 'economia' | 'hogar' | 'cuentas';

export const TEMAS: Record<Tema, Bilingue & { tono: Tono }> = {
  gente: { es: 'Gente', en: 'People', tono: 'azul' },
  ingresos: { es: 'Ingresos y pobreza', en: 'Income and poverty', tono: 'ambar' },
  economia: { es: 'Economía', en: 'Economy', tono: 'violeta' },
  hogar: { es: 'Hogar y escuela', en: 'Home and school', tono: 'verde' },
  cuentas: { es: 'Cuentas del municipio', en: 'Municipal finances', tono: 'coral' },
};

export type Indicador = {
  id: string;
  tema: Tema;
  nombre: Bilingue;
  /** Lo que mide, en una frase. */
  que: Bilingue;
  unidad: Unidad;
  /** Valor = numerador / denominador * factor. El dinero viaja en miles. Lo que es una cuenta no tiene denominador y se ve en barras. */
  factor: number;
  cuenta?: boolean;
  /** Qué son las barras cuando se piden: "personas en pobreza". Sin esto no hay barras. */
  barras?: Bilingue & { unidad: Unidad; por: number };
  /** Con `raiz` o `log`, para cuando casi todos los valores son pequeños y unos pocos, enormes. */
  forma?: Forma;
  /** Desde este año son proyecciones. */
  proyecta?: number;
  fuente: Bilingue;
  url: string;
  /** Con qué cuidado hay que leerlo. */
  nota?: Bilingue;
};

const personas = (es: string, en: string) => ({ es, en, unidad: 'personas' as const, por: 1 });
const HABITANTES = personas('habitantes', 'residents');
const MAYORES = personas('personas de 60 años o más', 'people aged 60 or over');
const MENORES = personas('menores de 15 años', 'children under 15');

/** De dónde salen los indicadores que comparten fuente. */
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
const POBLACION_CO = {
  proyecta: 2018,
  fuente: { es: 'DANE, estimaciones y proyecciones de población municipal', en: 'DANE, municipal population estimates and projections' },
  url: 'https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/proyecciones-de-poblacion',
};
const CENSO_CO = {
  fuente: { es: 'DANE, Censo Nacional de Población y Vivienda 2018', en: 'DANE, 2018 National Population and Housing Census' },
  url: 'https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/censo-nacional-de-poblacion-y-vivenda-2018/informacion-tecnica',
};
const VALOR_CO = {
  fuente: { es: 'DANE, cuentas nacionales departamentales, valor agregado por municipio', en: 'DANE, departmental national accounts, value added by municipality' },
  url: 'https://www.dane.gov.co/index.php/estadisticas-por-tema/cuentas-nacionales/cuentas-nacionales-departamentales',
};
const CUIPO = {
  fuente: { es: 'Contraloría General de la República, CUIPO, ejecución de ingresos', en: 'Contraloría General de la República, CUIPO, revenue execution' },
  url: 'https://www.datos.gov.co/d/9axr-9gnb',
};
const POCO_CO = {
  es: 'Lo reporta cada municipio. Un valor de unos pocos pesos por habitante puede ser un reporte incompleto. San Andrés no tiene alcaldía: son las cuentas de la Gobernación.',
  en: 'Each municipality reports its own figures. A value of just a few pesos per person may be an incomplete report. San Andrés has no municipal government, so these are the department\'s accounts.',
};

const MX: Indicador[] = [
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
    id: 'ingreso', tema: 'ingresos', unidad: 'mxn', factor: 1000,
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
      es: 'Cuenta a quien gana menos que la línea de pobreza y además tiene al menos una carencia en educación, salud, seguridad social, vivienda, servicios o alimentación. Después de 2020 no hay medición por municipio. La cifra del país es la suma de los municipios, 44.5\u00a0% en 2020; el CONEVAL publica 43.9\u00a0%, de otra serie. La pobreza de Colombia se mide de otra forma y no se compara con esta.',
      en: 'It counts people who earn less than the poverty line and also lack at least one of these: education, health care, social security, housing, basic services or food. There is no municipal measurement after 2020. The country figure adds up the municipalities, 44.5% in 2020; CONEVAL publishes 43.9%, from another series. Colombia measures poverty differently, so the two do not compare.',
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

const CO: Indicador[] = [
  {
    id: 'poblacion', tema: 'gente', unidad: 'personas', factor: 1, cuenta: true, ...POBLACION_CO,
    nombre: { es: 'Población', en: 'Population' },
    que: { es: 'Personas que viven en cada municipio.', en: 'People living in each municipality.' },
    nota: {
      es: 'Hasta 2017 son estimaciones y desde 2018, proyecciones hechas con el censo de ese año. En 1985 había 1017 municipios y hoy son 1103: cuando nace uno, baja la población del municipio del que salió.',
      en: 'Up to 2017 they are estimates; from 2018 on, projections based on that year\'s census. In 1985 there were 1017 municipalities and today there are 1103: when a new one is created, the population of the one it came from drops.',
    },
  },
  {
    id: 'densidad', tema: 'gente', unidad: 'km2', factor: 100, forma: 'log', ...POBLACION_CO,
    nombre: { es: 'Habitantes por km²', en: 'People per km²' },
    que: { es: 'Qué tan junta vive la gente: habitantes por cada kilómetro cuadrado.', en: 'How close together people live: residents per square kilometer.' },
    barras: HABITANTES,
    nota: { es: 'El área se midió sobre los límites oficiales del DANE, que son los de hoy en todos los años.', en: 'Areas were measured on DANE\'s official boundaries; today\'s boundaries are used for every year.' },
  },
  {
    id: 'mayores60', tema: 'gente', unidad: 'pct', factor: 100, ...POBLACION_CO,
    nombre: { es: 'Personas de 60 años o más', en: 'People aged 60 or over' },
    que: { es: 'De cada 100 habitantes, cuántos tienen 60 años o más.', en: 'Out of every 100 residents, how many are 60 or over.' },
    barras: MAYORES,
    nota: { es: 'Antes y después de 2018 las edades salen de series distintas, y en algunos municipios no empatan.', en: 'Ages before and after 2018 come from different series, and in some municipalities they do not match up.' },
  },
  {
    id: 'menores15', tema: 'gente', unidad: 'pct', factor: 100, ...POBLACION_CO,
    nombre: { es: 'Menores de 15 años', en: 'Children under 15' },
    que: { es: 'De cada 100 habitantes, cuántos tienen menos de 15 años.', en: 'Out of every 100 residents, how many are under 15.' },
    barras: MENORES,
    nota: { es: 'Antes y después de 2018 las edades salen de series distintas, y en algunos municipios no empatan.', en: 'Ages before and after 2018 come from different series, and in some municipalities they do not match up.' },
  },
  {
    id: 'pobreza', tema: 'ingresos', unidad: 'pct', factor: 100,
    nombre: { es: 'Personas en pobreza', en: 'People in poverty' },
    que: { es: 'De cada 100 personas, cuántas están en pobreza multidimensional.', en: 'Out of every 100 people, how many live in multidimensional poverty.' },
    barras: personas('personas en pobreza', 'people in poverty'),
    fuente: { es: 'DANE, medida de pobreza multidimensional municipal de fuente censal 2018', en: 'DANE, municipal multidimensional poverty measure from the 2018 census' },
    url: 'https://www.dane.gov.co/index.php/estadisticas-por-tema/pobreza-y-condiciones-de-vida/pobreza-y-desigualdad/medida-de-pobreza-multidimensional-de-fuente-censal',
    nota: {
      es: 'Cuenta a quien vive en un hogar con al menos la tercera parte de las privaciones que mide el DANE en educación, niñez, salud, trabajo y vivienda. No se compara con el índice oficial de cada año, que sale de una encuesta, ni con la pobreza de México, que mira el ingreso.',
      en: 'It counts people in households with at least a third of the deprivations DANE measures in education, childhood, health, work and housing. It does not compare with the official yearly index, which comes from a survey, or with Mexico\'s poverty, which looks at income.',
    },
  },
  {
    id: 'valor_agregado', tema: 'economia', unidad: 'cop', factor: 1000, forma: 'raiz', ...VALOR_CO,
    nombre: { es: 'Lo que produce por habitante', en: 'Output per person' },
    que: { es: 'Valor de lo que produce el municipio en un año, menos los insumos, dividido entre sus habitantes.', en: 'Value of what the municipality produces in a year, minus inputs, divided by its residents.' },
    barras: { es: 'pesos de valor agregado', en: 'pesos of value added', unidad: 'cop', por: 1000 },
    nota: {
      es: 'Una mina, un campo petrolero o una represa disparan la cifra de un municipio pequeño, aunque ese dinero no le llegue a su gente. El dato de 2024 es provisional.',
      en: 'A mine, an oil field or a dam pushes up the figure of a small municipality even if its people never see that money. The 2024 figure is provisional.',
    },
  },
  {
    id: 'primarias', tema: 'economia', unidad: 'pct', factor: 100, ...VALOR_CO,
    nombre: { es: 'Peso del campo y las minas', en: 'Share of farming and mining' },
    que: { es: 'De cada 100 pesos que produce el municipio, cuántos salen de la agricultura, la ganadería, la pesca y la minería.', en: 'Out of every 100 pesos the municipality produces, how many come from farming, livestock, fishing and mining.' },
    nota: { es: 'Un municipio cafetero y uno petrolero pueden tener el mismo porcentaje. El dato de 2024 es provisional.', en: 'A coffee town and an oil town can have the same percentage. The 2024 figure is provisional.' },
  },
  {
    id: 'internet', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_CO,
    nombre: { es: 'Viviendas con internet', en: 'Homes with internet' },
    que: { es: 'De cada 100 viviendas ocupadas, cuántas tenían internet, fijo o móvil, en el censo de 2018.', en: 'Out of every 100 occupied homes, how many had internet, fixed or mobile, in the 2018 census.' },
    barras: personas('viviendas con internet', 'homes with internet'),
  },
  {
    id: 'internet_fijo', tema: 'hogar', unidad: 'cada100', factor: 100,
    nombre: { es: 'Internet fijo', en: 'Fixed internet' },
    que: { es: 'Conexiones fijas a internet por cada 100 habitantes al cierre del año.', en: 'Fixed internet connections per 100 residents at the end of the year.' },
    barras: personas('conexiones fijas', 'fixed connections'),
    fuente: { es: 'CRC, datos recuperados de Postdata (archivo del 1 de diciembre de 2026)', en: 'CRC, data retrieved from Postdata (file dated December 1, 2026)' },
    url: 'https://www.postdata.gov.co/dataset/suscriptores-e-ingresos-de-internet-fijo',
    nota: { es: 'Cuenta las conexiones de casas, empresas y oficinas; el internet del celular no está. Lo reportan los operadores, y en los municipios pequeños sube y baja mucho.', en: 'It counts connections in homes, businesses and offices; mobile internet is not included. Providers report it, and in small municipalities it goes up and down a lot.' },
  },
  {
    id: 'agua', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_CO,
    nombre: { es: 'Viviendas con acueducto', en: 'Homes with piped water' },
    que: { es: 'De cada 100 viviendas ocupadas, cuántas tenían acueducto en el censo de 2018.', en: 'Out of every 100 occupied homes, how many had piped water in the 2018 census.' },
    barras: personas('viviendas con acueducto', 'homes with piped water'),
    nota: { es: 'Dice si la vivienda tiene el servicio. No dice si el agua es potable ni si llega todos los días.', en: 'It says whether the home has the service. It does not say whether the water is safe to drink or arrives every day.' },
  },
  {
    id: 'analfabetismo', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_CO,
    nombre: { es: 'Personas que no saben leer', en: 'People who cannot read' },
    que: { es: 'De cada 100 personas de 15 años o más, cuántas no sabían leer ni escribir en el censo de 2018.', en: 'Out of every 100 people aged 15 or over, how many could not read or write in the 2018 census.' },
    barras: personas('personas que no saben leer', 'people who cannot read'),
    nota: { es: 'Cuenta a quienes viven en hogares. No están las cárceles, los cuarteles ni los internados.', en: 'It counts people living in households. Prisons, barracks and boarding schools are not included.' },
  },
  {
    id: 'cobertura_media', tema: 'hogar', unidad: 'pct', factor: 100,
    nombre: { es: 'Jóvenes en décimo y once', en: 'Teens in upper secondary' },
    que: { es: 'De cada 100 jóvenes de 15 y 16 años, cuántos están matriculados en décimo, once o un grado equivalente.', en: 'Out of every 100 people aged 15 and 16, how many are enrolled in upper secondary, the last two grades of school.' },
    barras: personas('jóvenes de 15 y 16 años en décimo y once', 'people aged 15 and 16 in upper secondary'),
    fuente: { es: 'Ministerio de Educación Nacional, matrícula en preescolar, básica y media', en: 'Ministerio de Educación Nacional, school enrollment' },
    url: 'https://www.datos.gov.co/d/ngw5-c5nw',
    nota: { es: 'Es la cobertura neta en educación media. A esa edad muchos van todavía en noveno o antes, y esos no cuentan. Se cuentan donde estudian: un municipio que recibe alumnos de los pueblos vecinos puede pasar de 100 %. La fuente no trae 2018.', en: 'This is the net enrollment rate. Many people that age are still in lower grades, and those do not count. They are counted where they study, so a municipality that takes in students from nearby towns can go over 100%. The source has no 2018 data.' },
  },
  {
    id: 'predial', tema: 'cuentas', unidad: 'cop', factor: 1000, forma: 'raiz', ...CUIPO,
    nombre: { es: 'Predial por habitante', en: 'Property tax per person' },
    que: { es: 'Impuesto predial que cobró el municipio en el año, dividido entre sus habitantes.', en: 'Property tax collected by the municipality during the year, divided by its residents.' },
    barras: { es: 'pesos de predial', en: 'pesos of property tax', unidad: 'cop', por: 1000 },
    nota: POCO_CO,
  },
  {
    id: 'ica', tema: 'cuentas', unidad: 'cop', factor: 1000, forma: 'raiz', ...CUIPO,
    nombre: { es: 'Industria y comercio por habitante', en: 'Business tax per person' },
    que: { es: 'Impuesto de industria y comercio (ICA) que cobró el municipio en el año, dividido entre sus habitantes.', en: 'Business turnover tax (ICA) collected by the municipality during the year, divided by its residents.' },
    barras: { es: 'pesos de ICA', en: 'pesos of ICA', unidad: 'cop', por: 1000 },
    nota: POCO_CO,
  },
  {
    id: 'dinero', tema: 'cuentas', unidad: 'cop', factor: 1000, forma: 'raiz', ...CUIPO,
    nombre: { es: 'Dinero del municipio por habitante', en: 'Municipal money per person' },
    que: { es: 'Todo lo que le entró a la alcaldía en el año, sin préstamos ni saldos del año anterior, dividido entre sus habitantes.', en: 'Everything the local government took in during the year, without loans or money left from the year before, divided by its residents.' },
    barras: { es: 'pesos recibidos', en: 'pesos received', unidad: 'cop', por: 1000 },
    nota: { es: 'Las regalías del petróleo y las minas van en un presupuesto aparte y no están. San Andrés no tiene alcaldía: son las cuentas de la Gobernación.', en: 'Oil and mining royalties are kept in a separate budget and are not included. San Andrés has no municipal government, so these are the department\'s accounts.' },
  },
  {
    id: 'propios', tema: 'cuentas', unidad: 'pct', factor: 100, ...CUIPO,
    nombre: { es: 'Dinero propio del municipio', en: 'Money the municipality raises itself' },
    que: { es: 'De cada 100 pesos que le entran a la alcaldía, cuántos cobra ella misma en impuestos, tasas, multas y rentas. El resto son transferencias y, en algunas ciudades, utilidades de sus empresas y rendimientos financieros.', en: 'Out of every 100 pesos the local government takes in, how many it collects itself in taxes, fees, fines and rents. The rest is transfers and, in some cities, profits from their own companies and financial returns.' },
    nota: { es: 'Lo que las generadoras de energía les giran por ley a los municipios donde están no cuenta como propio. San Andrés no tiene alcaldía: son las cuentas de la Gobernación.', en: 'What power companies must by law pay the municipalities where they operate does not count as its own. San Andrés has no municipal government, so these are the department\'s accounts.' },
  },
];

export const CATALOGO: Record<PaisId, Indicador[]> = { co: CO, mx: MX };

/** Lo que hay que saber para leer el mapa de cada país. */
export const METODO: Record<PaisId, Bilingue[]> = {
  co: [
    {
      es: 'Cada punto es un pedazo de terreno de unos 8 kilómetros de lado, a su altura sobre el nivel del mar. En el mapa del país las montañas están exageradas unas 17 veces para que se noten. Al abrir un departamento llegan puntos más finos y el relieve se ajusta: se exagera más en el llano que en la montaña.',
      en: 'Each dot is a patch of land about 8 kilometers across, at its height above sea level. On the country map, mountains are exaggerated about 17 times so they stand out. Opening a department brings finer dots and adjusts the terrain, which is exaggerated more on the plains than in the mountains.',
    },
    {
      es: 'Están los 1103 municipios, la isla de San Andrés, que no tiene alcaldía, y las 18 áreas no municipalizadas de Amazonas, Guainía y Vaupés. San Andrés y Providencia van en un recuadro y cinco veces más grandes: a la escala del país no se verían. La isla de Malpelo no aparece.',
      en: 'The map has the 1103 municipalities, the island of San Andrés, which has no municipal government, and the 18 non-municipal areas of Amazonas, Guainía and Vaupés. San Andrés and Providencia sit in an inset, five times larger: at country scale they would not be visible. Malpelo island is not shown.',
    },
    {
      es: 'Las cifras en pesos están a precios del último año de cada serie, corregidas con el índice de precios del DANE. Por eso el dato más reciente es el de la fuente y los anteriores salen más altos que en ella.',
      en: 'Peso figures are in prices of the latest year of each series, adjusted with DANE\'s price index. That is why the latest figure matches the source and earlier ones are higher than published.',
    },
    {
      es: 'El color termina cerca del valor que solo el 1 % de los municipios supera. Empieza en cero o, si casi ninguno baja de cierta cifra, en esa cifra. Es el mismo todos los años, y por departamentos se calcula con las cifras de los departamentos.',
      en: 'Color ends near the value only 1% of municipalities exceed. It starts at zero or, when almost none fall below a certain figure, at that figure. It is the same every year, and by department it is worked out from the department figures.',
    },
    {
      es: 'Las cifras que su propia serie desmiente no se pintan: conexiones a internet que suben a más de dos veces y media o caen a menos del 40 % y se devuelven antes de un año, o un recaudo de diciembre claramente menor que el de septiembre, cuando debería acumular todo el año. La lista de arriba dice cuántas son.',
      en: 'Figures contradicted by their own series are not drawn: internet connections that rise to more than 2.5 times or fall below 40% and go back within a year, or a December total clearly lower than September\'s, when it should add up the whole year. The list above says how many there are.',
    },
    {
      es: 'Las divisiones entre habitantes, los pesos constantes y los totales por departamento son cálculos propios con los datos publicados. Un departamento sale sin dato si los municipios que lo tienen reúnen a menos de la mitad de su gente. Ninguna de las entidades los avala. El DANE es el Departamento Administrativo Nacional de Estadística: www.dane.gov.co.',
      en: 'Per-person figures, constant pesos and department totals are my own calculations from the published data. A department shows no data when the municipalities that have it hold less than half of its people. None of the agencies endorses them. DANE is the Departamento Administrativo Nacional de Estadística: www.dane.gov.co.',
    },
  ],
  mx: [
    {
      es: 'Cada punto es un pedazo de terreno de unos 9 kilómetros de lado, a su altura sobre el nivel del mar. En el mapa del país las montañas están exageradas unas 17 veces para que se noten. Al abrir un estado llegan puntos más finos y el relieve se ajusta: se exagera más en el llano que en la montaña.',
      en: 'Each dot is a patch of land about 9 kilometers across, at its height above sea level. On the country map, mountains are exaggerated about 17 times so they stand out. Opening a state brings finer dots and adjusts the terrain, which is exaggerated more on the plains than in the mountains.',
    },
    {
      es: 'Están los 2469 municipios del censo de 2020. Los nueve que se crearon después van dentro del municipio del que salieron, para poder comparar los años. El archipiélago de Revillagigedo y la isla Guadalupe no aparecen.',
      en: 'The map has the 2469 municipalities of the 2020 census. The nine created later are drawn within the municipality they came from, so that years can be compared. The Revillagigedo islands and Guadalupe Island are not shown.',
    },
    {
      es: 'Las cifras en pesos están a precios del último año de cada serie, corregidas con el índice de precios del INEGI. Por eso el dato más reciente es el de la fuente y los anteriores salen más altos que en ella.',
      en: 'Peso figures are in prices of the latest year of each series, adjusted with INEGI\'s price index. That is why the latest figure matches the source and earlier ones are higher than published.',
    },
    {
      es: 'El color termina cerca del valor que solo el 1 % de los municipios supera. Empieza en cero o, si casi ninguno baja de cierta cifra, en esa cifra. Es el mismo todos los años, y por estados se calcula con las cifras de los estados.',
      en: 'Color ends near the value only 1% of municipalities exceed. It starts at zero or, when almost none fall below a certain figure, at that figure. It is the same every year, and by state it is worked out from the state figures.',
    },
    {
      es: 'Las cifras que su propia serie desmiente no se pintan: un año muy por encima o muy por debajo de lo normal en ese municipio, un monto idéntico al del año anterior o un censo que se quedó sin los datos de muchas viviendas. La lista de arriba dice cuántas son.',
      en: 'Figures contradicted by their own series are not drawn: a year far above or far below what is normal for that municipality, an amount identical to the previous year\'s, or a census missing data for many homes. The list above says how many there are.',
    },
    {
      es: 'Las divisiones entre habitantes, los pesos constantes y los totales por estado son cálculos propios con los datos publicados. Un estado sale sin dato si los municipios que lo tienen reúnen a menos de la mitad de su gente. Ni el INEGI ni las demás entidades los avalan.',
      en: 'Per-person figures, constant pesos and state totals are my own calculations from the published data. A state shows no data when the municipalities that have it hold less than half of its people. Neither INEGI nor the other agencies endorse them.',
    },
  ],
};

export const PAISES: Record<PaisId, { nombre: Bilingue; todo: Bilingue; region: Bilingue; regiones: Bilingue; limites: Bilingue & { url: string }; licencia: Bilingue & { nombre: string; url: string } }> = {
  co: {
    nombre: { es: 'Colombia', en: 'Colombia' },
    todo: { es: 'Toda Colombia', en: 'All of Colombia' },
    region: { es: 'departamento', en: 'department' },
    regiones: { es: 'departamentos', en: 'departments' },
    limites: { es: 'DANE, Marco Geoestadístico Nacional 2025', en: 'DANE, National Geostatistical Framework 2025', url: 'https://geoportal.dane.gov.co/' },
    licencia: {
      es: 'La lista de municipios, sus cuentas y la matrícula escolar salen de datos.gov.co, y las tablas que las usan se comparten con la misma licencia:', en: 'The list of municipalities, their finances and school enrollment come from datos.gov.co, and the tables that use them are shared under the same license:',
      nombre: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed',
    },
  },
  mx: {
    nombre: { es: 'México', en: 'Mexico' },
    todo: { es: 'Todo México', en: 'All of Mexico' },
    region: { es: 'estado', en: 'state' },
    regiones: { es: 'estados', en: 'states' },
    limites: { es: 'INEGI, Marco Geoestadístico, diciembre de 2025', en: 'INEGI, Geostatistical Framework, December 2025', url: 'https://www.inegi.org.mx/temas/mg/' },
    licencia: { es: 'La población y las edades son del CONAPO, con licencia', en: 'Population and ages come from CONAPO, licensed under', nombre: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed' },
  },
};
