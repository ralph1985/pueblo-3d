import { type Malla, type V3 } from '../../../mundo/malla';
import { aparejo, bloque, MORTERO, PIEDRA, type Planta, revolucion, SILLAR, vertice } from './piezas';

export const TORRE = { u0: -2.16, u1: 4.6, v0: -3.7, v1: 2.34 };
const { u0, u1, v0, v1 } = TORRE;
const centro: Planta = [(u0 + u1) / 2, (v0 + v1) / 2];
const ancho = u1 - u0,
  fondo = v1 - v0;
const BRONCE = '#574944';
const HIERRO = '#433b32';
const TABLA = '#594735';

type Cara = {
  p: (s: number, y: number, dentro?: number) => V3;
  planta: (s: number, dentro?: number) => Planta;
  largo: number;
};

function lado(a: Planta, b: Planta): Cara {
  const du = b[0] - a[0],
    dv = b[1] - a[1],
    largo = Math.hypot(du, dv);
  const planta = (s: number, dentro = 0): Planta => [
    a[0] + (du * s + dv * dentro) / largo,
    a[1] + (dv * s - du * dentro) / largo,
  ];
  return { planta, largo, p: (s, y, dentro) => vertice(planta(s, dentro), y) };
}

const caras = [lado([u0, v1], [u1, v1]), lado([u1, v1], [u1, v0]), lado([u1, v0], [u0, v0]), lado([u0, v0], [u0, v1])];

function panel(
  m: Malla,
  { p, largo }: Cara,
  a: number,
  b: number,
  y0: number,
  y1: number,
  color: string,
  tipo: number,
  interior = 0,
) {
  aparejo(m, p(0, y0, interior), p(largo, y0, interior), tipo);
  m.quad(p(a, y0, interior), p(b, y0, interior), p(b, y1, interior), p(a, y1, interior), color);
  m.marco = null;
}

function huecoAdintelado(m: Malla, f: Cara, base: number, techo: number, y: number, alto: number, curvo: boolean) {
  const { p, largo } = f,
    c = largo / 2,
    r = largo * 0.083,
    a = c - r,
    b = c + r,
    arriba = y + alto;
  panel(m, f, 0, a, base, techo, PIEDRA, 2);
  panel(m, f, b, largo, base, techo, PIEDRA, 2);
  panel(m, f, a, b, base, y, PIEDRA, 2);
  panel(m, f, a, b, arriba, techo, PIEDRA, 2);
  panel(m, f, a, b, y, arriba, '#5d544b', 1, 0.38);
  for (const s of [a, b]) {
    m.quad(p(s, y, -0.07), p(s, y, 0.38), p(s, arriba, 0.38), p(s, arriba, -0.07), MORTERO);
    panel(m, f, s - 0.12, s + 0.12, y - 0.08, arriba + 0.08, SILLAR, 1, -0.09);
  }
  panel(m, f, a - 0.24, b + 0.24, y - 0.14, y, SILLAR, 1, -0.12);
  panel(m, f, a - 0.27, b + 0.27, arriba, arriba + 0.18, SILLAR, 1, -0.13);
  const arranque = arriba + 0.25,
    semi = r + 0.38;
  const altura = (t: number) => arranque + (curvo ? Math.sin(t * Math.PI) : 1 - 2 * Math.abs(t - 0.5)) * 0.53;
  for (let i = 0; i < 8; i++) {
    const t = i / 8,
      s = (i + 1) / 8,
      x = c - semi + 2 * semi * t,
      q = c - semi + 2 * semi * s;
    m.tri(p(c, arranque, -0.1), p(x, altura(t), -0.1), p(q, altura(s), -0.1), MORTERO);
    m.quad(
      p(x, altura(t), -0.21),
      p(q, altura(s), -0.21),
      p(q, altura(s) + 0.13, -0.21),
      p(x, altura(t) + 0.13, -0.21),
      SILLAR,
    );
  }
}

function campanario(m: Malla, f: Cara, y0: number, y1: number, campana: boolean) {
  const { p, largo } = f;
  const alto = y1 - y0,
    c = largo / 2,
    r = largo * 0.116,
    a = c - r,
    b = c + r;
  const umbral = y0 + alto * 0.08,
    arranque = y0 + alto * 0.65,
    fondo = 0.85;
  panel(m, f, 0, a, y0, y1, SILLAR, 1);
  panel(m, f, b, largo, y0, y1, SILLAR, 1);
  panel(m, f, a, b, y0, umbral, SILLAR, 1);
  for (const s of [a, b]) {
    m.quad(p(s, umbral), p(s, umbral, fondo), p(s, arranque, fondo), p(s, arranque), MORTERO);
  }
  m.quad(p(a, umbral), p(b, umbral), p(b, umbral, fondo), p(a, umbral, fondo), MORTERO);
  for (let i = 0; i < 12; i++) {
    const t = (Math.PI * i) / 12,
      s = (Math.PI * (i + 1)) / 12;
    const arco = (angulo: number, radio: number, d = 0) =>
      p(c - Math.cos(angulo) * radio, arranque + Math.sin(angulo) * radio, d);
    const v = arco(t, r),
      w = arco(s, r);
    aparejo(m, p(0, y0), p(largo, y0), 1);
    m.quad(v, w, p(c - Math.cos(s) * r, y1), p(c - Math.cos(t) * r, y1), SILLAR);
    m.marco = null;
    m.quad(v, w, arco(s, r, fondo), arco(t, r, fondo), MORTERO);
    m.quad(
      arco(t, r, -0.035),
      arco(s, r, -0.035),
      arco(s, r + 0.16, -0.035),
      arco(t, r + 0.16, -0.035),
      i % 3 === 1 ? '#c1af92' : '#cbbba2',
    );
  }
  if (!campana) return;
  const y = umbral + alto * 0.13,
    g = r * 0.8;
  const [u, v] = f.planta(c, 0.46);
  const soporte = f.planta(c, 0.48);
  const centraEnU = Math.abs(f.planta(largo)[0] - f.planta(0)[0]) > 1;
  bloque(m, soporte, centraEnU ? r * 2.12 : 0.27, centraEnU ? 0.27 : r * 2.12, y + alto * 0.32, y + alto * 0.38, TABLA);
  revolucion(
    m,
    [u, v],
    [
      [y, g * 0.83],
      [y + 0.1, g],
      [y + 0.23, g * 0.79],
      [y + alto * 0.2, g * 0.53],
      [y + alto * 0.29, g * 0.47],
      [y + alto * 0.32, g * 0.22],
    ],
    BRONCE,
    14,
  );
  revolucion(
    m,
    [u, v],
    [
      [y - 0.11, g * 0.13],
      [y + 0.1, g * 0.12],
    ],
    HIERRO,
    8,
  );
}

function coronacion(m: Malla, terraza: number, alto: number) {
  const pie = terraza + alto * 0.009,
    pasamanos = terraza + alto * 0.044;
  for (const f of caras) {
    const { p, planta, largo } = f;
    for (const y of [pie, pasamanos]) {
      const t = y === pie ? alto * 0.007 : alto * 0.005;
      panel(m, f, 0.08, largo - 0.08, y, y + t, SILLAR, 1, 0.19);
      panel(m, f, 0.08, largo - 0.08, y, y + t, SILLAR, 1, 0.47);
      m.quad(
        p(0.08, y + t, 0.19),
        p(largo - 0.08, y + t, 0.19),
        p(largo - 0.08, y + t, 0.47),
        p(0.08, y + t, 0.47),
        SILLAR,
        [0, 1, 0],
      );
    }
    for (let i = 1; i < 12; i++) {
      if (i === 6) continue;
      const pos = planta((largo * i) / 12, 0.33),
        h = pasamanos - pie;
      revolucion(
        m,
        pos,
        [
          [pie, 0.12],
          [pie + h * 0.25, 0.13],
          [pie + h * 0.51, 0.073],
          [pie + h * 0.76, 0.12],
          [pasamanos, 0.1],
        ],
        SILLAR,
        6,
      );
    }
    for (const s of [0.33, largo / 2]) {
      const pos = planta(s, 0.33),
        peana = pasamanos + alto * 0.009;
      bloque(m, pos, 0.45, 0.45, terraza, peana, SILLAR);
      const h = alto * 0.018;
      revolucion(
        m,
        pos,
        [
          [peana, 0.18],
          [peana + h * 0.34, 0.09],
          [peana + h * 0.6, 0.195],
          [peana + h * 0.78, 0.17],
          [peana + h, 0.015],
        ],
        SILLAR,
      );
    }
  }
}

export function torre(m: Malla, base: number, suelo: number, cima: number) {
  const h = cima - suelo,
    bajo = suelo + h * 0.47,
    medio = suelo + h * 0.66;
  const terraza = cima - h * 0.117;
  for (const [i, f] of caras.entries()) {
    if (i === 3) {
      huecoAdintelado(m, f, base, bajo, bajo - h * 0.15, h * 0.074, true);
      huecoAdintelado(m, f, bajo, medio, bajo + h * 0.025, h * 0.078, false);
    } else {
      panel(m, f, 0, f.largo, base, bajo, PIEDRA, 2);
      panel(m, f, 0, f.largo, bajo, medio, PIEDRA, 2);
    }
    const margen = 0.5;
    panel(m, f, 0, margen, base, medio, SILLAR, 1, -0.024);
    panel(m, f, f.largo - margen, f.largo, base, medio, SILLAR, 1, -0.024);
    campanario(m, f, medio, terraza, i !== 3);
    panel(m, f, 0.18, 0.52, medio, terraza, SILLAR, 1, -0.07);
    panel(m, f, f.largo - 0.52, f.largo - 0.18, medio, terraza, SILLAR, 1, -0.07);
  }
  for (const y of [suelo + h * 0.03, bajo, medio, terraza]) {
    bloque(m, centro, ancho + 0.22, fondo + 0.22, y - 0.38, y - 0.13, PIEDRA);
    bloque(m, centro, ancho + 0.48, fondo + 0.48, y - 0.13, y + 0.07, SILLAR);
    bloque(m, centro, ancho + 0.3, fondo + 0.3, y + 0.07, y + 0.2, SILLAR);
  }
  coronacion(m, terraza + 0.2, h);
  const arranque = terraza + h * 0.032;
  const esquinas: Planta[] = [
    [u0 + 0.8, v0 + 0.8],
    [u1 - 0.8, v0 + 0.8],
    [u1 - 0.8, v1 - 0.8],
    [u0 + 0.8, v1 - 0.8],
  ];
  for (let i = 0; i < esquinas.length; i++) {
    m.tri(
      vertice(esquinas[i], terraza + 0.205),
      vertice(esquinas[(i + 1) % esquinas.length], terraza + 0.205),
      vertice(centro, arranque),
      '#bcb1a0',
      [0, 1, 0],
    );
  }
  bloque(m, centro, 0.08, 0.08, arranque, cima, HIERRO);
  bloque(m, centro, h * 0.052, 0.07, cima - h * 0.03, cima - h * 0.027, HIERRO);
}
