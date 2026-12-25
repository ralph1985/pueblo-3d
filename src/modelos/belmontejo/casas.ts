// Tres viviendas modeladas desde fotografías de calle. Medidas estimadas. No se
// reproducen matrículas, números de portal ni otros datos de sus ocupantes.
import { dentro } from '../../datos';
import { marcoPared, type Malla, type V3 } from '../../mundo/malla';
import { barra, lienzo, reja, ventana, type Lienzo } from './ayuntamiento';
import { faldon, fachada, interpolar, triangulos, vertice, type Altura, type Punto, type Vano } from './geometria';

export type Casa = (m: Malla, planta: Punto[], suelo: Altura) => number[][];

const CAL = '#e8e4da', OCRE = '#d9b477', LAJA = '#c9bda0', PIZARRA = '#b0a69a';
const LADRILLO = '#e07a55', REVOCO = '#b9b5ac', HIERRO = '#242428', MADERA = '#5d3a24';
const CANALON = '#e4e4df', PIEDRA_BALCON = '#d8d2c2', CRISTAL = '#35424a';
const REVOCADO = 3, MAMPUESTO = 2, FABRICA = 4;

// Cubierta como mínimo de varios faldones planos.
const techo = (planos: Altura[]): Altura => p => Math.min(...planos.map(f => f(p)));

function recorte(poligono: Punto[], diferencia: Altura) {
  const puntos: Punto[] = [];
  poligono.forEach((a, i) => {
    const b = poligono[(i + 1) % poligono.length], av = diferencia(a), bv = diferencia(b);
    if (av <= 0) puntos.push(a);
    if (av * bv < 0) puntos.push(interpolar(a, b, av / (av - bv)));
  });
  return puntos;
}

function faldones(m: Malla, planta: Punto[], planos: Altura[]) {
  for (const indices of triangulos(planta)) {
    for (const f of planos) {
      const zona = planos.reduce((p, g) => f === g ? p : recorte(p, q => f(q) - g(q)), indices.map(i => planta[i]));
      for (let i = 1; i < zona.length - 1; i++) {
        faldon(m, vertice(zona[0], f(zona[0])), vertice(zona[i], f(zona[i])), vertice(zona[i + 1], f(zona[i + 1])));
      }
    }
  }
}

// Paramento exterior del tramo i: `x` se mide desde la izquierda del espectador.
function cara(planta: Punto[], i: number) {
  const a = planta[i], b = planta[(i + 1) % planta.length];
  const f = lienzo(a, b), medio = f.p.en(f.p.L / 2, 0, .1);
  const fuera = !dentro(medio[0], medio[2], planta.flat());
  return fuera ? { f, izquierda: a, derecha: b } : { f: lienzo(b, a), izquierda: b, derecha: a };
}

// Muro hasta la cubierta y alero volado, con canalón.
function muro(m: Malla, planta: Punto[], i: number, suelo: Altura, planos: Altura[],
  color: string, tipo: number, vanos: (f: Lienzo) => Vano[] = () => [], vuelo = .35) {
  const c = cara(planta, i), alto = techo(planos), { p } = c.f;
  const en = (t: number) => interpolar(c.derecha, c.izquierda, t);
  const base = Math.min(...[0, .25, .5, .75, 1].map(t => suelo(en(t)))) - .5;
  const cortes = Array.from({ length: 25 }, (_, k) => k / 24);
  fachada(m, p, base, cortes.map((t): Punto => [t * p.L, alto(en(t))]), vanos(c.f), color, tipo);
  if (!vuelo) return c.f;
  const punto = (s: number, d: number, baja = 0): V3 => {
    const [x, , z] = p.en(s, 0, d);
    return [x, alto([x, z]) - baja, z];
  };
  cortes.slice(1).forEach((t, k) => {
    const s0 = k ? cortes[k] * p.L : -vuelo, s1 = t === 1 ? p.L + vuelo : t * p.L;
    faldon(m, punto(s0, 0), punto(s1, 0), punto(s1, vuelo));
    faldon(m, punto(s0, 0), punto(s1, vuelo), punto(s0, vuelo));
    m.quad(punto(s0, 0, .1), punto(s1, 0, .1), punto(s1, vuelo, .1), punto(s0, vuelo, .1), '#d8d2c6', [0, -1, 0]);
    barra(m, punto(s0, vuelo, .08), punto(s1, vuelo, .08), .07, CANALON);
  });
  return c.f;
}

function chapado(m: Malla, f: Lienzo, x0: number, x1: number, y0: number, y1: number, color: string, tipo: number, d = .025) {
  marcoPared(m, f.p.en(0, y0, 0), f.p.en(f.p.L, y0, 0), tipo);
  f.p.plano(m, f.s(x1), f.s(x0), y0, y1, d, color);
  m.marco = null;
}

const hueco = (f: Lienzo, x: number, ancho: number, pie: number, cima: number, cierre = CRISTAL): Vano =>
  ({ centro: f.s(x), ancho, pie, cima, fondo: .2, cierre });

function marco(m: Malla, f: Lienzo, x: number, ancho: number, pie: number, cima: number, color: string, tipo: number, b = .18) {
  const x0 = x - ancho / 2, x1 = x + ancho / 2;
  chapado(m, f, x0 - b, x0, pie - b, cima + b, color, tipo, .035);
  chapado(m, f, x1, x1 + b, pie - b, cima + b, color, tipo, .035);
  chapado(m, f, x0, x1, pie - b, pie, color, tipo, .035);
  chapado(m, f, x0, x1, cima, cima + b, color, tipo, .035);
}

function enrejada(m: Malla, f: Lienzo, x: number, ancho: number, pie: number, cima: number) {
  ventana(m, f, x, ancho, pie, cima, .3);
  reja(m, f, x, ancho, pie, cima);
}

function chimenea(m: Malla, [x, z]: Punto, pie: number, color: string) {
  const f = lienzo([x - .35, z], [x + .35, z]);
  for (const [y0, y1, r, c] of [[0, 1.1, .7, color], [1.1, 1.3, .85, '#3b3430']] as [number, number, number, string][]) {
    f.p.caja(m, .35 - r / 2, .35 + r / 2, pie + y0, pie + y1, -r / 2, r / 2, c);
  }
}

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

// --- 6083004WK5068S: encalada, zócalo de laja y porche (porche = part1). ---
const G1 = -11.7, ALERO1 = G1 + 4;
const F1: Punto = [-196.1, 72.3];
const u1 = ([x, z]: Punto) => -.914 * (x - F1[0]) - .405 * (z - F1[1]);
const v1 = ([x, z]: Punto) => -.405 * (x - F1[0]) + .914 * (z - F1[1]);
const CUBIERTA1: Altura[] = [
  p => ALERO1 + .28 * v1(p), p => ALERO1 + .28 * (13.9 - v1(p)), p => ALERO1 + .28 * u1(p),
];

function zocalo(m: Malla, f: Lienzo) {
  chapado(m, f, 0, f.p.L, G1 - 1, G1 + 1.55, LAJA, MAMPUESTO);
}

const porche: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA1);
  // Vértices: oeste-atrás, este-atrás, este-calle, oeste-calle.
  const frente = cara(planta, 2).f, lado = cara(planta, 3).f, L = frente.p.L;
  const piso = G1 + .75;
  for (const f of [frente, lado]) f.p.caja(m, 0, f.p.L, G1 - 1, piso, -.18, 0, LAJA);
  for (const [x0, x1] of [[.1, .75], [2.6, 3.05], [L - .4, L]]) {
    frente.caja(m, x0, x1, piso, ALERO1 - .35, -.35, 0, LAJA);
  }
  frente.caja(m, 0, L, ALERO1 - .35, ALERO1, -.3, 0, CAL);
  chapado(m, frente, 0, L, ALERO1 - .52, ALERO1 - .35, OCRE, REVOCADO, .02);
  lado.caja(m, 0, lado.p.L, piso, ALERO1, -.25, 0, OCRE);
  const fondo = cara(planta, 0);
  const atras = muro(m, planta, 0, suelo, CUBIERTA1, CAL, REVOCADO, f => [
    hueco(f, fondo.f.p.L * .45, 1.3, piso, G1 + 3.1, MADERA), hueco(f, fondo.f.p.L - .9, .9, G1 + 1.65, G1 + 2.9),
  ], 0);
  chapado(m, atras, 0, atras.p.L, piso, G1 + 1.55, LAJA, MAMPUESTO, -.01);
  marco(m, atras, atras.p.L - .9, .9, G1 + 1.65, G1 + 2.9, OCRE, REVOCADO, .14);
  enrejada(m, atras, atras.p.L - .9, .9, G1 + 1.65, G1 + 2.9);
  for (let i = 0; i < 4; i++) frente.caja(m, .75, 2.6, G1 - .5, G1 + .19 * (i + 1), .9 - i * .3, 1.2 - i * .3, '#aaa18d');
  const p = (x: number, y: number, d: number) => frente.p.en(frente.s(x), y, d);
  for (const x of [.75, 2.6]) {
    barra(m, p(x, G1 + .95, 1.15), p(x, piso + .95, 0), .025, HIERRO);
    for (let i = 0; i <= 4; i++) barra(m, p(x, G1 + .19 * i, 1.15 - i * .28), p(x, G1 + .95 + .19 * i, 1.15 - i * .28), .014, HIERRO);
  }
  for (let x = 3.05; x < L - .35; x += .15) barra(m, p(x, piso, -.05), p(x, piso + .95, -.05), .012, HIERRO);
  barra(m, p(3.05, piso + .95, -.05), p(L - .4, piso + .95, -.05), .03, '#2f5a38');
  // Cancela de rejilla a continuación de la fachada.
  for (let x = L + .35; x <= L + 3.8; x += .16) barra(m, p(x, G1 + .1, 0), p(x, G1 + 2.1, 0), .016, HIERRO);
  for (let y = .2; y <= 2.1; y += .19) barra(m, p(L + .35, G1 + y, 0), p(L + 3.8, G1 + y, 0), .016, HIERRO);
  frente.caja(m, L, L + .35, G1 - .5, G1 + 2.2, -.2, .1, OCRE);
  return [];
};

const cuerpoBlanco: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA1);
  // Tramos 0 y 7 (hacia el porche y el frente): ver índices de la huella.
  const frente = muro(m, planta, 7, suelo, CUBIERTA1, CAL, REVOCADO,
    f => [2.4, 6.65].map(x => hueco(f, x, x < 4 ? 1.95 : 1.15, G1 + 1.65, G1 + 3.15)));
  chapado(m, frente, 0, frente.p.L, G1 - 1, G1 + 1.55, LAJA, MAMPUESTO);
  for (const [x, a] of [[2.4, 1.95], [6.65, 1.15]]) {
    marco(m, frente, x, a, G1 + 1.65, G1 + 3.15, OCRE, REVOCADO);
    enrejada(m, frente, x, a, G1 + 1.65, G1 + 3.15);
  }
  chapado(m, frente, 0, .35, G1 + 1.55, ALERO1, LAJA, MAMPUESTO, .03);
  muro(m, planta, 2, suelo, CUBIERTA1, OCRE, REVOCADO, () => [], .12); // testero oeste
  muro(m, planta, 3, suelo, CUBIERTA1, CAL, REVOCADO);
  muro(m, planta, 4, suelo, CUBIERTA1, CAL, REVOCADO);
  muro(m, planta, 5, suelo, CUBIERTA1, CAL, REVOCADO);
  const este = muro(m, planta, 6, suelo, CUBIERTA1, CAL, REVOCADO, f => [hueco(f, f.p.L * .6, 1.1, G1 + 1.65, G1 + 3.05)]);
  zocalo(m, este);
  marco(m, este, este.p.L * .6, 1.1, G1 + 1.65, G1 + 3.05, OCRE, REVOCADO);
  enrejada(m, este, este.p.L * .6, 1.1, G1 + 1.65, G1 + 3.05);
  chimenea(m, [-206.5, 76], ALERO1 + 1.3, LAJA);
  chimenea(m, [-200, 72.8], ALERO1 + .5, LAJA);
  return [];
};

const traseraBlanca: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA1);
  for (const i of [0, 1, 2]) muro(m, planta, i, suelo, CUBIERTA1, CAL, REVOCADO);
  return [];
};

// --- 6083010WK5068N: ladrillo visto de una planta y patio delantero. ---
const G2 = -11.2, ALERO2 = G2 + 3.2;
const F2: Punto = [-183.1, 79.8];
const u2 = ([x, z]: Punto) => -.913 * (x - F2[0]) - .408 * (z - F2[1]);
const v2 = ([x, z]: Punto) => -.408 * (x - F2[0]) + .913 * (z - F2[1]);
const CUBIERTA2: Altura[] = [
  p => ALERO2 + .3 * v2(p), p => ALERO2 + .3 * (11 - v2(p)), p => ALERO2 + .3 * (10.3 - u2(p)),
];
const ALA: Altura[] = [p => ALERO2 + .16 * (v2(p) + 3.7)];

function blanca(m: Malla, f: Lienzo, x: number, ancho: number) {
  f.caja(m, x - ancho / 2, x + ancho / 2, G2 + 1, G2 + 2.3, -.16, -.12, '#e9e9e5');
  reja(m, f, x, ancho, G2 + .95, G2 + 2.3);
}

const ladrilloPrincipal: Casa = (m, planta, suelo) => {
  faldones(m, planta, CUBIERTA2);
  const huecos: [number, number][] = [[1.55, 1], [7.4, 1.45]];
  const frente = muro(m, planta, 0, suelo, CUBIERTA2, LADRILLO, FABRICA, f => [
    ...huecos.map(([x, a]) => hueco(f, x, a, G2 + .95, G2 + 2.35)), hueco(f, 4.2, 1.45, G2 + .1, G2 + 2.4, '#4a2b26'),
  ]);
  for (const [x0, x1] of [[0, 3.45], [4.95, frente.p.L]]) chapado(m, frente, x0, x1, G2 - 1, G2 + .65, LAJA, MAMPUESTO);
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
  verja(m, ala, en(.43), suelo, 1.05);
  verja(m, en(.57), esquina, suelo, 1.05);
  verja(m, esquina, [-192.5, 75.6], suelo, 1.05);
  for (const t of [.43, .57]) {
    const [cx, cz] = en(t);
    lienzo([cx - .18, cz], [cx + .18, cz]).p.caja(m, 0, .36, suelo([cx, cz]) - .2, suelo([cx, cz]) + 1.3, -.18, .18, LAJA);
  }
  return [];
};

const ladrilloAla: Casa = (m, planta, suelo) => {
  faldones(m, planta, ALA);
  // Vértices: calle-oeste, atrás-oeste, atrás-este, calle-este.
  const frente = muro(m, planta, 3, suelo, ALA, LADRILLO, FABRICA, f => [hueco(f, 1.95, 1.2, G2 + .95, G2 + 2.3)]);
  chapado(m, frente, 0, frente.p.L, G2 - 1, G2 + .65, LAJA, MAMPUESTO);
  blanca(m, frente, 1.95, 1.2);
  const patio = muro(m, planta, 0, suelo, ALA, LADRILLO, FABRICA, f => [hueco(f, f.p.L > 5 ? 1.6 : 1, .8, G2 + 1.1, G2 + 2.2)], .2);
  blanca(m, patio, 1.6, .8);
  muro(m, planta, 2, suelo, ALA, LADRILLO, FABRICA, () => [], .15);
  muro(m, planta, 1, suelo, ALA, LADRILLO, FABRICA);
  return [];
};

const ladrilloTrasera: Casa = (m, planta, suelo) => {
  const alto: Altura[] = [() => ALERO2 - .2];
  faldones(m, planta, alto);
  for (const i of [0, 2, 3]) muro(m, planta, i, suelo, alto, LADRILLO, FABRICA, () => [], .2);
  return [];
};

// --- 6183811WK5068S: esquina con balaustrada y portón. ---
const G3 = -2.7, ALERO3 = 3.95;
const lado = (a: Punto, b: Punto): Altura => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return ([x, z]) => Math.abs((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / l;
};

const balaustrada: Casa = (m, planta, suelo) => {
  // Vértices: norte-noroeste, sur-noroeste, sur-sureste, norte-sureste.
  const [a, b, c, d] = planta;
  const planos = [lado(a, b), lado(c, d), lado(d, a)].map((f): Altura => p => ALERO3 + .32 * f(p));
  faldones(m, planta, planos);
  const ventanaPiedra = (f: Lienzo, x: number, ancho: number, pie: number, cima: number) => {
    marco(m, f, x, ancho, pie, cima, PIZARRA, MAMPUESTO, .22);
    enrejada(m, f, x, ancho, pie, cima);
  };
  const persiana = (f: Lienzo, x: number, ancho: number) => {
    ventana(m, f, x, ancho, G3 + 4.15, G3 + 5.35, .75);
    f.caja(m, x - ancho / 2 - .08, x + ancho / 2 + .08, G3 + 4.06, G3 + 4.15, 0, .07, PIEDRA_BALCON);
  };

  // Fachada sureste: portón, ventanas y balcón corrido.
  const bajas = [1.3, 4.9, 16.2], altas = [2.2, 5.2, 8.8, 11.6, 16.0];
  const sur = muro(m, planta, 2, suelo, planos, REVOCO, REVOCADO, f => [
    ...bajas.map(x => hueco(f, x, .95, G3 + 1.3, G3 + 2.6)),
    ...altas.map(x => hueco(f, x, 1.2, G3 + 4.15, G3 + 5.35)),
    hueco(f, 11.1, 4.4, G3 - .2, G3 + 3.15, '#1f5a36'),
  ], .6);
  fabricaConHuecos(m, sur, altas, 1.2);
  for (const [x0, x1] of [[0, 8.7], [13.5, sur.p.L]]) chapado(m, sur, x0, x1, G3 - 1, G3 + .95, PIZARRA, MAMPUESTO);
  bajas.forEach(x => ventanaPiedra(sur, x, .95, G3 + 1.3, G3 + 2.6));
  altas.forEach(x => persiana(sur, x, 1.2));
  marco(m, sur, 11.1, 4.4, G3 - .05, G3 + 3.15, PIZARRA, MAMPUESTO, .28);
  for (let x = 9.05; x < 13.2; x += .2) sur.caja(m, x, x + .07, G3 - .2, G3 + 2.6, -.2, -.17, '#2b6e44');
  for (let y = 2.7; y < 3.1; y += .12) sur.caja(m, 8.95, 13.25, G3 + y, G3 + y + .05, -.2, -.16, '#153c25');
  const x0 = 6.9, x1 = sur.p.L - .9;
  sur.caja(m, x0, x1, G3 + 3.45, G3 + 3.75, 0, .9, '#a9a59b');
  for (let x = x0 + .25; x < x1 - .1; x += .27) sur.caja(m, x - .055, x + .055, G3 + 3.75, G3 + 4.5, .72, .84, PIEDRA_BALCON);
  for (const x of [x0 + .1, (x0 + x1) / 2, x1 - .1]) sur.caja(m, x - .11, x + .11, G3 + 3.75, G3 + 4.72, .66, .9, PIEDRA_BALCON);
  sur.caja(m, x0, x1, G3 + 4.5, G3 + 4.62, .68, .88, PIEDRA_BALCON);

  // Testero noreste, de ladrillo arriba.
  const norte = muro(m, planta, 3, suelo, planos, REVOCO, REVOCADO,
    f => [hueco(f, 2.5, .9, G3 + 1.1, G3 + 2.6), hueco(f, 2.5, 1.45, G3 + 4.15, G3 + 5.35)], .6);
  fabricaConHuecos(m, norte, [2.5], 1.45);
  chapado(m, norte, 0, norte.p.L, G3 - 1, G3 + .95, PIZARRA, MAMPUESTO);
  ventanaPiedra(norte, 2.5, .9, G3 + 1.1, G3 + 2.6);
  persiana(norte, 2.5, 1.45);

  // Lateral noroeste, revocado y en cuesta. `x` desde el extremo sur.
  const ventanas = [10.5, 13, 15.2, 17];
  const oeste = muro(m, planta, 0, suelo, planos, REVOCO, REVOCADO,
    f => ventanas.map(x => hueco(f, f.p.L - x, .85, G3 + 2, G3 + 3.1)), .6);
  chapado(m, oeste, 0, oeste.p.L, G3 - 1, G3 + 1.3, PIZARRA, MAMPUESTO);
  ventanas.forEach(x => ventanaPiedra(oeste, oeste.p.L - x, .85, G3 + 2, G3 + 3.1));
  for (const x of [oeste.p.L - 4.5, 1]) oeste.caja(m, x, x + .9, G3 + 4.5, G3 + 5.15, .05, .35, '#e4e3de');
  oeste.caja(m, oeste.p.L - .2, oeste.p.L - .1, G3 + .2, ALERO3 - .1, .04, .14, CANALON);
  muro(m, planta, 1, suelo, planos, REVOCO, REVOCADO, () => [], 0);

  // Canes de madera bajo el alero.
  for (const f of [sur, norte, oeste]) {
    for (let x = .4; x < f.p.L; x += .95) f.caja(m, x - .06, x + .06, ALERO3 - .34, ALERO3 - .18, 0, .5, MADERA);
  }
  chimenea(m, [-20.8, 58.2], ALERO3 + .5, '#4a3a34');
  chimenea(m, [-19, 56.8], ALERO3 + .5, '#4a3a34');
  return [];

  // Ladrillo de la planta alta, recortado alrededor de sus ventanas.
  function fabricaConHuecos(malla: Malla, f: Lienzo, xs: number[], ancho: number) {
    let desde = 0;
    for (const x of xs) {
      chapado(malla, f, desde, x - ancho / 2, G3 + 3.35, ALERO3, LADRILLO, FABRICA, .012);
      chapado(malla, f, x - ancho / 2, x + ancho / 2, G3 + 3.35, G3 + 4.15, LADRILLO, FABRICA, .012);
      chapado(malla, f, x - ancho / 2, x + ancho / 2, G3 + 5.35, ALERO3, LADRILLO, FABRICA, .012);
      desde = x + ancho / 2;
    }
    chapado(malla, f, desde, f.p.L, G3 + 3.35, ALERO3, LADRILLO, FABRICA, .012);
  }
};

// Frentes y calles donde las fotografías no muestran las tapias generadas.
export const DESPEJADO = [
  [-194.3, 73.1, -214.5, 65.8, -211.4, 61.1, -192.7, 69.4],
  [-175.5, 78, -190, 71, -195, 75.5, -184, 81, -181, 78, -176.5, 80],
  [-192.5, 75.6, -196.5, 73.8, -201.3, 84, -197.3, 85.6],
  [-197.5, 70, -191, 72.5, -191, 77.5, -197.5, 75.5],
  [-20.2, 51.5, -34, 69.5, -25, 76.5, -13.5, 56.5],
  [-25, 49, -18, 49, -18, 56, -25, 56],
  [-18, 55, -9, 55, -9, 65, -18, 65],
  [-35, 63, -29, 63, -29, 69, -35, 69],
];

export const CASAS: Record<string, { huella: number[]; dibujar: Casa }> = {
  '6083004WK5068S_part1': { huella: [-209.2, 69.9, -204.4, 72.1, -203.1, 69.2, -208.5, 66.8], dibujar: porche },
  '6083004WK5068S_part2': {
    huella: [-203.1, 69.2, -204.4, 72.1, -209.2, 69.9, -211.9, 80.5, -203.7, 84.1, -201.1, 78.4, -199, 79.4, -196.1, 72.3],
    dibujar: cuerpoBlanco,
  },
  '6083004WK5068S_part3': { huella: [-201.1, 78.4, -202.3, 81.2, -200.1, 82.1, -199, 79.4], dibujar: traseraBlanca },
  '6083010WK5068N_part1': { huella: [-183.1, 79.8, -192.5, 75.6, -197.3, 85.6, -187.9, 89.7], dibujar: ladrilloPrincipal },
  '6083010WK5068N_part2': { huella: [-181.5, 76.4, -185.6, 84.8, -182, 86.6, -177.7, 78.1], dibujar: ladrilloAla },
  '6083010WK5068N_part3': { huella: [-184.8, 91.2, -182, 86.6, -185.6, 84.8, -187.9, 89.7], dibujar: ladrilloTrasera },
  '6183811WK5068S_part1': { huella: [-20.3, 54.6, -31.8, 69.2, -24.8, 74.3, -16, 57.1], dibujar: balaustrada },
};
