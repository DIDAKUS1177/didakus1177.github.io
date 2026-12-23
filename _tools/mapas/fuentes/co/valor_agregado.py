"""Valor agregado municipal del DANE, 2011-2024p -> valor_agregado y primarias

Los libros vienen en miles de millones de pesos corrientes. Aquí se guardan en millones.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from comun import DANE, UNIDOS, bajar, codigo, guardar, hoja, poblacion

MUNICIPAL = f"{DANE}/operaciones/PIB/anex-PIBDep-ValorAgreMuni-2011-2024p.xlsx"
DEPARTAMENTAL = f"{DANE}/operaciones/PIB/anex-PIBDep-Activecono-2025pr.xlsx"
ANIOS = range(2011, 2025)


def departamentos(habitantes: dict):
    """Las dos razones por departamento y para el país con los totales que publica el DANE."""
    libro = bajar(DEPARTAMENTAL, "dane_pib_departamental")
    tabla, titulo, anios = {}, "", {}
    for fila in hoja(libro, "Cuadro 1"):
        inicio = str(fila[0])
        if "precios corrientes" in inicio.lower():
            titulo = inicio.split("\n")[0].strip()
        elif inicio.startswith("Código"):
            anios = {i: int(str(c).strip()[:4]) for i, c in enumerate(fila[2:23], 2)}
        elif (cod := codigo(fila[0], 2)) or fila[1] == "COLOMBIA":
            tabla |= {(titulo, cod or "00", a): fila[i] for i, a in anios.items()}
    for (titulo, cod, anio), total in tabla.items():
        if titulo == "Valor agregado" and anio in ANIOS:
            nivel = "pais" if cod == "00" else "departamento"
            primarias = sum(v for (t, c, a), v in tabla.items() if (c, a) == (cod, anio) and t.startswith(("Agricultura", "Explotación")))
            yield "valor_agregado", nivel, cod, anio, round(total * 1000 / habitantes[cod, anio], 4), DEPARTAMENTAL
            yield "primarias", nivel, cod, anio, round(100 * primarias / total, 4), DEPARTAMENTAL


def main() -> None:
    libro = bajar(MUNICIPAL, "dane_valor_agregado")
    habitantes = poblacion()
    valores = []
    for n, anio in enumerate(ANIOS, 2):  # Cuadro 2 = 2011 ... Cuadro 15 = 2024
        for fila in hoja(libro, f"Cuadro {n}"):
            if cod := codigo(fila[0]):
                primarias, total = fila[4] * 1000, fila[7] * 1000
                # La población ya viene unida: la de Mapiripana está en Barrancominas
                den = habitantes[cod, anio] if cod not in UNIDOS else 0
                valores.append(("valor_agregado", cod, anio, total, den))
                valores.append(("primarias", cod, anio, primarias, total))
    guardar("valor_agregado", valores, departamentos(poblacion("oficiales_poblacion.csv")))


if __name__ == "__main__":
    main()
