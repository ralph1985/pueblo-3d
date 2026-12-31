# Auditoría inicial de la arquitectura municipal

Documento histórico: describe el sistema anterior de ramas. El vigente está en el [flujo de ramas](branching.md).

El 23 de diciembre de 2026 el árbol de trabajo original estaba limpio. `origin` apuntaba a `ralph1985/pueblo-3d` y `upstream` a `noentiendox/pueblo-3d`. El fork era un fork real y tenía la PR #1 abierta contra su propio `main`, sin revisiones ni checks. Actions estaba habilitado. El original no incluía `AGENTS.md` ni un workflow de CI.

| Referencia inicial | SHA |
| --- | --- |
| `main` local, `origin/main`, `upstream/main` y cabeza pública de upstream | `8e2facea26909fb8acbc49977c53224b86b230da` |
| `feat/palomares-del-campo`, local y remota, y cabeza de la PR #1 | `d2f4a53e257661424e5c0bab50843b9b6bf083d1` |
| Etiqueta de respaldo `backup/pre-municipal-architecture-2026-12-23`, destino anotado | `d2f4a53e257661424e5c0bab50843b9b6bf083d1` |

## Clasificación de la PR #1

| Archivo | Destino de sus cambios |
| --- | --- |
| `.gitignore` | Común. Ignorar el entorno Python. |
| `README.md` | Mixto. Uso, herramientas, licencias y método en documentación común. Cobertura, referencias y decisiones locales en el registro municipal. |
| `config.json` | Municipal. Límites, origen, aparición, piscina, plaza y grafía permanecen en la rama correspondiente. `common` define un estado pendiente sin cartografía. |
| `docs/datos-palomares.md` | Municipal. Registro conservado bajo `docs/municipios/`. |
| `index.html` | Mixto. Viewport accesible en común. Título y descripción proceden de la configuración municipal. |
| `public/data/pueblo.json` | Municipal. JSON publicado byte a byte en su rama. |
| `public/data/terreno.bin` | Municipal. Binario publicado byte a byte en su rama. |
| `scripts/build.py` | Común. Recorte de vías, referencias catastrales, clasificación de POI y artefactos configurables. |
| `scripts/fetch.py` | Común. Descarga, límites, reintentos, manifiesto y validación. |
| `src/App.tsx` | Común. Identidad configurable, estado de entrada, créditos y modo ligero. |
| `src/datos.ts` | Común. Contrato de datos y de aparición. |
| `src/entrada.ts` | Común. Modo ligero y política de sombras. |
| `src/estilo.css` | Común. Tipografía y créditos adaptables. |
| `src/mundo/Arboles.tsx` | Común. Evita una conversión redundante. |
| `src/mundo/Jugador.tsx` | Común. Aparición y rumbo configurables. |
| `src/mundo/Matas.tsx` | Común. Evita una conversión redundante. |
| `src/mundo/Mundo.tsx` | Común. Detalle y sombras configurables. |
| `src/mundo/urbano.ts` | Común. Dibuja el vaso a partir de su geometría; su contorno es municipal. |
| `src/ui/Mapa.tsx` | Común. Estado y acceso por teclado del plano. |

El ejemplo cartográfico original se conserva en `main` y el visor anterior de la PR permanece recuperable en su rama y en la etiqueta de respaldo. En las ramas pendientes no se sirve cartografía de ejemplo. La geometría sintética de las pruebas se limita a su compilación aislada.
