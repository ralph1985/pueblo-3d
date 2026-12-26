# Agentes de Codex

Abre una sesión nueva de Codex desde un checkout de confianza que incluya `.codex/`.
El proyecto configura el modelo de la sesión principal y los perfiles nativos.
Una sesión ya abierta, un modelo elegido explícitamente o una política administrada
pueden cambiar la configuración efectiva. Si el catálogo de tu cuenta no ofrece
un modelo configurado, comunica el bloqueo antes de sustituirlo.

| Rol | Perfil | Modelo | Encargo |
| --- | --- | --- | --- |
| Orquestador | Sesión principal | `gpt-6.2-sol` | Arquitectura, planificación, reparto, integración y decisiones |
| GIS/LiDAR | `gis_lidar` | `gpt-6-luna` | Fuentes, alturas, huellas y generación de datos |
| Motor 3D | `engine_3d` | `gpt-6-luna` | Implementación del visor y rendimiento |
| QA | `qa` | `gpt-6-luna` | Pruebas sobre un SHA o diff y diagnóstico de regresiones |
| Revisor | `reviewer` | `gpt-6.2-sol` | Revisión crítica y decisiones escaladas |

El límite nativo es de dos hilos secundarios abiertos por sesión. Con el
orquestador son tres. Espera el resultado antes de reutilizar la plaza y cierra
el hilo si tu cliente ofrece esa acción.
La configuración y los perfiles son locales al proyecto. Para reutilizarlos
en otro repositorio, adapta los encargos y las guías de dominio y comprueba su
catálogo de modelos. El límite se aplica por sesión de Codex.

## Reparto e integración

Para una tarea sencilla, inicia una sola sesión Luna con `codex -m gpt-6-luna`
o elige Luna al abrir el cliente. Para una tarea compleja, conserva Sol en la
sesión principal y delega a Luna.

1. El orquestador lee `AGENTS.md` y la [guía de ramas](branching.md), fija la
   rama base y asigna a cada tarea un responsable, un SHA, un alcance, un
   entregable y una comprobación. Pasa los archivos relevantes, el criterio de
   aceptación y la evidencia necesaria. Incluye el diff y las comprobaciones
   en el resultado.
2. Usa un worktree temporal por tarea con escritura paralela, en `~/dev` y con
   prefijo `pueblo-3d-`. Pasa su ruta absoluta al subagente y comprueba que el
   sandbox admita la escritura allí. Los perfiles no crean worktrees por sí
   solos. Para lectura, los agentes pueden compartir un checkout del mismo SHA.
   Mantén un solo escritor por archivo y usa una sola capa de delegación.
3. Trabaja desde `common` para cambios compartidos y desde la rama municipal para
   datos y ajustes locales. El orquestador coordina la incorporación de los
   cambios conforme al flujo de ramas. `main` se mantiene como espejo de upstream.
4. Escala de Luna a Sol si hay una decisión arquitectónica, fuentes
   contradictorias que afecten a la geometría, una regresión sin causa tras
   un intento acotado, o riesgo relevante para datos, rendimiento móvil o
   despliegue. Cierra el trabajo de Luna y pasa a `reviewer` la pregunta
   pendiente, el diff, la evidencia y lo que ya se intentó. Si el revisor
   resuelve la decisión, Luna puede implementar el cambio. La escalada la
   coordina el orquestador.
5. Comprueba el diff integrado y ejecuta el workflow `quality` para el SHA de
   la PR. Usa una revisión independiente cuando el riesgo lo justifique.
   Publicar requiere la autorización correspondiente y fusionar requiere
   aprobación explícita de Rafa.

## Piloto reproducible y consumo

Desde un checkout de confianza, ejecuta una sesión nueva y conserva la salida
JSONL en una ruta privada fuera de Git.

```bash
pilot_log="$(mktemp /tmp/pueblo-3d-piloto.XXXXXX.jsonl)"
codex -a never exec --strict-config --sandbox read-only --subagents --json '
Piloto de agentes del proyecto. Invoca gis_lidar, engine_3d, qa y reviewer
por sus nombres nativos, sin pasar overrides de modelo. Si no están disponibles
los perfiles, detente. Usa solo lectura y
hasta dos hijos a la vez. GIS identifica la regla sobre descargas municipales
en docs/municipios.md. Motor identifica el arranque en src. QA identifica el
comando WebGL de quality en .github/workflows/ci.yml. Espera a cada agente y
ciérralo al recibir su resultado si el cliente ofrece esa acción. Pasa al revisor el resultado de QA para
decidir si acredita GPU real. Devuelve cada resultado con su archivo.
' > "$pilot_log"
printf '%s\n' "$pilot_log"
```

Comprueba los eventos nativos de creación y finalización de hilos y el modelo
que el runtime registra. La respuesta del agente por sí sola no acredita el
modelo. En las trazas locales del CLI 0.180.0, vincula `agent_role` del
hilo con el campo `model` de `token_usage_record`. El evento `turn.completed` de `codex exec --json` informa del consumo
del turno. Para atribuirlo a cada hilo, usa eventos de uso por hilo o sus
registros locales cuando el cliente los exponga. Registra el rol, el modelo
solicitado y el observado, y los tokens de entrada, caché y salida disponibles.
Los tokens en caché forman parte de la entrada. Mantén separados el uso de cada
hilo y cualquier agregado cuyo alcance no puedas comprobar. Indica como no
disponibles los créditos facturados si el cliente no los expone. Comparte solo
el resumen de uso, ya que las trazas pueden contener contenido del repositorio.

[Configuración de subagentes](https://learn.chatgpt.com/docs/agent-configuration/subagents)
· [Eventos de Codex App Server](https://learn.chatgpt.com/docs/app-server)
