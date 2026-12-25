"""Los países del juego: su nombre, su contorno y a cuál pertenece cada kilómetro cuadrado.

Los contornos son de Natural Earth 1:10 millones (dominio público). Natural Earth dibuja quién administra cada
lugar; aquí se juntan o se separan algunos para que queden los mismos países y territorios que cuenta la ONU, que
es de donde salen los totales de población.
"""

from __future__ import annotations

import io
import zipfile
from dataclasses import dataclass
from functools import cache

import numpy as np
import pyproj
import rasterio.features
import shapefile
import shapely
from rasterio.transform import Affine
from shapely.geometry import shape

from relieve import DATOS

# Lo que Natural Earth separa y la ONU cuenta junto
UNIR = {
    "SOL": "SOM",  # Somalilandia
    "CYN": "CYP", "CNM": "CYP", "ESB": "CYP", "WSB": "CYP",  # toda la isla de Chipre
    "KAB": "KAZ",  # el cosmódromo de Baikonur
    "USG": "CUB",  # la base de Guantánamo
    "KAS": "IND",  # el glaciar de Siachen, sin habitantes
    "BRI": "BRA", "SPI": "ARG", "BRT": "SDN",  # tres pedazos sin habitantes
    "ALD": "FIN", "CSI": "AUS", "ATC": "AUS", "CLP": "FRA", "BJN": "COL", "SER": "COL",
}
# Lo que Natural Earth junta y la ONU cuenta aparte: de quién sale, su caja (oeste, sur, este, norte) y sus nombres
SEPARAR = {
    "GUF": ("FRA", (-55, 2, -51, 6), "Guayana Francesa", "French Guiana"),
    "MTQ": ("FRA", (-61.4, 14.3, -60.7, 15), "Martinica", "Martinique"),
    "GLP": ("FRA", (-62, 15.7, -60.9, 16.7), "Guadalupe", "Guadeloupe"),
    "REU": ("FRA", (55, -21.6, 56, -20.7), "Reunión", "Réunion"),
    "MYT": ("FRA", (44.9, -13.1, 45.4, -12.5), "Mayotte", "Mayotte"),
    "BES": ("NLD", (-69, 11, -62, 18), "Caribe Neerlandés", "Caribbean Netherlands"),
}
CRIMEA = (32.3, 44.2, 36.7, 46.3)  # en la cuenta de la ONU es de Ucrania
# Natural Earth solo deja como Sahara Occidental la franja que Marruecos no administra; la ONU lo cuenta entero, desde
# el paralelo 27° 40' hacia el sur. Ese paralelo está dibujado aquí:
SAHARA = shapely.box(-18, 20.5, -8.5, 27.661439311)
SIN_DUENO = {"SCR"}  # un arrecife

NOMBRES = {
    "CHN": ("China", "China"),
    "TWN": ("Taiwán", "Taiwan"),
    "SWZ": ("Esuatini", "Eswatini"),
    "CZE": ("República Checa", "Czechia"),
    "TLS": ("Timor Oriental", "Timor-Leste"),
    "COD": ("R. D. del Congo", "DR Congo"),
    "COG": ("Congo", "Congo"),
    "CAF": ("República Centroafricana", "Central African Republic"),
    "BHS": ("Bahamas", "Bahamas"),
    "GMB": ("Gambia", "Gambia"),
    "USA": ("Estados Unidos", "United States"),
    "FSM": ("Micronesia", "Micronesia"),
    "PGA": ("Islas Spratly", "Spratly Islands"),
    "IOA": ("Islas Cocos y de Navidad", "Cocos and Christmas Islands"),
    "VIR": ("Islas Vírgenes de EE. UU.", "US Virgin Islands"),
    "FLK": ("Islas Malvinas", "Falkland Islands"),
    "SGS": ("Islas Georgias del Sur", "South Georgia"),
    "SXM": ("Sint Maarten", "Sint Maarten"),
    "MAF": ("San Martín", "Saint Martin"),
    "VAT": ("Vaticano", "Vatican City"),
    "IOT": ("Chagos", "Chagos"),
}


@dataclass
class Pais:
    codigo: str
    es: str
    en: str
    contorno: shapely.Geometry


def leer(ruta: str) -> tuple[list[dict], list]:
    """Las fichas y las figuras de un archivo de Natural Earth."""
    z = zipfile.ZipFile(DATOS / ruta)
    base = next(n[:-4] for n in z.namelist() if n.endswith(".shp"))
    partes = {e: io.BytesIO(z.read(f"{base}.{e}")) for e in ("shp", "dbf", "shx")}
    r = shapefile.Reader(**partes, encoding="utf-8")
    return [x.as_dict() for x in r.records()], r.shapes()


@cache
def paises() -> list[Pais]:
    """Del 1 en adelante es el número de cada país; el 0 queda para el mar."""
    fichas, figuras = leer("paises/ne_10m_admin_0_countries.zip")
    contorno: dict[str, list] = {}
    nombre: dict[str, tuple[str, str]] = {}
    for f, g in zip(fichas, figuras, strict=True):
        codigo = f["ADM0_A3"]
        if codigo in SIN_DUENO:
            continue
        partes = list(shapely.get_parts(shapely.make_valid(shape(g))))
        for p in partes:
            x0, y0, x1, y1 = p.bounds
            en = lambda c: x0 >= c[0] and y0 >= c[1] and x1 <= c[2] and y1 <= c[3]
            suyo = UNIR.get(codigo, codigo)
            if codigo == "RUS" and en(CRIMEA):
                suyo = "UKR"
            for aparte, (de, caja, *_) in SEPARAR.items():
                if codigo == de and en(caja):
                    suyo = aparte
            if codigo == "MAR" and p.intersects(SAHARA):
                contorno.setdefault("SAH", []).append(p.intersection(SAHARA))
                p = p.difference(SAHARA)
            contorno.setdefault(suyo, []).append(p)
        nombre[codigo] = NOMBRES.get(codigo, (f["NAME_ES"], f["NAME_EN"]))
    nombre |= {k: v[2:] for k, v in SEPARAR.items()}
    assert set(SEPARAR) <= set(contorno) and len(contorno) < 256
    return [Pais(c, *nombre[c], shapely.union_all(contorno[c])) for c in sorted(contorno)]


def en_rejilla(filas: int, columnas: int, donde: Affine, crs=None) -> np.ndarray:
    """El número del país que cae en el centro de cada celda."""
    formas = [p.contorno for p in paises()]
    if crs:
        ida = pyproj.Transformer.from_crs(4326, crs, always_xy=True)
        # una frontera recta en grados es curva en otra proyección: se le ponen puntos cada cuarto de grado
        formas = [shapely.transform(shapely.segmentize(g, 0.25), lambda p: np.column_stack(ida.transform(p[:, 0], p[:, 1]))) for g in formas]
    return rasterio.features.rasterize(((g, i + 1) for i, g in enumerate(formas)), (filas, columnas), transform=donde, dtype="uint8")
