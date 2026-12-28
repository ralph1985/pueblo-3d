# 0002. Ajustes del visor modificables en marcha

**Estado:** propuesta · **Fecha:** 2026-12-28

## Contexto

`entrada.ts` reunía los parámetros de la dirección, la calidad, el estado de la interfaz y los mandos. La calidad y los efectos eran constantes leídas al cargar y consultadas en una docena de sitios, así que un panel de configuración no podría cambiarlos sin recargar.

## Decisión

- `parametros.ts` lee una vez lo que no cambia durante la visita: dirección, tipo de dispositivo, `?notas` y `?perf`.
- `ajustes.ts` guarda calidad, hora y efectos. La dirección da los valores de partida y `setAjustes` los cambia. Los componentes se suscriben con `useAjustes`, `useEfecto` o `useCalidadBaja` y rehacen solo lo suyo.
- La calidad automática recorta sobre lo pedido (`base`) sin modificarlo. Cambiar un ajuste descarta el recorte y vuelve a medir.
- `almacen.ts` es el mecanismo común de estado, sin dependencias nuevas. `entrada.ts` conserva los mandos y el estado de la interfaz.

## Alternativas descartadas

- **Recargar con otra dirección:** más simple, pero repite la carga y pierde la posición y el modo.
- **Rehacer el lienzo al cambiar la calidad:** obliga a crear otro contexto gráfico, con riesgo de agotar la memoria en móvil.
- **Una librería de estado:** no aporta nada que no cubran unas veinte líneas.

## Consecuencias

- Un efecto nuevo se añade a `EFECTOS` y se consulta con `useEfecto`; queda disponible en `?sin=` y para el panel.
- El suavizado de bordes se decide al crear el lienzo. Quien empiece con `calidad=baja` y suba a normal no lo tendrá hasta recargar.
- La oclusión se calcula al cargar o, si se empieza sin ella, al activarla.
- Al cambiar de calidad se compilan otros sombreadores, con un tirón breve.
- `?perf` expone `__ajustar` para las pruebas.
