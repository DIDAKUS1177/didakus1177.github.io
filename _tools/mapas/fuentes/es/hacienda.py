"""Ingresos de los ayuntamientos según la liquidación de sus presupuestos (Ministerio de Hacienda), desde 2010.

Son derechos reconocidos netos de los capítulos 1 a 7: todo lo del año menos los préstamos y la venta de activos financieros,
con el ayuntamiento y sus organismos autónomos juntos. El total de cada provincia es el que publica Hacienda, que estima la
parte de los ayuntamientos que no rindieron cuentas.
"""
import re
import sys
from collections import defaultdict, namedtuple
from pathlib import Path
from statistics import median

sys.path.insert(0, str(Path(__file__).resolve().parent))
from access import leer
from comun import CRUDO, guardar, personas, regiones
from descargar import CONPREL, LIQUIDADOS
from python_calamine import CalamineWorkbook

NO_FINANCIEROS = "1", "2", "3", "4", "5", "6", "7"
PROPIOS = "1", "2", "3", "5"                   # impuestos directos e indirectos, tasas y multas, rentas del patrimonio
CEDIDOS = "100", "210", "220", "292", "293"    # su parte del IRPF, el IVA y los especiales y, en Canarias, del IGIC y el AIEM
FIJOS = "1", "4"                               # impuestos directos y transferencias corrientes: llegan todos los años
IBI = "112", "113", "114"                      # rústica, urbana y de características especiales
VEHICULOS = "115"
DE_OTROS = "42", "45", "46", "72", "75", "76"  # lo que mandan el Estado, la comunidad y las diputaciones, comarcas y otros municipios
CEUTA, MELILLA = 18, 19                        # posición en la lista de comunidades; 0 es el total de España
FINANZAS = "dinero", "propios", "predial"
POCOS = 100     # con menos vecinos que estos basta un recibo para mover la cuenta: la fila queda como dudosa, sin quitarla

# Todo en euros por persona. `casas` es el IBI de casas y campos; `otros`, los impuestos directos que no son IBI
Cuentas = namedtuple("Cuentas", "fijos total ibi otros casas vehiculos propios")


def suma(cuentas, cuales=NO_FINANCIEROS):
    return sum(cuentas[c] for c in cuales)


def propio(cuentas):
    return suma(cuentas, PROPIOS) - suma(cuentas, CEDIDOS)


def cifras(cuentas, habitantes):
    """[(indicador, numerador, denominador)] a partir de {cuenta: euros}"""
    return ("dinero", suma(cuentas), habitantes), ("propios", propio(cuentas), suma(cuentas)), ("predial", suma(cuentas, IBI), habitantes)


def cambio_propio(cuentas):
    """Cuánto se mueve la parte propia, de 0 a 1, por los capítulos que quedaron en negativo"""
    sin_negativos = defaultdict(float, {c: max(0, cuentas[c]) for c in NO_FINANCIEROS} | {c: cuentas[c] for c in CEDIDOS})
    con, sin = (propio(x) / (suma(x) or 1) for x in (cuentas, sin_negativos))
    return abs(con - sin)


def liquidaciones(anio):
    """{municipio: {cuenta: euros}} de los ayuntamientos que rindieron cuentas ese año"""
    base = leer(CRUDO / f"hacienda/liquidaciones_{anio}.zip", {
        "tb_inventario": ["id", "idente", "codbdgel"], "tb_economica_cons": ["id", "tipreig", "cdcta", "importer"]})
    # Después del código del municipio va AA si es un ayuntamiento y ZZ en Ceuta y Melilla; id distinto de idente es un organismo suyo.
    suyos = {i: codigo[:5] for i, ente, codigo in base["tb_inventario"] if i == ente and codigo[5:7] in ("AA", "ZZ")}
    salida = defaultdict(lambda: defaultdict(float))
    for i, tipo, cuenta, reconocidos in base["tb_economica_cons"]:
        if tipo == "I" and i in suyos:
            salida[suyos[i]][cuenta.strip()] += reconocidos or 0
    return salida


def totales(anio, comunidad):
    """{provincia: {cuenta: euros}} del libro de una comunidad, que viene en miles de euros"""
    with open(CRUDO / f"hacienda/agregados/{anio}_{comunidad:02d}.xls", "rb") as f:
        libro = CalamineWorkbook.from_filelike(f)
    propia = "Tabla 2" if comunidad in (CEUTA, MELILLA) else "Tabla 2.1"
    salida = {}
    for hoja in libro.sheet_names:
        if hoja == propia or hoja.startswith("Tabla 2.1_"):   # una hoja por provincia, si la comunidad tiene varias
            filas = [[c for c in map(str, r) if c.strip()] for r in libro.get_sheet_by_name(hoja).to_python()]
            cuentas = defaultdict(float)
            for r in filas:
                if len(r) == 5 and re.fullmatch(r"[\d.]+", r[0]):
                    cuentas[r[0].split(".")[0]] += float(r[3]) * 1000
            nombre = re.sub(r"^(Ayuntamientos|(Comunidad|Ciudad) .*?Autonom[íi]a|(Comunidad|Ciudad) Autónoma) de ", "",
                            filas[2 if hoja == propia else 3][0])
            salida[PROVINCIAS[nombre.split("/")[0].strip().casefold()]] = cuentas
    return salida


def incompletas():
    """(municipio, año, si falta el IBI) en que los impuestos y las transferencias de siempre no llegan a la mitad de los años vecinos,
    y el total queda lejos del de ellos y del municipio mediano. En los extremos de la serie se compara con dos años y se exige más."""
    medianas = {a: median(s[a].total for s in resumen.values() if a in s) for a in LIQUIDADOS}
    for codigo, serie in resumen.items():
        orden = sorted(serie)
        for i, anio in enumerate(orden):
            extremo = i in (0, len(orden) - 1)
            vecinos = [b for b in (orden[:3] if i == 0 else orden[-3:] if extremo else orden[i - 1:i + 2]) if b != anio]
            if len(vecinos) == 2:
                fijos, total, ibi = (min(getattr(serie[b], que) for b in vecinos) for que in ("fijos", "total", "ibi"))
                suyas = serie[anio]
                if suyas.fijos < fijos / 2 and suyas.total < min(0.6 * total, (0.3 if extremo else 0.6) * medianas[anio]):
                    yield codigo, anio, suyas.ibi < 0.6 * ibi


def cercanos(serie, anio):
    """Los años con dato más cercanos, dos antes y dos después"""
    con = [a for a in sorted(serie) if serie[a] >= 1 and a != anio]
    return [a for a in con if a < anio][-2:], [a for a in con if a > anio][:2]


def lo_que_falta(serie, anio, veces):
    """Cuánto le falta a un año para llegar a lo de siempre, si lo de siempre es más de `veces` veces lo suyo; si no, cero.

    Se compara con el menor de los años cercanos. Dos años malos seguidos se tapan uno al otro, y por eso también se compara con lo
    habitual del municipio, sin pasar del mayor de los cercanos; ahí no entra uno que empezó bajo y fue subiendo."""
    antes, despues = ([serie[a] for a in lado] for lado in cercanos(serie, anio))
    if len(antes + despues) < 2:
        return 0
    suyo, menor, habitual = serie[anio], min(antes + despues), median(v for a, v in serie.items() if v >= 1 and a != anio)
    falta = menor - suyo if suyo * veces < menor else 0
    if suyo * veces < habitual and (suyo < 10 or antes and suyo * veces < median(antes)):
        falta = max(falta, min(habitual, max(antes + despues)) - suyo)
    return falta


def sin_impuestos():
    """(municipio, año, euros por persona) a los que les faltan los impuestos directos, que se cobran todos los años con un padrón: no
    llegan a la tercera parte de lo de siempre, o el IBI no llega a la quinta y su dinero no está en los otros. En un pueblo de menos de
    cien vecinos, a la décima. Si están los vehículos y el IBI de casas y campos, lo que cambió fue una central o una empresa."""
    for codigo, serie in resumen.items():
        directos, ibi = {a: v.ibi + v.otros for a, v in serie.items()}, {a: v.ibi for a, v in serie.items()}
        for anio, suyas in serie.items():
            muchos = gente[codigo, anio] > POCOS
            falta = lo_que_falta(directos, anio, 3 if muchos else 10)
            if not falta and muchos and lo_que_falta(ibi, anio, 5):
                falta = lo_que_falta(directos, anio, 1)
            cerca = [serie[a] for lado in cercanos(directos, anio) for a in lado]
            if falta and any(getattr(suyas, que) < 0.6 * median(getattr(v, que) for v in cerca) for que in ("casas", "vehiculos")):
                yield codigo, anio, falta


def en_otra_cuenta():
    """(municipio, año) en que al IBI le falta más de la mitad de lo de los años vecinos y ese dinero está de más en los otros impuestos
    directos: en 2016 Vélez-Málaga lo anotó como impuesto de vehículos."""
    for codigo, serie in resumen.items():
        orden = sorted(serie)
        for i, anio in enumerate(orden):
            vecinos = [serie[b] for b in orden[max(0, i - 2):i + 3] if b != anio]
            if len(vecinos) > 1:
                ibi, otros = median(v.ibi for v in vecinos), median(v.otros for v in vecinos)
                falta, sobra = ibi - serie[anio].ibi, serie[anio].otros - otros
                if falta > ibi / 2 and falta / 2 < sobra < 2 * falta:
                    yield codigo, anio


def dudar(ind, codigo, anio, motivo):
    dudas.append((ind, codigo, anio, motivo, "si" if gente[codigo, anio] > POCOS else "no"))


PROVINCIAS = regiones() | {"total nacional": "00"}
gente = personas("padron.csv")
resumen = defaultdict(dict)           # {municipio: {año: Cuentas}}
valores, oficiales, dudas = [], [], []
for anio in LIQUIDADOS:
    cubierta, sumado = defaultdict(int), defaultdict(float)   # {provincia: gente, e ingresos, de los que rindieron cuentas}
    for codigo, cuentas in liquidaciones(anio).items():
        habitantes, ingresos, ibi = gente[codigo, anio], suma(cuentas), suma(cuentas, IBI)
        if not habitantes:            # los municipios creados durante el año todavía no tienen población
            continue
        cubierta[codigo[:2]] += habitantes
        sumado[codigo[:2]] += ingresos
        directos = cuentas["1"] - cuentas["100"]
        resumen[codigo][anio] = Cuentas(*(x / habitantes for x in (
            suma(cuentas, FIJOS), ingresos, ibi, directos - ibi, suma(cuentas, IBI[:2]), cuentas[VEHICULOS], propio(cuentas))))
        valores += [(ind, codigo, anio, num, den) for ind, num, den in cifras(cuentas, habitantes) if den > 0]
        if -sum(min(0, cuentas[c]) for c in NO_FINANCIEROS) > sum(max(0, cuentas[c]) for c in NO_FINANCIEROS) / 4:
            dudas += [(ind, codigo, anio, "Anuló ingresos de otros años por más de la cuarta parte de lo que entró en ese", "si")
                      for ind in ("dinero", "propios")]
        elif cambio_propio(cuentas) > 0.1:
            dudas.append(("propios", codigo, anio, "Las devoluciones de otros años cambian el porcentaje en más de diez puntos", "si"))
        if not any(cuentas[c] > 0 for c in DE_OTROS):
            dudas += [(ind, codigo, anio, "Sin un euro del Estado, la comunidad ni la diputación, y todos reciben algo: no está en las cuentas", "si")
                      for ind in ("dinero", "propios")]
        if abs(directos) < habitantes:   # ni un euro por habitante de IBI, vehículos y actividades juntos
            dudar("propios", codigo, anio, "Sin impuestos directos, que son obligatorios: las cuentas de ese año no los traen")
        if ibi <= 0:
            dudas.append(("predial", codigo, anio, "Sin IBI, que es obligatorio en todos los municipios: quedó en otra cuenta o en otro año", "si"))
        elif codigo[:2] == "01" and ibi < cuentas[VEHICULOS]:
            dudas.append(("predial", codigo, anio, "Álava: el IBI está sumado con el impuesto de vehículos", "si"))

    libros = [(comunidad, region, cuentas) for comunidad in range(1, 20) for region, cuentas in totales(anio, comunidad).items()]
    comunes = sum(suma(cuentas) for comunidad, _, cuentas in libros if comunidad not in (CEUTA, MELILLA))
    assert abs(comunes - suma(totales(anio, 0)["00"])) < 1e5, f"{anio}: las provincias no suman el total de España"
    pais, habitantes = defaultdict(float), 0
    for comunidad, region, cuentas in libros:
        # El total vale si los que rindieron cuentas son la mitad de la gente y a los demás les estima, por persona, al menos la
        # mitad que a ellos, con medio punto de margen. En Gipuzkoa hay años en que apenas los cuenta.
        faltan = gente[region, anio] / max(cubierta[region], 1) - 1
        if faltan <= 1 and suma(cuentas) / sumado[region] - 1 > faltan / 2 - 0.005:
            oficiales += [(ind, region, anio, (100 if ind == "propios" else 1) * num / den, CONPREL.format(comunidad, anio, "Definitiva"))
                          for ind, num, den in cifras(cuentas, gente[region, anio]) if (ind, region) != ("predial", "01")]
            habitantes += gente[region, anio]
            for c, euros in cuentas.items():
                pais[c] += euros
        else:
            print(f"  {anio} {region}: sin total oficial")
    oficiales += [(ind, "00", anio, (100 if ind == "propios" else 1) * num / den, CONPREL.format(0, anio, "Definitiva"))
                  for ind, num, den in cifras(pais, habitantes)]
dudas += [(ind, *clave, "Faltan los impuestos o las transferencias de siempre: las cuentas de ese año están incompletas", "si")
          for *clave, falta_ibi in incompletas() for ind in FINANZAS if ind != "predial" or falta_ibi]
for *clave, falta in sin_impuestos():
    suyas = resumen[clave[0]][clave[1]]
    if falta > suyas.total / 4:
        dudas.append(("dinero", *clave, "Faltan impuestos directos: con los de siempre el total sería más de una cuarta parte mayor", "si"))
    if suyas.total + falta > 0 and suyas.total > 0 and (suyas.propios + falta) / (suyas.total + falta) - suyas.propios / suyas.total > 0.05:
        dudas.append(("propios", *clave, "Faltan impuestos directos: con los de siempre la parte propia subiría más de cinco puntos", "si"))
for clave in en_otra_cuenta():
    dudar("predial", *clave, "Le falta más de la mitad del IBI, y ese dinero está de más en los otros impuestos: se anotó en otra cuenta")
guardar("hacienda", valores, oficiales, dudas)
