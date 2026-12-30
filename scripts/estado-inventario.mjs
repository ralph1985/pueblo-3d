import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seleccionarAplicaciones, validarInventario } from '../src/inventario.ts';
import { validarModeloLidar } from '../src/lidar.ts';

const leer = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'));
const [rutaEscena, rutaInventario, rutaConfig] = process.argv.slice(2);
const escena = leer(rutaEscena);
const config = leer(rutaConfig);
const { inventario, fichas } = validarInventario(leer(rutaInventario), escena, config.id, () => {});
const reservadas = new Set();

if (config.modeloLidar) {
  const ruta = resolve(dirname(rutaEscena), config.modeloLidar);
  const { partes } = validarModeloLidar(leer(ruta), escena, () => {});
  for (const id of partes.keys()) reservadas.add(id);
}
if (config.modeloEdificio) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(config.modeloEdificio)) {
    throw new Error('El módulo municipal configurado no es válido');
  }
  // Carga el mismo módulo municipal del visor para conocer qué partes reserva.
  const { createServer } = await import('vite');
  const servidor = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: false,
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    const { default: modelo } = await servidor.ssrLoadModule(`/src/modelos/${config.modeloEdificio}/index.ts`);
    for (const id of Object.keys(modelo.edificios ?? {})) reservadas.add(id);
  } finally {
    await servidor.close();
  }
}

const aplicaciones = seleccionarAplicaciones(escena, inventario, fichas, reservadas);
console.log(
  JSON.stringify({
    vigentes: [...fichas.keys()],
    aplicados: Object.fromEntries([...aplicaciones].map(([id, a]) => [id, a.atributos])),
  }),
);
