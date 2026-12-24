"""Encuesta sobre la Comunidad Estadounidense (ACS), promedios de cinco años: extranjeros, superior, paro, internet, vivienda.

El año es el último de los cinco: 2024 es 2020-2024. Se usan los periodos que no se pisan. Cada cifra trae su margen
de error al 90 %, que aquí se propaga con las fórmulas de la oficina y sirve para apartar las que no dicen nada.
"""
import csv
import re
import sys
import zipfile
from collections import defaultdict
from functools import cache
from math import sqrt
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CENSUS, CRUDO, HOY, PARTES, REPARTIDOS, escribir, guardar, numero, pueblos, texto

URL = f"{CENSUS}/programs-surveys/acs/summary_file"
PAGINAS = {2009: f"{URL}/2009/data/5_year_seq_by_state/", 2014: f"{URL}/2014/data/5_year_seq_by_state/",
           2019: f"{URL}/2019/prototype/5YRData/", 2024: f"{URL}/2024/table-based-SF/data/5YRData/"}
# Cuadro, casillas que se suman arriba y casilla de abajo
RAZONES = {"extranjeros": ("b05002", (13,), 1), "superior": ("b15003", (22, 23, 24, 25), 1),
           "paro": ("b23025", (5,), 3), "internet": ("b28002", (4,), 1)}
# Hasta 2014 los cuadros van en archivos por estado: grupo y columna donde empieza cada uno
VIEJOS = {2009: {"b05002": (17, 13), "b15002": (40, 90), "b25003": (96, 11), "b25077": (100, 83)},
          2014: {"b05002": (8, 19), "b15003": (42, 125), "b23025": (78, 38), "b25003": (102, 11), "b25077": (105, 238)}}
PUEBLOS = pueblos()


def lugar(nivel, geoid):
    """Código del condado, del estado o del país (00). En Connecticut, el pueblo da la región de planificación."""
    if nivel == "010":
        return "00"
    if nivel == "060" and geoid.startswith("09"):
        return PUEBLOS.get(geoid[-5:])
    return geoid if nivel in ("040", "050") and geoid[:2] != "72" else None  # el 72 es Puerto Rico


def cuadro(anio, tabla, casillas):
    """Las casillas de un cuadro: (nivel, código, [(cifra, margen)])."""
    if anio > 2014:
        with open(CRUDO / f"acs/{anio}/acsdt5y{anio}-{tabla}.dat", encoding="utf-8") as f:
            for r in csv.DictReader(f, delimiter="|"):
                nivel, geoid = r["GEO_ID"].split("US")
                if nivel.endswith("0000") and (codigo := lugar(nivel[:3], geoid)):
                    yield nivel[:3], codigo, [(numero(r[f"{tabla.upper()}_E{c:03d}"]), numero(r[f"{tabla.upper()}_M{c:03d}"]))
                                              for c in casillas]
        return
    grupo, inicio = VIEJOS[anio][tabla]
    for ruta in sorted((CRUDO / f"acs/{anio}").glob(f"{anio}5??{grupo:04d}000.zip")):
        lugares = geografia(anio, ruta.name[5:7])
        with zipfile.ZipFile(ruta) as z:
            cifras, margenes = (z.read(f"{letra}{ruta.stem}.txt").decode("latin-1").splitlines() for letra in "em")
        for fila, margen in zip(csv.reader(cifras), csv.reader(margenes), strict=True):
            assert fila[5] == margen[5]
            if fila[5] in lugares:
                yield *lugares[fila[5]], [(numero(fila[inicio + c - 2]), numero(margen[inicio + c - 2])) for c in casillas]


@cache
def geografia(anio, sigla):
    """Número de renglón → (nivel, código), de los archivos por estado."""
    if anio == 2009:
        renglones = (CRUDO / f"acs/2009/g20095{sigla}.txt").read_text(encoding="latin-1")
    else:
        with zipfile.ZipFile(CRUDO / "acs/2014/2014_ACS_Geography_Files.zip") as z:
            nombre = next(n for n in z.namelist() if n.endswith(f"g20145{sigla}.csv"))
            renglones = z.read(nombre).decode("latin-1")
    lugares = {}
    for m in re.finditer(r"^ACSSF[ ,]..,?(\d{3}),?00,?(\d{7}).*?\d{5}US(\d*)", renglones, re.M):
        if codigo := lugar(m[1], m[3]):
            lugares[m[2]] = m[1], codigo
    return lugares


valores, oficiales = [], []
margen_de = {}  # (indicador, código, año) → (valor, margen), en la unidad en que se lee

for anio in PAGINAS:
    for ind, (tabla, arriba, abajo) in RAZONES.items():
        if ind == "superior" and anio == 2009:  # el cuadro de entonces separa hombres y mujeres
            tabla, arriba = "b15002", (15, 16, 17, 18, 32, 33, 34, 35)
        if anio < 2019 and tabla not in VIEJOS[anio]:
            continue
        suma = defaultdict(lambda: [0, 0, 0, 0])  # arriba, abajo y el cuadrado de sus márgenes
        for nivel, codigo, casillas in cuadro(anio, tabla, (*arriba, abajo)):
            if nivel == "060" and anio == 2024 or nivel == "010":
                continue  # en 2024 la región ya viene; y el país es la suma de los estados
            *partes, (den, margen_den) = [(cifra, max(margen or 0, 0)) for cifra, margen in casillas]  # controlada: sin error
            fila = (sum(c for c, _ in partes), den,
                    sum(m * m for c, m in partes if c) + max((m * m for c, m in partes if not c), default=0), margen_den ** 2)
            for destino in (codigo, "00") if nivel == "040" else (HOY.get(codigo, codigo),):
                suma[destino] = [a + b for a, b in zip(suma[destino], fila)]
        for codigo, (num, den, error_num, error_den) in suma.items():
            if len(codigo) == 2:
                oficiales.append((ind, codigo, anio, 100 * num / den, PAGINAS[anio]))
            elif den and codigo not in REPARTIDOS:
                valores.append((ind, codigo, anio, num, den))
                p = num / den
                varianza = error_num - p * p * error_den
                margen_de[ind, codigo, anio] = 100 * p, 100 * sqrt(varianza if varianza >= 0 else error_num + p * p * error_den) / den

    # La mediana se guarda multiplicada por las viviendas ocupadas por sus dueños. No se puede sumar entre condados.
    duenos = {(nivel, codigo): c[0][0] for nivel, codigo, c in cuadro(anio, "b25003", (2,)) if nivel != "060"}
    for nivel, codigo, [(mediana, margen)] in cuadro(anio, "b25077", (1,)):
        if nivel == "060" or not mediana or mediana < 0:
            continue
        if nivel != "050":
            oficiales.append(("vivienda", codigo, anio, mediana, PAGINAS[anio]))
        elif codigo not in REPARTIDOS and not (anio == 2009 and codigo in ("51019", "51515")):  # Bedford y su ciudad eran dos
            valores.append(("vivienda", codigo, anio, mediana * duenos[nivel, codigo], duenos[nivel, codigo]))
            margen_de["vivienda", HOY.get(codigo, codigo), anio] = mediana, margen

# Se apartan las que tienen un margen más ancho que la distancia entre un condado bajo y uno alto del país
dudas = []
for serie in sorted({(ind, anio) for ind, _, anio in margen_de}):
    cifras = {codigo: m for (ind, codigo, anio), m in margen_de.items() if (ind, anio) == serie}
    ordenadas = sorted(valor for valor, _ in cifras.values())
    distancia = ordenadas[len(cifras) * 9 // 10] - ordenadas[len(cifras) // 10]
    for codigo, (valor, margen) in cifras.items():
        duda = serie[0], codigo, serie[1]
        if margen is None or margen < 0:
            dudas.append((*duda, "La encuesta solo dice que pasa de un millón de dólares", "si"))
        elif margen > distancia:
            dudas.append((*duda, "El margen de error es más ancho que la distancia entre un condado bajo y uno alto del país", "si"))
        elif margen / 1.645 > 0.4 * valor:
            dudas.append((*duda, "Coeficiente de variación de más de 40 %: contestó muy poca gente", "no"))

guardar("acs", valores, oficiales, dudas)
escribir(PARTES / "acs_margenes.csv", ["indicador", "codigo", "anio", "valor", "margen"],
         ((*clave, texto(valor), texto(margen)) for clave, (valor, margen) in sorted(margen_de.items())))
