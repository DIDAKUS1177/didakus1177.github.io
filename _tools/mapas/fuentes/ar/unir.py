"""Une lo que aporta cada fuente: valores.csv, oficiales.csv y sospechosas.csv.

Las filas sospechosas se quedan en valores.csv; sospechosas.csv las repite con el motivo. En la columna quitar, "si"
quiere decir que la cifra no puede ser cierta y "no", que es rara pero pudo pasar.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import PARTES, RAIZ

FUENTES = ("censo1991", "censos", "poblacion", "empleo")
REDES = "indicador IN ('agua', 'cloacas', 'gas')"
# Puntos que un departamento puede apartarse de lo que cambió, entre dos censos, el departamento típico de su provincia
HOLGURA = {"menores15": 7, "mayores60": 4, "extranjeros": 3.5, "superior": 6, "pobreza": 12, "paro": 6, "informal": 20,
           "sin_seguro": 17}
# Condición sobre la tabla contexto, motivo que se escribe y si hay que quitar la cifra. "Anterior" y "siguiente" son
# los del mismo departamento en el dato anterior y en el siguiente. Los porcentajes van en puntos.
REGLAS = (
    ("indicador = 'sin_seguro' AND anio = 1991 AND den < 0.8 * habitantes",
     "El cuadro está incompleto: a más de la quinta parte de la gente le falta la respuesta", "si"),
    ("indicador = 'informal' AND anio = 1991 AND den < 0.05 * habitantes",
     "El cuadro está incompleto: los asalariados que contestaron no llegan al 5 % de la población", "si"),
    (f"{REDES} AND anterior IS NULL AND valor - siguiente >= 20 AND valor - subsiguiente >= 20",
     "Una red no desaparece: está 20 puntos o más por encima de los dos censos siguientes", "si"),
    (f"{REDES} AND anterior - valor >= 20 AND siguiente - valor >= 20",
     "Una red no desaparece para volver: está 20 puntos o más por debajo del censo anterior y del siguiente", "si"),
    (f"{REDES} AND (anterior - valor >= 12 AND siguiente - valor >= 12 OR valor - anterior >= 12 AND valor - siguiente >= 12)",
     "Se aparta 12 puntos o más, hacia el mismo lado, del censo anterior y del siguiente", "no"),
    ("indicador = 'agua' AND anio = 2022 AND anterior - valor >= 15",
     "Baja 15 puntos o más desde 2010: el Censo 2022 sumó la respuesta \"otra procedencia\"", "no"),
    (f"{REDES} AND valor - anterior >= 45",
     "Sube 45 puntos o más de un censo al siguiente", "no"),
    ("abs(cambio - cambio_provincia) > holgura",
     "Cambia mucho más que el resto de su provincia desde el censo anterior", "no"),
    ("indicador = 'poblacion' AND anio = 2010 AND (ritmo - ritmo_anterior > 2.5 AND ritmo - ritmo_siguiente > 2.5 "
     "OR ritmo_anterior - ritmo > 2.5 AND ritmo_siguiente - ritmo > 2.5)",
     "Entre 2001 y 2010 crece a un ritmo muy distinto del que traía y del que siguió", "no"),
    ("indicador = 'poblacion' AND anio = 2023 AND abs(num / num_anterior - 1) > 0.08",
     "La estimación de 2023 se aparta más de 8 % de lo que contó el Censo 2022", "no"),
    ("indicador = 'salario' AND greatest(relativo / relativo_anterior, relativo_anterior / relativo) > 1.6",
     "Comparado con el salario del país, cambia más de 60 % en un año", "no"),
    ("indicador = 'empleo' AND greatest(valor / anterior, anterior / valor) > 2",
     "Los puestos se duplican o caen a menos de la mitad en un año", "no"),
    ("indicador = 'empleo' AND valor > 60",
     "Más de 60 puestos por cada 100 habitantes: se cuentan donde se trabaja", "no"),
    ("indicador = 'industria' AND abs(cambio) >= 20",
     "Cambia 20 puntos o más en un año", "no"),
)


def partes(sufijo=""):
    rutas = ", ".join(f"'{(PARTES / f'{f}{sufijo}.csv').as_posix()}'" for f in FUENTES)
    return f"read_csv([{rutas}], header = true, all_varchar = true)"


def copiar(consulta, archivo):
    con.execute(f"COPY ({consulta}) TO '{(RAIZ / archivo).as_posix()}' (HEADER, DELIMITER ',')")


con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")
con.execute(f"""CREATE TABLE valores AS
    SELECT indicador, codigo, CAST(anio AS INT) AS anio, num AS num_texto, den AS den_texto,
           CAST(num AS DOUBLE) AS num, CAST(den AS DOUBLE) AS den
    FROM {partes()}""")
copiar("SELECT indicador, codigo, anio, num_texto AS num, den_texto AS den FROM valores ORDER BY 1, 2, 3", "valores.csv")
copiar(f"SELECT * FROM {partes('_oficiales')} ORDER BY 1, 2, 3, CAST(anio AS INT)", "oficiales.csv")

con.execute("CREATE TABLE holguras (indicador VARCHAR, holgura DOUBLE)")
con.executemany("INSERT INTO holguras VALUES (?, ?)", list(HOLGURA.items()))
con.execute("""CREATE TABLE contexto AS
    WITH serie AS (
        SELECT v.*, if(indicador = 'salario', 1, 100) * num / den AS valor,
               lag(num) OVER lugar AS num_anterior, lag(anio) OVER lugar AS anio_anterior,
               num / den / (sum(num) OVER anual / sum(den) OVER anual) AS relativo,
               100 * (pow(num / lag(num) OVER lugar, 1 / (anio - lag(anio) OVER lugar)) - 1) AS ritmo
        FROM valores v
        WINDOW lugar AS (PARTITION BY indicador, codigo ORDER BY anio), anual AS (PARTITION BY indicador, anio)),
    vecinos AS (
        SELECT *, lag(valor) OVER lugar AS anterior, lead(valor) OVER lugar AS siguiente, lead(valor, 2) OVER lugar AS subsiguiente,
               lag(relativo) OVER lugar AS relativo_anterior,
               lag(ritmo) OVER lugar AS ritmo_anterior, lead(ritmo) OVER lugar AS ritmo_siguiente,
               valor - lag(valor) OVER lugar AS cambio
        FROM serie WINDOW lugar AS (PARTITION BY indicador, codigo ORDER BY anio))
    SELECT v.*, holgura, p.num AS habitantes,
           median(cambio) OVER (PARTITION BY v.indicador, v.anio, anio_anterior, v.codigo[1:2]) AS cambio_provincia
    FROM vecinos v LEFT JOIN holguras USING (indicador)
    LEFT JOIN valores p ON p.indicador = 'poblacion' AND p.codigo = v.codigo AND p.anio = v.anio""")
con.execute("CREATE TABLE motivos (indicador VARCHAR, codigo VARCHAR, anio INT, motivo VARCHAR, quitar VARCHAR)")
for condicion, motivo, quitar in REGLAS:
    con.execute(f"INSERT INTO motivos SELECT indicador, codigo, anio, ?, ? FROM contexto WHERE {condicion}", [motivo, quitar])
copiar("""SELECT v.indicador, v.codigo, v.anio, any_value(num_texto) AS num, any_value(den_texto) AS den,
                 string_agg(DISTINCT motivo, '; ' ORDER BY motivo) AS motivo, max(quitar) AS quitar
          FROM motivos JOIN valores v USING (indicador, codigo, anio)
          GROUP BY 1, 2, 3 ORDER BY 1, 2, 3""", "sospechosas.csv")

resumen = con.execute("SELECT quitar, indicador, motivo, count(*) FROM motivos GROUP BY ALL ORDER BY 1 DESC, 2, 4 DESC")
for fila in resumen.fetchall():
    print(*fila, sep=" | ")
