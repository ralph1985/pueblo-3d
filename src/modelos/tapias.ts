import { dentro, pares, type Datos } from '../datos.ts';
import { transformarEscena, type OrigenEscena } from '../geografia.ts';
import type { ZonaSinTapias } from './contrato';

/**
 * Lleva `sinTapias` a coordenadas de la escena. Omite las zonas ligadas a una pieza que no se acepta
 * y las mal formadas.
 */
export function resolverZonas(
  zonas: ZonaSinTapias[],
  origen: OrigenEscena,
  aceptada: (pieza: string) => boolean,
): number[][] {
  return zonas.flatMap((zona) => {
    if (Array.isArray(zona)) return [zona];
    try {
      const trasladar = transformarEscena(zona.origen, origen);
      const poligono = pares(zona.poligono).flatMap(([x, z]) => {
        const [u, , v] = trasladar([x, 0, z]);
        return [u, v];
      });
      if (poligono.length < 6 || !poligono.every(Number.isFinite)) throw new Error('Polígono u origen inválidos');
      return zona.pieza !== undefined && !aceptada(zona.pieza) ? [] : [poligono];
    } catch (error) {
      console.warn('Zona sin tapias omitida', error);
      return [];
    }
  });
}

// Quita las tapias generadas que caen en zonas donde el modelo municipal ha
// comprobado que no existen. Parte los tramos en piezas de 1 m como máximo.
export function despejarTapias(datos: Datos, zonas: number[][] = []): Datos {
  if (!zonas.length || !datos.tapias) return datos;
  const tapias: number[][] = [],
    tipos: NonNullable<Datos['tapiaTipos']> = [];
  datos.tapias.forEach((t, n) => {
    let tramo: number[] = [],
      tocada = false;
    const antes = tapias.length;
    const cerrar = () => {
      if (tramo.length >= 4) {
        tapias.push(tramo);
        tipos.push(datos.tapiaTipos?.[n] ?? {});
      }
      tramo = [];
    };
    for (let k = 0; k + 3 < t.length; k += 2) {
      const [ax, az, bx, bz] = t.slice(k, k + 4);
      const piezas = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
      for (let i = 0; i < piezas; i++) {
        const en = (u: number) => [ax + (bx - ax) * u, az + (bz - az) * u];
        const [mx, mz] = en((i + 0.5) / piezas);
        if (zonas.some((z) => dentro(mx, mz, z))) {
          tocada = true;
          cerrar();
        } else {
          if (!tramo.length) tramo.push(...en(i / piezas));
          tramo.push(...en((i + 1) / piezas));
        }
      }
    }
    cerrar();
    // La que no se recorta sigue como estaba: partirla en piezas solo añadiría geometría.
    if (!tocada && tapias.length > antes) tapias[antes] = t;
  });
  return { ...datos, tapias, tapiaTipos: tipos };
}
