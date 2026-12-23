"""El predial y el ICA de Colombia, por municipio y año.

    python recaudo.py <recaudo_municipal.csv>

Toma la tabla que publica el proyecto de recaudo municipal, hecho con el reporte CUIPO de la
Contraloría General de la República, y deja el recaudo del año completo (el cuarto trimestre trae lo
acumulado) en recaudo.csv. A apartadas_recaudo.csv van las cifras que ese proyecto apartó por
imposibles y las de los municipios que en diciembre reportaron menos que en septiembre: como el
recaudo es acumulado, a ese año le falta una parte. Con junio solo no basta, porque muchos corrigen
después lo que reportaron a mitad de año.
"""

from __future__ import annotations

import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median

from limites import DATOS

if __name__ == "__main__":
    series: dict = defaultdict(dict)
    with Path(sys.argv[1]).open(encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["recaudo"] and r["trimestre"] in ("2", "3", "4"):
                series[r["impuesto"], r["cod_mpio"]][r["anio"], r["trimestre"]] = r
    cuenta: Counter = Counter()
    tablas: dict = {"recaudo": [], "apartadas_recaudo": []}
    for (impuesto, municipio), serie in sorted(series.items()):
        cifra = {k: float(r["recaudo"]) for k, r in serie.items() if r["estado"] != "descartada"}
        cierres = [v for (_, trimestre), v in cifra.items() if trimestre == "4"]
        for (anio, trimestre), r in sorted(serie.items()):
            if trimestre != "4":
                continue
            junio, septiembre = (cifra.get((anio, t), 0) for t in "23")
            if r["estado"] == "descartada":
                motivo = "imposible"
            # si el que se sale de lo normal es septiembre y junio no desmiente a diciembre, el error está allá
            elif cifra[anio, "4"] < 0.95 * septiembre and (septiembre < 3 * median(cierres) or cifra[anio, "4"] < 0.95 * junio):
                motivo = "menos que en septiembre"
            else:
                motivo = ""
            tablas["apartadas_recaudo" if motivo else "recaudo"].append((impuesto, municipio, anio, r["recaudo"], r["poblacion"]))
            cuenta[motivo or f"{impuesto} {anio}"] += 1
    for nombre, filas in tablas.items():
        with (DATOS / f"co/{nombre}.csv").open("w", encoding="utf-8", newline="") as s:
            escribe = csv.writer(s)
            escribe.writerow(["indicador", "codigo", "anio", "num", "den"])
            escribe.writerows(filas)
    print(dict(cuenta))
