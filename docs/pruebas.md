# Pruebas

Los comandos están en el [README](../README.md#comprobar-cambios). La CI de GitHub Actions ejecuta las mismas comprobaciones en cada PR.

## Qué cubre cada una

Las pruebas estáticas y unitarias no consultan servidores cartográficos. Playwright controla un Chromium real y verifica WebGL 2. Si la rama contiene una escena, prueba el resultado compilado. En una rama pendiente comprueba la pantalla vacía de producción y monta una escena cartesiana mínima exclusivamente en una compilación de pruebas, separada en `.playwright-dist/`.

## Software y GPU

Por defecto Playwright usa **SwiftShader por software**. `PW_GL=hardware npm run test:e2e` permite comprobar un controlador OpenGL/EGL compatible en Linux y exige un renderizador distinto de SwiftShader y llvmpipe. No uses los FPS de software como referencia de rendimiento en un dispositivo real.

## Vista previa del build

`npm run preview` sirve el build estático localmente. Los datos se generan aparte mediante Python y Pillow, como explica la [guía de municipios](municipios.md).
