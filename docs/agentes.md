# Agentes de Codex y Claude Code

> **En transición.** Los pueblos viven ya en `common`, en `municipios/<id>/`. Las ramas `palomares` y `belmontejo` están congeladas: no abras PR hacia ellas, porque fusionar ahí despliega en producción. Lo que esta guía diga de las ramas municipales queda en suspenso hasta actualizarla en la fase 5 del [plan](plan-main-live.md).

Ambos proveedores parten de `AGENTS.md`, comparten roles y siguen el mismo protocolo. Puedes empezar una tarea con cualquiera y continuarla con el otro. El motivo del diseño está en el [ADR 0001](adr/0001-agentes-multiproveedor.md).

| Rol | Perfil | Codex | Claude Code | Encargo |
| --- | --- | --- | --- | --- |
| Orquestador | Sesión principal | `gpt-6.2-sol` | `opus` | Arquitectura, reparto, integración y decisiones |
| GIS/LiDAR | `gis_lidar` | `gpt-6-luna` | `sonnet` | [Ficha](agentes/gis-lidar.md) |
| Motor 3D | `engine_3d` | `gpt-6-luna` | `sonnet` | [Ficha](agentes/engine-3d.md) |
| QA | `qa` | `gpt-6-luna` | `sonnet` | [Ficha](agentes/qa.md) |
| Revisor | `reviewer` | `gpt-6.2-sol` | `opus` | [Ficha](agentes/reviewer.md) |
| Tarea sencilla | Sesión única | `gpt-6-luna` | `haiku` | Cambio acotado, sin delegación |

En adelante, «modelo ejecutor» es Luna o Sonnet y «modelo superior» es Sol u Opus.

## Reparto e integración

Para una tarea sencilla abre una sola sesión con `codex -m gpt-6-luna` o `claude --model haiku`. Delega solo si hay trabajo independiente que compense el contexto adicional.

1. El orquestador lee `AGENTS.md` y la [guía de ramas](branching.md), fija la
   rama base y asigna a cada tarea un responsable, un SHA, un alcance, un
   entregable y una comprobación. Pasa los archivos relevantes, el criterio de
   aceptación y la evidencia necesaria, sin reenviar el historial.
2. Hay un orquestador por tarea y hasta dos subagentes a la vez, sumando ambos
   proveedores. La configuración aplica ese límite solo dentro de cada sesión.
   Usa una sola capa de delegación. Espera cada resultado antes de reutilizar la
   plaza y cierra el hilo si el cliente ofrece esa acción.
3. Usa un worktree temporal por tarea con escritura paralela, en `~/dev` y con
   prefijo `pueblo-3d-`. Pasa su ruta absoluta al subagente y comprueba que
   pueda escribir allí. Los perfiles no crean worktrees. Para lectura, los
   agentes pueden compartir un checkout del mismo SHA. Mantén un solo escritor
   por archivo.
4. Trabaja desde `common` para cambios compartidos y desde la rama municipal
   para datos y ajustes locales.
5. Escala al modelo superior una decisión arquitectónica, fuentes
   contradictorias que afecten a la geometría, una regresión sin causa tras un
   intento acotado, o un riesgo relevante para datos, rendimiento móvil o
   despliegue. Cierra el trabajo del ejecutor y pasa a `reviewer` la pregunta
   pendiente, el diff, la evidencia y lo que ya se intentó. Resuelta la decisión,
   el ejecutor puede implementar el cambio.
6. Comprueba el diff integrado y el workflow `quality` para el SHA de la PR.
   Publicar requiere autorización y fusionar, aprobación explícita de Rafa.

### Encargos de arquitectura y modelos municipales

Para un refactor, el orquestador consulta la [hoja de ruta arquitectónica](architecture-roadmap.md#siguiente-ciclo-modelos-municipales-y-calidad-del-código), revalida los SHA y selecciona una fase acotada. El plan no autoriza realizar todas las fases de oficio.

- Propón primero una caracterización con QA. Encarga al motor 3D cambios compartidos o por inmueble; al GIS/LiDAR el cotejo de huellas, anclajes y procedencia, sin regeneración de oficio.
- Delega tareas paralelas solo si no cambian los mismos archivos o datos. El revisor decide sobre cambios en el contrato, precedencias, coordenadas y colisiones a partir de las pruebas, no de la estructura de carpetas por sí sola.
- Añade al traspaso el ID de la fase, los SHA municipales usados, las invariantes medidas y los permisos/bloqueos de integración. Distingue pruebas por inmueble de fixtures sintéticos y del estado de CI. No declares una fase terminada hasta cumplir su criterio de aceptación.

## Traspaso entre proveedores

El estado de la tarea vive en la descripción de su PR, en borrador si aún está en curso. Si todavía no hay PR, usa `HANDOFF.md` en la raíz del worktree. Git lo ignora, así que solo sirve en ese equipo y se borra al pasar su contenido a la PR.

```markdown
## Traspaso
- Objetivo y criterio de aceptación:
- Rama, SHA y worktree (indica si hay cambios sin confirmar):
- Hecho:
- Siguiente acción y pendientes:
- Decisiones (enlace al ADR si lo hay):
- Hallazgos y vías descartadas:
- Comprobaciones (comando, SHA, resultado):
```

Quien recibe la tarea:

1. Comprueba que rama, SHA y estado de Git coinciden con el traspaso. Revisa los cambios sin confirmar con `git status --short` y `git diff <SHA>`, que no muestra los archivos sin seguimiento.
2. Reutiliza los análisis y resultados anotados. Repite una comprobación si han cambiado los archivos que cubre o el entorno, o si se hizo sobre cambios sin confirmar.
3. Actualiza el mismo bloque al terminar, sin acumular versiones.

Omite conversaciones, credenciales, datos privados y rutas a originales. El repositorio es público.

### Dónde queda cada cosa

| Información | Destino |
| --- | --- |
| Estado, hallazgos y pruebas de una tarea | Descripción de la PR |
| Decisión arquitectónica duradera | `docs/adr/NNNN-titulo.md`, con contexto, decisión, alternativas y consecuencias |
| Regla que cualquier agente debe aplicar | `AGENTS.md` |
| Aprendizaje de un dominio o rol | La guía del dominio o la ficha del rol |

Incorpora un aprendizaje cuando esté comprobado y sea reutilizable, en la misma PR que lo origina. La memoria privada de cada proveedor no cuenta como registro compartido.

### Revisión cruzada

Resérvala para cambios de riesgo. Desde el worktree de la rama, con su autor en el otro proveedor:

```bash
base=origin/common   # la base real de la PR: también origin/palomares u origin/belmontejo

# Revisa Codex
codex -a never exec --sandbox read-only -m gpt-6.2-sol \
  "Aplica docs/agentes/reviewer.md al diff $base...HEAD."

# Revisa Claude Code
claude -p --agent reviewer --permission-mode dontAsk \
  --allowedTools 'Bash(git diff *)' 'Bash(git log *)' 'Bash(git show *)' \
  -- "Revisa el diff $base...HEAD."
```

Anota en la PR los hallazgos aceptados y los descartados con su motivo.

## Particularidades de cada proveedor

| | Codex | Claude Code |
| --- | --- | --- |
| Instrucciones comunes | Lee `AGENTS.md` | `CLAUDE.md` importa `AGENTS.md` |
| Sesión principal y límites | `.codex/config.toml` | `.claude/settings.json` |
| Perfiles | `.codex/agents/*.toml` | `.claude/agents/*.md` |
| Modelos disponibles | `codex debug models` | `/model` |
| Suscripción activa | `codex login status` | `claude auth status` |

- Abre una sesión nueva desde un checkout de confianza que incluya la configuración. Una sesión ya abierta, un modelo elegido explícitamente o una política administrada pueden cambiar la configuración efectiva.
- Si tu cuenta no ofrece un modelo configurado, comunica el bloqueo antes de sustituirlo.
- Los alias de Claude apuntan a la versión vigente de cada familia. En Codex se fija la versión.
- Antes de usar `claude -p`, comprueba que `claude auth status` indica `claude.ai`. `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` y `apiKeyHelper` tienen prioridad sobre la suscripción. No uses `--bare`, que exige clave de API.
- El perfil `reviewer` de Claude carece de herramientas de edición, pero conserva Bash. `dontAsk` deniega lo que no esté permitido, aunque respeta los permisos que ya tengas en tu configuración, y los comandos `git` autorizados admiten `--output=<archivo>`. No equivale al sandbox de solo lectura de Codex: comprueba `git status --short` al terminar.
- Para reutilizar los perfiles en otro repositorio, adapta las fichas y las guías de dominio.
- Evita `isolation: worktree` en Claude Code: crea el worktree fuera de `~/dev` y parte de la rama por defecto.

## Piloto reproducible y consumo

Desde un checkout de confianza, ejecuta una sesión nueva y conserva la salida JSONL en una ruta privada fuera de Git.

```bash
prompt='Piloto de agentes del proyecto. Invoca gis_lidar, engine_3d, qa y reviewer
por sus nombres nativos, sin pasar overrides de modelo. Si no están disponibles
los perfiles, detente. Usa solo lectura y hasta dos hijos a la vez.
GIS identifica la regla sobre descargas municipales en docs/municipios.md.
Motor identifica el arranque en src. QA identifica el comando WebGL de quality
en .github/workflows/ci.yml. Espera a cada agente y ciérralo al recibir su
resultado si el cliente ofrece esa acción. Pasa al revisor el resultado de QA
para decidir si acredita GPU real. Devuelve cada resultado con su archivo.'

codex_log="$(mktemp /tmp/pueblo-3d-codex.XXXXXX.jsonl)"
codex -a never exec --strict-config --sandbox read-only --subagents --json \
  "$prompt" > "$codex_log"

claude_log="$(mktemp /tmp/pueblo-3d-claude.XXXXXX.jsonl)"
claude -p --permission-mode dontAsk --output-format stream-json --verbose \
  -- "$prompt" > "$claude_log"
```

Comprueba los eventos nativos de creación y finalización de subagentes y el
modelo que registra el runtime. La respuesta del agente por sí sola no lo acredita.

- **Codex:** en las trazas locales del CLI 0.180.0, vincula `agent_role` del hilo
  con el campo `model` de `token_usage_record`. El evento `turn.completed` informa
  del consumo del turno. Para atribuirlo a cada hilo, usa sus registros locales.
- **Claude Code:** cruza `parent_tool_use_id` de cada mensaje con la llamada a
  `Agent` que lo originó y lee `message.model`. El evento `result` desglosa el
  consumo por modelo en `modelUsage`. Con suscripción, su coste en dólares es una
  estimación y no una factura.

Registra el rol, el modelo solicitado y el observado, y los tokens de entrada,
caché y salida disponibles. En Codex, los tokens en caché forman parte de la
entrada; Claude Code los informa aparte. Mantén separados el uso de cada hilo y cualquier
agregado cuyo alcance no puedas comprobar. Indica como no disponibles los
créditos facturados si el cliente no los expone. Comparte solo el resumen de uso,
ya que las trazas pueden contener contenido del repositorio.

Subagentes en [Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents)
y [Claude Code](https://code.claude.com/docs/en/sub-agents)
· [Eventos de Codex App Server](https://learn.chatgpt.com/docs/app-server)
