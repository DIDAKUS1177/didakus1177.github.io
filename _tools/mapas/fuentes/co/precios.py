"""Índice de precios al consumidor del DANE -> precios.csv, para pasar pesos de un año a pesos de otro

Es el promedio de los doce meses del índice total nacional, con diciembre de 2018 = 100.

La serie de empalme empieza en 2003. De 2000 a 2002 el índice se devuelve con la variación de doce
meses que el DANE publicó en el Anexo 1 de cada boletín: el índice de un mes es el del mismo mes
del año siguiente dividido entre (1 + variación).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from comun import DANE, SALIDA, bajar, escribir, hoja

PAGINA = "https://www.dane.gov.co/index.php/estadisticas-por-tema/precios-y-costos/indice-de-precios-al-consumidor-ipc"
EMPALME = f"{DANE}/operaciones/IPC/nov2026/anex-IPC-Indices-nov2026.xlsx"
BOLETINES = f"{DANE}/investigaciones/boletines/ipc"
# Un boletín por mes, de enero a diciembre. Cada uno trae ese mes en los diez años anteriores.
MESES = "ene07 feb07 mar07 abr07 may07 jun07 jul07 ago07 sep07 oct06 nov06 dic06".split()
ANIOS = range(2000, 2026)


def empalme() -> dict:
    """{(año, mes): índice} de la serie de empalme, desde enero de 2003."""
    filas = list(hoja(bajar(EMPALME, "ipc"), "IndicesIPC"))
    titulo = next(i for i, fila in enumerate(filas) if str(fila[0]).strip() == "Mes")
    return {
        (int(anio), mes): filas[titulo + mes][columna]
        for columna, anio in enumerate(filas[titulo])
        for mes in range(1, 13)
        if columna and anio and filas[titulo + mes][columna] != ""
    }


def variaciones(mes: int) -> dict:
    """{año: (variación mensual, variación de doce meses)} del Anexo 1 del boletín de ese mes."""
    libro = bajar(f"{BOLETINES}/anexo_ipc_{MESES[mes - 1]}.xls", "ipc")
    return {
        int(fila[i]): (fila[i + 1], fila[i + 3])
        for fila in hoja(libro, "Anexo1")
        for i in (0, 5)
        if isinstance(fila[i], float)
    }


def serie() -> dict:
    """{(año, mes): índice} desde enero de 2000."""
    indice = empalme()
    for mes in range(1, 13):
        doce_meses = variaciones(mes)
        for anio in (2002, 2001, 2000):
            indice[anio, mes] = indice[anio + 1, mes] / (1 + doce_meses[anio + 1][1] / 100)
    return indice


def main() -> None:
    indice = serie()
    filas = []
    for anio in ANIOS:
        doce = [indice[anio, mes] for mes in range(1, 13)]  # si falta un mes, aquí se detiene
        filas.append((anio, f"{sum(doce) / 12:.4f}", EMPALME if anio >= 2003 else f"{PAGINA}/ipc-historico"))
    escribir("precios.csv", "anio,indice,url", filas, SALIDA)


if __name__ == "__main__":
    main()
