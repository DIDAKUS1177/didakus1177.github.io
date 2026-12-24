"""Del mapa oficial a los puntos que se ven en la página.

    python territorio.py co mx es ar us

Por cada país escribe en public/datos/mapas/<país>:

  base.json      el país en puntos, los municipios, las regiones y los límites entre ellas
  r/<código>.json   una región (departamento, estado o provincia), con puntos mucho más juntos y sus límites
                 municipales

Un punto es una celda de una rejilla en panal. De cada una se guarda la altura del terreno y de qué
municipio es. Las distancias van en las unidades de la hoja de cada país (limites.py); el norte es hacia -z.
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

from limites import DATOS, PAISES, Hoja, hoja_de, limites
from nombres import REGIONES, otros_nombres
from relieve import alturas

SALIDA = Path(__file__).resolve().parents[2] / "Pagina web/public/datos/mapas"
PASO = {"co": 0.08, "mx": 0.09, "es": 0.076, "ar": 0.058, "us": 0.11}  # entre cuatro y dieciséis kilómetros
VECES = {"co": 17, "mx": 17, "es": 14, "ar": 25, "us": 30}  # cuánto se exagera la altura en el mapa del país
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
        m["region_nombre"] = CORTOS.get(pais, {}).get(m["region"], m["region_nombre"])
        if pais == "mx":  # los códigos de un país se repiten en los demás
            m["nombre"] = MUNICIPIOS.get(m["codigo"], m["nombre"])
    return lista


# ── Lo que va en un recuadro ────────────────────────────────────────────────
# Las islas y los estados que quedan lejos se dibujan aparte, como en los mapas oficiales. De cada grupo: con
# qué empieza su código, cuánto se amplía y en qué punto de la hoja cae su centro. San Andrés y Providencia van
# ampliadas porque a la escala del país serían un punto. Las que la proyección del país deformaría llevan la
# suya, con su centro. `cerca` deja por fuera los islotes a más de esa distancia de la isla mayor: los cayos de
# San Andrés y las islas de sotavento de Hawái.
APARTE = {
    "co": [
        {"de": "88001", "amplia": 5.0, "en": (-7.15, 7.35), "cerca": 0.05},
        {"de": "88564", "amplia": 5.0, "en": (-6.35, 8.15), "cerca": 0.05},
    ],
    "es": [{"de": ("35", "38"), "amplia": 1.0, "en": (8.55, -9.05), "hoja": (4083, (-15.8, 28.5))}],
    "us": [
        {"de": "02", "amplia": 0.28, "en": (-11.24, -7.42), "hoja": (3338, (-159.0, 61.5))},
        {"de": "15", "amplia": 1.0, "en": (-4.8, -9.6), "hoja": ("ESRI:102007", (-157.4, 20.6)), "cerca": 1.0},
    ],
}
RECUADROS = {"co": [(-7.75, 6.75, -5.85, 8.75)], "es": [(3.6, -11.4, 13.5, -6.75)], "us": [(-15.05, -9.5, -7.7, -5.1), (-7.4, -11.2, -2.65, -8.05)]}


def apartar(pais: str, hoja: Hoja, codigos: list[str], formas: np.ndarray) -> list[dict]:
    """Pasa a su recuadro lo que va aparte, en `formas`. Devuelve quiénes son y cómo volver a su sitio."""
    grupos = []
    for g in APARTE.get(pais, []):
        suyos = np.array([c.startswith(g["de"]) for c in codigos])
        propia, centro = hoja, np.zeros(2)
        if "hoja" in g:
            propia = Hoja(*g["hoja"], PAISES[pais]["km"])
            formas[suyos] = propia.proyectar(hoja.a_grados(formas[suyos]))
        if "cerca" in g:
            for i in np.flatnonzero(suyos):
                partes = shapely.get_parts(formas[i])
                mayor = max(partes, key=lambda p: p.area)
                formas[i] = shapely.multipolygons([p for p in partes if p.distance(mayor) < g["cerca"]])
                if propia is hoja:
                    centro = np.array([mayor.centroid.x, mayor.centroid.y])
        grupos.append({"suyos": suyos, "hoja": propia, "centro": centro, "amplia": g["amplia"], "en": np.array(g["en"])})
        formas[suyos] = shapely.transform(formas[suyos], lambda p, g=grupos[-1]: (p - g["centro"]) * g["amplia"] + g["en"])
    return grupos


def sin_islotes_lejanos(pais: str, codigos: list[str], formas: np.ndarray) -> None:
    """Quita del dibujo los islotes a más de 150 km de la costa: Revillagigedo y Malpelo."""
    aparte = np.array([c.startswith("88") for c in codigos]) if pais == "co" else np.zeros(len(codigos), bool)
    tierra = max(shapely.get_parts(shapely.union_all(formas[~aparte])), key=lambda p: p.area).simplify(0.05)
    for i, g in enumerate(formas):
        if aparte[i] or g.geom_type == "Polygon":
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


def que_ninguno_falte(de: np.ndarray, x: np.ndarray, y: np.ndarray, centros: np.ndarray, faltan: list[int], paso: float) -> int:
    """Un municipio más pequeño que una celda se queda con el punto más cercano, si a su dueño le sobran.

    El que está solo en el mar, como Melilla, estrena uno en su sitio."""
    cuantos = np.bincount(de[de >= 0], minlength=len(centros))
    dentro = np.flatnonzero(de >= 0)
    sin = 0
    for i in faltan:
        lejos = np.hypot(x - centros[i, 0], y - centros[i, 1])
        if lejos[dentro].min() > paso * 1.2:
            suya = lejos.argmin()
            de[suya] = i
            cuantos[i] += 1
            dentro = np.append(dentro, suya)
            continue
        orden = dentro[np.argsort(lejos[dentro])[:40]]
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
    hoja = hoja_de(cual)
    codigos, formas = limites(cual)
    lista = municipios_de(cual)
    assert codigos == [m["codigo"] for m in lista], "los límites y los datos no traen los mismos municipios"
    if cual in ("co", "mx"):
        sin_islotes_lejanos(cual, codigos, formas)
    aparte = apartar(cual, hoja, codigos, formas)
    en_hoja = ~np.any([g["suyos"] for g in aparte], axis=0) if aparte else np.ones(len(codigos), bool)

    def con_altura(marco, x, y, de):
        """La altura media de cada celda, con siete muestras tomadas en su sitio de verdad."""
        metros = np.zeros(x.size)
        paso, dentro = marco["paso"], np.flatnonzero(de >= 0)
        for g in [None, *aparte]:
            grupo = dentro[(en_hoja if g is None else g["suyos"])[de[dentro]]]
            if not grupo.size:
                continue
            suma = np.zeros(grupo.size)
            for giro in [None, *range(6)]:
                r = 0 if giro is None else paso / 3
                px = x[grupo] + (0 if giro is None else r * math.cos(giro * math.pi / 3))
                py = y[grupo] + (0 if giro is None else r * math.sin(giro * math.pi / 3))
                if g:
                    px, py = (px - g["en"][0]) / g["amplia"] + g["centro"][0], (py - g["en"][1]) / g["amplia"] + g["centro"][1]
                lon, lat = (g["hoja"] if g else hoja).grados(px, py)
                suma += np.maximum(0, alturas(lon, lat, paso * hoja.metros / (g["amplia"] if g else 1) * 0.7))
            metros[grupo] = suma / 7
        return metros

    lon, lat = np.array([float(m["lon"]) for m in lista]), np.array([float(m["lat"]) for m in lista])
    cx, cy = hoja.plano(lon, lat)
    for g in aparte:
        gx, gy = g["hoja"].plano(lon[g["suyos"]], lat[g["suyos"]])
        cx[g["suyos"]] = (gx - g["centro"][0]) * g["amplia"] + g["en"][0]
        cy[g["suyos"]] = (gy - g["centro"][1]) * g["amplia"] + g["en"][1]
    centros = np.column_stack([cx, cy])

    # el nombre en inglés, si cambia, y la comunidad autónoma en España
    regiones = sorted({(m["region"], m["region_nombre"], *(m.get(c) or "" for c in ("region_en", "comunidad", "comunidad_en"))) for m in lista})
    en_ingles = {i: m["nombre_en"] for i, m in enumerate(lista) if m.get("nombre_en")}
    otros = otros_nombres(cual, lista)
    donde = {c: i for i, (c, *_) in enumerate(regiones)}
    region_de = np.array([donde[m["region"]] for m in lista])

    # el país
    marco, x, y, de = rejilla(formas, PASO[cual])
    faltan = [i for i in range(len(codigos)) if not (de == i).any()]
    sin = que_ninguno_falte(de, x, y, centros, faltan, PASO[cual])
    metros = con_altura(marco, x, y, de)
    contornos = np.array([shapely.coverage_union_all(formas[region_de == r]) for r in range(len(regiones))], dtype=object)
    base = {
        "km": PAISES[cual]["km"],
        "veces": VECES[cual],
        "puntos": empacar(marco, de, metros),
        "limites": {"escala": 1000, "arcos": arcos(simplificar(contornos, 0.02, 0.004), 3)},
        "recuadros": RECUADROS.get(cual, []),
        "municipios": {
            "codigo": codigos,
            "nombre": [m["nombre"] for m in lista],
            **({"en": en_ingles} if en_ingles else {}),
            **({"otros": otros} if otros else {}),
            "x": cx.round(3).tolist(),
            "z": (-cy).round(3).tolist(),
        },
        "regiones": [],
    }
    for r, (codigo, nombre, en, grupo, grupo_en) in enumerate(regiones):
        suyos = np.flatnonzero(region_de == r)
        assert suyos[-1] - suyos[0] + 1 == suyos.size, "los municipios de una región tienen que ir seguidos"
        caja = shapely.total_bounds(formas[suyos])
        base["regiones"].append({
            "codigo": codigo, "nombre": nombre, **{k: v for k, v in (("en", en), ("otro", REGIONES.get(cual, {}).get(codigo)), ("grupo", grupo), ("grupoEn", grupo_en)) if v},
            "desde": int(suyos[0]), "hasta": int(suyos[-1]) + 1,
            "caja": [round(float(v), 3) for v in (caja[0], -caja[3], caja[2], -caja[1])],
        })
    peso = guardar(SALIDA / cual / "base.json", base)
    print(f"{cual}: {int((de >= 0).sum())} puntos, {len(faltan)} municipios más chicos que una celda ({sin} sin punto), "
          f"{metros.max():.0f} m el más alto, {len(base['limites']['arcos'])} límites, {peso / 1024:.0f} KB")

    # y cada región, con sus propios puntos
    total = 0
    for r, (codigo, nombre, *_) in enumerate(regiones):
        suyos = np.flatnonzero(region_de == r)
        mias = formas[suyos]
        area = float(shapely.area(mias).sum())
        ancho = max(np.ptp(shapely.total_bounds(mias)[::2]), np.ptp(shapely.total_bounds(mias)[1::2]))
        paso = math.sqrt(area / RAIZ3_2 / PUNTOS_POR_REGION)
        marco, x, y, de = rejilla(mias, paso)
        faltan = [i for i in range(suyos.size) if not (de == i).any()]
        que_ninguno_falte(de, x, y, centros[suyos], faltan, paso)
        metros = con_altura(marco, x, y, np.where(de >= 0, de + suyos[0], -1))
        decimales = 4 if ancho > 1.5 else 5
        peso = guardar(SALIDA / cual / f"r/{codigo}.json", {
            "puntos": empacar(marco, de, metros),
            "limites": {"escala": 10**decimales, "arcos": arcos(simplificar(mias, ancho / 700, (ancho / 250) ** 2), decimales)},
        })
        total += peso
        print(f"  {codigo} {nombre}: {int((de >= 0).sum())} puntos a {paso * PAISES[cual]['km']:.2f} km, {metros[de >= 0].min():.0f} a {metros.max():.0f} m, {peso / 1024:.0f} KB")
    print(f"{cual}: {total / 1024 / 1024:.1f} MB en regiones")


if __name__ == "__main__":
    for p in sys.argv[1:] or PAISES:
        pais(p)
