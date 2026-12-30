import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Quaternion, Vector3 } from 'three';
import { Obstaculos } from '../../src/dron/choques.ts';
import { createChaseCamera, trackHeading } from '../../src/mundo/chase-camera.ts';

const open = { ground: () => 0, obstruct: () => null };
const options = { distance: 2, height: 1 };
const camera = () => ({ position: new Vector3(), quaternion: new Quaternion() });
const pose = (x = 0, y = 5, z = 0, heading = 0) => ({ position: new Vector3(x, y, z), heading });
const near = (a, b, e = 0.02) => assert(a.distanceTo(b) < e, `${a.toArray()} / ${b.toArray()}`);
/** Pared en el plano z = `z`, de 20 m de alto. */
const wall = (z) => {
  const mesh = new Obstaculos([[-20, 0, z, 20, 0, z, -20, 20, z, 20, 0, z, 20, 20, z, -20, 20, z]]);
  return { ground: () => 0, obstruct: (c, r) => mesh.expulsar(c, r) };
};

test('sin obstáculos queda detrás y arriba, mirando hacia el vehículo', () => {
  const out = camera();
  createChaseCamera(options, open).update(pose(), 1 / 60, out);
  near(out.position, new Vector3(0, 6, 2));
  const view = new Vector3(0, 0, -1).applyQuaternion(out.quaternion);
  near(view, new Vector3(0, -1, -2).normalize());
});

test('el giro se suaviza igual a cualquier número de fotogramas', () => {
  const after = (fps) => {
    const chase = createChaseCamera(options, open),
      out = camera();
    chase.update(pose(), 1 / fps, out);
    for (let i = 0; i < fps / 4; i++) chase.update(pose(0, 5, 0, 2), 1 / fps, out);
    return out.position;
  };
  near(after(32), after(144), 1e-6);
  assert(after(32).x > 0.5 && after(32).x < 2);
});

test('por el lado corto del giro', () => {
  const chase = createChaseCamera(options, open),
    out = camera();
  chase.update(pose(0, 5, 0, 3), 0.1, out);
  chase.update(pose(0, 5, 0, -3), 0.1, out);
  assert(out.position.z < -1.9);
});

test('se traslada con el vehículo sin quedarse atrás', () => {
  const chase = createChaseCamera(options, open),
    out = camera();
  chase.update(pose(), 1 / 60, out);
  chase.update(pose(30, 5, -40), 1 / 60, out);
  near(out.position, new Vector3(30, 6, -38));
});

test('no atraviesa una pared: se acerca de golpe y vuelve poco a poco', () => {
  const world = wall(1);
  let hit = false;
  const chase = createChaseCamera(options, {
      ground: world.ground,
      obstruct: (c, r) => (hit ? world.obstruct(c, r) : null),
    }),
    out = camera();
  chase.update(pose(), 1 / 60, out);
  hit = true;
  chase.update(pose(), 1 / 60, out);
  assert(out.position.z <= 1 - 0.16, `${out.position.z}`);
  for (let i = 0; i < 240; i++) {
    chase.update(pose(), 1 / 60, out);
    assert(out.position.z <= 1 - 0.16);
  }
  hit = false;
  const before = out.position.clone();
  chase.update(pose(), 1 / 60, out);
  assert(before.distanceTo(out.position) < 0.15);
});

test('pegado de espaldas a una pared se eleva para seguir viendo el vehículo', () => {
  const out = camera();
  createChaseCamera(options, wall(0.19)).update(pose(), 1 / 60, out);
  assert(out.position.z < 0.19 && out.position.y > 6.5, `${out.position.toArray()}`);
});

test('no se mete bajo el suelo', () => {
  const out = camera();
  createChaseCamera({ distance: 2, height: 0 }, { ...open, ground: (x, z) => z }).update(pose(0, 0.2, 0), 0.1, out);
  assert(out.position.y >= out.position.z + 0.16);
});

test('tras un salto, reset coloca la cámara de golpe', () => {
  const chase = createChaseCamera(options, open),
    out = camera();
  chase.update(pose(), 1 / 60, out);
  chase.reset();
  chase.update(pose(9, 5, 9, Math.PI / 2), 1 / 60, out);
  near(out.position, new Vector3(11, 6, 9));
});

test('el rumbo no salta en una voltereta ni en un tonel, y sigue los giros', () => {
  for (const axis of ['x', 'z']) {
    let heading = 0.7;
    const q = new Quaternion().setFromEuler(new Euler(0, 0.7, 0));
    const step = new Quaternion().setFromAxisAngle(new Vector3(axis === 'x' ? 1 : 0, 0, axis === 'z' ? 1 : 0), 0.1);
    for (let i = 0; i < 63; i++) {
      heading = trackHeading(q.multiply(step), heading);
      assert(Math.abs(heading - 0.7) < 0.05, `${axis} ${i}: ${heading}`);
    }
  }
  // Tras media voltereta y medio tonel se mira hacia el otro lado.
  const turned = new Quaternion().setFromEuler(new Euler(0, 0.7 + Math.PI, 0));
  assert(Math.abs(Math.abs(trackHeading(turned, 0.7) - 0.7) - Math.PI) < 1e-6);
});
