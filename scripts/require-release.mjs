import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { carpetaPueblo, comprobarIdentidad } from './pueblo.ts';

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const carpeta = `../${carpetaPueblo(fileURLToPath(new URL('..', import.meta.url)))}`;
const config = readJson(`${carpeta}config.json`);
comprobarIdentidad(config);
const { PUEBLO, VERCEL, VERCEL_GIT_COMMIT_REF, VERCEL_PROJECT_PRODUCTION_URL, PUEBLO_DEPLOY_BRANCH } = process.env;
// Con carpetas, todos los pueblos se publican desde `live`; sin ellas, cada uno desde su rama.
const rama = PUEBLO ? 'live' : config.id;

if (config.estado !== 'listo') throw new Error('El escenario municipal aún no está listo para desplegar.');
if (VERCEL === '1' && (PUEBLO_DEPLOY_BRANCH !== rama || VERCEL_GIT_COMMIT_REF !== rama)) {
  throw new Error('La rama Git y el proyecto Vercel deben corresponder al municipio configurado.');
}
// Desde `live` la rama ya no distingue a los pueblos: se exige el dominio, que lo pone Vercel y no una persona.
if (PUEBLO && VERCEL === '1' && (!config.dominio || VERCEL_PROJECT_PRODUCTION_URL !== config.dominio)) {
  throw new Error(
    `El proyecto Vercel publica en "${VERCEL_PROJECT_PRODUCTION_URL}" y ${PUEBLO} declara "${config.dominio}".`,
  );
}
if (!existsSync(new URL(`${carpeta}public/data/terreno.bin`, import.meta.url))) {
  throw new Error('Faltan los datos estáticos del municipio o pertenecen a otro escenario.');
}
let nombreEscena;
try {
  nombreEscena = readJson(`${carpeta}public/data/pueblo.json`).origen.nombre;
} catch (error) {
  throw new Error(
    'public/data/pueblo.json falta o no se puede leer. Genera la escena con "npm run datos" y versiónala.',
    { cause: error },
  );
}
if (nombreEscena !== config.nombre) {
  throw new Error('Faltan los datos estáticos del municipio o pertenecen a otro escenario.');
}
