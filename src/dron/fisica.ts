import { Euler, Quaternion, Vector3 } from 'three';

/** Entradas normalizadas en [-1, 1]. `gas` centrado mantiene el vuelo estacionario. */
export type Palancas = { gas: number; guinada: number; cabeceo: number; alabeo: number };
export type ModoVuelo = 'acro' | 'nivelado';
export type Dron = { pos: Vector3; vel: Vector3; q: Quaternion };

export const GRAVEDAD = 9.81;
const EMPUJE_MAX = 4.5; // en múltiplos del peso
const ROZ_LINEAL = 0.15,
  ROZ_CUADRATICO = 0.025;
const GIRO = (600 * Math.PI) / 180,
  GIRO_GUINADA = (300 * Math.PI) / 180;
/** Guiñada a palanca llena en nivelado; un dron de cámara en modo normal ronda los 100°/s. */
const GIRO_NIVELADO = (120 * Math.PI) / 180;
const INCLINACION_MAX = (50 * Math.PI) / 180;

const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1);
const arriba = new Vector3(),
  acel = new Vector3(),
  dq = new Quaternion(),
  objetivo = new Quaternion();
const euler = new Euler(0, 0, 0, 'YXZ');

export function crearDron(x: number, y: number, z: number, rumbo: number): Dron {
  return { pos: new Vector3(x, y, z), vel: new Vector3(), q: new Quaternion().setFromAxisAngle(Y, rumbo) };
}

/** Rumbo sobre el plano; conserva `previo` cuando el morro apunta casi en vertical. */
export function rumbo(q: Quaternion, previo: number): number {
  euler.setFromQuaternion(q, 'YXZ');
  return Math.abs(euler.x) > 1.4 ? previo : euler.y;
}

const girarLocal = (q: Quaternion, eje: Vector3, angulo: number) =>
  q.multiply(dq.setFromAxisAngle(eje, angulo)).normalize();

/** Giro directo en ejes del dron: usado por el ratón en acro. Positivo: morro arriba, alabeo a la derecha. */
export function inclinar(d: Dron, cabeceo: number, alabeo: number) {
  girarLocal(d.q, X, cabeceo);
  girarLocal(d.q, Z, -alabeo);
}

export function paso(d: Dron, p: Palancas, modo: ModoVuelo, dt: number) {
  if (modo === 'acro') {
    // Las palancas mandan velocidad de giro; al soltarlas se conserva la actitud.
    girarLocal(d.q, Y, -p.guinada * GIRO_GUINADA * dt);
    inclinar(d, -p.cabeceo * GIRO * dt, p.alabeo * GIRO * dt);
  } else {
    // La guiñada se aplica entera; el suavizado es solo para la inclinación.
    d.q.premultiply(dq.setFromAxisAngle(Y, -p.guinada * GIRO_NIVELADO * dt));
    const actual = rumbo(d.q, NaN),
      yaw = Number.isNaN(actual) ? 0 : actual;
    objetivo.setFromEuler(euler.set(-p.cabeceo * INCLINACION_MAX, yaw, -p.alabeo * INCLINACION_MAX, 'YXZ'));
    d.q.slerp(objetivo, 1 - Math.exp(-dt * 9));
    // El arco del suavizado también mueve el rumbo: se le devuelve.
    if (!Number.isNaN(actual)) d.q.premultiply(dq.setFromAxisAngle(Y, actual - rumbo(d.q, actual)));
  }

  arriba.copy(Y).applyQuaternion(d.q);
  let empuje = p.gas >= 0 ? 1 + p.gas * (EMPUJE_MAX - 1) : 1 + p.gas;
  if (modo === 'nivelado') empuje /= Math.max(0.5, arriba.y);
  acel.copy(arriba).multiplyScalar(empuje * GRAVEDAD);
  acel.y -= GRAVEDAD;
  acel.addScaledVector(d.vel, -(ROZ_LINEAL + ROZ_CUADRATICO * d.vel.length()));
  if (modo === 'nivelado' && Math.abs(p.gas) < 0.02) acel.y -= d.vel.y * 2.5;
  d.vel.addScaledVector(acel, dt);
  d.pos.addScaledVector(d.vel, dt);
}
