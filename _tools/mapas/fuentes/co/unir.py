"""Junta lo que dejó cada fuente -> valores.csv, oficiales.csv, catalogo.json y sospechosas.csv

    python unir.py           junta las tablas que ya están en crudo/_parcial/
    python unir.py --todo    antes rehace cada fuente desde sus archivos (baja los que falten)
"""

import csv
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from catalogo import CATALOGO
from comun import PARCIAL, SALIDA, escribir

# poblacion va antes que las demás porque es el denominador de varias
FUENTES = ["divipola", "poblacion", "valor_agregado", "censo", "pobreza", "internet_fijo", "educacion", "precios"]
ORDEN = [ficha["id"] for ficha in CATALOGO]
CAMPOS = """id tipo factor anios nombre_es nombre_en que_es_es que_es_en unidad_es unidad_en
fuente url_pagina url_archivo url_otros edicion licencia advertencias""".split()


def correr(script: str) -> None:
    """Cada script va en su propio proceso para devolver la memoria al terminar."""
    print(f"== {script}")
    subprocess.run([sys.executable, "-X", "utf8", "-I", str(Path(__file__).with_name(f"{script}.py"))], check=True)


def juntar(tabla: str) -> list[list[str]]:
    filas = []
    for ruta in (PARCIAL / f"{tabla}_{fuente}.csv" for fuente in FUENTES):
        if ruta.exists():
            with ruta.open(encoding="utf-8", newline="") as f:
                filas += list(csv.reader(f))[1:]
    return sorted(filas, key=lambda fila: (ORDEN.index(fila[0]), *fila[1:4]))


def revisar(valores: list, municipios: set) -> None:
    """Se detiene si algo no cumple el formato acordado."""
    tipos = {ficha["id"]: ficha["tipo"] for ficha in CATALOGO}
    assert {v[0] for v in valores} == set(tipos), "hay indicadores sin datos o sin ficha"
    assert len({tuple(v[:3]) for v in valores}) == len(valores), "hay filas repetidas"
    for indicador, cod, anio, num, den in valores:
        assert cod in municipios, f"código fuera de municipios.csv: {cod}"
        assert float(num) >= 0, f"numerador negativo: {indicador} {cod} {anio}"
        assert den == "" if tipos[indicador] == "conteo" else float(den) > 0, f"denominador: {indicador} {cod} {anio}"


def main() -> None:
    if "--todo" in sys.argv:
        for fuente in FUENTES:
            correr(fuente)
    valores, oficiales = juntar("valores"), juntar("oficiales")
    with (SALIDA / "municipios.csv").open(encoding="utf-8") as f:
        revisar(valores, {m["codigo"] for m in csv.DictReader(f)})
    escribir("valores.csv", "indicador,codigo,anio,num,den", valores, SALIDA)
    escribir("oficiales.csv", "indicador,nivel,region,anio,valor,url", oficiales, SALIDA)
    fichas = []
    for ficha in CATALOGO:
        ficha = {"url_otros": []} | ficha | {"anios": sorted({int(v[2]) for v in valores if v[0] == ficha["id"]})}
        fichas.append({campo: ficha[campo] for campo in CAMPOS})
    (SALIDA / "catalogo.json").write_text(json.dumps(fichas, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    print(f"catalogo.json: {len(fichas)} indicadores")
    correr("sospechosas")


if __name__ == "__main__":
    main()
