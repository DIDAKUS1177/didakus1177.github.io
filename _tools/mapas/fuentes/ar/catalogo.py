"""catalogo.json: qué mide cada indicador, de dónde sale, con qué licencia y qué hay que saber para leerlo."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import CUADROS, ESTIMACIONES, INDEC, RAIZ, REDATAM

TEMA = f"{INDEC}/Nivel4/Tema"
CENSOS = f"{TEMA}/2/41"  # la página de cada censo: 136 el de 1991, 134 el de 2001, 135 el de 2010 y 165 el de 2022
OEDE = "https://www.argentina.gob.ar/sites/default/files"


def base(nombre):
    return f"{REDATAM}/binarg/RpWebEngine.exe/Portal?BASE={nombre}&lang=ESP"


# ---------- licencias ----------

def licencia_indec(producto):
    return {"nombre": "Creative Commons Atribución-CompartirIgual 4.0 (CC BY-SA 4.0), según el pie de página del sitio del INDEC",
            "url": "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
            "cita": f"Fuente: INDEC, {producto}",
            "condiciones": "Hay que citar al INDEC, avisar qué se cambió y publicar con la misma licencia lo que se haga con sus "
                           "datos."}


LICENCIA_OEDE = {
    "nombre": "Creative Commons Atribución 4.0 Internacional (CC BY 4.0), según "
              "https://www.argentina.gob.ar/terminos-y-condiciones",
    "url": "https://creativecommons.org/licenses/by/4.0/deed.es",
    "cita": "Fuente: Observatorio de Empleo y Dinámica Empresarial, Secretaría de Trabajo, Empleo y Seguridad Social, sobre la "
            "base del Sistema Integrado Previsional Argentino y del Sistema de Simplificación Registral (ARCA)",
    "condiciones": "Hay que citar la fuente y avisar qué se cambió.",
}

# ---------- lo que comparten los indicadores de una misma fuente ----------

LIMITES = ("Lezama, Chascomús, Tolhuin y Río Grande no tienen dato antes de 2022: Lezama se separó de Chascomús en 2009 y "
           "Tolhuin de Río Grande en 2017, y las cifras viejas son de los dos juntos.")
COMUNAS = ("En 2001 faltan las comunas 1, 2, 4 y 7: el dato de la Ciudad de Buenos Aires viene por barrio y esas cuatro parten "
           "barrios.")
EN_1991 = ("En 1991 faltan también las 15 comunas y otros 22 departamentos que cambiaron de territorio antes de 2001. Las cifras "
           "de las provincias y del país sí los cuentan.")
EN_VIVIENDAS = "En 2022 cuenta a quienes viven en viviendas particulares, no en cárceles, cuarteles u hogares de ancianos."


def del_censo(*anios, de_1991="base_censo_1991_personas_b", de_2010="CPV2010B"):
    """Lo común a los indicadores que salen de los censos de esos años. De 1991 y de 2010 hay varios archivos y se dice cuál."""
    paginas = {1991: 136, 2001: 134, 2010: 135, 2022: 165}
    archivos = {1991: f"{CUADROS}/{de_1991}.zip", 2001: base("CPV2001ARG"), 2010: base(de_2010)}
    producto = f"Censo Nacional de Población, Hogares y Viviendas {', '.join(map(str, anios[:-1]))} y {anios[-1]}"
    por_provincia = " Los cuadros de 1991 vienen en un zip por provincia: se cambia santafe por su nombre (cordoba, salta...)."
    return {
        "tipo": "razon", "factor": 100,
        "fuente": f"INDEC, {producto}",
        "url_pagina": f"{CENSOS}/165",
        "url_archivo": base("CPV2022"),
        "url_otros": [f"{CENSOS}/{paginas[a]}" for a in anios if a != 2022] + [archivos[a] for a in anios if a in archivos],
        "nota_archivo": "Es la consulta en línea del INDEC, que no pide clave. El programa que se le mandó está en "
                        "crudo/redatam, junto a la respuesta." + (por_provincia if "santafe" in de_1991 else ""),
        "edicion": "Censo 2022: resultados definitivos. Consultado el 23 de diciembre de 2026",
        "licencia": licencia_indec(producto),
    }


# Las edades de 2022 no están en la consulta en línea, sino en los cuadros
EDADES = {
    **del_censo(1991, 2001, 2010, 2022),
    "url_archivo": f"{CUADROS}/c2022_bsas_est_c5_2.xlsx",
    "nota_archivo": "Las edades de 2022 vienen en un libro por provincia, numerados del 1 (caba) al 24 (tucuman). Las de 2001 y "
                    "2010 salen de la consulta en línea del INDEC, que no pide clave, y las de 1991, de los microdatos.",
}
DEL_OEDE = {
    "tipo": "razon",
    "fuente": "Observatorio de Empleo y Dinámica Empresarial (OEDE), Secretaría de Trabajo, Empleo y Seguridad Social, "
              "empleo registrado y remuneraciones del sector privado por departamento, 2019-2025",
    "url_pagina": "https://www.argentina.gob.ar/trabajo/estadisticas/oede-estadisticas-provinciales",
    "url_archivo": f"{OEDE}/departamento_serie_empleo_remuneraciones_4.xlsx",
    "edicion": "Octubre de 2026, con datos hasta marzo de 2026. Aquí van los años completos",
    "licencia": LICENCIA_OEDE,
}
AVISOS_OEDE = [
    "Cada puesto se cuenta en el departamento donde se trabaja y no donde vive la persona.",
    "Es una estadística que la propia fuente llama experimental: ubica cada puesto con los domicilios que declaran las empresas "
    "y, cuando faltan, con supuestos.",
    "No tienen dato las 15 comunas, porque la fuente da la Ciudad de Buenos Aires en un solo bloque, ni 17 departamentos que no "
    "publica: solo van los que tienen 20 empleados registrados o más. Las cifras de las provincias y del país son las del OEDE y "
    "sí los cuentan.",
    "Solo entra el empleo asalariado registrado del sector privado, que incluye a las empresas con parte estatal. Quedan fuera "
    "el empleo público, el trabajo por cuenta propia y el que no está registrado.",
]

# ---------- las fichas ----------

FICHAS = [
    {
        "id": "poblacion", "tipo": "conteo", "factor": 1,
        "nombre_es": "Población", "nombre_en": "Population",
        "que_es_es": "Personas que viven en el departamento: las que contaron los censos de 1991, 2001, 2010 y 2022 y, desde "
                     "2023, las que estima el INDEC a mitad de cada año.",
        "que_es_en": "People living in the department: those counted by the 1991, 2001, 2010 and 2022 censuses and, from 2023 "
                     "on, INDEC's mid-year estimates.",
        "unidad_es": "habitantes", "unidad_en": "people",
        "fuente": "INDEC, censos de 1991, 2001, 2010 y 2022 y Estimaciones de población por sexo, departamento y año calendario "
                  "2022-2035",
        "url_pagina": f"{TEMA}/2/24/119",
        "url_archivo": ESTIMACIONES,
        "url_otros": [f"{CENSOS}/{n}" for n in (134, 135, 165)],
        "nota_archivo": "La población de 1991 es la que el INDEC volvió a contar con los límites de 2001 y está en los cuadros "
                        "de ese censo.",
        "edicion": "Estimaciones: Análisis Demográfico N° 42, febrero de 2026. Censo 2022: resultados definitivos",
        "licencia": licencia_indec("Censos de 1991, 2001, 2010 y 2022 y Estimaciones de población por sexo, departamento y año "
                                   "calendario 2022-2035. Serie Análisis Demográfico N° 42"),
        "advertencias": [
            "Entre 2022 y 2023 hay un escalón. El censo es lo que se contó; las estimaciones se ajustan para sumar la población "
            "que el INDEC calcula para cada provincia, con la gente que faltó contar. En el departamento mediano son 0.7 % más, "
            "pero en la Comuna 7 son 15.3 % más y en la Comuna 6, 9 % menos.",
            "Las estimaciones suponen que cada departamento sigue el rumbo que llevaba entre 2010 y 2022.",
            LIMITES, COMUNAS,
            "En 1991 faltan también las 15 comunas.",
            "En los totales de Tierra del Fuego y del país está la gente de la Antártida, 81 personas en 2022, que no va en el "
            "mapa.",
        ],
    },
    {
        "id": "menores15", **EDADES,
        "nombre_es": "Población menor de 15 años", "nombre_en": "Population under 15",
        "que_es_es": "Personas de 0 a 14 años por cada 100 habitantes del departamento.",
        "que_es_en": "People aged 0 to 14 per 100 inhabitants of the department.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": [
            LIMITES, COMUNAS, EN_1991,
            "Las edades de 2022 dejan fuera a 5,705 personas que se censaron en la calle o en refugios.",
            "En Iglesia (San Juan), que tiene minas grandes, la proporción baja de golpe en 2010.",
        ],
    },
    {
        "id": "mayores60", **EDADES,
        "nombre_es": "Población de 60 años o más", "nombre_en": "Population aged 60 and over",
        "que_es_es": "Personas de 60 años o más por cada 100 habitantes del departamento.",
        "que_es_en": "People aged 60 or over per 100 inhabitants of the department.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": [
            LIMITES, COMUNAS, EN_1991,
            "Las edades de 2022 dejan fuera a 5,705 personas que se censaron en la calle o en refugios.",
        ],
    },
    {
        "id": "extranjeros", **del_censo(1991, 2001, 2010, 2022),
        "nombre_es": "Personas nacidas en otro país", "nombre_en": "People born in another country",
        "que_es_es": "Personas que nacieron en otro país por cada 100 habitantes del departamento.",
        "que_es_en": "People born in another country per 100 inhabitants of the department.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": [LIMITES, COMUNAS, EN_1991, EN_VIVIENDAS],
    },
    {
        "id": "pobreza", **del_censo(2001, 2010, 2022),
        "nombre_es": "Hogares con necesidades básicas insatisfechas", "nombre_en": "Households with unmet basic needs",
        "que_es_es": "De cada 100 hogares, cuántos tienen al menos una de cinco carencias: vivienda precaria o pieza de "
                     "inquilinato, hotel o pensión; no tener inodoro; más de tres personas por cuarto; un niño de 6 a 12 años "
                     "que no va a la escuela; o cuatro o más personas por cada una que trabaja, con un jefe que no terminó "
                     "tercer grado.",
        "que_es_en": "Out of every 100 households, how many have at least one of five deprivations: substandard housing or a "
                     "room in a tenement, hotel or boarding house; no toilet; more than three people per room; a child aged 6 to "
                     "12 not attending school; or four or more people per working member, with a head of household who did not "
                     "finish third grade.",
        "unidad_es": "% de los hogares", "unidad_en": "% of households",
        "advertencias": [
            "No mide el ingreso. La pobreza por ingresos que publica el INDEC sale de una encuesta en 31 aglomerados urbanos y "
            "no existe por departamento.",
            "Cada país mide la pobreza a su manera: esta cifra no se compara con las de Colombia, México, España o Estados "
            "Unidos.",
            "El INDEC da la serie por provincia desde 1980. Aquí empieza en 2001, el primer censo con la cifra por departamento "
            "en su consulta en línea.",
            LIMITES, COMUNAS,
        ],
    },
    {
        "id": "salario", "factor": 1, **DEL_OEDE,
        "nombre_es": "Sueldo promedio registrado", "nombre_en": "Average registered wage",
        "que_es_es": "Sueldo bruto promedio por mes de los puestos registrados del sector privado que hay en el departamento, "
                     "contando el aguinaldo.",
        "que_es_en": "Average gross monthly wage of the registered private-sector jobs located in the department, "
                     "including the thirteenth salary.",
        "unidad_es": "pesos corrientes por mes", "unidad_en": "current pesos per month",
        "precios": {"moneda": "ARS", "base": "corrientes",
                    "detalle": "Cada mes viene en pesos de ese mes. El del año es el promedio de los doce, y cada mes pesa por "
                               "los puestos que tuvo. precios.csv trae el promedio anual del IPC nacional del INDEC, que empieza "
                               "en diciembre de 2016: el índice anterior estuvo intervenido entre 2007 y 2015 y no se usa."},
        "advertencias": [
            *AVISOS_OEDE,
            "Unos pocos sueldos altos suben el promedio: en 2025 el del país es de 1,864,491 pesos y la mitad de los "
            "trabajadores gana menos de 1,402,154.",
            "Las minas y el petróleo lo disparan en departamentos con poca gente, como Iglesia (San Juan) y Pehuenches "
            "(Neuquén).",
        ],
    },
    {
        "id": "empleo", "factor": 100, **DEL_OEDE,
        "nombre_es": "Puestos registrados por cada 100 habitantes", "nombre_en": "Registered jobs per 100 residents",
        "que_es_es": "Puestos de trabajo registrados del sector privado que hay en el departamento por cada 100 habitantes, "
                     "en el promedio del año.",
        "que_es_en": "Registered private-sector jobs located in the department per 100 residents, as a yearly average.",
        "unidad_es": "puestos por cada 100 habitantes", "unidad_en": "jobs per 100 residents",
        "url_otros": [ESTIMACIONES],
        "advertencias": [
            *AVISOS_OEDE,
            "Cuenta puestos y no personas: quien tiene dos empleos aparece dos veces.",
            "Ha pasado de 60 en departamentos con minas o petróleo y muy pocos habitantes, como Susques (Jujuy), Antofagasta de la "
            "Sierra (Catamarca), Los Andes (Salta) y Añelo (Neuquén): el puesto se cuenta en el yacimiento aunque la persona viva en "
            "otra parte.",
            "Empieza en 2022 porque desde ese año hay estimaciones de población hechas con el último censo.",
        ],
    },
    {
        "id": "industria", "factor": 100, **DEL_OEDE,
        "nombre_es": "Empleo en la industria", "nombre_en": "Jobs in manufacturing",
        "que_es_es": "Puestos en la industria por cada 100 puestos registrados del sector privado que hay en el departamento.",
        "que_es_en": "Manufacturing jobs per 100 registered private-sector jobs located in the department.",
        "unidad_es": "% de los puestos registrados", "unidad_en": "% of registered jobs",
        "url_otros": [f"{OEDE}/departamento_series_empleo_y_salarios_mensual_sector_2.csv"],
        "advertencias": [
            *AVISOS_OEDE,
            "La fuente tapa la cifra cuando el sector tiene menos de tres lugares de trabajo, y a veces otra más para que no se "
            "deduzca. Según el año, tienen dato entre 387 y 399 departamentos.",
        ],
    },
    {
        "id": "paro", **del_censo(2010, 2022),
        "nombre_es": "Desocupación", "nombre_en": "Unemployment",
        "que_es_es": "De cada 100 personas de 14 años o más que trabajan o buscan trabajo, cuántas buscan y no encuentran.",
        "que_es_en": "Out of every 100 people aged 14 or over who work or look for work, how many are looking and have not found "
                     "any.",
        "unidad_es": "% de quienes trabajan o buscan trabajo", "unidad_en": "% of the labor force",
        "advertencias": [
            "La tasa oficial de desocupación sale cada trimestre de una encuesta en 31 aglomerados urbanos. La del censo es de "
            "un solo momento y no se compara con ella.",
            "El Censo 2001 no se usa: el INDEC avisa que exageró la desocupación, porque no alcanzó a reconocer los trabajos "
            "precarios.",
            LIMITES, EN_VIVIENDAS,
        ],
    },
    {
        "id": "informal", **del_censo(1991, 2001, 2022, de_1991="poblacion_santafe91"),
        "nombre_es": "Empleo sin aportes", "nombre_en": "Jobs without pension contributions",
        "que_es_es": "De cada 100 asalariados, a cuántos no les descuentan del sueldo para la jubilación.",
        "que_es_en": "Out of every 100 employees, how many have no pension contribution taken out of their pay.",
        "unidad_es": "% de los asalariados", "unidad_en": "% of employees",
        "advertencias": [
            "Cuenta también a quienes hacen el aporte por su cuenta. En 2001 eran 136,146 personas.",
            "Falta 2010: la base pública de ese censo da por departamento muchos menos casos que los de 2001 y 2022, y solo en "
            "los primeros departamentos de cada provincia.",
            LIMITES, COMUNAS, EN_1991,
            "En 1991 falta además Chubut, porque a su archivo le falta el cuadro. La cifra de la provincia sí se publicó.",
            EN_VIVIENDAS,
        ],
    },
    {
        "id": "internet", **del_censo(2001, 2022),
        "nombre_es": "Hogares con internet", "nombre_en": "Homes with internet",
        "que_es_es": "De cada 100 hogares, cuántos tienen internet en la vivienda.",
        "que_es_en": "Out of every 100 households, how many have internet at home.",
        "unidad_es": "% de los hogares", "unidad_en": "% of households",
        "advertencias": [
            "En 2001 se preguntó por una computadora con conexión a internet y en 2022, por internet en la vivienda. El Censo "
            "2010 no preguntó.",
            "No cuenta los datos del celular: en 2022 va aparte.",
            LIMITES, COMUNAS,
        ],
    },
    {
        "id": "agua", **del_censo(1991, 2001, 2010, 2022, de_1991="vivienda_santafe91"),
        "nombre_es": "Hogares con agua de red", "nombre_en": "Homes with mains water",
        "que_es_es": "De cada 100 hogares, a cuántos les llega de la red pública el agua para beber y cocinar.",
        "que_es_en": "Out of every 100 households, how many get their drinking and cooking water from the public network.",
        "unidad_es": "% de los hogares", "unidad_en": "% of households",
        "advertencias": [
            "Pregunta de dónde sale el agua que se toma y con la que se cocina, no si la casa tiene cañería.",
            "En 2022 la pregunta sumó la respuesta \"otra procedencia\", que en el país dieron 2.2 % de los hogares. En doce "
            "departamentos, como Pehuajó y Rivadavia (Buenos Aires), el agua de red baja 15 puntos o más desde 2010, y ahí esa "
            "respuesta va de 7 a 41 %.",
            LIMITES, COMUNAS, EN_1991,
        ],
    },
    {
        "id": "cloacas", **del_censo(1991, 2001, 2010, 2022, de_1991="vivienda_santafe91"),
        "nombre_es": "Hogares con cloacas", "nombre_en": "Homes with sewer service",
        "que_es_es": "De cada 100 hogares, cuántos tienen inodoro con descarga de agua conectado a la red de cloacas.",
        "que_es_en": "Out of every 100 households, how many have a flush toilet connected to the public sewer.",
        "unidad_es": "% de los hogares", "unidad_en": "% of households",
        "advertencias": [
            "No cuenta el inodoro que se descarga con balde, aunque vaya a la cloaca.",
            LIMITES, COMUNAS, EN_1991,
        ],
    },
    {
        "id": "gas", **del_censo(2001, 2010, 2022),
        "nombre_es": "Hogares que cocinan con gas de red", "nombre_en": "Homes cooking with piped gas",
        "que_es_es": "De cada 100 hogares, cuántos cocinan sobre todo con gas de red.",
        "que_es_en": "Out of every 100 households, how many cook mainly with piped gas.",
        "unidad_es": "% de los hogares", "unidad_en": "% of households",
        "advertencias": [
            "No es lo mismo que tener la red: en el país baja de 56.1 % en 2010 a 52.7 % en 2022, y en ese tiempo los hogares "
            "que cocinan con electricidad pasaron de 32,928 a 718,937.",
            "Falta 1991 porque ese censo contaba juntos el gas de red y el de garrafa.",
            LIMITES, COMUNAS,
        ],
    },
    {
        "id": "superior", **del_censo(1991, 2001, 2010, 2022),
        "nombre_es": "Estudios superiores completos", "nombre_en": "Completed higher education",
        "que_es_es": "De cada 100 personas de 25 años o más, cuántas terminaron una carrera terciaria o universitaria.",
        "que_es_en": "Out of every 100 people aged 25 or over, how many completed a tertiary or university degree.",
        "unidad_es": "% de las personas de 25 años o más", "unidad_en": "% of people aged 25 or over",
        "advertencias": [
            "Terciaria es la carrera corta que no es universitaria, como los profesorados.",
            "En 1991 y 2022 se deja fuera a quienes no contestaron hasta dónde estudiaron.",
            LIMITES, COMUNAS, EN_1991, EN_VIVIENDAS,
        ],
    },
    {
        "id": "sin_seguro", **del_censo(1991, 2001, 2010, 2022, de_1991="poblacion_santafe91", de_2010="CPV2010A"),
        "nombre_es": "Personas sin obra social ni prepaga", "nombre_en": "People without health insurance",
        "que_es_es": "De cada 100 personas, cuántas no tienen obra social, PAMI ni un plan de salud pagado.",
        "que_es_en": "Out of every 100 people, how many have no union, retiree (PAMI) or private health plan.",
        "unidad_es": "% de las personas", "unidad_en": "% of people",
        "advertencias": [
            "Cuenta también a quienes tienen un programa o plan estatal de salud, que en 1991 y 2001 no se preguntaba. En 2022 "
            "eran 1,514,231 personas.",
            "No quiere decir que no las atiendan: los hospitales públicos reciben a quien no tiene cobertura.",
            LIMITES, COMUNAS, EN_1991,
            "En 1991 falta además Chubut, porque a su archivo le falta el cuadro. La cifra de la provincia sí se publicó.",
            "En 2010 sale del cuestionario ampliado, que en los lugares de 50,000 habitantes o más se le hizo a una muestra.",
        ],
    },
]
ORDEN = ("id tipo factor anios nombre_es nombre_en que_es_es que_es_en unidad_es unidad_en precios fuente url_pagina url_archivo "
         "url_otros nota_archivo edicion licencia advertencias").split()

con = duckdb.connect()
anios = dict(con.execute("SELECT indicador, list(DISTINCT CAST(anio AS INT) ORDER BY CAST(anio AS INT)) FROM read_csv(?, "
                         "all_varchar = true) GROUP BY 1", [(RAIZ / "valores.csv").as_posix()]).fetchall())
assert set(anios) == {f["id"] for f in FICHAS}, "el catálogo y valores.csv no traen los mismos indicadores"
fichas = [{campo: (f | {"anios": anios[f["id"]]})[campo] for campo in ORDEN if campo in f or campo == "anios"} for f in FICHAS]
with open(RAIZ / "catalogo.json", "w", encoding="utf-8", newline="\n") as f:
    f.write(json.dumps(fichas, ensure_ascii=False, indent=2) + "\n")
print(f"catálogo: {len(fichas)} indicadores")
