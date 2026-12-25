"""Los datos del juego del mundo, en el tamaño justo para la página.

    python empacar.py

Escribe en Pagina web/public/datos/mundo:
  mundo.json     los puntos del globo con su altura, la gente por celda de medio grado y país, costas y fronteras
  ciudades.json  las ciudades, de la más importante a la menos
  0, 1 y 2       teselas de 320 x 320 celdas de 1/4, 1/8 y 1/16 de grado, para ver de cerca cada recuadro

Los números van en base64 dentro del JSON. Casi todos son varint: siete bits por byte, y el octavo dice si sigue.
"""

from __future__ import annotations

import base64
import json
import shutil
from pathlib import Path

import numpy as np

from ciudades import ciudades
from lineas import costas_y_fronteras, simples
from paises import paises
from poblacion import FINO, GRUESO, HECHO

SALIDA = Path(__file__).resolve().parents[2] / "Pagina web/public/datos/mundo"
CELDAS = 320  # por lado de cada tesela
# celdas por grado de cada nivel, cuánto se simplifican sus líneas (en grados) y en qué fracción de grado se guardan
NIVELES = [(4, None, 0), (8, 0.03, 128), (16, 0.012, 256)]
FILAS = 720  # los puntos del globo van en filas de un cuarto de grado
METROS = 10  # de a cuántos metros se guardan las alturas
LOGARITMO = 10  # la gente de cada celda de las teselas: diez por el logaritmo en base 2, que con 47 millones llega a 255


def b64(b: bytes | np.ndarray) -> str:
    return base64.b64encode(bytes(b)).decode()


def varint(v) -> bytes:
    v = np.asarray(v, np.int64)
    assert v.size == 0 or v.min() >= 0
    largo = np.maximum(1, np.ceil(np.log2(v + 1) / 7).astype(int)) if v.size else np.zeros(0, int)
    donde = np.concatenate([[0], np.cumsum(largo)])
    salida = np.zeros(donde[-1], np.uint8)
    for k in range(largo.max(initial=0)):
        s = np.flatnonzero(largo > k)
        salida[donde[s] + k] = ((v[s] >> (7 * k)) & 127) | np.where(largo[s] > k + 1, 128, 0)
    return salida.tobytes()


def zigzag(v) -> np.ndarray:
    v = np.asarray(v, np.int64)
    return np.where(v < 0, -2 * v - 1, 2 * v)


def saltos(v) -> bytes:
    """Una serie que cambia poco, como la diferencia de cada número con el anterior."""
    return varint(zigzag(np.diff(np.asarray(v, np.int64), prepend=0)))


def tandas(v) -> bytes:
    """Una serie con muchos repetidos: cuántos seguidos y cuál, una y otra vez."""
    v = np.asarray(v, np.int64)
    cambio = np.flatnonzero(np.diff(v, prepend=v[0] - 1))
    return varint(np.column_stack([np.diff(cambio, append=v.size), v[cambio]]).ravel())


def trazos(lineas: list[np.ndarray], fraccion: int) -> str:
    """De cada línea, cuántos puntos tiene, dónde empieza y cuánto avanza en cada paso."""
    partes = []
    for t in lineas:
        p = np.round(t * fraccion).astype(np.int64)
        p = p[np.concatenate([[True], (np.diff(p, axis=0) != 0).any(1)])]
        if len(p) > 1:
            partes.append(np.concatenate([[len(p)], zigzag(np.diff(p, axis=0, prepend=0)).ravel()]))
    return b64(varint(np.concatenate(partes))) if partes else ""


def coma(personas: np.ndarray) -> np.ndarray:
    """Personas en 16 bits: 12 de cifra y 4 de exponente. Se equivoca menos de una parte en cuatro mil."""
    x = np.maximum(personas, 0)
    e = np.clip(np.floor(np.log2(np.maximum(x, 1))).astype(int) - 11, 0, 15)
    m = np.round(x / 2.0**e).astype(int)
    e, m = np.where(m > 4095, e + 1, e), np.where(m > 4095, m // 2, m)
    return (e << 12 | m).astype("<u2")


def puntos_del_globo(alto: np.ndarray, tierra: np.ndarray) -> dict:
    # la altura de cada punto es la media de su vecindario, para que una cima suelta no parezca una cordillera
    suma = sum(np.roll(np.roll(alto, a, 0), b, 1).astype(float) * np.roll(np.roll(tierra, a, 0), b, 1) for a in (-1, 0, 1) for b in (-1, 0, 1))
    cuantos = sum(np.roll(np.roll(tierra, a, 0), b, 1).astype(float) for a in (-1, 0, 1) for b in (-1, 0, 1))
    media = suma / np.maximum(cuantos, 1)
    hay, alturas = [], []
    for i in range(FILAS):
        lat = 90 - (i + 0.5) * 180 / FILAS
        n = max(1, round(2 * FILAS * np.cos(np.radians(lat))))
        c = ((np.arange(n) + 0.5 * (i % 2)) * 360 / n * FINO).astype(int) % (360 * FINO)
        f = int((90 - lat) * FINO)
        hay.append(tierra[f, c])
        alturas.append(media[f, c][tierra[f, c]])
    hay, alturas = np.concatenate(hay), np.concatenate(alturas)
    print(f"{alturas.size:,} puntos en el globo")
    return {"filas": FILAS, "hay": b64(tandas(hay)), "alto": b64(saltos(np.round(alturas / METROS)))}


def teselas(nivel: int, alto: np.ndarray, tierra: np.ndarray, gente: np.ndarray, costas: list, fronteras: list) -> list[str]:
    """Escribe las teselas de un nivel y devuelve cuáles hay: las que son solo mar no se guardan."""
    por_grado, tolerancia, fraccion = NIVELES[nivel]
    k = FINO // por_grado
    bloques = lambda v: v.reshape(180 * por_grado, k, 360 * por_grado, k)
    personas = bloques(gente).sum((1, 3))
    suelo = bloques(tierra).mean((1, 3)) >= 0.5
    metros = (bloques(alto * tierra).sum((1, 3)) / np.maximum(bloques(tierra).sum((1, 3)), 1)).round()
    lado = CELDAS / por_grado
    carpeta = SALIDA / str(nivel)
    carpeta.mkdir(parents=True, exist_ok=True)

    def por_tesela(lineas: list) -> dict[tuple[int, int], list]:
        hechas: dict[tuple[int, int], list] = {}
        for t in simples(lineas, tolerancia) if tolerancia else []:
            medio = (t[1:] + t[:-1]) / 2
            cual = np.column_stack([(medio[:, 0] + 180) // lado, (90 - medio[:, 1]) // lado]).astype(int)
            cortes = np.concatenate([[0], np.flatnonzero((np.diff(cual, axis=0) != 0).any(1)) + 1, [len(cual)]])
            for a, b in zip(cortes, cortes[1:]):
                hechas.setdefault(tuple(cual[a].tolist()), []).append(t[a : b + 1])
        return hechas

    costa, frontera = por_tesela(costas), por_tesela(fronteras)
    pesos = {}
    for f in range(0, 180 * por_grado, CELDAS):
        for c in range(0, 360 * por_grado, CELDAS):
            aqui = np.s_[f : f + CELDAS, c : c + CELDAS]
            personas_aqui, clave = personas[aqui], (c // CELDAS, f // CELDAS)
            hay = suelo[aqui] | (personas_aqui > 0)
            # la Antártida no entra en ningún recuadro
            if not hay.any() or 90 - f / por_grado <= -60:
                continue
            d = {
                "columnas": hay.shape[1],
                "hay": b64(tandas(hay.ravel())),
                "gente": b64(np.round(LOGARITMO * np.log2(1 + personas_aqui[hay])).astype(np.uint8)),
            }
            if tolerancia:
                d |= {"alto": b64(saltos(np.round(metros[aqui][hay] / METROS))), "costas": trazos(costa.get(clave, []), fraccion), "fronteras": trazos(frontera.get(clave, []), fraccion)}
            nombre = f"{clave[0]}_{clave[1]}"
            pesos[nombre] = guardar(f"{nivel}/{nombre}.json", d)
    print(f"nivel {nivel}: {len(pesos)} teselas, {sum(pesos.values()) / 1e6:.1f} MB")
    return list(pesos)


def guardar(nombre: str, que) -> int:
    texto = json.dumps(que, ensure_ascii=False, separators=(",", ":"))
    (SALIDA / nombre).write_text(texto, encoding="utf-8", newline="\n")
    return len(texto.encode())


if __name__ == "__main__":
    gente = np.load(HECHO / "poblacion.npz")
    suelo = np.load(HECHO / "terreno.npz")
    alto, pais, fino = suelo["alto"], suelo["pais"], gente["fino"]
    lista = paises()
    antartida = next(i + 1 for i, p in enumerate(lista) if p.codigo == "ATA")

    k = FINO // GRUESO
    # el país de cada celda de medio grado es el que más la ocupa; el mar solo cuando no hay tierra
    cuadros = pais.reshape(180 * GRUESO, k, 360 * GRUESO, k).swapaxes(1, 2).reshape(-1, k * k)
    dueno = np.array([np.bincount(q[q > 0]).argmax() if q.any() else 0 for q in cuadros])
    tierra = ((cuadros > 0) & (cuadros != antartida)).mean(1)
    clave, personas = gente["clave"], gente["personas"]
    total = np.bincount(clave % 256, personas, minlength=len(lista) + 1)
    costas, fronteras = costas_y_fronteras()
    print(f"{sum(map(len, costas)):,} puntos de costa y {sum(map(len, fronteras)):,} de frontera")
    lugares = [c for c, _ in ciudades()]
    # se borra lo de antes cuando ya no falta sino escribir
    shutil.rmtree(SALIDA, ignore_errors=True)
    SALIDA.mkdir(parents=True)
    hay = [teselas(n, alto, pais > 0, fino, costas, fronteras) for n in range(len(NIVELES))]
    pesa = guardar(
        "mundo.json",
        {
            "total": round(personas.sum()),
            "paises": [[p.es, 0 if p.en == p.es else p.en, round(total[i + 1])] for i, p in enumerate(lista)],
            "puntos": puntos_del_globo(alto, pais > 0),
            "celdas": {"salto": b64(varint(np.diff(clave // 256, prepend=0))), "pais": b64((clave % 256).astype(np.uint8)), "gente": b64(coma(personas).tobytes())},
            "dueno": b64(tandas(dueno)),
            "tierra": b64(tandas(np.round(tierra * 255))),
            "costas": trazos(simples(costas, 0.08), 64),
            "fronteras": trazos(simples(fronteras, 0.08), 64),
            "teselas": hay,
        },
    )
    print(f"mundo.json {pesa / 1e6:.2f} MB; {len(lugares)} ciudades en {guardar('ciudades.json', lugares) / 1e6:.2f} MB")
