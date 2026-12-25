# Enriquecimiento fotográfico de Belmontejo

La escena contiene **434 referencias de edificio** y **780 partes catastrales**. Incluye 0 geometrías complementarias. Una observación en una parte no documenta todo el inmueble.

El informe cuenta la aplicación en el modo enriquecido predeterminado. Las filas por fuente consideran la procedencia principal de cada atributo.

| Evidencia | Edificios documentados | Partes documentadas | Edificios con aplicación | Partes con aplicación |
| --- | ---: | ---: | ---: | ---: |
| Total con atributos | 226 | 269 | 225 | 268 |
| LiDAR | 161 | 180 | 159 | 178 |
| Ortofoto | 99 | 117 | 99 | 117 |
| Fotografía directa | 4 | 5 | 4 | 5 |
| Cubiertas | 102 | 122 | 102 | 122 |
| Fachadas | 2 | 3 | 2 | 3 |

Partes validadas: **2**. Fichas bloqueadas o incompatibles: **0**.

## Estado por atributo

| Atributo | Partes documentadas | Partes con aplicación |
| --- | ---: | ---: |
| Alturas de alero | 180 | 178 |
| Número de plantas | 0 | 0 |
| Color de cubierta | 122 | 122 |
| Forma de cubierta | 1 | 1 |
| Pendiente de cubierta | 0 | 0 |
| Color de fachada | 3 | 3 |
| Material de fachada | 1 | 1 |
| Puertas | 0 | 0 |
| Ventanas | 0 | 0 |
| Patios | 0 | 0 |
| Cerramientos | 0 | 0 |

## Cobertura y prioridades

El plano del inspector localiza cada parte y permite filtrar las que carecen de evidencia. Los sectores se calculan respecto al origen local de la escena.

| Sector | Partes | Con aplicación | Con evidencia fotográfica | Sin aplicación ni validación |
| --- | ---: | ---: | ---: | ---: |
| NO | 70 | 22 | 4 | 46 |
| NE | 426 | 138 | 0 | 288 |
| SO | 127 | 41 | 1 | 86 |
| SE | 157 | 67 | 0 | 90 |

- Prioriza la cobertura general de los sectores **NE y SE**. Empieza por las manzanas grises del inspector.
- Para cubiertas y patios, toma una pasada cenital y otra oblicua cruzada, con solapamiento alto entre imágenes consecutivas y desplazamiento real de la cámara.
- Para fachadas, fotografía ambos lados de los tramos encajonados y toma vistas oblicuas de esquina. Busca paños, dinteles y huecos con luz uniforme. Evita apuntar al interior de viviendas.
- Para alturas, incluye fachadas completas desde su base hasta el alero y referencias visibles en varias tomas. Repite desde un punto desplazado para aportar paralaje.
- En Belmontejo, completa las manzanas al este del eje Plaza de la Fuente–cementerio con vistas cruzadas. Para las fachadas, cubre los frentes desde la plaza hacia el este y los accesos del sureste.
- En la iglesia y sus inmediaciones, las tomas de poniente ya sirven de referencia. Dedica las siguientes al lado opuesto de las viviendas cercanas y a los patios que no se ven en el lote de 2018.

## Historial de lotes

- **dron-2018-12** (2026-12-24). 14 fotos únicas, cámaras ajustadas 1/14, fotos con evidencia asociada 3/14 y 269 partes con cambios de evidencia registrados.

## Limitaciones

- Las fechas de vuelo del MDSn y de la ortofoto del recorte no están confirmadas. La fecha de descarga PNOA no es la de captura.
- Los DNG de 2018 pueden mostrar cubiertas o fachadas que hayan cambiado. El relieve, el ángulo oblicuo y las oclusiones limitan la identificación por parte.
- Las cotas de alero son estimaciones derivadas de la superficie de cubierta LiDAR. Se mantienen las plantas de Catastro y las huellas existentes.
- Las cámaras cuyo ajuste no alcanza el umbral quedan fuera de la extracción automática. Las coincidencias no permiten comprobar una reconstrucción fotogramétrica municipal.
- Fachadas, vanos, patios y cerramientos solo se corrigen con evidencia específica. Los paramentos desconocidos de las partes tratadas se dejan neutros.

La interpretación y el procedimiento se documentan en [Enriquecimiento de edificios](../enriquecimiento-edificios.md).

El cotejo SIFT encontró 5 pares con al menos 25 correspondencias de homografía. Pares con menos de 2 m de base horizontal GPS: 4. Con desplazamiento apreciable: 1. Son medidas de solapamiento, sin una reconstrucción métrica validada.

## Limitaciones

- Las fechas de vuelo del MDSn y de la ortofoto del recorte no están confirmadas. La fecha de descarga PNOA no es la de captura.
- Los DNG de 2018 pueden mostrar cubiertas o fachadas que hayan cambiado. El relieve, el ángulo oblicuo y las oclusiones limitan la identificación por parte.
- Las cotas de alero son estimaciones derivadas de la superficie de cubierta LiDAR. Se mantienen las plantas de Catastro y las huellas existentes.
- Las cámaras cuyo ajuste no alcanza el umbral quedan fuera de la extracción automática. Las coincidencias no permiten comprobar una reconstrucción fotogramétrica municipal.
- Fachadas, vanos, patios y cerramientos solo se corrigen con evidencia específica. Los paramentos desconocidos de las partes tratadas se dejan neutros.

La interpretación y el procedimiento se documentan en [Enriquecimiento de edificios](../enriquecimiento-edificios.md).
