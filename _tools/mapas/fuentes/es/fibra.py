"""Viviendas con cobertura de fibra óptica hasta el hogar, a 30 de junio (Ministerio para la Transformación Digital).

La serie empieza en 2021, cuando el Ministerio pasó a medir por parcela catastral. Solo publica porcentajes: se
multiplican por las viviendas del Catastro de enero de 2024, que es la base que trae el mismo libro.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, guardar
from descargar import COBERTURA
from python_calamine import CalamineWorkbook

libro = CalamineWorkbook.from_path(CRUDO / "digital/cobertura_2021_2025.xlsx")


def hoja(nombre):
    """Los renglones de una hoja y la columna de la fibra de cada año."""
    titulos, *filas = libro.get_sheet_by_name(nombre).to_python()
    return filas, {int(m[1]): i for i, t in enumerate(titulos) if (m := re.match(r"FTTH\s+\(junio (\d{4})\)", t))}


valores, provincia = [], {}
filas, columnas = hoja("Municipio_%viviendas")
for r in filas:
    provincia[r[1]] = r[2][:2]
    valores += [("fibra", r[2], anio, r[i] * r[5], r[5]) for anio, i in columnas.items()]

filas, columnas = hoja("Provincia_%viviendas")
oficiales = [("fibra", provincia[r[1]], anio, 100 * r[i], COBERTURA) for r in filas for anio, i in columnas.items()]
(pais,), columnas = hoja("Nacional_%viviendas")
oficiales += [("fibra", "00", anio, 100 * pais[i], COBERTURA) for anio, i in columnas.items()]
guardar("fibra", valores, oficiales)
