// Suelos, muretes, vegetación y mobiliario que comparten los parques. Coordenadas sobre REFERENCIA.
import { azar } from '../../../datos';
import type { Segmento } from '../../../mundo/colision';
import { type Malla, marcoPared, matiz, type V3 } from '../../../mundo/malla';
import { prisma, revolucion } from '../../../mundo/piezas';
import { ARRIBA, cara, type Contexto, lerp, longitud, type Punto } from '../primitivas';

export const PIEDRA = '#b3a489',
  MADERA = '#8a7a63',
  METAL = '#8d9496',
  FORJA = '#26292b',
  VERDE = '#0f6b4c';
const CORTEZA = '#7d6f60',
  CORTEZA_CLARA = '#b9b2a2';

/** Lo que necesita cada pieza: la malla, la transformación y dónde apuntar las colisiones. */
export type Obra = { m: Malla; c: Contexto; segmentos: Segmento[]; plantas: number[][] };

const recortar = (poligono: Punto[], a: Punto, b: Punto): Punto[] => {
  const lado = ([x, z]: Punto) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
  return poligono.flatMap((p, i) => {
    const q = poligono[(i + 1) % poligono.length],
      d = lado(p),
      e = lado(q);
    const corte = d * e < 0 ? [lerp(p, q, d / (d - e))] : [];
    return d >= 0 ? [p, ...corte] : corte;
  });
};
const area = (p: Punto[]) =>
  p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0);

/** Suelo sobre un contorno convexo, partido en celdas para que siga el terreno. */
export function solado({ m, c }: Obra, contorno: Punto[], color: string, alto = 0.06, paso = 2.5, tipo = 0) {
  const p = area(contorno) < 0 ? [...contorno].reverse() : contorno;
  const xs = p.map((q) => q[0]),
    zs = p.map((q) => q[1]);
  if (tipo) {
    const [ox, , oz] = c.vertice(p[0], 0);
    m.marco = { ox, oz, ux: 1, uz: 0, tipo, L: 100, enPlanta: true };
  }
  for (let x = Math.min(...xs); x < Math.max(...xs); x += paso)
    for (let z = Math.min(...zs); z < Math.max(...zs); z += paso) {
      const celda: Punto[] = [
        [x, z],
        [x + paso, z],
        [x + paso, z + paso],
        [x, z + paso],
      ];
      const dentro = p.reduce((q, a, i) => recortar(q, a, p[(i + 1) % p.length]), celda);
      const tono = matiz(color, azar(x * 3.1 + z * 7.7), 0.05);
      const v = dentro.map((q) => c.vertice(q, c.suelo(q) + alto));
      for (let i = 1; i + 1 < v.length; i++) m.tri(v[0], v[i], v[i + 1], tono, ARRIBA);
    }
  m.marco = null;
}

/** Banda maciza que sigue una línea y el terreno: muretes y setos. */
export function banda(
  { m, c, segmentos }: Obra,
  linea: Punto[],
  alto: number,
  grueso: number,
  color: string,
  remate = color,
  aparejo = 0,
) {
  linea.slice(1).forEach((fin, i) => {
    const inicio = linea[i],
      n = Math.max(1, Math.ceil(longitud(inicio, fin) / 3)),
      l = longitud(inicio, fin);
    const nx = (-(fin[1] - inicio[1]) / l) * (grueso / 2),
      nz = ((fin[0] - inicio[0]) / l) * (grueso / 2);
    for (let k = 0; k < n; k++) {
      const a = lerp(inicio, fin, k / n),
        b = lerp(inicio, fin, (k + 1) / n),
        ya = c.suelo(a),
        yb = c.suelo(b),
        tono = matiz(color, azar(a[0] * 5 + a[1]), 0.07);
      const v = (p: Punto, lado: number, y: number) => c.vertice([p[0] + nx * lado, p[1] + nz * lado], y);
      if (aparejo) marcoPared(m, v(inicio, 0, 0), v(fin, 0, 0), aparejo);
      for (const s of [1, -1])
        m.quad(v(a, s, ya - 0.3), v(b, s, yb - 0.3), v(b, s, yb + alto), v(a, s, ya + alto), tono, [nx * s, 0, nz * s]);
      m.marco = null;
      m.quad(v(a, 1, ya + alto), v(b, 1, yb + alto), v(b, -1, yb + alto), v(a, -1, ya + alto), remate, ARRIBA);
      for (const [p, y, s] of [
        [a, ya, -1],
        [b, yb, 1],
      ] as const)
        if ((k === 0 && s < 0) || (k === n - 1 && s > 0))
          m.quad(v(p, 1, y - 0.3), v(p, -1, y - 0.3), v(p, -1, y + alto), v(p, 1, y + alto), tono, [
            nz * s,
            0,
            -nx * s,
          ]);
    }
    const [x0, , z0] = c.vertice(inicio, 0),
      [x1, , z1] = c.vertice(fin, 0);
    segmentos.push([x0, z0, x1, z1]);
  });
}

/** Prisma apoyado en el terreno, orientado por `rumbo` en grados. */
export function bloque(
  { m, c, plantas, segmentos }: Obra,
  p: Punto,
  rumbo: number,
  [largo, ancho]: Punto,
  [y0, y1]: Punto,
  color: string,
  choca = false,
) {
  const a = (rumbo * Math.PI) / 180,
    ux = Math.sin(a),
    uz = -Math.cos(a);
  const [x, y, z] = c.vertice(p, c.suelo(p));
  prisma(m, x, z, ux, uz, largo, ancho, y + y0, y + y1, color);
  if (!choca) return;
  const e = (s: number, t: number): Punto => [
    x + (ux * largo * s) / 2 - (uz * ancho * t) / 2,
    z + (uz * largo * s) / 2 + (ux * ancho * t) / 2,
  ];
  const esquinas = [e(-1, -1), e(1, -1), e(1, 1), e(-1, 1)];
  plantas.push(esquinas.flat());
  esquinas.forEach((q, i) => segmentos.push([...q, ...esquinas[(i + 1) % 4]]));
}

/** Barra de sección triangular entre dos puntos de la escena. */
export function barra(m: Malla, a: V3, b: V3, r0: number, r1: number, color: Parameters<Malla['tri']>[3], lados = 3) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(...d) || 1;
  const w = d.map((q) => q / l);
  const aux = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const cruz = (p: number[], q: number[]) => [
    p[1] * q[2] - p[2] * q[1],
    p[2] * q[0] - p[0] * q[2],
    p[0] * q[1] - p[1] * q[0],
  ];
  const u0 = cruz(w, aux),
    n = Math.hypot(...u0),
    u = u0.map((q) => q / n),
    v = cruz(w, u);
  const punto = (o: V3, r: number, i: number): V3 => {
    const t = (i / lados) * Math.PI * 2;
    return [0, 1, 2].map((k) => o[k] + (u[k] * Math.cos(t) + v[k] * Math.sin(t)) * r) as V3;
  };
  for (let i = 0; i < lados; i++) {
    const t = ((i + 0.5) / lados) * Math.PI * 2,
      hacia = [0, 1, 2].map((k) => u[k] * Math.cos(t) + v[k] * Math.sin(t)) as V3;
    if (r1 > 0.004) m.quad(punto(a, r0, i), punto(a, r0, i + 1), punto(b, r1, i + 1), punto(b, r1, i), color, hacia);
    else m.tri(punto(a, r0, i), punto(a, r0, i + 1), b, color, hacia);
  }
}

/**
 * Árbol sin hoja, como en las fotos de diciembre. `apertura` va de la copa recogida de un chopo (0,2) a la
 * de un olmo (1); `cruz` es la parte del alto a la que se abre el tronco.
 */
export function arbolDesnudo(
  { m, c, segmentos }: Obra,
  p: Punto,
  alto: number,
  { apertura = 0.8, cruz = 0.25, ramas = 6, claro = false } = {},
) {
  const color = claro ? CORTEZA_CLARA : CORTEZA;
  const base = c.vertice(p, c.suelo(p) - 0.2),
    r = alto * 0.024;
  let semilla = Math.abs(p[0] * 13.7 + p[1] * 7.3);
  const al = () => azar((semilla += 1.37));
  const nudo: V3 = [base[0], base[1] + alto * cruz, base[2]];
  barra(m, base, nudo, r * 1.25, r, color, 5);
  const crecer = (desde: V3, giro: number, inclina: number, largo: number, radio: number, nivel: number) => {
    const hasta: V3 = [
      desde[0] + Math.cos(giro) * Math.sin(inclina) * largo,
      desde[1] + Math.cos(inclina) * largo,
      desde[2] + Math.sin(giro) * Math.sin(inclina) * largo,
    ];
    barra(m, desde, hasta, radio, nivel ? radio * 0.5 : 0, matiz(color, al(), 0.08));
    if (!nivel) return;
    for (let i = 0; i < 5; i++) {
      const t = 0.3 + 0.17 * i,
        q = [0, 1, 2].map((k) => desde[k] + (hasta[k] - desde[k]) * t) as V3;
      crecer(
        q,
        giro + (i % 2 ? 1 : -1) * (0.5 + al() * 0.9),
        inclina * (0.55 + al() * 0.75),
        largo * (0.42 + al() * 0.2),
        radio * 0.42,
        nivel - 1,
      );
    }
  };
  if (claro) {
    // Chopo: guía hasta arriba y ramas cortas y empinadas a lo largo de ella.
    const punta: V3 = [base[0], base[1] + alto, base[2]];
    barra(m, nudo, punta, r, 0.01, color, 5);
    for (let i = 0; i < 26; i++) {
      const t = (i / 26) * 0.86,
        q: V3 = [base[0], nudo[1] + (punta[1] - nudo[1]) * t, base[2]];
      crecer(
        q,
        i * 2.4 + al() * 0.6,
        (0.32 + al() * 0.2) * apertura * 2,
        alto * (0.3 - t * 0.2),
        r * 0.32 * (1.1 - t),
        1,
      );
    }
  }
  for (let i = 0; i < (claro ? 0 : ramas); i++) {
    const lejos = i ? 1 : 0.25;
    crecer(
      nudo,
      (i / ramas) * Math.PI * 2 + al(),
      (0.35 + al() * 0.4) * apertura * lejos,
      alto * (1 - cruz) * (0.68 + al() * 0.12),
      r * 0.62,
      2,
    );
  }
  const [x, , z] = base,
    g = r;
  segmentos.push([x - g, z, x + g, z], [x, z - g, x, z + g]);
}

/** Copa perenne de perfil dado: cipreses, tuyas y pinos. `perfil` lleva altura y radio relativos. */
export function perenne(
  { m, c, segmentos }: Obra,
  p: Punto,
  alto: number,
  radio: number,
  color: string,
  perfil: Punto[] = [
    [0.04, 0.75],
    [0.25, 1],
    [0.55, 0.85],
    [0.8, 0.45],
    [1, 0],
  ],
) {
  const [x, y, z] = c.vertice(p, c.suelo(p)),
    lados = 9;
  const punto = (i: number, k: number): V3 => {
    const g = i % lados,
      a = (g / lados) * Math.PI * 2,
      r = perfil[k][1] * radio * (0.72 + azar(g * 3.3 + k * 5.1 + p[0]) * 0.5);
    return [x + Math.cos(a) * r, y + perfil[k][0] * alto, z + Math.sin(a) * r];
  };
  for (let k = 0; k + 1 < perfil.length; k++)
    for (let i = 0; i < lados; i++) {
      const a = ((i + 0.5) / lados) * Math.PI * 2;
      m.quad(
        punto(i, k),
        punto(i + 1, k),
        punto(i + 1, k + 1),
        punto(i, k + 1),
        matiz(color, azar(i * 7 + k * 3 + p[1]), 0.16),
        [Math.cos(a), 0.3, Math.sin(a)],
      );
    }
  prisma(m, x, z, 1, 0, 0.32, 0.32, y - 0.2, y + perfil[0][0] * alto + 0.2, '#54483a');
  segmentos.push([x - 0.2, z, x + 0.2, z], [x, z - 0.2, x, z + 0.2]);
}
export const REDONDO: Punto[] = [
  [0.15, 0.5],
  [0.35, 1],
  [0.7, 0.95],
  [1, 0.2],
];
export const PINO: Punto[] = [
  [0.4, 0.35],
  [0.55, 1],
  [0.8, 0.85],
  [1, 0.15],
];

/** Farola de forja; `brazos` faroles alrededor del fuste. */
export function farola({ m, c }: Obra, p: Punto, alto = 3.6, brazos = 1) {
  const [x, y, z] = c.vertice(p, c.suelo(p));
  revolucion(
    m,
    x,
    z,
    [
      [y, 0.16],
      [y + 0.7, 0.13],
      [y + 0.8, 0.06],
      [y + alto - 0.4, 0.045],
    ],
    FORJA,
    6,
  );
  for (let i = 0; i < brazos; i++) {
    const a = (i / brazos) * Math.PI * 2,
      d = brazos > 1 ? 0.45 : 0,
      fx = x + Math.cos(a) * d,
      fz = z + Math.sin(a) * d;
    if (d) barra(m, [x, y + alto - 0.6, z], [fx, y + alto - 0.42, fz], 0.03, 0.03, FORJA);
    prisma(m, fx, fz, 1, 0, 0.24, 0.24, y + alto - 0.4, y + alto, '#efe2b4');
    prisma(m, fx, fz, 1, 0, 0.34, 0.34, y + alto, y + alto + 0.1, FORJA);
  }
}

export function banco(o: Obra, p: Punto, rumbo: number, color = '#6b5442') {
  const a = ((rumbo + 90) * Math.PI) / 180;
  bloque(o, p, rumbo, [1.7, 0.45], [0.4, 0.47], color);
  bloque(o, [p[0] + Math.sin(a) * 0.24, p[1] - Math.cos(a) * 0.24], rumbo, [1.7, 0.05], [0.5, 0.9], color);
  for (const s of [-0.7, 0.7]) {
    const g = (rumbo * Math.PI) / 180;
    bloque(o, [p[0] + Math.sin(g) * s, p[1] - Math.cos(g) * s], rumbo, [0.07, 0.42], [0, 0.4], FORJA);
  }
}

/** Columpio de dos asientos: caballetes en los extremos y travesaño. */
export function columpio({ m, c }: Obra, p: Punto, rumbo: number, color = '#a5452f') {
  const g = (rumbo * Math.PI) / 180,
    base = c.suelo(p);
  const v = (s: number, t: number, y: number) =>
    c.vertice([p[0] + Math.sin(g) * s + Math.cos(g) * t, p[1] - Math.cos(g) * s + Math.sin(g) * t], base + y);
  for (const s of [-1.6, 1.6]) for (const t of [-0.8, 0.8]) barra(m, v(s, t, 0), v(s, 0, 2.2), 0.07, 0.06, color, 4);
  barra(m, v(-1.7, 0, 2.2), v(1.7, 0, 2.2), 0.05, 0.05, METAL, 4);
  for (const s of [-0.7, 0.7]) {
    for (const d of [-0.2, 0.2]) barra(m, v(s + d, 0, 2.2), v(s + d, 0, 0.55), 0.012, 0.012, METAL);
    m.quad(
      v(s - 0.22, -0.12, 0.55),
      v(s + 0.22, -0.12, 0.55),
      v(s + 0.22, 0.12, 0.55),
      v(s - 0.22, 0.12, 0.55),
      FORJA,
      ARRIBA,
    );
  }
}

/** Tobogán: escalera, plataforma y rampa hacia `rumbo`. */
export function tobogan(o: Obra, p: Punto, rumbo: number, rampa: string, apoyo = METAL, alto = 1.5) {
  const { m, c } = o,
    g = (rumbo * Math.PI) / 180,
    base = c.suelo(p);
  const v = (s: number, t: number, y: number) =>
    c.vertice([p[0] + Math.sin(g) * s + Math.cos(g) * t, p[1] - Math.cos(g) * s + Math.sin(g) * t], base + y);
  const perfil: Punto[] = [
    [0.3, alto],
    [2.1, 0.4],
    [2.7, 0.3],
  ];
  perfil.slice(1).forEach(([s1, y1], i) => {
    const [s0, y0] = perfil[i];
    m.quad(v(s0, -0.25, y0), v(s1, -0.25, y1), v(s1, 0.25, y1), v(s0, 0.25, y0), rampa, ARRIBA);
    m.quad(
      v(s0, -0.25, y0 - 0.04),
      v(s1, -0.25, y1 - 0.04),
      v(s1, 0.25, y1 - 0.04),
      v(s0, 0.25, y0 - 0.04),
      rampa,
      [0, -1, 0],
    );
    for (const t of [-0.25, 0.25])
      for (const s of [1, -1])
        m.quad(v(s0, t, y0), v(s1, t, y1), v(s1, t, y1 + 0.18), v(s0, t, y0 + 0.18), rampa, [
          Math.cos(g) * s,
          0,
          Math.sin(g) * s,
        ]);
  });
  for (const t of [-0.25, 0.25]) {
    barra(m, v(-0.7, t, 0), v(0, t, alto + 0.6), 0.05, 0.05, apoyo, 4);
    barra(m, v(0.3, t, 0), v(0.3, t, alto + 0.6), 0.05, 0.05, apoyo, 4);
  }
  m.quad(v(-0.2, -0.25, alto), v(0.3, -0.25, alto), v(0.3, 0.25, alto), v(-0.2, 0.25, alto), apoyo, ARRIBA);
  for (let k = 1; k < 5; k++) {
    const s = -0.7 + (0.7 * k * alto) / 5 / (alto + 0.6);
    barra(m, v(s, -0.25, (alto * k) / 5), v(s, 0.25, (alto * k) / 5), 0.03, 0.03, apoyo);
  }
}

/** Verja de barrotes sobre una línea; solo dibuja, la colisión la pone el murete. */
export function verja({ m, c }: Obra, linea: Punto[], y0: number, y1: number) {
  linea.slice(1).forEach((b, i) => {
    const a = linea[i],
      l = longitud(a, b),
      n = Math.ceil(l / 0.35);
    const f = cara(m, c, a, b, [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]);
    const y = (s: number) => c.suelo(f.punto(s));
    for (let k = 0; k <= n; k++)
      barra(m, f.v((l * k) / n, y((l * k) / n) + y0), f.v((l * k) / n, y((l * k) / n) + y1), 0.012, 0.012, FORJA);
    for (const h of [y0 + 0.08, y1 - 0.06]) barra(m, f.v(0, y(0) + h), f.v(l, y(l) + h), 0.02, 0.02, FORJA);
  });
}
