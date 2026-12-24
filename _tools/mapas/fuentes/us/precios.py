"""precios.csv: promedio anual del índice de precios al consumidor (CPI-U), para llevar los dólares a precios constantes.

Índice general, promedio de ciudades, sin ajuste estacional, 1982-1984 = 100. Dólares de 2010 en dólares de 2025 =
monto x índice de 2025 / índice de 2010. En octubre de 2025 no hubo encuesta por el cierre del gobierno, y la oficina
promedia ese año con los otros once meses. Antes de escribir se compara con la tabla de promedios anuales que publica
el Banco de la Reserva Federal de Minneapolis; si algo no cuadra, se detiene.
"""
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, PARTES, RAIZ, descargar, escribir, numero, texto

SERIE = "CUUR0000SA0"
API = "https://api.bls.gov/publicAPI/v1/timeseries/data/"  # sin llave da diez años por consulta
PAGINA = f"https://data.bls.gov/timeseries/{SERIE}"
OTRA = "https://www.minneapolisfed.org/about-us/monetary-policy/inflation-calculator/consumer-price-index-1913-"

meses = {}
for desde in range(1970, 2026, 10):
    hasta = min(desde + 9, 2025)
    ruta = descargar(API, CRUDO / f"precios/cpi-u-{desde}-{hasta}.json",
                     {"seriesid": [SERIE], "startyear": str(desde), "endyear": str(hasta)})
    for r in json.loads(ruta.read_text(encoding="utf-8"))["Results"]["series"][0]["data"]:
        if r["period"] <= "M12" and numero(r["value"]):
            meses.setdefault(int(r["year"]), []).append(numero(r["value"]))
assert sorted(meses) == list(range(1970, 2026)) and all(len(m) == 12 - (a == 2025) for a, m in meses.items())
indice = {anio: sum(m) / len(m) for anio, m in meses.items()}

renglones = re.findall(r"<tr.*?</tr>", descargar(OTRA, CRUDO / "precios/minneapolis-fed.html").read_text(encoding="utf-8"), re.S)
celdas = [html.unescape(re.sub(r"<[^>]+>", " ", c)).split() for c in renglones]
publicado = {int(c[0]): float(c[1]) for c in celdas if len(c) > 1 and c[0].isdigit() and int(c[0]) in indice}
assert publicado.keys() == indice.keys(), "a la otra tabla le faltan años"
assert all(abs(publicado[a] - indice[a]) < 0.051 for a in indice), "los promedios no coinciden"  # allá van con un decimal

escribir(RAIZ / "precios.csv", ["anio", "indice", "url"], ((a, texto(i), PAGINA) for a, i in sorted(indice.items())))
escribir(PARTES / "precios_pruebas.csv", ["anio", "calculado", "publicado", "url"],
         ((a, texto(i), publicado[a], OTRA) for a, i in sorted(indice.items())))
print(f"precios: {len(indice)} años")
