# Versiones y novedades

> **En transición.** Los pueblos viven ya en `common`, en `municipios/<id>/`. Las ramas `palomares` y `belmontejo` están congeladas: no abras PR hacia ellas, porque fusionar ahí despliega en producción. Lo que esta guía diga de las ramas municipales queda en suspenso hasta actualizarla en la fase 5 del [plan](plan-main-live.md).

`CHANGELOG.md` es la única lista de novedades. La versión de su primera entrada publicada coincide con `version` en `package.json` y `package-lock.json`, y `tests/unit/changelog.test.mjs` lo comprueba.

## Qué número subir

La numeración sigue [SemVer 2.0.0](https://semver.org/lang/es/). Como el visor es una aplicación, su API pública es esto:

- Los campos de `config.json`.
- El formato de los archivos de `public/data/` y del catálogo de enriquecimiento.
- Los parámetros de la dirección, como `?hora` o `?calidad`, y sus valores.
- El contrato de `src/modelos/` que usan las ramas municipales.

| Parte | Cuándo |
| --- | --- |
| Mayor (`3.0.0`) | Un cambio incompatible: algo de esa lista que funcionaba deja de hacerlo sin adaptarlo |
| Menor (`2.9.0`) | Una novedad compatible |
| Parche (`2.8.1`) | Correcciones compatibles, sin novedades |

Manda el cambio de mayor peso de los acumulados. El tamaño de un cambio no cuenta: un rediseño completo que no rompe esa lista es una versión menor. Al subir una parte, las de su derecha vuelven a cero. Una versión publicada no se modifica: cualquier arreglo va en otra nueva.

Un cambio incompatible se anota en `Interno` empezando por «Cambio incompatible:» y explica cómo adaptar un municipio. Un cambio solo interno (CI, dependencias, documentación o refactor) no exige publicar versión.

## Cómo anotar

- Cada PR con un cambio visible añade su línea en `## [Sin publicar]`.
- Escribe para quien visita la web: qué puede hacer o qué nota, sin nombres de archivos, componentes ni PR.
- Secciones: `Añadido`, `Cambiado`, `Corregido`, `Eliminado` e `Interno`. La web no muestra `Sin publicar` ni `Interno`.
- Un elemento por línea, en texto plano, con `código` como único marcado.
- Sin nombres, datos ni cambios propios de un municipio.

## Cuándo se publica una versión

La fija el autor de la PR a `common` que se va a llevar a los municipios, en esa misma PR:

1. Mueve el contenido de `Sin publicar` a `## [X.Y.Z] - AAAA-MM-DD` y deja `Sin publicar` vacío.
2. Pone esa versión en `package.json` y en los dos campos `version` de `package-lock.json`.
3. Ejecuta `npm run test:unit`.

Una PR que todavía no vaya a los municipios deja sus líneas en `Sin publicar`.

La etiqueta Git `vX.Y.Z` se pone sobre el merge commit en `common`, solo con autorización de Rafa.

## Ramas municipales

`palomares` y `belmontejo` heredan `CHANGELOG.md` y la versión desde `common` y no los editan: así no hay conflictos al sincronizar. Sus datos y ajustes propios se registran en `docs/municipios/<id>.md`.
