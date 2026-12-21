# Genera public/planetas/tierra.png: el mapa que usa la Tierra 3D del sitio.
# Se corre una sola vez (python mascara_tierra.py); el PNG queda en el repo.
# Datos: Natural Earth (dominio publico) via el paquete world-atlas.
#   canal R = tierra firme
#   canal G = Colombia, Mexico y Espana (los paises con proyectos)
# Las aguas poco profundas de las costas las calcula el shader con la version
# reducida (mipmap) del canal R, asi el PNG pesa poco.
import json
import pathlib

from PIL import Image, ImageChops, ImageDraw

AQUI = pathlib.Path(__file__).resolve().parent
WEB = AQUI.parent.parent / "Pagina web"
DATOS = WEB / "node_modules" / "world-atlas" / "countries-50m.json"
SALIDA = WEB / "public" / "planetas" / "tierra.png"

ANCHO, ALTO = 2048, 1024  # se dibuja al doble y se reduce para suavizar bordes
PAISES = {"170", "484", "724"}  # ISO 3166 numerico: Colombia, Mexico, Espana

topo = json.loads(DATOS.read_text(encoding="utf-8"))
sx, sy = topo["transform"]["scale"]
tx, ty = topo["transform"]["translate"]


def decodificar(arco):
    x = y = 0
    puntos = []
    for dx, dy in arco:
        x += dx
        y += dy
        puntos.append((x * sx + tx, y * sy + ty))
    return puntos


ARCOS = [decodificar(a) for a in topo["arcs"]]


def anillo(indices):
    puntos = []
    for i in indices:
        arco = ARCOS[i] if i >= 0 else ARCOS[~i][::-1]
        puntos.extend(arco if not puntos else arco[1:])
    return puntos


def desenvolver(puntos):
    # Quita los saltos de 360 grados al cruzar el antimeridiano
    salida = [puntos[0]]
    for lon, lat in puntos[1:]:
        previo = salida[-1][0]
        while lon - previo > 180:
            lon -= 360
        while lon - previo < -180:
            lon += 360
        salida.append((lon, lat))
    # Un anillo que da la vuelta completa (la Antartida) se cierra por el polo
    if abs(salida[-1][0] - salida[0][0]) > 180:
        polo = -90 if sum(p[1] for p in salida) < 0 else 90
        salida += [(salida[-1][0], polo), (salida[0][0], polo)]
    return salida


def a_pixel(lon, lat):
    return ((lon + 180) / 360 * ANCHO, (90 - lat) / 180 * ALTO)


def pintar(dibujo, poligonos):
    for anillos in poligonos:
        for n, indices in enumerate(anillos):
            puntos = desenvolver(anillo(indices))
            for corrimiento in (-360, 0, 360):
                xy = [a_pixel(lon + corrimiento, lat) for lon, lat in puntos]
                dibujo.polygon(xy, fill=255 if n == 0 else 0)


def poligonos_de(geometria):
    if geometria["type"] == "Polygon":
        return [geometria["arcs"]]
    if geometria["type"] == "MultiPolygon":
        return geometria["arcs"]
    return []


def mascara(geometrias):
    imagen = Image.new("L", (ANCHO, ALTO), 0)
    dibujo = ImageDraw.Draw(imagen)
    for g in geometrias:
        pintar(dibujo, poligonos_de(g))
    return imagen


tierra_obj = topo["objects"]["land"]
geoms_tierra = tierra_obj.get("geometries", [tierra_obj])
tierra = mascara(geoms_tierra)
paises = mascara([g for g in topo["objects"]["countries"]["geometries"] if str(g.get("id")) in PAISES])
paises = ImageChops.multiply(paises, tierra)

tierra = tierra.resize((ANCHO // 2, ALTO // 2), Image.LANCZOS)
paises = paises.resize((ANCHO // 2, ALTO // 2), Image.LANCZOS)
vacio = Image.new("L", tierra.size, 0)

SALIDA.parent.mkdir(parents=True, exist_ok=True)
Image.merge("RGB", (tierra, paises, vacio)).save(SALIDA, optimize=True)
print(f"listo: {SALIDA} ({SALIDA.stat().st_size / 1024:.0f} KB)")

# --- public/planetas/mundo.png: el globo del portafolio ----------------------
# Más grande porque la cámara se acerca a cada país. R = tierra, G = los tres
# países, B = fronteras y costas.
ANCHO, ALTO = 8192, 4096  # al doble y se reduce
GRANDE = SALIDA.with_name("mundo.png")

paises_obj = topo["objects"]["countries"]["geometries"]
tierra_g = mascara(geoms_tierra)
propios_g = ImageChops.multiply(mascara([g for g in paises_obj if str(g.get("id")) in PAISES]), tierra_g)

bordes = Image.new("L", (ANCHO, ALTO), 0)
dibujo = ImageDraw.Draw(bordes)
for g in paises_obj:
    for anillos in poligonos_de(g):
        for indices in anillos:
            puntos = desenvolver(anillo(indices))
            for corrimiento in (-360, 0, 360):
                dibujo.line([a_pixel(lon + corrimiento, lat) for lon, lat in puntos], fill=255, width=5)

reducida = [im.resize((ANCHO // 2, ALTO // 2), Image.LANCZOS) for im in (tierra_g, propios_g, bordes)]
# pocos niveles por canal: el borde sigue suave y el PNG pesa mucho menos
reducida = [im.point(lambda v: min(255, (v + 32) // 64 * 64)) for im in reducida]
paleta = Image.merge("RGB", reducida).convert("P", palette=Image.ADAPTIVE, colors=64)
paleta.save(GRANDE, optimize=True)
print(f"listo: {GRANDE} ({GRANDE.stat().st_size / 1024:.0f} KB)")
