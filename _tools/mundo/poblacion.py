"""Cuánta gente vive en cada celda de latitud y longitud, y en qué país.

    python poblacion.py

Parte de GHS-WUP-POP R2025A, la cuadrícula de población residente de la Comisión Europea: un número por kilómetro
cuadrado, año 2025, con los totales por país de la ONU (World Population Prospects 2024). Cada kilómetro cuadrado se
suma a la celda donde cae su centro, así que no se pierde ni se inventa a nadie.

Deja en ~/datos/mundo/hecho/poblacion.npz:
  fino      personas en celdas de 1/16 de grado (unos 7 km), para dibujar las luces
  clave     celda de medio grado y país, en un solo número: celda * 256 + país
  personas  las de cada clave; con esto se responde cada recuadro
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor

import numpy as np
import pyproj
import rasterio
from rasterio.windows import Window

from paises import en_rejilla
from relieve import DATOS

ARCHIVO = DATOS / "poblacion/GHS_WUP_POP_E2025_GLOBE_R2025A_54009_1000_V1_0.tif"
HECHO = DATOS / "hecho"
FINO, GRUESO = 16, 2  # celdas por grado
VECES = FINO // GRUESO
RADIO = 6_378_137.0  # el de la proyección de Mollweide que usa el archivo
ORILLA = 25  # kilómetros a los que se busca país para la gente que cae en el agua
FRANJA = 1000  # filas que se leen de una vez


def grados(fila: np.ndarray, columna: np.ndarray, donde) -> tuple[np.ndarray, np.ndarray]:
    """Longitud y latitud del centro de esos kilómetros cuadrados."""
    x, y = donde.c + (columna + 0.5) * donde.a, donde.f + (fila + 0.5) * donde.e
    t = np.arcsin(y / (np.sqrt(2) * RADIO))
    return np.degrees(np.pi * x / (2 * np.sqrt(2) * RADIO * np.cos(t))), np.degrees(np.arcsin((2 * t + np.sin(2 * t)) / np.pi))


def _al_mas_cercano(mapa: np.ndarray, f: np.ndarray, c: np.ndarray) -> np.ndarray:
    """El país más cercano a cada celda que quedó en el agua; 0 si no hay ninguno a la redonda."""
    d = np.arange(-ORILLA, ORILLA + 1)
    df, dc = (v.ravel() for v in np.meshgrid(d, d, indexing="ij"))
    lejos = df**2 + dc**2
    orden = np.argsort(lejos, kind="stable")
    orden = orden[(lejos[orden] > 0) & (lejos[orden] <= ORILLA**2)]
    suyo = np.zeros(f.size, np.uint8)
    faltan = np.arange(f.size)
    for k in orden:
        v = mapa[np.clip(f[faltan] + df[k], 0, mapa.shape[0] - 1), np.clip(c[faltan] + dc[k], 0, mapa.shape[1] - 1)]
        suyo[faltan] = v
        faltan = faltan[v == 0]
        if not faltan.size:
            break
    return suyo


def _franja(desde: int):
    with rasterio.open(ARCHIVO) as r:
        alto = min(FRANJA, r.height - desde)
        gente = r.read(1, window=Window(0, desde, r.width, alto))
        # el mapa de países lleva unas filas de más, para buscar vecinos en el borde de la franja
        arriba, abajo = max(0, desde - ORILLA), min(r.height, desde + alto + ORILLA)
        mapa = en_rejilla(abajo - arriba, r.width, r.transform @ rasterio.Affine.translation(0, arriba), "ESRI:54009")
        donde = r.transform
    f, c = np.nonzero(gente > 0)
    personas = gente[f, c]
    pais = mapa[f + desde - arriba, c]
    agua = np.flatnonzero(pais == 0)
    pais[agua] = _al_mas_cercano(mapa, f[agua] + desde - arriba, c[agua])
    lon, lat = grados(f + desde, c, donde)
    fila = np.clip(((90 - lat) * FINO).astype(np.int64), 0, 180 * FINO - 1)
    columna = np.clip(((lon + 180) * FINO).astype(np.int64), 0, 360 * FINO - 1)
    celdas, cual = np.unique(fila * 360 * FINO + columna, return_inverse=True)
    claves, cual2 = np.unique(((fila // VECES) * 360 * GRUESO + columna // VECES) * 256 + pais, return_inverse=True)
    return (celdas, np.bincount(cual, personas)), (claves, np.bincount(cual2, personas)), float(personas[pais == 0].sum())


def repartir() -> None:
    # la cuenta de arriba, contra la de la librería de proyecciones
    with rasterio.open(ARCHIVO) as r:
        f, c = np.array([2000, 6500, 9000, 13000]), np.array([20000, 12000, 30000, 15000])
        x, y = r.transform @ (c + 0.5, f + 0.5)
        assert np.allclose(grados(f, c, r.transform), pyproj.Transformer.from_crs("ESRI:54009", 4326, always_xy=True).transform(x, y), atol=1e-6)
        filas = r.height
    fino = np.zeros(180 * FINO * 360 * FINO)
    claves, personas, sueltas = [], [], 0.0
    with ThreadPoolExecutor(3) as hilos:
        for (a, x), (b, y), sin_pais in hilos.map(_franja, range(0, filas, FRANJA)):
            fino[a] += x
            claves.append(b)
            personas.append(y)
            sueltas += sin_pais
    clave, cual = np.unique(np.concatenate(claves), return_inverse=True)
    suma = np.bincount(cual, np.concatenate(personas))
    print(f"{suma.sum():,.0f} personas en {np.unique(clave // 256).size} celdas de medio grado; {sueltas:,.0f} sin país")
    HECHO.mkdir(exist_ok=True)
    np.savez_compressed(HECHO / "poblacion.npz", fino=fino.reshape(180 * FINO, -1).astype(np.float32), clave=clave, personas=suma)


if __name__ == "__main__":
    repartir()
