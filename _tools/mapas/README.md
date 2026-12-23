# Datos de la página de mapas

Estos guiones bajan los datos oficiales de Colombia y México y dejan en `Pagina web/public/datos/mapas/` los archivos que lee [/mapas](https://didakus-portafolio.web.app/mapas). Lo que se baja queda en `~/datos/mapas/`, fuera del repositorio.

```
pip install -r requirements.txt
python fuentes/co/unir.py --todo          # Colombia: población, censo, pobreza, economía, internet y escuela
python fuentes/mx/reconstruir.py          # México: población, ingreso, pobreza, censos, finanzas y remesas
python recaudo.py recaudo_municipal.csv   # predial e ICA de Colombia
python cuentas.py                         # ingresos de los municipios de Colombia
python territorio.py co mx                # el relieve en puntos y los límites
python indicadores.py co mx               # los indicadores que pinta el mapa
python fuentes/co/verificar.py            # compara Colombia con otras publicaciones oficiales
python fuentes/mx/verificar.py            # y México
```

`recaudo_municipal.csv` es la tabla que publica el proyecto de recaudo municipal (`web/public/datos/` en su repositorio), que revisa trimestre por trimestre el reporte CUIPO de la Contraloría.

## Qué se revisa

- `fuentes/*/verificar.py` compara cada tabla con otra publicación oficial y escribe `verificacion.md`: las sumas por departamento o estado, los totales del país y los mismos municipios leídos de otro lado.
- `unir.py` anota en `sospechosas.csv` las cifras poco creíbles y el motivo, sin borrarlas. `recaudo.py` y `cuentas.py` dejan las suyas en `apartadas_recaudo.csv` y `apartadas_cuentas.csv`.
- `indicadores.py` no pinta las que su propia serie desmiente. La página dice cuántas apartó en cada indicador.
- Si los municipios con dato reúnen a menos de la mitad de la gente de un departamento o estado, su total sale sin dato.

## Fuentes

Colombia: DANE (población, censo 2018, pobreza, valor agregado, precios y límites), CRC (internet fijo), Ministerio de Educación (matrícula) y Contraloría General de la República (CUIPO). México: CONAPO (población), INEGI (censos, ingreso, finanzas municipales, precios y límites), CONEVAL (pobreza) y Banco de México (remesas). El relieve es de [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), con datos del U.S. Geological Survey, la NOAA y, en México, el INEGI.

La dirección, la edición y la licencia de cada tabla están en `fuentes/co/catalogo.py` y `fuentes/mx/catalogo.py`. Los datos de la Contraloría, del Ministerio de Educación y la lista de municipios de Colombia tienen licencia CC BY-SA 4.0, y las tablas que salen de ellos se comparten con la misma.
