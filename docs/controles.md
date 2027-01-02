# Controles y modos del visor

Lo mismo se ve en la web en el tutorial y en Ajustes. Esta guía lo detalla.

## Controles básicos

| Acción | Teclado y ratón | Táctil |
| --- | --- | --- |
| Andar | WASD o flechas | Arrastrar en la mitad izquierda. El mando sigue al dedo |
| Mirar | Clic y mover el ratón (Esc lo libera) | Arrastrar en la mitad derecha |
| Correr | Mayús | Llevar el mando hasta el borde |
| Vista aérea y volver a la calle | V | Botón en pantalla |
| Ajustes | O | Botón en pantalla |
| Correr siempre, más rápido | R | En Ajustes |
| Plano | M | Tocar el minimapa |
| Modo dron | F | En Ajustes |
| Coche radiocontrol | K | En Ajustes |
| Modo GPS | G | En Ajustes («Mi ubicación») |
| Brújula | — | En Ajustes |
| Nota de corrección (con `?notas`) | N | Botón en pantalla |

Si en el móvil andas un rato sin mirar con el otro dedo, el mando también gira la vista. Esa ayuda desaparece en cuanto arrastras con el segundo dedo. «Atrás» cierra el plano o los ajustes, o vuelve a la portada.

En pantalla quedan «Vista aérea» («Bajar a la calle» en aérea, en dron y en coche), «Ajustes» y, volando o conduciendo, «Reiniciar». El panel de Ajustes reúne el modo de moverse, las opciones del dron y del coche, la hora, el cielo y la imagen (calidad y efectos), y al final tiene el tutorial, la privacidad, las novedades (salen de `CHANGELOG.md`), los créditos y la versión (la de `package.json`). La calidad y los efectos se recuerdan en el navegador; la hora y el cielo recuperan sus valores de partida al recargar.

## Contador de presencia

En Palomares, «Explora con otros vecinos» abre el panel de presencia desde la portada. Al entrar puedes abrirlo con «Vecinos», junto al minimapa y también en el plano grande. En escritorio también se abre con P. El botón muestra el recuento en directo. En el panel, «Soy de Palomares» guarda la elección en el navegador y suma tu sesión mientras el visor esté visible. Pulsa de nuevo para desmarcarte.

Con «Compartir mi posición en la maqueta» aparecen figuras azules cerca de ti en la maqueta y puntos azules en el plano y el minimapa. Cada figura representa a alguien que también está compartiendo. Se ve como persona al andar, pájaro en vista aérea, dron al volar o coche al conducir. Las figuras que vuelan se dibujan a la altura virtual del vecino. Solo se conserva la última posición virtual. Tu navegador recuerda si quieres compartirla al volver. Usar «Mi ubicación» pausa la posición compartida durante esa visita.

«Estadísticas de la maqueta» está en Ajustes y se puede consultar sin participar en el contador ni compartir la posición. «Contribuir a las estadísticas» recuerda tu elección y suma de forma voluntaria una visita por apertura de la maqueta, tiempo con el visor visible, metros recorridos a pie y si usaste el plano, el dron o el coche. La distancia excluye los desplazamientos por vista aérea, dron, coche o GPS. El panel muestra los totales y la actividad de los últimos siete días.

## Modo GPS

Para recorrer el pueblo real con el móvil: la posición en la escena sigue a la del dispositivo y la mirada se sigue manejando arrastrando. La precisión habitual es de varios metros, así que puede situarte en la acera o la calle de al lado. Fuera del escenario, o con un error de más de 50 m, no te mueve.

El navegador pide permiso y solo da la ubicación por HTTPS (o en `localhost`). La posición se usa en el propio dispositivo: el visor no la envía ni la guarda.

## Brújula

En móviles y tabletas, la vista sigue la orientación del dispositivo: gira, sube, baja e inclina el móvil para mirar. Arrastrar en horizontal corrige el rumbo, porque la brújula puede desviarse, sobre todo cerca de metales. Se combina con el modo GPS. iOS pide permiso, y hace falta HTTPS.

## Modo dron

Vuelo en primera persona como con un dron de carreras (FPV), con gravedad, inercia y choques contra edificios y árboles. Las palancas siguen el reparto Mode 2; con el gas centrado el dron se sostiene.

| Acción | Teclado y ratón | Gamepad | Táctil |
| --- | --- | --- | --- |
| Gas | W / S | Stick izquierdo, vertical | Palanca izquierda, vertical |
| Guiñada | A / D | Stick izquierdo, horizontal | Palanca izquierda, horizontal |
| Cabeceo y alabeo | Flechas o ratón | Stick derecho | Palanca derecha |
| A fondo | Mayús | Recorrido completo | Recorrido completo |
| Acro / Nivelado | T | Y | En Ajustes |
| Inclinación de cámara | C | — | En Ajustes |
| Vista: desde el dron o desde fuera | X | — | En Ajustes |
| Reiniciar | R | A | Botón |

En **Acro** (por defecto con teclado) el dron no se endereza solo: mantiene la inclinación que le des, como en las carreras. En **Nivelado** (por defecto en táctil) vuelve a la horizontal al soltar, y el ratón controla la guiñada.

Con **Desde fuera** la cámara sigue al dron por detrás; se acerca o se eleva si un edificio, un árbol o el suelo se interponen. La física y los mandos son los mismos, y la mancha del suelo ayuda a calcular la altura (sobre los tejados no se ve). La vista elegida no se recuerda al recargar.

## Coche radiocontrol

Un coche eléctrico a escala 1/8, de unos 55 cm, con suspensión en las cuatro ruedas, que llega a unos 70 km/h (15 marcha atrás). Sube bordillos y aceras, salta en los desniveles, derrapa al frenar girando y choca con casas, tapias y mobiliario.

| Acción | Teclado | Mando | Táctil |
| --- | --- | --- | --- |
| Dirección | A / D o ← → | Stick izquierdo, horizontal | Volante deslizante, en la mitad izquierda |
| Gas y marcha atrás | W / S o ↑ ↓ | Stick derecho, vertical | Pedal «Acelerador»; marcha atrás con el pedal de freno |
| Freno | Espacio | B o gatillo izquierdo | Pedal «Freno»; mantenido con el coche parado, marcha atrás |
| Volver al centro de la calle más cercana | R | A | Botón «Reiniciar» |
| Vista: desde fuera o desde el coche | X | Y | En Ajustes |

Se empieza viéndolo desde fuera. Si vuelca, a los pocos segundos vuelve solo al último sitio en el que estaba derecho. Al bajar a la calle se sigue a pie donde haya quedado. Mientras se conduce, la hierba se ve más baja para que no tape la vista. No se puede usar a la vez que el dron, la vista aérea, «Mi ubicación», la brújula ni el modo campo.

## Día y noche

El sol sigue la fecha, la hora peninsular y las coordenadas del pueblo, y con él cambian el cielo, la niebla y la luz. De noche queda una claridad suave para poder pasear. Las farolas se encienden tras la puesta de sol: todas muestran su halo y las más cercanas iluminan su alrededor (cuatro en pantallas táctiles, dos en calidad baja y ocho en el resto). Esa luz no proyecta sombras, así que puede atravesar paredes. La luna sale donde le toca, con su fase, y aclara algo la noche. Algunas ventanas de las viviendas se encienden de noche: muchas a la hora de cenar y casi ninguna de madrugada. Cuáles lo hacen es ambientación y no indica qué casas están habitadas. En **Ajustes > Cielo** puedes elegir Despejado, Nublado, Niebla, Lluvia o Nieve. El viento mueve más la vegetación cuando eliges Lluvia o Nieve. «Decorativo» deja las nubes de ambientación, que cambian cada día. «Previsión» es la opción inicial. Usa el pronóstico horario de Open-Meteo para el pueblo, guardado hasta 24 horas en el navegador. La hora del pronóstico sigue el reloj real aunque cambies la hora del sol. Si falta el pronóstico, se ve el cielo decorativo. Si el sistema pide reducir el movimiento, las nubes y la vegetación se quedan quietas y se ocultan las partículas. Añade `?hora=21:30` a la dirección para fijar una hora del día actual.

La decoración de Navidad sale sola del 8 de diciembre al 6 de enero, según el calendario peninsular. En **Ajustes > Navidad** puedes elegir Automática, Siempre o Nunca, y el navegador lo recuerda. Con `?perf`, Automática equivale a apagada para que mediciones y capturas no dependan del día.

Con lluvia, los suelos se oscurecen y aparecen charcos en las zonas pavimentadas más planas. Con nieve, se blanquea el terreno y las caras inclinadas hacia arriba, incluidos los tejados. La cobertura sigue el tiempo seleccionado; el visor no calcula cuánto lleva lloviendo o nevando.

## Calidad

El visor mide los FPS mientras paseas. Si bajan de 40 durante unos ocho segundos, primero puede quitar la precipitación cuando llueve o nieva; después prueba a reducir la resolución o a quitar la hierba, las sombras del sol o la oclusión ambiental, de una en una. Conserva los recortes que mejoran la fluidez hasta que recargues la página y deshace los demás. En **Ajustes > Calidad de imagen > Efectos** puedes desactivar «Precipitación» manualmente. Puedes quitar «Superficies del tiempo» por separado. La calidad Ligera quita ambos efectos.

Las partículas pueden atravesar tejados y aparecer bajo los soportales.

Con `?calidad=normal` no se recorta nada. Añade `?calidad=baja` a la dirección para reducir sombras, suavizado y detalle, y para quitar la oclusión ambiental, que oscurece el pie de los muros y las calles estrechas.

## Modo campo

En el móvil, **Ajustes > Fotografiar casas** permite hacer fotos a las fachadas con la maqueta al lado, señalar muros que no existen o faltan y preparar un envío por correo. Nada se envía solo. Necesita pantalla táctil, cámara y HTTPS. Qué lleva cada envío y cómo se aplica está en la [guía de enriquecimiento](enriquecimiento-edificios.md#fotos-que-llegan-del-modo-campo).

## Parámetros de la dirección

| Parámetro | Efecto |
| --- | --- |
| `?go` | Entra directamente, sin portada |
| `?hora=21:30` | Fija una hora del día actual |
| `?tiempo=decorativo`, `?tiempo=despejado`, `?tiempo=nublado`, `?tiempo=niebla`, `?tiempo=lluvia` o `?tiempo=nieve` | Elige el cielo en lugar de la previsión. |
| `?navidad=siempre`, `?navidad=nunca` o `?navidad=automatica` | Decoración de Navidad. Manda sobre lo elegido en Ajustes. |
| `?sin=precipitacion` | Oculta las gotas y los copos |
| `?sin=superficies` | Quita el suelo mojado, los charcos y la nieve posada |
| `?calidad=normal` o `baja` | No recorta nada, o reduce el detalle desde el principio |
| `?sin=sombras,hierba` | Quita efectos: `sombras`, `oclusion`, `hierba`, `nubes`, `relieve`, `reflejos`, `precipitacion`, `superficies` |
| `?campo` | Modo campo. `?campo=equipo` enseña los cuatro estados de cada casa |
| `?notas` | Notas de corrección |
| `?inspector=1` | Datos y procedencia de cada edificio |
| `?modelo=original` o `lidar` | Otra versión de los [edificios con modelo](modelos-personalizados.md). `?lidar=0` equivale a `original` |
| `?enriquecimiento=0` | Sin las mejoras del inventario |
| `?pos=x,z,altura`, `?yaw=` y `?pitch=` | Punto y dirección de la vista, en metros y grados. La altura es opcional |
| `?perf` | Mediciones de rendimiento; `?perf=panel` las muestra en pantalla |

## Notas de corrección

Con `?notas` puedes apuntar lo que no coincide con la realidad mientras paseas. Cada nota guarda el texto, el lugar, la parte catastral que tienes delante y un enlace que abre la misma vista. Se quedan en ese navegador y no se envían. **Copiar** las exporta en JSON.
