import type { Datos, Edificio } from '../../../datos';
import type { Malla } from '../../../mundo/malla';
import { azotea, fachada, faldon, medianeras } from '../fachada';
import { contexto, huellaModelada, lerp, normales, type Punto } from '../primitivas';
import { ficha } from './ficha';

type Parte = {
  huella: Punto[];
  sur: number; // lado de la fachada sur
  este?: number;
};
const [OESTE, ESTE, ALA] = ficha.partes;
const PARTES: Record<string, Parte> = {
  [OESTE]: {
    huella: [
      [55.1, -128.2],
      [58.2, -128.2],
      [58.9, -138.5],
      [46.8, -140.1],
      [46.9, -130],
      [44.5, -130],
      [44.7, -119.6],
      [55, -119.8],
    ],
    sur: 6,
  },
  [ESTE]: {
    huella: [
      [63.2, -120],
      [65.7, -137.5],
      [58.9, -138.5],
      [58.2, -128.2],
      [55.1, -128.2],
      [55, -119.8],
    ],
    sur: 5,
    este: 0,
  },
  [ALA]: {
    huella: [
      [36.9, -129.9],
      [37, -119.4],
      [44.7, -119.6],
      [44.5, -130],
    ],
    sur: 1,
  },
};

const OCRE = '#d8a13f',
  CREMA = '#ebe6da',
  GRIS = '#a7a59c',
  PIEDRA = '#c9bda6',
  PERSIANA = '#e3e1da',
  LAMA = '#c3c1ba',
  GRANATE = '#62283a',
  TEJA = '#a9583d',
  APARATO = '#e8e8e4';

/** Huecos de la fachada sur, por su abscisa de escena (de oeste a este). */
const ALTAS = [
  [38.4, 39.9],
  [41.3, 43.4],
  [45.3, 47.6],
  [49.2, 49.95],
  [51.6, 52.4],
  [55.3, 56.1],
  [58.2, 59],
  [60.7, 61.5],
];
const REJAS = [
  [41, 43.5],
  [45.2, 47.8],
  [55.2, 56.4],
  [58.3, 59.5],
];
const PUERTAS = [
  [49.2, 50.6],
  [51.7, 53.1],
  [61.4, 62.7],
];
const APARATOS = [
  [48.7, 4.3],
  [56.7, 4.6],
  [59.9, 4.6],
  [57.4, 2.75],
];

export function bloqueAmarillo(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const def = PARTES[parte.id];
  const p = def && huellaModelada(c, parte, def.huella);
  if (!p) return false as const;
  const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
    keyof typeof ficha.medidas,
    number
  >;
  const { zocalo, cambioColor, alero } = v;
  // Un umbral común para que las bandas de las tres partes casen.
  const piso = c.suelo([55, -119.8]);
  const fuera = normales(p);
  const lados = [def.sur, ...(def.este === undefined ? [] : [def.este])];
  medianeras(m, c, p, piso + alero, CREMA, lados, GRIS);
  azotea(m, c, p, piso + alero - 0.02, '#a8745a');
  for (const i of lados) faldon(m, c, [p[i], p[(i + 1) % p.length]], [fuera[i]], piso + alero, TEJA, { paso: 0.4 });

  // Fachada sur.
  const a = p[def.sur],
    b = p[(def.sur + 1) % p.length];
  const f = fachada(m, c, a, b, fuera[def.sur], piso);
  f.muro(0, f.largo, cambioColor, CREMA);
  f.plano(0, f.largo, cambioColor, alero, OCRE);
  f.muro(0, f.largo, zocalo, GRIS, 0.02);
  const signo = b[0] > a[0] ? 1 : -1;
  // El hueco, en metros de esta fachada, si su centro cae en ella.
  const tramo = ([x0, x1]: number[]) => {
    const s = [(x0 - a[0]) * signo, (x1 - a[0]) * signo].sort((i, j) => i - j);
    const medio = (s[0] + s[1]) / 2;
    if (medio > 0 && medio < f.largo) return [Math.max(0.25, s[0]), Math.min(f.largo - 0.25, s[1])];
  };
  for (const h of ALTAS) {
    const s = tramo(h);
    if (!s) continue;
    f.plano(s[0] - 0.22, s[1] + 0.22, 3.75, 5.75, '#c99335', 0.012);
    f.ventana(s[0], s[1], 4, 5.55, PERSIANA, LAMA, 5);
  }
  for (const h of REJAS) {
    const s = tramo(h);
    if (!s) continue;
    f.plano(s[0] - 0.22, s[1] + 0.22, zocalo, 2.75, OCRE, 0.03);
    f.ventana(s[0], s[1], 1.15, 2.5, PERSIANA, LAMA, 4, 0.02);
    f.reja(s[0] - 0.06, s[1] + 0.06, 1.1, 2.55, 0.17, 0.17);
  }
  for (const h of PUERTAS) {
    const s = tramo(h);
    if (!s) continue;
    f.plano(s[0] - 0.2, s[1] + 0.2, 0, 2.85, OCRE, 0.035);
    f.plano(s[0], s[1], 0, 2.6, '#7d5a2c', 0.05);
    f.plano(s[0] + 0.1, s[0] + 0.65, 0.05, 2.45, '#77736c', 0.065);
  }
  for (const [x, y] of APARATOS) {
    const s = tramo([x - 0.45, x + 0.45]);
    if (!s) continue;
    f.caja(s[0], s[1], y, y + 0.65, 0.02, 0.34, APARATO);
    for (const k of [1, -1]) f.arco(s[0] + 0.32, s[1] - 0.08, y + 0.33, y + 0.33, 0.25 * k, '#77797c', 0.355);
  }

  if (def.este === undefined) return;
  // Fachada este: la biblioteca, con su franja blanca, y al sur el tramo de dos colores.
  const e = fachada(m, c, p[def.este], p[def.este + 1], fuera[def.este], c.suelo(lerp(p[0], p[1], 0.6)));
  const franja = 5.8,
    biblioteca = 8.4;
  e.muro(0, e.largo, cambioColor, CREMA);
  e.plano(0, franja, cambioColor, alero, '#dbb23f');
  e.plano(franja, biblioteca, cambioColor, alero, CREMA, 0.01);
  e.plano(biblioteca, e.largo, cambioColor, alero, OCRE);
  e.muro(biblioteca, e.largo, 1.05, PIEDRA, 0.04);
  e.plano(biblioteca, e.largo, 1.05, 1.15, '#bfb6a4', 0.08);
  e.muro(franja, biblioteca, 1, PIEDRA, 0.03);
  const paves = (s0: number, s1: number, y0: number, y1: number, filas: number, columnas: number) => {
    e.plano(s0 - 0.12, s1 + 0.12, y0 - 0.12, y1 + 0.12, '#cdc8bb', 0.05);
    e.plano(s0, s1, y0, y1, '#4f94b4', 0.065);
    for (let i = 1; i < filas; i++) {
      const y = y0 + ((y1 - y0) * i) / filas;
      e.plano(s0, s1, y - 0.015, y + 0.015, '#cfe0e4', 0.08);
    }
    for (let i = 1; i < columnas; i++) {
      const s = s0 + ((s1 - s0) * i) / columnas;
      e.plano(s - 0.015, s + 0.015, y0, y1, '#cfe0e4', 0.085);
    }
  };
  paves(franja + 0.55, franja + 1.85, 4.2, 5.4, 5, 6);
  paves(franja + 0.35, franja + 0.75, 0.75, 2.5, 7, 2);
  e.plano(franja + 1.2, franja + 2.3, 0, 2.55, GRANATE, 0.06);
  e.caja(franja - 0.05, biblioteca + 0.05, 2.95, 3.2, 0, 0.7, '#9a2c34');
  // Cartel en blanco.
  e.plano(biblioteca + 0.3, biblioteca + 2.3, 2.75, 3.15, '#f4f4f0', 0.05);
  e.ventana(9.6, 11.9, 1.35, 2.55, PERSIANA, LAMA, 3, 0.04);
  e.reja(9.55, 11.95, 1.3, 2.5, 0.2, 0.19);
  e.plano(13.3, 15.6, 0, 2.95, GRANATE, 0.07);
  e.plano(14.43, 14.47, 0, 2.3, '#3f1824', 0.085);
  for (let s = 13.4; s < 15.4; s += 0.75) e.plano(s, s + 0.65, 2.4, 2.85, '#3d474d', 0.085);
  for (const [s0, s1, y0, y1] of [
    [9.6, 11.6, 4.05, 5.35],
    [13.6, 16.2, 4.2, 5.55],
  ]) {
    e.plano(s0 - 0.2, s1 + 0.2, y0 - 0.2, y1 + 0.2, '#c99335', 0.012);
    e.ventana(s0, s1, y0, y1, PERSIANA, LAMA, 5);
  }
  e.ventana(2.2, 2.9, 4.1, 4.9, '#3b3033', CREMA, 1);
  e.ventana(3.2, 3.8, 1.2, 2, '#3b3033', CREMA, 1);
}
