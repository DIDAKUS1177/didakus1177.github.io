"""Dinero del municipio, ingresos propios y predial: finanzas públicas municipales del INEGI (EFIPEM), 1989-2025.

Pesos corrientes tal como los reporta cada municipio. Un concepto que el municipio no reportó
no aparece en la fuente, y aquí tampoco: no se sabe si fue cero o si faltó desglosarlo.
"""
import csv
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import CRUDO, INEGI, POSTERIORES, guardar, poblacion

PROPIOS = ("Impuestos", "Contribuciones de Mejoras", "Derechos", "Productos", "Aprovechamientos")
# La fuente los suma al total de ingresos, pero son deuda y saldos del año anterior: aquí se restan.
NO_ES_INGRESO = ("Financiamiento", "Disponibilidad inicial")
# Años en los que los aprovechamientos de la mayoría de los municipios de un estado se disparan y luego vuelven a
# su nivel (en Oaxaca pasan de 48 a 752 millones y las participaciones caen a un tercio): serían transferencias.
MAL_CLASIFICADOS = {("20", 2001), ("32", 1991), ("06", 1998), ("06", 1999)}
CONSULTA = ("https://www.inegi.org.mx/sistemas/olap/proyectos/bd/continuas/finanzaspublicas/"
            "fpmun.asp?s=est&c=11289&proy=efipem_fmun")


def leer(carpeta):
    return (f"read_csv('{(CRUDO / 'efipem' / carpeta / 'conjunto_de_datos').as_posix()}/*.csv', "
            "header = true, all_varchar = true)")


con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")
montos = con.execute(f"""
    WITH ingresos AS (
        SELECT CAST(ANIO AS INT) AS anio, CVEGEO AS cod, CATEGORIA AS nivel, DESCRIPCION_CATEGORIA AS concepto,
               CAST(VALOR AS DOUBLE) AS pesos
        FROM {leer('municipal')} WHERE TEMA = 'Ingresos')
    SELECT anio, cod,
           sum(pesos) FILTER (nivel = 'Partida Genérica' AND concepto = 'Impuesto predial') AS predial,
           sum(pesos) FILTER (nivel = 'Capítulo' AND concepto IN {PROPIOS}) AS propios,
           sum(pesos) FILTER (nivel = 'Tema')
             - coalesce(sum(pesos) FILTER (nivel = 'Capítulo' AND concepto IN {NO_ES_INGRESO}), 0) AS dinero
    FROM ingresos GROUP BY 1, 2 ORDER BY 1, 2""").fetchall()

primer_anio = {}
for anio, cod, *_ in montos:
    primer_anio.setdefault(cod, anio)
primer_anio["32057"] = 2000  # Trancoso se creó en 1999, aunque la fuente trae filas suyas de 1989 a 1991
gente = poblacion(primer_anio)

valores = []
for anio, cod, predial, propios, dinero in montos:
    if anio >= 1990:  # CONAPO empieza en 1990
        personas = 0 if cod in POSTERIORES else gente[cod, anio]
        valores.append(("dinero", cod, anio, dinero, personas))
        if predial is not None:
            valores.append(("predial", cod, anio, predial, personas))
    # Los municipios posteriores a 2020 se suman al de origen aunque no reporten ingresos propios: su dinero sí cuenta.
    if propios is not None or cod in POSTERIORES:
        valores.append(("propios", cod, anio, propios or 0, dinero))

# Totales publicados en la consulta interactiva: país por año y estados en 2025.
publicado = {}
for nombre in ("ingresos_por_anio", "ingresos_por_lugar_2025"):
    with open(CRUDO / "efipem/consulta" / f"{nombre}.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            lugar = ("00", int(r["columna"])) if nombre.endswith("anio") else (r["columna"], 2025)
            if len(lugar[0]) == 2:
                publicado.setdefault(lugar, {})[r["concepto"]] = float(r["pesos"])
oficiales = []
for (region, anio), c in publicado.items():
    dinero = c["Ingresos"] - sum(c.get(p, 0) for p in NO_ES_INGRESO)
    oficiales.append(("propios", region, anio, 100 * sum(c.get(p, 0) for p in PROPIOS) / dinero, CONSULTA))
    if anio >= 1990:
        oficiales += [("dinero_num", region, anio, dinero, CONSULTA),
                      ("predial_num", region, anio, c["Impuesto predial"], CONSULTA)]
# En la Ciudad de México cobra el gobierno central, no las alcaldías: solo hay dato para todo el estado.
CDMX = f"{INEGI}/programas/finanzas/datosabiertos/conjunto_de_datos_efipem_cdmx_csv.zip"
oficiales += [("predial_num", "09", anio, pesos, CDMX) for anio, pesos in con.execute(f"""
    SELECT CAST(ANIO AS INT) AS a, CAST(VALOR AS DOUBLE) FROM {leer('cdmx')}
    WHERE CATEGORIA = 'Partida Genérica' AND DESCRIPCION_CATEGORIA = 'Impuesto predial' AND a >= 1990""").fetchall()]

dudas = [(ind, cod, anio, "Fila anterior a la creación del municipio, en 1999")
         for ind, cod, anio, *_ in valores if cod == "32057" and anio < 2000]
dudas += [(ind, cod, anio, "Ese año la fuente parece registrar transferencias como aprovechamientos en casi todo el estado")
          for ind, cod, anio, *_ in valores if (cod[:2], anio) in MAL_CLASIFICADOS and ind == "propios"]
guardar("efipem", valores, oficiales, dudas)
