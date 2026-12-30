import { Color } from 'three';
import { azar, type Edificio, type Fachada } from '../datos.ts';
import { colorCristal, CRISTAL } from './cristal.ts';
import { Malla } from './malla.ts';
import { Pared } from './pared.ts';

const SILLAR = '#bfa172',
  SILLAR_CLARO = '#cdb791',
  FORJA = '#27231f';
const MADERA = '#5a3d2b',
  LOSA = '#bdb3a2',
  ENCALADO = '#f1ede6';

export type ContextoFachada = {
  baja: number;
  planta: number;
  e: Edificio;
  f: Fachada;
  ale: number;
  vuelo: number;
  rnd: (k: string) => number;
  suelo: (x: number, z: number) => number;
  carp: Color;
  puerta: Color;
  piedra: boolean;
  alfeizar: string;
  /** Vivienda con gente: algunas ventanas se encienden de noche. */
  habitada: boolean;
  hueco: { s0: number; s1: number; y: number; y0?: number } | null;
};

export function fachada(m: Malla, P: Pared, c: ContextoFachada, principal: boolean, nave: boolean, sem: string) {
  const { e, f, ale, rnd } = c,
    L = P.L;
  if (L < 2.2) return;
  const g = (s: number) => c.suelo(...(P.en(s, 0, 0.6).filter((_, i) => i !== 1) as [number, number]));
  const r = (k: string) => rnd(sem + k);
  const margen = Math.min(0.8, L * 0.2);
  const n = Math.max(1, Math.floor((L - 2 * margen + 0.4) / 2.8));
  const sx = (i: number) => margen + ((i + 0.5) * (L - 2 * margen)) / n;
  const plantas = Math.max(1, e.plantas ?? 1);
  const piso = (k: number) => e.h1 + c.baja + (k - 1) * c.planta;

  if (f.pu === 'ciega') return;
  if (principal && f.h) {
    compuesta(m, P, c, f.h, g);
    return;
  }
  for (const o of f.otras ?? []) {
    const [x0, z0, x1, z1] = o.frente,
      [ex, , ez] = P.en(L, 0, 0);
    const cerca = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz) < 0.3;
    if ((cerca(P.x, P.z, x0, z0) && cerca(ex, ez, x1, z1)) || (cerca(P.x, P.z, x1, z1) && cerca(ex, ez, x0, z0))) {
      compuesta(m, P, c, o.h, g);
      return;
    }
  }

  if (nave || f.m === 'b') {
    if (f.po !== 'no' && (principal || (L > 7 && r('p') < 0.4)) && L > 3) {
      const i = Math.floor(r('i') * n),
        s = sx(i),
        w = Math.min(f.m === 'b' ? 3.8 : 2.6, L * 0.45);
      const h = Math.min(f.m === 'b' ? 3.6 : 2.7, ale - g(s) - 0.4);
      if (h > 1.6) porton(m, P, s, g(s), w, h, c.carp, f.po === 'metal' || f.m === 'b');
    }
    for (let i = 0; i < n; i++) {
      if (r('v' + i) < 0.55) continue;
      const s = sx(i) + 1.4,
        y1 = ale - 0.5;
      if (s < L - 0.6 && y1 - 0.5 > g(s) + 2)
        ventana(m, P, s, y1 - 0.5, y1, 0.6, c, { persiana: false, alfeizar: false });
    }
    return;
  }

  const puerta =
    f.pu === 'no'
      ? -1
      : principal
        ? n > 2
          ? 1 + Math.floor(r('p') * (n - 2))
          : Math.floor(r('p') * n)
        : r('p') < 0.25
          ? Math.floor(r('pp') * n)
          : -1;
  let porton_ = -1;
  if (principal && f.po && n >= 2) porton_ = (puerta + 1 + Math.floor(r('po') * (n - 1))) % n;
  const orden = [...Array(n).keys()].sort(
    (a, b) => Math.abs(a - (puerta < 0 ? (n - 1) / 2 : puerta)) - Math.abs(b - (puerta < 0 ? (n - 1) / 2 : puerta)),
  );
  const balcones = new Set<string>();
  if (plantas >= 2) {
    let nb = principal ? (f.b ?? (r('nb') < 0.45 ? 1 + Math.floor(r('nb2') * 2) : 0)) : r('nb') < 0.12 ? 1 : 0;
    for (let k = 1; k < plantas && nb > 0; k++)
      for (const i of orden) {
        if (nb <= 0) break;
        balcones.add(k + ',' + i);
        nb--;
      }
  }
  const mirador = principal && f.mi && plantas >= 2 ? `${plantas >= 3 ? 2 : 1},${orden[Math.min(1, n - 1)]}` : '';
  const rejas = f.rj ? 0.8 : 0.45;

  for (let i = 0; i < n; i++) {
    const s = sx(i),
      gs = g(s);
    if (i === puerta) puertaCasa(m, P, s, gs, c, principal && !!f.arco, false);
    else if (i === porton_)
      porton(
        m,
        P,
        s,
        gs,
        Math.min(2.6, (L - 2 * margen) / n - 0.4),
        Math.min(2.7, ale - gs - 0.5),
        c.carp,
        f.po === 'metal',
      );
    else if (r('b' + i) > (principal ? 0.12 : 0.4))
      ventana(m, P, s, gs + 1.0, gs + 2.2, 0.8, c, { reja: r('r' + i) < rejas, persiana: true, alfeizar: true });
    const corridos =
      principal && f.bc ? [...balcones].filter((b) => b.startsWith('1,')).map((b) => sx(+b.split(',')[1])) : [];
    for (let k = 1; k < plantas; k++) {
      const y = piso(k),
        key = k + ',' + i;
      if (y + 2.1 > ale - 0.2) break;
      if (key === mirador) {
        mirador_(m, P, s, y, c);
        continue;
      }
      if (balcones.has(key)) {
        ventana(m, P, s, y + 0.02, y + 2.1, 0.95, c, { persiana: true, alfeizar: false });
        if (!(k === 1 && corridos.length > 1)) balcon(m, P, s - 0.5, s + 0.5, y);
        continue;
      }
      if (k === plantas - 1 && plantas >= 3 && r('g' + i) < 0.6) {
        ventana(m, P, s, y + 0.9, y + 1.5, 0.6, c, { persiana: r('gp') < 0.4, alfeizar: false });
        continue;
      }
      if (r('w' + k + i) < (principal ? 0.97 : 0.75))
        ventana(m, P, s, y + 0.75, y + 2.05, 0.85, c, { persiana: true, alfeizar: true });
    }
    if (i === 0 && corridos.length > 1) balcon(m, P, Math.min(...corridos) - 0.5, Math.max(...corridos) + 0.5, piso(1));
  }
}

function compuesta(m: Malla, P: Pared, c: ContextoFachada, h: string, g: (s: number) => number) {
  const { e, f, ale } = c,
    L = P.L;
  const filas = h.split('/').map((fila) => fila.trim().split(/\s+/));
  const margen = Math.min(0.6, L * 0.12);
  const yB = e.h1 + c.baja;
  const libre = ale - 0.25 - yB;
  const hp = filas.length > 1 ? Math.min(c.planta, libre / (filas.length - 1)) : c.planta;
  const caben = hp >= 1.5 ? filas.length : 1 + Math.max(0, Math.floor(libre / 1.5));
  const hq = filas.length > 1 && caben > 1 ? Math.min(c.planta, libre / (caben - 1)) : c.planta,
    fk = hq / c.planta;
  const corrido = !!f.bc;
  filas.forEach((fila, k) => {
    const n = fila.length,
      hueco = (L - 2 * margen) / n;
    const sx = (i: number) => L - margen - (i + 0.5) * hueco;
    if (k >= caben) {
      if (k === filas.length - 1 && fila.every((t) => t === 'v' || t === '_'))
        fila.forEach((t, i) => {
          const s = sx(i);
          if (t === 'v' && ale - 0.9 > g(s) + 2.9)
            ventana(m, P, s, ale - 1.0, ale - 0.45, 0.55, c, { persiana: false, alfeizar: false });
        });
      return;
    }
    const balcones: number[] = [];
    fila.forEach((t, i) => {
      const s = sx(i),
        w = Math.max(0.5, hueco - 0.3);
      if (k === 0) {
        const gs = g(s);
        if (t === 'O') puertaAbierta(m, P, s, gs, Math.min(2.4, hueco - 0.3), Math.min(2.5, ale - gs - 0.5), c);
        else if (t === 'H') porche(m, P, s, gs, Math.min(1.6, hueco - 0.3), Math.min(2.4, ale - gs - 0.5), c);
        else if (t === 'D') puertaEntornada(m, P, s, gs, Math.min(1.05, hueco - 0.3), Math.min(2.2, ale - gs - 0.5), c);
        else if (t === 'P') puertaCasa(m, P, s, gs, c, false, false);
        else if (t === 'A') puertaCasa(m, P, s, gs, c, true, false, Math.min(2.5, hueco - 0.2));
        else if (t === 'G')
          porton(
            m,
            P,
            s,
            gs,
            Math.min(f.gw ?? (f.m === 'b' ? 3.6 : 2.6), w),
            Math.min(f.gh ?? (f.m === 'b' ? 3.6 : 2.7), ale - gs - 0.5),
            c.carp,
            f.po === 'metal' || f.m === 'b',
          );
        else if (t === 'V' || t === 'R' || t === 'B')
          ventana(m, P, s, gs + 1.0, gs + 2.2, Math.min(0.85, w), c, {
            reja: t === 'R' || (!!f.rj && hueco < 2),
            persiana: true,
            alfeizar: true,
          });
        else if (t === 'v')
          ventana(m, P, s, gs + 1.7, gs + 2.3, Math.min(0.55, w), c, { persiana: false, alfeizar: false });
        else if (t === 'M') mirador_(m, P, s, gs + 0.6, c);
        return;
      }
      const y = yB + (k - 1) * hq;
      if (t === 'B' && hq >= 2.3) {
        ventana(m, P, s, y + 0.02, y + 2.1 * fk, Math.min(0.95, w), c, { persiana: true, alfeizar: false });
        if (corrido && k === 1) balcones.push(s);
        else balcon(m, P, s - 0.5, s + 0.5, y);
      } else if (t === 'M' && hq >= 2.3) mirador_(m, P, s, y, c);
      else if (t === 'v')
        ventana(m, P, s, y + 0.9 * fk, y + 1.5 * fk, Math.min(0.6, w), c, { persiana: false, alfeizar: false });
      else if (t !== '_')
        ventana(m, P, s, y + 0.75 * fk, y + 2.05 * fk, Math.min(0.85, w), c, {
          reja: t === 'R',
          persiana: true,
          alfeizar: true,
        });
    });
    if (balcones.length === 1) balcon(m, P, balcones[0] - 0.5, balcones[0] + 0.5, yB);
    else if (balcones.length > 1) balcon(m, P, Math.min(...balcones) - 0.5, Math.max(...balcones) + 0.5, yB);
  });
}

type Opciones = { reja?: boolean; persiana?: boolean; alfeizar?: boolean };

function ventana(m: Malla, P: Pared, s: number, y0: number, y1: number, w: number, c: ContextoFachada, o: Opciones) {
  if (y1 > c.ale - 0.25) {
    const d = y1 - (c.ale - 0.25);
    y0 -= d;
    y1 -= d;
  }
  if (y1 - y0 < 0.4 || s - w / 2 < 0.25 || s + w / 2 > P.L - 0.25) return;
  const a = s - w / 2,
    b = s + w / 2;
  if (c.f.rc) P.plano(m, a - 0.15, b + 0.15, y0 - 0.15, y1 + 0.15, 0.03, c.f.rc === 'piedra' ? SILLAR_CLARO : c.f.rc);
  else if (c.piedra) P.caja(m, a - 0.18, b + 0.18, y1, y1 + 0.24, 0, 0.035, SILLAR_CLARO);
  P.plano(m, a, b, y0, y1, 0.05, c.carp);
  P.plano(
    m,
    a + 0.07,
    b - 0.07,
    y0 + 0.07,
    y1 - 0.07,
    0.06,
    colorCristal(c.habitada ? c.rnd('luz' + [P.x, P.z, s, y0].map((v) => v.toFixed(1))) : null),
  );
  if (o.persiana) {
    const h = (y1 - y0 - 0.1) * (0.2 + c.rnd('ps' + s.toFixed(1) + y0.toFixed(1)) * 0.5);
    P.plano(m, a + 0.03, b - 0.03, y1 - 0.05 - h, y1 - 0.05, 0.07, c.carp);
  }
  if (o.alfeizar) P.caja(m, a - 0.08, b + 0.08, y0 - 0.07, y0, 0, 0.11, c.alfeizar);
  if (o.reja) {
    const d = 0.13;
    for (let x = a + 0.06; x < b - 0.03; x += 0.12) P.plano(m, x - 0.012, x + 0.012, y0 - 0.06, y1 + 0.06, d, FORJA);
    for (const y of [y0 - 0.02, y1 + 0.02, (y0 + y1) / 2])
      P.plano(m, a - 0.03, b + 0.03, y - 0.015, y + 0.015, d, FORJA);
    for (const x of [a - 0.03, b + 0.03])
      for (const y of [y0 - 0.02, y1 + 0.02]) P.lamina(m, x, y - 0.015, y + 0.015, 0, d, FORJA);
  }
}

function puertaCasa(
  m: Malla,
  P: Pared,
  s: number,
  g: number,
  c: ContextoFachada,
  arco: boolean,
  escalinata: boolean,
  ancho = 2.5,
) {
  if (escalinata) {
    gradas(m, P, s, g);
    g += 0.51;
  }
  const oscuro = c.puerta.clone().multiplyScalar(0.7);
  if (arco) {
    const k = Math.max(0.68, Math.min(1, ancho / 2.5));
    P.arco(m, s, 2.5 * k, g, g + 3.45 * (0.3 + 0.7 * k), 0.03, SILLAR_CLARO);
    P.arco(m, s, 1.7 * k, g, g + 3.0 * (0.3 + 0.7 * k), 0.05, c.puerta);
    P.plano(m, s - 0.015, s + 0.015, g + 0.05, g + 2.9 * (0.3 + 0.7 * k), 0.06, oscuro);
    return;
  }
  const w = 1.1,
    h = 2.3;
  const k = c.rnd('ti' + s.toFixed(1));
  if (k < 0.4 && c.f.e !== 'mal')
    for (const lado of k < 0.15 ? [-1, 1] : [k < 0.27 ? -1 : 1]) {
      const x = s + lado * (w / 2 + 0.45);
      if (x < 0.4 || x > P.L - 0.4) continue;
      P.caja(m, x - 0.17, x + 0.17, g - 0.1, g + 0.32, 0.12, 0.46, '#a95f3d');
      P.caja(m, x - 0.24, x + 0.24, g + 0.32, g + 0.7 + k, 0.06, 0.52, '#4d7a35');
      if (k < 0.3) P.caja(m, x - 0.18, x + 0.18, g + 0.6 + k, g + 0.75 + k, 0.1, 0.48, k < 0.1 ? '#e6d34a' : '#c8384a');
    }
  if (c.piedra || c.f.rc)
    P.plano(
      m,
      s - w / 2 - 0.2,
      s + w / 2 + 0.2,
      g,
      g + h + 0.24,
      0.03,
      c.f.rc && c.f.rc !== 'piedra' ? c.f.rc : SILLAR_CLARO,
    );
  P.plano(m, s - w / 2, s + w / 2, g, g + h, 0.05, c.puerta);
  P.plano(m, s - w / 2 + 0.1, s + w / 2 - 0.1, g + h * 0.62, g + h - 0.12, 0.06, oscuro);
  P.caja(m, s - w / 2 - 0.12, s + w / 2 + 0.12, g - 0.15, g + 0.12, 0, 0.32, SILLAR_CLARO);
}

function gradas(m: Malla, P: Pared, s: number, g: number) {
  for (let i = 0; i < 3; i++) {
    const R = 2.6 - i * 0.6,
      y = g + 0.17 * (i + 1),
      n = 10;
    for (let k = 0; k < n; k++) {
      const a = (Math.PI * k) / n,
        b = (Math.PI * (k + 1)) / n;
      const pa = P.en(s + Math.cos(a) * R, y, Math.sin(a) * R),
        pb = P.en(s + Math.cos(b) * R, y, Math.sin(b) * R);
      m.tri(P.en(s, y, 0), pa, pb, SILLAR_CLARO, [0, 1, 0]);
      m.quad([pa[0], y - 0.6, pa[2]], [pb[0], y - 0.6, pb[2]], pb, pa, LOSA, [
        Math.cos((a + b) / 2) * P.ux + Math.sin((a + b) / 2) * P.nx,
        0,
        Math.cos((a + b) / 2) * P.uz + Math.sin((a + b) / 2) * P.nz,
      ]);
    }
  }
  for (const d of [-1, 1]) P.caja(m, s + d * 3.1 - 0.3, s + d * 3.1 + 0.3, g - 0.2, g + 1.1, 0.6, 1.2, SILLAR);
}

function porton(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: Color, metal: boolean) {
  if (s - w / 2 < 0.2 || s + w / 2 > P.L - 0.2 || h < 1.5) return;
  const col = metal ? c : c.clone().lerp(new Color('#5b3f2a'), 0.3),
    oscuro = col.clone().multiplyScalar(0.72);
  P.plano(m, s - w / 2 - 0.12, s + w / 2 + 0.12, g, g + h + 0.18, 0.03, metal ? '#8a8a86' : MADERA);
  P.plano(m, s - w / 2, s + w / 2, g, g + h, 0.05, col);
  if (metal)
    for (let y = g + 0.3; y < g + h - 0.1; y += 0.32) P.plano(m, s - w / 2, s + w / 2, y, y + 0.04, 0.06, oscuro);
  else
    for (let x = s - w / 2 + 0.2; x < s + w / 2 - 0.1; x += 0.2)
      P.plano(m, x - 0.012, x + 0.012, g, g + h, 0.06, oscuro);
  P.plano(m, s - 0.02, s + 0.02, g, g + h, 0.065, oscuro);
}

function puertaEntornada(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: ContextoFachada) {
  if (s - w / 2 < 0.3 || s + w / 2 > P.L - 0.3 || h < 1.9) return;
  const s0 = s - w / 2,
    s1 = s + w / 2,
    G = 0.35,
    hoja = c.carp.clone().lerp(new Color('#5b3f2a'), 0.5);
  c.hueco = { s0, s1, y: g + h };
  for (const [a, b] of [
    [s0 - 0.22, s0],
    [s1, s1 + 0.22],
  ])
    P.caja(m, a, b, g - 0.05, g + h, -G, 0.05, SILLAR_CLARO);
  P.caja(m, s0 - 0.3, s1 + 0.3, g + h, g + h + 0.22, -G, 0.08, '#5e4330');
  P.caja(m, s0 - 0.1, s1 + 0.1, g - 0.05, g + 0.04, -G, 0.12, SILLAR_CLARO);
  P.caja(m, s1 - 0.05, s1, g + 0.04, g + h - 0.03, -G - w + 0.05, -G, hoja);
  for (const [y0, y1] of [
    [0.25, 0.95],
    [1.15, h - 0.25],
  ])
    P.caja(m, s1 - 0.07, s1 - 0.05, g + y0, g + y1, -G - w + 0.2, -G - 0.15, '#3e2a1c');
}

function porche(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: ContextoFachada) {
  if (s - w / 2 < 0.2 || s + w / 2 > P.L - 0.2 || h < 1.9) return;
  const s0 = s - w / 2,
    s1 = s + w / 2;
  c.hueco = { s0, s1, y: g + h };
  P.caja(m, s1, Math.min(P.L, s1 + 0.5), g - 0.2, g + h + 0.05, -0.02, 0.06, SILLAR_CLARO);
  P.caja(m, s0 - 0.1, s1 + 0.1, g + h, g + h + 0.22, -0.35, 0.05, '#6b4a32');
  P.caja(m, s0 + 0.05, s1 - 0.05, g - 0.2, g + 0.45, -1.45, -1.1, SILLAR_CLARO);
}

function puertaAbierta(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: ContextoFachada) {
  if (s - w / 2 < 0.4 || s + w / 2 > P.L - 0.4 || h < 1.9) return;
  const s0 = s - w / 2,
    s1 = s + w / 2,
    G = 0.35,
    col = c.carp.clone().lerp(new Color('#5b3f2a'), 0.3);
  c.hueco = { s0, s1, y: g + h };
  P.caja(m, s0 - 0.18, s0, g, g + h + 0.2, -G, 0.06, SILLAR_CLARO);
  P.caja(m, s1, s1 + 0.18, g, g + h + 0.2, -G, 0.06, SILLAR_CLARO);
  P.caja(m, s0 - 0.18, s1 + 0.18, g + h, g + h + 0.25, -G, 0.06, SILLAR_CLARO);
  P.caja(m, s0, s1, g + h - 0.02, g + h, -G, 0, SILLAR_CLARO, true);
  P.caja(m, s0, s0 + 0.06, g, g + h - 0.05, -G - w / 2, -G, col);
  P.caja(m, s1 - 0.06, s1, g, g + h - 0.05, -G - w / 2, -G, col);
}

function balcon(m: Malla, P: Pared, s0: number, s1: number, y: number) {
  const v = 0.5,
    a = Math.max(0.1, s0 - 0.25),
    b = Math.min(P.L - 0.1, s1 + 0.25);
  P.caja(m, a, b, y - 0.13, y, 0, v, LOSA);
  for (const x of [a + 0.15, b - 0.15]) P.caja(m, x - 0.06, x + 0.06, y - 0.4, y - 0.13, 0, v * 0.7, LOSA, false);
  const ba = a + 0.03,
    bb = b - 0.03,
    d = v - 0.03,
    H = 1.0;
  for (const yy of [y + 0.08, y + H]) {
    P.caja(m, ba, bb, yy - 0.04, yy, d - 0.03, d, FORJA, false);
    for (const x of [ba, bb]) P.caja(m, x - 0.015, x + 0.015, yy - 0.04, yy, 0, d, FORJA, false);
  }
  for (let x = ba; x <= bb + 1e-3; x += 0.11) P.plano(m, x - 0.01, x + 0.01, y, y + H, d - 0.015, FORJA);
  for (const x of [ba, bb])
    for (let dd = 0.1; dd < d; dd += 0.11) P.lamina(m, x, y, y + H, dd - 0.01, dd + 0.01, FORJA);
  const k = azar(P.x * 13 + P.z * 7 + s0 * 3 + y);
  if (k < 0.55) {
    const n = 1 + Math.floor(k * 5);
    for (let i = 0; i < n; i++) {
      const x = ba + 0.25 + ((i + 0.5) * (bb - ba - 0.5)) / n;
      P.caja(m, x - 0.11, x + 0.11, y, y + 0.2, 0.12, 0.34, '#a95f3d', false);
      P.caja(m, x - 0.15, x + 0.15, y + 0.2, y + 0.38, 0.09, 0.4, azar(x + y) < 0.5 ? '#c8384a' : '#4d7a35', false);
    }
  }
}

function mirador_(m: Malla, P: Pared, s: number, y: number, c: ContextoFachada) {
  const w = 1.8,
    d = 0.6,
    h = 2.25;
  if (s - w / 2 < 0.2 || s + w / 2 > P.L - 0.2) return;
  P.caja(m, s - w / 2 - 0.1, s + w / 2 + 0.1, y - 0.2, y, 0, d + 0.1, LOSA);
  P.caja(m, s - w / 2, s + w / 2, y, y + h, 0, d, c.f.mp ? SILLAR_CLARO : ENCALADO, false);
  for (let i = 0; i < 3; i++) {
    const a = s - w / 2 + 0.08 + (i * (w - 0.16)) / 3,
      b = a + (w - 0.16) / 3 - 0.06;
    if (c.f.mp) P.plano(m, a - 0.04, b + 0.04, y + 0.81, y + h - 0.08, d + 0.005, c.carp);
    P.plano(m, a, b, y + 0.85, y + h - 0.12, d + 0.01, CRISTAL);
  }
  P.caja(m, s - w / 2 - 0.08, s + w / 2 + 0.08, y + h, y + h + 0.14, 0, d + 0.1, c.carp);
}
