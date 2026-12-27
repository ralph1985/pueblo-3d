import type { Datos, Edificio } from '../datos';
import type { Malla } from '../mundo/malla';
import type { Segmento } from '../mundo/edificios';

export type ColisionesModelo = { segmentos?: Segmento[]; plantas?: number[][] };
type Dibujar = (malla: Malla, datos: Datos) => ColisionesModelo | void;
export type ModeloMunicipal = {
  edificios?: Record<string, (malla: Malla, datos: Datos, edificio: Edificio) => ColisionesModelo | false | void>;
  elementos?: Dibujar;
  // Polígonos [x, z, …] de la escena sin las tapias generadas.
  sinTapias?: number[][];
};
