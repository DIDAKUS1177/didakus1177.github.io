# Datos del juego de los habitantes

Estos guiones preparan lo que lee [/juegos/mundo](https://didakus-portafolio.web.app/juegos/mundo): cuánta gente vive en cada pedazo del mundo, el relieve en puntos, las costas, las fronteras y las ciudades. Lo que se baja queda en `~/datos/mundo/`, fuera del repositorio, y el resultado va a `Pagina web/public/datos/mundo/`.

```
pip install -r requirements.txt
python relieve.py      # baja las teselas de altura del mundo, unos 65 MB
python poblacion.py    # cuánta gente hay en cada celda y de qué país es
python terreno.py      # metros y país de cada celda, con los lagos vacíos
python ciudades.py     # muestra las ciudades que quedaron, para repasar sus nombres
python empacar.py      # escribe los archivos de la página
python verificar.py    # compara la gente de cada país con la que publica el Banco Mundial
```

Antes hay que bajar a mano tres archivos:

| Archivo | Va en `~/datos/mundo/` | Tamaño |
| --- | --- | --- |
| Cuadrícula de 1 km de 2025 de [GHS-WUP-POP R2025A](https://registry.opendata.aws/ghs-wup-pop/) | `poblacion/GHS_WUP_POP_E2025_GLOBE_R2025A_54009_1000_V1_0.tif` | 252 MB |
| Países de [Natural Earth 1:10m](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) | `paises/ne_10m_admin_0_countries.zip` | 5 MB |
| Ciudades de Natural Earth 1:10m | `ciudades/ne_10m_populated_places.zip` | 3 MB |

## Cómo se cuenta

Cada kilómetro cuadrado se suma a la celda de medio grado donde cae su centro, con el país al que pertenece. Los recuadros del juego tienen sus orillas en medios grados, así que la respuesta es la suma de celdas completas y nunca hay que partir una. La gente que cae en el agua, porque el contorno del país es más tosco que la cuadrícula, se le da al país más cercano a menos de 25 km.

Las cifras hasta 2020 son estimaciones hechas con censos. La de 2025 es una proyección: sigue el crecimiento de cada zona entre 2000 y 2020 y las perspectivas de población de la ONU de 2024.

Los países son los que cuenta la ONU: `paises.py` dice cuáles junta y cuáles separa respecto de Natural Earth.

## Qué se revisa

- `poblacion.py` comprueba su cuenta de proyecciones contra la de `pyproj` y dice cuánta gente quedó sin país.
- `verificar.py` imprime las diferencias con el Banco Mundial. Con los datos del 24 de diciembre de 2026, 139 de 216 países y territorios quedan a menos de 1 %.

## Licencias

GHS-WUP-POP es de la Comisión Europea, con licencia CC BY 4.0. Natural Earth es de dominio público. El relieve es de [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/); a esta escala sale de ETOPO1 (NOAA) y GMTED2010 (U.S. Geological Survey).
