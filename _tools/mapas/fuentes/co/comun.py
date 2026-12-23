"""Lo que comparten todos los scripts: carpetas, descargas, lectura de libros y escritura de tablas."""

from __future__ import annotations

import csv
import os
import sys
import time
from collections import defaultdict
from pathlib import Path

import httpx
from python_calamine import CalamineWorkbook

sys.stdout.reconfigure(encoding="utf-8")

# La carpeta de salida se puede cambiar con la variable MAPAS_CO
SALIDA = Path(os.environ.get("MAPAS_CO") or Path.home() / "datos" / "mapas" / "co")
CRUDO = SALIDA / "crudo"
PARCIAL = CRUDO / "_parcial"

DANE = "https://www.dane.gov.co/files"
SOCRATA = "https://www.datos.gov.co/resource"

# El área no municipalizada de Mapiripana pasó a ser parte del municipio de Barrancominas el
# 1 de diciembre de 2019 (Ordenanza 248 de 2019 de Guainía). Sus datos anteriores se le suman.
UNIDOS = {"94663": "94343"}


def bajar(url: str, carpeta: str, nombre: str | None = None, *, params: dict | None = None) -> Path:
    """Baja un archivo a crudo/<carpeta>/ por partes. Si ya está, no lo vuelve a bajar."""
    destino = CRUDO / carpeta / (nombre or url.rsplit("/", 1)[-1])
    if destino.exists() and destino.stat().st_size:
        return destino
    destino.parent.mkdir(parents=True, exist_ok=True)
    temporal = destino.with_name(destino.name + ".parte")
    for intento in range(1, 5):
        try:
            with httpx.stream(
                "GET", url, params=params, headers={"User-Agent": "Mozilla/5.0"}, timeout=300, follow_redirects=True
            ) as r:
                r.raise_for_status()
                with temporal.open("wb") as f:
                    for trozo in r.iter_bytes(1 << 20):
                        f.write(trozo)
            temporal.replace(destino)
            print(f"bajado {destino.relative_to(CRUDO)}: {destino.stat().st_size / 1e6:.1f} MB")
            time.sleep(1)  # datos.gov.co pide al menos un segundo entre consultas
            return destino
        except httpx.HTTPError as e:
            print(f"intento {intento} con {url}: {type(e).__name__} {e}")
            time.sleep(3 * intento)
    raise SystemExit(f"No pude bajar {url}")


def hoja(libro: Path, nombre: str):
    """Recorre las filas de una hoja de Excel."""
    return CalamineWorkbook.from_path(libro).get_sheet_by_name(nombre).iter_rows()


def codigo(valor, largo: int = 5) -> str | None:
    """Código DIVIPOLA como texto con sus ceros: 5001.0, '5001' y '05001_Medellín' dan '05001'."""
    texto = str(valor).split("_")[0].strip().removesuffix(".0")
    return texto.zfill(largo) if texto.isdigit() and len(texto) <= largo else None


def sumar(filas) -> list[tuple]:
    """Aplica UNIDOS y suma los numeradores y denominadores que queden en el mismo código."""
    total = defaultdict(lambda: [0, 0])
    for indicador, cod, anio, num, den in filas:
        t = total[indicador, UNIDOS.get(cod, cod), anio]
        t[0] += num
        t[1] = None if den is None else t[1] + den
    return [(*clave, *t) for clave, t in sorted(total.items())]


def poblacion(archivo: str = "valores_poblacion.csv") -> dict:
    """{(código o departamento, año): habitantes} de lo que dejó poblacion.py"""
    with (PARCIAL / archivo).open(encoding="utf-8") as f:
        return {
            (r.get("codigo") or r["region"], int(r["anio"])): int(r.get("num") or r["valor"])
            for r in csv.DictReader(f)
            if r["indicador"] == "poblacion"
        }


def numero(v):
    """Enteros sin decimales y lo demás con tres; vacío si no hay dato."""
    if v is None:
        return ""
    return int(v) if float(v).is_integer() else f"{v:.3f}".rstrip("0").rstrip(".")


def escribir(nombre: str, columnas: str, filas, carpeta: Path = PARCIAL) -> None:
    carpeta.mkdir(parents=True, exist_ok=True)
    n = 0
    with (carpeta / nombre).open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(columnas.split(","))
        for n, fila in enumerate(filas, 1):
            w.writerow(fila)
    print(f"{nombre}: {n:,} filas")


def guardar(fuente: str, valores, oficiales=()) -> None:
    """Deja las dos tablas de una fuente en crudo/_parcial/ para que unir.py las junte."""
    escribir(
        f"valores_{fuente}.csv",
        "indicador,codigo,anio,num,den",
        ((i, c, a, numero(n), numero(d)) for i, c, a, n, d in sumar(valores)),
    )
    escribir(f"oficiales_{fuente}.csv", "indicador,nivel,region,anio,valor,url", oficiales)
