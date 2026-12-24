"""Segunda lectura: las mismas cifras en otros cuadros que publican el INDEC y la Secretaría de Trabajo.

Nada de esto entra en valores.csv. Aquí solo se anota qué dice el otro cuadro, en partes/segunda_vista.csv, y
verificar.py calcula las diferencias. El lugar va con cinco cifras si es un departamento, con dos si es una provincia
y es 00 si es el país.
"""
import csv
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import (CRUDO, CUADROS, INDEC, PARTES, PROVINCIAS_2022, censados, descargar, edades, entero, escribir, estimaciones,
                   hojas, libros, lugar, provincias, simple, texto)
from python_calamine import CalamineWorkbook

CENSO_2010 = f"{INDEC}/ftp/censos/2010/CuadrosDefinitivos"
CENSO_2001 = f"{INDEC}/ftp/censos/2001"
TRABAJO = "https://www.argentina.gob.ar/sites/default/files"
# De 2001 y 2010 hay un archivo por departamento. Se leen estos, grandes, medianos y chicos, con varios de los dudosos.
MUESTRA = "14014 82084 06357 62021 06791 86028 06679 06812 62084 78035 42063 06420".split()
# Cuadros de 2022 con una fila por lugar: indicador, columnas del numerador y columnas del denominador
POR_FILAS = {
    "hogares_c4": ("gas", [4], [2]), "migraciones_c1": ("extranjeros", [5], [2]), "salud_c1": ("sin_seguro", [4, 5], [2]),
    "actividad_economica_c1": ("paro", [5], [3]),
}
# Y los que traen una hoja por lugar
POR_HOJAS = ("hogares_c2", "hogares_c3", "hogares_c7", "actividad_economica_c5")
# Títulos que no llaman al departamento como la lista del mismo censo
OTRO_NOMBRE = {"coronel de marina l rosales": "coronel de marina leonardo rosales", "lezana": "lezama",
               "nueve de julio": "9 de julio", "general angel v penaloza": "angel vicente penaloza"}
filas = []


def anotar(vista, url, datos):
    antes = len(filas)
    filas.extend((vista, url, ind, donde, anio, texto(num), texto(den)) for ind, donde, anio, num, den in datos)
    print(f"{vista}: {len(filas) - antes} cifras")


def region(nombre):
    """El código de una provincia por su nombre, 00 si es el total del país o None si no es ninguno de los dos."""
    nombre = simple(nombre)
    comienzos = {"total": "00", "ciudad autonoma": "02", "cdad autonoma": "02", "tierra del fuego": "94"}
    return next((c for inicio, c in comienzos.items() if nombre.startswith(inicio)), provincias().get(nombre))


def celdas(hoja, etiqueta, columna=1):
    """Las cifras de una columna en todas las filas que llevan esa etiqueta."""
    return [entero(f[columna]) for f in hoja if str(f[0]).replace("\xa0", " ").strip() == etiqueta]


def suma(fila, columnas):
    return sum(entero(fila[c]) for c in columnas)


def de_edades(hoja, donde, anio):
    """Los dos indicadores de edad de un cuadro por grupos de cinco años."""
    total, menores, mayores = edades(hoja)
    return [("menores15", donde, anio, menores, total), ("mayores60", donde, anio, mayores, total)]


def de_una_hoja(cuadro, hoja):
    """(indicador, numerador, denominador) de los cuadros de 2022 que traen una hoja por departamento."""
    if cuadro == "hogares_c2":
        return "agua", *celdas(hoja, "Red pública (agua corriente)"), *celdas(hoja, "Total")
    if cuadro == "hogares_c7":
        return "internet", *celdas(hoja, "Total", 2), *celdas(hoja, "Total")
    if cuadro == "actividad_economica_c5":  # al servicio doméstico y a los empleados les descuentan, aportan por su cuenta o nada
        total = next(f for f in hoja if str(f[0]).strip() == "Total")
        con, sin = suma(total, [4, 9]), suma(total, [5, 6, 10, 11])
        return "informal", sin, con + sin
    # el inodoro con descarga de agua es la fila que sigue al total de los que van a la red
    red = next(i for i, f in enumerate(hoja) if str(f[0]).startswith("A red pública"))
    return "cloacas", entero(hoja[red + 1][2]), *celdas(hoja, "Total", 2)


def censo_2022_por_departamento():
    """Los 527 departamentos, en los cuadros que publicó el INDEC. Aquí salen de REDATAM y de otro cuadro de edades."""
    for n, provincia in enumerate(PROVINCIAS_2022, 1):
        nombres = {nombre: codigo for codigo, (nombre, _) in censados(provincia).items()}
        for cuadro, (indicador, num, den) in POR_FILAS.items():
            for f in hojas(f"{CUADROS}/c2022_{provincia}_{cuadro}_{n}.xlsx", "verificar/2022")[0]:
                codigo = str(f[0]).strip().split(".")[0].zfill(5)
                # con /// el INDEC marca que ahí no hay red de gas, aunque un hogar haya contestado que sí
                if codigo in nombres.values() and "///" not in f and (c := lugar(codigo, 2022)):
                    yield indicador, c, 2022, suma(f, num), suma(f, den)
        for cuadro in ("est_c4", *POR_HOJAS):
            vistos = {"antartida argentina"}
            for hoja in hojas(f"{CUADROS}/c2022_{provincia}_{cuadro}_{n}.xlsx", "verificar/2022"):
                titulo = next(str(f[0]).replace("\xa0", " ") for f in hoja if str(f[0]).startswith("Cuadro"))
                uno = re.match(r"Cuadro \d+\.\d+\.\d+\.? .*(?:,|Aires) (?:partido |departamento )?(.+?)\. (?:Total|Población) ",
                               titulo, re.I)
                nombre = uno and OTRO_NOMBRE.get(simple(uno[1]), simple(uno[1]))
                if not uno or nombre in vistos:  # el de internet repite Tres de Febrero en la hoja de Tres Lomas
                    continue
                vistos.add(nombre)
                c = lugar(nombres[nombre], 2022)
                if cuadro == "est_c4":
                    yield from de_edades(hoja, c, 2022)
                else:
                    indicador, num, den = de_una_hoja(cuadro, hoja)
                    yield indicador, c, 2022, num, den


def censo_2022_nacional():
    """Los cuadros del total del país, varios con una fila por provincia."""
    def cuadro(nombre):
        return hojas(f"{CUADROS}/c2022_tp_{nombre}.xlsx", "verificar/2022")[0]
    for f in cuadro("est_c1"):
        if r := region(f[1] or f[0]):
            yield "poblacion", r, 2022, entero(f[3]), None
    for nombre, (indicador, num, den) in POR_FILAS.items():
        for f in cuadro(nombre):  # por nombre: en el de salud vienen cambiados los códigos de Tucumán y Tierra del Fuego
            if r := region(f[1] or f[0]):
                yield indicador, r, 2022, suma(f, num), suma(f, den)
    for nombre in POR_HOJAS:
        indicador, num, den = de_una_hoja(nombre, cuadro(nombre))
        yield indicador, "00", 2022, num, den


def necesidades_basicas():
    """La serie de hogares con necesidades básicas insatisfechas, en porcentaje y por provincia."""
    archivo = descargar(f"{INDEC}/ftp/cuadros/sociedad/serie_nbi_2022.xlsx", "verificar/serie_nbi_2022.xlsx")
    libro = CalamineWorkbook.from_path(str(archivo))
    for hoja, columnas in (("NBI_Hogares_%_80_22", {2001: (3,)}), ("NBI_Hogares", {2010: (2, 1), 2022: (11, 10)})):
        for f in libro.get_sheet_by_name(hoja).to_python():
            if (r := region(f[0])) and isinstance(f[1], float):
                yield from (("pobreza", r, a, f[c[0]], f[c[1]] if len(c) > 1 else 100) for a, c in columnas.items())


def proyecciones():
    """La población por provincia que el INDEC proyectó antes y de la que salen las estimaciones por departamento."""
    gente = defaultdict(int)
    nombre = "proyecciones_jurisdicciones_2022_2040_base.csv"
    with open(descargar(f"{CUADROS}/{nombre}", f"verificar/{nombre}"), encoding="utf-8-sig") as f:
        next(f)  # los títulos: provincia, sexo, edad, población y año
        for provincia, _, _, personas, anio in csv.reader(f, delimiter=";"):
            gente[provincia.zfill(2), int(anio)] += entero(personas)
    return [("poblacion", r, a, n, None) for (r, a), n in gente.items() if 2022 < a < 2036]


def censo_2010_nacional():
    def cuadro(nombre):
        return hojas(f"{CENSO_2010}/Total_pais/{nombre}Total_pais.xls", "verificar/2010")[0]
    for f in cuadro("P1-P_"):
        if r := region(f[0]):
            yield "poblacion", r, 2010, entero(f[2]), None
    yield from de_edades(cuadro("P2-P_"), "00", 2010)
    yield "extranjeros", "00", 2010, *celdas(cuadro("P5-P_"), "Total", 3), edades(cuadro("P2-P_"))[0]
    agua, gas, salud, trabajo = (cuadro(c) for c in ("H2-P_", "H5-P_", "P12-", "P52_"))
    yield "agua", "00", 2010, sum(celdas(agua, "Red pública")), *celdas(agua, "Total")
    yield "gas", "00", 2010, *celdas(gas, "Gas de red"), *celdas(gas, "Total")
    yield "sin_seguro", "00", 2010, sum(celdas(salud, "Total", 5) + celdas(salud, "Total", 6)), *celdas(salud, "Total")
    yield "paro", "00", 2010, *celdas(trabajo, "Total", 4), *celdas(trabajo, "Total", 2)


def censo_2010_por_departamento():
    for codigo in [*MUESTRA, "02001", "02008"]:  # y dos comunas, que en 2010 todavía iban del 1 al 15
        def cuadro(nombre):
            return hojas(f"{CENSO_2010}/{nombre}-D_{int(codigo[:2])}_{int(codigo[2:])}.xls", "verificar/2010")[0]
        c = lugar(codigo, 2010)
        total = edades(cuadro("P2"))[0]
        yield "poblacion", c, 2010, total, None
        yield from de_edades(cuadro("P2"), c, 2010)
        yield "extranjeros", c, 2010, *celdas(cuadro("P5"), "Total", 3), total
        yield "agua", c, 2010, sum(celdas(cuadro("H2"), "Red pública")), *celdas(cuadro("H2"), "Total")
        yield "gas", c, 2010, *celdas(cuadro("H5"), "Gas de red"), *celdas(cuadro("H5"), "Total")


def censo_2001(carpeta, codigo, donde):
    def cuadro(n):
        return hojas(f"{CENSO_2001}/{carpeta}/Datos/{codigo}C{n}.xls", "verificar/2001")[0]
    yield "poblacion", donde, 2001, edades(cuadro(61))[0], None
    yield from de_edades(cuadro(61), donde, 2001)
    agua, salud = cuadro(45), cuadro(63)
    yield "agua", donde, 2001, sum(celdas(agua, "Red pública (agua corriente)")), *celdas(agua, "Total")
    yield "cloacas", donde, 2001, *celdas(agua, "Total", 2), *celdas(agua, "Total")
    yield "sin_seguro", donde, 2001, *celdas(salud, "Total", 3), *celdas(salud, "Total")
    # desde los 25 años; las edades salen tres veces: los dos sexos, varones y mujeres
    estudios = [[f for f in cuadro(78) if str(f[0]).strip() == edad][0]
                for edad in ("25-29", "30-39", "40-49", "50-59", "60-69", "70-79", "80 y más")]
    yield "superior", donde, 2001, sum(suma(f, [8, 10]) for f in estudios), sum(suma(f, [1]) for f in estudios)


def censo_2001_nacional():
    yield from censo_2001("nacionales", "01000", "00")
    gas, nacidos, bienes = (hojas(f"{CENSO_2001}/nacionales/Datos/01000C{n}.xls", "verificar/2001")[0] for n in (47, 64, 411))
    hogares = celdas(gas, "Hogares")[0]
    yield "gas", "00", 2001, celdas(gas, "Gas de red")[0], hogares  # la segunda vez son personas
    yield "extranjeros", "00", 2001, *celdas(nacidos, "Total", 3), *celdas(nacidos, "Total")
    conectados = next(entero(f[1]) for f in bienes if str(f[0]).startswith("Tiene computadora con conexión"))
    yield "internet", "00", 2001, conectados, hogares


def censo_1991():
    """Los cuadros P3-D, edad y lugar de nacimiento. Aquí salen de los microdatos. Cada uno se reconoce por su población."""
    with open(PARTES / "censo1991.csv", encoding="utf-8") as f:
        codigos = {(r["codigo"][:2], int(r["den"])): r["codigo"] for r in csv.DictReader(f) if r["indicador"] == "menores15"}
    for archivo in sorted((CRUDO / "censo1991").glob("poblacion_*91.zip")):
        for _, hoja in libros(archivo):
            if titulo := hoja and re.match(r"Cuadro P3-D\. Provincia d\w+ ([^,]+)", str(hoja[0][0])):
                dos_sexos = hoja[:next(i for i, f in enumerate(hoja) if simple(f[0]) == "varones")]
                total = edades(dos_sexos)[0]
                if c := codigos.get((region(titulo[1]), total)):
                    yield from de_edades(dos_sexos, c, 1991)
                    yield "extranjeros", c, 1991, next(entero(f[5]) for f in hoja if simple(f[0]) == "total"), total


def trabajo_registrado():
    """El informe mensual del trabajo registrado (SIPA), que cuenta personas y no puestos: sueldo promedio e industria."""
    libro = CalamineWorkbook.from_path(str(descargar(f"{TRABAJO}/trabajoregistrado_2609_estadisticas.xlsx",
                                                     "verificar/trabajoregistrado_2609_estadisticas.xlsx")))
    def anual(hoja, *titulos):
        renglones = libro.get_sheet_by_name(hoja).to_python()
        cabecera = next(f for f in renglones if str(f[0]).startswith("Período"))
        columnas = [next(i for i, x in enumerate(cabecera) if str(x).startswith(t)) for t in titulos]
        meses = defaultdict(list)
        for f in renglones:
            if m := re.fullmatch(r"[a-z]{3}-(\d\d)\*?", str(f[0])):  # el asterisco marca los meses provisionales
                meses[2000 + int(m[1])].append([f[c] for c in columnas])
        return {a: [sum(x) / 12 for x in zip(*m)] for a, m in meses.items() if len(m) == 12 and a > 2018}
    for anio, (promedio,) in anual("A.4", "Remuneración promedio").items():
        yield "salario", "00", anio, promedio, 1
    for anio, (industria, total) in anual("A.2.1", "Industrias", "Total").items():
        yield "industria", "00", anio, industria * 1000, total * 1000


def empleo_por_sector():
    """Los puestos y los sueldos de cada departamento, sumando sus sectores. Solo donde la fuente no tapó ninguno."""
    gente, puestos, pagos, tapados = estimaciones(), defaultdict(float), defaultdict(float), set()
    with open(CRUDO / "oede/departamento_series_empleo_y_salarios_mensual_sector_2.csv", encoding="cp1252") as f:
        for r in csv.DictReader(f, delimiter=";"):
            clave = r["id_depto"], int(r["Periodo"][:4])
            if r["Empleo"] == "s.d.":
                tapados.add(clave)
            else:
                puestos[clave] += int(r["Empleo"]) / 12
                pagos[clave] += int(r["Empleo"]) * float(r["Salario"]) / 12
    for (codigo, anio), n in puestos.items():
        if anio < 2026 and (codigo, anio) not in tapados and (c := lugar(codigo, 2022)):
            yield "salario", c, anio, pagos[codigo, anio], n
            if anio > 2021:
                yield "empleo", c, anio, n, gente[c, anio]


INFORMES = f"{INDEC}/Nivel4/Tema/2/41"
anotar("Cuadros del Censo 2022 por departamento", f"{INFORMES}/165", censo_2022_por_departamento())
anotar("Cuadros del Censo 2022, total del país", f"{INFORMES}/165", censo_2022_nacional())
anotar("Cuadros del Censo 2010 por departamento", f"{INFORMES}/135", censo_2010_por_departamento())
anotar("Cuadros del Censo 2010, total del país", f"{INFORMES}/135", censo_2010_nacional())
anotar("Cuadros del Censo 2001 por departamento", f"{INFORMES}/134",
       (cifra for codigo in MUESTRA for cifra in censo_2001("provinciales", codigo, codigo)))
anotar("Cuadros del Censo 2001, total del país", f"{INFORMES}/134", censo_2001_nacional())
anotar("Cuadros del Censo 1991 por departamento", f"{INFORMES}/136", censo_1991())
anotar("Serie de necesidades básicas insatisfechas", f"{INDEC}/Nivel4/Tema/4/47/156", necesidades_basicas())
anotar("Proyecciones de población por provincia", f"{INDEC}/Nivel4/Tema/2/24/85", proyecciones())
anotar("Informe del trabajo registrado (SIPA)",
       "https://www.argentina.gob.ar/trabajo/estadisticas/situacion-y-evolucion-del-trabajo-registrado", trabajo_registrado())
anotar("Empleo por departamento y sector (OEDE)", "https://www.argentina.gob.ar/node/142211", empleo_por_sector())
escribir(PARTES / "segunda_vista.csv", ["vista", "url", "indicador", "lugar", "anio", "num", "den"], filas)
