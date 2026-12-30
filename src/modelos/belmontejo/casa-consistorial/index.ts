import type { Inmueble } from '../pieza';
import { ficha } from './ficha';
import { ayuntamiento } from './geometria';

export const consistorio: Inmueble = {
  ficha,
  partes: {
    '6183022WK5068S_part1': {
      // Esquinas: trasera, portada izquierda, portada derecha, fondo y chaflán.
      huella: [-6.2, 99.7, -24.3, 83.9, -31.6, 91.8, -13.3, 108.6, -9.2, 104],
      dibujar: ayuntamiento,
    },
  },
};
