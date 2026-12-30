import type { Inmueble, Parte } from '../pieza';
import { poligonos } from './colisiones';
import { ficha } from './ficha';
import { nave } from './nave';
import { torre } from './torre';

const cuerpo: Parte = {
  huella: [
    -97.4, -73.2, -97.8, -79.7, -103.1, -79.7, -103.6, -85.2, -114.6, -84.9, -114.1, -78.4, -117.4, -78.1, -114.9,
    -59.7, -108.6, -60, -108.8, -63.4, -96.7, -64.1, -96.6, -65.3, -91.1, -65.8, -91.4, -73.6,
  ],
  dibujar: (m, planta, suelo) => poligonos(nave(m, planta, suelo)),
};
const campanario: Parte = {
  huella: [-91.8, -79.8, -97.8, -79.7, -97.4, -73.2, -91.4, -73.6],
  dibujar: (m, planta, suelo) => {
    torre(m, planta, suelo);
    return [];
  },
};

export const iglesia: Inmueble = {
  ficha,
  // El WFS puede intercambiar los números de las dos partes: decide la huella.
  partes: {
    '6185602WK5068N_part1': [cuerpo, campanario],
    '6185602WK5068N_part2': [cuerpo, campanario],
  },
};
