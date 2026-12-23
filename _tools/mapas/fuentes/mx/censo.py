"""Internet, agua entubada y escolaridad: Censo 2020 y Encuesta Intercensal 2025 (INEGI).

El censo publica conteos; la encuesta publica porcentajes con dos decimales, que aquí se
multiplican por las viviendas para poder agregar municipios. También se guardan los hogares
y sus integrantes en los dos momentos, que icmm.py usa para pasar el ingreso a por persona.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import duckdb
from comun import CRUDO, INEGI, PARTES, POSTERIORES, escribir, guardar, numero

CENSO = CRUDO / "censo2020/iter/iter_00_cpv2020/conjunto_de_datos/conjunto_de_datos_iter_00CSV20.csv"
ENCUESTA = CRUDO / "eic2025/105/conjunto_de_datos/conjunto_datos_eic2025_105.csv"
URL = {2020: f"{INEGI}/programas/ccpv/2020/datosabiertos/iter/iter_00_cpv2020_csv.zip",
       2025: f"{INEGI}/programas/eic/2025/datosabiertos/conjunto_de_datos_eic2025_105_csv.zip"}

con = duckdb.connect()
con.execute(f"""CREATE VIEW censo AS
    SELECT * FROM read_csv('{CENSO.as_posix()}', header = true, all_varchar = true) WHERE LOC = '0000'""")
con.execute(f"""CREATE VIEW encuesta AS
    SELECT * FROM read_csv('{ENCUESTA.as_posix()}', header = true, all_varchar = true, encoding = 'latin-1')
    WHERE CVE_LOC = '0000' AND CVE_MUN <> '997'""")
# Una fila por país (00), estado (01000) y municipio (01001), con las mismas columnas en los dos años.
censo = con.execute("""
    SELECT 2020, ENTIDAD || MUN, 100.0 * CAST(VPH_INTER AS DOUBLE) / CAST(VIVPARH_CV AS DOUBLE),
           100.0 * CAST(VPH_AGUADV AS DOUBLE) / CAST(VIVPARH_CV AS DOUBLE),
           VIVPARH_CV, GRAPROES, P_15YMAS, TOTHOG, POBHOG FROM censo""").fetchall()
encuesta = con.execute("""
    SELECT 2025, CVE_ENT || CVE_MUN, PCN_VPH_INTER, PCN_VPH_AGUADV,
           VIVPARHAB_C, GRAPROES, P_15YMAS, TOTHOG, POBHOG FROM encuesta WHERE ESTIMADOR = 'Valor'""").fetchall()

valores, oficiales, hogares = [], [], {}
for anio, clave, *datos in censo + encuesta:
    internet, agua, viviendas, grado, adultos, casas, gente = map(numero, datos)
    if clave.endswith("000"):
        oficiales += [("internet", clave[:2], anio, internet, URL[anio]),
                      ("agua", clave[:2], anio, agua, URL[anio]),
                      ("escolaridad", clave[:2], anio, grado, URL[anio])]
        continue
    if grado is not None:  # siete municipios de 2025 traen "MI", muestra insuficiente
        valores += [("internet", clave, anio, round(internet * viviendas / 100), viviendas),
                    ("agua", clave, anio, round(agua * viviendas / 100), viviendas),
                    ("escolaridad", clave, anio, round(grado * adultos, 2), adultos)]
    suma = hogares.setdefault((POSTERIORES.get(clave, clave), anio), [0, 0])
    suma[0] += casas
    suma[1] += gente

# Municipios donde el censo se quedó sin los datos de más de una décima parte de las viviendas...
dudas = [(ind, cod, 2020, f"El censo no obtuvo los datos de {sin_dato:.0f} % de las viviendas")
         for ind in ("internet", "agua", "escolaridad") for cod, sin_dato in con.execute("""
             SELECT ENTIDAD || MUN, 100 - 100 * (VPH_AGUADV::DOUBLE + VPH_AGUAFV::DOUBLE) / VIVPARH_CV::DOUBLE AS p
             FROM censo WHERE p > 10""").fetchall()]
# ... y porcentajes que la encuesta estima con poca precisión.
dudas += [(ind, cod, 2025, f"Estimación poco precisa: coeficiente de variación de {cv:.0f} %")
          for ind, columna in (("internet", "PCN_VPH_INTER"), ("agua", "PCN_VPH_AGUADV")) for cod, cv in con.execute(f"""
              SELECT CVE_ENT || CVE_MUN, TRY_CAST({columna} AS DOUBLE) AS cv FROM encuesta
              WHERE ESTIMADOR = 'Coeficiente de variación' AND cv >= 15""").fetchall()]
guardar("censo", valores, oficiales, dudas)
escribir(PARTES / "hogares.csv", ["codigo", "anio", "hogares", "personas"],
         ((c, a, int(h), int(p)) for (c, a), (h, p) in sorted(hogares.items())))
