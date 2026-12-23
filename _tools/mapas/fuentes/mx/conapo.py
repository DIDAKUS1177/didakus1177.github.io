"""Población total, de 60 años y más y menor de 15: CONAPO, 1990-2040 a mitad de año."""
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, guardar
from python_calamine import CalamineWorkbook

MUNICIPAL = CRUDO / "conapo/00_Republica_mexicana/00_Republica_mexicana/3_Indicadores_Dem_00_RM.xlsx"
ESTATAL = CRUDO / "conapo/estatal/ConDem50a19_ProyPob20a70/0_Pob_Mitad_1950_2070.xlsx"
URL = "https://conapo.segob.gob.mx/work/models/CONAPO/pry23/DB/ConDem50a19_ProyPob20a70.zip"


def filas(libro):
    """Cada fila de la primera hoja como diccionario, según el encabezado."""
    hoja = iter(CalamineWorkbook.from_path(str(libro)).get_sheet_by_index(0).iter_rows())
    cabecera = next(hoja)
    return (dict(zip(cabecera, f)) for f in hoja)


valores = []
for r in filas(MUNICIPAL):
    cod, anio, total = f"{int(r['CLAVE']):05d}", int(r["AÑO"]), r["POB_MIT_MUN"]
    valores += [("poblacion", cod, anio, total, None),
                ("mayores60", cod, anio, r["POB_60_MAS"], total),
                ("menores15", cod, anio, r["POB_00_14"], total)]

# Cifras oficiales por estado y país: la misma proyección, publicada por edad simple.
edades = defaultdict(lambda: [0, 0, 0])
for r in filas(ESTATAL):
    if 1990 <= r["AÑO"] <= 2040:
        e = edades[f"{int(r['CVE_GEO']):02d}", int(r["AÑO"])]
        e[0] += r["POBLACION"]
        e[1] += r["POBLACION"] if r["EDAD"] >= 60 else 0
        e[2] += r["POBLACION"] if r["EDAD"] < 15 else 0
oficiales = []
for (region, anio), (total, mayores, menores) in edades.items():
    oficiales += [("poblacion", region, anio, total, URL),
                  ("mayores60", region, anio, 100 * mayores / total, URL),
                  ("menores15", region, anio, 100 * menores / total, URL)]
guardar("conapo", valores, oficiales)
