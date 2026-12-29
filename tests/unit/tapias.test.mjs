import assert from 'node:assert/strict';
import test from 'node:test';
import { despejarTapias } from '../../src/modelos/tapias.ts';

test('despeja el tramo de tapia dentro de una zona y conserva su tipo', () => {
  const datos = { tapias: [[0, 0, 10, 0]], tapiaTipos: [{ tipo: 'muro' }] };
  const salida = despejarTapias(datos, [[3, -1, 7, -1, 7, 1, 3, 1]]);
  assert.deepEqual(
    salida.tapias.map((t) => [t[0], t.at(-2)]),
    [
      [0, 3],
      [7, 10],
    ],
  );
  assert.deepEqual(salida.tapiaTipos, [{ tipo: 'muro' }, { tipo: 'muro' }]);
  assert.equal(despejarTapias(datos, []), datos);
});

test('la tapia que no se recorta queda como estaba', () => {
  const lejos = [0, 20, 10, 20];
  const salida = despejarTapias({ tapias: [[0, 0, 10, 0], lejos] }, [[3, -1, 7, -1, 7, 1, 3, 1]]);
  assert.equal(salida.tapias.at(-1), lejos);
});
