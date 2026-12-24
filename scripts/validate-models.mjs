import { readFileSync, statSync } from 'node:fs';
import { MAX_BYTES_INVENTARIO, nombreInventario, validarInventario } from '../src/inventario.ts';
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

if (config.inventarioEdificios !== undefined) {
  if (!nombreInventario(config.inventarioEdificios)) throw new Error('Nombre del inventario inválido');
  const ruta = `../public/data/${config.inventarioEdificios}`;
  if (statSync(new URL(ruta, import.meta.url)).size > MAX_BYTES_INVENTARIO) throw new Error('Inventario demasiado grande');
  const { fichas } = validarInventario(leer(ruta), leer('../public/data/pueblo.json'), config.id);
  console.log(`Inventario válido en ${fichas.size} partes vigentes`);
}
