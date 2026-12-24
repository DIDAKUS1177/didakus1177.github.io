"""Segunda lectura: las mismas cifras en otra publicación oficial.

Nada de esto entra en valores.csv. Aquí solo se anota qué dice la otra publicación (partes/segunda_vista.csv);
verificar.py calcula las diferencias y las resume en verificacion.md. La columna "que" dice qué se compara: num, den o
el valor ya calculado. Un código de dos cifras es un estado, o el país si es 00, y se compara con oficiales.csv.
"""
import csv
import io
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import (AQUI, CENSUS, CRUDO, HOY, PARTES, RAIZ, compendio, condados_del_censo, descargar, es_general, escribir,
                   leer_gobiernos, numero, poblacion, texto)
from python_calamine import CalamineWorkbook

CARPETA = CRUDO / "segunda_vista"
POBLACION = f"{CENSUS}/programs-surveys/popest"
SAIPE = f"{CENSUS}/programs-surveys/saipe/tables"
FINANZAS = f"{CENSUS}/programs-surveys/gov-finances/tables"
COMPENDIO = f"{CENSUS}/library/publications/2011/compendia/usa-counties/zip"
BEA = "https://apps.bea.gov/regional/zip"
HAWAI = "https://files.hawaii.gov/dbedt/census"

with open(RAIZ / "municipios.csv", encoding="utf-8") as f:
    ESTADOS = {r["region_en"] or r["region_nombre"]: r["region"] for r in csv.DictReader(f)} | {"United States": "00"}
filas = []


def anotar(vista, url, datos):
    """Lleva los condados que cambiaron a los de hoy, igual que en valores.csv."""
    suma = Counter()
    for ind, cod, anio, que, visto in datos:
        suma[ind, HOY.get(cod, cod), int(anio), que] += visto
    filas.extend((vista, *clave, texto(visto), url) for clave, visto in suma.items())
    print(f"{vista}: {len(suma)} cifras")


def hojas(ruta):
    libro = CalamineWorkbook.from_path(str(ruta))
    return {nombre: libro.get_sheet_by_name(nombre).to_python() for nombre in libro.sheet_names}


def leer(archivo):
    with open(CRUDO / "poblacion" / archivo, encoding="latin-1") as f:
        yield from csv.DictReader(f)


def totales_por_condado():
    """Lo que la oficina publica sin edades. Hasta 1979 lo redondeaba a centenas en los condados y a miles en los estados."""
    for archivo, desde in (("e7079co.txt", 1970), ("e8089co.txt", 1980)):
        vueltas = Counter()
        renglones = (CRUDO / "poblacion" / archivo).read_text(encoding="latin-1")
        for m in re.finditer(r"^(\d{5}) (\D+?)((?: +\d+){5}) *$", renglones, re.M):
            codigo = m[1][:2] if m[1].endswith("000") else m[1]
            primero = desde + 5 * vueltas[codigo]
            vueltas[codigo] += 1
            for anio, personas in enumerate(m[3].split(), primero):
                if anio != desde:  # la primera columna es el censo de abril
                    yield "poblacion", codigo, anio, "valor", int(personas)
    claves = {f"{r['CTYNAME']}, {r['STNAME']}": f"{int(r['STATE']):02d}{int(r['COUNTY']):03d}"
              for r in leer("cc-est2020int-agesex-all.csv")}
    ruta = descargar(f"{POBLACION}/tables/2010-2020/intercensal/county/co-est2020int-pop.xlsx", CARPETA / "co-est2020int-pop.xlsx")
    for r in hojas(ruta)["CO-EST2020INT-POP"]:
        if codigo := claves.get(r[0].strip(".")) or ESTADOS.get(r[0]):
            yield from (("poblacion", codigo, anio, "valor", personas) for anio, personas in enumerate(r[2:12], 2010))
    for archivo, anios in (("co-est00int-tot.csv", range(2000, 2010)), ("co-est2025-alldata.csv", range(2020, 2026))):
        for r in leer(archivo):
            codigo = f"{int(r['STATE']):02d}" + (f"{int(r['COUNTY']):03d}" if int(r["SUMLEV"]) == 50 else "")
            yield from (("poblacion", codigo, anio, "valor", int(r[f"POPESTIMATE{anio}"])) for anio in anios)


def estados_por_edad():
    """Los archivos por estado y edad. No hay de los noventa que cuadren con los de condado."""
    suma = Counter()

    def contar(estado, anio, edad, personas, grupo=None):
        for lugar in (estado, "00"):
            for g in [grupo] if grupo else ["poblacion"] + ["menores15"] * (edad < 15) + ["mayores60"] * (edad > 59):
                suma[g, lugar, anio] += personas

    with open(CRUDO / "poblacion/pe-19.csv", encoding="latin-1") as f:
        for r in csv.reader(f):
            if r[0].isdigit():
                for i, personas in enumerate(r[4:22]):
                    contar(r[1], int(r[0]), 5 * i, numero(personas))
    estado = None
    for linea in (CRUDO / "poblacion/s5yr8090.txt").read_text(encoding="latin-1").splitlines():
        rotulo, cifras = linea[:15].strip(), linea[15:].split()
        if linea.strip() in ESTADOS or rotulo == "Male":  # primero va el total y luego cada sexo
            estado = ESTADOS.get(linea.strip())
        elif estado and rotulo[:1].isdigit() or estado and rotulo.startswith("Under"):
            for anio, personas in enumerate(cifras[1:11], 1980):
                contar(estado, anio, int(rotulo.split()[0]) if rotulo[:1].isdigit() else 0, int(personas))
    for archivo, desde, hasta in (("st-est00int-alldata.csv", 2000, 2009), ("sc-est2020int-alldata6.csv", 2010, 2019),
                                  ("sc-est2025-alldata6.csv", 2020, 2025)):
        for r in leer(archivo):
            grupos = "AGEGRP" in r  # el de 2000 a 2009 va por grupos de cinco años y lleva filas con el total
            if r["SEX"] != "0" or r["STATE"] == "0" or grupos and (r["RACE"] != "0" or r["AGEGRP"] == "0"):
                continue
            edad = 5 * int(r["AGEGRP"]) - 5 if grupos else int(r["AGE"])
            for anio in range(desde, hasta + 1):
                if r["ORIGIN"] != "1":
                    contar(f"{int(r['STATE']):02d}", anio, edad, int(r[f"POPESTIMATE{anio}"]), "hispanos" if r["ORIGIN"] == "2" else None)
    for (ind, lugar, anio), personas in suma.items():
        yield ind, lugar, anio, "valor", personas if ind == "poblacion" else 100 * personas / suma["poblacion", lugar, anio]


def cuentas_por_estado():
    """Ingreso personal y producto interno bruto en las cuentas por estado, que salen dos meses antes que las de condado."""
    cifras = {}
    for tabla, renglon in (("SAINC1", "1"), ("SAINC1", "2"), ("SAGDP1", "3")):
        ruta = descargar(f"{BEA}/{tabla[:5]}.zip", CARPETA / f"{tabla[:5]}.zip")
        with zipfile.ZipFile(ruta) as z:
            nombre = next(n for n in z.namelist() if n.startswith(f"{tabla}__ALL_AREAS"))
            for r in csv.DictReader(io.StringIO(z.read(nombre).decode("latin-1"))):
                if r["LineCode"] == renglon:
                    cifras |= {(tabla, renglon, r["GeoFIPS"].strip(' "')[:2], a): numero(v) for a, v in r.items() if a.isdigit()}
    for (tabla, renglon, lugar, anio), millones in cifras.items():
        if renglon != "2" and millones and lugar in ESTADOS.values() and int(anio) >= (1970 if tabla == "SAINC1" else 2001):
            yield ("ingreso" if tabla == "SAINC1" else "valor_agregado", lugar, anio, "valor",
                   millones * 1e6 / cifras["SAINC1", "2", lugar, anio])


def cuadros_de_finanzas():
    """Cuadro 1 de cada Censo de Gobiernos: lo que recibieron los gobiernos locales de cada estado, en miles de dólares."""
    gente = poblacion()
    siglas = [l[239:241].lower() for l in (CRUDO / "saipe/est25all.txt").read_text(encoding="latin-1").splitlines() if l[3:6] == "  0"]
    lista = [(2002, f"02{i:02d}{s}sl-1.xlsx") for i, s in enumerate(siglas)]
    lista += [(2007, "07slsstab1a.xls"), (2007, "07slsstab1b.xls"), (2012, "12slsstab1a.xlsx"), (2012, "12slsstab1b.xlsx"),
              (2017, "17slsstab1.xlsx"), (2022, "22slsstab1.xlsx")]
    for anio, archivo in lista:
        if anio < 2012:
            ruta = descargar(f"{FINANZAS}/{anio}/summary-tables/{archivo}", CARPETA / "finanzas" / archivo)
        else:
            ruta = CRUDO / "gobiernos" / archivo
        [cuadro] = hojas(ruta).values()
        inicio = next(i for i, r in enumerate(cuadro) if "Description" in r)
        renglon = {}
        for r in cuadro:
            renglon.setdefault("".join(str(c) for c in r[:2] if numero(c) is None).strip().rstrip("1"), r)
        for j, titulo in enumerate(cuadro[inicio]):
            if lugar := ESTADOS.get(titulo.replace("Total", "").strip()):
                k = next(k for k in range(j, len(titulo) + j + 9) if cuadro[inicio + 1][k].strip() == "Local")
                total, propios, predial = (numero(renglon[r][k]) * 1000 for r in
                                           ("General revenue", "General revenue from own sources", "Property"))
                personas = gente[lugar, anio]
                yield from (("dinero", lugar, anio, "valor", total / personas), ("predial", lugar, anio, "valor", predial / personas),
                            ("propios", lugar, anio, "valor", 100 * propios / total))


def condados_en_2012():
    """El archivo por condado de 2012, que la oficina sumó dos años después: sin las respuestas que corrigió en 2020."""
    condado_de = condados_del_censo()
    for r in csv.DictReader(io.StringIO(leer_gobiernos("county_area_finances_2012.zip", ".txt"))):
        codigo = condado_de.get(r["ID"])
        if codigo and codigo != "36061" and es_general(r["Code"]):  # Nueva York va repartida entre sus cinco condados
            yield "dinero", codigo, 2012, "num", int(r["Amt"]) * 1000
            if r["Code"] == "T01":
                yield "predial", codigo, 2012, "num", int(r["Amt"]) * 1000


def resumen_de_pobreza():
    """Los treinta condados con la tasa más alta y más baja de cada región del país, y los diez estados, en cuatro ediciones."""
    for anio in (2010, 2015, 2019, 2025):
        claves = {}
        for l in (CRUDO / f"saipe/est{anio % 100}all.txt").read_text(encoding="latin-1").splitlines():
            claves[f"{l[193:238].strip()}, {l[239:241]}"] = l[:2] + l[3:6].replace(" ", "0")
        for parte in (*(f"county{anio}-{r}" for r in ("northeast", "midwest", "south", "west")), f"state{anio}"):
            archivo = f"releasesummary-{parte}.xls"
            ruta = descargar(f"{SAIPE}/{anio}/highlights-tables-{anio}/{archivo}", CARPETA / "saipe" / archivo)
            for r in hojas(ruta)["allages"]:
                celdas = [c for c in r if str(c).strip()]
                for nombre, tasa in ((celdas[0], celdas[2]), (celdas[5], celdas[7])) if len(celdas) == 10 else ():
                    if codigo := claves.get(nombre.strip()) or ESTADOS.get(nombre.strip()):
                        yield "pobreza", codigo, anio, "valor", tasa


def encuesta_en_el_compendio():
    """USA Counties reunió en 2011 las cifras de la encuesta de 2005-2009."""
    descargar(f"{COMPENDIO}/HSG.zip", CRUDO / "compendio/HSG.zip")
    claves = {"POP640209": ("extranjeros", "num"), "POP600209": ("extranjeros", "den"), "EDU690209": ("superior", "num"),
              "EDU695209": ("superior", "num"), "EDU600209": ("superior", "den"), "HSG495209": ("vivienda", "valor")}
    for grupo in ("POP", "EDU", "HSG"):
        for clave, codigo, valor, marca in compendio(grupo, [c for c in claves if c.startswith(grupo)]):
            if not marca and valor and not codigo.endswith("000"):
                yield claves[clave][0], codigo, 2009, claves[clave][1], valor


def perfiles_de_hawai():
    """Los perfiles que arma el estado de Hawái con la misma encuesta: cinco condados, de 82 a un millón de habitantes."""
    rotulos = {"DP02": {"bachelor's degree or higher": "superior", "foreign born": "extranjeros", "foreign-born": "extranjeros",
                        "with a broadband internet subscription": "internet"},
               "DP03": {"percent unemployed": "paro", "unemployment rate": "paro"}, "DP04": {"median (dollars)": "vivienda"}}
    for anio, archivo in ((2014, "archive/acs/acs2014/5yr/acs14_county_all_5yr.xls"),
                          (2019, "archive/acs/acs2019/5yr/acs2019_5yr_counties_hi.xlsx"),
                          (2024, "acs/acs2024/5yr/acs2024_5yr_counties_hi.xlsx")):
        libro = hojas(descargar(f"{HAWAI}/{archivo}", CARPETA / Path(archivo).name))
        for hoja, buscados in rotulos.items():
            hechos = set()
            for r in libro[hoja]:
                ind = buscados.get(str(r[0]).strip().lower().removeprefix("percent ")) or buscados.get(str(r[0]).strip().lower())
                if ind and ind not in hechos:  # el rótulo se repite más abajo para otra cosa
                    hechos.add(ind)
                    celdas = [c for c in r if c != ""][-20:]  # por condado: cifra, margen, porcentaje y su margen
                    for i, codigo in enumerate(("15001", "15003", "15005", "15007", "15009")):
                        x = celdas[4 * i + (0 if ind == "vivienda" else 2)]
                        visto = numero(x.strip("%")) if isinstance(x, str) else x * (1 if ind == "vivienda" else 100)
                        if visto is not None:
                            yield ind, codigo, anio, "valor", visto


anotar("Totales de población por condado", f"{POBLACION}/", totales_por_condado())
anotar("Población por estado y edad", f"{POBLACION}/", estados_por_edad())
anotar("Cuentas por estado del BEA", "https://www.bea.gov/data/by-place-states-territories", cuentas_por_estado())
anotar("Cuadro 1 del Censo de Gobiernos", f"{FINANZAS}/", cuadros_de_finanzas())
anotar("Archivo por condado del Censo de Gobiernos de 2012", f"{CENSUS}/programs-surveys/gov-finances/datasets/historical/",
       condados_en_2012())
anotar("Resumen de cada edición de SAIPE", f"{SAIPE}/", resumen_de_pobreza())
anotar("USA Counties (encuesta de 2005-2009)", f"{COMPENDIO}/", encuesta_en_el_compendio())
anotar("Perfiles del centro de datos de Hawái", "https://census.hawaii.gov/acs/", perfiles_de_hawai())

with open(AQUI / "vistas_a_mano.csv", encoding="utf-8") as f:  # leídas a mano en documentos y boletines
    leidas = list(csv.DictReader(f))
escribir(PARTES / "segunda_vista.csv", ["vista", "indicador", "codigo", "anio", "que", "visto", "url"],
         filas + [tuple(r.values()) for r in leidas])
