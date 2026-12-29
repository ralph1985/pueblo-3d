import type { Inmueble } from '../pieza';
import { ficha } from './ficha';
import { balaustrada } from './geometria';

export const viviendaBalaustrada: Inmueble = {
  ficha,
  partes: {
    '6183811WK5068S_part1': {
      huella: [-20.3, 54.6, -31.8, 69.2, -24.8, 74.3, -16, 57.1],
      dibujar: balaustrada,
    },
  },
  // Frentes y calles donde las fotografías no muestran las tapias generadas.
  despejado: [
    [-20.2, 51.5, -34, 69.5, -25, 76.5, -13.5, 56.5],
    [-25, 49, -18, 49, -18, 56, -25, 56],
    [-18, 55, -9, 55, -9, 65, -18, 65],
    [-35, 63, -29, 63, -29, 69, -35, 69],
  ],
};
