"""Compara la gente que quedó en cada país con la que publica el Banco Mundial para el mismo año.

    python verificar.py

La cuadrícula es de la Comisión Europea y el Banco Mundial arma su serie aparte, así que un país mal recortado o con
la gente del vecino se nota aquí.
"""

from __future__ import annotations

import json
import urllib.request

import numpy as np

from paises import paises
from poblacion import HECHO

API = "https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?date=2025&format=json&per_page=400"
CODIGO = {"KOS": "XKX", "PSX": "PSE", "SAH": "ESH", "SDS": "SSD"}  # así los escribe el Banco Mundial


def por_pais() -> dict[str, float]:
    d = np.load(HECHO / "poblacion.npz")
    suma = np.bincount(d["clave"] % 256, d["personas"], minlength=256)
    return {p.codigo: float(suma[i + 1]) for i, p in enumerate(paises())}


if __name__ == "__main__":
    with urllib.request.urlopen(API, timeout=60) as r:
        banco = {x["countryiso3code"]: x["value"] for x in json.load(r)[1] if x["value"]}
    nuestro = por_pais()
    nombre = {p.codigo: p.es for p in paises()}
    filas = [(c, n, banco[CODIGO.get(c, c)]) for c, n in nuestro.items() if CODIGO.get(c, c) in banco]
    lejos = sorted((abs(n / b - 1), nombre[c], n, b) for c, n, b in filas if abs(n / b - 1) > 0.03)
    print(f"{len(filas)} países comparados; {sum(n for _, n, _ in filas):,.0f} aquí y {sum(b for *_, b in filas):,.0f} en el Banco Mundial")
    print(f"a menos de 1 %: {sum(abs(n / b - 1) < 0.01 for _, n, b in filas)}; a menos de 3 %: {sum(abs(n / b - 1) < 0.03 for _, n, b in filas)}")
    for d, c, n, b in reversed(lejos):
        print(f"  {c:32} {n:>13,.0f}  {b:>13,.0f}  {100 * (n / b - 1):+6.1f} %")
    faltan = sorted(((n, nombre[c]) for c, n in nuestro.items() if CODIGO.get(c, c) not in banco and n >= 1), reverse=True)
    print(f"{len(faltan)} con gente y sin comparar:", ", ".join(f"{c} {n:,.0f}" for n, c in faltan))
