"""Población total, menor de 15, de 60 años y más, e hispana: estimaciones del Census Bureau al 1 de julio, 1970-2025.

De 1970 a 2019 son las intercensales, que la oficina corrige cuando ya tiene el censo siguiente. Los hispanos se
estiman por condado desde 1990. Connecticut tiene población desde 2000, sumando sus pueblos, y el resto desde 2020.
"""
import csv
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import CENSUS, CRUDO, REPARTIDOS, guardar, pueblos

CARPETA = CRUDO / "poblacion"
# De las divisiones que tenía Alaska en 1970, las ocho que siguieron igual en 1980 (las que el BEA publica sin corte)
ALASKA_1970 = {"02020", "02060", "02090", "02110", "02130", "02150", "02170", "02180"}
ESTATALES = {  # dónde publica la oficina los mismos totales por estado
    1970: "tables/1900-1980/state/asrh/pe-19.csv", 1980: "tables/1980-1990/state/asrh/s5yr8090.txt",
    1990: "tables/1990-2000/intercensal/st-co/", 2000: "datasets/2000-2010/intercensal/state/st-est00int-alldata.csv",
    2010: "datasets/2010-2020/intercensal/state/asrh/sc-est2020int-alldata6.csv",
    2020: "datasets/2020-2025/state/asrh/sc-est2025-alldata6.csv",
}
# Donde el propio archivo reparte mal las edades: Kalawao (Hawái) queda sin nadie de más de 55 años en los noventa, y
# antes y después eran la mitad; en la ciudad de Falls Church (Virginia) los de 60 se doblan en cinco años y bajan en uno
MAL_REPARTIDOS = {"15005": range(1990, 2000), "51610": range(1971, 1976)}
CODIGO = "lpad(STATE, 2, '0') || lpad(COUNTY, 3, '0')"
gente = {g: Counter() for g in ("poblacion", "menores15", "mayores60", "hispanos")}


def leer(consulta):
    """Suma a la cuenta las filas (grupo, código, año, personas) de una consulta."""
    for grupo, codigo, anio, personas in con.execute(consulta).fetchall():
        gente[grupo][codigo, int(anio)] += int(personas)


def tabla(archivo):
    return f"read_csv('{(CARPETA / archivo).as_posix()}', header = true, all_varchar = true, encoding = 'latin-1')"


# 1970-1989: una fila por condado, raza y sexo, con 18 grupos de cinco años de edad
for archivo in ("co-asr-7079.csv", *(f"pe-02-{a}.csv" for a in range(1980, 1990))):
    with open(CARPETA / archivo, encoding="latin-1") as f:
        for r in csv.reader(f):
            if len(r) == 21 and r[0].isdigit():
                clave, edades = (r[1], int(r[0])), [int(x) for x in r[3:]]
                gente["poblacion"][clave] += sum(edades)
                gente["menores15"][clave] += sum(edades[:3])
                gente["mayores60"][clave] += sum(edades[12:])

con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")
# 1990-1999: grupo 0 (menos de 1 año), 1 (de 1 a 4), 2 (de 5 a 9), 3 (de 10 a 14)... 13 (de 60 a 64)... 18 (85 y más)
con.execute(f"""CREATE TABLE noventa AS
    SELECT '19' || substr(l, 1, 2) AS anio, substr(l, 5, 5) AS codigo, CAST(substr(l, 11, 2) AS INT) AS edad,
           substr(l, 16, 1) = '2' AS hispano, CAST(substr(l, 17) AS INT) AS n
    FROM read_csv('{(CARPETA / "stch-icen199*.txt").as_posix()}', header = false, delim = '|', columns = {{'l': 'VARCHAR'}})""")
for grupo, regla in (("poblacion", "true"), ("menores15", "edad < 4"), ("mayores60", "edad > 12"), ("hispanos", "hispano")):
    leer(f"SELECT '{grupo}', codigo, anio, sum(n) FROM noventa WHERE {regla} GROUP BY ALL")
# 2000-2009: una columna por año. Las casillas vacías de Kalawao (Hawái, unas 100 personas) son ceros: lo demás suma el total
con.execute(f"CREATE TABLE edades AS SELECT {CODIGO} AS codigo, AGEGRP::INT AS edad, * FROM {tabla('co-est00int-agesex-5yr.csv')} WHERE SEX = '0'")
con.execute(f"""CREATE TABLE origen AS SELECT {CODIGO} AS codigo, * FROM {tabla('co-est00int-sexracehisp.csv')}
                WHERE SEX = '0' AND RACE = '0' AND ORIGIN = '2'""")
for anio in range(2000, 2010):
    n = f"sum(coalesce(POPESTIMATE{anio}::INT, 0))"
    for grupo, regla in (("poblacion", "edad = 0"), ("menores15", "edad BETWEEN 1 AND 3"), ("mayores60", "edad > 12")):
        leer(f"SELECT '{grupo}', codigo, {anio}, {n} FROM edades WHERE {regla} GROUP BY ALL")
    leer(f"SELECT 'hispanos', codigo, {anio}, {n} FROM origen GROUP BY ALL")
# 2010-2019 y 2020-2025: el año viene como un número de orden; el 2 es el 1 de julio del primero
for edicion, primero, ultimo in (("2020int", 2010, 11), ("2025", 2020, 7)):
    donde = f"YEAR::INT BETWEEN 2 AND {ultimo}"
    for grupo, suma in (("poblacion", "POPESTIMATE"), ("menores15", "UNDER5_TOT::INT + AGE59_TOT::INT + AGE1014_TOT::INT"),
                        ("mayores60", "AGE6064_TOT::INT + AGE65PLUS_TOT::INT")):
        leer(f"SELECT '{grupo}', {CODIGO}, YEAR::INT + {primero - 2}, {suma} FROM {tabla(f'cc-est{edicion}-agesex-all.csv')} WHERE {donde}")
    leer(f"""SELECT 'hispanos', {CODIGO}, YEAR::INT + {primero - 2}, H_MALE::INT + H_FEMALE::INT
             FROM {tabla(f'cc-est{edicion}-alldata.csv')} WHERE AGEGRP = '0' AND {donde}""")

# Las estimaciones por condado suman exactamente las del estado y las del país (lo comprueba verificar.py)
sumas = {g: Counter() for g in gente}
for grupo, cuenta in gente.items():
    for (codigo, anio), personas in cuenta.items():
        sumas[grupo][codigo[:2], anio] += personas
        sumas[grupo]["00", anio] += personas
oficiales = []
for grupo, cuenta in sumas.items():
    for (region, anio), personas in cuenta.items():
        valor = personas if grupo == "poblacion" else 100 * personas / sumas["poblacion"][region, anio]
        oficiales.append((grupo, region, anio, valor, f"{CENSUS}/programs-surveys/popest/{ESTATALES[anio // 10 * 10]}"))

# Connecticut antes de 2020: solo la población, que sí se publica por pueblo
region_de = pueblos()
for archivo, desde in (("sub-est00int.csv", 2000), ("sub-est2020int.csv", 2010)):
    for anio in range(desde, desde + 10):
        for condado, pueblo, personas in con.execute(f"""SELECT {CODIGO}, COUSUB, POPESTIMATE{anio}::INT FROM {tabla(archivo)}
                                                         WHERE SUMLEV = '061' AND STATE = '09'""").fetchall():
            gente["poblacion"][region_de[pueblo], anio] += personas
            gente["poblacion"][condado, anio] -= personas
sobra = {c: n for c, n in gente["poblacion"].items() if c[0] in REPARTIDOS and c[0][:2] == "09" and c[1] >= 2000 and n}
assert not sobra, f"los pueblos no suman el condado: {sobra}"

valores = []
for grupo, cuenta in gente.items():
    for (codigo, anio), personas in cuenta.items():
        if codigo[:2] != "02" or anio >= 1980 or codigo in ALASKA_1970:
            valores.append((grupo, codigo, anio, personas, None if grupo == "poblacion" else gente["poblacion"][codigo, anio]))
dudas = [("mayores60", codigo, anio, "El archivo reparte mal las edades de esos años", "si")
         for codigo, anios in MAL_REPARTIDOS.items() for anio in anios]
guardar("poblacion", valores, oficiales, dudas)
