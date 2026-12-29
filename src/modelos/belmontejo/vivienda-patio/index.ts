import type { Inmueble } from '../pieza';
import { ficha } from './ficha';
import { ladrilloPrincipal, ladrilloAla, ladrilloTrasera } from './geometria';

export const viviendaPatio: Inmueble = {
  ficha,
  partes: {
    '6083010WK5068N_part1': {
      huella: [-183.1, 79.8, -192.5, 75.6, -197.3, 85.6, -187.9, 89.7],
      dibujar: ladrilloPrincipal,
    },
    '6083010WK5068N_part2': {
      huella: [-181.5, 76.4, -185.6, 84.8, -182, 86.6, -177.7, 78.1],
      dibujar: ladrilloAla,
    },
    '6083010WK5068N_part3': {
      huella: [-184.8, 91.2, -182, 86.6, -185.6, 84.8, -187.9, 89.7],
      dibujar: ladrilloTrasera,
    },
  },
  // Frentes y calles donde las fotografías no muestran las tapias generadas.
  despejado: [
    [-175.5, 78, -190, 71, -195, 75.5, -184, 81, -181, 78, -176.5, 80],
    [-192.5, 75.6, -196.5, 73.8, -201.3, 84, -197.3, 85.6],
  ],
};
