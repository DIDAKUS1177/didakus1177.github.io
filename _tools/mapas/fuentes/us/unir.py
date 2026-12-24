"""Une lo que aporta cada fuente: valores.csv, oficiales.csv y sospechosas.csv.

Las cifras sospechosas se quedan en valores.csv; sospechosas.csv las repite con el motivo y dice si hay que quitarlas.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import PARTES, RAIZ

FUENTES = ("poblacion", "censos", "acs", "pobreza", "seguro", "bea", "gobiernos")
CUENTAS = "indicador IN ('dinero', 'predial')"
MODELOS = "indicador IN ('pobreza', 'sin_seguro')"
# Las ocho divisiones de Alaska donde ningún gobierno cobra predial, según el tasador del estado (cuadro 2 de
# https://www.commerce.alaska.gov/web/Portals/4/pub/OSA/2024%20Alaska%20Taxable%20Report.pdf)
SIN_PREDIAL = "indicador = 'predial' AND codigo IN ('02013', '02050', '02066', '02068', '02158', '02164', '02188', '02240')"
# Condición sobre la tabla contexto, motivo y si se quita. `antes` y `despues` dicen cuántas veces la cifra del dato
# anterior y la del siguiente es la de este; `resta` y `resta_despues`, cuántos puntos se apartan; todas ya comparadas
# con la de su estado y sin contar los datos que cada fuente mandó quitar. `lejos` pide que se aparte de las dos. El
# último censo de gobiernos no tiene siguiente y se compara con los dos que lo anteceden, y el primero, con los dos que siguen.
REGLAS = (
    (f"{MODELOS} AND lejos(antes, despues, 1.5)", "Se aparta más de la mitad del año anterior y del siguiente", "si"),
    ("indicador = 'vivienda' AND lejos(antes, despues, 2)", "Más del doble, o menos de la mitad, del dato anterior y del siguiente", "si"),
    (f"{CUENTAS} AND num > 0 AND NOT hospital AND NOT ({SIN_PREDIAL}) AND lejos(coalesce(antes, trassiguiente), coalesce(despues, trasanterior), 2.5)",
     "Más de 2.5 veces, o menos de 1/2.5, de lo que dicen los dos censos más cercanos", "si"),
    # un condado grande no pierde el 40 % del predial en un censo para recuperarlo en el siguiente
    ("indicador = 'predial' AND den > 60000 AND num > 0 AND lejos(antes, despues, 1.6)",
     "En un condado grande, más de 1.6 veces, o menos de 1/1.6, de lo que dicen el censo anterior y el siguiente", "si"),
    ("indicador = 'propios' AND abs(resta) > 30 AND abs(resta_despues) > 30 AND resta * resta_despues > 0",
     "La proporción se aparta más de 30 puntos de la del censo anterior y la del siguiente", "si"),
    (f"indicador = 'predial' AND num = 0 AND NOT ({SIN_PREDIAL})", "La fuente da cero y allí sí se cobra", "si"),
    (f"({CUENTAS} OR indicador = 'propios') AND num > 100000 AND num = num_anterior", "Repite el monto del censo anterior", "si"),
    ("indicador = 'poblacion' AND num / num_anterior NOT BETWEEN 0.75 AND 1.25", "La población cambia más de una cuarta parte en un año", "no"),
    ("indicador IN ('menores15', 'mayores60', 'hispanos') AND abs(resta) > 5", "Cambia más de cinco puntos en un año", "no"),
    (f"{MODELOS} AND lejos(antes, antes, 1.5)", "Cambia más de la mitad en un año", "no"),
    ("indicador IN ('ingreso', 'valor_agregado', 'vivienda') AND lejos(antes, antes, 2)",
     "Frente a su estado, se duplica o cae a la mitad de un dato al siguiente", "no"),
    ("indicador = 'valor_agregado' AND valor > 1e6", "Más de un millón de dólares por habitante", "no"),
    (f"{CUENTAS} AND lejos(antes, antes, 2.5)", "Se multiplica o se divide por más de 2.5 de un censo al siguiente", "no"),
)
# Saltos del censo de gobiernos que parecían errores y son ciertos, buscados uno por uno en los documentos de cada estado
CIERTOS = {
    ("dinero", "06105", 2022): "Hasta 2017 sumaba un fondo de seguros de todo el estado, que ya casi no reporta",
    ("dinero", "21041", 2022): "Hasta 2017 sumaba unos cien millones de dólares de intereses, que ya no reporta",
    ("dinero", "22127", 2022): "El alguacil cobra por los detenidos de otras partes que recibe en su cárcel",
    ("dinero", "41069", 2022): "El estado les paga a dos distritos escolares por escuelas virtuales con más alumnos que habitantes el condado",
    ("predial", "48425", 1997): "Tiene la central nuclear de Comanche Peak",
    ("propios", "08111", 2012): "El estado pagó la obra de su única escuela",
    **dict.fromkeys((("predial", "22081", 2017), ("predial", "22081", 2022)),
                    "Gas: el estado informa 23.7 millones de predial en 2017 (https://www.lincolninst.edu/app/uploads/legacy-files/gwipp/upload/sources/Louisiana/2018/la_louisiana_tax_commission_annual_report_2017_louisiana_tax_commission.pdf)"),
    ("predial", "32015", 2012): "Oro: ese año recibió 60.9 millones por lo que sacan sus minas (https://extension.unr.edu/publication.aspx?PubID=4297)",
    ("predial", "32011", 2022): "Desde 2021 el predial de las escuelas de Nevada va al estado",
    ("predial", "32023", 2022): "Desde 2021 el predial de las escuelas de Nevada va al estado",
    ("predial", "32021", 2022): "Desde 2021 el predial de las escuelas de Nevada va al estado",
    ("predial", "28021", 1977): "La central nuclear de Grand Gulf apenas se construía",
    ("predial", "48425", 1977): "La central nuclear de Comanche Peak apenas se construía",
    **dict.fromkeys((("predial", "35025", 2022), ("predial", "48283", 2017), ("predial", "48389", 2022), ("predial", "54095", 2022),
                     ("predial", "48269", 2012)),
                    "Petróleo o gas: produce por habitante más del doble que el país"),
}
# el salto del total y el de la parte propia son el mismo
CIERTOS |= {(ind, *lugar): motivo for (que, *lugar), motivo in CIERTOS.items() if que == "predial" for ind in ("dinero", "propios")}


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
con.execute(f"CREATE TABLE oficiales AS SELECT * REPLACE (CAST(anio AS INT) AS anio) FROM {partes('_oficiales')}")
con.execute(f"CREATE TABLE motivos AS SELECT * REPLACE (CAST(anio AS INT) AS anio) FROM {partes('_dudas')}")
copiar("SELECT indicador, codigo, anio, num_texto AS num, den_texto AS den FROM valores ORDER BY 1, 2, 3", "valores.csv")
copiar("SELECT * FROM oficiales ORDER BY 1, 2, 3, 4", "oficiales.csv")

con.execute("CREATE MACRO lejos(x, y, veces) AS (x > veces AND y > veces) OR (x < 1 / veces AND y < 1 / veces)")
con.execute("""CREATE TABLE contexto AS
    SELECT *, relativo / lag(relativo) OVER serie AS antes, relativo / lead(relativo) OVER serie AS despues,
           relativo / lag(relativo, 2) OVER serie AS trasanterior, relativo / lead(relativo, 2) OVER serie AS trassiguiente,
           lag(num) OVER serie AS num_anterior,
           valor - suyo - lag(valor - suyo) OVER serie AS resta, valor - suyo - lead(valor - suyo) OVER serie AS resta_despues
    FROM (SELECT v.indicador, codigo, v.anio, num, den,
                 num / den * CASE WHEN v.indicador IN ('ingreso', 'valor_agregado', 'vivienda', 'dinero', 'predial') THEN 1 ELSE 100 END AS valor,
                 CAST(o.valor AS DOUBLE) AS suyo, num / den / nullif(suyo, 0) AS relativo,
                 EXISTS (FROM motivos m WHERE (m.indicador, m.codigo, m.anio) = (v.indicador, v.codigo, v.anio) AND motivo LIKE '%hospital%') AS hospital
          FROM valores v JOIN oficiales o ON o.indicador = v.indicador AND o.region = left(codigo, 2) AND o.anio = v.anio
          WHERE NOT EXISTS (FROM motivos m WHERE (m.indicador, m.codigo, m.anio) = (v.indicador, v.codigo, v.anio) AND quitar = 'si'))
    WINDOW serie AS (PARTITION BY indicador, codigo ORDER BY anio)""")
for condicion, motivo, quitar in REGLAS:
    con.execute(f"INSERT INTO motivos SELECT indicador, codigo, anio, ?, ? FROM contexto WHERE {condicion}", [motivo, quitar])
con.executemany("INSERT INTO motivos VALUES (?, ?, ?, ?, 'cierto')", [(*clave, motivo) for clave, motivo in CIERTOS.items()])
# Un predial equivocado también está en el total. Se quita si lo que sobra o falta es más de la décima parte del total y él se
# aparta para el mismo lado de sus dos vecinos
con.execute("""INSERT INTO motivos
    SELECT 'dinero', t.codigo, t.anio, 'Lleva el mismo error que el predial', 'si'
    FROM contexto p JOIN contexto t USING (codigo, anio)
    WHERE p.indicador = 'predial' AND t.indicador = 'dinero' AND p.num > 0
          AND abs(p.num - p.num / sqrt(coalesce(p.antes, p.trassiguiente) * coalesce(p.despues, p.trasanterior))) > 0.1 * t.num
          AND lejos(coalesce(t.antes, t.trassiguiente), coalesce(t.despues, t.trasanterior), 1.1)
          AND (coalesce(t.antes, t.despues) > 1) = (coalesce(p.antes, p.despues) > 1)
          AND EXISTS (FROM motivos m WHERE (m.indicador, m.codigo, m.anio) = ('predial', p.codigo, p.anio) AND m.quitar = 'si')
          AND NOT EXISTS (FROM motivos m WHERE (m.indicador, m.codigo, m.anio) = ('predial', p.codigo, p.anio) AND m.quitar = 'cierto')""")
# la proporción de ingresos propios sale de los mismos registros: no vale si el total no vale, ni si el predial la movió
con.execute("""INSERT INTO motivos
    SELECT DISTINCT 'propios', codigo, anio, 'Sale de un registro con el ' || if(m.indicador = 'dinero', 'total', 'predial') || ' equivocado', 'si'
    FROM motivos m JOIN contexto c USING (codigo, anio)
    WHERE c.indicador = 'propios' AND quitar = 'si' AND (m.indicador = 'dinero' OR m.indicador = 'predial' AND greatest(abs(resta), abs(resta_despues)) > 10)
          AND NOT EXISTS (FROM motivos o WHERE (o.indicador, o.codigo, o.anio) = (m.indicador, m.codigo, m.anio) AND o.quitar = 'cierto')""")
con.execute(f"""INSERT INTO motivos SELECT indicador, codigo, anio, 'Allí nadie cobra predial: la cifra es de otro ingreso', 'si'
                FROM contexto WHERE {SIN_PREDIAL} AND valor > 25""")
copiar("""SELECT v.indicador, v.codigo, v.anio, any_value(num_texto) AS num, any_value(den_texto) AS den,
                 string_agg(DISTINCT motivo, '; ' ORDER BY motivo) AS motivo,
                 if(bool_or(quitar = 'si') AND NOT bool_or(quitar = 'cierto'), 'si', 'no') AS quitar
          FROM motivos JOIN valores v USING (indicador, codigo, anio)
          GROUP BY 1, 2, 3 ORDER BY 1, 2, 3""", "sospechosas.csv")

for fila in con.execute("SELECT indicador, quitar, motivo, count(*) FROM motivos GROUP BY ALL ORDER BY 1, 2 DESC, 4 DESC").fetchall():
    print(*fila, sep=" | ")
