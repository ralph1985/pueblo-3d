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
    const { montarMundo, montarPorPartes } = await server.ssrLoadModule('/src/mundo/ensamblar.ts');
    const { escena, terrenoHex } = JSON.parse(
      readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'),
    );
    const datos = { ...escena, ...decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2)) };
    const mundo = montarMundo(datos);
    // Por partes sale lo mismo, con el avance siempre hacia delante hasta el final.
    const avances = [],
      porPartes = await montarPorPartes((f) => avances.push(f), datos);
    assert.deepEqual(
      avances,
      Array.from({ length: 7 }, (_, k) => (k + 1) / 7),
    );
    assert.deepEqual(porPartes.edificios[0].attributes.position.array, mundo.edificios[0].attributes.position.array);
    const obstaculos = mundo.obstaculos();
    const colision = obstaculos(new Vector3(2, 0, 2), 0.5);

    assert.equal(mundo.casco[0].attributes.position.count, 30);
    assert.equal(mundo.edificios[0].attributes.position.count, 156);
    assert.equal(mundo.calles[0].attributes.position.count, 48);
    assert.deepEqual(
      mundo.detalles.map(({ x, z, g }) => [x, z, g.attributes.position.count]),
      [[32, 32, 1380]],
    );
    assert.deepEqual(Object.keys(mundo.tiempos), [
      'edificios',
      'tapias',
      'urbano',
      'mobiliario',
      'oclusion',
      'suelo',
      'mallas',
    ]);
    assert.deepEqual(mundo.libre(2, 2), [4, 2]);
    assert.equal(mundo.obstaculos(), obstaculos);
    assert.ok(colision);
    assert.ok(Math.hypot(colision.x - 2, colision.z - 2) > 0.5);

    // El plano de oclusión respeta patios, salas abiertas y cierres calados. En un casco mayor caben todos.
    const casco = { ...datos.casco, x0: -50, z0: -50, nx: 21, nz: 21, v: new Int16Array(441) };
    const cuadro = (x, z, l) => [x, z, x, z + l, x + l, z + l, x + l, z];
    const base = { ...datos.edificios[0], h0: 0, h1: 3, huecos: [], fachada: undefined };
    const contacto = (mas, x, z) => {
      const { image } = montarMundo({
        ...datos,
        casco,
        zonas: [],
        arboles: [],
        calles: [],
        edificios: [],
        tapias: [],
        ...mas,
      }).oclusion().plano;
      return (
        image.data[
          2 * (Math.floor(((z + 50) / 100) * image.height) * image.width + Math.floor(((x + 50) / 100) * image.width))
        ] / 255
      );
    };
    const macizo = { ...base, p: cuadro(0, 0, 20) };
    assert.equal(contacto({ edificios: [macizo] }, 10, 10), 1);
    assert.equal(contacto({ edificios: [{ ...macizo, huecos: [cuadro(4, 4, 12)] }] }, 10, 10), 0);
    const abierta = {
      ...base,
      p: cuadro(0, 0, 12),
      fachada: { m: 'r', c: '#eeeeee', k: '#222222', frente: [0, 0, 12, 0], h: 'O' },
    };
    assert.ok(Math.abs(contacto({ edificios: [abierta] }, 6, 6) - 0.4) < 0.01);
    const cierre = (tipo) => contacto({ tapias: [[-20, 0.5, 20, 0.5]], tapiaTipos: [{ tipo }] }, 0.5, 0.5);
    assert.ok(cierre('piedra') > 0.1);
    assert.equal(cierre('malla'), 0);
    const sinCalcular = montarMundo(datos, undefined, false).oclusion;
    assert.equal(sinCalcular(), sinCalcular(), 'al activarla se calcula una sola vez');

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
          const dx = p.getX(i) - x,
            dz = p.getZ(i) - z;
          if (Math.abs(p.getY(i) - y) < 0.2 && Math.hypot(dx, dz) < 0.35)
            lados.add(`x${Math.sign(dx)}`).add(`z${Math.sign(dz)}`);
        }
        for (const lado of ['x-1', 'x1', 'z-1', 'z1'])
          assert.ok(lados.has(lado), `farola ${[x, y, z]} sin cristal en ${lado}`);
      }
    };
    const automaticas = montarMundo(conFarolas);
    comprobar(automaticas.faroles, automaticas.urbano[0], 2);
    const mobiliario = ['farola_pared', 'farola_pie', 'farola_pie_muro'].map((t, i) => ({
      t,
      x: 5 + 25 * i,
      z: 3.9,
      r: 0,
    }));
    const inventario = montarMundo({ ...conFarolas, calles: [], mobiliario });
    comprobar(inventario.faroles, inventario.mobiliario[0], 3);
  } finally {
    await server.close();
  }
});
