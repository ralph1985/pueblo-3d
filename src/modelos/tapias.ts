import { dentro, type Datos } from '../datos.ts';

// Quita las tapias generadas que caen en zonas donde el modelo municipal ha
// comprobado que no existen. Parte los tramos en piezas de 1 m como máximo.
export function despejarTapias(datos: Datos, zonas: number[][] = []): Datos {
  if (!zonas.length || !datos.tapias) return datos;
  const tapias: number[][] = [], tipos: NonNullable<Datos['tapiaTipos']> = [];
  datos.tapias.forEach((t, n) => {
    let tramo: number[] = [], tocada = false;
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
        const [mx, mz] = en((i + .5) / piezas);
        if (zonas.some(z => dentro(mx, mz, z))) { tocada = true; cerrar(); }
        else {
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
