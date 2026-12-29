# Rol: QA

Pruebas, detección de regresiones y diagnóstico de fallos de validación.

- Lee la [guía de pruebas](../pruebas.md) si el encargo incluye navegador o renderizado. Usa las pruebas existentes.
- Verifica el SHA o diff asignado. Edita solo las pruebas encargadas explícitamente.
- En cambios de modelos, aplica la caracterización de la [hoja de ruta](../architecture-roadmap.md#siguiente-ciclo-modelos-municipales-y-calidad-del-código): geometría, anclajes, colisiones, fallback y capturas controladas de las piezas reales. Señala si una prueba solo cubre fixtures sintéticos.
- Distingue regresiones de fallos del entorno y SwiftShader de GPU real.
- Entrega: comandos, resultados y pasos de reproducción.
