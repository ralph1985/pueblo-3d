# Hoja de ruta de arquitectura

El plan original se conserva debajo del seguimiento. Las referencias de código y las prioridades de partida están en la [auditoría](architecture-audit.md).

## Seguimiento de la auditoría

Palomares (`00f1c3c`, [PR #84](https://github.com/ralph1985/pueblo-3d/pull/84)) y Belmontejo (`4a99b14`, [PR #83](https://github.com/ralph1985/pueblo-3d/pull/83)) comparten las mejoras hasta `common@9bac7ed`, desplegadas el 27 de diciembre de 2026 con `quality` en verde y la carga comprobada en las webs publicadas.

| Fase | Entregado y propagado a ambos municipios | Pendiente |
| --- | --- | --- |
| R1 | Actualización de Pillow a 13.0.0 para el entorno GIS. [#48](https://github.com/ralph1985/pueblo-3d/pull/48) | Seguir los avisos de la dependencia en el mantenimiento habitual. |
| R2 | Validación del JSON y del binario, y corrección de la consulta de cotas en rejillas pequeñas. Se conservó el formato v1. [#50](https://github.com/ralph1985/pueblo-3d/pull/50) | La prueba y decisión sobre pares de archivos de distintas generaciones se siguen en R5. |
| R3 | Caracterización de opciones, fallos y prioridades, seguida de la extracción de la preparación de escena de React. [#54](https://github.com/ralph1985/pueblo-3d/pull/54) · [#56](https://github.com/ralph1985/pueblo-3d/pull/56) | Evaluar plazo y cancelación de la carga base si se necesitan. |
| R4 | `quality` exige escenario listo en ambas ramas municipales, ejercita el guard de publicación y adjunta trazas de Playwright en fallo. [#49](https://github.com/ralph1985/pueblo-3d/pull/49) | Revisar el coste del build repetido. `.nvmrc` fija Node 26, la versión mayor que usa Vercel. [Guía de despliegue](deployment.md) |
| R5 | Huellas SHA-256 en caché y reemplazo atómico por archivo. Reproducción LiDAR de ambos municipios y generación completa de ambos municipios con los mismos bytes que los publicados ([#53](https://github.com/ralph1985/pueblo-3d/pull/53), [#140](https://github.com/ralph1985/pueblo-3d/pull/140)). Los manifiestos de descarga locales anteriores a las huellas no bastan para regenerar: hay que descargar de nuevo con `fetch.py`. | Evaluar la coherencia de `pueblo.json` y `terreno.bin` como conjunto. Las reglas GIS que afectan a cotas, duplicados o rasters requieren una decisión con evidencia. |
| R6 | Salas y suelos aislados por montaje. Contrato municipal separado del cargador, ensamblaje separado del render e interiores y pasos en su propio módulo. [#55](https://github.com/ralph1985/pueblo-3d/pull/55) · [#60](https://github.com/ralph1985/pueblo-3d/pull/60) · [#61](https://github.com/ralph1985/pueblo-3d/pull/61) · [#62](https://github.com/ralph1985/pueblo-3d/pull/62) | Sin trabajo pendiente en esta fase. |
| R7 | El mapa oculto deja de programar callbacks. En la muestra de escritorio con GPU, pasó de 31 a 0 oculto y se mantuvo en 31 visible. [#57](https://github.com/ralph1985/pueblo-3d/pull/57) | Sin optimizaciones previstas, según las [mediciones en iPhone](#mediciones-en-móvil-físico). Quedan sin medir la memoria, las sesiones largas y un Android modesto. |

### Refactors propagados en las PR #70 y #71

- Soporte de agentes para Claude Code y Codex. [#65](https://github.com/ralph1985/pueblo-3d/pull/65)
- Importaciones de tipos desde sus módulos de origen. [#66](https://github.com/ralph1985/pueblo-3d/pull/66)
- Controles de ratón y táctiles extraídos de `App`. [#67](https://github.com/ralph1985/pueblo-3d/pull/67)
- Detalle de fachadas separado, con caracterización de vivienda, nave y puerta abierta. [#68](https://github.com/ralph1985/pueblo-3d/pull/68)

Las tres últimas PR se comprobaron juntas en dos candidatos locales con datos municipales reales. Coincidieron las mallas y las consultas de colisión comprobadas. Los controles pasaron en Chromium de escritorio y con iPhone emulado en ambos candidatos. El [`quality` posfusión](https://github.com/ralph1985/pueblo-3d/actions/runs/52115394392) de `common@c1b22ed` pasó.

### Mediciones en móvil físico

Palomares en producción, con un iPhone (GPU de Apple, lienzo de 585×1000) y calidad normal, el 27 de diciembre de 2026. Dos tramos de 20 segundos con `?perf=panel` ([#82](https://github.com/ralph1985/pueblo-3d/pull/82)), uno por recorrido.

| Recorrido | FPS | p50 | p95 | Peor fotograma | Por debajo de 30 FPS | Montaje |
| --- | --- | --- | --- | --- | --- | --- |
| A pie y vista aérea | 56,7 | 17 ms | 22 ms | 38 ms | 0,2 % | 1.403 ms |
| De a pie a dron | 58,1 | 17 ms | 20 ms | 79 ms | 0,5 % | 1.193 ms |

El fotograma de 79 ms puede deberse al índice de colisiones, que se construye al activar el dron por primera vez. No se ha comprobado. Reabrir la optimización si se repite en vuelo o si otro dispositivo baja de 30 FPS de forma sostenida.

### Pendiente de la versión 2 del original

Lo que la versión 2 de `noentiendox/pueblo-3d` (`23eff20`) tiene y `common` no. No corre prisa: casi todo necesita antes datos reales de cada municipio.

| Mejora | Qué hace falta para retomarla |
| --- | --- |
| Más detalle en fachadas anotadas: color propio de persianas, puertas, portones, planta baja y faja entre pisos | Fachadas anotadas con fotos. Valorar llevarlo al [enriquecimiento](enriquecimiento-edificios.md) en vez de a las fichas del original |
| Reparto de una fachada entre varias partes catastrales y archivo de retoques manuales (`retoques.json`) | Un edificio anotado que lo necesite |
| Coches, porterías y más tipos de farola, contenedor y señal | Mobiliario con posición comprobada |
| Cables, canalones, contadores, antenas y salidas de humos | Observarlos en cada edificio: el original los reparte al azar |
| Descarga y montaje de un pueblo con un solo comando | Adaptarlo para que no borre los datos de otro municipio ni salte la [guía](municipios.md) |

### Otros hallazgos abiertos

- A08. Python y TypeScript comprueban los mismos casos de proyección, cambio de origen y altura del terreno. [Pruebas](pruebas.md#paridad-entre-python-y-typescript). `build.py` interpola las cotas de forma bilineal y el visor sigue los triángulos de la malla, con la mitad de nodos en el entorno. La diferencia queda caracterizada y corregirla exige regenerar ambos municipios. La orientación de los rásteres está caracterizada y la proyección local medida ([#74](https://github.com/ralph1985/pueblo-3d/pull/74)). Los GeoTIFF girados o invertidos se rechazan. Queda decidir sobre el NoData positivo de los GeoTIFF y la cabecera `NODATA_value` y la cobertura de los ASC.
- A09. El E2E de colisión de `common` ya usa la huella del fixture como oráculo y falla si se anula la colisión. La navegación por foco está corregida y probada ([#77](https://github.com/ralph1985/pueblo-3d/pull/77)). La regresión visual compara tres vistas sintéticas en `common` ([#81](https://github.com/ralph1985/pueblo-3d/pull/81)) y no cubre los edificios municipales. El recorrido offline de productor, validador y consumidor se ejecuta en `test:unit`. La CI instala Pillow y prueba también la ortofoto.
- A11. La lista de alta y los avisos de recursos ausentes están integrados ([#75](https://github.com/ralph1985/pueblo-3d/pull/75)). Queda un ejemplo v1 ejecutable y dar de alta en CI y en la protección de ramas cada municipio nuevo.

## Siguiente ciclo: modelos municipales y calidad del código

**Estado:** en curso; el avance está en la tabla siguiente. Las tablas de hallazgos y del plan describen la base revisada, salvo donde se indica lo contrario. Revisión estática del 29 de diciembre de 2026 sobre [common@ec55047](https://github.com/ralph1985/pueblo-3d/tree/ec550471b94880dfee548e64a45f5de5cbd128da), [palomares@8238ac1](https://github.com/ralph1985/pueblo-3d/tree/8238ac17378d3e68b271b570262780b8887931ca) y [belmontejo@414c579](https://github.com/ralph1985/pueblo-3d/tree/414c57939e7e6aa0717aa5945dc561a438deee66). Los tres SHA tenían CI verde. No se repitieron builds, recorridos ni mediciones de GPU para esta revisión: los hallazgos son de código, no fallos observados en producción.

La arquitectura modular y los puertos de preparación de escena ya son una buena base. No se propone reescribir el visor ni imponer una arquitectura hexagonal completa. La prioridad es proteger lo validado en los municipios, mejorar los límites del contrato y extraer responsabilidades concretas sin alterar la geometría.

### Avance a 29 de diciembre de 2026

| Fase | Entregado | Pendiente |
| --- | --- | --- |
| M1 | Herramientas de caracterización en `common`, referencia de cada modelo en su municipio y [capturas con cámara fija](pruebas.md#capturas-antes-y-después-de-un-inmueble) con `npm run capturas`. [#131](https://github.com/ralph1985/pueblo-3d/pull/131) · [#133](https://github.com/ralph1985/pueblo-3d/pull/133) · [#134](https://github.com/ralph1985/pueblo-3d/pull/134) | Guardar en cada municipio una lista de vistas con las fachadas principales: el encuadre automático no sabe cuál es. |
| M2 | Máscaras de tapias con origen y pieza, elementos independientes y reserva del inventario solo para piezas aceptadas; adoptado en ambos municipios. [#135](https://github.com/ralph1985/pueblo-3d/pull/135) · [#137](https://github.com/ralph1985/pueblo-3d/pull/137) · [#138](https://github.com/ralph1985/pueblo-3d/pull/138) | `scripts/estado-inventario.mjs` aún reserva todas las claves de `edificios`. |
| M3 | Una carpeta y una ficha por inmueble, con cada medida marcada como verificada o estimada. [#137](https://github.com/ralph1985/pueblo-3d/pull/137) · [#138](https://github.com/ralph1985/pueblo-3d/pull/138) | Llevar a `common` el tipo `FichaModelo`, hoy repetido en las dos ramas. Resolver los anclajes que las fichas dejan anotados. |
| M4 | Separados `Campo.tsx`, `edificios.ts` y `build.py`, sin cambios en la geometría ni en los datos. [#136](https://github.com/ralph1985/pueblo-3d/pull/136) · [#139](https://github.com/ralph1985/pueblo-3d/pull/139) · [#140](https://github.com/ralph1985/pueblo-3d/pull/140) | Valorar `datos.ts` y `entrada.ts` solo si una tarea lo necesita. |
| M5 | ESLint en la CI. [#132](https://github.com/ralph1985/pueblo-3d/pull/132) | Prettier en todo el código, en una PR propia y con comprobación en la CI. Propagarlo enseguida a ambos municipios y registrar el commit en `.git-blame-ignore-revs`. |
| M6 | Norma recogida en `AGENTS.md`. | Aplicarla al código nuevo, sin renombrar el existente. |

### Hallazgos a contrastar antes de implementar

| ID | Hallazgo en la base revisada | Riesgo |
| --- | --- | --- |
| M01 | [validate-models.mjs](https://github.com/ralph1985/pueblo-3d/blob/ec550471b94880dfee548e64a45f5de5cbd128da/scripts/validate-models.mjs#L25-L34) comprueba la existencia del módulo manual, pero no ejecuta sus piezas ni coteja sus referencias; las pruebas visuales compartidas usan escenas sintéticas. Palomares y Belmontejo no disponen de pruebas específicas de sus modelos manuales. | Una regresión de forma, materiales, anclaje o colisión puede pasar `quality`. |
| M02 | El contrato de [ModeloMunicipal](https://github.com/ralph1985/pueblo-3d/blob/ec550471b94880dfee548e64a45f5de5cbd128da/src/modelos/contrato.ts) expone `sinTapias` como polígonos sin origen ni vínculo explícito con la pieza aceptada. [prepararEscena](https://github.com/ralph1985/pueblo-3d/blob/ec550471b94880dfee548e64a45f5de5cbd128da/src/preparar-escena.ts#L60-L72) los aplica antes de montar los modelos, y reserva referencias para el inventario antes de saber si se podrán dibujar. | Si cambian las huellas o el origen, podrían eliminarse tapias incorrectas o perderse mejoras del fallback. No se ha observado esto con la escena vigente; en Belmontejo las diez partes manuales coinciden con sus huellas de referencia. |
| M03 | En [Palomares](https://github.com/ralph1985/pueblo-3d/blob/8238ac17378d3e68b271b570262780b8887931ca/src/modelos/palomares/index.ts), el complejo deportivo, la fuente y el Ayuntamiento comparten una única función de elementos. [integrarModelo](https://github.com/ralph1985/pueblo-3d/blob/ec550471b94880dfee548e64a45f5de5cbd128da/src/modelos/geometria.ts) descarta la malla de esa función si una pieza falla. | Una pieza inválida puede hacer desaparecer otros elementos independientes. |
| M04 | [casas.ts](https://github.com/ralph1985/pueblo-3d/blob/414c57939e7e6aa0717aa5945dc561a438deee66/src/modelos/belmontejo/casas.ts) mezcla siete partes de tres viviendas y usa primitivas de otro edificio, el Ayuntamiento. Duplica una operación de recorte de la nave. Palomares y Belmontejo tienen 8 y 7 archivos TS municipales respectivamente, unas 1.000 líneas en cada uno. | Aumenta el coste de añadir o corregir un inmueble y el riesgo de modificar otro. |
| M05 | Las fotos propias y estimaciones de edificios manuales se documentan en Markdown y en valores TS, pero no existe un vínculo estructurado por modelo con toda esa evidencia. El catálogo del inventario de Belmontejo corresponde al lote aéreo de 2018, no a todas las fotos de los modelos manuales. | Difícil reproducir decisiones y distinguir medidas verificadas de interpretaciones. |
| M06 | `src/mundo/edificios.ts` ya solo orquesta el montaje (la selección de geometría, las cubiertas, los muros y la vecindad están en módulos propios de `src/mundo/`), con referencia en `tests/fixtures/edificios.json`; `scripts/build.py` ya solo ordena los pasos de la generación (la geometría, los lectores de Catastro y OSM, el relieve, la ortofoto, las fachadas, los cerramientos y la serialización están en módulos propios de `scripts/`), con artefactos idénticos byte a byte en ambos municipios. `datos.ts` y `entrada.ts` también mezclan responsabilidades. | Cambios amplios y acoplamiento; no se justifica dividir archivos solo por longitud. `src/ui/Campo.tsx` ya está separado por responsabilidades (cámara y maqueta en `src/campo/`; palanca, sensores, casa y lista del lote en `src/ui/`); el componente principal sigue entero porque sus manejadores comparten estado. |
| M07 | TypeScript está en modo estricto y ESLint se ejecuta en la CI. El formateador está pendiente (M5). | Distintas convenciones y patrones de código entre agentes; no sustituir las pruebas por reglas de formato. |

En esa revisión Palomares incorporaba `common@ec55047`; Belmontejo aún tenía pendiente la optimización de tapias [#122](https://github.com/ralph1985/pueblo-3d/pull/122) y la versión 2.8.3. Revalidar los SHA y las diferencias antes de abrir cualquier PR; no tratar la divergencia normal del fork o de los municipios como un defecto.

### Plan incremental

| Fase | Prioridad y alcance | Criterio de aceptación |
| --- | --- | --- |
| M1 | **Primero: caracterizar modelos existentes.** Diseñar herramientas/fixtures genéricos en common y pruebas de cada modelo en su rama municipal. | Registrar SHA, referencia/parte y huella, origen, geometría (triángulos, cajas, materiales o huella determinista), colisiones, fallbacks y capturas con cámara, hora, calidad y DPR fijos. Probar geometrías reales de ambos municipios, incluidos elementos adicionales y tapias. Pasar antes del refactor. Si un modelo no puede ejecutarse, documentar el bloqueo; no presentarlo como validado. |
| M2 | **Contrato seguro de extensiones.** Resolver M02/M03 por separado, con pruebas que reproduzcan cada riesgo. | Transformar las máscaras desde su origen declarado; asociarlas a piezas aceptadas o a correcciones independientes con evidencia propia. Aislar el montaje y diagnóstico de cada elemento. Conservar las alternativas LiDAR/procedural y las protecciones explícitas del inventario; definir y probar qué sucede si un modelo reservado no es compatible. Mantener el contrato de escena v1 o migrarlo de forma aditiva y probada. **Parte común hecha:** `sinTapias` con origen y pieza opcional, `elementos` por nombre y reserva del inventario solo para piezas aceptadas ([contrato](modelos-personalizados.md)). Adoptado en Palomares y Belmontejo. |
| M3 | **Organizar los modelos por inmueble.** Separar registro, identidad y medidas/procedencia de la generación de geometría, transformaciones y colisiones. | Manifiesto municipal versionado con referencia o ID estable, origen/huella, medidas y su condición (verificada/estimada), fuentes/IDs de evidencia, estado y presupuesto de geometría. Mantener los originales y metadatos privados fuera de Git. No confundir documentación manual con atributos aplicados por el inventario. No obligar a que todas las piezas sean JSON o GLB. |
| M4 | **Primitivas compartidas y separación progresiva del motor/GIS.** | Eliminar dependencias de un inmueble sobre otro; extraer solo primitivas de semántica realmente común (ventanas, rejas, recortes, etc.). Separar selección de estrategias, cubiertas, fachadas, colisiones y partes del GIS en PR pequeñas con caracterización. Conservar coordenadas, escalas, materiales, colisiones y rendimiento; en GIS, hashes de artefactos o equivalencia demostrable. Mantener abiertas las cuestiones de A08/R5 hasta resolverlas con evidencia. |
| M5 | **ESLint y Prettier, dos PR independientes.** | Acordar reglas mínimas para TypeScript/React y un formateador único; añadir comprobaciones reproducibles y no mutantes a CI. No mezclar actualización de dependencias, autofixes de comportamiento ni reformateo masivo con una refactorización. Si hay deuda existente, acotar y registrar su reducción; no ocultar errores con excepciones globales. Preservar TypeScript estricto. **ESLint:** `npm run lint` en CI, solo reglas de errores. Deuda: `any` y `Function` sin reglas en 11 E2E, cuatro desactivaciones de hooks por línea y reglas de React Compiler sin activar (chocan con las mutaciones de `useFrame`). Prettier, pendiente. |
| M6 | **Convención de nombres en código nuevo.** | Proponer nombres ingleses para símbolos y archivos nuevos o reorganizados por una razón funcional, mantener textos del visor en español y no traducir contratos de datos, claves persistidas, topónimos ni referencias catastrales sin migración explícita. Evitar renombrados globales. |

M1 precede a M2–M4. Las tareas de herramientas M5 y convención M6 pueden planificarse independientemente si no pisan los mismos archivos; no bloquean la caracterización. El plan documental no autoriza código, fusiones ni publicación. El orquestador debe escoger una fase acotada, revisar su estado real, pedir a Rafa autorización para ejecutarla cuando corresponda y conservar los resultados en el traspaso de la PR. Si una fase requiere variaciones visibles, separarlas de refactors conservadores y pedir aprobación de la referencia visual.

Las pruebas municipales deben incluir versiones original, LiDAR y personalizada, anclajes y consultas de colisión, incompatibilidad de referencias y cambio de origen. Distinguir resultados de CI/SwiftShader, móvil emulado y móvil físico. Una revisión estática o las capturas sintéticas no acreditan fidelidad, rendimiento ni despliegue. Mantener la geometría y los artefactos ya validados hasta que una variación se justifique y apruebe separadamente.

El trabajo compartido va a `common`; los modelos, pruebas con geometría propia y manifiestos de un municipio se quedan en su rama. Integra por PR y merge commit, conservando `main` como espejo. No abras una única PR para ambos municipios, ni fusiones ni despliegues sin la autorización establecida en AGENTS.md.

## Arquitectura objetivo

Arquitectura modular con puertos y adaptadores en la preparación de la escena. El visor sigue siendo una aplicación estática. Los artefactos de escena son el contrato publicado por el GIS offline. El motor conserva Three.js y React Three Fiber como dependencias concretas en montaje y render. Las reglas que pueden probarse como datos y funciones quedan independientes del navegador.

```mermaid
flowchart LR
  Fuentes["Catastro · IGN · OSM · insumos LiDAR"] --> GIS["GIS offline · descarga, normalización, generación"]
  GIS --> Formato["Contrato escena v1 · JSON + Int16 + opcionales"]
  Formato --> Adaptadores["Adaptadores · fetch y decodificación"]
  Vite["Composición Vite · configuración y glob municipal"] --> Adaptadores
  Presentacion["React · estado visible y controles"] --> Caso["Aplicación · preparar escena y resolver alternativas"]
  Adaptadores -. "implementan las funciones de carga" .-> Caso
  Caso --> Reglas["Dominio · coordenadas, terreno, huellas y reglas de composición"]
  Caso --> Motor["Motor Three/R3F · construir y presentar la escena"]
  Motor --> Reglas
  Vite --> Municipal["Módulo municipal · geometría específica"]
  Municipal --> Motor
```

| Área | Responsabilidad y frontera |
| --- | --- |
| Dominio | Ejes, referentes de origen, decímetros, anillos y huecos, muestreo del terreno y reglas de precedencia. Funciones puras con entradas explícitas. Simulación y consultas de colisión pueden evolucionar hacia este límite cuando la caracterización permita aislarlas. |
| Aplicación | `prepararEscena(config, opciones, cargar)` como firma orientativa. Decide qué cargar y qué hacer cuando falla, conserva el paralelismo, devuelve escena y diagnósticos. Las funciones de carga son el punto de sustitución por fixtures; empezar con firmas concretas. |
| Infraestructura | En Python, clientes, caché, XML, raster, LAZ, escritura y validación. En TS, `fetch`, lectura JSON/binaria, `BASE_URL` y carga de módulos. Vite compone escenario y cargadores en el punto de entrada. Mantener el contrato de archivos independiente de sus implementaciones en ambos lenguajes. |
| Motor 3D | Construcción de mallas, instancias, iluminación, culling, simulación y colisiones con tiempo de vida por mundo. Mantener módulos de geometría pura donde ya existan. La UI llama a controles y lee el estado que presenta. |
| Presentación | React, HUD, canvas del mapa, avisos y controles. Sensores e input son adaptadores del navegador que alimentan el estado de sesión; extraer su ciclo de vida por comportamiento verificable. |
| Configuración municipal | Datos, procedencia y módulos del municipio en su rama. Mantener `ModeloMunicipal`, su acceso documentado y la prioridad de reemplazo. Un tercero debe poder llegar a `listo` mediante configuración y artefactos verificados y añadir un módulo solo para geometría específica. |

### Patrones y criterios de diseño

- **Adaptador** en lecturas externas y conversión a coordenadas locales. Inyectar funciones de carga para verificar tiempos de espera y fallbacks, con importaciones directas en composición. **Strategy** mediante las funciones concretas que ya seleccionan geometría municipal, LiDAR o procedural. **Builder** en `Malla` y composición de escena cuando se necesite controlar la propiedad de recursos.
- Aplicar **SRP** a la carga y al montaje para probarlos por separado. Verificar **LSP** con conservación de huellas, selección y colisiones al sustituir piezas. Aplicar **ISP/DIP** en puntos con una sustitución real o útil para tests, como la carga de recursos. Mantener el contrato de módulo municipal al aplicar **OCP**.
- Aplicar **DRY** a operaciones de semántica idéntica, con vectores compartidos entre Python y TS como verificador de paridad. Permitir dos implementaciones de la misma transformación cuando cada runtime la necesita. Priorizar **KISS/YAGNI** al evitar un contenedor DI, repositorios genéricos, puertos por clase, un motor paralelo, un catálogo remoto, microservicios y una reorganización global de carpetas. Reconsiderarlos cuando exista un caso reproducible que una solución pequeña no pueda atender.
- Preservar el formato v1, los nombres `pueblo.json` y `terreno.bin`, escalas y códigos de error observables acordados. El fixture de Playwright acepta hoy una escena sin campo `version`. Caracterizar ese caso y definir la política explícita para ausencia, v1 conocida y versión incompatible antes de endurecer un productor o lector. La identidad municipal compara nombre y origen según el contexto actual. Cualquier futuro identificador adicional requiere una migración aditiva probada.

## Caracterización previa

| Ref. | Prueba mínima y oráculo | Cuándo |
| --- | --- | --- |
| C1 | Una escena diminuta con archivos reales que pasen productor, validador y decodificador. Afirmar ejes E+/S+, dato vertical relativo, Int16 little-endian, signo, offsets, versión, identidad, longitudes exactas, huecos, campos finitos y atribuciones. Documentar los casos de versión de fixture y los dos fallos reproducidos. | Antes de R2 |
| C2 | Rejilla con cuatro alturas distintas, dos triángulos, diagonal, borde, punto fuera, rejilla 2×2 con salto 2, unión casco/entorno y extremos Int16. Comparar altura calculada con la cara renderizada dentro de tolerancia derivada de la cuantización de 0,1 m. | Antes de R2/R5 |
| C3 | Matriz base correcta, truncada, ausente y de otro municipio. Fallos opcionales HTTP, timeout, archivo inválido y parte inválida con otras válidas. Afirmar prioridad de pieza municipal sobre LiDAR y procedural, reserva de enriquecimiento, tapias, atribución, modos de URL y estado final visible. Usar tiempo controlado en pruebas de carga. | Antes de R3 |
| C4 | Construir dos veces la misma escena y otra distinta. Comparar salas, suelos, segmentos, spawn, cámara y totales de malla. Cubrir esquina, movimiento paralelo, hueco, puerta, limitación del mapa y colisión de dron en esquina de celda, sobrevuelo y copa. Comprobar tolerancias físicas y deduplicación con el mismo orden de resolución si se toca el índice. | Antes de R6/R7 |
| C5 | Datos brutos mínimos sin pedir red. Repetir y permutar duplicados en teselas/LiDAR, raster norte-arriba y raster no admitido o rotado, NoData, fallo de escritura, manifiesto corrupto del mismo tamaño y par JSON/binario de generaciones distintas. Comparar hashes si se preservan bytes e invariantes con tolerancia si el orden es irrelevante. | Antes de R5 |
| C6 | Proteger la publicación local: estado pendiente, rama ajena, identidad ajena, variable ausente bajo Vercel, recurso ausente y escenario listo del municipio correcto. Verificar salida del guard y del filtro simulado con entornos aislados. Probar ambos municipios y documentar `quality`. | Antes de R4 |
| C7 | E2E de colisión del fixture con el anillo real del edificio en el oráculo, teclado y foco, rótulo largo al borde, arranque sin datos en escenario pendiente, GPS negado y recurso opcional fallido. Capturas acotadas para plano en móvil y geometría en cámara fija. Controlar Chromium, fuentes, OS, hora/animaciones, viewport, DPR y renderer. Tres repeticiones iniciales como comprobación de estabilidad, con artefactos en fallo. | Antes de R6/R7 y cambios visuales |
| C8 | Línea base de rendimiento sobre el mismo SHA y ruta en dispositivo móvil real y escritorio: arranque, recorrido, mapa abierto/cerrado, activación del dron y montaje repetido. Registrar p50/p95 de tiempo de frame, tiempo de montaje, heap cuando sea observable, draw calls, triángulos, geometrías, texturas y pérdida de contexto. Fijar presupuesto una vez medida la variación de la línea base. | Antes de implementar una optimización en R7 |

Capturas y métricas deben quedar asociadas al SHA, municipio, cámara y calidad elegida. SwiftShader permite detectar regresiones funcionales y visuales reproducibles en CI. El perfilado local con GPU permite decidir si la optimización justifica el riesgo. Usar fixtures pequeños y pruebas de invariantes para evitar cargar navegadores, GPU o GIS en cada ciclo de prueba unitaria.

## PR incrementales del plan original

Jornadas de unas seis horas de trabajo, incluyendo revisión y validación, antes de esperas o aprobación de publicación. Complejidad B/M/A es baja/media/alta. Las bandas de tokens son presumibles de entrada y salida combinadas para un ciclo de implementación y revisión con contexto acotado, incluyendo repetición razonable. Son presupuestos orientativos, no mediciones ni créditos. El baseline de `quality` observado fue de unos 2,5–3,3 min por rama con ese runner y esos SHA.

| PR | Alcance y condición de cierre | Depende de | Complejidad · esfuerzo · riesgo | Recursos previstos |
| --- | --- | --- | --- | --- |
| R1 | **Pillow.** Confirmar versión corregida frente a los avisos vigentes y compatibilidad de Python. PR de dependencia, con lectura de fixtures de formatos GIS admitidos y validaciones compartidas. Revisar formatos que el flujo necesita antes de proponer restricciones explícitas. | Aprobación | B · 0,5–1 j · medio | Luna y revisión Sol; 8–20k tokens, una instalación temporal y CI |
| R2 | **Contrato de escena.** Primer parche de C1/C2 y segundo parche de validación/decodificación. Reproducir primero A02/A03 y comprobar salida apta o error legible. Conservar los dos juegos de datos municipales v1 y validar el fixture pendiente. Si crece, separar la corrección de rejilla 2×2 de la versión y los campos de dominio. | Aprobación | M · 2–3 j · medio | Luna GIS o QA y Sol para el contrato; 25–55k, CPU y Chromium |
| R3 | **Preparación de escena.** Caracterizar C3 y extraer la decisión de carga de `App`. Mantener precedencia, concurrencia, degradación y extensiones. Separar un eventual cambio de cancelación o timeout visible en otra PR. | C3 con cargadores actuales. R2 facilita la integración | M · 1–2 j · medio | Luna y revisión Sol; 15–35k, CPU y Chromium |
| R4 | **CI y publicación.** C6, política simétrica de ramas listas y trazas de Playwright como artefacto de fallo. Medir si eliminar el build duplicado simplifica la salida. Documentar comprobación de Node en el panel y endurecer de forma independiente el proceso de avisos de npm/Python si requiere otra PR. | Aprobación, sin depender de cambios de motor | B · 0,5–1,5 j · bajo | Luna QA; 8–20k, varios runners. Verificación remota de solo lectura |
| R5 | **Reproducibilidad GIS.** C5. Cambiar primero integridad de caché y escritura individual, aprovechando el patrón de reemplazo temporal de `fetch.py`. Si se requiere consistencia entre varios artefactos, caracterizar publicación del conjunto antes de cambiarla. Extraer muestreo raster o serialización por separado si preservan bytes o equivalencia demostrable. Cualquier cambio de CRS o datum requiere su propia decisión y evidencia. | C5; R2 para cambios del contrato | M/A · 2–4 j · medio/alto | Luna GIS, Sol si cambia semántica; 25–60k, fixtures y dependencias locales con generación offline |
| R6 | **Aislamiento de montaje.** Reproducir interferencia con C4. Mover salas y suelos a una instancia sólo si la prueba demuestra el defecto. Separar el contrato de tipos municipal del registro dinámico si mejora la testabilidad y preservar el acceso actual. C7 antes de tocar resultados visuales. | C4/C7. Puede implementarse sin reordenar GIS | M · 1,5–3 j · alto | Luna motor y Sol; 20–45k, Chromium y ambos municipios |
| R7 | **Rendimiento medido.** C8 primero como sesión breve. Si hay mejora, una PR para el ciclo del mapa y otras independientes para retención, rótulos o índice si el perfil lo justifica. Preservar resolución de colisiones y carga perezosa. Separar geometría de fachadas/interiores cuando una prueba facilite el cambio y su valor supere el coste de sincronizar upstream. | C4/C7/C8 según cambio. R6 si se modifica propiedad de mallas | Variable · 1–3 j iniciales · según parche | Luna motor, Sol si cambia diseño; 15–50k, GPU/móvil y perfilador |

El primer bloque de valor es R1, R2 y R4. Se pueden planificar en paralelo de dos en dos cuando el diff y los recursos sean independientes. Reestimar tras los fixtures y decidir R3, R5, R6 y R7 según evidencia y tiempo. Excluir de cada PR regeneraciones municipales completas, cambios de estilo y traslados masivos. El presupuesto total se recalcula si una fase se divide o se descarta.

## Integración y coste de delegación

- Abrir PR compartidas desde ramas temporales con base `common`. Para escritura en paralelo usar worktrees independientes y un escritor por archivo. Mantener `main` como espejo de `upstream/main`. Si un parche aislado aporta valor a upstream, prepararlo contra su base sin arrastrar datos, CI local o cambios municipales.
- Antes de cada PR contra `common`, ejecutar las pruebas enfocadas y `quality`. Verificar sobre copias de ambos municipios cuando cambie el contrato, el motor o la publicación. Para propagación usar una PR por municipio, comparar configuración, datos y atribución con la base y comprobar la ascendencia y `quality` resultante. La fusión municipal requiere autorización de publicación. Conservar el merge commit como unidad reversible mediante una PR posterior.
- Pasar a Luna el SHA, 3–8 archivos de entrada por encargo cuando sea posible, el hallazgo, la prueba que lo protege, los archivos de escritura y el límite de salida. Entregar resumen, diff y resultados en lugar del historial completo o mapas/datos generados. Sol recibe sólo decisión, evidencia, alternativas ya evaluadas y compatibilidad que hay que preservar. QA revisa por comportamiento, reutiliza fixtures y evita repetir una ejecución larga del mismo SHA sin motivo.
- Un Luna para PR sencilla. Sol coordina las complejas y revisa sistema de coordenadas, contratos, colisiones y publicación. Hasta dos subagentes a la vez. Ante un fallo, pasar a Sol el caso mínimo reproducible y un resumen del intento de Luna. Registrar modelo y consumo observable por hilo, cacheado y total cuando el cliente lo exponga, evitando estimar créditos a partir de tokens.

La propuesta inicial priorizaba R1, R2 y R4. El [seguimiento](#seguimiento-de-la-auditoría) recoge las decisiones y resultados posteriores.
