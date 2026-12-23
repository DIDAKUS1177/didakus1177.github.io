"""Matrícula del Ministerio de Educación (datos.gov.co) -> cobertura_media

Cobertura neta en educación media = estudiantes de 15 y 16 años matriculados en media / personas
de esa edad según el DANE. Es la definición del ministerio.

Los datos abiertos no traen 2018, así que ese año queda sin dato. Las cifras oficiales para
comparar salen del libro Cobertura en cifras 2025 del mismo ministerio.
"""

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from comun import PARCIAL, SOCRATA, bajar, codigo, guardar, hoja

MATRICULA = f"{SOCRATA}/ngw5-c5nw.json"
MINISTERIO = "https://www.mineducacion.gov.co/1780"
MUNICIPIOS = f"{MINISTERIO}/articles-350799_recurso_16.xlsb"
PAIS = f"{MINISTERIO}/articles-350799_recurso_15.xlsm"
PRIMERO = 2015  # el libro del ministerio, contra el que se comparan los datos, empieza ese año

# Grados 10 a 13, ciclos 5 y 6 de adultos y formación complementaria de las escuelas normales
MEDIA = {"10", "11", "12", "13", "25", "26", "41", "42", "43", "44", "45"}


def jovenes() -> dict:
    """{(código, año): personas de 15 y 16 años}, con Mapiripana aparte mientras existió."""
    with (PARCIAL / "edades.csv").open(encoding="utf-8") as f:
        return {(r["codigo"], int(r["anio"])): int(r["e15_16"]) for r in csv.DictReader(f)}


def matricula(departamentos) -> dict:
    """{(código, año): estudiantes de 15 y 16 años en media}. Un cero es un municipio que sí reportó."""
    total = defaultdict(int)
    for dep in departamentos:
        consulta = {
            "$select": "anno_inf,cod_dane_municipio,codigo_grado,sum(total_matricula) as alumnos",
            "$where": f"cod_dane_departamento in('{dep}','{int(dep)}') and edad in('15','16') and anno_inf>='{PRIMERO}'",
            "$group": "anno_inf,cod_dane_municipio,codigo_grado",
            "$order": "anno_inf,cod_dane_municipio,codigo_grado",
            "$limit": 100000,
        }
        ruta = bajar(MATRICULA, "datosgov_matricula", f"{dep}.json", params=consulta)
        for f in json.loads(ruta.read_text(encoding="utf-8")):
            alumnos = int(f["alumnos"]) if f["codigo_grado"] in MEDIA else 0
            total[codigo(f["cod_dane_municipio"]), int(f["anno_inf"])] += alumnos
    return total


def oficiales():
    """Departamentos y país como los publica el ministerio."""
    filas = [f for f in hoja(bajar(MUNICIPIOS, "men_cobertura"), "7COB NETA") if isinstance(f[3], float)]
    codigos = {f[0]: codigo(f[2])[:2] for f in filas if codigo(f[2])}
    for f in filas:
        if f[1] == "DEPARTAMENTO":
            yield "cobertura_media", "departamento", codigos[f[0]], int(f[3]), round(100 * f[7], 4), MUNICIPIOS
    for f in hoja(bajar(PAIS, "men_cobertura"), "8 COB NETA"):
        if f[1] == "COLOMBIA":
            yield "cobertura_media", "pais", "00", int(f[2]), round(100 * f[6], 4), PAIS


def main() -> None:
    poblacion = jovenes()
    alumnos = matricula(sorted({cod[:2] for cod, _ in poblacion}))
    sobran = sorted(k for k in alumnos if k not in poblacion)
    print("con matrícula y sin población del DANE ese año, quedan fuera:", sobran)
    valores = [("cobertura_media", *k, n, poblacion[k]) for k, n in alumnos.items() if k in poblacion]
    guardar("educacion", valores, oficiales())


if __name__ == "__main__":
    main()
