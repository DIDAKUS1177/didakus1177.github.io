// Colombia: qué se puede ver por municipio y de dónde sale.
import type { Bilingue, Indicador, Nombres, Pais } from '../catalogo';
import { delColor, deLosPrecios, delRelieve, HABITANTES, MAYORES, MENORES, personas } from './comun';

const UNIDAD = { es: ['municipio', 'municipios'], en: ['municipality', 'municipalities'] } satisfies Nombres;
const REGION = { es: ['departamento', 'departamentos'], en: ['department', 'departments'] } satisfies Nombres;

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

const INDICADORES: Indicador[] = [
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
      es: 'Cuenta a quien vive en un hogar con al menos la tercera parte de las privaciones que mide el DANE en educación, niñez, salud, trabajo y vivienda. No se compara con el índice oficial de cada año, que sale de una encuesta, ni con la pobreza de otros países, que la miden de otra forma.',
      en: 'It counts people in households with at least a third of the deprivations DANE measures in education, childhood, health, work and housing. It does not compare with the official yearly index, which comes from a survey, or with poverty in other countries, which measure it differently.',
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

const METODO: Bilingue[] = [
  delRelieve(8, 17, { es: 'un departamento', en: 'a department' }),
  {
    es: 'Están los 1103 municipios, la isla de San Andrés, que no tiene alcaldía, y las 18 áreas no municipalizadas de Amazonas, Guainía y Vaupés. San Andrés y Providencia van en un recuadro y cinco veces más grandes: a la escala del país no se verían. La isla de Malpelo no aparece.',
    en: 'The map has the 1103 municipalities, the island of San Andrés, which has no municipal government, and the 18 non-municipal areas of Amazonas, Guainía and Vaupés. San Andrés and Providencia sit in an inset, five times larger: at country scale they would not be visible. Malpelo island is not shown.',
  },
  deLosPrecios({ es: 'pesos', en: 'Peso' }, { es: 'del DANE', en: 'DANE\'s' }),
  delColor(UNIDAD, REGION),
  {
    es: 'Las cifras que su propia serie desmiente no se pintan: conexiones a internet que suben a más de dos veces y media o caen a menos del 40 % y se devuelven antes de un año, o un recaudo de diciembre claramente menor que el de septiembre, cuando debería acumular todo el año. La lista de arriba dice cuántas son.',
    en: 'Figures contradicted by their own series are not drawn: internet connections that rise to more than 2.5 times or fall below 40% and go back within a year, or a December total clearly lower than September\'s, when it should add up the whole year. The list above says how many there are.',
  },
  {
    es: 'Las divisiones entre habitantes, los pesos constantes y los totales por departamento son cálculos propios con los datos publicados. Un departamento sale sin dato si los municipios que lo tienen reúnen a menos de la mitad de su gente. Ninguna de las entidades los avala. El DANE es el Departamento Administrativo Nacional de Estadística: www.dane.gov.co.',
    en: 'Per-person figures, constant pesos and department totals are my own calculations from the published data. A department shows no data when the municipalities that have it hold less than half of its people. None of the agencies endorses them. DANE is the Departamento Administrativo Nacional de Estadística: www.dane.gov.co.',
  },
];

export const CO: Pais = {
  nombre: { es: 'Colombia', en: 'Colombia' },
  todo: { es: 'Toda Colombia', en: 'All of Colombia' },
  unidad: UNIDAD,
  cuantos: 1103,
  region: REGION,
  indicadores: INDICADORES,
  cruce: ['propios', 'pobreza'],
  metodo: METODO,
  limites: { es: 'DANE, Marco Geoestadístico Nacional 2025', en: 'DANE, National Geostatistical Framework 2025', url: 'https://geoportal.dane.gov.co/' },
  relieve: { es: 'del U.S. Geological Survey (SRTM y GMTED2010) y de la NOAA (ETOPO1)', en: 'the U.S. Geological Survey (SRTM and GMTED2010) and NOAA (ETOPO1)' },
  // los nombres de los municipios salen de datos.gov.co, que pide compartir igual
  licencia: {
    es: 'La lista de municipios, sus cuentas y la matrícula escolar salen de datos.gov.co, y las tablas que las usan se comparten con la misma licencia:', en: 'The list of municipalities, their finances and school enrollment come from datos.gov.co, and the tables that use them are shared under the same license:',
    nombre: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed', enLaTabla: true,
  },
};
