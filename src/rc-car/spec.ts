/** Medidas de un radiocontrol 1/8 en metros. Ejes del coche: x a la derecha, y arriba, el morro hacia -z. */
export const WHEEL_RADIUS = 0.085,
  WHEEL_WIDTH = 0.078,
  /** Media vía y media batalla. */
  HALF_TRACK = 0.175,
  HALF_WHEELBASE = 0.18,
  /** Altura del buje, respecto al centro de gravedad, con la suspensión colgando; y recorrido hasta el tope. */
  HUB_DROOP_Y = -0.075,
  TRAVEL = 0.075;

/** Cámara a bordo, respecto al centro de gravedad: queda a unos 23 cm del suelo. */
export const ONBOARD_OFFSET: readonly [number, number, number] = [0, 0.115, -0.145];

/** Cuatro ruedas: delantera izquierda, delantera derecha, trasera izquierda, trasera derecha. */
export const WHEELS: readonly { x: number; z: number; front: boolean }[] = [
  { x: -HALF_TRACK, z: -HALF_WHEELBASE, front: true },
  { x: HALF_TRACK, z: -HALF_WHEELBASE, front: true },
  { x: -HALF_TRACK, z: HALF_WHEELBASE, front: false },
  { x: HALF_TRACK, z: HALF_WHEELBASE, front: false },
];
