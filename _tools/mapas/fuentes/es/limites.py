"""crudo/limites/limites.geojson: un polígono por municipio, en grados y recortado a la costa.

Recintos municipales del IGN (ATOM de unidades administrativas, escala 1:25.000). Los 81 territorios que no
son de ningún municipio (comuneros, facerías, las Bardenas Reales) se suman, solo para el dibujo, al vecino
de su provincia con el que comparten más borde; partes/comunes.csv dice a cuál y partes/superficies.csv
cuánto mide cada municipio sin ellos. Gibraltar y las plazas de soberanía no están: tampoco son de ningún municipio.
"""
import json
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
import pyproj
import shapely
from comun import CRUDO, PARTES, escribir

ARCHIVO = CRUDO / "limites/lineas_limite_gml.zip"
GML, AU, GN = ("{http://www.opengis.net/gml/3.2}", "{http://inspire.ec.europa.eu/schemas/au/4.0}",
               "{http://inspire.ec.europa.eu/schemas/gn/4.0}")
TIERRA = pyproj.Geod(ellps="GRS80")


def anillo(e):
    """El archivo trae latitud y longitud; un polígono se escribe al revés."""
    return np.array(e.find(f".//{GML}posList").text.split(), float).reshape(-1, 2)[:, ::-1]


def leer():
    """{código de 5 cifras: (provincia, nombre, polígono)}; los territorios comunes empiezan por 53 y las plazas, por 54."""
    recintos, raiz = {}, None
    with zipfile.ZipFile(ARCHIVO).open("au_AdministrativeUnit_4thOrder0.gml") as f:
        for evento, e in ET.iterparse(f, events=("start", "end")):
            raiz = e if raiz is None else raiz
            if evento == "end" and e.tag == AU + "AdministrativeUnit":
                partes = [shapely.Polygon(anillo(p.find(GML + "exterior")), [anillo(h) for h in p.findall(GML + "interior")])
                          for p in e.iter(GML + "Polygon")]
                clave = e.find(AU + "nationalCode").text  # país, comunidad, provincia y código
                assert clave[6:] not in recintos
                recintos[clave[6:]] = (clave[4:6], next(e.iter(GN + "text")).text,
                                       poligonos(shapely.make_valid(shapely.multipolygons(partes))))
                raiz.clear()
    return recintos


def poligonos(g):
    return shapely.multipolygons([p for p in shapely.get_parts(shapely.get_parts(g)) if p.geom_type == "Polygon"])


def km2(g):
    return abs(TIERRA.geometry_area_perimeter(shapely.orient_polygons(g))[0]) / 1e6


def tramos(g):
    """Los segmentos del borde, sin importar el sentido, y cuántos metros mide cada uno."""
    for parte in shapely.get_parts(g):
        for linea in (parte.exterior, *parte.interiors):
            p = shapely.get_coordinates(linea)
            metros = TIERRA.inv(p[:-1, 0], p[:-1, 1], p[1:, 0], p[1:, 1])[2]
            for a, b, m in zip(map(tuple, p[:-1].tolist()), map(tuple, p[1:].tolist()), metros.tolist()):
                yield ((a, b) if a < b else (b, a)), m


def repartir(municipios, comunes):
    """A qué municipio se suma cada pedazo de territorio común: [(código común, municipio, km de borde, pedazo)]."""
    de = defaultdict(list)
    codigos, formas = list(municipios), np.array(list(municipios.values()), dtype=object)
    arbol = shapely.STRtree(formas)
    for i in np.unique(arbol.query([g for _, g in comunes.values()], predicate="intersects")[1]):
        for tramo, _ in tramos(formas[i]):
            de[tramo].append(codigos[i])
    pendientes = [(codigo, provincia, parte) for codigo, (provincia, g) in comunes.items() for parte in shapely.get_parts(g)]
    reparto = []
    while pendientes:
        sin_vecino = []
        for codigo, provincia, parte in pendientes:
            borde = defaultdict(float)
            for tramo, metros in tramos(parte):
                for vecino in de.get(tramo, ()):
                    if vecino.startswith(provincia):
                        borde[vecino] += metros
            if not borde:
                sin_vecino.append((codigo, provincia, parte))
                continue
            vecino = max(borde, key=borde.get)
            reparto.append((codigo, vecino, borde[vecino] / 1000, parte))
            for tramo, _ in tramos(parte):  # por si hay otro territorio común pegado solo a este
                de[tramo].append(vecino)
        assert len(sin_vecino) < len(pendientes), "un territorio común no toca a ningún municipio de su provincia"
        pendientes = sin_vecino
    return reparto


recintos = leer()
municipios = {c: g for c, (_, _, g) in sorted(recintos.items()) if c[:2] <= "52"}
comunes = {c: (provincia, g) for c, (provincia, _, g) in sorted(recintos.items()) if c[:2] == "53"}
assert (len(municipios), len(comunes)) == (8132, 81)
escribir(PARTES / "superficies.csv", ["codigo", "km2"], ((c, f"{km2(g):.2f}") for c, g in municipios.items()))

reparto = repartir(municipios, comunes)
escribir(PARTES / "comunes.csv", ["codigo", "nombre", "municipio", "municipio_nombre", "km_de_borde", "km2"],
         ((c, recintos[c][1], v, recintos[v][1], f"{km:.1f}", f"{km2(g):.2f}") for c, v, km, g in reparto))
partes = defaultdict(list)
for _, vecino, _, parte in reparto:
    partes[vecino].append(parte)
codigos = list(municipios)
formas = np.array([shapely.union_all([municipios[c], *partes[c]]) if c in partes else municipios[c] for c in codigos], dtype=object)
formas = shapely.coverage_clean(formas, snapping_distance=1e-6, gap_width=0)
formas = [poligonos(g) for g in shapely.set_precision(formas, 0)]
assert shapely.coverage_is_valid(formas) and shapely.is_valid(formas).all()

with open(CRUDO / "limites/limites.geojson", "w", encoding="utf-8", newline="\n") as f:
    f.write('{"type":"FeatureCollection","features":[\n')
    for i, (codigo, g) in enumerate(zip(codigos, formas, strict=True)):
        capa = json.loads(shapely.to_geojson(g))
        capa["coordinates"] = [[[[round(x, 6), round(y, 6)] for x, y in linea] for linea in p] for p in capa["coordinates"]]
        f.write((",\n" if i else "") + json.dumps({"type": "Feature", "properties": {"codigo": codigo}, "geometry": capa},
                                                  separators=(",", ":")))
    f.write("\n]}\n")
print(f"{len(formas)} municipios, {len(reparto)} pedazos de {len(comunes)} territorios comunes repartidos, "
      f"{sum(map(km2, municipios.values())):,.0f} km² sin ellos")
