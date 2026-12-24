"""Deuda viva de los ayuntamientos a 31 de diciembre, por habitante (Ministerio de Hacienda). Las cifras vienen en miles de euros."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, guardar, personas
from descargar import DEUDA, HACIENDA
from python_calamine import CalamineWorkbook

gente = personas("padron.csv")
valores, oficiales = [], []
for anio, ruta in DEUDA.items():
    provincia, municipio, importe = (1, 2, 4) if anio == 2011 else (3, 5, 7)
    regiones = {}
    for r in CalamineWorkbook.from_path(CRUDO / f"hacienda/deuda_{anio}.{ruta.rsplit('.')[-1]}").get_sheet_by_index(0).to_python():
        codigo = r[provincia].strip() + r[municipio].strip()
        if codigo.isdigit():
            euros = r[importe] * 1000
            if gente[codigo, anio]:   # los municipios creados durante el año todavía no tienen población
                valores.append(("deuda", codigo, anio, euros, gente[codigo, anio]))
            regiones[codigo[:2]] = regiones.get(codigo[:2], 0) + euros
        elif "TOTAL" in r:   # el del país trae además lo que no se pudo repartir entre municipios
            regiones["00"] = r[importe] * 1000
    oficiales += [("deuda", region, anio, euros / gente[region, anio], HACIENDA + ruta) for region, euros in regiones.items()]
assert len(oficiales) == 53 * len(DEUDA)
guardar("deuda", valores, oficiales)
