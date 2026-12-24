"""Personas en pobreza, 2006-2025: estimaciones por modelo del programa SAIPE del Census Bureau.

La oficina solo da por comparables las tasas desde 2006: la encuesta de 2005 dejó por fuera los alojamientos colectivos
y hasta 2004 el modelo salía de otra. https://www.census.gov/programs-surveys/saipe/guidance/comparisons.html
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CENSUS, CRUDO, guardar

valores, oficiales = [], []
for ruta in sorted((CRUDO / "saipe").glob("est??all.txt")):
    anio = 2000 + int(ruta.name[3:5])
    url = f"{CENSUS}/programs-surveys/saipe/datasets/{anio}/{anio}-state-and-county/{ruta.name}"
    for linea in ruta.read_text(encoding="latin-1").splitlines():
        if not (r := re.match(r"(\d\d) +(\d+) +(\d+) +\d+ +\d+ +([\d.]+) ", linea)):
            continue  # Kalawao (Hawái) viene en blanco
        pobres, tasa = int(r[3]), float(r[4])
        if r[2] == "0":
            oficiales.append(("pobreza", r[1], anio, tasa, url))
        else:  # el archivo no trae la población de referencia: sale de la tasa, que tiene un solo decimal
            valores.append(("pobreza", f"{r[1]}{int(r[2]):03d}", anio, pobres, pobres / tasa * 100))
guardar("pobreza", valores, oficiales)
