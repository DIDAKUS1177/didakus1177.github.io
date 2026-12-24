"""Los 3,144 condados y equivalentes de 2025: crudo/limites/limites.geojson y municipios.csv.

Límites: archivo cartográfico del Census Bureau a escala 1:500 000, ya recortado a la costa.
Punto de cada condado: el de su localidad más poblada, según el Gazetteer. Si ese punto cae fuera del
condado (una ciudad repartida entre varios) se pasa a la siguiente, y si no hay ninguna, al centro de
su población en el Censo 2020. La columna bea dice con quién lo junta el BEA, si no publica al condado solo, y
km2 es la superficie de tierra que trae el mismo archivo, sin los lagos ni el mar que caen dentro del límite.
"""
import csv
import io
import json
import re
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
import shapefile
import shapely
from comun import CENSUS, CRUDO, JUNTOS, RAIZ, descargar, escribir
from shapely.geometry import shape

LIMITES = f"{CENSUS}/geo/tiger/GENZ2025/shp/cb_2025_us_county_500k.zip"
GAZETTEER = f"{CENSUS}/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_place_national.zip"
CENTROS = f"{CENSUS}/geo/docs/reference/cenpop2020/county/CenPop2020_Mean_CO.txt"
GENTE = f"{CENSUS}/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-b01003.dat"
TIPOS = {"County": "condado", "Parish": "parroquia", "Borough": "borough", "Census Area": "área censal",
         "City and Borough": "ciudad y borough", "Municipality": "municipio", "Planning Region": "región de planificación",
         "city": "ciudad independiente", "": "ciudad independiente"}
# Los boroughs de Nueva York son condados con otro nombre. Portland y San Francisco: su punto en el Gazetteer cae en el mar.
CIUDADES = {"06075": "San Francisco", "23005": "Portland", "36005": "Bronx", "36047": "Brooklyn", "36061": "Manhattan",
            "36081": "Queens", "36085": "Staten Island"}
ESTADOS = {  # en español corriente y, si cambia, en inglés
    "01": ("Alabama",), "02": ("Alaska",), "04": ("Arizona",), "05": ("Arkansas",), "06": ("California",),
    "08": ("Colorado",), "09": ("Connecticut",), "10": ("Delaware",),
    "11": ("Distrito de Columbia", "District of Columbia"), "12": ("Florida",), "13": ("Georgia",),
    "15": ("Hawái", "Hawaii"), "16": ("Idaho",), "17": ("Illinois",), "18": ("Indiana",), "19": ("Iowa",),
    "20": ("Kansas",), "21": ("Kentucky",), "22": ("Luisiana", "Louisiana"), "23": ("Maine",), "24": ("Maryland",),
    "25": ("Massachusetts",), "26": ("Míchigan", "Michigan"), "27": ("Minnesota",),
    "28": ("Misisipi", "Mississippi"), "29": ("Misuri", "Missouri"), "30": ("Montana",), "31": ("Nebraska",),
    "32": ("Nevada",), "33": ("Nuevo Hampshire", "New Hampshire"), "34": ("Nueva Jersey", "New Jersey"),
    "35": ("Nuevo México", "New Mexico"), "36": ("Nueva York", "New York"),
    "37": ("Carolina del Norte", "North Carolina"), "38": ("Dakota del Norte", "North Dakota"), "39": ("Ohio",),
    "40": ("Oklahoma",), "41": ("Oregón", "Oregon"), "42": ("Pensilvania", "Pennsylvania"), "44": ("Rhode Island",),
    "45": ("Carolina del Sur", "South Carolina"), "46": ("Dakota del Sur", "South Dakota"), "47": ("Tennessee",),
    "48": ("Texas",), "49": ("Utah",), "50": ("Vermont",), "51": ("Virginia",), "53": ("Washington",),
    "54": ("Virginia Occidental", "West Virginia"), "55": ("Wisconsin",), "56": ("Wyoming",),
}


def leer_limites():
    """[(ficha, geometría)] de los 50 estados y el Distrito de Columbia, por código."""
    archivo = zipfile.ZipFile(descargar(LIMITES, CRUDO / "limites" / "cb_2025_us_county_500k.zip"))
    partes = {e: io.BytesIO(archivo.read(f"cb_2025_us_county_500k.{e}")) for e in ("shp", "shx", "dbf")}
    lector = shapefile.Reader(**partes, encoding="utf-8")
    filas = [(r.record.as_dict(), r.shape.__geo_interface__) for r in lector.iterShapeRecords()]
    return sorted(((f, g) for f, g in filas if f["STATEFP"] in ESTADOS), key=lambda r: r[0]["GEOID"])


def solo_ciudad(nombre):
    """"Athens-Clarke County unified government (balance)" es Athens; "Urban Honolulu CDP", Honolulu."""
    nombre = re.sub(r" (CDP|city|town|village|borough|city and borough|municipality|corporation"
                    r"|((metro|metropolitan|unified|consolidated) )?government|urban county)( \(balance\))?$", "", nombre)
    if re.search(r" County$|^(Lexington|Nashville|Macon|Butte|Anaconda|Hartsville|Cusseta|Georgetown)[-/]", nombre):
        nombre = re.split(r"[-/,]", nombre)[0]
    return "" if nombre.endswith(" County") else nombre.removeprefix("Urban ")


def leer_localidades():
    """Código de localidad → (nombre, longitud, latitud), del Gazetteer."""
    archivo = zipfile.ZipFile(descargar(GAZETTEER, CRUDO / "gazetteer" / "2025_Gaz_place_national.zip"))
    with archivo.open("2025_Gaz_place_national.txt") as f:
        filas = csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"), delimiter="|", skipinitialspace=True)
        return {r["GEOID"]: (solo_ciudad(r["NAME"]), float(r["INTPTLONG"]), float(r["INTPTLAT"])) for r in filas}


def leer_centros():
    """Centro de la población de cada condado en el Censo 2020: código → (longitud, latitud)."""
    with open(descargar(CENTROS, CRUDO / "gazetteer" / "CenPop2020_Mean_CO.txt"), encoding="utf-8-sig") as f:
        return {r["STATEFP"] + r["COUNTYFP"]: (float(r["LONGITUDE"]), float(r["LATITUDE"])) for r in csv.DictReader(f)}


def mas_pobladas():
    """Condado → sus localidades, de la más poblada a la menos (Encuesta sobre la Comunidad, 2020-2024)."""
    suyas = {}
    with open(descargar(GENTE, CRUDO / "acs" / "2024" / "acsdt5y2024-b01003.dat"), encoding="utf-8") as f:
        for linea in f:
            if linea.startswith("1550000US"):  # nivel 155: la parte de una localidad que está en un condado
                clave, gente, _ = linea[9:].split("|")
                suyas.setdefault(clave[:2] + clave[7:], []).append((-int(gente), clave[:7]))
    return {condado: [lugar for _, lugar in sorted(lista)] for condado, lista in suyas.items()}


condados = leer_limites()
assert len(condados) == 3144
formas = np.array([shape(g) for _, g in condados], dtype=object)
assert shapely.is_valid(formas).all() and shapely.coverage_is_valid(formas), "los vecinos no comparten el borde"
destino = CRUDO / "limites" / "limites.geojson"
parcial = destino.with_name("limites.parcial")
with open(parcial, "w", encoding="utf-8", newline="\n") as f:
    figuras = (json.dumps({"type": "Feature", "properties": {"codigo": ficha["GEOID"]}, "geometry": g}, separators=(",", ":"))
               for ficha, g in condados)
    f.write('{"type":"FeatureCollection","features":[\n' + ",\n".join(figuras) + "\n]}\n")
parcial.replace(destino)

localidades, centros, orden = leer_localidades(), leer_centros(), mas_pobladas()
junto = {condado: clave for clave, partes in JUNTOS.items() if clave != "55901" for condado in partes}
repetidos = [(ficha["STATEFP"], ficha["NAME"]) for ficha, _ in condados]
filas = []
for (ficha, _), forma in zip(condados, formas, strict=True):
    codigo, estado, nombre = ficha["GEOID"], ficha["STATEFP"], ficha["NAME"]
    tipo = TIPOS[ficha["NAMELSAD"].removeprefix(nombre).strip()]
    if repetidos.count((estado, nombre)) > 1:  # Baltimore County y Baltimore City
        nombre = ficha["NAMELSAD"].replace(" city", " City")
    if codigo == "11001":
        nombre, tipo = "Washington, D.C.", "distrito"
    dentro = [localidades[l] for l in orden.get(codigo, ()) if l in localidades and shapely.contains_xy(forma, *localidades[l][1:])]
    if codigo in CIUDADES or not dentro:
        ciudad, (lon, lat) = CIUDADES.get(codigo, ""), centros[codigo]
    else:
        ciudad, lon, lat = dentro[0]
    assert shapely.contains_xy(forma, lon, lat), f"{codigo}: el punto queda fuera"
    espanol, *ingles = ESTADOS[estado]
    filas.append((codigo, nombre, estado, espanol, *(ingles or [""]), round(lat, 5), round(lon, 5), tipo, ciudad,
                  junto.get(codigo, ""), round(ficha["ALAND"] / 1e6, 3)))
assert len({(f[2], f[1]) for f in filas}) == len(filas), "dos condados del mismo estado se llaman igual"
escribir(RAIZ / "municipios.csv", ["codigo", "nombre", "region", "region_nombre", "region_en", "lat", "lon", "tipo", "ciudad", "bea", "km2"], filas)
print(len(filas), "condados;", sum(not f[8] for f in filas), "sin localidad propia")
