# Palomares del Campo en 3D

Visor experimental no comercial de Palomares del Campo (Cuenca). A partir de Catastro, IGN y OpenStreetMap, genera una representación aproximada de las calles, el relieve y los edificios. Las alturas, cubiertas, fachadas y algunos elementos de la escena se estiman con las reglas de generación originales.

Fork de [Pueblo 3D, por noentiendox](https://github.com/noentiendox/pueblo-3d), basado en `8e2facea26909fb8acbc49977c53224b86b230da`.

## Ejecutar el visor

Estas versiones se usaron para generar y probar el proyecto.

| Herramienta | Versión |
| --- | --- |
| Node.js (NVM) | 22.23.4 |
| npm | 10.9.9 |
| Vite (lockfile) | 8.4.4 |
| Python | 3.14.4 |
| Pillow | 12.1.1 |
| Playwright y Chromium | 1.65.1 y 159.0.8154.6 |

```sh
nvm use 22.23.4
npm ci
npm run dev
```

El visor necesita WebGL 2. Usa WASD o las flechas para andar, el ratón para mirar, Mayús para correr, V para la vista aérea, R para ir rápido y M para el plano. En móvil, arrastra a la izquierda para el joystick y a la derecha para mirar. Para navegar en un equipo lento, abre el visor con `?calidad=baja`. Ese modo reduce la distancia de detalle y desactiva sombras, suavizado de bordes y matorral.

`npm run build` verifica TypeScript y genera `dist/`. `npm run preview` sirve ese resultado localmente. Los datos preparados ya están versionados. El visor y su compilación web solo necesitan Node.js.

## Regenerar los datos

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install Pillow==12.1.1
python3 scripts/fetch.py --force
python3 scripts/build.py
npm run build
```

`fetch.py` consulta Catastro, MDT05, MDT25, PNOA y Overpass. Registra el recuadro, el servidor efectivo, la fecha UTC y el tamaño de cada archivo en `data/raw/descargas.json`. Si se interrumpe una descarga, ejecuta `python3 scripts/fetch.py` sin `--force` para recuperar las partes pendientes de esa misma zona. El generador comprueba que la zona y los tamaños de las entradas coinciden con el manifiesto.

Esta versión se generó sin ejecutar `scripts/fachadas.py`. Vite copia `public/data/pueblo.json` y `public/data/terreno.bin` al resultado. Los archivos de descarga, el entorno Python y las dependencias se quedan fuera de Git.

### Configuración geográfica

`config.json` utiliza latitud y longitud WGS84 en grados decimales. El visor usa metros locales con X al este, Y hacia arriba y Z al sur. El origen coincide con el nodo de población de OpenStreetMap identificado con el Nomenclátor Geográfico del IGN. [Nodo de población](https://www.openstreetmap.org/node/261370113) · [Mapa topográfico del IGN](https://www.ign.es/web/catalogo-cartoteca/resources/html/043699.html)

| Zona | Sur | Norte | Oeste | Este | Superficie aprox. |
| --- | ---: | ---: | ---: | ---: | ---: |
| Casco | 39,9413 | 39,9506 | −2,6062 | −2,5929 | 1,174 km² |
| Entorno | 39,9100 | 39,9817 | −2,6452 | −2,5516 | 63,682 km² |

El casco cubre la zona edificada, la plaza, la iglesia, el Ayuntamiento, la zona deportiva y tramos de los accesos CM-2102, CM-2102a y CU-V-7031. El entorno de unos 8 × 8 km proporciona el relieve del horizonte. El jugador aparece en Plaza del Coso a 39,946304° N, 2,598943° O, mirando a un rumbo de 40°. [Vía de la plaza](https://www.openstreetmap.org/way/805996513) · [Ayuntamiento](https://palomaresdelcampo.dipucuenca.es/index.php) · [Parroquia](https://www.diocesisdecuenca.es/parroquia/parroquia-de-ntra-sra-de-la-asuncion-58/)

El contorno del vaso principal de la piscina se trazó a partir de la ortofoto PNOA y se incorpora en `puntosInteres`. El plano muestra también la plaza, la iglesia y el Ayuntamiento. `nombresOsm` corrige la grafía de la iglesia conservando la geometría del objeto de OpenStreetMap. [PNOA máxima actualidad](https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&REQUEST=GetCapabilities) · [Geocodificador de CartoCiudad](https://www.cartociudad.es/web/portal/directorio-de-servicios/geoprocesamiento) · [Iglesia en OpenStreetMap](https://www.openstreetmap.org/way/804566556)

Consulta las fechas, tamaños y huellas SHA-256 en el [registro de generación](docs/datos-palomares.md).

### Generar otro municipio

En una rama de trabajo, localiza el centro de Belmontejo en el Nomenclátor y comprueba la zona edificada y los accesos en PNOA y OpenStreetMap. Actualiza `nombre`, `casco` y `entorno` en `config.json`; usa el tamaño real del pueblo y unos 8 km de lado como referencia para el horizonte. Ajusta `origen` e `inicio` con coordenadas contrastadas, o elimínalos para que el generador y el visor elijan valores por defecto. Retira o sustituye `puntosInteres` y `nombresOsm`, y cambia el título y la descripción de `index.html`. Ejecuta la descarga forzada, la generación y la compilación, y revisa el nuevo JSON, el binario, el punto de aparición y las atribuciones.

### Actualizaciones de upstream

Consulta primero `git fetch upstream main` y `git log --oneline main..upstream/main`. Si `main` sigue al original, una actualización puede avanzar esa rama con `git switch main` y `git merge --ff-only upstream/main`. Prepara la integración de cambios de Palomares en una rama aparte y revisa especialmente `config.json`, los scripts y `public/data/` antes de generar los datos y abrir la PR correspondiente. Si las ramas divergen, inspecciona el historial antes de integrar.

## Fuentes, licencia y límites

| Fuente | Datos | Atribución |
| --- | --- | --- |
| [Catastro INSPIRE](https://www.catastro.hacienda.gob.es/) | Edificios, plantas y parcelas | © Dirección General del Catastro. Uso con cita de la fuente. |
| [Sistema Cartográfico Nacional](https://www.scne.es/) | Relieve MDT05/MDT25 y ortofoto PNOA | © Instituto Geográfico Nacional, CC BY 4.0. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Calles, topónimos, lugares de interés y usos del suelo | © colaboradores de OpenStreetMap, ODbL 1.0. |

El código de Pueblo 3D es © 2026 noentiendox y se distribuye con [PolyForm Noncommercial 1.0.0](LICENSE.md) y el aviso original [NOTICE](NOTICE). Los datos geográficos conservan las atribuciones y licencias de sus fuentes. El visor muestra los créditos, los enlaces y el aviso de licencia.

El MDT se suaviza y los cerramientos se infieren de la cartografía. La geometría de cubierta, la decoración, los árboles y varias fachadas son aproximaciones; la ortofoto y OpenStreetMap pueden corresponder a fechas distintas. El modelo sirve para explorar el pueblo, con límites de navegación y sin interiores documentados.

Para una futura revisión en Vercel, el preset Vite con Node.js 22.x, instalación `npm ci`, compilación `npm run build` y salida `dist` permite servir los datos versionados como archivos estáticos. La generación GIS se realiza localmente. [Vite en Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Versiones de Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
