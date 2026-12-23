"""Accesos fijos a internet que publica la CRC en Postdata, cuarto trimestre de cada año -> internet_fijo

El archivo trae los reportes de los proveedores por municipio, estrato, velocidad y tecnología
desde el segundo trimestre de 2017. Aquí se suman por municipio y se dividen entre la población
del DANE.
"""

import json
import sys
from pathlib import Path

import duckdb

sys.path.insert(0, str(Path(__file__).parent))
from comun import SOCRATA, bajar, codigo, escribir, guardar, poblacion

ACCESOS = "https://www.postdata.gov.co/sites/default/files/ACCESOS_INTERNET_FIJO_2_9.csv"
DEPARTAMENTOS = f"{SOCRATA}/wym4-7diu.json"


def main() -> None:
    habitantes, libro = poblacion(), bajar(ACCESOS, "crc_internet")
    accesos = duckdb.execute(
        """select lpad(ID_MUNICIPIO, 5, '0'), ANNO::int, TRIMESTRE::int, sum(ACCESOS::bigint)
           from read_csv(?, delim = ';', header = true, all_varchar = true) group by all order by all""",
        [str(libro)],
    ).fetchall()
    cierres = [(cod, anio, n) for cod, anio, trimestre, n in accesos if trimestre == 4]
    print("accesos sin municipio o con un código que ya no existe:", [c for c in cierres if c[:2] not in habitantes])
    valores = [("internet_fijo", cod, anio, n, habitantes[cod, anio]) for cod, anio, n in cierres if (cod, anio) in habitantes]
    # Penetración por departamento que publica el MinTIC desde finales de 2023, para comparar
    ruta = bajar(DEPARTAMENTOS, "datosgov_internet", "departamental_2023T4_en_adelante.json", params={"$limit": 10000, "$order": "anno,trimestre,codigo_dane_departamento"})
    oficiales = [
        ("internet_fijo", "departamento", codigo(f["codigo_dane_departamento"], 2), f["anno"], round(float(f["penetracion"]), 4), DEPARTAMENTOS)
        for f in json.loads(ruta.read_text(encoding="utf-8"))
        if f["trimestre"] == "4"
    ]
    guardar("internet_fijo", valores, oficiales)
    # Todos los trimestres, para que sospechosas.py compare cada cierre de año con los de alrededor
    escribir("internet_trimestres.csv", "codigo,anio,trimestre,accesos", accesos)


if __name__ == "__main__":
    main()
