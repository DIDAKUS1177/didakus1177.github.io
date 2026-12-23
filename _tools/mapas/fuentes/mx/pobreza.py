"""Pobreza multidimensional por municipio: CONEVAL 2010, 2015 y 2020."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, guardar
from python_calamine import CalamineWorkbook

LIBRO = CRUDO / "coneval/concentrado/Concentrado_indicadores_de_pobreza_2020.xlsx"
URL = ("https://www.coneval.org.mx/Medicion/Documents/Pobreza_municipal/2020/"
       "Concentrado_indicadores_de_pobreza_2020.zip")
COMUNICADO = ("https://www.coneval.org.mx/SalaPrensa/Comunicadosprensa/Documents/2021/"
              "COMUNICADO_009_MEDICION_POBREZA_2020.pdf")
ANIOS = (2010, 2015, 2020)
libro = CalamineWorkbook.from_path(str(LIBRO))


def filas(hoja):
    """Filas de datos: las que empiezan con la clave de una entidad."""
    for f in libro.get_sheet_by_name(hoja).to_python():
        if len(str(f[0])) == 2 and str(f[0]).isdigit():
            yield f


# Municipal: clave en la columna 2; población en 4-6, personas en pobreza en 10-12.
# Donde CONEVAL escribe "n.d." (sin muestra suficiente o municipio nuevo) no se crea fila.
valores = [("pobreza", f[2], anio, f[10 + i], f[4 + i])
           for f in filas("Concentrado municipal") for i, anio in enumerate(ANIOS)
           if isinstance(f[10 + i], float)]

# Estatal: clave en la columna 0; el porcentaje publicado está en 5-7.
oficiales = [("pobreza", f[0], anio, f[5 + i], URL)
             for f in filas("Concentrado estatal") for i, anio in enumerate(ANIOS)]
# El libro no trae total del país; el de 2020 está en el comunicado de la medición nacional.
oficiales.append(("pobreza", "00", 2020, 43.9, COMUNICADO))
guardar("pobreza", valores, oficiales)
