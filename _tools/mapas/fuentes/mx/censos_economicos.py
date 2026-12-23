"""Valor agregado censal bruto por habitante: Censos Económicos del INEGI, ediciones 2004 a 2024.

Cada edición describe el año anterior (la de 2024, el año 2023). El INEGI recodificó las cinco con
el mismo clasificador para que se puedan comparar. Montos en millones de pesos corrientes.
"""
import csv
import io
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, INEGI, POSTERIORES, guardar, numero, poblacion

# Nota del cuadro GENNCE24_13: en estos municipios de Chiapas solo se captó una parte de los negocios.
PARCIALES = "008 020 030 034 057 070 080 096 099 107 113".split()

montos, oficiales = [], []
for edicion in (2004, 2009, 2014, 2019, 2024):
    for archivo in sorted((CRUDO / f"censos_economicos/{edicion}").glob("*.zip")):
        with zipfile.ZipFile(archivo) as z:
            nombre = next(n for n in z.namelist() if n.startswith("conjunto_de_datos/") and n.endswith(".csv"))
            with z.open(nombre) as f:
                texto = io.TextIOWrapper(f, encoding="utf-8-sig", newline="")
                cabecera = next(texto)
                # El total de cada municipio tiene vacíos el sector, sus subdivisiones y el tamaño.
                totales = [linea for linea in texto if ",,,,,,,TOTAL DE SECTOR," in linea]
        for r in csv.DictReader([cabecera, *totales]):
            millones = numero(r["A131A"])
            if millones is None:  # vacío: reservado por confidencialidad
                continue
            if r["E04"]:
                montos.append((r["E03"] + r["E04"], edicion - 1, millones * 1e6))
            else:  # total del estado, o del país en el archivo "nac"
                oficiales.append(("valor_agregado_num", r["E03"] or "00", edicion - 1, round(millones * 1e6),
                                  f"{INEGI}/programas/ce/2024/datosabiertos/{archivo.name}"))

primer_anio = {}
for cod, anio, _ in montos:
    primer_anio[cod] = min(anio, primer_anio.get(cod, anio))
gente = poblacion(primer_anio)
# Los municipios posteriores a 2020 entran con población 0: la suya ya está en el de origen.
guardar("censos_economicos",
        [("valor_agregado", cod, anio, round(monto), 0 if cod in POSTERIORES else gente[cod, anio])
         for cod, anio, monto in montos], oficiales,
        [("valor_agregado", f"07{m}", 2023, "El INEGI solo captó una parte de los establecimientos") for m in PARCIALES])
