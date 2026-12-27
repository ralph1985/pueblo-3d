import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Vector3 } from 'three';
import { createServer } from 'vite';

test('el ensamblaje completo conserva geometrías, colisiones y el índice perezoso', async () => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    logLevel: 'silent',
    appType: 'custom',
  });
  try {
    const { decodificarTerreno } = await server.ssrLoadModule('/src/datos.ts');
    const { montarMundo } = await server.ssrLoadModule('/src/mundo/ensamblar.ts');
    const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));
    const datos = { ...escena, ...decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2)) };
    const mundo = montarMundo(datos);
    const obstaculos = mundo.obstaculos();
    const colision = obstaculos(new Vector3(2, 0, 2), 0.5);

    assert.equal(mundo.casco.attributes.position.count, 30);
    assert.equal(mundo.edificios.attributes.position.count, 156);
    assert.equal(mundo.calles.attributes.position.count, 48);
    assert.deepEqual(mundo.detalles.map(({ x, z, g }) => [x, z, g.attributes.position.count]), [[32, 32, 1380]]);
    assert.deepEqual(Object.keys(mundo.tiempos), ['edificios', 'tapias', 'urbano', 'mobiliario']);
    assert.deepEqual(mundo.libre(2, 2), [4, 2]);
    assert.equal(mundo.obstaculos(), obstaculos);
    assert.ok(colision);
    assert.ok(Math.hypot(colision.x - 2, colision.z - 2) > 0.5);
  } finally {
    await server.close();
  }
});
