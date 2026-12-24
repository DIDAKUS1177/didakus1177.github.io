"""Rutas y utilidades que comparten todos los guiones de Estados Unidos."""
import csv
import hashlib
import io
import os
import threading
import time
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

# La carpeta de los datos se puede cambiar con la variable MAPAS_US
RAIZ = Path(os.environ.get("MAPAS_US") or Path.home() / "datos" / "mapas" / "us")
CRUDO = RAIZ / "crudo"        # descargas tal como las publica cada institución
PARTES = RAIZ / "partes"      # salida de cada fuente, antes de unir
AQUI = Path(__file__).resolve().parent
AGENTE = {"User-Agent": "Mozilla/5.0"}
CENSUS = "https://www2.census.gov"
UNO_A_LA_VEZ = threading.Lock()  # descargar.py usa varios hilos y el registro es un solo archivo


# ---------- descargas ----------

def descargar(url, destino, pregunta=None, intentos=4, espera=900):
    """Baja un archivo una sola vez; si es .zip comprueba que no venga cortado. La pregunta es para los servicios que la piden."""
    import httpx

    destino = Path(destino)
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        parcial = destino.with_name(destino.name + ".parcial")
        for n in range(1, intentos + 1):
            try:
                with httpx.stream("POST" if pregunta else "GET", url, json=pregunta, headers=AGENTE, timeout=60, follow_redirects=True) as r:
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
    with UNO_A_LA_VEZ:
        if registro.exists():
            with open(registro, encoding="utf-8") as f:
                if any(r["archivo"] == archivo for r in csv.DictReader(f)):
                    return
        with open(destino, "rb") as f:
            huella = hashlib.file_digest(f, "sha256").hexdigest()
        bajado = time.strftime("%Y-%m-%d %H:%M", time.localtime(destino.stat().st_mtime))
        nuevo = not registro.exists()
        with open(registro, "a", newline="", encoding="utf-8") as f:
            w = csv.writer(f)
            if nuevo:
                w.writerow(["archivo", "url", "bajado", "bytes", "sha256"])
            w.writerow([archivo, url, bajado, destino.stat().st_size, huella])


# ---------- condados que cambiaron ----------

# Clave de antes → la de 2025: el condado cambió de nombre o de clave, o se sumó entero a otro
HOY = {
    "02270": "02158",  # Wade Hampton se llama Kusilvak desde 2015
    "12025": "12086",  # Dade se llama Miami-Dade desde 1997
    "29193": "29186",  # Ste. Genevieve, Misuri
    "46113": "46102",  # Shannon se llama Oglala Lakota desde 2015
    "46131": "46071",  # Washabaugh se unió a Jackson
    "51123": "51800",  # Nansemond se unió a Suffolk
    "51515": "51019",  # la ciudad de Bedford volvió al condado en 2013
    "51560": "51005",  # la ciudad de Clifton Forge, al de Alleghany en 2001
    "51780": "51083",  # la ciudad de South Boston, al de Halifax en 1995
}
# Se repartieron entre varios de los de hoy y la cuenta no sería exacta: cinco áreas de Alaska, Yellowstone
# (unas 50 personas) y los ocho condados de Connecticut, que en 2022 se cambiaron por nueve regiones de planificación
REPARTIDOS = {"02010", "02201", "02231", "02232", "02261", "02280", "30113",
              "09001", "09003", "09005", "09007", "09009", "09011", "09013", "09015"}
# Condado nuevo → aquel del que salió con más de la décima parte de la gente. Si una fuente todavía no los
# separa, la cifra del de origen es de otro territorio y tampoco se usa. Kalawao (Hawái), Broomfield
# (Colorado) y otros se llevaron menos: ahí la del condado de origen se queda como se publicó.
ORIGEN = {"02013": "02016", "02068": "02290", "02164": "02070", "04012": "04027", "35006": "35061",
          "51683": "51153", "51685": "51153", "51735": "51199"}

# Los que el BEA da siempre juntos: su código → los condados y ciudades que lo forman
JUNTOS = {
    "15901": ("15009", "15005"), "51901": ("51003", "51540"), "51903": ("51005", "51580"), "51907": ("51015", "51790", "51820"),
    "51911": ("51031", "51680"), "51913": ("51035", "51640"), "51918": ("51053", "51570", "51730"),
    "51919": ("51059", "51600", "51610"), "51921": ("51069", "51840"), "51923": ("51081", "51595"), "51929": ("51089", "51690"),
    "51931": ("51095", "51830"), "51933": ("51121", "51750"), "51939": ("51143", "51590"), "51941": ("51149", "51670"),
    "51942": ("51153", "51683", "51685"), "51944": ("51161", "51775"), "51945": ("51163", "51530", "51678"),
    "51947": ("51165", "51660"), "51949": ("51175", "51620"), "51951": ("51177", "51630"), "51953": ("51191", "51520"),
    "51955": ("51195", "51720"), "51958": ("51199", "51735"),
    "55901": ("55115", "55078"),  # Shawano y Menominee, solo hasta 1988
}


def codigos():
    with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
        return {r["codigo"] for r in csv.DictReader(f)}


def poblacion():
    """Habitantes que ya dejó poblacion.py: (código, año) → personas. Con el código de dos cifras, los del estado o el país."""
    gente = {}
    for archivo, columna, valor in (("poblacion.csv", "codigo", "num"), ("poblacion_oficiales.csv", "region", "valor")):
        with open(PARTES / archivo, encoding="utf-8") as f:
            gente |= {(r[columna], int(r["anio"])): int(r[valor]) for r in csv.DictReader(f) if r["indicador"] == "poblacion"}
    return gente


def pueblos():
    """Los 169 pueblos de Connecticut: clave → región de planificación de la que hacen parte."""
    with open(CRUDO / "acs/2024/acsdt5y2024-b01003.dat", encoding="utf-8") as f:
        partes = {l[14:19]: l[9:14] for l in f if l.startswith("0600000US09")}
    del partes["00000"]  # el agua
    assert len(partes) == 169
    return partes


# ---------- Censo de Gobiernos ----------

def leer_gobiernos(archivo, contiene):
    """El archivo de texto de un zip de crudo/gobiernos cuyo nombre contiene ese trozo."""
    with zipfile.ZipFile(CRUDO / "gobiernos" / archivo) as z:
        return z.read(next(n for n in z.namelist() if contiene in n)).decode("latin-1")


def condados_del_censo():
    """Hasta 2012 cada condado lleva un número propio de este censo: número → clave.

    La clave sale de la lista de gobiernos de 2012: la que más se repite, porque hay nueve condados con una mal anotada.
    """
    veces = defaultdict(Counter)
    for linea in leer_gobiernos("2012_Individual_Unit_file.zip", "GID").splitlines():
        veces[linea[:2] + linea[3:6]][linea[113:118]] += 1
    return {suyo: claves.most_common(1)[0][0] for suyo, claves in veces.items()}


def es_general(clave):
    """Si esa clave de ingreso hace parte del ingreso general: sin servicios públicos, licorerías ni pensiones."""
    return clave[0] in "BCTU" or clave[0] == "A" and clave[1:].isdigit() and int(clave[1:]) < 90


# ---------- lectura y escritura ----------

def compendio(grupo, claves):
    """Columnas de USA Counties, lo que la oficina reunió por condado en 2011: (clave, código, valor, marca).

    La marca no es cero cuando la cifra es de otro territorio: la de un condado con lo de su vecino sumado, por ejemplo.
    """
    from python_calamine import CalamineWorkbook

    with zipfile.ZipFile(CRUDO / f"compendio/{grupo}.zip") as z:
        for archivo in z.namelist():
            libro = CalamineWorkbook.from_filelike(io.BytesIO(z.read(archivo)))
            for hoja in libro.sheet_names:
                cabecera, *filas = libro.get_sheet_by_name(hoja).to_python() or [[]]
                for clave in set(claves) & {c[:-1] for c in cabecera if str(c).endswith("D")}:
                    valor, marca = cabecera.index(clave + "D"), cabecera.index(clave + "F")
                    yield from ((clave, r[1], r[valor], r[marca]) for r in filas)


def numero(x):
    """Texto a número; vacío o marca de dato no disponible es None (nunca 0)."""
    if isinstance(x, (int, float)):
        return x
    try:
        return float((x or "").strip().replace(",", ""))
    except ValueError:
        return None


def texto(x):
    """Entero sin decimales; lo demás con punto, hasta seis decimales y quince cifras (las siguientes son ruido)."""
    if x is None or x == "":
        return ""
    if float(x).is_integer():
        return str(int(x))
    decimales = max(1, min(6, 15 - len(str(int(abs(x))))))
    return f"{x:.{decimales}f}".rstrip("0").rstrip(".")


def escribir(ruta, cabecera, filas):
    """Escribe un CSV completo o nada: quien lo lea a medio escribir seguirá viendo el anterior."""
    ruta.parent.mkdir(parents=True, exist_ok=True)
    parcial = ruta.with_name(ruta.name + ".parcial")
    with open(parcial, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(cabecera)
        w.writerows(filas)
    parcial.replace(ruta)


def guardar(fuente, valores, oficiales=(), dudas=()):
    """Escribe lo que aporta una fuente, llevado a los condados de 2025:

    valores    (indicador, codigo, anio, num, den)
    oficiales  (indicador, region, anio, valor, url), con region 00 para el país
    dudas      (indicador, codigo, anio, motivo, quitar), cuando la propia fuente da razones para desconfiar
    """
    filas = {}
    for ind, cod, anio, num, den in valores:
        clave = ind, HOY.get(cod, cod), int(anio)
        if clave in filas:
            assert clave[1] in HOY.values(), f"repetido: {clave}"
            num, den = num + filas[clave][0], None if den is None else den + filas[clave][1]
        filas[clave] = num, den
    series = {(ind, anio) for ind, _, anio in filas}
    for ind, anio in series:
        for nuevo, origen in ORIGEN.items():
            if (ind, nuevo, anio) not in filas:
                filas.pop((ind, origen, anio), None)
    filas = {c: v for c, v in filas.items() if c[1] not in REPARTIDOS}
    extras = {cod for _, cod, _ in filas} - codigos()
    assert not extras, f"claves que no son de 2025: {sorted(extras)[:10]}"

    escribir(PARTES / f"{fuente}.csv", ["indicador", "codigo", "anio", "num", "den"],
             ((*clave, texto(num), texto(den)) for clave, (num, den) in sorted(filas.items())))
    escribir(PARTES / f"{fuente}_oficiales.csv", ["indicador", "nivel", "region", "anio", "valor", "url"],
             ((ind, "pais" if region == "00" else "region", region, anio, texto(valor), url)
              for ind, region, anio, valor, url in sorted(oficiales)))
    escribir(PARTES / f"{fuente}_dudas.csv", ["indicador", "codigo", "anio", "motivo", "quitar"],
             (d for d in dudas if (d[0], d[1], int(d[2])) in filas))
    print(f"{fuente}: {len(filas)} filas")
