// La escalera de la portada y la rampa cierran el paso como un solo cuerpo.
import type { V3 } from '../../../mundo/malla';

/** `p` sitúa un punto por distancia desde la izquierda de la fachada, altura y saliente. */
export const plantaEscalinata = (p: (x: number, y: number, d: number) => V3) =>
  [p(2.6, 0, 0), p(10, 0, 0), p(10, 0, 1.2), p(2.6, 0, 1.2)].flatMap(([x, , z]) => [x, z]);
