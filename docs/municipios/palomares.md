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
- **13 puntos de interés**, incluido el nodo de población. Se muestran, entre otros, la iglesia de Nuestra Señora de la Asunción, el Ayuntamiento, Plaza del Coso, la plaza de toros, el pabellón, el frontón, la pista de pádel y la piscina municipal. También se generaron 297 zonas y 535 árboles.
- **Relieve** de 227 × 206 muestras cada 5 m para el casco y 320 × 319 cada 25 m para el entorno. El origen está a 884,5 m de altitud y el casco abarca de 864,1 a 910,0 m.
- **Aparición** sobre la vía cartografiada de Plaza del Coso, con 3,5 m de separación horizontal respecto a la huella de edificio más cercana. El vaso principal de la piscina se incorporó con un contorno de cuatro vértices obtenido de PNOA.

| Archivo | Bytes | SHA-256 |
| --- | ---: | --- |
| `pueblo.json` | 497 668 | `414069a7314ad28df24fdeafb37837be24c5ff5c066b05bc48ce767b017ddc22` |
| `terreno.bin` | 437 970 | `6463278fa7e2c8c98a9855b762f12f4813759b841a56963d2499347f204afb0d` |

Se comprobaron los límites del casco, las coordenadas de los puntos de interés, la continuidad de los desplazamientos del binario y la longitud de sus rejillas de altura y color. Las alturas se codifican como enteros de 16 bits en little-endian y en decímetros respecto a la altitud del origen. La ortofoto y los archivos GML descargados se usan para la generación y quedan fuera de Git.

## Escudo municipal

Los iconos de la web (`favicon.ico`, `favicon.png` y `apple-touch-icon.png`) son versiones reducidas a PNG del [escudo de Palomares del Campo](https://commons.wikimedia.org/wiki/File:Escudo_de_Palomares_del_Campo.svg), de Asqueladd, en Wikimedia Commons, con licencia [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0). Los iconos conservan esa licencia. Según la ficha de la imagen, el escudo se aprobó por orden de 17 de noviembre de 1998 (DOCM núm. 57). El uso del escudo no indica respaldo del Ayuntamiento.

## Cobertura y ajustes

| Zona | Sur | Norte | Oeste | Este | Superficie aprox. |
| --- | ---: | ---: | ---: | ---: | ---: |
| Casco | 39,9413 | 39,9506 | −2,6062 | −2,5929 | 1,174 km² |
| Entorno | 39,9100 | 39,9817 | −2,6452 | −2,5516 | 63,682 km² |

El origen `39.945842, -2.598374` corresponde al nodo de población de OpenStreetMap referenciado al Nomenclátor Geográfico del IGN. La aparición en Plaza del Coso es `39.946304, -2.598943`, con rumbo 40°. El casco contiene la iglesia, el Ayuntamiento, la zona deportiva y tramos de los tres accesos principales. [Nodo de población](https://www.openstreetmap.org/node/261370113) · [Mapa IGN](https://www.ign.es/web/catalogo-cartoteca/resources/html/043699.html) · [Vía de la plaza](https://www.openstreetmap.org/way/805996513) · [Ayuntamiento](https://palomaresdelcampo.dipucuenca.es/index.php)

La grafía de Nuestra Señora de la Asunción se corrige en la configuración sin cambiar la geometría. El contorno de la piscina procede de PNOA, situado con ayuda del localizador de direcciones. [Iglesia en OpenStreetMap](https://www.openstreetmap.org/way/804566556) · [Parroquia](https://www.diocesisdecuenca.es/parroquia/parroquia-de-ntra-sra-de-la-asuncion-58/) · [PNOA](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities) · [CartoCiudad](https://www.cartociudad.es/web/portal/directorio-de-servicios/geoprocesamiento)

La generación original usó Node.js 22.23.4, npm 10.9.9, Vite 8.4.4, Python 3.14.4 y Pillow 12.1.1. Las primeras pruebas se ejecutaron con Playwright 1.65.1 y Chromium 159.0.8154.6. La migración inicial conservó exactamente el JSON y el binario de la PR #1.

El 27 de diciembre de 2026 se regeneró la escena con las mismas descargas, Python 3.14.4 y Pillow 13.0.0. El código de la migración inicial reproduce byte a byte sus dos archivos. Con la configuración actual, el binario no cambia y `pueblo.json` solo difiere del publicado antes en los puntos de interés: su orden y la altura del frontón, que pasa de 10,7 a 10,5 m. El manifiesto local de descargas era anterior a las huellas SHA-256 obligatorias, así que se calcularon sobre una copia de los archivos tras comprobar que sus tamaños coincidían con la tabla inicial.

El 28 de diciembre de 2026 se añadió a mano en `pueblo.json` la autoría del escudo, igual que en `creditos` de `municipios/palomares/config.json`. La geometría no cambia.

El 29 de diciembre de 2026 Rafa señaló en el modo campo 21 muros que no existen (155,6 m) junto a la Plaza del Coso, en el entorno de la iglesia y al norte de la plaza. Es su conocimiento del pueblo, sin fotografías. `src/modelos/palomares/sin-tapias.json` guarda las zonas que el visor despeja; `pueblo.json` no cambia, así que se conservan al regenerar la escena mientras no se mueva el origen. El lote recibido queda fuera de Git.

La cartografía sigue siendo una aproximación y queda vinculada al [procedimiento GIS común](../municipios.md).

## Avance del pueblo

`municipios/palomares/public/data/estado-campo.json`, declarado como `estadoCampo` en `municipios/palomares/config.json`, marca como terminadas las referencias `4718001VK3241N` (edificio auxiliar de la piscina y plaza de toros), `4818602VK3241N` (nave al este del camino), `4323502VK3242S` (iglesia) y `0001037VK3400S` (nave junto al cementerio). No hay referencias propuestas ni con fotos. El archivo es público y se actualiza con `scripts/estado-campo.mjs` según la [guía de enriquecimiento](../enriquecimiento-edificios.md#avance-del-pueblo).

## Prueba local LiDAR de Nuestra Señora de la Asunción

El catálogo del CNIG identifica una única tesela de tercera cobertura para la iglesia y su entorno inmediato, `PNOA_2025_CLM-ESTE_534-4422_H30_NPC01.LAZ` (1 × 1 km, 32,67 MB, 5 puntos/m² nominales). La descarga desde el entorno de trabajo cerró la conexión. Esta versión usa el producto oficial normalizado de edificación `mdsn_e025` de 2,5 m. El WCS no informa del vuelo de origen en el recorte. [Ficha de la tesela de 2025](https://centrodedescargas.cnig.es/CentroDescargas/detalleArchivo?sec=12800314) · [Modelo normalizado del IGN](https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficie-normalizado)

Se descargaron 2 638 bytes del WCS y un recorte GML con las partes del entorno. El modelo cruza el centro de cada píxel con los polígonos INSPIRE BU de la referencia `4323502VK3242S`, sin simplificar sus anillos. El generador guarda el tamaño y las huellas SHA-256 de los originales en `municipios/palomares/public/data/iglesia-lidar.json`. [WCS de superficies](https://wcs-mds.idee.es/mds?SERVICE=WCS&REQUEST=GetCapabilities) · [Catastro INSPIRE BU](https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&request=GetCapabilities)

| Volumen | Evidencia en el recorte | Representación |
| --- | --- | --- |
| Parte principal, incluida la nave | 118 píxeles tras separar la torre. Mediana 19 m y máximo 21 m sobre el terreno. En el cuerpo de la nave, los píxeles centrales suelen estar unos 2–3 m por encima de los laterales. | Cubierta interpolada, compatible con una cumbrera. La resolución limita el trazado de los cambios de pendiente. |
| Torre, extremo suroeste de la parte principal | 7 píxeles de 24–31 m, 5 de ellos entre 30 y 31 m. | Volumen delimitado por la discontinuidad de altura y recortado al Catastro. El remate plano indica la cota superior aproximada. |
| Segunda parte catastral | 6 píxeles de 10–18 m. Los extremos están junto al límite entre partes. | Cubierta interpolada de baja confianza. |

Las alturas vienen cuantizadas a metros enteros en el GeoTIFF. Para colocar la geometría en el visor se suman al MDT local de la escena. La posición del salto de la torre y los aleros quedan condicionados por el tamaño del píxel y la coincidencia entre fuentes. Las paredes cierran la envolvente y usan el color aproximado ya asociado a cada parte en el visor. El modelo se limita al volumen exterior y las cubiertas.

### Reproducción del recorte

```sh
mkdir -p municipios/palomares/data/raw/lidar
curl -fLG 'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx' \
  --data 'service=WFS&version=2.0.0&request=GetFeature&typeNames=BU:BuildingPart&srsName=EPSG::4326&bbox=39.94755,-2.59920,39.94813,-2.59839' \
  -o municipios/palomares/data/raw/lidar/iglesia-catastro.gml
curl -fLG 'https://wcs-mds.idee.es/mds' \
  --data 'SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=mdsn_e025&FORMAT=image/tiff' \
  --data 'SUBSET=x(534228,534312)&SUBSET=y(4422010,4422090)' \
  -o municipios/palomares/data/raw/lidar/iglesia-mdsn-e025.tif
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-lidar.txt
PUEBLO=palomares .venv/bin/python scripts/modelo_lidar.py \
  --catastro municipios/palomares/data/raw/lidar/iglesia-catastro.gml --ref 4323502VK3242S \
  --raster municipios/palomares/data/raw/lidar/iglesia-mdsn-e025.tif \
  --dividir 4323502VK3242S_part1 --corte 23 \
  --fuente 'https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficie-normalizado' \
  --salida municipios/palomares/public/data/iglesia-lidar.json
```

Para reutilizar la prueba, usa la escena y la referencia catastral del otro edificio, su recorte o sus LAZ oficiales con la proyección métrica declarada y una salida declarada como `modeloLidar` en la configuración municipal. El corte en altura es opcional y debe apoyarse en las muestras del inmueble. La ruta `--laz` se validó con PNOA2 de Segovia. Queda pendiente contrastar este inmueble con la tesela de tercera cobertura de Palomares. La vista `?lidar=0` permite comparar con la geometría anterior.

### Interpretación arquitectónica a partir de fotografías

La vista principal usa las tres fotografías facilitadas para distinguir la mampostería cálida de los sillares, las tejas de tonos envejecidos, los tres cuerpos de la torre y sus cornisas. En las caras identificables se modelan las ventanas con frontón y los huecos de arco con profundidad, además de las campanas visibles. La terraza incluye balaustres, remates de bola y cruz. La nave y el crucero llevan faldones y limas. El anexo catastral más bajo incorpora cubierta y óculo. Se destacan los contrafuertes del lado de la plaza.

Las plantas y el origen proceden de Catastro y de la escena. El nivel superior de la torre se ancla al modelo LiDAR. La subdivisión de los cuerpos, los faldones, las cornisas y los adornos se interpretan por su proporción en las fotos. La altura de las piezas individuales, su profundidad y el aparejo son aproximaciones gráficas. Las vistas frontales documentan asimismo el arco y la campana de la cara hacia la portada. Las fotos se usaron como referencia local y no se sirven desde el visor.

La configuración `modeloEdificio` selecciona un módulo con independencia de la generación LiDAR. El módulo municipal reconoce las referencias y añade su geometría a las mallas del visor. La ruta `?modelo=lidar` recupera el prototipo anterior, y `?lidar=0` muestra la escena inicial.

Las tres fotografías frontales localizan la portada en el lado opuesto a la plaza. El volumen se apoya en ese paño catastral e incorpora arco exterior profundo, tejadillo, columnas, frontón, hornacina, puerta, óculos y contrafuertes. El ancho, el vuelo y la posición dentro del paño se estiman por su relación visual con el muro y la torre. La hornacina conserva su volumen y deja sin reconstruir el detalle escultórico.

### Integración con el sistema compartido

El módulo `src/modelos/palomares/` reconoce las dos partes catastrales de la iglesia. El origen de referencia fija la posición y la cota superior aproximada de 908,342 m del prototipo MDSn, conservada para reproducir su geometría. La precisión de ese número sirve para reproducir el modelo. No expresa precisión de la medición. La vista arquitectónica funciona independientemente del recurso LiDAR. Si se regenera la escena, se transforman geometría y colisiones entre orígenes y se comprueba que las huellas siguen en su sitio. Los salientes accesibles de la portada y los contrafuertes tienen colisiones explícitas sobre el perímetro catastral. [Guía del motor](../modelos-personalizados.md)

`tests/unit/modelo-palomares.test.mjs` compara los modelos y sus colisiones con `tests/fixtures/modelo-palomares.json`, según la [guía de pruebas](../pruebas.md#caracterización-de-modelos-municipales); no valida la fidelidad ni el aspecto en pantalla.

Verificación de la adaptación: las dos partes suman 5 735 triángulos personalizados y conservan exactamente las posiciones, los colores y las coordenadas de aparejo de la versión experimental validada. En Chromium con entrada táctil emulada, el grupo de edificios tiene 67 955 triángulos en la vista original, 68 562 con LiDAR y 73 541 con el modelo personalizado. Se comprobó la recuperación ante archivos opcionales ausentes. La emulación usó SwiftShader, por lo que la fluidez en GPU móvil real queda por comprobar.

### Organización por inmueble

`src/modelos/palomares/` tiene una carpeta por inmueble: `iglesia`, `plaza-toros`, `auxiliar-piscina`, `nave-este`, `complejo`, `fuente`, `ayuntamiento`, `nave-cementerio` y `cementerio`. Cada `ficha.ts` recoge identidad, partes catastrales, origen, estado, fuentes, medidas principales con su condición y presupuesto de triángulos; la geometría lee de ella esas medidas. Las coordenadas de dibujo y los anclajes siguen junto a la geometría. `index.ts` registra las piezas y `primitivas.ts` reúne lo que comparten varios inmuebles.

Las fichas describen el valor que usa el código, también donde no coincide con esta guía: el pabellón lleva alero a 899,9 m y cumbrera a 902,6 m, frente a los 900 y 903 m redondeados que se citan más abajo. Figuran como `experimental` salvo `nave-cementerio` y `cementerio`, porque no consta aquí una validación expresa de los demás inmuebles. Las medidas marcadas con la fuente `codigo` no tienen procedencia anotada.

## Plaza de toros

La planta circular corresponde a la parte **4718001VK3241N_part2** de Catastro INSPIRE BU, con unos 1 160 m² y unos 38,5 m de diámetro exterior. El centro de la planta queda en torno a 39,9437064° N y 2,5943245° O. La otra parte de la misma referencia pertenece a una construcción al norte y conserva su representación previa. La ortofoto permite estimar un ruedo de aproximadamente 27 m de diámetro. La relación de plazas de toros coincide con la ubicación en el complejo de la piscina. [Catastro INSPIRE BU](https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&request=GetCapabilities) · [PNOA máxima actualidad](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities) · [Relación de plazas de Castilla-La Mancha, p. 25](https://fundaciontorodelidia.org/wp-content/uploads/2020/12/Memoria-Wikitauro-2019.pdf#page=25)

Se contrastaron dos recortes de 65 × 65 m del WCS de superficies en ETRS89 / UTM 30N, entre X 534625–534690 e Y 4421555–4421620. En el `mds05` de 5 m, diez de once celdas dentro de un radio de 10 m dan 895 m. Las celdas entre 17 y 19,9 m del centro oscilan entre 897 y 900 m. En el MDS normalizado `mdsn_e025` de 2,5 m predominan los píxeles sin señal de edificación en el centro y las alturas de 2–4 m entre los retornos de edificación del borde. Las celdas del perímetro pueden mezclar muro, gradas y vegetación próxima. La forma abierta se confirma en ambas vistas aportadas. [WCS](https://wcs-mds.idee.es/mds?SERVICE=WCS&REQUEST=GetCapabilities) · [MDS del IGN](https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficies)

El modelo reemplaza la cubierta procedural por un ruedo de arena, graderío escalonado y muro perimetral. Usa la planta catastral para el borde exterior y una cota representativa de 899 m para el remate. El acabado del ruedo se eleva ligeramente sobre el terreno de la escena donde ambos se cruzan. Los siete peldaños simplifican el perfil visible y su número queda por verificar. La geometría conserva la colisión del perímetro catastral. Quedan por contrastar el acceso al recinto, los detalles de peldaños y los materiales concretos. Los brutos y las imágenes de referencia quedan fuera de Git.

La vista personalizada muestra el modelo abierto. Las vistas `?modelo=original` y `?modelo=lidar` conservan la representación anterior de la plaza. Los datos LiDAR del recinto se han usado para acotar la altura del modelo personalizado.

### Complejo deportivo y piscina

El recorte PNOA del entorno usa EPSG:25830 (X 534575–534765, Y 4421495–4421695) y se contrastó con las dos vistas aportadas y un recorte INSPIRE BU. La escena representa el conjunto, desde el pabellón al oeste hasta las pistas y la nave al otro lado del camino. La ampliación se carga en el mismo módulo municipal que la plaza de toros. [Piscina municipal en el catálogo del Ayuntamiento](https://palomaresdelcampo.dipucuenca.es/index.php/shortcodes/catalogo-de-servicios) · [PNOA máxima actualidad](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities)

- **Pabellón.** Cubierta rojiza a dos aguas sobre una planta aproximada de 28 × 46 m trazada en ortofoto. El Catastro consultado y la escena carecen de su huella. El MDS de 5 m presenta cotas dispares, con una banda de 899–902 m y otra cerca de 895 m. Por eso el alero y la cumbrera se modelan como estimaciones de 900 y 903 m. Si aparece una huella catastral solapada al regenerar, se omite la copia del pabellón.
- **Piscinas.** Se conserva el vaso principal y se reconstruye su andén claro. Se añade el vaso pequeño y su borde a partir de la ortofoto. La escena mantiene su representación de la arboleda.
- **Pistas y pasos.** Se distinguen la pista de pádel verde y el frontón claro, identificados por Rafa y rotulados por separado. El pádel incorpora el contorno y una red central simplificada. El frontón conserva sus muros en L y el conjunto tiene dos conexiones pavimentadas. Las alturas se estiman a partir de las vistas porque el MDS mezcla suelo y bordes estrechos. Quedan por contrastar el tipo y la altura del cerramiento de la pista de pádel.
- **Cubiertas próximas.** El edificio auxiliar de la piscina (`4718001VK3241N_part1`) lleva cubierta rojiza a cuatro aguas. La nave al este del camino (`4818602VK3241N_part1`) lleva cubierta gris a dos aguas. Ambas conservan su huella catastral. Las cotas del MDS sirven para aproximar el volumen y la ortofoto para el perfil y el color.

Una tercera fotografía aérea facilitada por Rafa muestra la barrera roja del ruedo con remate claro, el callejón, la barandilla y el tono gris del graderío. También confirma el color verde de las caras interiores del frontón y las líneas blancas y amarillas de su solera. Se incorporan como aproximaciones visuales, conservando las plantas, cotas y colisiones existentes. La toma no permite medir los espesores, fijar los accesos del ruedo ni comprobar el cerramiento del pádel. La ubicación de esta última pista sigue basada en las vistas generales y la ortofoto. El archivo queda fuera de Git en `data/raw/plaza-toros/foto-fronton.jpg`. Una segunda vista a nivel del frontón confirma que los paños verdes sobresalen mucho sobre la solera. Se elevan ambos muros con alturas aproximadas de 7,2 y 5,8 m según su escala visual; son estimaciones, pendientes de medición.

El pabellón, los muros del frontón y el vaso pequeño incorporan colisiones. Las superficies pavimentadas siguen el terreno y no bloquean el paso. La prueba conserva los brutos en `municipios/palomares/data/raw/plaza-toros/`, excluido de Git.

## Plaza del Coso

Las fotografías aportadas muestran una fuente en el centro de una plaza pavimentada y arbolada. Se añade una fuente circular esquemática en el centro identificado sobre el recorte PNOA (aprox. 39,946244 N, 2,598720 O). Su forma y dimensiones son aproximadas. Las demás fachadas fotografiadas siguen pendientes de identificación catastral y modelado individual. Los originales permanecen fuera del repositorio.

Hasta diciembre de 2026, el alzado simplificado del Ayuntamiento se situaba sobre la arista de la parte catastral `4321010VK3242S_part3`, coincidente con el Ayuntamiento en OpenStreetMap. Las fotografías aportan el blanco de la fachada, las persianas rojizas y los balcones oscuros. El número y la distribución de los huecos son aproximados y necesitan revisión visual.

La torre con reloj se representa con cubierta de teja y esfera simplificada. Su colocación y altura son aproximaciones visuales pendientes de comprobación.

El cruce de Catastro con PNOA sitúa la parte `4321017VK3242S_part4` en la construcción con cubierta azul al sur de la plaza. La asignación provisional al bar era incorrecta y se ha retirado. Las fotos de calle no bastan por sí solas para asignar con seguridad el bar y el edificio con terraza a sus partes catastrales.

El dibujo estrellado de la fuente y el mástil con altavoces de la torre se representan de forma simplificada a partir de las fotos.

## Tema visual

El bloque `tema` de `municipios/palomares/config.json` toma sus valores de la [web de Palomares del Campo](https://palomaresdelcampo.conquense.dev/), en concreto de `src/styles/tokens.css` y `docs/design-system.md` de su repositorio, consultados en diciembre de 2026.

| Claves | Token de la web |
| --- | --- |
| `texto`, `portada`, `accionTexto` | `--color-ink` `#19342d` |
| `principal` | `--color-forest` `#2f6652` |
| `textoSuave` | `--color-muted` `#4a685b` |
| `fondo`, `portadaTexto` | `--color-paper` `#f4f1e9` |
| `sobrePrincipal` | `--color-surface` `#fffdf8` |
| `control` | `--color-sage` `#d8e6d6` |
| `portadaTextoSuave` | `--color-sage-light` `#b7d0bc` |
| `portadaAcento`, `accion` | `--color-ochre` `#e5b77e` |

El título en Georgia a dos colores y los botones de pastilla siguen la portada de la web. Todas las parejas de texto y fondo superan el contraste AA de WCAG; la más ajustada es `textoSuave` sobre `control`, con 4,74:1. El escudo es `municipios/palomares/public/favicon.png`, con la atribución que ya figura en `creditos`. Georgia no viene instalada en todos los sistemas; donde falte se usa la letra con serifa que ofrezca el navegador.

## Nave junto al cementerio y cementerio

Dos piezas independientes, aprobadas por Rafa en vista previa el 30 de diciembre de 2026: `nave-cementerio` (`0001037VK3400S_part1`) y `cementerio` (`16157A51605191_part1` a `part3`). Conservan las huellas catastrales y sus colisiones. Si una huella cambia, la pieza se rechaza y vuelve la geometría procedural.

Fuentes: Catastro INSPIRE BU (huellas); WCS de superficies del IGN, recortes `mds05` y `mdsn_e025` de la nave (EPSG:25830, X 533800-533910, Y 4421725-4421785) y `mds05` y `mdsn_v025` del cementerio (X 533700-533900, Y 4421550-4421700); ortofoto PNOA máxima actualidad (X 533750-533870, Y 4421620-4421710); fotografías cedidas por un vecino para este uso, que no se incluyen en el repositorio ni se sirven desde el visor.

**Nave.** Las cotas y las posiciones del portón y del cartel salen de ajustar una cámara a las fotografías con los vértices catastrales como referencia (desajuste de pocos píxeles; se estima una incertidumbre del orden de 0,5 m). Todas figuran como estimadas. El MDS da una cumbrera de 891-892 m, coherente con los 892,1 m adoptados. Sobre el terreno son unos 4 m de zócalo, 7,5 m de alero y 9,5 m de cumbrera, con un portón de 6,8 m de ancho. Los lados norte y oeste no se han fotografiado: llevan solo zócalo y chapa lisa, con el color supuesto por simetría. El cartel va en blanco. No se modelan la arqueta, el desagüe, el cable ni los aperos.

Se retira, solo si la nave se dibuja, el tramo de una tapia generada que cruzaba el acceso al portón: una de las fotos está tomada desde encima de su línea sin ningún muro.

**Cementerio.** El recinto (`part3`) se dibujaba como un edificio con ventanas y aleros; ahora es una tapia encalada de 2,2 m. La única foto es lejana y a contraluz y solo muestra el lado norte: el resto de la tapia se supone igual, apoyado en que la ortofoto muestra el recinto cerrado. El frente de la entrada queda sin tapia porque el edificio blanco se ve hasta el suelo, aunque conserva la colisión catastral. El edificio de la entrada (cubierta de un agua, dos huecos y chimenea), la caseta de ladrillo y los cipreses tienen alturas estimadas; los cipreses se sitúan por la ortofoto y su altura se ha subido respecto al MDS de vegetación (5-7 m), que suaviza las copas estrechas. No se modelan puerta, tumbas, farolas propias ni los árboles sin hoja de la entrada.


## Recorrido del 31 de diciembre de 2026

Fotografías hechas por Rafa con el modo campo: nueve entregas, 34 tomas y 33 archivos distintos. Tres tomas salieron en negro y dos de ellas son el mismo archivo, así que hay 31 útiles. Los originales quedan fuera de Git; sus huellas están en `data/enriquecimiento/palomares/catalogo.json`, con el lote `campo-2026-12-31`. Los rótulos comerciales van en blanco.

Las plantas salen de Catastro INSPIRE BU y de la ortofoto PNOA de máxima actualidad. Las alturas y los huecos se interpretan de las fotos sin medición y constan como estimados en cada `ficha.ts`. Todo figura como `experimental` hasta que Rafa lo valide.

| Carpeta | Contenido | Sin confirmar |
| --- | --- | --- |
| `ayuntamiento` | `4321010VK3242S_part3`: sustituye a la fachada superpuesta anterior; dos alas, cuerpo central con arco, torre con dos relojes y mástil | Traseras, lisas |
| `edificio-arcos` | `4421002VK3242S_part4` y `part5`: soportales, planta de ventanales y terraza con arcos | Traseras (`part1` a `part3`), procedurales |
| `bloque-amarillo` | `4422002VK3242S_part1` y `part2`, y `4422003VK3242S_part2`: biblioteca y fachada sur | Extremo oeste (x 37-41), supuesto por continuidad; no se representa el cambio de alero del lado sur de la biblioteca |
| `esquina-farmacia` | `4522607VK3242S_part3` y `part4`: chaflán con balcón, toldillos y cruz | Lados norte y oeste |
| `bloque-blanco` | `4322007VK3242S_part2`: tres plantas con portón | Resto de fachadas |
| `ermita` | `16157A51705405_part1`: nave, espadaña, pórtico abierto, anexo norte, solado y verja | Lado norte, supuesto igual al sur; el anexo no tiene huella catastral |
| `naves-silos` | `4223401VK3242S_part1` y `part2`, y `16157A51605143_part1` a `part3`: dos naves con chapa verde, nave gris, dos silos y elevador | Hastial este de la bóveda y buena parte de la nave gris |
| `parques` | Explanada de la parada, parque de arena, isleta del cruce norte, jardín de la plaza de la iglesia y alameda junto a la cabecera | Posición exacta de juegos y árboles, con un error de 3 a 7 m del GPS |

Los árboles de hoja caduca de `parques` se representan sin hoja, como en las fotos de diciembre; los que genera la ortofoto siguen con copa.

**Cubiertas.** Los edificios del casco llevan faldón de teja hacia la calle y tapa plana detrás; las aguas reales están pendientes.

**Tapias.** Las 12 respuestas «No existe» se aplicaron con `aplicar-muros.mjs`: 359,2 m en `sin-tapias.json`. Además se retiran, solo si se dibuja su pieza, la tapia alta del parque de arena, sustituida por un murete, la malla del lado sur de la ermita, sustituida por una verja, un tramo ante el hastial de la bóveda y otro ante la torre del Ayuntamiento.

**Límites.** El motor no permite todavía quitar desde un modelo los árboles ni las matas generados: algunos se cuelan en los solados y tapan parte de la ermita y de la isleta norte.

## Decoración de Navidad

Los adornos de `src/modelos/palomares/navidad.ts` (árboles, luces, guirnaldas, coronas y nieve) son de fantasía: no son un dato del pueblo ni proceden de ninguna fuente.
