import { Euler, Quaternion, Vector3 } from 'three';
import { HALF_TRACK, HALF_WHEELBASE, HUB_DROOP_Y, ONBOARD_OFFSET, TRAVEL, WHEELS, WHEEL_RADIUS } from './spec.ts';

/** Mandos normalizados: `throttle` y `steer` en [-1, 1] (positivo: avanzar y derecha), `brake` en [0, 1]. */
export type Controls = { throttle: number; steer: number; brake: number };

export type CarWorld = {
  ground: (x: number, z: number) => number;
  /** Colisión en planta, con la firma de `Paredes.mover`. */
  move: (x: number, z: number, dx: number, dz: number, radius: number) => [number, number];
  limits: { x0: number; x1: number; z0: number; z1: number };
};

export type CarState = {
  /** Centro de gravedad. */
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Rumbo como el del visor (positivo: a la izquierda); cabeceo positivo, morro arriba; alabeo positivo, lado derecho arriba. */
  yaw: number;
  pitch: number;
  roll: number;
  yawRate: number;
  pitchRate: number;
  rollRate: number;
  /** Ángulo de las ruedas delanteras, en radianes, positivo a la derecha. */
  steerAngle: number;
  /** Recorrido comprimido de cada amortiguador, en metros. */
  compression: [number, number, number, number];
  wheelGround: [number, number, number, number];
  wheelSpin: number;
  /** Ruedas apoyadas. */
  contacts: number;
  /** Velocidad del último golpe contra una pared, en m/s. */
  impact: number;
  flippedTime: number;
  /** Último sitio apoyado y derecho. */
  safe: { x: number; z: number; yaw: number };
  accumulator: number;
  previous: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number };
};

export const STEP = 1 / 240;

export const TUNING = {
  mass: 5,
  gravity: 9.81,
  inertiaPitch: 0.15,
  inertiaRoll: 0.11,
  /** Muelle y amortiguador por rueda, y tope al acabar el recorrido. */
  spring: 350,
  damper: 24,
  bumpStop: 3500,
  /** Tope del motor en m/s; con la rodadura se queda en unos 19,5 (70 km/h) hacia delante y 4,2 (15 km/h) atrás. */
  topSpeed: 21.7,
  reverseSpeed: 4.5,
  engineAccel: 12,
  brakeAccel: 13,
  rollingDrag: 1,
  airDrag: 0.004,
  /** Agarre lateral, en m/s², rodando y ya derrapando; con el freno pisado queda una parte. */
  grip: 12,
  slideGrip: 7,
  slideSpeed: 1.6,
  brakeGripFactor: 0.55,
  /** Aceleración lateral máxima que pide la dirección, en m/s²: marca cuánto se cierra a cada velocidad. */
  cornering: 8,
  maxSteer: 0.45,
  steerRate: 4,
  /** Parte del par de la aceleración que cabecea y balancea la carrocería. */
  weightTransfer: 0.6,
  /** Inclinación que los golpes y los saltos no pasan, para que a toda velocidad no dé vueltas de campana. */
  maxTilt: 0.7,
};

const BODY_RADIUS = 0.2,
  BODY_OFFSET = 0.085,
  MAX_STEP_UP = 0.11,
  RECOVER_AFTER = 1.2;
/** Esquinas de la carrocería y el chasis: lo que toca el suelo al golpear o volcar. */
const CORNERS: [number, number, number][] = [];
for (const x of [-0.2, 0.2]) for (const y of [-0.06, 0.1]) for (const z of [-0.27, 0.27]) CORNERS.push([x, y, z]);

/** Puntos en planta que no pueden subir un escalón. */
const FOOTPRINT: [number, number][] = [...WHEELS.map((w): [number, number] => [w.x, w.z]), [0, -0.27], [0, 0.27]];

const euler = new Euler(0, 0, 0, 'YXZ'),
  q = new Quaternion(),
  inverse = new Quaternion(),
  point = new Vector3(),
  torque = new Vector3(),
  force = new Vector3(),
  total = new Vector3();

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const finite = (v: number, a: number, b: number) => (Number.isFinite(v) ? clamp(v, a, b) : 0);

export function createCar(x: number, z: number, yaw: number, world: CarWorld): CarState {
  const car: CarState = {
    x,
    y: 0,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    pitch: 0,
    roll: 0,
    yawRate: 0,
    pitchRate: 0,
    rollRate: 0,
    steerAngle: 0,
    compression: [0, 0, 0, 0],
    wheelGround: [0, 0, 0, 0],
    wheelSpin: 0,
    contacts: 4,
    impact: 0,
    flippedTime: 0,
    safe: { x, z, yaw },
    accumulator: 0,
    previous: { x, y: 0, z, yaw, pitch: 0, roll: 0 },
  };
  place(car, x, z, yaw, world);
  return car;
}

/** Deja el coche quieto y derecho sobre el suelo, con la suspensión en reposo. */
function place(car: CarState, x: number, z: number, yaw: number, world: CarWorld) {
  const sag = (TUNING.mass * TUNING.gravity) / 4 / TUNING.spring;
  let high = -Infinity;
  WHEELS.forEach((w, i) => {
    const g = world.ground(...planar(x, z, yaw, w.x, w.z));
    car.wheelGround[i] = g;
    high = Math.max(high, g);
  });
  Object.assign(car, { x, z, yaw, y: high + WHEEL_RADIUS - HUB_DROOP_Y - sag });
  car.vx = car.vy = car.vz = car.yawRate = car.pitchRate = car.rollRate = 0;
  car.pitch = car.roll = car.steerAngle = car.flippedTime = car.impact = 0;
  car.compression.fill(sag);
  car.contacts = 4;
  Object.assign(car.previous, { x, y: car.y, z, yaw, pitch: 0, roll: 0 });
}

/** Pone el coche derecho en `spot` o, si no se indica, en el último sitio seguro. */
export function recoverCar(car: CarState, world: CarWorld, spot: CarState['safe'] = car.safe) {
  Object.assign(car.safe, { x: spot.x, z: spot.z, yaw: spot.yaw });
  place(car, spot.x, spot.z, spot.yaw, world);
}

/** Vertical del coche: 1 derecho, 0 de lado, -1 boca abajo. */
export const uprightness = (car: { pitch: number; roll: number }) => Math.cos(car.pitch) * Math.cos(car.roll);
/** Velocidad en el sentido del morro, en m/s; negativa marcha atrás. */
export const forwardSpeed = (car: CarState) => -Math.sin(car.yaw) * car.vx - Math.cos(car.yaw) * car.vz;

/** Un paso fijo de la física. `controls` tiene que venir ya saneado. */
function step(car: CarState, controls: Controls, world: CarWorld, h: number) {
  const { mass: m, gravity: g } = TUNING;
  const { throttle, brake } = controls;
  const prev = car.previous;
  prev.x = car.x;
  prev.y = car.y;
  prev.z = car.z;
  prev.yaw = car.yaw;
  prev.pitch = car.pitch;
  prev.roll = car.roll;
  car.impact = 0;

  const up = uprightness(car);
  q.setFromEuler(euler.set(car.pitch, car.yaw, car.roll, 'YXZ'));
  inverse.copy(q).invert();
  // Pares en ejes del coche (x: cabeceo, z: alabeo).
  total.set(0, 0, 0);
  let lift = 0;
  /** Fuerza en un punto del coche (ejes del coche); devuelve la fuerza vertical. */
  const push = (fy: number) => {
    force.set(0, fy, 0);
    torque.copy(point).cross(force).applyQuaternion(inverse);
    total.add(torque);
    lift += fy;
  };
  /** Velocidad vertical del punto `point` (ya en ejes del mundo). */
  const pointVy = () => {
    torque.set(car.pitchRate, 0, car.rollRate).applyQuaternion(q);
    return car.vy + torque.z * point.x - torque.x * point.z;
  };

  // Suspensión de cada rueda contra la altura del suelo.
  let contacts = 0,
    front = 0,
    rear = 0,
    left = 0,
    right = 0;
  WHEELS.forEach((w, i) => {
    point.set(w.x, HUB_DROOP_Y, w.z).applyQuaternion(q);
    // El suelo se mira en planta, en el mismo sitio que al comprobar los escalones.
    const [wx, wz] = planar(car.x, car.z, car.yaw, w.x, w.z);
    const ground = world.ground(wx, wz);
    const rise = (ground - car.wheelGround[i]) / h;
    car.wheelGround[i] = ground;
    const reach = ground + WHEEL_RADIUS - (car.y + point.y);
    if (w.front) front += ground / 2;
    else rear += ground / 2;
    if (w.x < 0) left += ground / 2;
    else right += ground / 2;
    if (reach <= 0 || up < 0.35) {
      // La rueda cuelga: baja poco a poco.
      car.compression[i] = Math.max(0, car.compression[i] - 1.2 * h);
      return;
    }
    // Metido de más (un golpe de lado) no se convierte en un muelle que lo catapulte.
    const c = Math.min(reach / up, TRAVEL + 0.025);
    car.compression[i] = Math.min(c, TRAVEL);
    contacts++;
    const closing = clamp(rise, -3, 3) - pointVy();
    let f = TUNING.spring * c + TUNING.damper * closing;
    if (c > TRAVEL) f += TUNING.bumpStop * (c - TRAVEL) + TUNING.damper * closing;
    push(clamp(f, 0, 150));
  });
  car.contacts = contacts;

  // Chasis y carrocería contra el suelo.
  let scraping = false;
  for (const [cx, cy, cz] of CORNERS) {
    point.set(cx, cy, cz).applyQuaternion(q);
    const depth = world.ground(car.x + point.x, car.z + point.z) - (car.y + point.y);
    // Un escalón alto no es suelo: de eso se ocupa el choque de más abajo.
    if (depth <= 0 || depth > 0.25) continue;
    scraping = true;
    push(clamp(1500 * depth - 25 * pointVy(), 0, 200));
  }

  const grounded = contacts > 0 && up > 0.35;
  const traction = grounded ? contacts / 4 : 0;
  const sn = Math.sin(car.yaw),
    cs = Math.cos(car.yaw);
  let vf = -sn * car.vx - cs * car.vz,
    vr = cs * car.vx - sn * car.vz;
  const vf0 = vf,
    vr0 = vr;

  // Dirección: el servo tarda un poco y el recorrido se acorta con la velocidad, para que todo el volante pida
  // siempre lo mismo de agarre.
  const maxSteer = Math.min(TUNING.maxSteer, Math.atan((TUNING.cornering * 2 * HALF_WHEELBASE) / Math.max(vf * vf, 1)));
  const target = controls.steer * maxSteer;
  car.steerAngle += clamp(target - car.steerAngle, -TUNING.steerRate * h, TUNING.steerRate * h);

  if (grounded) {
    // Motor, freno y marcha atrás: el gas contrario a la marcha frena antes de invertir.
    let slow = brake * TUNING.brakeAccel;
    let drive = 0;
    if (throttle > 0) {
      if (vf < -0.3) slow += throttle * TUNING.brakeAccel;
      else drive = throttle * TUNING.engineAccel * Math.max(0, 1 - (Math.max(0, vf) / TUNING.topSpeed) ** 3);
    } else if (throttle < 0) {
      if (vf > 0.3) slow -= throttle * TUNING.brakeAccel;
      else drive = throttle * TUNING.engineAccel * 0.6 * Math.max(0, 1 - (vf / TUNING.reverseSpeed) ** 2);
    }
    if (brake > 0) drive *= 1 - brake;
    slow += TUNING.rollingDrag + TUNING.airDrag * vf * vf + (throttle === 0 ? 1.5 : 0);
    vf += drive * traction * h;
    // Pendiente bajo las ruedas.
    const slopeF = clamp((front - rear) / (2 * HALF_WHEELBASE), -0.7, 0.7),
      slopeR = clamp((right - left) / (2 * HALF_TRACK), -0.7, 0.7);
    vf -= g * (slopeF / Math.hypot(1, slopeF)) * traction * h;
    vr -= g * (slopeR / Math.hypot(1, slopeR)) * traction * h;
    const stop = slow * traction * h;
    vf = Math.abs(vf) <= stop ? 0 : vf - Math.sign(vf) * stop;

    // Agarre lateral: pasado cierto deslizamiento, el neumático agarra menos y el coche derrapa.
    const sliding = clamp((Math.abs(vr) - TUNING.slideSpeed) / TUNING.slideSpeed, 0, 1);
    let grip = TUNING.grip + (TUNING.slideGrip - TUNING.grip) * sliding;
    if (brake > 0) grip *= 1 - (1 - TUNING.brakeGripFactor) * brake;
    const bite = Math.min(Math.abs(vr), grip * traction * h, Math.abs(vr) * h * 25);
    vr -= Math.sign(vr) * bite;

    // Guiñada: la que piden las ruedas, limitada por el agarre. Frenando girando, la zaga se va.
    let wanted = (-vf * Math.tan(car.steerAngle)) / (2 * HALF_WHEELBASE);
    // Sin freno se pide algo menos de lo que agarra, para que acelerando no derrape solo.
    const limit = (TUNING.cornering / Math.max(Math.abs(vf), 1)) * (1 + 0.5 * brake);
    wanted = clamp(wanted, -limit, limit) * (1 + 0.2 * brake);
    car.yawRate += (wanted - car.yawRate) * Math.min(1, h * 14 * traction * (1 - 0.5 * sliding));
  } else car.yawRate *= Math.exp(-h * (scraping ? 4 : 0.4));

  // Aceleraciones de este paso en ejes del coche, para que cargue el peso.
  const af = (vf - vf0) / h,
    ar = (vr - vr0) / h;
  const lever = m * (HUB_DROOP_Y - WHEEL_RADIUS) * -TUNING.weightTransfer;
  if (grounded) {
    total.x += clamp(af, -12, 12) * lever;
    total.z += clamp(ar, -12, 12) * lever;
  }

  car.vx = -sn * vf + cs * vr;
  car.vz = -cs * vf - sn * vr;
  car.vy += (lift / m - g) * h;
  if (scraping) {
    const drag = Math.exp(-h * (up > 0.35 ? 1 : 5));
    car.vx *= drag;
    car.vz *= drag;
  }
  const air = Math.exp(-h * 0.05);
  car.vx *= air;
  car.vy *= air;
  car.vz *= air;

  let pitchAcc = total.x / TUNING.inertiaPitch,
    rollAcc = total.z / TUNING.inertiaRoll;
  if (!contacts && !scraping && up > 0.35) {
    // En el aire, como en un radiocontrol: el gas levanta el morro y el freno lo baja. Se ayuda a caer plano.
    pitchAcc += 3 * throttle - 5 * brake - Math.sin(car.pitch) * 5 - car.pitchRate * 1.2;
    rollAcc += -Math.sin(car.roll) * 5 - car.rollRate * 1.2;
  } else if (up < 0.35) {
    car.pitchRate *= Math.exp(-h * 3);
    car.rollRate *= Math.exp(-h * 3);
  }
  car.pitchRate = clamp(car.pitchRate + pitchAcc * h, -12, 12);
  car.rollRate = clamp(car.rollRate + rollAcc * h, -12, 12);
  const pitch = wrap(car.pitch + car.pitchRate * h),
    roll = wrap(car.roll + car.rollRate * h),
    tilt = TUNING.maxTilt;
  // Solo frena al que estaba dentro: un coche ya volcado sigue su curso hasta que se recupera.
  if (Math.abs(car.pitch) <= tilt && Math.abs(pitch) > tilt) {
    car.pitch = Math.sign(pitch) * tilt;
    car.pitchRate = 0;
  } else car.pitch = pitch;
  if (Math.abs(car.roll) <= tilt && Math.abs(roll) > tilt) {
    car.roll = Math.sign(roll) * tilt;
    car.rollRate = 0;
  } else car.roll = roll;
  car.yaw += car.yawRate * h;

  car.y += car.vy * h;
  moveFlat(car, world, h);
  car.wheelSpin += ((grounded ? forwardSpeed(car) : throttle * TUNING.topSpeed) / WHEEL_RADIUS) * h;
  car.wheelSpin %= Math.PI * 2;

  // Red de seguridad: nunca por debajo del suelo.
  const under = world.ground(car.x, car.z);
  if (car.y < under + 0.03) {
    car.y = under + 0.03;
    car.vy = Math.max(0, car.vy);
  }

  const speed = Math.hypot(car.vx, car.vz);
  // Un rebote a medias no reinicia la cuenta: solo quedar derecho.
  if (uprightness(car) < 0.4 && speed < 1.5) car.flippedTime += h;
  else if (uprightness(car) > 0.8) car.flippedTime = 0;
  if (car.flippedTime > RECOVER_AFTER) recoverCar(car, world);
  else if (contacts === 4 && uprightness(car) > 0.95 && speed < 6) {
    car.safe.x = car.x;
    car.safe.z = car.z;
    car.safe.yaw = car.yaw;
  }
}

/** Punto (x, z) del coche llevado al mundo solo con el rumbo. */
function planar(x: number, z: number, yaw: number, px: number, pz: number): [number, number] {
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  return [x + c * px + s * pz, z - s * px + c * pz];
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Avanza en planta: escalones, paredes (dos círculos, morro y zaga) y límites del mapa. */
function moveFlat(car: CarState, world: CarWorld, h: number) {
  const { x: x0, z: z0 } = car.previous,
    yaw0 = car.previous.yaw;
  let x = x0 + car.vx * h,
    z = z0 + car.vz * h;

  // Un salto brusco del suelo, por encima de lo que puede subir, es un bordillo alto: ruedas y parachoques.
  const sn = Math.sin(car.yaw),
    cs = Math.cos(car.yaw);
  const climbable = car.y + HUB_DROOP_Y - WHEEL_RADIUS + MAX_STEP_UP;
  for (const [px, pz] of FOOTPRINT) {
    const ground = world.ground(...planar(x, z, car.yaw, px, pz));
    if (ground > climbable && ground - world.ground(...planar(x0, z0, yaw0, px, pz)) > 0.05) {
      car.impact = Math.hypot(car.vx, car.vz);
      car.vx *= -0.2;
      car.vz *= -0.2;
      car.yawRate = 0;
      car.x = x0;
      car.z = z0;
      car.yaw = yaw0;
      return;
    }
  }

  let nx = 0,
    nz = 0,
    lever = 0;
  for (let pass = 0; pass < 2; pass++)
    for (const k of [BODY_OFFSET, -BODY_OFFSET]) {
      const ax = x0 - Math.sin(yaw0) * k,
        az = z0 - Math.cos(yaw0) * k;
      const bx = x - sn * k,
        bz = z - cs * k;
      const [px, pz] = world.move(ax, az, bx - ax, bz - az, BODY_RADIUS);
      const ex = px - bx,
        ez = pz - bz;
      if (Math.abs(ex) + Math.abs(ez) < 1e-7) continue;
      x += ex;
      z += ez;
      nx += ex;
      nz += ez;
      // Par del empujón respecto al centro, alrededor de la vertical.
      lever += -cs * k * ex + sn * k * ez;
    }
  const length = Math.hypot(nx, nz);
  if (length > 1e-7) {
    nx /= length;
    nz /= length;
    const vn = car.vx * nx + car.vz * nz;
    if (vn < 0) {
      car.impact = -vn;
      car.vx -= 1.25 * vn * nx;
      car.vz -= 1.25 * vn * nz;
      car.vx *= 0.995;
      car.vz *= 0.995;
      car.yawRate = clamp(car.yawRate + (lever / length / BODY_OFFSET) * -vn * 1.5, -6, 6);
    }
  }

  const l = world.limits;
  car.x = clamp(x, l.x0, l.x1);
  car.z = clamp(z, l.z0, l.z1);
  if (car.x !== x) car.vx = 0;
  if (car.z !== z) car.vz = 0;
}

const safe: Controls = { throttle: 0, steer: 0, brake: 0 };

/** Avanza `dt` segundos en pasos fijos: el resultado no depende de los fotogramas por segundo. */
export function advanceCar(car: CarState, controls: Controls, world: CarWorld, dt: number) {
  safe.throttle = finite(controls.throttle, -1, 1);
  safe.steer = finite(controls.steer, -1, 1);
  safe.brake = finite(controls.brake, 0, 1);
  // Tras una pausa larga no se recupera el tiempo perdido.
  car.accumulator += finite(dt, 0, 0.1);
  let impact = 0;
  while (car.accumulator >= STEP - 1e-9) {
    step(car, safe, world, STEP);
    impact = Math.max(impact, car.impact);
    car.accumulator -= STEP;
  }
  car.impact = impact;
}

export type CarPose = { position: Vector3; quaternion: Quaternion; yaw: number };

export const createPose = (): CarPose => ({ position: new Vector3(), quaternion: new Quaternion(), yaw: 0 });

const before = new Quaternion(),
  after = new Quaternion();

/** Pose para dibujar, interpolada entre los dos últimos pasos. */
export function carPose(car: CarState, out: CarPose): CarPose {
  const a = clamp(car.accumulator / STEP, 0, 1),
    p = car.previous;
  out.position.set(p.x + (car.x - p.x) * a, p.y + (car.y - p.y) * a, p.z + (car.z - p.z) * a);
  before.setFromEuler(euler.set(p.pitch, p.yaw, p.roll, 'YXZ'));
  after.setFromEuler(euler.set(car.pitch, car.yaw, car.roll, 'YXZ'));
  out.quaternion.slerpQuaternions(before, after, a);
  out.yaw = p.yaw + (car.yaw - p.yaw) * a;
  return out;
}

const tilt = new Quaternion();

/**
 * Cámara en primera persona. `steady` (de 0 a 1) quita parte del cabeceo y el alabeo de la carrocería,
 * que a esa altura marean.
 */
export function onboardView(pose: CarPose, position: Vector3, quaternion: Quaternion, steady = 0.6) {
  position
    .set(...ONBOARD_OFFSET)
    .applyQuaternion(pose.quaternion)
    .add(pose.position);
  tilt.setFromEuler(euler.set(0, pose.yaw, 0, 'YXZ'));
  quaternion.copy(pose.quaternion).slerp(tilt, clamp(steady, 0, 1));
}
