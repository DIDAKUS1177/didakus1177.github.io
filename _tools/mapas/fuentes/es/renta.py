"""Renta neta por persona, pobreza relativa y hogares de una sola persona, del Atlas de Distribución de Renta (INE).

El Atlas publica promedios y porcentajes ya hechos: se multiplican por la población, o por los hogares, que él mismo da.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import guardar, pagina_ine, px

NETA, UNIDAD = "Renta neta media por persona", "Media de la renta por unidad de consumo"
POBREZA = "Población con ingresos por unidad de consumo por debajo 60% de la mediana"
HOGAR, SOLOS, GENTE = "Tamaño medio del hogar", "Porcentaje de hogares unipersonales", "Población"
# Indicador: (tabla por municipios, tabla por provincias, renglón, base)
CUADROS = {"ingreso": (30824, 53689, NETA, "personas"), "pobreza": (30829, 53694, POBREZA, "personas"),
           "solos": (30832, 53776, SOLOS, "hogares")}
# Hasta 2019 el porcentaje de hogares de una persona venía recortado: cada año, unos 600 municipios salían con el mismo tope.
DESDE = {"solos": 2020}
# En Navarra, la renta de 2020 de los municipios de menos de 2.000 habitantes es la de un grupo: 158 de los 223 repiten la de otro.
MINIMO = {("31", 2020): 2000}


def cuadro(tabla):
    """{(renglón, lugar, año): valor}, sin distritos ni secciones censales y para los dos sexos juntos."""
    categorias, codigos, a = px(tabla)
    lugares, *_, renglones, anios = categorias
    if a.ndim == 4:
        a = a[:, 0]
    return {(renglon, cod, int(anio)): a[i, j, k]
            for i, cod in enumerate(codigos[lugares]) if len(cod) <= 5
            for j, renglon in enumerate(categorias[renglones])
            for k, anio in enumerate(categorias[anios]) if a[i, j, k] == a[i, j, k]}


tablas = {t: cuadro(t) for par in CUADROS.values() for t in par[:2]}
demografia = tablas[30832]
con_unidad = {(cod[:2], anio) for r, cod, anio in tablas[30824] if r == UNIDAD and len(cod) == 5}


def es_promedio(cod, anio):
    """Con menos de 100 habitantes el INE pone el promedio de la comarca; ahí no publica la renta por unidad de consumo.

    Álava hasta 2019 y Navarra hasta 2020 no la tienen en ningún municipio, y entonces decide la población."""
    if (cod[:2], anio) in con_unidad:
        return (UNIDAD, cod, anio) not in tablas[30824]
    return demografia.get((GENTE, cod, anio), 0) < MINIMO.get((cod[:2], anio), 100)


valores, oficiales = [], []
for ind, (por_municipio, por_provincia, renglon, base) in CUADROS.items():
    for (r, cod, anio), valor in tablas[por_municipio].items():
        if r != renglon or anio < DESDE.get(ind, 0):
            continue
        if ind == "ingreso" and es_promedio(cod, anio):
            continue
        den = demografia.get((GENTE, cod, anio))
        if den and base == "hogares":
            den /= demografia[HOGAR, cod, anio]
        if den:
            valores.append((ind, cod, anio, valor * den / (1 if ind == "ingreso" else 100), den))
    oficiales += [(ind, cod.replace("CA00", "00"), anio, valor, pagina_ine(por_provincia))
                  for (r, cod, anio), valor in tablas[por_provincia].items()
                  if r == renglon and anio >= DESDE.get(ind, 0) and (cod == "CA00" or len(cod) == 2)]
guardar("renta", valores, oficiales)
