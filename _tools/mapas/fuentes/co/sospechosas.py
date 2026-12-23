"""Anota en sospechosas.csv los valores poco creíbles, con el motivo. En valores.csv se quedan todos.

Las reglas solo miran la forma de la serie. Un valor marcado puede ser cierto: una mina que abre
multiplica la producción de un municipio pequeño. Marcarlo quiere decir que conviene revisarlo.
"""

import sys
from collections import defaultdict
from pathlib import Path
from statistics import median

import duckdb

sys.path.insert(0, str(Path(__file__).parent))
from comun import PARCIAL, SALIDA, escribir

BASE = f"""
create view v as select * from read_csv('{(SALIDA / "valores.csv").as_posix()}', types={{'codigo': 'VARCHAR', 'num': 'DOUBLE', 'den': 'DOUBLE'}});
create view q as select *, 4 * anio + trimestre as t from read_csv('{(PARCIAL / "internet_trimestres.csv").as_posix()}', types={{'codigo': 'VARCHAR'}});
-- cada valor con el del año anterior (0) y el siguiente (2), solo si son años seguidos
create table s as
select *, num / den as razon, num0 / den0 as razon0
from (
    select v.*, a.num as num0, a.den as den0, b.num as num2, b.den as den2
    from v
    left join v a on (a.indicador, a.codigo, a.anio) = (v.indicador, v.codigo, v.anio - 1)
    left join v b on (b.indicador, b.codigo, b.anio) = (v.indicador, v.codigo, v.anio + 1)
);
"""


def salto(serie: dict[int, int], cierre: int) -> tuple[float, float] | None:
    """Si el cierre de un año es un salto que se devuelve antes de un año, los accesos de antes y los de después.

    Muchos trimestres sueltos vienen mal, y por eso un cierre no se compara con cualquiera de sus vecinos:
    se busca cuánto dura la cifra (los trimestres seguidos que se le parecen) y qué había a los dos lados.
    """
    v = serie[cierre]

    def parecido(t: int) -> bool:
        return v / 1.6 <= serie[t] <= v * 1.6

    dura, lados = 1, []
    for paso in (-1, 1):
        t = cierre + paso
        while t in serie and parecido(t):
            t, dura = t + paso, dura + 1
        lados.append([serie[x] for x in (t, t + paso, t + 2 * paso) if x in serie])
    if dura > 4 or min(map(len, lados)) < 2:
        return None
    antes, despues = map(median, lados)
    if max(v, antes, despues) < 100 or not (v >= 2.5 * max(antes, despues) or 2.5 * v <= min(antes, despues)):
        return None
    # si en los dos años de cada lado abunda una cifra como esta, las raras son las otras
    cerca = [parecido(t) for t in range(cierre - 8, cierre + 9) if t in serie]
    return (antes, despues) if 2 * sum(cerca) < len(cerca) else None


# (motivo, consulta). La consulta da indicador, codigo, anio, num, den y los datos {0}, {1}... del motivo
REGLAS = [
    (
        "un solo año fuera de la serie: {0:,.0f} habitantes el año anterior y {1:,.0f} el siguiente",
        """select indicador, codigo, anio, num, den, num0, num2 from s where indicador = 'poblacion'
           and sign(num - num0) = sign(num - num2) and least(abs(num / num0 - 1), abs(num / num2 - 1)) > 0.12""",
    ),
    (
        "sube {0:.0f} % en un año, desde {1:,.0f} habitantes",
        "select indicador, codigo, anio, num, den, 100 * (num / num0 - 1), num0 from s where indicador = 'poblacion' and num0 >= 1000 and num > 1.3 * num0",
    ),
    (
        "la proporción pasa de {0:.1f} % a {1:.1f} % en un año",
        "select indicador, codigo, anio, num, den, 100 * razon0, 100 * razon from s where indicador in ('mayores60', 'menores15') and abs(razon - razon0) > 0.08",
    ),
    (
        "la estructura de edades de Argelia (Cauca) no es creíble entre 1998 y 2013: los mayores de 60 suben de 8 % a 39 % y vuelven a 10 %",
        "select indicador, codigo, anio, num, den from s where indicador in ('mayores60', 'menores15') and codigo = '19050' and anio between 1998 and 2013",
    ),
    (
        "el DANE publica cero personas de 60 años o más entre {0:,.0f} habitantes",
        "select indicador, codigo, anio, num, den, den from s where indicador = 'mayores60' and num = 0 and den > 100",
    ),
    (
        "el valor agregado pasa de {0:,.0f} a {1:,.0f} miles de millones en un año; agricultura y minería explican el {2:.0f} % del cambio",
        """select s.indicador, s.codigo, s.anio, s.num, s.den, s.num0 / 1000, s.num / 1000, 100 * (p.num - p.num0) / (s.num - s.num0)
           from s join s p on p.indicador = 'primarias' and (p.codigo, p.anio) = (s.codigo, s.anio)
           where s.indicador = 'valor_agregado' and (s.num >= 3 * s.num0 or s.num0 >= 3 * s.num)""",
    ),
    (
        "el DANE publica cero en agricultura y minería, poco creíble en una zona rural de selva",
        "select indicador, codigo, anio, num, den from s where indicador = 'primarias' and num = 0",
    ),
    (
        "hay más estudiantes que jóvenes de 15 y 16 años: se cuentan donde estudian, no donde viven",
        "select indicador, codigo, anio, num, den from s where indicador = 'cobertura_media' and num > den",
    ),
]


class Cifra(float):
    """Número que se escribe con punto de miles y coma decimal."""

    def __format__(self, formato: str) -> str:
        return format(float(self), formato).translate(str.maketrans(",.", ".,"))


def main() -> None:
    con = duckdb.connect()
    con.execute(BASE)
    motivos = {}
    accesos = defaultdict(dict)
    for cod, t, n in con.execute("select codigo, t, accesos from q").fetchall():
        accesos[cod][t] = n
    saltos = [
        ("internet_fijo", cod, anio, num, den, lados[0], num, lados[1])
        for cod, anio, num, den in con.execute("select codigo, anio, num, den from v where indicador = 'internet_fijo'").fetchall()
        if (lados := salto(accesos[cod], 4 * anio + 4))
    ]
    reglas = [(plantilla, con.execute(consulta).fetchall()) for plantilla, consulta in REGLAS]
    reglas += [(f"los accesos {verbo} y se devuelven antes de un año: {{0:,.0f}} antes, {{1:,.0f}} al cierre y {{2:,.0f}} después", [s for s in saltos if (s[3] > s[5]) == sube])
               for verbo, sube in (("suben", True), ("bajan", False))]
    for plantilla, filas in reglas:
        print(f"{len(filas):4} · {plantilla[:90]}")
        for indicador, cod, anio, num, den, *datos in filas:
            _, _, lista = motivos.setdefault((indicador, cod, anio), (num, den, []))
            lista.append(plantilla.format(*map(Cifra, datos)))
    simple = lambda x: "" if x is None else f"{x:.3f}".rstrip("0").rstrip(".")
    escribir(
        "sospechosas.csv",
        "indicador,codigo,anio,num,den,motivo",
        ((*clave, simple(num), simple(den), "; ".join(lista)) for clave, (num, den, lista) in sorted(motivos.items())),
        SALIDA,
    )


if __name__ == "__main__":
    main()
