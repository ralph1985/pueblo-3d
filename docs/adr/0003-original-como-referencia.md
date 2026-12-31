# 0003. El proyecto original como referencia, sin fusiones

**Estado:** aceptada · **Fecha:** 2026-12-29

El reparto de ramas que describe (`main` como espejo y `common` como rama de trabajo) lo sustituye el [ADR 0004](0004-main-y-live.md): el espejo se llama ahora `upstream-mirror` y `common` es `main`. La decisión de no fusionar el original sigue vigente.

## Contexto

`common` nació de `noentiendox/pueblo-3d` en `8e2face` y la norma era fusionar cada novedad suya a través de `main`. Desde entonces los dos proyectos se han separado: de los 21 archivos que tenía `src/` en la base solo uno sigue intacto, `common` tiene 130 y suma 145 commits propios. Fusionar la versión 2 del original (`23eff20`) daría 34 conflictos.

## Decisión

- `main` sigue siendo un espejo exacto del original y se usa solo para consultar sus novedades.
- `main` no se fusiona en `common`. Las novedades que Rafa elija se reimplementan con la arquitectura y las pruebas de este fork.
- Se mantienen la licencia, `NOTICE` y las atribuciones, y cada PR cita el commit en el que se basa.

## Alternativas descartadas

- **Seguir fusionando:** obliga a resolver conflictos en casi todo el motor y a frenar refactors y formato para no aumentarlos.
- **Dejar de seguir el original:** se perderían ideas y correcciones útiles.

## Consecuencias

- El formato y los renombrados con una razón funcional ya no están limitados por futuras fusiones.
- Las correcciones del original no llegan solas: hay que revisarlo y anotarlo en la tabla de la [guía de ramas](../branching.md#novedades-del-original).
- `git log common..upstream/main` seguirá mostrando los commits revisados, porque nunca se fusionan. La tabla dice cuál fue el último.
