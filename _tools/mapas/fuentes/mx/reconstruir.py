"""Rehace todos los archivos de México, de las descargas a la verificación.

Lo que ya está en crudo/ no se vuelve a bajar. La primera vez tarda por los Censos Económicos (165 archivos).
"""
import subprocess
import sys
from pathlib import Path

PASOS = """descargar municipios conapo censo icmm pobreza censos_economicos consulta_efipem efipem remesas
           precios segunda_vista unir catalogo verificar""".split()

for paso in PASOS:
    print(f"--- {paso}", flush=True)
    # -I: al leer archivos ajenos, Python no carga módulos de la carpeta actual ni del usuario.
    subprocess.run([sys.executable, "-I", "-X", "utf8", Path(__file__).with_name(f"{paso}.py")], check=True)
