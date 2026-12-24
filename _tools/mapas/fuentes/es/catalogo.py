"""catalogo.json: qué mide cada indicador, de dónde sale, con qué licencia y qué hay que saber para leerlo."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import INE, RAIZ, pagina_ine
from descargar import COBERTURA, CONPREL, DEUDA, HACIENDA, MITES, SEPE


def operacion(cid, idp):
    return f"{INE}/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid={cid}&menu=resultados&idp={idp}"


def archivo_ine(tabla):
    return f"{INE}/jaxiT3/files/t/es/px/{tabla}.px"


def corrientes(detalle):
    return {"moneda": "EUR", "base": "corrientes", "detalle": detalle}


# ---------- licencias ----------

SIN_AVAL = "Hay que citar la fuente, decir la fecha de la última actualización y no sugerir que la institución participa o avala la obra."
LICENCIA_INE = {
    "nombre": "Creative Commons Atribución 4.0 (CC BY 4.0), según el aviso legal del INE",
    "url": f"{INE}/dyngs/AYU/index.htm?cid=125",
    "cita": "Elaboración propia con datos extraídos del sitio web del INE: www.ine.es",
    "condiciones": SIN_AVAL,
}
LICENCIA_HACIENDA = {
    "nombre": "Condiciones generales para la reutilización de información del Ministerio de Hacienda (Real Decreto 1495/2011)",
    "url": f"{HACIENDA}es-ES/Paginas/avisolegal.aspx",
    "cita": "Origen de los datos: Ministerio de Hacienda",
    "condiciones": f"No se puede desnaturalizar el sentido de la información. {SIN_AVAL}",
}

# ---------- lo que comparten los indicadores de una misma fuente ----------

DIVISION = ("Todas las series están llevadas a los 8.132 municipios de 2026. Los que se fusionaron enteros se suman. Uno que se separó no "
            "tiene dato hasta que existe, y aquel del que salió tampoco si con él perdió más de una décima parte de la gente.")

DE_EDADES = {
    "tipo": "razon", "factor": 100,
    "fuente": "INE, Estadística del Padrón continuo (2003-2020) y Censo anual de población (2021-2026)",
    "url_pagina": operacion(1254736176992, 1254735572981),
    "url_archivo": archivo_ine(68536),
    "edicion": "Padrón continuo: edición final, 2003-2022. Censo anual: 24 de noviembre de 2026",
    "licencia": LICENCIA_INE,
}
AVISOS_EDADES = [
    "Hasta 2020 es el Padrón continuo y desde 2021 el Censo anual, que lo reemplazó. En los dos años en que coinciden, 2021 y 2022, "
    "las cifras del país difieren en 0,15 puntos como mucho.",
    "Las dos cuentan a toda la población a 1 de enero, a partir de registros. No son encuestas.",
    DIVISION,
]

DEL_ATLAS = {
    "tipo": "razon",
    "fuente": "INE, Atlas de Distribución de Renta de los Hogares, 2015-2024",
    "url_pagina": operacion(1254736177088, 1254735976608),
    "edicion": "19 de octubre de 2026",
    "licencia": LICENCIA_INE,
}
AVISO_FORAL = "Gipuzkoa tiene dato desde 2016, Álava desde 2020 y Navarra desde 2021. Antes el INE no los publicaba."
AVISO_FORAL_RENTA = (
    "Gipuzkoa tiene dato desde 2016. De Álava hasta 2019 y de Navarra hasta 2020 el INE da la renta de los municipios y no la de la "
    "provincia; de 2017 a 2020, de Navarra solo están los municipios de más de unos 2.000 habitantes. Navarra baja en 2017 y sube en "
    "2021 más que ninguna otra provincia, y el INE no dice por qué: esos tramos no se comparan bien entre sí.")
AVISO_RENTA = "Sale de las declaraciones de impuestos y de las prestaciones públicas: lo que no se declara no está."

DEL_CENSO = {
    "tipo": "razon", "factor": 100,
    "fuente": "INE, Censo anual de población, 2021-2024",
    "url_pagina": operacion(1254736176992, 1254735572981),
    "licencia": LICENCIA_INE,
}
AVISO_50 = "El INE no publica los municipios de menos de 50 habitantes: 569 en 2024, donde viven 23.000 personas."

DE_CONPREL = {
    "tipo": "razon",
    "fuente": "Ministerio de Hacienda, liquidación de los presupuestos de las entidades locales (CONPREL), 2010-2024",
    "url_pagina": CONPREL.split("/Consulta")[0],
    "url_archivo": CONPREL.format("", 2024, "Access"),
    "url_otros": [CONPREL.format(0, 2024, "Definitiva")],
    "edicion": "Datos definitivos de 2024. Los de 2025 son un avance y no se usan",
    "licencia": LICENCIA_HACIENDA,
}
AVISOS_CONPREL = [
    "Suma el ayuntamiento y los organismos que dependen de él. Lo que cobran las diputaciones no está.",
    "Solo están los ayuntamientos que rindieron cuentas. En 2024 son 6.855, con el 95 % de la gente; faltan, entre otros, Irun, Getxo, "
    "El Puerto de Santa María y Vélez-Málaga.",
    "Álava no tiene datos desde 2013. En 2013 y 2014 tampoco los hay de Bizkaia, y casi no los hay de Gipuzkoa ni de Navarra. En Navarra "
    "rinden cuentas menos de la mitad de los municipios desde 2012.",
    "La serie empieza en 2010, el año en que cambió la clasificación de las cuentas.",
    "El total de cada provincia es el que publica Hacienda, que estima lo de los ayuntamientos que faltan. En los pocos años en que esa "
    "estimación no sirve, es la suma de los que hay.",
]
AVISO_USANSOLO = "Las primeras cuentas de Usansolo, las de 2024, traen los impuestos con un céntimo: ese año queda sin dato."
AVISO_PEQUENOS = ("En un municipio de muy pocos vecinos basta una central, un parque eólico o una obra para disparar la cifra por habitante. "
                  "Es rara, pero cierta.")
EUROS_CONPREL = corrientes("Euros de cada año. Son derechos reconocidos netos: lo que el ayuntamiento tenía derecho a cobrar ese año.")

# ---------- las fichas ----------

FICHAS = [
    {
        "id": "poblacion", "tipo": "conteo", "factor": 1,
        "nombre_es": "Población", "nombre_en": "Population",
        "que_es_es": "Personas empadronadas en el municipio a 1 de enero. Antes de 1996, población de derecho de cada censo.",
        "que_es_en": "People registered in the municipality on 1 January. Before 1996, the legally resident population of each census.",
        "unidad_es": "habitantes", "unidad_en": "people",
        "fuente": "INE, censos de población (1900-1991) y cifras oficiales del Padrón municipal (1996-2026)",
        "url_pagina": operacion(1254736177011, 1254734710990),
        "url_archivo": f"{INE}/pob_xls/pobmun.zip",
        "url_otros": [f"{INE}/intercensal/", pagina_ine(3091)],
        "edicion": "Cifras a 1 de enero de 2026, publicadas en el BOE el 3 de diciembre de 2026",
        "licencia": LICENCIA_INE,
        "advertencias": [
            DIVISION,
            "De 1900 a 1981 son los censos, de 1986 la renovación del Padrón y de 1991 el censo. La cifra de 1996 es a 1 de mayo y en 1997 "
            "no hubo.",
            "La base de los censos antiguos trae 28 cifras equivocadas, casi todas cruzadas entre dos municipios seguidos de la lista, y el "
            "Padrón, siete que se desploman un año y vuelven. No se usan: están en sospechosas.csv.",
            "Donde un municipio no tiene cifra, su gente sí está en el total de la provincia, que es el oficial de cada año.",
        ],
    },
    {
        "id": "menores15", **DE_EDADES,
        "nombre_es": "Menores de 15 años", "nombre_en": "Children under 15",
        "que_es_es": "De cada 100 habitantes, cuántos tienen menos de 15 años.",
        "que_es_en": "Out of every 100 residents, how many are under 15.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "url_otros": [archivo_ine(33570)],
        "advertencias": AVISOS_EDADES,
    },
    {
        "id": "mayores60", **DE_EDADES,
        "nombre_es": "Personas de 60 años o más", "nombre_en": "People aged 60 or over",
        "que_es_es": "De cada 100 habitantes, cuántos tienen 60 años o más.",
        "que_es_en": "Out of every 100 residents, how many are 60 or over.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "url_otros": [archivo_ine(33570)],
        "advertencias": AVISOS_EDADES,
    },
    {
        "id": "extranjeros", **DE_EDADES,
        "nombre_es": "Nacidos en otro país", "nombre_en": "Born in another country",
        "que_es_es": "De cada 100 habitantes, cuántos nacieron fuera de España, tengan la nacionalidad que tengan.",
        "que_es_en": "Out of every 100 residents, how many were born outside Spain, whatever their nationality.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "url_otros": [archivo_ine(33573)],
        "advertencias": [
            "Cuenta el lugar de nacimiento. Incluye a quienes ya tienen la nacionalidad española y a los hijos de españoles que nacieron "
            "fuera, y no a los hijos de inmigrantes que nacieron en España.",
            *AVISOS_EDADES,
        ],
    },
    {
        "id": "ingreso", "factor": 1, **DEL_ATLAS,
        "nombre_es": "Renta por persona", "nombre_en": "Income per person",
        "que_es_es": "Lo que ganan en un año los hogares, después de impuestos y cotizaciones, repartido entre todos sus miembros.",
        "que_es_en": "What households earn in a year, after taxes and social contributions, split among all their members.",
        "unidad_es": "euros corrientes por persona al año", "unidad_en": "current euros per person per year",
        "precios": corrientes("Euros de cada año, sin descontar la inflación."),
        "url_archivo": archivo_ine(30824), "url_otros": [archivo_ine(53689)],
        "advertencias": [
            AVISO_RENTA,
            AVISO_FORAL_RENTA,
            "De los municipios de menos de 100 habitantes no hay dato propio: el INE les pone el promedio de los pequeños de su comarca, y "
            "aquí se dejan vacíos. En 2024 son 1.419 municipios con 84.000 personas.",
            "En un municipio pequeño, el año de unos pocos vecinos mueve el promedio: hay 19 casos que suben o bajan un tercio y vuelven.",
            "La cifra del país es la oficial desde 2021. Antes es el promedio de los municipios con dato.",
        ],
    },
    {
        "id": "pobreza", "factor": 100, **DEL_ATLAS,
        "nombre_es": "Personas con ingresos bajos", "nombre_en": "People on low incomes",
        "que_es_es": "De cada 100 personas, cuántas viven en un hogar con menos del 60 % de la renta mediana.",
        "que_es_en": "Out of every 100 people, how many live in a household with less than 60% of the median income.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "url_archivo": archivo_ine(30829), "url_otros": [archivo_ine(53694)],
        "advertencias": [
            "Es pobreza relativa: cambia si sube o baja la renta de los demás. Tiene en cuenta cuántas personas y de qué edad viven en "
            "cada hogar.",
            "La mediana con la que se compara no incluía al País Vasco ni a Navarra hasta 2022. Desde 2023 es la de todo el país.",
            AVISO_RENTA,
            AVISO_FORAL,
            "Hasta 2023 solo se publicaba desde 500 habitantes: unos 4.000 municipios, con el 95 al 98 % de la gente. Desde 2024 basta con "
            "50 hombres y 50 mujeres, y son 6.513.",
            "No es la tasa de riesgo de pobreza de la Encuesta de Condiciones de Vida, que sale de una encuesta y no baja al municipio.",
        ],
    },
    {
        "id": "paro", "tipo": "razon", "factor": 100,
        "nombre_es": "Paro registrado", "nombre_en": "Registered unemployment",
        "que_es_es": "De cada 100 personas de 15 a 64 años, cuántas están apuntadas al paro, en el promedio de los doce meses.",
        "que_es_en": "Out of every 100 people aged 15 to 64, how many are registered as unemployed, averaged over the twelve months.",
        "unidad_es": "% de la población de 15 a 64 años", "unidad_en": "% of population aged 15 to 64",
        "fuente": "Servicio Público de Empleo Estatal (SEPE), paro registrado por municipio, 2006-2025",
        "url_pagina": "https://datos.gob.es/es/catalogo/ea0041513-paro-registrado-por-municipio",
        "url_archivo": f"{SEPE}2025_csv.csv",
        "url_otros": [f"{MITES}es/estadisticas/contenidos/anuario.htm", archivo_ine(68536)],
        "nota_archivo": "Hay un archivo por año. El de 2013 en CSV solo llega a abril: se usan los dos de Excel de ese año.",
        "edicion": "Archivos de 2006 a 2025, consultados el 24 de diciembre de 2026",
        "licencia": {
            "nombre": "Creative Commons Atribución 4.0 (CC BY 4.0), según su ficha en datos.gob.es",
            "url": "https://datos.gob.es/es/catalogo/ea0041513-paro-registrado-por-municipio",
            "cita": "Origen de los datos: Servicio Público de Empleo Estatal",
            "condiciones": "Las cifras de provincias y país son del Anuario de Estadísticas del Ministerio de Trabajo, cuyo aviso legal "
                           f"autoriza a reproducirlas si se cita su origen público: {MITES}es/extras/avisolegal.htm",
        },
        "advertencias": [
            "No es la tasa de paro de la encuesta de población activa (EPA): se divide entre todas las personas en edad de trabajar, no "
            "solo entre las que trabajan o buscan empleo.",
            "Desde 2022 el SEPE tapa los meses con menos de cinco parados. Con uno solo tapado, ese año queda sin dato: en 2025 son unos 2.400 "
            "municipios con el 0,6 % de la población.",
            "El SEPE tarda uno o dos años en separar a un municipio nuevo del suyo. Mientras tanto ninguno de los dos tiene dato. Le pasa a "
            "Galdakao y Usansolo en 2024 y 2025.",
            "Al archivo de 2020 le falta diciembre: ese año es el promedio de once meses.",
            "En abril de 2020 el archivo les carga más de mil parados ajenos a L'Atzúbia y a Ademuz, y 249 a Atzeneta del Maestrat.",
        ],
    },
    {
        "id": "campo", **DEL_CENSO,
        "nombre_es": "Trabajan en el campo", "nombre_en": "Work in farming",
        "que_es_es": "De cada 100 personas ocupadas que viven en el municipio, cuántas trabajan en agricultura, ganadería, pesca o bosques.",
        "que_es_en": "Out of every 100 working residents, how many work in farming, livestock, fishing or forestry.",
        "unidad_es": "% de los ocupados", "unidad_en": "% of workers",
        "url_archivo": archivo_ine(69992), "url_otros": [archivo_ine(70002), archivo_ine(69962)],
        "edicion": "24 de noviembre de 2026",
        "advertencias": ["Cuenta a la gente donde vive, no donde trabaja.", AVISO_50],
    },
    {
        "id": "turisticas", "tipo": "razon", "factor": 100,
        "nombre_es": "Viviendas turísticas", "nombre_en": "Tourist rentals",
        "que_es_es": "De cada 100 viviendas, cuántas se anuncian para turistas en las grandes plataformas de internet.",
        "que_es_en": "Out of every 100 homes, how many are advertised to tourists on the big online platforms.",
        "unidad_es": "% de las viviendas", "unidad_en": "% of homes",
        "fuente": "INE, Medición del número de viviendas turísticas en España y su capacidad (estadística experimental), 2021-2025",
        "url_pagina": f"{INE}/experimental/viv_turistica/experimental_viv_turistica.htm",
        "url_archivo": archivo_ine(39363), "url_otros": [archivo_ine(39365), f"{INE}/jaxi/files/tpx/es/px/59525.px"],
        "edicion": "24 de junio de 2026",
        "licencia": LICENCIA_INE,
        "advertencias": [
            "Es una estadística experimental: el INE recoge los anuncios de las tres plataformas más usadas y quita los repetidos.",
            "Cada año es el promedio de sus dos mediciones: febrero y agosto hasta 2024, mayo y noviembre en 2025. Por el cambio de meses, "
            "2025 no se compara bien con los anteriores.",
            "Se divide entre las viviendas del Censo de 2021, también en los demás años.",
            "Galdakao y Usansolo no tienen dato: el censo los cuenta juntos.",
        ],
    },
    {
        "id": "superior", **DEL_CENSO,
        "nombre_es": "Con estudios superiores", "nombre_en": "With higher education",
        "que_es_es": "De cada 100 personas de 15 años o más, cuántas terminaron una carrera universitaria o una formación profesional de "
                     "grado superior.",
        "que_es_en": "Out of every 100 people aged 15 or over, how many completed a university degree or higher vocational training.",
        "unidad_es": "% de las personas de 15 años o más", "unidad_en": "% of people aged 15 or over",
        "url_archivo": archivo_ine(66620), "url_otros": [archivo_ine(66623), archivo_ine(66600)],
        "edicion": "13 de mayo de 2026",
        "advertencias": [
            "Sale de registros administrativos, no de preguntar casa por casa. Cuando un ayuntamiento pone el suyo al día, la cifra salta: "
            "Almería sube cinco puntos en 2024.",
            AVISO_50,
        ],
    },
    {
        "id": "solos", "factor": 100, **DEL_ATLAS,
        "nombre_es": "Hogares de una sola persona", "nombre_en": "One-person households",
        "que_es_es": "De cada 100 hogares, en cuántos vive una sola persona.",
        "que_es_en": "Out of every 100 households, how many have just one person.",
        "unidad_es": "% de los hogares", "unidad_en": "% of households",
        "url_archivo": archivo_ine(30832), "url_otros": [archivo_ine(53776)],
        "advertencias": [
            "Da más que el censo: a 1 de enero de 2021, 28,3 % de los hogares contra 27,0 %. El INE no explica la diferencia.",
            "La cifra del país es la oficial desde 2021. La de 2020 es el promedio de los municipios.",
            "La serie empieza en 2020. Antes el INE recortaba los valores altos, y unos 600 municipios salían cada año con la misma cifra.",
            "Para agregar municipios se pesa por el número de hogares, que sale de dividir la población entre el tamaño medio del hogar.",
        ],
    },
    {
        "id": "fibra", "tipo": "razon", "factor": 100,
        "nombre_es": "Viviendas con fibra óptica disponible", "nombre_en": "Homes with fiber available",
        "que_es_es": "De cada 100 viviendas, a cuántas les llega la fibra óptica a la puerta, la tengan contratada o no.",
        "que_es_en": "Out of every 100 homes, how many can get fiber to the door, whether or not they have signed up for it.",
        "unidad_es": "% de las viviendas", "unidad_en": "% of homes",
        "fuente": "Ministerio para la Transformación Digital y de la Función Pública (SETELECO), cobertura de banda ancha, 2021-2025",
        "url_pagina": "https://conectemos.digital.gob.es/es/areas-de-interes/banda-ancha/informacion-de-cobertura",
        "url_archivo": COBERTURA,
        "edicion": "Cobertura a 30 de junio de 2025, publicada el 7 de mayo de 2026",
        "licencia": {
            "nombre": "Condiciones generales de reutilización de datos.gob.es (Real Decreto 1495/2011)",
            "url": "https://datos.gob.es/es/aviso-legal",
            "cita": "Origen de los datos: Ministerio para la Transformación Digital y de la Función Pública",
            "condiciones": f"No se puede desnaturalizar el sentido de la información. {SIN_AVAL} La ficha de datos.gob.es es la de los datos "
                           "de 2013 a 2020; el aviso legal de la página donde está este archivo permite reproducirlo si se cita su origen: "
                           "https://conectemos.digital.gob.es/es/aviso-legal",
        },
        "advertencias": [
            "La serie empieza en 2021, cuando el Ministerio pasó a medir por parcela catastral. Lo anterior no es comparable.",
            "En 2024 quitó un margen de tolerancia, y ese año la cobertura baja más de 25 puntos en unos 150 municipios. En 2025 se sumaron más "
            "de 50 operadoras que antes no estaban.",
            "Los datos vienen de las operadoras. En 168 casos la cobertura se hunde un año y luego vuelve, o se hunde en 2025: no se usan.",
            "Los porcentajes se pesan por las viviendas del Catastro de enero de 2024 para agregarlos.",
        ],
    },
    {
        "id": "predial", "factor": 1, **DE_CONPREL,
        "nombre_es": "Impuesto sobre la vivienda y el suelo (IBI) por habitante", "nombre_en": "Property tax (IBI) per person",
        "que_es_es": "Lo que el ayuntamiento factura en un año por el impuesto sobre bienes inmuebles, dividido entre sus habitantes.",
        "que_es_en": "What the local government bills in a year for property tax, divided by its residents.",
        "unidad_es": "euros corrientes por habitante al año", "unidad_en": "current euros per person per year",
        "precios": EUROS_CONPREL,
        "advertencias": [
            "Suma el IBI de las casas, el de las fincas y el de las grandes instalaciones, como centrales, presas, autopistas y puertos.",
            AVISO_PEQUENOS,
            "El IBI es obligatorio en todos los municipios. Un año en cero, o muy por debajo de los demás, es un recibo anotado en otra "
            "cuenta o en otro año: son 273 casos, 91 de ellos de Álava, donde se sumaba con el impuesto de vehículos. No se usan.",
            AVISO_USANSOLO,
            *AVISOS_CONPREL,
        ],
    },
    {
        "id": "dinero", "factor": 1, **DE_CONPREL,
        "nombre_es": "Dinero del ayuntamiento por habitante", "nombre_en": "Local government money per person",
        "que_es_es": "Todo lo que el ayuntamiento tenía derecho a cobrar en un año, sin préstamos, dividido entre sus habitantes.",
        "que_es_en": "Everything the local government was entitled to collect in a year, without loans, divided by its residents.",
        "unidad_es": "euros corrientes por habitante al año", "unidad_en": "current euros per person per year",
        "precios": EUROS_CONPREL,
        "advertencias": [
            "Son los capítulos 1 a 7 del presupuesto de ingresos. Quedan fuera los préstamos y la venta de activos financieros.",
            "No se usan las cuentas sin un euro de otra administración, las que anulan más de la cuarta parte de lo que entró en el año ni "
            "aquellas a las que les faltan tantos impuestos que el total sería más de una cuarta parte mayor: son 86 casos.",
            AVISO_PEQUENOS,
            "Ceuta y Melilla son también ciudades autónomas y reciben dinero para servicios que en el resto del país da la comunidad.",
            *AVISOS_CONPREL,
        ],
    },
    {
        "id": "propios", "factor": 100, **DE_CONPREL,
        "nombre_es": "Dinero propio del ayuntamiento", "nombre_en": "Money the local government raises itself",
        "que_es_es": "De cada 100 euros de ingresos del ayuntamiento, cuántos salen de sus propios impuestos, tasas, multas y rentas.",
        "que_es_en": "Out of every 100 euros of municipal revenue, how many come from its own taxes, fees, fines and rents.",
        "unidad_es": "% de los ingresos", "unidad_en": "% of revenue",
        "advertencias": [
            "No cuenta como propia la parte del IRPF, del IVA y de los impuestos especiales que el Estado cede a las ciudades grandes, ni la "
            "del IGIC y el AIEM en Canarias. Tampoco la venta de terrenos y edificios.",
            "No se usan las cuentas incompletas, si con lo que falta el porcentaje cambiaría en más de cinco puntos, ni las que lo cambian en "
            "más de diez con devoluciones de otros años: son 165 casos.",
            AVISO_USANSOLO,
            *AVISOS_CONPREL,
        ],
    },
    {
        "id": "deuda", "tipo": "razon", "factor": 1,
        "nombre_es": "Deuda del ayuntamiento por habitante", "nombre_en": "Local government debt per person",
        "que_es_es": "Lo que deben por préstamos y bonos el ayuntamiento y las entidades que dependen de él a 31 de diciembre, dividido entre sus habitantes.",
        "que_es_en": "What the local government and the bodies it controls owe in loans and bonds on 31 December, divided by its residents.",
        "unidad_es": "euros corrientes por habitante", "unidad_en": "current euros per person",
        "fuente": "Ministerio de Hacienda, deuda viva de los ayuntamientos, 2008-2025",
        "url_pagina": f"{HACIENDA}es-ES/CDI/Paginas/SistemasFinanciacionDeuda/InformacionEELLs/DeudaViva.aspx",
        "url_archivo": HACIENDA + DEUDA[2025], "url_otros": [HACIENDA + DEUDA[2024]],
        "nota_archivo": "Hay un archivo por año, cada uno con su propio nombre.",
        "edicion": "Deuda a 31 de diciembre de 2025, publicada el 30 de junio de 2026",
        "licencia": LICENCIA_HACIENDA,
        "precios": corrientes("Euros de cada año. La fuente viene en miles de euros."),
        "advertencias": [
            "La calcula Hacienda con lo que informa el Banco de España. No incluye las facturas pendientes de pago.",
            "Desde 2012 cuenta los préstamos del Estado para pagar a proveedores, que en 2011 no estaban. Por eso muchos municipios suben.",
            "Un cero es un ayuntamiento sin deuda: en 2025 son más de la mitad.",
            "En 2008 hay 928 millones de euros, el 3,5 % del total, que la fuente no repartió entre municipios. Están en la cifra del país.",
            DIVISION,
        ],
    },
]
ORDEN = ("id tipo factor anios nombre_es nombre_en que_es_es que_es_en unidad_es unidad_en precios fuente url_pagina "
         "url_archivo url_otros nota_archivo edicion licencia advertencias").split()

anios = dict(duckdb.sql(f"""
    SELECT indicador, list_sort(list(DISTINCT CAST(anio AS INT)))
    FROM read_csv('{(RAIZ / 'valores.csv').as_posix()}', header = true, all_varchar = true) GROUP BY 1""").fetchall())
assert set(anios) == {f["id"] for f in FICHAS}, "hay indicadores sin ficha o fichas sin datos"
fichas = [{campo: (f | {"anios": anios[f["id"]]})[campo] for campo in ORDEN if campo in f or campo == "anios"} for f in FICHAS]
(RAIZ / "catalogo.json").write_text(json.dumps(fichas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
print(f"catalogo: {len(fichas)} indicadores")
