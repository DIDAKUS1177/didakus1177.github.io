"""Une lo que aporta cada fuente: valores.csv, oficiales.csv y sospechosas.csv.

Las filas sospechosas se quedan en valores.csv; sospechosas.csv las repite con el motivo y en `quitar` dice si la cifra no
puede ser cierta ("si") o si es rara pero posible ("no").
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import PARTES, RAIZ

FUENTES = "poblacion", "edades", "renta", "censo", "paro", "fibra", "turisticas", "deuda", "hacienda"
# Condición sobre la tabla serie, motivo y quitar. `menor` y `mayor` son la menor y la mayor de las cifras del año anterior y el
# siguiente con dato; en los extremos de la serie, de los dos años más cercanos. `habitual` es la mediana del municipio en toda la
# serie, y `veces` compara con el municipio mediano del año.
# Dos años malos seguidos se tapan uno al otro y hay que compararlos con lo habitual. Un IBI que empezó bajo y fue subiendo no entra.
BAJON = "indicador = 'predial' AND num > 0 AND valor < habitual / 5 AND (valor < 10 OR valor < greatest(antes, antes2) / 5)"
REGLAS = (
    ("indicador = 'poblacion' AND NOT extremo AND mayor >= 100 AND num < 0.65 * least(greatest(antes, antes2), greatest(despues, despues2))",
     "Cae más de un tercio y vuelve enseguida a lo de antes", "si"),
    ("indicador = 'poblacion' AND num >= 1000 AND (num > 1.35 * greatest(antes, antes2) OR num < 0.65 * least(antes, antes2))",
     "Cambia más de un 35 % en un año", "no"),
    ("indicador = 'paro' AND valor > 1",
     "Más parados que gente en edad de trabajar, que se cuenta a 1 de enero", "si"),
    ("indicador = 'paro' AND valor BETWEEN 0.5 AND 1",
     "Más de la mitad de la gente en edad de trabajar: son muy pocos vecinos", "no"),
    ("indicador = 'ingreso' AND NOT extremo AND (valor > 1.5 * mayor OR valor < menor / 1.5)",
     "Sube o baja un tercio o más y vuelve: en un municipio pequeño basta el año de unos pocos vecinos", "no"),
    ("indicador = 'pobreza' AND NOT extremo AND (valor > mayor + 0.12 OR valor < menor - 0.12)",
     "Se aparta más de 12 puntos de los dos años vecinos", "no"),
    ("indicador = 'superior' AND den >= 3000 AND abs(valor - antes) > 0.04",
     "Cambia más de cuatro puntos en un año: se actualizó el registro, no los estudios de la gente", "no"),
    ("indicador = 'fibra' AND antes IS NOT NULL AND valor < menor - 0.25",
     "Cae más de 25 puntos, y la fibra tendida no desaparece", "si"),
    ("indicador = 'fibra' AND NOT extremo AND valor < antes - 0.25 AND valor >= menor - 0.25",
     "Cae más de 25 puntos y ahí sigue: la fuente corrigió la medida", "no"),
    ("indicador = 'deuda' AND NOT extremo AND menor > 300 AND mayor < 1.5 * menor AND valor < menor / 5",
     "La deuda casi desaparece un año y vuelve al siguiente", "si"),
    ("indicador = 'deuda' AND valor > 5000",
     "Más de 5.000 euros por habitante", "no"),
    ("indicador = 'propios' AND valor NOT BETWEEN 0 AND 1",
     "Devolvió más ingresos de los que cobró", "si"),
    ("indicador = 'dinero' AND NOT extremo AND valor > 3 * mayor",
     "Más del triple de los años vecinos: una subvención, una venta o una licencia grande", "no"),
    ("indicador IN ('predial', 'dinero') AND num > 0 AND num < 1 AND den > 100",
     "Menos de un euro en total con más de 100 habitantes: es un relleno, no un cobro", "si"),
    ("indicador = 'predial' AND num > 0 AND valor < menor / 5 AND (NOT extremo OR valor < 25)",
     "Menos de la quinta parte de lo de otros años: el recibo quedó en otra cuenta o en otro año", "si"),
    (f"{BAJON} AND (den > 100 OR valor < greatest(1, habitual / 10))",
     "Menos de la quinta parte de lo de otros años: el recibo quedó en otra cuenta o en otro año", "si"),
    (f"{BAJON} AND den <= 100 AND valor >= greatest(1, habitual / 10)",
     "Menos de la quinta parte de lo habitual, en un municipio de menos de 100 habitantes", "no"),
    ("indicador = 'predial' AND NOT extremo AND valor BETWEEN menor / 5 AND menor / 3",
     "Menos de la tercera parte de los años vecinos: parte del recibo pasó a otro año", "no"),
    ("indicador = 'predial' AND NOT extremo AND valor > 3 * mayor",
     "Más del triple de los años vecinos: suele ser el cobro de varios años juntos", "no"),
    ("indicador IN ('dinero', 'predial') AND veces > 10",
     "Más de diez veces lo del municipio mediano: muy pocos vecinos y una central, un parque eólico o una obra grande", "no"),
)


def partes(sufijo=""):
    rutas = ", ".join(f"'{(PARTES / f'{f}{sufijo}.csv').as_posix()}'" for f in FUENTES)
    return f"read_csv([{rutas}], header = true, all_varchar = true)"


def copiar(consulta, archivo):
    con.execute(f"COPY ({consulta}) TO '{(RAIZ / archivo).as_posix()}' (HEADER, DELIMITER ',')")


con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")
con.execute(f"CREATE TABLE valores AS SELECT indicador, codigo, CAST(anio AS INT) AS anio, num, den FROM {partes()}")
copiar("SELECT * FROM valores ORDER BY indicador, codigo, anio", "valores.csv")
copiar(f"SELECT * FROM {partes('_oficiales')} ORDER BY indicador, nivel, region, CAST(anio AS INT)", "oficiales.csv")

# Las edades y el lugar de nacimiento no cambian de golpe y no tienen reglas; la población, desde 1996: los censos traen sus dudas.
con.execute("""CREATE TABLE serie AS
    SELECT *, antes IS NULL OR despues IS NULL AS extremo,
           CASE WHEN antes IS NULL THEN least(despues, despues2) WHEN despues IS NULL THEN least(antes, antes2)
                ELSE least(antes, despues) END AS menor,
           CASE WHEN antes IS NULL THEN greatest(despues, despues2) WHEN despues IS NULL THEN greatest(antes, antes2)
                ELSE greatest(antes, despues) END AS mayor
    FROM (SELECT *, lag(valor) OVER serie AS antes, lag(valor, 2) OVER serie AS antes2,
                 lead(valor) OVER serie AS despues, lead(valor, 2) OVER serie AS despues2,
                 median(valor) OVER (PARTITION BY indicador, codigo) AS habitual,
                 valor / nullif(median(valor) OVER (PARTITION BY indicador, anio), 0) AS veces
          FROM (SELECT indicador, codigo, anio, CAST(num AS DOUBLE) AS num, CAST(den AS DOUBLE) AS den,
                       CAST(num AS DOUBLE) / coalesce(CAST(den AS DOUBLE), 1) AS valor
                FROM valores
                WHERE indicador NOT IN ('menores15', 'mayores60', 'extranjeros') AND (indicador <> 'poblacion' OR anio >= 1996))
          WINDOW serie AS (PARTITION BY indicador, codigo ORDER BY anio))""")
con.execute(f"CREATE TABLE motivos AS SELECT indicador, codigo, CAST(anio AS INT) AS anio, motivo, quitar FROM {partes('_dudas')}")
for condicion, motivo, quitar in REGLAS:
    con.execute(f"INSERT INTO motivos SELECT indicador, codigo, anio, ?, ? FROM serie WHERE {condicion}", [motivo, quitar])
# Si una fila se quita, se anotan solo los motivos para quitarla ("si" va después de "no").
copiar("""SELECT indicador, codigo, anio, num, den, string_agg(DISTINCT motivo, '; ' ORDER BY motivo) AS motivo, quitar
          FROM (SELECT *, max(quitar) OVER (PARTITION BY indicador, codigo, anio) AS decision FROM motivos)
          JOIN valores USING (indicador, codigo, anio)
          WHERE quitar = decision GROUP BY ALL ORDER BY indicador, codigo, anio""", "sospechosas.csv")

for fila in con.execute("SELECT indicador, quitar, motivo, count(*) FROM motivos GROUP BY ALL ORDER BY 1, 2 DESC, 4 DESC").fetchall():
    print(*fila, sep=" | ")
