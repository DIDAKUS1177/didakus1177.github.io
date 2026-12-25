"""El terreno en celdas de 1/16 de grado: cuántos metros tiene y de qué país es.

    python terreno.py

El relieve trae los lagos como si fueran tierra, y en los Grandes Lagos trae hasta el fondo. Aquí se vacían los
mayores: desde un punto en medio del lago se avanza mientras el terreno siga al nivel del agua y no viva nadie. La
orilla, que salía hundida por mezclarse con el fondo, sube al nivel del lago.
Deja ~/datos/mundo/hecho/terreno.npz.
"""

from __future__ import annotations

import numpy as np
from rasterio.transform import Affine

from paises import en_rejilla
from poblacion import FINO, HECHO
from relieve import alturas

# Un punto en medio del lago y los metros a los que llega el agua en este relieve
LAGOS = {
    "Superior": (-87.5, 47.7, 184), "Michigan": (-87, 43.5, 178), "Hurón": (-82.3, 44.8, 178), "Erie": (-81, 42.2, 175),
    "Ontario": (-77.8, 43.6, 76), "Victoria": (33, -1, 1134), "Baikal": (108, 53.5, 457), "Tanganica": (29.5, -6, 775),
    "Malaui": (34.5, -12, 478), "Winnipeg": (-97.8, 52.3, 218), "Gran Oso": (-121, 66, 158), "Gran Esclavo": (-114, 61.6, 158),
    "Ladoga": (31.5, 60.8, 6), "Onega": (35.5, 61.6, 34), "Titicaca": (-69.4, -15.8, 3817), "Nicaragua": (-85.4, 11.6, 34),
    "Baljash": (75.5, 46.4, 342), "Turkana": (36.1, 3.6, 362), "Athabasca": (-109.5, 59.2, 214), "Issyk-Kul": (77.3, 42.4, 1609),
    "Vänern": (13.4, 58.9, 45), "Alberto": (30.9, 1.7, 623), "Nipigon": (-88.5, 49.8, 262),
    "Qinghai": (100.2, 36.9, 3198), "Van": (42.9, 38.6, 1650), "Rybinsk": (38.4, 58.5, 103),
}  # fmt: skip
ORILLA = 4  # celdas alrededor del lago


def centros(por_grado: int) -> tuple[np.ndarray, np.ndarray]:
    return -180 + (np.arange(360 * por_grado) + 0.5) / por_grado, 90 - (np.arange(180 * por_grado) + 0.5) / por_grado


def lago(alto: np.ndarray, vacio: np.ndarray, lon: float, lat: float, nivel: float) -> list[tuple[int, int]]:
    """Las celdas del lago, avanzando de vecina en vecina."""
    inicio = int((90 - lat) * FINO), int((lon + 180) * FINO)
    vistas, cola = {inicio}, [inicio]
    while cola:
        f, c = cola.pop()
        for v in ((f - 1, c), (f + 1, c), (f, c - 1), (f, c + 1)):
            if v not in vistas and vacio[v] and alto[v] <= nivel:
                vistas.add(v)
                cola.append(v)
    return [v for v in vistas if alto[v] <= nivel]


def terreno() -> dict[str, np.ndarray]:
    lon, lat = centros(FINO)
    alto = np.vstack([alturas(*np.meshgrid(lon, lat[i : i + 180])) for i in range(0, lat.size, 180)]).astype(np.float32)
    # las teselas acaban en el grado 85: de ahí al polo se sigue con la altura media de la última fila, sin escalón
    ultima = np.flatnonzero(lat > -85)[-1]
    peso = np.clip((-85 - lat[lat < -85]) / 2, 0, 1)[:, None]
    alto[lat < -85] = alto[ultima] * (1 - peso) + alto[ultima].mean() * peso
    pais = en_rejilla(lat.size, lon.size, Affine(1 / FINO, 0, -180, 0, -1 / FINO, 90))
    vacio = (np.load(HECHO / "poblacion.npz")["fino"] == 0) & (pais > 0)
    for nombre, (x, y, nivel) in LAGOS.items():
        f, c = np.array(lago(alto, vacio, x, y, nivel)).T
        print(f"  {nombre:18}{np.cos(np.radians(lat[f])).sum() * (111.2 / FINO) ** 2:9,.0f} km2")
        pais[f, c] = 0
        for df in range(-ORILLA, ORILLA + 1):
            for dc in range(-ORILLA, ORILLA + 1):
                alto[f + df, c + dc] = np.maximum(alto[f + df, c + dc], nivel)
    return {"alto": np.where(pais > 0, np.maximum(alto, 0), 0).astype(np.int16), "pais": pais}


if __name__ == "__main__":
    np.savez_compressed(HECHO / "terreno.npz", **terreno())
