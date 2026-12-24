"""Población de 1991 y de 2022, estimaciones hasta 2035 y edades de 2022, de los cuadros que publica el INDEC.

La de 1991 es la que el mismo INDEC volvió a contar con los límites de 2001. La de 2022 es la del censo completo:
REDATAM solo trae a quienes viven en viviendas particulares (la de 2001 y 2010, que sí está entera, la da censos.py).
"""
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import (ANTARTIDA, CUADROS, ESTIMACIONES, INDEC, PROVINCIAS_2022, censados, edades, entero, estimaciones, guardar, hojas,
                   lugar, simple, tabla_redatam)

CUADRO_1991 = f"{INDEC}/micro_sitios/webcenso/censo2001s2_2/Datos"

valores, oficiales = [], []
paises = defaultdict(lambda: [0, 0])  # (indicador, anio) → suma de las provincias

# 1991: el cuadro trae nombres y no códigos, pero también la población de 2001, que nunca se repite en una provincia
censo2001 = tabla_redatam("censo2001")
de_2001 = {(codigo[:2], f["POB"]): codigo for codigo, f in censo2001.items()}
for region in sorted({codigo[:2] for codigo in censo2001}):
    url = f"{CUADRO_1991}/{'07' if region == '06' else region}000C21.xls"
    for nombre, en_1991, en_2001, *_ in hojas(url, "censo2001")[0]:
        if nombre and en_2001 != "":
            if nombre.strip() == "Total":
                oficiales.append(("poblacion", region, 1991, entero(en_1991), url))
                paises["poblacion", 1991][0] += entero(en_1991)
            elif codigo := lugar(de_2001[region, entero(en_2001)], 1991):
                valores.append(("poblacion", codigo, 1991, entero(en_1991), None))

# 2022: la población es la de todo el censo; en las edades faltan 5 705 personas que dormían en la calle o en refugios
for n, provincia in enumerate(PROVINCIAS_2022, 1):
    url = f"{CUADROS}/c2022_{provincia}_est_c1_{n}.xlsx"
    gente = censados(provincia)
    codigos = {nombre: codigo for codigo, (nombre, _) in gente.items()}
    region = min(gente)[:2]
    valores += [("poblacion", c, 2022, habitantes, None) for codigo, (_, habitantes) in gente.items() if (c := lugar(codigo, 2022))]
    oficiales.append(("poblacion", region, 2022, sum(habitantes for _, habitantes in gente.values()), url))
    paises["poblacion", 2022][0] += oficiales[-1][3]
    url = f"{CUADROS}/c2022_{provincia}_est_c5_{n}.xlsx"
    for hoja in hojas(url, "censo2022"):
        titulo = next(str(f[0]).replace("\xa0", " ") for f in hoja if str(f[0]).startswith("Cuadro"))
        total, menores, mayores = edades(hoja)
        uno = re.match(r"Cuadro 5\.\d+\.\d+\. .*, (?:partido |departamento )?(.+?)\. Total de", titulo)
        for indicador, parte in (("menores15", menores), ("mayores60", mayores)):
            if uno and simple(uno[1]) != "antartida argentina":
                valores.append((indicador, codigos[simple(uno[1])], 2022, parte, total))
            elif not uno:  # el primer cuadro es el de toda la provincia
                oficiales.append((indicador, region, 2022, 100 * parte / total, url))
                paises[indicador, 2022][0] += parte
                paises[indicador, 2022][1] += total

# Desde 2023, estimaciones al 1 de julio, hechas con el Censo 2022 ya corregido por la gente que no alcanzó a contar
provincias = defaultdict(int)
for (codigo, anio), gente in estimaciones().items():
    if anio > 2022:
        if codigo != ANTARTIDA:
            valores.append(("poblacion", codigo, anio, gente, None))
        provincias[codigo[:2], anio] += gente
        paises["poblacion", anio][0] += gente
oficiales += [("poblacion", region, anio, gente, ESTIMACIONES) for (region, anio), gente in provincias.items()]

for (indicador, anio), (num, den) in paises.items():
    url = f"{INDEC}/Nivel4/Tema/2/" + ("41/134" if anio == 1991 else "41/165" if anio == 2022 else "24/119")
    oficiales.append((indicador, "00", anio, 100 * num / den if den else num, url))
guardar("poblacion", valores, oficiales)
