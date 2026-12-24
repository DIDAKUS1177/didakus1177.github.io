"""crudo/limites/limites.geojson y municipios.csv: la división del Censo 2022.

Departamentos, partidos y comunas de la cartografía del INDEC, con su detalle y solo tierra. De los
529 de la capa queda fuera la Antártida Argentina, y del departamento Islas del Atlántico Sur solo entran las
Malvinas y sus islotes, sin Georgias ni Sandwich del Sur: son 527 con datos del censo y las Malvinas, sin ellos.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shapely
from comun import ANTARTIDA, CRUDO, MALVINAS, RAIZ, descargar, escribir
from shapely.geometry import shape

WFS = ("https://geonode.indec.gob.ar/geoserver/ows?service=WFS&version=1.0.0&request=GetFeature"
       "&typeName=geonode:{}&outputFormat=application/json&srsName=EPSG:4326")
REGIONES = {
    "02": "Ciudad de Buenos Aires", "06": "Buenos Aires", "10": "Catamarca", "14": "Córdoba", "18": "Corrientes",
    "22": "Chaco", "26": "Chubut", "30": "Entre Ríos", "34": "Formosa", "38": "Jujuy", "42": "La Pampa",
    "46": "La Rioja", "50": "Mendoza", "54": "Misiones", "58": "Neuquén", "62": "Río Negro", "66": "Salta",
    "70": "San Juan", "74": "San Luis", "78": "Santa Cruz", "82": "Santa Fe", "86": "Santiago del Estero",
    "90": "Tucumán", "94": "Tierra del Fuego",
}
EN_INGLES = {"02": "Buenos Aires City", "06": "Buenos Aires Province"}
# Los que no caben en un rótulo, como los abrevia su propia gente, y las islas con el nombre que usa la ONU
NOMBRES = {
    "06182": "Coronel Rosales", "22043": "Fray Justo Sta. María de Oro", "22084": "Libertador Gral. San Martín",
    "46119": "San Blas de los Sauces", "54077": "Libertador Gral. San Martín", "74063": "Libertador Gral. San Martín",
    MALVINAS: "Islas Malvinas (Falkland Islands)",
}


def capa(nombre, archivo):
    return json.loads(descargar(WFS.format(nombre), f"limites/{archivo}.geojson").read_text(encoding="utf-8"))["features"]


def redondear(g):
    """Seis decimales de grado son diez centímetros; los vecinos redondean igual y siguen compartiendo el borde."""
    return shapely.transform(g, lambda p: p.round(6))


formas, nombres = {}, {}
for f in capa("departamentos", "departamentos"):
    codigo = f["properties"]["cde"]
    if codigo != ANTARTIDA:
        formas[codigo] = redondear(shape(f["geometry"]))
        nombres[codigo] = NOMBRES.get(codigo, f["properties"]["nam"])
formas[MALVINAS] = shapely.multipolygons([p for p in formas[MALVINAS].geoms if -62 < p.centroid.x < -57])
assert len(formas) == 528 and shapely.is_valid(list(formas.values())).all()
assert shapely.coverage_is_valid(list(formas.values()))

# La cabecera de cada departamento. A la capa le falta la capital de Tucumán y repite Banda del Río Salí.
cabeceras = {}
for f in capa("cabeceras_dptos", "cabeceras") + capa("capitales", "capitales"):
    codigo, punto = f["properties"].get("cde") or f["properties"]["cod_indec"][:5], shape(f["geometry"])
    if codigo not in cabeceras and codigo in formas and formas[codigo].covers(punto):
        cabeceras[codigo] = f["properties"]["nam"], punto
assert cabeceras.keys() == formas.keys()


def fila(codigo):
    cabecera, punto = cabeceras[codigo]
    region = codigo[:2]
    # las comunas no tienen cabecera y el nombre de la capital de las islas también está en disputa
    cabecera = "" if region == "02" or codigo == MALVINAS else cabecera
    return [codigo, nombres[codigo], region, REGIONES[region], EN_INGLES.get(region, ""), round(punto.y, 5), round(punto.x, 5),
            cabecera, "Falkland Islands (Malvinas)" if codigo == MALVINAS else ""]


filas = [fila(c) for c in sorted(formas)]
assert len({(f[2], f[1]) for f in filas}) == len(filas), "dos lugares de una región con el mismo nombre"
columnas = "codigo nombre region region_nombre region_en lat lon cabecera nombre_en".split()
escribir(RAIZ / "municipios.csv", columnas, filas)

with open(CRUDO / "limites/limites.geojson", "w", encoding="utf-8", newline="\n") as f:
    f.write('{"type":"FeatureCollection","features":[\n')
    f.write(",\n".join(f'{{"type":"Feature","properties":{{"codigo":"{c}"}},"geometry":{shapely.to_geojson(formas[c])}}}'
                       for c in sorted(formas)))
    f.write("\n]}\n")
print(f"{len(filas)} departamentos; las Malvinas, en {len(formas[MALVINAS].geoms)} islas")
