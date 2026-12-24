"""Cada país en unos mil puntos, para el selector de la página de mapas.

    python siluetas.py

Lee los base.json que escribe territorio.py y deja src/mapas/siluetasPuntos.ts: un punto de cada tantos de la
rejilla, con su lugar y su altura en tres bytes.
"""

from __future__ import annotations

import base64
import json
import math

import numpy as np

from limites import PAISES
from territorio import RAIZ3_2, SALIDA

DESTINO = SALIDA.parents[2] / "src/mapas/siluetasPuntos.ts"
PUNTOS = 1000


def silueta(pais: str) -> str:
    base = json.loads((SALIDA / pais / "base.json").read_text(encoding="utf-8"))
    p = base["puntos"]
    dueno = np.repeat(p["de"][1::2], p["de"][::2])
    dentro = dueno > 0
    metros = np.zeros(dueno.size)
    metros[dentro] = np.frombuffer(base64.b64decode(p["alturas"]), np.uint8) * p["metros"] + p["base"]
    f, c = np.divmod(np.arange(dueno.size), p["columnas"])
    x = p["x"] + (c + (f % 2) / 2) * p["paso"]
    z = p["z"] + f * p["paso"] * RAIZ3_2
    # otra rejilla en panal, más abierta, y de cada celda suya el punto más alto: así no se pierden las cordilleras
    paso = p["paso"] * math.sqrt(dentro.sum() / PUNTOS)
    for _ in range(12):
        fila = np.round((z - z.min()) / (paso * RAIZ3_2)).astype(int)
        columna = np.round((x - x.min()) / paso - (fila % 2) / 2).astype(int)
        celdas = {}
        for i in np.flatnonzero(dentro):
            k = (fila[i], columna[i])
            if k not in celdas or metros[i] > metros[celdas[k]]:
                celdas[k] = i
        paso *= math.sqrt(len(celdas) / PUNTOS)
    lado = max(np.ptp(x[dentro]), np.ptp(z[dentro]))
    cx, cz = (x[dentro].min() + x[dentro].max()) / 2, (z[dentro].min() + z[dentro].max()) / 2
    puntos = [((columna + (fila % 2) / 2) * paso + x.min(), fila * paso * RAIZ3_2 + z.min(), metros[i]) for (fila, columna), i in sorted(celdas.items())]
    tope = max(h for *_, h in puntos)
    byte = lambda v: round(min(1, max(0, v)) * 255)
    crudo = bytes(b for px, pz, h in puntos for b in (byte((px - cx) / lado + 0.5), byte((pz - cz) / lado + 0.5), byte(h / tope)))
    return base64.b64encode(crudo).decode()


if __name__ == "__main__":
    hechas = {p: silueta(p) for p in PAISES}
    texto = "// Cada país en unos mil puntos, para escogerlo en el mapa. Lo escribe _tools/mapas/siluetas.py: no se edita a mano.\n"
    texto += "// De cada punto, tres bytes: hacia el este, hacia el sur y qué tan alto es.\n"
    texto += "import type { PaisId } from './datos';\n\nexport const SILUETAS: Record<PaisId, string> = {\n"
    texto += "".join(f"  {p}: '{s}',\n" for p, s in hechas.items()) + "};\n"
    DESTINO.write_text(texto, encoding="utf-8", newline="\n")
    print({p: len(s) // 4 for p, s in hechas.items()})
