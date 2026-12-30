// Lo que cada parte saca de sus vecinas: qué aristas son medianeras y qué ficha de fachada hereda.
import { pares, type Edificio, type Fachada } from '../datos.ts';
import type { Segmento } from './colision.ts';

type P2 = [number, number];

export function medianeras(eds: Edificio[]) {
  const celdas = new Map<string, { b: number; s: Segmento }[]>();
  const todos: { b: number; s: Segmento }[] = [];
  eds.forEach((e, b) => {
    const r = pares(e.p);
    r.forEach((p, k) => {
      const q = r[(k + 1) % r.length];
      const it = { b, s: [p[0], p[1], q[0], q[1]] as Segmento };
      todos.push(it);
      const i0 = Math.floor(Math.min(p[0], q[0]) / 4),
        i1 = Math.floor(Math.max(p[0], q[0]) / 4);
      const j0 = Math.floor(Math.min(p[1], q[1]) / 4),
        j1 = Math.floor(Math.max(p[1], q[1]) / 4);
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const kk = i + ',' + j;
          (celdas.get(kk) ?? celdas.set(kk, []).get(kk)!).push(it);
        }
    });
  });
  return (b: number, p: P2, q: P2) => {
    const mx = (p[0] + q[0]) / 2,
      mz = (p[1] + q[1]) / 2;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
      ux = (q[0] - p[0]) / l,
      uz = (q[1] - p[1]) / l;
    for (const o of celdas.get(Math.floor(mx / 4) + ',' + Math.floor(mz / 4)) ?? []) {
      if (o.b === b) continue;
      const [ax, az, bx, bz] = o.s;
      const ol = Math.hypot(bx - ax, bz - az) || 1,
        ox = (bx - ax) / ol,
        oz = (bz - az) / ol;
      if (Math.abs(ux * oz - uz * ox) > 0.18) continue;
      const t = Math.max(0, Math.min(1, ((mx - ax) * ox + (mz - az) * oz) / ol));
      if (Math.hypot(mx - ax - ox * ol * t, mz - az - oz * ol * t) < 0.45) return true;
    }
    return false;
  };
}

export const esNave = (e: Edificio) => e.uso === 'industrial' || e.uso === 'agricola';
export const centro = (r: P2[]) => r.reduce((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0]);

export function fichas(eds: Edificio[]): Fachada[] {
  const cs = eds.map((e) => centro(pares(e.p)));
  const con = eds.map((e, i) => (e.fachada ? i : -1)).filter((i) => i >= 0);
  return eds.map((e, i) => {
    if (e.fachada) return e.fachada;
    let mejor = -1,
      md = Infinity;
    for (const j of con) {
      if (esNave(eds[j]) !== esNave(e)) continue;
      const d = Math.hypot(cs[j][0] - cs[i][0], cs[j][1] - cs[i][1]);
      if (d < md) {
        md = d;
        mejor = j;
      }
    }
    if (mejor < 0) return esNave(e) ? { m: 'b', c: '#e4e0d6', k: '#9aa0a6' } : { m: 'r', c: '#efe4cc', k: '#6e4a32' };
    const f: Fachada = { ...eds[mejor].fachada! };
    delete f.frente;
    delete f.h;
    delete f.b;
    delete f.arco;
    delete f.mi;
    delete f.bc;
    delete f.te;
    delete f.e;
    return f;
  });
}
