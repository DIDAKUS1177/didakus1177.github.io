"""Población municipal del DANE por edades simples, 1985-2042 -> poblacion, mayores60 y menores15"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from comun import CRUDO, DANE, PARCIAL, bajar, codigo, escribir, guardar, hoja, numero

BASE = f"{DANE}/censo2018/proyecciones-de-poblacion"
MUNICIPAL = [
    ("Municipal/DCD-area-sexo-edad-proypoblacion-Mun-1985-1994.xlsx", "Municipal"),
    ("Municipal/DCD-area-sexo-edad-proypoblacion-Mun-1995-2004.xlsx", "Municipal"),
    ("Municipal/DCD-area-sexo-edad-proypoblacion-Mun-2005-2017_VP.xlsx", "NuevaMpal"),
    ("Municipal/PPED-AreaSexoEdadMun-2018-2042_VP.xlsx", "PobMunicipalxÁreaSexoEdad"),
]
DEPARTAMENTAL = [
    ("Departamental/DCD-area-sexo-edad-proypoblacion-dep-1985-1992.xlsx", "Departamental_1985_1992"),
    ("Departamental/DCD-area-sexo-edad-proypoblacion-dep-1993-2004.xlsx", "Departamental_1993_2004"),
    ("Departamental/DCD-area-sexo-edad-proypoblacion-dep-2005-2017_VP.xlsx", "Departamental_2005-2017"),
    ("Departamental/PPED-AreaSexoEdadDep-2018-2050_VP.xlsx", "PobDepartamentalxÁreaSexoEdad"),
]
NACIONAL = [
    ("Nacional/PPED-AreaSexoEdadNac-1950-2017.xlsx", "Nacional_1950_2017"),
    ("Nacional/PPED-AreaSexoEdadNac-2018-2070.xlsx", "PobNacionalxÁreaSexoEdad"),
]
GRUPOS = {"menores15": (0, 14), "mayores60": (60, 200), "e15_16": (15, 16)}


def leer(archivo: str, nombre_hoja: str, largo: int):
    """Da (código, año, total y grupos de edad) de las filas del total de cada territorio."""
    libro = bajar(f"{BASE}/{archivo}", "dane_poblacion")
    edades, col = {}, {}
    for fila in hoja(libro, nombre_hoja):
        if not edades:  # el encabezado ocupa una o dos filas, según la edición
            for i, celda in enumerate(fila):
                texto = " ".join(str(celda).lower().split())
                if texto in ("año", "área geográfica", "total", "total general"):
                    col[texto] = i
                elif m := re.fullmatch(r"total[_ ](\d+)( .*)?", texto):
                    edades[int(m[1])] = i
            continue
        if str(fila[col["área geográfica"]]).strip() != "Total":
            continue
        # El código y el nombre cambian de lugar entre ediciones: se toma la celda que es un código
        cod = "00" if largo == 0 else next(c for x in reversed(fila[: col["año"]]) if (c := codigo(x, largo)))
        anio, total = int(fila[col["año"]]), fila[col["total general"] if "total general" in col else col["total"]]
        if abs(sum(fila[i] for i in edades.values()) - total) > 0.5:
            print(f"AVISO: las edades no suman el total en {cod} {anio}")
        yield cod, anio, total, {g: sum(fila[i] for e, i in edades.items() if a <= e <= b) for g, (a, b) in GRUPOS.items()}


def main() -> None:
    valores, jovenes, oficiales = [], [], []
    for archivo, nombre_hoja in MUNICIPAL:
        for cod, anio, total, g in leer(archivo, nombre_hoja, 5):
            # Total 0 = el territorio no existía ese año (Nuevo Belén de Bajirá antes de 2024
            # y Mapiripana desde 2020), no una población de cero
            if not total:
                continue
            valores.append(("poblacion", cod, anio, total, None))
            valores.append(("mayores60", cod, anio, g["mayores60"], total))
            valores.append(("menores15", cod, anio, g["menores15"], total))
            jovenes.append((cod, anio, numero(g["e15_16"])))
        print(archivo, len(valores) // 3)
    for nivel, archivos, largo in (("departamento", DEPARTAMENTAL, 2), ("pais", NACIONAL, 0)):
        for archivo, nombre_hoja in archivos:
            for cod, anio, total, g in leer(archivo, nombre_hoja, largo):
                if 1985 <= anio <= 2042:
                    url = f"{BASE}/{archivo}"
                    oficiales.append(("poblacion", nivel, cod, anio, numero(total), url))
                    oficiales += [(i, nivel, cod, anio, round(100 * g[i] / total, 4), url) for i in ("mayores60", "menores15")]
    guardar("poblacion", valores, oficiales)
    escribir("edades.csv", "codigo,anio,e15_16", jovenes)  # lo usa educacion.py


if __name__ == "__main__":
    main()
