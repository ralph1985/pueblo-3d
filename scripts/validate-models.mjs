import { readFileSync, statSync } from 'node:fs';
import { MAX_BYTES_LIDAR, nombreArchivoLidar, validarModeloLidar } from '../src/lidar.ts';

const leer = ruta => JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));
const config = leer('../config.json');
if (config.modeloEdificio !== undefined) {
  if (typeof config.modeloEdificio !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(config.modeloEdificio)
      || !statSync(new URL(`../src/modelos/${config.modeloEdificio}/index.ts`, import.meta.url)).isFile()) {
    throw new Error('El módulo municipal configurado no es válido');
  }
}
if (config.modeloLidar !== undefined) {
  if (!nombreArchivoLidar(config.modeloLidar)) throw new Error('Nombre de archivo LiDAR inválido');
  const ruta = `../public/data/${config.modeloLidar}`;
  if (statSync(new URL(ruta, import.meta.url)).size > MAX_BYTES_LIDAR) throw new Error('Archivo LiDAR demasiado grande');
  const { partes } = validarModeloLidar(leer(ruta), leer('../public/data/pueblo.json'));
  console.log(`Modelo LiDAR válido en ${partes.size} partes`);
}
