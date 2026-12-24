"""Censo de Gobiernos, cada cinco años: predial (1977-2022), dinero (1972-2022) y propios (1977-2022).

En un condado cobran a la vez el condado, sus ciudades, los distritos escolares y los especiales. Va la suma de todos
los gobiernos locales, sin lo que se pasan entre ellos. Hasta 2002 sale de USA Counties y en 2007, del archivo por
condado. Desde 2012 se suma aquí el archivo por gobierno con la misma regla: el de 2012 por condado no trae las
correcciones de 2020, y después la oficina ya no lo hizo.
"""
import csv
import io
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CENSUS, HOY, compendio, condados_del_censo, es_general, guardar, leer_gobiernos, poblacion

URL = f"{CENSUS}/programs-surveys/gov-finances"
DIRECCION = {
    **dict.fromkeys(range(1972, 2003, 5), f"{CENSUS}/library/publications/2011/compendia/usa-counties/zip/LOG.zip"),
    2007: f"{URL}/datasets/historical/county_area_finances_2007.zip",
    2012: f"{URL}/tables/2012/summary-tables/2012_Individual_Unit_file.zip",
    2017: f"{URL}/tables/2017/2017_Individual_Unit_File.zip", 2022: f"{URL}/tables/2022/2022_Individual_Unit_File.zip",
}
NUEVA_YORK = {"36005", "36047", "36061", "36081", "36085"}  # la ciudad es un solo gobierno para estos cinco condados
CENSOS = (2012, 2017, 2022)  # los que traen un renglón por gobierno
# Lo que hace un condado además de llevar escuelas: cobrar ventas, policía, cárcel, juzgado, salud, asistencia, vías,
# hacienda y edificios
GOBERNAR = {"T09", "E62", "E04", "E25", "E32", "E79", "E44", "E23", "E29", "E31"}
# Los que solo se ven con el informe del estado: el predial que reparte el condado, anotado como suyo, o a medias
DESMENTIDOS = {
    **dict.fromkeys((("37087", 2022), ("37027", 2022), ("37199", 2022)),
                    "El estado informa mucho menos predial: https://www.ncdor.gov/lg04-21-22pdf/open"),
    **dict.fromkeys((("37087", 2017), ("37027", 2017), ("37199", 2017)),
                    "Trae más predial del que informa el estado cinco años después: https://www.ncdor.gov/lg04-21-22pdf/open"),
    ("24031", 2007): "Trae 852 millones de predial y el estado informa 1181: https://dls.maryland.gov/pubs/prod/InterGovMatters/LocFinTaxRte/LGF-2007.pdf",
    ("22105", 2017): "Trae 21 millones de predial y el estado informa 51: https://www.lincolninst.edu/app/uploads/legacy-files/gwipp/upload/sources/Louisiana/2018/la_louisiana_tax_commission_annual_report_2017_louisiana_tax_commission.pdf",
}
montos = Counter()  # (concepto, condado o estado, año) → dólares


def leer(anio, contiene):
    return leer_gobiernos(DIRECCION[anio].rsplit("/", 1)[1], contiene)


def anotar(condado, anio, clave, miles, estimado):
    for lugar in (HOY.get(condado, condado), condado[:2], "00"):
        montos["dinero", lugar, anio] += miles * 1000
        montos["estimado", lugar, anio] += estimado * 1000
        montos["ajeno", lugar, anio] += miles * 1000 * (clave[0] in "BC")  # del gobierno federal y del estado
        montos["predial", lugar, anio] += miles * 1000 * (clave == "T01")
        montos["hospital", lugar, anio] += miles * 1000 * (clave == "A36")


# 1972-2002, ya sumado por la oficina
columnas = {f"LOG{c}{a - 1800}": (que, a) for c, que in (("010", "dinero"), ("110", "ajeno"), ("230", "predial"))
            for a in range(1972, 2003, 5) if a > 1972 or que == "dinero"}
for clave, codigo, miles, marca in compendio("LOG", columnas):
    que, anio = columnas[clave]
    if codigo in NUEVA_YORK:
        montos[que, "36061", anio] += miles * 1000
    elif codigo.endswith("000"):
        montos[que, codigo[:2], anio] = miles * 1000
    elif not marca and codigo != "02198":  # como en censos.py
        montos[que, HOY.get(codigo, codigo), anio] += miles * 1000

# 2007: una fila por condado y clave de ingreso
condado_de = condados_del_censo()
antes = condado_de | {"02016": "02201", "02022": "02280"}  # dos áreas de Alaska que se partieron en 2008
for r in csv.DictReader(io.StringIO(leer(2007, ".txt"))):
    if r["ID"] != "00000" and es_general(r["Code"]):  # el primero es el país, que sale de la suma
        anotar(antes[r["ID"]], 2007, r["Code"], int(r["Amt"]), int(r["Imputed"]))

# 2012, 2017 y 2022: una fila por gobierno y clave, en columnas fijas; el tipo 0 es el gobierno del estado. Lo de cada
# uno se guarda aparte, sin los hospitales ni los intereses, que cambian mucho sin que sea un error. En 2012 los
# gobiernos llevaban otro número y no se pueden seguir uno por uno
reportes = defaultdict(Counter)  # (concepto, condado) → (gobierno, año) → dólares
cuentas = defaultdict(Counter)  # (condado, año) → lo que entra y lo que sale de todos sus gobiernos, con todo
registros = defaultdict(Counter)  # (condado, tipo de gobierno) → (qué, año) → lo de los gobiernos de ese tipo
for anio in CENSOS:
    fin = 14 if anio == 2012 else 12  # del número del gobierno
    for linea in leer(anio, "FinEstDAT").splitlines():
        condado, gobierno, clave, miles = linea[:2] + linea[3:6], linea[6:fin], linea[fin:fin + 3], int(linea[fin + 3:fin + 15])
        if linea[2] == "0":
            continue
        if anio == 2012:
            condado = condado_de[condado]
        cuenta, registro = cuentas[HOY.get(condado, condado), anio], registros[HOY.get(condado, condado), linea[2]]
        cuenta["entra"] += miles * (clave[0] in "ABCDTU")
        cuenta["sale"] += miles * (clave[0] in "EFGIJKLMNOPQRS")
        # hay distritos ricos que le giran al estado, y condados que pagan los intereses de una empresa: no es que falte ingreso
        cuenta["sale de aquí"] += miles * (clave[0] in "EFGJKMNOPQRS")
        registro["escuelas", anio] += miles * (clave == "E12")
        registro["gobernar", anio] += miles * (clave in GOBERNAR)
        if not es_general(clave):
            continue
        anotar(condado, anio, clave, miles, miles if linea[fin + 19] == "I" else 0)
        for que, vale in (("dinero", clave not in ("A36", "U20")), ("predial", clave == "T01")):
            registro[que, anio] += miles * 1000 * vale
            if anio > 2012:
                reportes[que, condado][gobierno, anio] += miles * 1000 * vale

gente = poblacion()
valores, oficiales = [], []
dudas = [(que, *lugar, motivo, "si") for lugar, motivo in DESMENTIDOS.items() for que in ("dinero", "predial", "propios")]


def frente_al_estado(que, condado, anio, monto=None):
    """Un monto por habitante, dividido entre el de su estado: así se comparan dos censos."""
    habitantes, estado = gente.get((condado, anio)), condado[:2]
    if not habitantes or not montos[que, estado, anio]:
        return 0
    return (montos[que, condado, anio] if monto is None else monto) / habitantes / (montos[que, estado, anio] / gente[estado, anio])


# Montos reportados en dólares como si fueran miles, el predial de todos anotado a uno solo, gobiernos que faltan: se ven
# porque uno solo pasa de un censo al otro a más del quíntuple, o a menos de la quinta parte, y aparta al condado de los
# otros dos censos. El año malo es el que más se aleja de 2012; si el gobierno no está, basta con que se aparte menos
for (que, condado), suyos in reportes.items():
    frente = {anio: frente_al_estado(que, condado, anio) for anio in CENSOS}
    if not all(frente.values()):
        continue
    malo = max((2017, 2022), key=lambda a: abs(math.log(frente[a] / frente[2012])))
    otro = 2017 + 2022 - malo
    crecio = montos[que, condado[:2], malo] / montos[que, condado[:2], otro]
    pares = [(suyos[g, malo], suyos[g, otro] * crecio) for g in {g for g, _ in suyos}]
    hay, esperado = max(pares, key=lambda p: abs(p[0] - p[1]))
    resto = montos[que, condado, malo] - hay + min(hay, esperado)
    aparta = min(frente[malo] / frente[a] if hay > esperado else frente[a] / frente[malo] for a in (2012, otro))
    if aparta > (1.5 if hay else 1.25) and max(hay, esperado) > 5 * min(hay, esperado) and abs(hay - esperado) > resto / 2:
        # el total lleva el mismo error que el predial
        dudas += [(ind, condado, malo, "Un solo gobierno reportó más de cinco veces lo del otro censo" if hay > esperado
                   else "Falta casi todo lo de uno de sus gobiernos", "si") for ind in {que, "dinero"}]


def cuadre(condado, anio):
    """Cuántas veces lo que gastaron es lo que ingresaron todos los gobiernos de un condado."""
    cuenta = cuentas.get((condado, anio), {"sale": 0})
    return cuenta["entra"] / cuenta["sale"] if cuenta["sale"] else 0


# El registro del condado, o el de la ciudad que hace sus veces, falla de dos maneras. A veces llega casi vacío, o solo con
# las escuelas que administra: no trae policía ni impuesto a las ventas, o pierde casi todo de un censo al otro. Y a veces
# anota como suyo el predial que recauda para las escuelas y las ciudades: sube el suyo, que es casi todo lo que sube el del
# condado, y no el de los demás
VACIO = "El registro del condado llegó casi vacío o solo con sus escuelas"
con_condado = {condado for condado, tipo in registros if tipo == "1"}
for (condado, tipo), suyo in registros.items():
    if tipo != "1" and (tipo != "2" or condado in con_condado):
        continue
    # frente al estado: lo de todos los gobiernos del condado y lo de ese registro
    todo = {(que, a): frente_al_estado(que, condado, a) for que in ("dinero", "predial") for a in CENSOS}
    propio = {(que, a): frente_al_estado(que, condado, a, suyo[que, a]) for que, a in todo}
    gobierna = {a: suyo["gobernar", a] / (gente.get((condado, a)) or 1) for a in CENSOS}

    def pierde(que, anio, otro, tope):
        return propio[que, anio] < tope * propio[que, otro] and propio[que, otro] > 0.1 * todo[que, otro]

    def bajo(anio):
        return any(todo[que, anio] < 0.9 * todo[que, a] for que in ("dinero", "predial") for a in CENSOS if a != anio)

    def queda_corto(que, anio, otro):
        return 0 < todo[que, 2012] and todo[que, anio] < 0.87 * min(todo[que, otro], todo[que, 2012]) and cuadre(condado, otro) < 1.4

    for anio in CENSOS:
        otro, malas, motivo = 2017 + 2022 - anio, (), VACIO
        if suyo["escuelas", anio] > 0 and suyo["gobernar", anio] < 0.05 * suyo["escuelas", anio] and bajo(anio):
            malas = ("dinero", "predial", "propios")
        elif anio == 2012:
            continue  # ese año muchos condados reportaban por partes
        elif pierde("predial", anio, otro, 0.1) and queda_corto("predial", anio, otro):
            malas = ("dinero", "predial", "propios")
        elif pierde("dinero", anio, otro, 0.4) and queda_corto("dinero", anio, otro) and gobierna[anio] < 0.75 * gobierna[otro]:
            malas = ("dinero", "propios", "predial") if pierde("predial", anio, otro, 0.5) else ("dinero", "propios")
        elif (propio["predial", 2012] and todo["predial", anio] > 1.35 * todo["predial", 2012]
              and propio["predial", anio] - propio["predial", 2012] > 0.75 * (todo["predial", anio] - todo["predial", 2012])
              and cuadre(condado, anio) > 1.1 and 0.85 < cuadre(condado, 2012) < 1.25
              and propio["predial", anio] * (todo["predial", 2012] - propio["predial", 2012])
              > 2.5 * propio["predial", 2012] * (todo["predial", anio] - propio["predial", anio])):
            malas, motivo = ("dinero", "predial", "propios"), "El condado anotó como suyo el predial que recauda para los demás"
        dudas += [(que, condado, anio, motivo, "si") for que in malas]

# Lo que entra se parece a lo que sale: en nueve de cada diez condados va de 0.87 a 1.28 veces. Si no se parece y además se
# aparta de los censos en que sí, y del de 2007, es que un hospital anotó lo que facturó, o falta un ingreso, o alguien contó
# dos veces
for (condado, anio), cuenta in cuentas.items():
    mas, menos = cuadre(condado, anio), cuenta["entra"] / cuenta["sale de aquí"] if cuenta["sale de aquí"] else 0
    if menos > 0.72 and mas < 1.4:
        continue
    parejos = [a for a in CENSOS if a != anio and 0.75 < cuadre(condado, a) < 1.35]
    sobra = abs(cuenta["entra"] - cuenta["sale"]) * 1000
    for que in ("dinero", "predial"):
        aqui, alla = frente_al_estado(que, condado, anio), [frente_al_estado(que, condado, a) for a in (2007, *parejos)]
        if not aqui or not parejos or not all(alla):
            continue
        veces = min(aqui / f if mas >= 1.4 else f / aqui for f in alla)
        # y lo que se aparta explica buena parte del descuadre
        if veces > 1.25 and montos[que, condado, anio] * abs(1 - (1 / veces if mas >= 1.4 else veces)) > 0.4 * sobra:
            dudas += [(ind, condado, anio, "Sus gobiernos dicen que ingresaron mucho más de lo que gastaron" if mas >= 1.4
                       else "Sus gobiernos dicen que ingresaron mucho menos de lo que gastaron", "si") for ind in {que, "dinero"}]

for (que, lugar, anio), dinero in montos.items():
    if que != "dinero" or not dinero:
        continue
    ajeno, predial, estimado = (montos[otro, lugar, anio] for otro in ("ajeno", "predial", "estimado"))
    if len(lugar) == 2:
        oficiales.append(("dinero", lugar, anio, dinero / gente[lugar, anio], DIRECCION[anio]))
        if anio > 1972:
            oficiales += [("predial", lugar, anio, predial / gente[lugar, anio], DIRECCION[anio]),
                          ("propios", lugar, anio, 100 * (dinero - ajeno) / dinero, DIRECCION[anio])]
        continue
    condados = sorted(NUEVA_YORK) if lugar == "36061" else [lugar]
    personas = [gente.get((c, anio), 0) for c in condados]
    for c, habitantes in zip(condados, personas):
        if not habitantes:
            continue  # Connecticut antes de 2017 y otros que cambiaron: guardar() tampoco los usaría
        parte = habitantes / sum(personas)
        valores.append(("dinero", c, anio, dinero * parte, habitantes))
        if anio > 1972:
            valores += [("predial", c, anio, predial * parte, habitantes),
                        ("propios", c, anio, (dinero - ajeno) * parte, dinero * parte)]
        if estimado > dinero / 2:
            dudas += [(ind, c, anio, "Más de la mitad del ingreso lo estimó la oficina: los gobiernos no contestaron", "no")
                      for ind in ("dinero", "predial", "propios")]
        if montos["hospital", lugar, anio] > dinero / 2:
            dudas.append(("dinero", c, anio, "Más de la mitad es lo que cobra un hospital público", "no"))
guardar("gobiernos", valores, oficiales, dudas)
