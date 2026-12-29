import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { trocear } from '../../src/mundo/trocear.ts';
import { sombrasDe, vigilarSombras } from '../../src/mundo/sombras.ts';

/** Triángulos repartidos por `n` × `n` cuadros de 90 m, con un color distinto cada uno. */
function malla(n) {
  const pos = [],
    col = [];
  for (let k = 0; k < n * n * 3; k++) {
    const x = (k % n) * 90 - 200,
      z = (Math.floor(k / n) % n) * 90 - 200;
    pos.push(x, k, z, x + 5, k, z, x, k, z + 5);
    for (let v = 0; v < 3; v++) col.push(k, 0, 0, 65535);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Uint16Array(col), 4, true));
  return g;
}

test('trocear conserva cada triángulo con sus atributos, una sola vez', () => {
  const g = malla(3),
    trozos = trocear(g),
    vistos = [];
  assert.equal(trozos.length, 9);
  for (const t of trozos) {
    const { position, color } = t.attributes;
    assert.equal(position, trozos[0].attributes.position, 'comparten búfer');
    assert.equal(color.normalized, true);
    assert.ok(color.array instanceof Uint16Array);
    for (let v = t.drawRange.start; v < t.drawRange.start + t.drawRange.count; v++) {
      // La altura y el color identifican el triángulo de origen.
      assert.equal(color.array[v * 4], position.getY(v));
      if (v % 3 === 0) vistos.push(position.getY(v));
      const p = new Vector3().fromBufferAttribute(position, v);
      assert.ok(p.distanceTo(t.boundingSphere.center) <= t.boundingSphere.radius + 1e-3, 'la esfera lo envuelve');
    }
  }
  assert.deepEqual(
    vistos.sort((a, b) => a - b),
    Array.from({ length: 27 }, (_, k) => k),
  );
});

test('trocear deja igual lo que cabe en un cuadro y rechaza los índices', () => {
  const g = malla(1);
  assert.deepEqual(trocear(g), [g]);
  g.setIndex([0, 1, 2]);
  assert.throws(() => trocear(g), /índices/);
});

test('las sombras se rehacen al cambiar de casilla, con el sol o pasado un rato', () => {
  const toca = vigilarSombras(4),
    sol = new Vector3(0, 1, 0);
  assert.equal(toca(0, 0, 0, sol, 10), true);
  assert.equal(toca(0, 1, 0, sol, 11), false);
  assert.equal(toca(4, 1, 0, sol, 11), true);
  assert.equal(toca(4, 1, 4, sol, 11), true);
  assert.equal(toca(4, 9, 4, sol, 11), true);
  sol.set(0.01, 1, 0).normalize();
  assert.equal(toca(4, 9, 4, sol, 11), true);
  assert.equal(toca(4, 9, 4, sol, 14.9), false);
  assert.equal(toca(4, 9, 4, sol, 15.1), true);
  assert.ok(sombrasDe(true).mapa < sombrasDe(false).mapa);
});
