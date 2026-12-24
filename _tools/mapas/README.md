# Datos de la página de mapas

Estos guiones bajan los datos oficiales de Colombia, México, España, Argentina y Estados Unidos y dejan en `Pagina web/public/datos/mapas/` los archivos que lee [/mapas](https://didakus-portafolio.web.app/mapas). Lo que se baja queda en `~/datos/mapas/`, fuera del repositorio.

```
pip install -r requirements.txt
python fuentes/co/unir.py --todo          # Colombia: población, censo, pobreza, economía, internet y escuela
python recaudo.py recaudo_municipal.csv   #           predial e ICA
python cuentas.py                         #           ingresos de los municipios
python fuentes/mx/reconstruir.py          # México
python fuentes/es/reconstruir.py          # España
python fuentes/ar/reconstruir.py          # Argentina
python fuentes/us/reconstruir.py          # Estados Unidos
python territorio.py co mx es ar us       # el relieve en puntos, los límites y los nombres con que se busca cada lugar
python siluetas.py                        # cada país en mil puntos, para el selector
python indicadores.py co mx es ar us      # los indicadores que pinta el mapa
python fuentes/co/verificar.py            # compara un país con otras publicaciones oficiales (también mx, es, ar y us)
```

`recaudo_municipal.csv` es la tabla que publica el proyecto de recaudo municipal (`web/public/datos/` en su repositorio), que revisa trimestre por trimestre el reporte CUIPO de la Contraloría.

El buscador también encuentra un lugar por su ciudad, por su cabecera o por el nombre que tuvo: Chicago lleva al condado de Cook y Cancún a Benito Juárez. `nombres.py` arma esas listas y `territorio.py` las guarda.

## Qué se revisa

- `fuentes/*/verificar.py` compara cada tabla con otra publicación oficial y escribe `verificacion.md`: las sumas por departamento o estado, los totales del país y los mismos municipios leídos de otro lado.
- `unir.py` anota en `sospechosas.csv` las cifras poco creíbles y el motivo, sin borrarlas; en los tres países nuevos, la columna `quitar` dice cuáles no pueden ser ciertas. `recaudo.py` y `cuentas.py` dejan las suyas en `apartadas_recaudo.csv` y `apartadas_cuentas.csv`.
- `indicadores.py` no pinta las que su propia serie desmiente. La página dice cuántas apartó en cada indicador.
- Si los municipios con dato reúnen a menos de la mitad de la gente de un departamento o estado, su total sale sin dato.

## Fuentes

| País | De dónde salen los datos |
| --- | --- |
| Colombia | DANE (población, censo 2018, pobreza, valor agregado, precios y límites), CRC (internet fijo), Ministerio de Educación (matrícula) y Contraloría General de la República (CUIPO) |
| México | CONAPO (población), INEGI (censos, ingreso, finanzas municipales, precios y límites), CONEVAL (pobreza) y Banco de México (remesas) |
| España | INE (población desde 1900, padrón, renta, censos, viviendas turísticas y precios), SEPE (paro registrado), Ministerio de Hacienda (presupuestos y deuda), Ministerio para la Transformación Digital (cobertura de fibra) e IGN (límites) |
| Argentina | INDEC (censos, estimaciones de población, precios y límites) y Observatorio de Empleo y Dinámica Empresarial (salarios y empleo por departamento) |
| Estados Unidos | Census Bureau (población, American Community Survey, SAIPE, SAHIE, Census of Governments y límites), Bureau of Economic Analysis (ingreso personal y PIB) y Bureau of Labor Statistics (precios) |

El relieve es de [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), que junta modelos de elevación de varias oficinas. Cada país lleva su crédito en la página.

La dirección, la edición y la licencia de cada tabla están en el `catalogo.py` de cada país, dentro de `fuentes/`. Los datos de la Contraloría, del Ministerio de Educación de Colombia y del INDEC tienen licencia CC BY-SA 4.0, y las tablas que salen de ellos se comparten con la misma. Los del INE, el SEPE, el IGN y el OEDE tienen CC BY 4.0; los de los ministerios de España se reutilizan citando la fuente, y los de Estados Unidos son de dominio público en ese país.
