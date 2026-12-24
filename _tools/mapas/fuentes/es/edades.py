"""Menores de 15 años, mayores de 60 y nacidos en otro país.

2003 a 2020   Padrón continuo
desde 2021    Censo anual de población, que lo reemplazó; en los dos años en que coinciden dicen casi lo mismo

Deja además la población de 15 a 64 años, que paro.py usa de base.
"""
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import PARTES, escribir, guardar, pagina_ine, px

MENORES, LABORAL, MAYORES = slice(1, 4), slice(4, 14), slice(13, 22)   # posiciones de los grupos de cinco años; 0 es el total
valores, laboral, publicado = [], [], {}


def anotar(tabla, codigos, anios, edades, nacidos):
    """edades [lugar, edad, año] y nacidos [lugar, (total, fuera), año], de una de las dos fuentes."""
    for i, cod in enumerate(codigos):
        for j, anio in enumerate(anios):
            total = edades[i, 0, j]
            if not total > 0:  # el municipio no existía ese año
                continue
            assert edades[i, 1:, j].sum() == total == nacidos[i, 0, j], (tabla, cod, anio)
            for ind, num in (("menores15", edades[i, MENORES, j].sum()), ("mayores60", edades[i, MAYORES, j].sum()),
                             ("extranjeros", nacidos[i, 1, j])):
                if len(cod) == 5:
                    valores.append((ind, cod, anio, num, total))
                elif cod == "CA00" or len(cod) == 2:
                    publicado[ind, cod.replace("CA00", "00"), anio] = 100 * num / total, pagina_ine(tabla)
            if len(cod) == 5:
                laboral.append((cod, anio, int(edades[i, LABORAL, j].sum())))


categorias, codigos, edades = px(33570)
_, codigos_nacidos, nacidos = px(33573)
nacidos = nacidos[:, [codigos_nacidos["Municipios"].index(c) for c in codigos["Municipios"]]]  # vienen en otro orden
anios = [int(p[-4:]) for p in categorias["Periodo"]]
hasta_2020 = [j for j, a in enumerate(anios) if a <= 2020]
anotar(33570, codigos["Municipios"], [anios[j] for j in hasta_2020], edades[0][:, hasta_2020].swapaxes(1, 2),
       nacidos[0][:, hasta_2020][:, :, [0, 2]].swapaxes(1, 2))

categorias, codigos, censo = px(68536)
anotar(68536, codigos["Municipios"], [int(p) for p in categorias["Periodo"]], censo[:, 0, :, 0], censo[:, 0, 0, [0, 2]])

# Las dos fuentes cuentan a toda la población: la suma de los municipios es la cifra oficial de la provincia y del país.
sumas = defaultdict(lambda: [0, 0])
for ind, cod, anio, num, den in valores:
    for region in ("00", cod[:2]):
        sumas[ind, region, anio][0] += num
        sumas[ind, region, anio][1] += den
oficiales = [(*clave, 100 * num / den, publicado.get(clave, (0, pagina_ine(33573 if clave[0] == "extranjeros" else 33570)))[1])
             for clave, (num, den) in sumas.items()]
for *clave, valor, _ in oficiales:
    assert abs(valor - publicado.get(tuple(clave), (valor,))[0]) < 1e-9, clave

escribir(PARTES / "edad_laboral.csv", ["codigo", "anio", "personas"], laboral)
guardar("edades", valores, oficiales)
