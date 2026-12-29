// Cubierta de la construcción procedural: forma, faldones, alero, cornisa y chimenea.
import { Color, ShapeUtils, Vector2 } from 'three';
import { dentro } from '../datos.ts';
import { CHAPA, Malla, TEJA_T, marcoCubierta, matiz, type V3 } from './malla.ts';
import type { Pared } from './pared.ts';

const CANTO = 0.18;
const TEJA = '#a8664c';
const MADERA = '#5a3d2b',
  LADRILLO = '#a85b3f',
  ENCALADO = '#f1ede6';
export const SILLAR_CLARO = '#cdb791';

const hsl = { h: 0, s: 0, l: 0 };
const cCanto = new Color();
export function tejado(foto: string | null, t: number, nave: boolean, out: Color) {
  out.set(foto ?? TEJA);
  out.getHSL(hsl);
  if (nave && hsl.s < 0.1) return matiz(foto!, t, 0.05, out);
  const deg = hsl.h * 360,
    lejos = deg > 70 && deg < 330;
  const h = foto && !lejos ? hsl.h + (18 / 360 - (deg >= 330 ? hsl.h - 1 : hsl.h)) * 0.7 : 18 / 360;
  out.setHSL(h + (t - 0.5) * 0.02, 0.36 + t * 0.12, Math.min(0.5, Math.max(0.3, hsl.l * 0.72)));
  return out;
}

type P2 = [number, number];

function cumbrera(ext: P2[]) {
  let mejor = { area: Infinity, ux: 1, uz: 0, v0: 0, v1: 0, u0: 0, u1: 0 };
  for (let k = 0; k < ext.length; k++) {
    const [ax, az] = ext[k],
      [bx, bz] = ext[(k + 1) % ext.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.5) continue;
    const ux = (bx - ax) / l,
      uz = (bz - az) / l;
    let u0 = Infinity,
      u1 = -Infinity,
      v0 = Infinity,
      v1 = -Infinity;
    for (const [x, z] of ext) {
      const u = x * ux + z * uz,
        v = -x * uz + z * ux;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const a = (u1 - u0) * (v1 - v0);
    if (a < mejor.area) mejor = { area: a, ux, uz, u0, u1, v0, v1 };
  }
  let tx = -mejor.uz,
    tz = mejor.ux,
    t0 = mejor.v0,
    t1 = mejor.v1;
  if (mejor.u1 - mejor.u0 < mejor.v1 - mejor.v0) {
    tx = mejor.ux;
    tz = mejor.uz;
    t0 = mejor.u0;
    t1 = mejor.u1;
  }
  const paralelo = tx === mejor.ux && tz === mejor.uz ? [-mejor.v1, -mejor.v0] : [mejor.u0, mejor.u1];
  return { tx, tz, centro: (t0 + t1) / 2, semi: Math.max(0.5, (t1 - t0) / 2), paralelo };
}

/** Planos de la cubierta: a dos aguas desde la cumbrera o a cuatro. Los muros suben hasta `alto`. */
export function formaCubierta(ext: P2[], nave: boolean, ale: number, cuatroAguas: boolean | undefined) {
  const k = cumbrera(ext);
  const pendienteTejado = nave ? 0.2 : 0.32;
  const sube = Math.min(k.semi * pendienteTejado, nave ? 2.5 : 3.2);
  const dist = (x: number, z: number) => x * k.tx + z * k.tz - k.centro;
  const planos = [(x: number, z: number) => 1 - dist(x, z) / k.semi, (x: number, z: number) => 1 + dist(x, z) / k.semi];
  if (cuatroAguas) {
    const along = (x: number, z: number) => x * k.tz - z * k.tx;
    const largo = k.paralelo[1] - k.paralelo[0];
    const faldon = Math.max(0.5, Math.min(k.semi, largo / 2));
    planos.push(
      (x, z) => (along(x, z) - k.paralelo[0]) / faldon,
      (x, z) => (k.paralelo[1] - along(x, z)) / faldon,
    );
  }
  const alto = (x: number, z: number) =>
    ale + sube * (cuatroAguas ? Math.min(...planos.map((f) => f(x, z))) : 1 - Math.abs(dist(x, z)) / k.semi);
  const dividirArista = (p: P2, q: P2): P2[][] => {
    if (!cuatroAguas) {
      const a = dist(...p),
        b = dist(...q);
      if (a * b >= 0) return [[p, q]];
      const t = a / (a - b),
        c: P2 = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
      return [
        [p, c],
        [c, q],
      ];
    }
    const cortes = [0, 1];
    planos.forEach((f, i) => {
      for (const g of planos.slice(i + 1)) {
        const a = f(...p) - g(...p),
          b = f(...q) - g(...q);
        if (a * b < 0) cortes.push(a / (a - b));
      }
    });
    const pts = [...new Set(cortes)]
      .sort((a, b) => a - b)
      .map((t): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    return pts.slice(1).map((q, i) => [pts[i], q]);
  };
  return { k, sube, cuatroAguas, dist, planos, alto, dividirArista };
}
export type FormaCubierta = ReturnType<typeof formaCubierta>;

/** Faldones y canto del alero, sobre la planta ensanchada con el vuelo. */
export function dibujarCubierta(
  m: Malla,
  ext: P2[],
  huecos: P2[][],
  forma: FormaCubierta,
  vuelo: number,
  nave: boolean,
  rnd: (k: string) => number,
  cTeja: Color,
) {
  const { k, cuatroAguas, dist, planos, alto, dividirArista } = forma;
  const ancho = ensanchar(ext, vuelo);
  const contorno = ancho.map(([x, z]) => new Vector2(x, z));
  const agujeros = huecos.map((h) => h.map(([x, z]) => new Vector2(x, z)));
  const todos = [...contorno, ...agujeros.flat()];
  // Teja árabe (o chapa en las naves grises) bajando desde la cumbrera; a cuatro aguas, según la
  // pendiente de cada paño.
  const chapa = nave && cTeja.getHSL(hsl).s < 0.12,
    lado0 = rnd('teja') * 3,
    rx = -k.tz,
    rz = k.tx;
  const marcoTejado = {
    ox: k.tx * k.centro - rx * lado0,
    oz: k.tz * k.centro - rz * lado0,
    ux: rx,
    uz: rz,
    tipo: chapa ? CHAPA : TEJA_T,
    L: 1,
    enPlanta: true,
  };
  for (const [i0, i1, i2] of ShapeUtils.triangulateShape(contorno, agujeros)) {
    const tri = [todos[i0], todos[i1], todos[i2]];
    const faldones = cuatroAguas
      ? planos.map((f) => planos.reduce((p, g) => (f === g ? p : cortar(p, (v) => g(v.x, v.y) - f(v.x, v.y))), tri))
      : [1, -1].map((lado) => cortar(tri, (v) => lado * dist(v.x, v.y)));
    for (const poli of faldones) {
      for (let n = 1; n + 1 < poli.length; n++) {
        const [a, b, c] = [poli[0], poli[n], poli[n + 1]].map((v): V3 => [v.x, alto(v.x, v.y), v.y]);
        if (cuatroAguas) {
          const ux = b[0] - a[0],
            uy = b[1] - a[1],
            uz = b[2] - a[2],
            vx = c[0] - a[0],
            vy = c[1] - a[1],
            vz = c[2] - a[2];
          const det = ux * vz - uz * vx || 1;
          marcoCubierta(m, 0, 0, (uy * vz - uz * vy) / det, (ux * vy - uy * vx) / det);
        } else m.marco = marcoTejado;
        m.tri(a, b, c, cTeja, [0, 1, 0]);
      }
    }
  }
  m.marco = null;
  cCanto.copy(cTeja).multiplyScalar(0.72);
  for (let a = 0; a < ancho.length; a++) {
    const p = ancho[a],
      q = ancho[(a + 1) % ancho.length];
    const trozos = dividirArista(p, q);
    const fuera: V3 = [q[1] - p[1], 0, -(q[0] - p[0])];
    for (const [u, w] of trozos) {
      const hu = alto(u[0], u[1]),
        hw = alto(w[0], w[1]);
      m.quad([u[0], hu - CANTO, u[1]], [w[0], hw - CANTO, w[1]], [w[0], hw, w[1]], [u[0], hu, u[1]], cCanto, fuera);
    }
  }
}

export function ponerChimenea(
  m: Malla,
  forma: FormaCubierta,
  cx: number,
  cz: number,
  planta: number[],
  rnd: (k: string) => number,
) {
  const { k, dist, alto } = forma;
  const rx = -k.tz,
    rz = k.tx,
    sh = (rnd('chs') - 0.5) * 3;
  const px = cx - k.tx * dist(cx, cz) + rx * sh,
    pz = cz - k.tz * dist(cx, cz) + rz * sh;
  if (dentro(px, pz, planta))
    chimenea(
      m,
      px + k.tx * 0.6,
      pz + k.tz * 0.6,
      alto(px + k.tx * 0.6, pz + k.tz * 0.6),
      rnd('chc') < 0.6 ? ENCALADO : SILLAR_CLARO,
    );
}

export function cornisa(m: Malla, P: Pared, ale: number, tipo: string, vuelo: number, pendiente: number, t: number) {
  const L = P.L;
  if (tipo === 'madera') {
    const y = ale - pendiente * vuelo - 0.03;
    P.caja(m, 0, L, y - 0.035, y, 0, vuelo - 0.02, MADERA, true);
    for (let x = 0.3; x < L - 0.1; x += 0.55)
      P.caja(m, x - 0.055, x + 0.055, y - 0.2, y - 0.035, 0, vuelo - 0.08, MADERA, true);
  } else if (tipo === 'ladrillo') {
    const col = t < 0.3 ? ENCALADO : LADRILLO;
    for (let i = 0; i < 3; i++)
      P.caja(m, 0, L, ale - 0.42 + i * 0.13, ale - 0.3 + i * 0.13, 0, 0.06 * (i + 1), col, true);
    if (t > 0.5)
      for (let x = 0.12; x < L - 0.1; x += 0.24)
        P.caja(m, x - 0.06, x + 0.06, ale - 0.55, ale - 0.42, 0, 0.09, col, true);
  } else {
    P.caja(m, 0, L, ale - 0.32, ale - 0.04, 0, 0.26, ENCALADO, true);
  }
}

function chimenea(m: Malla, x: number, z: number, y: number, col: string) {
  const anillo = (r0: number, r1: number, y0: number, y1: number, n: number, a0: number, c: string) => {
    for (let k = 0; k < n; k++) {
      const a = a0 + (2 * Math.PI * k) / n,
        b = a0 + (2 * Math.PI * (k + 1)) / n,
        am = (a + b) / 2;
      m.quad(
        [x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0],
        [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0],
        [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1],
        [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1],
        c,
        [Math.cos(am), 0, Math.sin(am)],
      );
    }
  };
  anillo(0.55, 0.55, y - 0.6, y + 0.45, 4, Math.PI / 4, col);
  anillo(0.55, 0.38, y + 0.45, y + 0.55, 4, Math.PI / 4, col);
  anillo(0.36, 0.2, y + 0.55, y + 1.6, 8, 0, col);
  anillo(0.3, 0.3, y + 1.6, y + 1.72, 6, 0, '#6e6a64');
  for (let k = 0; k < 6; k++) {
    const a = (2 * Math.PI * k) / 6,
      b = (2 * Math.PI * (k + 1)) / 6;
    m.tri(
      [x, y + 1.85, z],
      [x + Math.cos(a) * 0.3, y + 1.72, z + Math.sin(a) * 0.3],
      [x + Math.cos(b) * 0.3, y + 1.72, z + Math.sin(b) * 0.3],
      '#6e6a64',
      [0, 1, 0],
    );
  }
}

export function ensanchar(r: [number, number][], d: number): [number, number][] {
  return r.map((p, k) => {
    const a = r[(k + r.length - 1) % r.length],
      b = r[(k + 1) % r.length];
    const n1 = normal(a, p),
      n2 = normal(p, b);
    let nx = n1[0] + n2[0],
      nz = n1[1] + n2[1];
    const l = Math.hypot(nx, nz);
    if (l < 1e-6) return [p[0] + n1[0] * d, p[1] + n1[1] * d];
    nx /= l;
    nz /= l;
    const cos = nx * n1[0] + nz * n1[1];
    const f = Math.min(2, 1 / Math.max(cos, 0.3));
    return [p[0] + nx * d * f, p[1] + nz * d * f];
  });
}
function normal(a: [number, number], b: [number, number]): [number, number] {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    l = Math.hypot(dx, dz) || 1;
  return [dz / l, -dx / l];
}

function cortar(poli: Vector2[], f: (v: Vector2) => number): Vector2[] {
  const r: Vector2[] = [];
  for (let k = 0; k < poli.length; k++) {
    const a = poli[k],
      b = poli[(k + 1) % poli.length];
    const fa = f(a),
      fb = f(b);
    if (fa >= 0) r.push(a);
    if (fa >= 0 !== fb >= 0) r.push(a.clone().lerp(b, fa / (fa - fb)));
  }
  return r;
}
