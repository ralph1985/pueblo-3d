import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { carpetaPueblo, comprobarIdentidad } from './pueblo.ts';
import { MAX_BYTES_INVENTARIO, nombreInventario, validarInventario } from '../src/inventario.ts';
import { MAX_BYTES_AVANCE, nombreAvance, validarAvance } from '../src/campo/estados.ts';
import { MAX_BYTES_LIDAR, nombreArchivoLidar, validarModeloLidar } from '../src/lidar.ts';
import { validarTema } from '../src/tema.ts';
import { validarColaboradores } from '../src/colaboradores.ts';

const fallar = (mensaje) => {
  console.error(mensaje);
  process.exit(1);
};
let carpeta = '';
try {
  carpeta = carpetaPueblo(fileURLToPath(new URL('..', import.meta.url)));
} catch (error) {
  fallar(error.message);
}
// Ejecuta una operación sobre un archivo y explica el fallo sin volcar la traza de Node.
const acceder = (clave, archivo, remedio, operacion) => {
  try {
    return operacion(new URL(`../${archivo}`, import.meta.url));
  } catch (error) {
    const causa =
      error instanceof SyntaxError
        ? `no contiene JSON válido (${error.message})`
        : error.code === 'ENOENT' || error.code === 'ENOTDIR'
          ? 'no existe'
          : `no se puede leer (${error.code ?? error.message})`;
    return fallar(`${clave}: ${archivo} ${causa}. ${remedio}`);
  }
};
const leer = (clave, archivo, remedio) =>
  acceder(clave, archivo, remedio, (url) => JSON.parse(readFileSync(url, 'utf8')));
const escena = (clave) =>
  leer(
    `config.json ("${clave}" necesita la escena)`,
    `${carpeta}public/data/pueblo.json`,
    `Genera la escena con "npm run datos" (docs/municipios.md) o retira "${clave}" de config.json.`,
  );

const config = leer('Configuración municipal', `${carpeta}config.json`, 'Corrige el archivo.');
try {
  comprobarIdentidad(config);
} catch (error) {
  fallar(error.message);
}
if (config.tema !== undefined) {
  let tema;
  try {
    tema = validarTema(config.tema, config.nombre);
  } catch (error) {
    fallar(error.message);
  }
  if (tema.escudo) {
    const clave = `config.json "tema.escudo": "${tema.escudo}"`;
    const info = acceder(
      clave,
      `${carpeta}public/${tema.escudo}`,
      'Añade la imagen, corrige el nombre o retira la clave.',
      (url) => statSync(url),
    );
    if (!info.isFile()) fallar(`${clave}: no es un archivo`);
  }
  console.log('Tema válido');
}
if (config.colaboradores !== undefined) {
  let nombres;
  try {
    nombres = validarColaboradores(config.colaboradores);
  } catch (error) {
    fallar(error.message);
  }
  console.log(`Colaboradores válidos: ${nombres.length}`);
}
if (config.modeloEdificio !== undefined) {
  const invalido = 'El módulo municipal configurado no es válido';
  if (typeof config.modeloEdificio !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(config.modeloEdificio)) {
    throw new Error(invalido);
  }
  const archivo = `src/modelos/${config.modeloEdificio}/index.ts`;
  const info = acceder(
    `config.json "modeloEdificio": "${config.modeloEdificio}"`,
    archivo,
    'Crea ese módulo, corrige el nombre o retira la clave.',
    (url) => statSync(url),
  );
  if (!info.isFile()) throw new Error(`${invalido}: ${archivo} no es un archivo`);
}
if (config.modeloLidar !== undefined) {
  if (!nombreArchivoLidar(config.modeloLidar)) throw new Error('Nombre de archivo LiDAR inválido');
  const archivo = `${carpeta}public/data/${config.modeloLidar}`;
  const clave = `config.json "modeloLidar": "${config.modeloLidar}"`;
  const remedio =
    'Genéralo con scripts/modelo_lidar.py (docs/modelos-personalizados.md), corrige el nombre o retira la clave.';
  if (acceder(clave, archivo, remedio, (url) => statSync(url)).size > MAX_BYTES_LIDAR)
    throw new Error('Archivo LiDAR demasiado grande');
  const { partes } = validarModeloLidar(leer(clave, archivo, remedio), escena('modeloLidar'));
  console.log(`Modelo LiDAR válido en ${partes.size} partes`);
}

if (config.inventarioEdificios !== undefined) {
  if (!nombreInventario(config.inventarioEdificios)) throw new Error('Nombre del inventario inválido');
  const archivo = `${carpeta}public/data/${config.inventarioEdificios}`;
  const clave = `config.json "inventarioEdificios": "${config.inventarioEdificios}"`;
  const remedio =
    'Genéralo con scripts/generar_inventario.py (docs/enriquecimiento-edificios.md), corrige el nombre o retira la clave.';
  if (acceder(clave, archivo, remedio, (url) => statSync(url)).size > MAX_BYTES_INVENTARIO)
    throw new Error('Inventario demasiado grande');
  const { fichas } = validarInventario(leer(clave, archivo, remedio), escena('inventarioEdificios'), config.id);
  console.log(`Inventario válido en ${fichas.size} partes vigentes`);
}

if (config.estadoCampo !== undefined) {
  if (!nombreAvance(config.estadoCampo)) throw new Error('Nombre del avance inválido');
  const archivo = `${carpeta}public/data/${config.estadoCampo}`;
  const clave = `config.json "estadoCampo": "${config.estadoCampo}"`;
  const remedio =
    'Genéralo con scripts/estado-campo.mjs (docs/enriquecimiento-edificios.md), corrige el nombre o retira la clave.';
  if (acceder(clave, archivo, remedio, (url) => statSync(url)).size > MAX_BYTES_AVANCE)
    throw new Error('Avance del pueblo demasiado grande');
  const avance = validarAvance(leer(clave, archivo, remedio), escena('estadoCampo'), config.id);
  console.log(`Avance válido: ${avance.terminadas.length} terminadas`);
}
