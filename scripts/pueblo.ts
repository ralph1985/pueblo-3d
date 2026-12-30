/**
 * Qué pueblo se construye o se valida. `PUEBLO=<id>` usa `municipios/<id>/`; sin la variable, la raíz del
 * repositorio. `scripts/pueblo.py` hace lo mismo para los scripts GIS.
 */
import { statSync } from 'node:fs';
import { join } from 'node:path';

/** Carpeta del pueblo respecto a la raíz, terminada en barra, o vacía. Un pueblo desconocido es un error. */
export function carpetaPueblo(raiz: string, id = process.env.PUEBLO): string {
  if (!id) return '';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error(`PUEBLO="${id}" no es un identificador válido.`);
  const carpeta = `municipios/${id}/`;
  if (!statSync(join(raiz, carpeta, 'config.json'), { throwIfNoEntry: false })?.isFile())
    throw new Error(`PUEBLO="${id}": falta ${carpeta}config.json.`);
  return carpeta;
}

/** Evita publicar la configuración de un pueblo dentro de la carpeta de otro. */
export function comprobarIdentidad(config: { id?: unknown }, id = process.env.PUEBLO) {
  if (id && config.id !== id) throw new Error(`municipios/${id}/config.json lleva el id "${String(config.id)}".`);
}
