// Vivienda encalada, zócalo de laja y porche (porche = part1). Medidas estimadas.
import type { Malla } from '../../../mundo/malla';
import type { Casa } from '../pieza';
import { barra, type Altura, type Lienzo, type Punto } from '../primitivas';
import {
  MAMPUESTO,
  REVOCADO,
  cara,
  chapado,
  chimenea,
  enrejada,
  faldones,
  hueco,
  marco,
  muro,
} from '../primitivas-vivienda';
import { ficha } from './ficha';

const { medidas } = ficha;
const CAL = '#e8e4da',
  OCRE = '#d9b477',
  LAJA = '#c9bda0';
const HIERRO = '#242428',
  MADERA = '#5d3a24';
const G1 = medidas.cotaSuelo.valor,
  ALERO1 = G1 + medidas.alturaAlero.valor;
const PENDIENTE = medidas.pendienteCubierta.valor;
const F1: Punto = [-196.1, 72.3];
const u1 = ([x, z]: Punto) => -0.914 * (x - F1[0]) - 0.405 * (z - F1[1]);
const v1 = ([x, z]: Punto) => -0.405 * (x - F1[0]) + 0.914 * (z - F1[1]);
const CUBIERTA1: Altura[] = [
  (p) => ALERO1 + PENDIENTE * v1(p),
  (p) => ALERO1 + PENDIENTE * (13.9 - v1(p)),
  (p) => ALERO1 + PENDIENTE * u1(p),
];

const ZOCALO = medidas.alturaZocalo.valor;

function zocalo(m: Malla, f: Lienzo) {
  chapado(m, f, 0, f.p.L, G1 - 1, G1 + ZOCALO, LAJA, MAMPUESTO);
}

export const porche: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA1);
  // Vértices: oeste-atrás, este-atrás, este-calle, oeste-calle.
  const frente = cara(planta, 2).f,
    lado = cara(planta, 3).f,
    L = frente.p.L;
  const piso = G1 + medidas.alturaPorche.valor;
  for (const f of [frente, lado]) f.p.caja(m, 0, f.p.L, G1 - 1, piso, -0.18, 0, LAJA);
  for (const [x0, x1] of [
    [0.1, 0.75],
    [2.6, 3.05],
    [L - 0.4, L],
  ]) {
    frente.caja(m, x0, x1, piso, ALERO1 - 0.35, -0.35, 0, LAJA);
  }
  frente.caja(m, 0, L, ALERO1 - 0.35, ALERO1, -0.3, 0, CAL);
  chapado(m, frente, 0, L, ALERO1 - 0.52, ALERO1 - 0.35, OCRE, REVOCADO, 0.02);
  lado.caja(m, 0, lado.p.L, piso, ALERO1, -0.25, 0, OCRE);
  const fondo = cara(planta, 0);
  const atras = muro(
    m,
    planta,
    0,
    suelo,
    CUBIERTA1,
    CAL,
    REVOCADO,
    (f) => [
      hueco(f, fondo.f.p.L * 0.45, 1.3, piso, G1 + 3.1, MADERA),
      hueco(f, fondo.f.p.L - 0.9, 0.9, G1 + 1.65, G1 + 2.9),
    ],
    0,
  );
  chapado(m, atras, 0, atras.p.L, piso, G1 + ZOCALO, LAJA, MAMPUESTO, -0.01);
  marco(m, atras, atras.p.L - 0.9, 0.9, G1 + 1.65, G1 + 2.9, OCRE, REVOCADO, 0.14);
  enrejada(m, atras, atras.p.L - 0.9, 0.9, G1 + 1.65, G1 + 2.9);
  for (let i = 0; i < 4; i++)
    frente.caja(m, 0.75, 2.6, G1 - 0.5, G1 + 0.19 * (i + 1), 0.9 - i * 0.3, 1.2 - i * 0.3, '#aaa18d');
  const p = (x: number, y: number, d: number) => frente.p.en(frente.s(x), y, d);
  for (const x of [0.75, 2.6]) {
    barra(m, p(x, G1 + 0.95, 1.15), p(x, piso + 0.95, 0), 0.025, HIERRO);
    for (let i = 0; i <= 4; i++)
      barra(m, p(x, G1 + 0.19 * i, 1.15 - i * 0.28), p(x, G1 + 0.95 + 0.19 * i, 1.15 - i * 0.28), 0.014, HIERRO);
  }
  for (let x = 3.05; x < L - 0.35; x += 0.15) barra(m, p(x, piso, -0.05), p(x, piso + 0.95, -0.05), 0.012, HIERRO);
  barra(m, p(3.05, piso + 0.95, -0.05), p(L - 0.4, piso + 0.95, -0.05), 0.03, '#2f5a38');
  // Cancela de rejilla a continuación de la fachada.
  for (let x = L + 0.35; x <= L + 3.8; x += 0.16) barra(m, p(x, G1 + 0.1, 0), p(x, G1 + 2.1, 0), 0.016, HIERRO);
  for (let y = 0.2; y <= 2.1; y += 0.19) barra(m, p(L + 0.35, G1 + y, 0), p(L + 3.8, G1 + y, 0), 0.016, HIERRO);
  frente.caja(m, L, L + 0.35, G1 - 0.5, G1 + 2.2, -0.2, 0.1, OCRE);
  return [];
};

export const cuerpoBlanco: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA1);
  // Tramos 0 y 7 (hacia el porche y el frente): ver índices de la huella.
  const frente = muro(m, planta, 7, suelo, CUBIERTA1, CAL, REVOCADO, (f) =>
    [2.4, 6.65].map((x) => hueco(f, x, x < 4 ? 1.95 : 1.15, G1 + 1.65, G1 + 3.15)),
  );
  chapado(m, frente, 0, frente.p.L, G1 - 1, G1 + ZOCALO, LAJA, MAMPUESTO);
  for (const [x, a] of [
    [2.4, 1.95],
    [6.65, 1.15],
  ]) {
    marco(m, frente, x, a, G1 + 1.65, G1 + 3.15, OCRE, REVOCADO);
    enrejada(m, frente, x, a, G1 + 1.65, G1 + 3.15);
  }
  chapado(m, frente, 0, 0.35, G1 + ZOCALO, ALERO1, LAJA, MAMPUESTO, 0.03);
  muro(m, planta, 2, suelo, CUBIERTA1, OCRE, REVOCADO, () => [], 0.12); // testero oeste
  muro(m, planta, 3, suelo, CUBIERTA1, CAL, REVOCADO);
  muro(m, planta, 4, suelo, CUBIERTA1, CAL, REVOCADO);
  muro(m, planta, 5, suelo, CUBIERTA1, CAL, REVOCADO);
  const este = muro(m, planta, 6, suelo, CUBIERTA1, CAL, REVOCADO, (f) => [
    hueco(f, f.p.L * 0.6, 1.1, G1 + 1.65, G1 + 3.05),
  ]);
  zocalo(m, este);
  marco(m, este, este.p.L * 0.6, 1.1, G1 + 1.65, G1 + 3.05, OCRE, REVOCADO);
  enrejada(m, este, este.p.L * 0.6, 1.1, G1 + 1.65, G1 + 3.05);
  chimenea(m, [-206.5, 76], ALERO1 + 1.3, LAJA);
  chimenea(m, [-200, 72.8], ALERO1 + 0.5, LAJA);
  return [];
};

export const traseraBlanca: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA1);
  for (const i of [0, 1, 2]) muro(m, planta, i, suelo, CUBIERTA1, CAL, REVOCADO);
  return [];
};
