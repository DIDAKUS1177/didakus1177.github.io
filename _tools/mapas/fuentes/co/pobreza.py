"""Medida de pobreza multidimensional municipal de fuente censal, DANE 2018 -> pobreza

El DANE solo publica el porcentaje. El numerador se reconstruye con las personas en hogares
particulares del mismo censo (Cuadro 10V), que es la población sobre la que se calculó.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from censo import BASE, VIVIENDAS
from comun import DANE, bajar, codigo, guardar, hoja

LIBRO = f"{DANE}/investigaciones/condiciones_vida/pobreza/2018/informacion-censal/anexo-censal-pobreza-municipal-2018.xlsx"


def main() -> None:
    personas = {}
    for fila in hoja(bajar(f"{BASE}/{VIVIENDAS}", "dane_censo"), "10V_MPIO"):
        if str(fila[2]).strip() == "Total" and "_" in str(fila[1]):
            personas[codigo(fila[1])] = fila[3]
    valores = [
        ("pobreza", cod, 2018, fila[2] / 100 * personas[cod], personas[cod])
        for fila in hoja(bajar(LIBRO, "dane_pobreza"), "2_IPM Mpio y Dpt")
        if (cod := codigo(fila[0]))
    ]
    guardar("pobreza", valores)


if __name__ == "__main__":
    main()
