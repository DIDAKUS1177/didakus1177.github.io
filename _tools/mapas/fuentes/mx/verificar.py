"""verificacion.md: cobertura, extremos, filas dudosas y comparación con otras cifras oficiales.

Las tablas se calculan aquí con los archivos entregados. En partes/ quedan dos detalles completos:
comparacion_oficiales.csv (cada cifra calculada junto a la publicada) y cobertura_finanzas.csv (qué
parte de la población de cada estado vive en municipios con dato).
"""
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import PARTES, POSTERIORES, RAIZ, origenes

FICHAS = json.loads((RAIZ / "catalogo.json").read_text(encoding="utf-8"))
MONTOS = {"valor_agregado", "dinero", "predial", "remesas"}  # su cifra oficial es un total, no un promedio
DEL_CONAPO = (1990, 2000, 2010, 2020, 2026, 2030, 2040)      # años que se muestran de los 51
UNIDAD_NUM = {"poblacion": "personas", "mayores60": "personas", "pobreza": "personas", "agua": "viviendas", "remesas": "dólares"}

# Si alguna de estas cuentas no da cero, el informe no se escribe.
REVISIONES = {
    "Filas repetidas: mismo indicador, municipio y año":
        "SELECT count(*) - count(DISTINCT (indicador, codigo, anio)) FROM valores",
    "Claves que no son de un municipio, como los totales de estado o las que perdieron el cero inicial":
        "SELECT count(*) FROM valores WHERE codigo NOT IN (SELECT codigo FROM municipios)",
    "Filas sin numerador":
        "SELECT count(*) FROM valores WHERE num IS NULL",
    "Conteos con denominador, y proporciones con el denominador vacío, en cero o negativo":
        "SELECT count(*) FROM valores JOIN fichas USING (indicador) WHERE conteo <> (den IS NULL) OR den <= 0",
    "Filas de `sospechosas.csv` distintas de las de `valores.csv`":
        """SELECT count(*) FROM sospechosas s ANTI JOIN valores v ON (s.indicador, s.codigo, s.anio, s.num) =
           (v.indicador, v.codigo, v.anio, v.num) AND s.den IS NOT DISTINCT FROM v.den""",
    "Nombres con letras mal codificadas":
        "SELECT count(*) FROM municipios WHERE regexp_matches(nombre || region_nombre, '[Ã�?]')",
}
# Por qué lo calculado con los municipios no siempre da la cifra publicada.
SIN_MUESTRA = ("La diferencia de 2025 es de los cinco estados con municipios sin dato (Nayarit, Hidalgo, Oaxaca, Chihuahua y "
               "Chiapas): el INEGI cuenta las viviendas de esos municipios en el denominador del estado, y aquí no entran.")
NOTAS = {
    "poblacion": "La cifra publicada sale de otro archivo del CONAPO, la proyección por estado y edad simple.",
    "ingreso": "No hay cifra oficial con la que comparar, porque el INEGI no publica el ingreso municipal por persona.",
    "ingreso_hogar": "El INEGI estima por separado los municipios, los estados y el país, así que no coinciden del todo.",
    "pobreza": "El 43.9 % nacional de 2020 es de la serie nueva del CONEVAL, que empieza en 2018, y los municipios siguen la "
               "anterior: de ahí sale el medio punto de diferencia.",
    "valor_agregado": "Lo que falta es de los municipios con dato reservado, que sí cuentan en el total del estado: Mainero y "
                      "San Nicolás (Tamaulipas) en 2008 y 2018, y El Porvenir, Siltepec y Aldama (Chiapas) en 2023.",
    "internet": SIN_MUESTRA,
    "agua": SIN_MUESTRA,
    "escolaridad": "El INEGI excluye del promedio a quienes no declararon sus grados, y aquí no se pueden separar.",
    "dinero": "Por estado solo se comparó 2025, con los 31 estados que tienen municipios. En 2024 no entra Las Vigas (Guerrero), "
              "porque San Marcos, el municipio del que salió, no reportó: son los 20.8 millones que faltan.",
    "propios": "Por estado solo se comparó 2025. La diferencia nacional es de los municipios que no reportaron ningún renglón de "
               "ingresos propios: lo que ingresaron cuenta en el total publicado y aquí no tienen fila. En 2003, el año con "
               "más diferencia, son 99 de Veracruz y 10 de Oaxaca.",
    "predial": "Por estado solo se comparó 2025, sin la Ciudad de México, donde las alcaldías no cobran predial.",
    "remesas": "La diferencia es el dinero que Banxico publica como No identificado, sin municipio.",
}
UNICAS = """## Comprobaciones hechas una sola vez

Se hicieron el 22 de diciembre de 2026 y `reconstruir.py` no las repite.

- El CONAPO publica la población municipal en dos archivos, uno de indicadores y otro por grupos de edad. Los totales son iguales
  en los 126,225 pares de municipio y año.
- Las coordenadas de `municipios.csv` coinciden con las del Censo 2020, salvo en ocho municipios cuya cabecera no es la
  localidad 0001.
- Los porcentajes estatales de internet y agua de 2025 se reproducen, con 0.0062 puntos de diferencia como máximo, si las viviendas
  de los siete municipios sin dato se cuentan en el denominador. Es lo que hace el INEGI, y por eso su cifra de Nayarit es más baja.
- El índice de precios es idéntico al cuadro CP154 de Banxico en los 287 meses comparados, y la inflación anual que resulta es la
  del cuadro CP151 en 275 meses.
- El predial nacional de los datos abiertos es el mismo del anuario 2004-2007 del INEGI en 2004 (9,113,164,107 pesos) y en 2007
  (12,703,277,660 pesos). En 2005 y 2006 el INEGI lo corrigió después en menos de 0.002 %. La serie está en pesos corrientes.
- El valor agregado nacional de 2018 es de 9,983,800 millones en los datos abiertos y de 12,620,790 millones en la presentación
  del INEGI a precios de 2023; el de 2023 es igual en los dos. También son pesos corrientes.
"""
PENDIENTE = """## Lo que no se pudo comprobar

- Casi todas las segundas lecturas son de la misma institución que publica el dato. Sirven para encontrar errores de lectura en
  estos guiones; un error de la fuente estaría en las dos.
- El ingreso por persona no tiene una cifra oficial equivalente. Lo que se comparó es el ingreso por hogar, del que se calcula.
- Las finanzas municipales anteriores a 2025 solo se compararon con el total del país. La consulta del INEGI da una tabla a la vez
  y se pidieron dos: el país por año, y los estados con cuatro de ellos por municipio en 2025.
- Los Censos Económicos de 2004 a 2019 se compararon con los totales por estado de los mismos archivos. La segunda lectura por
  municipio es solo de la edición 2024.
- La pobreza nacional de 2010 y 2015 no se comparó: la cifra que se encontró es solo de 2020.
- Un municipio sin renglón de predial pudo haberlo cobrado. En 2025, 470 reportaron impuestos sin separar el predial y 236 no
  reportaron impuestos; la fuente no permite saber más.
"""

con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")


# ---------- utilidades ----------

def cargar(tabla, ruta):
    """Lee un CSV; solo son números las columnas que lo son en todos los archivos."""
    numeros = {"anio", "num", "den", "valor", "visto", "indice"}
    with open(ruta, encoding="utf-8") as f:
        columnas = {c: "DOUBLE" if c in numeros else "VARCHAR" for c in f.readline().strip().split(",")}
    con.execute(f"CREATE TABLE {tabla} AS SELECT * FROM read_csv('{ruta.as_posix()}', header = true, columns = {columnas})")


def consulta(sql, *datos):
    return con.execute(sql, list(datos)).fetchall()


def exportar(sql, archivo):
    con.execute(f"COPY ({sql}) TO '{(PARTES / archivo).as_posix()}' (HEADER)")


def cifra(x, decimales=0):
    return f"{x:,.{decimales}f}"


def dato(f, x):
    """Personas sin decimales, dinero sin decimales desde 100 y lo demás con dos."""
    entero = f["id"] == "poblacion" or ("precios" in f and f["factor"] == 1 and abs(x) >= 100)
    return cifra(x, 0 if entero else 2)


def diferencia(f, x, en_porcentaje):
    """Hasta cuatro decimales. Los totales se comparan en %; las proporciones, en puntos."""
    numero = "0" if abs(x) < 5e-5 else f"{x:.4f}".rstrip("0").rstrip(".")
    return numero + (" %" if en_porcentaje else " puntos" if f["factor"] == 100 else " años")


def donde(lugar, cuantos):
    return lugar if cuantos == 1 else f"{cuantos} municipios"


def periodos(anios):
    """[2011, 2012, 2013, 2017] como "2011-2013, 2017"."""
    tramos = []
    for a in anios:
        if tramos and a == tramos[-1][-1] + 1:
            tramos[-1].append(a)
        else:
            tramos.append([a])
    return ", ".join(f"{t[0]}-{t[-1]}" if len(t) > 2 else ", ".join(map(str, t)) for t in tramos)


def tabla(cabecera, renglones):
    lineas = [cabecera, ["---"] * len(cabecera), *renglones]
    return "\n".join("| " + " | ".join(str(c) for c in linea) + " |" for linea in lineas) + "\n"


# ---------- tablas de trabajo ----------

for nombre in ("valores", "oficiales", "sospechosas", "municipios"):
    cargar(nombre, RAIZ / f"{nombre}.csv")
cargar("segunda", PARTES / "segunda_vista.csv")
con.execute("CREATE TABLE fichas (indicador VARCHAR, factor DOUBLE, conteo BOOLEAN)")
con.executemany("INSERT INTO fichas VALUES (?, ?, ?)", [(f["id"], f["factor"], f["tipo"] == "conteo") for f in FICHAS])
for revision, sql in REVISIONES.items():
    assert consulta(sql)[0][0] == 0, revision

con.execute("""CREATE TABLE datos AS
    SELECT v.*, factor * num / coalesce(den, 1) AS valor, nombre || ', ' || region_nombre AS lugar, region
    FROM valores v JOIN fichas USING (indicador) JOIN municipios USING (codigo)""")
# Cada fila cuenta en su estado y en el país (región 00).
con.execute("""CREATE TABLE sumas AS
    SELECT indicador, zona AS region, anio, sum(num) AS num, sum(den) AS den
    FROM (SELECT indicador, anio, num, den, unnest(['00', region]) AS zona FROM datos) GROUP BY 1, 2, 3""")
con.execute("""CREATE TABLE comparacion AS
    SELECT s.indicador, nivel, region, CAST(anio AS INT) AS anio, valor AS publicado,
           conteo OR ends_with(o.indicador, '_num') AS es_total,
           if(es_total, num, factor * num / den) AS calculado,
           es_total OR s.indicador = 'ingreso_hogar' AS en_porcentaje,
           if(en_porcentaje, 100 * (calculado / publicado - 1), calculado - publicado) AS diferencia
    FROM oficiales o JOIN sumas s USING (region, anio) JOIN fichas f ON f.indicador = s.indicador
    WHERE s.indicador = replace(o.indicador, '_num', '')""")
exportar("""SELECT indicador, nivel, region, anio, calculado, publicado, round(diferencia, 6) AS diferencia,
                   if(en_porcentaje, '%', 'puntos') AS unidad FROM comparacion ORDER BY 1, 2, 3, 4""", "comparacion_oficiales.csv")
con.execute("""CREATE TABLE cobertura AS
    SELECT f.indicador, region, CAST(anio AS INT) AS anio, coalesce(s.den, 0) AS con_dato, p.num AS total
    FROM (VALUES ('dinero'), ('predial')) f(indicador)
    CROSS JOIN (SELECT region, anio, num FROM sumas WHERE indicador = 'poblacion' AND region NOT IN ('00', '09')) p
    LEFT JOIN sumas s USING (indicador, region, anio)
    WHERE anio <= (SELECT max(anio) FROM sumas WHERE indicador = 'dinero')""")
exportar("""SELECT indicador, region, anio, round(100 * con_dato / total, 1) AS porcentaje_poblacion
            FROM cobertura ORDER BY 1, 2, 3""", "cobertura_finanzas.csv")
estados = dict(consulta("SELECT DISTINCT region, region_nombre FROM municipios"))
nombres = dict(consulta("SELECT codigo, nombre FROM municipios"))


# ---------- partes del informe ----------

def resumen():
    total, dudosas = (consulta(f"SELECT count(*) FROM {t}")[0][0] for t in ("valores", "sospechosas"))
    renglones = []
    for f in FICHAS:
        menos, mas = consulta("""SELECT min(n), max(n) FROM (
                                     SELECT count(*) AS n FROM valores WHERE indicador = ? GROUP BY anio)""", f["id"])[0]
        dudas = consulta("SELECT count(*) FROM sospechosas WHERE indicador = ?", f["id"])[0][0]
        peor = {nivel: diferencia(f, d, p) for nivel, d, p in consulta("""
            SELECT nivel, max(abs(diferencia)), any_value(en_porcentaje)
            FROM comparacion WHERE indicador = ? GROUP BY 1""", f["id"])}
        renglones.append((f"`{f['id']}`", periodos(f["anios"]),
                          cifra(mas) if menos == mas else f"{cifra(menos)} a {cifra(mas)}", cifra(dudas),
                          peor.get("pais", "sin cifra"), peor.get("estado", "sin cifra")))
    return f"""# Verificación de los datos municipales de México

Generado el {date.today():%d/%m/%Y} por `verificar.py`. `reconstruir.py` rehace todos los archivos desde las descargas de `crudo/`;
`crudo/descargas.csv` guarda la dirección, la fecha y la huella SHA-256 de cada una.

`valores.csv` tiene {cifra(total)} filas: {len(FICHAS)} indicadores en {cifra(len(nombres))} municipios.
`sospechosas.csv` repite {cifra(dudosas)} de esas filas con el motivo de la duda. Siguen en `valores.csv` tal como las publica la fuente.

En `oficiales.csv`, los indicadores que terminan en `_num` (`dinero_num`, `predial_num`, `remesas_num` y `valor_agregado_num`) son
totales y se comparan con la suma de `num`. Los demás se comparan con `factor * suma(num) / suma(den)`.

## Resumen

""" + tabla(["Indicador", "Años", "Municipios por año", "Filas dudosas", "Mayor diferencia, país", "Mayor diferencia, estados"],
            renglones) + """
La diferencia es lo calculado con los municipios menos la cifra publicada, en el peor año. La causa está en cada indicador, y todas
las comparaciones, en `partes/comparacion_oficiales.csv`.

## Revisión de los archivos

`verificar.py` se detiene si alguna de estas cuentas no da cero:

""" + "\n".join(f"- {r}." for r in REVISIONES) + "\n"


def division():
    nuevos = [r for r in origenes() if r["codigo"] in POSTERIORES]
    anteriores = len(origenes()) - len(nuevos)
    return """## División municipal

Se usan los 2,469 municipios y alcaldías del Censo 2020. Nueve municipios creados después se suman a aquel donde vivía la mayor
parte de su gente en ese censo:

""" + tabla(["Municipio nuevo", "Se suma a"],
            [(f"{r['nombre']} ({r['codigo']})", f"{nombres[r['origen']]} ({r['origen']})") for r in nuevos]) + f"""
Las 460 localidades habitadas que hoy tienen esos nueve municipios se buscaron una por una en el Censo 2020. Aparecieron todas, con
161,918 habitantes.

El CONAPO reconstruye todos los años con los límites actuales. Las finanzas municipales, los Censos Económicos y Banxico siguen la
división de cada época, así que la gente de los {anteriores} municipios creados entre 1990 y 2020 se cuenta en el de origen hasta el
año en que la fuente los publica aparte. El origen se buscó con las localidades de los censos de 1990 a 2020; si un municipio salió de
varios, se usa el que aportó más población. La lista está en `origen_municipios.csv`, junto a los guiones.
"""


def por_anio(f):
    """Municipios con dato, extremos y total del país, un renglón por año."""
    ind = f["id"]
    filas = consulta("""
        SELECT CAST(d.anio AS INT) AS a, count(*), min(valor), arg_min(lugar, valor), count_if(valor = menor), median(valor),
               max(valor), arg_max(lugar, valor), count_if(valor = mayor),
               any_value(calculado), any_value(publicado), any_value(diferencia), any_value(en_porcentaje)
        FROM (SELECT *, min(valor) OVER (PARTITION BY anio) AS menor, max(valor) OVER (PARTITION BY anio) AS mayor
              FROM datos WHERE indicador = ?) d
        LEFT JOIN comparacion c ON c.indicador = d.indicador AND c.anio = d.anio AND nivel = 'pais'
        GROUP BY 1 ORDER BY 1""", ind)
    if len(filas) == 51:
        filas = [r for r in filas if r[0] in DEL_CONAPO]
    cubierto = {a: (f"{p:.1f} %", n) for a, p, n in consulta("""
        SELECT anio, 100 * sum(con_dato) / sum(total), count_if(con_dato < total / 2)
        FROM cobertura WHERE indicador = ? GROUP BY 1""", ind)}
    con_pais = any(r[10] is not None for r in filas)
    millones = " (millones)" if ind in MONTOS else ""
    cabecera = ["Año", "Municipios", *(["Población con dato", "Estados con menos de la mitad"] if cubierto else []),
                "Mínimo", "Mediana", "Máximo",
                *([f"País, calculado{millones}", f"País, publicado{millones}", "Diferencia"] if con_pais else [])]
    renglones = []
    for anio, cuantos, menor, lugar1, n1, mediana, mayor, lugar2, n2, calculado, publicado, dif, en_porcentaje in filas:
        pais = []
        if publicado is not None:
            pais = [cifra(x / 1e6, 1) if millones else dato(f, x) for x in (calculado, publicado)]
            pais.append(diferencia(f, dif, en_porcentaje))
        elif con_pais:
            pais = ["", "sin cifra", ""]
        renglones.append([anio, cifra(cuantos), *cubierto.get(anio, ()), f"{dato(f, menor)} ({donde(lugar1, n1)})",
                          dato(f, mediana), f"{dato(f, mayor)} ({donde(lugar2, n2)})", *pais])
    return tabla(cabecera, renglones)


def contra_estados(f):
    cuantas, media, peor, region, anio, en_porcentaje = consulta("""
        SELECT count(*), avg(abs(diferencia)), max(abs(diferencia)), arg_max(region, abs(diferencia)),
               arg_max(anio, abs(diferencia)), any_value(en_porcentaje)
        FROM comparacion WHERE indicador = ? AND nivel = 'estado'""", f["id"])[0]
    if not cuantas:
        return ""
    if peor < 5e-5:
        return f"Por estado hay {cifra(cuantas)} comparaciones y todas son iguales."
    media, peor = (diferencia(f, x, en_porcentaje) for x in (media, peor))
    return (f"Por estado hay {cifra(cuantas)} comparaciones. La diferencia media es de {media} y la mayor, de {peor}, "
            f"es la de {estados[region]} en {anio}.")


def poca_cobertura(f):
    """Estados y años en los que el agregado estatal describe a menos de la mitad de la gente."""
    filas = consulta("""SELECT region, list(anio ORDER BY anio) FROM cobertura
                        WHERE indicador = ? AND con_dato < total / 2 GROUP BY 1 ORDER BY 1""", f["id"])
    if not filas:
        return ""
    lista = "; ".join(f"{estados[r]} ({periodos(a)})" for r, a in filas)
    return (f"Estados y años en los que los municipios con dato suman menos de la mitad de la población: {lista}. "
            "El porcentaje de cada estado y año está en `partes/cobertura_finanzas.csv`.\n")


def dudosas(f):
    """Motivos de sospechosas.csv, con los tres municipios más grandes de cada uno."""
    filas = consulta("""
        WITH casos AS (
            SELECT regexp_replace(motivo, '(datos|variación) de [0-9]+ %', '\\1 de N %') AS motivo, codigo, count(*) AS filas,
                   max(coalesce(den, num)) AS tamano,
                   arg_max({'cual': lugar || ' ' || CAST(anio AS INT), 'valor': valor}, coalesce(den, num)) AS caso
            FROM (SELECT indicador, codigo, anio, unnest(string_split(motivo, '; ')) AS motivo FROM sospechosas)
            JOIN datos USING (indicador, codigo, anio) WHERE indicador = ? GROUP BY 1, 2)
        SELECT motivo, sum(filas), count(*), list(caso ORDER BY tamano DESC)[:3]
        FROM casos GROUP BY 1 ORDER BY 2 DESC, 1""", f["id"])
    if not filas:
        return "Ninguna fila dudosa.\n"
    return tabla(["Motivo de la duda", "Filas", "Municipios", "Ejemplos, de los municipios más grandes"],
                 [(motivo, cifra(n), cifra(m), "; ".join(f"{c['cual']}: {dato(f, c['valor'])}" for c in casos))
                  for motivo, n, m, casos in filas])


def indicador(f):
    partes = [f"### {f['nombre_es']} (`{f['id']}`)\n", f"Unidad: {f['unidad_es']}. Fuente: {f['fuente']}.\n"]
    if len(f["anios"]) == 51:
        partes.append("Los 2,469 municipios tienen dato en los 51 años. La tabla muestra siete.\n")
    partes += [por_anio(f), f"{contra_estados(f)} {NOTAS.get(f['id'], '')}".strip() + "\n", poca_cobertura(f), dudosas(f)]
    return "\n".join(p for p in partes if p.strip())


def segunda_lectura():
    con.execute("""CREATE TABLE lecturas AS
        SELECT vista, url, indicador, codigo, lugar, CAST(anio AS INT) AS anio, que, visto,
               CASE que WHEN 'num' THEN num WHEN 'den' THEN den ELSE valor END AS aqui
        FROM segunda JOIN datos USING (indicador, codigo, anio)""")
    factor = {f["id"]: f["factor"] for f in FICHAS}

    def unidad(ind, que):
        if que != "valor":
            return UNIDAD_NUM.get(ind, "pesos")
        return "%" if factor[ind] == 100 else "años" if ind == "escolaridad" else "pesos"

    renglones = []
    for vista, url, ind, que, anios, cuantas, municipios, peor in consulta("""
            SELECT vista, any_value(url), indicador, max(que), list_sort(list(DISTINCT anio)), count(*), count(DISTINCT codigo),
                   max(abs(aqui - visto)) FROM lecturas GROUP BY vista, indicador ORDER BY vista, indicador"""):
        renglones.append((f"[{vista}]({url})", f"`{ind}`", periodos(anios), cifra(cuantas), cifra(municipios),
                          f"{peor:.4f}".rstrip("0").rstrip(".") + " " + unidad(ind, que).replace("%", "puntos")))
    muestra = consulta("""
        SELECT vista, indicador, lugar, anio, que, aqui, visto FROM lecturas WHERE que <> 'den'
        QUALIFY row_number() OVER (PARTITION BY vista, indicador, que ORDER BY anio DESC, md5(codigo)) <= 5
        ORDER BY vista, indicador, que, lugar""")
    return """## Segunda lectura en otra publicación oficial

`segunda_vista.py` busca las mismas cifras en otra publicación y las compara municipio por municipio. Las del CONEVAL y las del
COESPO de Puebla se leyeron a mano en documentos PDF y están en `vistas_a_mano.csv`.

""" + tabla(["Publicación", "Indicador", "Años", "Cifras comparadas", "Municipios", "Mayor diferencia"], renglones) + """
Las diferencias son de redondeo; el comunicado del CONEVAL da un solo decimal. La tabla siguiente muestra cinco municipios de cada
comparación, del año más reciente y elegidos sin mirar el resultado. Las demás están en `partes/segunda_vista.csv`.

""" + tabla(["Publicación", "Indicador", "Municipio", "Año", "Aquí", "Allá", "Unidad"],
            [(vista, f"`{ind}`", lugar, anio, *(cifra(x, 2 if que == "valor" else 0) for x in (aqui, visto)), unidad(ind, que))
             for vista, ind, lugar, anio, que, aqui, visto in muestra])


def precios():
    cargar("indices", RAIZ / "precios.csv")
    primero, ultimo, cuantos = consulta("SELECT CAST(min(anio) AS INT), CAST(max(anio) AS INT), count(*) FROM indices")[0]
    con.execute(f"CREATE TABLE pruebas AS SELECT * FROM read_csv('{(PARTES / 'precios_pruebas.csv').as_posix()}', header = true)")
    pruebas = [(prueba, *(cifra(x, 2 if x < 100 else 0) for x in (calculado, publicado)), f"[INEGI]({url})")
               for prueba, calculado, publicado, url in consulta("SELECT * FROM pruebas")]
    monedas = {"MXN": "pesos", "USD": "dólares"}
    series = [(f"`{f['id']}`", f"{monedas[f['precios']['moneda']]} {f['precios']['base']}", f["precios"]["detalle"])
              for f in FICHAS if "precios" in f]
    return f"""## Precios

`precios.csv` tiene el promedio anual del INPC general, base segunda quincena de julio de 2018 = 100, de {primero} a {ultimo}
({cuantos} años). `precios.py` se detiene si a un año le falta algún mes: los {cuantos} tienen los doce. Se comprobó contra lo que
el INEGI publicó en su momento:

""" + tabla(["Prueba", "Calculado", "Publicado", "Boletín"], pruebas) + """
Todas las series de dinero vienen de la fuente en moneda corriente:

""" + tabla(["Indicador", "Moneda", "Cómo se sabe"], series)


informe = [resumen(), division(), "## Indicadores\n", *(indicador(f) for f in FICHAS), segunda_lectura(), precios(),
           UNICAS, PENDIENTE]
(RAIZ / "verificacion.md").write_text("\n".join(informe), encoding="utf-8", newline="\n")
print(f"verificacion.md: {len(REVISIONES)} revisiones en cero, {len(FICHAS)} indicadores")
