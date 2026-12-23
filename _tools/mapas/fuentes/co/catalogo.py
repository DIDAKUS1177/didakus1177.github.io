"""Ficha de cada indicador: qué mide, de dónde sale, con qué licencia y qué hay que saber para leerlo.

unir.py le agrega a cada ficha los años que tienen datos y la guarda en catalogo.json.
"""

from comun import DANE
from educacion import MATRICULA
from internet_fijo import ACCESOS
from poblacion import BASE as POBLACION, MUNICIPAL as LIBROS_POBLACION
from pobreza import LIBRO as LIBRO_POBREZA
from valor_agregado import MUNICIPAL as LIBRO_VALOR

TEMAS = "https://www.dane.gov.co/index.php/estadisticas-por-tema"
CENSO = f"{DANE}/censo2018/informacion-tecnica"
HABITANTES = [f"{POBLACION}/{archivo}" for archivo, _ in LIBROS_POBLACION]  # 1985-1994, 1995-2004, 2005-2017 y 2018-2042

LICENCIA_DANE = {
    "nombre": "Uso autorizado citando la fuente, según los términos y condiciones del DANE",
    "url": "https://www.dane.gov.co/index.php/terrminos-y-condiciones-dane",
    "cita": "Fuente: Departamento Administrativo Nacional de Estadística: www.dane.gov.co",
}
LICENCIA_ABIERTA = {
    "nombre": "Creative Commons Atribución-CompartirIgual 4.0 Internacional (datos.gov.co)",
    "url": "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
    "cita": None,
    "nota": "Pide citar la fuente y compartir con la misma licencia lo que se derive de los datos. La población con la que se divide es del DANE y tiene sus propias condiciones.",
}

PROYECCION = [
    "De 2018 en adelante son proyecciones hechas con el censo de 2018. De 1985 a 2017 son estimaciones hacia atrás.",
    "Hay datos de 1.033 municipios y áreas no municipalizadas en 1985 y de 1.122 desde 2024, porque varios se crearon en el camino. Cuando nace uno, baja la población del municipio del que salió.",
    "Nuevo Belén de Bajirá (27493) tiene datos desde 2024. Antes sus habitantes están en Riosucio (27615), que por eso baja de 60.070 a 30.082.",
    "Mapiripana (94663) dejó de existir en diciembre de 2019 y es parte de Barrancominas (94343). Sus datos anteriores están sumados ahí.",
]
CENSO_2018 = "Solo hay dato de 2018, porque el censo no se hace cada año."
COMUNES_DANE = {"factor": 100, "tipo": "razon", "licencia": LICENCIA_DANE}
COMUNES_CENSO = {
    **COMUNES_DANE,
    "url_pagina": f"{TEMAS}/demografia-y-poblacion/censo-nacional-de-poblacion-y-vivenda-2018/informacion-tecnica",
    "edicion": "Censo de 2018; cuadros con fecha del 8 de febrero de 2022 en el servidor",
}
COMUNES_POBLACION = {
    **COMUNES_DANE,
    "fuente": "DANE, estimaciones y proyecciones de población municipal por área, sexo y edad",
    "url_pagina": f"{TEMAS}/demografia-y-poblacion/proyecciones-de-poblacion",
    "url_archivo": HABITANTES[-1],
    "url_otros": HABITANTES[:-1],
    "edicion": "2005-2042: 8 de agosto de 2025. 1985-2004: 22 de marzo de 2023",
}
COMUNES_VALOR = {
    **COMUNES_DANE,
    "fuente": "DANE, cuentas nacionales departamentales, valor agregado por municipio (base 2015)",
    "url_pagina": f"{TEMAS}/cuentas-nacionales/cuentas-nacionales-departamentales",
    "url_archivo": LIBRO_VALOR,
    "edicion": "3 de julio de 2026",
}

CATALOGO = [
    {
        "id": "poblacion",
        **COMUNES_POBLACION,
        "tipo": "conteo",
        "factor": 1,
        "nombre_es": "Población",
        "nombre_en": "Population",
        "que_es_es": "Habitantes del municipio en cada año, según las estimaciones y proyecciones del DANE.",
        "que_es_en": "People living in the municipality each year, from DANE's population estimates and projections.",
        "unidad_es": "habitantes",
        "unidad_en": "people",
        "advertencias": [
            *PROYECCION,
            "Hay saltos que no parecen reales en San Martín de Loba (1995), Istmina (1997), Santa Ana, Magdalena (2000) y Toribío (1986 y 1987).",
        ],
    },
    {
        "id": "mayores60",
        **COMUNES_POBLACION,
        "nombre_es": "Población de 60 años o más",
        "nombre_en": "Population aged 60 and over",
        "que_es_es": "Personas de 60 años o más por cada 100 habitantes del municipio.",
        "que_es_en": "People aged 60 or over per 100 inhabitants of the municipality.",
        "unidad_es": "% de la población",
        "unidad_en": "% of population",
        "advertencias": [
            *PROYECCION,
            "Las edades vienen en cuatro archivos y en algunos municipios no empatan. Entre 2017 y 2018 la proporción cambia más de 2,5 puntos en 35 municipios.",
            "Argelia (Cauca) aparece con 38,8 % de mayores de 60 en 2004, contra 7,8 % en 1998 y 8,4 % en 2018. Parece un error de la serie original.",
        ],
    },
    {
        "id": "menores15",
        **COMUNES_POBLACION,
        "nombre_es": "Población menor de 15 años",
        "nombre_en": "Population under 15",
        "que_es_es": "Personas de 0 a 14 años por cada 100 habitantes del municipio.",
        "que_es_en": "People aged 0 to 14 per 100 inhabitants of the municipality.",
        "unidad_es": "% de la población",
        "unidad_en": "% of population",
        "advertencias": [
            *PROYECCION,
            "Las edades vienen en cuatro archivos y en algunos municipios no empatan. Entre 2017 y 2018 la proporción cambia más de 2,5 puntos en 221 municipios.",
            "En Argelia (Cauca) la serie no es creíble entre 1998 y 2013: baja de 37,8 % a 20,3 % y luego vuelve a subir.",
        ],
    },
    {
        "id": "valor_agregado",
        **COMUNES_VALOR,
        "factor": 1,
        "fuente": f"{COMUNES_VALOR['fuente']}, y proyecciones de población",
        "url_otros": HABITANTES[2:],
        "nombre_es": "Valor agregado por habitante",
        "nombre_en": "Value added per person",
        "que_es_es": "Valor de lo que produce el municipio en un año, descontado lo que gasta en insumos, dividido entre sus habitantes.",
        "que_es_en": "Value of what the municipality produces in a year, net of the inputs used to produce it, divided by its inhabitants.",
        "unidad_es": "millones de pesos corrientes por habitante",
        "unidad_en": "millions of current pesos per person",
        "advertencias": [
            "No es el ingreso de la gente. Una mina, un campo petrolero o una central eléctrica suben mucho la cifra de un municipio pequeño aunque ese dinero no se quede allí.",
            "Son pesos corrientes: una parte del aumento de cada año es inflación.",
            "2024 es provisional.",
            "Es menor que el PIB porque no incluye los impuestos sobre los productos.",
            "En 21 casos la cifra se multiplica o se divide por tres de un año a otro, casi siempre por la agricultura y la minería.",
        ],
    },
    {
        "id": "primarias",
        **COMUNES_VALOR,
        "nombre_es": "Peso de la agricultura y la minería",
        "nombre_en": "Share of farming and mining",
        "que_es_es": "Parte del valor agregado del municipio que viene de agricultura, ganadería, silvicultura, pesca y explotación de minas y canteras.",
        "que_es_en": "Share of the municipality's value added that comes from farming, livestock, forestry, fishing, mining and quarrying.",
        "unidad_es": "% del valor agregado",
        "unidad_en": "% of value added",
        "advertencias": [
            "Junta actividades muy distintas: un municipio cafetero y uno petrolero pueden tener el mismo porcentaje.",
            "2024 es provisional.",
            "El DANE publica cero en 51 casos, todos en Amazonas y Guainía entre 2011 y 2021. En zonas rurales de selva es poco creíble.",
        ],
    },
    {
        "id": "pobreza",
        **COMUNES_DANE,
        "nombre_es": "Pobreza multidimensional",
        "nombre_en": "Multidimensional poverty",
        "que_es_es": "Porcentaje de personas en hogares con al menos la tercera parte de las privaciones que mide el DANE en educación, niñez y juventud, salud, trabajo y vivienda, con el censo de 2018.",
        "que_es_en": "Percentage of people in households with at least a third of the deprivations DANE measures in education, childhood and youth, health, work and housing, from the 2018 census.",
        "unidad_es": "% de las personas",
        "unidad_en": "% of people",
        "fuente": "DANE, medida de pobreza multidimensional municipal de fuente censal 2018",
        "url_pagina": f"{TEMAS}/pobreza-y-condiciones-de-vida/pobreza-y-desigualdad/medida-de-pobreza-multidimensional-de-fuente-censal",
        "url_archivo": LIBRO_POBREZA,
        "url_otros": [f"{CENSO}/VIVIENDAS_Cuadros_CNPV_2018.XLSX"],
        "edicion": "31 de enero de 2020",
        "advertencias": [
            "El DANE publica solo el porcentaje, con un decimal. El número de personas se reconstruyó con la población en hogares particulares del mismo censo (cuadro 10V).",
            "El DANE advierte que esta medida no se puede comparar con el índice oficial anual, que sale de una encuesta y es el que vale para departamentos y para el país. Por eso no hay cifra oficial contra la cual comparar las sumas.",
            CENSO_2018,
        ],
    },
    {
        "id": "internet",
        **COMUNES_CENSO,
        "nombre_es": "Viviendas con internet",
        "nombre_en": "Homes with internet",
        "que_es_es": "Viviendas ocupadas con servicio de internet, fijo o móvil, por cada 100, en el censo de 2018.",
        "que_es_en": "Occupied homes with internet service, fixed or mobile, per 100, in the 2018 census.",
        "unidad_es": "% de las viviendas",
        "unidad_en": "% of homes",
        "fuente": "DANE, Censo Nacional de Población y Vivienda 2018, cuadro 8V",
        "url_archivo": f"{CENSO}/VIVIENDAS_Cuadros_CNPV_2018.XLSX",
        "advertencias": [
            CENSO_2018 + " El indicador de internet fijo es más reciente, pero cuenta conexiones y no viviendas.",
            "Las viviendas que no informaron (0,9 % en el país) están en el denominador, como en la cifra oficial. En 10 municipios pasan del 10 %, así que ahí la cobertura real puede ser mayor.",
        ],
    },
    {
        "id": "internet_fijo",
        "tipo": "razon",
        "factor": 100,
        "nombre_es": "Internet fijo",
        "nombre_en": "Fixed internet",
        "que_es_es": "Conexiones fijas a internet al cierre de cada año por cada 100 habitantes.",
        "que_es_en": "Fixed internet connections at the end of each year per 100 people.",
        "unidad_es": "conexiones por cada 100 habitantes",
        "unidad_en": "connections per 100 people",
        "fuente": "Comisión de Regulación de Comunicaciones (CRC), Postdata, accesos de internet fijo por municipio, y población del DANE",
        "url_pagina": "https://www.postdata.gov.co/dataset/suscriptores-e-ingresos-de-internet-fijo",
        "url_archivo": ACCESOS,
        "url_otros": HABITANTES[2:],
        "edicion": "Archivo con fecha del 1 de diciembre de 2026 en el servidor",
        "licencia": {
            "nombre": "Términos y condiciones de uso de Postdata: uso, copia, redistribución y adaptación libres, citando la fuente",
            "url": "https://www.postdata.gov.co/terminos-y-condiciones-de-uso-de-postdata",
            "cita": "Datos recuperados de Postdata",
            "nota": "Con la cita hay que decir la fecha de la última actualización del conjunto. El permiso está en los términos generales de Postdata: la página del conjunto, aparte, dice Licencia no especificada. La población con la que se divide es del DANE y tiene sus propias condiciones.",
        },
        "advertencias": [
            "Cuenta conexiones de hogares, empresas y entidades, no personas conectadas. El internet del celular no está.",
            "Lo reportan los proveedores y en los municipios pequeños sube y baja mucho. En 358 de los 10.041 valores los accesos se triplican o caen a la tercera parte y luego vuelven a su nivel, y están marcados como sospechosos. El caso más claro es Abejorral en 2020, con 118 conexiones por cada 100 habitantes.",
            "A finales de 2019 los accesos bajan más de 30 % en 433 municipios, sobre todo porque un proveedor pasa de 58.849 a 12.850 conexiones en los de menos de 20.000 habitantes. La mediana baja de 2,15 a 1,25 y en 2020 vuelve a 2,08.",
            "El MinTIC publica una penetración un poco distinta porque divide por una proyección de población anterior.",
            "Si ningún proveedor reportó, no hay fila. Solo pasa en áreas no municipalizadas.",
        ],
    },
    {
        "id": "agua",
        **COMUNES_CENSO,
        "nombre_es": "Viviendas con acueducto",
        "nombre_en": "Homes with piped water",
        "que_es_es": "Viviendas ocupadas con servicio de acueducto por cada 100, en el censo de 2018.",
        "que_es_en": "Occupied homes with piped water service per 100, in the 2018 census.",
        "unidad_es": "% de las viviendas",
        "unidad_en": "% of homes",
        "fuente": "DANE, Censo Nacional de Población y Vivienda 2018, cuadro 8V",
        "url_archivo": f"{CENSO}/VIVIENDAS_Cuadros_CNPV_2018.XLSX",
        "advertencias": [
            "Dice si la vivienda tiene el servicio. No dice si el agua es potable ni si llega todos los días.",
            CENSO_2018,
        ],
    },
    {
        "id": "analfabetismo",
        **COMUNES_CENSO,
        "nombre_es": "Analfabetismo",
        "nombre_en": "Illiteracy",
        "que_es_es": "Personas de 15 años o más que no saben leer y escribir por cada 100 de esa edad, en el censo de 2018.",
        "que_es_en": "People aged 15 or over who cannot read and write per 100 people of that age, in the 2018 census.",
        "unidad_es": "% de las personas de 15 años o más",
        "unidad_en": "% of people aged 15 or over",
        "fuente": "DANE, Censo Nacional de Población y Vivienda 2018, cuadro 16P",
        "url_archivo": f"{CENSO}/PERSONAS_DEMOGRAFICO_Cuadros_CNPV_2018.xlsx",
        "advertencias": [
            "Solo cuenta a quienes viven en hogares particulares. No están las cárceles, los cuarteles, los internados ni los hospitales. El total del país casi no cambia al incluirlos, pero en Sibaté pasaría de 2,2 % a 6,2 %.",
            "Quienes no informaron (1,1 % en el país) están en el denominador. En 18 municipios pasan del 5 %, así que ahí el analfabetismo real puede ser mayor.",
            CENSO_2018,
            "El DANE no publica los años promedio de escolaridad por municipio en estos cuadros. Por eso se usa el analfabetismo.",
        ],
    },
    {
        "id": "cobertura_media",
        "tipo": "razon",
        "factor": 100,
        "nombre_es": "Cobertura en educación media",
        "nombre_en": "Upper-secondary enrolment",
        "que_es_es": "Estudiantes de 15 y 16 años matriculados en educación media por cada 100 jóvenes de esa edad en el municipio (cobertura neta).",
        "que_es_en": "Students aged 15 and 16 enrolled in upper-secondary school per 100 people of that age in the municipality (net enrolment rate).",
        "unidad_es": "% de los jóvenes de 15 y 16 años",
        "unidad_en": "% of people aged 15 and 16",
        "fuente": "Ministerio de Educación Nacional, matrícula en preescolar, básica y media (datos.gov.co), y población del DANE",
        "url_pagina": "https://www.datos.gov.co/d/ngw5-c5nw",
        "url_archivo": MATRICULA,
        "url_otros": HABITANTES[2:],
        "edicion": "27 de agosto de 2026",
        "licencia": LICENCIA_ABIERTA,
        "advertencias": [
            "Los datos abiertos del ministerio no traen 2018, así que ese año no está.",
            "No dice cuántos jóvenes estudian: a los 15 y 16 años muchos todavía van en secundaria y no cuentan aquí.",
            "Puede pasar de 100 %, porque los estudiantes se cuentan donde está el colegio y la población donde vive la gente.",
            "Hay 61 ceros, todos en Amazonas, Guainía y Vaupés: esos años no se reportó ningún estudiante de 15 o 16 años en media.",
        ],
    },
]
