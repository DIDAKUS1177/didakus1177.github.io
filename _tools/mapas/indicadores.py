"""De las tablas limpias de cada país a los archivos que lee la página.

    python indicadores.py co mx es ar us

Lee, de la carpeta de datos de cada país:

  valores.csv      indicador, municipio, año, numerador y denominador
  recaudo.csv      lo mismo, con el predial y el ICA de Colombia (lo escribe recaudo.py)
  cuentas.csv      lo mismo, con el dinero de los municipios de Colombia (lo escribe cuentas.py)
  oficiales.csv    lo que publica cada entidad para el país y las regiones
  sospechosas.csv  las cifras poco creíbles de valores.csv, con el motivo. Si trae la columna `quitar`, ella
                   dice cuáles no se pintan
  apartadas_*.csv  las que ya apartaron recaudo.py y cuentas.py
  precios.csv      el índice de precios al consumidor, promedio de cada año

y escribe en public/datos/mapas/<país>:

  i/<indicador>.json   los años publicados, con el numerador y el denominador de cada municipio y el
                       valor de cada región y del país
  ultimos.json         el valor más reciente de cada indicador en cada municipio, para la ficha

Los municipios van en el mismo orden de base.json. Un null es un dato que la fuente no publicó, o uno
que su propia serie desmiente.

El dinero queda a precios constantes del último año de cada serie: así el dato más nuevo es el mismo
que publica la fuente, y los anteriores se pueden comparar con él.
"""

from __future__ import annotations

import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

from limites import DATOS, areas
from territorio import SALIDA, guardar, municipios_de

HOY = 2026  # el mismo de src/mapas/datos.ts: lo que venga después son proyecciones
CADA_CINCO = [*range(1985, 2041, 5)]
DESDE_2010 = [*range(2010, HOY + 1)]
CENSOS_AR = [1991, 2001, 2010, 2022, 2025, 2030, 2035]
CENSOS_ES = [1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1981, 1991, 2001, 2011, 2021, 2026]
DE_5_EN_5 = [*range(1970, 2026, 5)]
# factor: por cuánto se multiplica numerador / denominador
# num, den: en qué unidad viajan (1000 = miles). pesos: es dinero, y hay que llevarlo a precios constantes.
# la densidad viaja con el área en hectáreas, para no perder los municipios de dos o tres kilómetros cuadrados
GENTE = {"poblacion": {"factor": 1, "anios": CADA_CINCO}, "densidad": {"factor": 100, "anios": CADA_CINCO}, "menores15": {"factor": 100, "anios": CADA_CINCO}, "mayores60": {"factor": 100, "anios": CADA_CINCO}}
PESOS = {"factor": 1, "num": 1000, "pesos": True}
PROPIOS = {"factor": 100, "num": 1000, "den": 1000}
PUBLICA = {
    "mx": GENTE | {
        "ingreso": PESOS,
        "pobreza": {"factor": 100},
        "remesas": {"factor": 1, "num": 1000},
        "valor_agregado": PESOS,
        "internet": {"factor": 100},
        "agua": {"factor": 100},
        "escolaridad": {"factor": 1},
        "predial": PESOS | {"anios": DESDE_2010},
        "dinero": PESOS | {"anios": DESDE_2010},
        "propios": PROPIOS | {"anios": DESDE_2010},
    },
    "co": GENTE | {
        # la fuente lo da en millones de pesos
        "valor_agregado": PESOS | {"fuente": 1_000_000},
        "primarias": {"factor": 100},
        "pobreza": {"factor": 100},
        "internet": {"factor": 100},
        "internet_fijo": {"factor": 100},
        "agua": {"factor": 100},
        "analfabetismo": {"factor": 100},
        "cobertura_media": {"factor": 100},
        "predial": PESOS,
        "ica": PESOS,
        "dinero": PESOS,
        "propios": PROPIOS,
    },
    "ar": {
        # los cuatro censos y, después, las estimaciones de cada cinco años
        "poblacion": {"factor": 1, "anios": CENSOS_AR},
        "densidad": {"factor": 100, "anios": CENSOS_AR},
        **{i: {"factor": 100} for i in ("menores15", "mayores60", "extranjeros", "pobreza")},
        "salario": PESOS,
        **{i: {"factor": 100} for i in ("sin_seguro", "empleo", "industria", "paro", "informal", "superior", "internet", "agua", "cloacas", "gas")},
    },
    # con 8132 municipios, un año de cada dos basta para ver la serie y el archivo pesa la mitad
    "es": {
        "poblacion": {"factor": 1, "anios": CENSOS_ES},
        "densidad": {"factor": 100, "anios": CENSOS_ES},
        **{i: {"factor": 100, "anios": [*range(2004, 2027, 2)]} for i in ("menores15", "mayores60", "extranjeros")},
        "ingreso": PESOS,
        "pobreza": {"factor": 100},
        # al archivo de 2020 le falta diciembre
        "paro": {"factor": 100, "anios": [*range(2007, 2026, 2)]},
        **{i: {"factor": 100} for i in ("campo", "turisticas", "superior", "solos", "fibra")},
        "predial": PESOS | {"anios": [*range(2010, 2025, 2)]},
        "dinero": PESOS | {"anios": [*range(2010, 2025, 2)]},
        "propios": PROPIOS | {"anios": [*range(2010, 2025, 2)]},
        "deuda": PESOS | {"anios": [*range(2009, 2026, 2)]},
    },
    "us": {
        "poblacion": {"factor": 1, "anios": DE_5_EN_5},
        "densidad": {"factor": 100, "anios": DE_5_EN_5},
        **{i: {"factor": 100, "anios": DE_5_EN_5} for i in ("menores15", "mayores60", "hispanos")},
        "extranjeros": {"factor": 100},
        "ingreso": PESOS | {"anios": DE_5_EN_5},
        "pobreza": {"factor": 100, "anios": DESDE_2010},
        "sin_seguro": {"factor": 100},
        "valor_agregado": PESOS | {"anios": [*range(2001, 2026, 3)]},
        **{i: {"factor": 100} for i in ("paro", "superior", "internet")},
        "vivienda": PESOS,
        "predial": PESOS,
        "dinero": PESOS,
        "propios": PROPIOS,
    },
}

# De lo sospechoso, lo que no puede ser cierto: contradice a los años vecinos, repite el monto del año
# anterior o sale de un registro incompleto. Lo demás (una mina que abre, un modelo poco preciso) se queda.
IMPOSIBLE = re.compile("Menos del 30 %|(octava|décima|vigésima) parte|(ocho|diez|veinte) veces|Monto idéntico|se aparta más de 40|no obtuvo los datos|solo captó una parte|los accesos (suben|bajan)|Argelia|publica cero")
# aquí un cero de la fuente puede ser que nadie cobró o que faltó el registro
CERO_ES_SIN_DATO = {("mx", "remesas")}
# el MinTIC divide entre una población anterior y la pobreza nacional del CONEVAL sale de otra serie: aquí vale
# la suma de los municipios, para que los años y los lugares se puedan comparar entre sí
SUMA_PROPIA = {("co", "internet_fijo"), ("co", "pobreza"), ("mx", "pobreza")}
# una región queda sin dato si los municipios que sí lo tienen reúnen a menos de esta parte de su gente
MINIMO = 0.5


def imposibles(pais: str) -> dict[str, set[tuple[str, int]]]:
    """indicador → los (municipio, año) que no se pintan."""
    fuera: dict[str, set[tuple[str, int]]] = defaultdict(set)
    for archivo in [DATOS / pais / "sospechosas.csv", *(DATOS / pais).glob("apartadas_*.csv")]:
        if archivo.exists():
            with archivo.open(encoding="utf-8-sig") as f:
                for r in csv.DictReader(f):
                    if archivo.name != "sospechosas.csv" or (r["quitar"] == "si" if "quitar" in r else IMPOSIBLE.search(r["motivo"])):
                        fuera[r["indicador"]].add((r["codigo"], int(r["anio"])))
    return fuera


def leer(pais: str) -> dict[str, dict[int, dict[str, tuple[float, float | None]]]]:
    """indicador → año → municipio → (numerador, denominador)."""
    carpeta = DATOS / pais
    archivos = [carpeta / "valores.csv"] if (carpeta / "valores.csv").exists() else sorted((carpeta / "partes").glob("*.csv"))
    archivos += [a for a in (carpeta / "recaudo.csv", carpeta / "cuentas.csv") if a.exists()]
    tabla: dict = defaultdict(lambda: defaultdict(dict))
    for archivo in archivos:
        with archivo.open(encoding="utf-8-sig") as f:
            lector = csv.DictReader(f)
            if "num" not in (lector.fieldnames or []):
                continue
            for r in lector:
                tabla[r["indicador"]][int(r["anio"])][r["codigo"]] = (float(r["num"]), float(r["den"]) if r["den"] else None)
    return tabla


def leer_oficiales(pais: str) -> dict[tuple[str, int, str], float]:
    """(indicador, año, región o "") → el valor que publica la entidad."""
    archivo = DATOS / pais / "oficiales.csv"
    if not archivo.exists():
        return {}
    with archivo.open(encoding="utf-8-sig") as f:
        return {(r["indicador"], int(r["anio"]), "" if r["nivel"] == "pais" else r["region"]): float(r["valor"]) for r in csv.DictReader(f) if r["valor"]}


def leer_precios(pais: str) -> dict[int, float]:
    archivo = DATOS / pais / "precios.csv"
    if not archivo.exists():
        return {}
    with archivo.open(encoding="utf-8-sig") as f:
        return {int(r["anio"]): float(r["indice"]) for r in csv.DictReader(f)}


def redondo(x: float, cuenta: bool) -> float:
    """Las personas, completas; las razones, con cuatro cifras: de sobra para comparar municipios."""
    return round(x) if cuenta else float(f"{x:.4g}")


def en_unidad(x: float, unidad: int) -> float | None:
    """La cifra en la unidad en que viaja. En miles, una remesa de 400 dólares sería un cero: también lleva cuatro cifras."""
    if np.isnan(x):
        return None
    y = x / unidad
    y = round(y) if unidad == 1 or abs(y) >= 1000 else float(f"{y:.4g}")
    return int(y) if y == int(y) else y


def pais(cual: str) -> None:
    lista = municipios_de(cual)
    codigos = [m["codigo"] for m in lista]
    regiones = sorted({m["region"] for m in lista})
    region_de = np.array([regiones.index(m["region"]) for m in lista])
    tabla, oficiales, precios, fuera = leer(cual), leer_oficiales(cual), leer_precios(cual), imposibles(cual)
    area = areas(cual)
    tabla["densidad"] = {a: {c: (n, area[c] * 100) for c, (n, _) in filas.items()} for a, filas in tabla["poblacion"].items()}
    fuera["densidad"] |= fuera["poblacion"]
    # la de una región es toda su gente entre todo su territorio, aunque ese año falten algunos lugares. Donde
    # nunca se ha contado gente, como en las Malvinas, el terreno no entra
    km2 = np.array([area[c] if any(c in filas for filas in tabla["poblacion"].values()) else 0 for c in codigos])
    gente_en: dict[int, tuple[list, float]] = {}
    ultimos = {}
    for indicador, regla in PUBLICA[cual].items():
        if indicador not in tabla:
            print(f"  {cual} {indicador}: todavía no hay datos")
            continue
        anios = [a for a in sorted(tabla[indicador]) if "anios" not in regla or a in regla["anios"]]
        hoy = max(a for a in anios if a <= HOY)
        factor, en_num, en_den = regla["factor"], regla.get("num", 1), regla.get("den", 1)
        salida: dict = {"anios": anios, "num": [], "den": [], "regiones": [], "pais": []}
        if regla.get("pesos") and precios:
            salida["pesos"] = hoy
        lejos, pocos = [], 0
        for anio in anios:
            filas = {c: v for c, v in tabla[indicador][anio].items() if (c, anio) not in fuera[indicador]}
            sobran = set(filas) - set(codigos)
            assert not sobran, f"{indicador} {anio}: municipios que no están en el mapa: {sorted(sobran)[:5]}"
            # a pesos del último año de la serie
            precio = precios[hoy] / precios[anio] if salida.get("pesos") else 1
            num = np.array([filas[c][0] if c in filas else np.nan for c in codigos]) * regla.get("fuente", 1) * precio
            den = np.array([filas[c][1] if c in filas and filas[c][1] is not None else np.nan for c in codigos])
            cuenta = np.isnan(den).all()
            suma_num = np.bincount(region_de, np.nan_to_num(num))
            # la población de ese año o, si no la hay, la del más cercano
            censo = min(tabla["poblacion"], key=lambda a, anio=anio: (abs(a - anio), a))
            gente = np.array([tabla["poblacion"][censo].get(c, (0,))[0] for c in codigos], float)
            alcanza = np.bincount(region_de, np.where(np.isnan(num), 0, gente)) > MINIMO * np.bincount(region_de, gente)
            pocos += int((~alcanza & (np.bincount(region_de, ~np.isnan(num)) > 0)).sum())
            if cuenta:
                por_region, total = suma_num, float(np.nansum(num))
            else:
                suma_den = np.bincount(region_de, np.where(np.isnan(num), 0, np.nan_to_num(den)))
                with np.errstate(divide="ignore", invalid="ignore"):
                    por_region = suma_num / suma_den * factor
                total = float(np.nansum(num) / np.nansum(np.where(np.isnan(num), 0, den)) * factor)
            # donde la entidad publica su propio total, vale ese y no la suma de los municipios
            a_pesos = regla.get("fuente", 1) * precio
            suyos, suyo = [oficiales.get((indicador, anio, r)) for r in regiones], oficiales.get((indicador, anio, ""))
            if (cual, indicador) in SUMA_PROPIA:
                suyos, suyo = [None] * len(regiones), None
            finales = [o * a_pesos if o is not None else v if si else None for v, si, o in zip(por_region, alcanza, suyos, strict=True)]
            if suyo is not None:
                lejos.append(abs(total / (suyo * a_pesos) - 1))
                total = suyo * a_pesos
            if indicador == "poblacion":
                gente_en[anio] = finales, total
            if indicador == "densidad":
                finales = [None if g is None else g / k for g, k in zip(gente_en[anio][0], np.bincount(region_de, km2), strict=True)]
                total = gente_en[anio][1] / km2.sum()
            if (cual, indicador) in CERO_ES_SIN_DATO:
                num[num == 0] = np.nan
            salida["num"].append([en_unidad(x, en_num) for x in num.tolist()])
            salida["den"].append(None if cuenta else [en_unidad(x, en_den) for x in den.tolist()])
            salida["regiones"].append([None if v is None else redondo(float(v), cuenta) for v in finales])
            salida["pais"].append(redondo(total, cuenta))
        if salida["den"][0] is None:
            del salida["den"]
        peso = guardar(SALIDA / cual / f"i/{indicador}.json", salida)
        # el último año observado; las proyecciones se ven, pero no son el dato de hoy
        k = anios.index(hoy)
        num = np.array([np.nan if v is None else v for v in salida["num"][k]], float) * en_num
        valor = num
        if "den" in salida:
            with np.errstate(divide="ignore", invalid="ignore"):
                valor = num / (np.array([np.nan if v is None else v for v in salida["den"][k]], float) * en_den) * factor
        quitadas = sum(a in anios for _, a in fuera[indicador])
        ultimos[indicador] = {
            "anio": hoy,
            "desde": anios[0],
            "hasta": anios[-1],
            **({"fuera": quitadas} if quitadas else {}),
            "v": [None if not np.isfinite(v) else redondo(float(v), cuenta) for v in valor],
            "regiones": salida["regiones"][k],
            "pais": salida["pais"][k],
        }
        print(
            f"  {cual} {indicador}: {anios[0]} a {anios[-1]} ({len(anios)}), {np.isfinite(valor).sum()} de {len(codigos)} municipios en {hoy}, "
            f"país {salida['pais'][k]:,}, {peso / 1024:.0f} KB, {quitadas} apartadas"
            + (f"; {pocos} regiones sin dato porque casi nadie reportó" if pocos else "")
            + (f"; la suma se aleja hasta {max(lejos):.1%} del total oficial" if lejos else "")
        )
    peso = guardar(SALIDA / cual / "ultimos.json", ultimos)
    print(f"{cual}: ultimos.json {peso / 1024:.0f} KB")


if __name__ == "__main__":
    for p in sys.argv[1:] or PUBLICA:
        pais(p)
