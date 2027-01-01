import { azar } from '../datos.ts';
import type { V3 } from '../mundo/malla.ts';
import { matiz } from '../mundo/malla.ts';
import type { Decor } from './contract.ts';
import { SNOW } from './pieces.ts';

type Point = [number, number];
type Glyph = { width: number; strokes: Point[][] };

// Strokes in capital heights, from the baseline. A repeated point is a sharp corner.
// prettier-ignore
const GLYPHS: Record<string, Glyph> = {
  f: { width: 0.46, strokes: [[[0.5, 0.9], [0.42, 1], [0.29, 0.93], [0.23, 0.65], [0.2, 0.2], [0.15, -0.2], [0.06, -0.4], [0, -0.3]], [[0.02, 0.5], [0.42, 0.53]]] },
  e: { width: 0.42, strokes: [[[0.03, 0.25], [0.2, 0.29], [0.35, 0.4], [0.31, 0.53], [0.18, 0.54], [0.07, 0.42], [0.04, 0.21], [0.12, 0.04], [0.27, 0.01], [0.42, 0.12]]] },
  l: { width: 0.34, strokes: [[[0, 0.14], [0.18, 0.45], [0.29, 0.8], [0.26, 1], [0.16, 0.96], [0.1, 0.65], [0.09, 0.25], [0.15, 0.03], [0.32, 0.09]]] },
  i: { width: 0.28, strokes: [[[0.02, 0.4], [0.14, 0.55], [0.14, 0.55], [0.09, 0.2], [0.13, 0.02], [0.28, 0.1]], [[0.17, 0.76], [0.19, 0.82]]] },
  z: { width: 0.44, strokes: [[[0.05, 0.47], [0.16, 0.55], [0.42, 0.52], [0.42, 0.52], [0.05, 0.03], [0.05, 0.03], [0.22, 0.07], [0.42, 0]]] },
  0: { width: 0.54, strokes: [[[0.28, 1], [0.08, 0.82], [0.03, 0.5], [0.08, 0.17], [0.27, 0], [0.46, 0.17], [0.52, 0.5], [0.47, 0.83], [0.28, 1]]] },
  1: { width: 0.4, strokes: [[[0.06, 0.75], [0.3, 1], [0.3, 1], [0.27, 0]]] },
  2: { width: 0.54, strokes: [[[0.06, 0.77], [0.18, 0.97], [0.38, 0.98], [0.49, 0.8], [0.4, 0.56], [0.2, 0.3], [0.04, 0.02], [0.04, 0.02], [0.27, 0.06], [0.52, 0.01]]] },
  3: { width: 0.52, strokes: [[[0.07, 0.87], [0.27, 1], [0.45, 0.86], [0.39, 0.62], [0.2, 0.53], [0.2, 0.53], [0.43, 0.47], [0.5, 0.24], [0.3, 0.01], [0.04, 0.1]]] },
  4: { width: 0.56, strokes: [[[0.38, 1], [0.04, 0.32], [0.04, 0.32], [0.54, 0.34]], [[0.42, 0.66], [0.38, 0]]] },
  5: { width: 0.52, strokes: [[[0.48, 0.98], [0.14, 0.96], [0.14, 0.96], [0.09, 0.55], [0.09, 0.55], [0.3, 0.63], [0.48, 0.45], [0.45, 0.14], [0.24, 0], [0.04, 0.08]]] },
  6: { width: 0.52, strokes: [[[0.43, 0.97], [0.2, 0.78], [0.07, 0.45], [0.08, 0.16], [0.27, 0], [0.46, 0.13], [0.47, 0.38], [0.3, 0.5], [0.1, 0.36]]] },
  7: { width: 0.52, strokes: [[[0.04, 0.94], [0.26, 0.99], [0.52, 0.96], [0.52, 0.96], [0.3, 0.52], [0.18, 0]]] },
  8: { width: 0.54, strokes: [[[0.28, 0.54], [0.11, 0.69], [0.12, 0.9], [0.28, 1], [0.45, 0.9], [0.45, 0.7], [0.28, 0.54], [0.07, 0.35], [0.08, 0.12], [0.28, 0], [0.48, 0.12], [0.49, 0.35], [0.28, 0.54]]] },
  9: { width: 0.52, strokes: [[[0.46, 0.66], [0.28, 0.5], [0.08, 0.61], [0.09, 0.86], [0.28, 1], [0.46, 0.88], [0.47, 0.6], [0.37, 0.25], [0.19, 0]]] },
};
const GAP = 0.12,
  SPACE = 0.45,
  SLANT = 0.18;

/** Catmull-Rom through the points, one every `step` or so. Corners split the line. */
function smooth(points: Point[], step: number): Point[] {
  const parts: Point[][] = [[points[0]]];
  for (let i = 1; i < points.length; i++) {
    const p = points[i],
      q = points[i - 1];
    if (p[0] === q[0] && p[1] === q[1]) parts.push([p]);
    else parts[parts.length - 1].push(p);
  }
  const line: Point[] = [points[0]];
  for (const part of parts)
    for (let i = 0; i + 1 < part.length; i++) {
      const a = part[Math.max(0, i - 1)],
        b = part[i],
        c = part[i + 1],
        d = part[Math.min(part.length - 1, i + 2)];
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const at = (j: 0 | 1) =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
        line.push([at(0), at(1)]);
      }
    }
  return line;
}

/** The strokes of `text`, centered, in capital heights, and its width. Unknown characters are skipped. */
export function layoutText(text: string) {
  const strokes: Point[][] = [];
  let x = 0;
  for (const char of text.toLowerCase()) {
    if (char === ' ') {
      x += SPACE;
      continue;
    }
    const glyph = GLYPHS[char];
    if (!glyph) {
      console.warn(`Carácter sin trazo: ${char}`);
      continue;
    }
    for (const s of glyph.strokes) strokes.push(s.map(([px, py]): Point => [x + px + py * SLANT, py]));
    x += glyph.width + GAP;
  }
  const width = Math.max(0, x - GAP) + SLANT;
  return { width, strokes: strokes.map((s) => s.map(([px, py]): Point => [px - width / 2, py - 0.45])) };
}

// Half widths of the groove, in capital heights: bottom, crest of the raised snow and its foot.
const BOTTOM = 0.05,
  CREST = 0.095,
  FOOT = 0.15;

/**
 * Handwritten message in a patch of snow. `right` is the reading direction, unit and horizontal; `height` is that
 * of a capital letter, and `ground` the height of the surface to write on.
 */
export function snowWriting(
  decor: Decor,
  text: string,
  center: [number, number],
  right: [number, number],
  height: number,
  ground: (x: number, z: number) => number,
) {
  const { width, strokes } = layoutText(text);
  const m = decor.m,
    up: V3 = [0, 1, 0];
  // Local (u, v), in meters: u along the reading direction and v away from the reader.
  const world = (u: number, v: number): [number, number] => [
    center[0] + right[0] * u + right[1] * v,
    center[1] + right[1] * u - right[0] * v,
  ];

  const halfWide = (width / 2 + 1.15) * height,
    halfDeep = 1.6 * height;
  const columns = Math.max(8, Math.ceil((2 * halfWide) / Math.min(0.4, height * 0.3))),
    rows = Math.max(8, Math.ceil((2 * halfDeep) / Math.min(0.4, height * 0.3)));
  const noise = (a: number, seed: number) =>
    azar(Math.floor(a) + seed) * (1 - (a % 1)) + azar(Math.floor(a) + 1 + seed) * (a % 1);
  /** Half depth of the patch at column `i`, on each side: rounded at the ends and ragged. */
  const reach = (i: number, side: number) => {
    const t = (2 * i) / columns - 1;
    return halfDeep * Math.max(0.12, 1 - t ** 8) ** 0.4 * (0.84 + noise((i / columns) * 11, side * 37) * 0.2);
  };
  const grid = Array.from({ length: columns + 1 }, (_, i) =>
    Array.from({ length: rows + 1 }, (_, j): V3 => {
      const s = (2 * j) / rows - 1,
        end = i === 0 || i === columns,
        edge = end || j === 0 || j === rows;
      const u = (i / columns) * 2 * halfWide - halfWide + (end ? (noise(j * 0.7, i + 5) - 0.5) * height * 0.5 : 0);
      const [x, z] = world(u, s * reach(i, s < 0 ? 1 : 2));
      return [x, ground(x, z) + (edge ? 0.012 : 0.046), z];
    }),
  );
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++)
      m.quad(grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1], matiz(SNOW, azar(i * 7.3 + j), 0.025), up);

  // Plants would stick out of the snow: nothing grows within half a meter.
  decor.clear.push(
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].flatMap(([a, b]) => world(a * (halfWide + 0.5), b * (halfDeep + 0.5))),
  );

  // Height of the patch under a point of the writing.
  const surface = (u: number, v: number) => {
    const fi = Math.min(columns - 1e-6, Math.max(0, ((u + halfWide) / (2 * halfWide)) * columns)),
      i = Math.floor(fi),
      depth = reach(i, v < 0 ? 1 : 2) * (1 - (fi - i)) + reach(i + 1, v < 0 ? 1 : 2) * (fi - i),
      fj = Math.min(rows - 1e-6, Math.max(0, ((v / depth + 1) / 2) * rows)),
      j = Math.floor(fj);
    const a = grid[i][j],
      b = grid[i + 1][j],
      c = grid[i + 1][j + 1],
      d = grid[i][j + 1];
    // The same two triangles the patch is drawn with.
    const s = fi - i,
      t = fj - j;
    return s >= t ? a[1] + (b[1] - a[1]) * s + (c[1] - b[1]) * t : a[1] + (c[1] - d[1]) * s + (d[1] - a[1]) * t;
  };

  const lines = strokes.map((s) => smooth(s, 0.1).map(([u, v]): Point => [u * height, v * height]));
  /** Whether a point of a raised edge falls inside another groove: there it must not cover it. */
  const crosses = ([u, v]: Point, line: number, at: number) =>
    lines.some((l, k) =>
      l.some((p, i) => (k !== line || Math.abs(i - at) > 4) && Math.hypot(p[0] - u, p[1] - v) < BOTTOM * height),
    );
  lines.forEach((line, k) => {
    const sections = line.map((p, i) => {
      const a = line[Math.max(0, i - 1)],
        b = line[Math.min(line.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      // The stick enters and leaves the snow gently.
      const taper = i === 0 || i === line.length - 1 ? 0.65 : 1;
      return [-FOOT, -CREST, -BOTTOM, BOTTOM, CREST, FOOT].map((w, n): V3 => {
        const q: Point = [
          p[0] - ((b[1] - a[1]) / l) * w * height * taper,
          p[1] + ((b[0] - a[0]) / l) * w * height * taper,
        ];
        const lift = n === 0 || n === 5 ? 0.002 : n === 2 || n === 3 ? 0.013 : crosses(q, k, i) ? 0.008 : 0.038;
        const [x, z] = world(...q);
        return [x, surface(...q) + lift, z];
      });
    });
    const colors = [SNOW, '#b9c6da', '#8e9db3', '#c9d5e6', '#ffffff'];
    for (let i = 0; i + 1 < sections.length; i++)
      colors.forEach((color, n) =>
        m.quad(sections[i][n], sections[i + 1][n], sections[i + 1][n + 1], sections[i][n + 1], color, up),
      );
  });
}
