import type { Farol } from './luces';
import { FAROLAS } from './mobiliario';
import { Color } from 'three';
import { azar, caja, dentro, pares, type Calle, type Datos } from '../datos';
import { BALDOSA, Malla, matiz, type V3 } from './malla';
import { alturaFirme } from './calles';
import { Pared } from './pared';
import { prisma } from './piezas';
import { type Segmento } from './colision';

const CALLES_CASCO = new Set([
  'residential',
  'living_street',
  'pedestrian',
  'service',
  'tertiary',
  'unclassified',
  'primary',
]);
const ENLOSADAS = /Iglesia|Plaza/;
const FORJA = '#1f1d1b',
  MADERA = '#7a5a3c';
const ARRIBA: V3 = [0, 1, 0];

type Muro = { p: Pared; calle: Calle | null; plaza: boolean };

class Rejilla<T> {
  m = new Map<string, T[]>();
  constructor(public c = 8) {}
  meter(x0: number, z0: number, x1: number, z1: number, v: T) {
    for (let i = Math.floor(Math.min(x0, x1) / this.c); i <= Math.floor(Math.max(x0, x1) / this.c); i++)
      for (let j = Math.floor(Math.min(z0, z1) / this.c); j <= Math.floor(Math.max(z0, z1) / this.c); j++) {
        const k = i + ',' + j;
        (this.m.get(k) ?? this.m.set(k, []).get(k)!).push(v);
      }
  }
  cerca(x: number, z: number, r: number): Set<T> {
    const out = new Set<T>();
    for (let i = Math.floor((x - r) / this.c); i <= Math.floor((x + r) / this.c); i++)
      for (let j = Math.floor((z - r) / this.c); j <= Math.floor((z + r) / this.c); j++)
        for (const v of this.m.get(i + ',' + j) ?? []) out.add(v);
    return out;
  }
}

function distSeg(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const ex = bx - ax,
    ez = bz - az,
    l2 = ex * ex + ez * ez || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
  return Math.hypot(x - ax - ex * t, z - az - ez * t);
}

export function mallaUrbano(d: Datos, suelo: (x: number, z: number) => number) {
  const m = new Malla(),
    segmentos: Segmento[] = [],
    cables: number[] = [],
    faroles: Farol[] = [];

  const casas = new Rejilla<{ p: number[]; b: ReturnType<typeof caja> }>();
  for (const e of d.edificios) {
    const b = caja(e.p);
    casas.meter(b.x0, b.z0, b.x1, b.z1, { p: e.p, b });
  }
  const enCasa = (x: number, z: number) =>
    [...casas.cerca(x, z, 0)].some(
      (q) => x >= q.b.x0 && x <= q.b.x1 && z >= q.b.z0 && z <= q.b.z1 && dentro(x, z, q.p),
    );
  const tramos = new Rejilla<{ c: Calle; a: [number, number]; b: [number, number] }>();
  const delCasco = d.calles.filter((c) => CALLES_CASCO.has(c.tipo));
  for (const c of delCasco)
    for (let k = 0; k + 3 < c.p.length; k += 3) {
      const a: [number, number] = [c.p[k], c.p[k + 2]],
        b: [number, number] = [c.p[k + 3], c.p[k + 5]];
      tramos.meter(a[0], a[1], b[0], b[1], { c, a, b });
    }
  const calleEn = (x: number, z: number): Calle | null => {
    let mejor: Calle | null = null,
      md = Infinity;
    for (const t of tramos.cerca(x, z, 10)) {
      const dd = distSeg(x, z, t.a[0], t.a[1], t.b[0], t.b[1]) - t.c.ancho / 2;
      if (dd < 2.5 && dd < md) {
        md = dd;
        mejor = t.c;
      }
    }
    return mejor;
  };
  const plazas = d.zonas.filter((z) => z.tipo === 'plaza');
  const enPlaza = (x: number, z: number) => plazas.some((q) => dentro(x, z, q.p));

  const muros: Muro[] = [];
  const porMuro = new Rejilla<Muro>();
  for (const e of d.edificios) {
    const r = pares(e.p);
    for (let i = 0; i < r.length; i++) {
      const [ax, az] = r[i],
        [bx, bz] = r[(i + 1) % r.length];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1.5) continue;
      const ux = (bx - ax) / L,
        uz = (bz - az) / L;
      let p = new Pared(ax, az, ux, uz, L);
      const mx = (ax + bx) / 2,
        mz = (az + bz) / 2;
      if (dentro(mx + p.nx * 0.3, mz + p.nz * 0.3, e.p)) p = new Pared(bx, bz, -ux, -uz, L);
      const [ox, , oz] = p.en(L / 2, 0, 0.6);
      if (enCasa(ox, oz)) continue;
      const [cx, , cz] = p.en(L / 2, 0, 1.5);
      const calle = calleEn(cx, cz),
        plaza = enPlaza(cx, cz);
      if (!calle && !plaza) continue;
      const w = { p, calle, plaza };
      muros.push(w);
      porMuro.meter(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), w);
    }
  }
  const fachadaHacia = (x: number, z: number, r: number) => {
    let mejor: { w: Muro; s: number; dist: number } | null = null;
    for (const w of porMuro.cerca(x, z, r)) {
      const P = w.p,
        vx = x - P.x,
        vz = z - P.z;
      const s = vx * P.ux + vz * P.uz,
        dd = vx * P.nx + vz * P.nz;
      if (s < 0.6 || s > P.L - 0.6 || dd <= 0.3 || dd > r) continue;
      if (!mejor || dd < mejor.dist) mejor = { w, s, dist: dd };
    }
    return mejor;
  };

  // En las esquinas el bordillo se corta a inglete con el de la pared de al lado; donde se acaba la
  // fila de casas, remata en chaflán (adaptado de la versión 2 de Pueblo 3D, © noentiendox).
  const ACERA = 0.85;
  const remate = (w: Muro, s: number): number => {
    const P = w.p,
      [x, , z] = P.en(s, 0, 0);
    let cerca = false;
    for (const o of porMuro.cerca(x, z, 1.5)) {
      if (o === w) continue;
      const Q = o.p,
        t = Math.max(0, Math.min(Q.L, (x - Q.x) * Q.ux + (z - Q.z) * Q.uz)),
        [qx, , qz] = Q.en(t, 0, 0);
      const dd = Math.hypot(qx - x, qz - z);
      if (dd > 1.2) continue;
      cerca = true;
      if (dd > 0.2 || (t > 0.2 && t < Q.L - 0.2)) continue;
      const cos = P.nx * Q.nx + P.nz * Q.nz;
      if (cos < -0.3) continue;
      return Math.max(-1.2, Math.min(1.2, ((Q.nx * P.ux + Q.nz * P.uz) / (1 + cos)) * ACERA));
    }
    return cerca ? 0 : (s > 0 ? -1 : 1) * Math.min(0.5, P.L / 4);
  };
  /** El piso de las aceras en triángulos, para lo que rueda por encima. */
  const aceras: number[] = [];
  for (const w of muros) {
    if (w.plaza && (!w.calle || ENLOSADAS.test(w.calle.nombre ?? ''))) continue;
    const P = w.p,
      n = Math.max(1, Math.round(P.L / 1.6)),
      r0 = remate(w, 0),
      r1 = remate(w, P.L);
    const color = w.calle && (w.calle.tipo === 'primary' || w.calle.tipo === 'tertiary') ? '#b7b0a4' : '#c79c88';
    for (let k = 0; k < n; k++) {
      const s0 = (k * P.L) / n,
        s1 = ((k + 1) * P.L) / n,
        f0 = k ? s0 : r0,
        f1 = k < n - 1 ? s1 : P.L + r1;
      const y = (s: number, dd: number) => {
        const [x, , z] = P.en(s, 0, dd);
        return suelo(x, z) + 0.17;
      };
      const a = P.en(s0, y(s0, 0), 0),
        b = P.en(s1, y(s1, 0), 0),
        c = P.en(f1, y(f1, ACERA), ACERA),
        e = P.en(f0, y(f0, ACERA), ACERA);
      const canto = (p: V3, q: V3, hacia: V3) =>
        m.quad(p, q, [q[0], q[1] - 0.14, q[2]], [p[0], p[1] - 0.14, p[2]], '#9c8576', hacia);
      m.aspecto = (q) => [
        (q[0] - P.x) * P.ux + (q[2] - P.z) * P.uz,
        (q[0] - P.x) * P.nx + (q[2] - P.z) * P.nz,
        BALDOSA,
        ACERA,
      ];
      m.quad(a, b, c, e, matiz(color, azar(P.x * 7 + P.z + k), 0.05), ARRIBA);
      aceras.push(...a, ...b, ...c, ...a, ...c, ...e);
      m.aspecto = null;
      canto(e, c, [P.nx, 0, P.nz]);
      if (!k) canto(a, e, [-P.ux, 0, -P.uz]);
      if (k === n - 1) canto(b, c, [P.ux, 0, P.uz]);
    }
  }

  const farola = (P: Pared, s: number, g: number) => {
    const y = g + 3.7;
    P.caja(m, s - 0.06, s + 0.06, y - 0.12, y + 0.12, 0, 0.05, FORJA);
    P.caja(m, s - 0.025, s + 0.025, y - 0.025, y + 0.025, 0, 0.62, FORJA, false);
    P.caja(m, s - 0.02, s + 0.02, y - 0.32, y, 0.02, 0.06, FORJA, false);
    P.caja(m, s - 0.11, s + 0.11, y - 0.5, y - 0.12, 0.49, 0.71, '#efe2b4');
    for (const [a, b] of [
      [-0.12, -0.1],
      [0.1, 0.12],
    ])
      P.caja(m, s + a, s + b, y - 0.52, y - 0.1, 0.48, 0.72, FORJA, false);
    P.caja(m, s - 0.15, s + 0.15, y - 0.12, y - 0.04, 0.45, 0.75, FORJA);
    faroles.push(P.en(s, y - 0.31, 0.6));
  };
  const banco = (P: Pared, s: number, g: number) => {
    const a = s - 0.8,
      b = s + 0.8;
    P.caja(m, a, b, g + 0.42, g + 0.47, 0.25, 0.68, MADERA);
    P.caja(m, a, b, g + 0.55, g + 0.9, 0.22, 0.27, MADERA);
    for (const x of [a + 0.12, b - 0.12]) P.caja(m, x - 0.03, x + 0.03, g, g + 0.42, 0.3, 0.64, FORJA);
    const [x0, , z0] = P.en(a, 0, 0.72),
      [x1, , z1] = P.en(b, 0, 0.72);
    segmentos.push([x0, z0, x1, z1]);
  };
  const puestos: [number, number][] = (d.mobiliario ?? []).filter((p) => FAROLAS.has(p.t)).map((p) => [p.x, p.z]);
  const bancosReales = (d.mobiliario ?? []).some((p) => p.t === 'banco');
  const libreDe = (x: number, z: number, r: number) => puestos.every(([px, pz]) => Math.hypot(px - x, pz - z) > r);
  for (const c of delCasco) {
    const pts = pares(c.p.filter((_, k) => k % 3 !== 1));
    let acc = azar(c.id) * 20,
      lado = azar(c.id + 1) < 0.5 ? 1 : -1,
      nCable = azar(c.id + 2) * 30,
      nBanco = 8 + azar(c.id + 3) * 30;
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, az] = pts[k],
        [bx, bz] = pts[k + 1],
        L = Math.hypot(bx - ax, bz - az);
      if (L < 0.1) continue;
      const ux = (bx - ax) / L,
        uz = (bz - az) / L,
        nx = -uz,
        nz = ux;
      for (let s = 0; s < L; s += 2) {
        const x = ax + ux * s,
          z = az + uz * s;
        acc += 2;
        nCable -= 2;
        nBanco -= 2;
        const lejos = c.ancho / 2 + 4;
        if (acc >= 22) {
          const f =
            fachadaHacia(x + nx * lado * 0.5, z + nz * lado * 0.5, lejos) ??
            fachadaHacia(x - nx * lado * 0.5, z - nz * lado * 0.5, lejos);
          if (f) {
            const [fx, , fz] = f.w.p.en(f.s, 0, 0);
            if (libreDe(fx, fz, 12)) {
              farola(f.w.p, f.s, suelo(fx, fz));
              puestos.push([fx, fz]);
              acc = 0;
              lado = -lado;
            }
          }
        }
        if (!bancosReales && nBanco <= 0 && c.tipo !== 'primary' && c.tipo !== 'tertiary') {
          const f = fachadaHacia(x + nx * lado, z + nz * lado, lejos);
          if (f && f.s > 1.2 && f.s < f.w.p.L - 1.2) {
            const sb = f.s;
            const [fx, , fz] = f.w.p.en(sb, 0, 0);
            banco(f.w.p, sb, suelo(fx, fz) + 0.17);
            nBanco = 30 + azar(x * 3 + z) * 40;
          }
        }
        if (nCable <= 0) {
          const i = fachadaHacia(x + nx, z + nz, lejos + 2),
            o = fachadaHacia(x - nx, z - nz, lejos + 2);
          if (i && o) {
            const [x0, , z0] = i.w.p.en(i.s, 0, 0.05),
              [x1, , z1] = o.w.p.en(o.s, 0, 0.05);
            const y0 = suelo(x0, z0) + 5.4 + azar(x) * 0.6,
              y1 = suelo(x1, z1) + 5.3 + azar(z) * 0.6;
            const N = 8,
              comba = 0.25 + Math.hypot(x1 - x0, z1 - z0) * 0.02;
            for (let t = 0; t < N; t++) {
              const p = (u: number): V3 => [
                x0 + (x1 - x0) * u,
                y0 + (y1 - y0) * u - comba * 4 * u * (1 - u),
                z0 + (z1 - z0) * u,
              ];
              cables.push(...p(t / N), ...p((t + 1) / N));
            }
            nCable = 24 + azar(x + z * 5) * 16;
          }
        }
      }
    }
  }

  // Tapas de registro y sumideros, por el eje de las calles (adaptado de la versión 2 de Pueblo 3D,
  // © noentiendox).
  for (const c of delCasco) {
    if (c.tipo !== 'residential' && c.tipo !== 'primary') continue;
    const pts = pares(c.p.filter((_, k) => k % 3 !== 1)),
      sobre = alturaFirme(c) + 0.012;
    const enY = (x: number, z: number, sube = 0): V3 => [x, suelo(x, z) + sobre + sube, z];
    let falta = 6 + azar(c.id + 9) * 14;
    for (let k = 0; k + 1 < pts.length; k++) {
      const [ax, az] = pts[k],
        [bx, bz] = pts[k + 1],
        L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / (L || 1),
        uz = (bz - az) / (L || 1);
      let s = falta;
      while (s < L) {
        const t = azar(c.id + k * 7 + s),
          o = (t - 0.5) * 1.6,
          x = ax + ux * s - uz * o,
          z = az + uz * s + ux * o;
        s += 17 + t * 16;
        if (c.tipo === 'primary' && !fachadaHacia(x, z, 12)) continue; // en carretera abierta no hay tapas
        if (enCasa(x, z)) continue;
        if (t < 0.7) {
          // tapa redonda con su aro
          for (const [r, col, sube] of [
            [0.38, '#8b867b', 0],
            [0.31, '#5a5954', 0.006],
          ] as const)
            for (let q = 0; q < 10; q++) {
              const borde = (i: number) =>
                enY(x + Math.cos((i / 10) * Math.PI * 2) * r, z + Math.sin((i / 10) * Math.PI * 2) * r, sube);
              m.tri(enY(x, z, sube), borde(q), borde(q + 1), col, ARRIBA);
            }
        } else {
          // sumidero de rejilla, atravesado, junto a un borde
          const e = Math.max(0, c.ancho / 2 - 1.2) * (t < 0.85 ? 1 : -1);
          const cx = x - uz * e,
            cz = z + ux * e;
          const q = (i: number, j: number, sube = 0) => enY(cx + ux * i - uz * j, cz + uz * i + ux * j, sube);
          m.quad(q(-0.3, -0.2), q(0.3, -0.2), q(0.3, 0.2), q(-0.3, 0.2), '#5a5954', ARRIBA);
          for (let b = 0; b < 6; b++) {
            const i = -0.24 + b * 0.09;
            m.quad(
              q(i, -0.16, 0.006),
              q(i + 0.045, -0.16, 0.006),
              q(i + 0.045, 0.16, 0.006),
              q(i, 0.16, 0.006),
              '#3a3a38',
              ARRIBA,
            );
          }
        }
      }
      falta = Math.max(1, s - L);
    }
  }

  for (const q of d.zonas.filter((z) => z.tipo === 'piscina')) {
    const r = pares(q.p);
    if (r.length !== 4) continue;
    piscina(m, r, suelo, segmentos);
    const cx = r.reduce((a, p) => a + p[0] / 4, 0),
      cz = r.reduce((a, p) => a + p[1] / 4, 0);
    const recinto = d.zonas.find((z) => z.tipo === 'deporte' && dentro(cx, cz, z.p));
    if (recinto) seto(m, pares(recinto.p), suelo, enCasa, segmentos, d.calles);
  }

  return { malla: m, segmentos, cables, faroles, aceras };
}

function piscina(m: Malla, r: [number, number][], suelo: (x: number, z: number) => number, segs: Segmento[]) {
  const cx = r.reduce((a, p) => a + p[0] / 4, 0),
    cz = r.reduce((a, p) => a + p[1] / 4, 0);
  const agua = Math.max(...r.map(([x, z]) => suelo(x, z))) + 0.06;
  const vaso = r.map(([x, z]): V3 => [x, agua, z]);
  m.quad(vaso[0], vaso[1], vaso[2], vaso[3], '#4fb0d6', ARRIBA);
  for (let k = 0; k < r.length; k++) {
    const [x0, z0] = r[k],
      [x1, z1] = r[(k + 1) % r.length];
    const ancho = Math.hypot(x1 - x0, z1 - z0);
    if (ancho < 0.01) continue;
    const dx = ((z0 - z1) * 0.3) / ancho,
      dz = ((x1 - x0) * 0.3) / ancho;
    const borde = agua + 0.08;
    m.quad([x0, borde, z0], [x1, borde, z1], [x1 + dx, borde, z1 + dz], [x0 + dx, borde, z0 + dz], '#f1eee6', ARRIBA);
    m.quad([x0, borde, z0], [x1, borde, z1], [x1, agua, z1], [x0, agua, z0], '#6fb6cf', [
      cx - (x0 + x1) / 2,
      0,
      cz - (z0 + z1) / 2,
    ]);
    segs.push([x0, z0, x1, z1]);
  }
}

export function palmera(m: Malla, x: number, z: number, suelo: (x: number, z: number) => number, segs: Segmento[]) {
  const g = suelo(x, z),
    alto = 7.5,
    n = 10;
  for (let k = 0; k < n; k++) {
    const r = 0.26 - k * 0.008,
      y0 = g + (alto * k) / n,
      y1 = g + (alto * (k + 1)) / n;
    const lx = x + Math.sin(k * 0.17) * 0.05 * k,
      lz = z + 0.02 * k;
    prisma(m, lx, lz, 1, 0, r * 2, r * 2, y0 - 0.02, y1, k % 2 ? '#7a6248' : '#6c5640');
  }
  const cx = x + Math.sin(n * 0.17) * 0.05 * n,
    cz = z + 0.02 * n,
    cy = g + alto;
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + azar(k) * 0.3,
      alza = k % 2 ? 0.55 : -0.1,
      ca = Math.cos(a),
      sa = Math.sin(a);
    const largo = 3.1 + azar(k * 7) * 0.6,
      ancho = 0.42,
      med = largo * 0.55;
    const p0: V3 = [cx, cy, cz],
      p1: V3 = [cx + ca * med, cy + alza + 0.5, cz + sa * med],
      p2: V3 = [cx + ca * largo, cy + alza - 1.3, cz + sa * largo];
    const l1: V3 = [p1[0] - sa * ancho, p1[1], p1[2] + ca * ancho],
      r1: V3 = [p1[0] + sa * ancho, p1[1], p1[2] - ca * ancho];
    const verde = matiz('#5c7a34', azar(k * 3), 0.08, new Color());
    m.tri(p0, r1, l1, verde, ARRIBA);
    m.tri(p0, l1, r1, verde, [0, -1, 0]);
    m.tri(l1, r1, p2, verde, ARRIBA);
    m.tri(r1, l1, p2, verde, [0, -1, 0]);
  }
  prisma(m, cx, cz, 1, 0, 0.7, 0.7, cy - 0.5, cy + 0.15, '#8a7448');
  segs.push([x - 0.25, z, x + 0.25, z], [x, z - 0.25, x, z + 0.25]);
}

function seto(
  m: Malla,
  r: [number, number][],
  suelo: (x: number, z: number) => number,
  enCasa: (x: number, z: number) => boolean,
  segs: Segmento[],
  _calles: Calle[],
) {
  const alto = 2.3,
    g = 0.35;
  for (let i = 0; i < r.length; i++) {
    const [ax, az] = r[i],
      [bx, bz] = r[(i + 1) % r.length],
      L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    const P = new Pared(ax, az, (bx - ax) / L, (bz - az) / L, L);
    const n = Math.ceil(L / 1.5);
    for (let k = 0; k < n; k++) {
      const s0 = (k * L) / n,
        s1 = ((k + 1) * L) / n,
        [mx, , mz] = P.en((s0 + s1) / 2, 0, 0);
      if (enCasa(mx, mz)) continue;
      const y = suelo(mx, mz),
        h = alto + (azar(mx * 3 + mz) - 0.5) * 0.3;
      const verde = matiz('#47612f', azar(mx + mz * 7), 0.05, new Color());
      P.caja(m, s0, s1, y - 0.2, y + h, -g, g, verde);
      const [x0, , z0] = P.en(s0, 0, 0),
        [x1, , z1] = P.en(s1, 0, 0);
      segs.push([x0, z0, x1, z1]);
    }
  }
}
