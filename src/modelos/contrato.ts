import type { Datos, Edificio } from '../datos';
import type { OrigenEscena } from '../geografia';
import type { Malla } from '../mundo/malla';
import type { Segmento } from '../mundo/colision';

export type ColisionesModelo = { segmentos?: Segmento[]; plantas?: number[][] };
export type Dibujar = (malla: Malla, datos: Datos) => ColisionesModelo | void;
// `pieza` es un ID de `edificios` o un nombre de `elementos`: la zona solo se aplica si esa pieza se acepta.
export type ZonaSinTapias = number[] | { poligono: number[]; origen: OrigenEscena; pieza?: string };
export type ModeloMunicipal = {
  edificios?: Record<string, (malla: Malla, datos: Datos, edificio: Edificio) => ColisionesModelo | false | void>;
  elementos?: Dibujar | Record<string, Dibujar>;
  // Polígonos [x, z, …] sin las tapias generadas. Sin `origen` están en coordenadas de la escena.
  sinTapias?: ZonaSinTapias[];
};
