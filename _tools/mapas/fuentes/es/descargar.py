"""Baja una sola vez los archivos oficiales que tienen dirección propia (unos 1,7 GB).

Las alteraciones de los municipios salen de una consulta y las baja alteraciones.py.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import INE, descargar

# Recintos municipales, y núcleos de población para ubicar cada capital: la consulta da diez mil por pedido
IGN = "https://centrodedescargas.cnig.es/CentroDescargas/documentos/atom/au/lineas_limite_gml.zip"
NUCLEOS = "https://api-features.ign.es/collections/{}/items?f=json&skipGeometry=true&limit=10000&offset={}"
# Tablas del INE en formato PC-Axis, por número
TABLAS = {
    "población de derecho de 1986 a 1995, por provincias y por municipios": range(3091, 3144),
    "cifras oficiales de población, por provincias": (2852,),
    "Padrón continuo y Censo anual, por edad y por país de nacimiento": (33570, 33573, 68536),
    "Atlas de renta, por municipios": (30824, 30829, 30832),
    "Atlas de renta, por provincias": (53689, 53694, 53776),
    "nivel de estudios y ocupados por actividad, del Censo anual": (66600, 66620, 66623, 69962, 69992, 70002),
    "viviendas turísticas: número por municipios y provincias, y porcentaje por provincias": (39363, 39364, 39365),
    "Índice de Precios de Consumo, medias anuales": (50934,),
}
SEPE = "https://sede.sepe.gob.es/es/portaltrabaja/resources/sede/datos_abiertos/datos/Paro_por_municipios_"
PARO = [f"{a}_csv.csv" for a in range(2006, 2026) if a != 2013]
PARO += ["primer_semestre_2013_xls.xls", "segundo_semestre_2013_xls.xls"]  # el CSV de 2013 solo llega a abril
# Paro registrado por provincias, media anual: un anuario de cada dos, porque cada uno trae su año y el anterior
MITES = "https://www.mites.gob.es/"
ANUARIOS = {2007: "estadisticas/ANUARIO2007/MLR/mlr27.xls", 2009: "estadisticas/ANUARIO2009/MLR/mlr26.xls",
            2011: "estadisticas/ANUARIO2011/MLR/mlr31.xls", 2013: "estadisticas/ANUARIO2013/MLR/mlr33.xls"}
ANUARIOS |= {a: f"ficheros/ministerio/estadisticas/anuarios/{a}/MLR/MLR.{'xlsx' if a > 2021 else 'xls'}" for a in range(2015, 2026, 2)}
COBERTURA = ("https://conectemos.digital.gob.es/content/dam/seteleco-portal-connect/resources/excel/informacion-de-cobertura/"
             "Cobertura_Banda_Ancha_Esp_2021-2025.xlsx")
# Deuda viva de los ayuntamientos a 31 de diciembre: cada año, con su propio nombre
HACIENDA = "https://www.hacienda.gob.es/"
DEUDA = {
    2008: "sgfal/oficina%20virtual%20entidades%20locales/deuda_aytos_2008_con_poblacion.xls",
    2009: "sgfal/oficina%20virtual%20entidades%20locales/deuda_aytos_2009.xls",
    2010: "sgfal/dgcfel/deudaviva/deudavivaayuntamientos2010.xls",
    2011: "sgfal/dgcfel/deudaviva/deudavivaayuntamientos2011.xls",
    2012: "sgfal/dgcfel/deudaviva/deudavivaayuntamientos2012.xls",
    2013: "sgfal/dgcfel/deudaviva/deuda%20viva%20ayuntamientos%202013_v20140709.xls",
    2014: "sgfal/dgcfel/deudaviva/deuda%20viva%20ayuntamientos%202014__ovel_20150630.xls",
    2015: "sgfal/dgcfel/deudaviva/deuda%20viva%20ayuntamientos%202015__ovel_20160506.xls",
} | {anio: f"cdi/sist%20financiacion%20y%20deuda/informacioneells/{anio}/{archivo}" for anio, archivo in {
    2016: "deuda_viva_ayuntamientos_2016__ovel_20170630.xlsx", 2017: "deuda%20viva%20ayuntamientos%20201712.xls",
    2018: "deuda_viva_ayuntamientos_20181231.xls", 2019: "deuda_viva_ayuntamientos_20191231.xls",
    2020: "deuda-viva-ayuntamientos-20201231.xls", 2021: "deuda-viva-ayuntamientos-20211231.xlsx",
    2022: "deuda-viva-ayuntamientos-202212.xlsx", 2023: "deuda-viva-ayuntamientos-202312.xlsx",
    2024: "deuda-viva-ayuntamientos-202412.xlsx", 2025: "deuda-viva-ayuntamientos-202512.xlsx"}.items()}
# Liquidaciones de los presupuestos: una base Access por año con cada ayuntamiento, y un libro por comunidad con los totales
# de cada provincia (0 es el país). Desde 2010, cuando entró la clasificación de cuentas vigente.
LIQUIDADOS = range(2010, 2025)
CONPREL = ("https://serviciostelematicosext.hacienda.gob.es/SGFAL/CONPREL/Consulta/DescargaFichero"
           "?CCAA={}&TipoDato=Liquidaciones&Ejercicio={}&TipoPublicacion={}")

if __name__ == "__main__":
    descargar(IGN, "limites/lineas_limite_gml.zip")
    for desde in range(0, 40000, 10000):
        descargar(NUCLEOS.format("nuc", desde), f"ign/nuc_{desde}.json")
    descargar(NUCLEOS.format("opob", 0) + "&capital=000100", "ign/opob_0.json")   # ayuntamientos que no están en un núcleo
    for archivo in ("diccionario26.xlsx", "codmun_anual.htm"):   # relación de municipios y cambios de nombre
        descargar(f"{INE}/daco/daco42/codmun/{archivo}", f"ine/{archivo}")
    for numeros in TABLAS.values():
        for t in numeros:
            descargar(f"{INE}/jaxiT3/files/t/es/px/{t}.px?nocab=1", f"ine/{t}.px")
    descargar(f"{INE}/pob_xls/pobmun.zip", "ine/pobmun.zip")
    for archivo in PARO:
        descargar(SEPE + archivo, f"sepe/paro_{archivo}")
    for anio, ruta in ANUARIOS.items():
        descargar(MITES + ruta, f"mites/anuario_{anio}.{ruta.rsplit('.')[-1]}")
    descargar(COBERTURA, "digital/cobertura_2021_2025.xlsx")
    descargar(f"{INE}/jaxi/files/tpx/es/px/59525.px", "ine/59525.px")   # viviendas del Censo 2021, por municipios
    for anio, ruta in DEUDA.items():
        descargar(HACIENDA + ruta, f"hacienda/deuda_{anio}.{ruta.rsplit('.')[-1]}")
    for anio in LIQUIDADOS:
        descargar(CONPREL.format("", anio, "Access"), f"hacienda/liquidaciones_{anio}.zip", espera=1800)
        for comunidad in range(20):
            descargar(CONPREL.format(comunidad, anio, "Definitiva"), f"hacienda/agregados/{anio}_{comunidad:02d}.xls")
    print("Descargas completas")
