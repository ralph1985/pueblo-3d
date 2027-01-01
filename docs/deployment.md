# Vercel

La publicación requiere autorización. Preparar una rama o abrir una PR no autoriza crear o enlazar un proyecto.

Hay un proyecto de Vercel por pueblo, enlazado a `ralph1985/pueblo-3d`. Los dos tienen `live` como rama de producción:

| Proyecto | `PUEBLO` | `PUEBLO_DEPLOY_BRANCH` | Dominio |
| --- | --- | --- | --- |
| `pueblo-3d-palomares` | `palomares` | `live` | [palomares3d.conquense.dev](https://palomares3d.conquense.dev) |
| `pueblo-3d-belmontejo` | `belmontejo` | `live` | [belmontejo3d.conquense.dev](https://belmontejo3d.conquense.dev) |

**Avanzar `live` despliega los dos pueblos en producción.** Hazlo solo cuando Rafa diga «publica». Un proyecto nuevo requiere autorización expresa.

En cada proyecto configura el directorio raíz del repositorio, el preset Vite y Node.js 26.x, la versión mayor de `.nvmrc`. Define `PUEBLO` con el identificador del pueblo y `PUEBLO_DEPLOY_BRANCH=live`, y permite exponer las variables de sistema de Vercel. `vercel.json` ejecuta `npm ci` y `npm run build:vercel` y publica `dist`. Antes de construir, el comando comprueba la rama, la escena y que el `dominio` de `municipios/<id>/config.json` coincida con `VERCEL_PROJECT_PRODUCTION_URL`, que lo pone Vercel. Catastro, IGN y Overpass no participan en el build.

## Publicar

1. Una PR a `main` fija la versión y la fecha ([versiones](versiones.md)).
2. Fusiona y espera a `quality` en verde en el push a `main`.
3. Avanza `live` hasta ese commit, sin commit de fusión:

   ```sh
   # El SHA de la fusión que fija la versión, con `quality` en verde. No uses origin/main: puede haber avanzado.
   COMMIT=<sha>
   git fetch origin &&
     git merge-base --is-ancestor origin/live "${COMMIT:?}" &&   # si falla, no es un avance simple
     git push origin "${COMMIT:?}:refs/heads/live"
   ```

   Ejecútalo en una sola orden: con `COMMIT` vacío, el push pediría borrar `live`. Las llaves y las comillas son necesarias: en zsh, `$COMMIT:refs` aplica un modificador a la variable y el push falla.
4. Vercel construye los dos pueblos, aunque el lote solo toque uno. Comprueba las dos webs: versión, escena y consola.
5. Si las dos están bien, pon la [etiqueta](versiones.md#cuándo-se-fija-una-versión) `vX.Y.Z` en ese commit.

Si el paso de `merge-base` falla, mira si hubo un [arreglo urgente](branching.md#arreglo-urgente-hotfix) que aún no está en `main`. `live` no retrocede: los arreglos salen en otro commit.

### Volver atrás

En la ficha de producción del proyecto, **Instant Rollback**, elige el despliegue anterior y confirma. En Hobby solo se ofrece el inmediatamente anterior, así que hazlo antes de publicar otra vez. No reconstruye ni cambia variables.

Después, Vercel deja de asignar el dominio a los despliegues nuevos: el siguiente «publica» construye, pero no llega a la web hasta que lo promociones a mano. Al hacerlo se reactiva la asignación automática.

## Añadir o cambiar un proyecto

Requiere la autorización de Rafa. Anota antes la configuración actual y el despliegue marcado **Current**, para poder volver.

1. En **Settings > Environment Variables**, define en Production y en Preview `PUEBLO` con el identificador del pueblo y `PUEBLO_DEPLOY_BRANCH` con `live`. Sin las variables en Preview, el filtro cancela la vista previa («Canceled by Ignored Build Step»).
2. En **Settings > Build and Deployment > Ignored Build Step**, elige **Custom** y pega el del apartado siguiente.
3. Ensaya antes de tocar la web. `live` ya debe contener el pueblo: **Deployments > Create Deployment**, rama `live`, entorno Preview. No uses Redeploy. Crear la rama `live` no lanzó por sí solo ningún despliegue.
4. Comprueba la vista previa: estado Ready, pueblo correcto, versión y consola limpia.
5. Para publicarla, **... > Promote to Production**, que vuelve a construir con las variables de Production. El diálogo debe mostrar solo el dominio de ese pueblo.
6. La rama de producción está en **Settings > Environments > Production > Branch Tracking**. Al cambiarla, Vercel desplegó de nuevo sin pedirlo: hazlo solo con la configuración ya comprobada.

Cambia un proyecto cada vez y no sigas con otro sin comprobar el anterior.

## Evitar despliegues cruzados

Vercel ofrece una rama de producción por proyecto. Selecciónala antes de habilitar los eventos Git.

`git.deploymentEnabled`, en `vercel.json`, limita los despliegues automáticos a `live`. Las demás ramas que contienen ese archivo no crean ninguno. El patrón es `**` porque `*` no abarca los nombres con barra, como `fix/ejemplo`.

`upstream-mirror` carece de `vercel.json`, y un proyecto a medio configurar no debe construir. Para cubrir los dos casos, usa este **Ignored Build Step** en cada proyecto:

```sh
node -e 'const {PUEBLO:p,PUEBLO_DEPLOY_BRANCH:b,VERCEL_GIT_COMMIT_REF:r}=process.env;let c={};try{c=require("./municipios/"+p+"/config.json")}catch{}process.exit(b==="live"&&r===b&&c.id===p&&c.estado==="listo"?1:0)'
```

El código de salida 0 cancela el build y 1 permite continuar. Vercel admite 256 caracteres en ese campo. Los builds cancelados cuentan para la cuota: en Hobby, 100 despliegues al día entre todos los proyectos de la cuenta. El 27 de diciembre de 2026 los intentos cancelados la agotaron y Vercel rechazó dos despliegues municipales. Evita conectar repositorios o activar previews solo para probar cambios compartidos. Usa GitHub Actions y la previsualización local para las ramas temporales, `main` y `upstream-mirror`. Para una preview de otra rama, pide autorización expresa antes de ampliar el filtro.

Hobby limita, entre otras cosas, el uso personal no comercial, los repositorios Git de organizaciones y los recursos de compilación. Este fork pertenece a una cuenta personal. Comprueba periódicamente las condiciones y cuotas vigentes. Los entornos personalizados y algunos controles de despliegue dependen del plan. El filtro anterior no necesita un entorno personalizado.

[Configuración del proyecto y filtros](https://vercel.com/docs/project-configuration/project-settings) · [Despliegues por rama](https://vercel.com/docs/project-configuration/git-configuration) · [Ramas de Git](https://vercel.com/docs/git) · [Límites de Vercel](https://vercel.com/docs/limits)

## Contador de presencia

La clave `presencia` de cada `config.json` admite los textos `join`, `singular` y `plural`. Con `false` o sin esa clave, el visor oculta el botón y el contador y no se conecta a Convex. Palomares lo habilita y Belmontejo lo deshabilita.

Pueblo 3D usa un proyecto Convex compartido para los municipios. Las sesiones y los recuentos se aíslan por identificador municipal. El proyecto de la web `palomares-del-campo` es independiente de Pueblo 3D.

Configura `VITE_PRESENCE_CONVEX_URL` con la URL pública del despliegue compartido en el proyecto Vercel de Palomares. Belmontejo podrá usar la misma URL cuando se active su configuración. Sin la URL, la opción queda oculta. Para una vista local con un proxy de WebSocket al backend, `VITE_PRESENCE_CONVEX_URL=/` usa el mismo origen que el visor. Convex se prepara por separado, con `npx convex dev` para pruebas locales. Para usarlo en producción, primero hay que autorizar y desplegar `convex/` en el proyecto compartido y configurar la URL en Vercel.

## Copias de Convex

El crontab de esta máquina puede descargar un ZIP diario del despliegue compartido. El ZIP incluye las tablas y los archivos almacenados. El script excluye las sesiones de presencia, las últimas posiciones virtuales y los identificadores temporales de medición. Los totales estadísticos duraderos se incluyen en el ZIP. El código y el esquema se conservan en Git. Las variables del despliegue se gestionan por separado y quedan fuera del ZIP.

Usa una clave propia del despliegue de producción con los permisos mínimos de exportación. Empieza por los permisos para crear, consultar y descargar copias. Comprueba que la clave funciona con una exportación manual antes de instalar el cron. Guarda `CONVEX_DEPLOY_KEY` en un fichero privado de esta máquina, fuera del repositorio y con permisos `0600`. El directorio de copias debe ser privado. El script conserva las copias anteriores. Define la retención antes de programar su borrado.

Para una copia diaria a las 03:17, prepara el directorio de salida con permisos `0700`. Ajusta la ruta del binario de Node a la versión de `.nvmrc` instalada en la máquina.

```cron
17 3 * * * PATH="$HOME/.nvm/versions/node/v26.15.1/bin:/usr/bin:/bin" /bin/bash "$HOME/dev/pueblo-3d/scripts/backup-convex.sh" --env-file "$HOME/.config/pueblo-3d/convex-backup.env" --output-dir "$HOME/.local/share/pueblo-3d/convex-backups"
```

Antes de depender de una copia para recuperar datos, prueba a importarla en un despliegue de desarrollo separado. [Copias y restauración en Convex](https://docs.convex.dev/database/backup-restore) · [Permisos del despliegue](https://docs.convex.dev/team-management/role-actions#backups)
