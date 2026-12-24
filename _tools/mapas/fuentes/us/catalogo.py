"""catalogo.json: qué mide cada indicador, de dónde sale, con qué licencia y qué hay que saber para leerlo.

que_es es la frase que va en la página y nota, el cuidado con que se lee; las advertencias dan el detalle.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import CENSUS, RAIZ

PROGRAMAS = "https://www.census.gov/programs-surveys"
ARCHIVOS = f"{CENSUS}/programs-surveys"
COMPENDIO = f"{CENSUS}/library/publications/2011/compendia/usa-counties/zip"
BEA = "https://apps.bea.gov/regional/zip"


# ---------- licencias y dólares ----------

def del_censo(producto):
    return {"nombre": "Dominio público en Estados Unidos: obra de empleados del gobierno federal",
            "url": f"{CENSUS}/foia/ds_policies/ds027.pdf",
            "cita": f"Fuente: U.S. Census Bureau, {producto}",
            "condiciones": "La oficina pide que la citen, y solo como fuente de los datos originales: los cálculos propios corren por "
                           "cuenta de quien los hace. Advierte que en otros países podría tener derechos de autor."}


def del_bea(producto):
    return {"nombre": "Dominio público en Estados Unidos, salvo que la página diga otra cosa",
            "url": "https://www.bea.gov/help/faq/145",
            "cita": f"Fuente: U.S. Bureau of Economic Analysis, {producto}",
            "condiciones": "No hace falta permiso y agradece la cita. No se puede usar su logo ni dar a entender que avala el trabajo."}


def corrientes(detalle):
    return {"moneda": "USD", "base": "corrientes", "detalle": detalle}


# ---------- lo que comparten los indicadores de una misma fuente ----------

DE_POBLACION = {
    "fuente": "U.S. Census Bureau, Population Estimates Program, estimaciones al 1 de julio de 1970 a 2025",
    "url_pagina": f"{PROGRAMAS}/popest.html",
    "url_archivo": f"{ARCHIVOS}/popest/datasets/2020-2025/counties/asrh/cc-est2025-agesex-all.csv",
    "url_otros": [f"{ARCHIVOS}/popest/{ruta}" for ruta in (
        "datasets/2020-2025/counties/asrh/cc-est2025-alldata.csv",
        "datasets/2010-2020/intercensal/county/asrh/cc-est2020int-agesex-all.csv",
        "datasets/2010-2020/intercensal/county/asrh/cc-est2020int-alldata.csv",
        "datasets/2010-2020/intercensal/cities/sub-est2020int.csv",
        "datasets/2000-2010/intercensal/county/co-est00int-agesex-5yr.csv",
        "datasets/2000-2010/intercensal/county/co-est00int-sexracehisp.csv",
        "datasets/2000-2010/intercensal/cities/sub-est00int.csv",
        "tables/1990-2000/intercensal/st-co/stch-icen1990.txt", "tables/1980-1990/counties/asrh/pe-02-1980.csv",
        "tables/1900-1980/counties/asrh/co-asr-7079.csv")],
    "nota_archivo": "De 1980 a 1999 hay un archivo por año: se cambia el año en el nombre.",
    "edicion": "2020-2025: serie 2025 (Vintage 2025), con los totales del 26 de marzo de 2026 y las edades del 25 de junio. "
               "1970-2019: series intercensales, ya cerradas",
    "licencia": del_censo("Population Estimates Program, Vintage 2025 e Intercensal Estimates"),
}
AVISOS_POBLACION = [
    "Son estimaciones y no un censo. Las de 1970 a 2019 ya se corrigieron con el censo siguiente; las de 2020 a 2025 se revisan "
    "todos los años.",
    "Un condado nuevo empieza el año en que la fuente lo separa: Broomfield (Colorado), en 2000. Si se llevó más de la décima "
    "parte de la gente de otro, ese otro tampoco tiene dato antes.",
    "En Alaska, de 1970 a 1979 solo tienen dato las ocho áreas que no han cambiado de límites.",
]
EDADES_DE_CONNECTICUT = "En Connecticut hay dato desde 2020: las edades y el origen no se publican por pueblo y no se pudieron rehacer."
EDADES_MAL_REPARTIDAS = ("El archivo reparte mal las edades de Kalawao (Hawái) de 1990 a 1999 y de Falls Church (Virginia) de 1971 a 1975. "
                         "Los mayores de 60 de esos años están apartados.")

ENCUESTA = "U.S. Census Bureau, American Community Survey (ACS), estimaciones de cinco años"
EDICION_ACS = "2020-2024: 29 de enero de 2026. La de 2021-2025 sale el 21 de enero de 2027"


def de_la_encuesta(cuadro, anios="2005-2009, 2010-2014, 2015-2019 y 2020-2024", otra="", archivos=()):
    """El cuadro de donde sale la cifra; `otra` es la fuente de los años anteriores a la encuesta."""
    viejos = [f"{ARCHIVOS}/acs/summary_file/{a}/data/5_year_seq_by_state/" for a in (2014, 2009) if str(a) in anios]
    return {
        "fuente": f"{otra}{ENCUESTA}: {anios}",
        "url_pagina": f"{PROGRAMAS}/acs",
        "url_archivo": f"{ARCHIVOS}/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-{cuadro}.dat",
        "url_otros": [f"{ARCHIVOS}/acs/summary_file/2019/prototype/5YRData/acsdt5y2019-{cuadro}.dat", *viejos, *archivos],
        "edicion": EDICION_ACS,
        "licencia": del_censo(f"American Community Survey 5-Year Estimates, cuadro {cuadro.upper()}"),
    }


def avisos_acs(margen, apartadas):
    return [
        "La encuesta junta las respuestas de cinco años: el dato de 2024 es el promedio de 2020 a 2024. Se usan periodos que no se pisan.",
        f"Tiene margen de error. En 2024, en el condado del medio, es de {margen} con 90 % de confianza; el de cada cifra está en "
        f"partes/acs_margenes.csv. Se apartaron {apartadas} donde el margen es más ancho que la distancia entre un condado bajo y uno "
        "alto del país.",
        "En Connecticut, los años anteriores a 2024 se rehicieron sumando los 169 pueblos.",
    ]


DEL_CUESTIONARIO = ("{} salen del cuestionario largo del censo, que contestaba uno de cada seis hogares y que la encuesta reemplazó. "
                    "La oficina da por comparables las dos preguntas. En esos años Connecticut no tiene dato.")

DE_BEA = {"tipo": "razon", "factor": 1, "edicion": "2 de diciembre de 2026, la primera con 2025"}
AVISOS_BEA = [
    "El BEA publica juntos a 53 condados y ciudades, casi todos de Virginia. Cada uno lleva la cifra del conjunto, repartida por "
    "población; la columna bea de municipios.csv dice con quién va.",
    "En Connecticut solo hay 2024 y 2025, los años que el BEA publica por región de planificación.",
]
DE_UN_MODELO = "Es la estimación de un modelo que junta la encuesta ACS con registros administrativos, y no un conteo."

DE_GOBIERNOS = {
    "tipo": "razon",
    "fuente": "U.S. Census Bureau, Census of Governments: Finance, cada cinco años",
    "url_pagina": f"{PROGRAMAS}/gov-finances.html",
    "url_archivo": f"{ARCHIVOS}/gov-finances/tables/2022/2022_Individual_Unit_File.zip",
    "url_otros": [f"{ARCHIVOS}/gov-finances/tables/2017/2017_Individual_Unit_File.zip",
                  f"{ARCHIVOS}/gov-finances/tables/2012/summary-tables/2012_Individual_Unit_file.zip",
                  f"{ARCHIVOS}/gov-finances/datasets/historical/county_area_finances_2007.zip", f"{COMPENDIO}/LOG.zip"],
    "nota_archivo": "LOG.zip es de USA Counties y trae los censos de 1972 a 2002.",
    "edicion": "2022: archivo revisado en julio de 2026. 2017: octubre de 2024. 2012: marzo de 2020. Los anteriores ya no cambian",
    "licencia": del_censo("Census of Governments: Finance") | {
        "condiciones": "Se cita a la oficina solo como fuente de los datos originales. Pide avisar que no revisó lo de cada gobierno como "
                       "una serie, que puede traer errores altos y que no hizo ni avala las cuentas que otros saquen de ahí."},
}
AVISOS_GOBIERNOS = [
    "Suma a todos los gobiernos locales: el condado, sus ciudades, los distritos escolares y los especiales. No cuenta al gobierno del "
    "estado. En 2012, 2017 y 2022 la suma se hizo aquí, con la misma regla que usaba la oficina.",
    "La oficina avisa que no revisó lo de cada gobierno como una serie en el tiempo y que puede traer errores altos. También estima lo "
    "de los gobiernos que no contestan: es más de la mitad del dinero en 236 condados en 2017 y en 131 en 2022.",
    "Un gobierno que abarca varios condados cuenta entero donde tiene la sede: el metro de Washington, en el Distrito de Columbia.",
    "La ciudad de Nueva York es un solo gobierno para sus cinco condados: su dinero va repartido por población.",
    "Connecticut tiene dato en 2017 y 2022. Kalawao (Hawái) no tiene gobierno propio.",
]
ANIO_FISCAL = "Dólares corrientes del año fiscal que cada gobierno cerró entre julio del año anterior y junio del año del censo."

# ---------- las fichas ----------

FICHAS = [
    {
        "id": "poblacion", "tipo": "conteo", "factor": 1, **DE_POBLACION,
        "nombre_es": "Población", "nombre_en": "Population",
        "que_es_es": "Personas que viven en cada condado a mitad de año.",
        "que_es_en": "People living in each county at mid-year.",
        "nota_es": "Son estimaciones. Hasta 2019 ya están corregidas con el censo siguiente; desde 2020 se revisan todos los años. "
                   "En Connecticut empiezan en 2000.",
        "nota_en": "These are estimates. Up to 2019 they have been corrected with the following census; from 2020 on they are revised "
                   "every year. In Connecticut they begin in 2000.",
        "unidad_es": "habitantes", "unidad_en": "people",
        "advertencias": [
            *AVISOS_POBLACION,
            "En Connecticut hay dato desde 2000: es la suma de los 169 pueblos según la región a la que hoy pertenecen.",
            "Los saltos de más de una cuarta parte en un año son ciertos: el huracán Katrina, una cárcel que abre o cierra, o un lugar "
            "de cien habitantes.",
        ],
    },
    {
        "id": "menores15", "tipo": "razon", "factor": 100, **DE_POBLACION,
        "nombre_es": "Menores de 15 años", "nombre_en": "Children under 15",
        "que_es_es": "De cada 100 habitantes, cuántos tienen menos de 15 años.",
        "que_es_en": "Out of every 100 residents, how many are under 15.",
        "nota_es": "En Connecticut hay dato desde 2020.", "nota_en": "Connecticut has data from 2020 on.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": [*AVISOS_POBLACION, EDADES_DE_CONNECTICUT],
    },
    {
        "id": "mayores60", "tipo": "razon", "factor": 100, **DE_POBLACION,
        "nombre_es": "Personas de 60 años o más", "nombre_en": "People aged 60 or over",
        "que_es_es": "De cada 100 habitantes, cuántos tienen 60 años o más.",
        "que_es_en": "Out of every 100 residents, how many are 60 or over.",
        "nota_es": "En Connecticut hay dato desde 2020.", "nota_en": "Connecticut has data from 2020 on.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": [*AVISOS_POBLACION, EDADES_DE_CONNECTICUT, EDADES_MAL_REPARTIDAS],
    },
    {
        "id": "hispanos", "tipo": "razon", "factor": 100, **DE_POBLACION,
        "nombre_es": "Población hispana", "nombre_en": "Hispanic population",
        "que_es_es": "De cada 100 habitantes, cuántos se identifican como hispanos o latinos, sean de la raza que sean.",
        "que_es_en": "Out of every 100 residents, how many identify as Hispanic or Latino, whatever their race.",
        "nota_es": "Cuenta a quien nació en Estados Unidos y a quien llegó de otro país. En Connecticut hay dato desde 2020.",
        "nota_en": "It counts both people born in the United States and those who came from another country. Connecticut has data from "
                   "2020 on.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": [*AVISOS_POBLACION[:2], "Por condado se estima desde 1990.", EDADES_DE_CONNECTICUT],
    },
    {
        "id": "extranjeros", "tipo": "razon", "factor": 100,
        **de_la_encuesta("b05002", otra="U.S. Census Bureau, censos de 1980, 1990 y 2000, reunidos en USA Counties, y ",
                         archivos=[f"{COMPENDIO}/POP.zip"]),
        "nombre_es": "Nacidos en otro país", "nombre_en": "Born in another country",
        "que_es_es": "De cada 100 habitantes, cuántos nacieron en otro país y no eran estadounidenses al nacer.",
        "que_es_en": "Out of every 100 residents, how many were born in another country and were not U.S. citizens at birth.",
        "nota_es": "Hasta 2000 sale del censo. Después es una encuesta que promedia cinco años: 2024 es de 2020 a 2024.",
        "nota_en": "Up to 2000 it comes from the census. After that it is a survey that averages five years: 2024 covers 2020 to 2024.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": [
            "No cuenta a quien nació en Puerto Rico ni a los hijos de estadounidenses nacidos en el extranjero: eran ciudadanos al nacer.",
            DEL_CUESTIONARIO.format("1980, 1990 y 2000"),
            *avisos_acs("0.6 puntos", 31),
        ],
    },
    {
        "id": "ingreso", **DE_BEA,
        "nombre_es": "Ingreso por persona", "nombre_en": "Income per person",
        "que_es_es": "Lo que reciben en un año los habitantes por su trabajo, sus negocios, sus inversiones y las ayudas del gobierno, "
                     "repartido entre todos.",
        "que_es_en": "What residents receive in a year from work, businesses, investments and government benefits, split among all of "
                     "them.",
        "nota_es": "Es un promedio antes de impuestos, y unos pocos muy ricos lo suben. Incluye lo que no llega en efectivo, como Medicare "
                   "o el seguro médico que paga la empresa. En Connecticut hay dato desde 2024.",
        "nota_en": "It is an average before taxes, and a few very rich people pull it up. It includes what does not arrive as cash, such "
                   "as Medicare or health insurance paid by employers. Connecticut has data from 2024 on.",
        "unidad_es": "dólares corrientes por persona al año", "unidad_en": "current dollars per person per year",
        "precios": corrientes("Dólares de cada año. La división de num entre den da, redondeada, el ingreso por persona que publica el BEA."),
        "fuente": "U.S. Bureau of Economic Analysis, Personal Income by County, cuadro CAINC1, 1970-2025",
        "url_pagina": "https://www.bea.gov/data/income-saving/personal-income-by-county",
        "url_archivo": f"{BEA}/CAINC1.zip",
        "licencia": del_bea("Personal Income by County, cuadro CAINC1"),
        "advertencias": [
            "Es el ingreso personal de las cuentas nacionales, antes de impuestos. Un promedio alto no dice que todos ganen eso: el de "
            "Teton (Wyoming) es de 573,580 dólares por persona en 2025.",
            *AVISOS_BEA,
            "La edición de diciembre de 2026 corrigió el ingreso desde 2009.",
        ],
    },
    {
        "id": "pobreza", "tipo": "razon", "factor": 100,
        "nombre_es": "Personas en pobreza", "nombre_en": "People in poverty",
        "que_es_es": "De cada 100 personas, cuántas viven con un ingreso por debajo de la línea oficial de pobreza, que depende del tamaño "
                     "de la familia.",
        "que_es_en": "Out of every 100 people, how many live on an income below the official poverty line, which depends on family size.",
        "nota_es": "Es la estimación de un modelo, menos precisa donde vive poca gente. La línea es la misma en todo el país, aunque la "
                   "vida cueste distinto. Cada país mide la pobreza de otra forma, y esta no se compara con la de los demás.",
        "nota_en": "It is a model estimate, less precise where few people live. The line is the same across the country, even though the "
                   "cost of living varies. Each country measures poverty differently, so this does not compare with the others.",
        "unidad_es": "% de las personas", "unidad_en": "% of people",
        "fuente": "U.S. Census Bureau, Small Area Income and Poverty Estimates (SAIPE), 2006-2025",
        "url_pagina": f"{PROGRAMAS}/saipe.html",
        "url_archivo": f"{ARCHIVOS}/saipe/datasets/2025/2025-state-and-county/est25all.txt",
        "nota_archivo": "Hay un archivo por año: se cambian 2025 y 25 por el año.",
        "edicion": "Archivo de 2025 del 10 de diciembre de 2026",
        "licencia": del_censo("Small Area Income and Poverty Estimates (SAIPE)"),
        "advertencias": [
            DE_UN_MODELO,
            "Empieza en 2006 porque la oficina no da por comparables las tasas anteriores.",
            "El archivo no trae la población de referencia. Aquí sale de dividir las personas en pobreza entre la tasa, que tiene un solo "
            "decimal; solo se usa para sumar condados.",
            "Connecticut tiene dato desde 2022. Kalawao (Hawái), con 82 habitantes, no tiene.",
        ],
    },
    {
        "id": "valor_agregado", **DE_BEA,
        "nombre_es": "Lo que produce su economía", "nombre_en": "What its economy produces",
        "que_es_es": "Valor de todo lo que se produce en el condado en un año, menos los insumos, por habitante.",
        "que_es_en": "Value of everything produced in the county in a year, minus inputs, per resident.",
        "nota_es": "Cuenta donde se produce y no donde vive la gente. Un campo petrolero, una mina o una zona de oficinas disparan la cifra "
                   "aunque ese dinero no les llegue a sus habitantes. En Connecticut hay dato desde 2024.",
        "nota_en": "It counts where things are produced, not where people live. An oil field, a mine or an office district pushes up the "
                   "figure even if its residents never see that money. Connecticut has data from 2024 on.",
        "unidad_es": "dólares corrientes por habitante", "unidad_en": "current dollars per person",
        "precios": corrientes("Producto interno bruto en dólares corrientes, renglón 3 de CAGDP1. El renglón 1 es el que va a precios "
                              "constantes y no se usa."),
        "fuente": "U.S. Bureau of Economic Analysis, GDP by County, cuadro CAGDP1, 2001-2025",
        "url_pagina": "https://www.bea.gov/data/gdp/gdp-by-county",
        "url_archivo": f"{BEA}/CAGDP1.zip",
        "licencia": del_bea("GDP by County, cuadro CAGDP1"),
        "advertencias": [
            "Es el producto interno bruto del condado, con el gobierno y el campo incluidos. Loving (Texas), con 52 habitantes y muchos "
            "pozos de petróleo, pasa de 211 millones de dólares por persona en 2025.",
            *AVISOS_BEA,
            "La edición de diciembre de 2026 corrigió el producto desde 2013.",
        ],
    },
    {
        "id": "paro", "tipo": "razon", "factor": 100, **de_la_encuesta("b23025", "2010-2014, 2015-2019 y 2020-2024"),
        "nombre_es": "Desempleo", "nombre_en": "Unemployment",
        "que_es_es": "De cada 100 personas que trabajan o buscan trabajo, cuántas no tienen empleo.",
        "que_es_en": "Out of every 100 people working or looking for work, how many have no job.",
        "nota_es": "Es el promedio de cinco años de una encuesta, y no la tasa oficial de cada mes: 2024 va de 2020 a 2024, con la pandemia "
                   "adentro.",
        "nota_en": "It is a five-year survey average, not the official monthly rate: 2024 runs from 2020 to 2024, pandemic included.",
        "unidad_es": "% de las personas que trabajan o buscan trabajo", "unidad_en": "% of people working or looking for work",
        "advertencias": [
            "La tasa oficial por condado es la de la Oficina de Estadísticas Laborales (BLS). No se usó porque su servidor rechaza las "
            "descargas automáticas.",
            "Cuenta a los civiles de 16 años o más.",
            *avisos_acs("1.25 puntos", 97),
        ],
    },
    {
        "id": "internet", "tipo": "razon", "factor": 100, **de_la_encuesta("b28002", "2015-2019 y 2020-2024"),
        "nombre_es": "Hogares con internet", "nombre_en": "Households with internet",
        "que_es_es": "De cada 100 hogares, cuántos pagan internet de banda ancha, aunque sea solo el plan de datos del celular.",
        "que_es_en": "Out of every 100 households, how many pay for broadband internet, even if it is only a cellphone data plan.",
        "nota_es": "Es el promedio de cinco años de una encuesta con margen de error.",
        "nota_en": "It is a five-year average from a survey with a margin of error.",
        "unidad_es": "% de los hogares", "unidad_en": "% of households",
        "advertencias": [
            "Banda ancha es aquí el internet por cable, fibra, línea telefónica digital, satélite o datos de celular; no dice a qué "
            "velocidad llega.",
            *avisos_acs("2.2 puntos", 8),
        ],
    },
    {
        "id": "superior", "tipo": "razon", "factor": 100,
        **de_la_encuesta("b15003", otra="U.S. Census Bureau, censos de 1990 y 2000, reunidos en USA Counties, y ",
                         archivos=[f"{COMPENDIO}/EDU.zip"]),
        "nombre_es": "Adultos con carrera universitaria", "nombre_en": "Adults with a college degree",
        "que_es_es": "De cada 100 personas de 25 años o más, cuántas terminaron una carrera de cuatro años o un posgrado.",
        "que_es_en": "Out of every 100 people aged 25 or over, how many have a bachelor's degree or higher.",
        "nota_es": "Hasta 2000 sale del censo. Después es una encuesta que promedia cinco años: 2024 es de 2020 a 2024.",
        "nota_en": "Up to 2000 it comes from the census. After that it is a survey that averages five years: 2024 covers 2020 to 2024.",
        "unidad_es": "% de las personas de 25 años o más", "unidad_en": "% of people aged 25 or over",
        "advertencias": [
            "No cuenta las carreras técnicas de dos años.",
            DEL_CUESTIONARIO.format("1990 y 2000"),
            "En 1980 se preguntaban los años de universidad y no el título, y por eso no va.",
            *avisos_acs("2.2 puntos", 29),
        ],
    },
    {
        "id": "sin_seguro", "tipo": "razon", "factor": 100,
        "nombre_es": "Personas sin seguro médico", "nombre_en": "People without health insurance",
        "que_es_es": "De cada 100 personas menores de 65 años, cuántas no tienen seguro médico.",
        "que_es_en": "Out of every 100 people under 65, how many have no health insurance.",
        "nota_es": "Es la estimación de un modelo, menos precisa donde vive poca gente. No cuenta a los mayores de 65 años, que casi todos "
                   "tienen Medicare.",
        "nota_en": "It is a model estimate, less precise where few people live. It leaves out people aged 65 or over, almost all of whom "
                   "have Medicare.",
        "unidad_es": "% de los menores de 65 años", "unidad_en": "% of people under 65",
        "fuente": "U.S. Census Bureau, Small Area Health Insurance Estimates (SAHIE), 2008-2024",
        "url_pagina": f"{PROGRAMAS}/sahie.html",
        "url_archivo": f"{ARCHIVOS}/sahie/datasets/time-series/estimates-acs/sahie-2024-csv.zip",
        "nota_archivo": "Hay un archivo por año: se cambia 2024 por el año.",
        "edicion": "Archivo de 2024 del 6 de agosto de 2026",
        "licencia": del_censo("Small Area Health Insurance Estimates (SAHIE)"),
        "advertencias": [
            DE_UN_MODELO,
            "De 2013 la oficina publicó dos versiones: va la corregida.",
            "Connecticut tiene dato desde 2022. Kalawao (Hawái), con 82 habitantes, no tiene.",
        ],
    },
    {
        "id": "vivienda", "tipo": "razon", "factor": 1, **de_la_encuesta("b25077"),
        "nombre_es": "Valor de una casa", "nombre_en": "Home value",
        "que_es_es": "Valor de la casa del medio, entre las que habitan sus dueños: la mitad vale más y la otra mitad, menos.",
        "que_es_en": "Value of the middle home among those lived in by their owners: half are worth more and the other half, less.",
        "nota_es": "Es lo que cada dueño cree que le darían por ella, y no un avalúo. Sale de una encuesta que promedia cinco años.",
        "nota_en": "It is what owners think they could sell for, not an appraisal. It comes from a survey that averages five years.",
        "unidad_es": "dólares", "unidad_en": "dollars",
        "precios": corrientes("Dólares del último de los cinco años: la oficina lleva a ese año lo que se contestó en los anteriores. "
                              "Lo explica en https://www.census.gov/content/dam/Census/library/publications/2020/acs/"
                              "acs_general_handbook_2020_ch10.pdf"),
        "advertencias": [
            "En valores.csv la mediana va multiplicada por las viviendas habitadas por sus dueños. El promedio de varios condados no es la "
            "mediana del conjunto: la del estado y la del país son las que publica la oficina y están en oficiales.csv.",
            "En 2024 no tienen dato cinco condados con muy pocas casas: Kalawao (Hawái) y Crockett, Edwards, Kenedy y Loving (Texas).",
            "Connecticut solo tiene 2024, porque una mediana no se puede rehacer sumando pueblos.",
            *avisos_acs("6 % del valor", 2)[:2],
            "Nantucket (Massachusetts) está apartado en 2009: la encuesta solo decía que pasaba de un millón de dólares.",
        ],
    },
    {
        "id": "predial", "factor": 1, **DE_GOBIERNOS,
        "nombre_es": "Impuesto predial por habitante", "nombre_en": "Property tax per person",
        "que_es_es": "Impuesto a la propiedad que cobraron en el año todos los gobiernos locales del condado, dividido entre sus "
                     "habitantes.",
        "que_es_en": "Property tax collected during the year by all the local governments in the county, divided by its residents.",
        "nota_es": "Suma al condado, sus ciudades y sus distritos escolares. Donde hay petróleo, una central eléctrica o casas de descanso, "
                   "buena parte la paga gente de afuera. La Oficina del Censo no revisa lo de cada gobierno año por año, y puede traer "
                   "errores.",
        "nota_en": "It adds up the county, its cities and its school districts. Where there is oil, a power plant or vacation homes, much "
                   "of it is paid by outsiders. The Census Bureau does not review each government's figures over time, and they may "
                   "contain errors.",
        "unidad_es": "dólares corrientes por habitante al año", "unidad_en": "current dollars per person per year",
        "precios": corrientes(ANIO_FISCAL),
        "advertencias": [
            *AVISOS_GOBIERNOS,
            "Un cero puede ser cierto: en ocho divisiones de Alaska ningún gobierno local cobra este impuesto. Los 23 montos de más de 25 "
            "dólares por habitante que aparecen allí son de otro ingreso y están apartados.",
            "En Nevada el predial de las escuelas pasó al estado en 2021, y por eso cae en 2022.",
        ],
    },
    {
        "id": "dinero", "factor": 1, **DE_GOBIERNOS,
        "nombre_es": "Dinero de los gobiernos locales por habitante", "nombre_en": "Local government money per person",
        "que_es_es": "Todo lo que recibieron en el año los gobiernos locales del condado, sin préstamos ni lo que se pasan entre ellos, "
                     "dividido entre sus habitantes.",
        "que_es_en": "Everything the county's local governments took in during the year, without loans or what they pass on to one "
                     "another, divided by its residents.",
        "nota_es": "No cuenta lo que cobran por el agua, la luz o el transporte. Un hospital público sí suma lo que pagan sus pacientes, y "
                   "en un condado pequeño dispara la cifra. La Oficina del Censo no revisa lo de cada gobierno año por año, y puede "
                   "traer errores.",
        "nota_en": "It leaves out what they charge for water, power or transit. A public hospital does add what its patients pay, which in "
                   "a small county sends the figure soaring. The Census Bureau does not review each government's figures over time, and "
                   "they may contain errors.",
        "unidad_es": "dólares corrientes por habitante al año", "unidad_en": "current dollars per person per year",
        "precios": corrientes(ANIO_FISCAL),
        "advertencias": [
            "Es el ingreso general de las estadísticas de gobierno: deja fuera préstamos, servicios públicos, licorerías y fondos de "
            "pensiones.",
            *AVISOS_GOBIERNOS,
            "Los hospitales que cambian de manos y las entidades de salud que empiezan a contar como gobierno explican la mayoría de los "
            "saltos ciertos. En 153 datos, más de la mitad es lo que cobra un hospital: el más alto de 2022 es Beaver (Utah), con 63,407 "
            "dólares por habitante.",
            "En 1992 los condados pueden tener algo menos de lo que recibieron: la fuente le anota a casi todos los estados más dinero de "
            "otros gobiernos que a la suma de sus condados. Falta 6.3 % del total en Massachusetts y 3.2 % en Pensilvania e Illinois.",
        ],
    },
    {
        "id": "propios", "factor": 100, **DE_GOBIERNOS,
        "nombre_es": "Dinero propio de los gobiernos locales", "nombre_en": "Money local governments raise themselves",
        "que_es_es": "De cada 100 dólares que reciben los gobiernos locales del condado, cuántos cobran ellos mismos en impuestos, tarifas "
                     "y multas. El resto llega del estado y del gobierno federal.",
        "que_es_en": "Out of every 100 dollars the county's local governments take in, how many they collect themselves in taxes, fees and "
                     "fines. The rest comes from the state and federal governments.",
        "nota_es": "Las escuelas pesan mucho: en unos estados las paga sobre todo el estado y en otros, el predial. La Oficina del Censo no "
                   "revisa lo de cada gobierno año por año, y puede traer errores.",
        "nota_en": "Schools weigh heavily: some states pay for most of them and others leave it to property tax. The Census Bureau does not "
                   "review each government's figures over time, and they may contain errors.",
        "unidad_es": "% de lo que reciben en el año", "unidad_en": "% of the year's revenue",
        "precios": corrientes("Los dos montos son dólares corrientes del mismo año, así que la proporción no se ajusta por inflación."),
        "advertencias": [
            "Lo que reciben es la misma cifra del indicador dinero.",
            *AVISOS_GOBIERNOS,
            "Si el dinero o el predial de un condado están apartados por un registro equivocado, esta proporción también.",
            "En 1992 puede salir algo alta, porque a los condados les falta parte del dinero que llega de otros gobiernos: 4.2 puntos en "
            "Massachusetts y cerca de dos en Pensilvania e Illinois.",
        ],
    },
]
ORDEN = ("id tipo factor anios nombre_es nombre_en que_es_es que_es_en nota_es nota_en unidad_es unidad_en precios fuente url_pagina "
         "url_archivo url_otros nota_archivo edicion licencia advertencias").split()

anios = dict(duckdb.sql(f"""
    SELECT indicador, list_sort(list(DISTINCT CAST(anio AS INT)))
    FROM read_csv('{(RAIZ / 'valores.csv').as_posix()}', header = true, all_varchar = true) GROUP BY 1""").fetchall())
assert set(anios) == {f["id"] for f in FICHAS}, "hay indicadores sin ficha o fichas sin datos"
fichas = [{campo: (f | {"anios": anios[f["id"]]})[campo] for campo in ORDEN if campo in f or campo == "anios"} for f in FICHAS]
(RAIZ / "catalogo.json").write_text(json.dumps(fichas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
print(f"catalogo: {len(fichas)} indicadores")
