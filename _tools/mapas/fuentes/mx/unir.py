"""Une lo que aporta cada fuente: valores.csv, oficiales.csv y sospechosas.csv.

Las filas sospechosas se quedan en valores.csv; sospechosas.csv las repite con el motivo.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import PARTES, RAIZ

FUENTES = ("conapo", "censo", "icmm", "pobreza", "censos_economicos", "efipem", "remesas")
INGRESO = "indicador IN ('ingreso', 'ingreso_hogar')"
FINANZAS = "indicador IN ('dinero', 'propios', 'predial')"
# Condición sobre la tabla niveles y motivo que se escribe. Un municipio pequeño puede recibir en un año
# cinco veces lo de siempre, por una obra; lo que no puede es quedarse con menos del 30 %: ese año solo
# reportó unos meses, o le faltan las transferencias. El predial es más irregular, y ahí se pide que la
# cifra vuelva después a lo normal.
SALTOS = (
    ("indicador = 'dinero' AND anios > 2 AND nivel < 0.3",
     "Menos del 30 % de lo que suele ingresar"),
    ("indicador = 'dinero' AND anios > 2 AND nivel > 10",
     "Más de diez veces lo que suele ingresar"),
    ("indicador = 'predial' AND anios > 3 AND nivel < 1 / 20",
     "Menos de la vigésima parte de lo que suele recaudar"),
    ("indicador = 'predial' AND anios > 3 AND nivel > 20",
     "Más de veinte veces lo que suele recaudar"),
    ("indicador = 'predial' AND nivel BETWEEN 1 / 20 AND 1 / 8 AND normal_antes AND normal_despues",
     "Menos de la octava parte de lo que suele recaudar, entre años normales"),
    ("indicador = 'predial' AND nivel BETWEEN 8 AND 20 AND normal_antes AND normal_despues",
     "Más de ocho veces lo que suele recaudar, entre años normales"),
)
# Lo mismo, sobre la tabla contexto. "Vecinos" son los tres años anteriores y los tres siguientes del
# mismo municipio, sin contar el propio año.
REGLAS = (
    ("indicador = 'propios' AND abs(valor - valor_vecinos) > 0.4",
     "La proporción se aparta más de 40 puntos de la de los años vecinos"),
    ("indicador = 'propios' AND den > 10 * den_vecinos",
     "Lo que ingresó es más de diez veces lo de los años vecinos"),
    ("indicador = 'propios' AND den < den_vecinos / 10",
     "Lo que ingresó es menos de la décima parte de lo de los años vecinos"),
    (f"{FINANZAS} AND num > 1000 AND num = num_anterior",
     "Monto idéntico al del dato anterior"),
    ("indicador = 'remesas' AND num > 1e6 AND num > 10 * num_vecinos",
     "Más de diez veces lo recibido en los años vecinos"),
    ("indicador = 'remesas' AND num_vecinos > 1e5 AND num < num_vecinos / 10",
     "Menos de la décima parte de lo recibido en los años vecinos"),
    ("indicador = 'remesas' AND valor > 5000",
     "Más de 5,000 dólares por persona: el dinero se cuenta donde se cobra"),
    ("indicador = 'valor_agregado' AND num < 0",
     "Valor agregado negativo: los insumos costaron más que lo producido"),
    ("indicador = 'valor_agregado' AND valor > 1e6",
     "Más de un millón de pesos por persona"),
    ("indicador = 'poblacion' AND num > 1.4 * num_anterior",
     "La población sube más de 40 % en un año"),
    ("indicador = 'poblacion' AND num < 0.75 * num_anterior",
     "La población baja más de 25 % en un año"),
    ("indicador = 'poblacion' AND anio > 2020 AND num > 2.5 * num_2020",
     "Proyección: más de 2.5 veces la población de 2020"),
    ("indicador = 'poblacion' AND anio > 2020 AND num < 0.4 * num_2020",
     "Proyección: menos de 40 % de la población de 2020"),
    (f"{INGRESO} AND relativo > 2 * relativo_anterior",
     "Comparado con el municipio mediano, se duplica de una edición a la siguiente"),
    (f"{INGRESO} AND relativo < relativo_anterior / 2",
     "Comparado con el municipio mediano, cae a menos de la mitad de una edición a la siguiente"),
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
copiar(f"SELECT * FROM {partes('_oficiales')} ORDER BY 1, 2 DESC, 3, CAST(anio AS INT)", "oficiales.csv")

con.execute("""CREATE TABLE contexto AS
    SELECT *, lag(relativo) OVER (PARTITION BY indicador, codigo ORDER BY anio) AS relativo_anterior
    FROM (SELECT indicador, codigo, anio, num, den, num / den AS valor,
                 median(num) OVER vecinos AS num_vecinos,
                 median(den) OVER vecinos AS den_vecinos,
                 median(num / den) OVER vecinos AS valor_vecinos,
                 lag(num) OVER serie AS num_anterior,
                 lead(num) OVER serie AS num_siguiente,
                 max(CASE WHEN anio = 2020 THEN num END) OVER (PARTITION BY indicador, codigo) AS num_2020,
                 num / den / median(num / den) OVER (PARTITION BY indicador, anio) AS relativo
          FROM valores WHERE indicador NOT IN ('mayores60', 'menores15')
          WINDOW serie AS (PARTITION BY indicador, codigo ORDER BY anio),
                 vecinos AS (serie RANGE BETWEEN 3 PRECEDING AND 3 FOLLOWING EXCLUDE CURRENT ROW))""")
# El nivel compara la cifra por habitante con la del municipio mediano de ese año, para quitarle la
# inflación, y después con lo que suele ser en ese municipio: 1 es lo normal. Desde 2010, que es lo que se usa.
con.execute("""CREATE TABLE niveles AS
    SELECT *, bool_or(nivel BETWEEN 0.5 AND 2) OVER (serie ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS normal_antes,
              bool_or(nivel BETWEEN 0.5 AND 2) OVER (serie ROWS BETWEEN 1 FOLLOWING AND UNBOUNDED FOLLOWING) AS normal_despues
    FROM (SELECT indicador, codigo, anio, relativo / nullif(median(relativo) OVER municipio, 0) AS nivel, count(*) OVER municipio AS anios
          FROM contexto WHERE indicador IN ('dinero', 'predial') AND anio >= 2010
          WINDOW municipio AS (PARTITION BY indicador, codigo))
    WINDOW serie AS (PARTITION BY indicador, codigo ORDER BY anio)""")
con.execute(f"CREATE TABLE motivos AS SELECT indicador, codigo, CAST(anio AS INT) AS anio, motivo FROM {partes('_dudas')}")
for tabla, reglas in (("niveles", SALTOS), ("contexto", REGLAS)):
    for condicion, motivo in reglas:
        con.execute(f"INSERT INTO motivos SELECT indicador, codigo, anio, ? FROM {tabla} WHERE {condicion}", [motivo])
# si las cuentas de un año están incompletas, la proporción que sale de ellas tampoco vale
con.execute("INSERT INTO motivos SELECT 'propios', codigo, anio, motivo FROM motivos WHERE indicador = 'dinero'")
# y el predial, solo si también quedó muy por debajo de lo suyo: cuando faltan las transferencias, puede estar completo
con.execute("""INSERT INTO motivos SELECT 'predial', codigo, anio, motivo FROM motivos m JOIN niveles n USING (codigo, anio)
               WHERE m.indicador = 'dinero' AND motivo LIKE 'Menos del%' AND n.indicador = 'predial' AND nivel < 0.5""")
copiar("""SELECT v.indicador, v.codigo, v.anio, any_value(num_texto) AS num, any_value(den_texto) AS den,
                 string_agg(DISTINCT motivo, '; ' ORDER BY motivo) AS motivo
          FROM motivos JOIN valores v USING (indicador, codigo, anio)
          GROUP BY 1, 2, 3 ORDER BY 1, 2, 3""", "sospechosas.csv")

for fila in con.execute("SELECT indicador, motivo, count(*) FROM motivos GROUP BY 1, 2 ORDER BY 1, 3 DESC").fetchall():
    print(*fila, sep=" | ")
