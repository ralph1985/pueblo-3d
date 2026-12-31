# Enriquecimiento progresivo de edificios

La unidad de trabajo es una **parte catastral**. Se mejora cada atributo para el que hay evidencia, se conserva su procedencia y se mantiene el estilo del visor. Las iglesias y otros modelos personalizados conservan su propio contrato. [Modelos personalizados](modelos-personalizados.md) · [Generación municipal](municipios.md)

## Incorporar un lote

1. Si las fotos son de un vecino, no las abras hasta que Rafa confirme que las ha revisado. Reúne las fotografías propias o autorizadas y confirma su fecha y cobertura. Archiva los originales y metadatos completos en una carpeta privada fuera de Git y de cualquier directorio servido. Organízalos por municipio y lote.
2. Registra el lote en `data/enriquecimiento/<municipio>/catalogo.json`. Usa un ID basado en el SHA-256, conserva la huella completa y reutiliza los derivados y el análisis anterior. El hash detecta duplicados exactos. Revisa las copias con distinto formato y las tomas casi idénticas antes de contarlas como perspectivas independientes.
3. Identifica el inmueble y cada parte cotejando Catastro INSPIRE, ortofotos PNOA, IGN/PNOA LiDAR y OSM cuando corresponda. OSM puede aportar nombres, usos y contexto. Comprueba el año y la resolución de cada insumo. Una vista de cubierta puede dejar la fachada sin documentar.
4. Genera candidatos de alero y color de cubierta a partir del MDS normalizado y la ortofoto. Introduce las observaciones fotográficas como atributos ya cotejados con la huella. Distingue la fuente principal de cada valor de las que solo apoyan la identificación. Revisa confianza, fecha, perspectiva, resolución y oclusión antes de sustituir evidencia existente.
5. Regenera el inventario y el informe. Comprueba referencias, contornos exteriores, huecos, origen y valores de partida. Si hay cambios, conserva la ficha bloqueada hasta reasociarla. El cambio de origen detiene la regeneración. Comprueba separadamente cuántas **referencias** y **partes** tienen mejoras por fuente y atributo.
6. Revisa el aspecto, las colisiones y el coste en móvil frente a la vista anterior. Ofrece los enlaces por Tailnet para la validación visual. Tras la aprobación, integra primero la funcionalidad del motor y después el inventario y los datos del pueblo, en PR separadas a `main`.

## Archivos

| Archivo | Contenido |
| --- | --- |
| `data/enriquecimiento/<municipio>/catalogo.json` | ID, hash, fecha de captura y lote. |
| `data/enriquecimiento/<municipio>/base.json` | Proveedores, ediciones conocidas, referencias protegidas, limitaciones, prioridades y metadatos no sensibles del lote. |
| `data/enriquecimiento/<municipio>/observaciones.json` | Observaciones por atributo y parte con origen y huellas comprobados. |
| `municipios/<id>/public/data/<inventario>.json` | Inventario versionado y legible por el visor y los informes. Decláralo como `inventarioEdificios` en la configuración municipal. |
| `docs/municipios/<id>-enriquecimiento.md` | Informe acumulativo generado por script. |

Un inventario v1 contiene el ID municipal, el origen de la escena, las fuentes, los lotes con sus ID de fotos, una lista de referencias protegidas y las fichas por ID de parte. Cada ficha conserva el contorno, los huecos, los valores previos, los atributos documentados, las carencias, el estado de validación y el historial de cambios. Las referencias aceptadas son de 14 caracteres, con sufijo opcional `_partN`. Las fichas con `bloqueada` se conservan para cotejo y quedan excluidas de la aplicación.

Cada atributo incluye `valor`, `principal` (ID de su fuente principal), `fuentes`, `fecha`, `confianza` y `estado`. Incluye ID de fotos de un lote cuando la evidencia es fotográfica. Usa `estimado` para interpretaciones, `verificado` tras una comprobación explícita y `desconocido` con valor nulo para información insuficiente. Una fuente indica su tipo y puede incluir fecha, licencia y URL HTTPS. Los tipos actuales son `cartografia`, `lidar`, `ortofoto`, `fotografia`, `modelo` y `otro`.

Incluye en el archivo público atributos, referencias, geometría ya presente en la escena y procedencia segura. Un ID de foto permite cotejarla localmente. Conserva las imágenes, nombres privados, EXIF/XMP, coordenadas y poses de cámara fuera de Git y de `public/`. El parámetro del inspector controla su visibilidad y cualquier visitante puede leer los recursos públicos.

## Procedimiento local

```sh
# Entorno GIS separado de Node.
python3 -m venv .venv
.venv/bin/pip install -r requirements-lidar.txt opencv-python-headless

# LOTES y TRABAJO apuntan a carpetas privadas externas a Git.
# MUNICIPIO apunta a data/enriquecimiento/<id>. RAW apunta a los recortes geográficos.
.venv/bin/python scripts/registrar_fotos.py "$LOTES" "$TRABAJO" "$MUNICIPIO/catalogo.json" --lote "$LOTE"
.venv/bin/python scripts/generar_inventario.py municipios/<id>/public/data/pueblo.json municipios/<id>/config.json "$RAW/orto.jpg" "$RAW/mdsn.tif" \
  "$MUNICIPIO/catalogo.json" municipios/<id>/public/data/inventario-edificios.json "$MUNICIPIO/base.json" \
  --lote "$LOTE" --fecha "$FECHA" --observar "$MUNICIPIO/observaciones.json"
PUEBLO=<id> npm run validate:models
PUEBLO=<id> python3 scripts/informe_enriquecimiento.py municipios/<id>/public/data/pueblo.json municipios/<id>/public/data/inventario-edificios.json "$INFORME"
```

Obtén el MDSn de edificación desde el WCS del IGN con un recorte ajustado al casco. Documenta el producto, la resolución y la edición cuando conste. Conserva los GeoTIFF y la ortofoto fuera de Git. El generador registra las huellas SHA-256 de los insumos usados. La fecha del lote indica su incorporación y la fecha del catálogo indica la captura. [MDSn del IGN](https://pnoa.ign.es/pnoa-lidar/modelo-digital-de-superficie-normalizado) · [WCS](https://wcs-mds.idee.es/mds?SERVICE=WCS&REQUEST=GetCapabilities)

El generador estima el alero con celdas LiDAR interiores y sube por separado la cubierta procedural. La escena no recibe cambios de plantas, inclinación, patios o huecos que carezcan de medición suficiente. Los colores se separan en familias para aplicar una paleta estilizada. Los valores verificados se conservan. A igualdad de confianza, el generador considera fecha y calidad de muestra. Guarda un evento por cada cambio e ignora reprocesamientos idénticos.

### Fuentes aún en evaluación

El ajuste automático de cámaras y el análisis de solapamiento del primer prototipo permanecen en la rama experimental. Incorpora al inventario compartido únicamente observaciones fotográficas ya cotejadas, incluidas las obtenidas mediante herramientas externas. Antes de usar fotogrametría para dimensiones, comprueba controles, paralaje, residuos y escala.

Los escaneos **LiDAR terrestres del iPhone** podrán aportar alturas locales, geometría de fachada y medidas de elementos vistos desde la calle. Registra la fecha, el alcance observado, el método y la incertidumbre. Comprueba la escala y el anclaje respecto a la parcela y usa los escaneos como evidencia complementaria del LiDAR aéreo. Mantén las nubes y metadatos en almacenamiento privado, especialmente si captan interiores o personas. El flujo actual recibe observaciones ya verificadas y carece de procesamiento de estos escaneos.

## Visor y validación

El recurso es opcional, con límite de carga y comprobación de cada parte. La comprobación de CI rechaza las fichas inválidas. En el visor se omiten las partes incompatibles y sigue disponible el resto de la escena. El renderer conserva las huellas de colisión, los modelos personalizados y las fachadas previamente documentadas. Deja neutros los paños desconocidos de las partes tratadas.

- `?inspector=1` activa el plano de estados, los filtros, los enlaces de comparación y la ficha por parte.
- `?enriquecimiento=0` conserva la escena anterior al inventario y sus modelos personalizados.
- `?modelo=original`, `?lidar=0` y `?modelo=lidar` conservan sus significados previos. Los enlaces de comparación limpian el alias antiguo `lidar=0` y los parámetros que no correspondan antes de elegir otra vista.
- El inspector indica qué atributos documentados se aplican en la vista actual. El informe separa documentación y aplicación en el modo enriquecido predeterminado. Comparte las reglas de elegibilidad del visor, con exclusión de las partes reservadas por modelos municipales o LiDAR. Usa la fuente **principal** de cada atributo. Una parte con LiDAR y fotografía puede figurar en ambas categorías. El plano indica un estado prioritario para que los colores sigan siendo legibles.

Para abrir el primer lote en Palomares, parte de sus insumos cartográficos, crea su catálogo, protege las referencias de su iglesia personalizada y comprueba la escena sin inventario antes de registrar las primeras fichas. Para próximos vuelos, cubre los sectores con mayor número de fichas pendientes y añade vistas oblicuas de esquina y del lado opuesto de las fachadas. Combina pasadas con solapamiento y desplazamiento real de la cámara.

## Fotos que llegan del modo campo

El modo campo (`?campo`, «Fotografiar casas» en los ajustes) exporta las fotos con un `lote.json` (`tipo: pueblo-3d/lote-campo`, `version: 1`) que lleva el municipio, el origen de la escena y, por foto, archivo, referencia, parte, posición, rumbo, vista, lectura del GPS y nota. Llegan por correo de tres formas:

- Un ZIP con las fotos en `fotos/`.
- En los navegadores que no comparten ZIP, las fotos sueltas (nueve como mucho) y un `.txt` con el mismo JSON, donde `archivo` es el nombre sin carpeta.
- Un ZIP descargado y adjuntado a mano.

Cada envío es un solo correo, con 15 fotos como mucho y menos de 18 MB. Las fotos viajan reducidas a 2500 px de lado mayor: en esos casos `ancho` y `alto` son los de la copia y `original` guarda las medidas y los bytes de la que sigue en el móvil. «Guardar o compartir el ZIP», en las opciones avanzadas, lleva todas las originales.

Guarda los originales fuera de Git. Quien envía autoriza a usar las fotos para mejorar la maqueta, no a publicarlas, y puede retirarlas escribiendo a la dirección de contacto.

El apartado de privacidad de la web compromete a dos cosas:

- Una persona mira cada foto antes de pasarla a cualquier herramienta de inteligencia artificial, y borra o recorta las que muestren personas reconocibles o matrículas. Un agente no abre un lote recibido hasta que Rafa confirme esa revisión.
- Las fotos, el correo y sus copias se borran como mucho 12 meses después de recibirlos. Anota la fecha de llegada junto a los originales. El catálogo de huellas y las observaciones se conservan.

### Nombre para los créditos

Al enviar, el vecino puede marcar «Quiero salir en los créditos» y escribir un nombre o apodo. El lote lleva entonces `colaborador: { "nombre": "…", "permiso": true, "fecha": "…" }`, con la fecha en que se preparó el envío; sin permiso o sin nombre, la clave no existe. El ZIP de «Opciones avanzadas» no la lleva. El nombre no va en el nombre del archivo ni en el asunto.

Nada se publica solo. Para que un nombre salga en los créditos:

1. Rafa lo revisa y lo confirma. Un agente no publica nombres por iniciativa propia.
2. Se añade a `colaboradores` en `municipios/<id>/config.json` ([municipios](municipios.md#colaboradores)) y se ejecuta `PUEBLO=<id> npm run validate:models`.

Quien pida retirarlo: quítalo de la lista y publica de nuevo. El historial de Git puede conservarlo, y así se le avisa antes de enviar.

## Avance del pueblo

`municipios/<id>/public/data/<avance>.json`, declarado como `estadoCampo` en `municipios/<id>/config.json`, es opcional y apunta referencias catastrales en tres listas: `terminadas`, `propuestas` y `conFotos`. El resto está sin datos. Terminada significa aprobada a mano: ni los datos del inventario ni su confianza bastan. Los edificios con modelo propio ya validado se apuntan igual, uno a uno.

```sh
node scripts/estado-campo.mjs municipios/<id>/public/data/pueblo.json municipios/<id>/config.json municipios/<id>/public/data/estado-campo.json
node scripts/estado-campo.mjs municipios/<id>/public/data/pueblo.json municipios/<id>/config.json municipios/<id>/public/data/estado-campo.json terminada REF1 REF2
node scripts/estado-campo.mjs municipios/<id>/public/data/pueblo.json municipios/<id>/config.json municipios/<id>/public/data/estado-campo.json quitar REF1
PUEBLO=<id> npm run validate:models
```

El contador llama casa a la referencia con uso residencial en el Catastro; naves, almacenes y demás van aparte. En `?campo` los vecinos ven «Ya está» o «Faltan fotos»; `?campo=equipo` enseña los cuatro estados. El archivo es público.

Quien pide no salir no tiene estado propio ni lista pública: su referencia se quita con `quitar` y queda como cualquier casa sin datos. No la marques como terminada. El resto de pasos está en [Retirar una casa](#retirar-una-casa).

## Retirar una casa

El visor ofrece dejarla «como un volumen genérico, sin colores, puertas ni detalles sacados de fotos» y borrar las fotos recibidas.

1. Quita sus partes de todo lo que las describa: el inventario, `observaciones.json`, los modelos y retoques de `src/modelos/<id>/` y, si existe, `municipios/<id>/fachadas.json`. Quita también su referencia de `estado-campo.json` con `estado-campo.mjs … quitar`. Si solo borras la ficha del inventario, la siguiente regeneración la recrea desde `observaciones.json`.
2. Regenera el informe, valida con `PUEBLO=<id>` y compruébala en el visor.
3. Pide a Rafa que borre las fotos y copias que tenga, y que tome nota en privado para que un lote posterior no la recupere.
4. No la señales: ni referencia, ni dirección, ni motivo en la rama, los commits, la PR o el CHANGELOG. El historial de Git conserva lo anterior; díselo a Rafa para que lo valore.
5. Publica como [arreglo urgente](branching.md#arreglo-urgente-hotfix).

## Respuestas sobre muros y otros sitios

El lote puede llevar `respuestas` (con `formatoRespuestas: 1`), y entonces quizá ninguna foto. Cada una tiene `id`, `tipo`, `fecha`, `nota` y `punto` (metros de la escena y coordenadas). En las de `tipo: muro`, `respuesta` es `no-existe`, `distinto`, `bien` o `falta`; `clase` es `tapia`, `contencion` o nula; `linea` es el trozo tocado en metros de la escena y `geo` el mismo en coordenadas; `material` acompaña a `distinto`. Las de `tipo: punto` llevan `categoria` (`parque`, `arbol`, `mobiliario`, `calle` u `otro`). Las fotos de una respuesta llevan su `id` en `respuesta`.

En el móvil de quien responde, lo marcado como `no-existe` deja de verse con la misma función que usa `sinTapias`; los datos no cambian. Nada se aplica solo: se aplica lo que se apruebe. Los tramos no tienen identificador, así que se trabaja con la línea. `zonasSinTapias(linea)` de `src/campo/muros.ts` da los polígonos para `sinTapias`, estrechos para no llevarse otro muro (si el origen ha cambiado, antes `enEscena(origen, geo)`). `retoque(linea)` da el equivalente para `municipios/<id>/cerramientos.json`; `build.py` actúa sobre el cerramiento más cercano a menos de 2,5 m, así que tras regenerar comprueba que es el mismo. Un muro de contención se quita con `retoque(linea, true)`.

`scripts/aplicar-muros.mjs` hace ese paso con las tapias. Sin el último argumento solo informa; con él, añade las zonas a un JSON que el modelo del municipio pasa a `sinTapias`. También quita los cabos de menos de 2,5 m que queden de un muro tocado y señala con «VECINO» cualquier otro muro afectado.

```sh
node scripts/aplicar-muros.mjs lote.json municipios/<id>/public/data/pueblo.json municipios/<id>/config.json
node scripts/aplicar-muros.mjs lote.json municipios/<id>/public/data/pueblo.json municipios/<id>/config.json src/modelos/<id>/sin-tapias.json
```
