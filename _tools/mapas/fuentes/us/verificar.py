"""verificacion.md: cobertura, extremos, cifras dudosas y comparación con otras cifras oficiales.

Las tablas se calculan aquí con los archivos entregados. En partes/comparacion_oficiales.csv queda cada cifra
calculada con los condados junto a la publicada, con la parte de la población que vive en condados con dato.
"""
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import AQUI, PARTES, RAIZ

FICHAS = json.loads((RAIZ / "catalogo.json").read_text(encoding="utf-8"))
COMPLETA = 0.999  # un estado se compara si sus condados con dato reúnen al menos esta parte de su gente

# Si alguna de estas cuentas no da cero, el informe no se escribe.
REVISIONES = {
    "Filas repetidas: mismo indicador, condado y año":
        "SELECT count(*) - count(DISTINCT (indicador, codigo, anio)) FROM valores",
    "Claves que no son de un condado de 2025, como los totales de estado o las que perdieron el cero inicial":
        "SELECT count(*) FROM valores WHERE codigo NOT IN (SELECT codigo FROM municipios)",
    "Filas sin numerador":
        "SELECT count(*) FROM valores WHERE num IS NULL",
    "Conteos con denominador, y proporciones con el denominador vacío, en cero o negativo":
        "SELECT count(*) FROM valores JOIN fichas USING (indicador) WHERE conteo <> (den IS NULL) OR den <= 0",
    "Porcentajes por debajo de 0 o por encima de 100":
        "SELECT count(*) FROM valores JOIN fichas USING (indicador) WHERE factor = 100 AND num / den NOT BETWEEN 0 AND 1",
    "Años de dinero sin índice de precios":
        "SELECT count(*) FROM valores JOIN fichas USING (indicador) WHERE dinero AND anio NOT IN (SELECT anio FROM indices)",
    "Filas de `sospechosas.csv` distintas de las de `valores.csv`, o sin decir si se quitan":
        """SELECT count(*) FROM sospechosas s LEFT JOIN valores v USING (indicador, codigo, anio)
           WHERE s.num IS DISTINCT FROM v.num OR s.den IS DISTINCT FROM v.den OR quitar NOT IN ('si', 'no')""",
    "Nombres con letras mal codificadas":
        "SELECT count(*) FROM municipios WHERE regexp_matches(nombre || region_nombre, '[Ã�?]')",
}
MISMO_ARCHIVO = "La cifra publicada es el renglón del estado, o del país, en el mismo archivo."
EDADES = ("La cifra publicada suma los mismos archivos por condado, con los que aquí no tienen dato. Los archivos por estado son otra "
          "publicación y se comparan en la segunda lectura.")
FINANZAS = ("Hasta 2002 la cifra publicada es el renglón del estado en USA Counties. Desde 2007 es la suma de todos sus gobiernos "
            "locales, que se compara con el cuadro 1 de cada censo en la segunda lectura.")
EN_1992 = (" En 1992, y solo ese año, el renglón del estado trae más dinero de otros gobiernos que la suma de sus condados: 6.3 % del total en "
           "Massachusetts y 3.2 % en Pensilvania e Illinois. La fuente no dice por qué; los dos van como los publica.")
NOTAS = {
    "poblacion": EDADES, "menores15": EDADES, "mayores60": EDADES, "hispanos": EDADES,
    "extranjeros": MISMO_ARCHIVO, "superior": MISMO_ARCHIVO, "paro": MISMO_ARCHIVO, "internet": MISMO_ARCHIVO,
    "ingreso": MISMO_ARCHIVO,
    "valor_agregado": MISMO_ARCHIVO + " El total del país es entre 0.5 % y 0.7 % más alto que la suma de los estados porque incluye lo que "
                      "el gobierno federal, sobre todo el militar, hace fuera de Estados Unidos.",
    "pobreza": "La oficina ajusta los condados para que sumen el estado. Lo que falta es redondeo: el denominador de cada condado sale de "
               "una tasa con un solo decimal.",
    "sin_seguro": "El archivo no trae el país. La cifra publicada es la suma de los estados.",
    "vivienda": "No se compara: el promedio de las medianas de los condados no es la mediana del estado. La del estado y la del país son "
                "las que publica la oficina.",
    "dinero": FINANZAS + EN_1992, "predial": FINANZAS, "propios": FINANZAS + EN_1992,
}
# Por qué no coincide del todo cada publicación de la segunda lectura
NOTAS_VISTAS = {
    "Totales de población por condado": "Hasta 1979 redondeaba los condados a centenas y los estados a miles. En los ochenta la diferencia "
                                        "no pasa de 15 personas por condado, y desde 2000 no hay ninguna.",
    "Población por estado y edad": "De 1970 a 1979 y desde 2000 es igual. Los archivos de los ochenta son de otra edición; el que más se "
                                   "aparta es Hawái en 1980, con 0.64 % menos gente.",
    "Cuentas por estado del BEA": "Salen dos meses antes que las de condado y van en millones de dólares.",
    "Cuadro 1 del Censo de Gobiernos": "2007, 2012 y 2017 coinciden. El cuadro de 2022 es de octubre de 2024 y el archivo por gobierno se "
        "corrigió en julio de 2026: en Carolina del Sur, el cuadro cuenta 5,991 millones de dólares de hospitales locales y el archivo, "
        "2,572. En 2002 se apartan Alabama y Míchigan, que la oficina corrigió después.",
    "Archivo por condado del Censo de Gobiernos de 2012": "La oficina lo sumó en 2014, antes de corregir las respuestas de varios gobiernos "
        "en 2020. Que la mayoría coincida confirma la regla con la que se sumaron 2012, 2017 y 2022.",
    "Resumen de cada edición de SAIPE": "Trae los treinta condados con la tasa más alta y más baja de cada región del país, y diez estados.",
    "USA Counties (encuesta de 2005-2009)": "Son las cifras de 2009 leídas de otro archivo.",
    "Perfiles del centro de datos de Hawái": "Da un decimal.",
    "Informe del estado de Hawái sobre la población de 2025": "Da un decimal.",
    "Comunicado del BEA del 2 de diciembre de 2026": "Redondea a cien millones de dólares.",
    "County and City Data Book 2007": "El libro no da el predial: da los impuestos y qué parte es predial, con un decimal.",
}
TIPOS = {"condado": "condados", "parroquia": "parroquias", "ciudad independiente": "ciudades independientes", "borough": "boroughs",
         "área censal": "áreas censales", "región de planificación": "regiones de planificación", "municipio": "municipios",
         "ciudad y borough": "que son ciudad y borough a la vez", "distrito": "distrito"}
DIVISION = """
Se usan los de 2025, y cada fuente se llevó a ellos:

- Connecticut cambió en 2022 sus ocho condados por nueve regiones de planificación, que los parten. La población desde 2000 y las cuentas
  de la encuesta ACS se rehicieron sumando sus 169 pueblos. Lo que no se publica por pueblo queda sin dato hasta que cada fuente empezó a
  usar las regiones.
- Cuatro cambiaron solo de nombre o de código: Dade es Miami-Dade desde 1997; Wade Hampton, Kusilvak, y Shannon, Oglala Lakota, desde
  2015; Ste. Genevieve tiene otro código.
- Cinco se unieron enteros a un vecino y van sumados con él: las ciudades de Bedford, Clifton Forge y South Boston y el condado de
  Nansemond, en Virginia, y Washabaugh, en Dakota del Sur.
- En Alaska varias áreas se partieron, la última la de Valdez-Cordova, que en 2019 dio Chugach y Copper River. Los pedazos empiezan el año
  en que la fuente los separa, y el área vieja no se reparte.
- La Paz, Cibola, Manassas, Manassas Park y Poquoson salieron de otro condado con más de la décima parte de su gente: antes de eso, ni
  ellos ni el de origen tienen dato. A Broomfield y Kalawao se fue menos, y el de origen se deja como se publicó.

La columna `km2` de `municipios.csv` es la tierra de cada condado según el archivo de límites, sin los lagos ni el mar que quedan dentro de
su contorno.
"""
INDICADORES = """## Indicadores

Los extremos y la mediana no cuentan las cifras que se quitan. El total calculado del país sí las cuenta, porque también están en el
publicado, y se queda corto en los años en que falta gente: casi siempre es la de Connecticut. Una cifra dudosa puede tener varios
motivos y sale en el renglón de cada uno.
"""
UNICAS = """## Comprobaciones hechas una sola vez

Se hicieron el 23 y el 24 de diciembre de 2026 y `reconstruir.py` no las repite.

- La superficie de tierra de los 3,144 condados es la del
  [Gazetteer de 2025](https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_counties_national.zip).
- El cuadro B-4 del County and City Data Book 2007 da un decimal de `superior` y de `extranjeros` en 2000. Se leyeron 44 de sus 46 páginas:
  los 2,996 condados del primero y los 2,988 del segundo coinciden. En las otras dos el PDF trae el texto corrido; en una se miraron cinco
  condados sobre la imagen y también coinciden.
- La población de los estados en los noventa, y la de todos los condados de Alaska, California, Georgia, Hawái, Nueva York, Dakota del Sur,
  Texas y Virginia, está igual en los cuadros `co-est2001-12` en PDF. Son 8,120 cifras. Solo se apartan Alleghany y Halifax (Virginia),
  que aquí van con la ciudad que se les unió.
- El BEA publica en el mismo archivo el ingreso por persona ya dividido. Los 172 mil pares de condado y año son iguales al redondear.
- El comunicado del BEA del 2 de diciembre de 2026 da el producto de New York County y el de Issaquena a precios constantes. Son los del
  renglón 1 del archivo; aquí se usa el 3, en dólares corrientes.
- La mediana de `sin_seguro` entre los condados (9.4 % en 2022, 9.3 % en 2023 y 9.8 % en 2024) y sus extremos de 2022 y 2023 son los de los
  informes [P30-13](https://www2.census.gov/library/publications/2026/demo/p30-13.pdf) y
  [P30-14](https://www2.census.gov/library/publications/2026/demo/p30-14.pdf).
- La suma de los gobiernos de cada estado da el total por estado que viene en el mismo zip del Censo de Gobiernos: exacta en 2012, con
  0.003 % de diferencia como máximo en 2017 y con 0.25 % en 2022.
- Los saltos de finanzas que parecían errores se siguieron gobierno por gobierno y en documentos de cada estado. Los que resultaron ciertos
  se quedan, y el motivo de cada uno está en `sospechosas.csv` y en `unir.py`.
"""
PENDIENTE = """## Lo que no se pudo comprobar

- Casi todas las segundas lecturas son de la institución que publica el dato. Encuentran errores de lectura en estos guiones; un error de la
  fuente estaría en las dos.
- No se encontró otra publicación con `sin_seguro` por condado, ni con las edades por condado. De las edades se compararon las sumas por
  estado; de `sin_seguro`, la mediana y los extremos.
- El producto por condado en dólares corrientes solo se comparó por estado. El BEA lo anuncia por condado a precios constantes.
- `paro` no se pudo poner junto a la tasa oficial del BLS, que rechaza las descargas automáticas. Tampoco se pudo leer QuickFacts, la página
  del Census Bureau con las cifras de cada condado.
- En las finanzas quedan errores sin marcar. Las reglas comparan cada condado con su estado y con los censos vecinos, lo que entra con lo
  que sale, el registro del condado desde 2012 y el de cada gobierno en 2017 y 2022. No ven un error más chico ni el que se repite en todos
  los censos. La oficina avisa que no revisó esas cifras como una serie.
"""

con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")


# ---------- utilidades ----------

def cargar(tabla, ruta):
    """Lee un CSV; solo son números las columnas que lo son en todos los archivos."""
    numeros = {"num", "den", "valor", "indice", "calculado", "publicado"}
    with open(ruta, encoding="utf-8") as f:
        columnas = {c: "INT" if c == "anio" else "DOUBLE" if c in numeros else "VARCHAR" for c in f.readline().strip().split(",")}
    con.execute(f"""CREATE TABLE {tabla} AS SELECT * FROM
                    read_csv('{ruta.as_posix()}', header = true, columns = {columnas}, quote = '"', escape = '"')""")


def consulta(sql, *datos):
    return con.execute(sql, list(datos)).fetchall()


def cifra(x, decimales=0):
    return f"{x:,.{decimales}f}"


def dato(f, x):
    """Personas y dinero sin decimales; lo demás con uno."""
    return cifra(x, 0 if f["factor"] == 1 else 1)


def corto(x):
    """Hasta cuatro decimales, sin ceros de sobra."""
    return "0" if abs(x) < 5e-5 else f"{x:.4f}".rstrip("0").rstrip(".") if abs(x) < 10 else cifra(x)


def diferencia(f, x):
    """Las cuentas y el dinero se comparan en %; las proporciones, en puntos."""
    return corto(x) + (" %" if f["factor"] == 1 else " puntos")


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
cargar("indices", RAIZ / "precios.csv")
cargar("pruebas", PARTES / "precios_pruebas.csv")
cargar("segunda", PARTES / "segunda_vista.csv")
con.execute("CREATE TABLE fichas (indicador VARCHAR, factor DOUBLE, conteo BOOLEAN, dinero BOOLEAN)")
con.executemany("INSERT INTO fichas VALUES (?, ?, ?, ?)",
                [(f["id"], f["factor"], f["tipo"] == "conteo", "precios" in f) for f in FICHAS])
for revision, sql in REVISIONES.items():
    assert consulta(sql)[0][0] == 0, revision

con.execute("""CREATE TABLE datos AS
    SELECT v.*, factor * v.num / coalesce(v.den, 1) AS valor, nombre || ', ' || region_nombre AS lugar, region, p.num AS personas,
           coalesce(quitar = 'si', false) AS fuera
    FROM valores v JOIN fichas USING (indicador) JOIN municipios USING (codigo) LEFT JOIN sospechosas s USING (indicador, codigo, anio)
    LEFT JOIN valores p ON p.indicador = 'poblacion' AND (p.codigo, p.anio) = (v.codigo, v.anio)""")
# Cada condado cuenta en su estado y en el país (región 00). `cubre` es la parte de la gente que vive en condados con dato.
con.execute("""CREATE TABLE comparacion AS
    SELECT s.indicador, o.nivel, region, anio, o.valor AS publicado, factor * s.num / if(conteo, 1, s.den) AS calculado,
           s.personas / p.valor AS cubre, if(factor = 1, 100 * (calculado / publicado - 1), calculado - publicado) AS diferencia
    FROM (SELECT indicador, zona AS region, anio, sum(num) AS num, sum(den) AS den, sum(personas) AS personas
          FROM (SELECT *, unnest(['00', region]) AS zona FROM datos) GROUP BY ALL) s
    JOIN fichas USING (indicador) JOIN oficiales o USING (indicador, region, anio)
    JOIN oficiales p ON p.indicador = 'poblacion' AND (p.region, p.anio) = (o.region, o.anio)""")
con.execute(f"""COPY (SELECT indicador, nivel, region, anio, round(calculado, 6) AS calculado, publicado, round(diferencia, 6) AS diferencia,
                             if(factor = 1, '%', 'puntos') AS unidad, round(100 * cubre, 2) AS porcentaje_poblacion
                      FROM comparacion JOIN fichas USING (indicador) ORDER BY 1, 2, 3, 4)
                TO '{(PARTES / 'comparacion_oficiales.csv').as_posix()}' (HEADER)""")
con.execute("DELETE FROM comparacion WHERE indicador = 'vivienda'")
estados = dict(consulta("SELECT DISTINCT region, region_nombre FROM municipios")) | {"00": "Estados Unidos"}


# ---------- partes del informe ----------

def resumen():
    total, dudosas, fuera = consulta("""SELECT (SELECT count(*) FROM valores), count(*), count_if(quitar = 'si') FROM sospechosas""")[0]
    renglones = []
    for f in FICHAS:
        menos, mas = consulta("""SELECT min(n), max(n) FROM (
                                     SELECT count(*) AS n FROM valores WHERE indicador = ? GROUP BY anio)""", f["id"])[0]
        dudas, quitadas = consulta("SELECT count(*), count_if(quitar = 'si') FROM sospechosas WHERE indicador = ?", f["id"])[0]
        peor = {nivel: diferencia(f, d) for nivel, d in consulta("""
            SELECT nivel, max(abs(diferencia)) FROM comparacion WHERE indicador = ? AND cubre >= ? GROUP BY 1""", f["id"], COMPLETA)}
        renglones.append((f"`{f['id']}`", periodos(f["anios"]), cifra(mas) if menos == mas else f"{cifra(menos)} a {cifra(mas)}",
                          cifra(dudas), cifra(quitadas), peor.get("pais", "no se compara"), peor.get("region", "no se compara")))
    return f"""# Verificación de los datos por condado de Estados Unidos

Generado el {date.today():%d/%m/%Y} por `verificar.py`. `reconstruir.py` rehace todos los archivos desde las descargas de `crudo/`;
`crudo/descargas.csv` guarda la dirección, la fecha y la huella SHA-256 de cada una.

`valores.csv` tiene {cifra(total)} filas: {len(FICHAS)} indicadores en {cifra(consulta("SELECT count(*) FROM municipios")[0][0])} condados y
equivalentes. `sospechosas.csv` repite {cifra(dudosas)} de esas filas con el motivo de la duda; {cifra(fuera)} llevan `quitar` = si, porque
no pueden ser ciertas o no dicen nada. Todas siguen en `valores.csv` tal como las publica la fuente.

## Resumen

""" + tabla(["Indicador", "Años", "Condados por año", "Dudosas", "Se quitan", "Mayor diferencia, país", "Mayor diferencia, estados"],
            renglones) + f"""
La diferencia es lo calculado con los condados menos la cifra de `oficiales.csv`, en el peor año. Se comparan los estados y años en los que
los condados con dato reúnen al menos el {100 * COMPLETA:.1f} % de la gente. Lo que se comparó con otras publicaciones está en la segunda lectura,
y todas las cuentas, en `partes/comparacion_oficiales.csv`.

## Revisión de los archivos

`verificar.py` se detiene si alguna de estas cuentas no da cero:

""" + "\n".join(f"- {r}." for r in REVISIONES) + "\n"


def division():
    tipos = ", ".join(f"{cifra(n)} {TIPOS[t]}" for t, n in consulta("SELECT tipo, count(*) FROM municipios GROUP BY 1 ORDER BY 2 DESC"))
    vacios = consulta("""
        SELECT f.indicador, min(anio) FILTER (region = '09'), min(anio) FILTER (region = '02' AND n = todos), min(anio)
        FROM (SELECT indicador, region, anio, count(*) AS n FROM datos GROUP BY ALL) f
        JOIN (SELECT region, count(*) AS todos FROM municipios GROUP BY 1) USING (region) GROUP BY 1""")
    orden = [f["id"] for f in FICHAS]
    renglones = [(f"`{ind}`", primero, connecticut, alaska)
                 for ind, connecticut, alaska, primero in sorted(vacios, key=lambda r: orden.index(r[0]))]
    return f"""## División

Los 50 estados y el Distrito de Columbia tienen {cifra(consulta("SELECT count(*) FROM municipios")[0][0])} condados y equivalentes: {tipos}.
Puerto Rico y los demás territorios no van, porque varias de las fuentes no los cubren.
{DIVISION}
""" + tabla(["Indicador", "Primer año", "Connecticut, desde", "Alaska completa, desde"], renglones) + """
Además falta casi siempre Kalawao (Hawái), con 82 habitantes: ni los modelos de pobreza y seguro médico ni el Censo de Gobiernos lo traen.
"""


def por_anio(f):
    """Condados con dato, extremos y total del país. Si la serie tiene más de una docena de años, uno de cada cinco."""
    filas = consulta("""
        SELECT anio, any_value(cuantos), min(valor), arg_min(lugar, valor), count_if(valor = menor), median(valor), max(valor),
               arg_max(lugar, valor), any_value(cubre), any_value(calculado), any_value(publicado), any_value(diferencia)
        FROM (SELECT *, count(*) OVER (PARTITION BY anio) AS cuantos, min(valor) FILTER (NOT fuera) OVER (PARTITION BY anio) AS menor
              FROM datos WHERE indicador = ?) d
        LEFT JOIN (FROM comparacion WHERE nivel = 'pais') c USING (indicador, anio)
        WHERE NOT fuera GROUP BY 1 ORDER BY 1""", f["id"])
    if len(filas) > 12:
        filas = [r for r in filas if r[0] % 5 == 0 or r in (filas[0], filas[-1])]
    renglones = []
    for anio, cuantos, menor, lugar1, empatan, mediana, mayor, lugar2, cubre, calculado, publicado, dif in filas:
        pais = () if publicado is None else (f"{100 * cubre:.1f} %", dato(f, calculado), dato(f, publicado), diferencia(f, dif))
        renglones.append((anio, cifra(cuantos), f"{dato(f, menor)} ({lugar1 if empatan == 1 else f'{empatan} condados'})", dato(f, mediana),
                          f"{dato(f, mayor)} ({lugar2})", *pais))
    return tabla(["Año", "Condados", "Mínimo", "Mediana", "Máximo",
                  *(("Gente con dato", "País, calculado", "País, publicado", "Diferencia") if pais else ())], renglones)


def contra_estados(f):
    cuantas, media, peor, region, anio = consulta("""
        SELECT count(*), avg(abs(diferencia)), max(abs(diferencia)), arg_max(region, abs(diferencia)), arg_max(anio, abs(diferencia))
        FROM comparacion WHERE indicador = ? AND nivel = 'region' AND cubre >= ?""", f["id"], COMPLETA)[0]
    if not cuantas:
        return ""
    if peor < 5e-5:
        return f"Por estado hay {cifra(cuantas)} comparaciones y todas son iguales."
    return (f"Por estado hay {cifra(cuantas)} comparaciones. La diferencia media es de {diferencia(f, media)} y la mayor, de "
            f"{diferencia(f, peor)}, es la de {estados[region]} en {anio}.")


def dudosas(f):
    """Motivos de sospechosas.csv, con los tres condados más grandes de cada uno."""
    filas = consulta("""
        WITH casos AS (
            SELECT motivo, quitar, codigo, count(*) AS filas, max(personas) AS tamano,
                   arg_max({'cual': lugar || ' ' || anio, 'valor': d.valor}, personas) AS caso
            FROM (SELECT indicador, codigo, anio, quitar, unnest(string_split(motivo, '; ')) AS motivo FROM sospechosas)
            JOIN datos d USING (indicador, codigo, anio) WHERE indicador = ? GROUP BY 1, 2, 3)
        SELECT motivo, quitar, sum(filas), count(*), list(caso ORDER BY tamano DESC)[:3]
        FROM casos GROUP BY 1, 2 ORDER BY 2 DESC, 3 DESC, 1""", f["id"])
    if not filas:
        return "Ninguna cifra dudosa.\n"
    return tabla(["Motivo de la duda", "Se quita", "Filas", "Condados", "Ejemplos, de los condados más grandes"],
                 [(motivo, quitar.replace("si", "sí"), cifra(n), cifra(m), "; ".join(f"{c['cual']}: {dato(f, c['valor'])}" for c in casos))
                  for motivo, quitar, n, m, casos in filas])


def indicador(f):
    return "\n".join((f"### {f['nombre_es']} (`{f['id']}`)\n", f"Unidad: {f['unidad_es']}. Fuente: {f['fuente']}.\n", por_anio(f),
                      f"{contra_estados(f)} {NOTAS[f['id']]}".strip() + "\n", dudosas(f)))


def segunda_lectura():
    """Cada publicación contra valores.csv, o contra oficiales.csv si la cifra es de un estado o del país."""
    con.execute("""CREATE TABLE lecturas AS
        SELECT *, CAST(visto AS DOUBLE) AS alla, CASE WHEN que = 'valor' AND factor = 100 THEN 'puntos'
                  WHEN indicador = 'poblacion' OR factor = 100 THEN 'personas' ELSE '%' END AS unidad,
               if(unidad = '%', 100 * abs(aqui / alla - 1), abs(aqui - alla)) AS aparta,
               -- iguales: hasta donde llega el redondeo de lo publicado, y a lo sumo media décima
               abs(aqui - alla) <= 0.5000001 / power(10, least(length(split_part(visto, '.', 2)), 1)) AS igual
        FROM (SELECT s.*, lugar, CASE que WHEN 'num' THEN num WHEN 'den' THEN den ELSE valor END AS aqui
              FROM segunda s JOIN datos USING (indicador, codigo, anio)
              UNION ALL
              SELECT s.*, NULL, o.valor FROM segunda s JOIN oficiales o ON (o.indicador, o.region, o.anio) = (s.indicador, s.codigo, s.anio))
        JOIN fichas USING (indicador)""")
    con.executemany("UPDATE lecturas SET lugar = ? WHERE codigo = ?", [(nombre, region) for region, nombre in estados.items()])

    def renglones(a_mano):
        for vista, url, ind, unidad, anios, cuantas, lugares, iguales, casi, peor, lugar, anio in consulta(f"""
                SELECT vista, any_value(url), indicador, unidad, list_sort(list(DISTINCT anio)), count(*), count(DISTINCT codigo),
                       count_if(igual), quantile_cont(aparta, 0.95), max(aparta), arg_max(lugar, aparta), arg_max(anio, aparta)
                FROM lecturas WHERE {'' if a_mano else 'NOT'} vista IN (SELECT DISTINCT vista FROM a_mano)
                GROUP BY vista, indicador, unidad ORDER BY vista, indicador, unidad"""):
            cual = f"[{vista}]({url})" if a_mano or url.endswith("/") or "bea.gov" in url else vista
            yield (cual, f"`{ind}`", periodos(anios), cifra(cuantas), cifra(lugares), cifra(iguales), f"{corto(casi)} {unidad}",
                   f"{corto(peor)} {unidad}" + (f" ({lugar}, {anio})" if peor >= 5e-5 else ""))

    cargar("a_mano", AQUI / "vistas_a_mano.csv")
    cabecera = ["Publicación", "Indicador", "Años", "Cifras", "Lugares", "Iguales", "95 de cada 100 se apartan menos de", "Mayor diferencia"]
    sin_pareja = consulta("SELECT (SELECT count(*) FROM segunda) - count(*) FROM lecturas")[0][0]
    muestra = consulta("""SELECT vista, indicador, lugar, anio, que, aqui, alla, factor FROM lecturas
                          WHERE vista IN (SELECT DISTINCT vista FROM a_mano)
                          QUALIFY row_number() OVER (PARTITION BY vista, indicador, que ORDER BY anio DESC, md5(codigo)) <= 5
                          ORDER BY vista, indicador, que, lugar""")
    unidad = {"num": "numerador", "den": "denominador", "valor": "valor"}
    return """## Segunda lectura en otra publicación oficial

`segunda_vista.py` busca las mismas cifras en otra publicación y las compara una por una. Lo que es de un estado o del país se compara con
`oficiales.csv`. Una cifra es igual si la diferencia no pasa del redondeo de lo publicado.

""" + tabla(cabecera, renglones(False)) + "\n" + "\n".join(f"- {v}: {n}" for v, n in NOTAS_VISTAS.items()
                                                          if consulta("SELECT count(*) FROM a_mano WHERE vista = ?", v)[0][0] == 0) + f"""

Otras {cifra(sin_pareja)} cifras no tienen con qué compararse: son de los condados viejos de Connecticut y de áreas de Alaska que ya no existen.

### Leídas a mano en documentos y comunicados

Están en `vistas_a_mano.csv`, junto a los guiones.

""" + tabla(cabecera, renglones(True)) + "\n" + "\n".join(f"- {v}: {n}" for v, n in NOTAS_VISTAS.items()
                                                         if consulta("SELECT count(*) FROM a_mano WHERE vista = ?", v)[0][0]) + """

Cinco lugares de cada comparación, del año más reciente y elegidos sin mirar el resultado:

""" + tabla(["Publicación", "Indicador", "Lugar", "Año", "Qué", "Aquí", "Allá"],
            [(vista, f"`{ind}`", lugar, anio, unidad[que],
              *(cifra(x, 2 if que == "valor" and factor == 100 else 0) for x in (aqui, alla)))
             for vista, ind, lugar, anio, que, aqui, alla, factor in muestra])


def precios():
    primero, ultimo, cuantos, peor = consulta("SELECT min(anio), max(anio), count(*), max(abs(calculado - publicado)) FROM pruebas")[0]
    [(otra,)] = consulta("SELECT any_value(url) FROM pruebas")
    pruebas = [(anio, cifra(calculado, 3), cifra(publicado, 1)) for anio, calculado, publicado in consulta(
        "SELECT anio, calculado, publicado FROM pruebas WHERE anio % 10 = 0 OR anio >= 2024 ORDER BY 1")]
    series = [(f"`{f['id']}`", f["precios"]["detalle"]) for f in FICHAS if "precios" in f]
    return f"""## Precios

`precios.csv` tiene el promedio anual del índice de precios al consumidor (CPI-U, todos los artículos, promedio de ciudades, 1982-1984 = 100)
de {primero} a {ultimo}, calculado con los índices de cada mes que entrega la API pública del Bureau of Labor Statistics. En octubre de 2025 no
hubo encuesta, y la oficina promedia ese año con los otros once meses. Los {cuantos} años se compararon con la
[tabla de la Reserva Federal de Minneapolis]({otra}), que da un decimal: la mayor diferencia es de {corto(peor)}.

""" + tabla(["Año", "Calculado", "Publicado"], pruebas) + """
Todas las series de dinero están en dólares corrientes:

""" + tabla(["Indicador", "Cómo se sabe"], series) + """
Los índices se consultaron el 23 de diciembre de 2026. El BLS pide citarlo y advertir que no responde por los datos ni por lo que se calcule
con ellos después de consultarlos en BLS.gov ([condiciones](https://www.bls.gov/developers/termsOfService.htm)).
"""


informe = [resumen(), division(), INDICADORES,
           *(indicador(f) for f in FICHAS), segunda_lectura(), precios(), UNICAS, PENDIENTE]
(RAIZ / "verificacion.md").write_text("\n".join(informe), encoding="utf-8", newline="\n")
print(f"verificacion.md: {len(REVISIONES)} revisiones en cero, {len(FICHAS)} indicadores")
