import assert from 'node:assert/strict';
import test from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { createServer } from 'vite';
import { createChaseCamera } from '../../src/mundo/chase-camera.ts';
import { Paredes } from '../../src/mundo/colision.ts';
import { createControls } from '../../src/rc-car/controls.ts';
import { createCarModel } from '../../src/rc-car/model.ts';
import {
  TUNING,
  advanceCar,
  carPose,
  createCar,
  createPose,
  forwardSpeed,
  onboardView,
  uprightness,
} from '../../src/rc-car/physics.ts';
import { RC_GRASS, grassMode } from '../../src/rc-car/grass.ts';
import { createDriveSurface, smoothSeam } from '../../src/rc-car/surface.ts';

const idle = { throttle: 0, steer: 0, brake: 0 };
const gas = { ...idle, throttle: 1 };

function world({ ground = () => 0, walls = [], half = 500 } = {}) {
  const paredes = new Paredes(walls);
  return { ground, move: paredes.mover.bind(paredes), limits: { x0: -half, x1: half, z0: -half, z1: half } };
}
function drive(car, w, controls, seconds, fps = 60, each = () => {}) {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    advanceCar(car, controls, w, 1 / fps);
    each(car);
  }
  return car;
}
const speed = (car) => Math.hypot(car.vx, car.vz);
const values = (car) => [
  ...[car.x, car.y, car.z, car.vx, car.vy, car.vz, car.yaw, car.pitch, car.roll, car.steerAngle, car.wheelSpin],
  ...car.compression,
];

test('en reposo se asienta sobre las cuatro ruedas, con la cámara a 20-25 cm', () => {
  const w = world();
  const car = drive(createCar(0, 0, 0, w), w, idle, 2);
  assert.equal(car.contacts, 4);
  assert(speed(car) < 0.01 && Math.abs(car.pitch) < 0.01 && Math.abs(car.roll) < 0.01);
  const position = new Vector3();
  onboardView(carPose(car, createPose()), position, new Quaternion());
  assert(position.y > 0.2 && position.y < 0.25, `${position.y}`);
});

test('acelera hasta la punta, frena y después da marcha atrás', () => {
  const w = world();
  const car = createCar(0, 0, 0, w);
  drive(car, w, gas, 1);
  assert(forwardSpeed(car) > 5 && car.z < -2, `${forwardSpeed(car)}`);
  drive(car, w, gas, 8);
  const top = forwardSpeed(car);
  assert(top > 18.5 && top < 20.5, `${top}`);
  drive(car, w, { ...idle, brake: 1 }, 1.8);
  assert(speed(car) < 0.05, `${speed(car)}`);
  drive(car, w, { ...idle, throttle: -1 }, 3);
  assert(forwardSpeed(car) < -3.8 && forwardSpeed(car) >= -TUNING.reverseSpeed, `${forwardSpeed(car)}`);
  drive(car, w, gas, 0.2);
  assert(forwardSpeed(car) > -2, 'el gas frena la marcha atrás');
});

test('gira hacia el lado pedido, menos cerrado cuanto más deprisa', () => {
  const w = world();
  const run = (throttle, steer) => {
    const car = createCar(0, 0, 0, w);
    drive(car, w, { ...idle, throttle }, 4);
    const yaw = car.yaw;
    drive(car, w, { ...idle, throttle, steer }, 0.5);
    return { car, turned: car.yaw - yaw, angle: Math.abs(car.steerAngle), radius: speed(car) / Math.abs(car.yawRate) };
  };
  const right = run(0.15, 1),
    left = run(0.15, -1),
    fast = run(1, 1);
  assert(right.turned < -0.4 && left.turned > 0.4);
  assert(fast.angle < right.angle && fast.radius > right.radius * 1.5, `${right.radius} ${fast.radius}`);
  assert(uprightness(fast.car) > 0.9, 'no vuelca girando en llano');
});

test('frenando en plena curva derrapa', () => {
  const w = world();
  const slip = (brake) => {
    const car = createCar(0, 0, 0, w);
    drive(car, w, gas, 3);
    let max = 0;
    drive(car, w, { throttle: brake ? 0 : 1, steer: 1, brake }, 0.8, 60, (c) => {
      max = Math.max(max, Math.abs(Math.cos(c.yaw) * c.vx - Math.sin(c.yaw) * c.vz));
    });
    return max;
  };
  assert(slip(1) > slip(0) * 2 && slip(1) > 1, `${slip(0)} ${slip(1)}`);
});

test('a 30, 60 y 120 fotogramas por segundo llega al mismo sitio', () => {
  const w = world({ ground: (x, z) => 0.03 * Math.sin(x) * Math.sin(z) });
  const end = (fps) => {
    const car = createCar(0, 0, 0, w);
    drive(car, w, gas, 2, fps);
    drive(car, w, { ...gas, steer: 0.5 }, 2, fps);
    return car;
  };
  const [a, b, c] = [30, 60, 120].map(end);
  for (const other of [a, c]) assert(Math.hypot(other.x - b.x, other.z - b.z) < 0.15, `${other.x} ${b.x}`);
});

test('no atraviesa una pared a toda velocidad, ni de frente ni en ángulo ni marcha atrás', () => {
  for (const [yaw, throttle] of [
    [0, 1],
    [0.7, 1],
    [-1.2, 1],
    [Math.PI, -1],
  ]) {
    const w = world({ walls: [[-500, -60, 500, -60]] });
    const car = createCar(0, 0, yaw, w);
    let nearest = Infinity,
      hit = 0;
    drive(car, w, { ...idle, throttle }, 20, 30, (c) => {
      nearest = Math.min(nearest, c.z + 60);
      hit = Math.max(hit, c.impact);
    });
    assert(nearest > 0.19, `${yaw}: ${nearest}`);
    assert(hit > 1, `${yaw}: ${hit}`);
  }
});

test('el morro no se cuela por una pared al girar pegado a ella', () => {
  const w = world({ walls: [[0.25, -50, 0.25, 50]] });
  const car = createCar(0, 0, 0, w);
  drive(car, w, { ...idle, throttle: 0.6, steer: 1 }, 4, 60, (c) => {
    for (const k of [0.085, -0.085]) assert(c.x - Math.sin(c.yaw) * k < 0.25 - 0.19);
  });
});

test('no sale de los límites del mapa', () => {
  const w = world({ half: 5 });
  const car = drive(createCar(0, 0, 0, w), w, gas, 4);
  assert(car.z >= -5);
});

test('un desnivel lo lanza al aire y aterriza derecho', () => {
  // Rampa de 40 cm y caída en seco detrás.
  const w = world({ ground: (x, z) => (z < -10 && z > -12 ? ((-10 - z) / 2) * 0.4 : 0) });
  const car = createCar(0, 0, 0, w);
  let air = 0,
    high = 0;
  drive(car, w, gas, 3.5, 60, (c) => {
    if (!c.contacts) air += 1 / 60;
    high = Math.max(high, c.y);
  });
  assert(air > 0.2 && high > 0.5, `${air} ${high}`);
  assert(car.z < -14 && uprightness(car) > 0.95 && car.contacts === 4, `${car.z} ${uprightness(car)}`);
});

test('un escalón alto frena como una pared y un bordillo bajo se sube', () => {
  const step = (height) => world({ ground: (x, z) => (z < -5 ? height : 0) });
  let w = step(0.4);
  const stopped = drive(createCar(0, 0, 0, w), w, gas, 3);
  assert(stopped.z > -5 && stopped.y < 0.25, `${stopped.z} ${stopped.y}`);
  w = step(0.06);
  const climbed = drive(createCar(0, 0, 0, w), w, gas, 3);
  assert(climbed.z < -8, `${climbed.z}`);
});

test('si vuelca vuelve solo al último sitio seguro', () => {
  const w = world();
  for (const roll of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const car = drive(createCar(3, 4, 1, w), w, idle, 0.5);
    car.roll = roll;
    car.y = 0.25;
    drive(car, w, gas, 0.8);
    assert(uprightness(car) < 0.4, 'sigue volcado hasta que pasa el plazo');
    drive(car, w, idle, 1.5);
    assert(uprightness(car) > 0.99 && Math.hypot(car.x - 3, car.z - 4) < 0.3, `${roll}: ${uprightness(car)}`);
  }
});

test('con entradas y fotogramas disparatados todo sigue siendo finito', () => {
  const w = world({ ground: (x, z) => Math.sin(x * 3) * 0.2 + Math.cos(z * 2) * 0.2 });
  const car = createCar(0, 0, 0, w);
  const bad = [NaN, Infinity, -Infinity, 1e9, -1e9, 0, 1];
  for (let i = 0; i < 1500; i++) {
    const v = (k) => bad[(i + k) % bad.length];
    const dt = [0, -1, NaN, Infinity, 0.016, 5][i % 6];
    advanceCar(car, { throttle: v(0), steer: v(2), brake: v(4) }, w, dt);
  }
  drive(car, w, { throttle: 1, steer: 1, brake: 0 }, 20);
  assert(values(car).every(Number.isFinite), `${values(car)}`);
});

/** Dos triángulos de un rectángulo a la altura `y`. */
const slab = (x0, z0, x1, z1, y) => [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1];

test('la superficie de rodadura sube a calles y aceras, con rampa en el borde', () => {
  const ground = createDriveSurface([slab(-2, -10, 2, 10, 1.13), slab(2, -10, 2.85, 10, 1.17)], () => 1);
  assert(Math.abs(ground(0, 0) - 1.13) < 0.002, `${ground(0, 0)}`);
  assert(Math.abs(ground(2.5, 3) - 1.17) < 0.002, `${ground(2.5, 3)}`);
  assert(ground(-2.15, 0) > 1.01 && ground(-2.15, 0) < 1.12, `${ground(-2.15, 0)}`);
  assert.equal(ground(-3, 0), 1);
  assert.equal(ground(500, -700), 1);
});

test('la superficie sigue la pendiente y no cuenta cantos verticales ni lo que queda bajo tierra', () => {
  const slope = (x, z) => z * 0.1;
  const on = createDriveSurface([[-2, -0.87, -10, 2, -0.87, -10, -2, 1.13, 10]], slope);
  assert(Math.abs(on(-1, -3) - (slope(-1, -3) + 0.13)) < 0.003);
  const edge = createDriveSurface([[0, 0, 0, 1, 0, 0, 1, 1, 0], slab(3, 3, 4, 4, -1)], () => 0);
  assert.equal(edge(0.5, 0), 0);
  assert.equal(edge(3.5, 3.5), 0);
});

test('la junta del casco deja de ser un escalón, sin tocar el resto', () => {
  const raw = (x, z) => (x < 0 || z < 0 ? 0 : 0.3);
  const ground = smoothSeam(raw, { x0: 0, x1: 100, z0: 0, z1: 100 });
  for (const [x, z] of [
    [-3, 50],
    [3, 50],
    [50, 50],
    [50, -3],
  ])
    assert.equal(ground(x, z), raw(x, z));
  assert(Math.abs(ground(0, 50) - 0.15) < 1e-9);
  for (let v = -2; v < 2; v += 0.05) {
    assert(Math.abs(ground(v + 0.05, 50) - ground(v, 50)) < 0.01);
    assert(Math.abs(ground(50, v + 0.05) - ground(50, v)) < 0.01);
  }
  const w = world({ ground });
  const car = drive(createCar(-4, 50, -Math.PI / 2, w), w, { ...idle, throttle: 0.5 }, 3);
  assert(car.x > 3, `${car.x}`);
});

test('entra en la calle y sube a la acera sin quedarse clavado', () => {
  const ground = createDriveSurface([slab(-20, -12, 20, -6, 0.13), slab(-20, -12.85, 20, -12, 0.17)], () => 0);
  const w = world({ ground });
  const car = drive(createCar(0, 0, 0, w), w, { ...idle, throttle: 0.45 }, 5);
  assert(car.z < -13 && uprightness(car) > 0.99, `${car.z}`);
});

test('la sombra va pegada al suelo y se apaga en el aire', () => {
  const w = world({ ground: () => 2 });
  const car = createCar(0, 0, 0, w);
  const model = createCarModel();
  const shadow = model.group.getObjectByName('rc-car-shadow');
  model.update(car, carPose(car, createPose()), w.ground);
  assert(Math.abs(shadow.position.y - 2.012) < 1e-6 && shadow.material.opacity > 0.99);
  car.y = car.previous.y = 5;
  model.update(car, carPose(car, createPose()), w.ground);
  assert(shadow.position.y < 2.02 && shadow.material.opacity === 0);
  model.dispose();
});

test('el recorte de la hierba está apagado mientras no se conduce', async () => {
  assert.equal(grassMode.rc, false);
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    logLevel: 'silent',
    appType: 'custom',
  });
  try {
    const { materialHojas } = await server.ssrLoadModule('/src/mundo/vegetacion.ts');
    const vertex = (options) => {
      const material = materialHojas(options);
      const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '' };
      material.onBeforeCompile(shader);
      return [material.customProgramCacheKey(), shader.vertexShader];
    };
    const [normalKey, normal] = vertex({ suelta: true });
    const [lowKey, low] = vertex({ suelta: true, baja: { alto: RC_GRASS.height, aparta: RC_GRASS.clear } });
    assert(!normal.includes('transformed.y *=') && !normal.includes('smoothstep(0.30'));
    assert(low.includes('transformed.y *= 0.40') && low.includes('smoothstep(0.30, 0.80'));
    assert.notEqual(normalKey, lowKey);
  } finally {
    await server.close();
  }
});

test('el modelo es ligero, sigue a la física y libera sus recursos', () => {
  const w = world();
  const car = drive(createCar(1, 2, 0.5, w), w, gas, 0.5);
  const model = createCarModel();
  assert(model.triangles > 1500 && model.triangles < 9000, `${model.triangles}`);
  const meshes = [];
  model.group.traverse((o) => o.isMesh && meshes.push(o));
  assert.equal(meshes.length, 5);
  model.update(car, carPose(car, createPose()), w.ground);
  const [vehicle] = model.group.children;
  assert(Math.hypot(vehicle.position.x - car.x, vehicle.position.z - car.z) < 0.1);
  let freed = 0;
  for (const mesh of meshes) mesh.geometry.addEventListener('dispose', () => freed++);
  model.dispose();
  assert.equal(freed, 5);
});

const sources = (extra) => ({ keys: new Set(), wheel: 0, gasPedal: false, brakePedal: false, ...extra });
/** Mandos tras mantener `extra` durante `seconds`, a `speed` m/s. */
function hold(input, seconds, extra, speed = 0) {
  let out;
  for (let i = 0; i < Math.round(seconds * 100); i++) out = input.read(sources(extra), 0.01, speed);
  return out;
}

test('el volante entra despacio, vuelve deprisa y es suave en el centro', () => {
  const input = createControls();
  const early = hold(input, 0.1, { wheel: 1 }).steer;
  assert(early > 0.2 && early < 0.45, `${early}`);
  assert.equal(hold(input, 0.3, { wheel: 1 }).steer, 1);
  assert.equal(hold(input, 0.15, {}).steer, 0);
  assert(hold(input, 1, { wheel: 0.5 }).steer < 0.3);
  assert.equal(hold(input, 1, { wheel: 0.05 }).steer, 0);
  // Las teclas pasan por el mismo suavizado, y al cambiar de lado primero se vuelve al centro.
  hold(input, 1, { keys: new Set(['KeyD']) });
  const turning = hold(input, 0.1, { keys: new Set(['ArrowLeft']) }).steer;
  assert(turning > 0 && turning < 0.5, `${turning}`);
  assert.equal(hold(input, 1, { keys: new Set(['KeyA']) }).steer, -1);
});

test('el acelerador entra en 0,35 s y se corta enseguida', () => {
  const input = createControls();
  const half = hold(input, 0.17, { gasPedal: true }).throttle;
  assert(half > 0.4 && half < 0.6, `${half}`);
  assert.equal(hold(input, 0.2, { gasPedal: true }).throttle, 1);
  assert.equal(hold(input, 0.1, {}).throttle, 0);
});

test('el freno táctil frena y, parado y mantenido, da marcha atrás', () => {
  const input = createControls();
  assert.deepEqual(hold(input, 2, { brakePedal: true }, 8), { throttle: 0, steer: 0, brake: 1 });
  assert.equal(hold(input, 0.25, { brakePedal: true }, 0.1).brake, 1, 'todavía no ha pasado el plazo');
  const back = hold(input, 0.6, { brakePedal: true }, 0);
  assert(back.brake === 0 && back.throttle === -1, `${back.throttle}`);
  // Ya en marcha atrás se mantiene aunque el coche se mueva.
  assert.equal(hold(input, 0.5, { brakePedal: true }, -3).throttle, -1);
  assert.equal(hold(input, 0.1, {}, -3).throttle, 0);
  assert.equal(hold(input, 0.1, { brakePedal: true }, -3).brake, 1, 'al volver a pisar, frena');
  // El acelerador manda sobre la marcha atrás y frena al instante.
  assert.equal(input.read(sources({ gasPedal: true }), 0.01, -3).throttle, 1);
});

test('el mando de juego llega sin retardo y es proporcional', () => {
  const input = createControls();
  const out = input.read(sources({ pad: { steer: 1, throttle: 0.6, brake: false } }), 0.01, 0);
  assert.deepEqual(out, { throttle: 0.6, steer: 1, brake: 0 });
  assert.equal(input.read(sources({ pad: { steer: 0, throttle: 1, brake: true } }), 0.01, 0).brake, 1);
});

test('de frente contra un muro la cámara del coche no se pone a plomo', () => {
  const world = { ground: () => 0, obstruct: (c) => (c.z > 0.3 ? true : null) };
  const pose = { position: new Vector3(0, 0.2, 0), heading: 0 };
  const elevation = (options) => {
    const out = { position: new Vector3(), quaternion: new Quaternion() };
    createChaseCamera({ distance: 2.3, height: 0.85, ...options }, world).update(pose, 0.016, out);
    return Math.atan2(out.position.y - pose.position.y, Math.hypot(out.position.x, out.position.z));
  };
  // Con el muro solo detrás hay sitio a los lados: se ladea sin pasar del límite.
  assert(elevation({ maxElevation: 0.75 }) < 0.76);
  assert(elevation({}) > 1.2);
  // Encerrado, sube del límite antes que meterse en el coche.
  world.obstruct = (c) => (Math.hypot(c.x, c.z) > 0.2 ? true : null);
  assert(elevation({ maxElevation: 0.75 }) > 1.4);
});
