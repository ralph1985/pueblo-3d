import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from 'three';

export type V3 = [number, number, number];

// Aspecto de las superficies (ver aparejo.ts): muros del 1 al 6 (+10/+20 con esquinas de sillar),
// cubierta orientada de `marcoCubierta`, tejados y suelos desde el 101.
export const CUBIERTA = 7,
  TEJA_T = 101,
  CHAPA = 102,
  HORMIGON = 103,
  ASFALTO = 104,
  TIERRA = 105,
  BALDOSA = 106,
  LOSAS = 107,
  TABLAS = 108,
  LISO = 109,
  ENLOSADO = 110;

export class Malla {
  pos: number[] = [];
  col: number[] = [];
  asp: number[] = [];
  marco: { ox: number; oz: number; ux: number; uz: number; tipo: number; L: number; enPlanta?: boolean } | null = null;
  /** Aspecto calculado vértice a vértice (calles, aceras, remates); manda sobre `marco`. */
  aspecto: ((v: V3) => [number, number, number, number]) | null = null;
  private c = new Color();

  tri(a: V3, b: V3, c: V3, color: Color | string, hacia?: V3) {
    if (hacia) {
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2];
      const vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      if (nx * hacia[0] + ny * hacia[1] + nz * hacia[2] < 0) [b, c] = [c, b];
    }
    this.pos.push(...a, ...b, ...c);
    const k = typeof color === 'string' ? this.c.set(color) : color;
    for (let i = 0; i < 3; i++) this.col.push(k.r, k.g, k.b);
    const f = this.marco;
    for (const v of [a, b, c]) {
      if (this.aspecto) this.asp.push(...this.aspecto(v));
      else if (f) {
        const x = v[0] - f.ox,
          z = v[2] - f.oz;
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

  get triangulos() {
    return this.pos.length / 9;
  }

  /**
   * Búferes compactos para la GPU: color en 16 bits y normal en 8, ambos normalizados. Mientras se
   * dibuja siguen siendo listas, que los modelos municipales leen y recolocan.
   */
  geometria(): BufferGeometry {
    const { pos, col, asp } = this,
      n = pos.length / 3;
    const color = new Uint16Array(n * 4),
      normal = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) color[i * 4 + k] = Math.round(Math.min(1, Math.max(0, col[i * 3 + k])) * 65535);
      color[i * 4 + 3] = 65535;
    }
    for (let t = 0; t + 9 <= pos.length; t += 9) {
      const ux = pos[t + 3] - pos[t],
        uy = pos[t + 4] - pos[t + 1],
        uz = pos[t + 5] - pos[t + 2];
      const vx = pos[t + 6] - pos[t],
        vy = pos[t + 7] - pos[t + 1],
        vz = pos[t + 8] - pos[t + 2];
      const x = uy * vz - uz * vy,
        y = uz * vx - ux * vz,
        z = ux * vy - uy * vx;
      const l = 127 / (Math.hypot(x, y, z) || 1);
      for (let q = (t / 9) * 12, fin = q + 12; q < fin; q += 4) {
        normal[q] = Math.round(x * l);
        normal[q + 1] = Math.round(y * l);
        normal[q + 2] = Math.round(z * l);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new BufferAttribute(color, 4, true));
    g.setAttribute('normal', new BufferAttribute(normal, 4, true));
    if (asp.some((v, i) => i % 4 === 2 && v !== 0)) g.setAttribute('aspecto', new Float32BufferAttribute(asp, 4));
    g.computeBoundingSphere();
    return g;
  }
}

export function marcoPared(m: Malla, p: V3, q: V3, tipo: number) {
  const longitud = Math.hypot(q[0] - p[0], q[2] - p[2]);
  if (longitud < 0.01) {
    m.marco = null;
    return;
  }
  m.marco = { ox: p[0], oz: p[2], ux: (q[0] - p[0]) / longitud, uz: (q[2] - p[2]) / longitud, tipo, L: longitud };
}

export function marcoCubierta(m: Malla, x: number, z: number, gx: number, gz: number, ux = 1, uz = 0) {
  const pendiente = Math.hypot(gx, gz);
  m.marco = {
    ox: x,
    oz: z,
    ux: pendiente ? gz / pendiente : ux,
    uz: pendiente ? -gx / pendiente : uz,
    tipo: CUBIERTA,
    L: 0,
    enPlanta: true,
  };
}

export function matiz(base: string, t: number, f = 0.06, out = new Color()): Color {
  out.set(base);
  const k = 1 + (t * 2 - 1) * f;
  return out.setRGB(out.r * k, out.g * k, out.b * k);
}
