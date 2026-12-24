"""municipios.csv: los 8.132 municipios que hay a 1 de enero de 2026, con las coordenadas de su capital.

Códigos y nombres: relación de municipios del INE, con los cambios de nombre de 2026.
Capital: poblaciones del IGN; su último dato de cada municipio es el núcleo donde está el ayuntamiento.
Superficie: recintos municipales del IGN, sin los territorios comunes (limites.py).
"""
import csv
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shapely
from comun import CRUDO, PARTES, RAIZ, escribir
from python_calamine import CalamineWorkbook

# Provincia: nombre para rótulos, y en inglés cuando cambia
PROVINCIAS = dict(p.split(" ", 1) for p in """01 Álava;02 Albacete;03 Alicante;04 Almería;05 Ávila;06 Badajoz
07 Baleares|Balearic Islands;08 Barcelona;09 Burgos;10 Cáceres;11 Cádiz;12 Castellón;13 Ciudad Real;14 Córdoba;15 A Coruña
16 Cuenca;17 Girona;18 Granada;19 Guadalajara;20 Gipuzkoa;21 Huelva;22 Huesca;23 Jaén;24 León;25 Lleida;26 La Rioja;27 Lugo
28 Madrid;29 Málaga;30 Murcia;31 Navarra|Navarre;32 Ourense;33 Asturias;34 Palencia;35 Las Palmas;36 Pontevedra;37 Salamanca
38 Santa Cruz de Tenerife;39 Cantabria;40 Segovia;41 Sevilla|Seville;42 Soria;43 Tarragona;44 Teruel;45 Toledo;46 Valencia
47 Valladolid;48 Bizkaia|Biscay;49 Zamora;50 Zaragoza;51 Ceuta;52 Melilla""".replace("\n", ";").split(";"))
COMUNIDADES = dict(c.split(" ", 1) for c in """01 Andalucía|Andalusia;02 Aragón|Aragon;03 Asturias;04 Baleares|Balearic Islands
05 Canarias|Canary Islands;06 Cantabria;07 Castilla y León|Castile and León;08 Castilla-La Mancha;09 Cataluña|Catalonia
10 Comunidad Valenciana|Valencian Community;11 Extremadura;12 Galicia;13 Comunidad de Madrid|Community of Madrid
14 Región de Murcia|Region of Murcia;15 Navarra|Navarre;16 País Vasco|Basque Country;17 La Rioja;18 Ceuta;19 Melilla"""
                   .replace("\n", ";").split(";"))
ARTICULOS = "el la los las l' els les es sa a o as os".split()
# Los nombres que no caben en un rótulo: la mitad en castellano de los dobles y la forma corta de los demás
CORTOS = {
    "01057": "Villabuena de Álava", "03042": "Benitachell", "03051": "Campo de Mirra", "03077": "Hondón de las Nieves",
    "03122": "San Vicente del Raspeig", "03132": "Torremanzanas", "05119": "Manjabálago y Ortigosa",
    "05215": "San Martín de la Vega", "09903": "Villarcayo", "12040": "Castellón de la Plana",
    "12129": "Villafranca del Cid", "12901": "Alquerías del Niño Perdido", "17048": "Castell-Platja d'Aro",
    "17901": "Cruïlles, Monells i Sant Sadurní", "20065": "Placencia de las Armas", "28063": "Gargantilla del Lozoya",
    "31095": "Esparza de Salazar", "31156": "Lizoain-Arriasgoiti", "31256": "Villanueva de Aezkoa",
    "35023": "Santa María de Guía", "40130": "Montejo de la Vega", "43162": "Vandellòs i l'Hospitalet",
    "44256": "Villanueva del Rebollar", "48002": "Abanto y Ciérvana", "48022": "Valle de Carranza",
}


def derecho(nombre):
    """'Camp de Mirra, el/Campo de Mirra' -> 'El Camp de Mirra/Campo de Mirra'"""
    mitades = []
    for mitad in nombre.split("/"):
        base, _, articulo = mitad.rpartition(", ")
        if articulo.lower() in ARTICULOS:
            mitad = articulo + ("" if articulo.endswith("'") else " ") + base
        mitades.append(mitad)
    completo = "/".join(mitades)
    return completo[0].upper() + completo[1:]


def cambios_de_nombre():
    """{código: nombre nuevo} de los que cambiaron en 2026, de la página del INE."""
    pagina = html.unescape((CRUDO / "ine/codmun_anual.htm").read_text(encoding="utf-8"))
    celdas = [" ".join(re.sub(r"<[^>]+>", "", c).split()) for c in re.findall(r"<td.*?</td>", pagina, re.S)]
    # en cada fila: provincia, nombre nuevo, código con dígito de control, nombre anterior y fecha
    return {c[:6].replace(" ", ""): celdas[i - 1] for i, c in enumerate(celdas) if re.fullmatch(r"\d\d \d{3} \d", c)}


def capitales():
    """{código: [(habitantes, longitud, latitud)]} de los núcleos, primero los que tienen el ayuntamiento."""
    nucleos = {}
    for archivo in sorted((CRUDO / "ign").glob("*.json")):
        for f in json.loads(archivo.read_text(encoding="utf-8"))["features"]:
            p = f["properties"]
            es_capital = p["capital"][3] == "1"  # la cuarta marca es la de capital de municipio
            nucleos.setdefault(p["codine"][:5], []).append((es_capital, p["habitantes"] or 0, p["longitud"], p["latitud"]))
    return {c: [n[1:] for n in sorted(lista, reverse=True)] for c, lista in nucleos.items()}


filas = CalamineWorkbook.from_path(str(CRUDO / "ine/diccionario26.xlsx")).get_sheet_by_index(0).to_python()
relacion = {f"{cpro}{int(cmun):03d}": (auto, nombre) for auto, cpro, cmun, _, nombre in filas if str(auto).isdigit()}
nuevos = cambios_de_nombre()
assert len(relacion) == 8132 and len(nuevos) == 15 and set(nuevos) <= set(relacion)
with open(PARTES / "superficies.csv", encoding="utf-8") as f:
    km2 = {r["codigo"]: r["km2"] for r in csv.DictReader(f)}
with open(CRUDO / "limites/limites.geojson", encoding="utf-8") as f:
    formas = {r["properties"]["codigo"]: shapely.geometry.shape(r["geometry"])
              for r in (json.loads(linea.strip(",\n")) for linea in f if linea.startswith('{"type":"Feature",'))}
assert set(formas) == set(km2) == set(relacion)

lugares, municipios, sin_capital = capitales(), [], []
for codigo, (auto, nombre) in sorted(relacion.items()):
    dentro = [(lon, lat) for _, lon, lat in lugares.get(codigo, ()) if shapely.contains_xy(formas[codigo], lon, lat)]
    if not dentro:
        punto = formas[codigo].representative_point()
        dentro = [(punto.x, punto.y)]
        sin_capital.append(codigo)
    lon, lat = dentro[0]
    region, _, region_en = PROVINCIAS[codigo[:2]].partition("|")
    comunidad, _, comunidad_en = COMUNIDADES[auto].partition("|")
    municipios.append((codigo, CORTOS.get(codigo) or derecho(nuevos.get(codigo, nombre)), codigo[:2], region, region_en,
                       round(lat, 5), round(lon, 5), comunidad, comunidad_en, km2[codigo]))
nombres = [(m[2], m[1]) for m in municipios]
assert len(set(nombres)) == len(nombres), [n for n in set(nombres) if nombres.count(n) > 1]
escribir(RAIZ / "municipios.csv", ["codigo", "nombre", "region", "region_nombre", "region_en", "lat", "lon",
                                   "comunidad", "comunidad_en", "km2"], municipios)
print(len(municipios), "municipios; sin núcleo dentro de sus límites:", sin_capital)
