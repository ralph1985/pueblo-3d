import type { Datos } from '../../../datos';
import { BALDOSA, type V3 } from '../../../mundo/malla';
import { bola, prisma, revolucion } from '../../../mundo/piezas';
import { ARRIBA, contexto, type Punto } from '../primitivas';
import type { Malla } from '../../../mundo/malla';
import { ficha } from './ficha';
import {
  arbolDesnudo,
  banco,
  banda,
  barra,
  bloque,
  columpio,
  farola,
  FORJA,
  MADERA,
  METAL,
  type Obra,
  perenne,
  PIEDRA,
  PINO,
  REDONDO,
  solado,
  tobogan,
  VERDE,
  verja,
} from './piezas';

const { murete, seto, caseta, marquesina, torreElectrica, cipresPlaza, chopo, arbolGrande } = ficha.medidas;
const ALBARDILLA = '#a9a294',
  SETO = '#39452f',
  CESPED = '#6f8746',
  HORMIGON = '#d3d2cc';

const obra = (m: Malla, datos: Datos): Obra => ({ m, c: contexto(datos), segmentos: [], plantas: [] });
const colisiones = ({ segmentos, plantas }: Obra) => ({ segmentos, plantas });

/** Explanada triangular con la parada del autobús, los aparatos de gimnasia y los juegos (fotos 06 y 07). */
export function plazaParada(m: Malla, datos: Datos) {
  const o = obra(m, datos),
    { c } = o;
  solado(
    o,
    [
      [-144.5, 13.2],
      [-143, 16],
      [-139, 16.3],
      [-113.3, 11.8],
      [-113, 10],
      [-116.3, -7.8],
      [-118.2, -9.3],
      [-119.8, -8.8],
      [-136.7, 6],
    ],
    HORMIGON,
  );
  banda(
    o,
    [
      [-128, 14.3],
      [-113.2, 11.7],
      [-116.3, -7.5],
    ],
    murete.valor - 0.1,
    0.4,
    PIEDRA,
    ALBARDILLA,
    2,
  );
  // Suelo de caucho y juegos.
  solado(
    o,
    [
      [-131.6, 6.6],
      [-123.4, 3.6],
      [-121.4, 9.2],
      [-129.6, 12.2],
    ],
    '#4a3f42',
    0.1,
    1,
  );
  columpio(o, [-129, 7.6], 70, '#6f5a49');
  const torre: Punto = [-125.2, 8.4];
  for (const [dx, dz, color] of [
    [-0.6, -0.6, '#c43a32'],
    [0.6, -0.6, '#e0b23a'],
    [0.6, 0.6, '#c43a32'],
    [-0.6, 0.6, '#3e5f9a'],
  ] as const)
    bloque(o, [torre[0] + dx, torre[1] + dz], 0, [0.1, 0.1], [0, 2.6], color);
  bloque(o, torre, 0, [1.25, 1.25], [1.1, 1.2], '#5d5750');
  tobogan(o, [torre[0] - 0.7, torre[1] + 0.4], 252, '#55585c', '#c43a32', 1.15);
  // Aparatos de gimnasia: discos y bancos verdes.
  for (const p of [
    [-121.6, 9.6],
    [-124.6, 1.6],
    [-119.2, 4.4],
  ] as Punto[]) {
    const [x, y, z] = c.vertice(p, c.suelo(p));
    barra(m, [x, y, z], [x, y + 1.2, z], 0.05, 0.05, VERDE, 4);
    for (const s of [-0.04, 0.04]) {
      const centro: V3 = [x + s, y + 1.45, z];
      for (let i = 0; i < 12; i++) {
        const borde = (k: number): V3 => {
          const a = (k / 12) * Math.PI * 2;
          return [x + s, y + 1.45 + Math.sin(a) * 0.42, z + Math.cos(a) * 0.42];
        };
        m.tri(centro, borde(i), borde(i + 1), VERDE, [s, 0, 0]);
      }
    }
  }
  for (const p of [
    [-120.6, 7.2],
    [-122.6, 0.4],
    [-118.6, 1.6],
  ] as Punto[]) {
    bloque(o, p, 40, [1.2, 0.3], [0.45, 0.52], VERDE);
    bloque(o, p, 40, [0.1, 0.1], [0, 1.3], VERDE);
  }
  // Bolardos verdes con bandas blancas.
  for (const p of [
    [-135.1, 10.6],
    [-134.4, 12.5],
    [-138.6, 8.6],
    [-140.6, 10.4],
  ] as Punto[]) {
    const [x, y, z] = c.vertice(p, c.suelo(p));
    for (const [y0, y1, color] of [
      [0, 0.45, VERDE],
      [0.45, 0.55, '#eef0ec'],
      [0.55, 0.68, VERDE],
      [0.68, 0.78, '#eef0ec'],
      [0.78, 0.9, VERDE],
    ] as const)
      revolucion(
        m,
        x,
        z,
        [
          [y + y0, 0.1],
          [y + y1, 0.1],
        ],
        color,
        8,
      );
    bola(m, x, y + 0.88, z, 0.1, VERDE);
  }
  // Marquesina blanca y azul, con su poste rotulado en blanco.
  const parada: Punto = [-132.2, 14.3],
    AZUL = '#223a6b',
    BLANCO = '#eceeee';
  bloque(o, parada, 82, [4.2, 1.7], [0, 0.18], '#c4c1b8');
  bloque(o, [parada[0] + 0.1, parada[1] + 0.68], 82, [3.8, 0.08], [0.18, marquesina.valor], BLANCO, true);
  for (const s of [-1.9, 1.9]) {
    bloque(o, [parada[0] + s, parada[1] - s * 0.14], 172, [1.4, 0.08], [0.3, marquesina.valor], BLANCO, true);
    bloque(o, [parada[0] + s - 0.1, parada[1] - s * 0.14 - 0.7], 82, [0.14, 0.14], [0.18, marquesina.valor], AZUL);
  }
  bloque(o, parada, 82, [4.4, 1.9], [marquesina.valor, marquesina.valor + 0.22], '#dfe3e6');
  bloque(o, [parada[0] - 1.6, parada[1] + 0.3], 172, [1.1, 0.25], [marquesina.valor + 0.22, 4.1], BLANCO);
  bloque(o, [parada[0] - 1.62, parada[1] + 0.3], 172, [1.12, 0.27], [2.8, 3.05], AZUL);
  // Caseta del transformador, torre de celosía y los dos cipreses de la esquina.
  bloque(o, [-118.4, -5], -16, [3.6, 2.5], [0, caseta.valor], '#e6e1d3', true);
  bloque(o, [-118.4, -5], -16, [3.75, 2.65], [caseta.valor, caseta.valor + 0.12], '#a5533f');
  const pie: Punto = [-114.4, 9.9],
    y = c.suelo(pie);
  const esquina = (i: number, h: number) => {
    const r = 0.36 - (h / torreElectrica.valor) * 0.18;
    return c.vertice([pie[0] + (i % 3 ? r : -r), pie[1] + (i > 1 ? r : -r)], y + h);
  };
  for (let i = 0; i < 4; i++) {
    barra(m, esquina(i, 0), esquina(i, torreElectrica.valor), 0.05, 0.04, METAL, 4);
    for (let h = 0; h < 10; h++) barra(m, esquina(i, h), esquina((i + 1) % 4, h + 1), 0.025, 0.025, METAL);
  }
  bloque(o, [pie[0] - 0.7, pie[1]], 90, [0.7, 0.5], [0, 1.5], '#d9d6cc', true);
  perenne(o, [-117, 0.6], 10.5, 2, '#46542f', [
    [0.16, 0.5],
    [0.3, 1],
    [0.55, 0.9],
    [0.7, 0.75],
    [0.85, 0.55],
    [1, 0.1],
  ]);
  perenne(o, [-115.4, 4], 6.5, 1.4, '#8a5a2f');
  return colisiones(o);
}

/** Parque de arena entre muretes de piedra, con seto recortado y chopera detrás (fotos 08 y 10). */
export function parqueArena(m: Malla, datos: Datos) {
  const o = obra(m, datos);
  solado(
    o,
    [
      [-185.2, 18.8],
      [-189.4, 11.4],
      [-171.2, 4.4],
      [-167.4, 15.4],
    ],
    '#c9b697',
  );
  solado(
    o,
    [
      [-171.2, 4.4],
      [-169.4, 3.6],
      [-165.4, 15.2],
      [-167.4, 15.5],
    ],
    '#b9b3a8',
    0.07,
  );
  // El murete deja paso en el camino empedrado, con un pilar a cada lado.
  banda(
    o,
    [
      [-191, 7.4],
      [-185, 19.4],
      [-168, 16.2],
    ],
    murete.valor,
    0.42,
    PIEDRA,
    ALBARDILLA,
    2,
  );
  banda(
    o,
    [
      [-165.4, 15.9],
      [-160.5, 14.9],
      [-149.2, 5.5],
      [-148.7, 2.2],
      [-153, -6.6],
    ],
    murete.valor,
    0.42,
    PIEDRA,
    ALBARDILLA,
    2,
  );
  for (const p of [
    [-168, 16.2],
    [-165.4, 15.9],
  ] as Punto[])
    bloque(o, p, 80, [0.55, 0.55], [0, 1], PIEDRA);
  const verde: [Punto[], number][] = [
    [
      [
        [-164.2, 14.2],
        [-154.6, 12.2],
        [-150.6, 7.4],
        [-153, -1.8],
      ],
      0.9,
    ],
    [
      [
        [-164.2, 14.2],
        [-168.4, 3.2],
        [-160.4, -0.6],
      ],
      0.8,
    ],
  ];
  for (const [linea, grueso] of verde) banda(o, linea, seto.valor, grueso, SETO, '#4a583a');
  columpio(o, [-173.2, 10.2], 72);
  tobogan(o, [-182.2, 13.2], 100, '#d8c64a', '#7f8a4e', 1.7);
  const { c } = o;
  for (const [p, color] of [
    [[-178, 10.4], '#c8473a'],
    [[-175.4, 13.6], '#3f79a8'],
  ] as [Punto, string][]) {
    const [x, y, z] = c.vertice(p, c.suelo(p));
    revolucion(
      m,
      x,
      z,
      [
        [y, 0.12],
        [y + 0.4, 0.12],
      ],
      '#2f5f8f',
      6,
    );
    bloque(o, p, 60, [0.8, 0.22], [0.4, 0.75], color);
    bloque(o, [p[0] + 0.3, p[1] - 0.17], 60, [0.2, 0.2], [0.75, 1.1], '#e6c03d');
  }
  farola(o, [-169.6, 5.4], 4, 4);
  banco(o, [-180.6, 9.4], 68);
  banco(o, [-175, 7.2], 68);
  // Alineación de la acera y copas del jardín.
  for (const p of [
    [-181.3, 21.6],
    [-174.6, 20.7],
    [-167.4, 19.8],
    [-158, 18.2],
  ] as Punto[])
    arbolDesnudo(o, p, 5.6, { apertura: 1.1, cruz: 0.36, ramas: 4 });
  arbolDesnudo(o, [-163.4, 7], 6.6, { apertura: 1.2 });
  perenne(o, [-156.4, 3.4], 8, 2, '#4c5b3a');
  for (const p of [
    [-172.6, 1.6],
    [-167.8, -1.4],
  ] as Punto[])
    arbolDesnudo(o, p, chopo.valor, { apertura: 0.45, cruz: 0.1, claro: true });
  return colisiones(o);
}

/** Isleta ajardinada del cruce norte, con tobogán de madera y panel (fotos 23, 24 y 26). */
export function parqueNorte(m: Malla, datos: Datos) {
  const o = obra(m, datos),
    { c } = o;
  solado(
    o,
    [
      [31, -331.6],
      [40.5, -339.4],
      [54, -347.6],
      [58.4, -346.6],
      [63.6, -338.6],
      [64, -330],
      [40, -326],
      [33, -327.6],
    ],
    CESPED,
  );
  arbolDesnudo(o, [41, -334.4], arbolGrande.valor, { apertura: 1.15, cruz: 0.2, ramas: 7 });
  arbolDesnudo(o, [55.8, -337.4], arbolGrande.valor, { apertura: 1.1, cruz: 0.18, ramas: 7 });
  arbolDesnudo(o, [51.6, -339.6], arbolGrande.valor - 1.5, { apertura: 1 });
  arbolDesnudo(o, [59.8, -334], 7, { apertura: 1.1, cruz: 0.35, ramas: 4 });
  perenne(o, [47.6, -340.4], 7.5, 2.4, '#4c5a30', PINO);
  for (const [p, r] of [
    [[51.6, -328.6], 1.1],
    [[54.4, -329.2], 0.9],
    [[45, -328.4], 0.8],
    [[57.6, -330.4], 0.7],
  ] as [Punto, number][])
    perenne(o, p, r * 2.1, r, '#33472d', REDONDO);
  tobogan(o, [50.4, -333.6], 215, '#3f78b0', '#dcb35f', 1.3);
  for (const [i, p] of (
    [
      [46.8, -335.2],
      [47.8, -334.4],
      [48.6, -335.6],
    ] as Punto[]
  ).entries()) {
    bloque(o, p, 20, [0.5, 0.05], [0.25, 0.95], ['#c98f5a', '#d9b98a', '#b9674a'][i]);
    bloque(o, p, 20, [0.26, 0.06], [0.95, 1.22], '#e0c39a');
  }
  // Panel informativo bajo tejadillo de madera, sin texto.
  const panel: Punto = [58.6, -340.4];
  for (const s of [-0.55, 0.55])
    bloque(o, [panel[0] + s * 0.74, panel[1] + s * 0.67], 132, [0.1, 0.1], [0, 2.3], MADERA);
  bloque(o, panel, 132, [1, 0.05], [0.9, 1.95], '#cfd3c6');
  const g = (132 * Math.PI) / 180,
    y = c.suelo(panel);
  const v = (s: number, t: number, h: number) =>
    c.vertice([panel[0] + Math.sin(g) * s + Math.cos(g) * t, panel[1] - Math.cos(g) * s + Math.sin(g) * t], y + h);
  for (const t of [-0.5, 0.5]) {
    m.quad(v(-0.8, t, 2.2), v(0.8, t, 2.2), v(0.8, 0, 2.75), v(-0.8, 0, 2.75), '#5b5140', ARRIBA);
    m.quad(v(-0.8, t, 2.17), v(0.8, t, 2.17), v(0.8, 0, 2.72), v(-0.8, 0, 2.72), '#5b5140', [0, -1, 0]);
  }
  // Tranquera junto a la carretera.
  const q = (s: number, h: number) => c.vertice([38.4 + s * 0.85, -336.4 - s * 0.52], c.suelo([38.4, -336.4]) + h);
  for (const [a, b] of [
    [q(-1, 0), q(-1, 0.95)],
    [q(1, 0), q(1, 0.95)],
    [q(-1.1, 0.9), q(1.1, 0.9)],
    [q(-1, 0.75), q(1, 0.15)],
    [q(-1, 0.12), q(1, 0.12)],
  ])
    barra(m, a, b, 0.07, 0.07, '#a79e8d', 4);
  return colisiones(o);
}

/** Murete y verja del jardín de la iglesia; el último lado es la cancela. */
export const CERCA: Punto[] = [
  [-15.9, -204.6],
  [-11.4, -206.9],
  [-10.4, -211],
  [-14, -215.6],
  [-19.8, -209],
  [-17.4, -205.2],
];
export const CRUZ: Punto = [-14.2, -206.7];
export const CRUZ_EJE: Punto = [0.86, -0.5];
/** Los tres árboles del jardín: posición, alto, radio y color. */
export const ARBOLES_JARDIN: [Punto, number, number, string][] = [
  [[-18, -209.1], cipresPlaza.valor, 2.1, '#33452c'],
  [[-15.9, -211.6], cipresPlaza.valor - 2, 1.7, '#2f402a'],
  [[-12.4, -209.4], 6.8, 1.6, '#7b6a34'],
];

/** Plaza ante la portada: adoquín, jardín cercado con cruz de piedra y cipreses (fotos 33 y 34). */
export function jardinIglesia(m: Malla, datos: Datos) {
  const o = obra(m, datos),
    { c } = o;
  solado(
    o,
    [
      [-37.2, -208],
      [-24.6, -193],
      [-12.6, -195.8],
      [-10.4, -204],
      [-17.4, -219.6],
      [-30, -220.2],
    ],
    '#b9a88c',
    0.08,
    2.5,
    BALDOSA,
  );
  solado(
    o,
    [
      [-45.6, -211.2],
      [-37.2, -208],
      [-30, -220.2],
      [-31.4, -221],
    ],
    '#b9a88c',
    0.08,
    2.5,
    BALDOSA,
  );
  const ACERA: Punto[] = [
    [-21.8, -208.2],
    [-19.4, -203.6],
    [-15, -201.8],
    [-10.4, -204.4],
    [-8.4, -210.6],
    [-13, -217.6],
  ];
  solado(o, ACERA, '#a7a49c', 0.16);
  solado(o, CERCA, '#64703f', 0.3);
  banda(o, CERCA, 0.75, 0.35, '#c9b48c', '#d5c6a4', 2);
  verja(o, CERCA, 0.75, 1.45);
  // Cancela en el hueco que deja el murete.
  verja(o, [CERCA[5], CERCA[0]], 0.1, 1.45);
  const paso = [CERCA[5], CERCA[0]].map((p) => c.vertice(p, 0));
  o.segmentos.push([paso[0][0], paso[0][2], paso[1][0], paso[1][2]]);
  const [x, y, z] = c.vertice(CRUZ, c.suelo(CRUZ)),
    [ux, uz] = CRUZ_EJE;
  for (const [l, y0, y1] of [
    [1.2, 0.2, 0.7],
    [0.85, 0.7, 1.6],
    [0.6, 1.6, 1.8],
    [0.24, 1.8, 3.6],
  ] as const)
    prisma(m, x, z, ux, uz, l, Math.min(l, 0.8), y + y0, y + y1, '#c3bcab');
  prisma(m, x, z, ux, uz, 1.05, 0.22, y + 2.9, y + 3.14, '#c3bcab');
  for (const [p, alto, radio, color] of ARBOLES_JARDIN) perenne(o, p, alto, radio, color);
  arbolDesnudo(o, [-11.4, -214.6], 11, { apertura: 0.9, cruz: 0.3 });
  farola(o, [-15.8, -202.8], 3.8);
  farola(o, [-29.5, -201.6], 3.8);
  // Fuente de fundición.
  const f: Punto = [-11.6, -204.7],
    [fx, fy, fz] = c.vertice(f, c.suelo(f) + 0.1);
  revolucion(
    m,
    fx,
    fz,
    [
      [fy, 0.24],
      [fy + 0.15, 0.16],
      [fy + 1, 0.12],
      [fy + 1.1, 0.18],
      [fy + 1.35, 0.02],
    ],
    '#4a3a36',
    8,
  );
  banco(o, [-20, -205.4], 28, FORJA);
  return colisiones(o);
}

/** Hilera de chopos y murete entre la carretera y la cabecera de la iglesia (foto 21). */
export function alamedaIglesia(m: Malla, datos: Datos) {
  const o = obra(m, datos);
  solado(
    o,
    [
      [-63.4, -261],
      [-46, -273],
      [-42.6, -268],
      [-59.4, -255.8],
    ],
    '#7b8a4c',
  );
  banda(
    o,
    [
      [-60, -254.8],
      [-64, -261.2],
      [-46, -273.8],
    ],
    0.55,
    0.45,
    PIEDRA,
    ALBARDILLA,
    2,
  );
  for (const p of [
    [-61, -260.6],
    [-57.8, -262.8],
    [-54.6, -265],
    [-51.4, -267.2],
    [-48, -269.6],
  ] as Punto[])
    arbolDesnudo(o, p, 12.5, { apertura: 0.5, cruz: 0.2, ramas: 5, claro: true });
  perenne(o, [-54, -254], 8.5, 2.6, '#5b6a2f', PINO);
  return colisiones(o);
}
