import type { Datos, Edificio } from '../../../datos';
import type { Malla, V3 } from '../../../mundo/malla';
import { prisma } from '../../../mundo/piezas';
import { azotea, fachada, faldon, medianeras } from '../fachada';
import { ARRIBA, contexto, huellaModelada, lerp, longitud, normales, type Punto } from '../primitivas';
import { ficha } from './ficha';

export const HUELLA: Punto[] = [
  [-32, -71.7],
  [-34.5, -70.5],
  [-35.5, -72.5],
  [-39.9, -70.3],
  [-38.9, -67.8],
  [-42.1, -66.2],
  [-43.3, -68.5],
  [-50, -65.2],
  [-45.8, -56.7],
  [-20.8, -69],
  [-23.8, -78.3],
  [-33, -73.7],
];

const REVOCO = '#ece9df',
  JUNTA = '#c9c4b8',
  ZOCALO = '#c9baa3',
  GRANATE = '#7a3040',
  MARCO = '#ded9cd',
  TEJA = '#b0684a',
  MADERA = '#94592c',
  METAL = '#8c8d8b';

/** Dos alas de tres huecos, cuerpo central con la entrada retranqueada y torre del reloj al este. */
export function ayuntamiento(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, HUELLA);
  if (!p) return false as const;
  const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
    keyof typeof ficha.medidas,
    number
  >;
  const oeste = p[8],
    esquina = p[9];
  const fuera = normales(p);
  const largo = longitud(oeste, esquina);
  const piso = c.suelo(lerp(oeste, esquina, 13.5 / largo));
  const alero = piso + v.alero;
  const sur = fachada(m, c, oeste, esquina, fuera[8], piso);
  const este = fachada(m, c, esquina, p[10], fuera[9], piso);

  medianeras(m, c, p, alero, REVOCO, [8, 9], ZOCALO);
  azotea(m, c, p, alero - 0.02, '#a8917c');

  const { centroInicio: ci, centroFin: cf, torreInicio: ti } = v;
  const hueco = 3.25;
  for (const [s0, s1] of [
    [0, ci],
    [cf, sur.largo],
  ]) {
    sur.muro(s0, s1, v.alero, REVOCO);
    sur.muro(s0, s1, v.zocalo, ZOCALO, 0.04);
    sur.plano(s0, s1, v.zocalo, v.zocalo + 0.08, MARCO, 0.06);
    sur.plano(s0, s1, 3.4, 3.44, JUNTA, 0.012);
    sur.plano(s0, s1, 5.95, 5.99, JUNTA, 0.012);
  }
  este.muro(0, este.largo, v.alero, REVOCO);
  este.muro(0, este.largo, v.zocalo, ZOCALO, 0.04);
  este.plano(0, este.largo, v.zocalo, v.zocalo + 0.08, MARCO, 0.06);
  este.plano(0, este.largo, 3.4, 3.44, JUNTA, 0.012);
  este.plano(0, este.largo, 5.95, 5.99, JUNTA, 0.012);

  // Huecos: reja en la planta baja y balcón de barandilla negra en la alta.
  const par = (f: ReturnType<typeof fachada>, s: number, ancho = 1.2) => {
    const [a, b] = [s - ancho / 2, s + ancho / 2];
    f.ventana(a, b, 1.15, 2.6, GRANATE, MARCO, 2);
    f.reja(a - 0.07, b + 0.07, 1.08, 2.72, 0.16, 0.23);
    f.ventana(a, b, 3.75, 5.6, GRANATE, MARCO, 2);
    f.balcon(a - 0.12, b + 0.12, 3.72, 0.22, MARCO, 1.05);
  };
  for (const s of [3, 7.6, 9.45, 11.3, 19.1, 20.85, 22.6, (ti + sur.largo) / 2]) par(sur, s);
  for (const s of [2, 7.2]) par(este, s, 1.15);

  // Cuerpo central: paso retranqueado abajo y balcón corrido con arco arriba.
  sur.plano(ci, cf, hueco, v.alero, REVOCO);
  const fondo = -0.9;
  sur.muro(ci, cf, hueco, '#dedacf', fondo);
  sur.muro(ci, cf, v.zocalo, ZOCALO, fondo + 0.03);
  for (const [s, k] of [
    [ci, 1],
    [cf, -1],
  ])
    sur.libre(
      [
        [s, -0.4, fondo],
        [s, -0.4, 0],
        [s, hueco, 0],
        [s, hueco, fondo],
      ],
      REVOCO,
      [sur.u[0] * k, 0, sur.u[2] * k],
    );
  sur.libre(
    [
      [ci, 0.03, fondo],
      [cf, 0.03, fondo],
      [cf, 0.03, 0],
      [ci, 0.03, 0],
    ],
    '#bdb5a8',
    ARRIBA,
  );
  sur.plano(12.75, 14.25, 0.03, 2.7, MADERA, fondo + 0.05);
  sur.reja(13.5, 14.22, 0.05, 2.65, fondo + 0.09, 0.11, METAL);
  sur.plano(12.75, 14.25, 2.22, 2.28, '#5d3a20', fondo + 0.07);
  sur.ventana(14.75, 15.35, 1, 2.65, '#3d2c30', MARCO, 2, fondo);
  sur.reja(14.72, 15.38, 0.95, 2.7, fondo + 0.14);
  sur.plano(15.85, 17.1, 1.35, 2.25, '#6d5542', fondo + 0.04);
  sur.plano(15.95, 17, 1.43, 2.17, '#cfc9bc', fondo + 0.06);

  sur.ventana(13.1, 13.65, 3.7, 5.55, '#5c3b30', MARCO, 2);
  sur.arco(14.25, 16.15, 3.55, 5.1, 0.95, '#8f8a82', 0.02);
  sur.arco(14.4, 16, 3.55, 5.05, 0.83, '#4a4642', 0.035);
  sur.caja(14.75, 15.65, 4.7, 5.25, 0.03, 0.12, '#c9c9c4');
  sur.ventana(16.65, 17.15, 3.7, 5.55, GRANATE, MARCO, 3);
  sur.balcon(ci + 0.35, cf - 0.3, 3.5, 0.75, '#d6d0c2', 1.05);
  // Rótulo sobre el arco, en trazos.
  for (let i = 0; i < 12; i++) sur.plano(13.75 + i * 0.22, 13.91 + i * 0.22, 6.35, 6.62, '#3b3a3d', 0.02);

  // Cuatro banderas de colores lisos, sin escudos.
  const banderas = [
    ['#9e1b32', '#9e1b32', '#efece6'],
    ['#b8222a', '#e9b824', '#b8222a'],
    ['#efece6', '#b8222a', '#efece6'],
    ['#1f4796', '#1f4796', '#1f4796'],
  ];
  banderas.forEach((franjas, i) => {
    const s = 13.6 + i * 0.95;
    sur.libre(
      [
        [s - 0.025, 4.1, 0.78],
        [s + 0.025, 4.1, 0.78],
        [s + 0.225, 5.9, 1.55],
        [s + 0.175, 5.9, 1.55],
      ],
      METAL,
    );
    franjas.forEach((color, k) => {
      const x = s + 0.2 - k * 0.19,
        y = 5.88 - k * 0.05;
      sur.libre(
        [
          [x, y, 1.56],
          [x - 0.19, y - 0.05, 1.58],
          [x - 0.3, y - 1.1, 1.52],
          [x - 0.11, y - 1.05, 1.5],
        ],
        color,
      );
    });
  });
  for (const s of [ci, cf]) sur.caja(s - 0.05, s + 0.05, 0, v.alero - 0.1, 0, 0.1, '#d7d5cf');

  // Alero de las alas y del lado este hasta la torre.
  faldon(m, c, [p[7], oeste], [fuera[7]], alero, TEJA, { paso: 2 });
  faldon(m, c, [oeste, sur.punto(ti)], [fuera[8]], alero, TEJA, { paso: 0.9 });
  faldon(m, c, [este.punto(v.torreFondo), p[10]], [fuera[9]], alero, TEJA, { paso: 0.9 });

  // Torre: un piso sobre el alero, reloj en las dos caras de calle, cubierta a cuatro aguas y mástil.
  const a = sur.punto(ti),
    b = esquina,
    d = este.punto(v.torreFondo),
    e: Punto = [a[0] + d[0] - b[0], a[1] + d[1] - b[1]];
  const torre = [a, b, d, e];
  const lados = normales(torre);
  const cimaTorre = v.aleroTorre;
  torre.forEach((q, i) => {
    const f = fachada(m, c, q, torre[(i + 1) % 4], lados[i], piso);
    f.plano(0, f.largo, v.alero - 0.02, cimaTorre, REVOCO, i < 2 ? 0.001 : 0);
    f.plano(0, f.largo, 7.75, 7.79, JUNTA, 0.012);
    f.caja(-0.15, f.largo + 0.15, cimaTorre - 0.3, cimaTorre, 0, 0.22, '#e4e0d5');
    if (i > 1) return;
    const sm = f.largo / 2,
      y = 8.65;
    f.plano(sm - 0.62, sm + 0.62, y - 0.62, y + 0.62, '#8d8c88', 0.025);
    f.plano(sm - 0.58, sm + 0.58, y - 0.58, y + 0.58, '#f6f5f0', 0.04);
    for (let h = 0; h < 12; h++) {
      const x = sm + Math.sin((h * Math.PI) / 6) * 0.47,
        z = y + Math.cos((h * Math.PI) / 6) * 0.47;
      f.plano(x - 0.028, x + 0.028, z - 0.04, z + 0.04, '#252527', 0.055);
    }
    // Las agujas marcan las cinco, la hora de las fotos.
    f.plano(sm - 0.02, sm + 0.02, y - 0.05, y + 0.45, '#252527', 0.065);
    f.libre(
      [
        [sm - 0.025, y, 0.07],
        [sm + 0.025, y, 0.07],
        [sm + 0.16, y - 0.26, 0.07],
        [sm + 0.11, y - 0.28, 0.07],
      ],
      '#252527',
    );
  });
  const medio = lerp(a, d, 0.5);
  const punta = c.vertice(medio, piso + cimaTorre + 0.85);
  const borde = torre.map((q): Punto => lerp(medio, q, 1.17));
  borde.forEach((q, i) => {
    const r = borde[(i + 1) % 4];
    const hacia: V3 = [lados[i][0], 1, lados[i][1]];
    m.tri(c.vertice(q, piso + cimaTorre), c.vertice(r, piso + cimaTorre), punta, i % 2 ? '#a65f43' : TEJA, hacia);
  });
  azotea(m, c, borde, piso + cimaTorre - 0.01, '#d9d4c8');
  const [x, , z] = c.vertice(medio, 0);
  const y = c.vertice(medio, piso)[1];
  prisma(m, x, z, 1, 0, 0.07, 0.07, y + cimaTorre + 0.7, y + v.mastil, METAL);
  for (const [dx, dz] of [
    [-0.3, 0.1],
    [0.3, -0.1],
    [0.05, 0.32],
  ])
    prisma(m, x + dx, z + dz, 1, 0, 0.36, 0.36, y + cimaTorre + 1.9, y + cimaTorre + 2.25, '#a9aaa6');
}
