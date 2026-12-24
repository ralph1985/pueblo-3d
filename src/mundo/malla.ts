import { BufferGeometry, Color, Float32BufferAttribute } from 'three';

export type V3 = [number, number, number];

export class Malla {
  pos: number[] = [];
  col: number[] = [];
  asp: number[] = [];
  marco: { ox: number; oz: number; ux: number; uz: number; tipo: number; L: number; enPlanta?: boolean } | null = null;
  private c = new Color();

  tri(a: V3, b: V3, c: V3, color: Color | string, hacia?: V3) {
    if (hacia) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * hacia[0] + ny * hacia[1] + nz * hacia[2] < 0) [b, c] = [c, b];
    }
    this.pos.push(...a, ...b, ...c);
    const k = typeof color === 'string' ? this.c.set(color) : color;
    for (let i = 0; i < 3; i++) this.col.push(k.r, k.g, k.b);
    const f = this.marco;
    for (const v of [a, b, c]) {
      if (f) {
        const x = v[0] - f.ox, z = v[2] - f.oz;
        this.asp.push(x * f.ux + z * f.uz, f.enPlanta ? z * f.ux - x * f.uz : v[1], f.tipo, f.L);
      } else this.asp.push(0, 0, 0, 0);
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, color: Color | string, hacia?: V3) {
    this.tri(a, b, c, color, hacia);
    this.tri(a, c, d, color, hacia);
  }

  agregar(malla: Malla) {
    for (const k of ['pos', 'col', 'asp'] as const) {
      for (const v of malla[k]) this[k].push(v);
    }
  }

  get triangulos() { return this.pos.length / 9; }

  geometria(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    if (this.asp.some((v, i) => i % 4 === 2 && v !== 0)) g.setAttribute('aspecto', new Float32BufferAttribute(this.asp, 4));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

export function marcoPared(m: Malla, p: V3, q: V3, tipo: number) {
  const longitud = Math.hypot(q[0] - p[0], q[2] - p[2]);
  if (longitud < 0.01) { m.marco = null; return; }
  m.marco = { ox: p[0], oz: p[2], ux: (q[0] - p[0]) / longitud, uz: (q[2] - p[2]) / longitud, tipo, L: longitud };
}

export function marcoCubierta(m: Malla, x: number, z: number, gx: number, gz: number, ux = 1, uz = 0) {
  const pendiente = Math.hypot(gx, gz);
  m.marco = { ox: x, oz: z, ux: pendiente ? gz / pendiente : ux, uz: pendiente ? -gx / pendiente : uz,
    tipo: 7, L: 0, enPlanta: true };
}

export function matiz(base: string, t: number, f = 0.06, out = new Color()): Color {
  out.set(base);
  const k = 1 + (t * 2 - 1) * f;
  return out.setRGB(out.r * k, out.g * k, out.b * k);
}
