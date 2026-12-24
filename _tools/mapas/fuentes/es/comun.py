"""Rutas y utilidades que comparten todos los guiones de España."""
import csv
import hashlib
import os
import re
import time
import zipfile
from collections import defaultdict
from pathlib import Path

# La carpeta de los datos se puede cambiar con la variable MAPAS_ES
RAIZ = Path(os.environ.get("MAPAS_ES") or Path.home() / "datos" / "mapas" / "es")
CRUDO = RAIZ / "crudo"        # descargas tal como las publica cada institución
PARTES = RAIZ / "partes"      # salida de cada fuente, antes de unir
AGENTE = {"User-Agent": "Mozilla/5.0"}
INE = "https://www.ine.es"


# ---------- descargas ----------

def descargar(url, destino, intentos=4, espera=900, **pedido):
    """Baja un archivo una sola vez; si es .zip comprueba que no venga cortado."""
    import httpx

    destino = CRUDO / destino
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        parcial = destino.with_name(destino.name + ".parcial")
        metodo = "POST" if "data" in pedido else "GET"
        for n in range(1, intentos + 1):
            try:
                with httpx.stream(metodo, url, headers=AGENTE, timeout=90, follow_redirects=True, **pedido) as r:
                    r.raise_for_status()
                    if r.status_code != 200:  # la memoria intermedia del SEPE a veces entrega solo un pedazo (206)
                        raise OSError("respuesta parcial")
                    inicio = time.time()
                    with open(parcial, "wb") as f:
                        for trozo in r.iter_bytes(1 << 18):
                            f.write(trozo)
                            if time.time() - inicio > espera:
                                raise TimeoutError("descarga demasiado lenta")
                if destino.suffix == ".zip" and zipfile.ZipFile(parcial).testzip():
                    raise OSError("zip dañado")
                parcial.replace(destino)
                break
            except (httpx.HTTPError, OSError, zipfile.BadZipFile) as e:
                print(f"  intento {n} falló ({type(e).__name__}): {url}")
                time.sleep(5 * n)
        else:
            raise SystemExit(f"No se pudo bajar {url}")
    anotar_descarga(url, destino)
    return destino


def anotar_descarga(url, destino):
    """Deja constancia de qué se bajó, de dónde, cuándo y con qué huella."""
    registro = CRUDO / "descargas.csv"
    archivo = destino.relative_to(CRUDO).as_posix()
    if registro.exists():
        with open(registro, encoding="utf-8") as f:
            if any(r["archivo"] == archivo for r in csv.DictReader(f)):
                return
    datos = destino.read_bytes()
    bajado = time.strftime("%Y-%m-%d %H:%M", time.localtime(destino.stat().st_mtime))
    nuevo = not registro.exists()
    with open(registro, "a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if nuevo:
            w.writerow(["archivo", "url", "bajado", "bytes", "sha256"])
        w.writerow([archivo, url, bajado, len(datos), hashlib.sha256(datos).hexdigest()])


# ---------- lectura ----------

def pagina_ine(tabla):
    return f"{INE}/jaxiT3/Tabla.htm?t={tabla}"


def px(tabla):
    """Una tabla PC-Axis del INE: categorías y códigos de cada variable, y un arreglo con una dimensión por variable."""
    import numpy as np

    cabecera, datos = (CRUDO / "ine" / f"{tabla}.px").read_bytes().split(b"DATA=", 1)
    claves = {(clave, variable): re.findall(r'"([^"]*)"', valor) for clave, variable, valor in
              re.findall(r'(?m)^([A-Z]+)(?:\("(.*?)"\))?=((?:"[^"]*"|[^";])*);', cabecera.decode("iso-8859-15"))}
    categorias = {v: claves["VALUES", v] for v in claves["STUB", ""] + claves.get(("HEADING", ""), [])}
    codigos = {v: claves.get(("CODES", v)) for v in categorias}
    lineas = re.sub(rb'"[^"]*"', b"nan", datos).strip().rstrip(b";").split(b"\n")  # lo que no se publica viene como ".."
    numeros = np.concatenate([np.array(b" ".join(lineas[i:i + 50000]).split(), float) for i in range(0, len(lineas), 50000)])
    return categorias, codigos, numeros.reshape([len(c) for c in categorias.values()])


def municipios():
    """{código: fila de municipios.csv}"""
    with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
        return {r["codigo"]: r for r in csv.DictReader(f)}


def regiones():
    """{nombre de la provincia en minúsculas, como lo escribe cada ministerio: código}"""
    return {m["region_nombre"].casefold(): cod[:2] for cod, m in municipios().items()} | {
        "almeria": "04", "araba": "01", "avila": "05", "balears": "07", "illes balears": "07", "cdad. foral de navarra": "31",
        "comunidad de madrid": "28", "coruña": "15", "coruña, a": "15", "guipúzcoa": "20", "palmas": "35", "palmas, las": "35",
        "principado de asturias": "33", "región de murcia": "30", "rioja": "26", "s.c.tenerife": "38", "s. c. de tenerife": "38",
        "vizcaya": "48"}


def personas(archivo):
    """{(código, año): personas} de padron.csv o edad_laboral.csv, con los municipios de cada año, sus provincias y el país ("00")."""
    total = defaultdict(int)
    with open(PARTES / archivo, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            for lugar in (r["codigo"], r["codigo"][:2], "00"):
                total[lugar, int(r["anio"])] += int(r["personas"])
    return total


# ---------- escritura ----------

def texto(x):
    """Entero sin decimales; lo demás con punto, hasta seis decimales y quince cifras (las siguientes son ruido)."""
    if x is None or x == "":
        return ""
    if float(x).is_integer():
        return str(int(x))
    decimales = max(1, min(6, 15 - len(str(int(abs(x))))))
    return f"{x:.{decimales}f}".rstrip("0").rstrip(".")


def escribir(ruta, cabecera, filas):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with open(ruta, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(cabecera)
        w.writerows(filas)


def division():
    """Lo que deja poblacion.py para llevar cualquier serie a los municipios de hoy:

    {código de antes: municipio de hoy} de los que se fusionaron, y {(municipio de hoy, año)} de los que todavía
    incluían a otro que después se separó con más de una décima parte de la gente."""
    with open(PARTES / "division.csv", encoding="utf-8") as f:
        filas = list(csv.DictReader(f))
    return ({r["antes"]: r["codigo"] for r in filas if r["antes"]},
            {(r["codigo"], int(r["anio"])) for r in filas if r["anio"]})


def guardar(fuente, valores, oficiales=(), dudas=()):
    """Escribe lo que aporta una fuente, llevado a los municipios de hoy:

    valores    (indicador, codigo, anio, num, den), con los códigos de su año
    oficiales  (indicador, region, anio, valor, url), con region 00 para el país
    dudas      (indicador, codigo, anio, motivo, quitar), cuando la propia fuente da razones para desconfiar
    """
    hoy, partidos = division()
    filas = defaultdict(dict)
    for ind, cod, anio, num, den in valores:
        partes = filas[ind, hoy.get(cod, cod), int(anio)]
        assert cod not in partes, f"repetido: {ind} {cod} {anio}"
        partes[cod] = num, den
    for clave, partes in list(filas.items()):
        if clave[1:] in partidos or len(partes) == 1 and partes.keys() <= hoy.keys():  # incluye a otro, o falta su mitad
            del filas[clave]
        else:
            filas[clave] = [None if None in x else sum(x) for x in zip(*partes.values())]
    extras = {cod for _, cod, _ in filas} - municipios().keys()
    assert not extras, f"códigos que no son de hoy: {sorted(extras)[:10]}"

    escribir(PARTES / f"{fuente}.csv", ["indicador", "codigo", "anio", "num", "den"],
             ((*clave, texto(num), texto(den)) for clave, (num, den) in sorted(filas.items())))
    escribir(PARTES / f"{fuente}_oficiales.csv", ["indicador", "nivel", "region", "anio", "valor", "url"],
             ((ind, "pais" if region == "00" else "region", region, anio, texto(valor), url)
              for ind, region, anio, valor, url in sorted(oficiales)))
    escribir(PARTES / f"{fuente}_dudas.csv", ["indicador", "codigo", "anio", "motivo", "quitar"],
             (d for d in dudas if d[:3] in filas))
    print(f"{fuente}: {len(filas)} filas municipales, {len({a for _, _, a in filas})} años")
