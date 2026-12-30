// Salientes accesibles de la portada y los contrafuertes, sobre el perímetro catastral.
import type { V3 } from '../../../mundo/malla';
import { segmentosDePlanta } from '../../geometria';
import { type Planta, vertice } from './piezas';

function rectangulo(u: number, v: number, ancho: number, fondo: number): Planta[] {
  return [
    [u - ancho / 2, v - fondo / 2],
    [u + ancho / 2, v - fondo / 2],
    [u + ancho / 2, v + fondo / 2],
    [u - ancho / 2, v + fondo / 2],
  ];
}

/** Cuatro volúmenes, con `v` el paño de la portada: dos pilastras y dos contrafuertes. */
export function volumenesSalientes(v: number): Planta[][] {
  const volumenes: Planta[][] = [];
  for (const lado of [-1, 1]) volumenes.push(rectangulo(14 + lado * 3.62, v - 0.76, 1.31, 1.48));
  volumenes.push(rectangulo(6.45, -3.64 + 0.42, 1.18, 1.34), rectangulo(15.4, -2.72 + 0.42, 1.18, 1.34));
  return volumenes;
}

export function colisiones(volumenes: Planta[][], aEscena: (p: V3) => V3) {
  const plantas = volumenes.map((p) =>
    p.flatMap((q) => {
      const [x, , z] = aEscena(vertice(q, 0));
      return [x, z];
    }),
  );
  return { plantas, segmentos: plantas.flatMap(segmentosDePlanta) };
}
