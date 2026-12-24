"""precios.csv: promedio anual del IPC nacional, para pasar pesos corrientes a pesos constantes.

Índice del INDEC, base diciembre de 2016 = 100, años con doce meses. No hay un índice nacional anterior que sirva: el
oficial estuvo intervenido entre 2007 y 2015. Antes de escribir se compara con la inflación que el INDEC informó cada
enero; si algo no cuadra, se detiene.
"""
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import INDEC, PARTES, RAIZ, descargar, escribir, texto

URL = f"{INDEC}/ftp/cuadros/economia/serie_ipc_divisiones.csv"
# Inflación de diciembre a diciembre, leída en el informe técnico del enero siguiente
INFORMES = {
    2017: (24.8, "ipc_01_18"), 2018: (47.6, "ipc_01_19"), 2019: (53.8, "ipc_01_20578B3E8357"),
    2020: (36.1, "ipc_01_21CD878A2A5B"), 2021: (50.9, "ipc_01_2209A10232C4"), 2022: (94.8, "ipc_01_23891D383E4F"),
    2023: (211.4, "ipc_01_24DBD5D8158C"), 2024: (117.8, "ipc_01_2517A7124C09"), 2025: (31.5, "ipc_01_266741F036E8"),
}

meses = {}
with open(descargar(URL, "ipc/serie_ipc_divisiones.csv"), encoding="cp1252") as f:
    for r in csv.DictReader(f, delimiter=";"):
        if r["Descripcion"] == "NIVEL GENERAL" and r["Region"] == "Nacional":
            meses.setdefault(int(r["Periodo"][:4]), {})[int(r["Periodo"][4:])] = float(r["Indice_IPC"].replace(",", "."))
indice = {anio: sum(m.values()) / 12 for anio, m in meses.items() if len(m) == 12}
assert sorted(indice) == list(range(2017, max(indice) + 1)), "hay años sin los doce meses"

pruebas = [(f"Inflación de diciembre de {a - 1} a diciembre de {a}, en %", 100 * (meses[a][12] / meses[a - 1][12] - 1),
            publicada, f"{INDEC}/uploads/informesdeprensa/{informe}.pdf") for a, (publicada, informe) in INFORMES.items()]
for prueba, calculado, publicado, _ in pruebas:
    assert abs(calculado - publicado) <= 0.05, f"no coincide: {prueba}"

escribir(RAIZ / "precios.csv", ["anio", "indice", "url"], ((a, texto(i), URL) for a, i in sorted(indice.items())))
escribir(PARTES / "precios_pruebas.csv", ["prueba", "calculado", "publicado", "url"],
         ((p, texto(c), texto(v), url) for p, c, v, url in pruebas))
print(f"precios: {len(indice)} años, {len(pruebas)} pruebas")
