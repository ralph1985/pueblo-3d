import type { Calle } from '../datos.ts';

export type Spot = { x: number; z: number; yaw: number };
export type RespawnWorld = {
  move: (x: number, z: number, dx: number, dz: number, radius: number) => [number, number];
  free: (x: number, z: number) => [number, number];
};

/** Por aquí no se conduce, o no queda en medio de una calle. */
const NOT_STREETS = new Set(['footway', 'steps', 'path']);
const SAMPLE = 1,
  RADIUS = 0.35,
  /** Metros libres por delante para poder arrancar. */
  RUNWAY = 4,
  STRIDE = 0.25;

/**
 * El punto despejado del eje de una calle más cercano a (x, z), a lo largo de ella. Se mira hacia donde
 * ya se miraba, salvo que por ese lado no haya salida. Null si no hay ninguno.
 */
export function streetSpot(
  streets: Pick<Calle, 'tipo' | 'p'>[],
  { x, z, yaw }: Spot,
  { move, free }: RespawnWorld,
): Spot | null {
  const spots: (Spot & { distance: number })[] = [];
  for (const { tipo, p } of streets) {
    if (NOT_STREETS.has(tipo)) continue;
    for (let k = 0; k + 5 < p.length; k += 3) {
      const dx = p[k + 3] - p[k],
        dz = p[k + 5] - p[k + 2],
        length = Math.hypot(dx, dz);
      if (!length) continue;
      const n = Math.ceil(length / SAMPLE);
      for (let i = 0; i <= n; i++) {
        const sx = p[k] + (dx * i) / n,
          sz = p[k + 2] + (dz * i) / n;
        spots.push({ x: sx, z: sz, yaw: Math.atan2(-dx, -dz), distance: Math.hypot(sx - x, sz - z) });
      }
    }
  }
  spots.sort((a, b) => a.distance - b.distance);

  const runs = (s: Spot, heading: number) => {
    let px = s.x,
      pz = s.z;
    for (let d = 0; d < RUNWAY; d += STRIDE)
      [px, pz] = move(px, pz, -Math.sin(heading) * STRIDE, -Math.cos(heading) * STRIDE, RADIUS);
    return Math.hypot(px - s.x, pz - s.z) > RUNWAY * 0.9;
  };
  const still = (x: number, z: number) => {
    const [fx, fz] = free(x, z);
    return Math.hypot(fx - x, fz - z) < 0.02;
  };
  // Justo encima de una pared no hay hacia dónde apartarse, así que se mira también al lado.
  const clear = (x: number, z: number) => still(x, z) && still(x + 0.1, z + 0.1) && still(x + 0.1, z - 0.1);
  for (const s of spots) {
    if (!clear(s.x, s.z)) continue;
    const same = Math.cos(s.yaw - yaw) >= 0 ? s.yaw : s.yaw + Math.PI;
    for (const heading of [same, same + Math.PI])
      if (runs(s, heading)) return { x: s.x, z: s.z, yaw: Math.atan2(Math.sin(heading), Math.cos(heading)) };
  }
  return null;
}
