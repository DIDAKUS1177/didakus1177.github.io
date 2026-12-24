# Baja los datos de la nota del salario mínimo y escribe src/notas/articulos/salario.datos.ts.
# Uso: python salario.py            (unos 65 MB de descarga)
#      python salario.py carpeta    (usa los archivos que ya estén ahí)
# Fuentes:
#   OCDE, mínimo como % del salario mediano de tiempo completo y mínimo real en dólares PPA de 2025
#   Argentina, salario mínimo mensual e IPC del INDEC: datos.gob.ar, licencia CC BY 4.0
#   INEGI, microdatos de la ENOE, terceros trimestres de 2018 y 2026: uso libre con crédito
import csv
import json
import pathlib
import sys
import tempfile
import urllib.request
import zipfile

import numpy as np
import pandas as pd

SALIDA = pathlib.Path(__file__).resolve().parents[2] / "Pagina web/src/notas/articulos/salario.datos.ts"
CARPETA = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
OCDE = "https://sdmx.oecd.org/public/rest/data/OECD.ELS.SAE,DSD_EARNINGS@{},1.0/all?format=csvfilewithlabels"
ENOE = "https://www.inegi.org.mx/contenidos/programas/enoe/15ymas/microdatos/{}"


def bajar(nombre, url):
    archivo = CARPETA / nombre
    if not archivo.exists():
        pedido = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        archivo.write_bytes(urllib.request.urlopen(pedido, timeout=300).read())
    return archivo


def ocde(nombre, tabla, sirve):
    """{país: {año: valor}} de una tabla de la OCDE."""
    paises = {}
    with open(bajar(nombre, OCDE.format(tabla)), encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if sirve(r) and r["OBS_VALUE"]:
                paises.setdefault(r["REF_AREA"], {})[int(r["TIME_PERIOD"])] = float(r["OBS_VALUE"])
    return paises


# --- Mínimo frente al salario mediano, 2005 a 2025
mediana = ocde("mediana.csv", "MIN2AVE", lambda r: r["AGGREGATION_OPERATION"] == "MEDIAN" and int(r["TIME_PERIOD"]) >= 2005)

# --- Mínimo real. De Brasil y Perú se usa desde 1995: antes, la hiperinflación borra la comparación entre años
todo = ocde("real.csv", "RMW", lambda r: r["UNIT_MEASURE"] == "USD_PPP" and r["PAY_PERIOD"] == "A")
real = {p: {a: v for a, v in todo[p].items() if a >= desde} for p, desde in {"MEX": 1984, "COL": 1984, "CHL": 1990, "BRA": 1995, "PER": 1995}.items()}
api = "https://apis.datos.gob.ar/series/api/series/?ids=57.1_SMVMM_0_M_34,148.3_INIVELNAL_DICI_M_26&start_date=2017-01&end_date=2025-12&limit=1000&format=json"
meses = pd.DataFrame(json.loads(bajar("argentina.json", api).read_text(encoding="utf-8"))["data"], columns=["mes", "minimo", "ipc"])
argentina = (meses.minimo / meses.ipc).groupby(meses.mes.str[:4].astype(int)).mean()
real["ARG"] = (argentina / argentina[2018] * 1000).to_dict()

# --- Personas y sueldos en México, sin los municipios de la frontera norte, que tienen otro mínimo (DOF, 21-dic-2026)
FRONTERA = {2: [1, 2, 3, 4, 5, 6, 7], 26: [55, 48, 70, 17, 4, 60, 43, 59, 19, 39, 2], 8: [35, 5, 37, 53, 28, 15, 52, 42],
            5: [23, 2, 38, 14, 25, 22, 12, 13], 19: [5], 28: [27, 14, 24, 25, 7, 15, 32, 33, 40, 22]}
COLUMNAS = {"r_def", "c_res", "eda", "clase2", "ent", "cve_ent", "mun", "cve_mun", "fac", "fac_tri", "pos_ocu", "emp_ppal", "hrsocup", "ingocup"}
INFLACION = 166.07083333 / 114.58543333     # INPC, tercer trimestre de 2026 entre el de 2018 (OCDE, con datos del INEGI)
PUNTO = 50_000                              # personas por punto


def personas(archivo, precio):
    """Ingreso mensual, en pesos de 2026, del punto número i de cada grupo."""
    with zipfile.ZipFile(archivo) as z:
        nombre = next(n for n in z.namelist() if "SDEMT" in n.upper())
        d = pd.read_csv(z.open(nombre), encoding="latin-1", low_memory=False, usecols=lambda c: c.lower() in COLUMNAS)
    d.columns = d.columns.str.lower()
    d = d.rename(columns={"cve_ent": "ent", "cve_mun": "mun", "fac_tri": "fac"}).apply(pd.to_numeric, errors="coerce")
    ocupada = (d.r_def == 0) & d.c_res.isin([1, 3]) & d.eda.between(15, 98) & (d.clase2 == 1)
    frontera = (d.ent * 1000 + d.mun).isin([e * 1000 + m for e, lista in FRONTERA.items() for m in lista])
    d = d[ocupada & ~frontera & (d.hrsocup >= 35) & (d.pos_ocu != 4)]       # 4: trabaja sin pago
    print(archivo.name, "sin dato de ingreso: %.0f %%" % (100 * d.fac[~(d.ingocup > 0)].sum() / d.fac.sum()))
    d = d[d.ingocup > 0]
    empleado, formal = d.pos_ocu == 1, d.emp_ppal == 2
    grupos = {}
    for nombre, g in {"formal": d[empleado & formal], "informal": d[empleado & ~formal], "propio": d[~empleado]}.items():
        g = g.sort_values("ingocup")
        suma = g.fac.cumsum().to_numpy()
        lugar = np.searchsorted(suma, (np.arange(round(suma[-1] / PUNTO)) + 0.5) * suma[-1] / round(suma[-1] / PUNTO))
        grupos[nombre] = (g.ingocup.to_numpy()[lugar] * precio).round().astype(int).tolist()
    return grupos


gente = {2018: personas(bajar("enoe2018.zip", ENOE.format("2018trim3_csv.zip")), INFLACION), 2026: personas(bajar("enoe2026.zip", ENOE.format("enoe_2026_trim3_csv.zip")), 1)}

ts = lambda x: json.dumps(x, separators=(",", ":"))
fila = lambda serie, desde, hasta, d: ts([None if a not in serie else round(serie[a], d) for a in range(desde, hasta + 1)])
SALIDA.write_text(f"""// Lo escribe _tools/notas/salario.py; no se edita a mano.
/** OCDE: salario mínimo como % del salario mediano de tiempo completo, de 2005 a 2025. */
export const MEDIANA: Record<string, (number | null)[]> = {{
{chr(10).join(f"  {p}: {fila(mediana[p], 2005, 2025, 1)}," for p in sorted(mediana))}
}};
/** Salario mínimo sin inflación, promedio de cada año. OCDE: dólares al año con el poder de compra de 2025.
 *  Argentina: índice con 2018 = 1000, con el mínimo mensual y el IPC del INDEC (datos.gob.ar). */
export const REAL: Record<string, {{ desde: number; v: number[] }}> = {{
{chr(10).join(f"  {p}: {{ desde: {min(s)}, v: {fila(s, min(s), 2025, None)} }}," for p, s in real.items())}
}};
/** INEGI, ENOE, tercer trimestre: ingreso mensual en pesos de 2026 de quienes trabajan 35 horas o más, uno de cada {PUNTO} y de menor a mayor. */
export const GENTE: Record<2018 | 2026, Record<'formal' | 'informal' | 'propio', number[]>> = {{
{chr(10).join(f"  {a}: {{{chr(10)}{chr(10).join(f'    {n}: {ts(v)},' for n, v in g.items())}{chr(10)}  }}," for a, g in gente.items())}
}};
""", encoding="utf-8")
print("mediana 2025:", {p: s.get(2025) for p, s in mediana.items() if p in ("COL", "MEX", "CRI")}, "· países:", len(mediana))
print("puntos:", {a: {n: len(v) for n, v in g.items()} for a, g in gente.items()})
print("escrito", SALIDA)
