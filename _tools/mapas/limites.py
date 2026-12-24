"""Los límites de los municipios de cada país, de la fuente oficial a la hoja plana del mapa.

Colombia: Marco Geoestadístico Nacional 2025 del DANE.
México: Marco Geoestadístico de diciembre de 2025 del INEGI, llevado a la división del censo de 2020, que
es la de los indicadores: los nueve municipios creados después vuelven al que tenía sus localidades.
España, Argentina y Estados Unidos: el limites.geojson que prepara su carpeta de fuentes/.

Cada país queda en su proyección oficial, con el origen en su centro. Una unidad son 100 kilómetros en
Colombia y en México; en los demás se escogió para que todos queden de un tamaño parecido en la página.
"""

from __future__ import annotations

import csv
import json
import pickle
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pyproj
import shapely
from shapely.geometry import shape

DATOS = Path.home() / "datos/mapas"
DANE = (
    "https://geoportal.dane.gov.co/mparcgis/rest/services/MGN2025/Serv_CapasMGN_2025/FeatureServer/317/query"
    "?where=DPTO_CCDGO%3D%27{}%27&outFields=MPIO_CDPMP&outSR=4326&geometryPrecision=6&f=geojson"
)
INEGI = "https://gaia.inegi.org.mx/wscatgeo/v2/geo/mgem/{}"
DEPARTAMENTOS = "05 08 11 13 15 17 18 19 20 23 25 27 41 44 47 50 52 54 63 66 68 70 73 76 81 85 86 88 91 94 95 97 99".split()

PAISES = {
    # Origen Nacional del IGAC y cónica conforme de Lambert del INEGI
    "co": {"epsg": 9377, "centro": (-73.2, 4.4), "km": 100, "url": DANE, "partes": DEPARTAMENTOS, "campo": "MPIO_CDPMP"},
    "mx": {"epsg": 6372, "centro": (-102.4, 23.7), "km": 100, "url": INEGI, "partes": [f"{i:02}" for i in range(1, 33)], "campo": "cvegeo"},
    # UTM 30 en ETRS89, la faja central de POSGAR 2007 y la cónica de Albers del Census Bureau
    "es": {"epsg": 25830, "centro": (-3.4, 40.1), "km": 50},
    "ar": {"epsg": 5345, "centro": (-64.4, -38.4), "km": 175},
    "us": {"epsg": 5070, "centro": (-96.0, 37.8), "km": 150},
}
DESPUES_DE_2020 = {"02007", "04013", "12082", "12083", "12084", "12085", "24059", "25019", "25020"}


class Hoja:
    """Una hoja plana: de grados a unidades del mapa y al revés."""

    def __init__(self, crs, centro: tuple[float, float], km: float):
        self._ida = pyproj.Transformer.from_crs(4326, crs, always_xy=True)
        self.x0, self.y0 = self._ida.transform(*centro)
        self.metros = km * 1000

    def plano(self, lon, lat):
        x, y = self._ida.transform(np.asarray(lon, float), np.asarray(lat, float))
        return (x - self.x0) / self.metros, (y - self.y0) / self.metros

    def grados(self, x, y):
        return self._ida.transform(np.asarray(x) * self.metros + self.x0, np.asarray(y) * self.metros + self.y0, direction="INVERSE")

    def proyectar(self, geometrias):
        return shapely.transform(geometrias, lambda p: np.column_stack(self.plano(p[:, 0], p[:, 1])))

    def a_grados(self, geometrias):
        return shapely.transform(geometrias, lambda p: np.column_stack(self.grados(p[:, 0], p[:, 1])))


def hoja_de(pais: str) -> Hoja:
    p = PAISES[pais]
    return Hoja(p["epsg"], p["centro"], p["km"])


def _bajar(pais: str) -> Path:
    carpeta = DATOS / pais / "crudo/limites"
    carpeta.mkdir(parents=True, exist_ok=True)

    def una(parte: str) -> None:
        destino = carpeta / f"mun_{parte}.json"
        if destino.exists():
            return
        with urllib.request.urlopen(PAISES[pais]["url"].format(parte), timeout=120) as r:
            texto = r.read()
        json.loads(texto)["features"]  # si vino un error en vez de un mapa, que falle aquí
        destino.write_bytes(texto)

    with ThreadPoolExecutor(4) as hilos:
        list(hilos.map(una, PAISES[pais]["partes"]))
    return carpeta


def _grados(texto: str) -> float:
    g, m, s, lado = re.match(r"(\d+)\D+(\d+)'([\d.]+)\D* ([NSEW])", texto.strip()).groups()
    valor = int(g) + int(m) / 60 + float(s) / 3600
    return -valor if lado in "SW" else valor


def _localidades_de_2020() -> tuple[np.ndarray, list[str]]:
    """Dónde está cada localidad del censo de 2020 y a qué municipio pertenecía."""
    archivo = next((DATOS / "mx/crudo/censo2020").rglob("conjunto_de_datos_iter*.csv"))
    estados = {c[:2] for c in DESPUES_DE_2020}
    puntos, municipio = [], []
    with archivo.open(encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            if r["ENTIDAD"] in estados and r["LONGITUD"].strip():
                puntos.append((_grados(r["LONGITUD"]), _grados(r["LATITUD"])))
                municipio.append(r["ENTIDAD"] + r["MUN"])
    return shapely.points(puntos), municipio


def _volver_a_2020(municipios: dict) -> dict:
    """Reparte cada municipio nuevo entre los de 2020, según de cuál era la localidad más cercana."""
    puntos, de = _localidades_de_2020()
    arbol = shapely.STRtree(puntos)
    partes: dict[str, list] = {c: [g] for c, g in municipios.items() if c not in DESPUES_DE_2020}
    for codigo in sorted(DESPUES_DE_2020):
        zona = municipios[codigo]
        dentro = arbol.query(zona, predicate="contains")
        origenes = {de[i] for i in dentro}
        if len(origenes) == 1:
            partes[origenes.pop()].append(zona)
            continue
        celdas = shapely.voronoi_polygons(shapely.multipoints(puntos[dentro]), extend_to=zona, ordered=True)
        for i, celda in zip(dentro, celdas.geoms, strict=True):
            trozo = shapely.intersection(celda, zona)
            if not trozo.is_empty:
                partes[de[i]].append(trozo)
    return {c: shapely.union_all(g) if len(g) > 1 else g[0] for c, g in partes.items()}


def _solo_poligonos(g):
    if g.geom_type in ("Polygon", "MultiPolygon"):
        return g
    return shapely.union_all([p for p in shapely.get_parts(g) if p.geom_type in ("Polygon", "MultiPolygon")])


def _recortes(pais: str) -> dict:
    """Los polígonos de cada municipio, en grados."""
    listo = DATOS / pais / "crudo/limites/limites.geojson"
    archivos = [listo] if listo.exists() else sorted(_bajar(pais).glob("mun_*.json"))
    campo = PAISES[pais].get("campo", "codigo")
    municipios = {}
    for archivo in archivos:
        for f in json.loads(archivo.read_text(encoding="utf-8"))["features"]:
            municipios[f["properties"][campo]] = _solo_poligonos(shapely.make_valid(shape(f["geometry"])))
    return _volver_a_2020(municipios) if pais == "mx" else municipios


def limites(pais: str) -> tuple[list[str], np.ndarray]:
    """Códigos y polígonos de los municipios, en la hoja plana y sin huecos ni traslapes entre vecinos."""
    guardado = DATOS / pais / "limites.pickle"
    if guardado.exists():
        return pickle.loads(guardado.read_bytes())
    municipios = _recortes(pais)
    codigos = sorted(municipios)
    hoja = hoja_de(pais)
    formas = hoja.proyectar(np.array([municipios[c] for c in codigos], dtype=object))
    # dos metros de holgura: los vecinos comparten vértices y después se pueden simplificar juntos
    formas = shapely.coverage_clean(formas, snapping_distance=2 / hoja.metros, gap_width=20 / hoja.metros)
    formas = np.array([_solo_poligonos(g) for g in formas], dtype=object)
    guardado.write_bytes(pickle.dumps((codigos, formas)))
    return codigos, formas


def areas(pais: str) -> dict[str, float]:
    """Kilómetros cuadrados de cada municipio: los de la fuente, si los trae, o medidos sobre el elipsoide."""
    with (DATOS / pais / "municipios.csv").open(encoding="utf-8-sig") as f:
        filas = list(csv.DictReader(f))
    if filas[0].get("km2"):
        return {f["codigo"]: float(f["km2"]) for f in filas}
    guardado = DATOS / pais / "areas.json"
    if not guardado.exists():
        codigos, formas = limites(pais)
        tierra = pyproj.Geod(ellps="GRS80")
        medidas = {c: abs(tierra.geometry_area_perimeter(shapely.orient_polygons(g))[0]) / 1e6 for c, g in zip(codigos, hoja_de(pais).a_grados(formas), strict=True)}
        guardado.write_text(json.dumps(medidas), encoding="utf-8")
    return json.loads(guardado.read_text(encoding="utf-8"))


if __name__ == "__main__":
    import sys

    for pais in sys.argv[1:] or PAISES:
        codigos, formas = limites(pais)
        km2 = float(shapely.area(formas).sum()) * PAISES[pais]["km"] ** 2
        print(pais, len(codigos), "municipios,", int(shapely.get_num_coordinates(formas).sum()), "vértices,", round(km2), "km²", shapely.total_bounds(formas).round(2), "válido:", bool(shapely.coverage_is_valid(formas)))
