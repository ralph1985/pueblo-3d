# 0004. Una rama de trabajo (`main`) y una de publicación (`live`)

**Estado:** aceptada · **Fecha:** 2026-12-31

## Contexto

Había una rama compartida (`common`) y una por pueblo (`palomares`, `belmontejo`). Cada mejora del visor pasaba por tres PR y cada retoque de un pueblo, por una PR y un despliegue. Entre el 20 y el 30 de diciembre de 2026 hubo 154 fusiones: 77 en `common` y 77 en los pueblos. Solo el día 30, la CI sumó 27 ejecuciones y unos 350 minutos, unos 130 de ellos repeticiones tras fusionar. El motor era idéntico en las tres ramas.

## Decisión

- `main` contiene el motor y todos los pueblos, cada uno en sus carpetas, y la variable `PUEBLO` elige cuál se construye.
- `live` es lo publicado: un commit de `main` con `quality` en verde, que avanza en fast-forward cuando Rafa dice «publica» y despliega todos los pueblos.
- Los arreglos urgentes con cambios pendientes en `main` salen desde `live` en una rama `hotfix/...` y vuelven a `main`.
- El espejo del original pasa a llamarse `upstream-mirror`. Las ramas municipales se conservan como respaldo.

## Alternativas descartadas

- **Seguir con una rama por pueblo:** triplica las PR y repite la CI por cada mejora, y crece con cada pueblo nuevo.
- **Una rama `next` por pueblo:** permitiría publicar por lotes, pero mantiene el motor copiado en varias ramas y sus sincronizaciones.
- **Conservar `common` como rama de trabajo o llamar `production` a la publicada:** Rafa prefirió `main` y `live`.

## Consecuencias

- Una mejora del visor es una sola PR.
- Fusionar en `main` no publica: puede haber cambios aprobados a la espera.
- Cada publicación despliega todos los pueblos, aunque el lote solo toque uno, y las webs muestran la misma versión.
- Un error del motor afecta a todos a la vez; la CI prueba cada pueblo con su escena.
- La rama ya no distingue a los pueblos: el build compara el `dominio` de cada uno con el del proyecto de Vercel.
- Un hotfix obliga a fusionar `live` en `main` para recuperar el fast-forward.
