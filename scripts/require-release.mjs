import { existsSync, readFileSync } from 'node:fs';

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const config = readJson('../config.json');
const { VERCEL, VERCEL_GIT_COMMIT_REF, PUEBLO_DEPLOY_BRANCH } = process.env;

if (config.estado !== 'listo') throw new Error('El escenario municipal aún no está listo para desplegar.');
if (VERCEL === '1' && (PUEBLO_DEPLOY_BRANCH !== config.id || VERCEL_GIT_COMMIT_REF !== config.id)) {
  throw new Error('La rama Git y el proyecto Vercel deben corresponder al municipio configurado.');
}
if (!existsSync(new URL('../public/data/terreno.bin', import.meta.url))) {
  throw new Error('Faltan los datos estáticos del municipio o pertenecen a otro escenario.');
}
let nombreEscena;
try {
  nombreEscena = readJson('../public/data/pueblo.json').origen.nombre;
} catch (error) {
  throw new Error(
    'public/data/pueblo.json falta o no se puede leer. Genera la escena con "npm run datos" y versiónala.',
    { cause: error },
  );
}
if (nombreEscena !== config.nombre) {
  throw new Error('Faltan los datos estáticos del municipio o pertenecen a otro escenario.');
}
