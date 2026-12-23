"""La altura del terreno en cualquier punto, de Terrain Tiles (Mapzen, en los datos abiertos de AWS).

Cada tesela es una imagen de 256 x 256 donde el color guarda los metros. Se bajan una vez y quedan en disco.
"""

from __future__ import annotations

import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

from limites import DATOS

TESELAS = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"
ECUADOR = 40_075_017  # metros


def _tesela(z: int, x: int, y: int) -> np.ndarray:
    archivo: Path = DATOS / f"relieve/{z}/{x}/{y}.png"
    if not archivo.exists():
        archivo.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(TESELAS.format(z, x, y), timeout=60) as r:
            archivo.write_bytes(r.read())
    c = np.asarray(Image.open(archivo).convert("RGB"), dtype=np.float32)
    return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768


def alturas(lon: np.ndarray, lat: np.ndarray, detalle: float) -> np.ndarray:
    """Metros sobre el mar en cada punto. `detalle` es el tamaño, en metros, de lo que se quiere distinguir."""
    # la tesela más gruesa que todavía da dos muestras por detalle
    coseno = math.cos(math.radians(float(np.mean(lat))))
    z = min(13, max(5, math.ceil(math.log2(ECUADOR * coseno / 256 / (detalle / 2)))))
    n = 2**z
    px = (lon + 180) / 360 * n * 256
    s = np.sin(np.radians(lat))
    py = (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * n * 256
    x0, x1 = int(px.min() // 256), int(px.max() // 256)
    y0, y1 = int(py.min() // 256), int(py.max() // 256)
    lugares = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    with ThreadPoolExecutor(8) as hilos:
        cuadros = list(hilos.map(lambda t: _tesela(z, *t), lugares))
    mosaico = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    for (x, y), cuadro in zip(lugares, cuadros, strict=True):
        mosaico[(y - y0) * 256 : (y - y0 + 1) * 256, (x - x0) * 256 : (x - x0 + 1) * 256] = cuadro
    fila = np.clip((py - y0 * 256).astype(int), 0, mosaico.shape[0] - 1)
    columna = np.clip((px - x0 * 256).astype(int), 0, mosaico.shape[1] - 1)
    return mosaico[fila, columna]
