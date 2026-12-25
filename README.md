# Pueblo 3D

Motor para explorar recreaciones aproximadas de municipios generadas con datos abiertos. Proyecto experimental no comercial, basado en [Pueblo 3D, por noentiendox](https://github.com/noentiendox/pueblo-3d).

El repositorio mantiene un espejo en `main`, el motor compartido en `common` y una rama por municipio. Una rama pendiente muestra el estado del escenario sin cargar mapas. Consulta el [flujo de ramas](docs/branching.md) y cómo [añadir o regenerar un municipio](docs/municipios.md).

Las instrucciones para agentes (Codex y Claude Code), con el mapa del repositorio y el índice de guías, están en [AGENTS.md](AGENTS.md).

## Arranque

```sh
nvm use
npm ci
npm run dev
```

El visor necesita WebGL 2. Usa WASD o flechas para andar, ratón para mirar, Mayús para correr, V para la vista aérea, R para ir rápido y M para el plano. En móvil, arrastra a la izquierda para desplazarte y a la derecha para mirar. `?calidad=baja` reduce sombras, suavizado y detalle.

## Comprobar cambios

```sh
npm run typecheck
npm run validate:data
npm run validate:models
npm run test:unit
npm run build
npx playwright install chromium
npm run test:e2e
```

Las pruebas estáticas y unitarias no consultan servidores cartográficos. Playwright controla un Chromium real, verifica WebGL 2 y por defecto usa **SwiftShader por software**. Si la rama contiene una escena, prueba el resultado compilado. En una rama pendiente comprueba la pantalla vacía de producción y monta una escena cartesiana mínima exclusivamente en una compilación de pruebas, separada en `.playwright-dist/`. `PW_GL=hardware npm run test:e2e` permite comprobar un controlador OpenGL/EGL compatible en Linux y exige un renderizador distinto de SwiftShader y llvmpipe. No uses los FPS de software como referencia de rendimiento en un dispositivo real.

`npm run preview` sirve el build estático localmente. Los datos se generan aparte mediante Python y Pillow. El [despliegue en Vercel](docs/deployment.md) es opcional y utiliza exclusivamente los datos versionados.

## Fuentes y licencia

Catastro INSPIRE aporta edificios y parcelas, el IGN aporta MDT05, MDT25 y PNOA (CC BY 4.0), y OpenStreetMap aporta vías, usos del suelo y puntos de interés (ODbL 1.0). Cada escenario conserva las atribuciones y los enlaces a las fuentes. Los datos y las aproximaciones de cada municipio se documentan aparte.

El código original es © 2026 noentiendox y conserva la licencia [PolyForm Noncommercial 1.0.0](LICENSE.md) y el aviso [NOTICE](NOTICE). Antes de cualquier reutilización, comprueba los términos aplicables al código y a los datos.
