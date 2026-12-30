import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Quaternion, Vector3 } from 'three';
import { createDroneModel } from '../../src/dron/drone-model.ts';

test('el dron es ligero, cabe en su radio de choque y se retira entero', () => {
  const scene = new Group(),
    model = createDroneModel();
  scene.add(...model.objects);
  let draws = 0,
    triangles = 0,
    disposed = 0;
  const resources = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    const g = o.geometry;
    triangles += ((g.index ?? g.attributes.position).count / 3) * (o.count ?? 1);
    resources.add(g).add(o.material);
    assert.equal(o.castShadow, false);
  });
  for (const r of resources) r.addEventListener('dispose', () => disposed++);
  console.log(`dron: ${draws} llamadas, ${triangles} triángulos`);
  assert.equal(draws, 4);
  assert(triangles <= 3000, `${triangles}`);
  // Nada sobresale del radio de choque, tampoco las hélices en ningún giro.
  const [hull, props, discs] = model.objects[0].children;
  hull.geometry.computeBoundingBox();
  const { min, max } = hull.geometry.boundingBox;
  assert(Math.max(...max.toArray(), ...min.toArray().map(Math.abs)) <= 0.18);
  discs.geometry.computeBoundingBox();
  assert(0.09 + discs.geometry.boundingBox.max.x <= 0.18);
  model.update(new Vector3(), new Quaternion(), 0, 0, 0.016);
  assert.deepEqual([discs.visible, props.material.opacity > 0.8], [false, true]);
  model.update(new Vector3(), new Quaternion(), 0, 40, 0.016);
  assert.deepEqual([discs.visible, props.material.opacity < 0.5], [true, true]);
  model.update(new Vector3(1, 8, 2), new Quaternion(), 3, 30, 0.016);
  assert.deepEqual(model.objects[1].position.toArray(), [1, 3.21, 2]);
  model.dispose();
  assert.equal(scene.children.length, 0);
  assert.equal(disposed, resources.size);
});
