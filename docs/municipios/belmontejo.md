# Generación de Belmontejo

Escenario experimental de Belmontejo (Cuenca). Las coordenadas usan WGS84. El casco es el recorte de trabajo del visor y el entorno da continuidad visual al relieve.

## Cobertura

| Zona | Sur | Norte | Oeste | Este | Superficie aprox. |
| --- | ---: | ---: | ---: | ---: | ---: |
| Casco | 39,8175 | 39,8258 | −2,3507 | −2,3388 | 0,94 km² |
| Entorno | 39,7895 | 39,8540 | −2,3870 | −2,3035 | 51,20 km² |

El origen `39.82171158, -2.34518795` es el punto de población de CartoCiudad. Se contrastó con la referencia del núcleo de PARES y con PNOA. El casco cubre la trama urbana, el cementerio, las instalaciones deportivas al oeste y el acceso y el cauce al sur. El MDT25 extiende el relieve aproximadamente 3,5 km en cada dirección, hasta la distancia de niebla del visor. [CartoCiudad](https://www.cartociudad.es/geocoder/api/geocoder/find?id=800001625&type=poblacion) · [PARES](https://pares.cultura.gob.es/ParesBusquedas20/catalogo/autoridad/84594) · [PNOA máxima actualidad](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities)

## Fuentes y reproducción

La escena se genera según el [procedimiento GIS común](../municipios.md). Catastro aporta las huellas, partes y parcelas. IDEE/IGN aporta los modelos MDT05 y MDT25. La ortofoto PNOA aporta el color del suelo y la vegetación estimada. OpenStreetMap aporta el viario, los usos del suelo y los elementos etiquetados. El manifiesto de descarga y la ortofoto quedan en `data/raw/`. [Catastro INSPIRE](https://www.catastro.hacienda.gob.es/webinspire/index.html) · [Servicios IDEE/IGN](https://www.ign.es/web/ign/portal/ide-area-nodo-ide-ign) · [OpenStreetMap](https://www.openstreetmap.org/copyright)

Descarga forzada del 23 de diciembre de 2026. La réplica de OpenStreetMap estaba actualizada a las 18:29:58 UTC. La consulta de Overpass se completó en `maps.mail.ru`. Los tamaños corresponden a los archivos normalizados de trabajo.

| Entrada | Servicio | Hora UTC | Bytes |
| --- | --- | ---: | ---: |
| Partes de edificios | Catastro INSPIRE BU, BuildingPart | 18:30:10 | 1 901 251 |
| Edificios | Catastro INSPIRE BU, Building | 18:31:15 | 1 931 474 |
| Parcelas | Catastro INSPIRE CP, CadastralParcel | 18:31:46 | 1 850 408 |
| Elevación 5 m | IDEE/IGN WCS, Elevacion4258_5 | 18:31:47 | 388 912 |
| Elevación 25 m | IDEE/IGN WCS, Elevacion4258_25 | 18:31:47 | 849 282 |
| Ortofotografía | IGN WMS PNOA máxima actualidad | 18:31:51 | 1 157 065 |
| OpenStreetMap | Overpass, maps.mail.ru | 18:31:57 | 117 468 |

Catastro devolvió 434 edificios, 781 partes y 783 parcelas únicas. Las dos capas de edificación se consultaron en cuatro teselas cada una y la de parcelas en 25. Para repetir la generación con los brutos ya descargados de esta zona basta con `PUEBLO=belmontejo python3 scripts/build.py` en el entorno GIS. La generación usó Python 3.14.4 y Pillow 12.1.1.

## Lugares y aparición

| Lugar | Geometría y verificación |
| --- | --- |
| Iglesia de Nuestra Señora de la Asunción | Huella junto al cementerio, contrastada con PNOA. Se añade el nombre de la parroquia a la geometría existente. [OSM](https://www.openstreetmap.org/way/369543545) · [Diócesis de Cuenca](https://www.diocesisdecuenca.es/parroquia/parroquia-de-la-asuncion-de-ntra-sra/) |
| Ayuntamiento | La Casa Consistorial está en `6183022WK5068S`, referencia que CartoCiudad asigna a Pósito, 5 y que coincide con las fotografías de campo. La huella de [OSM](https://www.openstreetmap.org/way/1500211305) queda unos 25 m al noreste y aún sitúa el rótulo del visor. [CartoCiudad](https://www.cartociudad.es/geocoder/api/geocoder/find?q=Calle%20P%C3%B3sito%205%20Belmontejo) |
| Plaza de la Fuente y fuente-abrevadero | Se usa el nodo de la plaza en la superficie abierta que muestra PNOA y el punto de agua existente para el rótulo de la fuente. La ficha 11 de la CHJ documenta el conjunto. Usar el centro de la vía que devuelve CartoCiudad situaría la aparición dentro de una huella catastral. [Plaza en OSM](https://www.openstreetmap.org/node/5585160510) · [Fuente en OSM](https://www.openstreetmap.org/node/3733221866) · [Inventario CHJ](https://www.chj.es/es-es/ciudadano/publicaciones/Captulos/Regad%C3%ADos%20tradicionales%2C%20patrimonio%20y%20paisaje%20en%20el%20Alto%20J%C3%BAcar%20conquense/09_Inventario.pdf#page=9) |
| Plaza del Horno y cementerio | Posiciones conservadas de OpenStreetMap y contrastadas con el espacio abierto y el recinto visibles en PNOA. [Plaza en OSM](https://www.openstreetmap.org/node/5585161424) · [Cementerio en OSM](https://www.openstreetmap.org/way/369543543) |
| Piscina municipal, pista deportiva y frontón | Las tres geometrías coinciden con el vaso, la pista y el frontón visibles en PNOA. El pliego municipal confirma el uso del recinto de la piscina. [Piscina en OSM](https://www.openstreetmap.org/way/998233833) · [Pista en OSM](https://www.openstreetmap.org/way/998233835) · [Frontón en OSM](https://www.openstreetmap.org/way/998233838) · [Pliego municipal](https://www.bandomovil.com/userFiles/NV/NVsZePLIEGOPISCINA.pdf#page=1) |

La aparición se sitúa en la parte abierta de la Plaza de la Fuente, en `39.8218602, -2.3445918`, con rumbo 338° hacia el paso abierto al noroeste. En el modelo queda a 15,5 m de la huella de edificación más cercana y a 5,7 m del cerramiento generado más próximo. Se comprueba la transitabilidad en el visor. La accesibilidad física de la plaza no se ha auditado.

## Escudo municipal

Los iconos de la web (`favicon.ico`, `favicon.png` y `apple-touch-icon.png`) salen del [escudo](https://belmontejo.conquense.dev/assets/images/escudo.png) de belmontejo.conquense.dev, consultado el 28 de diciembre de 2026. Rafa confirmó que es el correcto. Sustituye al de belmontejo.dipucuenca.es, publicado antes por error. El original mide 512 × 512 px. Se quitó el fondo blanco exterior, se recortó y se cambió el tamaño.

No constan la autoría ni la licencia de esa imagen. Rafa decidió usarla como símbolo del municipio. No está cubierta por la licencia del código, y su uso no indica respaldo del Ayuntamiento. Si el Ayuntamiento lo pide, se retira y se vuelve al icono genérico.

La autoría se añadió a mano en `pueblo.json`, igual que en `creditos` de `municipios/belmontejo/config.json`. La geometría no cambia.

## Datos generados

- 780 partes de edificios correspondientes a 434 referencias catastrales.
- 61 tramos viarios de OpenStreetMap con 27 nombres distintos. Se incluye el acceso CU-V-7046.
- 3 tramos de cauce, 5 zonas de uso del suelo, 13 puntos de interés y 1 384 árboles estimados.
- Rejilla del casco de 204 × 184 muestras cada 5 m, con cotas de 827,9 a 908,7 m. El entorno usa 286 × 287 muestras cada 25 m, con cotas de 809,8 a 986,0 m. El origen está a 850,1 m.

| Archivo | Bytes | SHA-256 |
| --- | ---: | --- |
| `pueblo.json` | 218 006 | `93b0a4f20d62a1224ec41f28302f18ce956b30f881b79e340c807ec590950889` |
| `terreno.bin` | 351 844 | `0adbfb072f95873d709443f948b015511e69e46b51a6bb2ad6ca3d0ddf29308f` |

## Avance del modo campo

`municipios/belmontejo/public/data/estado-campo.json`, declarado como `estadoCampo` en `municipios/belmontejo/config.json`, marca como terminadas cinco referencias con modelo propio: `6083004WK5068S`, `6083010WK5068N` y `6183811WK5068S` (viviendas de calle), `6185602WK5068N` (iglesia) y `6183022WK5068S` (Casa Consistorial y consultorio). Las listas `propuestas` y `conFotos` quedan vacías: no se publica ninguna lista de casas con fotos. Se actualiza con `scripts/estado-campo.mjs`, según la [guía de enriquecimiento](../enriquecimiento-edificios.md).

## Limitaciones

Las alturas de edificios, fachadas, cubiertas, tipos de árbol y cerramientos se aproximan mediante las reglas del generador. No se usaron fotografías de fachadas ni un inventario de arbolado. Los rótulos del casco siguen la cobertura de OSM y CartoCiudad. La fuente y el abrevadero tienen un rótulo, sin modelado individual de sus caños, y las plazas se señalan con puntos. En pantallas estrechas los rótulos más largos pueden quedar recortados por el borde del plano. El rótulo del Ayuntamiento sigue en la huella de OSM, desviada respecto al edificio. Quedan fuera el consultorio como punto independiente y la ermita del área recreativa de San Benito, cuya posición no se corroboró en la cartografía utilizada.

Los créditos del visor identifican Catastro, IGN (CC BY 4.0) y OpenStreetMap (ODbL). El código y el carácter experimental no comercial del proyecto mantienen las condiciones de `LICENSE.md` y `NOTICE`.

## Iglesia de Nuestra Señora de la Asunción

Prototipo local de la rama `experiment/belmontejo-church`. El centro del edificio está en torno a 39,82236° N y 2,34641° O. La parcela y el edificio INSPIRE corresponden a **6185602WK5068N**. La ortofoto PNOA orienta el conjunto y la vía OSM identifica el punto de interés. [Catastro INSPIRE BU](https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&request=GetCapabilities) · [PNOA máxima actualidad](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities) · [OSM](https://www.openstreetmap.org/way/369543545)

| Parte en `pueblo.json` | Huella en ETRS89 / UTM 30N | Interpretación |
| --- | ---: | --- |
| `6185602WK5068N_part1` | 432,7 m² | Nave, cabecera y saliente norte, con la portada en el paño sur. |
| `6185602WK5068N_part2` | 38,3 m² | Planta noreste del campanario, de aproximadamente 6 × 6,4 m. |

El WFS para el recorte de comprobación del 24 de diciembre de 2026 devuelve los dos polígonos con los sufijos de parte intercambiados respecto al GML de la escena. Se verificaron las áreas y los centroides en UTM. Para el LiDAR se usa el GML de la generación original del 23 de diciembre. Al regenerar, coteja cada polígono geográficamente antes de vincular los IDs. El módulo personalizado coteja todos los vértices en el origen de referencia, admitiendo cambios de sentido y vértice inicial del anillo con una tolerancia de 45 cm.

### Altimetría y reproducción

Se consultó el catálogo de tercera cobertura para el entorno de la cuadrícula UTM km 555 / 4408. La conexión HTTP con el CNIG se cerró antes de recibir resultados, por lo que queda pendiente confirmar la edición y obtener la nube LAZ de la tesela. Se usaron dos recortes de 70 × 70 m del WCS del IGN, con coordenadas ETRS89 / UTM 30N. El MDS normalizado de edificación `mdsn_e025` tiene paso de 2,5 m y cotas relativas cuantizadas a metros. El MDS de 5 m `mds05` aporta una comprobación independiente de la envolvente absoluta y también puede incluir vegetación. La malla comparativa combina el MDSn con el MDT05 de la escena. El WCS del recorte no identifica el año del vuelo. Los datos se atribuyen a PNOA-LiDAR (IGN/CNIG), obra derivada bajo CC BY 4.0. [Producto MDSn](https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficie-normalizado) · [WCS](https://wcs-mds.idee.es/mds?SERVICE=WCS&REQUEST=GetCapabilities) · [Catálogo LiDAR](https://centrodedescargas.cnig.es/CentroDescargas/modelos-digitales-elevaciones)

| Volumen | Evidencia | Cota aproximada en el modelo personalizado |
| --- | --- | --- |
| Nave y saliente norte | 61 muestras en la parte principal. En la nave predominan 5–8 m sobre el terreno, con puntos en torno a 886 m sobre su eje. La parte principal incluye muestras altas próximas al borde del campanario. | Cumbrera de nave a 886,6 m, aleros resultantes de faldones aproximados y cresta del saliente norte a 886,1 m. |
| Campanario | Cuatro muestras interiores de 5, 7, 10 y 12 m. En la parte principal, las muestras inmediatamente al sur del límite llegan a 13 m relativos y 889,7 m de cota estimada. El MDS de 5 m alcanza 889 m en el entorno de la torre. | Alero a 887,9 m y cumbrera corta a 889,6 m. La planta del campanario se toma de Catastro y se contrasta con las vistas aéreas, con independencia de la celda LiDAR que recibe el máximo. |

Las cotas decimales anteriores fijan la geometría del visor. Su incertidumbre es del orden del metro o mayor por el paso de malla, el ajuste entre fuentes y el relieve en ladera. La comparación LiDAR interpola las muestras dentro de cada parte, incluido el salto de cota repartido entre ambas al muestrear cerca del lindero. La cubierta de la torre se interpreta con las fotos, que muestran cuatro faldones y una cumbrera corta. La huella y la malla LiDAR tienen sus propios modos de comparación para revisar esta divergencia.

Conserva `municipios/belmontejo/data/raw/catastro_partes.gml` de la generación de la escena o asegúrate de reproducir sus IDs y polígonos. Los GeoTIFF y el recorte GML de comprobación quedan fuera de Git. El JSON derivado guarda tamaños y SHA-256 de los dos insumos usados para la malla.

```sh
mkdir -p municipios/belmontejo/data/raw/lidar
curl -fLG 'https://wcs-mds.idee.es/mds' \
  --data 'SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=mdsn_e025&FORMAT=image/tiff' \
  --data 'SUBSET=x(555900,555970)&SUBSET=y(4408210,4408280)' \
  -o municipios/belmontejo/data/raw/lidar/mdsn.tif
PUEBLO=belmontejo .venv/bin/python scripts/modelo_lidar.py \
  --catastro municipios/belmontejo/data/raw/catastro_partes.gml --ref 6185602WK5068N \
  --raster municipios/belmontejo/data/raw/lidar/mdsn.tif \
  --fuente 'https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficie-normalizado' \
  --salida municipios/belmontejo/public/data/iglesia-lidar.json
PUEBLO=belmontejo npm run validate:models
```

### Arquitectura y revisión

Las vistas diurnas y aéreas facilitadas muestran la mampostería cálida, los sillares, la teja envejecida, la portada sur con dintel y hojas de madera tachonadas, y los contrafuertes ataludados. La vista cercana del campanario permite distinguir dos vanos de medio punto con campanas en la cara este, una saetera y una ventana enrejada. Se modeló además el hueco visible en el lateral de la torre y la pequeña ventana del testero oeste. La vista de conjunto permite situar las limas y el cambio de faldón sobre el cuerpo norte. La vista nocturna sirve de contraste para el volumen general. Las fotografías se consultaron localmente como referencia y quedan fuera del repositorio y del visor. Las dimensiones de vanos, herrajes, aleros y contrafuertes son estimaciones visuales. Los interiores, las caras o detalles sin evidencia suficiente y la forma exacta del remate metálico quedan sin reconstruir.

El modelo está en `src/modelos/belmontejo/iglesia/` y usa las mallas, el aparejo, los perfiles de revolución y el contrato de colisiones del visor. La cubierta de cada parte y los cinco contrafuertes se representan con geometría agrupada. Las cinco plantas adicionales aportan 20 segmentos de colisión, además de los anillos catastrales que conserva el motor. Los vanos se representan como huecos con profundidad y el exterior sigue siendo el límite transitable.

La compilación y los validadores de datos y modelos pasaron. En Chromium con entrada táctil emulada y WebGL 2 por software se entró en las tres vistas y se activó la vista aérea. Los grupos de edificios suman 29 207 triángulos en `?modelo=original`, 29 467 en `?modelo=lidar` y 29 987 en `?modelo=personalizado`. Los tres modos usan 86 mallas en la escena. La iglesia personalizada aporta 896 triángulos, 780 más que la versión original. El módulo diferido pesa 3,65 kB comprimidos. La fluidez y la revisión arquitectónica sobre un móvil real quedan pendientes. [Guía de modelos personalizados](../modelos-personalizados.md)

## Casa Consistorial y consultorio

Modelo experimental de `6183022WK5068S_part1` en `src/modelos/belmontejo/casa-consistorial/`. La portada mira al noroeste y el consultorio ocupa el lateral suroeste.

- **Fuentes:** huella de Catastro INSPIRE, alero del MDSn PNOA-LiDAR (855,6 m, ya recogido en el inventario) y tres fotografías propias del 25 de diciembre de 2026. Los originales quedan fuera del repositorio.
- **Estimado:** posiciones y dimensiones de huecos, balcones, esquinales, escalones y rampa, medidas sobre las fotografías rectificadas. La cubierta a cuatro aguas y su cumbrera se interpretan a partir de los aleros.
- **Sin evidencia:** la trasera y el lateral noreste quedan lisos. Los rótulos se representan sin texto.
- **Discrepancias:** Catastro declara una planta y las fotografías muestran dos. El MDT05 baja unos 4,7 m a lo largo del lateral suroeste, un desnivel que las fotografías no parecen mostrar. Falta comprobarlo sobre el terreno.

## Viviendas de calle

Modelos experimentales en las carpetas `vivienda-porche/`, `vivienda-patio/` y `vivienda-balaustrada/` de `src/modelos/belmontejo/`, a partir de la huella de Catastro y diez fotografías propias del 25 de diciembre de 2026, que quedan fuera del repositorio.

| Referencia | Rasgos | Partes |
| --- | --- | ---: |
| `6083004WK5068S` | Encalada, zócalo de laja, porche y cancela | 3 |
| `6083010WK5068N` | Ladrillo visto, patio con verja y escalera exterior | 3 |
| `6183811WK5068S` | Ladrillo y revoco, balaustrada y portón | 1 |

- **Estimado:** alturas, huecos, cubiertas, chimeneas, verjas y escaleras, a ojo o sobre fotografías rectificadas.
- **Sin evidencia:** las traseras quedan lisas o simplificadas. No se reproducen vehículos, matrículas ni números de portal.
- **Tapias:** cada vivienda declara en `despejado`, y `despejado.ts` para el hueco entre dos de ellas, las zonas donde las fotografías muestran que no existen las tapias generadas.

## Organización del modelo

`src/modelos/belmontejo/index.ts` es el registro. Cada inmueble tiene su carpeta con `ficha.ts` (identidad, medidas principales con su condición y fuente, estado y presupuesto de triángulos), la huella y la geometría. Ningún inmueble importa de otro: lo común está en `primitivas.ts`, `primitivas-vivienda.ts`, `pieza.ts` y `referencia.ts`. Las fichas solo recogen las medidas principales; el resto de coordenadas de dibujo sigue en la geometría. Las marcadas con la fuente `sinConstancia` son valores del código sin procedencia documentada.

## Prueba del modelo

`tests/unit/modelo-belmontejo.test.mjs` compara cada parte y sus colisiones con `tests/fixtures/modelo-belmontejo.json`. También comprueba que cada parte tiene ficha, que cada medida cita una fuente declarada y que ningún inmueble supera su presupuesto de triángulos. Describe el modelo actual, no acredita su fidelidad; dos paños (`6083004WK5068S_part2` y `6183811WK5068S_part1`) cambian de triángulos con solo reordenar cálculos.

## Tema visual

El bloque `tema` de `municipios/belmontejo/config.json` toma sus valores de la [web de Belmontejo](https://belmontejo.conquense.dev/), en concreto de `src/styles/tokens.less` de su repositorio, consultado en diciembre de 2026.

| Claves | Token de la web |
| --- | --- |
| `texto`, `portada` | `--color-text` `#17333c` |
| `principal` | `--color-action` `#14566f` |
| `textoSuave` | `--color-text-muted` `#40575c` |
| `fondo` | `--color-bg` `#f5f7f3` |
| `control` | `--color-bg-subtle` `#e8eee7` |
| `sobrePrincipal`, `accionTexto` | `--color-on-action` `#ffffff` |
| `portadaTexto` | `--color-text-inverse` `#f8faf6` |
| `portadaTextoSuave`, `portadaAcento` | `--color-hero-eyebrow` `#e2f0d8` |
| `accion` | `--color-territory` `#4c6d43` |

El título en Source Serif 4 de peso 700 y las esquinas de 6 px siguen la web. Todas las parejas de texto y fondo superan el contraste AA de WCAG; la más ajustada es `accionTexto` sobre `accion`, con 5,87:1. El botón verde contrasta 2,27:1 con el bloque oscuro, como en el aviso de cookies de la web: se distingue por su texto blanco. El escudo es `municipios/belmontejo/public/favicon.png`, con la atribución que ya figura en `creditos`.

## Decoración de Navidad

Los adornos de `src/modelos/belmontejo/navidad.ts` (árboles, luces, guirnaldas, coronas y nieve) son de fantasía: no son un dato del pueblo ni proceden de ninguna fuente.
