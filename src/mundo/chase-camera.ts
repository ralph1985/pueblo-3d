import { Euler, Quaternion, Vector3 } from 'three';

/** Punto del vehículo, libre de geometría al menos en `radius`, y rumbo (giro sobre Y; con 0 mira hacia -Z). */
export type VehiclePose = { position: Vector3; heading: number };
export type ChaseOptions = {
  /** Metros por detrás y por encima del vehículo. */
  distance: number;
  height: number;
  /** A qué altura sobre el vehículo se mira; en negativo, por debajo, para ver más suelo. */
  lookHeight?: number;
  /** Holgura de la cámara contra edificios y suelo. */
  radius?: number;
};
export type ChaseWorld = {
  ground: (x: number, z: number) => number;
  /** Como `Obstaculos.expulsar`: devuelve algo distinto de null si la esfera toca geometría. Modifica `center`. */
  obstruct: (center: Vector3, radius: number) => unknown;
};
export type CameraTarget = { position: Vector3; quaternion: Quaternion };

const HEADING_RATE = 8,
  PITCH_RATE = 6,
  EXTEND_RATE = 3;
/** Cuánto se levanta el brazo, por orden, cuando detrás no queda sitio. */
const LIFTS = [0, 0.6, 1.1, Math.PI];
const ENOUGH = 0.6,
  MAX_PITCH = Math.PI / 2;

const UP = new Vector3(0, 1, 0);
const forward = new Vector3(),
  up = new Vector3(),
  probe = new Vector3(),
  direction = new Vector3();
const euler = new Euler(0, 0, 0, 'YXZ');

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/**
 * Rumbo estable para seguir a un vehículo que puede dar volteretas: boca abajo o con el morro
 * en vertical no salta media vuelta.
 */
export function trackHeading(q: Quaternion, previous: number): number {
  forward.set(0, 0, -1).applyQuaternion(q);
  if (Math.hypot(forward.x, forward.z) < 0.25) return previous;
  const heading = Math.atan2(-forward.x, -forward.z);
  if (up.copy(UP).applyQuaternion(q).y > 0.3) return heading;
  return Math.abs(wrap(heading - previous)) > Math.PI / 2 ? wrap(heading + Math.PI) : heading;
}

/**
 * Cámara que sigue a un vehículo desde fuera. Se traslada con él sin retraso y suaviza el giro,
 * la elevación y el alejamiento; ante un obstáculo se acerca de inmediato y vuelve poco a poco.
 */
export function createChaseCamera(
  { distance, height, lookHeight = 0, radius = 0.17 }: ChaseOptions,
  world: ChaseWorld,
) {
  const full = Math.hypot(distance, height),
    base = Math.atan2(height, distance);
  let heading = 0,
    pitch = base,
    length = full,
    fresh = true;

  const aim = (h: number, p: number) =>
    direction.set(Math.sin(h) * Math.cos(p), Math.sin(p), Math.cos(h) * Math.cos(p));

  const place = (from: Vector3, along: number) => {
    probe.copy(from).addScaledVector(direction, along);
    probe.y = Math.max(probe.y, world.ground(probe.x, probe.z) + radius);
    return probe;
  };
  const blocked = (from: Vector3, along: number) => !!world.obstruct(place(from, along), radius);

  /** Metros libres en la dirección apuntada, hasta `max`. */
  function reach(from: Vector3, max: number) {
    let free = 0;
    while (free < max) {
      // Pasos menores que el diámetro de la sonda: una pared no cabe entre dos.
      let next = Math.min(max, free + radius * 1.5);
      if (blocked(from, next)) {
        for (let i = 0; i < 5; i++) {
          const half = (free + next) / 2;
          if (blocked(from, half)) next = half;
          else free = half;
        }
        break;
      }
      free = next;
    }
    return free;
  }

  return {
    /** La próxima actualización coloca la cámara de golpe: al estrenarla o si el vehículo salta. */
    reset() {
      fresh = true;
    },
    update(pose: VehiclePose, dt: number, out: CameraTarget) {
      heading = fresh ? pose.heading : wrap(heading + wrap(pose.heading - heading) * smooth(HEADING_RATE, dt));

      let best = base,
        room = -1;
      for (const lift of LIFTS) {
        const p = Math.min(MAX_PITCH, base + lift);
        aim(heading, p);
        const free = reach(pose.position, full);
        if (free > room) {
          best = p;
          room = free;
        }
        if (free >= full * ENOUGH) break;
      }
      pitch = fresh ? best : pitch + (best - pitch) * smooth(PITCH_RATE, dt);

      aim(heading, pitch);
      const free = reach(pose.position, full);
      length = fresh || free < length ? free : length + (free - length) * smooth(EXTEND_RATE, dt);
      fresh = false;

      out.position.copy(place(pose.position, length));
      const flat = Math.hypot(out.position.x - pose.position.x, out.position.z - pose.position.z),
        drop = out.position.y - pose.position.y - lookHeight * Math.min(1, length / full);
      out.quaternion.setFromEuler(euler.set(-Math.atan2(drop, flat), heading, 0));
    },
  };
}
export type ChaseCamera = ReturnType<typeof createChaseCamera>;
