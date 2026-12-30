import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import { azar } from '../datos.ts';

// Copas de varias masas irregulares, con flecos, adaptadas de la versión 2 de Pueblo 3D,
// © noentiendox (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

export type Forma = {
  copa: [number, number, number];
  alturaCopa: number;
  tronco: number;
  verde: string;
  escala: number;
  viento: number;
  /** Dos variantes de masas dentro del elipsoide de la copa: [x, y, z, radio a lo ancho, radio a lo alto]. */
  masas: [Masa[], Masa[]];
};
type Masa = [number, number, number, number, number];

// Las primeras tres de cada lista son las grandes: de lejos solo se dibujan ellas.
const REDONDA: [Masa[], Masa[]] = [
  [
    [0, 0, 0, 0.72, 0.8],
    [0.44, -0.2, 0.18, 0.54, 0.54],
    [-0.42, -0.1, 0.24, 0.56, 0.58],
    [-0.08, -0.18, -0.48, 0.52, 0.54],
    [0.12, 0.5, 0.06, 0.5, 0.5],
  ],
  [
    [-0.14, -0.05, 0.08, 0.7, 0.76],
    [0.4, 0.16, -0.14, 0.58, 0.62],
    [0.02, 0.48, 0.12, 0.54, 0.52],
    [-0.46, -0.3, -0.2, 0.5, 0.5],
    [0.24, -0.34, 0.46, 0.48, 0.48],
  ],
];
const ALTA: [Masa[], Masa[]] = [
  [
    [0, -0.4, 0, 0.82, 0.48],
    [0.08, 0.12, 0.04, 0.94, 0.46],
    [0.02, 0.6, 0.02, 0.66, 0.4],
    [-0.08, -0.62, -0.06, 0.66, 0.32],
    [0, 0.82, 0, 0.38, 0.22],
  ],
  [
    [0.08, -0.46, 0, 0.86, 0.46],
    [-0.1, 0.08, 0.06, 0.9, 0.46],
    [0.04, 0.58, -0.04, 0.68, 0.42],
    [-0.06, -0.68, 0, 0.6, 0.3],
    [-0.02, 0.8, 0.02, 0.4, 0.22],
  ],
];
const HUSO: [Masa[], Masa[]] = [
  [
    [0, -0.46, 0, 0.92, 0.5],
    [0.03, 0.08, 0.02, 0.92, 0.5],
    [0, 0.6, 0, 0.6, 0.42],
    [-0.02, -0.66, 0, 0.7, 0.3],
  ],
  [
    [0, -0.44, 0, 0.96, 0.52],
    [-0.04, 0.12, 0, 0.86, 0.5],
    [0.02, 0.62, 0.02, 0.54, 0.4],
    [0, -0.68, 0, 0.68, 0.28],
  ],
];

export const FORMAS: Forma[] = [
  { copa: [1, 0.85, 1], alturaCopa: 1.55, tronco: 1.2, verde: '#6f8a43', escala: 1, viento: 0.035, masas: REDONDA },
  { copa: [1.1, 0.6, 1.1], alturaCopa: 2.6, tronco: 2.3, verde: '#4f6a36', escala: 1.6, viento: 0.03, masas: REDONDA },
  { copa: [0.62, 2.4, 0.62], alturaCopa: 2.9, tronco: 1.0, verde: '#8aa04e', escala: 2, viento: 0.055, masas: ALTA },
  { copa: [0.55, 2.7, 0.55], alturaCopa: 2.7, tronco: 0.4, verde: '#3d5a31', escala: 2.1, viento: 0.022, masas: HUSO },
  {
    copa: [1.15, 0.85, 1.15],
    alturaCopa: 1.1,
    tronco: 0.9,
    verde: '#4c6634',
    escala: 1.5,
    viento: 0.025,
    masas: REDONDA,
  },
];

/** Nivel de detalle de un árbol. */
export const CERCA = 0,
  LEJOS = 1,
  SIMPLE = 2;

/** Ruido entero y rápido, 0–1: `azar` pasa por texto y aquí se llama miles de veces. */
export function dado(a: number, b = 0, c = 0): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

type P = [number, number, number];

/** Árbol de radio de copa 1 con el pie en el origen. `viento`: cuánto se mueve cada vértice. */
export function geometriaArbol(f: Forma, variante: number, nivel: number): BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    vi: number[] = [];
  const [rx, ry, rz] = f.copa,
    centro = f.alturaCopa + ry * 0.4,
    pie = centro - ry;
  const vertice = (p: P, n: P, c: Color, k: number) => {
    pos.push(...p);
    const l = Math.hypot(...n) || 1;
    nor.push(n[0] / l, n[1] / l, n[2] / l);
    col.push(c.r * k, c.g * k, c.b * k);
    vi.push(f.viento * Math.min(1, Math.max(0, (p[1] - pie * 0.5) / (centro + ry - pie * 0.5))) ** 1.4);
  };

  const masas: Masa[] =
    nivel === SIMPLE ? [[0, 0, 0, 1, 1]] : nivel === LEJOS ? f.masas[variante].slice(0, 3) : f.masas[variante];
  const gordo = nivel === LEJOS ? 1.14 : 1;
  const ico = new IcosahedronGeometry(1, nivel === CERCA ? 1 : 0).getAttribute('position').array;
  const verde = new Color(f.verde);
  masas.forEach(([mx, my, mz, ancho, alto], m) => {
    const punto = (i: number): P => {
      const x = ico[i],
        y = ico[i + 1],
        z = ico[i + 2];
      const k =
        gordo *
        (nivel === SIMPLE
          ? 1
          : 1 +
            (dado(Math.round(x * 500), Math.round(y * 500) + variante * 7919, Math.round(z * 500) + m * 31) - 0.5) *
              0.36);
      return [mx + x * ancho * k, my + y * alto * k, mz + z * ancho * k];
    };
    // Normales de la copa entera mezcladas con las de la masa: sombra suave, sin facetas.
    const normal = (p: P): P => [
      ((p[0] - mx) / ancho + p[0]) / rx,
      ((p[1] - my) / alto + p[1]) / ry + 0.25,
      ((p[2] - mz) / ancho + p[2]) / rz,
    ];
    const mundo = (p: P): P => [p[0] * rx, centro + p[1] * ry, p[2] * rz];
    for (let i = 0; i < ico.length; i += 9) {
      const t = [punto(i), punto(i + 3), punto(i + 6)];
      const c: P = [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3) as P;
      // Las caras que quedan dentro de otra masa no se ven.
      if (
        masas.some(
          (o, j) =>
            j !== m && ((c[0] - o[0]) / o[3]) ** 2 + ((c[1] - o[1]) / o[4]) ** 2 + ((c[2] - o[2]) / o[3]) ** 2 < 0.62,
        )
      )
        continue;
      const luz = (0.82 + 0.3 * c[1]) * (0.86 + 0.28 * dado(i, m, variante));
      for (const p of t) vertice(mundo(p), normal(p), verde, luz);
      if (nivel !== CERCA || dado(i, m + 57, variante) > 0.3) continue;
      // Un pico de hojas hacia fuera, por las dos caras, para que el borde no sea una bola.
      const d = (s: number) => (dado(i, m + s, variante) - 0.5) * 0.28;
      const punta: P = [
        c[0] + (c[0] - mx) * 0.24 + d(91),
        c[1] + (c[1] - my) * 0.24 + d(92),
        c[2] + (c[2] - mz) * 0.24 + d(93),
      ];
      const a: P = [(t[0][0] + c[0]) / 2, (t[0][1] + c[1]) / 2, (t[0][2] + c[2]) / 2];
      const b: P = [(t[1][0] + c[0]) / 2, (t[1][1] + c[1]) / 2, (t[1][2] + c[2]) / 2];
      for (const cara of [
        [a, b, punta],
        [b, a, punta],
      ])
        for (const p of cara) vertice(mundo(p), normal(p), verde, luz * 1.12);
    }
  });

  const corteza = new Color('#6b5443');
  /** Prisma que se estrecha de `a` a `b`. */
  const palo = (a: P, b: P, ra: number, rb: number, lados: number) => {
    for (let i = 0; i < lados; i++) {
      const p = (o: P, r: number, k: number): [P, P] => {
        const t = (k / lados) * Math.PI * 2,
          n: P = [Math.cos(t), 0, -Math.sin(t)];
        return [[o[0] + n[0] * r, o[1], o[2] + n[2] * r], n];
      };
      const q = [p(a, ra, i), p(a, ra, i + 1), p(b, rb, i + 1), p(b, rb, i)];
      for (const k of [0, 1, 2, 0, 2, 3]) vertice(q[k][0], q[k][1], corteza, 1);
    }
  };
  const horca = f.tronco + 0.4;
  palo([0, -0.2, 0], [0, horca, 0], 0.13, 0.08, nivel === CERCA ? 5 : 3);
  if (nivel === CERCA && f.tronco >= 0.9)
    for (const s of [-1, 1])
      palo([0, horca - 0.45, 0], [s * rx * 0.4, centro - ry * 0.1, s * rz * 0.15], 0.065, 0.03, 4);

  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('viento', new Float32BufferAttribute(vi, 1));
  g.computeBoundingSphere();
  return g;
}

/** Copas como elipsoides, para los choques del dron. */
export function copas(arboles: number[][], suelo: (x: number, z: number) => number) {
  return arboles.map(([x, z, r, t]) => {
    const f = FORMAS[t] ?? FORMAS[0];
    const esc = (r / 1.6) * f.escala,
      alto = esc * (0.85 + azar(x * 31 + z) * 0.35);
    return {
      x,
      z,
      y: suelo(x, z) + (f.alturaCopa + f.copa[1] * 0.4) * alto,
      rh: f.copa[0] * esc * 0.85,
      rv: f.copa[1] * alto * 0.85,
    };
  });
}
