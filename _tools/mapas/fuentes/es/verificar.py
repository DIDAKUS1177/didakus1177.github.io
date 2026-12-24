"""verificacion.md: cobertura, filas dudosas y comparación con otras cifras oficiales.

Las tablas se calculan aquí con los archivos entregados, sin las filas que sospechosas.csv manda quitar, como en la página. En partes/
queda comparacion_oficiales.csv, con cada cifra calculada junto a la publicada.
"""
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import INE, PARTES, RAIZ, px
from descargar import HACIENDA

FICHAS = json.loads((RAIZ / "catalogo.json").read_text(encoding="utf-8"))

# Si alguna de estas cuentas no da cero, el informe no se escribe.
REVISIONES = {
    "Filas repetidas: mismo indicador, municipio y año":
        "SELECT count(*) - count(DISTINCT (indicador, codigo, anio)) FROM todas",
    "Códigos que no son de un municipio de 2026":
        "SELECT count(*) FROM todas WHERE codigo NOT IN (SELECT codigo FROM municipios)",
    "Filas sin numerador":
        "SELECT count(*) FROM todas WHERE num IS NULL",
    "Conteos con denominador, y proporciones con el denominador vacío, en cero o negativo":
        "SELECT count(*) FROM todas JOIN fichas USING (indicador) WHERE conteo <> (den IS NULL) OR den <= 0",
    "Porcentajes de menos de 0 o más de 100 que no se quitan":
        "SELECT count(*) FROM valores JOIN fichas USING (indicador) WHERE factor = 100 AND NOT num / den BETWEEN 0 AND 1.000001",
    "Filas de `predial`, `dinero` o `propios` que suman menos de un euro en un municipio de más de 100 habitantes y no se quitan":
        """SELECT count(*) FROM valores v JOIN (FROM todas WHERE indicador = 'poblacion') p USING (codigo, anio)
           WHERE v.indicador IN ('predial', 'dinero', 'propios') AND v.num < 1 AND p.num > 100""",
    "Filas de `sospechosas.csv` distintas de las de `valores.csv`":
        """SELECT count(*) FROM sospechosas s ANTI JOIN todas v ON (s.indicador, s.codigo, s.anio, s.num) =
           (v.indicador, v.codigo, v.anio, v.num) AND s.den IS NOT DISTINCT FROM v.den""",
    "Cifras oficiales repetidas, o de una provincia que no existe":
        """SELECT count(*) - count(DISTINCT (indicador, region, anio)) FILTER (region = '00' OR region IN
           (SELECT region FROM municipios)) FROM oficiales""",
    "Años de una serie en euros sin índice de precios":
        """SELECT count(*) FROM (SELECT DISTINCT anio FROM todas JOIN fichas USING (indicador) WHERE dinero)
           WHERE anio NOT IN (SELECT anio FROM precios)""",
}
# Cifras copiadas a mano de otro documento de la institución: (indicador, municipio, año, cifra publicada)
BOE = "https://www.boe.es/boe/dias/2026/12/03/pdfs/BOE-A-2026-25458.pdf"
NOTA_RENTA = f"{INE}/dyngs/Prensa/ADRH2024.htm"
INFORME_DEUDA = f"{HACIENDA}cdi/sist%20financiacion%20y%20deuda/informacioneells/2025/informe-deuda-viva-2025-total.pdf"
SUELTAS = {
    ("Real Decreto 1089/2026, en el BOE", BOE): [
        ("poblacion", "28079", 2026, 3486621), ("poblacion", "08019", 2026, 1729553), ("poblacion", "20069", 2026, 190134),
        ("poblacion", "16078", 2026, 53781), ("poblacion", "44216", 2026, 37075)],
    ("Nota de prensa del Atlas de renta", NOTA_RENTA): [
        ("ingreso", "28115", 2024, 32612), ("ingreso", "08120", 2024, 28607), ("ingreso", "48044", 2024, 26472),
        ("ingreso", "04066", 2024, 9933), ("ingreso", "41904", 2024, 9321), ("ingreso", "18105", 2024, 9153)],
    ("Informe en PDF sobre la deuda viva, en miles de euros", INFORME_DEUDA): [
        ("deuda", "28079", 2025, 1560730), ("deuda", "23050", 2025, 587964), ("deuda", "42173", 2025, 21589),
        ("deuda", "04003", 2025, 10320), ("deuda", "04001", 2025, 724), ("deuda", "42193", 2025, 10)],
}
# Por qué lo calculado con los municipios no siempre da la cifra publicada.
SIN_CUENTAS = ("La diferencia es de los ayuntamientos que no rindieron cuentas, que Hacienda estima en el total de cada provincia, y de las "
               "filas que se quitan.")
NOTAS = {
    "poblacion": "El total oficial cuenta también a los municipios sin cifra en ese año, por una separación posterior o por un error de la "
                 "base de los censos: de ahí viene la diferencia.",
    "ingreso": "Faltan los municipios de menos de 100 habitantes, y Gipuzkoa en 2015. De 2017 a 2020, de Navarra solo están los de más de unos 2.000.",
    "pobreza": "Faltan los municipios que no llegan al mínimo de habitantes, que suelen ser más pobres: hasta 2023, los de menos de 500.",
    "solos": "Los hogares de cada municipio salen de dividir la población entre un tamaño medio con dos decimales.",
    "campo": "Faltan los municipios de menos de 50 habitantes.",
    "superior": "Faltan los municipios de menos de 50 habitantes.",
    "paro": "Lo publicado es la media anual del Anuario de Estadísticas del Ministerio de Trabajo, entre la misma población de 15 a 64 años. "
            "Desde 2022 faltan los municipios con algún mes tapado.",
    "fibra": "Los porcentajes de cada municipio se pesan por las viviendas del Catastro de enero de 2024 en todos los años, y faltan las filas "
             "que se quitan.",
    "turisticas": "El INE publica el porcentaje de cada provincia sobre las viviendas de 2021 desde agosto de 2023: solo se comparan 2024 y 2025.",
    "predial": SIN_CUENTAS,
    "dinero": SIN_CUENTAS,
    "propios": SIN_CUENTAS,
    "deuda": "Lo que la fuente no repartió entre municipios sí está en el total del país: 928 millones de euros en 2008.",
}
UNICAS = """## Comprobaciones hechas una sola vez

Se hicieron el 24 de diciembre de 2026 y `reconstruir.py` no las repite.

- Población de 2026: las 50 provincias, Ceuta, Melilla y las 50 capitales del Real Decreto 1089/2026 son iguales a las de aquí.
- Deuda de 2025: los 8.132 ayuntamientos del informe en PDF coinciden, con el redondeo a miles de euros.
- Renta de 2024: los 30 municipios de la nota de prensa del Atlas, los quince más altos y los quince más bajos, son iguales.
- Paro de diciembre de 2025: los 404 municipios de Sevilla, Teruel y Pontevedra tienen lo mismo en los Excel mensuales del SEPE que en el
  archivo anual que se usa.
- Censos de 1900 a 1981: los municipios suman el total de cada provincia, menos en Valencia (50 personas) y Bizkaia (43) en 1970. La
  población de hecho de la misma base es la de la tabla 3035 del INE, con 0,009 % de diferencia como máximo en el total del país.
- Fibra de 2025: el informe en PDF del Ministerio da el mismo 93,60 % de las viviendas del país.
- Presupuestos: el libro nacional de Hacienda es la suma exacta de los 50 provinciales en los quince años. `hacienda.py` lo revisa siempre.
- Población por edad: los grupos de cinco años suman el total en cada municipio y año. `edades.py` lo revisa siempre.
"""
PENDIENTE = """## Lo que no se pudo comprobar

- Casi todas las segundas lecturas son de la misma institución que publica el dato. Sirven para encontrar errores de lectura en estos
  guiones; un error de la fuente estaría en las dos.
- El dinero de cada ayuntamiento (`dinero`, `propios` y `predial`) solo se comparó sumado por provincia, y directamente en Ceuta y Melilla. No
  se buscó la liquidación que publica cada uno.
- Los porcentajes del censo, la pobreza, los hogares de una persona, la fibra y las viviendas turísticas no tienen una segunda publicación
  por municipio: se compararon con las tablas por provincia y del país.
- La renta y la pobreza del país anteriores a 2021 no tienen cifra oficial en el Atlas. Se muestra el promedio de los municipios con dato.
"""

con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")


# ---------- utilidades ----------

def cargar(tabla, archivo):
    numeros = {"anio", "num", "den", "valor", "indice"}
    with open(RAIZ / archivo, encoding="utf-8") as f:
        columnas = {c: "DOUBLE" if c in numeros else "VARCHAR" for c in f.readline().strip().split(",")}
    con.execute(f"CREATE TABLE {tabla} AS SELECT * FROM read_csv('{(RAIZ / archivo).as_posix()}', header = true, columns = {columnas})")


def consulta(sql, *datos):
    return con.execute(sql, list(datos)).fetchall()


def cifra(x, decimales=0):
    return f"{x:,.{decimales}f}".translate(str.maketrans(",.", ".,"))


def dato(f, x):
    return cifra(x, 1 if f["factor"] == 100 else 0)


def diferencia(f, x):
    """Los porcentajes se comparan en puntos; lo demás, en %."""
    return ("0" if abs(x) < 5e-5 else cifra(x, 2 if abs(x) >= 0.005 else 4)) + (" puntos" if f["factor"] == 100 else " %")


def tabla(cabecera, renglones):
    lineas = [cabecera, ["---"] * len(cabecera), *renglones]
    return "\n".join("| " + " | ".join(str(c) for c in linea) + " |" for linea in lineas) + "\n"


# ---------- tablas de trabajo ----------

for nombre, archivo in (("todas", "valores.csv"), ("oficiales", "oficiales.csv"), ("sospechosas", "sospechosas.csv"),
                        ("municipios", "municipios.csv"), ("precios", "precios.csv")):
    cargar(nombre, archivo)
con.execute("CREATE TABLE fichas (indicador VARCHAR, factor DOUBLE, conteo BOOLEAN, dinero BOOLEAN)")
con.executemany("INSERT INTO fichas VALUES (?, ?, ?, ?)", [(f["id"], f["factor"], f["tipo"] == "conteo", "precios" in f) for f in FICHAS])
con.execute("""CREATE TABLE valores AS
    SELECT * FROM todas ANTI JOIN (FROM sospechosas WHERE quitar = 'si') USING (indicador, codigo, anio)""")
for revision, sql in REVISIONES.items():
    assert consulta(sql)[0][0] == 0, revision

con.execute("""CREATE TABLE datos AS
    SELECT v.*, factor * num / coalesce(den, 1) AS valor, nombre || ' (' || region_nombre || ')' AS lugar, region
    FROM valores v JOIN fichas USING (indicador) JOIN municipios USING (codigo)""")
# Cada fila cuenta en su provincia y en el país (región 00).
con.execute("""CREATE TABLE sumas AS
    SELECT indicador, zona AS region, anio, sum(num) AS num, sum(den) AS den
    FROM (SELECT indicador, anio, num, den, unnest(['00', region]) AS zona FROM datos) GROUP BY 1, 2, 3""")
con.execute("""CREATE TABLE comparacion AS
    SELECT s.indicador, nivel, region, CAST(anio AS INT) AS anio, valor AS publicado, factor * num / coalesce(den, 1) AS calculado,
           if(factor = 100, calculado - publicado, 100 * (calculado / publicado - 1)) AS diferencia
    FROM oficiales JOIN sumas s USING (indicador, region, anio) JOIN fichas USING (indicador)""")
con.execute(f"""COPY (SELECT * REPLACE (round(calculado, 4) AS calculado, round(publicado, 4) AS publicado, round(diferencia, 4) AS diferencia)
                      FROM comparacion ORDER BY ALL) TO '{(PARTES / 'comparacion_oficiales.csv').as_posix()}' (HEADER)""")
provincias = dict(consulta("SELECT DISTINCT region, region_nombre FROM municipios"))


# ---------- segundas lecturas ----------

def padron_por_provincias():
    """La suma de los municipios de cada padrón contra la tabla 2852 del INE."""
    categorias, codigos, a = px(2852)
    publicado = {(cod.replace("CA00", "00"), int(anio)): a[i, categorias["Sexo"].index("Total"), j]
                 for i, cod in enumerate(codigos["Provincias"]) for j, anio in enumerate(categorias["Periodo"])}
    nuestro = {(r, int(a)): v for r, a, v in consulta("SELECT region, anio, valor FROM oficiales WHERE indicador = 'poblacion' AND anio >= 1996")}
    comunes = [k for k in publicado if k in nuestro and publicado[k] == publicado[k]]
    assert all(publicado[k] == nuestro[k] for k in comunes)
    return len(comunes), min(a for _, a in comunes), max(a for _, a in comunes)


def viviendas_turisticas():
    """Las viviendas anunciadas de cada provincia, sumando sus municipios, contra la tabla 39364: la mayor diferencia en %."""
    categorias, codigos, a = px(39364)
    peor = (0, "", 0)
    for region, anio, num in consulta("SELECT region, CAST(anio AS INT), num FROM sumas WHERE indicador = 'turisticas'"):
        meses = ("M02", "M08") if anio < 2025 else ("M05", "M11")
        i = codigos["Comunidades Autónomas y Provincias"].index("CA00" if region == "00" else region)
        publicado = sum(a[i, 0, categorias["Periodo"].index(f"{anio}{m}")] for m in meses) / 2
        peor = max(peor, (abs(100 * (num / publicado - 1)), region, anio))
    return peor


def sueltas():
    renglones = []
    for (documento, url), cifras in SUELTAS.items():
        for ind, codigo, anio, publicado in cifras:
            lugar, valor = consulta("SELECT lugar, if(indicador = 'deuda', num / 1000, valor) FROM datos WHERE (indicador, codigo, anio) = (?, ?, ?)",
                                    ind, codigo, anio)[0]
            assert round(valor) == publicado, (ind, codigo, valor, publicado)
            renglones.append((f"`{ind}`", lugar, anio, cifra(publicado), cifra(valor), f"[{documento}]({url})"))
    return tabla(["Indicador", "Municipio", "Año", "Publicado", "Aquí", "Dónde"], renglones)


def faltantes(indicador, motivo):
    """Las filas de sospechosas.csv con ese motivo, una por renglón."""
    return tabla(["Municipio", "Año", "Euros en total", "Habitantes", "Se quita"], [
        (lugar, int(anio), cifra(num, 2), cifra(gente), "sí" if quitar == "si" else "no") for lugar, anio, num, gente, quitar in consulta("""
            SELECT nombre || ' (' || region_nombre || ')', anio, s.num, p.num, quitar
            FROM sospechosas s JOIN municipios USING (codigo) JOIN (FROM todas WHERE indicador = 'poblacion') p USING (codigo, anio)
            WHERE s.indicador = ? AND contains(motivo, ?) ORDER BY quitar DESC, p.num DESC, anio, codigo""", indicador, motivo)])


# ---------- partes del informe ----------

def resumen():
    renglones = []
    for f in FICHAS:
        menos, mas = consulta("SELECT min(n), max(n) FROM (SELECT count(*) AS n FROM valores WHERE indicador = ? GROUP BY anio)", f["id"])[0]
        se_quitan, quedan = consulta("""SELECT count(*) FILTER (quitar = 'si'), count(*) FILTER (quitar = 'no')
                                         FROM sospechosas WHERE indicador = ?""", f["id"])[0]
        peor = {nivel: (diferencia(f, d), region, anio) for nivel, d, region, anio in consulta("""
            SELECT nivel, arg_max(diferencia, abs(diferencia)), arg_max(region, abs(diferencia)), arg_max(anio, abs(diferencia))
            FROM comparacion WHERE indicador = ? GROUP BY 1""", f["id"])}
        pais, region = peor["pais"], peor["region"]
        renglones.append((f"`{f['id']}`", f"{f['anios'][0]}-{f['anios'][-1]}", f"{cifra(menos)} a {cifra(mas)}", cifra(se_quitan), cifra(quedan),
                          f"{pais[0]} ({pais[2]})", f"{region[0]} ({provincias[region[1]]}, {region[2]})"))
    return tabla(["Indicador", "Años", "Municipios por año", "Dudosas que se quitan", "Dudosas que quedan", "Mayor diferencia, país",
                  "Mayor diferencia, provincias"], renglones)


def por_anio(f):
    """Municipios con dato, extremos y total del país; de las series largas, siete años repartidos."""
    def donde(lugares):
        return lugares[0] if len(lugares) == 1 else f"{cifra(len(lugares))} municipios"

    anios = f["anios"] if len(f["anios"]) <= 7 else [f["anios"][round(i * (len(f["anios"]) - 1) / 6)] for i in range(7)]
    filas = consulta("""
        SELECT CAST(d.anio AS INT), count(*), 100 * sum(p.num) / any_value(t.num), min(valor), list(lugar) FILTER (valor = menor), median(valor),
               max(valor), list(lugar) FILTER (valor = mayor), any_value(calculado), any_value(publicado), any_value(diferencia)
        FROM (SELECT *, min(valor) OVER suyo AS menor, max(valor) OVER suyo AS mayor FROM datos WINDOW suyo AS (PARTITION BY indicador, anio)) d
        JOIN (FROM todas WHERE indicador = 'poblacion') p USING (codigo, anio)
        JOIN (SELECT anio, valor AS num FROM oficiales WHERE indicador = 'poblacion' AND nivel = 'pais') t USING (anio)
        LEFT JOIN comparacion c ON c.indicador = d.indicador AND c.anio = d.anio AND nivel = 'pais'
        WHERE d.indicador = ? AND list_contains(?, CAST(d.anio AS INT)) GROUP BY 1 ORDER BY 1""", f["id"], anios)
    return tabla(["Año", "Municipios", "Población con dato", "Mínimo", "Mediana", "Máximo", "País, calculado", "País, publicado", "Diferencia"],
                 [(anio, cifra(cuantos), f"{cifra(cubierta, 1)} %", f"{dato(f, menor)} ({donde(bajos)})", dato(f, mediana),
                   f"{dato(f, mayor)} ({donde(altos)})",
                   *((dato(f, calculado), dato(f, publicado), diferencia(f, dif)) if publicado is not None else ("", "sin cifra", "")))
                  for anio, cuantos, cubierta, menor, bajos, mediana, mayor, altos, calculado, publicado, dif in filas])


def dudosas(f):
    """Motivos de sospechosas.csv, con los tres municipios más grandes de cada uno."""
    filas = consulta("""
        SELECT motivo, quitar, count(*), list(lugar || ' ' || CAST(anio AS INT) ORDER BY coalesce(den, num) DESC, codigo, anio)[:3]
        FROM (SELECT * REPLACE (unnest(string_split(motivo, '; ')) AS motivo) FROM sospechosas WHERE indicador = ?)
        JOIN (SELECT codigo, nombre AS lugar FROM municipios) USING (codigo) GROUP BY 1, 2 ORDER BY 2 DESC, 3 DESC, 1""", f["id"])
    if not filas:
        return "Ninguna fila dudosa.\n"
    return tabla(["Motivo de la duda", "Se quita", "Filas", "Los municipios más grandes"],
                 [(motivo, "sí" if quitar == "si" else "no", cifra(n), "; ".join(casos)) for motivo, quitar, n, casos in filas])


def indicador(f):
    return "\n".join((f"### {f['nombre_es']} (`{f['id']}`)\n", f"Unidad: {f['unidad_es']}. Fuente: {f['fuente']}.\n", por_anio(f),
                      *([NOTAS[f["id"]] + "\n"] if f["id"] in NOTAS else []), dudosas(f)))


filas, dudas = (consulta(f"SELECT count(*) FROM {t}")[0][0] for t in ("todas", "sospechosas"))
rellenos = consulta("SELECT count(*) FROM sospechosas WHERE indicador = 'dinero' AND contains(motivo, 'Menos de un euro en total')")[0][0]
comparadas, desde, hasta = padron_por_provincias()
turisticas, region, anio = viviendas_turisticas()
informe = f"""# Verificación de los datos municipales de España

Generado el {date.today():%d/%m/%Y} por `verificar.py`. `reconstruir.py` rehace todos los archivos desde las descargas de `crudo/`;
`crudo/descargas.csv` guarda la dirección, la fecha y la huella SHA-256 de cada una.

`valores.csv` tiene {cifra(filas)} filas: {len(FICHAS)} indicadores en los {cifra(consulta('SELECT count(*) FROM municipios')[0][0])} municipios de 2026.
`sospechosas.csv` repite {cifra(dudas)} de ellas con el motivo de la duda, y dice cuáles no pueden ser ciertas. Aquí, como en la
página, esas no se cuentan.

## Resumen

{resumen()}
La diferencia es lo calculado con los municipios menos la cifra publicada, en el peor año. Su causa está en cada indicador, y todas las
comparaciones, en `partes/comparacion_oficiales.csv`. En la página manda la cifra publicada.

## Revisión de los archivos

`verificar.py` se detiene si alguna de estas cuentas no da cero:

{chr(10).join(f"- {r}." for r in REVISIONES)}

## Segundas lecturas

La suma de los municipios de cada padrón es igual a la de la tabla 2852 del INE en las {cifra(comparadas)} comparaciones por provincia y del país, de
{desde} a {hasta}. Las viviendas turísticas de los municipios suman las de la tabla 39364, con {cifra(turisticas, 1)} % de diferencia como máximo
({provincias[region]}, {anio}).

Cifras sueltas, copiadas a mano de otro documento. `verificar.py` se detiene si alguna no coincide:

{sueltas()}
## Impuestos de relleno o que faltan en las cuentas

Un ayuntamiento que no cobró un impuesto a veces lo anota con un céntimo. `unir.py` quita todo `predial` o `dinero` que sume menos de un euro
en un municipio de más de 100 habitantes. En `dinero` encuentra {cifra(rellenos)} filas. En `predial`, estas:

{faltantes("predial", "Menos de un euro en total")}
En `propios` ninguna suma menos de un euro, pero sin impuestos directos el porcentaje tampoco vale: Usansolo salía con un 1 % de dinero propio.
`hacienda.py` marca las filas en que esos impuestos no llegan a un euro por habitante:

{faltantes("propios", "Sin impuestos directos")}
En los municipios de menos de 100 habitantes, un `predial` muy por debajo de lo habitual queda como dudoso y no se quita mientras llegue a
la vigésima parte, porque basta un recibo para mover la cuenta:

{faltantes("predial", "Menos de la quinta parte de lo habitual")}
{UNICAS}
{PENDIENTE}
## Por indicador

{chr(10).join(map(indicador, FICHAS))}"""
(RAIZ / "verificacion.md").write_text(informe, encoding="utf-8", newline="\n")
print("verificacion.md listo")
