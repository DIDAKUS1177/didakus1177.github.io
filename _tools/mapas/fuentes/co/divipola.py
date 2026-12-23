"""Lista de municipios de Colombia (DIVIPOLA del DANE, publicada en datos.gov.co) -> municipios.csv"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from comun import SALIDA, SOCRATA, bajar, escribir

TIPOS = {"Municipio": "municipio", "Área no municipalizada": "area no municipalizada", "Isla": "isla"}
MENORES = {"de", "del", "la", "las", "los", "el", "y", "e"}


def normal(nombre: str) -> str:
    """'SAN JOSÉ DE LA MONTAÑA' -> 'San José de la Montaña'"""
    palabras = nombre.title().split()
    return " ".join([palabras[0], *(p.lower() if p.lower() in MENORES else p for p in palabras[1:])])


def leer(id_: str, nombre: str, orden: str) -> list[dict]:
    ruta = bajar(f"{SOCRATA}/{id_}.json", "datosgov_divipola", nombre, params={"$limit": 5000, "$order": orden})
    return json.loads(ruta.read_text(encoding="utf-8"))


def main() -> None:
    departamentos = {
        d["codigo_departamento"]: normal(d["nombre_departamento"])
        for d in leer("vcjz-niiq", "departamentos.json", "codigo_departamento")
    }
    filas = []
    for m in leer("gdxc-w37w", "municipios.json", "cod_mpio"):
        lat, lon = (float(m[c].replace(",", ".")) for c in ("latitud", "longitud"))
        # DIVIPOLA no trae la altitud de la cabecera: esa columna queda vacía
        filas.append((m["cod_mpio"], normal(m["nom_mpio"]), m["cod_dpto"], departamentos[m["cod_dpto"]], lat, lon, "", TIPOS[m["tipo_municipio"]]))
    escribir("municipios.csv", "codigo,nombre,region,region_nombre,lat,lon,altitud,tipo", filas, SALIDA)


if __name__ == "__main__":
    main()
