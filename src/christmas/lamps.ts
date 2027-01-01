// What every town gets: its street lamps dressed up. Lamps only give a position, so nothing here needs to know
// which way they face.
import type { Datos } from '../datos.ts';
import type { Farol } from '../mundo/luces.ts';
import type { V3 } from '../mundo/malla.ts';
import { type Decor, WARM } from './contract.ts';
import { garland, RED_PAINT } from './pieces.ts';

/** Each lamp takes under 150 triangles: this keeps the whole set under 60,000. */
export const MAX_LAMPS = 400;

export function dressLamps(d: Decor, lamps: Farol[], data: Pick<Datos, 'mobiliario'>) {
  const poles = (data.mobiliario ?? []).filter((p) => p.t === 'farola_pie' || p.t === 'farola_pie_muro');
  const step = Math.max(1, lamps.length / MAX_LAMPS);
  for (let n = 0; n < lamps.length; n += step) {
    const [x, y, z] = lamps[Math.floor(n)];
    const pole = poles.find((p) => Math.hypot(p.x - x, p.z - z) < 1.6);
    if (pole) {
      // The lamp hangs from an arm: the garland winds up the post itself.
      const line = Array.from({ length: 11 }, (_, i): V3 => {
        const a = (i / 8) * Math.PI * 2;
        return [pole.x + Math.cos(a) * 0.18, y - 3.2 + i * 0.12, pole.z + Math.sin(a) * 0.18];
      });
      garland(d, line, { r: 0.045, snow: false, bulbs: 0 });
      for (let i = 1; i < line.length; i += 2) d.lights.push(...line[i], WARM);
      continue;
    }
    // A small wreath around the bottom of the lantern, with a red bow hanging under it.
    const ring = Array.from({ length: 9 }, (_, i): V3 => {
      const a = (i / 8) * Math.PI * 2;
      return [x + Math.cos(a) * 0.18, y - 0.16, z + Math.sin(a) * 0.18];
    });
    garland(d, ring, { r: 0.06, snow: false, bulbs: 0 });
    for (let i = 0; i < 8; i += 2) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      d.lights.push(x + Math.cos(a) * 0.23, y - 0.2, z + Math.sin(a) * 0.23, WARM);
    }
    const knot: V3 = [x, y - 0.22, z];
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
    ]) {
      const at = (s: number, drop: number): V3 => [x + dx * s, knot[1] - drop, z + dz * s];
      for (const s of [1, -1]) {
        d.m.tri(knot, at(s * 0.17, -0.07), at(s * 0.17, 0.07), RED_PAINT);
        d.m.tri(knot, at(s * 0.13, 0.27), at(s * 0.04, 0.3), '#a51a1a');
      }
    }
  }
}
