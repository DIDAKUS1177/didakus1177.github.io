"""Remesas por habitante: Banco de México, cuadro CE166, años completos desde 2013.

Dólares corrientes; el año es la suma de los cuatro trimestres publicados. El cuadro trae nombres
y no claves, así que cada municipio se busca por su nombre dentro del estado.
"""
import csv
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, RAIZ, guardar, numero, poblacion, simple
from python_calamine import CalamineWorkbook

CUADRO = ("https://www.banxico.org.mx/SieInternet/consultarDirectorioInternetAction.do?sector=1"
          "&accion=consultarCuadro&idCuadro={}&locale=es")
# Nombres que Banxico escribe distinto; la clave se comprobó con los nombres del Censo 2010.
DISTINTOS = {
    "05": "coahuila", "15": "estado de mexico", "16": "michoacan", "30": "veracruz",
    "08008": "batopilas", "11014": "dolores hidalgo cuna de la independencia nal", "11037": "silao",
    "14098": "tlaquepaque", "15001": "acambay", "17013": "jonacatepec", "17024": "tlaltizapan",
    "17032": "zacualpan", "19010": "carmen", "20043": "heroica ciudad de juchitan de zaragoza",
    "20208": "san juan mixtepec distr 08", "20209": "san juan mixtepec distr 26",
    "20318": "san pedro mixtepec distr 22", "20319": "san pedro mixtepec distr 26",
    "20334": "villa de tututepec de melchor ocampo", "20459": "santiago chazumba",
    "20549": "tezoatlan de segura y luna", "20566": "zapotitlan del rio", "30105": "medellin",
}


def anuales(cuadro):
    """(nivel, nombre, {año: millones}) por renglón, solo con años de cuatro trimestres."""
    hoja = CalamineWorkbook.from_path(str(CRUDO / f"banxico/{cuadro}.xlsx")).get_sheet_by_index(0).to_python()
    titulos = next(f for f in hoja if str(f[1]).startswith("Ene-Mar"))
    for fila in hoja:
        renglon = re.match(r"\u2003+([●⚬])\u2002(.+)", str(fila[0]))
        if renglon:
            trimestres = defaultdict(list)
            for titulo, celda in zip(titulos[1:], fila[1:]):
                if numero(celda) is not None:
                    trimestres[int(titulo[-4:])].append(numero(celda))
            yield renglon[1], renglon[2], {a: sum(t) for a, t in trimestres.items() if len(t) == 4}


estados, municipios = {}, {}
with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        estados[DISTINTOS.get(r["region"], simple(r["region_nombre"]))] = r["region"]
        municipios[r["region"], DISTINTOS.get(r["codigo"], simple(r["nombre"]))] = r["codigo"]
estados["mexico"] = "15"  # así lo escribe el cuadro municipal

dolares, estado = {}, None
for nivel, nombre, montos in anuales("CE166"):
    if nivel == "●":
        estado = estados[simple(nombre)]
    elif nombre != "No identificado":  # lo que Banxico no pudo asignar solo está en el total del estado
        dolares |= {(municipios[estado, simple(nombre)], anio): m * 1e6 for anio, m in montos.items()}

# Banxico no separa los municipios creados desde 2011: su gente se cuenta en el de origen.
con_dato = {cod for cod, _ in dolares}
gente = poblacion({cod: 9999 for cod in municipios.values() if cod not in con_dato})
estados["total"] = "00"
oficiales = [("remesas_num", estados[simple(nombre)], anio, round(m * 1e6), CUADRO.format("CE100"))
             for _, nombre, montos in anuales("CE100") for anio, m in montos.items()]
guardar("remesas", [("remesas", cod, anio, round(m), gente[cod, anio]) for (cod, anio), m in dolares.items()], oficiales)
