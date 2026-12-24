# Baja los datos de la nota de productividad y escribe src/notas/articulos/productividad.datos.ts.
# Uso: python productividad.py            (unos 9 MB de descarga)
#      python productividad.py carpeta    (usa pwt110.xlsx, oit_hora.csv y oit_horas.csv si ya están ahí)
# Fuentes, todas con licencia CC BY 4.0:
#   Penn World Table 11.0, Universidad de Groninga, https://doi.org/10.34894/FABVLR
#   OIT, ILOSTAT, producto por hora trabajada (GDP_2HRW_NOC_NB_A) y horas por semana (HOW_2EMP_SEX_NB_A), edición de noviembre de 2025
import json
import pathlib
import sys
import tempfile
import urllib.request

import pandas as pd

SALIDA = pathlib.Path(__file__).resolve().parents[2] / "Pagina web/src/notas/articulos/productividad.datos.ts"
CARPETA = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
PAISES = {"MEX": "Mexico", "COL": "Colombia", "BRA": "Brazil", "CHL": "Chile", "PER": "Peru", "ARG": "Argentina", "KOR": "Republic of Korea"}


def bajar(nombre, url):
    archivo = CARPETA / nombre
    if not archivo.exists():
        pedido = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        archivo.write_bytes(urllib.request.urlopen(pedido, timeout=300).read())
    return archivo


pwt = pd.read_excel(bajar("pwt110.xlsx", "https://dataverse.nl/api/access/datafile/554105"), sheet_name="Data")
OIT = "https://rplumber.ilo.org/data/indicator/?id={}&type=label&format=.csv"
hora = pd.read_csv(bajar("oit_hora.csv", OIT.format("GDP_2HRW_NOC_NB_A")))
semana = pd.read_csv(bajar("oit_horas.csv", OIT.format("HOW_2EMP_SEX_NB_A")))


def frente_a_eeuu(tabla, eeuu):
    """Cada país como porcentaje de Estados Unidos, año por año. Los años sin dato quedan en null."""
    parte = tabla.div(tabla[eeuu], axis=0) * 100
    return lambda pais: [None if pd.isna(v) else round(v, 2) for v in parte[pais]]


def por_trabajador(pib):
    return pwt.assign(y=pwt[pib] / pwt.emp).pivot(index="year", columns="countrycode", values="y")


fijos, epoca = por_trabajador("rgdpna"), por_trabajador("rgdpo")
# la propia tabla marca como atípicos los años cuyos precios no cuadran con las encuestas (Argentina, de 1950 a 1971)
epoca = epoca.where(pwt.pivot(index="year", columns="countrycode", values="i_outlier") != "Outlier")
horas = hora[hora.time.between(2005, 2024)].pivot(index="time", columns="ref_area.label", values="obs_value")
# la OIT pide no comparar países con los años en que ella imputó las horas: solo quedan los que tienen dato nacional
medidas = semana[semana["sex.label"] == "Total"].pivot(index="time", columns="ref_area.label", values="obs_status.label") == "Real value"
horas = horas.where(medidas.reindex_like(horas))
de_fijos, de_epoca, de_hora = frente_a_eeuu(fijos, "USA"), frente_a_eeuu(epoca, "USA"), frente_a_eeuu(horas, "United States of America")

# lo que tiene cada trabajador en el último año, frente a uno de Estados Unidos: producto, capital y educación
ultimo = pwt[pwt.year == pwt.year.max()].set_index("countrycode")
partes = pd.DataFrame({"y": ultimo.cgdpo / ultimo.emp, "k": ultimo.ck / ultimo.emp, "h": ultimo.hc})
partes = partes / partes.loc["USA"]

ts = lambda x: json.dumps(x, separators=(",", ":"))
SALIDA.write_text(f"""// Lo escribe _tools/notas/productividad.py; no se edita a mano.
// Penn World Table 11.0 (Universidad de Groninga) y OIT, ILOSTAT (edición de noviembre de 2025). Licencia CC BY 4.0.
type Serie = (number | null)[];
/** Producto de cada país como % del de Estados Unidos: por trabajador desde {fijos.index[0]}, con precios de 2021 o con los de cada época (sin los años atípicos), y por hora desde 2005 (solo los años con datos nacionales de horas). */
export const SERIES: Record<string, {{ fijos: Serie; epoca: Serie; hora: Serie }}> = {{
{chr(10).join(f"  {p}: {{ fijos: {ts(de_fijos(p))}, epoca: {ts(de_epoca(p))}, hora: {ts(de_hora(n))} }}," for p, n in PAISES.items())}
}};
/** Producto por trabajador en Estados Unidos, en miles de dólares de 2021, con precios de 2021 y con los de cada época; y por hora, en dólares. */
export const EEUU = {{
  fijos: {ts([round(v / 1000, 2) for v in fijos["USA"]])},
  epoca: {ts([round(v / 1000, 2) for v in epoca["USA"]])},
  hora: {ts([round(v, 2) for v in horas["United States of America"]])},
}};
/** {pwt.year.max()}: producto, capital y educación por trabajador, con Estados Unidos = 1. */
export const PARTES: Record<string, {{ y: number; k: number; h: number }}> = {{
{chr(10).join(f"  {p}: {{ y: {partes.y[p]:.4f}, k: {partes.k[p]:.4f}, h: {partes.h[p]:.4f} }}," for p in list(PAISES)[:6])}
}};
""", encoding="utf-8")
print(partes.loc[list(PAISES)].round(3))
print("escrito", SALIDA)
