import { dentro, type Datos, type Edificio } from '../../../datos';
import type { Malla, V3 } from '../../../mundo/malla';
import { prisma } from '../../../mundo/piezas';
import {
  ARRIBA,
  cara,
  contexto,
  type Contexto,
  huellaModelada,
  lerp,
  longitud,
  normales,
  type Punto,
} from '../primitivas';
import { ficha } from './ficha';

export const HUELLA: Punto[] = [
  [-353.6, 35],
  [-356.5, 35.4],
  [-356.8, 33.5],
  [-366.1, 34.8],
  [-365.4, 42.7],
  [-355.8, 41.5],
  [-356, 39.5],
  [-353, 39.2],
];
// Pie común del edificio y del solado.
const PIE: Punto = [-355, 40];

const CAL = '#eeeae0',
  CAL_SOMBRA = '#e2ddd0',
  OCRE = '#c2ab84',
  TEJA = '#96694e',
  TEJA_OSCURA = '#7c5844',
  PORCHE_TEJA = '#66645c',
  HUECO = '#2b2a27',
  MADERA = '#6b5440',
  HIERRO = '#4a4d4e',
  PIEDRA = '#b4ad9c',
  ADOQUIN = '#8f6a5c',
  ADOQUIN_CLARO = '#9a7768',
  ENCINTADO = '#a5a29a',
  PINO = '#3f5a33',
  PINO_CLARO = '#4d6a3a',
  TRONCO = '#6a5a49';

const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
  keyof typeof ficha.medidas,
  number
>;

/** Tejas del borde: un canto oscuro bajo el faldón. */
function alero(m: Malla, a: V3, b: V3, hacia: V3) {
  const bajar = ([x, y, z]: V3): V3 => [x, y - 0.18, z];
  m.quad(bajar(a), bajar(b), b, a, TEJA_OSCURA, hacia);
}

/** Ermita encalada a dos aguas, con espadaña sobre el hastial este y pórtico abierto. */
export function ermita(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, HUELLA);
  if (!p) return false as const;
  const [p0, p1, ne, no, so, se, p6, p7] = p;
  const base = c.suelo(PIE);
  const cornisa = base + v.alero,
    pico = base + v.cumbrera;
  const t = (q: Punto, y: number) => c.vertice(q, y);
  const nave: Punto[] = [ne, no, so, se];
  const fuera = normales(nave);
  const este = lerp(se, ne, 0.5),
    oeste = lerp(no, so, 0.5);

  const muros = nave.map((a, i) => {
    const b = nave[(i + 1) % 4];
    const f = cara(m, c, a, b, fuera[i]);
    f.pano(0, f.largo, [c.suelo(a) - 0.3, c.suelo(b) - 0.3], cornisa, CAL);
    f.pano(0, f.largo, [c.suelo(a) - 0.3, c.suelo(b) - 0.3], base + 0.8, OCRE, 0.04);
    return f;
  });
  const [norte, trasera, sur, frente] = muros;
  m.tri(t(se, cornisa), t(ne, cornisa), t(este, pico), CAL, [fuera[3][0], 0, fuera[3][1]]);
  m.tri(t(no, cornisa), t(so, cornisa), t(oeste, pico), CAL, [fuera[1][0], 0, fuera[1][1]]);

  // Cubierta de teja con un pequeño vuelo en los aleros laterales.
  for (const [a, b, i] of [
    [ne, no, 0],
    [so, se, 2],
  ] as const) {
    const [x, z] = fuera[i];
    const va: Punto = [a[0] + x * 0.3, a[1] + z * 0.3],
      vb: Punto = [b[0] + x * 0.3, b[1] + z * 0.3];
    const [ca, cb] = i === 0 ? [este, oeste] : [oeste, este];
    m.quad(t(va, cornisa), t(vb, cornisa), t(cb, pico + 0.05), t(ca, pico + 0.05), TEJA, ARRIBA);
    alero(m, t(va, cornisa), t(vb, cornisa), [x, 0, z]);
    const f = muros[i];
    f.pano(0, f.largo, cornisa - 0.2, cornisa - 0.05, TEJA_OSCURA, 0.08);
  }

  // Ventanucos de los laterales.
  for (const f of [norte, sur])
    for (const t0 of [0.3, 0.72]) {
      const s = f.largo * t0;
      f.pano(s - 0.36, s + 0.36, base + 2.65, base + 3.75, PIEDRA, 0.03);
      f.pano(s - 0.22, s + 0.22, base + 2.75, base + 3.6, MADERA, 0.05);
    }

  // Contrafuertes y cruz de la trasera.
  const contrafuerte = (s0: number, s1: number, alto: number) => {
    const vuelo = 0.5;
    trasera.pano(s0, s1, base - 0.3, base + alto, CAL_SOMBRA, vuelo);
    trasera.pano(s0 - 0.03, s1 + 0.03, base - 0.3, base + 0.8, OCRE, vuelo + 0.03);
    for (const s of [s0, s1]) {
      const [x, z] = trasera.punto(s);
      const lado = cara(m, c, [x, z], trasera.punto(s, vuelo), [0, s === s0 ? -1 : 1]);
      lado.pano(0, lado.largo, base - 0.3, base + alto, CAL_SOMBRA);
    }
    m.quad(
      trasera.v(s0, base + alto, vuelo),
      trasera.v(s1, base + alto, vuelo),
      trasera.v(s1, base + alto + 0.4),
      trasera.v(s0, base + alto + 0.4),
      PIEDRA,
      ARRIBA,
    );
  };
  contrafuerte(trasera.largo / 2 - 0.9, trasera.largo / 2 + 0.9, 3.9);
  contrafuerte(0.02, 0.8, 3);
  const medio = trasera.largo / 2;
  trasera.pano(medio - 0.05, medio + 0.05, base + 4.35, base + 4.95, HUECO, 0.04);
  trasera.pano(medio - 0.25, medio + 0.25, base + 4.65, base + 4.75, HUECO, 0.05);

  // Espadaña: cuerpo ancho, cuerpo del vano y cruz de hierro, centrada en el hastial.
  const [ux, uz] = [(ne[0] - se[0]) / longitud(se, ne), (ne[1] - se[1]) / longitud(se, ne)];
  const [fx, , fz] = c.vertice([este[0] - fuera[3][0] * 0.2, este[1] - fuera[3][1] * 0.2], base);
  const [, y0] = c.vertice(este, base);
  const bloque = (lateral: number, ancho: number, a: number, b: number, color = CAL_SOMBRA) =>
    prisma(m, fx + ux * lateral, fz + uz * lateral, ux, uz, ancho, 0.5, y0 + a, y0 + b, color);
  bloque(0, 2, v.cumbrera - 0.45, v.cumbrera + 0.4);
  bloque(-0.45, 0.35, v.cumbrera + 0.4, v.espadana - 0.25);
  bloque(0.45, 0.35, v.cumbrera + 0.4, v.espadana - 0.25);
  bloque(0, 1.35, v.espadana - 0.25, v.espadana, PIEDRA);
  bloque(0, 0.3, v.cumbrera + 0.75, v.cumbrera + 1.15, HIERRO);
  bloque(0, 0.07, v.espadana, v.espadana + 0.85, HIERRO);
  bloque(0, 0.5, v.espadana + 0.5, v.espadana + 0.57, HIERRO);

  // Puerta con reja y hornacina, en el muro del hastial bajo el pórtico.
  const puerta = frente.largo / 2;
  const grada = base + v.grada;
  frente.pano(puerta - 0.75, puerta + 0.75, grada, grada + 2.35, PIEDRA, 0.03);
  frente.pano(puerta - 0.62, puerta + 0.62, grada, grada + 2.22, HUECO, 0.05);
  for (let s = -0.56; s < 0.6; s += 0.22)
    frente.pano(puerta + s, puerta + s + 0.035, grada, grada + 2.2, '#77797a', 0.07);
  frente.pano(puerta - 0.62, puerta + 0.62, grada + 1.6, grada + 1.66, '#77797a', 0.08);
  frente.pano(puerta - 0.15, puerta + 0.15, grada + 2.55, grada + 2.9, HUECO, 0.03);

  // Pórtico abierto: grada, poyetes, pilares y cubierta de tres aguas.
  const planta = [p1, p0, p7, p6].map((q) => t(q, grada));
  m.quad(planta[0], planta[1], planta[2], planta[3], PIEDRA, ARRIBA);
  const delante = cara(m, c, p0, p7, normales([p1, p0, p7, p6])[1]);
  delante.pano(0, delante.largo, base - 0.3, grada, PIEDRA);
  for (const [alto, salida] of [
    [0.3, 0.32],
    [0.15, 0.64],
  ]) {
    const a = 0.65,
      b = delante.largo - 0.65;
    delante.pano(a, b, base - 0.3, base + alto, PIEDRA, salida);
    m.quad(
      delante.v(a, base + alto, salida),
      delante.v(b, base + alto, salida),
      delante.v(b, base + alto, salida - 0.32),
      delante.v(a, base + alto, salida - 0.32),
      ENCINTADO,
      ARRIBA,
    );
  }
  for (const [a, b] of [
    [p1, p0],
    [p6, p7],
  ] as const) {
    const eje = lerp(a, b, 0.5),
      largo = longitud(a, b);
    const [x, y, z] = t(lerp(eje, a === p1 ? p6 : p1, 0.05), base);
    prisma(m, x, z, (b[0] - a[0]) / largo, (b[1] - a[1]) / largo, largo - 0.7, 0.3, y, y + 0.85, CAL_SOMBRA);
  }
  const dentroDe = (q: Punto, hacia: Punto[]) =>
    lerp(q, lerp(hacia[0], hacia[1], 0.5), 0.33 / longitud(q, lerp(hacia[0], hacia[1], 0.5)));
  for (const q of [p0, p7]) {
    const [x, y, z] = t(dentroDe(q, [p1, p6]), base);
    const [px, pz] = [p0[0] - p1[0], p0[1] - p1[1]];
    const l = Math.hypot(px, pz);
    prisma(m, x, z, px / l, pz / l, 0.6, 0.6, y - 0.3, y + v.porcheAlero, CAL);
    prisma(m, x, z, px / l, pz / l, 0.68, 0.68, y + v.porcheAlero - 0.45, y + v.porcheAlero - 0.2, CAL);
  }
  const vuelo = 0.35;
  const borde = (q: Punto, x: number, z: number): Punto => [q[0] + x, q[1] + z];
  const [ex, ez] = fuera[3];
  const [lx, lz] = [ux * vuelo, uz * vuelo];
  const a = borde(p1, -lx, -lz),
    b = borde(p0, ex * vuelo - lx, ez * vuelo - lz),
    d = borde(p7, ex * vuelo + lx, ez * vuelo + lz),
    e = borde(p6, lx, lz);
  const bajo = base + v.porcheAlero,
    arriba = base + v.porcheCubierta;
  const h1 = lerp(p1, p6, 0.28),
    h2 = lerp(p6, p1, 0.28);
  m.tri(t(a, bajo), t(b, bajo), t(h1, arriba), PORCHE_TEJA, ARRIBA);
  m.quad(t(b, bajo), t(d, bajo), t(h2, arriba), t(h1, arriba), '#706d63', ARRIBA);
  m.tri(t(d, bajo), t(e, bajo), t(h2, arriba), PORCHE_TEJA, ARRIBA);
  for (const [q, r, hacia] of [
    [a, b, [-ux, 0, -uz]],
    [b, d, [ex, 0, ez]],
    [d, e, [ux, 0, uz]],
  ] as const)
    alero(m, t(q, bajo), t(r, bajo), [...hacia]);
  // Techo visto desde abajo.
  m.quad(t(a, bajo - 0.18), t(b, bajo - 0.18), t(d, bajo - 0.18), t(e, bajo - 0.18), CAL_SOMBRA, [0, -1, 0]);
}

// Explanada adoquinada, anexo, verja y arbolado, según la ortofoto y las fotos.
const EXPLANADA = [-340, 43, -357, 45.7, -374, 48.6, -377, 44, -372, 34, -365, 25, -357, 22.5, -346, 24, -340, 31];
const VERJA: Punto[] = [
  [-340.2, 43],
  [-357, 45.8],
  [-374, 48.7],
];
const ANEXO: Punto[] = [
  [-361.6, 30.6],
  [-365.8, 31.1],
  [-365.6, 34.6],
  [-361.4, 34.1],
];
// Solo donde la escena no tiene ya árbol.
const PINOS: Punto[] = [
  [-339, 31],
  [-371, 40],
  [-361.5, 47],
];
const SECOS: Punto[] = [
  [-372.5, 45],
  [-367.5, 45.8],
  [-351.5, 30],
];

function solado(m: Malla, c: Contexto) {
  // Rejilla alineada con la verja, con encintado cada dos celdas.
  const origen = VERJA[0];
  const largo = longitud(VERJA[0], VERJA[2]);
  const u: Punto = [(VERJA[2][0] - origen[0]) / largo, (VERJA[2][1] - origen[1]) / largo];
  const n: Punto = [-u[1], u[0]];
  const en = (s: number, t: number): Punto => [origen[0] + u[0] * s + n[0] * t, origen[1] + u[1] * s + n[1] * t];
  const dentroNave = (q: Punto) => dentro(q[0], q[1], HUELLA.flat());
  const paso = 2.6;
  const celda = (a: Punto, b: Punto, d: Punto, e: Punto, sobre: number, color: string) => {
    const v3 = (q: Punto) => c.vertice(q, c.suelo(q) + sobre);
    m.quad(v3(a), v3(b), v3(d), v3(e), color, ARRIBA);
  };
  for (let i = -1; i < 15; i++)
    for (let j = 0; j < 10; j++) {
      const s = i * paso,
        t = j * paso;
      const medio = en(s + paso / 2, t + paso / 2);
      if (!dentro(medio[0], medio[1], EXPLANADA) || dentroNave(medio)) continue;
      celda(
        en(s, t),
        en(s + paso, t),
        en(s + paso, t + paso),
        en(s, t + paso),
        0.06,
        (i + j) % 3 ? ADOQUIN : ADOQUIN_CLARO,
      );
      if (j % 2 === 1) celda(en(s, t), en(s + paso, t), en(s + paso, t + 0.22), en(s, t + 0.22), 0.09, ENCINTADO);
      if (i % 3 === 0) celda(en(s, t), en(s + 0.22, t), en(s + 0.22, t + paso), en(s, t + paso), 0.1, ENCINTADO);
    }
}

function verja(m: Malla, c: Contexto) {
  const segmentos: [number, number, number, number][] = [];
  for (let k = 1; k < VERJA.length; k++) {
    const a = VERJA[k - 1],
      b = VERJA[k];
    const largo = longitud(a, b);
    const n: Punto = [-(b[1] - a[1]) / largo, (b[0] - a[0]) / largo];
    const sur: Punto = n[1] > 0 ? n : [-n[0], -n[1]];
    const trozos = Math.ceil(largo / 4.3);
    for (let i = 0; i < trozos; i++) {
      const p = lerp(a, b, i / trozos),
        q = lerp(a, b, (i + 1) / trozos);
      const y0 = c.suelo(p),
        y1 = c.suelo(q);
      const caras = [-1, 1].map((lado) => {
        const d = 0.18 * lado;
        return cara(
          m,
          c,
          [p[0] + sur[0] * d, p[1] + sur[1] * d],
          [q[0] + sur[0] * d, q[1] + sur[1] * d],
          [sur[0] * lado, sur[1] * lado],
        );
      });
      for (const f of caras) f.pano(0, f.largo, [y0 - 0.3, y1 - 0.3], [y0 + v.murete, y1 + v.murete], OCRE);
      const [f0, f1] = caras;
      m.quad(
        f0.v(0, y0 + v.murete),
        f0.v(f0.largo, y1 + v.murete),
        f1.v(f1.largo, y1 + v.murete),
        f1.v(0, y0 + v.murete),
        PIEDRA,
        ARRIBA,
      );
      const eje = [-1, 1].map((lado) => cara(m, c, p, q, [sur[0] * lado, sur[1] * lado]));
      for (const f of eje) {
        const cota = (s: number) => y0 + ((y1 - y0) * s) / f.largo;
        f.pano(0, f.largo, [y0 + v.verja - 0.05, y1 + v.verja - 0.05], [y0 + v.verja, y1 + v.verja], HIERRO, 0.02);
        for (let s = 0; s < f.largo - 0.1; s += f.largo / 12) {
          const gordo = s === 0 ? 0.09 : 0.035;
          f.pano(s, s + gordo, cota(s) + v.murete, cota(s) + v.verja, HIERRO, 0.01);
        }
      }
    }
    const [ax, , az] = c.vertice(a, 0);
    const [bx, , bz] = c.vertice(b, 0);
    segmentos.push([ax, az, bx, bz]);
  }
  return segmentos;
}

function anexo(m: Malla, c: Contexto) {
  const base = c.suelo(PIE);
  const cima = base + v.anexo;
  const fuera = normales(ANEXO);
  ANEXO.forEach((a, i) => {
    const b = ANEXO[(i + 1) % 4];
    const f = cara(m, c, a, b, fuera[i]);
    f.pano(0, f.largo, [c.suelo(a) - 0.3, c.suelo(b) - 0.3], cima, CAL);
    f.pano(0, f.largo, [c.suelo(a) - 0.3, c.suelo(b) - 0.3], base + 0.6, OCRE, 0.03);
    if (i === 1) f.pano(1.2, 1.9, base + 1.4, base + 2.3, HUECO, 0.04);
  });
  const centro = lerp(ANEXO[0], ANEXO[2], 0.5);
  ANEXO.forEach((a, i) => {
    const b = ANEXO[(i + 1) % 4];
    m.tri(c.vertice(a, cima), c.vertice(b, cima), c.vertice(centro, cima + 0.7), TEJA, ARRIBA);
  });
}

function copa(m: Malla, x: number, z: number, y0: number, y1: number, radio: number, color: string) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2,
      b = ((i + 1) / 7) * Math.PI * 2;
    const p = (t: number): V3 => [x + Math.cos(t) * radio, y0, z + Math.sin(t) * radio];
    const hacia: V3 = [Math.cos((a + b) / 2), 0.4, Math.sin((a + b) / 2)];
    m.tri(p(a), p(b), [x, y1, z], color, hacia);
    m.tri(p(a), p(b), [x, y0 + 0.2, z], '#344a2b', [0, -1, 0]);
  }
}

function arboles(m: Malla, c: Contexto) {
  for (const q of PINOS) {
    const [x, y, z] = c.vertice(q, c.suelo(q));
    prisma(m, x, z, 1, 0, 0.35, 0.35, y - 0.2, y + 4.2, TRONCO);
    copa(m, x, z, y + 3.6, y + 6, 2.3, PINO);
    copa(m, x + 0.4, z - 0.2, y + 5, y + 7.4, 1.7, PINO_CLARO);
  }
  for (const q of SECOS) {
    const [x, y, z] = c.vertice(q, c.suelo(q));
    prisma(m, x, z, 1, 0, 0.3, 0.3, y - 0.2, y + 3, TRONCO);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4;
      const fin: V3 = [x + Math.cos(a) * 1.6, y + 4.4 + (i % 3) * 0.6, z + Math.sin(a) * 1.6];
      const [ox, oz] = [-Math.sin(a) * 0.08, Math.cos(a) * 0.08];
      const desde: V3 = [x, y + 2.2 + i * 0.18, z];
      for (const lado of [-1, 1])
        m.tri([x - ox, desde[1], z - oz], [x + ox, desde[1], z + oz], fin, TRONCO, [ox * lado, 0, oz * lado]);
      m.tri([x, desde[1] + 0.22, z], desde, fin, TRONCO, [-Math.sin(a), 0, Math.cos(a)]);
    }
  }
}

export function entornoErmita(m: Malla, datos: Datos) {
  const c = contexto(datos);
  solado(m, c);
  const segmentos = verja(m, c);
  anexo(m, c);
  arboles(m, c);
  const planta = ANEXO.flatMap((q) => {
    const [x, , z] = c.vertice(q, 0);
    return [x, z];
  });
  return { segmentos, plantas: [planta] };
}
