# Pruebas

```sh
npm ci
npm run typecheck && npm run lint && npm run format:check
npm run build && npm run validate:data && npm run validate:models
npm run test:unit
npm run test:e2e
```

Con `PUEBLO=<id>` delante, el build, los validadores y las pruebas de navegador usan la escena de ese pueblo. Sin ella usan la configuración de prueba de la raíz. Si cambias un pueblo, ejecútalos con su `PUEBLO` y con `--require-ready` en `validate:data`.

## Integración continua

`.github/workflows/ci.yml` comprueba cada PR con estos trabajos:

| Trabajo | Qué hace |
| --- | --- |
| `compare` | Detecta si el árbol fusionado es idéntico al ya probado |
| `static` | Tipos, lint, formato, datos, modelos, unitarias y build |
| `browser` | Navegador sobre la escena sintética, repartido en 4 máquinas (`--shard`) |
| `town` | Cada pueblo, en 2 máquinas: valida sus datos y modelos y pasa las de navegador con su escena real |
| `quality` | Reúne los anteriores. Es la única obligatoria |

Tras fusionar no se repiten `browser` ni `town` si el árbol es idéntico. Una prueba unitaria exige que cada carpeta de `municipios/` esté en la matriz `town`. Suele tardar unos 9 o 10 minutos.

## Qué cubre cada una

Las pruebas estáticas y unitarias no consultan servidores cartográficos. Playwright controla un Chromium real y verifica WebGL 2. Con una escena, prueba el resultado compilado. Sin ella (escenario pendiente) comprueba la pantalla vacía de producción y monta una escena cartesiana mínima exclusivamente en una compilación de pruebas, separada en `.playwright-dist/`.

`recorrido-offline.test.mjs` genera una escena sintética con `build.main()` en un directorio temporal, la pasa por `validate_data.py --require-ready` y la lee con las funciones del visor. No usa red ni datos municipales. Sin Pillow sustituye las tres piezas que leen la ortofoto (`Orto`, `color_suelo` y `arboles`). Con Pillow, que la CI instala desde `requirements-gis.txt`, ejecuta además el generador completo.

Playwright arranca con el tutorial ya visto (`storageState`) para que no se cruce en las demás pruebas. Para probar la primera visita, anúlalo con `test.use({ storageState: { cookies: [], origins: [] } })`. Chromium bloquea la resolución del dominio de la API meteorológica en todas las pruebas. Las pruebas de previsión interceptan la consulta y devuelven sus propios datos.

## Paridad entre Python y TypeScript

`tests/fixtures/paridad-gis.json` contiene casos de proyección, cambio de origen y altura del terreno que comprueban `paridad.test.mjs` y `test_paridad.py`. Las posiciones esperadas se calcularon con los radios de curvatura del elipsoide WGS84, sin usar la serie abreviada del código. Las alturas proceden de una rejilla sintética.

En cada altura, `visor` es la cota de la malla que se dibuja y `generador` la que obtiene `build.py`. Difieren por su interpolación. Si cambias una conversión o un muestreo, revisa ambos lenguajes antes de tocar los valores esperados.

## Orientación de los rásteres

`test_raster.py` fija la orientación norte-arriba del MDT (ArcGrid), la ortofoto y el MDSn (GeoTIFF), lo que se rechaza (también los GeoTIFF girados o invertidos) y las entradas que se aceptan con errores (pruebas `limitacion`). No mide el error de la proyección local. La CI solo ejecuta las partes de MDT y ortofoto; las de GeoTIFF se saltan sin las dependencias GIS. Para ejecutarlas:

```sh
python3 -m venv .venv
.venv/bin/pip install -r requirements-lidar.txt
.venv/bin/python -m unittest discover -s tests/unit -p "test_*.py" -v
```

## Regresión visual

`visual.spec.ts` compara seis vistas de una escena sintética, tres de día, una al atardecer y dos de noche, con las referencias de `tests/e2e/visual.spec.ts-snapshots/`. Se ejecuta sin `PUEBLO` y con SwiftShader, sin interfaz para no depender de las fuentes y con el reloj del navegador fijo, porque la luz depende de la fecha y la hora. Con la escena de un municipio y con `PW_GL=hardware` se salta.

Si un cambio visual es intencionado, regenera las referencias con `npx playwright test tests/e2e/visual.spec.ts --update-snapshots`, revisa las imágenes y pide el visto bueno de Rafa en la PR.

## Caracterización de modelos municipales

`tests/caracterizacion/` ejecuta por separado cada pieza de un `ModeloMunicipal` y los `elementos` (cada uno con su nombre, si son un objeto) con el motor real. Anota estado (aceptada, rechaza, vacía, inválida, lanza o ausente), triángulos, caja, huellas, materiales y colisiones; la huella catastral y el origen; las tapias que afecta `sinTapias`; qué se dibuja en los modos original, LiDAR y personalizado, y qué ocurre hoy con la referencia ausente, la huella desplazada 2 m o la escena regenerada con otro origen. Describe el comportamiento, no lo da por bueno. No cubre materiales en pantalla, móvil ni rendimiento. La herramienta se prueba además con un modelo sintético.

Para un municipio, crea `tests/unit/modelo-<id>.test.mjs`:

```js
import test from 'node:test';
import { caracterizarMunicipio } from '../caracterizacion/modelos.mjs';
import { comprobarReferencia } from '../caracterizacion/referencia.mjs';

test('el modelo municipal no cambia', async () => comprobarReferencia(
  new URL('../fixtures/modelo-<id>.json', import.meta.url),
  await caracterizarMunicipio(new URL('../..', import.meta.url), '<id>'),
));
```

`test:unit` la recoge. La primera referencia, y cada cambio intencionado, se escriben a mano y se revisan en el diff; en CI nunca se escriben:

```sh
ACTUALIZAR_REFERENCIAS=1 node --test tests/unit/modelo-<id>.test.mjs
```

Un fallo indica pieza y campo, por ejemplo `edificios.<referencia>.pieza.huellas.colores`. Las coordenadas, colores y aspecto se redondean a 0,0001 antes de calcular la huella. `huellas.sinOrden` se mantiene si solo cambia el orden de los triángulos. `registro` guarda el SHA del que salió la referencia y no se compara. Un cambio del terreno, de las huellas o del motor de fallback también puede alterarla: revisa la causa antes de actualizar.

## Capturas antes y después de un inmueble

`PUEBLO=<id> npm run capturas` compila la escena y deja un PNG por vista en `capturas/actual/`, carpeta que Git ignora. Las condiciones son fijas (día, hora, calidad, modo de edificios, ventana de 960×640 a escala 1, movimiento reducido, sin interfaz) y la imagen se congela cuando la escena está montada. Sin más, saca una vista de cada pieza y elemento del modelo municipal, encuadrada a partir de su caja por el lado más despejado. No entra en la CI.

```sh
PUEBLO=<id> SALIDA=capturas/antes npm run capturas
# …cambia el modelo o los datos…
PUEBLO=<id> CONTRA=capturas/antes SALIDA=capturas/despues npm run capturas
```

Con `CONTRA` se repiten las cámaras y condiciones de `camaras.json`, que cada tanda guarda junto a sus imágenes, y se anota cuántos píxeles cambian; de las vistas distintas queda además un `.diferencia.png` con lo cambiado en magenta. Otras variables: `IDS=id,elemento` para sacar solo algunas, `HORA=21:00`, `MODELO=original|lidar|personalizado` y `VISTAS=vistas.json` para una lista propia:

```json
{
  "condiciones": { "hora": "20:30" },
  "vistas": [
    { "id": "<id de parte o nombre de elemento>" },
    { "id": "<id>", "nombre": "desde-el-sur", "rumbo": 0, "elevacion": 30 },
    { "nombre": "a-mano", "pos": [0, 20, 3], "yaw": 0, "pitch": -10 }
  ]
}
```

`rumbo` es el lado desde el que se mira (0, sur; 90, este) y `pos`, `yaw` y `pitch` son los de la dirección del visor. La elección del lado tiene en cuenta huellas y árboles, pero no tapias ni cubiertas: revisa las imágenes. Con SwiftShader cada vista tarda decenas de segundos; `PW_GL=hardware` usa la GPU, y solo se deben comparar tandas hechas con el mismo equipo y renderizador. Si el puerto 43519 está ocupado, `PUERTO_CAPTURAS` elige otro.

`capturas.spec.ts` comprueba, con una escena inventada, que dos pasadas dan la misma imagen y que se detectan una planta más y otro color de fachada. Tolera un píxel de cada 5000 con diferencias de más de 3 niveles sobre 255; los cambios que prueba alteran más de 1 de cada 100.

## Software y GPU

Por defecto Playwright usa **SwiftShader por software**. `PW_GL=hardware npm run test:e2e` permite comprobar un controlador OpenGL/EGL compatible en Linux y exige un renderizador distinto de SwiftShader y llvmpipe. No uses los FPS de software como referencia de rendimiento en un dispositivo real.

## Medir en un dispositivo real

Abre el visor con `?perf=panel`, entra y pulsa **Medir 20 s**. Al terminar, el panel muestra los FPS, la duración p50 y p95 de los fotogramas, el peor, el porcentaje por debajo de 30 FPS y el coste de la escena. **Copiar resultado** lo deja en el portapapeles. No se envía nada.

Mide por separado un paseo por el centro, el plano abierto, la vista aérea y el dron. Repite cada caso tres veces, sin ahorro de batería y con la pantalla encendida. Descarta las mediciones con `interrumpida: true`. Compara siempre el mismo dispositivo, recorrido, calidad y hora (`?hora=`). Para comparar versiones añade `calidad=normal`, que desactiva los ajustes automáticos. Sin él, `recortes` indica los que había activos al terminar.

Con `?perf`, `__ajustar({ calidad: 'baja' })` cambia los ajustes en marcha desde la consola ([ADR 0002](adr/0002-ajustes-en-marcha.md)). Para saber cuánto cuesta cada efecto, quítalo con `sin=` y repite la medición. Admite varios separados por comas: `sombras`, `hierba`, `oclusion`, `nubes`, `relieve` y `reflejos` (con las ventanas encendidas). Por ejemplo, `?perf=panel&calidad=normal&sin=sombras,hierba`.

## Vista previa del build

`npm run preview` sirve el build estático localmente. Los datos se generan aparte mediante Python y Pillow, como explica la [guía de municipios](municipios.md).
