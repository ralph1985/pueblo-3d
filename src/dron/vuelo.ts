import { Quaternion, Vector3, type Object3D, type PerspectiveCamera } from 'three';
import { entrada, getUi } from '../entrada';
import { createChaseCamera, trackHeading } from '../mundo/chase-camera';
import { TACTIL } from '../parametros';
import { createDroneModel, type DroneModel } from './drone-model';
import { crearDron, inclinar, paso, rumbo, type Dron } from './fisica';
import { leerPalancas, soltarMandos } from './mandos';

const RADIO = 0.18,
  CHOQUE = 11,
  TECHO = 250,
  FOV = 95;
const SENS = 0.0022;
/** Cámara desde fuera: metros por detrás y por encima, y velocidad del cambio de vista. */
const CHASE = { distance: 1.7, height: 0.6, lookHeight: -0.1 },
  VIEW_RATE = 9;

/** Datos para el marcador en pantalla. */
export const telemetria = { velocidad: 0, altura: 0, gas: 0, horizonte: 0, alabeo: 0, estrellado: false };

export type Mundo3D = {
  suelo: (x: number, z: number) => number;
  expulsar: (centro: Vector3, radio: number) => Vector3 | null;
  limites: { x0: number; x1: number; z0: number; z1: number };
  /** Donde se cuelga el dron cuando se ve desde fuera. */
  escena?: Object3D;
};

const eje = new Vector3(),
  qCamara = new Quaternion(),
  derecha = new Vector3(),
  morro = new Vector3(),
  up = new Vector3();

export function crearVuelo(camara: PerspectiveCamera, mundo: Mundo3D) {
  const inicio = camara.position;
  const d: Dron = crearDron(inicio.x, Math.max(inicio.y, mundo.suelo(inicio.x, inicio.z) + 1.5), inicio.z, entrada.yaw);
  const seguro = d.pos.clone();
  const fov = camara.fov;
  let parado = 0,
    reloj = 0;
  const fovDentro = TACTIL ? FOV + 5 : FOV;
  camara.fov = fovDentro;
  camara.updateProjectionMatrix();
  soltarMandos();

  const chase = createChaseCamera(CHASE, { ground: mundo.suelo, obstruct: mundo.expulsar });
  const pose = { position: d.pos, heading: entrada.yaw },
    outside = { position: new Vector3(), quaternion: new Quaternion() };
  const reducedMotion = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let model: DroneModel | null = null,
    // 0 es desde el dron y 1 desde fuera. Se despega ya en la vista elegida.
    mix = getUi().vista === 'fuera' ? 1 : 0;

  const dropModel = () => {
    model?.dispose();
    model = null;
  };

  /** Pasa la cámara, ya colocada en el dron, hacia la vista de fuera y pone el modelo. */
  function verDesdeFuera(dt: number) {
    const meta = getUi().vista === 'fuera' ? 1 : 0;
    mix = reducedMotion?.matches ? meta : mix + (meta - mix) * (1 - Math.exp(-dt * VIEW_RATE));
    if (Math.abs(meta - mix) < 0.005) mix = meta;
    if (!meta) dropModel();
    if (mix) {
      pose.heading = trackHeading(d.q, pose.heading);
      chase.update(pose, dt, outside);
      camara.position.lerp(outside.position, mix);
      camara.quaternion.slerp(outside.quaternion, mix);
    } else {
      chase.reset();
      pose.heading = entrada.yaw;
    }
    const nuevo = fovDentro + (fov - fovDentro) * mix;
    if (camara.fov !== nuevo) {
      camara.fov = nuevo;
      camara.updateProjectionMatrix();
    }
    if (!meta) return;
    if (!model && mundo.escena) {
      model = createDroneModel();
      mundo.escena.add(...model.objects);
    }
    const gas = telemetria.estrellado || !getUi().dentro ? 0 : 30 + (leerPalancas.ultimoGas + 1) * 14;
    model?.update(d.pos, d.q, mundo.suelo(d.pos.x, d.pos.z), reducedMotion?.matches ? 0 : gas, dt);
    // Al salir del propio dron aparece cuando la cámara ya se ha apartado.
    if (model) model.objects[0].visible = mix > 0.4;
  }

  const nivelar = () => {
    d.q.setFromAxisAngle(eje.set(0, 1, 0), entrada.yaw);
    d.vel.set(0, 0, 0);
  };

  function avanzar(dt: number) {
    const modo = getUi().modoVuelo;
    const { palancas, ratonX, ratonY, reiniciar } = leerPalancas(dt, modo);
    if (reiniciar || parado > 0) {
      parado = reiniciar ? 0 : parado - dt;
      if (parado <= 0) {
        d.pos.copy(seguro);
        nivelar();
        chase.reset();
        pose.heading = entrada.yaw;
        telemetria.estrellado = false;
      }
      return;
    }
    if (modo === 'acro') inclinar(d, ratonY * SENS, ratonX * SENS);
    else d.q.premultiply(qCamara.setFromAxisAngle(eje.set(0, 1, 0), -ratonX * SENS));

    // Pasos cortos: el dron avanza menos que su radio en cada uno y no atraviesa muros.
    const pasos = Math.max(4, Math.ceil((d.vel.length() * dt) / (RADIO * 0.5)));
    const h = dt / pasos,
      l = mundo.limites;
    let tocando = false;
    for (let i = 0; i < pasos; i++) {
      paso(d, palancas, modo, h);
      d.pos.x = Math.max(l.x0, Math.min(l.x1, d.pos.x));
      d.pos.z = Math.max(l.z0, Math.min(l.z1, d.pos.z));
      let impacto = 0;
      const n = mundo.expulsar(d.pos, RADIO);
      if (n) {
        const vn = d.vel.dot(n);
        if (vn < 0) {
          impacto = -vn;
          d.vel.addScaledVector(n, -1.3 * vn).multiplyScalar(0.98);
        }
        tocando = true;
      }
      const suelo = mundo.suelo(d.pos.x, d.pos.z),
        bajo = suelo + RADIO;
      if (d.pos.y < bajo) {
        impacto = Math.max(impacto, -d.vel.y);
        d.pos.y = bajo;
        if (d.vel.y < 0) d.vel.y *= -0.2;
        d.vel.x *= 0.97;
        d.vel.z *= 0.97;
        // Posado: se endereza solo para poder volver a despegar.
        d.q.slerp(qCamara.setFromAxisAngle(eje.set(0, 1, 0), rumbo(d.q, entrada.yaw)), Math.min(1, h * 6));
        tocando = true;
      }
      d.pos.y = Math.min(d.pos.y, suelo + TECHO);
      if (impacto > CHOQUE) {
        parado = 1.2;
        telemetria.estrellado = true;
        d.vel.set(0, 0, 0);
        break;
      }
    }

    entrada.yaw = rumbo(d.q, entrada.yaw);
    reloj += dt;
    if (!tocando && reloj > 0.7) {
      reloj = 0;
      seguro.copy(d.pos);
    }
  }

  return {
    d,
    frame(dt: number) {
      if (getUi().dentro) avanzar(dt);
      const inclinacion = (getUi().camara * Math.PI) / 180;
      camara.position.copy(d.pos);
      camara.quaternion.copy(d.q).multiply(qCamara.setFromAxisAngle(eje.set(1, 0, 0), inclinacion));
      verDesdeFuera(dt);
      telemetria.velocidad = d.vel.length() * 3.6;
      telemetria.altura = d.pos.y - mundo.suelo(d.pos.x, d.pos.z);
      telemetria.gas = leerPalancas.ultimoGas;
      // Línea de horizonte tal como la ve la cámara, en fracción de media pantalla.
      morro.set(0, 0, -1).applyQuaternion(camara.quaternion);
      derecha.set(1, 0, 0).applyQuaternion(camara.quaternion);
      const cabeceo = Math.asin(Math.max(-1, Math.min(1, morro.y)));
      telemetria.horizonte = Math.tan(cabeceo) / Math.tan((camara.fov * Math.PI) / 360);
      telemetria.alabeo = Math.atan2(derecha.y, up.set(0, 1, 0).applyQuaternion(camara.quaternion).y);
    },
    salir() {
      dropModel();
      camara.fov = fov;
      camara.updateProjectionMatrix();
      soltarMandos();
      entrada.pitch = 0;
      telemetria.estrellado = false;
    },
  };
}
export type Vuelo = ReturnType<typeof crearVuelo>;
