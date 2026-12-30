import { readFileSync } from 'node:fs';
import { carpetaPueblo } from '../../scripts/pueblo.ts';

const carpeta = carpetaPueblo(process.cwd());
export const municipio = JSON.parse(readFileSync(`${carpeta}config.json`, 'utf8')) as {
  id: string;
  nombre: string;
  estado: string;
};
/** Escena real del pueblo, si la hay. */
export const escenaReal = `${carpeta}public/data/pueblo.json`;
export const pending = municipio.estado === 'pendiente';
export const preview = 'http://127.0.0.1:43517';
export const scene = pending ? 'http://127.0.0.1:43518' : preview;
export const hardware = process.env.PW_GL === 'hardware';
