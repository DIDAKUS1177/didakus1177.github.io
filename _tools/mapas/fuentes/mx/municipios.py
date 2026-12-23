"""municipios.csv: los 2 469 municipios del Censo 2020 con las coordenadas de su cabecera.

Nombres: Censo 2020 (ITER). Cabecera: servicio web del Marco Geoestadístico.
Latitud, longitud y altitud: Catálogo Único de Claves (AGEEML), todos del INEGI.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import CRUDO, RAIZ, escribir

ITER = CRUDO / "censo2020/iter/iter_00_cpv2020/conjunto_de_datos/conjunto_de_datos_iter_00CSV20.csv"
AGEEML = next((CRUDO / "ageeml/catun").glob("AGEEML_*.csv"))

cabeceras = {}
for archivo in sorted((CRUDO / "gaia").glob("mgem_*.json")):
    for m in json.loads(archivo.read_text(encoding="utf-8"))["datos"]:
        # Las 16 alcaldías no tienen cabecera ("----"): se usa su localidad principal, la 0001.
        cabeceras[m["cvegeo"]] = m["cve_cab"].replace("----", "0001")

con = duckdb.connect()
municipios = con.execute(f"""
    SELECT ENTIDAD || MUN, trim(NOM_MUN), ENTIDAD, trim(NOM_ENT)
    FROM read_csv('{ITER.as_posix()}', header = true, all_varchar = true)
    WHERE LOC = '0000' AND MUN <> '000' ORDER BY 1""").fetchall()
lugares = {r[0]: r[1:] for r in con.execute(f"""
    SELECT CVEGEO, round(CAST(LAT_DECIMAL AS DOUBLE), 5), round(CAST(LON_DECIMAL AS DOUBLE), 5), CAST(ALTITUD AS INT)
    FROM read_csv('{AGEEML.as_posix()}', header = true, all_varchar = true, encoding = 'latin-1')
    WHERE LAT_DECIMAL IS NOT NULL""").fetchall()}

assert len(municipios) == 2469
escribir(RAIZ / "municipios.csv", ["codigo", "nombre", "region", "region_nombre", "lat", "lon", "altitud"],
         ((codigo, *nombres, *lugares[codigo + cabeceras[codigo]]) for codigo, *nombres in municipios))
print(len(municipios), "municipios")
