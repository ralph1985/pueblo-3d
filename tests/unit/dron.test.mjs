import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { Obstaculos, expulsarCopa } from '../../src/dron/choques.ts';
import { crearDron, inclinar, paso } from '../../src/dron/fisica.ts';

const quieto = { gas: 0, guinada: 0, cabeceo: 0, alabeo: 0 };
const simular = (d, palancas, modo, segundos) => { for (let i = 0; i < segundos * 240; i++) paso(d, palancas, modo, 1 / 240); };

test('con el gas centrado el dron se mantiene en el aire', () => {
  const d = crearDron(0, 10, 0, 0);
  simular(d, quieto, 'acro', 2);
  assert(Math.abs(d.pos.y - 10) < 1e-6);
});

test('en acro la inclinación se conserva y el dron avanza', () => {
  const d = crearDron(0, 100, 0, 0);
  inclinar(d, -0.5, 0);
  const actitud = d.q.clone();
  simular(d, quieto, 'acro', 1);
  assert(d.q.angleTo(actitud) < 1e-6);
  assert(d.pos.z < -1 && d.pos.y < 100);
});

test('en nivelado soltar las palancas endereza el dron', () => {
  const d = crearDron(0, 100, 0, 0);
  inclinar(d, -0.7, 0.4);
  simular(d, quieto, 'nivelado', 2);
  assert(new Vector3(0, 1, 0).applyQuaternion(d.q).y > 0.9999);
});

test('una fachada frena el dron a cualquier altura, pero se puede sobrevolar', () => {
  const muro = new Obstaculos([[0, 0, -5, 0, 8, -5, 0, 0, 5, 0, 8, -5, 0, 8, 5, 0, 0, 5]]);
  const centro = new Vector3(-0.1, 4, 0);
  const normal = muro.expulsar(centro, 0.18);
  assert(Math.abs(centro.x + 0.18) < 1e-6 && normal.x < -0.999);
  assert.equal(muro.expulsar(new Vector3(-0.1, 9, 0), 0.18), null);
});

test('la copa de un árbol expulsa al dron', () => {
  const centro = new Vector3(0.5, 3, 0);
  assert(expulsarCopa(centro, 0.18, { x: 0, y: 3, z: 0, rh: 1, rv: 2 }));
  assert(Math.abs(centro.x - 1.18) < 1e-6);
});
