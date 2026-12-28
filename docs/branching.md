# Flujo de ramas

```text
noentiendox/pueblo-3d:main → main → common ┬→ palomares
                                          └→ belmontejo
```

| Rama | Responsabilidad |
| --- | --- |
| `main` | Espejo exacto de `upstream/main`, sin commits propios |
| `common` | Motor, UI, GIS, CI, pruebas y documentación compartida |
| `palomares`, `belmontejo` | Configuración, fuentes verificadas, ajustes y datos del municipio |
| `experiment/*` | Pruebas y respaldo durante la integración. Las mejoras se trasladan mediante PR separadas |

`origin` apunta al fork `ralph1985/pueblo-3d` y `upstream` al original `noentiendox/pueblo-3d`.

## Protección en GitHub

| Ramas | Reglas activas |
| --- | --- |
| `main` | Bloquea la eliminación y el force push. Admite el push normal en fast-forward sin PR ni CI. |
| `common`, `palomares`, `belmontejo` | Bloquean la eliminación y el force push. Cada PR requiere la comprobación `quality` de GitHub Actions, todas las conversaciones resueltas y un merge commit. Se requieren cero aprobaciones y no se exige historial lineal. |

Las reglas se aplican también a administradores. Comprueba los [rulesets del fork](https://github.com/ralph1985/pueblo-3d/rules) si cambia la configuración o se renombra el job. Antes de publicar `main`, quien sincroniza comprueba que el SHA coincide con `upstream/main`.

La comprobación `quality` valida los datos una vez según la rama del push o el destino de la PR. Exige `listo` en `palomares` y `belmontejo` y admite el estado pendiente en `common`. Prueba el guard de publicación y simula el **Ignored Build Step** de Vercel con fixtures locales. Si falla, conserva las trazas `trace.zip` de Playwright durante tres días.

## Sincronización

1. Comprueba que el árbol está limpio y ejecuta `git fetch upstream main` y `git fetch origin`.
2. Avanza `main` con `git switch main` y `git merge --ff-only upstream/main`. Si no puede avanzar en fast-forward, para y revisa la divergencia. Verifica que los SHA coinciden antes de publicar `main` mediante un push normal.
3. Abre una PR de `main` a `common`. Revisa CI y usa **Create a merge commit**. Si hay conflictos, prepara una rama de integración desde `common`, integra `main` en ella resolviendo el conflicto y abre la PR contra `common`. Conserva `main` intacta.
4. Abre una PR de `common` hacia cada municipio y usa **Create a merge commit**. Si hay conflictos, usa una rama temporal desde el municipio, integra `common` y revisa los cambios de configuración, datos y registros antes de abrir la PR. No resuelvas los conflictos sustituyendo un municipio por el escenario de otra rama.
5. Comprueba la ascendencia con `git merge-base --is-ancestor common <rama-municipal>` tras integrar la versión objetivo y repite las pruebas aplicables de la rama resultante.

Las funcionalidades genéricas empiezan en una rama temporal desde `common`. Las específicas empiezan en una rama temporal desde el municipio. Si una mejora municipal resulta reutilizable, extrae el parche mínimo a una rama temporal desde `common`. Las integraciones permanentes preservan los padres con merge commits. No uses squash, rebase, force push ni fusiones una rama municipal completa en otra rama.

Las novedades y la versión se anotan en `common` según la [guía de versiones](versiones.md); las ramas municipales las heredan sin editarlas.

Antes de fusionar, revisa el diff, la base, los datos, las licencias y el resultado de CI. Los cambios de datos van acompañados de un registro municipal actualizado. Los cambios visuales incluyen evidencia de escritorio y móvil. [Auditoría de la migración inicial](migration-audit.md)
