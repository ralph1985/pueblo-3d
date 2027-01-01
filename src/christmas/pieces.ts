// Christmas pieces shared by every town. They know nothing about any of them: everything is given in scene coordinates.
import { azar } from '../datos.ts';
import type { Malla, V3 } from '../mundo/malla.ts';
import { matiz } from '../mundo/malla.ts';
import { type Bulb, type Decor, WARM } from './contract.ts';

export const FIR = '#2f5a34',
  SNOW = '#eef3f8',
  RED_PAINT = '#c3211f',
  GOLD = '#d9a62e',
  CONE = '#6b4a30',
  WIRE = '#2b2a22';

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const distance = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** `n + 1` points from `a` to `b`, hanging `sag` meters in the middle. */
export const hang = (a: V3, b: V3, sag: number, n = 8): V3[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  });

/** Tube along a line. `radius` and `color` are asked for each ring and side; side 0 looks up. */
export function tube(
  m: Malla,
  line: V3[],
  radius: (ring: number, side: number) => number,
  color: (ring: number, side: number) => string,
  sides = 5,
) {
  const rings = line.map((p, i) => {
    const t = unit(add(line[Math.min(i + 1, line.length - 1)], line[Math.max(i - 1, 0)], -1));
    const side = unit(Math.abs(t[1]) > 0.95 ? cross(t, [1, 0, 0]) : cross(t, [0, 1, 0]));
    const up = cross(side, t);
    return Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * Math.PI * 2,
        r = radius(i, k);
      return add(add(p, up, Math.cos(a) * r), side, Math.sin(a) * r);
    });
  });
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < sides; k++) {
      const q = (k + 1) % sides,
        [a, b, c, d] = [rings[i][k], rings[i][q], rings[i + 1][q], rings[i + 1][k]];
      const middle = add(add(a, c), add(line[i], line[i + 1]), -1);
      m.quad(a, b, c, d, color(i, k), middle);
    }
}

/** Low-poly ball: an octahedron split once, 32 triangles. `small`: the bare octahedron, 8. */
function ball(m: Malla, p: V3, r: number, color: string, small = false, stretch = 1) {
  const at = (v: V3): V3 => [p[0] + v[0] * r, p[1] + v[1] * r * stretch, p[2] + v[2] * r];
  for (const x of [1, -1])
    for (const y of [1, -1])
      for (const z of [1, -1]) {
        const a: V3 = [x, 0, 0],
          b: V3 = [0, y, 0],
          c: V3 = [0, 0, z];
        const face = (u: V3, v: V3, w: V3) => {
          const n = add(add(u, v), w);
          m.tri(at(u), at(v), at(w), matiz(color, 0.5 + 0.5 * unit(n)[1], 0.14), n);
        };
        if (small) face(a, b, c);
        else {
          const ab = unit(add(a, b)),
            bc = unit(add(b, c)),
            ca = unit(add(c, a));
          face(a, ab, ca);
          face(ab, b, bc);
          face(ca, bc, c);
          face(ab, bc, ca);
        }
      }
}

/** Bauble hanging from `p` on a thread. */
export function bauble(d: Decor, p: V3, r = 0.16, color = RED_PAINT, thread = 0.25) {
  tube(
    d.m,
    [p, add(p, [0, -thread, 0])],
    () => 0.008,
    () => WIRE,
    3,
  );
  ball(d.m, add(p, [0, -thread - r, 0]), r, color);
  ball(d.m, add(p, [0, -thread, 0]), r * 0.28, GOLD, true);
}

/** Pine cone hanging from `p`, with a little snow on its scales. */
export function pineCone(d: Decor, p: V3, r = 0.13, thread = 0.2) {
  tube(
    d.m,
    [p, add(p, [0, -thread, 0])],
    () => 0.008,
    () => WIRE,
    3,
  );
  const rings = [0.35, 0.8, 1, 0.9, 0.6, 0.15];
  tube(
    d.m,
    rings.map((_, i): V3 => [p[0], p[1] - thread - i * r * 0.5, p[2]]),
    (i, k) => r * rings[i] * ((i + k) % 2 ? 0.72 : 1),
    (i, k) => (azar(i * 7 + k * 3 + p[0]) > 0.75 ? SNOW : matiz(CONE, azar(i + k * 5), 0.25).getStyle()),
    6,
  );
}

/** Cable with a bulb every `step` meters. */
export function lightString(d: Decor, line: V3[], step = 0.35, bulbs: readonly Bulb[] = [WARM]) {
  tube(
    d.m,
    line,
    () => 0.012,
    () => WIRE,
    3,
  );
  let ahead = step / 2,
    n = d.lights.length / 4;
  for (let i = 0; i + 1 < line.length; i++) {
    const l = distance(line[i], line[i + 1]);
    for (; ahead < l; ahead += step) {
      const p = add(line[i], add(line[i + 1], line[i], -1), ahead / l);
      d.lights.push(p[0], p[1] - 0.03, p[2], bulbs[n++ % bulbs.length]);
    }
    ahead -= l;
  }
}

/** Fir garland along a line, with berries and, if asked, snow on top and bulbs. */
export function garland(
  d: Decor,
  line: V3[],
  { r = 0.1, snow = true, bulbs = 0.3 }: { r?: number; snow?: boolean; bulbs?: number } = {},
) {
  const seed = line[0][0] + line[0][2];
  tube(
    d.m,
    line,
    (i, k) => r * (0.7 + azar(i * 5.3 + k * 2.1 + seed) * 0.6),
    (i, k) =>
      snow && (k === 0 || k === 4) && azar(i * 3.7 + seed) > 0.25
        ? SNOW
        : matiz(FIR, azar(i * 9 + k + seed), 0.3).getStyle(),
  );
  line.forEach((p, i) => {
    if (i % 2) ball(d.m, add(p, [0, -r * 0.9, 0]), r * 0.35, RED_PAINT, true);
  });
  if (bulbs)
    lightString(
      d,
      line.map((p): V3 => add(p, [0, -r * 0.5, 0])),
      bulbs,
    );
}

/** Wreath with a red bow on a wall. `out` is the horizontal normal of the wall, towards the street. */
export function wreath(d: Decor, center: V3, out: [number, number], radius = 0.4) {
  const n: V3 = [out[0], 0, out[1]],
    side: V3 = [-out[1], 0, out[0]];
  const on = (s: number, y: number, far = 0.08): V3 => add(add(add(center, side, s), [0, y, 0]), n, far);
  const ring = Array.from({ length: 15 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return on(Math.sin(a) * radius, Math.cos(a) * radius);
  });
  garland(d, ring, { r: radius * 0.24, snow: false, bulbs: radius * 0.6 });
  const b = radius * 0.42,
    top = radius * 0.8,
    far = 0.1 + radius * 0.26;
  for (const s of [1, -1]) {
    d.m.quad(
      on(0, top, far),
      on(s * b, top + b * 0.55, far),
      on(s * b * 1.15, top, far),
      on(s * b, top - b * 0.5, far),
      RED_PAINT,
      n,
    );
    d.m.quad(
      on(0, top, far),
      on(s * b * 0.25, top, far),
      on(s * b * 0.8, top - b * 1.7, far),
      on(s * b * 0.35, top - b * 1.8, far),
      '#a51a1a',
      n,
    );
  }
  ball(d.m, on(0, top, far), b * 0.22, '#d8302c', true);
}

/** Five-pointed star facing `out`, with a bulb at each point. */
export function star(d: Decor, center: V3, out: [number, number], radius = 0.35, color = GOLD) {
  const side: V3 = [-out[1], 0, out[0]],
    n: V3 = [out[0], 0, out[1]];
  const at = (i: number): V3 => {
    const a = (i / 10) * Math.PI * 2,
      r = i % 2 ? radius * 0.42 : radius;
    return add(add(center, side, Math.sin(a) * r), [0, Math.cos(a) * r, 0]);
  };
  for (let i = 0; i < 10; i++)
    for (const s of [1, -1]) {
      const face: V3 = [n[0] * s, 0, n[2] * s];
      d.m.tri(at(i), at(i + 1), add(center, face, radius * 0.16), matiz(color, i % 2, 0.15), face);
    }
  for (let i = 0; i < 10; i += 2) d.lights.push(...at(i), WARM);
}

/**
 * Lights spiralling up a tree already in the scene, with baubles and cones hanging from them. `radius` gives the
 * distance from the axis at each height and angle, so that the string rests on the foliage.
 */
export function dressTree(
  d: Decor,
  base: V3,
  { from, to, turns, every = 0.35 }: { from: number; to: number; turns: number; every?: number },
  radius: (y: number, angle: number) => number,
) {
  const n = Math.ceil(turns * 18);
  const line = Array.from({ length: n + 1 }, (_, i): V3 => {
    const a = (i / 18) * Math.PI * 2,
      y = from + ((to - from) * i) / n,
      r = radius(y, a) + 0.05;
    return [base[0] + Math.cos(a) * r, base[1] + y, base[2] + Math.sin(a) * r];
  });
  lightString(d, line, every);
  // Seven per turn, so that the next turn does not repeat the column.
  for (let i = 3, k = 0; i < n - 2; i += 5, k++) {
    const size = 0.7 + 0.3 * (1 - i / n);
    if (k % 3 === 2) pineCone(d, line[i], 0.15 * size);
    else bauble(d, line[i], 0.19 * size, k % 3 ? GOLD : RED_PAINT);
  }
}

/** Full Christmas tree: tiers of branches with snow, lights, baubles and a star. It blocks the way. */
export function christmasTree(d: Decor, [x, y, z]: V3, height: number, out: [number, number] = [0, 1]) {
  const tiers = Math.max(3, Math.round(height / 1.1)),
    sides = 11,
    trunk = height * 0.1,
    wide = height * 0.3;
  const spread = (h: number) => wide * (1 - (h - trunk) / (height - trunk));
  tube(
    d.m,
    [
      [x, y - 0.2, z],
      [x, y + trunk + 0.3, z],
    ],
    () => height * 0.025,
    () => '#5b4430',
    6,
  );
  for (let t = 0; t < tiers; t++) {
    const y0 = trunk + ((height - trunk) * t) / tiers,
      y1 = Math.min(height, y0 + ((height - trunk) / tiers) * 1.45);
    const edge = (i: number): V3 => {
      const a = ((i % sides) / sides) * Math.PI * 2 + t * 0.7,
        r = spread(y0) * (0.9 + azar((i % sides) * 3.1 + t * 7.7 + x) * 0.22);
      return [x + Math.cos(a) * r, y + y0 - r * 0.08, z + Math.sin(a) * r];
    };
    const top: V3 = [x, y + y1, z];
    for (let i = 0; i < sides; i++) {
      const a = edge(i),
        b = edge(i + 1),
        o: V3 = [(a[0] + b[0]) / 2 - x, 0.4, (a[2] + b[2]) / 2 - z];
      const white = azar(i * 5.9 + t * 3.3 + z) > 0.62;
      const p = add(a, add(top, a, -1), 0.35),
        q = add(b, add(top, b, -1), 0.35);
      d.m.quad(a, b, q, p, matiz(FIR, azar(i + t * 11), 0.28), o);
      d.m.tri(p, q, top, white ? SNOW : matiz(FIR, azar(i * 3 + t), 0.28), o);
      d.m.tri(a, b, [x, a[1] + 0.05, z], '#1f3d24', [0, -1, 0]);
    }
  }
  dressTree(
    d,
    [x, y, z],
    { from: trunk + 0.2, to: height * 0.93, turns: tiers * 1.1, every: 0.28 },
    (h) => spread(h) * 1.02,
  );
  star(d, [x, y + height + height * 0.05, z], out, height * 0.07);
  const r = Math.min(0.9, wide * 0.5);
  d.segments.push(
    [x - r, z - r, x + r, z - r],
    [x + r, z - r, x + r, z + r],
    [x + r, z + r, x - r, z + r],
    [x - r, z + r, x - r, z - r],
  );
}
