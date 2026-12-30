import { MeshStandardMaterial, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { leerMando, soltarMandos } from '../dron/mandos';
import type { Calle } from '../datos';
import { alternarVista, entrada, getUi } from '../entrada';
import { createChaseCamera, trackHeading } from '../mundo/chase-camera';
import { iluminar } from '../mundo/iluminar';
import { MEDIR } from '../parametros';
import { createControls } from './controls';
import { grassMode } from './grass';
import { createCarModel } from './model';
import { advanceCar, carPose, createCar, createPose, forwardSpeed, onboardView, recoverCar } from './physics';
import { streetSpot } from './respawn';
import { createDriveSurface, smoothSeam } from './surface';

/** Datos para el marcador en pantalla. */
export const carTelemetry = { speed: 0 };

export type DrivingWorld = {
  streets: Calle[];
  ground: (x: number, z: number) => number;
  /** Posiciones de los triángulos de calles y aceras, tal como se dibujan. */
  drivable: ArrayLike<number>[];
  move: (x: number, z: number, dx: number, dz: number, radius: number) => [number, number];
  free: (x: number, z: number) => [number, number];
  obstruct: (center: Vector3, radius: number) => unknown;
  limits: { x0: number; x1: number; z0: number; z1: number };
  /** El casco, donde cambia la rejilla del terreno. */
  town: { x0: number; x1: number; z0: number; z1: number };
};

/** Para la pantalla en vertical; en apaisado el coche se vería demasiado pequeño y la cámara se acerca. */
const CHASE = { distance: 2.3, height: 0.85, lookHeight: 0.2, radius: 0.12, maxElevation: 0.75 },
  WIDE_ZOOM = 0.8,
  /** A la punta, la cámara se aleja este tanto más. */
  SPEED_ZOOM = 0.25,
  ZOOM_RATE = 2,
  VIEW_RATE = 8,
  /** Plano cercano a bordo: con el de siempre, una pared pegada de lado se recorta. Fuera no hace falta. */
  NEAR_ONBOARD = 0.05;

/** Las teselas de la superficie ya calculadas valen para la próxima vez. */
const surfaces = new WeakMap<ArrayLike<number>, (x: number, z: number) => number>();

export function createDriving(
  camera: PerspectiveCamera,
  scene: Scene,
  world: DrivingWorld,
  start: { x: number; z: number },
) {
  let ground = surfaces.get(world.drivable[0]);
  if (!ground)
    surfaces.set(
      world.drivable[0],
      (ground = createDriveSurface(world.drivable, smoothSeam(world.ground, world.town))),
    );
  const carWorld = { ground, move: world.move, limits: world.limits };
  const car = createCar(...world.free(start.x, start.z), entrada.yaw, carWorld);

  const material = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.65, metalness: 0.1 });
  material.onBeforeCompile = iluminar;
  const model = createCarModel(material);
  scene.add(model.group);

  const chase = createChaseCamera(CHASE, { ground, obstruct: world.obstruct });
  const pose = createPose(),
    target = { position: new Vector3(), heading: car.yaw },
    outside = { position: new Vector3(), quaternion: camera.quaternion.clone() };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const near = camera.near;
  // 0 es desde el coche y 1 desde fuera.
  let mix = getUi().vistaCoche === 'fuera' ? 1 : 0,
    pull = 0;
  const input = createControls();
  grassMode.rc = true;
  soltarMandos();
  entrada.gas = entrada.freno = false;
  if (MEDIR) Object.assign(window, { __coche: { car, camera } });

  function controls(dt: number) {
    const pad = leerMando();
    if (pad?.cambiarModo) alternarVista();
    if (entrada.reiniciar || pad?.reiniciar) {
      entrada.reiniciar = false;
      // En medio de la calle: el último sitio seguro puede ser el rincón donde se ha atascado.
      recoverCar(car, carWorld, streetSpot(world.streets, car, world) ?? undefined);
      input.reset();
      chase.reset();
    }
    return input.read(
      {
        keys: entrada.teclas,
        wheel: entrada.joyX,
        gasPedal: entrada.gas,
        brakePedal: entrada.freno,
        pad: pad && { steer: pad.guinada, throttle: pad.cabeceo, brake: pad.freno },
      },
      dt,
      forwardSpeed(car),
    );
  }

  return {
    car,
    frame(dt: number) {
      if (getUi().dentro) advanceCar(car, controls(dt), carWorld, dt);
      else input.reset();
      carPose(car, pose);
      model.update(car, pose, ground);

      const goal = getUi().vistaCoche === 'fuera' ? 1 : 0;
      mix = reducedMotion.matches ? goal : mix + (goal - mix) * (1 - Math.exp(-dt * VIEW_RATE));
      if (Math.abs(goal - mix) < 0.005) mix = goal;
      // Con movimiento reducido la cámara de a bordo no cabecea ni se balancea.
      onboardView(pose, camera.position, camera.quaternion, reducedMotion.matches ? 1 : 0.6);
      if (mix) {
        target.position.copy(pose.position).y += 0.05;
        target.heading = trackHeading(pose.quaternion, target.heading);
        const fast = reducedMotion.matches ? 0 : Math.min(1, Math.abs(forwardSpeed(car)) / 19.5);
        pull += (fast - pull) * (1 - Math.exp(-dt * ZOOM_RATE));
        chase.update(target, dt, outside, (camera.aspect < 1 ? 1 : WIDE_ZOOM) * (1 + SPEED_ZOOM * pull));
        camera.position.lerp(outside.position, mix);
        camera.quaternion.slerp(outside.quaternion, mix);
      } else {
        chase.reset();
        target.heading = pose.yaw;
      }
      const clip = mix > 0.5 ? near : NEAR_ONBOARD;
      if (camera.near !== clip) {
        camera.near = clip;
        camera.updateProjectionMatrix();
      }
      // El plano y los rótulos siguen al coche.
      entrada.yaw = pose.yaw;
      carTelemetry.speed = Math.abs(forwardSpeed(car)) * 3.6;
    },
    exit() {
      model.dispose();
      camera.near = near;
      camera.updateProjectionMatrix();
      grassMode.rc = false;
      soltarMandos();
      entrada.gas = entrada.freno = false;
      entrada.pitch = 0;
      carTelemetry.speed = 0;
    },
  };
}
export type Driving = ReturnType<typeof createDriving>;
