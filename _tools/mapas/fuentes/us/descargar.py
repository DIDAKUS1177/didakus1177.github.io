"""Baja una sola vez todos los archivos oficiales, menos los de los límites (los baja condados.py)."""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import CENSUS, CRUDO, descargar

ESTADOS = {  # como se llaman sus carpetas en la encuesta de 2009 y 2014
    "Alabama": "al", "Alaska": "ak", "Arizona": "az", "Arkansas": "ar", "California": "ca", "Colorado": "co",
    "Connecticut": "ct", "Delaware": "de", "DistrictOfColumbia": "dc", "Florida": "fl", "Georgia": "ga", "Hawaii": "hi",
    "Idaho": "id", "Illinois": "il", "Indiana": "in", "Iowa": "ia", "Kansas": "ks", "Kentucky": "ky", "Louisiana": "la",
    "Maine": "me", "Maryland": "md", "Massachusetts": "ma", "Michigan": "mi", "Minnesota": "mn", "Mississippi": "ms",
    "Missouri": "mo", "Montana": "mt", "Nebraska": "ne", "Nevada": "nv", "NewHampshire": "nh", "NewJersey": "nj",
    "NewMexico": "nm", "NewYork": "ny", "NorthCarolina": "nc", "NorthDakota": "nd", "Ohio": "oh", "Oklahoma": "ok",
    "Oregon": "or", "Pennsylvania": "pa", "RhodeIsland": "ri", "SouthCarolina": "sc", "SouthDakota": "sd",
    "Tennessee": "tn", "Texas": "tx", "Utah": "ut", "Vermont": "vt", "Virginia": "va", "Washington": "wa",
    "WestVirginia": "wv", "Wisconsin": "wi", "Wyoming": "wy",
}
POBLACION = f"{CENSUS}/programs-surveys/popest"
ACS = f"{CENSUS}/programs-surveys/acs/summary_file"
GOBIERNOS = f"{CENSUS}/programs-surveys/gov-finances"
COMPENDIO = f"{CENSUS}/library/publications/2011/compendia/usa-counties/zip"

lista = []  # (carpeta, dirección)
for ruta in ("tables/1900-1980/counties/asrh/co-asr-7079.csv", "tables/1900-1980/state/asrh/pe-19.csv",
             "tables/1900-1980/counties/totals/e7079co.txt", "tables/1980-1990/counties/totals/e8089co.txt",
             "tables/1980-1990/state/asrh/s5yr8090.txt",
             *(f"tables/1980-1990/counties/asrh/pe-02-{a}.csv" for a in range(1980, 1990)),
             *(f"tables/1990-2000/intercensal/st-co/stch-icen{a}.txt" for a in range(1990, 2000)),
             "tables/1990-2000/intercensal/st-co/co-est2001-12-00.pdf",  # se leyó a mano: está en verificacion.md
             "datasets/2000-2010/intercensal/county/co-est00int-agesex-5yr.csv",
             "datasets/2000-2010/intercensal/county/co-est00int-sexracehisp.csv",
             "datasets/2000-2010/intercensal/county/co-est00int-tot.csv",
             "datasets/2000-2010/intercensal/cities/sub-est00int.csv",
             "datasets/2000-2010/intercensal/state/st-est00int-alldata.csv",
             "datasets/2010-2020/intercensal/county/asrh/cc-est2020int-agesex-all.csv",
             "datasets/2010-2020/intercensal/county/asrh/cc-est2020int-alldata.csv",
             "datasets/2010-2020/intercensal/cities/sub-est2020int.csv",
             "datasets/2010-2020/intercensal/state/asrh/sc-est2020int-alldata6.csv",
             "datasets/2020-2025/counties/asrh/cc-est2025-agesex-all.csv",
             "datasets/2020-2025/counties/asrh/cc-est2025-alldata.csv",
             "datasets/2020-2025/counties/totals/co-est2025-alldata.csv",
             "datasets/2020-2025/state/asrh/sc-est2025-alldata6.csv"):
    lista.append(("poblacion", f"{POBLACION}/{ruta}"))

# Encuesta sobre la Comunidad: un archivo por cuadro desde 2019; antes, un archivo por estado y grupo de cuadros
for tabla in ("b05002", "b15003", "b23025", "b25003", "b25077", "b28002"):
    lista += [("acs/2024", f"{ACS}/2024/table-based-SF/data/5YRData/acsdt5y2024-{tabla}.dat"),
              ("acs/2019", f"{ACS}/2019/prototype/5YRData/acsdt5y2019-{tabla}.dat")]
lista.append(("acs/2014", f"{ACS}/2014/data/5_year_entire_sf/2014_ACS_Geography_Files.zip"))
for anio, grupos in ((2009, (17, 40, 96, 100)), (2014, (8, 42, 78, 102, 105))):
    for estado, sigla in {**ESTADOS, "UnitedStates": "us"}.items():
        if anio == 2009:
            estado = estado.replace("Of", "of")
        carpeta = f"{ACS}/{anio}/data/5_year_seq_by_state/{estado}/All_Geographies_Not_Tracts_Block_Groups"
        if anio == 2009:
            lista.append(("acs/2009", f"{carpeta}/g20095{sigla}.txt"))
        for grupo in grupos[-1:] if sigla == "us" else grupos:  # del país solo hace falta la mediana: lo demás se suma
            lista.append((f"acs/{anio}", f"{carpeta}/{anio}5{sigla}{grupo:04d}000.zip"))

for anio in range(2006, 2026):
    lista.append(("saipe", f"{CENSUS}/programs-surveys/saipe/datasets/{anio}/{anio}-state-and-county/est{anio % 100:02d}all.txt"))
for anio in range(2008, 2025):
    lista.append(("sahie", f"{CENSUS}/programs-surveys/sahie/datasets/time-series/estimates-acs/sahie-{anio}-csv.zip"))
for tabla in ("CAINC1", "CAGDP1"):
    lista.append(("bea", f"https://apps.bea.gov/regional/zip/{tabla}.zip"))
for ruta in ("datasets/historical/county_area_finances_2007.zip", "datasets/historical/county_area_finances_2012.zip",
             "tables/2012/summary-tables/2012_Individual_Unit_file.zip", "tables/2017/2017_Individual_Unit_File.zip",
             "tables/2022/2022_Individual_Unit_File.zip", "tables/2012/summary-tables/12slsstab1a.xlsx",
             "tables/2012/summary-tables/12slsstab1b.xlsx", "tables/2017/17slsstab1.xlsx", "tables/2022/22slsstab1.xlsx"):
    lista.append(("gobiernos", f"{GOBIERNOS}/{ruta}"))
for grupo in ("EDU", "POP", "LOG", "Ref"):  # Ref explica las claves y las marcas de los otros
    lista.append(("compendio", f"{COMPENDIO}/{grupo}.zip"))

with ThreadPoolExecutor(3) as hilos:
    hechas = list(hilos.map(lambda x: descargar(x[1], CRUDO / x[0] / x[1].rsplit("/", 1)[1]), lista))
print("Descargas completas:", len(hechas))
