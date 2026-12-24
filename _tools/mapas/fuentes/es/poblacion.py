"""Población de cada municipio de hoy desde 1900, y la tabla que lleva las demás series a la misma división.

1900 a 1981  censos, población de derecho (base de alteraciones de los municipios del INE)
1986 y 1991  renovación del Padrón y censo, población de derecho (tablas por provincia)
desde 1996   cifras oficiales del Padrón a 1 de enero (1996, a 1 de mayo; en 1997 no hubo)

Un municipio que se integró o se fusionó entero se suma al que lo recibió. Si uno se separó después, el nuevo
queda sin dato hasta que existe, y el de origen también si lo que perdió es más de una décima parte de su gente.
"""
import io
import re
import sys
import zipfile
from collections import defaultdict
from functools import cache
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, INE, PARTES, escribir, guardar, municipios, pagina_ine, px
from python_calamine import CalamineWorkbook

CENSOS = (1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970, 1981)
TOLERANCIA = 0.1
# Destinos que la base escribe sin el código completo
DESTINOS = {"16054": "16112", "16164": "16019", "16226": "16112", "16267": "16263", "16268": "16211", "16500": "16023",
            "16506": "16142", "16509": "16078", "18106": "18020", "18113": "18909", "34162": "09211", "40187": "40024",
            "42511": "42071"}
DESHECHA = "16907"  # Almodóvar de Monte-Rey: en 1983 volvió a dividirse en los mismos municipios que la formaron
# Mendillorri, un barrio nuevo de Valle de Egüés con tres cuartas partes de su gente, pasó a Pamplona entre los padrones de 1998 y
# 1999. La base solo anota los municipios enteros que se separan.
AJENOS = {("31086", 1996), ("31086", 1998)}
# De cuáles se separaron estos tres, que la base anota mal. L'Ampolla salió de El Perelló: ahí dice Perafort, que nunca tuvo esa
# gente. En Lasarte-Oria falta Hernani, que perdió 12.000 habitantes, y en Badia del Vallès, Cerdanyola (Ley 1/1994 de Cataluña).
# Andoain también dio una parte de Lasarte-Oria, menos de la décima de su población.
DE_DONDE = {"43906": ["43104"], "20902": ["20072", "20040"], "08904": ["08252", "08266"]}
HOY = municipios()
gente = defaultdict(dict)   # {año: {código de su época: personas}}
hecho = defaultdict(dict)   # lo mismo, población de hecho, para comparar
provincias = {}             # {(provincia, año): personas}
se_va, nace = {}, []        # {código: [(censo en que ya no está, destinos)]}; [(código, censo en que aparece, de cuáles sale)]


# ---------- lectura ----------

def leer_alteraciones():
    for archivo in sorted((CRUDO / "ine/alteraciones").glob("*.csv")):
        for bloque in re.split(r"(?m)^Provincia: ", archivo.read_text(encoding="utf-8"))[1:]:
            lineas = [x.strip() for x in bloque.split("\n") if x.strip()]
            anios = [int(a[:4]) for a in next(x for x in lineas if re.match(r";?\d{4}", x)).split(";") if a]
            fila = {c: next(x for x in lineas if x.startswith(f"Población de {c}")).split(";")[1:] for c in ("Derecho", "Hecho")}
            derecho, de_hecho = ({a: int(v) for a, v in zip(anios, f) if v.isdigit()} for f in fila.values())
            if not (m := re.search(r"Municipio: (\d+)", lineas[0])):
                provincias.update({(archivo.stem, a): v for a, v in derecho.items()})
                continue
            codigo = m[1]
            for a in (*CENSOS, 1991):
                if a in derecho:
                    gente[a][codigo] = derecho[a]
                if a in de_hecho:
                    hecho[a][codigo] = de_hecho[a]
            for nota in lineas:
                if not (m := re.search(r"[Cc]enso de (\d{4}) y el anterior", nota)) or nota.startswith("["):
                    continue
                censo, otros = int(m[1]), [c for c in re.findall(r"(?<!\d)\d{5,6}(?!\d)", nota) if c != codigo]
                if "desaparece" in nota and not nota.startswith("@"):
                    se_va.setdefault(codigo, []).append((censo, otros or [DESTINOS.get(codigo, "")]))
                elif "se segrega" in nota or "por fusión de entidades" in nota:
                    nace.append((codigo, censo, otros))
    nace.append(("30902", 1991, ["30035", "30037"]))  # Los Alcázares: la nota no sigue el modelo
    nace.append(("48916", 2024, ["48036"]))           # Usansolo se separó de Galdakao después del último censo de la base
    nace[:] = [(codigo, censo, DE_DONDE.get(codigo, otros)) for codigo, censo, otros in nace]


def leer_tablas():
    """1986 y 1991. Los tres municipios que desaparecieron antes de 1995 no están: su dato de 1991 queda de la base."""
    for t in range(3092, 3144):
        categorias, codigos, a = px(t)
        for anio in (1986, 1991):
            columna = a[:, 0, categorias["Periodo"].index(str(anio))]
            gente[anio].update({c: int(v) for c, v in zip(codigos["Municipios"], columna) if len(c) == 5 and v == v})
    categorias, codigos, a = px(3091)
    for i, c in enumerate(codigos["Comunidades Autónomas y Provincias"]):
        if len(c) == 2 or c == "CA00":
            for anio in (1986, 1991):
                provincias["00" if c == "CA00" else c, anio] = int(a[i, 0, categorias["Periodo"].index(str(anio))])


def leer_padron():
    with zipfile.ZipFile(CRUDO / "ine/pobmun.zip") as z:
        for nombre in z.namelist():
            if m := re.search(r"pobmun(\d\d)\.xls", nombre):
                anio = int(m[1]) + (1900 if int(m[1]) > 50 else 2000)
                libro = CalamineWorkbook.from_filelike(io.BytesIO(z.read(nombre)))
                for f in libro.get_sheet_by_index(0).to_python():
                    f = [str(x).strip().removesuffix(".0") for x in f]
                    if f[0].isdigit():
                        municipio, personas = (f[1], f[3]) if anio < 2000 else (f[2], f[4])
                        # En 1998 el código del municipio trae el dígito de control.
                        municipio = municipio.zfill(4)[:3] if anio == 1998 else municipio.zfill(3)
                        gente[anio][f[0].zfill(2) + municipio] = int(personas)


leer_alteraciones()
leer_tablas()
leer_padron()
ANIOS = sorted(gente)


# ---------- división ----------

@cache
def destino(codigo, anio):
    """El municipio de hoy al que fue a dar, entero, el que había en ese año; vacío si se repartió o desapareció."""
    if codigo in HOY:
        return codigo
    for censo, otros in sorted(se_va.get(codigo, [])):
        if censo > anio:
            return destino(otros[0], censo) if len(otros) == 1 and otros[0] not in ("", DESHECHA) else ""
    return ""


antes = {a: defaultdict(list) for a in ANIOS}   # {año: {municipio de hoy: los que lo formaban}}
for a in ANIOS:
    for c in gente[a]:
        if hoy := destino(c, a):
            antes[a][hoy].append(c)
sumas = {a: {hoy: sum(gente[a][c] for c in cs) for hoy, cs in antes[a].items()} for a in ANIOS}

# Qué parte de la gente de cada municipio de hoy no se sabe si era suya: la de los que se separaron después
# y la de los que se repartieron entre varios.
ajena = defaultdict(float)
for codigo, censo, origenes in nace:
    anterior = max(b for b in (0, *CENSOS, 1991, 2001, 2011, 2021) if b < censo)
    primero = next((a for a in ANIOS if a > anterior and codigo in gente[a]), None)
    if primero is None:
        continue
    suyo = destino(codigo, primero)
    for vecino in {destino(o, primero) for o in origenes} - {"", suyo}:
        parte = gente[primero][codigo] / (gente[primero][codigo] + sumas[primero][vecino])
        for a in ANIOS:
            if a < primero and codigo not in gente[a]:
                ajena[vecino, a] += parte
                if suyo not in ("", codigo):  # el nuevo se integró después en un tercero, al que le falta esa gente
                    ajena[suyo, a] += gente[primero][codigo] / sumas[primero][suyo]
for codigo, salidas in se_va.items():
    for censo, otros in salidas:
        if len(otros) > 1:
            for a in ANIOS:
                if a < censo and codigo in gente[a]:
                    for hoy in {destino(o, censo) for o in otros} & sumas[a].keys():
                        ajena[hoy, a] += gente[a][codigo] / sumas[a][hoy]
partidos = {k for k, parte in ajena.items() if parte > TOLERANCIA} | AJENOS

escribir(PARTES / "division.csv", ["codigo", "antes", "anio"], sorted(
    [(hoy, c, "") for hoy, c in {(hoy, c) for a in ANIOS if a >= 1996 for hoy, cs in antes[a].items() if hoy not in cs for c in cs}]
    + [(hoy, "", a) for hoy, a in partidos if a >= 1996]))
# La población de cada año con los municipios de ese año: es la base de las cifras por habitante
escribir(PARTES / "padron.csv", ["codigo", "anio", "personas"], [(c, a, n) for a in ANIOS if a >= 1996 for c, n in gente[a].items()])


# ---------- salida ----------

def dudosas():
    """Cifras de un censo que contradicen a la vez la población de hecho de ese censo y los dos censos vecinos.

    En casi todas, la base digitalizada cruzó los renglones de dos o tres municipios seguidos de la lista."""
    orden = sorted(HOY)
    for antes_, a, despues in zip(CENSOS, CENSOS[1:], [*CENSOS[2:], 1986]):
        de_hecho = {hoy: sum(hecho[a].get(c, 0) for c in cs) for hoy, cs in antes[a].items()}
        lejos = {}
        for c, n in sumas[a].items():
            otras = [de_hecho[c], sumas[antes_].get(c), sumas[despues].get(c)]
            if (c, a) not in partidos and n and all(otras) and max(n, de_hecho[c]) >= 100:
                lejos[c] = max(min(n / x for x in otras), min(x / n for x in otras))
        for c, veces in lejos.items():
            i = orden.index(c) if veces > 1.2 else 0
            cruzado = any(lejos.get(o, 0) > 1.2 and abs(sumas[a][c] / de_hecho[o] - 1) < 0.2 for o in orden[max(0, i - 3):i + 4] if o != c)
            if veces > 1.2 and (cruzado or veces > 1.6):
                if (c, a) == ("28026", 1940):
                    yield "poblacion", c, a, "Brunete quedó destruido en la batalla de 1937: la caída de 1940 es cierta", "no"
                else:
                    yield ("poblacion", c, a, "Contradice los dos censos vecinos y la población de hecho del mismo censo: "
                           + ("la base cruzó su renglón con el de un municipio vecino de la lista" if cruzado else "error de la base"), "si")


valores = [("poblacion", c, a, n, None) for a in ANIOS for c, n in sumas[a].items() if (c, a) not in partidos]
oficiales = [("poblacion", p, a, n, pagina_ine(3091) if a > 1981 else f"{INE}/intercensal/")
             for (p, a), n in provincias.items() if a in CENSOS or a in (1986, 1991)]
for a in ANIOS:
    totales = defaultdict(int)
    for c, n in gente[a].items():
        totales["00"] += n
        totales[c[:2]] += n
    # Los censos no traen el total del país ni los de Ceuta y Melilla, y el Padrón, ninguno: son la suma exacta de sus municipios.
    oficiales += [("poblacion", r, a, n, f"{INE}/intercensal/" if a <= 1981 else f"{INE}/pob_xls/pobmun.zip")
                  for r, n in totales.items() if a >= 1996 or (r, a) not in provincias]
guardar("poblacion", valores, oficiales, list(dudosas()))
