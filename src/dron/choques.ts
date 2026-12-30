import { Triangle, Vector3 } from 'three';

const CELDA = 4;
const clave = (i: number, j: number) => (i + 8192) * 16384 + (j + 8192);

/** Índice en planta de triángulos (posiciones sin indexar) para chocar una esfera en 3D. */
export class Obstaculos {
  private celdas = new Map<number, number[]>();
  private pos: Float32Array;

  constructor(mallas: ArrayLike<number>[]) {
    this.pos = new Float32Array(mallas.reduce((n, m) => n + m.length, 0));
    let base = 0;
    for (const m of mallas) {
      this.pos.set(m, base);
      base += m.length;
    }
    const p = this.pos;
    for (let t = 0; t < p.length; t += 9) {
      const i0 = Math.floor(Math.min(p[t], p[t + 3], p[t + 6]) / CELDA),
        i1 = Math.floor(Math.max(p[t], p[t + 3], p[t + 6]) / CELDA);
      const j0 = Math.floor(Math.min(p[t + 2], p[t + 5], p[t + 8]) / CELDA),
        j1 = Math.floor(Math.max(p[t + 2], p[t + 5], p[t + 8]) / CELDA);
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const k = clave(i, j),
            l = this.celdas.get(k);
          if (l) l.push(t);
          else this.celdas.set(k, [t]);
        }
    }
  }

  /** Saca `centro` de la geometría y devuelve la normal del contacto, o null si no toca nada. */
  expulsar(centro: Vector3, radio: number): Vector3 | null {
    const p = this.pos;
    let tocado = false;
    normal.set(0, 0, 0);
    const i0 = Math.floor((centro.x - radio) / CELDA),
      i1 = Math.floor((centro.x + radio) / CELDA);
    const j0 = Math.floor((centro.z - radio) / CELDA),
      j1 = Math.floor((centro.z + radio) / CELDA);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        for (const t of this.celdas.get(clave(i, j)) ?? []) {
          if (
            Math.min(p[t + 1], p[t + 4], p[t + 7]) > centro.y + radio ||
            Math.max(p[t + 1], p[t + 4], p[t + 7]) < centro.y - radio
          )
            continue;
          tri.a.fromArray(p, t);
          tri.b.fromArray(p, t + 3);
          tri.c.fromArray(p, t + 6);
          tri.closestPointToPoint(centro, cerca);
          fuera.subVectors(centro, cerca);
          const d = fuera.length();
          if (d >= radio || d < 1e-6) continue;
          fuera.divideScalar(d);
          centro.addScaledVector(fuera, radio - d);
          normal.add(fuera);
          tocado = true;
        }
      }
    return tocado ? normal.normalize() : null;
  }
}

const tri = new Triangle(),
  cerca = new Vector3(),
  fuera = new Vector3(),
  normal = new Vector3();

export type Elipsoide = { x: number; y: number; z: number; rh: number; rv: number };

/** Igual que `expulsar`, para las copas de los árboles. */
export function expulsarCopa(centro: Vector3, radio: number, e: Elipsoide): Vector3 | null {
  const a = e.rh + radio,
    b = e.rv + radio;
  const dx = (centro.x - e.x) / a,
    dy = (centro.y - e.y) / b,
    dz = (centro.z - e.z) / a;
  const d = Math.hypot(dx, dy, dz);
  if (d >= 1 || d < 1e-6) return null;
  centro.set(e.x + (dx / d) * a, e.y + (dy / d) * b, e.z + (dz / d) * a);
  return normal.set(dx / a, dy / b, dz / a).normalize();
}
