// Argentina: qué se puede ver por departamento y de dónde sale.
import type { Bilingue, Indicador, Nombres, Pais } from '../catalogo';
import { delColor, deLosPrecios, delRelieve, HABITANTES, MAYORES, MENORES, personas } from './comun';

const UNIDAD = { es: ['departamento', 'departamentos'], en: ['department', 'departments'] } satisfies Nombres;
const REGION = { es: ['provincia', 'provincias'], en: ['province', 'provinces'], ella: true } satisfies Nombres & { ella?: boolean };

const POBLACION_AR = {
  proyecta: 2023, censos: true,
  fuente: { es: 'INDEC, censos de 1991, 2001, 2010 y 2022 y estimaciones de población por departamento, 2022-2035', en: 'INDEC, censuses of 1991, 2001, 2010 and 2022 and population estimates by department, 2022-2035' },
  url: 'https://www.indec.gob.ar/Nivel4/Tema/2/24/119',
};
const CENSO_AR = {
  fuente: { es: 'INDEC, censos nacionales de población, hogares y viviendas', en: 'INDEC, national censuses of population, households and housing' },
  url: 'https://www.indec.gob.ar/Nivel4/Tema/2/41/165',
};
const oede = (es = '', en = '') => ({
  fuente: { es: `Secretaría de Trabajo, Empleo y Seguridad Social, Observatorio de Empleo y Dinámica Empresarial (OEDE)${es}`, en: `Argentina's Labor Secretariat, Employment and Business Dynamics Observatory (OEDE)${en}` },
  url: 'https://www.argentina.gob.ar/trabajo/estadisticas/oede-estadisticas-provinciales',
});

const INDICADORES: Indicador[] = [
  {
    id: 'poblacion', tema: 'gente', unidad: 'personas', factor: 1, cuenta: true, ...POBLACION_AR,
    nombre: { es: 'Población', en: 'Population' },
    que: { es: 'Personas que viven en cada departamento.', en: 'People living in each department.' },
    nota: {
      es: 'Hasta 2022 es lo que contó cada censo. Desde 2023 son proyecciones, que el INDEC publica como estimaciones: siguen el rumbo de los últimos censos y corrigen lo que contó el de 2022. Por eso hay un escalón entre 2022 y 2025: la Comuna 8 de Buenos Aires sube 15\u00a0% y la Comuna 6 baja 10\u00a0%.',
      en: 'Up to 2022 it is what each census counted. From 2023 on they are projections, which INDEC publishes as estimates: they follow the trend of the latest censuses and correct the 2022 count. That is why there is a step between 2022 and 2025: Comuna 8 in Buenos Aires City rises 15% and Comuna 6 falls 10%.',
    },
  },
  {
    id: 'densidad', tema: 'gente', unidad: 'km2', factor: 100, forma: 'log', ...POBLACION_AR,
    nombre: { es: 'Habitantes por km²', en: 'People per km²' },
    que: { es: 'Qué tan junta vive la gente: habitantes por cada kilómetro cuadrado.', en: 'How close together people live: residents per square kilometer.' },
    barras: HABITANTES,
    nota: { es: 'El área se midió sobre los límites oficiales del INDEC, que son los de 2022 en todos los años. La Antártida no entra en la cuenta; el INDEC sí la suma, y por eso da 12.5 para el país en 2022.', en: 'Areas were measured on INDEC\'s official boundaries; the 2022 boundaries are used for every year. Antarctica is not counted; INDEC does include it, which is why it gives 12.5 for the country in 2022.' },
  },
  {
    id: 'mayores60', tema: 'gente', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Personas de 60 años o más', en: 'People aged 60 or over' },
    que: { es: 'De cada 100 habitantes, cuántos tienen 60 años o más.', en: 'Out of every 100 residents, how many are 60 or over.' },
    barras: MAYORES,
  },
  {
    id: 'menores15', tema: 'gente', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Menores de 15 años', en: 'Children under 15' },
    que: { es: 'De cada 100 habitantes, cuántos tienen menos de 15 años.', en: 'Out of every 100 residents, how many are under 15.' },
    barras: MENORES,
    nota: { es: 'Donde hay un campamento de trabajadores baja de golpe. En Iglesia, San Juan, pasa en 2010, cuando el censo contó a los mineros en el campamento.', en: 'It drops suddenly where there is a workers\' camp. In Iglesia, San Juan, that happens in 2010, when the census counted miners at the camp.' },
  },
  {
    id: 'extranjeros', tema: 'gente', unidad: 'pct', factor: 100, forma: 'raiz', ...CENSO_AR,
    nombre: { es: 'Personas nacidas en otro país', en: 'People born in another country' },
    que: { es: 'De cada 100 habitantes, cuántos nacieron en otro país.', en: 'Out of every 100 residents, how many were born in another country.' },
    barras: personas('personas nacidas en otro país', 'people born in another country'),
  },
  {
    id: 'pobreza', tema: 'ingresos', unidad: 'pct', factor: 100, forma: 'raiz', ...CENSO_AR,
    nombre: { es: 'Hogares con carencias básicas', en: 'Homes with unmet basic needs' },
    que: { es: 'De cada 100 hogares, cuántos tienen al menos una necesidad básica insatisfecha.', en: 'Out of every 100 households, how many have at least one unmet basic need.' },
    barras: personas('hogares con carencias básicas', 'homes with unmet basic needs'),
    nota: {
      es: 'Son cinco: vivienda precaria, no tener baño ni letrina, más de tres personas por cuarto, un niño de 6 a 12 años que no va a la escuela, o cuatro personas o más por cada una que trabaja con un jefe de hogar que no terminó tercer grado. La pobreza por ingresos sale de una encuesta en 31 aglomerados urbanos y no existe por departamento. Cada país mide la pobreza de otra forma, y esta no se compara con la de los demás.',
      en: 'There are five: substandard housing, no toilet or latrine, more than three people per room, a child aged 6 to 12 out of school, or four or more people per working member with a head of household who did not finish third grade. Income poverty comes from a survey in 31 urban areas and is not available by department. Each country measures poverty differently, so this does not compare with the others.',
    },
  },
  {
    id: 'salario', tema: 'ingresos', unidad: 'ars', factor: 1000, por: { es: 'al mes por puesto', en: 'per job per month' }, ...oede(' e índice de precios del INDEC', ' and INDEC price index'),
    nombre: { es: 'Sueldo promedio', en: 'Average pay' },
    que: { es: 'Sueldo bruto promedio al mes de los puestos registrados del sector privado, contando el aguinaldo.', en: 'Average gross monthly pay of registered private-sector jobs, including the thirteenth salary.' },
    nota: {
      es: 'Se cuenta donde está el trabajo, aunque la persona viva en otro departamento. Una mina o un yacimiento disparan el promedio donde hay poca gente. Quedan fuera el empleo público, el trabajo por cuenta propia, el de casas particulares y el que no está registrado.',
      en: 'It is counted where the job is, even if the worker lives in another department. A mine or an oil field pushes up the average where few people live. Public employment, self-employment, domestic work and unregistered work are left out.',
    },
  },
  {
    id: 'sin_seguro', tema: 'ingresos', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Personas sin obra social ni prepaga', en: 'No union or private health plan' },
    que: { es: 'De cada 100 personas, cuántas no tienen obra social, PAMI ni un plan de salud pagado.', en: 'Out of every 100 people, how many have no union, retiree (PAMI) or private health plan.' },
    barras: personas('personas sin obra social ni prepaga', 'people with no union or private health plan'),
    nota: { es: 'Cuenta también a quienes tienen un plan estatal de salud. El INDEC los da por cubiertos, y con su criterio el país casi no cambia: 36.1\u00a0% en 2010 y 35.8\u00a0% en 2022. Quien no tiene cobertura se atiende en los hospitales públicos.', en: 'It includes people on a state health plan. INDEC counts them as covered, and by its measure the country barely changes: 36.1% in 2010 and 35.8% in 2022. People without coverage rely on public hospitals.' },
  },
  {
    id: 'empleo', tema: 'economia', unidad: 'cada100', factor: 100, forma: 'raiz', por: { es: 'puestos por cada 100 habitantes', en: 'jobs per 100 residents' }, ...oede(' y población del INDEC', ' and INDEC population'),
    nombre: { es: 'Empleo registrado', en: 'Registered jobs' },
    que: { es: 'Puestos registrados del sector privado por cada 100 habitantes.', en: 'Registered private-sector jobs per 100 residents.' },
    barras: personas('puestos registrados', 'registered jobs'),
    nota: {
      es: 'Se cuentan donde está el trabajo, aunque la persona viva en otro departamento: en algunos con minas o petróleo y muy poca gente pasan de 60. Quien tiene dos empleos aparece dos veces.',
      en: 'They are counted where the job is, even if the worker lives in another department: in some with mines or oil and very few people they exceed 60. Someone with two jobs appears twice.',
    },
  },
  {
    id: 'industria', tema: 'economia', unidad: 'pct', factor: 100, ...oede(),
    nombre: { es: 'Peso de la industria', en: 'Share of manufacturing' },
    que: { es: 'De cada 100 puestos registrados del sector privado, cuántos son de la industria.', en: 'Out of every 100 registered private-sector jobs, how many are in manufacturing.' },
    barras: personas('puestos en la industria', 'manufacturing jobs'),
    nota: { es: 'La fuente tapa la cifra donde la industria tiene menos de tres lugares de trabajo, y algunas más para que no se deduzca. Con los que no tienen industria registrada, son casi cien departamentos sin dato.', en: 'The source hides the figure where manufacturing has fewer than three workplaces, and a few more so it cannot be worked out. With those that have no registered manufacturing, nearly a hundred departments have no data.' },
  },
  {
    id: 'paro', tema: 'economia', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Desocupación', en: 'Unemployment' },
    que: { es: 'De cada 100 personas de 14 años o más que trabajan o buscan trabajo, cuántas buscan y no encuentran.', en: 'Out of every 100 people aged 14 or over who work or look for work, how many are looking and have not found any.' },
    barras: personas('personas que buscan trabajo', 'people looking for work'),
    nota: { es: 'Es lo que respondió la gente en el censo. La tasa oficial sale cada trimestre de una encuesta en 31 aglomerados urbanos, y las dos no se comparan.', en: 'It is what people answered in the census. The official rate comes every quarter from a survey in 31 urban areas, and the two do not compare.' },
  },
  {
    id: 'informal', tema: 'economia', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Asalariados sin aportes', en: 'No pension contributions' },
    que: { es: 'De cada 100 asalariados, a cuántos no les descuentan del sueldo para la jubilación.', en: 'Out of every 100 employees, how many have no pension contribution taken out of their pay.' },
    barras: personas('asalariados sin aportes', 'employees with no pension contributions'),
    nota: { es: 'Incluye a quienes trabajan en casas particulares y a los pocos que hacen el aporte por su cuenta. Falta 2010 porque la base de ese censo da cifras imposibles en varios departamentos.', en: 'It includes domestic workers and the few who pay the contribution themselves. 2010 is missing because that census\'s database gives impossible figures for several departments.' },
  },
  {
    id: 'superior', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Estudios superiores completos', en: 'Completed higher education' },
    que: { es: 'De cada 100 personas de 25 años o más, cuántas terminaron una carrera terciaria o universitaria.', en: 'Out of every 100 people aged 25 or over, how many completed a tertiary or university degree.' },
    barras: personas('personas con estudios superiores', 'people with a degree'),
    nota: { es: 'Terciaria es la carrera no universitaria de hasta cuatro años, como los profesorados.', en: 'Tertiary degrees are non-university programs of up to four years, such as teacher training.' },
  },
  {
    id: 'internet', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Hogares con internet', en: 'Homes with internet' },
    que: { es: 'De cada 100 hogares, cuántos tienen internet en la vivienda.', en: 'Out of every 100 households, how many have internet at home.' },
    barras: personas('hogares con internet', 'homes with internet'),
    nota: { es: 'En 2001 se preguntó por una computadora conectada. El internet del celular no cuenta. En 2010 no se preguntó.', en: 'In 2001 the question was about a connected computer. Mobile data does not count. The 2010 census did not ask.' },
  },
  {
    id: 'agua', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Hogares con agua de red', en: 'Homes with public water' },
    que: { es: 'De cada 100 hogares, a cuántos les llega de la red pública el agua para beber y cocinar.', en: 'Out of every 100 households, how many get their drinking and cooking water from the public network.' },
    barras: personas('hogares con agua de red', 'homes with public water'),
    nota: { es: 'En 2022 el censo agregó la respuesta "otra procedencia". En doce departamentos la cifra baja 15 puntos o más desde 2010, en parte por eso.', en: 'In 2022 the census added the answer "other source." In twelve departments the figure falls 15 points or more from 2010, partly for that reason.' },
  },
  {
    id: 'cloacas', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Hogares con cloacas', en: 'Homes with sewer service' },
    que: { es: 'De cada 100 hogares, cuántos tienen un inodoro con descarga de agua conectado a la red de cloacas.', en: 'Out of every 100 households, how many have a flush toilet connected to the public sewer.' },
    barras: personas('hogares con cloacas', 'homes with sewer service'),
  },
  {
    id: 'gas', tema: 'hogar', unidad: 'pct', factor: 100, ...CENSO_AR,
    nombre: { es: 'Hogares que cocinan con gas de red', en: 'Homes that cook with piped gas' },
    que: { es: 'De cada 100 hogares, cuántos cocinan sobre todo con gas de red.', en: 'Out of every 100 households, how many cook mainly with piped gas.' },
    barras: personas('hogares que cocinan con gas de red', 'homes that cook with piped gas'),
    nota: { es: 'El porcentaje del país baja entre 2010 y 2022 aunque más hogares cocinan así: la cocina eléctrica y la garrafa crecieron más rápido.', en: 'The national share falls between 2010 and 2022 even though more homes cook this way: electric cooking and bottled gas grew faster.' },
  },
];

const METODO: Bilingue[] = [
  delRelieve(10, 25, { es: 'una provincia', en: 'a province' }),
  {
    es: 'Están los 135 partidos de Buenos Aires, las 15 comunas de la Ciudad de Buenos Aires y los departamentos de las otras 22 provincias, con los límites del censo de 2022. Las Islas Malvinas (Falkland Islands) aparecen sin datos: la cartografía argentina las incluye, pero las administra el Reino Unido y el censo argentino no las cubre. Los dos países se disputan la soberanía. La Antártida, las Georgias del Sur y las Sandwich del Sur no están dibujadas.',
    en: 'The map has the 135 partidos of Buenos Aires Province, the 15 comunas of Buenos Aires City and the departments of the other 22 provinces, with the boundaries of the 2022 census. The Falkland Islands (Malvinas) appear with no data: Argentina\'s official maps include them, but the United Kingdom administers them and the Argentine census does not cover them. Sovereignty is disputed between the two countries. Antarctica, South Georgia and the South Sandwich Islands are not drawn.',
  },
  {
    es: 'A los censos viejos les faltan lugares que cambiaron de territorio. Lezama se separó de Chascomús en 2009, y Tolhuin se formó en 2017 con tierras de Río Grande y de Ushuaia. Chascomús, Lezama, Río Grande y Tolhuin empiezan en 2022; Ushuaia conserva su serie. En 2001 no están las comunas 1, 2, 4 y 7. En 1991 no hay comunas y, salvo en la población, tampoco otros 22 departamentos; en cobertura de salud y aportes falta además Chubut. Las cifras de cada provincia y del país sí los cuentan.',
    en: 'Older censuses lack places whose territory changed. Lezama split from Chascomús in 2009, and Tolhuin was formed in 2017 from parts of Río Grande and Ushuaia. Chascomús, Lezama, Río Grande and Tolhuin start in 2022; Ushuaia keeps its series. Comunas 1, 2, 4 and 7 are missing in 2001. In 1991 there are no comunas and, except for population, 22 other departments are missing too; health coverage and pension contributions also lack Chubut. Province and country figures do include them.',
  },
  {
    es: 'Hasta 2010 el censo contó a cada quien donde pasó la noche; el de 2022, por primera vez, donde vive. El de 2001 dejó sin contar a un 7\u00a0% de la gente de la Ciudad de Buenos Aires, según su oficina de estadística. En 2022, las cifras de trabajo, estudios, cobertura de salud y nacidos en otro país son de quienes viven en casas particulares, sin cárceles, cuarteles ni hogares de ancianos.',
    en: 'Through 2010 the census counted people where they spent the night; in 2022, for the first time, where they live. The 2001 census missed about 7% of the people in Buenos Aires City, according to the city\'s statistics office. In 2022, the figures on work, education, health coverage and people born abroad cover those living in private homes; prisons, barracks and nursing homes are left out.',
  },
  {
    es: 'Para 2022, el INDEC pide leer con cuidado el agua, las cloacas y el gas donde hay pocos hogares, porque no todos entendieron igual la pregunta. Las cifras que su propia serie desmiente no se pintan, como una red de agua que aparece en un censo y ya no está en los dos siguientes. La lista de arriba dice cuántas son.',
    en: 'For 2022, INDEC advises caution with the water, sewer and gas figures where there are few households, because not everyone read the question the same way. Figures contradicted by their own series are not drawn, such as a water network that shows up in one census and is gone in the next two. The list above says how many there are.',
  },
  {
    es: 'El sueldo, el empleo registrado y el peso de la industria salen de una estadística que la propia fuente llama experimental. Da la Ciudad de Buenos Aires en un solo bloque, sin comunas, y deja fuera 17 departamentos con muy pocos empleos. Tampoco reparte entre los departamentos los puestos sin lugar fijo, cerca del 4\u00a0% de los del país.',
    en: 'Pay, registered jobs and the share of manufacturing come from statistics the source itself calls experimental. They give Buenos Aires City as a single block, without its comunas, and leave out 17 departments with very few jobs. Jobs with no fixed workplace, about 4% of the national total, are not assigned to any department either.',
  },
  deLosPrecios({ es: 'pesos', en: 'Peso' }, { es: 'del INDEC', en: 'INDEC\'s' }),
  delColor(UNIDAD, REGION),
  {
    es: 'La densidad, los pesos constantes y las divisiones son cálculos propios con los datos publicados. Las cifras de cada provincia y del país son las que da la fuente, y por eso pueden ser distintas de lo que suman sus departamentos. Ninguna de las entidades avala este mapa. El INDEC es el Instituto Nacional de Estadística y Censos: www.indec.gob.ar.',
    en: 'Density, constant pesos and divisions are my own calculations from the published data. Province and country figures are the ones the source gives, so they may differ from what their departments add up to. None of the agencies endorses this map. INDEC is the Instituto Nacional de Estadística y Censos: www.indec.gob.ar.',
  },
];

export const AR: Pais = {
  nombre: { es: 'Argentina', en: 'Argentina' },
  todo: { es: 'Toda Argentina', en: 'All of Argentina' },
  unidad: UNIDAD,
  cuantos: 528,
  region: REGION,
  indicadores: INDICADORES,
  cruce: ['informal', 'sin_seguro'],
  metodo: METODO,
  limites: { es: 'INDEC, cartografía del censo de 2022', en: 'INDEC, 2022 census cartography', url: 'https://geonode.indec.gob.ar/' },
  relieve: { es: 'del U.S. Geological Survey (SRTM y GMTED2010) y de la NOAA (ETOPO1)', en: 'the U.S. Geological Survey (SRTM and GMTED2010) and NOAA (ETOPO1)' },
  licencia: {
    es: 'El OEDE publica sus datos con licencia CC BY 4.0. Los del INDEC piden compartir igual, y por eso los límites y las tablas que se descargan aquí llevan la suya:', en: 'OEDE publishes its data under CC BY 4.0. INDEC\'s asks to share alike, so the boundaries and the tables you can download here carry its license:',
    nombre: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed', enLaTabla: true,
  },
};
