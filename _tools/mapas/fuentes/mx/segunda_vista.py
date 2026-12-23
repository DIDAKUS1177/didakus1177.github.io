"""Segunda lectura: las mismas cifras en otra publicación oficial, municipio por municipio.

Nada de esto entra en valores.csv. Aquí solo se anota qué dice la otra publicación
(partes/segunda_vista.csv); verificar.py calcula las diferencias y las resume en verificacion.md.
La columna "que" dice qué se compara: num, den o el valor ya calculado.
"""
import csv
import html
import io
import json
import re
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import AQUI, CRUDO, INEGI, PARTES, POSTERIORES, RAIZ, descargar, escribir, numero, origenes, simple, texto
from python_calamine import CalamineWorkbook

CARPETA = CRUDO / "segunda_vista"
filas = []


def anotar(vista, url, datos):
    """Suma los municipios posteriores a 2020 con el de origen, igual que en valores.csv."""
    suma = {}
    for ind, cod, anio, que, visto in datos:
        if que == "valor" and int(anio) > 2020 and (cod in POSTERIORES or cod in POSTERIORES.values()):
            continue  # un promedio o porcentaje no se puede sumar
        clave = ind, POSTERIORES.get(cod, cod), anio, que
        suma[clave] = suma.get(clave, 0) + visto
    filas.extend((vista, *clave, texto(visto), url) for clave, visto in suma.items())
    print(f"{vista}: {len(suma)} cifras")


def banco_de_indicadores():
    """La base que alimenta la página México en cifras: Censo 2020 y Encuesta Intercensal 2025."""
    claves = {"6207019042": "internet", "1005000038": "escolaridad", "3114005001": "agua"}
    for programa, archivo in (("ccpv/2020", "cpv"), ("eic/2025", "ei")):
        for e in range(1, 33):
            nombre = f"{archivo}_{e:02d}_csv.zip"
            ruta = descargar(f"{INEGI}/masiva/indicadores/programas/{programa}/{nombre}", CARPETA / "banco" / nombre)
            with zipfile.ZipFile(ruta) as z, z.open(f"conjunto_de_datos/{archivo}_valor_{e:02d}.csv") as f:
                for r in csv.reader(io.TextIOWrapper(f, encoding="utf-8-sig", newline="")):
                    if len(r) == 9 and r[4] in claves and r[2] != "0" and numero(r[7]) is not None:
                        yield claves[r[4]], f"{e:02d}{int(r[2]):03d}", r[6], "valor", numero(r[7])


def tabulados_censo():
    """Tabulado 10 de Vivienda, Censo 2020: agua entubada en Aguascalientes y Jalisco."""
    for e, siglas in (("01", "ags"), ("14", "jal")):
        nombre = f"cpv2020_b_{siglas}_16_vivienda.xlsx"
        ruta = descargar(f"{INEGI}/programas/ccpv/2020/tabulados/{nombre}", CARPETA / nombre)
        for r in CalamineWorkbook.from_path(str(ruta)).get_sheet_by_name("10").to_python():
            que = {"Total": "den", "Disponen de agua entubada": "num"}.get(r[2])
            if que and r[3] == "Total" and str(r[1])[:3].isdigit():
                yield "agua", e + r[1][:3], 2020, que, r[4]


def tabulados_icmm():
    for anio in (2020, 2022, 2024):
        nombre = f"icmm_{anio}_tabulados.xlsx"
        ruta = descargar(f"{INEGI}/investigacion/icmm/tabulados/{nombre}", CARPETA / nombre)
        for r in CalamineWorkbook.from_path(str(ruta)).get_sheet_by_index(0).to_python():
            if len(r) > 3 and r[2] == "Valor" and r[1] != "Total":
                yield "ingreso_hogar", r[0][:2] + r[1][:3], anio, "valor", r[3]


def tabulado_censos_economicos():
    """Cuadro GENNCE24_13: municipio y rama. Pesa 395 MB sin comprimir, así que se lee por trozos."""
    with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
        lista = [(r["codigo"], r["nombre"]) for r in csv.DictReader(f)]
    lista += [(r["codigo"], r["nombre"]) for r in origenes() if r["codigo"] in POSTERIORES]
    nombres = {}
    for cod, nombre in lista:
        nombres.setdefault((cod[:2], simple(nombre)), []).append(cod)
    ruta = descargar(f"{INEGI}/programas/ce/2024/tabulados/gennce24_13.xlsx", CARPETA / "gennce24_13.xlsx")
    with zipfile.ZipFile(ruta) as z:
        textos = [html.unescape("".join(re.findall(r"<t[^>]*>([^<]*)</t>", t)))
                  for t in re.findall(r"<si>(.*?)</si>", z.read("xl/sharedStrings.xml").decode("utf-8"), re.S)]
        with z.open("xl/worksheets/sheet1.xml") as f:
            resto = b""
            while trozo := f.read(1 << 22):
                *renglones, resto = (resto + trozo).split(b"</row>")
                for renglon in renglones:
                    # A estado, B municipio, C sector (vacío en el total del municipio), X valor agregado
                    celda = {}
                    for col, tipo, v in re.findall(rb'<c r="([ABCX])\d+"([^>]*)><v>([^<]*)</v>', renglon):
                        celda[col] = textos[int(v)] if b't="s"' in tipo else v.decode()
                    codigos = nombres.get((celda.get(b"A", "")[:2], simple(celda.get(b"B", ""))), [])
                    # Oaxaca tiene dos pares de municipios con el mismo nombre: esos no se comparan
                    if len(codigos) == 1 and not celda.get(b"C", "").strip() and numero(celda.get(b"X")) is not None:
                        yield "valor_agregado", codigos[0], 2023, "num", numero(celda[b"X"]) * 1e6


def consulta_efipem():
    """Consulta interactiva de finanzas municipales, 2025, municipios de cuatro estados."""
    propios = {"Impuestos", "Contribuciones de Mejoras", "Derechos", "Productos", "Aprovechamientos"}
    lugares = {}
    with open(CRUDO / "efipem/consulta/ingresos_por_lugar_2025.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if len(r["columna"]) == 5:
                lugares.setdefault(r["columna"], {})[r["concepto"]] = float(r["pesos"])
    for cod, c in lugares.items():
        dinero = c["Ingresos"] - c.get("Financiamiento", 0) - c.get("Disponibilidad inicial", 0)
        if "Impuesto predial" in c:
            yield "predial", cod, 2025, "num", c["Impuesto predial"]
        yield "dinero", cod, 2025, "num", dinero
        yield "propios", cod, 2025, "num", sum(v for k, v in c.items() if k in propios)
        yield "propios", cod, 2025, "den", dinero


def grafica_banxico():
    """Los datos que dibuja la gráfica de cada serie en la página del Banco de México."""
    series = {"07078": "SE41356,CE166,178", "11014": "SE41654,CE166,481", "12066": "SE41763,CE166,591",
              "14056": "SE41938,CE166,768", "16053": "SE42039,CE166,870", "20318": "SE42521,CE166,1356",
              "21114": "SE42890,CE166,1726", "32022": "SE43637,CE166,2484"}
    for cod, serie in series.items():
        ruta = descargar("https://www.banxico.org.mx/SieInternet/consultaSerieGrafica.do"
                         f"?s={serie}&versionSerie=LA-MAS-RECIENTE&l=es", CARPETA / "banxico" / f"{serie.split(',')[0]}.json")
        anios = {}
        for fecha, millones in json.loads(ruta.read_text(encoding="utf-8"))["valores"]:
            anios.setdefault(fecha[:4], []).append(millones)
        yield from (("remesas", cod, a, "num", sum(t) * 1e6) for a, t in anios.items() if len(t) == 4)


anotar("Banco de Indicadores del INEGI", "https://www.inegi.org.mx/app/areasgeograficas/", banco_de_indicadores())
anotar("Tabulados del Censo 2020", "https://www.inegi.org.mx/programas/ccpv/2020/#tabulados", tabulados_censo())
anotar("Tabulados de ingreso municipal", "https://www.inegi.org.mx/investigacion/icmm/2024/", tabulados_icmm())
anotar("Cuadro GENNCE24_13 de los Censos Económicos 2024", "https://www.inegi.org.mx/programas/ce/2024/#tabulados",
       tabulado_censos_economicos())
anotar("Consulta interactiva de finanzas municipales", "https://www.inegi.org.mx/programas/finanzas/", consulta_efipem())
anotar("Gráfica de cada serie en Banxico", "https://www.banxico.org.mx/SieInternet/", grafica_banxico())

with open(AQUI / "vistas_a_mano.csv", encoding="utf-8") as f:  # leídas a mano en documentos PDF
    leidas = list(csv.DictReader(f))
escribir(PARTES / "segunda_vista.csv", ["vista", "indicador", "codigo", "anio", "que", "visto", "url"],
         filas + [tuple(r.values()) for r in leidas])
