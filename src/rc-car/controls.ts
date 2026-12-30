import type { Controls } from './physics.ts';

/** Lo que llega de cada sitio: teclas, volante y pedales táctiles, y mando. */
export type Sources = {
  keys: ReadonlySet<string>;
  /** Volante táctil, de -1 (izquierda) a 1. */
  wheel: number;
  gasPedal: boolean;
  brakePedal: boolean;
  pad?: { steer: number; throttle: number; brake: boolean } | null;
};

/** Parte del recorrido que no hace nada, para no torcer sin querer. */
const DEAD = 0.07,
  /** Por segundo: el volante entra despacio y vuelve al centro deprisa. */
  STEER_IN = 3.2,
  STEER_BACK = 7,
  /** El gas llega al fondo en 0,35 s y se corta mucho antes. */
  GAS_IN = 1 / 0.35,
  GAS_BACK = 12,
  /** Con el freno pisado y el coche parado, lo que tarda en entrar la marcha atrás, en segundos. */
  REVERSE_DELAY = 0.3,
  STOPPED = 0.3;
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
/** Con el centro muy suave: a esta escala, un toque ya es mucho volante. */
const curve = (v: number) => {
  const a = Math.min(1, Math.max(0, (Math.abs(v) - DEAD) / (1 - DEAD)));
  return Math.sign(v) * (0.3 * a + 0.7 * a * a);
};
const approach = (from: number, to: number, step: number) => from + Math.max(-step, Math.min(step, to - from));

/**
 * Teclas y pedales son todo o nada, así que se suavizan aquí. El mando de juego ya es proporcional y pasa tal cual.
 * `speed` es la velocidad en el sentido del morro, en m/s.
 */
export function createControls() {
  let steer = 0,
    throttle = 0,
    held = 0;
  const reset = () => {
    steer = throttle = held = 0;
  };
  function read({ keys, wheel, gasPedal, brakePedal, pad }: Sources, dt: number, speed: number): Controls {
    const any = (...codes: string[]) => codes.some((k) => keys.has(k));
    const step = Math.min(0.1, Math.max(0, dt));

    const turn = clamp(Number(any('KeyD', 'ArrowRight')) - Number(any('KeyA', 'ArrowLeft')) + curve(wheel));
    // Al cambiar de lado primero se vuelve al centro.
    const back = turn * steer < 0 || Math.abs(turn) < Math.abs(steer);
    steer = approach(steer, turn * steer < 0 ? 0 : turn, (back ? STEER_BACK : STEER_IN) * step);

    const forward = gasPedal || any('KeyW', 'ArrowUp');
    // El freno táctil, mantenido con el coche ya parado, mete la marcha atrás y la conserva hasta soltarlo.
    if (!brakePedal || forward) held = 0;
    else if (held >= REVERSE_DELAY || Math.abs(speed) < STOPPED) held += step;
    const reversing = held >= REVERSE_DELAY;
    const gas = Number(forward) - Number(reversing || any('KeyS', 'ArrowDown'));
    // Contra la marcha, el gas es un freno y no se hace esperar.
    if (gas * speed < 0 && Math.abs(speed) > STOPPED) throttle = gas;
    else
      throttle = approach(
        gas * throttle < 0 ? 0 : throttle,
        gas,
        (Math.abs(gas) > Math.abs(throttle) ? GAS_IN : GAS_BACK) * step,
      );

    const brake = keys.has('Space') || (brakePedal && !reversing) || !!pad?.brake;
    if (brake) throttle = 0;
    return {
      throttle: clamp(throttle + (pad?.throttle ?? 0)),
      steer: clamp(steer + curve(pad?.steer ?? 0)),
      brake: brake ? 1 : 0,
    };
  }
  return { read, reset };
}
