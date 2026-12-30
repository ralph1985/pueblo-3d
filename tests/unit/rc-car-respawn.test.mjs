import assert from 'node:assert/strict';
import test from 'node:test';
import { Paredes } from '../../src/mundo/colision.ts';
import { createCar, recoverCar } from '../../src/rc-car/physics.ts';
import { streetSpot } from '../../src/rc-car/respawn.ts';

const world = (walls = []) => {
  const paredes = new Paredes(walls);
  return {
    move: paredes.mover.bind(paredes),
    free: (x, z) => paredes.mover(x, z, 0, 0, 0.36),
    ground: () => 0,
    limits: { x0: -99, x1: 99, z0: -99, z1: 99 },
  };
};
/** Una calle a lo largo de x, por z = 0. */
const street = { tipo: 'residential', p: [-20, 0, 0, 20, 0, 0] };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} no es ${b}`);

test('reiniciar lleva al centro de la calle más cercana, en el sentido que se llevaba', () => {
  const s = streetSpot([street], { x: 3, z: 7, yaw: -1.2 }, world());
  near(s.x, 3);
  near(s.z, 0);
  near(s.yaw, -Math.PI / 2);
  near(streetSpot([street], { x: 3, z: 7, yaw: 1.2 }, world()).yaw, Math.PI / 2);
});

test('las aceras y las escaleras no cuentan', () => {
  const footway = { tipo: 'footway', p: [-20, 0, 6, 20, 0, 6] };
  near(streetSpot([footway, street], { x: 0, z: 7, yaw: 0 }, world()).z, 0);
  assert.equal(streetSpot([footway], { x: 0, z: 7, yaw: 0 }, world()), null);
});

test('si una tapia corta la calle, se mira hacia el lado con salida y no se aparece encima', () => {
  const w = world([[0, -5, 0, 5]]);
  const s = streetSpot([street], { x: -0.4, z: 0, yaw: -Math.PI / 2 }, w);
  const [x, z] = w.free(s.x, s.z);
  near(x, s.x);
  near(z, s.z);
  assert.ok(Math.abs(s.x) >= 0.36);
  near(Math.abs(s.yaw), Math.PI / 2);
  // Alejándose de la tapia.
  assert.ok(-Math.sin(s.yaw) * s.x > 0);
});

test('el coche queda quieto y derecho en el punto, que pasa a ser su sitio seguro', () => {
  const w = world();
  const car = createCar(3, 7, -1.2, w);
  Object.assign(car, { vx: 4, roll: 2 });
  recoverCar(car, w, streetSpot([street], car, w));
  near(car.z, 0);
  assert.equal(car.vx, 0);
  assert.equal(car.roll, 0);
  near(car.safe.z, 0);
});
