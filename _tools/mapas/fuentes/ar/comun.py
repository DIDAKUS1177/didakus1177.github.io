"""Rutas y utilidades que comparten todos los guiones de Argentina."""
import csv
import hashlib
import html
import io
import os
import re
import time
import unicodedata
import zipfile
from collections import defaultdict
from functools import cache
from pathlib import Path

# La carpeta de los datos se puede cambiar con la variable MAPAS_AR
RAIZ = Path(os.environ.get("MAPAS_AR") or Path.home() / "datos" / "mapas" / "ar")
CRUDO = RAIZ / "crudo"        # descargas tal como las publica cada institución
PARTES = RAIZ / "partes"      # salida de cada fuente, antes de unir
AGENTE = {"User-Agent": "Mozilla/5.0"}
INDEC = "https://www.indec.gob.ar"
CUADROS = f"{INDEC}/ftp/cuadros/poblacion"
REDATAM = "https://redatam.indec.gob.ar"
ESTIMACIONES = f"{CUADROS}/base_estimaciones_pob_deptos_2022_2035.csv"
MALVINAS = "94021"            # sin ningún dato: el censo argentino no las cubre
ANTARTIDA = "94028"           # tampoco va en el mapa, pero cuenta en el total de Tierra del Fuego
# Partidos y departamentos que se separaron después del Censo 2010: Lezama de Chascomús y Tolhuin de Río
# Grande. Antes del Censo 2022 ninguno de los cuatro tiene dato, porque la cifra vieja es de los dos juntos.
SEPARADOS = {"06218", "06466", "94008", "94011"}
# Códigos que cambiaron sin que cambiara el lugar que muestra el mapa
CODIGO_NUEVO = {"06217": "06218", "94007": "94008", "94014": "94015"}
# Los cuadros del Censo 2022 van numerados en este orden
PROVINCIAS_2022 = """caba bsas catamarca chaco chubut cordoba corrientes entrerios formosa jujuy lapampa larioja mendoza misiones
                     neuquen rionegro salta sanjuan sanluis santacruz santafe santiago tdf tucuman""".split()


# ---------- descargas ----------

def descargar(url, destino, intentos=4, espera=900):
    """Baja un archivo una sola vez; si es .zip o .xlsx comprueba que no venga cortado."""
    import httpx

    destino = CRUDO / destino
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        parcial = destino.with_name(destino.name + ".parcial")
        for n in range(1, intentos + 1):
            try:
                with httpx.stream("GET", url, headers=AGENTE, timeout=120, follow_redirects=True) as r:
                    r.raise_for_status()
                    inicio = time.time()
                    with open(parcial, "wb") as f:
                        for trozo in r.iter_bytes(1 << 18):
                            f.write(trozo)
                            if time.time() - inicio > espera:
                                raise TimeoutError("descarga demasiado lenta")
                if destino.suffix in (".zip", ".xlsx") and zipfile.ZipFile(parcial).testzip():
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


def consultar(nombre, base, item, programa):
    """Corre un programa sobre la base pública de un censo y guarda, una sola vez, la tabla que responde.

    El REDATAM del INDEC no pide clave: es la misma consulta que hace su página, con el programa ya escrito.
    """
    import httpx

    destino = CRUDO / f"redatam/{nombre}.html"
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.with_suffix(".spc").write_text(programa, encoding="utf-8")
        r = httpx.post(f"{REDATAM}/binarg/RpWebStats.exe/CmdSet?", headers=AGENTE, timeout=600, data={
            "MAIN": "WebServerMain.inl", "BASE": base, "LANG": "ESP", "CODIGO": "XXUSUARIOXX", "ITEM": item,
            "MODE": "RUN", "CMDSET": programa, "Submit": "Ejecutar"})
        tablas = re.findall(r'<iframe src="([^"]+)"', r.text)
        assert tablas, f"el INDEC no devolvió ninguna tabla para {nombre}"
        paginas = [httpx.get(REDATAM + t, headers=AGENTE, timeout=120).raise_for_status() for t in tablas]
        destino.write_bytes(b"\n".join(p.content for p in paginas))
    anotar_descarga(f"{REDATAM}/binarg/RpWebStats.exe/CmdSet? (POST BASE={base} ITEM={item} CMDSET=redatam/{nombre}.spc)", destino)
    return destino.read_text(encoding="utf-8-sig")


def tabla_redatam(nombre):
    """{codigo: {columna: cantidad}} de una consulta ya guardada que tiene una fila por departamento."""
    tabla, columnas = {}, []
    for f in filas_html((CRUDO / f"redatam/{nombre}.html").read_text(encoding="utf-8-sig")):
        if f and f[0] == "Código":
            columnas = f[2:]
        elif f and re.fullmatch(r"\d{5}", f[0]):
            tabla[f[0]] = {c: entero(x) for c, x in zip(columnas, f[2:], strict=True)}
    return tabla


# ---------- lectura y escritura ----------

def entero(x):
    """Un número de un cuadro del INDEC, con espacio de miles o sin él; el guion es cero."""
    x = str(x).replace(" ", "")
    return 0 if x == "-" else int(float(x))


def filas_html(pagina):
    """Las celdas con texto de cada fila de las tablas de una página."""
    for fila in re.findall(r"<tr>(.*?)</tr>", pagina, re.S):
        celdas = [html.unescape(re.sub("<[^>]+>", "", c)).replace("\xa0", " ").strip()
                  for c in re.findall(r"<td.*?</td>", fila, re.S)]
        yield [c for c in celdas if c]


def hojas(url, carpeta):
    """Las hojas con cuadros de un libro, como listas de filas."""
    from python_calamine import CalamineWorkbook

    libro = CalamineWorkbook.from_path(str(descargar(url, f"{carpeta}/{url.split('/')[-1]}")))
    return [libro.get_sheet_by_name(h).to_python() for h in libro.sheet_names if simple(h) not in ("caratula", "indice")]


def libros(archivo):
    """(nombre, primera hoja) de cada libro de un zip, también los de los zips que traiga adentro."""
    from python_calamine import CalamineWorkbook

    with zipfile.ZipFile(archivo) as z:
        for ruta in z.namelist():
            nombre = ruta.split("/")[-1]
            if nombre.lower().endswith(".zip"):
                yield from libros(io.BytesIO(z.read(ruta)))
            elif nombre.lower().endswith((".xls", ".xlsx")) and not nombre.startswith("~$"):
                yield nombre, CalamineWorkbook.from_filelike(io.BytesIO(z.read(ruta))).get_sheet_by_index(0).to_python()


def edades(hoja):
    """Total, menores de 15 y de 60 o más, de un cuadro por grupos de cinco años."""
    grupos = {str(f[0]).replace("\xa0", " ").strip().capitalize(): f[1] for f in hoja}
    gente = {int(re.match(r"\d+", g)[0]): entero(n) for g, n in grupos.items() if re.fullmatch(r"\d+-\d+|\d+ y más", g)}
    total = entero(grupos["Total"])
    assert sum(gente.values()) == total, "las edades no suman el total"
    return total, sum(n for edad, n in gente.items() if edad < 15), sum(n for edad, n in gente.items() if edad > 59)


def censados(provincia):
    """{código: (nombre sin acentos, habitantes)} de los departamentos de una provincia en el Censo 2022."""
    n = PROVINCIAS_2022.index(provincia) + 1
    return {str(f[0]).strip().split(".")[0].zfill(5): (simple(f[1]), entero(f[3]))
            for f in hojas(f"{CUADROS}/c2022_{provincia}_est_c1_{n}.xlsx", "censo2022")[0]
            if re.fullmatch(r"\d{4,5}(\.0)?", str(f[0]).strip())}


def simple(nombre):
    """Nombre sin acentos ni signos, para comparar entre fuentes."""
    sin_acentos = unicodedata.normalize("NFD", str(nombre).lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", sin_acentos).strip()


@cache
def codigos():
    """Los 527 departamentos del Censo 2022, que son los que pueden llevar datos."""
    with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
        return {r["codigo"] for r in csv.DictReader(f)} - {MALVINAS}


@cache
def provincias():
    """{nombre sin acentos: código} del país y de sus 24 provincias, contando como una a la Ciudad de Buenos Aires."""
    with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
        return {"total": "00", "capital federal": "02"} | {simple(r["region_nombre"]): r["region"] for r in csv.DictReader(f)}


def lugar(codigo, anio):
    """El código del Censo 2022 de un departamento de otro año; None si no va en el mapa o abarcaba otro territorio.

    El INDEC le da un código nuevo al departamento que cambia de territorio, así que un mismo código es un mismo lugar.
    """
    if codigo[:2] == "02" and anio < 2022:
        # la Ciudad de Buenos Aires: comunas de la 1 a la 15 en 2010 y, antes, distritos escolares
        return f"02{7 * int(codigo[2:]):03}" if anio == 2010 else None
    codigo = CODIGO_NUEVO.get(codigo, codigo)
    return codigo if codigo in codigos() and not (anio < 2022 and codigo in SEPARADOS) else None


def estimaciones():
    """{(codigo, anio): personas} al 1 de julio de cada año, de 2022 a 2035, según el INDEC. Trae también la Antártida."""
    gente = defaultdict(int)
    with open(descargar(ESTIMACIONES, "estimaciones/base_estimaciones_pob_deptos_2022_2035.csv"), encoding="utf-8-sig") as f:
        for r in csv.DictReader(f, delimiter=";"):
            gente[r["Código departamento"].zfill(5), int(r["Fecha"])] += int(r["Población"])
    return gente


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


def guardar(fuente, valores, oficiales=()):
    """Escribe lo que aporta una fuente:

    valores    (indicador, codigo, anio, num, den)
    oficiales  (indicador, region, anio, valor, url), con region 00 para el país
    """
    filas = {}
    for ind, cod, anio, num, den in valores:
        assert (ind, cod, anio) not in filas, f"repetido: {ind} {cod} {anio}"
        assert num >= 0 and (den is None or den > 0), f"cifra imposible: {ind} {cod} {anio} {num} {den}"
        filas[ind, cod, anio] = num, den
    extras = {cod for _, cod, _ in filas} - codigos()
    assert not extras, f"códigos fuera del Censo 2022: {sorted(extras)[:10]}"
    escribir(PARTES / f"{fuente}.csv", ["indicador", "codigo", "anio", "num", "den"],
             ((*clave, texto(num), texto(den)) for clave, (num, den) in sorted(filas.items())))
    escribir(PARTES / f"{fuente}_oficiales.csv", ["indicador", "nivel", "region", "anio", "valor", "url"],
             ((ind, "pais" if region == "00" else "region", region, anio, texto(valor), url)
              for ind, region, anio, valor, url in sorted(oficiales)))
    print(f"{fuente}: {len(filas)} filas por departamento")
