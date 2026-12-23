"""Baja una sola vez todos los archivos oficiales y los descomprime, cada uno en su carpeta."""
import sys
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CRUDO, INEGI, descargar

ESTADOS = ("nac ags bc bcs camp coah col chis chih cdmx dgo gto gro hgo jal mex mich mor nay nl oax "
           "pue qro qroo slp sin son tab tamps tlax ver yuc zac").split()
CONAPO = "https://conapo.segob.gob.mx/work/models/CONAPO/pry23"
CONEVAL = "https://www.coneval.org.mx/Medicion/Documents/Pobreza_municipal/2020"
# Cuadros completos de Banxico, del 1 de enero de 2013 al trimestre más reciente.
BANXICO = ("https://www.banxico.org.mx/SieInternet/consultarDirectorioInternetAction.do?sector=1"
           "&accion=consultarCuadro&idCuadro={}&locale=es&formatoXLS.x=1"
           "&fechaInicio=1357020000000&fechaFin=1782885600000")

ZIPS = {
    "ageeml/catun": f"{INEGI}/app/ageeml/catun_localidad.zip",
    "censo2020/iter": f"{INEGI}/programas/ccpv/2020/datosabiertos/iter/iter_00_cpv2020_csv.zip",
    "eic2025/105": f"{INEGI}/programas/eic/2025/datosabiertos/conjunto_de_datos_eic2025_105_csv.zip",
    "efipem/municipal": f"{INEGI}/programas/finanzas/datosabiertos/conjunto_de_datos_efipem_municipal_csv.zip",
    "efipem/cdmx": f"{INEGI}/programas/finanzas/datosabiertos/conjunto_de_datos_efipem_cdmx_csv.zip",
    "coneval/concentrado": f"{CONEVAL}/Concentrado_indicadores_de_pobreza_2020.zip",
    "conapo/00_Republica_mexicana": f"{CONAPO}/DBMun/00_Republica_mexicana.zip",
    "conapo/estatal": f"{CONAPO}/DB/ConDem50a19_ProyPob20a70.zip",
    "inpc/mensual": f"{INEGI}/programas/inpc/2018a/datosabiertos/conjunto_de_datos_inpc_indicador_mensual_csv.zip",
}
for anio in (2020, 2022, 2024):
    ZIPS[f"icmm/{anio}"] = f"{INEGI}/investigacion/icmm/datosabiertos/conjunto_de_datos_icmm_{anio}_csv.zip"

for carpeta, url in ZIPS.items():
    destino = CRUDO / carpeta
    archivo = descargar(url, destino.parent / url.rsplit("/", 1)[1])
    if not destino.exists():
        zipfile.ZipFile(archivo).extractall(destino)

# Los Censos Económicos (165 archivos) se leen directamente del zip.
for edicion in (2004, 2009, 2014, 2019, 2024):
    for e in ESTADOS:
        nombre = f"conjunto_de_datos_ce_{e}_{edicion}_csv.zip"
        descargar(f"{INEGI}/programas/ce/2024/datosabiertos/{nombre}", CRUDO / "censos_economicos" / str(edicion) / nombre)

for cuadro in ("CE166", "CE100"):  # remesas por municipio y por estado
    descargar(BANXICO.format(cuadro), CRUDO / "banxico" / f"{cuadro}.xlsx")
for e in range(1, 33):  # cabecera de cada municipio y conteos del Censo 2020 (servicio web del INEGI)
    descargar(f"https://gaia.inegi.org.mx/wscatgeo/v2/mgem/{e:02d}", CRUDO / "gaia" / f"mgem_{e:02d}.json")
print("Descargas completas")
