"""Del mapa oficial a los puntos que se ven en la página.

    python territorio.py co mx

Por cada país escribe en public/datos/mapas/<país>:

  base.json      el país en puntos, los municipios, las regiones y los límites entre ellas
  r/<código>.json   un departamento o estado, con puntos mucho más juntos y sus límites municipales

Un punto es una celda de una rejilla en panal. De cada una se guarda la altura del terreno y de qué
municipio es. Las distancias van en unidades de 100 kilómetros; el norte es hacia -z.
"""

from __future__ import annotations

import base64
import csv
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely
from shapely import affinity

from limites import DATOS, Hoja, limites
from relieve import alturas

SALIDA = Path(__file__).resolve().parents[2] / "Pagina web/public/datos/mapas"
PASO = {"co": 0.08, "mx": 0.09}  # ocho y nueve kilómetros
PUNTOS_POR_REGION = 24_000
RAIZ3_2 = math.sqrt(3) / 2


# Los nombres oficiales más largos no caben en un rótulo, y el estado de México se confunde con el país
CORTOS = {
    "co": {"11": "Bogotá", "88": "San Andrés y Providencia"},
    "mx": {"05": "Coahuila", "15": "Estado de México", "16": "Michoacán", "30": "Veracruz"},
}

# Dos nombres que tampoco caben, y dos pares de municipios que se llaman igual dentro de Oaxaca: el catálogo
# de localidades del INEGI los distingue por su distrito
MUNICIPIOS = {
    "07008": "Ángel Albino Corzo",
    "07017": "Cintalapa de Figueroa",
    "08056": "Valle del Rosario",
    "11014": "Dolores Hidalgo",
    "11032": "San José de Iturbide",
    "12006": "Apaxtla de Castrejón",
    "18011": "Ruiz",
    "20038": "Villa Hidalgo Yalálag",
    "20045": "Magdalena Apazco",
    "20208": "San Juan Mixtepec (distrito 08)",
    "20209": "San Juan Mixtepec (distrito 26)",
    "20318": "San Pedro Mixtepec (distrito 22)",
    "20319": "San Pedro Mixtepec (distrito 26)",
    "20549": "Tezoatlán de Segura y Luna",
    "21173": "Teteles de Ávila Castillo",
    "23008": "Playa del Carmen (Solidaridad)",
    "24001": "Ahualulco del Sonido 13",
    "26003": "Álamos",
    "26044": "Ónavas",
    "30015": "Ángel R. Cabada",
    "30191": "Úrsulo Galván",
    "31025": "Dzan",
    "31094": "Tixméhuac",
    "31095": "Tixpéual",
}


def municipios_de(pais: str) -> list[dict]:
    with (DATOS / pais / "municipios.csv").open(encoding="utf-8-sig") as f:
        lista = sorted(csv.DictReader(f), key=lambda m: m["codigo"])
    for m in lista:
        m["region_nombre"] = CORTOS[pais].get(m["region"], m["region_nombre"])
        if pais == "mx":  # los códigos de los dos países se repiten
            m["nombre"] = MUNICIPIOS.get(m["codigo"], m["nombre"])
    return lista


# ── Las islas que quedan lejos ──────────────────────────────────────────────
# San Andrés y Providencia van en un recuadro junto a la costa, como en los mapas oficiales, y ampliadas:
# a la escala del país serían un punto. La función de aquí las mueve; las demás cosas pasan igual.
ISLAS = {"88001": (-7.15, 7.35), "88564": (-6.35, 8.15)}
AMPLIA = 5.0
RECUADRO = (-7.75, 6.75, -5.85, 8.75)


def mover_islas(codigos: list[str], formas: np.ndarray) -> dict[str, tuple[float, float]]:
    """Cambia de sitio las islas en `formas` y devuelve de dónde salió cada una."""
    salio = {}
    for codigo, (x, y) in ISLAS.items():
        i = codigos.index(codigo)
        mayor = max(shapely.get_parts(formas[i]), key=lambda p: p.area)
        cx, cy = mayor.centroid.x, mayor.centroid.y
        # los cayos quedan a cien kilómetros o más: no caben en el recuadro
        cerca = shapely.multipolygons([p for p in shapely.get_parts(formas[i]) if p.distance(mayor) < 0.05])
        formas[i] = affinity.translate(affinity.scale(cerca, AMPLIA, AMPLIA, origin=(cx, cy)), x - cx, y - cy)
        salio[codigo] = (cx, cy)
    return salio


def sin_islotes_lejanos(pais: str, codigos: list[str], formas: np.ndarray) -> None:
    """Quita del dibujo los islotes a más de 150 km de la costa: Revillagigedo y Malpelo."""
    if pais == "co":
        grande = shapely.union_all(formas[[i for i, c in enumerate(codigos) if not c.startswith("88")]])
    else:
        grande = shapely.union_all(formas)
    tierra = max(shapely.get_parts(grande), key=lambda p: p.area).simplify(0.05)
    for i, g in enumerate(formas):
        if codigos[i] in ISLAS or g.geom_type == "Polygon":
            continue
        cerca = [p for p in shapely.get_parts(g) if p.distance(tierra) < 1.5]
        if len(cerca) < len(shapely.get_parts(g)):
            formas[i] = shapely.multipolygons(cerca)


# ── Rejilla de puntos ───────────────────────────────────────────────────────
def rejilla(formas: np.ndarray, paso: float):
    """Celdas en panal que cubren `formas`, y de cuál de ellas es cada una (-1 si queda por fuera)."""
    oeste, sur, este, norte = shapely.total_bounds(formas)
    columnas = math.ceil((este - oeste) / paso) + 1
    filas = math.ceil((norte - sur) / (paso * RAIZ3_2)) + 1
    f, c = np.divmod(np.arange(filas * columnas), columnas)
    x = oeste + (c + (f % 2) / 2) * paso
    y = norte - f * paso * RAIZ3_2
    de = np.full(x.size, -1, np.int32)
    arbol = shapely.STRtree(formas)
    punto, forma = arbol.query(shapely.points(x, y), predicate="within")
    de[punto] = forma
    return {"oeste": oeste, "norte": norte, "paso": paso, "columnas": columnas, "filas": filas}, x, y, de


def que_ninguno_falte(de: np.ndarray, x: np.ndarray, y: np.ndarray, centros: np.ndarray, faltan: list[int]) -> int:
    """Un municipio más pequeño que una celda se queda con el punto más cercano, si a su dueño le sobran."""
    cuantos = np.bincount(de[de >= 0], minlength=len(centros))
    dentro = np.flatnonzero(de >= 0)
    sin = 0
    for i in faltan:
        orden = dentro[np.argsort((x[dentro] - centros[i, 0]) ** 2 + (y[dentro] - centros[i, 1]) ** 2)[:40]]
        libre = next((p for p in orden if cuantos[de[p]] > 1), None)
        if libre is None:
            sin += 1
            continue
        cuantos[de[libre]] -= 1
        cuantos[i] += 1
        de[libre] = i
    return sin


def empacar(marco: dict, de: np.ndarray, metros: np.ndarray) -> dict:
    """Los dueños, por tramos seguidos (cuántos y de quién, con 0 para el vacío); las alturas, en un byte."""
    cambio = np.flatnonzero(np.diff(de, prepend=de[0] - 1))
    largo = np.diff(np.append(cambio, de.size))
    dentro = de >= 0
    alto = metros[dentro]
    base = float(np.floor(alto.min()))
    escala = max(1.0, math.ceil((alto.max() - base) / 255 * 10) / 10)
    return {
        "x": round(marco["oeste"], 4),
        "z": round(-marco["norte"], 4),
        "paso": round(marco["paso"], 5),
        "columnas": marco["columnas"],
        "filas": marco["filas"],
        "base": base,
        "metros": escala,
        "de": np.column_stack([largo, de[cambio] + 1]).ravel().tolist(),
        "alturas": base64.b64encode(np.round((alto - base) / escala).astype(np.uint8).tobytes()).decode(),
    }


# ── Límites ─────────────────────────────────────────────────────────────────
def arcos(formas: np.ndarray, decimales: int) -> list[list[int]]:
    """Cada límite una sola vez: los dos vecinos (-1 es el mar u otra región) y la línea, en saltos enteros."""
    k = 10**decimales
    vecinos: dict[tuple, list[int]] = defaultdict(list)
    for i, g in enumerate(formas):
        for parte in shapely.get_parts(g):
            for anillo in (parte.exterior, *parte.interiors):
                p = [tuple(q) for q in np.round(shapely.get_coordinates(anillo) * k).astype(int).tolist()]
                for a, b in zip(p, p[1:], strict=False):
                    if a != b:
                        vecinos[(a, b) if a < b else (b, a)].append(i)
    por_pareja: dict[tuple[int, int], list] = defaultdict(list)
    for tramo, quienes in vecinos.items():
        distintos = sorted(set(quienes))
        if len(quienes) == 2 and len(distintos) == 2:
            por_pareja[(distintos[0], distintos[1])].append(tramo)
        elif len(quienes) == 1:
            por_pareja[(distintos[0], -1)].append(tramo)
    salida = []
    for (a, b), tramos in sorted(por_pareja.items()):
        lineas = shapely.line_merge(shapely.multilinestrings(tramos))
        for linea in shapely.get_parts(lineas):
            p = np.round(shapely.get_coordinates(linea)).astype(int)
            p[:, 1] *= -1  # el norte va hacia -z
            saltos = np.diff(p, axis=0, prepend=0)
            salida.append([a, b, *saltos.ravel().tolist()])
    return salida


def simplificar(formas: np.ndarray, holgura: float, minimo: float) -> np.ndarray:
    """Líneas más simples, iguales para los dos vecinos, y sin los islotes que no se alcanzarían a ver."""
    # coverage_simplify mide áreas: la holgura es la raíz del triángulo más pequeño que se conserva
    simples = shapely.coverage_simplify(formas, holgura)
    salida = []
    for g in simples:
        partes = shapely.get_parts(g)
        areas = shapely.area(partes)
        salida.append(shapely.multipolygons(partes[(areas >= minimo) | (areas == areas.max())]))
    return np.array(salida, dtype=object)


# ── Cada país ───────────────────────────────────────────────────────────────
def guardar(ruta: Path, datos: dict) -> int:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    ruta.write_text(texto, encoding="utf-8", newline="\n")
    return len(texto)


def pais(cual: str) -> None:
    hoja = Hoja(cual)
    codigos, formas = limites(cual)
    lista = municipios_de(cual)
    assert codigos == [m["codigo"] for m in lista], "los límites y los datos no traen los mismos municipios"
    sin_islotes_lejanos(cual, codigos, formas)
    salio = mover_islas(codigos, formas) if cual == "co" else {}

    def a_grados(x, y, de):
        """Vuelve a longitud y latitud, deshaciendo el recuadro de las islas."""
        x, y = x.copy(), y.copy()
        for codigo, (cx, cy) in salio.items():
            suyos = de == codigos.index(codigo)
            ix, iy = ISLAS[codigo]
            x[suyos] = (x[suyos] - ix) / AMPLIA + cx
            y[suyos] = (y[suyos] - iy) / AMPLIA + cy
        return hoja.grados(x, y)

    def con_altura(marco, x, y, de):
        """La altura media de cada celda, con siete muestras."""
        metros = np.zeros(x.size)
        dentro = np.flatnonzero(de >= 0)
        # las islas ampliadas se muestrean con su tamaño de verdad
        for grupo, achica in ((dentro[~np.isin(de[dentro], [codigos.index(c) for c in salio])], 1.0),
                              (dentro[np.isin(de[dentro], [codigos.index(c) for c in salio])], AMPLIA)):
            if not grupo.size:
                continue
            suma = np.zeros(grupo.size)
            for g in [None, *range(6)]:
                r = 0 if g is None else marco["paso"] / 3
                dx, dy = (0, 0) if g is None else (r * math.cos(g * math.pi / 3), r * math.sin(g * math.pi / 3))
                lon, lat = a_grados(x[grupo] + dx, y[grupo] + dy, de[grupo])
                suma += np.maximum(0, alturas(lon, lat, marco["paso"] * 1e5 / achica * 0.7))
            metros[grupo] = suma / 7
        return metros

    lon, lat = np.array([float(m["lon"]) for m in lista]), np.array([float(m["lat"]) for m in lista])
    cx, cy = hoja.plano(lon, lat)
    for codigo, (ox, oy) in salio.items():
        i = codigos.index(codigo)
        cx[i], cy[i] = (cx[i] - ox) * AMPLIA + ISLAS[codigo][0], (cy[i] - oy) * AMPLIA + ISLAS[codigo][1]
    centros = np.column_stack([cx, cy])

    regiones = sorted({(m["region"], m["region_nombre"]) for m in lista})
    donde = {c: i for i, (c, _) in enumerate(regiones)}
    region_de = np.array([donde[m["region"]] for m in lista])

    # el país
    marco, x, y, de = rejilla(formas, PASO[cual])
    faltan = [i for i in range(len(codigos)) if not (de == i).any()]
    sin = que_ninguno_falte(de, x, y, centros, faltan)
    metros = con_altura(marco, x, y, de)
    contornos = np.array([shapely.coverage_union_all(formas[region_de == r]) for r in range(len(regiones))], dtype=object)
    base = {
        "puntos": empacar(marco, de, metros),
        "limites": {"escala": 1000, "arcos": arcos(simplificar(contornos, 0.02, 0.004), 3)},
        "recuadro": RECUADRO if cual == "co" else None,
        "municipios": {
            "codigo": codigos,
            "nombre": [m["nombre"] for m in lista],
            "x": cx.round(3).tolist(),
            "z": (-cy).round(3).tolist(),
        },
        "regiones": [],
    }
    for r, (codigo, nombre) in enumerate(regiones):
        suyos = np.flatnonzero(region_de == r)
        assert suyos[-1] - suyos[0] + 1 == suyos.size, "los municipios de una región tienen que ir seguidos"
        caja = shapely.total_bounds(formas[suyos])
        base["regiones"].append({
            "codigo": codigo, "nombre": nombre, "desde": int(suyos[0]), "hasta": int(suyos[-1]) + 1,
            "caja": [round(float(v), 3) for v in (caja[0], -caja[3], caja[2], -caja[1])],
        })
    peso = guardar(SALIDA / cual / "base.json", base)
    print(f"{cual}: {int((de >= 0).sum())} puntos, {len(faltan)} municipios más chicos que una celda ({sin} sin punto), "
          f"{metros.max():.0f} m el más alto, {len(base['limites']['arcos'])} límites, {peso / 1024:.0f} KB")

    # y cada región, con sus propios puntos
    total = 0
    for r, (codigo, nombre) in enumerate(regiones):
        suyos = np.flatnonzero(region_de == r)
        mias = formas[suyos]
        area = float(shapely.area(mias).sum())
        ancho = max(np.ptp(shapely.total_bounds(mias)[::2]), np.ptp(shapely.total_bounds(mias)[1::2]))
        paso = math.sqrt(area / RAIZ3_2 / PUNTOS_POR_REGION)
        marco, x, y, de = rejilla(mias, paso)
        faltan = [i for i in range(suyos.size) if not (de == i).any()]
        que_ninguno_falte(de, x, y, centros[suyos], faltan)
        metros = con_altura(marco, x, y, np.where(de >= 0, de + suyos[0], -1))
        decimales = 4 if ancho > 1.5 else 5
        peso = guardar(SALIDA / cual / f"r/{codigo}.json", {
            "puntos": empacar(marco, de, metros),
            "limites": {"escala": 10**decimales, "arcos": arcos(simplificar(mias, ancho / 700, (ancho / 250) ** 2), decimales)},
        })
        total += peso
        print(f"  {codigo} {nombre}: {int((de >= 0).sum())} puntos a {paso * 100:.2f} km, {metros[de >= 0].min():.0f} a {metros.max():.0f} m, {peso / 1024:.0f} KB")
    print(f"{cual}: {total / 1024 / 1024:.1f} MB en regiones")


if __name__ == "__main__":
    for p in sys.argv[1:] or ("co", "mx"):
        pais(p)
