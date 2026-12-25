"""Las ciudades del juego, de la más importante a la menos, con su nombre en español y en inglés.

    python ciudades.py     muestra las que quedaron, para repasarlas

Salen de Natural Earth (dominio público). Sus nombres traducidos vienen de Wikidata y traen de todo: nombres
oficiales larguísimos, gobernaciones en vez de ciudades, el nombre de la ciudad de al lado y hasta alguna broma.
Aquí se limpian.
"""

from __future__ import annotations

import re
import unicodedata
from difflib import SequenceMatcher

import numpy as np

from paises import leer
from poblacion import FINO, HECHO

HISPANOS = {
    "Mexico", "Colombia", "Spain", "Argentina", "Peru", "Chile", "Venezuela", "Ecuador", "Bolivia", "Guatemala", "Cuba", "Uruguay",
    "Paraguay", "Costa Rica", "Panama", "Honduras", "Nicaragua", "El Salvador", "Dominican Republic", "Puerto Rico",
}  # fmt: skip
# En Estados Unidos se dejan sus nombres, menos los que en español se dicen siempre así
ESTADOS_UNIDOS = {
    "New York": "Nueva York", "Philadelphia": "Filadelfia", "New Orleans": "Nueva Orleans", "Los Angeles": "Los Ángeles",
    "San Jose": "San José", "Santa Barbara": "Santa Bárbara", "Washington,  D.C.": "Washington", "Hawaii": "Hawái",
}  # fmt: skip
# Los que la fuente traduce mal o llama como se llamaban antes. La clave es su NAME y, si hay varias con ese nombre,
# el país o la región; el valor, el nombre en los dos idiomas o uno para cada uno.
IGUALES = """
Aldama; Al Jawf; Al Marj; Almaty; Aweil; Aybak; Bafang; Balykchy; Bandarbeyla; Barra do Bugres; Barra do Corda; Barra do Garças; Berens River;
Bhuj; Caibarién; Camabatela; Cangamba; Central Coast; Chamdo; Chifeng; Chistopol; Churchill Falls; Cusco; Cuttack; Dongola; Edéa; El Fasher; El Kef;
El Kharga; El Porvenir; Fort-Liberté; Geraldton; Hami; Hangu; Harar; Island Lake; Jieshou; Jingmen; Kampot; Kota; Kwinana; Lake Louise; Lamphun; Langsa;
Lhokseumawe; Little Current; Mariscal Estigarribia; Mbanza-Ngungu; Montego Bay; Moçâmedes; Moradabad; Mossel Bay; Nioro du Sahel; Njombe; Nusaybin;
Omchak; Orange Walk; Ourense; Peace River; Phan Rang; Port Augusta; Poso; Puerto Plata; Pyongsan; Quissico; Rajahmundry; Rio Largo; Rzeszów;
San Lorenzo; São Francisco do Sul; Sassari; Shannon; Sheberghan; Siwa; Sotik; Tengchong; Timika; Tiruchirappalli; Tirupati; Toumodi; Turgay;
Waingapu; Yining; Zagazig; Zambezi
"""
CORREGIDOS: dict[str, str | tuple[str, str]] = {n: n for n in re.split(r";\s*", " ".join(IGUALES.split()))} | {
    # la fuente trae el nombre de otro lugar, de la región, uno que casi nadie usa o uno mal escrito
    "Al Amarah": ("Amara", "Amarah"), "Allanmyo": "Aunglan", "Alxa Zuoqi": "Bayanhot", "Amahai": "Masohi", "At Taif": "Taif", "Bairin Zuoqi": "Lindong",
    "Barlett": "Bartlett", "Bose": "Baise", "Braunschweig": ("Brunswick", "Braunschweig"), "Buzmeyin": "Buzmeyin", "Castello": "Castellón",
    "Cherbourg": ("Cherburgo", "Cherbourg"), "El Cayo": "San Ignacio", "El Faiyum": ("El Fayum", "Faiyum"), "El Mansura": ("El Mansura", "Mansoura"),
    "Gedaref": "Gedaref", "Grand Turk": "Cockburn Town", "Hail": ("Hail", "Ha'il"), "Hanggin Houqi": "Shaanba", "Jianmen": "Tianmen",
    "Jiaojing": "Jiaojiang", "Jizzax": "Jizzakh", "Kampong Spoe": "Kampong Speu", "Kondoz": "Kunduz", "L'Ariana": "Ariana", "Masindi-Port": "Masindi Port",
    "Niamey, Maradi": "Maradi", "Ninde": "Ningde", "Oujda": ("Uchda", "Oujda"), "Phnum Tbeng Meanchey": "Preah Vihear",
    "Port-De-Paix": "Port-de-Paix", "Qasr Farafra": "Farafra", "Quiemo": "Qiemo", "Saidu": "Saidu Sharif", "Shar": "Shar", "Suileng": "Suiling",
    "Tadmur": ("Palmira", "Palmyra"), "Tidjikdja": "Tidjikja", "Tiruvannamalai": "Tiruvannamalai", "Truc Giang": "Ben Tre",
    "Umm al Qaywayn": ("Umm al Qaywayn", "Umm al-Quwain"), "Yacuíba": "Yacuiba",
    # cambiaron de nombre
    "Allahabad": "Prayagraj", "Awasa": "Hawassa", "Cape Dorset": "Kinngait", "Jinxi": "Huludao", "Kirovohrad": ("Kropivnitski", "Kropyvnytskyi"),
    "Nueva San Salvador": "Santa Tecla", "Nur-Sultan": ("Astaná", "Astana"), "Odessa, UKR": "Odesa", "Port Elizabeth": "Gqeberha",
    "Qurghonteppa": ("Bojtar", "Bokhtar"), "Uitenhage": "Kariega",
}  # fmt: skip
# En los países de habla hispana, las únicas que en inglés se llaman de otra manera
EN_INGLES = {
    "Ciudad de México": "Mexico City", "La Habana": "Havana", "Ciudad de Guatemala": "Guatemala City", "Sevilla": "Seville", "Ciudad de Panamá": "Panama City",
}  # fmt: skip
# Dos puntos con el nombre y la gente de una ciudad que queda en otra parte de Brasil
FANTASMAS = {("Crato", "Amazonas"), ("Vila Velha", "Amapi")}
# De Colombo la ficha solo cuenta el centro y su aglomeración viene en otra columna; a Amaravati le ponen de más
GENTE = {"Colombo": 2_490_974, "Amaravati": 103_000}
NO_ES_CIUDAD = re.compile(r"^(Distrito|Municipio|Municipalidad|Cantón|Provincia|Condado|Prefectura|Estación|Base|Señorío|Parroquia|Comuna|Departamento) (de|electoral|del|[A-Z])|\(|/|,")
NOT_A_CITY = re.compile(r" (City|County|District|Municipality|Province|Prefecture|Region|Township)$|\(|/|,", re.I)
SOBRA = re.compile(r" (Governorate|Town|Territory|Oasis)$", re.I)
# Delante del nombre: "ciudad" en filipino, indonesio y tailandés
DELANTE = {"PHL": "Ciudad ", "IDN": "Kota ", "THA": "Muang "}


def llano(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", t) if not unicodedata.combining(c)).lower().replace("đ", "d")


def legible(t: str) -> bool:
    """Que se pueda escribir con las letras de la página: latín con los acentos de Europa."""
    return all(ord(c) < 0x180 or c in "’" for c in t)


def dentro(largo: str, corto: str) -> str | None:
    """El pedazo del nombre largo que corresponde al corto, con sus acentos: de San Juan de Pasto, Pasto."""
    m = re.search(rf"(?<!\w){re.escape(llano(corto))}(?!\w)", llano(largo))
    return largo[m.start() : m.end()] if m and len(llano(largo)) == len(largo) else None


def corregido(f: dict) -> tuple[str, str] | None:
    propio = f["NAME"].strip()
    for clave in (f"{propio}, {f['ADM1NAME']}", f"{propio}, {f['ADM0_A3']}", propio):
        if bien := CORREGIDOS.get(clave):
            return bien if isinstance(bien, tuple) else (bien, bien)
    return None


def sin_rayas(t: str) -> str:
    """Las vocales largas, como en Kōbe, se escriben sin la raya."""
    return "".join(unicodedata.normalize("NFD", c)[0] if c in "āēīōūŏŭĀĒĪŌŪŎŬ" else c for c in t)


def sin_puntos(t: str) -> str:
    """St.  Louis con un solo espacio y Ft.  Worth completo."""
    return re.sub(r"^Ft\.\s+", "Fort ", re.sub(r"\s+", " ", t))


def en_espanol(f: dict) -> str:
    propio, es, en = f["NAME"].strip(), f["NAME_ES"].strip(), f["NAME_EN"].strip()
    if f["ADM0NAME"] == "United States of America":
        return ESTADOS_UNIDOS.get(propio, sin_puntos(propio))
    if not es:
        return propio
    if f["ADM0NAME"] in HISPANOS:
        # el nombre de siempre, sin apellidos: Toluca y no Toluca de Lerdo
        if corto := dentro(es, propio):
            return corto
        parecido = SequenceMatcher(None, llano(propio), llano(es)).ratio()
        return es if parecido > 0.8 or (propio == en and es != en) else propio
    if (f["ADM0_A3"] == "PRK" and es != "Pionyang") or "ġ" in es:
        return en_ingles(f, propio)  # la fuente los transcribe letra por letra: Ch'ŏngjin, Baġlān
    if f["ADM0_A3"] == "CHN" and es == en.replace("'", ""):
        return en
    if NO_ES_CIUDAD.search(es) or es[0].islower() or not legible(es):
        return propio if legible(propio) else llano(propio).title()
    return es if "City" in propio else es.removeprefix("Ciudad de ").removeprefix(DELANTE.get(f["ADM0_A3"], "Ciudad de "))


def en_ingles(f: dict, es: str) -> str:
    propio, en = f["NAME"].strip(), f["NAME_EN"].strip()
    if not SOBRA.search(propio):
        en = SOBRA.sub("", en)
    if f["ADM0NAME"] in HISPANOS:
        return EN_INGLES.get(es, es)
    if f["ADM0NAME"] == "United States of America":
        return "Washington" if es == "Washington" else sin_puntos(propio)
    raro = not en or not legible(en) or (NOT_A_CITY.search(en) and not NOT_A_CITY.search(propio))
    return (propio if legible(propio) else llano(propio).title()) if raro else en


def nombres(f: dict) -> tuple[str, str]:
    es, en = corregido(f) or (en_espanol(f), en_ingles(f, en_espanol(f)))
    return sin_rayas(es).replace("’", "'"), sin_rayas(en).replace("’", "'")


def ciudades() -> list[list]:
    """Nombre en español, en inglés (0 si es el mismo), longitud y latitud en centésimas de grado."""
    gente = np.load(HECHO / "poblacion.npz")["fino"]
    lista = []
    for f in leer("ciudades/ne_10m_populated_places.zip")[0]:
        if not f["FEATURECLA"].startswith(("Populated", "Admin")) or (f["NAME"], f["ADM1NAME"]) in FANTASMAS:
            continue
        i, j = int((90 - f["LATITUDE"]) * FINO), int((f["LONGITUDE"] + 180) * FINO)
        cerca = gente[max(0, i - 2) : i + 3, max(0, j - 2) : j + 3].sum()
        # el orden mezcla la gente de la ciudad, la de su zona metropolitana y la que hay alrededor en la cuadrícula:
        # así no pasan por delante ni los suburbios ni los que tienen mal un dato
        grande = min(max(GENTE.get(f["NAME"], f["POP_MAX"]), 1), 3 * cerca)
        chica = min(max(f["POP_MIN"], 1), 3 * cerca)
        if chica < grande / 20:
            chica = grande
        if cerca >= 500:
            es, en = nombres(f)
            lista.append(((grande * chica * cerca) ** (1 / 3), [es, 0 if en == es else en, round(f["LONGITUDE"] * 100), round(f["LATITUDE"] * 100)], f))
    lista.sort(key=lambda t: -t[0])
    vistas: dict[str, list] = {}
    quedan = []
    for _, c, f in lista:
        # la misma ciudad dos veces, a menos de medio grado
        otras = vistas.setdefault(c[1] or c[0], [])
        if all(abs(c[2] - x) > 50 or abs(c[3] - y) > 50 for x, y in otras):
            otras.append((c[2], c[3]))
            quedan.append((c, f))
    return quedan


if __name__ == "__main__":
    todas = ciudades()
    print(len(todas), "ciudades")
    for pais in ("Mexico", "Colombia", "Argentina", "Spain", "United States of America"):
        print(pais, "|", " · ".join(c[0] + (f" / {c[1]}" if c[1] else "") for c, f in todas if f["ADM0NAME"] == pais)[:1500])
    print("cambiadas frente a la fuente:", " · ".join(f"{f['NAME_ES']} > {c[0]}" for c, f in todas[:3500] if c[0] != f["NAME_ES"] and f["ADM0NAME"] not in HISPANOS and f["ADM0NAME"] != "United States of America"))
    print("inglés cambiado:", " · ".join(f"{f['NAME_EN']} > {c[1] or c[0]}" for c, f in todas[:3500] if (c[1] or c[0]) != f["NAME_EN"] and f["ADM0NAME"] != "United States of America"))
