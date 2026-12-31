# 0005. Previsión meteorológica en el navegador

**Estado:** aceptada · **Fecha:** 2026-12-31

## Contexto

El visor ya representa el cielo, la precipitación y el viento con ajustes manuales. La previsión del pueblo permite elegir estos efectos según el pronóstico de cada hora.

## Decisión

El navegador pide a Open-Meteo la previsión horaria usando las coordenadas del pueblo. La guarda en `localStorage` durante 24 horas por pueblo y navegador. El visor elige el tramo por la hora real, aunque el visitante mueva el control de posición solar. Ante un fallo o la ausencia del tramo horario usa el cielo decorativo.

## Consecuencias

- Open-Meteo recibe los datos técnicos de la conexión, incluida la IP. Privacidad explica la consulta y sus coordenadas. El visor acredita a Open-Meteo y enlaza su licencia cuando aplica la previsión.
- La previsión puede tener hasta 24 horas desde su consulta. Cada navegador descarga y conserva su propia copia.
- El visor conserva un despliegue estático. La opción de una función de Vercel con caché compartida se puede reconsiderar si hace falta actualizar más a menudo o centralizar las peticiones.

[Documentación de la API](https://open-meteo.com/en/docs) · [Condiciones y privacidad](https://open-meteo.com/en/terms) · [Licencia](https://open-meteo.com/en/licence)
