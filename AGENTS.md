# Instrucciones de trabajo

Este fork mantiene visores 3D experimentales y no comerciales generados con cartografía abierta. El original es `noentiendox/pueblo-3d` (`upstream`) y el fork es `ralph1985/pueblo-3d` (`origin`).

- `main` es un espejo de `upstream/main` y sirve para ver qué novedades saca el original. Actualízala solo mediante fast-forward. Quedan prohibidos el código propio, los datos municipales y los cambios de documentación o CI en `main`.
- `common` contiene el motor, las herramientas GIS, las pruebas, la CI y la documentación común. Los nombres, coordenadas, recursos y comportamientos propios de un municipio van en su rama.
- **En transición ([plan](docs/plan-main-live.md), fase 3):** los pueblos ya viven en `common`, en `municipios/<id>/`, y sus cambios van en PR a `common`. Las ramas `palomares` y `belmontejo` están congeladas: solo publican la web hasta la fase 4 y no reciben cambios, salvo un arreglo urgente que Rafa autorice y que también se lleve a `common`. Esto prevalece sobre lo que esta guía y las demás digan de las ramas municipales.
- `palomares` y `belmontejo` heredan de `common`. Guarda la identidad y los ajustes geográficos en `config.json`, los datos generados en `public/data/` y la procedencia en `docs/municipios/<id>.md`.
- Sigue `common → municipio`, con PR y merge commit. No fusiones `main` en `common`: revisa las novedades del original y reimplementa en `common` las que interesen a Rafa, con su atribución ([ADR 0003](docs/adr/0003-original-como-referencia.md)). Trabaja en ramas temporales con commits en inglés. No uses squash, rebase ni force push para integraciones permanentes. Extrae solo la mejora reutilizable de una rama municipal.
- GitHub bloquea la eliminación y el force push en las cuatro ramas permanentes. Para integrar en `common`, `palomares` o `belmontejo`, exige PR, la comprobación `quality` de GitHub Actions y la resolución de conversaciones. Se requieren cero aprobaciones de GitHub y las reglas también se aplican a administradores.
- El visor usa React, Three.js, React Three Fiber, TypeScript y Vite en `src/`. NVM y `.nvmrc` fijan Node.js. `package.json` lleva versiones exactas. Dependabot propone en `common` las correcciones de seguridad y cada PR se revisa como las demás. Usa `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, `npm run validate:data`, `npm run validate:models`, `npm run test:unit` y `npm run test:e2e`. Distingue WebGL 2 con SwiftShader de las pruebas con GPU real.
- Para un municipio nuevo, parte de `common` y registra una configuración pendiente sin coordenadas ni escena. Verifica los límites y los puntos de interés antes de pasar a `listo`. No inventes datos geográficos. Sigue [la guía GIS](docs/municipios.md) para el entorno virtual Python, la descarga forzada y la validación. Versiona solo los resultados públicos necesarios y sus registros de procedencia.
- Usa Catastro, IGN y OpenStreetMap según sus términos. Conserva `LICENSE.md`, `NOTICE` y las atribuciones del visor. La licencia del código es PolyForm Noncommercial 1.0.0.
- Prettier formatea TypeScript, JavaScript y CSS: ejecuta `npm run format` antes de entregar. No mezcles un cambio de formato con otro de comportamiento.
- Usa nombres ingleses para los símbolos y archivos nuevos. En un módulo existente sigue el idioma de sus vecinos. No renombres por idioma ni traduzcas los textos del visor, los campos de datos, las claves guardadas, los parámetros de la dirección, los topónimos ni las referencias catastrales.
- Conserva la navegación por teclado y táctil, los nombres accesibles de los controles y la legibilidad en móvil. Comprueba el coste de geometría, carga y memoria antes de añadir detalle al motor.
- Vercel es opcional, con un proyecto y una rama de producción por municipio. Mantén GIS fuera del build, excluye ramas cruzadas y bloquea escenarios pendientes. Fusionar en `palomares` o `belmontejo` despliega en producción. Sigue [la guía de despliegue](docs/deployment.md) y exige autorización para publicar.
- Todo cambio visible añade su línea en `Sin publicar` de `CHANGELOG.md`, en la misma PR y escrita para visitantes, no para programadores. La PR a `common` que vaya a los municipios fija además la versión según SemVer. Las ramas municipales no editan `CHANGELOG.md` ni la versión. Sigue [la guía de versiones](docs/versiones.md).
- Antes de fusionar, revisa el diff y la base de la PR, las atribuciones y datos si se modificaron, el resultado de CI y la preservación de la configuración municipal. Pide autorización cuando corresponda.

## Mapa del repositorio

| Ruta | Contenido |
| --- | --- |
| `config.json` | Identidad, estado y geografía del municipio |
| `CHANGELOG.md` | Novedades por versión, que también lee la web |
| `src/` | Visor: `mundo/` (geometría procedural), `modelos/` (modelos personalizados), `ui/` (interfaz) |
| `scripts/` | Descarga y generación GIS, inventario y validadores |
| `data/enriquecimiento/<id>/` | Catálogo y observaciones por municipio, en su rama |
| `public/data/` | Datos generados que consume el visor |
| `tests/` | Pruebas unitarias (`unit/`) y de navegador (`e2e/`) |
| `.codex/`, `.claude/` | Modelos, límites y perfiles de agentes de cada proveedor |

## Documentación

Lee la guía que corresponda a la tarea antes de cambiar nada:

| Tarea | Guía |
| --- | --- |
| Arranque, controles y comprobaciones | [README](README.md) |
| Pruebas de navegador y renderizado | [Pruebas](docs/pruebas.md) |
| Ramas, PR y sincronización | [Flujo de ramas](docs/branching.md) |
| Anotar novedades y subir versión | [Versiones](docs/versiones.md) |
| Delegación, modelos, traspaso y escalado | [Agentes](docs/agentes.md) |
| Decisiones arquitectónicas | [`docs/adr/`](docs/adr/) |
| Refactorización, prioridades y deuda técnica | [Hoja de ruta](docs/architecture-roadmap.md) |
| Añadir o regenerar un municipio | [Municipios](docs/municipios.md) |
| Modelos propios y mallas LiDAR | [Modelos personalizados](docs/modelos-personalizados.md) |
| Mejorar edificios con fotos y ortofotos | [Enriquecimiento](docs/enriquecimiento-edificios.md) |
| Publicar en Vercel | [Despliegue](docs/deployment.md) |
| Datos y fuentes de un municipio | `docs/municipios/<id>.md`, en la rama municipal |

Este archivo es la fuente común para Codex y Claude Code; `CLAUDE.md` solo lo importa. Escribe aquí las instrucciones nuevas.

## Flujo de agentes

Vale para Codex y Claude Code. «Ejecutor» es Luna (`gpt-6-luna`) o Sonnet y «superior» es Sol (`gpt-6.2-sol`) u Opus.

- Rafa autoriza de forma permanente el uso de subagentes con este reparto. Decide tú cuándo convienen y no esperes a que lo pida. Al empezar una tarea de varias etapas, di en el plan qué se delega y a qué modelo, o por qué no hace falta.
- Resuelve las tareas sencillas en una única sesión, con Luna o Haiku y sin delegar.
- En tareas complejas, el modelo superior planifica, coordina y verifica la integración. Delega la ejecución acotada al ejecutor.
- Ejecuta hasta dos subagentes a la vez cuando las tareas sean independientes. Asigna worktrees distintos si ambos escriben y evita duplicar trabajo.
- Reserva el modelo superior para las decisiones arquitectónicas y las revisiones críticas. Para escalar, entrega la pregunta pendiente y la evidencia ya reunida.
- Acota el contexto al objetivo, SHA o rama base, worktree, archivos relevantes y criterio de aceptación. Comparte el diff y los resultados de validación evitando reenviar el historial completo.
- Al retomar una tarea, lee antes el bloque «Traspaso» de su PR o el `HANDOFF.md` del worktree y reutiliza lo ya comprobado. Al dejarla a medias, actualízalo.
- Registra las decisiones arquitectónicas duraderas en `docs/adr/`. No guardes en Git conversaciones, credenciales ni datos privados.
- Antes de planificar un refactor, consulta la hoja de ruta y contrasta sus hallazgos con los SHA actuales. Ejecuta solo la fase autorizada y mantén separadas las pruebas de caracterización, los cambios de comportamiento, el formato y los renombrados.
- Usa las suscripciones existentes. Una API de pago requiere autorización de Rafa.

Los subagentes leen solo la ficha de su rol en `docs/agentes/`. El orquestador consulta la [guía de agentes](docs/agentes.md) para el reparto, el traspaso, la revisión cruzada y la configuración de cada proveedor.

## Fidelidad municipal

1. Identifica las referencias catastrales y sus partes.
2. Recopila Catastro, IGN/PNOA LiDAR, ortofotos, OpenStreetMap y fotografías propias o autorizadas.
3. Obtén dimensiones y alturas de fuentes fiables. Identifica cada estimación como tal.
4. Genera o modela la geometría.
5. Intégrala con el sistema de modelos personalizados.
6. Revisa materiales, posicionamiento, colisiones y rendimiento en móvil.
7. Facilita una vista previa privada por Tailnet para la validación de Rafa.
8. Documenta fuentes, aproximaciones y limitaciones.
9. Prepara las PR compartidas y municipales en ese orden. Conserva `experiment/*` como respaldo durante la integración.

Consulta la [guía de modelos personalizados](docs/modelos-personalizados.md) para el contrato del visor y la reproducción GIS.

- Antes de reorganizar un modelo existente, caracteriza su geometría, materiales, origen, huella y colisiones con pruebas por inmueble. Conserva el resultado validado; no actualices referencias visuales para ocultar regresiones.
- Mantén separadas las definiciones y evidencias del inmueble, las primitivas reutilizables y su integración en el motor. Revisa las condiciones de aplicación de las correcciones geográficas y el fallback cuando una pieza no sea válida.

## Enriquecimiento progresivo

- Registra fotos y observaciones por municipio, lote, parte catastral y atributo. Identifica fuente principal, fecha, confianza y datos pendientes. Reutiliza el análisis existente y conserva el historial al incorporar nuevos lotes.
- Guarda originales y metadatos privados fuera de Git. Versiona el catálogo de huellas, la evidencia segura, el inventario y el informe generado. Distingue las correcciones fotográficas, LiDAR y de ortofoto.
- Coteja referencias, huellas, huecos y origen después de regenerar la escena. Conserva los modelos validados y facilita la comparación antes/después, el inspector y una vista Tailnet. Valida con Rafa la escena y el rendimiento en móvil antes de preparar la PR municipal.
- Considera los escaneos LiDAR terrestres de iPhone como futura evidencia complementaria. Sigue la [guía de enriquecimiento](docs/enriquecimiento-edificios.md) para el flujo por lotes y el contrato del visor.

## Worktrees locales

- Mantén `~/dev/pueblo-3d` en la rama `common` como checkout principal.
- Mantén `palomares` en `~/dev/pueblo-3d-palomares` y `belmontejo` en `~/dev/pueblo-3d-belmontejo` como worktrees del mismo repositorio.
- Crea los worktrees adicionales, incluidos los temporales, directamente en `~/dev`, con nombres que empiecen por `pueblo-3d-`. Por ejemplo, desde el checkout principal ejecuta `git worktree add -b docs/ejemplo ~/dev/pueblo-3d-docs-ejemplo common`.
- Retira los worktrees temporales cuando termines con ellos. Comprueba primero que no quedan cambios locales que debas conservar y usa `git worktree remove`.

El [flujo de ramas](docs/branching.md) desarrolla estas reglas. Actualiza este archivo si cambia alguna instrucción estable.
