"""precios.csv: Índice de Precios de Consumo general, media anual (INE, base 2021), para llevar el dinero a euros de un mismo año."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from comun import RAIZ, escribir, pagina_ine, px, texto

categorias, _, a = px(50934)
general = a[categorias["Grupos ECOICOP"].index("Índice general"), categorias["Tipo de dato"].index("Media anual")]
escribir(RAIZ / "precios.csv", ["anio", "indice", "url"],
         sorted((int(anio), texto(v), pagina_ine(50934)) for anio, v in zip(categorias["Periodo"], general)))
print("precios.csv listo")
