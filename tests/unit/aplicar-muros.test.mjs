import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { geoDe } from '../../src/campo/respuestas.ts';
import { largoDe } from '../../src/campo/muros.ts';
import { despejarTapias } from '../../src/modelos/tapias.ts';

const origen = { lat: 40, lon: -2, alt: 800 };
// Uno marcado a medias con un cabo corto, otro largo, y un vecino que toca la esquina del primero.
const escena = {
  origen,
  tapias: [
    [0, 0, 10, 0],
    [0, 20, 20, 20],
    [10, 0, 10, 9],
  ],
};
const respuesta = (id, linea, respuesta = 'no-existe') => ({
  id,
  tipo: 'muro',
  respuesta,
  clase: 'tapia',
  punto: { x: linea[0], z: linea[1] },
  linea,
  geo: geoDe(origen, linea),
});

test('un lote pasa a zonas: quita lo marcado y los cabos cortos, respeta el resto y no se repite', () => {
  const dir = mkdtempSync(join(tmpdir(), 'muros-')),
    en = (n) => join(dir, n);
  const poner = (n, d) => writeFileSync(en(n), JSON.stringify(d));
  const lote = {
    version: 1,
    tipo: 'pueblo-3d/lote-campo',
    formatoRespuestas: 1,
    municipio: 'prueba',
    fotos: [],
    respuestas: [respuesta('a', [0, 0, 8, 0]), respuesta('b', [6, 20, 14, 20]), respuesta('c', [10, 0, 10, 9], 'bien')],
  };
  const orden = ['scripts/aplicar-muros.mjs', en('lote.json'), en('pueblo.json'), en('config.json'), en('zonas.json')];
  try {
    poner('lote.json', lote);
    poner('pueblo.json', escena);
    poner('config.json', { id: 'prueba' });
    const dice = execFileSync(process.execPath, orden, { encoding: 'utf8' });
    assert.match(dice, /2 respuestas «No existe», 2 muros/);
    assert.doesNotMatch(dice, /VECINO/);
    const zonas = JSON.parse(readFileSync(en('zonas.json')));
    const quedan = despejarTapias(escena, zonas).tapias;
    assert.deepEqual(
      quedan.map((t) => Math.round(largoDe(t))),
      [6, 6, 9],
    );
    execFileSync(process.execPath, orden);
    assert.deepEqual(JSON.parse(readFileSync(en('zonas.json'))), zonas);
    poner('config.json', { id: 'otro' });
    const falla = spawnSync(process.execPath, orden, { encoding: 'utf8' });
    assert.equal(falla.status, 1);
    assert.match(falla.stderr, /El lote es de prueba, no de otro/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
