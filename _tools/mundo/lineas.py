"""Las costas y las fronteras del mundo, cada una una sola vez.

Un tramo que aparece en el contorno de dos países es frontera; el que aparece en uno solo es costa.
"""

from __future__ import annotations

from collections import defaultdict

import numpy as np
import shapely

from paises import paises


def costas_y_fronteras() -> tuple[list[np.ndarray], list[np.ndarray]]:
    anillos = []
    de = defaultdict(set)
    for i, p in enumerate(paises()):
        for poligono in shapely.get_parts(p.contorno):
            for anillo in (poligono.exterior, *poligono.interiors):
                puntos = [tuple(v) for v in np.round(shapely.get_coordinates(anillo), 6)]
                anillos.append((i, puntos))
                for a, b in zip(puntos, puntos[1:]):
                    de[min(a, b), max(a, b)].add(i)
    costas, fronteras = [], []
    for i, puntos in anillos:
        tramo, antes = [], None
        for a, b in zip(puntos, puntos[1:]):
            vecinos = de[min(a, b), max(a, b)] - {i}
            cual = min(vecinos) if vecinos else -1
            # los cortes del meridiano 180 y del polo sur no son costa, y cada frontera se dibuja desde un solo lado
            borde = (abs(a[0]) > 179.99 and abs(b[0]) > 179.99) or (a[1] < -89.9 and b[1] < -89.9)
            if borde or (vecinos and cual < i):
                cual = None
            if cual != antes or not tramo:
                tramo = [a]
                if cual is not None:
                    (costas if cual < 0 else fronteras).append(tramo)
            tramo.append(b)
            antes = cual
    return [np.array(t) for t in costas], [np.array(t) for t in fronteras]


def simples(lineas: list[np.ndarray], tolerancia: float) -> list[np.ndarray]:
    """Las mismas líneas con menos puntos, sin las islas que ya no se verían."""
    menos = shapely.simplify([shapely.linestrings(t) for t in lineas], tolerancia)
    return [shapely.get_coordinates(t) for t in menos if max(t.bounds[2] - t.bounds[0], t.bounds[3] - t.bounds[1]) > 1.5 * tolerancia]
