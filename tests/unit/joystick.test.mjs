import assert from 'node:assert/strict';
import test from 'node:test';
import { ANDAR, R, ayudaPulgar, palanca } from '../../src/ui/joystick.ts';

test('el centro sigue al dedo y al volver responde al momento', () => {
  const lejos = palanca(100, 100, 100, 300, true);
  assert.equal(lejos.y, 300 - R);
  assert.equal(lejos.ejeY, 1);
  // Retroceder un radio y pico ya invierte el sentido.
  assert.ok(palanca(lejos.x, lejos.y, 100, 300 - R - 20, true).ejeY < 0);
});

test('andando hay zona muerta y en el dron el centro queda fijo', () => {
  assert.equal(palanca(100, 100, 104, 100, true).ejeX, 0);
  assert.ok(palanca(100, 100, 104, 100, false).ejeX > 0);
  const dron = palanca(100, 100, 300, 100, false);
  assert.deepEqual([dron.x, dron.y, Math.round(dron.dx), dron.ejeX], [100, 100, R, 1]);
  assert.deepEqual([palanca(5, 5, 5, 5, true).ejeX, palanca(5, 5, 5, 5, false).ejeY], [0, 0]);
  assert.ok(ANDAR < 1);
});

test('la ayuda de un solo pulgar llega tras un rato y se va al mirar con el otro dedo', () => {
  const ayuda = ayudaPulgar(),
    pasar = (s, recorrido, mira) => {
      let f;
      for (let t = 0; t < s; t += 0.05) f = ayuda(0.05, recorrido, mira);
      return f;
    };
  assert.equal(pasar(11, 1, false), 0);
  assert.equal(pasar(60, 0, false), 0, 'parado no cuenta');
  assert.ok(pasar(6, 1, false) > 0.9);
  assert.ok(pasar(6, 1, true) < 0.05);
});
