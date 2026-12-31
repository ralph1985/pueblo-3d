# Instrucciones de trabajo

Este fork mantiene visores 3D experimentales y no comerciales generados con cartografía abierta. El original es `noentiendox/pueblo-3d` (`upstream`) y el fork es `ralph1985/pueblo-3d` (`origin`).

## Ramas y publicación

- `main`, la rama por defecto, contiene el motor, la GIS, las pruebas, la CI, la documentación y todos los pueblos. Trabaja en ramas cortas `feat/`, `fix/`, `data/` o `docs/` desde `main`, con commits en inglés, y abre la PR a `main`. Exige la comprobación `quality`, las conversaciones resueltas y un merge commit, sin aprobaciones de GitHub. No despliega.
- Usa siempre `gh … -R ralph1985/pueblo-3d`: sin `-R` apunta al proyecto original y la PR podría abrirse allí. Por ejemplo, `gh pr create -R ralph1985/pueblo-3d --base main`.
- `live` es lo publicado: un commit de `main` con `quality` en verde, que avanza por push fast-forward, sin PR. **Avanzarla despliega los dos pueblos en producción: solo cuando Rafa diga «publica».** La única excepción al camino son los [arreglos urgentes](docs/branching.md#arreglo-urgente-hotfix) (`hotfix/...`), que después vuelven a `main`.
- `upstream-mirror` es el espejo de `upstream/main`: solo consulta y fast-forward, nunca se fusiona. Las novedades que Rafa elija se reimplementan, con su atribución ([ADR 0003](docs/adr/0003-original-como-referencia.md)).
- `palomares` y `belmontejo` son ramas antiguas de respaldo: no reciben cambios, no despliegan y no se borran sin permiso de Rafa.
- No uses squash, rebase ni force push en las integraciones permanentes. GitHub impide borrar o forzar estas ramas, también a los administradores.

Para publicar:

1. Enseña a Rafa lo que hay en `Sin publicar`. Una PR a `main` fija la versión y la fecha ([versiones](docs/versiones.md)).
2. Espera a `quality` en verde en el push a `main`, avanza `live` y comprueba las dos webs ([despliegue](docs/deployment.md#publicar)).
3. Si están bien, pon la etiqueta anotada `vX.Y.Z` en ese commit. El «publica» la incluye.

## Un pueblo

| Ruta | Contenido |
| --- | --- |
| `municipios/<id>/config.json` | Identidad, estado, geografía, `dominio` y aspecto |
| `municipios/<id>/public/` | Iconos y datos generados (`data/`) |
| `municipios/<id>/data/raw/` | Brutos y originales privados. Git los ignora |
| `src/modelos/<id>/` | Modelos propios |
| `data/enriquecimiento/<id>/` | Catálogo y observaciones |
| `docs/municipios/<id>.md` | Fuentes, procedencia y decisiones |
| `tests/unit/modelo-<id>.test.mjs` y `tests/fixtures/` | Prueba del modelo y su referencia |

`PUEBLO=<id>` elige el pueblo en desarrollo, build, validadores, pruebas de navegador, capturas y scripts GIS. Sin ella se usa el `config.json` de la raíz: la configuración de prueba del motor, pendiente y sin escena, con la que las pruebas montan una escena sintética. No es un pueblo ni se publica.

El motor no lleva nombres, coordenadas, recursos ni comportamientos de un pueblo: van en sus rutas.

- **Corregir un dato:** rama `data/...`, cambia solo las rutas de ese pueblo, anota la fuente en su documento, ejecuta las comprobaciones con `PUEBLO=<id>` y abre la PR. Un atributo de una casa (altura, plantas, color) va en `data/enriquecimiento/<id>/observaciones.json` y se regenera el inventario ([enriquecimiento](docs/enriquecimiento-edificios.md)); si tiene modelo propio, en `src/modelos/<id>/`. No uses `fetch.py --force` para una casa: vuelve a descargar las fuentes y rehace el pueblo entero.
- **Retirar una casa, una foto o un nombre:** sigue [este procedimiento](docs/enriquecimiento-edificios.md#retirar-una-casa). El repositorio es público: no la señales en ramas, commits, PR ni novedades.
- **Dar de alta un pueblo:** sigue la [lista de alta](docs/municipios.md#lista-de-alta). Empieza con una configuración pendiente, sin coordenadas ni escena. Verifica los límites y los puntos de interés antes de pasar a `listo`. No inventes datos geográficos.

## Código y comprobaciones

- El visor usa React, Three.js, React Three Fiber, TypeScript y Vite en `src/`: `mundo/` (geometría procedural), `modelos/` y `ui/`. `scripts/` tiene la GIS y los validadores, y `tests/`, las pruebas unitarias y de navegador. NVM y `.nvmrc` fijan Node.js. `package.json` lleva versiones exactas. Las correcciones de seguridad que propone Dependabot se revisan como las demás PR.
- Comprueba con `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, `npm run validate:data`, `npm run validate:models`, `npm run test:unit` y `npm run test:e2e`. Distingue WebGL 2 con SwiftShader de las pruebas con GPU real.
- Prettier formatea TypeScript, JavaScript y CSS: ejecuta `npm run format` antes de entregar. No mezcles un cambio de formato con otro de comportamiento.
- Usa nombres ingleses para los símbolos y archivos nuevos. En un módulo existente sigue el idioma de sus vecinos. No renombres por idioma ni traduzcas los textos del visor, los campos de datos, las claves guardadas, los parámetros de la dirección, los topónimos ni las referencias catastrales.
- Conserva la navegación por teclado y táctil, los nombres accesibles de los controles y la legibilidad en móvil. Comprueba el coste de geometría, carga y memoria antes de añadir detalle al motor.
- Todo cambio visible añade su línea en `Sin publicar` de `CHANGELOG.md`, en la misma PR y escrita para visitantes. Si es de un pueblo, nómbralo. La versión solo se fija al publicar.
- Usa Catastro, IGN y OpenStreetMap según sus términos. Conserva `LICENSE.md`, `NOTICE` y las atribuciones del visor. La licencia del código es PolyForm Noncommercial 1.0.0. Versiona solo los resultados públicos necesarios y sus registros de procedencia.
- Vercel tiene un proyecto por pueblo. La GIS queda fuera del build y los escenarios pendientes se bloquean. Crear o cambiar un proyecto y publicar exigen autorización ([despliegue](docs/deployment.md)).
- Antes de fusionar, revisa el diff y la base de la PR, las atribuciones y datos si se modificaron, el resultado de CI y que no cambia nada de otro pueblo. Pide autorización cuando corresponda.

## Documentación

Lee la guía que corresponda a la tarea antes de cambiar nada:

| Tarea | Guía |
| --- | --- |
| Presentación y arranque | [README](README.md) |
| Controles y modos del visor | [Controles](docs/controles.md) |
| Pruebas de navegador y renderizado | [Pruebas](docs/pruebas.md) |
| Ramas, PR, arreglos urgentes y original | [Flujo de ramas](docs/branching.md) |
| Anotar novedades y subir versión | [Versiones](docs/versiones.md) |
| Publicar y proyectos de Vercel | [Despliegue](docs/deployment.md) |
| Añadir o regenerar un pueblo | [Municipios](docs/municipios.md) |
| Modelos propios y mallas LiDAR | [Modelos personalizados](docs/modelos-personalizados.md) |
| Mejorar edificios con fotos y ortofotos | [Enriquecimiento](docs/enriquecimiento-edificios.md) |
| Datos y fuentes de un pueblo | `docs/municipios/<id>.md` |
| Delegación, modelos, traspaso y escalado | [Agentes](docs/agentes.md) |
| Decisiones arquitectónicas | [`docs/adr/`](docs/adr/) |
| Refactorización, prioridades y deuda técnica | [Hoja de ruta](docs/architecture-roadmap.md) |

Este archivo es la fuente común para Codex y Claude Code; `CLAUDE.md` solo lo importa. Escribe aquí las instrucciones nuevas y actualízalo si cambia alguna estable.

## Flujo de agentes

Vale para Codex y Claude Code. «Ejecutor» es Luna (`gpt-6-luna`) o Sonnet y «superior» es Sol (`gpt-6.2-sol`) u Opus.

- Rafa autoriza de forma permanente el uso de subagentes con este reparto. Decide tú cuándo convienen y no esperes a que lo pida. Al empezar una tarea de varias etapas, di en el plan qué se delega y a qué modelo, o por qué no hace falta.
- Resuelve el trabajo rutinario en una única sesión con Luna o Haiku.
- En tareas complejas, el modelo superior planifica, coordina y verifica la integración. Delega al ejecutor solo las partes independientes cuyo reparto compense el contexto adicional, o cuando Rafa lo pida expresamente.
- Ejecuta hasta dos subagentes a la vez cuando las tareas sean independientes. Asigna worktrees distintos si ambos escriben y evita duplicar trabajo.
- Reserva el modelo superior para las decisiones arquitectónicas y las revisiones críticas. Para escalar, entrega la pregunta pendiente y la evidencia ya reunida.
- Acota el contexto al objetivo, SHA o rama base, worktree, archivos relevantes y criterio de aceptación. Comparte el diff y los resultados de validación evitando reenviar el historial completo.
- Al retomar una tarea, lee antes el bloque «Traspaso» de su PR o el `HANDOFF.md` del worktree y reutiliza lo ya comprobado. Al dejarla a medias, actualízalo.
- Registra las decisiones arquitectónicas duraderas en `docs/adr/`. No guardes en Git conversaciones, credenciales ni datos privados.
- Antes de planificar un refactor, consulta la hoja de ruta y contrasta sus hallazgos con los SHA actuales. Ejecuta solo la fase autorizada y mantén separadas las pruebas de caracterización, los cambios de comportamiento, el formato y los renombrados.
- Usa las suscripciones existentes. Una API de pago requiere autorización de Rafa.

Los subagentes leen solo la ficha de su rol en `docs/agentes/`. El orquestador consulta la [guía de agentes](docs/agentes.md) para el reparto, el traspaso, la revisión cruzada y la configuración de cada proveedor.

### Uso de la suscripción de Codex

- Acota cada sesión a una fase o un objetivo. Para continuar en otra sesión, usa el traspaso de la PR o de `HANDOFF.md` con la rama, el SHA, las comprobaciones y lo pendiente.
- Lee primero los archivos y fragmentos vinculados al cambio. De los diffs, logs y salidas extensas, conserva los fragmentos necesarios para diagnosticar y revisar.
- Ejecuta comprobaciones locales que cubran el cambio. Aprovecha la CI para la suite completa cuando dé la cobertura necesaria y repite localmente las comprobaciones afectadas por cambios de código o de entorno.

## Fidelidad municipal

1. Identifica las referencias catastrales y sus partes.
2. Recopila Catastro, IGN/PNOA LiDAR, ortofotos, OpenStreetMap y fotografías propias o autorizadas.
3. Obtén dimensiones y alturas de fuentes fiables. Identifica cada estimación como tal.
4. Genera o modela la geometría.
5. Intégrala con el sistema de modelos personalizados.
6. Revisa materiales, posicionamiento, colisiones y rendimiento en móvil.
7. Facilita una vista previa privada por Tailnet para la validación de Rafa.
8. Documenta fuentes, aproximaciones y limitaciones.
9. Prepara la PR a `main`. Si toca también el motor, sepáralo en una PR anterior. Conserva `experiment/*` como respaldo durante la integración.

Consulta la [guía de modelos personalizados](docs/modelos-personalizados.md) para el contrato del visor y la reproducción GIS.

- Antes de reorganizar un modelo existente, caracteriza su geometría, materiales, origen, huella y colisiones con pruebas por inmueble. Conserva el resultado validado; no actualices referencias visuales para ocultar regresiones.
- Mantén separadas las definiciones y evidencias del inmueble, las primitivas reutilizables y su integración en el motor. Revisa las condiciones de aplicación de las correcciones geográficas y el fallback cuando una pieza no sea válida.

## Enriquecimiento progresivo

- Registra fotos y observaciones por municipio, lote, parte catastral y atributo. Identifica fuente principal, fecha, confianza y datos pendientes. Reutiliza el análisis existente y conserva el historial al incorporar nuevos lotes.
- No abras un lote con fotos de vecinos hasta que Rafa confirme que las ha revisado. Quién ha pedido no salir nunca se anota en Git ni en datos públicos: pregunta a Rafa antes de aplicar un lote. Además, un nombre solo sale en los créditos si Rafa lo aprueba.
- Guarda originales y metadatos privados fuera de Git. Versiona el catálogo de huellas, la evidencia segura, el inventario y el informe generado. Distingue las correcciones fotográficas, LiDAR y de ortofoto.
- Coteja referencias, huellas, huecos y origen después de regenerar la escena. Conserva los modelos validados y facilita la comparación antes/después, el inspector y una vista Tailnet. Valida con Rafa la escena y el rendimiento en móvil antes de preparar la PR.
- Considera los escaneos LiDAR terrestres de iPhone como futura evidencia complementaria. Sigue la [guía de enriquecimiento](docs/enriquecimiento-edificios.md) para el flujo por lotes y el contrato del visor.

## Worktrees locales

- Mantén `~/dev/pueblo-3d` en `main` como checkout principal. No hace falta un worktree por pueblo.
- Crea los temporales directamente en `~/dev`, con nombres que empiecen por `pueblo-3d-`. Por ejemplo: `git worktree add -b docs/ejemplo ~/dev/pueblo-3d-docs-ejemplo main`.
- Retíralos al terminar. Usa `git worktree remove`, que borra también lo que Git ignora: comprueba antes con `git status --ignored` que no quedan cambios, `data/raw/` ni originales.
- Los brutos de Palomares y Belmontejo siguen en `~/dev/pueblo-3d-<id>/data/raw/`. No retires esos dos worktrees sin permiso de Rafa.
