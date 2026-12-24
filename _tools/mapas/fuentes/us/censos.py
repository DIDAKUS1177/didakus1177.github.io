"""Nacidos en otro país (censos de 1980, 1990 y 2000) y adultos con título universitario (1990 y 2000).

Salen del cuestionario largo, que contestaba uno de cada seis hogares y que la encuesta ACS reemplazó. La oficina
da por comparables las dos preguntas. En 1980 se preguntaban los años de universidad y no el título.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CENSUS, compendio, guardar

URL = f"{CENSUS}/library/publications/2011/compendia/usa-counties/zip/"
RAZONES = {("extranjeros", 1980): ("POP", "POP640180", "POP600180"), ("extranjeros", 1990): ("POP", "POP640190", "POP600190"),
           ("extranjeros", 2000): ("POP", "POP640200", "POP600200"), ("superior", 1990): ("EDU", "EDU680190", "EDU600190"),
           ("superior", 2000): ("EDU", "EDU680200", "EDU600200")}

cifras = {}
for grupo in ("POP", "EDU"):
    claves = {c for g, *par in RAZONES.values() for c in par if g == grupo}
    for clave, codigo, valor, marca in compendio(grupo, claves):
        # Prince of Wales-Hyder trae sin marca lo del área vieja, que era más grande
        if codigo.endswith("000") or not marca and codigo != "02198":
            cifras[clave, codigo] = valor

valores, oficiales = [], []
for (ind, anio), (grupo, num, den) in RAZONES.items():
    for (clave, codigo), total in cifras.items():
        if clave == den and codigo.endswith("000"):
            oficiales.append((ind, codigo[:2], anio, 100 * cifras[num, codigo] / total, f"{URL}{grupo}.zip"))
        elif clave == den and total:
            valores.append((ind, codigo, anio, cifras[num, codigo], total))
guardar("censos", valores, oficiales)
