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

## Cobertura y ajustes

| Zona | Sur | Norte | Oeste | Este | Superficie aprox. |
| --- | ---: | ---: | ---: | ---: | ---: |
| Casco | 39,9413 | 39,9506 | −2,6062 | −2,5929 | 1,174 km² |
| Entorno | 39,9100 | 39,9817 | −2,6452 | −2,5516 | 63,682 km² |

El origen `39.945842, -2.598374` corresponde al nodo de población de OpenStreetMap referenciado al Nomenclátor Geográfico del IGN. La aparición en Plaza del Coso es `39.946304, -2.598943`, con rumbo 40°. El casco contiene la iglesia, el Ayuntamiento, la zona deportiva y tramos de los tres accesos principales. [Nodo de población](https://www.openstreetmap.org/node/261370113) · [Mapa IGN](https://www.ign.es/web/catalogo-cartoteca/resources/html/043699.html) · [Vía de la plaza](https://www.openstreetmap.org/way/805996513) · [Ayuntamiento](https://palomaresdelcampo.dipucuenca.es/index.php)

La grafía de Nuestra Señora de la Asunción se corrige en la configuración sin cambiar la geometría. El contorno de la piscina procede de PNOA, situado con ayuda del localizador de direcciones. [Iglesia en OpenStreetMap](https://www.openstreetmap.org/way/804566556) · [Parroquia](https://www.diocesisdecuenca.es/parroquia/parroquia-de-ntra-sra-de-la-asuncion-58/) · [PNOA](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities) · [CartoCiudad](https://www.cartociudad.es/web/portal/directorio-de-servicios/geoprocesamiento)

La generación original usó Node.js 22.23.4, npm 10.9.9, Vite 8.4.4, Python 3.14.4 y Pillow 12.1.1. Las primeras pruebas se ejecutaron con Playwright 1.65.1 y Chromium 159.0.8154.6. Esta migración conserva exactamente el JSON y el binario de la PR #1. La cartografía sigue siendo una aproximación y queda vinculada al [procedimiento GIS común](../municipios.md).

## Prueba local LiDAR de Nuestra Señora de la Asunción

El catálogo del CNIG identifica una única tesela de tercera cobertura para la iglesia y su entorno inmediato, `PNOA_2025_CLM-ESTE_534-4422_H30_NPC01.LAZ` (1 × 1 km, 32,67 MB, 5 puntos/m² nominales). La descarga desde el entorno de trabajo cerró la conexión. Esta versión usa el producto oficial normalizado de edificación `mdsn_e025` de 2,5 m. El WCS no informa del vuelo de origen en el recorte. [Ficha de la tesela de 2025](https://centrodedescargas.cnig.es/CentroDescargas/detalleArchivo?sec=12800314) · [Modelo normalizado del IGN](https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficie-normalizado)

Se descargaron 2 638 bytes del WCS y un recorte GML con las partes del entorno. El modelo cruza el centro de cada píxel con los polígonos INSPIRE BU de la referencia `4323502VK3242S`, sin simplificar sus anillos. El generador guarda el tamaño y las huellas SHA-256 de los originales en `public/data/iglesia-lidar.json`. [WCS de superficies](https://wcs-mds.idee.es/mds?SERVICE=WCS&REQUEST=GetCapabilities) · [Catastro INSPIRE BU](https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&request=GetCapabilities)

| Volumen | Evidencia en el recorte | Representación |
| --- | --- | --- |
| Parte principal, incluida la nave | 118 píxeles tras separar la torre. Mediana 19 m y máximo 21 m sobre el terreno. En el cuerpo de la nave, los píxeles centrales suelen estar unos 2–3 m por encima de los laterales. | Cubierta interpolada, compatible con una cumbrera. La resolución limita el trazado de los cambios de pendiente. |
| Torre, extremo suroeste de la parte principal | 7 píxeles de 24–31 m, 5 de ellos entre 30 y 31 m. | Volumen delimitado por la discontinuidad de altura y recortado al Catastro. El remate plano indica la cota superior aproximada. |
| Segunda parte catastral | 6 píxeles de 10–18 m. Los extremos están junto al límite entre partes. | Cubierta interpolada de baja confianza. |

Las alturas vienen cuantizadas a metros enteros en el GeoTIFF. Para colocar la geometría en el visor se suman al MDT local de la escena. La posición del salto de la torre y los aleros quedan condicionados por el tamaño del píxel y la coincidencia entre fuentes. Las paredes cierran la envolvente y usan el color aproximado ya asociado a cada parte en el visor. El modelo se limita al volumen exterior y las cubiertas.

### Reproducción del recorte

```sh
mkdir -p data/raw/lidar
curl -fLG 'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx' \
  --data 'service=WFS&version=2.0.0&request=GetFeature&typeNames=BU:BuildingPart&srsName=EPSG::4326&bbox=39.94755,-2.59920,39.94813,-2.59839' \
  -o data/raw/lidar/iglesia-catastro.gml
curl -fLG 'https://wcs-mds.idee.es/mds' \
  --data 'SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=mdsn_e025&FORMAT=image/tiff' \
  --data 'SUBSET=x(534228,534312)&SUBSET=y(4422010,4422090)' \
  -o data/raw/lidar/iglesia-mdsn-e025.tif
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-lidar.txt
.venv/bin/python scripts/modelo_lidar.py \
  --catastro data/raw/lidar/iglesia-catastro.gml --ref 4323502VK3242S \
  --raster data/raw/lidar/iglesia-mdsn-e025.tif \
  --dividir 4323502VK3242S_part1 --corte 23 \
  --fuente 'https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficie-normalizado' \
  --salida public/data/iglesia-lidar.json
```

Para reutilizar la prueba, usa la escena y la referencia catastral del otro edificio, su recorte o sus LAZ oficiales con la proyección métrica declarada y una salida declarada como `modeloLidar` en la configuración municipal. El corte en altura es opcional y debe apoyarse en las muestras del inmueble. La ruta `--laz` se validó con PNOA2 de Segovia. Queda pendiente contrastar este inmueble con la tesela de tercera cobertura de Palomares. La vista `?lidar=0` permite comparar con la geometría anterior.

### Interpretación arquitectónica a partir de fotografías

La vista principal usa las tres fotografías facilitadas para distinguir la mampostería cálida de los sillares, las tejas de tonos envejecidos, los tres cuerpos de la torre y sus cornisas. En las caras identificables se modelan las ventanas con frontón y los huecos de arco con profundidad, además de las campanas visibles. La terraza incluye balaustres, remates de bola y cruz. La nave y el crucero llevan faldones y limas. El anexo catastral más bajo incorpora cubierta y óculo. Se destacan los contrafuertes del lado de la plaza.

Las plantas y el origen proceden de Catastro y de la escena. El nivel superior de la torre se ancla al modelo LiDAR. La subdivisión de los cuerpos, los faldones, las cornisas y los adornos se interpretan por su proporción en las fotos. La altura de las piezas individuales, su profundidad y el aparejo son aproximaciones gráficas. Las vistas frontales documentan asimismo el arco y la campana de la cara hacia la portada. Las fotos se usaron como referencia local y no se sirven desde el visor.

La configuración `modeloEdificio` selecciona un módulo con independencia de la generación LiDAR. El módulo municipal reconoce las referencias y añade su geometría a las mallas del visor. La ruta `?modelo=lidar` recupera el prototipo anterior, y `?lidar=0` muestra la escena inicial.

Las tres fotografías frontales localizan la portada en el lado opuesto a la plaza. El volumen se apoya en ese paño catastral e incorpora arco exterior profundo, tejadillo, columnas, frontón, hornacina, puerta, óculos y contrafuertes. El ancho, el vuelo y la posición dentro del paño se estiman por su relación visual con el muro y la torre. La hornacina conserva su volumen y deja sin reconstruir el detalle escultórico.

### Integración con el sistema compartido

El módulo `src/modelos/palomares/` reconoce las dos partes catastrales de la iglesia. El origen de referencia fija la posición y la cota superior aproximada de 908,342 m del prototipo MDSn, conservada para reproducir su geometría. La precisión de ese número sirve para reproducir el modelo. No expresa precisión de la medición. La vista arquitectónica funciona independientemente del recurso LiDAR. Si se regenera la escena, se transforman geometría y colisiones entre orígenes y se comprueba que las huellas siguen en su sitio. Los salientes accesibles de la portada y los contrafuertes tienen colisiones explícitas sobre el perímetro catastral. [Guía del motor](../modelos-personalizados.md)

Verificación de la adaptación: las dos partes suman 5 735 triángulos personalizados y conservan exactamente las posiciones, los colores y las coordenadas de aparejo de la versión experimental validada. En Chromium con entrada táctil emulada, el grupo de edificios tiene 67 955 triángulos en la vista original, 68 562 con LiDAR y 73 541 con el modelo personalizado. Se comprobó la recuperación ante archivos opcionales ausentes. La emulación usó SwiftShader, por lo que la fluidez en GPU móvil real queda por comprobar.
