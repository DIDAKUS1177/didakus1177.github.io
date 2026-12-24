"""Sueldo, puestos de trabajo e industria: el empleo registrado del sector privado, de 2019 a 2025.

Sale de lo que declara cada empleador a la seguridad social, lo publica el observatorio de empleo (OEDE) de la
Secretaría de Trabajo y se cuenta donde se trabaja, no donde se vive. Cada año es el promedio de sus doce meses.
"""
import csv
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CODIGO_NUEVO, codigos, descargar, estimaciones, guardar, provincias, simple
from python_calamine import CalamineWorkbook

ARCHIVOS = "https://www.argentina.gob.ar/sites/default/files"
MENSUAL = f"{ARCHIVOS}/departamento_serie_empleo_remuneraciones_4.xlsx"
SECTORES = f"{ARCHIVOS}/departamento_series_empleo_y_salarios_mensual_sector_2.csv"
SUELDOS = f"{ARCHIVOS}/provinciales_serie_remuneraciones_anual_3.xlsx"
PUESTOS = f"{ARCHIVOS}/provinciales_serie_empleo_anual_3.xlsx"
ANIOS = range(2019, 2026)
INDUSTRIA = "6"
# Las series por provincia parten en dos la de Buenos Aires
REGIONES = {**provincias(), "partidos de gba": "06", "gran buenos aires": "06", "resto de buenos aires": "06"}


def libro(url):
    return CalamineWorkbook.from_path(str(descargar(url, f"oede/{url.split('/')[-1]}")))


def por_mes(hojas):
    """{codigo: {'2025-03': cifra}} de las hojas del libro mensual."""
    tabla = {}
    for hoja in hojas:
        filas = mensual.get_sheet_by_name(hoja).to_python()
        meses = {str(x)[:7]: i for i, x in enumerate(filas[1]) if re.match(r"\d{4}-\d\d", str(x))}
        for f in filas[2:]:
            codigo = str(f[1]).split(".")[0].zfill(5)
            if re.fullmatch(r"\d{5}", codigo) and codigo != "00000":
                # el libro le pone a Lezama el código de Exaltación de la Cruz
                codigo = "06466" if f[0] == "LEZAMA" else CODIGO_NUEVO.get(codigo, codigo)
                assert codigo not in tabla, f"código repetido en {hoja}: {codigo}"
                tabla[codigo] = {mes: f[i] for mes, i in meses.items()}
    return tabla


def anuales(url, hoja, factor=1):
    """[(region, fila, {anio: cifra})] de una serie por provincia; la fila es la provincia o uno de sus sectores."""
    filas = libro(url).get_sheet_by_name(hoja).to_python()
    titulo = next(f for f in filas if str(f[0]).startswith("Provincia") and f[1] != "")
    columnas = {int(x): i for i, x in enumerate(titulo) if isinstance(x, float)}
    region, lista = None, []
    for f in filas[filas.index(titulo) + 1:]:
        if isinstance(f[-1], float):
            region = REGIONES.get(simple(f[0]), region)
            lista.append((region, simple(f[0]), {a: f[i] * factor for a, i in columnas.items()}))
    return lista


mensual = libro(MENSUAL)
puestos, sueldos = por_mes(f"T{n}" for n in range(1, 7)), por_mes(f"T{n}" for n in range(7, 13))
industria = defaultdict(dict)  # con "s.d." la fuente tapa los sectores con menos de tres lugares de trabajo
with open(descargar(SECTORES, f"oede/{SECTORES.split('/')[-1]}"), encoding="cp1252") as f:
    for r in csv.DictReader(f, delimiter=";"):
        if r["id_sec"] == INDUSTRIA and r["Empleo"].isdigit():
            industria[r["id_depto"]][f"{r['Periodo'][:4]}-{r['Periodo'][4:]}"] = int(r["Empleo"])

gente = estimaciones()
valores = []
for codigo in sorted(puestos.keys() & codigos()):
    for anio in ANIOS:
        meses = [f"{anio}-{m:02}" for m in range(1, 13)]
        trabajo, pago = [puestos[codigo][m] for m in meses], [sueldos[codigo][m] for m in meses]
        promedio = sum(trabajo) / 12
        # cada mes pesa por los puestos que tuvo
        valores.append(("salario", codigo, anio, sum(t * p for t, p in zip(trabajo, pago)) / 12, promedio))
        if anio > 2021:  # las estimaciones de población con el Censo 2022 empiezan ahí
            valores.append(("empleo", codigo, anio, promedio, gente[codigo, anio]))
        if all(m in industria[codigo] for m in meses):
            valores.append(("industria", codigo, anio, sum(industria[codigo][m] for m in meses) / 12, promedio))

# Provincias y país: las series propias del OEDE, que sí cuentan el empleo sin lugar fijo
masa, total, fabricas = defaultdict(float), defaultdict(float), defaultdict(float)
empleos = anuales(PUESTOS, "T5", 1000)
*pagos, (ultima, _, sueldo_del_pais) = anuales(SUELDOS, "Total")
assert ultima == "00", "la serie de sueldos ya no termina con el total del país"
for (region, _, trabajo), (otra, _, pago) in zip([e for e in empleos if e[1] in REGIONES], pagos, strict=True):
    assert region == otra, "las dos series no traen las provincias en el mismo orden"
    for anio in ANIOS:
        masa[region, anio] += trabajo[anio] * pago[anio]
        for r in (region, "00"):
            total[r, anio] += trabajo[anio]
for region, sector, trabajo in empleos:
    if sector == "industria":
        for anio in ANIOS:
            for r in (region, "00"):
                fabricas[r, anio] += trabajo[anio]
habitantes = defaultdict(int)
for (codigo, anio), n in gente.items():
    for r in (codigo[:2], "00"):
        habitantes[r, anio] += n
oficiales = [("salario", "00", anio, sueldo_del_pais[anio], SUELDOS) for anio in ANIOS]
oficiales += [("salario", r, anio, m / total[r, anio], SUELDOS) for (r, anio), m in masa.items()]
oficiales += [("industria", r, anio, 100 * n / total[r, anio], PUESTOS) for (r, anio), n in fabricas.items()]
oficiales += [("empleo", r, anio, 100 * n / habitantes[r, anio], PUESTOS) for (r, anio), n in total.items() if anio > 2021]
guardar("empleo", valores, oficiales)
