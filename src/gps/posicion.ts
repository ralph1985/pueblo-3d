import { posicionEnEscena, type OrigenEscena } from '../geografia.ts';

export type Lectura = { lat: number; lon: number; precision: number };
export type Limites = { x0: number; x1: number; z0: number; z1: number };
export type Situacion =
  | { estado: 'activo'; x: number; z: number; precision: number }
  | { estado: 'debil'; precision: number }
  | { estado: 'fuera'; distancia: number };

/** Con más error que esto, en metros, la lectura no sirve para situarse en una calle. */
export const PRECISION_MAXIMA = 50;

export function situar(l: Lectura, origen: OrigenEscena, limites: Limites): Situacion {
  const [x, z] = posicionEnEscena(origen, l.lat, l.lon);
  // Cuánto se sale de la escena. Solo cuenta como fuera si ni el margen de error la alcanza.
  const distancia = Math.hypot(
    Math.max(limites.x0 - x, 0, x - limites.x1),
    Math.max(limites.z0 - z, 0, z - limites.z1),
  );
  if (distancia > l.precision) return { estado: 'fuera', distancia };
  if (distancia > 0 || l.precision > PRECISION_MAXIMA) return { estado: 'debil', precision: l.precision };
  return { estado: 'activo', x, z, precision: l.precision };
}
