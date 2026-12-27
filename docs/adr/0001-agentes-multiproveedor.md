# 0001. Agentes con Codex y Claude Code

**Estado:** propuesta · **Fecha:** 2026-12-27

## Contexto

El proyecto tenía perfiles nativos solo para Codex, con las responsabilidades de cada rol escritas dentro de los TOML. Añadir Claude Code del mismo modo duplicaría esas instrucciones y dejaría sin resolver cómo pasar una tarea de un proveedor a otro.

## Decisión

- `AGENTS.md` es la entrada común. Cada rol tiene una ficha en `docs/agentes/`, que su agente lee al empezar. Los perfiles de `.codex/` y `.claude/` fijan modelo, esfuerzo, herramientas y límites, y apuntan a la ficha.
- El estado de una tarea viaja en la descripción de la PR y las decisiones duraderas, en ADR. Git y GitHub bastan como canal.
- Cada proveedor usa su CLI nativa y la suscripción de Rafa.

## Alternativas descartadas

- **Generar los perfiles desde una plantilla:** añade un script y una comprobación para ocho archivos de pocas líneas.
- **Framework externo o servidor MCP de coordinación:** más dependencias y un estado fuera de Git.
- **Registros de traspaso versionados:** caducan con la tarea y ensucian el historial.

## Consecuencias

- Cambiar un rol exige editar una ficha. Cambiar un modelo exige editar los perfiles afectados, la configuración de la sesión principal, `AGENTS.md` y la guía. Localiza las menciones con `git grep` y el nombre del modelo.
- Cada agente gasta una lectura breve al arrancar, y seguir la ficha depende de que la haga.
- El límite de concurrencia es por sesión. Con ambos proveedores abiertos, el reparto lo vigila el orquestador.
