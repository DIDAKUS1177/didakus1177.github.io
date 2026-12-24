// España: qué se puede ver por municipio y de dónde sale.
import type { Bilingue, Indicador, Nombres, Pais } from '../catalogo';
import { delColor, deLosPrecios, delRelieve, HABITANTES, MAYORES, MENORES, personas } from './comun';

const UNIDAD = { es: ['municipio', 'municipios'], en: ['municipality', 'municipalities'] } satisfies Nombres;
const REGION = { es: ['provincia', 'provincias'], en: ['province', 'provinces'], ella: true } satisfies Nombres & { ella?: boolean };

const PADRON = {
  fuente: { es: 'INE, censos de población (1900-1991) y cifras oficiales del Padrón (2001-2026)', en: 'INE, population censuses (1900-1991) and official Padrón register figures (2001-2026)' },
  url: 'https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177011&menu=resultados&idp=1254734710990',
};
const CENSO_ES = {
  fuente: { es: 'INE, Censo anual de población, noviembre de 2026', en: 'INE, Annual Population Census, November 2026' },
  url: 'https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736176992&menu=resultados&idp=1254735572981',
};
const EDADES_ES = {
  ...CENSO_ES,
  fuente: { es: 'INE, Padrón continuo (2004-2020) y Censo anual de población (2022-2026)', en: 'INE, continuous Padrón register (2004-2020) and Annual Population Census (2022-2026)' },
};
const ATLAS = {
  fuente: { es: 'INE, Atlas de Distribución de Renta de los Hogares, octubre de 2026', en: 'INE, Household Income Distribution Atlas, October 2026' },
  url: 'https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177088&menu=resultados&idp=1254735976608',
};
const CONPREL = {
  fuente: { es: 'Ministerio de Hacienda, liquidación de los presupuestos de las entidades locales (CONPREL), datos definitivos hasta 2024', en: 'Spain\'s Ministry of Finance, settled budgets of local governments (CONPREL), final data up to 2024' },
  url: 'https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL',
};
const QUIENES = {
  es: 'Suma el ayuntamiento y sus organismos autónomos. Solo están los que rindieron cuentas: en 2024, unos 6850 municipios con el 95\u00a0% de la gente. Álava no tiene datos desde 2013, en 2014 faltan Bizkaia y casi toda Gipuzkoa, y en Navarra rinden cuentas menos de la mitad de los municipios desde 2012. El total de cada provincia es el de Hacienda, que estima a los que faltan, menos el de Álava en 2010, el de León en 2024 y los de Gipuzkoa desde 2020: ahí es la suma de los que hay.',
  en: 'It adds up the local government and its own agencies. Only those that filed accounts are included: in 2024, about 6850 municipalities with 95% of the people. Álava has had no data since 2013, Bizkaia and almost all of Gipuzkoa are missing in 2014, and fewer than half of Navarra\'s municipalities have filed accounts since 2012. Each province\'s total is the Ministry\'s, which estimates the missing ones, except for Álava in 2010, León in 2024 and Gipuzkoa from 2020 on: there it is the sum of those that filed.',
};
const LOS_MISMOS = {
  es: 'Sale de las mismas cuentas que el IBI, y faltan los mismos municipios.',
  en: 'It comes from the same accounts as the property tax, and the same municipalities are missing.',
};
const con = (nota: Bilingue, cola: Bilingue): Bilingue => ({ es: `${nota.es} ${cola.es}`, en: `${nota.en} ${cola.en}` });

const INDICADORES: Indicador[] = [
  {
    id: 'poblacion', tema: 'gente', unidad: 'personas', factor: 1, cuenta: true, ...PADRON,
    nombre: { es: 'Población', en: 'Population' },
    que: { es: 'Personas empadronadas en cada municipio.', en: 'People registered as living in each municipality.' },
    nota: {
      es: 'Desde 2001 es la cifra oficial del Padrón a 1 de enero. Hasta 1991 es la población de derecho de cada censo, la que tenía allí su residencia legal.',
      en: 'From 2001 on it is the official Padrón register figure on January 1. Up to 1991 it is the legally resident population of each census.',
    },
  },
  {
    id: 'densidad', tema: 'gente', unidad: 'km2', factor: 100, forma: 'log', ...PADRON,
    nombre: { es: 'Habitantes por km²', en: 'People per km²' },
    que: { es: 'Qué tan junta vive la gente: habitantes por cada kilómetro cuadrado.', en: 'How close together people live: residents per square kilometer.' },
    barras: HABITANTES,
    nota: { es: 'El área se midió sobre los límites oficiales del IGN, que son los de hoy en todos los años.', en: 'Areas were measured on IGN\'s official boundaries; today\'s boundaries are used for every year.' },
  },
  {
    id: 'mayores60', tema: 'gente', unidad: 'pct', factor: 100, ...EDADES_ES,
    nombre: { es: 'Personas de 60 años o más', en: 'People aged 60 or over' },
    que: { es: 'De cada 100 habitantes, cuántos tienen 60 años o más.', en: 'Out of every 100 residents, how many are 60 or over.' },
    barras: MAYORES,
    nota: { es: 'Hasta 2020 son datos del Padrón continuo, y desde 2022, del Censo anual que lo reemplazó. En los años en que coinciden, las cifras del país difieren en menos de tres décimas.', en: 'Figures up to 2020 come from the continuous register, and from 2022 on, from the Annual Census that replaced it. In the years they overlap, the national figures differ by less than 0.3 points.' },
  },
  {
    id: 'menores15', tema: 'gente', unidad: 'pct', factor: 100, ...EDADES_ES,
    nombre: { es: 'Menores de 15 años', en: 'Children under 15' },
    que: { es: 'De cada 100 habitantes, cuántos tienen menos de 15 años.', en: 'Out of every 100 residents, how many are under 15.' },
    barras: MENORES,
  },
  {
    id: 'extranjeros', tema: 'gente', unidad: 'pct', factor: 100, ...EDADES_ES,
    nombre: { es: 'Personas nacidas en otro país', en: 'People born in another country' },
    que: { es: 'De cada 100 habitantes, cuántos nacieron fuera de España.', en: 'Out of every 100 residents, how many were born outside Spain.' },
    barras: personas('personas nacidas en otro país', 'people born in another country'),
    nota: { es: 'Cuenta el lugar de nacimiento. Entran quienes ya tienen la nacionalidad española y los hijos de españoles que nacieron fuera.', en: 'It counts place of birth. It includes people who now hold Spanish nationality and children of Spaniards born abroad.' },
  },
  {
    id: 'ingreso', tema: 'ingresos', unidad: 'eur', factor: 1000, por: { es: 'al año por persona', en: 'per person per year' }, ...ATLAS,
    nombre: { es: 'Renta por persona', en: 'Income per person' },
    que: { es: 'Lo que ganan los hogares en un año, después de impuestos, repartido entre todos sus miembros.', en: 'What households earn in a year, after taxes, split among all their members.' },
    nota: {
      es: 'Sale de las declaraciones de impuestos y de las ayudas públicas: lo que no se declara no está. Los municipios de menos de 100 habitantes van sin dato, porque el INE les pone el promedio de los pequeños de su comarca. Gipuzkoa empieza en 2016. Navarra baja en 2017 y sube en 2021 más que ninguna otra provincia, así que esos tramos no se comparan bien; de 2017 a 2020 solo están sus municipios de más de unos 2000 habitantes.',
      en: 'It comes from tax returns and public benefits: undeclared income is not there. Municipalities under 100 residents show no data, because INE gives them the average of the small ones nearby. Gipuzkoa starts in 2016. Navarra falls in 2017 and rises in 2021 more than any other province, so those stretches do not compare well; from 2017 to 2020 only its towns of more than about 2000 residents are included.',
    },
  },
  {
    id: 'pobreza', tema: 'ingresos', unidad: 'pct', factor: 100, ...ATLAS,
    nombre: { es: 'Personas con ingresos bajos', en: 'People on low incomes' },
    que: { es: 'De cada 100 personas, cuántas viven en un hogar con menos del 60\u00a0% de la renta mediana.', en: 'Out of every 100 people, how many live in a household with less than 60% of the median income.' },
    barras: personas('personas con ingresos bajos', 'people on low incomes'),
    nota: {
      es: 'Es pobreza relativa: depende de cuánto ganan los demás y tiene en cuenta cuántas personas viven en cada hogar. Hasta 2022 la mediana dejaba fuera al País Vasco y a Navarra; desde 2023 es la de todo el país. Gipuzkoa tiene dato desde 2016, Álava desde 2020 y Navarra desde 2021. Hasta 2023 solo se publicaba desde 500 habitantes. Cada país mide la pobreza de otra forma, y esta no se compara con la de los demás.',
      en: 'This is relative poverty: it depends on what everyone else earns and takes household size into account. Until 2022 the median left out the Basque Country and Navarra; since 2023 it covers the whole country. Gipuzkoa has data from 2016, Álava from 2020 and Navarra from 2021. Up to 2023 it was only published for places with 500 residents or more. Each country measures poverty differently, so this does not compare with the others.',
    },
  },
  {
    id: 'paro', tema: 'economia', unidad: 'pct', factor: 100,
    nombre: { es: 'Paro registrado', en: 'Registered unemployment' },
    que: { es: 'De cada 100 personas de 15 a 64 años, cuántas están apuntadas al paro, en el promedio del año.', en: 'Out of every 100 people aged 15 to 64, how many are registered as unemployed, as a yearly average.' },
    barras: personas('personas apuntadas al paro', 'people registered as unemployed'),
    fuente: { es: 'Servicio Público de Empleo Estatal (SEPE), paro registrado por municipio, archivos hasta 2025; provincias y país, Anuario de Estadísticas del Ministerio de Trabajo', en: 'Spain\'s Public Employment Service (SEPE), registered unemployment by municipality, files up to 2025; provinces and country, Statistical Yearbook of the Ministry of Labor' },
    url: 'https://datos.gob.es/es/catalogo/ea0041513-paro-registrado-por-municipio',
    nota: {
      es: 'Se divide entre toda la gente en edad de trabajar, y por eso sale más bajo que la tasa de paro de la encuesta oficial (EPA). Desde 2022 el SEPE tapa los meses con menos de cinco parados, y esos municipios quedan sin dato: en 2025 son 2400, con el 0.6\u00a0% de la población.',
      en: 'It is divided by everyone of working age, so it comes out lower than the unemployment rate of the official survey (EPA). Since 2022 SEPE hides months with fewer than five unemployed people, and those municipalities show no data: 2400 of them in 2025, with 0.6% of the population.',
    },
  },
  {
    id: 'campo', tema: 'economia', unidad: 'pct', factor: 100, ...CENSO_ES,
    nombre: { es: 'Trabajan en el campo', en: 'Work in farming' },
    que: { es: 'De cada 100 personas ocupadas que viven en el municipio, cuántas trabajan en agricultura, ganadería, pesca o bosques.', en: 'Out of every 100 working residents, how many work in farming, livestock, fishing or forestry.' },
    barras: personas('personas que trabajan en el campo', 'people who work in farming'),
    nota: { es: 'Cuenta a la gente donde vive, aunque trabaje en otro municipio. El INE no publica los de menos de 50 habitantes.', en: 'People are counted where they live, even if they work in another municipality. INE does not publish places under 50 residents.' },
  },
  {
    id: 'turisticas', tema: 'economia', unidad: 'pct', factor: 100, forma: 'raiz',
    nombre: { es: 'Viviendas turísticas', en: 'Tourist rentals' },
    que: { es: 'De cada 100 viviendas, cuántas se anuncian para turistas en las grandes plataformas de internet.', en: 'Out of every 100 homes, how many are advertised to tourists on the big online platforms.' },
    barras: personas('viviendas turísticas', 'tourist rentals'),
    fuente: { es: 'INE, Medición del número de viviendas turísticas en España y su capacidad, junio de 2026', en: 'INE, Measurement of the number and capacity of tourist rentals in Spain, June 2026' },
    url: 'https://www.ine.es/experimental/viv_turistica/experimental_viv_turistica.htm',
    nota: {
      es: 'Es una estadística experimental: el INE lee los anuncios de las tres plataformas más usadas y quita los repetidos. Cada año promedia dos mediciones, que en 2025 cambiaron de meses: ese año no se compara bien con los anteriores. Se divide entre las viviendas del censo de 2021.',
      en: 'These are experimental statistics: INE reads the listings on the three most used platforms and removes repeats. Each year averages two readings, which moved to other months in 2025, so that year does not compare well with earlier ones. It is divided by the homes in the 2021 census.',
    },
  },
  {
    id: 'superior', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_ES,
    nombre: { es: 'Estudios superiores', en: 'Higher education' },
    que: { es: 'De cada 100 personas de 15 años o más, cuántas terminaron una carrera universitaria o una formación profesional de grado superior.', en: 'Out of every 100 people aged 15 or over, how many completed a university degree or higher vocational training.' },
    barras: personas('personas con estudios superiores', 'people with higher education'),
    fuente: { es: 'INE, Censo anual de población, mayo de 2026', en: 'INE, Annual Population Census, May 2026' },
    nota: { es: 'Sale de registros. En algunos municipios la cifra salta de un año a otro, como en Almería en 2024, probablemente porque se pusieron al día. El INE no publica los municipios de menos de 50 habitantes.', en: 'It comes from administrative records. In some municipalities the figure jumps from one year to the next, as in Almería in 2024, probably because the records were updated. INE does not publish places under 50 residents.' },
  },
  {
    id: 'solos', tema: 'hogar', unidad: 'pct', factor: 100, ...ATLAS,
    nombre: { es: 'Hogares de una sola persona', en: 'One-person households' },
    que: { es: 'De cada 100 hogares, en cuántos vive una sola persona.', en: 'Out of every 100 households, how many have just one person.' },
    barras: personas('hogares de una sola persona', 'one-person households'),
    nota: { es: 'Sale del Atlas de renta y da un poco más que el censo: a comienzos de 2021 (aquí, el año 2020), 28\u00a0% de los hogares contra 27\u00a0%.', en: 'It comes from the income atlas and runs slightly higher than the census: 28% of households against 27% in early 2021 (shown here as 2020).' },
  },
  {
    id: 'fibra', tema: 'hogar', unidad: 'pct', factor: 100,
    nombre: { es: 'Viviendas con fibra disponible', en: 'Homes with fiber available' },
    que: { es: 'De cada 100 viviendas, a cuántas les llega la fibra óptica a la puerta, la tengan contratada o no.', en: 'Out of every 100 homes, how many can get fiber to the door, whether or not they have signed up for it.' },
    barras: personas('viviendas con fibra disponible', 'homes with fiber available'),
    fuente: { es: 'Ministerio para la Transformación Digital y de la Función Pública, cobertura de banda ancha a 30 de junio de 2025', en: 'Spain\'s Ministry for Digital Transformation, broadband coverage as of June 30, 2025' },
    url: 'https://conectemos.digital.gob.es/es/areas-de-interes/banda-ancha/informacion-de-cobertura',
    nota: {
      es: 'La informan las operadoras. En 2024 el Ministerio quitó un margen de tolerancia, y ese año la cobertura baja más de 25 puntos en unos 150 municipios. En 2025 se sumaron más de 50 operadoras que antes no estaban.',
      en: 'Providers report it. In 2024 the Ministry removed a tolerance margin, and that year coverage falls more than 25 points in about 150 municipalities. More than 50 providers that had not been counted before were added in 2025.',
    },
  },
  {
    id: 'predial', tema: 'cuentas', unidad: 'eur', factor: 1000, forma: 'raiz', ...CONPREL,
    nombre: { es: 'IBI por habitante', en: 'Property tax per person' },
    que: { es: 'Impuesto sobre bienes inmuebles que facturó el ayuntamiento en el año, dividido entre sus habitantes.', en: 'Property tax (IBI) billed by the local government during the year, divided by its residents.' },
    barras: { es: 'euros de IBI', en: 'euros of IBI', unidad: 'eur', por: 1000 },
    nota: con({
      es: 'Entran las casas, las fincas y las grandes instalaciones: una central, una presa o un parque eólico disparan la cifra de un pueblo de pocos vecinos.',
      en: 'It covers homes, land and large facilities: a power plant, a dam or a wind farm pushes up the figure of a small village.',
    }, QUIENES),
  },
  {
    id: 'dinero', tema: 'cuentas', unidad: 'eur', factor: 1000, forma: 'raiz', ...CONPREL,
    nombre: { es: 'Dinero del ayuntamiento por habitante', en: 'Municipal money per person' },
    que: { es: 'Todo lo que el ayuntamiento tenía derecho a cobrar en el año, sin préstamos, dividido entre sus habitantes.', en: 'Everything the local government was entitled to collect during the year, without loans, divided by its residents.' },
    barras: { es: 'euros de ingresos', en: 'euros of revenue', unidad: 'eur', por: 1000 },
    nota: con({ es: 'Ceuta y Melilla son también ciudades autónomas y reciben dinero para servicios que en el resto del país da la comunidad.', en: 'Ceuta and Melilla are also autonomous cities and receive money for services that regional governments provide elsewhere.' }, LOS_MISMOS),
  },
  {
    id: 'propios', tema: 'cuentas', unidad: 'pct', factor: 100, ...CONPREL,
    nombre: { es: 'Dinero propio del ayuntamiento', en: 'Money the municipality raises itself' },
    que: { es: 'De cada 100 euros de ingresos del ayuntamiento, cuántos vienen de sus propios impuestos, tasas, multas y rentas.', en: 'Out of every 100 euros of municipal revenue, how many come from its own taxes, fees, fines and rents.' },
    nota: con({ es: 'No cuentan como propias la parte de los impuestos del Estado que reciben las ciudades grandes, la del IGIC y el AIEM en Canarias ni la venta de terrenos.', en: 'The share of national taxes that large cities receive, the share of the IGIC and AIEM taxes in the Canary Islands and land sales are not counted as the municipality\'s own.' }, LOS_MISMOS),
  },
  {
    id: 'deuda', tema: 'cuentas', unidad: 'eur', factor: 1000, forma: 'raiz',
    nombre: { es: 'Deuda del ayuntamiento por habitante', en: 'Municipal debt per person' },
    que: { es: 'Lo que debían por préstamos y bonos el ayuntamiento y las entidades que dependen de él al cerrar el año, dividido entre sus habitantes.', en: 'What the local government and the bodies it controls owed in loans and bonds at the end of the year, divided by its residents.' },
    barras: { es: 'euros de deuda', en: 'euros of debt', unidad: 'eur', por: 1000 },
    fuente: { es: 'Ministerio de Hacienda, deuda viva de los ayuntamientos a 31 de diciembre de 2025', en: 'Spain\'s Ministry of Finance, outstanding debt of local governments as of December 31, 2025' },
    url: 'https://www.hacienda.gob.es/es-ES/CDI/Paginas/SistemasFinanciacionDeuda/InformacionEELLs/DeudaViva.aspx',
    nota: { es: 'No incluye las facturas pendientes de pago. Desde 2012 sí cuenta los préstamos del Estado para pagar a proveedores, y por eso muchos municipios suben entre 2011 y 2013. Un cero es un ayuntamiento sin deuda: en 2025 son más de la mitad.', en: 'It does not include unpaid bills. Since 2012 it does count central government loans to pay suppliers, which is why many municipalities rise between 2011 and 2013. A zero is a local government with no debt: more than half of them in 2025.' },
  },
];

const METODO: Bilingue[] = [
  delRelieve(4, 14, { es: 'una provincia', en: 'a province' }),
  {
    es: 'Están los 8132 municipios de 2026, con Ceuta y Melilla. Canarias va en un recuadro, a la misma escala y más cerca de la península de lo que está. Hay 81 territorios que no son de ningún municipio, como las Bardenas Reales: se dibujan con el vecino que más borde comparte y no cuentan en la densidad. Las plazas de soberanía del norte de África no aparecen.',
    en: 'The map has the 8132 municipalities of 2026, including Ceuta and Melilla. The Canary Islands sit in an inset, at the same scale but closer to the mainland than they are. There are 81 territories that belong to no municipality, such as the Bardenas Reales: they are drawn with the neighbor they share the most border with and do not count toward density. Spain\'s small outposts on the North African coast are not shown.',
  },
  {
    es: 'Las series están llevadas a los municipios de hoy. Los que se fusionaron van sumados. El que se separó de otro empieza el año en que existe, y aquel del que salió tampoco tiene dato antes si perdió más de una décima parte de su gente.',
    en: 'All series are adjusted to today\'s municipalities. Merged ones are added together. One that split off starts the year it was created, and the one it came from has no earlier data either if it lost more than a tenth of its people.',
  },
  deLosPrecios({ es: 'euros', en: 'Euro' }, { es: 'del INE', en: 'INE\'s' }),
  delColor(UNIDAD, REGION),
  {
    es: 'Las cifras que no pueden ser ciertas no se pintan: un año sin IBI, que es obligatorio, una cobertura de fibra que se hunde y vuelve, unas cuentas a las que les falta buena parte de los impuestos de siempre o dos pueblos con la población cambiada entre sí en un censo antiguo. La lista de arriba dice cuántas son.',
    en: 'Figures that cannot be true are not drawn: a year with no property tax, which is mandatory, fiber coverage that collapses and comes back, accounts missing a good part of the taxes that come in every year, or two towns with their populations swapped in an old census. The list above says how many there are.',
  },
  {
    es: 'La densidad, los euros constantes y las divisiones son cálculos propios con los datos publicados. Una provincia sale sin dato si los municipios que lo tienen reúnen a menos de la mitad de su gente. En renta, ingresos bajos y hogares de una persona, el INE da la cifra del país desde 2021; antes es el promedio de los municipios con dato. Ninguna de las entidades avala este mapa. El INE es el Instituto Nacional de Estadística: www.ine.es.',
    en: 'Density, constant euros and divisions are my own calculations from the published data. A province shows no data when the municipalities that have it hold less than half of its people. For income, low incomes and one-person households, INE gives the national figure from 2021 on; before that it is the average of the municipalities with data. None of the agencies endorses this map. INE is the Instituto Nacional de Estadística: www.ine.es.',
  },
];

export const ES: Pais = {
  nombre: { es: 'España', en: 'Spain' },
  todo: { es: 'Toda España', en: 'All of Spain' },
  unidad: UNIDAD,
  cuantos: 8132,
  region: REGION,
  indicadores: INDICADORES,
  cruce: ['ingreso', 'paro'],
  metodo: METODO,
  limites: { es: 'obra derivada de las líneas límite municipales del Instituto Geográfico Nacional, CC BY 4.0 ign.es', en: 'derived from the municipal boundaries of the Instituto Geográfico Nacional, CC BY 4.0 ign.es', url: 'https://www.ign.es/' },
  relieve: {
    es: 'del U.S. Geological Survey (SRTM y GMTED2010), de la NOAA (ETOPO1) y de EU-DEM, hecho con datos e información de Copernicus con fondos de la Unión Europea', en: 'the U.S. Geological Survey (SRTM and GMTED2010), NOAA (ETOPO1) and EU-DEM, produced using Copernicus data and information funded by the European Union',
  },
  licencia: {
    es: 'Los datos de los ministerios se reutilizan citando la fuente, y los del INE, el SEPE y el IGN, con licencia', en: 'Data from the ministries is reused with credit to the source, and data from INE, SEPE and IGN is licensed under',
    nombre: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/deed',
  },
};
