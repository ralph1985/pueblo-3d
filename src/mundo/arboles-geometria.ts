import { azar } from '../datos.ts';

export type Forma = { copa: [number, number, number]; alturaCopa: number; tronco: number; verde: string; detalle: number; escala: number };
export const FORMAS: Forma[] = [
  { copa: [1, 0.85, 1], alturaCopa: 1.55, tronco: 1.2, verde: '#6f8a43', detalle: 0, escala: 1 },
  { copa: [1.1, 0.6, 1.1], alturaCopa: 2.6, tronco: 2.3, verde: '#4f6a36', detalle: 0, escala: 1.6 },
  { copa: [0.62, 2.4, 0.62], alturaCopa: 2.9, tronco: 1.0, verde: '#8aa04e', detalle: 0, escala: 2 },
  { copa: [0.55, 2.7, 0.55], alturaCopa: 2.7, tronco: 0.4, verde: '#3d5a31', detalle: 0, escala: 2.1 },
  { copa: [1.15, 0.85, 1.15], alturaCopa: 1.1, tronco: 0.9, verde: '#4c6634', detalle: 0, escala: 1.5 },
];

/** Copas como elipsoides, para los choques del dron. */
export function copas(arboles: number[][], suelo: (x: number, z: number) => number) {
  return arboles.map(([x, z, r, t]) => {
    const f = FORMAS[t] ?? FORMAS[0];
    const esc = (r / 1.6) * f.escala, alto = esc * (0.85 + azar(x * 31 + z) * 0.35);
    return { x, z, y: suelo(x, z) + (f.alturaCopa + f.copa[1] * 0.4) * alto, rh: f.copa[0] * esc * 0.85, rv: f.copa[1] * alto * 0.85 };
  });
}
