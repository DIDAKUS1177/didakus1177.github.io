"""Censo 2018 del DANE -> agua, internet y analfabetismo

El denominador es el total del cuadro, con los casos "Sin información" adentro, igual que en las
coberturas que publica el DANE (86,4 % en acueducto y 43,4 % en internet).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from comun import DANE, bajar, codigo, guardar, hoja

BASE = f"{DANE}/censo2018/informacion-tecnica"
VIVIENDAS = "VIVIENDAS_Cuadros_CNPV_2018.XLSX"
PERSONAS = "PERSONAS_DEMOGRAFICO_Cuadros_CNPV_2018.xlsx"


def viviendas(nombre_hoja: str, areas: int):
    """Cuadro 8V: (código, indicador, viviendas con el servicio, total de viviendas).

    `areas` es la columna del área; las de los servicios se cuentan a partir de ella.
    """
    for fila in hoja(bajar(f"{BASE}/{VIVIENDAS}", "dane_censo"), nombre_hoja):
        if str(fila[areas]).strip() not in ("Total", "Total municipal", "Total departamental"):
            continue
        cod = "".join(str(c).split("_")[0] for c in fila[:areas]).replace("Total Nacional", "00")
        total = fila[areas + 1]
        for indicador, si in (("agua", areas + 6), ("internet", areas + 19)):
            yield cod, indicador, fila[si], total


def analfabetas(nombre_hoja: str, areas: int, largo: int):
    """Cuadro 16P: (código, indicador, personas que no saben leer y escribir, personas de 15 años y más)."""
    cod = area = None
    for fila in hoja(bajar(f"{BASE}/{PERSONAS}", "dane_censo"), nombre_hoja):
        # El código y el área solo vienen en la primera fila de cada bloque
        territorio = str(fila[areas - 1]).strip() or str(fila[0]).strip()
        if territorio == "Total Nacional":
            cod = "00"
        elif "_" in territorio and (nuevo := codigo(territorio, largo)):
            cod = nuevo
        area = str(fila[areas]).strip() or area
        if cod and area == "Total" and str(fila[areas + 1]).strip() == "De 15 años y más":
            yield cod, "analfabetismo", fila[areas + 10], fila[areas + 2]


def main() -> None:
    municipal = [*viviendas("8V_MPIO", 2), *analfabetas("16PM", 2, 5)]
    departamental = [*viviendas("8V_DPTO", 1), *analfabetas("16PD", 1, 2)]
    guardar(
        "censo",
        [(ind, cod, 2018, num, den) for cod, ind, num, den in municipal if cod != "00"],
        [
            (ind, "pais" if cod == "00" else "departamento", cod, 2018, round(100 * num / den, 4), f"{BASE}/{VIVIENDAS if ind != 'analfabetismo' else PERSONAS}")
            for cod, ind, num, den in departamental
        ],
    )


if __name__ == "__main__":
    main()
