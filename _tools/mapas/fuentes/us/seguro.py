"""Menores de 65 años sin seguro médico, 2008-2024: estimaciones por modelo del programa SAHIE del Census Bureau."""
import csv
import io
import sys
import zipfile
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CENSUS, CRUDO, guardar, numero

URL = f"{CENSUS}/programs-surveys/sahie/datasets/time-series/estimates-acs"
valores, oficiales = [], []
for ruta in sorted((CRUDO / "sahie").glob("sahie-*-csv.zip")):
    pais = Counter()
    with zipfile.ZipFile(ruta) as z, z.open(z.namelist()[0]) as f:
        lineas = io.TextIOWrapper(f, encoding="latin-1")
        campos = next(l for l in lineas if l.startswith("year,")).split(",")
        for r in csv.DictReader(lineas, campos):
            todos = all(r[c].strip() == "0" for c in ("agecat", "racecat", "sexcat", "iprcat"))  # menores de 65, sin más cortes
            base, sin_seguro = numero(r["NIPR"]), numero(r["NUI"])
            if not todos or r["version"].strip() == "Original" or not base:  # 2013 trae también la versión sin corregir
                continue
            if r["geocat"] == "40":
                oficiales.append(("sin_seguro", r["statefips"], r["year"], 100 * sin_seguro / base, f"{URL}/{ruta.name}"))
                pais.update(base=base, sin_seguro=sin_seguro)
            else:
                valores.append(("sin_seguro", r["statefips"] + r["countyfips"], r["year"], sin_seguro, base))
    # el archivo no trae el país, que es la suma de los estados
    oficiales.append(("sin_seguro", "00", ruta.name[6:10], 100 * pais["sin_seguro"] / pais["base"], f"{URL}/{ruta.name}"))
guardar("seguro", valores, oficiales)
