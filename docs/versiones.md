# Versiones y novedades

`CHANGELOG.md` es la única lista de novedades, común a todos los pueblos. La versión de su primera entrada publicada coincide con `version` en `package.json` y `package-lock.json`, y `tests/unit/changelog.test.mjs` lo comprueba.

## Qué número subir

La numeración sigue [SemVer 2.0.0](https://semver.org/lang/es/). Como el visor es una aplicación, su API pública es esto:

- Los campos de `municipios/<id>/config.json`.
- El formato de los archivos de `municipios/<id>/public/data/` y del catálogo de enriquecimiento.
- Los parámetros de la dirección, como `?hora` o `?calidad`, y sus valores.
- El contrato que cumplen los modelos de `src/modelos/<id>/`.

| Parte | Cuándo |
| --- | --- |
| Mayor (`3.0.0`) | Un cambio incompatible: algo de esa lista que funcionaba deja de hacerlo sin adaptarlo |
| Menor (`2.9.0`) | Una novedad compatible del visor |
| Parche (`2.8.1`) | Solo correcciones compatibles o datos de un pueblo |

Manda el cambio de mayor peso de los acumulados. El tamaño de un cambio no cuenta: un rediseño completo que no rompe esa lista es una versión menor. Al subir una parte, las de su derecha vuelven a cero. Una versión publicada no se modifica: cualquier arreglo va en otra nueva.

Un cambio incompatible se anota en `Interno` empezando por «Cambio incompatible:» y explica cómo adaptar un pueblo. Un cambio solo interno (CI, dependencias, documentación o refactor) no exige publicar versión.

## Cómo anotar

- Cada PR con un cambio visible añade su línea en `## [Sin publicar]`.
- Escribe para quien visita la web: qué puede hacer o qué nota, sin nombres de archivos, componentes ni PR.
- Secciones: `Añadido`, `Cambiado`, `Corregido`, `Eliminado` e `Interno`. La web no muestra `Sin publicar` ni `Interno`.
- Un elemento por línea, en texto plano, con `código` como único marcado.
- Si el cambio es de un pueblo, nómbralo: las dos webs muestran la misma lista.
- Sin datos personales. Los nombres para los créditos tienen [su propio proceso](enriquecimiento-edificios.md#nombre-para-los-créditos).

## Cuándo se fija una versión

Al publicar. Las PR normales solo dejan sus líneas en `Sin publicar`. Cuando Rafa dice «publica», una PR a `main`:

1. Mueve el contenido de `Sin publicar` a `## [X.Y.Z] - AAAA-MM-DD` y deja `Sin publicar` vacío.
2. Pone esa versión en `package.json` y en los dos campos `version` de `package-lock.json`.
3. Pasa `npm run test:unit`.

Antes, enseña a Rafa lo que hay en `Sin publicar`, para que no se cuele nada que no deba salir. Un [arreglo urgente](branching.md#arreglo-urgente-hotfix) fija su versión en la propia rama `hotfix/...`.

Después se [publica](deployment.md#publicar). Cuando las dos webs están bien, el commit publicado recibe la etiqueta anotada `vX.Y.Z`, que va incluida en el «publica»:

```sh
git tag -a vX.Y.Z <sha publicado> -m "vX.Y.Z"
git push origin vX.Y.Z
```
