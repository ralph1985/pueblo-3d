import type { Malla, V3 } from '../../../mundo/malla';
import { aparejo, bloque, colorCubierta, MORTERO, type Planta, revolucion, SILLAR, TEJA, vertice } from './piezas';
import { ficha } from './ficha';

const PIEDRA_PORTADA = '#b99b80';
const MOLDURA = '#ccad8e';
const MADERA = '#44372e';
const FONDO = '#645044';

export const CENTRO_PORTADA = 14.0;

// Proyecta cada elemento sobre el borde de la huella que mira hacia la portada.
export function fachadaSur(planta: Planta[], u: number) {
  let v = Infinity;
  for (const [i, a] of planta.entries()) {
    const b = planta[(i + 1) % planta.length];
    if (u < Math.min(a[0], b[0]) || u >= Math.max(a[0], b[0])) continue;
    const t = (u - a[0]) / (b[0] - a[0]);
    v = Math.min(v, a[1] + (b[1] - a[1]) * t);
  }
  return v;
}

type Cara = (s: number, y: number, vuelo: number) => V3;

function panel(m: Malla, punto: Cara, a: number, b: number, y0: number, y1: number, vuelo: number, color: string) {
  const p = punto(a, y0, vuelo),
    q = punto(b, y0, vuelo);
  aparejo(m, p, q, 1);
  m.quad(p, q, punto(b, y1, vuelo), punto(a, y1, vuelo), color);
  m.marco = null;
}

function hueco(
  m: Malla,
  punto: Cara,
  s: number,
  y: number,
  r: number,
  alto: number,
  flecha: number,
  vuelo: number,
  anchoMarco: number,
  color: string,
) {
  const arco = (ang: number, g: number) =>
    punto(s - Math.cos(ang) * (r + g), y + alto + Math.sin(ang) * (flecha + g), vuelo);
  m.quad(punto(s - r, y, vuelo), punto(s + r, y, vuelo), arco(Math.PI, 0), arco(0, 0), color);
  for (const lado of [-1, 1]) {
    const a = s + lado * r,
      b = a + lado * anchoMarco;
    m.quad(punto(a, y, vuelo), punto(b, y, vuelo), punto(b, y + alto, vuelo), punto(a, y + alto, vuelo), MOLDURA);
  }
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * i) / 16,
      b = (Math.PI * (i + 1)) / 16;
    m.tri(punto(s, y + alto, vuelo), arco(a, 0), arco(b, 0), color);
    m.quad(arco(a, 0), arco(b, 0), arco(b, anchoMarco), arco(a, anchoMarco), i % 4 === 0 ? PIEDRA_PORTADA : MOLDURA);
  }
}

function oculo(m: Malla, punto: Cara, y: number, radio: number) {
  const aro = (theta: number, r: number, vuelo: number) => punto(Math.cos(theta) * r, y + Math.sin(theta) * r, vuelo);
  for (let i = 0; i < 18; i++) {
    const t = (i * Math.PI) / 9,
      s = ((i + 1) * Math.PI) / 9;
    m.tri(punto(0, y, 0.025), aro(t, radio * 0.72, 0.025), aro(s, radio * 0.72, 0.025), '#51463b');
    m.quad(
      aro(t, radio * 0.72, 0.025),
      aro(s, radio * 0.72, 0.025),
      aro(s, radio * 0.83, 0.11),
      aro(t, radio * 0.83, 0.11),
      MORTERO,
    );
    m.quad(aro(t, radio * 0.83, 0.11), aro(s, radio * 0.83, 0.11), aro(s, radio, 0.1), aro(t, radio, 0.1), SILLAR);
  }
}

function columna(m: Malla, [u, v]: Planta, y0: number, y1: number, radio: number) {
  const alto = y1 - y0;
  bloque(m, [u, v], radio * 2.85, radio * 2.85, y0, y0 + alto * 0.14, MOLDURA);
  bloque(m, [u, v], radio * 2.6, radio * 2.65, y1 - alto * 0.12, y1, MOLDURA);
  revolucion(
    m,
    [u, v],
    [
      [y0 + alto * 0.14, radio * 1.16],
      [y0 + alto * 0.19, radio],
      [y1 - alto * 0.19, radio * 0.85],
      [y1 - alto * 0.12, radio * 1.1],
    ],
    PIEDRA_PORTADA,
    12,
  );
}

export function portada(m: Malla, planta: Planta[], suelo: (x: number, z: number) => number) {
  // La posición relativa entre torre, contrafuertes y óculo se toma de la vista frontal.
  const centro = CENTRO_PORTADA,
    v = fachadaSur(planta, centro);
  const [x, , z] = vertice([centro, v - 1.1], 0);
  const base = suelo(x, z),
    altura = ficha.medidas.alero.valor - base;
  const punto: Cara = (s, y, vuelo) => vertice([centro + s, fachadaSur(planta, centro + s) - vuelo], y);
  const umbral = base + 0.14,
    imposta = base + altura * 0.41,
    cornisa = base + altura * 0.74;
  const radio = ficha.medidas.radioArcoPortada.valor,
    grueso = 0.32,
    frente = ficha.medidas.vueloPortada.valor;

  // Portal pétreo calado, con jambas y dovelas que llegan hasta el plano interior.
  for (const lado of [-1, 1]) {
    const a = lado * radio,
      b = lado * (radio + 0.96);
    panel(m, punto, Math.min(a, b), Math.max(a, b), base - 0.5, cornisa, frente, SILLAR);
    m.quad(
      punto(a, umbral, 0.13),
      punto(a, umbral, frente),
      punto(a, imposta, frente),
      punto(a, imposta, 0.13),
      PIEDRA_PORTADA,
    );
    m.quad(
      punto(b, base - 0.5, 0),
      punto(b, base - 0.5, frente),
      punto(b, cornisa, frente),
      punto(b, cornisa, 0),
      SILLAR,
    );
    bloque(m, [centro + lado * 3.62, v - 0.76], 1.31, 1.48, base - 0.5, base + altura * 0.58, SILLAR);
    bloque(m, [centro + lado * 3.62, v - 0.32], 0.96, 0.88, base + altura * 0.57, 10.32, SILLAR);
    bloque(m, [centro + lado * 3.62, v - 0.44], 1.17, 1.19, 10.24, 10.49, MOLDURA);
    bloque(m, [centro + lado * 3.62, v - 0.71], 1.36, 1.49, base + altura * 0.57, base + altura * 0.585, MOLDURA);
  }
  for (let i = 0; i < 20; i++) {
    const a = (Math.PI * i) / 20,
      b = (Math.PI * (i + 1)) / 20;
    const arco = (t: number, r: number, d: number) => punto(-Math.cos(t) * r, imposta + Math.sin(t) * r, d);
    const p = arco(a, radio, frente),
      q = arco(b, radio, frente);
    m.quad(p, q, arco(b, radio, 0.13), arco(a, radio, 0.13), PIEDRA_PORTADA);
    m.quad(
      p,
      q,
      arco(b, radio + grueso, frente + 0.038),
      arco(a, radio + grueso, frente + 0.038),
      i % 4 === 0 ? MOLDURA : SILLAR,
    );
    const a0 = -Math.cos(a) * radio,
      b0 = -Math.cos(b) * radio;
    m.quad(p, q, punto(b0, cornisa, frente), punto(a0, cornisa, frente), SILLAR);
  }
  for (const lado of [-1, 1]) {
    bloque(m, [centro + lado * 1.7, v - 0.47], 1.49, 0.85, umbral, umbral + 0.53, PIEDRA_PORTADA);
    for (const s of [1.32, 1.98]) columna(m, [centro + lado * s, v - 0.54], umbral + 0.46, imposta - 0.4, 0.17);
    columna(m, [centro + lado * 1.32, v - 0.49], imposta + 0.15, imposta + altura * 0.102, 0.16);
  }
  m.quad(
    punto(-2.51, umbral, 0.03),
    punto(2.51, umbral, 0.03),
    punto(2.51, umbral, frente + 0.14),
    punto(-2.51, umbral, frente + 0.14),
    MOLDURA,
    [0, 1, 0],
  );
  panel(m, punto, -2.54, 2.54, umbral, imposta - 0.4, 0.06, PIEDRA_PORTADA);
  hueco(m, punto, 0, umbral, 0.91, altura * 0.23, 0.88, 0.082, 0.19, MADERA);
  bloque(m, [centro, v - 0.39], 5.12, 0.78, imposta - 0.39, imposta - 0.18, PIEDRA_PORTADA);
  bloque(m, [centro, v - 0.43], 5.24, 0.95, imposta - 0.18, imposta + 0.04, MOLDURA);
  panel(m, punto, -1.6, 1.6, imposta + 0.06, imposta + altura * 0.122, 0.16, PIEDRA_PORTADA);
  hueco(m, punto, 0, imposta + 0.18, 0.54, altura * 0.07, 0.53, 0.181, 0.12, FONDO);
  // Se conserva la hornacina. Las fotos no resuelven con precisión los relieves.
  const delante = 0.48,
    arranque = imposta + altura * 0.113,
    cima = arranque + 0.64;
  m.tri(punto(-1.79, arranque, delante), punto(1.79, arranque, delante), punto(0, cima, delante), PIEDRA_PORTADA);
  for (const lado of [-1, 1]) {
    m.quad(
      punto(lado * 1.82, arranque, delante + 0.025),
      punto(0, cima, delante + 0.025),
      punto(0, cima + 0.13, delante + 0.025),
      punto(lado * 1.82, arranque + 0.13, delante + 0.025),
      MOLDURA,
    );
  }

  bloque(m, [centro, v - 0.63], 7.59, 1.37, cornisa - 0.13, cornisa, MOLDURA);
  const tejado = { u: 0, v: 0.52, y: cornisa - (v - 1.45) * 0.52 };
  colorCubierta(m, tejado);
  m.quad(
    punto(-3.85, cornisa, 1.45),
    punto(3.85, cornisa, 1.45),
    punto(3.85, cornisa + 0.76, 0.01),
    punto(-3.85, cornisa + 0.76, 0.01),
    TEJA,
    [0, 1, 0],
  );
  m.marco = null;
  oculo(m, punto, cornisa + 0.83, 0.45);
  const lateral: Cara = (s, y, d) => vertice([24.75 + s, fachadaSur(planta, 24.75 + s) - d], y);
  oculo(m, lateral, base + altura * 0.7, 0.83);
  const ventana: Cara = (s, y, d) => vertice([33.7 + s, fachadaSur(planta, 33.7 + s) - d], y);
  hueco(m, ventana, 0, base + altura * 0.76, 0.25, 0.66, 0.32, 0.052, 0.08, FONDO);
  return v;
}
