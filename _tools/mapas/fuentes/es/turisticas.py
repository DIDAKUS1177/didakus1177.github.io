"""Viviendas anunciadas para turistas en las plataformas, por cada 100 viviendas del municipio (estadística experimental del INE).

Se mide dos veces al año y los meses cambian (febrero y agosto hasta 2024, mayo y noviembre después), así que cada año es el
promedio de sus dos mediciones; la de noviembre de 2024, tercera de ese año, no entra. La base son las viviendas del Censo 2021.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import division, guardar, pagina_ine, px

MEDICIONES = {a: (f"{a}M02", f"{a}M08") for a in range(2021, 2025)} | {2025: ("2025M05", "2025M11")}

categorias, _, a = px(59525)
censadas = {m[:5]: n for m, n in zip(categorias["Municipio"], a[:, 0])}
_, partidos = division()
valores = []
categorias, codigos, a = px(39363)
for i, cod in enumerate(codigos["Municipios"]):
    # A quien perdió después una parte del municipio, el censo le cuenta también las viviendas de esa parte
    if len(cod) == 5 and censadas.get(cod) and (cod, 2021) not in partidos:
        for anio, meses in MEDICIONES.items():
            anuncios = [a[i, 0, categorias["Periodo"].index(m)] for m in meses]
            if all(n == n for n in anuncios):
                valores.append(("turisticas", cod, anio, sum(anuncios) / 2, censadas[cod]))

# El INE publica el porcentaje sobre las viviendas del Censo 2021 desde agosto de 2023; antes usaba las de 2011
categorias, codigos, a = px(39365)
oficiales = [("turisticas", cod.replace("CA00", "00"), anio, sum(a[i, categorias["Periodo"].index(m)] for m in meses) / 2, pagina_ine(39365))
             for i, cod in enumerate(codigos["Comunidades Autónomas y Provincias"]) if cod == "CA00" or len(cod) == 2
             for anio, meses in MEDICIONES.items() if anio >= 2024]
guardar("turisticas", valores, oficiales)
