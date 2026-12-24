"""Adultos con estudios superiores y ocupados en el campo, del Censo anual de población (INE).

El INE lo publica en dos tablas, una para los municipios de 500 habitantes o más y otra para los de 50 a 500;
de los que no llegan a 50 no hay dato.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import guardar, pagina_ine, px

# Indicador: (tablas por municipios, tabla por provincias, variable, renglones que se suman)
CUADROS = {
    "superior": ((66620, 66623), 66600, "Nivel de estudios",
                 ("Educación superior", "Enseñanzas de formación profesional, artes plásticas y diseño y deportivas de grado superior",
                  "Grados universitarios", "Másteres", "Doctorado")),
    "campo": ((69992, 70002), 69962, "Actividad económica", ("A Agricultura", "Agricultura")),
}


def cuadro(tabla, variable, renglones):
    """[(lugar, año, personas en los renglones pedidos, total)], para los dos sexos y todas las edades."""
    categorias, codigos, a = px(tabla)
    lugares = next(iter(categorias))
    for eje, v in reversed(list(enumerate(categorias))):
        if v in ("Sexo", "Edad"):
            a = a.take(0, eje)
    nombres = categorias[variable]
    elegidos = [i for i, n in enumerate(nombres) if n.startswith(renglones)]
    assert elegidos and nombres[0].startswith("Total")
    return [(cod, int(anio), a[i][elegidos, j].sum(), a[i, 0, j])
            for i, cod in enumerate(codigos[lugares]) for j, anio in enumerate(categorias["Periodo"])]


valores, oficiales = [], []
for ind, (por_municipio, por_provincia, variable, renglones) in CUADROS.items():
    valores += [(ind, *f) for t in por_municipio for f in cuadro(t, variable, renglones)]
    oficiales += [(ind, cod.replace("CA00", "00"), anio, 100 * num / den, pagina_ine(por_provincia))
                  for cod, anio, num, den in cuadro(por_provincia, variable, renglones) if cod == "CA00" or len(cod) == 2]
guardar("censo", valores, oficiales)
