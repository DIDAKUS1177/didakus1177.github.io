"""Rehace todos los archivos de Estados Unidos, de las descargas a la verificación.

Lo que ya está en crudo/ no se vuelve a bajar. La primera vez son unos 700 archivos y 2.6 GB; la mayoría
son de la encuesta de 2009 y 2014, que va por estados.
"""
import subprocess
import sys
from pathlib import Path

PASOS = """descargar condados poblacion censos acs pobreza seguro bea gobiernos precios unir segunda_vista
           catalogo verificar""".split()

for paso in PASOS:
    print(f"--- {paso}", flush=True)
    # -I: al leer archivos ajenos, Python no carga módulos de la carpeta actual ni del usuario.
    subprocess.run([sys.executable, "-I", "-X", "utf8", Path(__file__).with_name(f"{paso}.py")], check=True)
