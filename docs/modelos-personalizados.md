# Modelos personalizados

El visor puede mejorar un inmueble catastral con una malla LiDAR o con un modelo construido a partir de referencias. También puede añadir un elemento singular sin huella catastral, como una fuente. La escena municipal sigue siendo la entrada del visor y los complementos son opcionales. Para cambios de altura o apariencia por atributo en edificios procedurales, usa el [inventario de enriquecimiento](enriquecimiento-edificios.md).

## Arquitectura

| Archivo | Responsabilidad |
| --- | --- |
| `municipios/<id>/config.json` | `modeloLidar` designa un JSON local de `municipios/<id>/public/data/`. `modeloEdificio` designa el módulo municipal. Cada clave puede usarse de manera independiente. |
| `scripts/modelo_lidar.py`, `requirements-lidar.txt` | Herramienta GIS local para producir mallas a partir de Catastro y LiDAR. |
| `src/lidar.ts`, `scripts/validate-models.mjs` | Validación de mallas y vinculación con la escena. El navegador y la comprobación de CI usan el mismo validador. |
| `src/modelos/<municipio>/index.ts` | Módulo de geometría municipal cargado bajo demanda. Sus referencias, medidas y dependencias locales quedan en la carpeta del pueblo. |
| `src/modelos/<municipio>/navidad.ts` | Decoración de Navidad propia del pueblo (`DecorateTown`, en `src/christmas/contract.ts`), opcional y cargada solo con la decoración puesta y el modelo personalizado. |
| `src/modelos/modelo.ts`, `src/modelos/geometria.ts` | Contrato del módulo, carga opcional y montaje aislado de sus mallas. |
| `src/geografia.ts`, `src/mundo/{malla,piezas,aparejo}.ts` | Transformación entre orígenes, acumulación de triángulos, primitivas y materiales compartidos. |
| `docs/municipios/<id>.md` | Registro de fuentes, anclajes, licencias, decisiones y limitaciones de cada escena. |

El visor selecciona geometría por parte catastral. En la vista predeterminada busca primero una sustitución personalizada, después una malla LiDAR válida y finalmente la geometría procedural. Si falla el JSON, la descarga del módulo o la construcción de una pieza, registra el motivo en consola y continúa con la alternativa disponible. La carga de cada recurso opcional dispone de hasta cinco segundos, incluida la lectura del cuerpo LiDAR. Al vencer el plazo, el visor continúa con los recursos disponibles. Si una parte LiDAR es inválida, se conservan las demás si el origen y los metadatos globales son correctos. La validación en CI sigue siendo estricta. Una pieza que falla se descarta antes de incorporar sus triángulos o colisiones. Los datos base `pueblo.json` y `terreno.bin` siguen siendo obligatorios en una escena activa.

| Parámetro | Vista |
| --- | --- |
| Sin parámetro o `?modelo=personalizado` | Modelo personalizado, con LiDAR y geometría original como alternativas por parte |
| `?modelo=lidar` | LiDAR y geometría original en las partes sin LiDAR |
| `?modelo=original` o `?lidar=0` | Escena procedural original |

## Generación LiDAR

1. Identifica la referencia en Catastro INSPIRE BU y las partes que ya aparecen en `pueblo.json`. Descarga el GML de una ventana pequeña, con `BU:BuildingPart` y salida EPSG:4326. Comprueba los IDs y la cobertura real de sus polígonos, incluidos huecos.
2. Cruza la huella y un margen de terreno con el índice de teselas IGN/PNOA. Prioriza la mayor densidad disponible y descarga solo las teselas que intersectan el recorte. Registra nivel de clasificación y referencia vertical. Usa cotas ortométricas en metros compatibles con la escena. Si usas un MDS normalizado, comprueba sus unidades y la resolución efectiva, y documenta que la cota renderizada combina el ráster con el MDT local.
3. Trabaja con un entorno GIS separado de Node y usa Python 3.14, la versión de CI. Conserva los brutos en `municipios/<id>/data/raw/`. Para las nubes que no declaran CRS, usa `--crs` con el código que figura en la ficha. Todos los LAZ de una generación deben compartir una proyección horizontal métrica. El programa comprueba las cabeceras, lee por bloques y selecciona las clases de suelo y edificio (2 y 6). Estima el suelo alrededor de la huella únicamente para medir altura relativa. La malla conserva las cotas LiDAR absolutas llevadas al origen de la escena.
4. Si el salto entre cubiertas es comprobable, usa `--dividir ID_DE_PARTE --corte METROS` y documenta el umbral. Revisa clasificación, densidad, huecos, intersección Catastro–LiDAR y bordes antes de adoptar el modelo.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-lidar.txt
PUEBLO=<id> .venv/bin/python scripts/modelo_lidar.py \
  --catastro municipios/<id>/data/raw/recorte.gml --ref REFERENCIA \
  --laz municipios/<id>/data/raw/tesela.laz \
  --fuente 'https://pnoa.ign.es/pnoa-lidar/productos-a-descarga' \
  --atribucion 'Crédito indicado en la ficha de descarga' \
  --salida municipios/<id>/public/data/edificio-lidar.json
PUEBLO=<id> npm run validate:models
```

Sustituye `--laz` por `--raster RECORTE.tif` para un GeoTIFF WCS de alturas normalizadas de edificación. `--paso-laz` fija el tamaño de celda de la malla, no la resolución medida. Una malla interpolada no garantiza mediciones de fachadas, líneas de quiebre, remates ni elementos ocultos. Cada generación guarda versión, origen, huella de escena, tamaños y SHA-256 de los insumos. El validador comprueba referencias, huellas, coordenadas finitas, extensión, triángulos, atribución y presupuesto de 4 MiB y 120 000 vértices por archivo. Mantén un presupuesto más bajo cuando sea viable, sobre todo en móvil.

Se validó la ruta de nube con una tesela PNOA2 real de Segovia, LAS 1.4 formato 8 en ETRS89 / UTM 30N y con un recorte INSPIRE BU. Este ejercicio verifica lectura, filtrado y generación en datos reales. Cada cubierta que se incorpore al visor requiere su propia revisión. [Teselas PNOA2 de Open Scayle](https://open.scayle.es/dataset/lidar-pnoa)

## Construcción y posicionamiento

Usa `edificios` para sustituir partes identificadas por `Edificio.id` y `elementos` para geometría adicional. El módulo municipal solo necesita exportar un `ModeloMunicipal`. `elementos` admite una función o un objeto de funciones con nombre; usa el objeto para que cada elemento independiente se monte y diagnostique por separado, sin que el fallo de uno descarte a los demás. Invoca `return false` para rechazar una huella que ya no coincide. Usa datos reales del inmueble al sustituir las medidas del ejemplo.

```ts
import type { ModeloMunicipal } from '../contrato';
import { alturaTerreno } from '../../datos';
import { segmentosDePlanta } from '../geometria';
import { transformarEscena } from '../../geografia';
import { prisma } from '../../mundo/piezas';

// Ejemplo didáctico en metros locales. Sustituye origen y anclaje por los verificados.
const ORIGEN = { lat: 39.9, lon: -2.5, alt: 850 };

const fuente: ModeloMunicipal = {
  elementos: {
    fuente(malla, datos) {
      const aEscena = transformarEscena(ORIGEN, datos.origen);
      const [x, , z] = aEscena([12.5, 0, -24]), ancho = 2, fondo = 1.4;
      const base = alturaTerreno(datos, x, z);
      prisma(malla, x, z, 1, 0, ancho, fondo, base - .1, base + .6, '#aca190');
      const planta = [x - 1, z - .7, x + 1, z - .7, x + 1, z + .7, x - 1, z + .7];
      return { plantas: [planta], segmentos: segmentosDePlanta(planta) };
    },
  },
  sinTapias: [
    // Solo se quita la tapia si la fuente llega a dibujarse.
    { poligono: [10, -26, 15, -26, 15, -22, 10, -22], origen: ORIGEN, pieza: 'fuente' },
  ],
};
export default fuente;
```

En una sustitución, usa como referencia el perímetro `edificio.p` y sus huecos. Los ejes de Three.js son X este, Y arriba y Z sur. `origen.alt` es la cota absoluta que corresponde a Y=0. Conserva el origen de referencia de modelos con vértices premedidos y aplica `transformarEscena(origenDeReferencia, datos.origen)` tanto al modelo como a sus colisiones. La proyección reproduce `Proy` de `build.py`. Usa `alturaTerreno` cuando un elemento se apoya en el suelo. Tras regenerar, revisa IDs, huellas y datum. Los JSON LiDAR con otro origen o huellas distintas se omiten hasta su regeneración. Un modelo manual puede trasladarse entre orígenes, pero debe comprobar que sigue ajustando a la planta real.

`Malla.tri` y `Malla.quad` agrupan geometría y color. Usa `prisma` para cuerpos rectos y `bola` para remates simples y `revolucion` para balaustres o perfiles circulares. `marcoPared` aplica aparejo según el tramo de fachada. `marcoCubierta` proyecta la teja sobre el plano usando el gradiente de altura. Restablece `malla.marco = null` al cambiar a caras sin aparejo. Evita un objeto o material nuevo por cada teja, sillar u ornamento.

Si las fotografías muestran que una tapia generada no existe, declara en `sinTapias` las zonas que deben quedar despejadas. El visor recorta esos tramos antes de construir la geometría y las colisiones.

| Forma | Efecto |
| --- | --- |
| `{ poligono, origen }` | Corrección independiente con evidencia propia. `poligono` es `[x, z, …]` en metros respecto a `origen`, y sigue a la escena si se regenera con otro. |
| `{ poligono, origen, pieza }` | Solo se aplica si la pieza se acepta. `pieza` es un ID de `edificios` o un nombre de `elementos` (no vale con `elementos` como función). |
| `[x, z, …]` | Forma antigua, en coordenadas de la escena actual y siempre aplicada. No la uses en código nuevo. |

Una pieza se acepta si dibuja geometría y colisiones válidas. Si la rechaza, falla o no dibuja nada, su parte recupera LiDAR, inventario o geometría procedural, en ese orden; las partes `protegidas` del inventario no cambian. Cada pieza se ejecuta una sola vez por escena preparada, a veces antes de aplicar el inventario y `sinTapias`: no debe depender de `datos.tapias` ni de `Edificio.rasgos`. `scripts/estado-inventario.mjs` sigue dando por reservadas todas las partes declaradas en `edificios`.

## Colisiones y revisión

Una parte sustituida conserva las paredes de colisión del perímetro y los huecos catastrales. Devuelve `segmentos` y, si corresponde, `plantas` adicionales para impedir que el jugador atraviese cuerpos salientes o aparezca dentro de ellos. El motor usa segmentos 2D para el movimiento y plantas para buscar un punto libre. No deduzcas la colisión del conjunto de triángulos decorativos. En el caso de un interior transitable, primero verifica si encaja en el sistema existente de salas y pasos.

Compila y ejecuta la validación de datos. Revisa las vistas original, LiDAR y personalizada, el terreno y los recorridos de aproximación. Comprueba escritorio y móvil. Usa `?perf` para comparar el tiempo de montaje, los triángulos y la tasa de fotogramas bajo el mismo dispositivo, cámara y calidad. Distingue el renderizado por software de GPU real. Facilita una vista previa privada por Tailnet y conserva la referencia validada hasta aprobar la PR.

## Procedencia y referencia municipal

Registra proveedor, edición, recortes y licencia. Usa fotografías propias o autorizadas y deja los originales fuera del repositorio salvo que haya autorización para redistribuirlos. Distingue cantidades medidas, proporciones interpretadas y zonas sin evidencia. Respeta las atribuciones del visor y de los datos derivados.

La implementación de referencia es Nuestra Señora de la Asunción en Palomares. Su malla LiDAR está en `municipios/palomares/public/data/iglesia-lidar.json` y su arquitectura, en `src/modelos/palomares/`. El motor puede adoptarse por separado. Los parches candidatos para upstream son la proyección entre orígenes, el montaje opcional de mallas y colisiones, y los materiales y primitivas reutilizables. La herramienta GIS puede proponerse como una contribución separada de la configuración de ramas y municipios.
