import type { Inmueble } from '../pieza';
import { ficha } from './ficha';
import { porche, cuerpoBlanco, traseraBlanca } from './geometria';

export const viviendaPorche: Inmueble = {
  ficha,
  partes: {
    '6083004WK5068S_part1': {
      huella: [-209.2, 69.9, -204.4, 72.1, -203.1, 69.2, -208.5, 66.8],
      dibujar: porche,
    },
    '6083004WK5068S_part2': {
      huella: [
        -203.1, 69.2, -204.4, 72.1, -209.2, 69.9, -211.9, 80.5, -203.7, 84.1, -201.1, 78.4, -199, 79.4, -196.1, 72.3,
      ],
      dibujar: cuerpoBlanco,
    },
    '6083004WK5068S_part3': {
      huella: [-201.1, 78.4, -202.3, 81.2, -200.1, 82.1, -199, 79.4],
      dibujar: traseraBlanca,
    },
  },
  // Frentes y calles donde las fotografías no muestran las tapias generadas.
  despejado: [[-194.3, 73.1, -214.5, 65.8, -211.4, 61.1, -192.7, 69.4]],
};
