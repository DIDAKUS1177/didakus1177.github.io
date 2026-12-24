"""Los porcentajes del Censo 1991, el único que el INDEC no tiene en REDATAM.

Edad, lugar de nacimiento y estudios se cuentan en los microdatos, persona por persona. Cobertura de salud, descuento
jubilatorio y servicios de la vivienda salen de los cuadros 7-D, 17-D y V16-D de cada provincia, que traen el nombre
del departamento y no su código: se reconoce por la población, que nunca se repite dentro de una provincia.
"""
import sys
import tempfile
import zipfile
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import CUADROS, INDEC, descargar, entero, guardar, libros, lugar, provincias, simple

PAGINA = f"{INDEC}/Nivel4/Tema/2/41/136"
# Zips de cuadros y su provincia. Buenos Aires viene en dos: los 19 partidos del Gran Buenos Aires y el resto.
ARCHIVOS = {
    "capital": "02", "gba": "06", "restoBA": "06", "catamarca": "10", "cordoba": "14", "corrientes": "18", "chaco": "22",
    "chubut": "26", "entrerios": "30", "formosa": "34", "jujuy": "38", "lapampa": "42", "larioja": "46", "mendoza": "50",
    "misiones": "54", "neuquen": "58", "rionegro": "62", "salta": "66", "sanjuan": "70", "sanluis": "74", "santacruz": "78",
    "santafe": "82", "santiago": "86", "tucuman": "90", "tierradelfuego": "94",
}
# Los microdatos numeran las provincias a su manera: lo dice censo_1991_codigos_provincias.xlsx, en la misma página del INDEC
PROVINCIAS = {
    1: "66", 2: "06", 3: "02", 4: "74", 5: "30", 6: "46", 7: "86", 8: "22", 10: "70", 11: "10", 12: "42", 13: "50",
    14: "54", 16: "34", 17: "58", 18: "62", 19: "82", 20: "90", 21: "26", 22: "94", 23: "18", 24: "14", 25: "38", 26: "78",
}
RAZONES = {"menores15": ("m15", "pob"), "mayores60": ("m60", "pob"), "extranjeros": ("ext", "pob"), "superior": ("sup", "m25")}


def microdatos():
    """Por departamento: gente, menores de 15, de 60 o más, nacidos en otro país y, desde los 25, con estudios superiores."""
    archivo = descargar(f"{CUADROS}/base_censo_1991_personas_b.zip", "censo1991/base_censo_1991_personas_b.zip")
    with tempfile.TemporaryDirectory() as carpeta:
        with zipfile.ZipFile(archivo) as z:
            csv = z.extract(next(n for n in z.namelist() if n.lower().endswith(".csv")), carpeta)
        con = duckdb.connect()
        con.execute("SET memory_limit = '1500MB'")
        # 3 y 4: país limítrofe y otro país. 4 y 5: terciario y universitario; 1, completo; 8 y 9, sin respuesta
        filas = con.execute("""
            SELECT IDPROV, IDDPTO, count(*) AS pob, count(*) FILTER (EDAD < 15) AS m15, count(*) FILTER (EDAD > 59) AS m60,
                   count(*) FILTER (LUGARNAC IN (3, 4)) AS ext,
                   count(*) FILTER (EDAD > 24 AND NIVELMAX IN (4, 5) AND NIVELCOM = 1) AS sup,
                   count(*) FILTER (EDAD > 24 AND ASISTE < 5
                                    AND 9 NOT IN (ifnull(NIVEL, 0), ifnull(NIVELMAX, 0), ifnull(NIVELCOM, 0))) AS m25
            FROM read_csv(?, delim = ';', header = true, all_varchar = false) GROUP BY ALL""", [csv])
        columnas = [c[0] for c in filas.description][2:]
        tabla = {f"{PROVINCIAS[p]}{d:03}": dict(zip(columnas, resto)) for p, d, *resto in filas.fetchall()}
        con.close()
    return tabla


def cuadro(archivo, parte):
    """Filas del primer libro del zip que tenga esa parte en el nombre; nada, si no está."""
    return next((filas for nombre, filas in libros(archivo) if parte in nombre), [])


def renglones(archivo, parte):
    """[(lugar, cifras)] de un cuadro con una fila por lugar; la primera es el total."""
    return [(f[0], [entero(x) for x in f[1:] if x != ""]) for f in cuadro(archivo, parte)[3:] if f[1] != ""]


def salud_y_trabajo(archivo, letra):
    """[(lugar, cobertura de salud, descuento jubilatorio)] de los cuadros 7 y 17: (los que no tienen, los que contestaron)."""
    salud, trabajo = renglones(archivo, f"_07{letra}"), renglones(archivo, f"_17{letra}")
    for (nombre, s), (otro, t) in zip(salud, trabajo, strict=True):
        assert simple(nombre) == simple(otro), f"los cuadros 7 y 17 no van en el mismo orden: {nombre}, {otro}"
        yield nombre, s[0], (s[4], s[0] - s[6]), (t[2], t[1] + t[2])


def bloques(archivo, parte):
    """[{viviendas, hogares, poblacion}] de un cuadro con varias filas por departamento, sin el total."""
    lista = []
    for f in cuadro(archivo, parte):
        clave = simple(f[0])
        if clave in ("viviendas", "hogares", "poblacion"):
            if clave == "viviendas":
                lista.append({})
            lista[-1][clave] = [entero(x) for x in f[1:] if x != ""]
    return lista[1:]


personas = microdatos()
por_poblacion = {(codigo[:2], f["pob"]): codigo for codigo, f in personas.items()}
assert len(por_poblacion) == len(personas), "hay dos departamentos de una provincia con la misma población"
filas = [(ind, c, f[num], f[den]) for c, f in personas.items() for ind, (num, den) in RAZONES.items()]
for provincia, region in ARCHIVOS.items():
    poblacion = descargar(f"{CUADROS}/poblacion_{provincia}91.zip", f"censo1991/poblacion_{provincia}91.zip")
    vivienda = descargar(f"{CUADROS}/vivienda_{provincia}91.zip", f"censo1991/vivienda_{provincia}91.zip")
    for nombre, gente, salud, trabajo in salud_y_trabajo(poblacion, "D"):  # al zip de Chubut le faltan estos dos
        if nombre != "Total":
            filas.append(("sin_seguro", por_poblacion[region, gente], *salud))
            filas.append(("informal", por_poblacion[region, gente], *trabajo))
    # el V16-D solo cuenta a quienes viven en hogares; el V13-D dice cuántos son y cuántos hay en total
    total = {b["poblacion"][2]: b["poblacion"][0] for b in bloques(vivienda, "DV13")}
    for b in bloques(vivienda, "DV16"):
        codigo = por_poblacion[region, total[b["poblacion"][0]]]
        hogares, ambas, agua, agua_sin_bano, cloaca, _, ignorado = b["hogares"][:7]
        filas.append(("agua", codigo, ambas + agua + agua_sin_bano, hogares - ignorado))
        filas.append(("cloacas", codigo, ambas + cloaca, hogares - ignorado))

sumas = defaultdict(lambda: [0, 0])
for ind, codigo, num, den in filas:
    for region in ("00", codigo[:2]):
        sumas[ind, region][0] += num
        sumas[ind, region][1] += den
# estos dos, del resumen nacional, que sí trae Chubut
nacional = f"{CUADROS}/poblacion_totalpais91.zip"
for nombre, _, salud, trabajo in salud_y_trabajo(descargar(nacional, "censo1991/poblacion_totalpais91.zip"), "P"):
    if region := provincias().get(simple(nombre)):
        sumas["sin_seguro", region], sumas["informal", region] = salud, trabajo
guardar("censo1991", [(ind, lugar(c, 1991), 1991, num, den) for ind, c, num, den in filas if lugar(c, 1991)],
        [(ind, region, 1991, 100 * num / den, PAGINA) for (ind, region), (num, den) in sumas.items()])
