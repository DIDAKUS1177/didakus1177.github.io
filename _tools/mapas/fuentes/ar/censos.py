"""Los porcentajes de los censos de 2001, 2010 y 2022, por departamento.

Las preguntas del censo se cruzan en el REDATAM del INDEC, una consulta por base. Las columnas se llaman igual en
los tres censos y miden lo mismo, así que cada indicador es una sola cuenta. El de 2010 tiene dos bases: el
cuestionario básico, que se le hizo a todo el mundo, y el ampliado, que en los lugares de 50 000 habitantes o más
se le hizo a una muestra: ahí cada persona vale por las que representa (EXPH).

El descuento jubilatorio de 2010 no se usa. En los primeros departamentos de cada provincia, por orden de código, la
base da muchos menos trabajadores sin descuento que en 2001 y en 2022. En Bermejo (Formosa) son 41, 5 y 59 % en los tres
censos. El INDEC publicó ese dato por provincia, pero no por departamento.

Tampoco se usa la desocupación de 2001: el INDEC avisa al pie de sus cuadros que ese censo la exageró, porque no
alcanzó a reconocer como ocupada a la gente con trabajos precarios.
"""
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import INDEC, consultar, entero, filas_html, guardar, lugar, tabla_redatam

# Entidad que se cuenta y con qué condición, en las variables de cada base
CENSO_2001 = {
    "POB": "PERSONA", "M15": "PERSONA P3 < 15", "M60": "PERSONA P3 > 59", "EXT": "PERSONA P9A = 2",
    "CONOS": "PERSONA CP1 = 1", "SINOS": "PERSONA CP1 = 2",
    "M25": "PERSONA P3 > 24", "SUP": "PERSONA P3 > 24 AND (CP4 = 34 OR CP4 = 36)",
    "CONDE": "PERSONA CP7 < 3 AND CP9 = 1", "SINDE": "PERSONA CP7 < 3 AND (CP9 = 2 OR CP9 = 3)",
    "SINBI": "HOGAR CHNBI = 1", "NBI": "HOGAR CHNBI = 2",
    "HOG": "HOGAR H11 > 0 AND H11 < 9", "AGUA": "HOGAR H11 = 1", "CLOACA": "HOGAR CH9 = 1", "GAS": "HOGAR H19 = 1",
    "INTER": "HOGAR CH26 = 1",
}
CENSO_2010 = {
    "POB": "PERSONA", "M15": "PERSONA P03 < 15", "M60": "PERSONA P03 > 59", "EXT": "PERSONA P05 = 2",
    "M25": "PERSONA P03 > 24", "SUP": "PERSONA P03 > 24 AND (P1909 = 8 OR (P1909 > 5 AND P1909 < 8 AND P2010 = 1))",
    "OCU": "PERSONA CONDACT = 1", "DES": "PERSONA CONDACT = 2",
    "SINBI": "HOGAR ALGUNBI = 0", "NBI": "HOGAR ALGUNBI = 1",
    "HOG": "HOGAR H1409 > 0 AND H1409 < 7", "AGUA": "HOGAR H1409 = 1",
    "CLOACA": "HOGAR H1712 = 1 AND H1611 = 1", "GAS": "HOGAR H2014 = 1",
}
AMPLIADO_2010 = {"CONOS": "PERSONA PAR = 1 AND P1305 < 4", "SINOS": "PERSONA PAR = 1 AND (P1305 = 4 OR P1305 = 5)"}
CENSO_2022 = {
    "POB": "PERSONA", "EXT": "PERSONA P13 = 3",
    "CONOS": "PERSONA P19 = 1", "SINOS": "PERSONA P19 = 2 OR P19 = 3",
    "M25": "PERSONA EDAD > 24 AND MNI < 12", "SUP": "PERSONA EDAD > 24 AND (MNI = 7 OR (MNI > 8 AND MNI < 12))",
    "OCU": "PERSONA CONDACT = 1", "DES": "PERSONA CONDACT = 2",
    "CONDE": "PERSONA P30 < 3 AND DESCAPOR = 1", "SINDE": "PERSONA P30 < 3 AND (DESCAPOR = 2 OR DESCAPOR = 3)",
    "SINBI": "HOGAR NBI_TOT = 2", "NBI": "HOGAR NBI_TOT = 1",
    "HOG": "HOGAR", "AGUA": "HOGAR H14 = 1", "CLOACA": "HOGAR H15_H17_H18 = 1", "GAS": "HOGAR H19 = 2",
    "INTER": "HOGAR H24A = 1",
}
# Numerador y denominador de cada indicador, en esas columnas
RAZONES = {
    "menores15": ("M15", "POB"), "mayores60": ("M60", "POB"), "extranjeros": ("EXT", "POB"),
    "pobreza": ("NBI", "SINBI NBI"), "paro": ("DES", "OCU DES"), "informal": ("SINDE", "CONDE SINDE"),
    "internet": ("INTER", "HOG"), "agua": ("AGUA", "HOG"), "cloacas": ("CLOACA", "HOG"), "gas": ("GAS", "HOG"),
    "superior": ("SUP", "M25"), "sin_seguro": ("SINOS", "CONOS SINOS"),
}
PAGINA = {2001: f"{INDEC}/Nivel4/Tema/2/41/134", 2010: f"{INDEC}/Nivel4/Tema/2/41/135", 2022: f"{INDEC}/Nivel4/Tema/2/41/165"}
# En 2001 la Ciudad de Buenos Aires se contó por distrito escolar, pero cada vivienda lleva su barrio. Con los
# barrios se arman exactas once comunas. En la 1, la 2, la 4 y la 7 no se puede: la ley que las creó cortó barrios.
COMUNAS = {
    3: "203 229", 5: "202 207", 6: "208", 8: "240 243 245", 9: "215 216 222", 10: "214 217 232 233 241 242",
    11: "235 236 237 244", 12: "209 228 239 246", 13: "205 211 220", 14: "221", 15: "201 212 225 234 238 248",
}


def condicion(regla):
    """'PERSONA P3 < 15' pasa a 'PERSONA FOR PERSONA.P3 < 15', como lo pide REDATAM."""
    entidad, _, filtro = regla.partition(" ")
    return entidad, " FOR " + re.sub(r"\b([A-Z]\w*)(?= [=<>])", rf"{entidad}.\1", filtro) if filtro else ""


def por_departamento(nombre, base, item, columnas, rotulo, antes="", cuenta="COUNT {}"):
    """{codigo: {columna: cantidad}}, con todas las filas que trae la base."""
    programa = f"RUNDEF Job\n  SELECTION ALL\n\n{antes}"
    for columna, regla in columnas.items():
        entidad, filtro = condicion(regla)
        programa += f"DEFINE DPTO.{columna} AS {cuenta.format(entidad)}{filtro} TYPE INTEGER\n"
    programa += f"\nTABLE T1\n  AS AREALIST\n  OF DPTO, DPTO.{rotulo} 60.0, " + ", ".join(f"DPTO.{c} 12.0" for c in columnas) + "\n"
    consultar(nombre, base, item, programa)
    tabla = tabla_redatam(nombre)
    assert list(tabla["06007"]) == list(columnas), f"al cuadro de {nombre} le faltan columnas"
    return tabla


def por_barrio(columnas):
    """{barrio: {columna: cantidad}} de la Ciudad de Buenos Aires en 2001: una tabla de frecuencias por columna."""
    programa = ("RUNDEF Job\n  SELECTION INLINE, PROV 02\n\nDEFINE PERSONA.BARRIO AS VIVIENDA.CV94 TYPE INTEGER\n"
                "DEFINE HOGAR.BARRIO AS VIVIENDA.CV94 TYPE INTEGER\n\n")
    for columna, regla in columnas.items():
        entidad, filtro = condicion(regla)
        programa += f"TABLE {columna}\n  AS FREQUENCY\n  OF {entidad}.BARRIO\n {filtro}\n"
    tabla, columna = defaultdict(lambda: dict.fromkeys(columnas, 0)), iter(columnas)
    for f in filas_html(consultar("censo2001_barrios", "CPV2001ARG", "PROGRED", programa)):
        if f and f[0] == "Categorías":
            actual = next(columna)
        elif f and re.fullmatch(r"\d{3}", f[0]):
            tabla[int(f[0])][actual] = entero(f[1])
    assert next(columna, None) is None, "faltan tablas de los barrios"
    return tabla


def razones(tabla):
    """(indicador, codigo, numerador, denominador) de una tabla, para las columnas que tenga."""
    for codigo, fila in tabla.items():
        for indicador, (num, den) in RAZONES.items():
            if num in fila:
                yield indicador, codigo, fila[num], sum(fila[c] for c in den.split())


barrios = por_barrio(CENSO_2001)
TABLAS = [
    (2001, por_departamento("censo2001", "CPV2001ARG", "PROGRED", CENSO_2001, "NOMDEPTO")),
    (2010, por_departamento("censo2010", "CPV2010B", "PROGRED", CENSO_2010, "NOMDPTO")),
    (2010, por_departamento(
        "censo2010_ampliado", "CPV2010A", "PROGRED", AMPLIADO_2010, "NOMDPTO", cuenta="SUM {}.PESO",
        antes="DEFINE PERSONA.PESO AS HOGAR.EXPH TYPE INTEGER\nDEFINE PERSONA.PAR AS VIVIENDA.TIPVV TYPE INTEGER\n\n")),
    (2022, por_departamento("censo2022", "CPV2022", "PROGVIVPART", CENSO_2022, "NDPTO")),
]
valores, oficiales = [], []
for anio, tabla in TABLAS:
    valores += [(i, lugar(c, anio), anio, n, d) for i, c, n, d in razones(tabla) if lugar(c, anio)]
    # las provincias y el país llevan todas las filas de la base, también las que no van en el mapa
    sumas = defaultdict(lambda: defaultdict(int))
    for codigo, fila in tabla.items():
        for columna, x in fila.items():
            sumas["00"][columna] += x
            sumas[codigo[:2]][columna] += x
    oficiales += [(i, region, anio, 100 * n / d, PAGINA[anio]) for i, region, n, d in razones(sumas)]
    # la población entera está en las bases de 2001 y 2010; en la de 2022, solo la que vive en viviendas particulares
    if anio < 2022 and "POB" in sumas["00"]:
        valores += [("poblacion", lugar(c, anio), anio, f["POB"], None) for c, f in tabla.items() if lugar(c, anio)]
        oficiales += [("poblacion", region, anio, f["POB"], PAGINA[anio]) for region, f in sumas.items()]
comunas = {f"02{7 * n:03}": {c: sum(barrios[int(b)][c] for b in lista.split()) for c in CENSO_2001} for n, lista in COMUNAS.items()}
valores += [(i, c, 2001, n, d) for i, c, n, d in razones(comunas)]
valores += [("poblacion", c, 2001, f["POB"], None) for c, f in comunas.items()]
ciudad = {c: sum(f[c] for k, f in TABLAS[0][1].items() if k[:2] == "02") for c in CENSO_2001}
assert ciudad == {c: sum(f[c] for f in barrios.values()) for c in CENSO_2001}, "los barrios no suman la ciudad"
guardar("censos", valores, oficiales)
