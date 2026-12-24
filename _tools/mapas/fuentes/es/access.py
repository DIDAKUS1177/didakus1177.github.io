"""Lector mínimo de bases Access (formato Jet 4 y posteriores), para las liquidaciones de Hacienda.

Cada base pesa más de 400 MB y solo hacen falta dos tablas: se recorre el .zip por páginas de 4 KB, sin
descomprimirlo en disco, y se guardan solo las filas de las tablas pedidas."""
import struct
import zipfile

PAGINA = 4096
CATALOGO = 2  # página donde está la definición de MSysObjects, la lista de tablas
NUMEROS = {2: "<B", 3: "<h", 4: "<i", 6: "<f", 7: "<d"}
DECIMAL = 16


def paginas(zip_):
    """(número, contenido) de cada página de la base."""
    with zipfile.ZipFile(zip_) as z:
        base = next(i for i in z.infolist() if i.filename.lower().endswith((".mdb", ".accdb")))
        with z.open(base) as f:
            n = 0
            while bloque := f.read(PAGINA * 1024):
                for i in range(0, len(bloque), PAGINA):
                    yield n, bloque[i:i + PAGINA]
                    n += 1


def columnas(definicion):
    """{nombre: (tipo, número, posición si es fija, posición si es variable, es fija, decimales)}"""
    n_columnas, = struct.unpack_from("<H", definicion, 45)
    n_indices, = struct.unpack_from("<I", definicion, 51)
    p = 63 + 12 * n_indices
    crudas = [struct.unpack_from("<BIHHHBBHBBIHH", definicion, p + 25 * i) for i in range(n_columnas)]
    p += 25 * n_columnas
    salida = {}
    for tipo, _, numero, variable, _, _, decimales, _, marcas, _, _, fija, _ in crudas:
        largo, = struct.unpack_from("<H", definicion, p)
        nombre = definicion[p + 2:p + 2 + largo].decode("utf-16le").lower()
        salida[nombre] = tipo, numero, fija, variable, bool(marcas & 1), decimales
        p += 2 + largo
    return salida


def a_texto(b):
    if b[:2] != b"\xff\xfe":
        return b.decode("utf-16le")
    # Texto comprimido: un byte por letra, y los tramos entre ceros van sin comprimir.
    return "".join(t.decode("utf-16le" if i % 2 else "latin-1") for i, t in enumerate(b[2:].split(b"\0")))


def trozos(pagina):
    """(marca, contenido) de cada fila de una página de datos, que se llena de atrás hacia adelante."""
    n, = struct.unpack_from("<H", pagina, 12)
    fin = PAGINA
    for posicion in struct.unpack_from(f"<{n}H", pagina, 14):
        inicio = posicion & 0x1FFF
        yield posicion >> 14, pagina[inicio:fin]
        fin = inicio


def filas(pagina, pedidas, hojas):
    """Las filas de una página de datos, como tuplas en el orden de las columnas pedidas."""
    for marca, fila in trozos(pagina):
        if marca == 1:  # se mudó: aquí solo queda el número de fila y la página donde está
            fila = list(trozos(hojas[int.from_bytes(fila[1:], "little")]))[fila[0]][1]
        elif marca:  # borrada, o mudada desde otra página
            continue
        total, = struct.unpack_from("<H", fila, 0)
        nulos = len(fila) - (total + 7) // 8
        n_variables, = struct.unpack_from("<H", fila, nulos - 2)
        # Dónde empieza cada columna variable y, al final, dónde acaba la última; están escritas de atrás hacia adelante.
        limites = struct.unpack_from(f"<{n_variables + 1}H", fila, nulos - 4 - 2 * n_variables)[::-1]
        valores = []
        for tipo, numero, fija, variable, es_fija, decimales in pedidas:
            if numero >= total or not fila[nulos + numero // 8] >> numero % 8 & 1:
                valores.append(None)
                continue
            dato = fila[2 + fija:] if es_fija else fila[limites[variable]:limites[variable + 1]]
            if tipo == DECIMAL:
                signo, a, b, c, d = struct.unpack_from("<BIIII", dato)
                valores.append((-1 if signo else 1) * (a << 96 | b << 64 | c << 32 | d) / 10 ** decimales)
            elif tipo in NUMEROS:
                valores.append(struct.unpack_from(NUMEROS[tipo], dato)[0])
            else:
                valores.append(a_texto(dato))
        yield tuple(valores)


def leer(zip_, pedido):
    """pedido = {tabla: [columnas]}, en minúsculas; devuelve {tabla: [filas]}."""
    definiciones, catalogo = {}, {}
    for n, p in paginas(zip_):
        if p[0] == 2:
            definiciones[n] = p
        elif p[0] == 1 and struct.unpack_from("<I", p, 4)[0] == CATALOGO:
            catalogo[n] = p

    def definicion(n):
        d = definiciones[n]
        siguiente, = struct.unpack_from("<I", d, 4)
        while siguiente:
            d += definiciones[siguiente][8:]
            siguiente, = struct.unpack_from("<I", definiciones[siguiente], 4)
        return d

    objetos = columnas(definicion(CATALOGO))
    lugar = {nombre.lower(): n for p in catalogo.values()
             for n, nombre, tipo in filas(p, [objetos[c] for c in ("id", "name", "type")], catalogo) if tipo == 1}
    pedidas = {lugar[t]: [columnas(definicion(lugar[t]))[c] for c in cols] for t, cols in pedido.items()}
    salida = {lugar[t]: [] for t in pedido}
    for _, p in paginas(zip_):
        if p[0] == 1 and (n := struct.unpack_from("<I", p, 4)[0]) in salida:
            salida[n] += filas(p, pedidas[n], {})
    for t in pedido:
        declaradas, = struct.unpack_from("<I", definicion(lugar[t]), 16)
        assert len(salida[lugar[t]]) == declaradas, f"{t}: {len(salida[lugar[t]])} filas de {declaradas}"
    return {t: salida[lugar[t]] for t in pedido}
