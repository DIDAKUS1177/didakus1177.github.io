"""La altura del terreno en todo el mundo, de Terrain Tiles (Mapzen, en los datos abiertos de AWS).

    python relieve.py

Cada tesela es una imagen de 256 x 256 donde el color guarda los metros. Se bajan una vez, unos 67 MB, y quedan
en ~/datos/mundo/relieve. En el nivel 5 un pixel mide unos cinco kilómetros en el ecuador.
"""

from __future__ import annotations

import urllib.request
from concurrent.futures import ThreadPoolExecutor
from functools import cache
from pathlib import Path

import numpy as np
from PIL import Image

DATOS = Path.home() / "datos/mundo"
TESELAS = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"
NIVEL = 5


def _tesela(x: int, y: int) -> np.ndarray:
    archivo = DATOS / f"relieve/{NIVEL}/{x}/{y}.png"
    if not archivo.exists():
        archivo.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(TESELAS.format(NIVEL, x, y), timeout=60) as r:
            archivo.write_bytes(r.read())
    c = np.asarray(Image.open(archivo).convert("RGB"), dtype=np.float32)
    return c[..., 0] * 256 + c[..., 1] + c[..., 2] / 256 - 32768


@cache
def mosaico() -> np.ndarray:
    """El mundo entero en la proyección de Mercator de las teselas, en metros."""
    n = 2**NIVEL
    lugares = [(x, y) for y in range(n) for x in range(n)]
    with ThreadPoolExecutor(8) as hilos:
        cuadros = hilos.map(lambda t: _tesela(*t), lugares)
        todo = np.zeros((n * 256, n * 256), np.float32)
        for (x, y), cuadro in zip(lugares, cuadros, strict=True):
            todo[y * 256 : (y + 1) * 256, x * 256 : (x + 1) * 256] = cuadro
    return todo


def alturas(lon: np.ndarray, lat: np.ndarray) -> np.ndarray:
    """Metros sobre el mar en cada punto, entre los cuatro pixeles vecinos. Más allá de los 85 grados se usa la orilla."""
    todo = mosaico()
    lado = todo.shape[0]
    s = np.sin(np.radians(np.clip(lat, -85.05, 85.05)))
    x = (np.asarray(lon) + 180) / 360 * lado - 0.5
    y = np.clip((0.5 - np.log((1 + s) / (1 - s)) / (4 * np.pi)) * lado - 0.5, 0, lado - 1.001)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - x0, y - y0
    a, b = todo[y0, x0 % lado], todo[y0, (x0 + 1) % lado]
    c, d = todo[y0 + 1, x0 % lado], todo[y0 + 1, (x0 + 1) % lado]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


if __name__ == "__main__":
    print(mosaico().shape, "de", float(mosaico().min()), "a", float(mosaico().max()), "metros")
