# Pueblo 3D

Motor para explorar recreaciones aproximadas de municipios generadas con datos abiertos. Proyecto experimental no comercial, basado en [Pueblo 3D, por noentiendox](https://github.com/noentiendox/pueblo-3d).

El repositorio mantiene un espejo en `main`, el motor compartido en `common` y una rama por municipio. Una rama pendiente muestra el estado del escenario sin cargar mapas. Consulta el [flujo de ramas](docs/branching.md) y cómo [añadir o regenerar un municipio](docs/municipios.md).

**Pruébalo en el navegador:** [Palomares del Campo](https://palomares3d.conquense.dev) · [Belmontejo](https://belmontejo3d.conquense.dev)

[![Vista aérea de Palomares del Campo recreado en 3D](docs/img/palomares-aerea.jpg)](https://palomares3d.conquense.dev)

<sub>Vista aérea de Palomares del Campo. Datos © Catastro · IGN (CC BY 4.0) · OpenStreetMap (ODbL).</sub>

## Arranque

Necesitas [NVM](https://github.com/nvm-sh/nvm) (Node.js según `.nvmrc`), Python 3 para validar y probar, y un navegador con WebGL 2.

```sh
git clone https://github.com/ralph1985/pueblo-3d.git
cd pueblo-3d
git switch palomares   # o belmontejo
nvm install
npm ci
npm run dev
```

La rama por defecto, `common`, contiene el motor sin ningún escenario: al arrancarla solo verás la pantalla de municipio pendiente.

## Controles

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

En pantalla quedan «Vista aérea» («Bajar a la calle» en aérea, en dron y en coche), «Ajustes» y, volando o conduciendo, «Reiniciar». El panel de Ajustes reúne el modo de moverse, las opciones del dron y del coche, la hora y la imagen (calidad y efectos), y al final tiene el tutorial, la privacidad, las novedades (salen de `CHANGELOG.md`), los créditos y la versión (la de `package.json`). La calidad y los efectos se recuerdan en el navegador; la hora no.

### Modo GPS

Para recorrer el pueblo real con el móvil: la posición en la escena sigue a la del dispositivo y la mirada se sigue manejando arrastrando. La precisión habitual es de varios metros, así que puede situarte en la acera o la calle de al lado. Fuera del escenario, o con un error de más de 50 m, no te mueve.

El navegador pide permiso y solo da la ubicación por HTTPS (o en `localhost`). La posición se usa en el propio dispositivo: el visor no la envía ni la guarda.

### Brújula

En móviles y tabletas, la vista sigue la orientación del dispositivo: gira, sube, baja e inclina el móvil para mirar. Arrastrar en horizontal corrige el rumbo, porque la brújula puede desviarse, sobre todo cerca de metales. Se combina con el modo GPS. iOS pide permiso, y hace falta HTTPS.

### Modo dron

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

### Coche radiocontrol

Un coche eléctrico a escala 1/8, de unos 55 cm, con suspensión en las cuatro ruedas, que llega a unos 70 km/h (15 marcha atrás). Sube bordillos y aceras, salta en los desniveles, derrapa al frenar girando y choca con casas, tapias y mobiliario.

| Acción | Teclado | Mando | Táctil |
| --- | --- | --- | --- |
| Dirección | A / D o ← → | Stick izquierdo, horizontal | Volante deslizante, en la mitad izquierda |
| Gas y marcha atrás | W / S o ↑ ↓ | Stick derecho, vertical | Pedal «Acelerador»; marcha atrás con el pedal de freno |
| Freno | Espacio | B o gatillo izquierdo | Pedal «Freno»; mantenido con el coche parado, marcha atrás |
| Volver al centro de la calle más cercana | R | A | Botón «Reiniciar» |
| Vista: desde fuera o desde el coche | X | Y | En Ajustes |

Se empieza viéndolo desde fuera. Si vuelca, a los pocos segundos vuelve solo al último sitio en el que estaba derecho. Al bajar a la calle se sigue a pie donde haya quedado. Mientras se conduce, la hierba se ve más baja para que no tape la vista. No se puede usar a la vez que el dron, la vista aérea, «Mi ubicación», la brújula ni el modo campo.

### Día y noche

El sol sigue la fecha, la hora peninsular y las coordenadas del pueblo, y con él cambian el cielo, la niebla y la luz. De noche queda una claridad suave para poder pasear. Las farolas se encienden tras la puesta de sol: todas muestran su halo y las más cercanas iluminan su alrededor (cuatro en pantallas táctiles, dos en calidad baja y ocho en el resto). Esa luz no proyecta sombras, así que puede atravesar paredes. La luna sale donde le toca, con su fase, y aclara algo la noche. Algunas ventanas de las viviendas se encienden de noche: muchas a la hora de cenar y casi ninguna de madrugada. Cuáles lo hacen es ambientación y no indica qué casas están habitadas. Las nubes son decorativas: cambian cada día, pero no reflejan el tiempo real. Si el sistema pide reducir el movimiento, las nubes y la vegetación se quedan quietas. Añade `?hora=21:30` a la dirección para fijar una hora del día actual.

### Calidad

El visor mide los FPS mientras paseas. Si bajan de 40 durante unos ocho segundos, prueba a reducir la resolución o a quitar la hierba, las sombras del sol o la oclusión ambiental, de una en una. Conserva los recortes que mejoran la fluidez hasta que recargues la página y deshace los demás.

Con `?calidad=normal` no se recorta nada. Añade `?calidad=baja` a la dirección para reducir sombras, suavizado y detalle, y para quitar la oclusión ambiental, que oscurece el pie de los muros y las calles estrechas.

### Notas de corrección

Con `?notas` puedes apuntar lo que no coincide con la realidad mientras paseas. Cada nota guarda el texto, el lugar, la parte catastral que tienes delante y un enlace que abre la misma vista. Se quedan en ese navegador y no se envían. **Copiar** las exporta en JSON.

## Comprobar cambios

```sh
npm run typecheck
npm run lint
npm run format:check
npm run validate:data
npm run validate:models
npm run test:unit
npm run build
npx playwright install chromium
npm run test:e2e
```

Las pruebas de navegador usan por defecto SwiftShader, que renderiza por software: no midas rendimiento con ellas. La [guía de pruebas](docs/pruebas.md) explica cómo usar la GPU.

## Documentación

| Quiero… | Guía |
| --- | --- |
| Entender las ramas y abrir una PR | [Flujo de ramas](docs/branching.md) |
| Añadir o regenerar un municipio | [Municipios](docs/municipios.md) |
| Modelar un edificio singular | [Modelos personalizados](docs/modelos-personalizados.md) |
| Mejorar edificios con fotos | [Enriquecimiento](docs/enriquecimiento-edificios.md) |
| Probar el visor | [Pruebas](docs/pruebas.md) |
| Publicar en Vercel | [Despliegue](docs/deployment.md) |

Si trabajas con Codex o Claude Code, sus instrucciones están en [AGENTS.md](AGENTS.md). La [guía de agentes](docs/agentes.md) explica los modelos y cómo pasar una tarea de uno a otro.

## Fuentes y licencia

Catastro INSPIRE aporta edificios y parcelas, el IGN aporta MDT05, MDT25 y PNOA (CC BY 4.0), y OpenStreetMap aporta vías, usos del suelo y puntos de interés (ODbL 1.0). Cada escenario conserva las atribuciones y los enlaces a las fuentes. Los datos y las aproximaciones de cada municipio se documentan aparte.

El código original es © 2026 noentiendox y conserva la licencia [PolyForm Noncommercial 1.0.0](LICENSE.md) y el aviso [NOTICE](NOTICE). Antes de cualquier reutilización, comprueba los términos aplicables al código y a los datos.
