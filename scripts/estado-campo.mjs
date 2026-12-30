/**
 * Crea, actualiza y resume el avance del pueblo.
 *
 *   node scripts/estado-campo.mjs <pueblo.json> <config.json> <estado.json>                  recuento
 *   node scripts/estado-campo.mjs <pueblo.json> <config.json> <estado.json> <estado> REF...  marcar
 *
 * <estado>: terminada, propuesta, con-fotos o quitar (vuelve a «sin datos»).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { avanceVacio, marcar, MAX_BYTES_AVANCE, recuento, referencias, validarAvance } from '../src/campo/estados.ts';

const [rutaEscena, rutaConfig, ruta, orden, ...ids] = process.argv.slice(2);
const ORDENES = { terminada: 'terminada', propuesta: 'propuesta', 'con-fotos': 'conFotos', quitar: 'sinDatos' };
if (!ruta || (orden && (!ORDENES[orden] || !ids.length))) {
  console.error(
    'Uso: estado-campo.mjs <pueblo.json> <config.json> <estado.json> [terminada|propuesta|con-fotos|quitar REF...]',
  );
  process.exit(2);
}
const leer = (r) => JSON.parse(readFileSync(r, 'utf8'));
try {
  const escena = leer(rutaEscena),
    { id } = leer(rutaConfig),
    hoy = new Date().toISOString().slice(0, 10);
  const refs = referencias(escena.edificios);
  let avance = existsSync(ruta) ? validarAvance(leer(ruta), escena, id) : avanceVacio(id, escena.origen, hoy);
  if (orden) {
    const faltan = ids.filter((r) => !refs.has(r));
    if (faltan.length) throw new Error(`Referencias que no están en la escena: ${faltan.join(', ')}`);
    avance = marcar(avance, ORDENES[orden], ids, hoy);
  }
  if (orden || !existsSync(ruta)) {
    const texto = `${JSON.stringify(validarAvance(avance, escena, id), null, 1)}\n`;
    if (Buffer.byteLength(texto) > MAX_BYTES_AVANCE) throw new Error('El archivo pasaría del tamaño máximo');
    writeFileSync(ruta, texto);
  }
  const { casas, otros, restantes } = recuento(avance, refs);
  const linea = (c) =>
    `terminadas ${c.terminada}, propuesta ${c.propuesta}, con fotos ${c.conFotos}, sin datos ${c.sinDatos}`;
  console.log(`Casas: ${casas.total} (${linea(casas)}). Quedan ${restantes}.`);
  console.log(`Otros edificios: ${otros.total} (${linea(otros)}).`);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
