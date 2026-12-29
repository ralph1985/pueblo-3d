/** Radio del aro (px), parte del recorrido que se ignora y recorrido a partir del que se corre. */
export const R = 56,
  ZONA_MUERTA = 0.12,
  ANDAR = 0.8;

export type Palanca = { x: number; y: number; dx: number; dy: number; ejeX: number; ejeY: number };

/**
 * Adaptado de la versión 2 de Pueblo 3D, © noentiendox.
 *
 * Posición del joystick con el centro en (x, y) y el dedo en (px, py). Si `sigue`, el centro acompaña al
 * dedo que se aleja, así que al cambiar de sentido responde al momento.
 */
export function palanca(x: number, y: number, px: number, py: number, sigue: boolean): Palanca {
  let dx = px - x,
    dy = py - y;
  const l = Math.hypot(dx, dy);
  if (l > R) {
    if (sigue) {
      x += dx * (1 - R / l);
      y += dy * (1 - R / l);
    }
    dx *= R / l;
    dy *= R / l;
  }
  // El dron necesita toda la carrera; andando, el dedo nunca está quieto del todo.
  const q = Math.min(1, l / R),
    v = !sigue ? q : Math.max(0, (q - ZONA_MUERTA) / (1 - ZONA_MUERTA));
  const k = l ? v / Math.min(l, R) : 0;
  return { x, y, dx, dy, ejeX: dx * k, ejeY: dy * k };
}

/** Segundos andando sin mirar con el otro dedo antes de ofrecer la ayuda de un solo pulgar. */
const SIN_MIRAR = 12;

/** Ayuda de un solo pulgar: el joystick hacia los lados también gira la vista. Entra y sale poco a poco. */
export function ayudaPulgar() {
  let espera = 0,
    fuerza = 0;
  /** Devuelve la fuerza de la ayuda (0–1). `mira` indica que ya se sabe mirar con el otro dedo. */
  return (dt: number, recorrido: number, mira: boolean) => {
    if (recorrido > 0.2 && !mira) espera += dt;
    fuerza += ((!mira && espera > SIN_MIRAR ? 1 : 0) - fuerza) * Math.min(1, dt * 1.5);
    return fuerza;
  };
}
