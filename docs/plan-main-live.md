# Plan: de una rama por pueblo a `main` y `live`

**Estado:** aprobado por Rafa el 2026-12-30; fase 1 hecha (PR #156), fase 2 hecha (PR #158), fase 3 en curso

## Por qué

Cada mejora del visor pasa hoy por tres PR (`common`, `palomares` y `belmontejo`) y cada retoque de un pueblo, por una PR y un despliegue. Entre el 20 y el 30 de diciembre de 2026 hubo 154 fusiones: 77 en `common` y 77 en los pueblos. Solo el día 30, la CI sumó 27 ejecuciones y unos 350 minutos; unos 130 fueron repeticiones tras fusionar.

El motor es idéntico en las tres ramas. En los pueblos solo cambian `config.json`, los iconos, `public/data/`, `src/modelos/<id>/`, `data/enriquecimiento/<id>/`, su documentación y una prueba con su fixture.

## Cómo queda

| Rama | Contenido | Despliega |
| --- | --- | --- |
| `main` | El motor y todos los pueblos. Recibe PR desde ramas cortas (`feat/`, `fix/`, `data/`) | No |
| `live` | Lo publicado. Es siempre un commit de `main` | Sí, los dos proyectos de Vercel |

- Cada pueblo tiene su carpeta: `municipios/<id>/config.json` y `municipios/<id>/public/` (iconos y `data/`). Los modelos siguen en `src/modelos/<id>/`, que el visor ya carga por nombre. Las licencias de `public/licencias/` son comunes y se copian en los dos builds.
- La variable `PUEBLO` elige el pueblo en desarrollo, validación y build. Sin ella se usa la configuración de prueba.
- `main` puede tener cambios aprobados sin publicar.

### Publicar

1. Rafa dice «publica».
2. Una PR a `main` fija la versión y la fecha en `CHANGELOG.md` y `package.json`.
3. `live` avanza hasta ese commit, sin commit de fusión (fast-forward).
4. Vercel construye los dos pueblos y se comprueban las dos webs.
5. Si todo va bien, ese commit recibe la etiqueta `vX.Y.Z`, incluida en el «publica».

Los dos pueblos se construyen siempre, aunque el lote solo toque uno. Son dos despliegues por lote, lejos del límite de 100 al día, y así ambas webs muestran la misma versión y no hace falta un filtro de rutas.

Salen sin esperar al lote los fallos graves y las peticiones de retirar una casa, una foto o un nombre. Si `main` lleva cambios que aún no deben salir, el arreglo parte de `live` en una rama `hotfix/...` y después se lleva a `main`; `live` recupera el fast-forward en la siguiente publicación mediante esa fusión.

### Versiones

- Novedad del visor: menor. Solo arreglos o datos de un pueblo: parche. Incompatible: mayor.
- Las novedades de un pueblo se anotan con su nombre y solo se muestran en su web.

### CI

- `quality` sigue siendo la única comprobación obligatoria, pero pasa a reunir varios trabajos en paralelo: estáticos y unitarias, validación y build de cada pueblo, y las pruebas de navegador repartidas en cuatro.
- Las pruebas que hoy se ejecutan sobre la escena real se conservan para los dos pueblos.
- `main` exige que la PR esté al día antes de fusionar. Así el código fusionado es el ya probado, y tras fusionar solo se repiten tipos, unitarias, datos y build.
- Medido en las fases 1 y 2: unos 6 minutos por PR, frente a 23-24 en `common`. Desde la fase 3 se suman dos máquinas, una por pueblo.

## Fases

Cada fase es una PR y se puede parar después de cualquiera.

| Fase | Qué se hace | Producción | Vuelta atrás |
| --- | --- | --- | --- |
| 1. CI | Reparto en cuatro, repetición corta y arreglo de la prueba inestable de notas (`tests/e2e/notas.spec.ts`) | No cambia | Revertir la PR |
| 2. Motor | `PUEBLO` y `municipios/<id>/` en Vite, scripts, validadores y pruebas. Si no hay carpeta, se sigue leyendo `config.json` de la raíz, así que las ramas de los pueblos continúan funcionando | No cambia | Revertir la PR |
| 3. Pueblos | Se copian los dos pueblos a `common` y se comparan con lo publicado. Desde aquí, las ramas `palomares` y `belmontejo` no reciben cambios | No cambia | Revertir la PR y seguir en las ramas |
| 4. Vercel | Se crea `live`. Primero Belmontejo; Palomares solo cuando el primero esté comprobado | **Cambia** | Volver a la rama anterior en el panel y restaurar el despliegue previo |
| 5. Cierre | `main` pasa a `upstream-mirror` y `common` a `main`. Reglas de GitHub, `AGENTS.md`, guías, ADR que sustituye la parte de ramas del 0003 y retirada de la lectura de la raíz | No cambia | Deshacer los cambios de nombre |

Entran también los dos cambios que ya esperan: tocar la casa antes de cada foto sin brújula (`fix/tap-house-per-photo`) antes de la fase 2, y la nave terminada (`data/warehouse-finished`) con la fase 3.

### Criterio para pasar de la fase 3 a la 4

En cada pueblo, con el build de la rama antigua y el nuevo hechos desde el mismo motor:

- `public/data/` y los iconos coinciden byte a byte.
- La caracterización de los modelos y las capturas con cámara fija no muestran diferencias.
- Título, descripción, tema, créditos y colaboradores coinciden.
- Pasan `validate:data -- --require-ready`, `validate:models` y las pruebas sobre la escena real.
- Rafa ve los dos pueblos en una vista previa privada.

### Antes de crear `live` (fase 4)

- Escribir en `docs/deployment.md` el Ignored Build Step nuevo y probarlo en `release.test.mjs`: el actual lee el `config.json` de la raíz y cancelaría todos los builds de `live`.
- Habilitar `live` en `vercel.json` y retirar las ramas municipales cuando cada proyecto haya cambiado.
- Añadir `live` a los `pull_request` de la CI, para que una `hotfix/...` pueda pasar `quality`.

### Lo que hace Rafa en Vercel (fase 4)

En cada proyecto, primero Belmontejo y después Palomares:

1. Añadir la variable `PUEBLO` con el identificador del pueblo.
2. Cambiar la rama de producción y la variable `PUEBLO_DEPLOY_BRANCH` a `live`.
3. Sustituir el Ignored Build Step por el nuevo, que solo deja construir desde `live`.

`scripts/require-release.mjs` seguirá deteniendo el build si el pueblo, la rama o los datos no encajan.

## Riesgos

| Riesgo | Cómo se evita |
| --- | --- |
| Publicar un pueblo en el dominio del otro | El build compara el `dominio` declarado por el pueblo con el del proyecto, que lo pone Vercel, además de la rama y la escena; un pueblo cada vez |
| Vercel intenta desplegar durante la mudanza | `vercel.json` solo habilita `live` cuando llega la fase 4 |
| Un error del motor afecta a los dos pueblos a la vez | Ya ocurre hoy al llevar `common` a ambos; las pruebas corren con las dos escenas |
| Cambios sin publicar que se cuelan en un lote | «Sin publicar» se enseña a Rafa antes de cada publicación |
| El modelo de un pueblo acaba en el paquete del otro | Va en un archivo aparte que solo pide la web de su pueblo; el sobrante no se descarga |
| Enlaces y ramas abiertas que apuntan a `common` | Se revisan antes del cambio de nombre, que va el último |

## Por comprobar

- Que `VERCEL_PROJECT_PRODUCTION_URL` llega con el dominio propio en los dos proyectos. Si no, el build se detiene sin publicar.
- Que las reglas de GitHub permiten avanzar `live` por fast-forward exigiendo `quality` en ese commit.
- Que Vercel conserva los despliegues anteriores al cambiar la rama de producción, para poder restaurarlos.
- El tiempo de la CI con los dos pueblos.

Las ramas `palomares` y `belmontejo` se conservan sin tocar. Borrarlas sería otra decisión.
