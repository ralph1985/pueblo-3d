// Muros de la construcción procedural: zócalo, planta baja, pisos, esquinas de sillar y huecos de paso.
import { Color } from 'three';
import type { Edificio, Fachada } from '../datos.ts';
import { Malla, matiz, type V3 } from './malla.ts';
import type { FormaCubierta } from './cubiertas.ts';

type P2 = [number, number];
export type Hueco = { s0: number; s1: number; y: number; y0?: number };

const SILLAR = '#bfa172';
const TIPO: Record<string, number> = { s: 1, m: 2, r: 3, l: 4, b: 5, x: 3 };
const cFach = new Color(),
  cZoc = new Color(),
  cPied = new Color();

/** Fija los colores y medidas de una parte y devuelve quien levanta cada una de sus aristas. */
export function pintorParamentos(
  m: Malla,
  e: Edificio,
  f: Fachada,
  t: number,
  rnd: (k: string) => number,
  ruina: boolean,
  baja: number,
  suelo: (x: number, z: number) => number,
  forma: FormaCubierta,
) {
  const { alto, dividirArista } = forma;
  const base = e.h0 - 1.5;
  matiz(f.c, rnd('f'), 0.03, cFach);
  if (ruina) cFach.lerp(new Color('#7a6a56'), 0.35);
  else if (f.e === 'mal') cFach.multiplyScalar(0.9);
  matiz(SILLAR, t, 0.06, cPied);
  const hz = f.z ? (f.zc === 'piedra' ? 1.2 : 0.8 + rnd('z') * 0.35) : 0;
  if (f.z) {
    if (f.zc === 'piedra') cZoc.copy(cPied);
    else matiz(f.zc ?? '#b0553c', t, 0.04, cZoc);
  }
  const tipo = TIPO[f.m] ?? 3;
  const yPiso = e.h1 + baja - 0.1;
  const tipoPiedra = f.pb === 2 ? 2 : 1;
  const esquinas = !ruina && (f.q === 1 || f.m === 'm' || (!e.fachada && f.m === 'r' && rnd('q') < 0.12));
  const esq = (r: P2[], a: number) => {
    const o = r[(a + r.length - 1) % r.length],
      p = r[a],
      q = r[(a + 1) % r.length];
    const u1 = Math.atan2(p[1] - o[1], p[0] - o[0]),
      u2 = Math.atan2(q[1] - p[1], q[0] - p[0]);
    return Math.abs(Math.sin(u2 - u1)) > 0.42 || Math.cos(u2 - u1) < 0;
  };

  return (
    anillo: P2[],
    a: number,
    exterior: boolean,
    ux: number,
    uz: number,
    L: number,
    hq: Hueco | null,
    medianera: boolean,
  ) => {
    const p = anillo[a],
      q = anillo[(a + 1) % anillo.length];
    let trozos = dividirArista(p, q);
    const enHueco = (u: P2, w: P2) =>
      !!hq &&
      ((u[0] + w[0]) / 2 - p[0]) * ux + ((u[1] + w[1]) / 2 - p[1]) * uz > hq.s0 &&
      ((u[0] + w[0]) / 2 - p[0]) * ux + ((u[1] + w[1]) / 2 - p[1]) * uz < hq.s1;
    if (hq) {
      const corte = (t: P2[][], sc: number) =>
        t.flatMap(([u, w]) => {
          const su = (u[0] - p[0]) * ux + (u[1] - p[1]) * uz,
            sw = (w[0] - p[0]) * ux + (w[1] - p[1]) * uz;
          if ((sc - su) * (sc - sw) >= 0) return [[u, w]];
          const c: P2 = [p[0] + ux * sc, p[1] + uz * sc];
          return [
            [u, c],
            [c, w],
          ];
        });
      trozos = corte(corte(trozos, hq.s0), hq.s1);
    }
    const fuera: V3 = [uz, 0, -ux];
    const qq = exterior && esquinas ? (esq(anillo, a) ? 10 : 0) + (esq(anillo, (a + 1) % anillo.length) ? 20 : 0) : 0;
    const banda = (u: P2, w: P2, yu0: number, yw0: number, yu1: number, yw1: number, c: Color, tp: number) => {
      if (yu1 <= yu0 + 1e-3 && yw1 <= yw0 + 1e-3) return;
      m.marco = tp ? { ox: p[0], oz: p[1], ux, uz, tipo: tp, L } : null;
      m.quad(
        [u[0], yu0, u[1]],
        [w[0], yw0, w[1]],
        [w[0], Math.max(yw0, yw1), w[1]],
        [u[0], Math.max(yu0, yu1), u[1]],
        c,
        fuera,
      );
    };
    const gz = (x: number, z: number) => suelo(x + uz * 0.6, z - ux * 0.6);
    for (const [u, w] of trozos) {
      const au = alto(u[0], u[1]),
        aw = alto(w[0], w[1]);
      let lu = base,
        lw = base;
      if (hq && enHueco(u, w)) {
        if (hq.y0 !== undefined && hq.y0 > base + 0.05)
          banda(u, w, base, base, hq.y0, hq.y0, cFach, tipo === 1 || tipo === 4 || tipo === 5 ? tipo : tipo);
        banda(u, w, hq.y, hq.y, au, aw, cFach, tipo === 1 || tipo === 4 || tipo === 5 ? tipo : tipo);
        continue;
      }
      if (hz && !medianera) {
        const zu = Math.min(gz(u[0], u[1]) + hz, au - 0.3),
          zw = Math.min(gz(w[0], w[1]) + hz, aw - 0.3);
        banda(u, w, lu, lw, zu, zw, cZoc, f.zc === 'piedra' ? 1 : 0);
        lu = zu;
        lw = zw;
      }
      if (f.m === 'x') {
        const pu = Math.min(Math.max(yPiso, lu), au),
          pw = Math.min(Math.max(yPiso, lw), aw);
        if (f.pb === 2) {
          banda(u, w, lu, lw, pu, pw, cFach, (f.pj ? 6 : 3) + qq);
          banda(u, w, pu, pw, au, aw, cPied, tipoPiedra);
        } else {
          banda(u, w, lu, lw, pu, pw, cPied, tipoPiedra);
          banda(u, w, pu, pw, au, aw, cFach, 3 + qq);
        }
      } else banda(u, w, lu, lw, au, aw, cFach, tipo === 1 || tipo === 4 || tipo === 5 ? tipo : tipo + qq);
    }
    m.marco = null;
  };
}
