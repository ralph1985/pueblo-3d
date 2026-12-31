# Añadir y mantener municipios

## Lista de alta

Sigue los pasos en orden. `<id>` es el identificador del municipio y el nombre de su carpeta. Las órdenes llevan `PUEBLO=<id>` delante.

1. [ ] Crea una rama `data/<id>` desde `main` y la carpeta `municipios/<id>/` con `config.json` y `public/`. Copia en `public/` los tres iconos genéricos de la raíz: `favicon.ico`, `favicon.png` y `apple-touch-icon.png`.
2. [ ] Deja la configuración pendiente: `id`, `nombre`, `descripcion` y `"estado": "pendiente"`, sin `casco`, `entorno`, `origen`, `inicio`, `puntosInteres` ni `nombresOsm`, y sin datos de escena. Inicia `docs/municipios/<id>.md`.
3. [ ] Verifica los límites y puntos de interés con sus fuentes. Solo entonces registra `casco`, `entorno` y los campos opcionales y cambia a `"estado": "listo"` (pasos 2 y 3 del detalle).
4. [ ] Descarga y genera con `PUEBLO=<id> python3 scripts/fetch.py --force` y `PUEBLO=<id> python3 scripts/build.py`, en el entorno virtual del paso 4 del detalle.
5. [ ] Añade `<id>` a la matriz `town` de `.github/workflows/ci.yml` (una prueba unitaria lo exige) y valida, con `PUEBLO=<id>`: `npm run validate:data -- --require-ready`, `npm run validate:models`, `npm run typecheck`, `npm run test:unit`, `npm run build` y `npm run test:e2e` ([pruebas](pruebas.md)).
6. [ ] Si los necesitas, añade los opcionales y repite la validación. Cada clave de `config.json` es independiente y requiere su archivo:
   - `modeloEdificio`: `src/modelos/<nombre>/index.ts` ([modelos personalizados](modelos-personalizados.md)), con su [prueba de caracterización](pruebas.md#caracterización-de-modelos-municipales).
   - `modeloLidar`: un JSON en `municipios/<id>/public/data/` (guía de modelos).
   - `inventarioEdificios`: un JSON en `municipios/<id>/public/data/` ([enriquecimiento](enriquecimiento-edificios.md)).
7. [ ] Versiona los resultados públicos y su procedencia, y facilita a Rafa una vista previa privada por Tailnet para que valide la escena en escritorio y móvil.
8. [ ] Declara `dominio`, anota la novedad en `CHANGELOG.md` y abre la PR a `main`. Solo pasa la CI con el pueblo en `listo`; uno pendiente se queda en su rama.
9. [ ] Con la autorización de Rafa, [publica](deployment.md#publicar) primero para que `live` contenga el pueblo. Después [crea su proyecto de Vercel](deployment.md#añadir-o-cambiar-un-proyecto), con su dominio, y ensáyalo.

## Carpeta de cada pueblo

Con `PUEBLO=<id>`, el desarrollo, el build, los validadores, las pruebas de navegador, las capturas y los scripts GIS usan `municipios/<id>/`: `config.json`, `public/` (iconos y `data/`) y `data/raw/`, que Git ignora. Por ejemplo, `PUEBLO=<id> npm run dev`. Las licencias de `public/licencias/` son comunes y se añaden solas. Un identificador desconocido, o que no coincida con el `id` de su configuración, detiene el comando. `dominio`, en `config.json`, es el de la web publicada, sin `https://`; Vercel no publica si no coincide con el del proyecto. Las fichas y retoques opcionales de `build.py` (`fachadas.json`, `calle.json`, `cerramientos.json` y `mobiliario.json`) se leen también de la carpeta del pueblo.

Sin la variable se usa el `config.json` de la raíz: la configuración de prueba del motor, pendiente y sin escena. No es un pueblo ni se publica.

## Detalle de la configuración y la generación

1. En `municipios/<id>/config.json`, establece el `id` estable, igual al nombre de la carpeta, el `nombre`, la `descripcion` y `estado: pendiente`. Inicia `docs/municipios/<id>.md` con el estado y las fuentes por verificar.
2. Contrasta el centro con IGN o CartoCiudad y el perímetro real con PNOA, Catastro y OSM. Documenta las fuentes. Cuando la geografía esté verificada, registra `casco` y `entorno` con `sur`, `norte`, `oeste` y `este` en grados WGS84 y marca el estado `listo`. El entorno debe contener el casco. La extensión del horizonte se decide según el relieve.
3. `origen` puede fijar la latitud y longitud del punto de referencia. `inicio` usa latitud, longitud y `rumbo` en grados horarios desde el norte. Comprueba que el jugador aparece fuera de los edificios. `puntosInteres` contiene registros verificados con `nombre`, `tipo`, `lat`, `lon` y, para un vaso de piscina, un `contorno` de cuatro pares `[lat, lon]`. `nombresOsm` permite corregir una grafía por identificador `tipo/id` sin variar la geometría. `creditos` añade a los créditos del visor fuentes propias del municipio con `nombre`, `licencia` y `url`.
   El icono de la web es genérico. Para usar el escudo del municipio, sustituye `favicon.ico` (16, 32 y 48 px), `favicon.png` (192 px) y `apple-touch-icon.png` (180 px, sin transparencia) en `municipios/<id>/public/`. Comprueba la licencia de la imagen y cita su autoría en `creditos` y en `docs/municipios/<id>.md`.
   `tema` adapta el aspecto del visor a la web del pueblo (ver [Aspecto del municipio](#aspecto-del-municipio)).
4. Genera en el worktree de la tarea con un entorno virtual local. Usa Python 3.14, la versión de CI. Pillow requiere Python 3.11 o posterior y, al instalarse desde el commit corregido, un compilador C y bibliotecas de desarrollo de JPEG, zlib y TIFF para compilar los formatos de imagen usados por el flujo.

```sh
export PUEBLO=<id>
python3 -m venv .venv
source .venv/bin/activate
# En Debian/Ubuntu, instala antes: libjpeg-dev zlib1g-dev libtiff-dev
python3 -m pip install -r requirements-gis.txt
python3 scripts/fetch.py --force
python3 scripts/build.py
npm run validate:data -- --require-ready
npm run build
npm run test:e2e
```

`fetch.py` consulta Catastro INSPIRE, IDEE/IGN (MDT05 y MDT25), PNOA y OpenStreetMap mediante Overpass. Registra fuentes efectivas, fechas UTC, zona, tamaño y SHA-256 en `municipios/<id>/data/raw/descargas.json`. Tras actualizar desde un manifiesto sin huellas, ejecuta `fetch.py` para volver a descargar los archivos sin verificar. Si se interrumpe, ejecuta `python3 scripts/fetch.py` sin `--force` para recuperar las partes pendientes de la misma zona. Fuerza la descarga cada vez que cambies de municipio. `build.py` verifica el manifiesto y crea `pueblo.json` y `terreno.bin` en `municipios/<id>/public/data/`. El visor usa metros locales con X al este, Y arriba y Z al sur. El binario almacena las cotas en decímetros relativos al origen, con enteros Int16 little-endian.

No sustituyas a mano `mdt5.asc`, `mdt25.asc` ni `orto.jpg`. `build.py` toma los ASC como grados, con la primera fila al norte y `xllcorner`/`yllcorner`, y no comprueba su cobertura: fuera de ella repite el borde. Rechaza cualquier cabecera `NODATA_value` o `xllcenter`, y da por hecho que la ortofoto cubre exactamente el casco de `config.json`, norte arriba.

El contrato de escena actual es v1. El lector conserva la compatibilidad con escenas anteriores sin campo `version`. Las dos rejillas deben ser contiguas en el binario, seguidas del color opcional del casco. El casco necesita al menos 2×2 muestras y el entorno 3×3 para formar una celda al muestrear cada dos puntos.

Versiona el JSON, el binario y el registro de generación con fechas, tamaños, recuentos, coordenadas, procedencia de ajustes y huellas SHA-256. Los brutos, las fotos opcionales, las dependencias y las cachés quedan fuera de Git. Comprueba la escena, los accesos, los puntos de interés, la navegación táctil, el plano, la aparición y las atribuciones antes de publicar.

Conserva las condiciones de cada fuente y los créditos visibles. El relieve, las fachadas, las cubiertas y el mobiliario pueden ser aproximaciones. Un escenario pendiente compila, pero el [flujo de despliegue](deployment.md) la mantiene sin publicar.

## Aspecto del municipio

`tema` en `config.json` es opcional: sin él, la web usa el aspecto de serie (cal y añil). Cada municipio declara en su configuración solo lo que cambia; todas las claves son opcionales y una clave desconocida detiene el build y `npm run validate:models`.

```json
"tema": {
  "colores": { "principal": "#2f5d50", "sobrePrincipal": "#ffffff", "portada": "#16302a", "portadaAcento": "#e0b070" },
  "titulo": { "letra": "georgia", "peso": 400, "partir": "de Arriba" },
  "esquinas": "pastilla",
  "portada": "titular",
  "escudo": "favicon.png",
  "bienvenida": "Pasea por el pueblo desde el móvil.",
  "web": { "nombre": "Web del ayuntamiento", "url": "https://example.org/" }
}
```

| Clave | Valores |
| --- | --- |
| `colores` | Solo `#rrggbb`. `principal` (enlaces, iconos y botones) y `sobrePrincipal`; `fondo` (paneles, siempre claro), `texto`, `textoSuave` y `control`; `portada`, `portadaTexto`, `portadaTextoSuave` y `portadaAcento`; `accion` y `accionTexto` (botón «Bajar a la calle») |
| `titulo.letra` | `alegreya-sc` (de serie, peso 800), `georgia` (la del sistema; en Android, Noto Serif) o `source-serif` (Source Serif 4, con un único peso, 700) |
| `titulo.peso` | Entero de 400 a 900 |
| `titulo.partir` | Final de `nombre`, desde el principio de una palabra: va en su propia línea y, en la portada `titular`, en `portadaAcento` |
| `esquinas` | `rectas` (4 px, de serie), `suaves` (6 px) o `pastilla` (botones de texto redondos y paneles de 12 px) |
| `portada` | `placa` (de serie) o `titular` (escudo y nombre sobre el bloque oscuro, sin azulejo) |
| `escudo` | Imagen de `public/` (png, svg, webp o jpg) para la portada `titular`. Cita su autoría como la del icono |
| `bienvenida` | Hasta 140 caracteres |
| `web` | `nombre` (hasta 60 caracteres) y `url` https. Sale en la portada y en Ajustes |

El contraste se comprueba con WCAG AA sobre el resultado de mezclar tu tema con el de serie: 4,5:1 en los textos (`texto` y `principal` sobre `fondo`, `textoSuave` sobre `fondo`, `texto` sobre `control`, `sobrePrincipal` sobre `principal`, `portadaTexto` y `portadaTextoSuave` sobre `portada`, `accionTexto` sobre `accion`) y 3:1 en `portadaAcento` sobre `portada` y en los iconos (`principal` sobre `control`). Por eso, al cambiar `portada` o `principal` hay que revisar también los colores que van encima.

Los colores que significan algo (estados del avance, avisos, eje del dron, vegetación y agua del plano) y los de la escena 3D no cambian.

## Colaboradores

`colaboradores` en `config.json` es opcional: la lista de nombres o apodos de quienes han pedido salir en los créditos y Rafa ha aprobado ([cómo se aprueba](enriquecimiento-edificios.md#nombre-para-los-créditos)).

```json
"colaboradores": ["Nombre Inventado", "El de la plaza"]
```

Cada nombre va en una línea, sin `<` ni `>`, sin espacios de más y con 40 caracteres como mucho; no puede haber repetidos ni más de 300. Un error detiene el build y `npm run validate:models`. Los créditos los ordenan alfabéticamente; sin lista o vacía, el apartado no sale.

