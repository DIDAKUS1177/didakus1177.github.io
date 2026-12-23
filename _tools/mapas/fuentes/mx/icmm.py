"""Ingreso corriente de los hogares por municipio: INEGI, ICMM 2020, 2022 y 2024.

El INEGI publica el ingreso promedio TRIMESTRAL por HOGAR. De ahí salen dos indicadores:
  ingreso_hogar  la cifra publicada, pesada por hogares para poder agregar municipios;
  ingreso        la misma dividida entre 3 meses y entre los integrantes del hogar (cálculo propio).
Los hogares e integrantes de cada octubre se interpolan entre el Censo (marzo de 2020) y la
Encuesta Intercensal (octubre de 2025), las dos mediciones municipales del INEGI.
"""
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, INEGI, PARTES, guardar, numero

MESES = {2020: 7, 2022: 31, 2024: 55}  # de marzo de 2020 a octubre de cada año
ENTRE_MEDICIONES = 67                  # de marzo de 2020 a octubre de 2025

with open(PARTES / "hogares.csv", encoding="utf-8") as f:
    medidos = {(r["codigo"], r["anio"]): (int(r["hogares"]), int(r["personas"])) for r in csv.DictReader(f)}

valores, oficiales = [], []
for anio, meses in MESES.items():
    url = f"{INEGI}/investigacion/icmm/datosabiertos/conjunto_de_datos_icmm_{anio}_csv.zip"
    archivo = next((CRUDO / f"icmm/{anio}/conjunto_de_datos").glob("*.csv"))
    with open(archivo, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["est"] != "1":  # 1 es el valor; 2 a 5, error estándar, intervalo y coeficiente de variación
                continue
            ent, mun = int(r.get("cve_ent") or r["ent"]), int(r.get("cve_mun") or r["mun"])
            cod, trimestral = f"{ent:02d}{mun:03d}", numero(r["icpth"])
            if mun == 0:
                oficiales.append(("ingreso_hogar", cod[:2], anio, trimestral, url))
                continue
            antes, despues = medidos[cod, "2020"], medidos[cod, "2025"]
            hogares, personas = (round(a + (d - a) * meses / ENTRE_MEDICIONES) for a, d in zip(antes, despues))
            valores += [("ingreso_hogar", cod, anio, round(trimestral * hogares, 2), hogares),
                        ("ingreso", cod, anio, round(trimestral / 3 * hogares, 2), personas)]
guardar("icmm", valores, oficiales)
