// Vivienda de ladrillo visto de una planta con patio delantero. Medidas estimadas.
import type { Malla } from '../../../mundo/malla';
import type { Casa } from '../pieza';
import { barra, interpolar, lienzo, reja, vertice, type Altura, type Lienzo, type Punto } from '../primitivas';
import {
  FABRICA, MAMPUESTO, chapado, chimenea, faldones, hueco, muro,
} from '../primitivas-vivienda';
import { ficha } from './ficha';

const { medidas } = ficha;
const LAJA = '#c9bda0', LADRILLO = '#e07a55', HIERRO = '#242428';

// Verja de barrotes entre dos puntos, apoyada en el terreno.
function verja(m: Malla, a: Punto, b: Punto, suelo: Altura, alto: number) {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .16));
  const en = (t: number, y: number) => {
    const p = interpolar(a, b, t);
    return vertice(p, suelo(p) + y);
  };
  for (let i = 0; i <= n; i++) barra(m, en(i / n, .25), en(i / n, alto), .012, HIERRO);
  for (const y of [.35, alto - .08]) barra(m, en(0, y), en(1, y), .018, HIERRO);
  barra(m, en(0, .12), en(1, .12), .12, LAJA);
}

const G2 = medidas.cotaSuelo.valor, ALERO2 = G2 + medidas.alturaAlero.valor;
const PENDIENTE = medidas.pendienteCubierta.valor, ZOCALO = medidas.alturaZocalo.valor;
const F2: Punto = [-183.1, 79.8];
const u2 = ([x, z]: Punto) => -.913 * (x - F2[0]) - .408 * (z - F2[1]);
const v2 = ([x, z]: Punto) => -.408 * (x - F2[0]) + .913 * (z - F2[1]);
const CUBIERTA2: Altura[] = [
  p => ALERO2 + PENDIENTE * v2(p), p => ALERO2 + PENDIENTE * (11 - v2(p)), p => ALERO2 + PENDIENTE * (10.3 - u2(p)),
];
const ALA: Altura[] = [p => ALERO2 + medidas.pendienteAla.valor * (v2(p) + 3.7)];

const VERJA = medidas.alturaVerja.valor;

function blanca(m: Malla, f: Lienzo, x: number, ancho: number) {
  f.caja(m, x - ancho / 2, x + ancho / 2, G2 + 1, G2 + 2.3, -.16, -.12, '#e9e9e5');
  reja(m, f, x, ancho, G2 + .95, G2 + 2.3);
}

export const ladrilloPrincipal: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA2);
  const huecos: [number, number][] = [[1.55, 1], [7.4, 1.45]];
  const frente = muro(m, planta, 0, suelo, CUBIERTA2, LADRILLO, FABRICA, f => [
    ...huecos.map(([x, a]) => hueco(f, x, a, G2 + .95, G2 + 2.35)), hueco(f, 4.2, 1.45, G2 + .1, G2 + 2.4, '#4a2b26'),
  ]);
  for (const [x0, x1] of [[0, 3.45], [4.95, frente.p.L]]) chapado(m, frente, x0, x1, G2 - 1, G2 + ZOCALO, LAJA, MAMPUESTO);
  huecos.forEach(([x, a]) => blanca(m, frente, x, a));
  frente.caja(m, 5.25, 5.85, G2 + 1.35, G2 + 1.9, 0, .09, '#e6e6e2');
  const oeste = muro(m, planta, 1, suelo, CUBIERTA2, LADRILLO, FABRICA, f => [hueco(f, f.p.L * .72, 1, G2 + .1, G2 + 2.2, '#dcd9cf')]);
  // Escalera exterior hacia la planta baja trasera.
  const x = oeste.p.L * .72;
  oeste.caja(m, x - .8, x + .9, G2 - .05, G2 + .1, 0, 1.2, '#8f8b82');
  for (let i = 0; i < 9; i++) oeste.caja(m, x - 1.1 - i * .27, x - .8 - i * .27, G2 - .25 - i * .2, G2 - .1 - i * .2, .1, 1.1, '#8f8b82');
  const p = (s: number, y: number) => oeste.p.en(oeste.s(s), y, 1.18);
  for (let s = x - .8; s <= x + .9; s += .2) barra(m, p(s, G2 + .1), p(s, G2 + 1.05), .012, HIERRO);
  barra(m, p(x - .8, G2 + 1.05), p(x + .9, G2 + 1.05), .025, HIERRO);
  barra(m, p(x - .8, G2 + 1.05), p(x - 3.5, G2 - .95), .025, HIERRO);
  muro(m, planta, 2, suelo, CUBIERTA2, LADRILLO, FABRICA);
  chimenea(m, [-190.5, 82.5], ALERO2 + 1.2, LADRILLO);
  // Verja del patio y portillo abierto.
  const esquina: Punto = [-190.8, 72.1], ala: Punto = [-181.5, 76.4];
  const en = (t: number) => interpolar(ala, esquina, t);
  verja(m, ala, en(.43), suelo, VERJA);
  verja(m, en(.57), esquina, suelo, VERJA);
  verja(m, esquina, [-192.5, 75.6], suelo, VERJA);
  for (const t of [.43, .57]) {
    const [cx, cz] = en(t);
    lienzo([cx - .18, cz], [cx + .18, cz]).p.caja(m, 0, .36, suelo([cx, cz]) - .2, suelo([cx, cz]) + 1.3, -.18, .18, LAJA);
  }
  return [];
};

export const ladrilloAla: Casa = (m, planta, suelo) => {
  faldones(m, planta, ALA);
  // Vértices: calle-oeste, atrás-oeste, atrás-este, calle-este.
  const frente = muro(m, planta, 3, suelo, ALA, LADRILLO, FABRICA, f => [hueco(f, 1.95, 1.2, G2 + .95, G2 + 2.3)]);
  chapado(m, frente, 0, frente.p.L, G2 - 1, G2 + ZOCALO, LAJA, MAMPUESTO);
  blanca(m, frente, 1.95, 1.2);
  const patio = muro(m, planta, 0, suelo, ALA, LADRILLO, FABRICA, f => [hueco(f, f.p.L > 5 ? 1.6 : 1, .8, G2 + 1.1, G2 + 2.2)], .2);
  blanca(m, patio, 1.6, .8);
  muro(m, planta, 2, suelo, ALA, LADRILLO, FABRICA, () => [], .15);
  muro(m, planta, 1, suelo, ALA, LADRILLO, FABRICA);
  return [];
};

export const ladrilloTrasera: Casa = (m, planta, suelo) => {
  const alto: Altura[] = [() => ALERO2 - .2];
  faldones(m, planta, alto);
  for (const i of [0, 2, 3]) muro(m, planta, i, suelo, alto, LADRILLO, FABRICA, () => [], .2);
  return [];
};
