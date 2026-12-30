# Vercel

> **En transición.** Los pueblos viven ya en `common`, en `municipios/<id>/`. Las ramas `palomares` y `belmontejo` están congeladas: no abras PR hacia ellas, porque fusionar ahí despliega en producción. Lo que esta guía diga de las ramas municipales queda en suspenso hasta actualizarla en la fase 5 del [plan](plan-main-live.md).

La publicación requiere autorización. Preparar una rama o abrir una PR no autoriza crear o enlazar un proyecto.

Ambos proyectos existen y están enlazados a `ralph1985/pueblo-3d` (comprobado el 25 de diciembre de 2026):

| Proyecto | Rama de producción y `PUEBLO_DEPLOY_BRANCH` | Entornos de la variable | Dominio |
| --- | --- | --- | --- |
| `pueblo-3d-palomares` | `palomares` | Production | [palomares3d.conquense.dev](https://palomares3d.conquense.dev) |
| `pueblo-3d-belmontejo` | `belmontejo` | Production y Preview | [belmontejo3d.conquense.dev](https://belmontejo3d.conquense.dev) |

**Fusionar en `palomares` o `belmontejo` despliega en producción.** Autoriza la publicación antes de fusionar la PR. Un proyecto nuevo requiere autorización expresa.

En cada proyecto configura el directorio raíz del repositorio, el preset Vite y Node.js 26.x, la versión mayor de `.nvmrc`. Los dos proyectos ya la usaban el 25 de diciembre de 2026. Define `PUEBLO_DEPLOY_BRANCH` y permite exponer las variables de sistema de Vercel. El archivo `vercel.json` en las ramas personalizadas ejecuta `npm ci` y `npm run build:vercel` y publica `dist`. El comando comprueba el escenario, la rama Git y los recursos estáticos antes de construir. Catastro, IGN y Overpass no participan en el build.

## Evitar despliegues cruzados

Vercel ofrece una rama de producción por proyecto. Selecciónala antes de habilitar los eventos Git.

`git.deploymentEnabled`, en `vercel.json`, limita los despliegues automáticos a `palomares` y `belmontejo`. Las demás ramas que contienen ese archivo no crean ninguno. El patrón es `**` porque `*` no abarca los nombres con barra, como `fix/ejemplo`. Al añadir un municipio, incluye su rama en la lista.

El archivo es común a los dos proyectos, así que un push a una rama municipal también crea un intento en el proyecto del otro municipio. Para cancelarlo, y para cubrir `main`, que carece de `vercel.json`, configura este **Ignored Build Step** en el panel de cada proyecto (los dos actuales ya tienen uno equivalente):

```sh
node -e 'try { const config = require("./config.json"); const branch = process.env.PUEBLO_DEPLOY_BRANCH; process.exit(branch && process.env.VERCEL_GIT_COMMIT_REF === branch && config.id === branch && config.estado === "listo" ? 1 : 0); } catch { process.exit(0); }'
```

El código de salida 0 cancela el build y 1 permite continuar. Los builds cancelados cuentan para la cuota: en Hobby, 100 despliegues al día entre todos los proyectos de la cuenta. El 27 de diciembre de 2026 los intentos cancelados la agotaron y Vercel rechazó dos despliegues municipales. Evita conectar repositorios o activar previews solo para probar cambios compartidos. Usa GitHub Actions y la previsualización local para las ramas temporales, `main` y `common`. Si se necesita una preview municipal, autoriza su rama y su proyecto expresamente antes de ampliar el filtro.

Hobby limita, entre otras cosas, el uso personal no comercial, los repositorios Git de organizaciones y los recursos de compilación. Este fork pertenece a una cuenta personal. Comprueba periódicamente las condiciones y cuotas vigentes. Los entornos personalizados y algunos controles de despliegue dependen del plan. El filtro anterior no necesita un entorno personalizado.

[Configuración del proyecto y filtros](https://vercel.com/docs/project-configuration/project-settings) · [Despliegues por rama](https://vercel.com/docs/project-configuration/git-configuration) · [Ramas de Git](https://vercel.com/docs/git) · [Límites de Vercel](https://vercel.com/docs/limits)
