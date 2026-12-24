"""Rehace todos los archivos de España, de las descargas a la verificación.

Lo que ya está en crudo/ no se vuelve a bajar. La primera vez son 1,7 GB, y las alteraciones de los municipios salen de una consulta.
"""
import subprocess
import sys
from pathlib import Path

PASOS = """descargar alteraciones limites municipios poblacion edades renta censo paro fibra turisticas deuda hacienda
           precios unir catalogo verificar""".split()

for paso in PASOS:
    print(f"--- {paso}", flush=True)
    # -I: al leer archivos ajenos, Python no carga módulos de la carpeta actual ni del usuario.
    subprocess.run([sys.executable, "-I", "-X", "utf8", Path(__file__).with_name(f"{paso}.py")], check=True)
