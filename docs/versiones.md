# Versiones y novedades

`CHANGELOG.md` es la única lista de novedades. La versión de su primera entrada publicada coincide con `version` en `package.json` y `package-lock.json`, y `tests/unit/changelog.test.mjs` lo comprueba.

## Qué número subir

| Parte | Cuándo |
| --- | --- |
| Mayor (`3.0.0`) | Cambia algo que rompe el uso, los enlaces o el contrato de datos o de `config.json` de un municipio, o se rediseña el visor por completo |
| Menor (`2.1.0`) | Novedad que el visitante nota |
| Parche (`2.0.1`) | Corrección de algo que ya existía |

Manda el cambio de mayor peso de los acumulados. Un cambio solo interno (CI, dependencias, documentación o refactor) no sube versión por sí mismo.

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
