"""Con qué otros nombres se busca un lugar en la página.

Quien escribe Cancún, Chicago, Mar del Plata, Palermo o Gerona tiene que llegar a Benito Juárez, Cook, General
Pueyrredón, la Comuna 14 y Girona. territorio.py guarda en base.json lo que devuelve otros_nombres.

  México           la cabecera de cada municipio (catálogo de localidades del INEGI)
  Estados Unidos   la ciudad más poblada del condado (columna `ciudad` de municipios.csv)
  Argentina        la cabecera (columna `cabecera`) y, en la ciudad de Buenos Aires, los barrios de cada comuna
  España           los nombres que tuvo en los censos (alteraciones de los municipios del INE)

Los nombres conocidos que no salen de esas listas, como Ciudad Juárez o Trelew, van aparte, en CONOCIDOS.
"""

from __future__ import annotations

import csv
import json
import re
import unicodedata

from limites import DATOS

# Las provincias de España cuyo nombre oficial no es el castellano
REGIONES = {"es": {"07": "Islas Baleares", "15": "La Coruña", "17": "Gerona", "20": "Guipúzcoa", "25": "Lérida", "32": "Orense", "48": "Vizcaya"}}

# Ley 1777 de la ciudad de Buenos Aires. El código de la Comuna 1 es 02007, el de la 2 es 02014 y así
BARRIOS = """Retiro, San Nicolás, Puerto Madero, San Telmo, Monserrat, Constitución
Recoleta
Balvanera, San Cristóbal
La Boca, Barracas, Parque Patricios, Nueva Pompeya
Almagro, Boedo
Caballito
Flores, Parque Chacabuco
Villa Soldati, Villa Riachuelo, Villa Lugano
Liniers, Mataderos, Parque Avellaneda
Villa Real, Monte Castro, Versalles, Floresta, Vélez Sarsfield, Villa Luro
Villa General Mitre, Villa Devoto, Villa del Parque, Villa Santa Rita
Coghlan, Saavedra, Villa Urquiza, Villa Pueyrredón
Núñez, Belgrano, Colegiales
Palermo
Chacarita, Villa Crespo, La Paternal, Villa Ortúzar, Agronomía, Parque Chas""".splitlines()

CONOCIDOS = {
    "mx": {"03008": "Cabo San Lucas", "08037": "Ciudad Juárez", "20318": "Puerto Escondido"},
    "us": dict.fromkeys(("36005", "36047", "36061", "36081", "36085"), "New York City, Ciudad de Nueva York"),
    "ar": {
        "06420": "San Clemente del Tuyú, Santa Teresita, Mar de Ajó", "14091": "Villa Carlos Paz", "14161": "Río Tercero", "26077": "Trelew",
        "38014": "Perico", "54063": "Puerto Iguazú", "58035": "Plottier, Centenario, Cutral Có", "62021": "El Bolsón",
        "62042": "Cipolletti, Villa Regina", "78014": "Caleta Olivia", "82042": "Venado Tuerto", "82084": "Villa Gobernador Gálvez",
    },
}


def plano(s: str) -> str:
    """Sin tildes, mayúsculas ni signos: lo mismo que hace `plano` en src/mapas/datos.ts."""
    sin_tildes = "".join(c for c in unicodedata.normalize("NFD", s) if not 0x300 <= ord(c) <= 0x36F)
    return re.sub(r"[^a-z0-9]+", " ", sin_tildes.lower()).strip()


def _cabeceras_mx() -> dict[str, list[str]]:
    crudo = DATOS / "mx" / "crudo"
    cual = {}
    for archivo in sorted((crudo / "gaia").glob("mgem_*.json")):
        for m in json.loads(archivo.read_text(encoding="utf-8"))["datos"]:
            if m["cve_cab"] != "----":  # las alcaldías de la Ciudad de México no tienen
                cual[m["cvegeo"] + m["cve_cab"]] = m["cvegeo"]
    with next((crudo / "ageeml" / "catun").glob("AGEEML_*.csv")).open(encoding="latin-1") as f:
        # "Heroica Villa Tezoatlán de Segura y Luna, Cuna de la Independencia de Oaxaca" sobra desde la coma
        return {cual[r["CVEGEO"]]: [r["NOM_LOC"].split(",")[0]] for r in csv.DictReader(f) if r["CVEGEO"] in cual}


def _derecho(nombre: str) -> str:
    """ "Coruña, La" -> "La Coruña"; "Población, La y Meano" -> "La Población y Meano"; "Ènova, l'" -> "l'Ènova"; "Infantes,
    Villanueva de los" -> "Villanueva de los Infantes". También quita puntos y espacios de sobra."""
    limpio = " ".join(nombre.strip(" .").split())
    alreves = r"^(.+), (El|La|Los|Las|Els|Les|O|A|Os|As|San|L'|.+ de(?: los)?)( y .+)?$"
    return re.sub(r"^(l') ", r"\1", re.sub(alreves, r"\2 \1\3", limpio, flags=re.IGNORECASE), flags=re.IGNORECASE)


def _de_los_censos_es() -> dict[str, list[str]]:
    salida: dict[str, list[str]] = {}
    for archivo in sorted((DATOS / "es" / "crudo" / "ine" / "alteraciones").glob("*.csv")):
        actual = None
        for linea in archivo.read_text(encoding="utf-8-sig").splitlines():
            if linea.startswith("Provincia:"):
                de = re.search(r"Municipio: (\d{5}) ", linea)
                actual = de and de[1]
            elif actual and (antes := re.search(r"se denominaba:?\s+(.+?)[.\s]*$", linea)):
                # "Bollullos del Condado.- Se han usado indistintamente los dos nombres" trae una explicación, y hay erratas anotadas
                nombre = re.split(r"\.-|\s*\(", antes[1])[0]
                if not re.match("por err", nombre, re.IGNORECASE):
                    salida.setdefault(actual, []).append(_derecho(nombre))
    return salida


def otros_nombres(pais: str, lista: list[dict]) -> list[str]:
    """Para cada lugar de `lista`, sus otros nombres separados por una barra; vacío si no tiene o si ya están en el suyo."""
    if pais == "mx":
        otros = _cabeceras_mx()
    elif pais == "es":
        otros = _de_los_censos_es()
    elif pais == "us":
        otros = {m["codigo"]: [m["ciudad"]] for m in lista}
    elif pais == "ar":
        otros = {m["codigo"]: [m["cabecera"]] for m in lista} | {f"02{7 * (k + 1):03d}": b.split(", ") for k, b in enumerate(BARRIOS)}
    else:
        return []
    salida = []
    for m in lista:
        suyos: dict[str, str] = {}
        for otro in [*otros.get(m["codigo"], []), *CONOCIDOS.get(pais, {}).get(m["codigo"], "").split(", ")]:
            if plano(otro) and plano(otro) not in plano(m["nombre"]):
                suyos.setdefault(plano(otro), otro)
        salida.append("|".join(suyos.values()))
    return salida


if __name__ == "__main__":
    import gzip

    from territorio import municipios_de

    for p in ("mx", "es", "ar", "us"):
        lista = municipios_de(p)
        otros = otros_nombres(p, lista)
        texto = json.dumps(otros, ensure_ascii=False, separators=(",", ":")).encode()
        print(f"{p}: {sum(bool(o) for o in otros)} de {len(lista)} con otro nombre, {len(texto) / 1024:.0f} KB, {len(gzip.compress(texto)) / 1024:.0f} comprimidos")
        print("   ", [f"{m['nombre']} ({o})" for m, o in zip(lista, otros, strict=True) if o][:: max(1, len(lista) // 14)][:14])
