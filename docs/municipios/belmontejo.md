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

Catastro devolvió 434 edificios, 781 partes y 783 parcelas únicas. Las dos capas de edificación se consultaron en cuatro teselas cada una y la de parcelas en 25. Para repetir la generación con los brutos ya descargados de esta zona basta con `python3 scripts/build.py` en el entorno GIS. La generación usó Python 3.14.4 y Pillow 12.1.1.

## Lugares y aparición

| Lugar | Geometría y verificación |
| --- | --- |
| Iglesia de Nuestra Señora de la Asunción | Huella junto al cementerio, contrastada con PNOA. Se añade el nombre de la parroquia a la geometría existente. [OSM](https://www.openstreetmap.org/way/369543545) · [Diócesis de Cuenca](https://www.diocesisdecuenca.es/parroquia/parroquia-de-la-asuncion-de-ntra-sra/) |
| Ayuntamiento | Huella de OSM sobre la edificación visible en PNOA. DIR3 y la Junta sitúan la dirección postal en Pósito, 5. El portal geocodificado queda a unos 20–25 m de la huella y no se ha verificado la puerta sobre el terreno. [OSM](https://www.openstreetmap.org/way/1500211305) · [DIR3](https://administracion.gob.es/pagFront/espanaAdmon/directorioOrganigrama/entidadesLocales/entidadesLocales.htm?idProvincia=16&idUniOrganica=L01160344) · [CartoCiudad](https://www.cartociudad.es/geocoder/api/geocoder/candidates?q=Calle%20P%C3%B3sito%205%20Belmontejo&limit=1) |
| Plaza de la Fuente y fuente-abrevadero | Se usa el nodo de la plaza en la superficie abierta que muestra PNOA y el punto de agua existente para el rótulo de la fuente. La ficha 11 de la CHJ documenta el conjunto. Usar el centro de la vía que devuelve CartoCiudad situaría la aparición dentro de una huella catastral. [Plaza en OSM](https://www.openstreetmap.org/node/5585160510) · [Fuente en OSM](https://www.openstreetmap.org/node/3733221866) · [Inventario CHJ](https://www.chj.es/es-es/ciudadano/publicaciones/Captulos/Regad%C3%ADos%20tradicionales%2C%20patrimonio%20y%20paisaje%20en%20el%20Alto%20J%C3%BAcar%20conquense/09_Inventario.pdf#page=9) |
| Plaza del Horno y cementerio | Posiciones conservadas de OpenStreetMap y contrastadas con el espacio abierto y el recinto visibles en PNOA. [Plaza en OSM](https://www.openstreetmap.org/node/5585161424) · [Cementerio en OSM](https://www.openstreetmap.org/way/369543543) |
| Piscina municipal, pista deportiva y frontón | Las tres geometrías coinciden con el vaso, la pista y el frontón visibles en PNOA. El pliego municipal confirma el uso del recinto de la piscina. [Piscina en OSM](https://www.openstreetmap.org/way/998233833) · [Pista en OSM](https://www.openstreetmap.org/way/998233835) · [Frontón en OSM](https://www.openstreetmap.org/way/998233838) · [Pliego municipal](https://www.bandomovil.com/userFiles/NV/NVsZePLIEGOPISCINA.pdf#page=1) |

La aparición se sitúa en la parte abierta de la Plaza de la Fuente, en `39.8218602, -2.3445918`, con rumbo 338° hacia el paso abierto al noroeste. En el modelo queda a 15,5 m de la huella de edificación más cercana y a 5,7 m del cerramiento generado más próximo. Se comprueba la transitabilidad en el visor. La accesibilidad física de la plaza no se ha auditado.

## Datos generados

- 780 partes de edificios correspondientes a 434 referencias catastrales.
- 61 tramos viarios de OpenStreetMap con 27 nombres distintos. Se incluye el acceso CU-V-7046.
- 3 tramos de cauce, 5 zonas de uso del suelo, 13 puntos de interés y 1 384 árboles estimados.
- Rejilla del casco de 204 × 184 muestras cada 5 m, con cotas de 827,9 a 908,7 m. El entorno usa 286 × 287 muestras cada 25 m, con cotas de 809,8 a 986,0 m. El origen está a 850,1 m.

| Archivo | Bytes | SHA-256 |
| --- | ---: | --- |
| `pueblo.json` | 217 871 | `ac9ad3e676c56c6d29da5a3bbb8b73744cc69e7f4a66737d788fa820f1e0b9b5` |
| `terreno.bin` | 351 844 | `0adbfb072f95873d709443f948b015511e69e46b51a6bb2ad6ca3d0ddf29308f` |

## Limitaciones

Las alturas de edificios, fachadas, cubiertas, tipos de árbol y cerramientos se aproximan mediante las reglas del generador. No se usaron fotografías de fachadas ni un inventario de arbolado. Los rótulos del casco siguen la cobertura de OSM y CartoCiudad. La fuente y el abrevadero tienen un rótulo, sin modelado individual de sus caños, y las plazas se señalan con puntos. En pantallas estrechas los rótulos más largos pueden quedar recortados por el borde del plano. Se conserva la incertidumbre sobre la puerta del Ayuntamiento. Quedan fuera el consultorio como punto independiente y la ermita del área recreativa de San Benito, cuya posición no se corroboró en la cartografía utilizada.

Los créditos del visor identifican Catastro, IGN (CC BY 4.0) y OpenStreetMap (ODbL). El código y el carácter experimental no comercial del proyecto mantienen las condiciones de `LICENSE.md` y `NOTICE`.
