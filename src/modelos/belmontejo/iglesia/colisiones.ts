// Contrafuertes: la misma planta sirve para dibujarlos y para cerrar el paso.
import type { V3 } from '../../../mundo/malla';
import type { Pared } from '../../../mundo/pared';

export const plantaContrafuerte = (p: Pared, s: number[], salida: number): V3[] => [
  p.en(s[0], 0, -0.05),
  p.en(s[1], 0, -0.05),
  p.en(s[1], 0, salida),
  p.en(s[0], 0, salida),
];
export const poligonos = (plantas: V3[][]) => plantas.map((planta) => planta.flatMap(([x, , z]) => [x, z]));
