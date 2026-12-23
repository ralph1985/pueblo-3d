import assert from 'node:assert/strict';
import test from 'node:test';
import { Paredes } from '../../src/mundo/colision.ts';

test('un desplazamiento largo no atraviesa la fachada', () => {
  const paredes = new Paredes([[0, -10, 0, 10]]);
  const [x, z] = paredes.mover(-3, 0, 8, 0, 0.35);
  assert(Math.abs(x + 0.35) < 1e-8);
  assert.equal(z, 0);
});

test('la trayectoria paralela sigue libre junto a la fachada', () => {
  const paredes = new Paredes([[0, -10, 0, 10]]);
  const [x, z] = paredes.mover(-0.35, 0, 0, 4, 0.35);
  assert.equal(x, -0.35);
  assert(Math.abs(z - 4) < 1e-8);
});
