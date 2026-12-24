"""Cuentas regionales del BEA por habitante: ingreso personal (1970-2025) y producto interno bruto (2001-2025).

El BEA da juntos a varios condados de Virginia con las ciudades independientes que rodean, y a Maui con Kalawao. A cada
uno se le pone la cifra del conjunto, repartida por población para que las sumas de la región salgan bien.
"""
import csv
import io
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, HOY, JUNTOS, guardar, numero, poblacion

URL = "https://apps.bea.gov/regional/zip"
SERIES = {"ingreso": ("CAINC1", "1", 1970), "habitantes": ("CAINC1", "2", 1970), "valor_agregado": ("CAGDP1", "3", 2001)}

tablas = {}
for ind, (tabla, renglon, desde) in SERIES.items():
    with zipfile.ZipFile(CRUDO / f"bea/{tabla}.zip") as z:
        nombre = next(n for n in z.namelist() if n.startswith(f"{tabla}__ALL_AREAS"))
        for r in csv.DictReader(io.StringIO(z.read(nombre).decode("latin-1"))):
            codigo = r["GeoFIPS"].strip(' "')
            # del 91 en adelante son grupos de estados, y las 029 son las divisiones que tenía Alaska en 1970
            if r["LineCode"] == renglon and codigo < "57" and codigo[:3] != "029":
                for anio in range(desde, 2026):
                    if (cifra := numero(r[str(anio)])) is not None:
                        tablas[ind, HOY.get(codigo, codigo), anio] = cifra

gente = poblacion()
valores, oficiales = [], []
for (ind, codigo, anio), miles in tablas.items():
    if ind == "habitantes":
        continue
    habitantes = tablas["habitantes", codigo, anio]
    if codigo.endswith("000"):
        oficiales.append((ind, codigo[:2], anio, miles * 1000 / habitantes, f"{URL}/{SERIES[ind][0]}.zip"))
        continue
    partes = JUNTOS.get(codigo, (codigo,))
    pesos = [gente.get((c, anio), 0) for c in partes] if len(partes) > 1 else [1]
    for c, peso in zip(partes, pesos):
        if peso:
            valores.append((ind, c, anio, miles * 1000 * peso / sum(pesos), habitantes * peso / sum(pesos)))
guardar("bea", valores, oficiales)
