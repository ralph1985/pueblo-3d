# Flujo de ramas

```text
feat/ fix/ data/ docs/ ──PR──> main ──fast-forward──> live ──> Vercel (los dos pueblos)

noentiendox/pueblo-3d:main ──> upstream-mirror (solo consulta)
```

| Rama | Contenido | Despliega |
| --- | --- | --- |
| `main` | Rama por defecto y de trabajo: motor, GIS, pruebas, CI, documentación y todos los pueblos | No |
| `live` | Lo publicado. Un commit de `main` con `quality` en verde, salvo un [arreglo urgente](#arreglo-urgente-hotfix) hasta que vuelve a `main` | Sí, los dos proyectos de Vercel |
| `upstream-mirror` | Espejo exacto de `upstream/main`, sin commits propios. No se fusiona | No |
| `palomares`, `belmontejo` | Ramas antiguas, congeladas como respaldo. No reciben cambios ni se borran sin permiso de Rafa | No |
| `experiment/*` | Pruebas y respaldo durante una integración | No |

`origin` apunta al fork `ralph1985/pueblo-3d` y `upstream` al original `noentiendox/pueblo-3d`. El porqué de este reparto está en el [ADR 0004](adr/0004-main-y-live.md).

## Protección en GitHub

| Rama | Reglas |
| --- | --- |
| `main` | Sin borrado ni force push. PR con `quality`, conversaciones resueltas y merge commit. Cero aprobaciones |
| `live` | Sin borrado ni force push. Exige `quality` en el commit que se sube |
| `upstream-mirror` | Sin borrado ni force push. Admite el push en fast-forward, sin PR ni CI |
| `palomares`, `belmontejo` | Protegidas |

Las reglas se aplican también a los administradores. Comprueba los [rulesets del fork](https://github.com/ralph1985/pueblo-3d/rules) si cambia la configuración o el nombre de un trabajo de la CI. Qué ejecuta `quality` está en la [guía de pruebas](pruebas.md).

## Día a día

1. Actualiza `main` y saca una rama corta: `feat/`, `fix/`, `data/` o `docs/`. Para trabajar en paralelo, usa un worktree `~/dev/pueblo-3d-*`.
2. Separa en PR distintas los cambios del motor y los de un pueblo. Un cambio visible añade su línea en `CHANGELOG.md` ([versiones](versiones.md)).
3. Abre la PR a `main` con `gh pr create -R ralph1985/pueblo-3d --base main`; sin `-R`, `gh` apunta al original. Revisa el diff, la base, los datos, las licencias y el resultado de CI. Los cambios de datos van con el documento del pueblo actualizado. Los cambios visuales, con evidencia de escritorio y móvil.
4. Fusiona con **Create a merge commit**. No uses squash, rebase ni force push.

Fusionar en `main` no publica nada: `main` puede llevar cambios aprobados sin publicar.

## Publicar

Solo cuando Rafa diga «publica». `live` avanza por push fast-forward hasta un commit de `main`, sin PR ni commit de fusión. Los pasos están en la [guía de despliegue](deployment.md#publicar).

## Arreglo urgente (hotfix)

Los fallos graves y las peticiones de [retirar una casa](enriquecimiento-edificios.md#retirar-una-casa), una foto o un nombre no esperan al siguiente lote. Si `main` está listo para salir, arregla en `main` y publica como siempre. Si `main` lleva cambios que aún no deben salir:

1. Saca `hotfix/...` desde `origin/live` y abre la PR **a `live`**. La CI la comprueba.
2. Con `quality` en verde y la autorización de Rafa, fusiónala. **Fusionarla publica los dos pueblos.** Comprueba las webs como en cualquier publicación.
3. Lleva el arreglo a `main` fusionando `live` en `main` mediante una PR, con merge commit. Si hay conflictos, resuélvelos en una rama temporal desde `main`.

El paso 3 es obligatorio. La fusión del hotfix crea en `live` un commit que `main` no tiene, así que `live` ya no puede avanzar en fast-forward hasta que `main` lo contenga. Copiar el cambio con `cherry-pick` no sirve.

## Novedades del original

Este fork ya no comparte estructura con el original, así que sus novedades se reimplementan en lugar de fusionarse. Los motivos están en el [ADR 0003](adr/0003-original-como-referencia.md).

Actualiza el espejo sin cambiar de rama:

```sh
git fetch upstream main && git push origin upstream/main:refs/heads/upstream-mirror
```

Si GitHub lo rechaza, para y revisa la divergencia. No uses **Sync fork** en GitHub: llevaría el original a `main`. Después:

1. Mira qué cambia con `git log main..upstream/main` y `git diff <último SHA revisado> upstream/main`.
2. Resume a Rafa cada novedad: qué aporta, si ya existe aquí y qué costaría. Rafa decide cuáles se adoptan.
3. Haz las elegidas en ramas temporales desde `main`, con la arquitectura, las pruebas y los nombres de este fork.
4. Cita en la PR el commit del original en el que se basa. Conserva `LICENSE.md`, `NOTICE` y las atribuciones: reimplementar una idea a partir de su código no elimina la obligación de citarlo.
5. Actualiza la tabla.

| Commit del original | Fecha | Estado |
| --- | --- | --- |
| `8e2face` | 2026-12-22 | Base del fork |
| `23eff20`, versión 2 | 2026-12-23 | Revisada, sin fusionar. Lo que no se ha adoptado está en la [hoja de ruta](architecture-roadmap.md#pendiente-de-la-versión-2-del-original) |
