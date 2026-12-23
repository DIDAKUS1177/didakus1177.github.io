"""Compara los datos con otra publicación oficial de cada fuente y escribe verificacion.md

Las segundas vistas son el geoportal y los libros por área del DANE, los conjuntos de internet fijo
del MinTIC y el libro del Ministerio de Educación. Las dos capas del geoportal (censo y marco
geoestadístico) se consultaron una vez, departamento por departamento, y se leen de
crudo/dane_geoportal/. Lo demás se baja si falta.
"""

import csv
import json
import re
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import educacion
import precios
from catalogo import CATALOGO
from comun import CRUDO, DANE, SALIDA, SOCRATA, UNIDOS, bajar, codigo, hoja

GEOPORTAL = "https://geoportal.dane.gov.co"
ARCGIS = f"{GEOPORTAL}/mparcgis/rest/services"
VISOR = f"{GEOPORTAL}/laboratorio/serviciosjson/visores/variables.php?codigo_subgrupo="
VISOR_VALOR = f"{VISOR}22701"
VISOR_POBREZA = f"{VISOR}00903&codigo_categoria=00903001&filtro_geografico=all"
VISOR_ALFABETISMO = f"{VISOR}01203&codigo_categoria=01203002&filtro_geografico=all"
POR_AREA = f"{DANE}/censo2018/proyecciones-de-poblacion/Municipal"
MUESTRA = ["11001", "05001", "27001", "44847", "50568", "15897"]
ESTE_ANIO = 2026  # en las proyecciones, el año que se muestra en las tablas cortas


# ---------------------------------------------------------------- utilidades


def tabla(archivo: str) -> list[dict]:
    with (SALIDA / archivo).open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def leer_json(ruta: Path):
    return json.loads(ruta.read_text(encoding="utf-8"))


def es(x, decimales: int = 0) -> str:
    """1234567.8 -> '1.234.567,8'"""
    return "sin dato" if x is None else f"{x:,.{decimales}f}".translate(str.maketrans(",.", ".,"))


def markdown(titulos: str, filas) -> list[str]:
    columnas = titulos.split("|")
    return [f"| {' | '.join(columnas)} |", f"|{' --- |' * len(columnas)}", *(f"| {' | '.join(map(str, f))} |" for f in filas), ""]


MUNICIPIOS = {m["codigo"]: m for m in tabla("municipios.csv")}
NOMBRE = {c: f"{m['nombre']} ({m['region_nombre']})" if c != "11001" else m["nombre"] for c, m in MUNICIPIOS.items()}
REGION = {m["region"]: m["region_nombre"] for m in MUNICIPIOS.values()} | {"00": "Colombia"}
FICHA = {f["id"]: f for f in CATALOGO}
VALORES = defaultdict(dict)  # {indicador: {(código, año): (num, den)}}
for v in tabla("valores.csv"):
    VALORES[v["indicador"]][v["codigo"], int(v["anio"])] = (float(v["num"]), float(v["den"]) if v["den"] else None)


def valor(indicador: str) -> dict:
    factor = FICHA[indicador]["factor"]
    return {k: num if den is None else num / den * factor for k, (num, den) in VALORES[indicador].items()}


def numerador(indicador: str, entre: float = 1) -> dict:
    return {k: num / entre for k, (num, _) in VALORES[indicador].items()}


# ---------------------------------------------------------------- segundas vistas


def poblacion_por_area() -> dict:
    libros = [
        ("DCD-area-proypoblacion-Mun-1985-1994.xlsx", "Municipal"),
        ("DCD-area-proypoblacion-Mun-1995-2004.xlsx", "Municipal"),
        ("DCD-area-proypoblacion-Mun-2005-2017_VP.xlsx", "NuevaMpal"),
        ("PPED-AreaMun-2018-2042_VP.xlsx", "PobMunicipalxÁrea"),
    ]
    total = defaultdict(int)
    for archivo, nombre in libros:
        for fila in hoja(bajar(f"{POR_AREA}/{archivo}", "dane_poblacion"), nombre):
            if str(fila[5]).strip() == "Total" and fila[6]:
                cod = next(c for x in (fila[2], fila[3]) if (c := codigo(x)))
                total[UNIDOS.get(cod, cod), int(fila[4])] += fila[6]
    return total


def valor_agregado_visor(nomenclatura: str) -> dict:
    filas = leer_json(bajar(VISOR_VALOR, "dane_geoportal", "valor_agregado_geovisor.json"))["resultado"]
    total = defaultdict(float)
    for f in filas:
        if f["IDT_NOMENCLATURA"] == nomenclatura:
            total[UNIDOS.get(f["CODIGO_F1"], f["CODIGO_F1"]), int(f["ANIO"][:4])] += float(f["VALOR"])
    return total


def censo_geoportal(si: str, *otras: str) -> dict:
    """{(código, 2018): [los que sí, el total]} de la capa municipal del censo."""
    suma = defaultdict(lambda: [0, 0])
    for f in leer_json(CRUDO / "dane_geoportal" / "censo_municipal_2018.json"):
        s = suma[UNIDOS.get(f["MPIO_CDPMP"], f["MPIO_CDPMP"]), 2018]
        s[0] += f[si]
        s[1] += f[si] + sum(f[o] for o in otras)
    return suma


def analfabetismo_visor() -> dict:
    """{(código, 2018): [no saben leer y escribir, personas de 15 años y más]}"""
    suma = defaultdict(lambda: [0, 0])
    for f in leer_json(bajar(VISOR_ALFABETISMO, "dane_geoportal", "alfabetismo_geovisor.json")):
        if f["CLASE"] == "0":
            s = suma[UNIDOS.get(f["CODIGO_F2"], f["CODIGO_F2"]), 2018]
            s[0] += int(f["VALOR"]) * (f["P_ALFABETA"] == "2")
            s[1] += int(f["VALOR"])
    return suma


def porcentaje(sumas: dict) -> dict:
    return {k: 100 * a / b for k, (a, b) in sumas.items()}


def pobreza_visor() -> dict:
    # Barrancominas no se compara: aquí está sumada con Mapiripana y el visor las trae aparte
    return {
        (f["CODIGO_F2"], 2018): float(f["IPM"].replace(",", "."))
        for f in leer_json(bajar(VISOR_POBREZA, "dane_geoportal", "ipm_geovisor.json"))
        if f["CLASE"] == "0" and f["IPM"] != "--" and f["CODIGO_F2"] not in (*UNIDOS, *UNIDOS.values())
    }


def internet_mintic() -> dict:
    """Accesos del cuarto trimestre en los dos conjuntos municipales del MinTIC."""
    clave = "anno,trimestre,cod_municipio"
    suma = {"$select": f"{clave},sum(no_de_accesos::number) as accesos", "$group": clave, "$order": clave, "$limit": 100000}
    antes = bajar(f"{SOCRATA}/n48w-gutb.json", "datosgov_internet", "municipal_hasta_2023T3.json", params=suma)
    despues = bajar(f"{SOCRATA}/tvzi-ba2g.json", "datosgov_internet", "municipal_2023T4_en_adelante.json", params={"$limit": 100000})
    return {
        (codigo(cod), int(f["anno"])): int(f.get("accesos") or f["accesos_fijos_internet"])
        for ruta in (antes, despues)
        for f in leer_json(ruta)
        if f["trimestre"] == "4" and (cod := f.get("cod_municipio") or f.get("codigo_dane_municipio"))
    }


def cobertura_ministerio() -> dict:
    return {
        (cod, int(fila[3])): 100 * fila[7]
        for fila in hoja(bajar(educacion.MUNICIPIOS, "men_cobertura"), "7COB NETA")
        if (cod := codigo(fila[2])) and isinstance(fila[7], float) and cod not in (*UNIDOS, *UNIDOS.values())
    }


def vistas():
    """(título, lo mío, lo otro, tolerancia, decimales, de dónde sale lo otro, nota)"""
    censo = f"{ARCGIS}/MGN2018/Serv_CapaMunicipiosInt_2018/MapServer/0"
    visor, especiales = analfabetismo_visor(), censo_geoportal("STPERSON_L")
    caben = sum(0 <= visor[k][1] - den <= especiales[k][0] for k, (_, den) in VALORES["analfabetismo"].items())
    yield (
        "Población total (habitantes)", valor("poblacion"), poblacion_por_area(), 0, 0,
        f"libros de población por área del DANE, {POR_AREA}/PPED-AreaMun-2018-2042_VP.xlsx y los tres anteriores",
        "Por edades no hay otra tabla municipal del DANE. Las edades suman el total en todas las filas y se comparan más abajo por departamento.",
    )
    yield (
        "Valor agregado total (miles de millones de pesos)", numerador("valor_agregado", 1000), valor_agregado_visor("21"), 0.001, 1,
        f"visor del geoportal del DANE, {VISOR_VALOR}", "",
    )
    yield (
        "Valor agregado de agricultura y minería (miles de millones de pesos)", numerador("primarias", 1000), valor_agregado_visor("18"), 0.001, 1,
        f"el mismo visor, {VISOR_VALOR}", "",
    )
    yield "Viviendas con acueducto (%)", valor("agua"), porcentaje(censo_geoportal("STP19_ACU1", "STP19_ACU2")), 1e-6, 2, f"capa municipal del censo en el geoportal, {censo}", ""
    yield "Viviendas con internet (%)", valor("internet"), porcentaje(censo_geoportal("STP19_INT1", "STP19_INT2", "STP19_INT9")), 1e-6, 2, f"la misma capa, {censo}", ""
    yield (
        "Analfabetismo (%)", valor("analfabetismo"), porcentaje(visor), 0.05, 2,
        f"visor del geoportal, {VISOR_ALFABETISMO}",
        "No tienen que ser iguales: el visor cuenta también a quienes viven en cárceles, cuarteles, internados y hospitales, y el cuadro 16P solo a los hogares particulares. "
        f"En {es(caben)} de {es(len(visor))} municipios las personas que tiene de más el visor caben en las que el censo encontró en esos lugares.",
    )
    yield (
        "Pobreza multidimensional (%)", valor("pobreza"), pobreza_visor(), 0.001, 1,
        f"visor del geoportal, {VISOR_POBREZA}", "",
    )
    mintic, crc = internet_mintic(), numerador("internet_fijo")
    en_2022 = [mintic[k] == crc[k] for k in mintic if k[1] == 2022 and k in crc]
    yield (
        "Accesos fijos a internet en el cuarto trimestre", crc, mintic, 0, 0,
        f"los dos conjuntos municipales del MinTIC, {SOCRATA}/n48w-gutb.json hasta 2022 y {SOCRATA}/tvzi-ba2g.json desde 2023",
        f"En 2022 solo son iguales {es(sum(en_2022))} de {es(len(en_2022))}: el conjunto del MinTIC que llega hasta 2023 no cambia desde febrero de 2024 y el archivo de la CRC es de diciembre de 2026.",
    )
    yield (
        "Cobertura neta en media (%)", valor("cobertura_media"), cobertura_ministerio(), 0.001, 2,
        f"Cobertura en cifras 2025 del Ministerio de Educación, {educacion.MUNICIPIOS}", "",
    )


# ---------------------------------------------------------------- secciones


def seccion_municipios() -> list[str]:
    otra = {f["MPIO_CDPMP"]: f for f in leer_json(CRUDO / "dane_geoportal" / "mgn2025_municipios_sin_geometria.json")}
    tipos = {"MUNICIPIO": "municipio", "ÁREA NO MUNICIPALIZADA": "area no municipalizada", "ISLA": "isla"}
    iguales = sum(tipos.get(otra[c]["MPIO_TIPO"].upper()) == m["tipo"] for c, m in MUNICIPIOS.items() if c in otra)
    distintos = [f"{c} {m['nombre']} / {otra[c]['MPIO_CNMBRE'].title()}" for c, m in MUNICIPIOS.items() if c in otra and m["nombre"].upper() != otra[c]["MPIO_CNMBRE"].upper()]
    cuenta = Counter(m["tipo"] for m in MUNICIPIOS.values())
    return [
        "## Lista de municipios",
        "",
        "Los códigos, los nombres y las coordenadas de las cabeceras son los de DIVIPOLA en datos.gov.co (https://www.datos.gov.co/d/gdxc-w37w, edición del 24 de enero de 2025, licencia CC BY-SA 4.0).",
        "",
        f"{es(len(MUNICIPIOS))} códigos: {es(cuenta['municipio'])} municipios, {cuenta['area no municipalizada']} áreas no municipalizadas y {cuenta['isla']} isla (San Andrés). "
        f"Son los mismos {es(len(otra))} del Marco Geoestadístico Nacional 2025 del DANE ({'ninguno sobra ni falta' if set(otra) == set(MUNICIPIOS) else 'OJO: no coinciden'}) y el tipo coincide en {es(iguales)}.",
        f"Los nombres solo cambian en {len(distintos)}: {', '.join(distintos)}.",
        "Bogotá aparece una vez, como 11001 en el departamento 11.",
        "",
        "La columna `altitud` está vacía. El DANE la publica en la capa de zona urbana del Marco Geoestadístico Nacional 2025 (campo `ZU_NALTD`), pero el cortafuegos de su geoportal bloqueó la consulta y no se insistió. Se puede tomar de la descarga completa del marco.",
        "",
    ]


def seccion_vistas() -> list[str]:
    lineas = ["## Comparación con una segunda publicación oficial", "", "Se comparan todos los municipios que están en las dos partes. La tabla muestra seis en el último año común, o en 2026 si hay proyecciones.", ""]
    for titulo, mio, otro, tolerancia, decimales, fuente, nota in vistas():
        comunes = sorted(set(mio) & set(otro), key=lambda k: abs(mio[k] - otro[k]))
        diferencias = [abs(mio[k] - otro[k]) for k in comunes]
        iguales, peor = sum(d <= tolerancia for d in diferencias), comunes[-1]
        primero, ultimo = min(a for _, a in comunes), max(a for _, a in comunes)
        anio = min(ultimo, ESTE_ANIO)
        texto = "Iguales" if tolerancia < 0.05 else f"A {es(tolerancia, 2)} puntos o menos"
        texto += f" en {es(iguales)} de {es(len(comunes))} " + (f"casos, de {primero} a {ultimo}." if ultimo > primero else f"municipios ({ultimo}).")
        if iguales < len(comunes):
            d = max(decimales, 2) if decimales else 0
            texto += f" Diferencia mediana de {es(statistics.median(diferencias), d)} y máxima de {es(diferencias[-1], d)}, en {NOMBRE[peor[0]]} en {peor[1]}."
        lineas += [f"### {titulo}", "", f"Segunda vista: {fuente}.", "", " ".join(filter(None, [texto, nota])), ""]
        lineas += markdown(
            f"Municipio|Aquí ({anio})|Segunda vista",
            [(NOMBRE[c], es(mio.get((c, anio)), decimales), es(otro.get((c, anio)), decimales)) for c in MUESTRA],
        )
    return lineas


def seccion_sumas() -> list[str]:
    suma = defaultdict(lambda: [0, 0])
    for indicador, datos in VALORES.items():
        for (cod, anio), (num, den) in datos.items():
            for region in (cod[:2], "00"):
                s = suma[indicador, region, anio]
                s[0] += num
                s[1] += den or 0
    por_indicador = defaultdict(list)
    for o in tabla("oficiales.csv"):
        clave = o["indicador"], o["region"], int(o["anio"])
        if clave in suma:
            num, den = suma[clave]
            mio = num / den * FICHA[o["indicador"]]["factor"] if den else num
            por_indicador[o["indicador"], o["nivel"]].append((abs(mio - float(o["valor"])), clave, mio, float(o["valor"])))
    filas = []
    for (indicador, nivel), casos in por_indicador.items():
        margen = 0.5 if FICHA[indicador]["tipo"] == "conteo" else 0.001
        peor, (_, region, anio), mio, oficial = max(casos)
        d = 0 if FICHA[indicador]["tipo"] == "conteo" else 3
        donde = f"{es(peor, d)} ({REGION[region]}, {anio}: {es(mio, d)} y {es(oficial, d)})" if peor > margen else "ninguna"
        filas.append((f"`{indicador}`", nivel if nivel == "departamento" else "país", es(len(casos)), es(sum(c[0] <= margen for c in casos)), donde))
    nacional = [
        (f"`{i}`", anio, es(mio, 2 if FICHA[i]["tipo"] == "razon" else 0), es(oficial, 2 if FICHA[i]["tipo"] == "razon" else 0))
        for (i, nivel), casos in por_indicador.items()
        if nivel == "pais"
        for _, (_, _, anio), mio, oficial in [max((c for c in casos if c[1][2] <= ESTE_ANIO), key=lambda c: c[1][2])]
    ]
    mintic = [f for f in leer_json(CRUDO / "datosgov_internet" / "departamental_2023T4_en_adelante.json") if f["trimestre"] == "4"]
    accesos = [suma["internet_fijo", codigo(f["codigo_dane_departamento"], 2), int(f["anno"])][0] / int(f["accesos_fijos_internet"]) for f in mintic]
    return [
        "## Sumas por departamento y por país frente a las cifras oficiales",
        "",
        "Cada agregado es la suma de los numeradores dividida entre la suma de los denominadores. Se considera igual si la diferencia es de 0,001 o menos (en población, de media persona).",
        "",
        *markdown("Indicador|Nivel|Cifras oficiales|Iguales|Mayor diferencia (aquí y oficial)", filas),
        "El último año de cada total nacional (2026 en las proyecciones):",
        "",
        *markdown("Indicador|Año|Aquí|Oficial", nacional),
        "Para leer la tabla:",
        "",
        "- El DANE publica el valor agregado y la población de cada departamento, no la división. En `valor_agregado` y `primarias` la cifra oficial se calculó con esas dos tablas publicadas. En los indicadores del censo, con los conteos de los cuadros departamentales.",
        f"- `internet_fijo` no puede ser igual: el MinTIC divide entre una proyección de población anterior. Los accesos coinciden en {accesos.count(1)} de {len(accesos)} casos y en los demás la diferencia no pasa de {es(max(abs(100 * a - 100) for a in accesos), 1)} %.",
        "- En `cobertura_media` solo cambian Amazonas, Guainía y Vaupés, y con ellos el total del país. En La Victoria, La Guadalupe y Papunahua los datos abiertos no traen estudiantes de esas edades algunos años, así que aquí no tienen dato. El ministerio sí cuenta a sus jóvenes en el total.",
        "- `pobreza` no tiene cifra oficial departamental ni nacional: el DANE solo publica esta medida por municipio.",
        "",
    ]


def seccion_sospechosas() -> list[str]:
    # Un grupo por indicador y motivo, sin mirar las cifras que lleva el texto
    grupos = defaultdict(list)
    for s in tabla("sospechosas.csv"):
        grupos[s["indicador"], re.sub(r"[\d.,]+", "", s["motivo"])].append(s)
    lineas = [
        "## Valores poco creíbles",
        "",
        "Están completos en `sospechosas.csv` y siguen en `valores.csv`. Un valor marcado puede ser cierto: quiere decir que conviene revisarlo antes de usarlo.",
        "",
    ]
    filas = []
    for (indicador, _), lista in grupos.items():
        s = max(lista, key=lambda s: float(s["num"]))
        filas.append((f"`{indicador}`", len(lista), f"{NOMBRE[s['codigo']]}, {s['anio']}: {s['motivo']}"))
    return [*lineas, *markdown("Indicador|Marcados|Ejemplo", filas)]


def seccion_precios() -> list[str]:
    serie, empalme = precios.serie(), precios.empalme()
    publicada = {}
    for url in ("investigaciones/boletines/ipc/anexo_ipc_dic22.xlsx", "operaciones/IPC/anex-IPC-dic2023.xlsx", "operaciones/IPC/dic2024/anex-IPC-dic2024.xlsx"):
        anuales = [(int(f[i]), f[i + 3]) for f in hoja(bajar(f"{DANE}/{url}", "ipc"), "1") for i in range(len(f) - 3) if isinstance(f[i], float) and f[i] > 2000]
        anio, inflacion = max(anuales)
        publicada[anio] = inflacion, f"{DANE}/{url}"
    meses = Counter(anio for anio, _ in serie)
    completos = all(meses[anio] == 12 for anio in precios.ANIOS)
    mensual, metodo = [], []
    for mes in range(1, 13):
        for anio, (variacion, doce) in precios.variaciones(mes).items():
            antes = (anio, mes - 1) if mes > 1 else (anio - 1, 12)
            if 2000 <= anio <= 2002 and antes in serie:
                mensual.append(abs(100 * (serie[anio, mes] / serie[antes] - 1) - variacion))
            if 2004 <= anio <= 2006:
                metodo.append(100 * abs(empalme[anio, mes] / (1 + doce / 100) / empalme[anio - 1, mes] - 1))
    return [
        "## Índice de precios (`precios.csv`)",
        "",
        f"Promedio de los doce meses del índice total nacional del DANE, con diciembre de 2018 = 100. {'Están los 12 meses de cada año, de 2000 a 2025.' if completos else 'OJO: faltan meses.'}",
        "",
        "Variación de diciembre a diciembre frente a la inflación anual que publicó el DANE al cierre de cada año:",
        "",
        *markdown("Año|Con el índice|Publicada|Boletín", [(a, f"{es(100 * (serie[a, 12] / serie[a - 1, 12] - 1), 2)} %", f"{es(i, 2)} %", u) for a, (i, u) in sorted(publicada.items())]),
        "La serie de empalme del DANE empieza en enero de 2003. Los años 2000, 2001 y 2002 se calcularon hacia atrás con la variación de doce meses que el DANE publicó en el Anexo 1 de sus boletines de octubre de 2006 a septiembre de 2007. "
        f"Con ese cálculo, la variación mensual queda a {es(max(mensual), 2)} puntos o menos de la publicada en los {len(mensual)} meses que se pueden comparar. El mismo método, probado en 2003, 2004 y 2005, donde el índice sí se conoce, se equivoca como máximo en {es(max(metodo), 2)} %.",
        "",
    ]


def seccion_por_anio() -> list[str]:
    lineas = ["## Municipios con dato, mínimo, mediana y máximo por año", "", "Cuentan los municipios, las áreas no municipalizadas y San Andrés.", ""]
    for ficha in CATALOGO:
        datos, anios = valor(ficha["id"]), defaultdict(list)
        for (cod, anio), x in datos.items():
            anios[anio].append((x, cod))
        d = 0 if ficha["tipo"] == "conteo" else 2
        filas = []
        for anio, lista in sorted(anios.items()):
            (menor, a), (mayor, b) = min(lista), max(lista)
            filas.append((anio, es(len(lista)), f"{es(menor, d)} · {NOMBRE[a]}", es(statistics.median(x for x, _ in lista), d), f"{es(mayor, d)} · {NOMBRE[b]}"))
        lineas += [f"### `{ficha['id']}`: {ficha['nombre_es'].lower()} ({ficha['unidad_es']})", "", *markdown("Año|Municipios|Mínimo|Mediana|Máximo", filas)]
    return lineas


def main() -> None:
    lineas = [
        "# Verificación de los datos municipales de Colombia",
        "",
        "Este archivo lo escribe `verificar.py` a partir de las tablas finales y de los archivos originales.",
        "",
        *seccion_municipios(),
        *seccion_vistas(),
        *seccion_sumas(),
        *seccion_precios(),
        *seccion_sospechosas(),
        *seccion_por_anio(),
    ]
    (SALIDA / "verificacion.md").write_text("\n".join(lineas), encoding="utf-8", newline="\n")
    print(f"verificacion.md: {len(lineas)} líneas")


if __name__ == "__main__":
    main()
