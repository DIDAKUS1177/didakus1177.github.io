"""Baja la base "Alteraciones de los municipios en los Censos de Población" del INE: la población de derecho de
cada censo con los límites de su época y, en palabras, qué municipio se integró, se fusionó o se segregó.

La consulta entrega cincuenta municipios por pedido; se junta un archivo por provincia, tal como sale."""
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import httpx
from comun import AGENTE, CRUDO, INE, anotar_descarga

BASE = f"{INE}/intercensal/"
CONSULTA = BASE + "intercensal.do"


def opciones(pagina, lista):
    trozo = pagina.split(f'name="{lista}"')[1].split("</SELECT>")[0]
    return [v for v in re.findall(r'<option value="(\d+)"', trozo, re.I) if v != "0"]


def tabla(web, pedido):
    """La consulta en CSV. La página que la acompaña trae gráficas de decenas de megas: basta con pedirla, sin leerla."""
    for espera in (0, 2, 5, 15, 40):
        time.sleep(espera)
        with web.stream("POST", CONSULTA, data=pedido) as r:
            r.raise_for_status()
            next(r.iter_bytes(1 << 14), b"")
        csv = web.get(BASE + "download.do", params={"typeDownload": "3"}).text
        if csv.count("Provincia:") == len(pedido["cmbMuni"]):
            return csv.split("desde 1842", 1)[1]
    raise SystemExit(f"La consulta no llegó completa: {pedido}")


if len(list((CRUDO / "ine/alteraciones").glob("*.csv"))) == 52:
    raise SystemExit   # ya están las 50 provincias, Ceuta y Melilla
with httpx.Client(headers=AGENTE, timeout=300, follow_redirects=True) as web:
    for comunidad in opciones(web.get(BASE).text, "cmbCCAA"):
        pedido = {"search": "2", "nocab": "", "cmbCCAA": comunidad}
        pagina = web.post(CONSULTA, data=pedido | {"btnBuscarProv": "Consultar provincias"}).text
        for provincia in opciones(pagina, "cmbProv"):
            destino = CRUDO / "ine" / "alteraciones" / f"{int(provincia):02d}.csv"
            if not destino.exists():
                pedido["cmbProv"] = provincia
                pagina = web.post(CONSULTA, data=pedido | {"btnBuscarMuni": "Consultar municipios"}).text
                municipios = opciones(pagina, "cmbMuni")
                partes = [tabla(web, pedido | {"cmbMuni": municipios[i:i + 50], "btnBuscarGeo": "Consultar selección"})
                          for i in range(0, len(municipios), 50)]
                destino.parent.mkdir(parents=True, exist_ok=True)
                destino.write_text("".join(partes), encoding="utf-8", newline="\n")
                print(destino.name, len(municipios), flush=True)
            anotar_descarga(BASE, destino)
