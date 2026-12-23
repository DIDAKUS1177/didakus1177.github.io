"""catalogo.json: qué mide cada indicador, de dónde sale, con qué licencia y qué hay que saber para leerlo."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import INEGI, RAIZ

PORTAL = "https://www.inegi.org.mx"
CONAPO = "https://conapo.segob.gob.mx/work/models/CONAPO/pry23"
CENSOS = f"{INEGI}/programas/ce/2024/datosabiertos/conjunto_de_datos_ce"
FINANZAS = f"{INEGI}/programas/finanzas/datosabiertos/conjunto_de_datos_efipem"
INGRESO = f"{INEGI}/investigacion/icmm/datosabiertos/conjunto_de_datos_icmm"
POBREZA = ("https://www.coneval.org.mx/Medicion/Documents/Pobreza_municipal/2020/"
           "Concentrado_indicadores_de_pobreza_2020.zip")
REMESAS = ("https://www.banxico.org.mx/SieInternet/consultarDirectorioInternetAction.do?sector=1"
           "&accion=consultarCuadro&idCuadro=CE166&locale=es")


# ---------- licencias y pesos ----------

def licencia_inegi(producto):
    return {"nombre": "Términos de Libre Uso de la Información del INEGI",
            "url": f"{PORTAL}/inegi/terminos.html",
            "cita": f"Fuente: INEGI, {producto}",
            "condiciones": "Hay que avisar que los cálculos y agregaciones son propios, sin sugerir que el INEGI los avala."}


def corrientes(detalle, moneda="MXN"):
    return {"moneda": moneda, "base": "corrientes", "detalle": detalle}


# ---------- lo que comparten los indicadores de una misma fuente ----------

DE_CONAPO = {
    "fuente": "CONAPO, Reconstrucción y proyecciones de la población de los municipios de México, 1990-2040",
    "url_pagina": ("https://www.gob.mx/conapo/documentos/"
                   "reconstruccion-y-proyecciones-de-la-poblacion-de-los-municipios-de-mexico-1990-2040"),
    "url_archivo": f"{CONAPO}/DBMun/00_Republica_mexicana.zip",
    "url_otros": [f"{CONAPO}/DB/ConDem50a19_ProyPob20a70.zip"],
    "edicion": "9 de mayo de 2024",
    "licencia": {"nombre": "Creative Commons Atribución 4.0, según la ficha de las proyecciones del CONAPO en datos.gob.mx",
                 "url": "https://www.datos.gob.mx/dataset/proyecciones-de-poblacion",
                 "cita": "SGCONAPO (2024). Reconstrucción y proyecciones de la población de los municipios de México, 1990-2040."},
}
AVISOS_CONAPO = [
    "De 1990 a 2020 es una reconstrucción y de 2021 a 2040 una proyección. El CONAPO advierte que la reconstrucción "
    "es un escenario hipotético y puede variar frente a otras fuentes.",
    "Los 2,469 municipios del Censo 2020 tienen dato en todos los años, incluso antes de crearse: "
    "el CONAPO usa los límites actuales para toda la serie.",
    "El CONAPO separa seis municipios creados después del censo. Aquí están sumados al municipio del que salieron.",
]

DEL_ICMM = {
    "tipo": "razon",
    "factor": 1,
    "fuente": "INEGI, Ingreso Corriente para los Municipios de México (ICMM) 2020, 2022 y 2024",
    "url_pagina": f"{PORTAL}/investigacion/icmm/",
    "url_archivo": f"{INGRESO}_2024_csv.zip",
    "url_otros": [f"{INGRESO}_2022_csv.zip", f"{INGRESO}_2020_csv.zip"],
    "edicion": "2020: 30 de junio de 2023. 2022: 14 de noviembre de 2024. 2024: 28 de septiembre de 2026",
    "licencia": licencia_inegi("Ingreso Corriente para los Municipios de México 2020, 2022 y 2024"),
    "precios": corrientes("Cada edición viene en pesos de su propio año. El ingreso nacional por hogar de 2020 es el mismo "
                          "que publicó la ENIGH 2020, 50,309 pesos, que en pesos de 2022 el INEGI da como 57,370."),
}
AVISOS_ICMM = [
    "Son estimaciones de un modelo estadístico que parte de una encuesta, la ENIGH. El INEGI avisa que son menos confiables "
    "en municipios con poca población.",
    "Faltan en 2020 once municipios recién creados: San Quintín, Seybaplaya, seis de Chiapas y tres de Morelos.",
    "En 15 casos el ingreso, comparado con el del municipio mediano, se duplica o cae a la mitad de una edición a la siguiente. "
    "Diez son municipios de menos de 900 habitantes; los otros cinco son de Pueblo Nuevo, Atoyac de Álvarez y Las Choapas.",
]

DEL_CENSO = {
    "tipo": "razon",
    "fuente": "INEGI, Censo de Población y Vivienda 2020 y Encuesta Intercensal 2025",
    "url_pagina": f"{PORTAL}/programas/ccpv/2020/",
    "url_archivo": f"{INEGI}/programas/ccpv/2020/datosabiertos/iter/iter_00_cpv2020_csv.zip",
    "url_otros": [f"{PORTAL}/programas/eic/2025/",
                  f"{INEGI}/programas/eic/2025/datosabiertos/conjunto_de_datos_eic2025_105_csv.zip"],
    "edicion": "2020: archivo del 19 de mayo de 2022. 2025: 22 de septiembre de 2026",
    "licencia": licencia_inegi("Censo de Población y Vivienda 2020 y Encuesta Intercensal 2025"),
}
AVISOS_CENSO = [
    "2020 es un censo; 2025 es una encuesta por muestreo, con margen de error.",
    "En 2025 faltan siete municipios donde la muestra no alcanzó: Honduras de la Sierra, Coyame del Sotol, Moris, "
    "Tianguistengo, Huajicori, San Francisco Chindúa y Santa María Chimalapa.",
    "En La Magdalena Tlaltelulco (Tlaxcala) el censo se quedó sin los datos de 92 % de las viviendas: "
    "sus cifras de 2020 no sirven.",
]
VIVIENDAS_2025 = ("En 2025 el INEGI publica porcentajes con dos decimales. El número de viviendas de ese año sale de "
                  "multiplicarlos por el total de viviendas.")

DE_EFIPEM = {
    "tipo": "razon",
    "fuente": "INEGI, Estadística de Finanzas Públicas Estatales y Municipales (EFIPEM), 1989-2025",
    "url_pagina": f"{PORTAL}/programas/finanzas/",
    "url_archivo": f"{FINANZAS}_municipal_csv.zip",
    "url_otros": [f"{FINANZAS}_cdmx_csv.zip"],
    "edicion": "30 de noviembre de 2026; 2025 es preliminar",
    "licencia": licencia_inegi("Estadística de Finanzas Públicas Estatales y Municipales. Actualización: 30 de noviembre de 2026"),
}
AVISOS_EFIPEM = [
    "Lo reporta cada gobierno municipal y trae errores de captura. Las filas dudosas se dejaron como las publica el INEGI "
    "y están en sospechosas.csv.",
    "No todos los municipios tienen dato todos los años, y las 16 alcaldías de la Ciudad de México no tienen ninguno.",
]
POCOS_EFIPEM = ("En 13 casos de estado y año, los municipios con dato suman menos de la mitad de la población. Ocho son de Puebla, "
                "entre 2001 y 2019. La lista está en verificacion.md.")
PESOS_EFIPEM = corrientes("La fuente solo dice \"Valor en pesos\". Son corrientes: el predial nacional de 2004 y el de 2007 son "
                          "iguales, peso por peso, a los del anuario 2004-2007 del INEGI.")
GENTE_EFIPEM = ("La población es la del CONAPO. Antes de que un municipio nuevo reporte por su cuenta, su gente se cuenta "
                "en el municipio del que salió.")

# ---------- las fichas ----------

FICHAS = [
    {
        "id": "poblacion", "tipo": "conteo", "factor": 1, **DE_CONAPO,
        "nombre_es": "Población", "nombre_en": "Population",
        "que_es_es": "Habitantes del municipio a mitad de cada año, según la reconstrucción y las proyecciones del CONAPO.",
        "que_es_en": "People living in the municipality at mid-year, from CONAPO's reconstruction and projections.",
        "unidad_es": "habitantes", "unidad_en": "people",
        "advertencias": [
            *AVISOS_CONAPO,
            "Algunas proyecciones no parecen creíbles: Rincón Chamula San Pedro (Chiapas) pasa de 9,332 habitantes en 2020 a "
            "132,523 en 2040 y San Pedro Garza García (Nuevo León) baja de 134,363 a 53,225.",
        ],
    },
    {
        "id": "mayores60", "tipo": "razon", "factor": 100, **DE_CONAPO,
        "nombre_es": "Población de 60 años o más", "nombre_en": "Population aged 60 and over",
        "que_es_es": "Personas de 60 años o más por cada 100 habitantes del municipio.",
        "que_es_en": "People aged 60 or over per 100 inhabitants of the municipality.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": AVISOS_CONAPO,
    },
    {
        "id": "menores15", "tipo": "razon", "factor": 100, **DE_CONAPO,
        "nombre_es": "Población menor de 15 años", "nombre_en": "Population under 15",
        "que_es_es": "Personas de 0 a 14 años por cada 100 habitantes del municipio.",
        "que_es_en": "People aged 0 to 14 per 100 inhabitants of the municipality.",
        "unidad_es": "% de la población", "unidad_en": "% of population",
        "advertencias": AVISOS_CONAPO,
    },
    {
        "id": "ingreso", **DEL_ICMM,
        "nombre_es": "Ingreso por persona", "nombre_en": "Income per person",
        "que_es_es": "Ingreso corriente de los hogares del municipio, por integrante y por mes.",
        "que_es_en": "Current income of the municipality's households, per household member per month.",
        "unidad_es": "pesos corrientes por persona al mes", "unidad_en": "current pesos per person per month",
        "advertencias": [
            "Es un cálculo propio. El INEGI publica el ingreso promedio trimestral por hogar; aquí se divide entre tres meses "
            "y entre los integrantes del hogar.",
            "El número de hogares y de integrantes en octubre de cada año se interpola entre el Censo 2020 y la "
            "Encuesta Intercensal 2025.",
            *AVISOS_ICMM,
        ],
    },
    {
        "id": "ingreso_hogar", **DEL_ICMM,
        "nombre_es": "Ingreso por hogar", "nombre_en": "Income per household",
        "que_es_es": "Ingreso corriente promedio de los hogares del municipio en un trimestre, como lo publica el INEGI.",
        "que_es_en": "Average current income of the municipality's households over a quarter, as published by INEGI.",
        "unidad_es": "pesos corrientes por hogar al trimestre", "unidad_en": "current pesos per household per quarter",
        "advertencias": [
            "Para agregar municipios, el promedio se pesa por el número de hogares, interpolado entre el Censo 2020 y la "
            "Encuesta Intercensal 2025.",
            *AVISOS_ICMM,
        ],
    },
    {
        "id": "pobreza", "tipo": "razon", "factor": 100,
        "nombre_es": "Pobreza multidimensional", "nombre_en": "Multidimensional poverty",
        "que_es_es": "Porcentaje de personas con ingreso menor a la línea de pobreza y al menos una de seis "
                     "carencias sociales.",
        "que_es_en": "Percentage of people whose income is below the poverty line and who have at least one of six "
                     "social deprivations.",
        "unidad_es": "% de las personas", "unidad_en": "% of people",
        "fuente": "CONEVAL, Medición de la pobreza a nivel municipal 2010, 2015 y 2020",
        "url_pagina": "https://www.coneval.org.mx/Medicion/Paginas/Pobreza-municipio-2010-2020.aspx",
        "url_archivo": POBREZA,
        "edicion": "15 de diciembre de 2021",
        "licencia": {"nombre": "Términos de Uso Libre del sitio web del CONEVAL",
                     "url": "https://www.coneval.org.mx/Paginas/Pie/terminos-uso-libre.aspx",
                     "cita": "Consejo Nacional de Evaluación de la Política de Desarrollo Social (CONEVAL). (2021). "
                             "\"Medición de la pobreza, Estados Unidos Mexicanos, 2010-2020. Indicadores de pobreza por "
                             f"municipio\". [Base de datos en línea]. Recuperado el 22 de diciembre de 2026 de {POBREZA}"},
        "advertencias": [
            "Son estimaciones de un modelo que junta una encuesta de ingresos con el censo o la encuesta intercensal. "
            "El CONEVAL las considera comparables entre los tres años.",
            "La suma de los municipios da 44.5 % para el país en 2020 y la cifra nacional del CONEVAL es 43.9 %: esa es de su "
            "serie nueva, que empieza en 2018, y la municipal sigue la anterior.",
            "No hay medición municipal después de 2020: la que publica el INEGI llega solo a estados.",
            "La población que usa el CONEVAL está ajustada para esta medición y puede diferir de la del INEGI y la del CONAPO.",
            "Faltan 13 municipios en 2010, 23 en 2015 y 3 en 2020 (Seybaplaya, Honduras de la Sierra y La Magdalena Tlaltelulco), "
            "por ser nuevos o por falta de muestra.",
            "La medida de Colombia que lleva el mismo nombre no toma en cuenta el ingreso: las dos no se comparan entre sí.",
        ],
    },
    {
        "id": "valor_agregado", "tipo": "razon", "factor": 1,
        "nombre_es": "Valor agregado por habitante", "nombre_en": "Value added per person",
        "que_es_es": "Valor de lo que producen en un año los negocios censados en el municipio, descontados los insumos, "
                     "dividido entre sus habitantes.",
        "que_es_en": "Value of what the businesses surveyed in the municipality produce in a year, net of inputs, "
                     "divided by its inhabitants.",
        "unidad_es": "pesos corrientes por habitante", "unidad_en": "current pesos per person",
        "fuente": "INEGI, Censos Económicos 2004, 2009, 2014, 2019 y 2024 (valor agregado censal bruto)",
        "url_pagina": f"{PORTAL}/programas/ce/2024/",
        "url_archivo": f"{CENSOS}_nac_2024_csv.zip",
        "nota_archivo": "Hay un archivo por estado y edición: se cambia nac por la abreviatura del estado (ags, bc, bcs...) "
                        "y 2024 por la edición.",
        "edicion": "Resultados definitivos; archivos del 29 de septiembre de 2025",
        "licencia": licencia_inegi("Censos Económicos 2004, 2009, 2014, 2019 y 2024"),
        "precios": corrientes("Cada edición viene en pesos del año que mide. El total nacional de 2018 es de 9,983,800 millones "
                              "en estos archivos, y el INEGI lo da como 12,620,790 millones a precios de 2023."),
        "advertencias": [
            "No es el ingreso de la gente. El petróleo, una mina o una planta grande disparan la cifra de un municipio pequeño: "
            "Paraíso (Tabasco) llega a 2.67 millones de pesos por habitante en 2023.",
            "Tampoco es el PIB: los censos dejan fuera la agricultura, la ganadería, el gobierno y las asociaciones religiosas.",
            "En bancos, transporte, electricidad y construcción el INEGI capta la empresa completa, así que no se distingue "
            "lo que produce en otros municipios.",
            "Chiapas está incompleto en 2023: no hay información de seis municipios y en otros once solo se captó una parte.",
            "El INEGI reserva el dato cuando se podría identificar a una empresa: Mainero y San Nicolás (Tamaulipas) en 2008 y "
            "2018, y El Porvenir, Siltepec y Aldama (Chiapas) en 2023.",
            "Hay 89 valores negativos: los insumos costaron más que lo producido.",
        ],
    },
    {
        "id": "internet", "factor": 100, **DEL_CENSO,
        "nombre_es": "Viviendas con internet", "nombre_en": "Homes with internet",
        "que_es_es": "Viviendas particulares habitadas que tienen internet, por cada 100.",
        "que_es_en": "Occupied private homes that have internet, per 100.",
        "unidad_es": "% de las viviendas", "unidad_en": "% of homes",
        "advertencias": [*AVISOS_CENSO, VIVIENDAS_2025],
    },
    {
        "id": "agua", "factor": 100, **DEL_CENSO,
        "nombre_es": "Viviendas con agua entubada", "nombre_en": "Homes with piped water",
        "que_es_es": "Viviendas particulares habitadas con agua entubada dentro de la vivienda o en su terreno, por cada 100.",
        "que_es_en": "Occupied private homes with piped water inside the home or on its plot, per 100.",
        "unidad_es": "% de las viviendas", "unidad_en": "% of homes",
        "advertencias": ["Cuenta las viviendas conectadas, aunque el agua no llegue todos los días.",
                         *AVISOS_CENSO, VIVIENDAS_2025],
    },
    {
        "id": "escolaridad", "factor": 1, **DEL_CENSO,
        "nombre_es": "Años de escolaridad", "nombre_en": "Years of schooling",
        "que_es_es": "Grados escolares aprobados, en promedio, por las personas de 15 años o más.",
        "que_es_en": "Average number of school grades completed by people aged 15 or over.",
        "unidad_es": "años", "unidad_en": "years",
        "advertencias": [
            *AVISOS_CENSO,
            "El numerador es el promedio publicado por las personas de 15 años o más. El INEGI excluye a quienes no declararon "
            "sus grados y aquí no se pueden separar; al agregar, la diferencia es menor a una centésima de año en el país.",
        ],
    },
    {
        "id": "dinero", "factor": 1, **DE_EFIPEM,
        "nombre_es": "Dinero del municipio por habitante", "nombre_en": "Municipal revenue per person",
        "que_es_es": "Todo lo que ingresó al municipio en el año, sin préstamos ni saldos del año anterior, "
                     "dividido entre sus habitantes.",
        "que_es_en": "Everything the municipality took in during the year, excluding loans and balances carried over "
                     "from the previous year, divided by its inhabitants.",
        "unidad_es": "pesos corrientes por habitante al año", "unidad_en": "current pesos per person per year",
        "precios": PESOS_EFIPEM,
        "advertencias": [
            *AVISOS_EFIPEM,
            "Es el total de ingresos que publica el INEGI menos dos capítulos: Financiamiento y Disponibilidad inicial. "
            "Si el municipio no los reportó, no se resta nada.",
            "Sin contar la Ciudad de México, los municipios con dato suman de 90.8 % a 99.7 % de la población, según el año.",
            POCOS_EFIPEM,
            GENTE_EFIPEM,
            "Los valores más altos son de municipios con muy poca gente: Doctor Coss (Nuevo León), con 1,108 habitantes, "
            "llega a 97,686 pesos por habitante en 2025.",
        ],
    },
    {
        "id": "propios", "factor": 100, **DE_EFIPEM,
        "nombre_es": "Ingresos propios", "nombre_en": "Own revenue",
        "que_es_es": "Parte de lo que ingresó al municipio en el año que cobró por su cuenta: impuestos, derechos, productos, "
                     "aprovechamientos y contribuciones de mejoras.",
        "que_es_en": "Share of what the municipality took in during the year that it raised itself through taxes, fees, fines, "
                     "income from its assets and improvement levies.",
        "unidad_es": "% de lo que ingresó en el año", "unidad_en": "% of the year's revenue",
        "precios": corrientes("Los dos montos son pesos corrientes del mismo año, así que la proporción no se ajusta "
                              "por inflación."),
        "advertencias": [
            *AVISOS_EFIPEM,
            "Lo que ingresó en el año no cuenta préstamos ni saldos del año anterior; es la misma cifra del indicador dinero. "
            "En 2025, casi todo lo demás son participaciones y aportaciones de la Federación y de los estados.",
            "En Oaxaca (2001), Zacatecas (1991) y Colima (1998 y 1999) los aprovechamientos de la mayoría de los municipios se "
            "disparan y luego vuelven a su nivel. La fuente parece haber puesto ahí transferencias, y los ingresos propios de "
            "esos años salen inflados.",
            POCOS_EFIPEM,
        ],
    },
    {
        "id": "predial", "factor": 1, **DE_EFIPEM,
        "nombre_es": "Impuesto predial por habitante", "nombre_en": "Property tax per person",
        "que_es_es": "Impuesto predial que recaudó el municipio en el año, dividido entre sus habitantes.",
        "que_es_en": "Property tax collected by the municipality in the year, divided by its inhabitants.",
        "unidad_es": "pesos corrientes por habitante al año", "unidad_en": "current pesos per person per year",
        "precios": PESOS_EFIPEM,
        "advertencias": [
            *AVISOS_EFIPEM,
            "Un municipio sin dato puede estar cobrando predial: en 2025, 470 reportaron impuestos sin separarlo. Sin contar la "
            "Ciudad de México, los municipios con dato suman de 78 % a 95 % de la población, según el año.",
            "Hay estados donde casi ningún municipio lo separa (Chihuahua en 2021 y 2023, Zacatecas en 2025) y otros donde no lo "
            "separa ninguno (Chiapas de 2009 a 2012, Tlaxcala de 2010 a 2013). La lista está en verificacion.md.",
            "En la Ciudad de México lo cobra el gobierno central: 3,160 pesos por habitante en 2025. "
            "Ese total está en oficiales.csv.",
            GENTE_EFIPEM,
        ],
    },
    {
        "id": "remesas", "tipo": "razon", "factor": 1,
        "nombre_es": "Remesas por habitante", "nombre_en": "Remittances per person",
        "que_es_es": "Dólares que se cobraron en el municipio como remesas del extranjero en el año, divididos entre "
                     "sus habitantes.",
        "que_es_en": "US dollars paid out in the municipality as remittances from abroad in the year, divided by its "
                     "inhabitants.",
        "unidad_es": "dólares por habitante al año", "unidad_en": "US dollars per person per year",
        "fuente": "Banco de México, Ingresos por remesas, distribución por municipio (cuadro CE166)",
        "url_pagina": REMESAS,
        "url_archivo": f"{REMESAS}&formatoXLS.x=1&fechaInicio=1357020000000&fechaFin=1782885600000",
        "url_otros": [REMESAS.replace("CE166", "CE100")],
        "edicion": "Consultado el 22 de diciembre de 2026; cifras preliminares, sujetas a revisión",
        "licencia": {"nombre": "Salvedad y políticas de uso del sitio del Banco de México",
                     "url": "https://www.banxico.org.mx/footer-es/salvedad-politicas-uso-banco-.html",
                     "cita": "Fuente: Banco de México, https://www.banxico.org.mx/"},
        "precios": corrientes("Dólares de cada año. precios.csv es de pesos y no sirve para ajustarlos.", "USD"),
        "advertencias": [
            "El dinero se cuenta donde se cobra. Una ciudad con bancos y tiendas paga remesas de los municipios vecinos, y por eso "
            "hay lugares con más de 5,000 dólares por habitante.",
            "La serie tiene dos quiebres que vienen de la fuente: 490 municipios que estaban en cero en 2017 tienen dinero en 2018, "
            "y 424 que tenían en 2022 aparecen en cero en 2023.",
            "Banxico no asigna municipio a una parte del dinero, de 0.06 % a 1.08 % del total nacional según el año.",
            "Trece municipios creados desde 2011 no aparecen en el cuadro. Su gente se cuenta en el municipio del que salieron.",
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
