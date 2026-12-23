"""Totales oficiales de ingresos municipales, leídos de la consulta interactiva del INEGI.

Los datos abiertos de EFIPEM no traen totales por estado ni por país. La consulta sí: aquí se pide
lo mismo que al marcar las casillas en la página, abriendo Impuestos hasta llegar al predial, y se
guarda como tabla: el país por año y, en el año más reciente, los estados y los municipios de cuatro
de ellos (para comparar contra otra lectura oficial).
"""
import html
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from urllib.parse import urlencode

import httpx
from comun import AGENTE, CRUDO, anotar_descarga, escribir

INICIO = ("https://www.inegi.org.mx/sistemas/olap/proyectos/bd/continuas/finanzaspublicas/"
          "fpmun.asp?s=est&c=11289&proy=efipem_fmun")
CONSULTA = "https://www.inegi.org.mx/sistemas/olap/consulta/general_ver4/MDXQueryDatos.asp?proy=efipem_fmun"
# archivo: (columnas de la tabla, estados que se abren hasta municipio; caben diez páginas de siete columnas)
TABLAS = {"ingresos_por_anio": ("Año", ()),
          "ingresos_por_lugar_2025": ("Estado y Municipio", ("Aguascalientes", "Baja California",
                                                             "Baja California Sur", "Colima"))}


def limpio(x):
    return html.unescape(re.sub(r"<[^>]+>|&nbsp;?", " ", x)).strip(" +-\r\n\t\xa0")


def ocultos(pagina, formulario):
    """Campos ocultos de un formulario de la página."""
    trozo = pagina[re.search(rf'name="?{formulario}', pagina).start():]
    campos = {}
    for etiqueta in re.findall(r"<input[^>]*hidden[^>]*>", trozo[:trozo.lower().find("</form")], re.I):
        nombre = re.search(r'name="([^"]*)"', etiqueta, re.I)
        valor = re.search(r'value="([^"]*)"', etiqueta, re.I)
        if nombre:
            campos[nombre[1]] = html.unescape(valor[1]) if valor else ""
    return campos


def pedir(campos):
    r = httpx.post(CONSULTA, content=urlencode(campos, encoding="latin-1"), timeout=90, follow_redirects=True,
                   headers={**AGENTE, "Content-Type": "application/x-www-form-urlencoded"})
    r.raise_for_status()
    return r.content.decode("latin-1")


def paginas(campos):
    """Todas las páginas de columnas de una consulta (la tabla muestra siete por página)."""
    n = 1
    while True:
        pagina = pedir(campos | {"NumPagCol": str(n)})
        yield pagina
        if n == int(re.search(r"&#160;de&#160;(\d+) \]&#160;\s*</td>\s*</tr>", pagina)[1]):
            return
        n += 1


def abrir(campos, rotulo, eje):
    """Lo que hace la página al pulsar "+ rotulo" en las filas (rows) o en las columnas (columns)."""
    marca = {"rows": "axisYCell", "columns": "axisXCell"}[eje]
    for pagina in paginas(campos):
        for miembro, texto in re.findall(rf"drill\('([^']*)','{marca}'\);return false;\">(.*?)</a>", pagina):
            if limpio(texto) == rotulo:
                campos = ocultos(pagina, "queryForm") | {"NumPagCol": "1"}
                return campos | {eje: f"ToggleDrillState({campos[eje]},{{{miembro}}})"}
    raise SystemExit(f"No aparece {rotulo}")


def celdas(pagina):
    """(concepto, columna, pesos): la columna es el año o la clave del INEGI; 00 es el país."""
    columnas = []
    for miembro in re.findall(r'NOWRAP CLASS="tdSubtitulo" ID=(\[[^>]*)>', pagina):
        partes = re.findall(r"&\[(\d+)\]", miembro)
        columnas.append("".join(p.zfill(3 if i else 2) for i, p in enumerate(partes)) or "00")
    for fila in pagina.split("<TR>"):
        rotulo = re.match(r'\s*<TD class="tdSubtitulo" valign="top"[^>]*>(.*?)</TD>', fila)
        montos = [limpio(v).replace(",", "") for v in re.findall(r'<TD CLASS="tdCenso"[^>]*>(.*?)</TD>', fila, re.S)]
        if rotulo and montos:
            yield from ((limpio(rotulo[1]), c, m) for c, m in zip(columnas, montos) if m)


for nombre, (columna, estados) in TABLAS.items():
    destino = CRUDO / "efipem/consulta" / f"{nombre}.csv"
    if destino.exists():
        continue
    inicio = httpx.get(INICIO, headers=AGENTE, timeout=60).content.decode("latin-1")
    primera = pedir(ocultos(inicio, "connectInfo") | {
        "NomDimFila": "Ingresos", "NomDimCol": columna, "DimVisible": f"Ingresos|{columna}|",
        "where": "[Measures].[Ingresos]", "C_Where_Measures": "[Measures].[Ingresos]"})
    campos = ocultos(primera, "queryForm")
    for concepto in ("Impuestos", "Impuestos sobre el Patrimonio"):
        campos = abrir(campos, concepto, "rows")
    for estado in estados:
        campos = abrir(campos, estado, "columns")
    filas = [celda for pagina in paginas(campos) for celda in celdas(pagina)]
    escribir(destino, ["concepto", "columna", "pesos"], dict.fromkeys(filas))
    anotar_descarga(INICIO, destino)
    print(f"{destino.name}: {len(filas)} celdas")
