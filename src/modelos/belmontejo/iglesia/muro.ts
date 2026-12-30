import { Pared } from '../../../mundo/pared';
import type { Punto } from '../primitivas';
// Las dos huellas de referencia se guardan en sentido horario en planta.
export function muro(a: Punto, b: Punto) {
  const dx = a[0] - b[0],
    dz = a[1] - b[1],
    largo = Math.hypot(dx, dz);
  return new Pared(b[0], b[1], dx / largo, dz / largo, largo);
}
