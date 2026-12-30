// Vivienda en esquina con balaustrada y portón. Medidas estimadas.
import type { Malla } from '../../../mundo/malla';
import type { Casa } from '../pieza';
import { ventana, type Altura, type Lienzo, type Punto } from '../primitivas';
import {
  FABRICA,
  MAMPUESTO,
  REVOCADO,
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
const PIZARRA = '#b0a69a',
  LADRILLO = '#e07a55',
  REVOCO = '#b9b5ac',
  MADERA = '#5d3a24';
const CANALON = '#e4e4df',
  PIEDRA_BALCON = '#d8d2c2';
const G3 = medidas.cotaSuelo.valor,
  ALERO3 = medidas.cotaAlero.valor;
const lado = (a: Punto, b: Punto): Altura => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return ([x, z]) => Math.abs((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / l;
};

const ANCHO_PORTON = medidas.anchoPorton.valor,
  ALTO_PORTON = medidas.altoPorton.valor;

export const balaustrada: Casa = (m, planta, suelo) => {
  // Vértices: norte-noroeste, sur-noroeste, sur-sureste, norte-sureste.
  const [a, b, c, d] = planta;
  const planos = [lado(a, b), lado(c, d), lado(d, a)].map(
    (f): Altura =>
      (p) =>
        ALERO3 + medidas.pendienteCubierta.valor * f(p),
  );
  faldones(m, planta, planos);
  const ventanaPiedra = (f: Lienzo, x: number, ancho: number, pie: number, cima: number) => {
    marco(m, f, x, ancho, pie, cima, PIZARRA, MAMPUESTO, 0.22);
    enrejada(m, f, x, ancho, pie, cima);
  };
  const persiana = (f: Lienzo, x: number, ancho: number) => {
    ventana(m, f, x, ancho, G3 + 4.15, G3 + 5.35, 0.75);
    f.caja(m, x - ancho / 2 - 0.08, x + ancho / 2 + 0.08, G3 + 4.06, G3 + 4.15, 0, 0.07, PIEDRA_BALCON);
  };

  // Fachada sureste: portón, ventanas y balcón corrido.
  const bajas = [1.3, 4.9, 16.2],
    altas = [2.2, 5.2, 8.8, 11.6, 16.0];
  const sur = muro(
    m,
    planta,
    2,
    suelo,
    planos,
    REVOCO,
    REVOCADO,
    (f) => [
      ...bajas.map((x) => hueco(f, x, 0.95, G3 + 1.3, G3 + 2.6)),
      ...altas.map((x) => hueco(f, x, 1.2, G3 + 4.15, G3 + 5.35)),
      hueco(f, 11.1, ANCHO_PORTON, G3 - 0.2, G3 + ALTO_PORTON, '#1f5a36'),
    ],
    0.6,
  );
  fabricaConHuecos(m, sur, altas, 1.2);
  for (const [x0, x1] of [
    [0, 8.7],
    [13.5, sur.p.L],
  ])
    chapado(m, sur, x0, x1, G3 - 1, G3 + 0.95, PIZARRA, MAMPUESTO);
  bajas.forEach((x) => ventanaPiedra(sur, x, 0.95, G3 + 1.3, G3 + 2.6));
  altas.forEach((x) => persiana(sur, x, 1.2));
  marco(m, sur, 11.1, ANCHO_PORTON, G3 - 0.05, G3 + ALTO_PORTON, PIZARRA, MAMPUESTO, 0.28);
  for (let x = 9.05; x < 13.2; x += 0.2) sur.caja(m, x, x + 0.07, G3 - 0.2, G3 + 2.6, -0.2, -0.17, '#2b6e44');
  for (let y = 2.7; y < 3.1; y += 0.12) sur.caja(m, 8.95, 13.25, G3 + y, G3 + y + 0.05, -0.2, -0.16, '#153c25');
  const x0 = 6.9,
    x1 = sur.p.L - 0.9;
  sur.caja(m, x0, x1, G3 + 3.45, G3 + 3.75, 0, medidas.vueloBalcon.valor, '#a9a59b');
  for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.27)
    sur.caja(m, x - 0.055, x + 0.055, G3 + 3.75, G3 + 4.5, 0.72, 0.84, PIEDRA_BALCON);
  for (const x of [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1])
    sur.caja(m, x - 0.11, x + 0.11, G3 + 3.75, G3 + 4.72, 0.66, 0.9, PIEDRA_BALCON);
  sur.caja(m, x0, x1, G3 + 4.5, G3 + 4.62, 0.68, 0.88, PIEDRA_BALCON);

  // Testero noreste, de ladrillo arriba.
  const norte = muro(
    m,
    planta,
    3,
    suelo,
    planos,
    REVOCO,
    REVOCADO,
    (f) => [hueco(f, 2.5, 0.9, G3 + 1.1, G3 + 2.6), hueco(f, 2.5, 1.45, G3 + 4.15, G3 + 5.35)],
    0.6,
  );
  fabricaConHuecos(m, norte, [2.5], 1.45);
  chapado(m, norte, 0, norte.p.L, G3 - 1, G3 + 0.95, PIZARRA, MAMPUESTO);
  ventanaPiedra(norte, 2.5, 0.9, G3 + 1.1, G3 + 2.6);
  persiana(norte, 2.5, 1.45);

  // Lateral noroeste, revocado y en cuesta. `x` desde el extremo sur.
  const ventanas = [10.5, 13, 15.2, 17];
  const oeste = muro(
    m,
    planta,
    0,
    suelo,
    planos,
    REVOCO,
    REVOCADO,
    (f) => ventanas.map((x) => hueco(f, f.p.L - x, 0.85, G3 + 2, G3 + 3.1)),
    0.6,
  );
  chapado(m, oeste, 0, oeste.p.L, G3 - 1, G3 + 1.3, PIZARRA, MAMPUESTO);
  ventanas.forEach((x) => ventanaPiedra(oeste, oeste.p.L - x, 0.85, G3 + 2, G3 + 3.1));
  for (const x of [oeste.p.L - 4.5, 1]) oeste.caja(m, x, x + 0.9, G3 + 4.5, G3 + 5.15, 0.05, 0.35, '#e4e3de');
  oeste.caja(m, oeste.p.L - 0.2, oeste.p.L - 0.1, G3 + 0.2, ALERO3 - 0.1, 0.04, 0.14, CANALON);
  muro(m, planta, 1, suelo, planos, REVOCO, REVOCADO, () => [], 0);

  // Canes de madera bajo el alero.
  for (const f of [sur, norte, oeste]) {
    for (let x = 0.4; x < f.p.L; x += 0.95) f.caja(m, x - 0.06, x + 0.06, ALERO3 - 0.34, ALERO3 - 0.18, 0, 0.5, MADERA);
  }
  chimenea(m, [-20.8, 58.2], ALERO3 + 0.5, '#4a3a34');
  chimenea(m, [-19, 56.8], ALERO3 + 0.5, '#4a3a34');
  return [];

  // Ladrillo de la planta alta, recortado alrededor de sus ventanas.
  function fabricaConHuecos(malla: Malla, f: Lienzo, xs: number[], ancho: number) {
    let desde = 0;
    for (const x of xs) {
      chapado(malla, f, desde, x - ancho / 2, G3 + 3.35, ALERO3, LADRILLO, FABRICA, 0.012);
      chapado(malla, f, x - ancho / 2, x + ancho / 2, G3 + 3.35, G3 + 4.15, LADRILLO, FABRICA, 0.012);
      chapado(malla, f, x - ancho / 2, x + ancho / 2, G3 + 5.35, ALERO3, LADRILLO, FABRICA, 0.012);
      desde = x + ancho / 2;
    }
    chapado(malla, f, desde, f.p.L, G3 + 3.35, ALERO3, LADRILLO, FABRICA, 0.012);
  }
};
