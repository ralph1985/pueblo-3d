export type Segmento = [number, number, number, number];

/** La arista entera o, si tiene un hueco de paso entre `s0` y `s1`, los dos tramos que quedan a sus lados. */
export function segmentosDeArista(
  segmentos: Segmento[],
  p: [number, number],
  q: [number, number],
  ux: number,
  uz: number,
  hq: { s0: number; s1: number } | null,
) {
  if (hq)
    segmentos.push(
      [p[0], p[1], p[0] + ux * hq.s0, p[1] + uz * hq.s0],
      [p[0] + ux * hq.s1, p[1] + uz * hq.s1, q[0], q[1]],
    );
  else segmentos.push([p[0], p[1], q[0], q[1]]);
}

const CELDA = 8;

export class Paredes {
  private celdas = new Map<number, Segmento[]>();

  constructor(segs: Segmento[]) {
    this.poner(segs);
  }

  /** Cambia unos segmentos, los mismos objetos que se pusieron, por otros. */
  sustituir(viejos: Segmento[], nuevos: Segmento[]) {
    const fuera = new Set(viejos);
    for (const [k, l] of this.celdas)
      this.celdas.set(
        k,
        l.filter((s) => !fuera.has(s)),
      );
    this.poner(nuevos);
  }

  private poner(segs: Segmento[]) {
    for (const s of segs) {
      const i0 = Math.floor(Math.min(s[0], s[2]) / CELDA),
        i1 = Math.floor(Math.max(s[0], s[2]) / CELDA);
      const j0 = Math.floor(Math.min(s[1], s[3]) / CELDA),
        j1 = Math.floor(Math.max(s[1], s[3]) / CELDA);
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const k = clave(i, j);
          const l = this.celdas.get(k);
          if (l) l.push(s);
          else this.celdas.set(k, [s]);
        }
    }
  }

  private cerca(x: number, z: number): Set<Segmento> {
    const r = new Set<Segmento>();
    const i = Math.floor(x / CELDA),
      j = Math.floor(z / CELDA);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++) this.celdas.get(clave(a, b))?.forEach((s) => r.add(s));
    return r;
  }

  mover(x: number, z: number, dx: number, dz: number, radio: number): [number, number] {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radio * 0.5)));
    for (let p = 0; p < n; p++) {
      x += dx / n;
      z += dz / n;
      for (let it = 0; it < 3; it++) {
        let movido = false;
        for (const s of this.cerca(x, z)) {
          const [ax, az, bx, bz] = s;
          const ux = bx - ax,
            uz = bz - az,
            l2 = ux * ux + uz * uz;
          const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2)) : 0;
          const cx = ax + ux * t,
            cz = az + uz * t;
          const ex = x - cx,
            ez = z - cz,
            dist = Math.hypot(ex, ez);
          if (dist >= radio) continue;
          if (dist < 1e-6) continue;
          x = cx + (ex / dist) * radio;
          z = cz + (ez / dist) * radio;
          movido = true;
        }
        if (!movido) break;
      }
    }
    return [x, z];
  }
}

const clave = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096);
