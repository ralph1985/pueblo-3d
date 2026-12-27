# Añadir y mantener municipios

1. Crea la rama desde `common`. En el `config.json` raíz, establece el `id` estable que se usará como nombre de rama, el `nombre`, la `descripcion` y `estado: pendiente`. Conserva la estructura `public/data/` vacía e inicia `docs/municipios/<id>.md` con el estado y las fuentes por verificar.
2. Contrasta el centro con IGN o CartoCiudad y el perímetro real con PNOA, Catastro y OSM. Documenta las fuentes. Cuando la geografía esté verificada, registra `casco` y `entorno` con `sur`, `norte`, `oeste` y `este` en grados WGS84 y marca el estado `listo`. El entorno debe contener el casco. La extensión del horizonte se decide según el relieve.
3. `origen` puede fijar la latitud y longitud del punto de referencia. `inicio` usa latitud, longitud y `rumbo` en grados horarios desde el norte. Comprueba que el jugador aparece fuera de los edificios. `puntosInteres` contiene registros verificados con `nombre`, `tipo`, `lat`, `lon` y, para un vaso de piscina, un `contorno` de cuatro pares `[lat, lon]`. `nombresOsm` permite corregir una grafía por identificador `tipo/id` sin variar la geometría.
4. Genera en el worktree del municipio con un entorno virtual local. Usa Python 3.14, la versión de CI. Pillow requiere Python 3.11 o posterior.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements-gis.txt
python3 scripts/fetch.py --force
python3 scripts/build.py
npm run validate:data -- --require-ready
npm run build
npm run test:e2e
```

`fetch.py` consulta Catastro INSPIRE, IDEE/IGN (MDT05 y MDT25), PNOA y OpenStreetMap mediante Overpass. Registra fuentes efectivas, fechas UTC, zona, tamaño y SHA-256 en `data/raw/descargas.json`. Tras actualizar desde un manifiesto sin huellas, ejecuta `fetch.py` para volver a descargar los archivos sin verificar. Si se interrumpe, ejecuta `python3 scripts/fetch.py` sin `--force` para recuperar las partes pendientes de la misma zona. Fuerza la descarga cada vez que cambies de municipio. `build.py` verifica el manifiesto y crea `public/data/pueblo.json` y `public/data/terreno.bin`. El visor usa metros locales con X al este, Y arriba y Z al sur. El binario almacena las cotas en decímetros relativos al origen, con enteros Int16 little-endian.

No sustituyas a mano `mdt5.asc`, `mdt25.asc` ni `orto.jpg`. `build.py` toma los ASC como grados, con la primera fila al norte y `xllcorner`/`yllcorner`, y no comprueba su cobertura: fuera de ella repite el borde. Rechaza cualquier cabecera `NODATA_value` o `xllcenter`, y da por hecho que la ortofoto cubre exactamente el casco de `config.json`, norte arriba.

El contrato de escena actual es v1. El lector conserva la compatibilidad con escenas anteriores sin campo `version`. Las dos rejillas deben ser contiguas en el binario, seguidas del color opcional del casco. El casco necesita al menos 2×2 muestras y el entorno 3×3 para formar una celda al muestrear cada dos puntos.

Versiona el JSON, el binario y el registro de generación con fechas, tamaños, recuentos, coordenadas, procedencia de ajustes y huellas SHA-256. Los brutos, las fotos opcionales, las dependencias y las cachés quedan fuera de Git. Comprueba la escena, los accesos, los puntos de interés, la navegación táctil, el plano, la aparición y las atribuciones antes de publicar.

Conserva las condiciones de cada fuente y los créditos visibles. El relieve, las fachadas, las cubiertas y el mobiliario pueden ser aproximaciones. Una rama pendiente compila, pero el [flujo de despliegue](deployment.md) la mantiene sin publicar.
