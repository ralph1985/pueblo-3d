# Pueblo 3D

Pueblos reales recreados en 3D para pasearlos desde el navegador, hechos con datos abiertos del Catastro, el IGN y OpenStreetMap. Es un proyecto experimental y no comercial, basado en [Pueblo 3D, de noentiendox](https://github.com/noentiendox/pueblo-3d).

**Entra en un pueblo:** [Palomares del Campo](https://palomares3d.conquense.dev) · [Belmontejo](https://belmontejo3d.conquense.dev)

[![Vista aérea de Palomares del Campo recreado en 3D](docs/img/palomares-aerea.jpg)](https://palomares3d.conquense.dev)

| | |
| --- | --- |
| [![Vista aérea de Belmontejo](docs/img/belmontejo-aerea.jpg)](https://belmontejo3d.conquense.dev) | ![Dron sobre una calle de Belmontejo](docs/img/belmontejo-dron.jpg) |
| ![Coche radiocontrol en Palomares del Campo](docs/img/palomares-coche.jpg) | ![Una calle de Palomares del Campo de noche](docs/img/palomares-noche.jpg) |

<sub>Datos © Catastro · IGN (CC BY 4.0) · OpenStreetMap (ODbL).</sub>

## Qué se puede hacer

- **Pasear** por las calles, en el ordenador o en el móvil, y ver el pueblo desde el aire.
- **Volar un dron** o **conducir un coche radiocontrol**, desde dentro o desde fuera.
- **Recorrerlo a la vez que el de verdad**: con el GPS y la brújula del móvil, la maqueta sigue tus pasos.
- **Ver el día y la noche** según la fecha y la hora del pueblo, o elegir otra hora.
- **Ayudar a mejorarlo**: fotografiar fachadas, señalar muros que no existen o pedir que no salga tu casa.

La maqueta es aproximada. Las calles, las plantas y el relieve salen de los datos públicos. Muchos detalles de las fachadas son estimaciones, y solo algunos edificios tienen un modelo propio hecho con fotos o LiDAR.

Para empezar basta con WASD y el ratón, o con los dos pulgares en el móvil. El resto de teclas, modos y opciones está en [Controles y modos](docs/controles.md).

## Arrancarlo en tu equipo

Necesitas [NVM](https://github.com/nvm-sh/nvm) (Node.js según `.nvmrc`), Python 3 para validar y probar, y un navegador con WebGL 2.

```sh
git clone https://github.com/ralph1985/pueblo-3d.git
cd pueblo-3d
nvm install
npm ci
PUEBLO=palomares npm run dev   # o belmontejo
```

`PUEBLO` elige el pueblo y vale para todas las órdenes. Sin ella arranca la configuración de prueba del motor, que no tiene escena.

## Cómo está organizado

El visor usa React, Three.js y TypeScript. Los datos geográficos se descargan y se convierten antes, con Python; la web solo sirve archivos estáticos.

| Ruta | Contenido |
| --- | --- |
| `src/` | El visor, común a todos los pueblos |
| `src/modelos/<id>/` | Edificios singulares de cada pueblo |
| `municipios/<id>/` | Configuración, iconos y escena de cada pueblo |
| `scripts/` | Descarga, generación y validación de los datos |
| `docs/municipios/` | Fuentes, decisiones y límites de cada pueblo |

| Rama | Para qué |
| --- | --- |
| `main` | El trabajo diario: el motor y todos los pueblos |
| `live` | Lo que está publicado en las webs |
| `upstream-mirror` | Copia del proyecto original, solo para consultarlo |

Fusionar en `main` no publica nada. Las webs cambian cuando avanza `live`, con todos los pueblos a la vez.

## Comprobar cambios

```sh
npm run typecheck
npm run lint
npm run format:check
npm run test:unit
npx playwright install chromium
npm run test:e2e

# Para cada pueblo que toques
PUEBLO=palomares npm run validate:data -- --require-ready
PUEBLO=palomares npm run validate:models
PUEBLO=palomares npm run build
PUEBLO=palomares npm run test:e2e
```

La CI repite todo esto en cada PR, con los dos pueblos. Las pruebas de navegador usan por defecto SwiftShader, que renderiza por software: no midas rendimiento con ellas. La [guía de pruebas](docs/pruebas.md) explica cómo usar la GPU.

## Documentación

| Quiero… | Guía |
| --- | --- |
| Conocer los controles y los modos | [Controles y modos](docs/controles.md) |
| Abrir una PR o entender las ramas | [Flujo de ramas](docs/branching.md) |
| Añadir o regenerar un pueblo | [Municipios](docs/municipios.md) |
| Modelar un edificio singular | [Modelos personalizados](docs/modelos-personalizados.md) |
| Mejorar edificios con fotos | [Enriquecimiento](docs/enriquecimiento-edificios.md) |
| Probar el visor | [Pruebas](docs/pruebas.md) |
| Anotar novedades y numerar versiones | [Versiones](docs/versiones.md) |
| Publicar | [Despliegue](docs/deployment.md) |
| Saber por qué se hizo así | [Decisiones](docs/adr/) |

Lo que ha cambiado en cada versión está en [CHANGELOG.md](CHANGELOG.md). Si trabajas con Codex o Claude Code, empieza por [AGENTS.md](AGENTS.md); la [guía de agentes](docs/agentes.md) explica los modelos y cómo pasar una tarea de uno a otro.

## Fuentes y licencia

El Catastro (INSPIRE) aporta edificios y parcelas; el IGN, el relieve (MDT05 y MDT25) y las ortofotos PNOA (CC BY 4.0); y OpenStreetMap, las vías, los usos del suelo y los puntos de interés (ODbL 1.0). Cada pueblo conserva sus atribuciones y documenta aparte sus datos y aproximaciones.

El código original es © 2026 noentiendox y conserva la licencia [PolyForm Noncommercial 1.0.0](LICENSE.md) y el aviso [NOTICE](NOTICE). Antes de reutilizar algo, comprueba los términos del código y de los datos.
