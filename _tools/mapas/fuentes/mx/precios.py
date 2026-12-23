"""precios.csv: promedio anual del INPC, para pasar pesos corrientes a pesos constantes.

Índice general nacional del INEGI, base segunda quincena de julio de 2018 = 100, años con doce meses.
Pesos de 2010 en pesos de 2025 = monto x índice de 2025 / índice de 2010.
Antes de escribir se compara con cifras que el propio INEGI publicó; si algo no cuadra, se detiene.
"""
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, INEGI, PARTES, RAIZ, escribir, texto

MENSUAL = CRUDO / "inpc/mensual/conjunto_de_datos/conjunto_de_datos_inpc_mensual.csv"
URL = f"{INEGI}/programas/inpc/2018a/datosabiertos/conjunto_de_datos_inpc_indicador_mensual_csv.zip"
BOLETIN = f"{INEGI}/saladeprensa/boletines"

meses = {}
with open(MENSUAL, encoding="utf-8") as f:
    for r in csv.DictReader(f):
        if r["CONCEPTO"].endswith("Precios al Consumidor (INPC)"):
            _, mes, anio = r["FECHA"].split("/")
            meses.setdefault(int(anio), {})[int(mes)] = float(r["VALOR"])
indice = {anio: sum(m.values()) / 12 for anio, m in meses.items() if len(m) == 12}
assert sorted(indice) == list(range(2003, max(indice) + 1)), "hay años sin los doce meses"

# Inflación de diciembre a diciembre, tal como salió en el boletín del enero siguiente.
pruebas = [(f"Inflación de diciembre de {a - 1} a diciembre de {a}, en %",
            100 * (meses[a][12] / meses[a - 1][12] - 1), publicada, f"{BOLETIN}/{boletin}", 0.005)
           for a, publicada, boletin in ((2022, 7.82, "2023/inpc_2q/inpc_2q2023_01.pdf"),
                                         (2023, 4.66, "2024/inpc_2q/inpc_2q2024_01.pdf"),
                                         (2024, 4.21, "2025/inpc/inpc_2q2025_01.pdf"),
                                         (2025, 3.69, "2026/inpc/inpc_2q2026_01.pdf"))]
# Ingreso trimestral por hogar (ENIGH) que el INEGI volvió a publicar en pesos de otra edición.
pruebas += [(f"Ingreso por hogar de {de}, {pesos:,} pesos, en pesos de {a}",
             pesos * indice[a] / indice[de], publicado, f"{BOLETIN}/{boletin}", 1)
            for de, a, pesos, publicado, boletin in ((2020, 2022, 50309, 57370, "2023/ENIGH/ENIGH2022.pdf"),
                                                     (2020, 2024, 50309, 63400, "2025/enigh/ENIGH2024_RR.pdf"),
                                                     (2022, 2024, 63695, 70391, "2025/enigh/ENIGH2024_RR.pdf"))]
for prueba, calculado, publicado, _, tolerancia in pruebas:
    assert abs(calculado - publicado) <= tolerancia, f"no coincide: {prueba}"

escribir(RAIZ / "precios.csv", ["anio", "indice", "url"], ((a, texto(i), URL) for a, i in sorted(indice.items())))
escribir(PARTES / "precios_pruebas.csv", ["prueba", "calculado", "publicado", "url"],
         ((p, texto(c), texto(v), url) for p, c, v, url, _ in pruebas))
print(f"precios: {len(indice)} años, {len(pruebas)} pruebas")
