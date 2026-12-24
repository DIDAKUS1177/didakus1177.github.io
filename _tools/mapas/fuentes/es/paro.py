"""Paro registrado: promedio de los doce meses del año, por cada 100 personas de 15 a 64 años.

Desde 2022 el SEPE tapa los meses con menos de cinco parados: si a un municipio le falta alguno, ese año queda sin dato.
También tarda en seguir los cambios de municipios. A los que se fusionaron los sigue dando por separado, y aquí se suman. A los
nuevos no los trae, o los deja en cero, hasta que les pasa su gente: mientras tanto queda sin dato el nuevo y también el de origen.
La cifra oficial de cada provincia es la media anual del Anuario de Estadísticas del Ministerio de Trabajo.
"""
import csv
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, division, guardar, personas, regiones
from descargar import ANUARIOS, MITES
from python_calamine import CalamineWorkbook


def filas_del_sepe():
    """Los renglones de todos los archivos: mes (aaaamm), código del municipio en la séptima columna y parados en la novena."""
    for archivo in sorted((CRUDO / "sepe").iterdir()):
        if archivo.suffix == ".csv":
            with open(archivo, encoding="latin-1", newline="") as f:
                yield from csv.reader(f, delimiter=";")
        else:
            for fila in CalamineWorkbook.from_path(archivo).get_sheet_by_index(0).to_python():
                yield [str(c).removesuffix(".0") for c in fila]


laboral = personas("edad_laboral.csv")
hoy, partidos = division()
primero = {}                    # {municipio: primer año en que el Padrón lo trae}
for codigo, anio in laboral:
    primero[codigo] = min(anio, primero.get(codigo, anio))
nuevos = {codigo: anio for codigo, anio in primero.items() if anio > min(primero.values())}

meses = defaultdict(lambda: defaultdict(list))   # {(municipio, año): {mes: parados de cada una de sus partes}}
publicados = defaultdict(set)   # {año: meses que traen los archivos}: los doce, menos en 2020, al que le falta diciembre
for r in filas_del_sepe():
    if len(r) > 8 and r[0].isdigit():
        codigo, anio, mes = r[6].strip().zfill(5), int(r[0][:4]), r[0][4:]
        publicados[anio].add(mes)
        if (codigo, anio) not in laboral:
            codigo = hoy.get(codigo, codigo)
        meses[codigo, anio][mes].append(int(r[8]) if r[8].isdigit() else None)   # "<5" cuando está tapado

promedios = {}
for (codigo, anio), m in meses.items():
    parados = [None if None in partes else sum(partes) for partes in m.values()]
    if (codigo, anio) in laboral and m.keys() == publicados[anio] and None not in parados and not (codigo in nuevos and 0 in parados):
        promedios[codigo, anio] = sum(parados) / len(parados)
for nuevo, desde in nuevos.items():
    hasta = min((anio for codigo, anio in promedios if codigo == nuevo), default=max(publicados) + 1)
    for origen in {c for c, a in partidos if a == desde - 1 and (c, desde) not in partidos and c[:2] == nuevo[:2]}:
        for anio in range(desde, hasta):
            promedios.pop((origen, anio), None)
valores = [("paro", *clave, parados, laboral[clave]) for clave, parados in promedios.items()]

# ---------- cifras del Ministerio de Trabajo ----------

lugares = regiones() | {"total": "00"}
oficiales = {}
for edicion, ruta in ANUARIOS.items():
    libro = CalamineWorkbook.from_path(CRUDO / f"mites/anuario_{edicion}.{ruta.rsplit('.')[-1]}")
    hojas = [h for h in map(libro.get_sheet_by_name, libro.sheet_names) if h.total_height]
    filas = next(f for f in (h.to_python() for h in hojas) if len(f) > 80 and any(
        re.match(r"Paro registrado, por +comunidad", str(c)) for r in f[:4] for c in r))
    miles = any("En miles" in str(c) for r in filas[:12] for c in r)
    for r in filas:
        region = lugares.get(re.split(r"[(/]", str(r[0]))[0].strip().casefold())
        if region:
            for anio, columna in ((edicion - 1, 1), (edicion, 3)):
                valor = 100 * float(r[columna]) * (1000 if miles else 1) / laboral[region, anio]
                oficiales[region, anio] = "paro", region, anio, valor, MITES + ruta
assert len(oficiales) == 53 * 2 * len(ANUARIOS)
# En abril de 2020 el archivo les carga más de mil parados a los primeros municipios de Alicante y Valencia, y 249 al de Castellón.
dudas = [("paro", cod, 2020, "El archivo de abril de 2020 le asigna parados que no son suyos", "si") for cod in ("03001", "12001", "46001")]
dudas += [("paro", cod, anio, "El SEPE todavía contaba a casi todos sus parados en el municipio del que se separó", "si")
          for cod, anio in (("43907", 2011), ("48915", 2007), ("48915", 2008))]
guardar("paro", valores, oficiales.values(), dudas)
