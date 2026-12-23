"""Cuánto dinero recibe cada municipio de Colombia en el año y qué parte recauda él mismo.

    python cuentas.py

Sale del reporte CUIPO, ejecución de ingresos, de la Contraloría General de la República
(https://www.datos.gov.co/d/9axr-9gnb, CC BY-SA 4.0). El recaudo es acumulado: diciembre trae el año.

  dinero    todo lo que entró en el año. No cuenta los préstamos ni lo que sobró del año anterior,
            que son plata de otro momento. Las regalías del SGR van en otro presupuesto y no están.
  propios   de ese dinero, lo que el municipio cobra: impuestos, tasas, multas, ventas y rentas. No
            cuenta las transferencias corrientes ni lo que las hidroeléctricas y las demás
            generadoras les giran por ley a los municipios donde están.

Deja los dos en cuentas.csv. Como el recaudo es acumulado, un diciembre menor que septiembre es un
error de reporte: ese año no entra y queda escrito en apartadas_cuentas.csv.
"""

from __future__ import annotations

import csv
import json
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from statistics import median

import httpx

from limites import DATOS

API = "https://www.datos.gov.co/resource/9axr-9gnb.json"
CRUDO = DATOS / "co/crudo/cuipo"
ANIOS = (2023, 2024, 2025)
TOTAL, CORRIENTES, TRANSFERENCIAS, ELECTRICO = "1", "1.1", "1.1.02.06", "1.1.02.01.005.64"
PRESTAMOS_Y_SALDOS = ("1.2.06", "1.2.07", "1.2.10")
CUENTAS = (TOTAL, CORRIENTES, "1.2", "1.1.01", "1.1.02", TRANSFERENCIAS, ELECTRICO, *PRESTAMOS_Y_SALDOS)
# municipios, Bogotá y San Andrés, donde el departamento hace de municipio
AMBITOS = ("A439", "A440", "A441")
# los que reportan con un código que no termina en su código de municipio
ESPECIALES = {
    "923271490": "23815", "923273478": "27493", "923271475": "23682", "923271489": "13490",
    "923270346": "19300", "923272927": "94343", "118888000": "88001",
}  # fmt: skip
PAGINA = 50_000


def bajar(corte: str) -> list[dict[str, str]]:
    """Las cuentas de todos los municipios en un corte. Lo bajado se guarda y no se vuelve a pedir."""
    archivo = CRUDO / f"{corte}.json"
    if archivo.exists():
        return json.loads(archivo.read_text(encoding="utf-8"))
    donde = f"periodo='{corte}' and cuenta in ({','.join(map(repr, CUENTAS))}) and ambito_codigo in ({','.join(map(repr, AMBITOS))})"
    filas: list[dict[str, str]] = []
    while True:
        p = {"$select": "codigo_entidad,cuenta,total_recaudo", "$where": donde, "$order": ":id", "$limit": PAGINA, "$offset": len(filas)}
        for intento in range(5):
            try:
                r = httpx.get(API, params=p, timeout=60)
                r.raise_for_status()
                break
            except httpx.HTTPError:
                if intento == 4:
                    raise
                time.sleep(2**intento)
        pagina = r.json()
        filas += pagina
        if len(pagina) < PAGINA:
            break
    archivo.parent.mkdir(parents=True, exist_ok=True)
    archivo.write_text(json.dumps(filas), encoding="utf-8")
    return filas


def cuentas_de(corte: str) -> dict[str, tuple[float, float]]:
    """municipio → (dinero, propios), en pesos."""
    por_municipio: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    for f in bajar(corte):
        entidad = f["codigo_entidad"]
        por_municipio[ESPECIALES.get(entidad, entidad[-5:])][f["cuenta"]] += float(f["total_recaudo"])
    salida = {}
    for municipio, c in por_municipio.items():
        # si las partes no suman el total, la cuenta está incompleta y no se puede restar nada de ella
        assert abs(c[TOTAL] - c[CORRIENTES] - c["1.2"]) < 1000, (corte, municipio)
        assert abs(c[CORRIENTES] - c["1.1.01"] - c["1.1.02"]) < 1000, (corte, municipio)
        salida[municipio] = (c[TOTAL] - sum(c[x] for x in PRESTAMOS_Y_SALDOS), c[CORRIENTES] - c[TRANSFERENCIAS] - c[ELECTRICO])
    return salida


def habitantes() -> dict[tuple[str, int], float]:
    with (DATOS / "co/valores.csv").open(encoding="utf-8-sig") as f:
        return {(r["codigo"], int(r["anio"])): float(r["num"]) for r in csv.DictReader(f) if r["indicador"] == "poblacion"}


if __name__ == "__main__":
    cortes = [f"{a}{m}01" for a in ANIOS for m in ("09", "12")]
    with ThreadPoolExecutor(3) as hilos:
        por_corte = dict(zip(cortes, hilos.map(cuentas_de, cortes), strict=True))
    gente = habitantes()
    filas, apartadas = [], []
    for anio in ANIOS:
        septiembre, diciembre = por_corte[f"{anio}0901"], por_corte[f"{anio}1201"]
        for municipio, (dinero, propios) in sorted(diciembre.items()):
            normal = median(por_corte[f"{a}1201"][municipio][0] for a in ANIOS if municipio in por_corte[f"{a}1201"])
            antes = septiembre.get(municipio)
            # si el que se sale de lo normal es septiembre, el error está allá y diciembre vale
            if antes and antes[0] < 3 * normal and (dinero < 0.95 * antes[0] or propios < 0.8 * antes[1]):
                apartadas += [("dinero", municipio, anio, round(dinero), round(antes[0])), ("propios", municipio, anio, round(propios), round(antes[1]))]
                continue
            filas.append(("dinero", municipio, anio, round(dinero), round(gente[municipio, anio])))
            filas.append(("propios", municipio, anio, round(propios), round(dinero)))
    for nombre, columnas, tabla in (
        ("cuentas", "indicador,codigo,anio,num,den", sorted(filas)),
        ("apartadas_cuentas", "indicador,codigo,anio,diciembre,septiembre", apartadas),
    ):
        with (DATOS / f"co/{nombre}.csv").open("w", encoding="utf-8", newline="") as s:
            escribe = csv.writer(s)
            escribe.writerow(columnas.split(","))
            escribe.writerows(tabla)
    for anio in ANIOS:
        d = [(f[3], f[4]) for f in filas if f[0] == "propios" and f[2] == anio]
        print(f"{anio}: {len(d)} municipios, {sum(x[1] for x in d) / 1e12:.1f} billones, {sum(x[0] for x in d) / sum(x[1] for x in d):.1%} propios")
    print(f"apartadas: {len(apartadas) // 2} reportes")
