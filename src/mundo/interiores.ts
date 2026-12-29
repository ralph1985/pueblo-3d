import { ShapeUtils, Vector2 } from 'three';
import { caja, dentro, pares, registrarSuelo, type Datos, type Edificio } from '../datos.ts';
import type { Segmento } from './colision.ts';
import { Malla, type V3 } from './malla.ts';

type P2 = [number, number];

export type Sala = { p: number[]; y: number; puerta?: [number, number, number, number] };
type PuertaSala = { u: P2; w: P2; g: number } | null;
export type AbrirSala = (sala: P2[], y0: number, puerta: PuertaSala) => void;

export function abrirSala(
  d: Datos,
  segs: Segmento[],
  salas: Sala[],
  paso: CortePaso,
  suelo: (x: number, z: number) => number,
  sala: P2[],
  y0: number,
  puerta: PuertaSala,
) {
  const p = sala.flat();
  const nueva = !salas.some((q) => q.p.length === p.length && q.p.every((v, i) => Math.abs(v - p[i]) < 1e-6));
  if (nueva) salas.push({ p, y: y0, puerta: puerta ? [...puerta.u, ...puerta.w] : undefined });
  let ux = 0,
    uz = 0,
    nx = 0,
    nz = 0,
    W = 0;
  if (puerta) {
    W = Math.hypot(puerta.w[0] - puerta.u[0], puerta.w[1] - puerta.u[1]);
    ux = (puerta.w[0] - puerta.u[0]) / W;
    uz = (puerta.w[1] - puerta.u[1]) / W;
    const cx = sala.reduce((t, q) => t + q[0], 0) / sala.length,
      cz = sala.reduce((t, q) => t + q[1], 0) / sala.length;
    nx = -uz;
    nz = ux;
    if ((cx - puerta.u[0]) * nx + (cz - puerta.u[1]) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
  }
  for (let k = 0; k < sala.length; k++) {
    const a = sala[k],
      b = sala[(k + 1) % sala.length];
    if (puerta) {
      const da = (a[0] - puerta.u[0]) * nx + (a[1] - puerta.u[1]) * nz,
        db = (b[0] - puerta.u[0]) * nx + (b[1] - puerta.u[1]) * nz;
      if (Math.abs(da) < 0.7 && Math.abs(db) < 0.7) {
        const sa = (a[0] - puerta.u[0]) * ux + (a[1] - puerta.u[1]) * uz,
          sb = (b[0] - puerta.u[0]) * ux + (b[1] - puerta.u[1]) * uz;
        const at = (sv: number): [number, number] => [
          a[0] + ((b[0] - a[0]) * (sv - sa)) / (sb - sa || 1),
          a[1] + ((b[1] - a[1]) * (sv - sa)) / (sb - sa || 1),
        ];
        const lo = Math.min(sa, sb),
          hi = Math.max(sa, sb);
        if (lo < -0.02) segs.push([...at(lo), ...at(Math.min(hi, 0))] as Segmento);
        if (hi > W + 0.02) segs.push([...at(Math.max(lo, W)), ...at(hi)] as Segmento);
        continue;
      }
    }
    const cp = paso(a, b);
    if (cp) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        at = (sv: number): [number, number] => [a[0] + ((b[0] - a[0]) * sv) / L, a[1] + ((b[1] - a[1]) * sv) / L];
      if (cp.s0 > 0.02) segs.push([a[0], a[1], ...at(cp.s0)] as Segmento);
      if (cp.s1 < L - 0.02) segs.push([...at(cp.s1), b[0], b[1]] as Segmento);
      continue;
    }
    segs.push([a[0], a[1], b[0], b[1]]);
  }
  if (!nueva) return;
  if (puerta) {
    const T0 = -0.5,
      T1 = 0.4,
      gOut = suelo(puerta.u[0] + (ux * W) / 2 - nx * 0.5, puerta.u[1] + (uz * W) / 2 - nz * 0.5);
    const st = (x: number, z: number) => [
      (x - puerta.u[0]) * ux + (z - puerta.u[1]) * uz,
      (x - puerta.u[0]) * nx + (z - puerta.u[1]) * nz,
    ];
    const cs = [
      [0, T0],
      [W, T0],
      [W, T1],
      [0, T1],
    ].map(([sv, t]) => [puerta.u[0] + ux * sv + nx * t, puerta.u[1] + uz * sv + nz * t]);
    const bb = caja(cs.flat());
    if (y0 > gOut + 0.03)
      registrarSuelo(d, {
        ...bb,
        dentro: (x, z) => {
          const [sv, t] = st(x, z);
          return sv >= -0.05 && sv <= W + 0.05 && t >= T0 && t <= T1;
        },
        y: (x, z) => {
          const [, t] = st(x, z);
          return gOut + (y0 - gOut) * Math.max(0, Math.min(1, (t - T0) / (0.15 - T0)));
        },
      });
  }
  const bb = caja(p);
  registrarSuelo(d, { ...bb, dentro: (x, z) => dentro(x, z, p), y: () => y0 });
}

const SALA_ESTRECHA: Record<string, { margen: number; fondo?: number }> = {};

const SUELO_INTERIOR: Record<string, string> = {};
const PARED_INTERIOR: Record<string, string> = {};
const TECHO_ALTO = new Set<string>();
const TECHO_INTERIOR: Record<string, string> = {};
const ZOCALO_INTERIOR: Record<string, [string, number]> = {};
const SIN_VIGAS = new Set<string>();

const PUERTAS_ENTRE: { a: P2; b: P2; alto: number }[] = [];
export function puertasEntre(suelo: (x: number, z: number) => number) {
  return PUERTAS_ENTRE.map(({ a, b, alto }) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      nx = (-(b[1] - a[1]) / L) * 0.8,
      nz = ((b[0] - a[0]) / L) * 0.8;
    const p: P2[] = [
      [a[0] + nx, a[1] + nz],
      [b[0] + nx, b[1] + nz],
      [b[0] - nx, b[1] - nz],
      [a[0] - nx, a[1] - nz],
    ];
    return { p, y1: Math.max(...p.map(([x, z]) => suelo(x, z))) + 0.1 + alto, alto };
  });
}
export type CortePaso = (p: P2, q: P2) => ReturnType<typeof cortePaso>;

export function cortePaso(p: P2, q: P2, pasos: { p: P2[]; y1: number; alto?: number }[]) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
  for (const r of pasos) {
    const t = recorteSegmento(p, q, r.p);
    if (t && (t[1] - t[0]) * L > 0.3) return { s0: t[0] * L, s1: t[1] * L, y: r.y1, alto: r.alto };
  }
  return null;
}

function recorteSegmento(p: P2, q: P2, r: P2[]): [number, number] | null {
  const cx = r.reduce((t, v) => t + v[0], 0) / r.length,
    cz = r.reduce((t, v) => t + v[1], 0) / r.length;
  let t0 = 0,
    t1 = 1;
  for (let k = 0; k < r.length; k++) {
    const a = r[k],
      b = r[(k + 1) % r.length];
    let nx = -(b[1] - a[1]),
      nz = b[0] - a[0];
    if ((cx - a[0]) * nx + (cz - a[1]) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    const f0 = (p[0] - a[0]) * nx + (p[1] - a[1]) * nz,
      f1 = (q[0] - a[0]) * nx + (q[1] - a[1]) * nz;
    if (f0 < 0 && f1 < 0) return null;
    if (f0 < 0) t0 = Math.max(t0, f0 / (f0 - f1));
    else if (f1 < 0) t1 = Math.min(t1, f0 / (f0 - f1));
  }
  return t1 - t0 > 1e-3 ? [t0, t1] : null;
}

export function pasosDeSalas(
  eds: Edificio[],
  suelo: (x: number, z: number) => number,
  area: (p: P2[]) => number,
  baja: number,
) {
  const r: { p: P2[]; y1: number }[] = [];
  for (const e of eds) {
    const sala = SALA_ESTRECHA[e.id],
      f = e.fachada;
    if (!sala?.fondo || !f?.frente || !f.h) continue;
    const ext = pares(e.p),
      [x0, z0, x1, z1] = f.frente;
    if (area(ext) < 0) ext.reverse();
    for (let a = 0; a < ext.length; a++) {
      const pa = ext[a],
        qa = ext[(a + 1) % ext.length];
      const cerca = (u: P2, x: number, z: number) => Math.hypot(u[0] - x, u[1] - z) < 0.3;
      if (!((cerca(pa, x0, z0) && cerca(qa, x1, z1)) || (cerca(pa, x1, z1) && cerca(qa, x0, z0)))) continue;
      const L = Math.hypot(qa[0] - pa[0], qa[1] - pa[1]),
        ux = (qa[0] - pa[0]) / L,
        uz = (qa[1] - pa[1]) / L;
      const fila = f.h.split('/')[0].trim().split(/\s+/),
        i = fila.indexOf('O');
      if (i < 0) break;
      const margen = Math.min(0.6, L * 0.12),
        hueco = (L - 2 * margen) / fila.length,
        sc = L - margen - (i + 0.5) * hueco,
        w = Math.min(2.4, hueco - 0.3);
      const A = sc - w / 2 - sala.margen,
        B = sc + w / 2 + sala.margen;
      const cx = ext.reduce((t, q) => t + q[0], 0) / ext.length,
        cz = ext.reduce((t, q) => t + q[1], 0) / ext.length;
      let nx = -uz,
        nz = ux;
      if ((cx - pa[0]) * nx + (cz - pa[1]) * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      const P0 = (sv: number, t: number): P2 => [pa[0] + ux * sv + nx * t, pa[1] + uz * sv + nz * t];
      const ins = [P0(A, 0.35), P0(B, 0.35), P0(B, sala.fondo), P0(A, sala.fondo)];
      const gp = suelo(...P0(sc, 0)),
        y0 = Math.max(gp, ...ins.map(([x, z]) => suelo(x, z))) + 0.06;
      const enc = [
        P0(A + 0.05, 0.6),
        P0(B - 0.05, 0.6),
        P0(B - 0.05, sala.fondo - 0.05),
        P0(A + 0.05, sala.fondo - 0.05),
      ];
      r.push({ p: enc, y1: Math.max(y0 + 2.8, e.h1 + baja - 0.1) });
      break;
    }
  }
  return r;
}

export function interior(
  m: Malla,
  ext: P2[],
  ab: { a: number; s0: number; s1: number; y: number; y0?: number },
  e: Edificio,
  suelo: (x: number, z: number) => number,
  abrir: AbrirSala,
  paso: CortePaso,
  geometria: { baja: number; alero: (e: Edificio) => number; ensanchar: (r: P2[], d: number) => P2[] },
  alturas?: { y0: number; y1: number },
) {
  const { baja, alero, ensanchar } = geometria;
  const G = 0.35;
  let ins = ensanchar(ext, -G);
  const pa = ext[ab.a],
    qa = ext[(ab.a + 1) % ext.length],
    La = Math.hypot(qa[0] - pa[0], qa[1] - pa[1]);
  const sala = SALA_ESTRECHA[e.id];
  if (sala !== undefined) {
    const ux = (qa[0] - pa[0]) / La,
      uz = (qa[1] - pa[1]) / La,
      sP = (q: P2) => (q[0] - pa[0]) * ux + (q[1] - pa[1]) * uz;
    const a = ab.s0 - sala.margen,
      b = ab.s1 + sala.margen;
    if (sala.fondo) {
      const cx = ext.reduce((t, q) => t + q[0], 0) / ext.length,
        cz = ext.reduce((t, q) => t + q[1], 0) / ext.length;
      let nx = -uz,
        nz = ux;
      if ((cx - pa[0]) * nx + (cz - pa[1]) * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      const P0 = (s: number, t: number): P2 => [pa[0] + ux * s + nx * t, pa[1] + uz * s + nz * t];
      ins = [P0(a, G), P0(b, G), P0(b, sala.fondo), P0(a, sala.fondo)];
    } else
      ins = recortar(
        recortar(ins, (q) => sP(q) - a),
        (q) => b - sP(q),
      );
    return salaEstrecha(m, ins, ab, pa, ux, uz, a, b, suelo, e, abrir, baja);
  }
  const gp = suelo(
    pa[0] + (qa[0] - pa[0]) * ((ab.s0 + ab.s1) / 2 / La),
    pa[1] + (qa[1] - pa[1]) * ((ab.s0 + ab.s1) / 2 / La),
  );
  const y0 = alturas ? alturas.y0 + 0.02 : Math.max(gp, ...ins.map(([x, z]) => suelo(x, z))) + 0.04;
  const y1 = alturas
    ? alturas.y1
    : TECHO_ALTO.has(e.id)
      ? e.h1 + alero(e) - 0.3
      : Math.max(y0 + 2.8, e.h1 + baja - 0.1);
  {
    const P = (sv: number): P2 => [pa[0] + ((qa[0] - pa[0]) * sv) / La, pa[1] + ((qa[1] - pa[1]) * sv) / La];
    abrir(ins, y0, { u: P(ab.s0), w: P(ab.s1), g: gp });
  }
  const PARED = PARED_INTERIOR[e.id] ?? '#e8e1d2',
    SUELO = SUELO_INTERIOR[e.id] ?? '#9c8a74',
    TECHO = TECHO_INTERIOR[e.id] ?? (PARED_INTERIOR[e.id] ? '#8a6040' : '#d9d1c1'),
    VIGA = '#6b4a32',
    ZI = ZOCALO_INTERIOR[e.id];
  for (let a = 0; a < ins.length; a++) {
    const p = ins[a],
      q = ins[(a + 1) % ins.length],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-3) continue;
    const ux = (q[0] - p[0]) / L,
      uz = (q[1] - p[1]) / L,
      dentro_: V3 = [-uz, 0, ux];
    const tramo = (sa: number, sb: number, ya: number) => {
      m.quad(
        [p[0] + ux * sb, ya, p[1] + uz * sb],
        [p[0] + ux * sa, ya, p[1] + uz * sa],
        [p[0] + ux * sa, y1, p[1] + uz * sa],
        [p[0] + ux * sb, y1, p[1] + uz * sb],
        PARED,
        dentro_,
      );
      if (ZI && ya < y0) {
        const ox = -uz * 0.015,
          oz = ux * 0.015;
        m.quad(
          [p[0] + ux * sb + ox, y0, p[1] + uz * sb + oz],
          [p[0] + ux * sa + ox, y0, p[1] + uz * sa + oz],
          [p[0] + ux * sa + ox, y0 + ZI[1], p[1] + uz * sa + oz],
          [p[0] + ux * sb + ox, y0 + ZI[1], p[1] + uz * sb + oz],
          ZI[0],
          dentro_,
        );
      }
    };
    if (a === ab.a) {
      const f = L / La;
      tramo(0, ab.s0 * f, y0 - 0.1);
      tramo(ab.s1 * f, L, y0 - 0.1);
      tramo(ab.s0 * f, ab.s1 * f, ab.y);
      const at = (sv: number): V3 => [p[0] + ux * sv, 0, p[1] + uz * sv];
      for (const [r0, r1] of [
        [0, ab.s0 * f],
        [ab.s1 * f, L],
      ])
        if (r1 > r0) {
          const [e0, e1] = [at(r0), at(r1)];
          m.quad(
            [e0[0], y0 - 0.1, e0[2]],
            [e1[0], y0 - 0.1, e1[2]],
            [e1[0], y0 + 0.12, e1[2]],
            [e0[0], y0 + 0.12, e0[2]],
            '#8a7d6c',
            dentro_,
          );
        }
      const [u0, w0] = [at(ab.s0 * f), at(ab.s1 * f)],
        gu = gp - 0.15;
      m.quad([w0[0], gu, w0[2]], [u0[0], gu, u0[2]], [u0[0], y0, u0[2]], [w0[0], y0, w0[2]], '#b9ab92', [uz, 0, -ux]);
      continue;
    }
    const cp = paso(p, q);
    if (cp) {
      tramo(0, cp.s0, y0 - 0.1);
      tramo(cp.s1, L, y0 - 0.1);
      tramo(cp.s0, cp.s1, cp.alto ? y0 + cp.alto : cp.y);
      for (const [r0, r1] of [
        [0, cp.s0],
        [cp.s1, L],
      ])
        if (r1 > r0) {
          const e0 = [p[0] + ux * r0, p[1] + uz * r0],
            e1 = [p[0] + ux * r1, p[1] + uz * r1];
          m.quad(
            [e0[0], y0 - 0.1, e0[1]],
            [e1[0], y0 - 0.1, e1[1]],
            [e1[0], y0 + 0.12, e1[1]],
            [e0[0], y0 + 0.12, e0[1]],
            '#8a7d6c',
            dentro_,
          );
        }
      continue;
    }
    tramo(0, L, y0 - 0.1);
    m.quad(
      [p[0], y0 - 0.1, p[1]],
      [q[0], y0 - 0.1, q[1]],
      [q[0], y0 + 0.12, q[1]],
      [p[0], y0 + 0.12, p[1]],
      '#8a7d6c',
      dentro_,
    );
  }
  const v = ins.map(([x, z]) => new Vector2(x, z));
  for (const [i, j, k] of ShapeUtils.triangulateShape(v, [])) {
    const A = ins[i],
      B = ins[j],
      C = ins[k];
    m.tri([A[0], y0, A[1]], [C[0], y0, C[1]], [B[0], y0, B[1]], SUELO, [0, 1, 0]);
    m.tri([A[0], y1, A[1]], [B[0], y1, B[1]], [C[0], y1, C[1]], TECHO, [0, -1, 0]);
    m.tri([A[0], y0, A[1]], [B[0], y0, B[1]], [C[0], y0, C[1]], SUELO, [0, 1, 0]);
    m.tri([A[0], y1, A[1]], [C[0], y1, C[1]], [B[0], y1, B[1]], TECHO, [0, -1, 0]);
  }
  if (SIN_VIGAS.has(e.id)) return;
  const [p0, p1] = [ext[ab.a], ext[(ab.a + 1) % ext.length]],
    ux = (p1[0] - p0[0]) / La,
    uz = (p1[1] - p0[1]) / La;
  const xs = ins.map(([x, z]) => (x - p0[0]) * ux + (z - p0[1]) * uz),
    ts = ins.map(([x, z]) => -((x - p0[0]) * uz - (z - p0[1]) * ux));
  const smin = Math.min(...xs),
    smax = Math.max(...xs),
    tmax = Math.max(...ts);
  for (let sv = smin + 1.2; sv < smax - 0.6; sv += 1.6) {
    const cx = p0[0] + ux * sv - uz * (tmax / 2),
      cz = p0[1] + uz * sv + ux * (tmax / 2);
    const vx = -uz,
      vz = ux,
      l = tmax,
      b = 0.09;
    for (const [nx, nz, d0] of [
      [ux, uz, b],
      [-ux, -uz, -b],
    ] as const) {
      const ax = cx + ux * d0 - (vx * l) / 2,
        az = cz + uz * d0 - (vz * l) / 2,
        bx = cx + ux * d0 + (vx * l) / 2,
        bz = cz + uz * d0 + (vz * l) / 2;
      m.quad([ax, y1 - 0.2, az], [bx, y1 - 0.2, bz], [bx, y1, bz], [ax, y1, az], VIGA, [nx, 0, nz]);
    }
    m.quad(
      [cx - ux * b - (vx * l) / 2, y1 - 0.2, cz - uz * b - (vz * l) / 2],
      [cx + ux * b - (vx * l) / 2, y1 - 0.2, cz + uz * b - (vz * l) / 2],
      [cx + ux * b + (vx * l) / 2, y1 - 0.2, cz + uz * b + (vz * l) / 2],
      [cx - ux * b + (vx * l) / 2, y1 - 0.2, cz - uz * b + (vz * l) / 2],
      VIGA,
      [0, -1, 0],
    );
  }
}

function salaEstrecha(
  m: Malla,
  ins: P2[],
  ab: { s0: number; s1: number; y: number },
  pa: P2,
  ux: number,
  uz: number,
  a: number,
  b: number,
  suelo: (x: number, z: number) => number,
  e: Edificio,
  abrir: AbrirSala,
  baja: number,
) {
  if (ins.length < 3) return;
  const gp = suelo(pa[0] + (ux * (ab.s0 + ab.s1)) / 2, pa[1] + (uz * (ab.s0 + ab.s1)) / 2);
  const y0 = Math.max(gp, ...ins.map(([x, z]) => suelo(x, z))) + 0.06,
    y1 = Math.max(y0 + 2.8, e.h1 + baja - 0.1);
  abrir(ins, y0, { u: [pa[0] + ux * ab.s0, pa[1] + uz * ab.s0], w: [pa[0] + ux * ab.s1, pa[1] + uz * ab.s1], g: gp });
  const sP = (q: P2) => (q[0] - pa[0]) * ux + (q[1] - pa[1]) * uz;
  const enPuerta = (q: P2, r: P2) =>
    Math.abs(-((q[0] - pa[0]) * uz - (q[1] - pa[1]) * ux)) < 0.6 &&
    Math.abs(-((r[0] - pa[0]) * uz - (r[1] - pa[1]) * ux)) < 0.6;
  const cx = ins.reduce((t, q) => t + q[0], 0) / ins.length,
    cz = ins.reduce((t, q) => t + q[1], 0) / ins.length;
  for (let i = 0; i < ins.length; i++) {
    const p = ins[i],
      q = ins[(i + 1) % ins.length],
      L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 1e-3) continue;
    const nx = cx - (p[0] + q[0]) / 2,
      nz = cz - (p[1] + q[1]) / 2,
      dn: V3 = [nx, 0, nz];
    const pared = (u: P2, w: P2, ya: number) =>
      m.quad([u[0], ya, u[1]], [w[0], ya, w[1]], [w[0], y1, w[1]], [u[0], y1, u[1]], '#e8e1d2', dn);
    if (enPuerta(p, q)) {
      const at = (s: number): P2 => {
        const f = (s - sP(p)) / (sP(q) - sP(p));
        return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      };
      const lo = Math.min(sP(p), sP(q)),
        hi = Math.max(sP(p), sP(q));
      if (ab.s0 > lo) pared(at(lo), at(ab.s0), y0 - 0.1);
      if (ab.s1 < hi) pared(at(ab.s1), at(hi), y0 - 0.1);
      pared(at(ab.s0), at(ab.s1), ab.y);
      const [u0, w0] = [at(ab.s0), at(ab.s1)],
        gu = Math.min(gp, suelo(u0[0], u0[1]), suelo(w0[0], w0[1])) - 0.1;
      m.quad([u0[0], gu, u0[1]], [w0[0], gu, w0[1]], [w0[0], y0, w0[1]], [u0[0], y0, u0[1]], '#b9ab92', [
        -dn[0],
        0,
        -dn[2],
      ]);
      for (const [r0, r1] of [
        [lo, ab.s0],
        [ab.s1, hi],
      ])
        if (r1 > r0) {
          const [e0, e1] = [at(r0), at(r1)];
          m.quad(
            [e0[0], y0 - 0.1, e0[1]],
            [e1[0], y0 - 0.1, e1[1]],
            [e1[0], y0 + 0.12, e1[1]],
            [e0[0], y0 + 0.12, e0[1]],
            '#8a7d6c',
            dn,
          );
        }
      continue;
    } else pared(p, q, y0 - 0.1);
    m.quad(
      [p[0], y0 - 0.1, p[1]],
      [q[0], y0 - 0.1, q[1]],
      [q[0], y0 + 0.12, q[1]],
      [p[0], y0 + 0.12, p[1]],
      '#8a7d6c',
      dn,
    );
  }
  void a;
  void b;
  const v = ins.map(([x, z]) => new Vector2(x, z));
  const horario = ShapeUtils.isClockWise(v);
  for (const [i, j, k] of ShapeUtils.triangulateShape(v, [])) {
    const [A, B, C] = horario ? [ins[i], ins[k], ins[j]] : [ins[i], ins[j], ins[k]];
    m.tri([A[0], y0, A[1]], [C[0], y0, C[1]], [B[0], y0, B[1]], '#a39b8e', [0, 1, 0]);
    m.tri([A[0], y1, A[1]], [B[0], y1, B[1]], [C[0], y1, C[1]], '#d9d1c1', [0, -1, 0]);
  }
}

function recortar(poli: P2[], f: (p: P2) => number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < poli.length; i++) {
    const a = poli[i],
      b = poli[(i + 1) % poli.length],
      fa = f(a),
      fb = f(b);
    if (fa >= 0) out.push(a);
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
