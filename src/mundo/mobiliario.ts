import { azar, type Datos } from '../datos';
import { Malla, matiz } from './malla';
import { Pared } from './pared';
import { bola, poste, prisma, type Suelo } from './piezas';
import type { Segmento } from './colision';
import type { Farol } from './luces';

const FORJA = '#1f1d1b',
  MADERA = '#7a5a3c',
  TIERRA = '#b0603c',
  HOJA = '#56783a',
  GRIS = '#8f969a';

export const FAROLAS = new Set(['farola_pared', 'farola_pie', 'farola_pie_muro']);

export function mallaMobiliario(d: Datos, suelo: Suelo) {
  const m = new Malla(),
    segmentos: Segmento[] = [],
    faroles: Farol[] = [];
  const tramos: [number, number, number, number][] = [];
  for (const c of d.calles)
    for (let k = 0; k + 3 < c.p.length; k += 3) tramos.push([c.p[k], c.p[k + 2], c.p[k + 3], c.p[k + 5]]);
  const haciaCalle = (x: number, z: number) => {
    let md = Infinity,
      bx = x,
      bz = z + 1;
    for (const [ax, az, cx, cz] of tramos) {
      const ex = cx - ax,
        ez = cz - az,
        l2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)),
        px = ax + ex * t,
        pz = az + ez * t;
      const dd = Math.hypot(px - x, pz - z);
      if (dd < md) {
        md = dd;
        bx = px;
        bz = pz;
      }
    }
    return md < 0.3 ? 0 : (Math.atan2(bx - x, -(bz - z)) * 180) / Math.PI;
  };
  const marco = (x: number, z: number, r: number, atras: number) => {
    const a = (r * Math.PI) / 180,
      nx = Math.sin(a),
      nz = -Math.cos(a);
    return new Pared(x - nx * atras, z - nz * atras, -nz, nx, 1);
  };
  const choca = (P: Pared, s0: number, s1: number, d0: number, d1: number) => {
    const c = [P.en(s0, 0, d0), P.en(s1, 0, d0), P.en(s1, 0, d1), P.en(s0, 0, d1)];
    for (let k = 0; k < 4; k++) segmentos.push([c[k][0], c[k][2], c[(k + 1) % 4][0], c[(k + 1) % 4][2]]);
  };
  const planta = (x: number, y: number, z: number, r: number, k: number) => {
    bola(m, x, y + r * 0.8, z, r, matiz(HOJA, azar(k), 0.08).getStyle());
    bola(m, x + r * 0.35, y + r * 1.2, z - r * 0.2, r * 0.6, matiz('#6a8c42', azar(k + 1), 0.08).getStyle());
  };

  (d.mobiliario ?? []).forEach((p, i) => {
    const r = p.r ?? haciaCalle(p.x, p.z),
      g = suelo(p.x, p.z);
    switch (p.t) {
      case 'farola_pared': {
        const P = marco(p.x, p.z, r, 0),
          y = g + 3.7;
        P.caja(m, -0.06, 0.06, y - 0.12, y + 0.12, 0, 0.05, FORJA);
        P.caja(m, -0.025, 0.025, y - 0.025, y + 0.025, 0, 0.62, FORJA, false);
        P.caja(m, -0.02, 0.02, y - 0.32, y, 0.02, 0.06, FORJA, false);
        P.caja(m, -0.11, 0.11, y - 0.5, y - 0.12, 0.49, 0.71, '#efe2b4');
        for (const [a, b] of [
          [-0.12, -0.1],
          [0.1, 0.12],
        ])
          P.caja(m, a, b, y - 0.52, y - 0.1, 0.48, 0.72, FORJA, false);
        P.caja(m, -0.15, 0.15, y - 0.12, y - 0.04, 0.45, 0.75, FORJA);
        faroles.push(P.en(0, y - 0.31, 0.6));
        break;
      }
      case 'farola_pie':
      case 'farola_pie_muro': {
        const P = marco(p.x, p.z, r, 0),
          alto = p.t === 'farola_pie' ? 7 : 6;
        poste(m, p.x, p.z, g - 0.3, g + alto, 0.14, GRIS);
        P.caja(m, -0.04, 0.04, g + alto - 0.1, g + alto, 0, 1.4, GRIS);
        P.caja(m, -0.16, 0.16, g + alto - 0.16, g + alto - 0.02, 1.1, 1.75, '#6d7478');
        P.caja(m, -0.12, 0.12, g + alto - 0.2, g + alto - 0.16, 1.15, 1.7, '#f3ecd2');
        faroles.push(P.en(0, g + alto - 0.25, 1.42));
        segmentos.push([p.x - 0.1, p.z, p.x + 0.1, p.z], [p.x, p.z - 0.1, p.x, p.z + 0.1]);
        break;
      }
      case 'banco': {
        const P = marco(p.x, p.z, r, 0.45),
          y = g;
        P.caja(m, -0.8, 0.8, y + 0.42, y + 0.47, 0.05, 0.48, MADERA);
        P.caja(m, -0.8, 0.8, y + 0.55, y + 0.9, 0.02, 0.07, MADERA);
        for (const s of [-0.68, 0.68]) P.caja(m, s - 0.03, s + 0.03, y, y + 0.42, 0.1, 0.44, FORJA);
        choca(P, -0.8, 0.8, 0, 0.5);
        break;
      }
      case 'banco_largo': {
        const P = marco(p.x, p.z, r, 0.5),
          y = g;
        for (const dd of [0.12, 0.27, 0.42])
          P.caja(m, -1.25, 1.25, y + 0.44, y + 0.48, dd - 0.06, dd + 0.06, '#5e3d28');
        for (const h of [0.62, 0.8]) P.caja(m, -1.25, 1.25, y + h, y + h + 0.1, 0.03, 0.07, '#5e3d28');
        for (const s of [-1.05, 0, 1.05]) {
          P.caja(m, s - 0.03, s + 0.03, y, y + 0.44, 0.35, 0.4, '#4a4744');
          P.caja(m, s - 0.03, s + 0.03, y, y + 0.92, 0.04, 0.08, '#4a4744');
        }
        choca(P, -1.25, 1.25, 0, 0.5);
        break;
      }
      case 'mesa_picnic': {
        const P = marco(p.x, p.z, r, 0.5),
          y = g;
        P.caja(m, -1.2, 1.2, y + 0.72, y + 0.78, 0.6, 1.4, '#6b4630');
        for (const sv of [-1.0, 1.0])
          for (const dd of [0.7, 1.3]) P.caja(m, sv - 0.04, sv + 0.04, y, y + 0.72, dd - 0.04, dd + 0.04, '#4a4744');
        for (const dd of [1.63, 1.78, 1.93])
          P.caja(m, -1.25, 1.25, y + 0.44, y + 0.48, dd - 0.06, dd + 0.06, '#5e3d28');
        for (const h of [0.62, 0.8]) P.caja(m, -1.25, 1.25, y + h, y + h + 0.1, 2.03, 2.07, '#5e3d28');
        for (const sv of [-1.05, 0, 1.05]) {
          P.caja(m, sv - 0.03, sv + 0.03, y, y + 0.44, 1.6, 1.65, '#4a4744');
          P.caja(m, sv - 0.03, sv + 0.03, y, y + 0.92, 2.02, 2.08, '#4a4744');
        }
        choca(P, -1.2, 1.2, 0.6, 1.4);
        choca(P, -1.25, 1.25, 1.55, 2.1);
        break;
      }
      case 'marquesina_bus': {
        const P = marco(p.x, p.z, r, 0.8),
          W = 3.0,
          F = 1.5,
          VERDE = '#1f5a46',
          CRISTAL = '#cfe0e2';
        for (const [s, dd] of [
          [-W / 2, 0],
          [W / 2 - 0.08, 0],
          [-W / 2, F - 0.08],
          [W / 2 - 0.08, F - 0.08],
        ])
          P.caja(m, s, s + 0.08, g, g + 2.4, dd, dd + 0.08, VERDE);
        P.caja(m, -W / 2, W / 2, g + 0.15, g + 2.3, 0.02, 0.05, CRISTAL);
        for (const s of [-W / 2 + 0.02, W / 2 - 0.05])
          P.caja(m, s, s + 0.03, g + 0.15, g + 2.3, 0.08, F - 0.1, CRISTAL);
        for (const h of [1.1, 1.6]) P.caja(m, -W / 2, W / 2, g + h, g + h + 0.06, 0.05, 0.06, '#f4f4f0');
        const n = 6;
        for (let k = 0; k < n; k++) {
          const a0 = (k / n) * Math.PI * 0.5,
            a1 = ((k + 1) / n) * Math.PI * 0.5,
            R = F + 0.2;
          const q = (s: number, a: number) =>
            P.en(s, g + 2.4 + Math.cos(a) * 0.25 - 0.25 * (1 - Math.cos(a)), -0.1 + Math.sin(a) * R);
          m.quad(q(-W / 2 - 0.1, a0), q(W / 2 + 0.1, a0), q(W / 2 + 0.1, a1), q(-W / 2 - 0.1, a1), '#6a4a3c', [
            P.nx * Math.sin(a1),
            Math.cos(a1),
            P.nz * Math.sin(a1),
          ]);
        }
        P.caja(m, -0.9, 0.9, g + 0.45, g + 0.5, 0.15, 0.5, '#2e6b4f');
        P.caja(m, -0.05, 0.05, g, g + 0.45, 0.2, 0.45, VERDE);
        segmentos.push([
          ...(P.en(-W / 2, 0, 0).filter((_, j) => j !== 1) as [number, number]),
          ...(P.en(W / 2, 0, 0).filter((_, j) => j !== 1) as [number, number]),
        ]);
        for (const s of [-W / 2, W / 2])
          segmentos.push([
            ...(P.en(s, 0, 0).filter((_, j) => j !== 1) as [number, number]),
            ...(P.en(s, 0, F).filter((_, j) => j !== 1) as [number, number]),
          ]);
        break;
      }
      case 'papelera': {
        poste(m, p.x, p.z, g, g + 1.0, 0.06, FORJA);
        prisma(m, p.x, p.z, 1, 0, 0.36, 0.36, g + 0.35, g + 0.95, '#2b2f2c');
        prisma(m, p.x, p.z, 1, 0, 0.4, 0.4, g + 0.93, g + 0.98, '#3a3f3b');
        segmentos.push([p.x - 0.2, p.z, p.x + 0.2, p.z]);
        break;
      }
      case 'maceta':
      case 'maceta_grande':
      case 'maceta_arbusto':
      case 'maceton_arbusto': {
        const t = {
          maceta: [0.16, 0.28, 0.2],
          maceta_grande: [0.28, 0.5, 0.32],
          maceta_arbusto: [0.26, 0.42, 0.42],
          maceton_arbusto: [0.38, 0.6, 0.6],
        }[p.t]!;
        const [a, h, hoja] = t,
          col = matiz(TIERRA, azar(i), 0.06).getStyle();
        prisma(m, p.x, p.z, 0.8, 0.6, a * 2, a * 2, g, g + h, col);
        prisma(m, p.x, p.z, 0.8, 0.6, a * 2 + 0.06, a * 2 + 0.06, g + h - 0.06, g + h, col);
        planta(p.x, g + h, p.z, hoja, i);
        if (a > 0.2) segmentos.push([p.x - a, p.z, p.x + a, p.z], [p.x, p.z - a, p.x, p.z + a]);
        break;
      }
      case 'tinaja': {
        bola(m, p.x, g + 0.35, p.z, 0.35, '#a65a38');
        prisma(m, p.x, p.z, 1, 0, 0.3, 0.3, g + 0.6, g + 0.75, '#9a5234');
        segmentos.push([p.x - 0.3, p.z, p.x + 0.3, p.z], [p.x, p.z - 0.3, p.x, p.z + 0.3]);
        break;
      }
      case 'jardinera_piedra':
      case 'jardinera_baja':
      case 'jardinera_madera': {
        const [w, f, h, col] = (
          {
            jardinera_piedra: [1.3, 0.55, 0.45, '#c9b48c'],
            jardinera_baja: [1.5, 0.7, 0.32, '#b98a66'],
            jardinera_madera: [1.2, 0.7, 0.6, '#8a6646'],
          } as const
        )[p.t];
        const P = marco(p.x, p.z, r, f / 2);
        P.caja(m, -w / 2, w / 2, g - 0.1, g + h, 0, f, col);
        P.caja(m, -w / 2 + 0.06, w / 2 - 0.06, g + h, g + h + 0.02, 0.06, f - 0.06, '#5b4a3a');
        for (let k = 0; k < 3; k++) {
          const [x, , z] = P.en(-w / 3 + (k * w) / 3, 0, f / 2);
          planta(x, g + h, z, 0.16 + azar(i * 3 + k) * 0.08, i * 7 + k);
        }
        choca(P, -w / 2, w / 2, 0, f);
        break;
      }
      case 'bolardo': {
        poste(m, p.x, p.z, g, g + 0.8, 0.12, FORJA);
        bola(m, p.x, g + 0.85, p.z, 0.08, FORJA);
        segmentos.push([p.x - 0.08, p.z, p.x + 0.08, p.z]);
        break;
      }
      case 'piedra': {
        const a = azar(i) * Math.PI;
        prisma(
          m,
          p.x,
          p.z,
          Math.cos(a),
          Math.sin(a),
          0.9,
          0.6,
          g - 0.1,
          g + 0.5,
          matiz('#c2a47a', azar(i + 2), 0.06).getStyle(),
        );
        segmentos.push([p.x - 0.4, p.z, p.x + 0.4, p.z], [p.x, p.z - 0.3, p.x, p.z + 0.3]);
        break;
      }
      case 'contenedor_azul': {
        const a = (r * Math.PI) / 180,
          ux = Math.cos(a),
          uz = Math.sin(a);
        prisma(m, p.x, p.z, ux, uz, 1.3, 1.0, g, g + 1.2, '#2a5d9a');
        prisma(m, p.x, p.z, ux, uz, 1.36, 1.06, g + 1.2, g + 1.3, '#244f84');
        segmentos.push([p.x - ux * 0.65, p.z - uz * 0.65, p.x + ux * 0.65, p.z + uz * 0.65]);
        break;
      }
      case 'caseta_contenedores': {
        const P = marco(p.x, p.z, r, 0.9),
          W = 3.4,
          F = 1.7;
        P.caja(m, -W / 2, W / 2, g, g + 1.5, 0, 0.08, MADERA);
        for (const s of [-W / 2, W / 2 - 0.08]) P.caja(m, s, s + 0.08, g, g + 1.5, 0, F, MADERA);
        for (let s = -W / 2; s <= W / 2; s += 0.16) P.plano(m, s, s + 0.02, g, g + 1.5, 0.09, '#5e4430');
        for (const [s, dd] of [
          [-W / 2, F],
          [W / 2 - 0.1, F],
          [-W / 2, 0],
          [W / 2 - 0.1, 0],
        ])
          P.caja(m, s, s + 0.1, g, g + 2.3, dd - 0.1, dd, '#6a4c34');
        const y0 = g + 2.35,
          y1 = g + 2.05;
        m.quad(
          P.en(-W / 2 - 0.2, y0, -0.2),
          P.en(W / 2 + 0.2, y0, -0.2),
          P.en(W / 2 + 0.2, y1, F + 0.3),
          P.en(-W / 2 - 0.2, y1, F + 0.3),
          '#9a7350',
          [P.nx * 0.3, 1, P.nz * 0.3],
        );
        for (const [s, col] of [
          [-0.8, '#2f6a3c'],
          [0.8, '#6e7377'],
        ] as const) {
          const [x, , z] = P.en(s, 0, 0.75);
          prisma(m, x, z, P.ux, P.uz, 1.3, 1.0, g, g + 1.2, col);
        }
        choca(P, -W / 2, W / 2, 0, F);
        break;
      }
      case 'senal': {
        const P = marco(p.x, p.z, r, 0);
        poste(m, p.x, p.z, g, g + 2.5, 0.07, '#9aa0a4');
        P.caja(m, -0.05, 0.9, g + 2.05, g + 2.3, -0.04, 0.0, '#e0901e');
        P.caja(m, -0.05, 0.9, g + 1.75, g + 2.0, -0.04, 0.0, '#c8303a');
        segmentos.push([p.x - 0.06, p.z, p.x + 0.06, p.z]);
        break;
      }
    }
  });
  return { malla: m, segmentos, faroles };
}
