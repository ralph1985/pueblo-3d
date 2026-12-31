import type { Datos, Edificio } from '../../../datos';
import type { Malla, V3 } from '../../../mundo/malla';
import { ARRIBA, cara, contexto, type Contexto, huellaModelada, lerp, normales, type Punto } from '../primitivas';
import { ficha } from './ficha';

// Esquina noreste, noroeste, las dos del recorte suroeste y sureste.
const DOS_AGUAS: Punto[] = [
  [-115.6, -281.5],
  [-157.2, -252.5],
  [-153.5, -240.4],
  [-141.4, -244.8],
  [-106.5, -268.3],
];
// Sureste, noreste, noroeste y suroeste.
const BOVEDA: Punto[] = [
  [-95.3, -252.3],
  [-106.5, -268.3],
  [-141.4, -244.8],
  [-131.8, -226.5],
];
const GRIS: Punto[] = [
  [-158.8, -318.9],
  [-178.4, -312.1],
  [-165.1, -273.1],
  [-145.5, -279.9],
];
const SILO_OESTE: Punto[] = [
  [-153.1, -264.9],
  [-153.7, -265.7],
  [-156.3, -266.8],
  [-159, -265.7],
  [-159.6, -264.9],
  [-160.1, -263],
  [-159.6, -261.2],
  [-159, -260.4],
  [-158.3, -259.7],
  [-156.4, -259.3],
  [-154.5, -259.7],
  [-153.7, -260.4],
  [-153.1, -261.2],
  [-152.5, -263],
];
const SILO_ESTE: Punto[] = [
  [-145.3, -269.1],
  [-145.9, -269.8],
  [-148.4, -270.9],
  [-150.8, -269.8],
  [-151.4, -269.1],
  [-151.9, -267.4],
  [-151.4, -265.6],
  [-150.8, -264.8],
  [-150.2, -264.3],
  [-148.4, -263.8],
  [-146.6, -264.3],
  [-145.9, -264.8],
  [-144.9, -266.4],
  [-144.9, -267.4],
];
const CENTRO_OESTE: Punto = [-156.3, -263];
const CENTRO_ESTE: Punto = [-148.4, -267.35];
// Las dos naves comparten el nivel de la calle del hastial fotografiado.
const PIE_COMUN: Punto = [-141.4, -244.8];

const BLANCO_SUCIO = '#d9d5c6',
  BEIGE = '#d8c8a2',
  VERDE = '#7fa83c',
  VERDE_SOMBRA = '#6e9533',
  REMATE = '#e4e6e0',
  ALERO = '#4b4f4f',
  CUBIERTA = '#a0a6a6',
  LUCERNARIO = '#545d60',
  CHAPA_GRIS = '#aeb1ac',
  LAMA = '#b9b49c',
  ROTULO = '#f4f3ee',
  JUNTA = '#bbb6a6',
  GALVA = '#a9b0b1',
  GALVA_OSCURA = '#8b9395',
  ACERO = '#666a6c',
  OXIDO = '#8a5a40';

const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
  keyof typeof ficha.medidas,
  number
>;

const sobre = (m: Malla, p: V3[], color: string) => {
  const q = p.map(([x, y, z]): V3 => [x, y + 0.05, z]);
  m.quad(q[0], q[1], q[2], q[3], color, ARRIBA);
};

/** Lucernarios repartidos sobre un faldón definido por sus dos bordes inclinados. */
function lucernarios(m: Malla, a: V3, b: V3, c: V3, d: V3, n: number) {
  const mezcla = (p: V3, q: V3, t: number): V3 => [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * t) as V3;
  // a→b es el alero y d→c la cumbrera.
  const punto = (s: number, t: number) => mezcla(mezcla(a, b, s), mezcla(d, c, s), t);
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n;
    sobre(
      m,
      [punto(s - 0.012, 0.35), punto(s + 0.012, 0.35), punto(s + 0.012, 0.6), punto(s - 0.012, 0.6)],
      LUCERNARIO,
    );
  }
}

/** Nave de bóveda rebajada: hastial oeste verde sobre zócalo encalado y fachada sur a la calle. */
export function naveBoveda(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, BOVEDA);
  if (!p) return false as const;
  const [se, ne, no, so] = p;
  const fuera = normales(p);
  const base = c.suelo(PIE_COMUN);
  const zocalo = base + v.bovedaZocalo,
    arranque = base + v.bovedaArranque;
  const altura = (t: number) => arranque + (v.bovedaClave - v.bovedaArranque) * Math.pow(4 * t * (1 - t), 0.75);
  const pasos = [0, 0.04, 0.11, 0.22, 0.36, 0.5, 0.64, 0.78, 0.89, 0.96, 1];

  const muro = (a: Punto, b: Punto, hacia: Punto) => {
    const f = cara(m, c, a, b, hacia);
    f.pano(0, f.largo, [c.suelo(a) - 0.3, c.suelo(b) - 0.3], zocalo, BLANCO_SUCIO);
    return f;
  };
  // Hastiales: de norte a sur.
  const oeste = muro(no, so, fuera[2]);
  const este = muro(ne, se, fuera[0]);
  for (const f of [oeste, este])
    for (let i = 1; i < pasos.length; i++) {
      const [a, b] = [pasos[i - 1], pasos[i]];
      f.pano(a * f.largo, b * f.largo, zocalo, [altura(a), altura(b)], VERDE);
      f.pano(
        a * f.largo,
        b * f.largo,
        [altura(a) - 0.1, altura(b) - 0.1],
        [altura(a) + 0.12, altura(b) + 0.12],
        REMATE,
        0.09,
      );
    }
  for (let s = 0.7; s < oeste.largo - 0.3; s += 0.9) {
    const h = altura(s / oeste.largo) - 0.15;
    oeste.pano(s, s + 0.08, zocalo, h, VERDE_SOMBRA, 0.02);
  }
  const { largo } = oeste;
  for (const t of [0.36, 0.51]) oeste.pano(t * largo, t * largo + 1, base + 6.9, base + 9.4, LAMA, 0.05);
  // Rótulo en blanco.
  oeste.pano(largo - 5.4, largo - 0.9, base + 4.45, base + 6, JUNTA, 0.05);
  oeste.pano(largo - 5.3, largo - 1, base + 4.55, base + 5.9, ROTULO, 0.08);
  for (const s of [4.5, 10, 15.5]) oeste.pano(s, s + 0.25, zocalo - 1.4 - (s % 1), zocalo - 0.05, JUNTA, 0.02);

  // Fachadas largas.
  for (const [a, b, i] of [
    [so, se, 3],
    [ne, no, 1],
  ] as const) {
    const f = muro(a, b, fuera[i]);
    f.pano(0, f.largo, zocalo, arranque, BLANCO_SUCIO);
    f.pano(0, f.largo, arranque - 0.15, arranque + 0.08, ALERO, 0.08);
    if (i !== 3) continue;
    f.pano(f.largo * 0.66, f.largo, arranque - 1.6, arranque - 0.15, VERDE, 0.03);
    for (let s = 3; s < f.largo; s += 3) f.pano(s, s + 0.05, base + 0.1, arranque - 1.65, JUNTA, 0.02);
    for (const h of [1.9, 3.8]) f.pano(0, f.largo * 0.65, base + h, base + h + 0.05, JUNTA, 0.03);
  }

  const t = (q: Punto, y: number) => c.vertice(q, y);
  for (let i = 1; i < pasos.length; i++) {
    const [a, b] = [pasos[i - 1], pasos[i]];
    const faldon = [
      t(lerp(no, so, a), altura(a)),
      t(lerp(ne, se, a), altura(a)),
      t(lerp(ne, se, b), altura(b)),
      t(lerp(no, so, b), altura(b)),
    ] as const;
    m.quad(...faldon, CUBIERTA, ARRIBA);
    if (i === 4 || i === 7) lucernarios(m, faldon[0], faldon[1], faldon[2], faldon[3], 6);
  }
}

/** Nave a dos aguas con la esquina suroeste recortada y franja alta de chapa verde. */
export function naveDosAguas(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, DOS_AGUAS);
  if (!p) return false as const;
  const fuera = normales(p);
  const base = c.suelo(PIE_COMUN);
  const zocalo = base + v.dosAguasZocalo,
    alero = base + v.dosAguasAlero,
    pico = base + v.dosAguasCumbrera;
  const [a, b, d, e, f] = p;
  const oeste = lerp(b, d, 0.5),
    este = lerp(a, f, 0.5);
  p.forEach((q, i) => {
    if (i === 3) return; // medianera con la bóveda
    const r = p[(i + 1) % p.length];
    const muro = cara(m, c, q, r, fuera[i]);
    muro.pano(0, muro.largo, [c.suelo(q) - 0.3, c.suelo(r) - 0.3], zocalo, BEIGE);
    muro.pano(0, muro.largo, zocalo, alero, VERDE);
    for (let s = 0.6; s < muro.largo - 0.2; s += 1.1) muro.pano(s, s + 0.08, zocalo, alero, VERDE_SOMBRA, 0.02);
    muro.pano(0, muro.largo, zocalo - 0.07, zocalo + 0.07, REMATE, 0.05);
    muro.pano(0, muro.largo, alero - 0.08, alero + 0.1, REMATE, 0.06);
  });
  const t = (q: Punto, y = alero) => c.vertice(q, y);
  for (const [q, r, cumbre, i] of [
    [b, d, oeste, 1],
    [f, a, este, 4],
  ] as const) {
    const hacia: V3 = [fuera[i][0], 0, fuera[i][1]];
    m.tri(t(q), t(r), t(cumbre, pico), VERDE, hacia);
  }
  const norte = [t(b), t(a), t(este, pico), t(oeste, pico)] as const;
  m.quad(...norte, CUBIERTA, ARRIBA);
  lucernarios(m, ...norte, 6);
  m.quad(t(oeste, pico), t(d), t(e), t(este, pico), CUBIERTA, ARRIBA);
  m.tri(t(este, pico), t(e), t(f), CUBIERTA, ARRIBA);
}

/** Nave de chapa gris al norte de los silos. */
export function naveGris(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, GRIS);
  if (!p) return false as const;
  const fuera = normales(p);
  const base = Math.max(...p.map(c.suelo));
  const zocalo = base + v.grisZocalo,
    alero = base + v.grisAlero,
    pico = base + v.grisCumbrera;
  const [ne, no, so, se] = p;
  const norte = lerp(ne, no, 0.5),
    sur = lerp(so, se, 0.5);
  p.forEach((q, i) => {
    const r = p[(i + 1) % 4];
    const muro = cara(m, c, q, r, fuera[i]);
    muro.pano(0, muro.largo, [c.suelo(q) - 0.3, c.suelo(r) - 0.3], zocalo, BEIGE);
    muro.pano(0, muro.largo, zocalo, alero, CHAPA_GRIS);
    for (let s = 1; s < muro.largo - 0.2; s += 2) muro.pano(s, s + 0.08, zocalo, alero, GALVA_OSCURA, 0.02);
  });
  const t = (q: Punto, y = alero) => c.vertice(q, y);
  m.tri(t(ne), t(no), t(norte, pico), CHAPA_GRIS, [fuera[0][0], 0, fuera[0][1]]);
  m.tri(t(so), t(se), t(sur, pico), CHAPA_GRIS, [fuera[2][0], 0, fuera[2][1]]);
  const oeste = [t(no), t(so), t(sur, pico), t(norte, pico)] as const;
  m.quad(...oeste, CUBIERTA, ARRIBA);
  lucernarios(m, ...oeste, 7);
  m.quad(t(norte, pico), t(sur, pico), t(se), t(ne), CUBIERTA, ARRIBA);
}

/** Barra recta de sección cuadrada entre dos puntos. */
function barra(m: Malla, a: V3, b: V3, grueso: number, color: string) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const plano = Math.hypot(d[0], d[2]);
  const lado: V3 = plano > 1e-3 ? [-d[2] / plano, 0, d[0] / plano] : [1, 0, 0];
  const otro: V3 = [d[1] * lado[2] - d[2] * lado[1], d[2] * lado[0] - d[0] * lado[2], d[0] * lado[1] - d[1] * lado[0]];
  const n = Math.hypot(...otro);
  const ejes: V3[] = [lado, otro.map((x) => x / n) as V3];
  const esquina = (p: V3, i: number): V3 => {
    const [s, t] = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ][i % 4];
    return p.map((x, k) => x + ((ejes[0][k] * s + ejes[1][k] * t) * grueso) / 2) as V3;
  };
  for (let i = 0; i < 4; i++) {
    const p = esquina(a, i),
      q = esquina(a, i + 1);
    const hacia = p.map((x, k) => (x + q[k]) / 2 - a[k]) as V3;
    m.quad(p, q, esquina(b, i + 1), esquina(b, i), color, hacia);
  }
}

/** Cilindro de chapa galvanizada con anillos y techo cónico. */
function silo(m: Malla, c: Contexto, [x, z]: Punto, radio: number, alto: number) {
  const base = c.suelo([x, z]),
    cima = base + alto,
    lados = 14,
    anillos = 6;
  const punto = (i: number, y: number, r = radio) => {
    const a = (i / lados) * Math.PI * 2;
    return c.vertice([x + Math.cos(a) * r, z + Math.sin(a) * r], y);
  };
  for (let i = 0; i < lados; i++) {
    const a = ((i + 0.5) / lados) * Math.PI * 2,
      hacia: V3 = [Math.cos(a), 0, Math.sin(a)];
    for (let k = 0; k < anillos; k++) {
      const y0 = base - 0.3 + ((alto + 0.3) * k) / anillos,
        y1 = base - 0.3 + ((alto + 0.3) * (k + 1)) / anillos;
      m.quad(punto(i, y0), punto(i + 1, y0), punto(i + 1, y1), punto(i, y1), (i + k) % 2 ? GALVA : '#9ba2a4', hacia);
    }
    m.tri(
      punto(i, cima, radio + 0.15),
      punto(i + 1, cima, radio + 0.15),
      c.vertice([x, z], cima + v.siloCono),
      i % 2 ? GALVA_OSCURA : GALVA,
      [hacia[0], 1, hacia[2]],
    );
  }
  return c.vertice([x, z], cima + v.siloCono);
}

export function siloOeste(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  if (!huellaModelada(c, parte, SILO_OESTE)) return false as const;
  const punta = silo(m, c, CENTRO_OESTE, 3.65, v.siloMayor);
  // El elevador, entre los dos silos, con un tubo de reparto hacia cada uno.
  const medio = lerp(CENTRO_OESTE, CENTRO_ESTE, 0.48);
  const base = c.suelo(medio),
    cima = base + v.elevador;
  const en = (dx: number, dz: number, y: number) => c.vertice([medio[0] + dx, medio[1] + dz], y);
  const patas = [
    [-0.4, -0.4],
    [0.4, -0.4],
    [0.4, 0.4],
    [-0.4, 0.4],
  ];
  for (const [dx, dz] of patas) barra(m, en(dx, dz, base - 0.3), en(dx, dz, cima), 0.14, ACERO);
  for (const y of [16.5, 18.8, 20.7])
    patas.forEach(([dx, dz], i) => {
      const [ex, ez] = patas[(i + 1) % 4];
      barra(m, en(dx, dz, base + y), en(ex, ez, base + y), 0.09, ACERO);
    });
  barra(m, en(0, 0, base), en(0, 0, cima), 0.32, OXIDO);
  barra(m, en(0, 0, cima - 0.2), en(0, 0, cima + 0.8), 0.9, ACERO);
  barra(m, en(0, 0, cima - 0.6), punta, 0.25, GALVA_OSCURA);
  const [ox, oz] = [CENTRO_ESTE[0] - medio[0], CENTRO_ESTE[1] - medio[1]];
  barra(m, en(0, 0, cima - 0.6), en(ox, oz, c.suelo(CENTRO_ESTE) + v.siloMenor + v.siloCono), 0.25, GALVA_OSCURA);
  barra(m, en(0, 0, cima - 0.3), en(-10, 8, c.suelo([-162, -257]) + 7), 0.12, ACERO);
}

export function siloEste(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  if (!huellaModelada(c, parte, SILO_ESTE)) return false as const;
  silo(m, c, CENTRO_ESTE, 3.45, v.siloMenor);
}

/** Muro beige que une la nave a dos aguas con la gris, por delante de los silos. */
export function cerramientoNaves(m: Malla, datos: Datos) {
  const c = contexto(datos);
  const a = DOS_AGUAS[1],
    b = GRIS[2];
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dz);
  const fuera: Punto = [dz / l, -dx / l];
  const grueso = 0.3;
  const atras = ([x, z]: Punto): Punto => [x - fuera[0] * grueso, z - fuera[1] * grueso];
  const caras = [cara(m, c, a, b, fuera), cara(m, c, atras(a), atras(b), [-fuera[0], -fuera[1]])];
  for (let k = 0; k < 4; k++) {
    const [s0, s1] = [(l * k) / 4, (l * (k + 1)) / 4];
    const [y0, y1] = [c.suelo(caras[0].punto(s0)), c.suelo(caras[0].punto(s1))];
    for (const f of caras) f.pano(s0, s1, [y0 - 0.3, y1 - 0.3], [y0 + v.muro, y1 + v.muro], BEIGE);
    caras[0].pano(s0, s0 + 0.06, y0, y0 + v.muro, JUNTA, 0.02);
    m.quad(
      caras[0].v(s0, y0 + v.muro),
      caras[0].v(s1, y1 + v.muro),
      caras[1].v(s1, y1 + v.muro),
      caras[1].v(s0, y0 + v.muro),
      JUNTA,
      ARRIBA,
    );
  }
  const [p, , q] = [c.vertice(a, 0), 0, c.vertice(b, 0)];
  return { segmentos: [[p[0], p[2], q[0], q[2]] as [number, number, number, number]] };
}
