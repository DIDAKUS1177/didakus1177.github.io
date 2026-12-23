"""Rutas y utilidades que comparten todos los guiones de México."""
import csv
import hashlib
import os
import re
import time
import unicodedata
import zipfile
from pathlib import Path

# La carpeta de los datos se puede cambiar con la variable MAPAS_MX
RAIZ = Path(os.environ.get("MAPAS_MX") or Path.home() / "datos" / "mapas" / "mx")
CRUDO = RAIZ / "crudo"        # descargas tal como las publica cada institución
PARTES = RAIZ / "partes"      # salida de cada fuente, antes de unir
AQUI = Path(__file__).resolve().parent
AGENTE = {"User-Agent": "Mozilla/5.0"}
INEGI = "https://www.inegi.org.mx/contenidos"


# ---------- descargas ----------

def descargar(url, destino, intentos=4, espera=600):
    """Baja un archivo una sola vez; si es .zip comprueba que no venga cortado."""
    import httpx

    destino = Path(destino)
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        parcial = destino.with_name(destino.name + ".parcial")
        for n in range(1, intentos + 1):
            try:
                with httpx.stream("GET", url, headers=AGENTE, timeout=60, follow_redirects=True) as r:
                    r.raise_for_status()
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


# ---------- división municipal ----------

def origenes():
    """origen_municipios.csv: municipios creados desde 1990 y de cuál salió la mayor parte de su gente."""
    with open(AQUI / "origen_municipios.csv", encoding="utf-8") as f:
        return [dict(r, creado=int(r["creado"])) for r in csv.DictReader(f)]


# Los creados después del Censo 2020 se suman al municipio que tenían en ese censo.
POSTERIORES = {r["codigo"]: r["origen"] for r in origenes() if r["creado"] > 2020}


def codigos():
    """Los 2 469 municipios del Censo 2020."""
    with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
        return {r["codigo"] for r in csv.DictReader(f)}


# ---------- lectura y escritura ----------

def numero(x):
    """Texto a número; vacío o marca de dato no disponible es None (nunca 0)."""
    if isinstance(x, (int, float)):
        return x
    x = (x or "").strip().replace(",", "")
    try:
        return float(x)
    except ValueError:
        return None


def simple(nombre):
    """Nombre sin acentos, signos ni abreviaturas, para comparar entre fuentes."""
    sin_acentos = unicodedata.normalize("NFD", nombre.lower()).encode("ascii", "ignore").decode()
    limpio = re.sub(r"[^a-z0-9]+", " ", sin_acentos).strip()
    return re.sub(r"^gral ", "general ", re.sub(r"^dr ", "doctor ", limpio))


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


def guardar(fuente, valores, oficiales=(), dudas=()):
    """Escribe lo que aporta una fuente:

    valores    (indicador, codigo, anio, num, den); los municipios posteriores a 2020 se suman al de origen
    oficiales  (indicador, region, anio, valor, url), con region 00 para el país
    dudas      (indicador, codigo, anio, motivo), cuando la propia fuente da razones para desconfiar
    """
    filas = {}
    for ind, cod, anio, num, den in valores:
        assert (ind, cod, int(anio)) not in filas, f"repetido: {ind} {cod} {anio}"
        filas[ind, cod, int(anio)] = num, den
    for ind, cod, anio in [k for k in filas if k[1] in POSTERIORES]:
        num, den = filas.pop((ind, cod, anio))
        origen = (ind, POSTERIORES[cod], anio)
        if origen in filas:  # sin dato del de origen, la fila describiría solo una parte de su territorio
            num2, den2 = filas[origen]
            filas[origen] = num + num2, None if den is None else den + den2
    extras = {cod for _, cod, _ in filas} - codigos()
    assert not extras, f"claves fuera del Censo 2020: {sorted(extras)[:10]}"

    escribir(PARTES / f"{fuente}.csv", ["indicador", "codigo", "anio", "num", "den"],
             ((*clave, texto(num), texto(den)) for clave, (num, den) in sorted(filas.items())))
    escribir(PARTES / f"{fuente}_oficiales.csv", ["indicador", "nivel", "region", "anio", "valor", "url"],
             ((ind, "pais" if region == "00" else "estado", region, anio, texto(valor), url)
              for ind, region, anio, valor, url in sorted(oficiales)))
    escribir(PARTES / f"{fuente}_dudas.csv", ["indicador", "codigo", "anio", "motivo"],
             (d for d in dudas if d[:3] in filas))
    print(f"{fuente}: {len(filas)} filas municipales")


def poblacion(primer_anio=None):
    """Población de CONAPO: {(codigo, anio): personas}.

    CONAPO reconstruye todos los años con los límites actuales. Las fuentes que siguen la
    división de cada época (finanzas, censos económicos) pasan primer_anio = {codigo: primer
    año con datos propios}: antes de ese año, la gente del municipio nuevo se cuenta en el de origen.
    """
    pob = {}
    with open(PARTES / "conapo.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["indicador"] == "poblacion":
                pob[r["codigo"], int(r["anio"])] = int(r["num"])
    if primer_anio is not None:
        propia = dict(pob)
        for r in origenes():
            desde = primer_anio.get(r["codigo"], r["creado"] + 1)
            for (cod, anio), personas in propia.items():
                if cod == r["codigo"] and anio < desde:
                    pob[r["origen"], anio] += personas
    return pob
