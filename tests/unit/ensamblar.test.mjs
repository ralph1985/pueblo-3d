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

    // Cada bombilla queda en su lámpara: hay cristal a ambos lados en planta y a menos de 20 cm en altura.
    const casa = { ...datos.edificios[0], id: 'larga', p: [0, 4, 0, 10, 60, 10, 60, 4], huecos: [] };
    const calle = { id: 1, tipo: 'residential', ancho: 4, p: [0, 0, 0, 60, 0, 0] };
    const conFarolas = { ...datos, edificios: [casa], calles: [calle] };
    const comprobar = (faroles, malla, total) => {
      assert.equal(faroles.length, total);
      const p = malla.attributes.position;
      for (const [x, y, z] of faroles) {
        const lados = new Set();
        for (let i = 0; i < p.count; i++) {
          const dx = p.getX(i) - x, dz = p.getZ(i) - z;
          if (Math.abs(p.getY(i) - y) < 0.2 && Math.hypot(dx, dz) < 0.35) lados.add(`x${Math.sign(dx)}`).add(`z${Math.sign(dz)}`);
        }
        for (const lado of ['x-1', 'x1', 'z-1', 'z1']) assert.ok(lados.has(lado), `farola ${[x, y, z]} sin cristal en ${lado}`);
      }
    };
    const automaticas = montarMundo(conFarolas);
    comprobar(automaticas.faroles, automaticas.urbano, 2);
    const mobiliario = ['farola_pared', 'farola_pie', 'farola_pie_muro'].map((t, i) => ({ t, x: 5 + 25 * i, z: 3.9, r: 0 }));
    const inventario = montarMundo({ ...conFarolas, calles: [], mobiliario });
    comprobar(inventario.faroles, inventario.mobiliario, 3);
  } finally {
    await server.close();
  }
});
