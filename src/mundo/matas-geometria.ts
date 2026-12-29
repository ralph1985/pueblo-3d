// Manojos de hierba y matas de hojas finas adaptados de la versión 2 de Pueblo 3D, © noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

import { BufferGeometry, Float32BufferAttribute } from 'three';
import { dado } from './arboles-geometria.ts';

type P = [number, number, number];

function geometria(pos: number[], nor: number[], col: number[], vi: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('viento', new Float32BufferAttribute(vi, 1));
  return g;
}

/** Un manojo de `briznas` de 1 m de alto, con la normal del suelo (se escala al plantarlo). */
export function manojo(briznas: number): BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    vi: number[] = [];
  for (let i = 0; i < briznas; i++) {
    const a = (i / briznas) * Math.PI * 2 + dado(i, 3),
      r = 0.05 + dado(i, 4) * 0.4,
      h = 0.6 + dado(i, 5) * 0.4;
    const abre = r + 0.05 + dado(i, 6) * 0.25,
      g = 0.03,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      k = 0.85 + dado(i, 7) * 0.3;
    pos.push(
      x - Math.sin(a) * g,
      0,
      z + Math.cos(a) * g,
      x + Math.sin(a) * g,
      0,
      z - Math.cos(a) * g,
      x + Math.cos(a) * abre,
      h,
      z + Math.sin(a) * abre,
    );
    col.push(0.78 * k, 0.78 * k, 0.74 * k, 0.78 * k, 0.78 * k, 0.74 * k, 1.35 * k, 1.35 * k, 1.25 * k);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    vi.push(0, 0, 0.12);
  }
  return geometria(pos, nor, col, vi);
}

/** Mata baja de monte (romero, tomillo, aliaga) de radio 1: hojas finas, casi todas de punta. */
export function mataMonte(hojas: number, gorda = 1): BufferGeometry {
  const pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    vi: number[] = [];
  const tri = (puntos: P[], luz: number) => {
    for (const [x, y, z] of puntos) {
      pos.push(x, y, z);
      // Normales de cúpula: la mata se sombrea como un volumen, no hoja a hoja.
      const l = Math.hypot(x, y + 0.45, z) || 1;
      nor.push(x / l, (y + 0.45) / l, z / l);
      col.push(luz, luz, luz * 0.96);
      vi.push(Math.max(0, y) * 0.04);
    }
  };
  // Corazón oscuro, para que no se vea a través.
  const lado = (k: number): P => [
    Math.cos((k / 5) * Math.PI * 2) * 0.55,
    -0.05,
    Math.sin((k / 5) * Math.PI * 2) * 0.55,
  ];
  for (let k = 0; k < 5; k++) tri([lado(k), [0, 0.46, 0], lado(k + 1)], 0.55);
  for (let k = 0; k < hojas; k++) {
    const a = k * 2.39996 + dado(k, 1) * 0.9,
      h = (k + 0.5) / hojas,
      q = Math.sqrt(1 - h * h * 0.98),
      ca = Math.cos(a),
      sa = Math.sin(a);
    const R = 0.36 + dado(k, 2) * 0.2,
      l = 0.3 + dado(k, 3) * 0.26,
      an = (0.06 + dado(k, 4) * 0.045) * gorda;
    const sale = 0.35 + dado(k, 6) * 0.55,
      f = (0.66 + 0.4 * h) * (0.8 + 0.4 * dado(k, 5));
    // Las de arriba se abren también hacia fuera, para que desde encima no se vea el corazón.
    const fuera = Math.max(q, 0.55) * l * sale,
      b: P = [ca * q * R, 0.06 + h * R, sa * q * R];
    const p: P = [b[0] + ca * fuera, b[1] + l * (1 - sale * 0.55), b[2] + sa * fuera];
    const w = (g: number): P => [
      b[0] * 0.45 + p[0] * 0.55 - sa * g,
      b[1] * 0.45 + p[1] * 0.55 + 0.02,
      b[2] * 0.45 + p[2] * 0.55 + ca * g,
    ];
    tri([b, p, w(an)], f);
    tri([b, w(-an), p], f * 0.86);
  }
  return geometria(pos, nor, col, vi);
}
