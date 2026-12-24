"""Escribe los datos de la nota de tasas de interés: tasa de política e inflación, mes a mes.

Baja dos archivos del Banco de Pagos Internacionales (BPI) y deja solo seis países desde 2005.
Uso libre si se cita al BPI: https://data.bis.org/help/legal
Correr: python tasas.py            (solo usa la biblioteca de Python)
"""
import csv
import io
import urllib.request
import zipfile
from pathlib import Path

BASE = 'https://data.bis.org/static/bulk/'
PAISES = ['CO', 'MX', 'BR', 'CL', 'PE', 'AR']
DESDE = 2005
SALIDA = Path(__file__).parents[2] / 'Pagina web' / 'src' / 'notas' / 'articulos' / 'tasas.datos.ts'


def bajar(archivo, medida=None):
    """Una lista por país con el dato de cada mes desde enero de DESDE; se corta en el último que hay."""
    pedido = urllib.request.Request(BASE + archivo, headers={'User-Agent': 'Mozilla/5.0'})
    zip_ = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(pedido, timeout=120).read()))
    filas = csv.DictReader(io.TextIOWrapper(zip_.open(zip_.namelist()[0]), 'utf-8-sig'))
    series = {}
    for f in filas:
        if f['FREQ'] != 'M' or f['REF_AREA'] not in PAISES or (medida and f['UNIT_MEASURE'] != medida):
            continue
        meses = sorted(c for c in f if len(c) == 7 and c[4] == '-' and int(c[:4]) >= DESDE)
        valores = [f[m] for m in meses]
        while valores and valores[-1] in ('', 'NaN'):
            valores.pop()
        series[f['REF_AREA']] = [round(float(v), 3) for v in valores]
    return series


def escribir(nombre, que_es, series):
    cuerpo = ''.join(f"  {p}: [{','.join(f'{v:g}' for v in series[p])}],\n" for p in PAISES)
    return f'/** {que_es} */\nexport const {nombre}: Record<Pais, number[]> = {{\n{cuerpo}}};\n'


tasa = bajar('WS_CBPOL_csv_col.zip')                 # tasa de política, fin de mes
inflacion = bajar('WS_LONG_CPI_csv_col.zip', '771')  # 771 = variación anual, %
SALIDA.write_text(
    '// Datos del Banco de Pagos Internacionales (BPI). Este archivo lo escribe _tools/notas/tasas.py.\n'
    f"export type Pais = {' | '.join(repr(p) for p in PAISES)};\n"
    f'/** El primer dato de cada lista es de enero de este año; sigue uno por mes. */\nexport const DESDE = {DESDE};\n'
    + escribir('TASA', 'Tasa de política al cierre del mes, %. La de Argentina termina en junio de 2025.', tasa)
    + escribir('INFLACION', 'Inflación de los últimos doce meses, %.', inflacion),
    encoding='utf-8', newline='\n')
print({p: (len(tasa[p]), len(inflacion[p]), tasa[p][-1], inflacion[p][-1]) for p in PAISES})
