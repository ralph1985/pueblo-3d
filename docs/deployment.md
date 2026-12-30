# Vercel

> **En transición.** Los dos proyectos publican todavía desde las ramas `palomares` y `belmontejo`, que están congeladas: no abras PR hacia ellas, porque fusionar ahí despliega en producción. Esta guía describe ya la publicación desde `live`; la tabla dice qué proyecto ha cambiado.

La publicación requiere autorización. Preparar una rama o abrir una PR no autoriza crear o enlazar un proyecto.

Ambos proyectos existen y están enlazados a `ralph1985/pueblo-3d` (comprobado el 25 de diciembre de 2026):

| Proyecto | Rama de producción y `PUEBLO_DEPLOY_BRANCH` | Entornos de la variable | Dominio |
| --- | --- | --- | --- |
| `pueblo-3d-palomares` | `palomares` | Production | [palomares3d.conquense.dev](https://palomares3d.conquense.dev) |
| `pueblo-3d-belmontejo` | `belmontejo` | Production y Preview | [belmontejo3d.conquense.dev](https://belmontejo3d.conquense.dev) |

**Avanzar `live` despliega en producción todos los proyectos que ya publican desde ella.** Hazlo solo cuando Rafa diga «publica». Un proyecto nuevo requiere autorización expresa.

En cada proyecto configura el directorio raíz del repositorio, el preset Vite y Node.js 26.x, la versión mayor de `.nvmrc`. Define `PUEBLO` con el identificador del pueblo y `PUEBLO_DEPLOY_BRANCH=live`, y permite exponer las variables de sistema de Vercel. `vercel.json` ejecuta `npm ci` y `npm run build:vercel` y publica `dist`. Antes de construir, el comando comprueba la rama, la escena y que el `dominio` de `municipios/<id>/config.json` coincida con `VERCEL_PROJECT_PRODUCTION_URL`, que lo pone Vercel. Catastro, IGN y Overpass no participan en el build.

## Publicar

`live` es siempre un commit de `common` con `quality` en verde y avanza sin commit de fusión:

```sh
git fetch origin
git merge-base --is-ancestor origin/live <commit>   # si falla, para: no sería un avance simple
git push origin <commit>:refs/heads/live
```

Comprueba después las dos webs: versión, escena y consola. La etiqueta `vX.Y.Z` se pone en ese commit cuando las dos están bien. `live` no retrocede: los arreglos salen en otro commit.

### Volver atrás

En la ficha de producción del proyecto, **Instant Rollback**, elige el despliegue anterior y confirma. En Hobby solo se ofrece el inmediatamente anterior, así que hazlo antes de publicar otra vez. No reconstruye ni cambia variables.

Después, Vercel deja de asignar el dominio a los despliegues nuevos: el siguiente «publica» construye, pero no llega a la web hasta que lo promociones a mano. Al hacerlo se reactiva la asignación automática.

## Pasar un proyecto de su rama a `live`

Un pueblo cada vez: primero Belmontejo y, cuando esté comprobado, Palomares. La web no cambia hasta el paso 6.

1. **Anota** el despliegue marcado **Current**, la rama de producción, el valor y los entornos de `PUEBLO_DEPLOY_BRANCH` y el texto exacto del **Ignored Build Step**.
2. **Variables**, en **Settings > Environment Variables**, las dos en Production y Preview: `PUEBLO` con el identificador del pueblo y `PUEBLO_DEPLOY_BRANCH` con `live`. Comprueba que las variables de sistema están activadas.
3. **Filtro**, en **Settings > Build and Deployment > Ignored Build Step**: elige **Custom** y pega el del apartado siguiente.
4. **Ensayo.** En **Deployments**, busca el último de la rama `live` y pulsa **... > Redeploy**, con **Use project's Ignore Build Step** marcado. Si el diálogo anuncia Production en lugar de Preview, o si no ofrece Redeploy, para.
5. **Comprueba la vista previa**: estado Ready, pueblo correcto, versión y consola limpia.
6. **Publica, con la autorización de Rafa**: en ese despliegue, **... > Promote to Production**. El diálogo debe mostrar solo el dominio de ese pueblo. Vuelve a construir con las variables de Production; cuando figure como **Current**, revisa la web.
7. **Cambia la rama de producción** a `live` en **Settings > Environments > Production > Branch Tracking**. Comprueba que sigue activada la asignación automática de dominios.

Si la construcción del paso 6 falla, la web sigue como estaba. Si falla la web ya publicada, [vuelve atrás](#volver-atrás) y restaura los valores del paso 1.

## Evitar despliegues cruzados

Vercel ofrece una rama de producción por proyecto. Selecciónala antes de habilitar los eventos Git.

`git.deploymentEnabled`, en `vercel.json`, limita los despliegues automáticos a `live`. Las demás ramas que contienen ese archivo no crean ninguno. El patrón es `**` porque `*` no abarca los nombres con barra, como `fix/ejemplo`.

`main` carece de `vercel.json`, y un proyecto a medio configurar no debe construir. Para cubrir los dos casos, usa este **Ignored Build Step** en cada proyecto:

```sh
node -e 'const {PUEBLO:p,PUEBLO_DEPLOY_BRANCH:b,VERCEL_GIT_COMMIT_REF:r}=process.env;let c={};try{c=require("./municipios/"+p+"/config.json")}catch{}process.exit(b==="live"&&r===b&&c.id===p&&c.estado==="listo"?1:0)'
```

El código de salida 0 cancela el build y 1 permite continuar. Vercel admite 256 caracteres en ese campo. Los builds cancelados cuentan para la cuota: en Hobby, 100 despliegues al día entre todos los proyectos de la cuenta. El 27 de diciembre de 2026 los intentos cancelados la agotaron y Vercel rechazó dos despliegues municipales. Evita conectar repositorios o activar previews solo para probar cambios compartidos. Usa GitHub Actions y la previsualización local para las ramas temporales, `main` y `common`. Si se necesita una preview municipal, autoriza su rama y su proyecto expresamente antes de ampliar el filtro.

Hobby limita, entre otras cosas, el uso personal no comercial, los repositorios Git de organizaciones y los recursos de compilación. Este fork pertenece a una cuenta personal. Comprueba periódicamente las condiciones y cuotas vigentes. Los entornos personalizados y algunos controles de despliegue dependen del plan. El filtro anterior no necesita un entorno personalizado.

[Configuración del proyecto y filtros](https://vercel.com/docs/project-configuration/project-settings) · [Despliegues por rama](https://vercel.com/docs/project-configuration/git-configuration) · [Ramas de Git](https://vercel.com/docs/git) · [Límites de Vercel](https://vercel.com/docs/limits)
