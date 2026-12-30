/**
 * Hierba del modo coche. La cámara va a unos 20 cm del suelo y los manojos de las cunetas la
 * taparían: se siembra igual, pero más baja y abriéndose alrededor de la cámara.
 */
export const RC_GRASS = {
  /** Parte de la altura que se conserva. */
  height: 0.4,
  /** A menos de la primera distancia no hay manojos; desde la segunda, enteros. En metros. */
  clear: [0.3, 0.8] as [number, number],
};

/** Lo enciende el modo coche; apagado, la hierba es la de siempre. */
export const grassMode = { rc: false };
