import { Vector3 } from 'three';

/** Alcance de las sombras (m), casilla en la que se mueven y lado del mapa, según el dispositivo. */
export const sombrasDe = (tactil: boolean) =>
  tactil ? { alcance: 52, casilla: 8, mapa: 1024, refresco: 15 } : { alcance: 70, casilla: 4, mapa: 2048, refresco: 4 };

/**
 * Decide cuándo rehacer el mapa de sombras. El pueblo está quieto: basta con hacerlo al cambiar de
 * casilla, al moverse el sol o cada pocos segundos, por lo que se haya cargado después.
 */
export function vigilarSombras(refresco: number) {
  const luz = new Vector3();
  let x = Infinity,
    y = 0,
    z = 0,
    t = 0;
  return (gx: number, gy: number, gz: number, haciaLuz: Vector3, ahora: number) => {
    if (gx === x && gz === z && Math.abs(gy - y) <= 3 && haciaLuz.dot(luz) >= 0.999997 && ahora - t <= refresco)
      return false;
    x = gx;
    y = gy;
    z = gz;
    t = ahora;
    luz.copy(haciaLuz);
    return true;
  };
}
