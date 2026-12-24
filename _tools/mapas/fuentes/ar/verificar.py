"""verificacion.md: cobertura, extremos, filas dudosas y comparación con otras cifras oficiales.

Las tablas se calculan aquí con los archivos entregados. En partes/ quedan todas las comparaciones:
comparacion_oficiales.csv, la suma de los departamentos junto a la cifra de la provincia o del país, y
comparacion_segunda_vista.csv, cada cifra junto a la de otro cuadro.
"""
import json
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import MALVINAS, PARTES, RAIZ

FICHAS = json.loads((RAIZ / "catalogo.json").read_text(encoding="utf-8"))
MUESTRA = (1991, 2001, 2010, 2022, 2023, 2026, 2030, 2035)  # años de la población que se muestran, de los 17

# Si alguna de estas cuentas no da cero, el informe no se escribe.
REVISIONES = {
    "Filas repetidas: mismo indicador, departamento y año":
        "SELECT count(*) - count(DISTINCT (indicador, codigo, anio)) FROM valores",
    "Claves que no son de un departamento, como los totales de provincia o las que perdieron el cero inicial":
        "SELECT count(*) FROM valores WHERE codigo NOT IN (SELECT codigo FROM municipios)",
    "Datos en las Islas Malvinas (Falkland Islands), que van sin ninguno":
        f"SELECT count(*) FROM valores WHERE codigo = '{MALVINAS}'",
    "Filas sin numerador":
        "SELECT count(*) FROM valores WHERE num IS NULL",
    "Conteos con denominador, y proporciones con el denominador vacío, en cero o negativo":
        "SELECT count(*) FROM valores JOIN fichas USING (indicador) WHERE conteo <> (den IS NULL) OR den <= 0",
    "Porcentajes de más de 100":
        "SELECT count(*) FROM datos JOIN fichas USING (indicador) WHERE factor = 100 AND indicador <> 'empleo' AND valor > 100",
    "Filas de `sospechosas.csv` distintas de las de `valores.csv`":
        """SELECT count(*) FROM sospechosas s ANTI JOIN valores v ON (s.indicador, s.codigo, s.anio, s.num) =
           (v.indicador, v.codigo, v.anio, v.num) AND s.den IS NOT DISTINCT FROM v.den""",
    "Cifras de la segunda lectura sin pareja aquí":
        "SELECT count(*) FROM lecturas WHERE aqui IS NULL",
    "Cifras de los censos por departamento con otro numerador u otro denominador en el segundo cuadro":
        """SELECT count(*) FROM lecturas WHERE departamento AND starts_with(vista, 'Cuadros del Censo')
           AND (num_aqui <> num OR den_aqui IS DISTINCT FROM den)""",
}
# Por qué la suma de los departamentos no da la cifra publicada, cuando no es por los que faltan.
NOTAS = {
    "poblacion": "En 2022 la diferencia son las 81 personas de la Antártida.",
    "salario": "En el país falta la Ciudad de Buenos Aires, que la fuente da en un solo bloque y paga más: al sumarla, la diferencia "
               "es de 0.35 % como mucho en los siete años. En las provincias es el empleo sin lugar fijo, que la fuente no le "
               "asigna a ningún departamento y pesa más en Neuquén y Santa Cruz.",
    "empleo": "Lo que falta es el empleo sin lugar fijo, que la fuente no le asigna a ningún departamento, y el de la Ciudad de "
              "Buenos Aires, que da en un solo bloque.",
    "industria": "Faltan la Ciudad de Buenos Aires, el empleo sin lugar fijo y los departamentos en los que la fuente tapa la "
                 "cifra, que son los que tienen menos de tres lugares de trabajo del sector y alguno más.",
}
UNICAS = """## Comprobaciones hechas una sola vez

Se hicieron el 23 y el 24 de diciembre de 2026 y `reconstruir.py` no las repite.

- Agua de 1991. El cuadro V6-D cuenta a las personas según de dónde sale su agua y el V16-D, el que se usa, según los servicios de
  la vivienda. En 522 lugares el porcentaje de gente con red pública difiere 0.32 puntos en la mediana y menos de 2.3 puntos en el
  95 % de los casos. El peor es Guasayán (Santiago del Estero), con 7.8, donde muchos no contestaron una de las dos preguntas. Con
  las cloacas son 0.34 en la mediana y 8.6 en el peor, Zárate (Buenos Aires), por la misma razón.
- Cloacas de 2010. No hay un cuadro con la misma definición. El H2 cuenta 6,473,354 hogares conectados y 99,458 de ellos descargan
  el inodoro con balde. La resta es la cifra de aquí, 6,373,896.
- Estudios superiores de 2010. El cuadro P29 da 3,301,435 personas de 25 años o más con la carrera completa y aquí son 3,363,119. El
  cuadro deja fuera a quienes ya se graduaron y siguen estudiando.
- Empleo sin aportes de 2001. El cuadro 9.6 da 2,382,350 asalariados a los que no les descuentan ni aportan, y aparte 136,146 que
  aportan por su cuenta. La suma es la cifra de aquí.
- Empleo sin aportes de 2010. El cuadro P60 da para Formosa 36.5 % y para Jujuy 35.8 %, y la base pública, 38 % y 36.9 %. El total
  de la provincia queda cerca, pero el reparto por departamento no puede ser cierto: en Bermejo (Formosa) salen 41 % en 2001, 5 % en
  2010 y 59 % en 2022. Por eso ese año no se usa.
- Puestos de trabajo. El archivo del OEDE por tamaño de empresa da los mismos puestos en los 585 casos de departamento y año en que
  no tapa ninguna celda.
- El OEDE cuenta puestos y el informe del SIPA, personas. En 2025 los puestos son 7.4 % más, y de 3 a 13 % según la provincia.
- La población de 1991 se le asignó a cada departamento por la de 2001, que viene en el mismo cuadro y no se repite dentro de
  ninguna provincia. Los cuadros de 1991 se reconocieron igual, por la población que cuentan los microdatos.
"""
PENDIENTE = """## Lo que no se pudo comprobar

- Las segundas lecturas de los censos son del mismo INDEC. Sirven para encontrar errores de lectura en estos guiones; un error de la
  fuente estaría en las dos. Es el caso del agua de Avellaneda (Santiago del Estero) en 2001: el cuadro publicado trae la misma
  cifra rara que la base, y por eso se aparta.
- No hay otro cuadro por departamento de las necesidades básicas insatisfechas ni de los estudios superiores de 2022. La primera se
  comparó por provincia y país; la segunda sale de la misma consulta que los demás indicadores de ese censo.
- Los cuadros de 2001 y de 2010 por departamento son un archivo cada uno. Se leyeron los de 12 departamentos de 2001 y 14 de 2010,
  grandes, medianos y chicos.
- El empleo y los sueldos por departamento solo los publica el OEDE. La segunda lectura es de otro archivo suyo.
- Las estimaciones de población por departamento no tienen otra fuente. Lo que se comparó es que sumen las proyecciones por
  provincia.
"""

con = duckdb.connect()
con.execute("SET memory_limit = '1500MB'")


# ---------- utilidades ----------

def cargar(tabla, ruta):
    """Lee un CSV; solo son números las columnas que lo son en todos los archivos."""
    numeros = {"anio", "num", "den", "valor", "calculado", "publicado"}
    with open(ruta, encoding="utf-8") as f:
        columnas = {c: "DOUBLE" if c in numeros else "VARCHAR" for c in f.readline().strip().split(",")}
    con.execute(f"CREATE TABLE {tabla} AS SELECT * FROM read_csv('{ruta.as_posix()}', header = true, columns = {columnas})")


def consulta(sql, *datos):
    return con.execute(sql, list(datos)).fetchall()


def exportar(sql, archivo):
    con.execute(f"COPY ({sql}) TO '{(PARTES / archivo).as_posix()}' (HEADER)")


def cifra(x, decimales=0):
    return f"{x:,.{decimales}f}"


def dato(ind, x):
    return cifra(x, 0 if ind in ("poblacion", "salario") else 2)


def diferencia(ind, x):
    """Hasta cuatro decimales. La población y el sueldo se comparan en %; las proporciones, en puntos."""
    numero = "0" if abs(x) < 5e-5 else f"{x:.4f}".rstrip("0").rstrip(".")
    return numero + (" %" if ind in ("poblacion", "salario") else " puntos")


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


def lista(sql, *datos):
    """Los departamentos de una consulta, agrupados por provincia."""
    return "; ".join(f"{provincia}: {', '.join(lugares)}" for provincia, lugares in consulta(f"""
        SELECT region_nombre, list(nombre ORDER BY nombre) FROM municipios WHERE {sql} GROUP BY 1 ORDER BY 1""", *datos))


# ---------- tablas de trabajo ----------

for nombre in ("valores", "oficiales", "sospechosas", "municipios"):
    cargar(nombre, RAIZ / f"{nombre}.csv")
cargar("segunda", PARTES / "segunda_vista.csv")
con.execute("CREATE TABLE fichas (indicador VARCHAR, factor DOUBLE, conteo BOOLEAN)")
con.executemany("INSERT INTO fichas VALUES (?, ?, ?)", [(f["id"], f["factor"], f["tipo"] == "conteo") for f in FICHAS])
con.execute("CREATE MACRO contraste(ind, aqui, alla) AS if(ind IN ('poblacion', 'salario'), 100 * (aqui / alla - 1), aqui - alla)")

con.execute("""CREATE TABLE datos AS
    SELECT v.* REPLACE (CAST(anio AS INT) AS anio), factor * num / coalesce(den, 1) AS valor,
           nombre || ', ' || region_nombre AS lugar, region
    FROM valores v JOIN fichas USING (indicador) JOIN municipios USING (codigo)""")
# Cada fila cuenta en su provincia y en el país (región 00).
con.execute("""CREATE TABLE sumas AS
    SELECT indicador, zona AS region, anio, any_value(factor) * sum(num) / coalesce(sum(den), 1) AS calculado
    FROM (SELECT indicador, anio, num, den, unnest(['00', region]) AS zona FROM datos) JOIN fichas USING (indicador)
    GROUP BY 1, 2, 3""")
con.execute("""CREATE TABLE comparacion AS
    SELECT indicador, nivel, region, CAST(anio AS INT) AS anio, calculado, valor AS publicado,
           contraste(indicador, calculado, publicado) AS diferencia
    FROM oficiales JOIN sumas USING (indicador, region, anio)""")
con.execute("""CREATE TABLE lecturas AS
    SELECT vista, s.url, s.indicador, s.lugar AS codigo, CAST(s.anio AS INT) AS anio, d.codigo IS NOT NULL AS departamento,
           coalesce(d.lugar, p.region_nombre, 'País') AS lugar, d.num AS num_aqui, d.den AS den_aqui, s.num, s.den,
           coalesce(d.valor, o.valor) AS aqui, factor * s.num / coalesce(s.den, 1) AS alla,
           contraste(s.indicador, aqui, alla) AS diferencia
    FROM segunda s JOIN fichas USING (indicador)
    LEFT JOIN datos d ON (d.indicador, d.codigo, d.anio) = (s.indicador, s.lugar, s.anio)
    LEFT JOIN oficiales o ON (o.indicador, o.region, o.anio) = (s.indicador, s.lugar, s.anio)
    LEFT JOIN (SELECT DISTINCT region, region_nombre FROM municipios) p ON p.region = s.lugar""")
for revision, sql in REVISIONES.items():
    assert consulta(sql)[0][0] == 0, revision
exportar("""SELECT indicador, nivel, region, anio, calculado, publicado, round(diferencia, 6) AS diferencia,
                   if(indicador IN ('poblacion', 'salario'), '%', 'puntos') AS unidad FROM comparacion ORDER BY 1, 2, 3, 4""",
         "comparacion_oficiales.csv")
exportar("""SELECT vista, indicador, codigo, lugar, anio, aqui, alla, round(diferencia, 6) AS diferencia,
                   if(indicador IN ('poblacion', 'salario'), '%', 'puntos') AS unidad FROM lecturas ORDER BY 1, 2, 3, 5""",
         "comparacion_segunda_vista.csv")
provincias = dict(consulta("SELECT DISTINCT region, region_nombre FROM municipios"))


# ---------- partes del informe ----------

def resumen():
    total, dudosas, quitadas = (consulta(f"SELECT count(*) FROM {t}")[0][0] for t in (
        "valores", "sospechosas", "sospechosas WHERE quitar = 'si'"))
    renglones = []
    for f in FICHAS:
        ind = f["id"]
        menos, mas = consulta("""SELECT min(n), max(n) FROM (
                                     SELECT count(*) AS n FROM valores WHERE indicador = ? GROUP BY anio)""", ind)[0]
        dudas, fuera = consulta("SELECT count(*), count(*) FILTER (quitar = 'si') FROM sospechosas WHERE indicador = ?", ind)[0]
        ultimo = consulta("""SELECT nivel, max(abs(diferencia)) FROM comparacion
                             WHERE indicador = ? AND anio >= 2022 GROUP BY 1""", ind)
        peor = {nivel: diferencia(ind, d) for nivel, d in ultimo}
        otra = consulta("SELECT count(*), max(abs(diferencia)) FROM lecturas WHERE indicador = ?", ind)[0]
        renglones.append((f"`{ind}`", periodos(f["anios"]), cifra(mas) if menos == mas else f"{cifra(menos)} a {cifra(mas)}",
                          f"{dudas} ({fuera})", peor["pais"], peor["region"], cifra(otra[0]), diferencia(ind, otra[1])))
    return f"""# Verificación de los datos por departamento de Argentina

Generado el {date.today():%d/%m/%Y} por `verificar.py`. `reconstruir.py` rehace todos los archivos desde las descargas de `crudo/`;
`crudo/descargas.csv` guarda la dirección, la fecha y la huella SHA-256 de cada una.

`valores.csv` tiene {cifra(total)} filas: {len(FICHAS)} indicadores en 527 departamentos.
`sospechosas.csv` repite {dudosas} de esas filas con el motivo de la duda, y en {quitadas} dice que hay que quitarlas.
`oficiales.csv` trae la cifra de cada provincia y del país como la publica la fuente, con toda su gente, también la de los
departamentos que aquí no tienen dato.

## Resumen

""" + tabla(["Indicador", "Años", "Departamentos por año", "Filas dudosas (se quitan)", "Suma contra oficial, país",
             "Suma contra oficial, provincias", "Cifras leídas en otro cuadro", "Mayor diferencia con ellas"], renglones) + """
"Suma contra oficial" es la mayor diferencia desde 2022 entre lo que dan los departamentos y la cifra de la fuente. La causa está en
cada indicador, y los demás años, en `partes/comparacion_oficiales.csv`. La última columna compara con otros cuadros, uno por uno.

## Revisión de los archivos

`verificar.py` se detiene si alguna de estas cuentas no da cero:

""" + "\n".join(f"- {r}." for r in REVISIONES) + "\n"


def division():
    partidos, comunas, todos = consulta("SELECT count_if(region = '06'), count_if(region = '02'), count(*) FROM municipios")[0]
    en_1991 = lista("""region <> '02' AND codigo IN (SELECT codigo FROM valores WHERE indicador = 'poblacion' AND anio = 1991)
                       AND codigo NOT IN (SELECT codigo FROM valores WHERE indicador = 'menores15' AND anio = 1991)""")
    sin_empleo = lista("""region <> '02' AND codigo <> ?
                          AND codigo NOT IN (SELECT codigo FROM valores WHERE indicador = 'salario')""", MALVINAS)
    return f"""## División

El mapa tiene {todos} unidades del Censo 2022: {partidos} partidos de Buenos Aires, {comunas} comunas de la Ciudad de Buenos Aires y
{todos - partidos - comunas} departamentos de las otras 22 provincias. Uno de estos es Islas del Atlántico Sur ({MALVINAS}), que se dibuja
solo con las Islas Malvinas (Falkland Islands) y va sin datos.

Dos se separaron después del Censo 2010, y ninguno de los cuatro tiene dato antes de 2022:

""" + tabla(["Departamento nuevo", "Se separó de", "Ley"],
            [("Lezama (06466)", "Chascomús (06218, antes 06217)", "14087 de Buenos Aires, del 22 de diciembre de 2009"),
             ("Tolhuin (94011)", "Río Grande (94008, antes 94007)", "1186 de Tierra del Fuego, del 27 de octubre de 2017")]) + f"""
Ushuaia cambió de código (94014 a 94015), pero no perdió ninguna parte poblada, y conserva su serie.

De 1991 el INDEC volvió a contar la población con los límites de 2001, así que todos los demás la tienen, menos las comunas. Los
porcentajes no, y estos quedan sin ellos porque su territorio cambió entre los dos censos: {en_1991}.

Sin empleo ni sueldos, porque el OEDE no los publica: las 15 comunas y {sin_empleo}.
"""


def por_anio(ind):
    """Departamentos con dato, extremos y total del país, un renglón por año."""
    filas = consulta("""
        SELECT d.anio, count(*), min(valor), arg_min(lugar, valor), count_if(valor = menor), median(valor),
               max(valor), arg_max(lugar, valor), any_value(calculado), any_value(publicado), any_value(diferencia)
        FROM (SELECT *, min(valor) OVER (PARTITION BY anio) AS menor FROM datos WHERE indicador = ?) d
        LEFT JOIN comparacion c ON c.indicador = d.indicador AND c.anio = d.anio AND nivel = 'pais'
        GROUP BY 1 ORDER BY 1""", ind)
    return tabla(["Año", "Departamentos", "Mínimo", "Mediana", "Máximo", "País, suma", "País, oficial", "Diferencia"], [
        (anio, cuantos, f"{dato(ind, menor)} ({lugar1 if n == 1 else f'{n} departamentos'})", dato(ind, mediana),
         f"{dato(ind, mayor)} ({lugar2})", dato(ind, calculado), dato(ind, publicado), diferencia(ind, dif))
        for anio, cuantos, menor, lugar1, n, mediana, mayor, lugar2, calculado, publicado, dif in filas
        if ind != "poblacion" or anio in MUESTRA])


def contra_provincias(ind):
    """Cuántas provincias coinciden con la cifra publicada en cada año y cuál se aparta más."""
    filas = consulta("""
        SELECT anio, count(*), count_if(abs(diferencia) < 5e-5), max(abs(diferencia)), arg_max(region, abs(diferencia))
        FROM comparacion WHERE indicador = ? AND nivel = 'region' GROUP BY 1 ORDER BY 1""", ind)
    casos = []
    for anio, n, iguales, peor, region in filas:
        cuantas = [f"{iguales} de {n} iguales"] if iguales else []
        distinta = [f"la peor, {provincias[region]}, a {diferencia(ind, peor)}"] if iguales < n else []
        if ind != "poblacion" or anio in MUESTRA:
            casos.append(f"en {anio}, {' y '.join(cuantas + distinta)}")
    return f"Por provincia, {'; '.join(casos)}."


def dudosas(ind):
    """Motivos de sospechosas.csv, con los tres departamentos más grandes de cada uno."""
    filas = consulta("""
        SELECT motivo, any_value(quitar), count(*),
               list({'cual': lugar || ' ' || anio, 'valor': valor} ORDER BY coalesce(den, num) DESC)[:3]
        FROM (SELECT indicador, codigo, CAST(anio AS INT) AS anio, quitar, unnest(string_split(motivo, '; ')) AS motivo
              FROM sospechosas) JOIN datos USING (indicador, codigo, anio)
        WHERE indicador = ? GROUP BY 1 ORDER BY 2 DESC, 3 DESC, 1""", ind)
    if not filas:
        return "Ninguna fila dudosa.\n"
    return tabla(["Motivo de la duda", "Se quita", "Filas", "Ejemplos, de los departamentos más grandes"],
                 [(motivo, quitar.replace("si", "sí"), n, "; ".join(f"{c['cual']}: {dato(ind, c['valor'])}" for c in casos))
                  for motivo, quitar, n, casos in filas])


def indicador(f):
    ind = f["id"]
    return "\n".join([f"### {f['nombre_es']} (`{ind}`)\n", f"Unidad: {f['unidad_es']}. Fuente: {f['fuente']}.\n", por_anio(ind),
                      f"{contra_provincias(ind)} {NOTAS.get(ind, '')}".strip() + "\n", dudosas(ind)])


def segunda_lectura():
    renglones = [(f"[{vista}]({url})", f"`{ind}`", periodos(anios), departamentos or "", provincias or "", iguales,
                  "0" if peor < 5e-5 else f"{diferencia(ind, peor)}: {donde}")
                 for vista, url, ind, anios, departamentos, provincias, iguales, peor, donde in consulta("""
        SELECT vista, any_value(url), indicador, list_sort(list(DISTINCT anio)), count_if(departamento), count_if(NOT departamento),
               count_if(abs(diferencia) < 5e-5), max(abs(diferencia)), arg_max(lugar || ', ' || anio, abs(diferencia))
        FROM lecturas GROUP BY vista, indicador ORDER BY vista, indicador""")]
    # Una cifra suelta de cada cuadro y cada indicador, alternando departamentos grandes, medianos y chicos
    muestra = consulta("""
        WITH tamanos AS (SELECT codigo, num AS gente, ntile(3) OVER (ORDER BY num) AS tercio
                         FROM valores WHERE indicador = 'poblacion' AND anio = 2022),
             turnos AS (SELECT vista, indicador, row_number() OVER (ORDER BY vista, indicador) % 3 + 1 AS tercio
                        FROM (SELECT DISTINCT vista, indicador FROM lecturas WHERE departamento))
        SELECT vista, indicador, lugar, gente, anio, num_aqui, den_aqui, aqui, num, den, alla
        FROM lecturas JOIN turnos USING (vista, indicador) JOIN tamanos USING (codigo, tercio)
        QUALIFY row_number() OVER (PARTITION BY vista, indicador ORDER BY anio DESC, md5(codigo || vista)) = 1
        ORDER BY vista, indicador""")
    cuantas, salario = consulta("""SELECT count(*), median(abs(diferencia)) FILTER (indicador = 'salario' AND departamento)
                                   FROM lecturas""")[0]

    def escrita(ind, num, den, valor):
        if ind in ("poblacion", "salario"):
            return dato(ind, valor)
        return f"{cifra(num)} de {cifra(den)}: {dato(ind, valor)}"

    return """## Segunda lectura en otros cuadros

`segunda_vista.py` busca las mismas cifras en otros cuadros que publican el INDEC y la Secretaría de Trabajo. Las de los censos
salen aquí de la consulta en línea del INDEC y de los microdatos de 1991; allá, de los libros de Excel de cada censo.

""" + tabla(["Publicación", "Indicador", "Años", "Departamentos y años", "Provincias, país y años", "Iguales", "Mayor diferencia"],
            renglones) + f"""
Son {cifra(cuantas)} cifras. Todas las de los censos por departamento son iguales, con el mismo numerador y el mismo denominador. Lo que no
se comparó y lo que no es igual:

- Gas de red de 2022: en Mártires (Chubut) y Guachipas (Salta) el cuadro marca que no hay red y la base cuenta un hogar en cada uno.
- Internet de 2022: el libro repite el título de Tres de Febrero en la hoja de Tres Lomas, que por eso no se comparó.
- Necesidades básicas de 2001: la serie por provincia trae algunos porcentajes con un solo decimal.
- Nacidos en otro país de 2001 y desocupación de 2010, total del país: el cuadro no trae exactamente la misma gente que la base.
- Sueldos: los que da el OEDE por sector no reproducen del todo el total que él mismo publica. Difieren {cifra(salario, 2)} % en la mediana.
- Industria: el informe del SIPA cuenta personas y aquí van puestos.

Una cifra suelta de cada comparación, elegida sin mirar el resultado, en departamentos grandes, medianos y chicos:

""" + tabla(["Publicación", "Indicador", "Departamento", "Habitantes en 2022", "Año", "Aquí", "Allá"],
            [(vista, f"`{ind}`", lugar, cifra(gente), anio, escrita(ind, num, den, aqui), escrita(ind, num2, den2, alla))
             for vista, ind, lugar, gente, anio, num, den, aqui, num2, den2, alla in muestra])


def precios():
    cargar("pruebas", PARTES / "precios_pruebas.csv")
    return """## Precios

`precios.csv` tiene el promedio anual del IPC nacional del INDEC, base diciembre de 2016 = 100, desde 2017, su primer año completo.
Entre 2007 y 2015 el índice oficial estuvo intervenido y no hay uno nacional que enlace con este, así que ningún monto va más atrás.
Se comprobó contra la inflación que el INDEC informó cada enero:

""" + tabla(["Prueba", "Calculado", "Publicado", "Informe"], [
        (prueba, cifra(calculado, 2), cifra(publicado, 1), f"[INDEC]({url})")
        for prueba, calculado, publicado, url in consulta("SELECT * FROM pruebas")]) + """
La única serie de dinero es `salario`, en pesos corrientes. El promedio nacional de cada año es igual al del informe mensual del
SIPA, que también está en pesos corrientes.
"""


informe = [resumen(), division(), """## Indicadores

"País, suma" es lo que dan los departamentos con dato y "País, oficial", la cifra de la fuente. En los censos de 2001 y 2010 la
diferencia es de los departamentos que después se separaron, de cuatro comunas en 2001 y de la Antártida. En 1991 falta además la
Ciudad de Buenos Aires, y por eso es mayor.
""", *(indicador(f) for f in FICHAS), segunda_lectura(), precios(), UNICAS, PENDIENTE]
(RAIZ / "verificacion.md").write_text("\n".join(informe), encoding="utf-8", newline="\n")
print(f"verificacion.md: {len(REVISIONES)} revisiones en cero, {len(FICHAS)} indicadores")
