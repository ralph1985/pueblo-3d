import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { camaraPortada } from '../../src/mundo/portada.ts';

const calle = new Vector3(10, 1.7, -4);
const poner = (c) => {
  c.position.copy(calle);
  c.rotation.set(0, 0.3, 0);
};

test('la portada mira desde el aire y al entrar acaba exactamente en la calle', () => {
  const camara = new PerspectiveCamera(),
    mover = camaraPortada(calle, false);
  poner(camara);
  assert.equal(mover(camara, 1, false), true);
  assert.ok(camara.position.y > 50 && camara.position.distanceTo(calle) > 100);
  let antes = camara.position.y,
    pasos = 0;
  for (; pasos < 200; pasos++) {
    poner(camara);
    if (!mover(camara, 1 / 30, true)) break;
    assert.ok(camara.position.y <= antes + 1e-9, 'baja sin rebotar');
    antes = camara.position.y;
  }
  assert.ok(pasos > 30 && pasos < 100);
  assert.ok(antes - calle.y < 1, 'el último tramo ya está a ras de calle');
  assert.deepEqual(camara.position.toArray(), calle.toArray());
});

test('sin movimiento no gira y entra de un corte', () => {
  const camara = new PerspectiveCamera(),
    mover = camaraPortada(calle, true);
  poner(camara);
  mover(camara, 1, false);
  const quieta = camara.position.clone();
  poner(camara);
  mover(camara, 5, false);
  assert.deepEqual(camara.position.toArray(), quieta.toArray());
  poner(camara);
  assert.equal(mover(camara, 0.01, true), false);
  assert.deepEqual(camara.position.toArray(), calle.toArray());
});
