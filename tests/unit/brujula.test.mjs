import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler } from 'three';
import { orientar } from '../../src/brujula/orientacion.ts';

const mirada = (...angulos) => {
  const e = new Euler().setFromQuaternion(orientar(...angulos), 'YXZ');
  return [e.y, e.x, e.z].map((r) => Math.round((r * 180) / Math.PI) + 0);
};

test('vertical y hacia el norte mira al frente', () => assert.deepEqual(mirada(0, 90, 0, 0), [0, 0, 0]));
test('girar a la izquierda mira al oeste', () => assert.deepEqual(mirada(90, 90, 0, 0), [90, 0, 0]));
test('tumbado boca arriba mira al suelo', () => assert.equal(mirada(0, 0, 0, 0)[1], -90));
test('inclinar más allá de la vertical mira al cielo', () => assert.deepEqual(mirada(0, 120, 0, 0), [0, 30, 0]));
test('en apaisado el horizonte sigue nivelado', () => assert.deepEqual(mirada(90, 0, -90, 90), [0, 0, 0]));
