# Generación de Palomares del Campo

Descarga forzada del 23 de diciembre de 2026. El sello de la réplica de OpenStreetMap fue `2026-12-23T15:12:10Z`. Los tamaños corresponden a los archivos normalizados de trabajo, conservados localmente en `data/raw/`.

| Entrada | Servicio | Hora UTC | Bytes |
| --- | --- | ---: | ---: |
| Partes de edificios | Catastro INSPIRE BU, BuildingPart | 15:11:00 | 4 634 080 |
| Edificios | Catastro INSPIRE BU, Building | 15:12:55 | 4 128 027 |
| Parcelas | Catastro INSPIRE CP, CadastralParcel | 15:13:41 | 2 946 065 |
| Elevación 5 m | IDEE/IGN WCS, Elevacion4258_5 | 15:13:41 | 486 486 |
| Elevación 25 m | IDEE/IGN WCS, Elevacion4258_25 | 15:13:41 | 1 058 919 |
| Ortofotografía | IGN WMS PNOA máxima actualidad | 15:13:45 | 1 106 078 |
| OpenStreetMap | Overpass, overpass-api.de | 15:13:47 | 1 373 618 |

La consulta del casco se repartió en cuatro teselas por capa de edificación y veinticinco para las parcelas. Catastro devolvió 913 edificios, 1 897 partes y 1 365 parcelas únicas. El primer servidor Overpass devolvió HTTP 504 y el segundo entregó el JSON completo. El mapa de relieve de cada escala y la ortofoto se solicitaron una vez.

## Datos publicados

- **1 903 geometrías de edificación**, registradas bajo 913 referencias catastrales y 6 geometrías complementarias de OpenStreetMap. Un edificio puede tener varias partes.
- **141 tramos de calle** procedentes de 140 vías de OpenStreetMap. Hay 44 nombres distintos y están presentes los accesos CM-2102, CM-2102a y CU-V-7031.
- **9 puntos de interés**, incluido el nodo de población. Se muestran la iglesia de Nuestra Señora de la Asunción, el Ayuntamiento, Plaza del Coso y la piscina municipal. También se generaron 297 zonas y 535 árboles.
- **Relieve** de 227 × 206 muestras cada 5 m para el casco y 320 × 319 cada 25 m para el entorno. El origen está a 884,5 m de altitud y el casco abarca de 864,1 a 910,0 m.
- **Aparición** sobre la vía cartografiada de Plaza del Coso, con 3,5 m de separación horizontal respecto a la huella de edificio más cercana. El vaso principal de la piscina se incorporó con un contorno de cuatro vértices obtenido de PNOA.

| Archivo | Bytes | SHA-256 |
| --- | ---: | --- |
| `pueblo.json` | 497 175 | `d40920bd09beb538b2964c28078a473b72530719a99d6becc06895a84adfb258` |
| `terreno.bin` | 437 970 | `6463278fa7e2c8c98a9855b762f12f4813759b841a56963d2499347f204afb0d` |

Se comprobaron los límites del casco, las coordenadas de los puntos de interés, la continuidad de los desplazamientos del binario y la longitud de sus rejillas de altura y color. Las alturas se codifican como enteros de 16 bits en little-endian y en decímetros respecto a la altitud del origen. La ortofoto y los archivos GML descargados se usan para la generación y quedan fuera de Git.
