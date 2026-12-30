// Casa Consistorial y consultorio (6183022WK5068S). Medidas estimadas sobre
// fotografías propias rectificadas. Los paños sin fotografía quedan lisos.
import type { Malla } from '../../../mundo/malla';
import { cota } from '../referencia';
import {
  ARRIBA,
  barra,
  faldon,
  fachada,
  lienzo,
  reja,
  ventana,
  vertice,
  type Altura,
  type Lienzo,
  type Punto,
  type Vano,
} from '../primitivas';
import { plantaEscalinata } from './colisiones';
import { ficha } from './ficha';

const { medidas } = ficha;
const CAL = '#e9e6de';
const PIEDRAS = ['#a9705a', '#b89a74', '#a88c6c'];
const JUNTA = '#77746a';
const HIERRO = '#26262a';
const MADERA = '#6b4128';
const CANALON = '#b9bcbb';
const PERSIANA = '#c2a676';
const CRISTAL = '#35424a';

// Cota de la acera ante la portada y del alero.
const ACERA = cota(medidas.cotaAcera.valor);
const ALERO = cota(medidas.cotaAlero.valor);
const h = (metros: number) => ACERA + metros;

function balcon(m: Malla, f: Lienzo, x0: number, x1: number, vuelo: number) {
  const suelo = h(medidas.alturaPisoBalcon.valor),
    cima = h(4.98);
  f.caja(m, x0, x1, suelo - 0.1, suelo, 0, vuelo, '#8d877b');
  const poste = (x: number, d: number) => barra(m, f.p.en(f.s(x), suelo, d), f.p.en(f.s(x), cima, d), 0.014, HIERRO);
  const n = Math.round((x1 - x0) / 0.15);
  for (let i = 0; i <= n; i++) poste(x0 + (i * (x1 - x0)) / n, vuelo - 0.03);
  for (const x of [x0, x1]) {
    for (let d = 0.1; d < vuelo - 0.1; d += 0.14) poste(x, d);
    barra(m, f.p.en(f.s(x), cima, 0), f.p.en(f.s(x), cima, vuelo - 0.03), 0.022, HIERRO);
  }
  barra(m, f.p.en(f.s(x0), cima, vuelo - 0.03), f.p.en(f.s(x1), cima, vuelo - 0.03), 0.022, HIERRO);
}

function bandera(m: Malla, f: Lienzo, x: number, franjas: string[]) {
  const pie = f.p.en(f.s(x), h(3.95), 0.5),
    punta = f.p.en(f.s(x + 0.35), h(6.75), 1.05);
  barra(m, pie, punta, 0.022, '#c9c4b8');
  const s = f.s(x + 0.35),
    ancho = (0.2 / franjas.length) * 2;
  franjas.forEach((c, i) => {
    const a = f.s(x + 0.3 + i * ancho),
      b = a - ancho;
    m.quad(f.p.en(a, h(5.25), 0.99), f.p.en(b, h(5.35), 0.99), f.p.en(b, h(6.55), 1.03), f.p.en(a, h(6.65), 1.03), c, [
      f.p.nx,
      0,
      f.p.nz,
    ]);
  });
  f.p.caja(m, s - 0.02, s + 0.02, h(6.6), h(6.8), 1.03, 1.07, '#c9c4b8');
}

function farol(m: Malla, f: Lienzo, x: number, altura: number) {
  const s = f.s(x),
    y = h(altura);
  barra(m, f.p.en(s, y - 0.45, 0.02), f.p.en(s, y - 0.1, 0.5), 0.02, HIERRO);
  barra(m, f.p.en(s, y - 0.45, 0.02), f.p.en(s, y, 0.02), 0.025, HIERRO);
  f.p.caja(m, s - 0.15, s + 0.15, y, y + 0.42, 0.35, 0.65, '#e8dcb8');
  f.p.caja(m, s - 0.2, s + 0.2, y + 0.42, y + 0.5, 0.3, 0.7, HIERRO);
  f.p.caja(m, s - 0.11, s + 0.11, y - 0.08, y, 0.39, 0.61, HIERRO);
}

function esquinal(m: Malla, f: Lienzo, derecha: boolean, desde: number, hasta: number) {
  for (let i = 0, y = desde; y < hasta - 0.1; i++, y += 0.38) {
    const ancho = i % 2 ? 0.42 : 0.72;
    const x0 = derecha ? f.p.L - ancho : 0;
    f.caja(m, x0, x0 + ancho, h(y), h(Math.min(y + 0.34, hasta)), 0, 0.025, PIEDRAS[i % 3]);
  }
}

function bajante(m: Malla, f: Lienzo, x: number, c: string) {
  f.caja(m, x - 0.045, x + 0.045, h(0.05), ALERO - 0.05, 0.03, 0.11, c);
}

function portada(m: Malla, f: Lienzo) {
  const jambas: [number, number][] = [
    [3.0, 3.62],
    [5.12, 5.85],
  ];
  jambas.forEach(([x0, x1], lado) => {
    f.caja(m, x0, x1, h(0.1), h(2.25), 0, 0.03, JUNTA);
    for (let i = 0; i < 6; i++) {
      f.caja(m, x0 + 0.02, x1 - 0.02, h(0.12 + i * 0.355), h(0.44 + i * 0.355), 0.02, 0.055, PIEDRAS[(i + lado) % 3]);
    }
  });
  // Dovelas del arco rebajado.
  const clave = (t: number, alto: number): [number, number] => [
    3.0 + t * 2.85,
    h(2.25 + alto + 0.2 * Math.sin(Math.PI * t)),
  ];
  for (let i = 0; i < 9; i++) {
    const [a, b] = [i / 9, (i + 0.9) / 9];
    const punto = ([x, y]: [number, number]) => f.p.en(f.s(x), y, 0.05);
    m.quad(punto(clave(a, 0)), punto(clave(b, 0)), punto(clave(b, 0.4)), punto(clave(a, 0.4)), PIEDRAS[i % 3], [
      f.p.nx,
      0,
      f.p.nz,
    ]);
  }
  // Dos hojas con casetones.
  f.caja(m, 4.34, 4.39, h(0.4), h(2.3), -0.28, -0.24, '#38220f');
  for (const x0 of [3.7, 4.0, 4.46, 4.76]) {
    for (let i = 0; i < 7; i++) f.caja(m, x0, x0 + 0.22, h(0.52 + i * 0.25), h(0.72 + i * 0.25), -0.29, -0.25, MADERA);
  }
  f.caja(m, 3.55, 5.2, h(0), h(0.4), -0.2, 0.28, '#8a7b6e');
}

function rotulos(m: Malla, f: Lienzo) {
  // Azulejo "Casa Consistorial" y número 5, sin texto.
  for (const [x0, x1, y] of [
    [1.65, 2.05, 2.58],
    [1.65, 2.73, 2.41],
    [4.39, 4.6, 2.93],
  ]) {
    f.caja(m, x0, x1, h(y), h(y + 0.16), 0, 0.02, '#f4f3ee');
    for (let x = x0 + 0.04; x < x1 - 0.06; x += 0.09)
      f.caja(m, x, x + 0.045, h(y + 0.03), h(y + 0.13), 0.015, 0.024, '#2c3f73');
  }
  f.caja(m, 1.69, 2.77, h(1.32), h(2.16), 0, 0.08, '#f1f0ec');
  f.caja(m, 1.78, 2.68, h(1.4), h(2.08), 0.07, 0.085, '#8fa0a6');
  for (const x of [1.86, 2.13, 2.4]) f.caja(m, x, x + 0.2, h(1.55), h(1.95), 0.08, 0.09, '#e9e8e2');
  f.caja(m, 2.82, 3.14, h(1.68), h(2.0), 0, 0.1, HIERRO);
  f.caja(m, 6.06, 6.43, h(1.67), h(1.93), 0, 0.06, '#cfc6a8');
}

function frente(m: Malla, f: Lienzo, base: number) {
  const balcones = [4.3, 8.33];
  const puerta: Vano = {
    centro: f.s(4.37),
    ancho: medidas.anchoPuerta.valor,
    pie: h(0.4),
    cima: h(medidas.alturaCimaPuerta.valor),
    fondo: 0.3,
    cierre: '#4a2c19',
  };
  const vanos = balcones.map((x): Vano => ({
    centro: f.s(x),
    ancho: 1.25,
    pie: h(medidas.alturaPisoBalcon.valor),
    cima: h(medidas.alturaCimaBalcon.valor),
    fondo: 0.22,
    cierre: CRISTAL,
  }));
  fachada(
    m,
    f.p,
    base,
    [
      [0, ALERO],
      [f.p.L, ALERO],
    ],
    [puerta, ...vanos],
    CAL,
    3,
  );
  portada(m, f);
  f.caja(m, 3.7, 4.9, h(3.95), h(6.27), -0.19, -0.13, '#d6d2c8');
  f.caja(m, 7.73, 8.93, h(3.95), h(6.27), -0.19, -0.13, PERSIANA);
  balcon(m, f, 3.5, 5.92, medidas.vueloBalconPortada.valor);
  balcon(m, f, 7.55, 9.85, medidas.vueloBalconPortada.valor);
  bandera(m, f, 4.07, ['#a3173a', '#ece9e2']);
  bandera(m, f, 5.9, ['#b5202c', '#e8b52a', '#b5202c']);
  bandera(m, f, 8.45, ['#1f3a7a']);
  bandera(m, f, 9.85, ['#9d2a35']);
  rotulos(m, f);
  esquinal(m, f, false, 0.55, 3.35);
  esquinal(m, f, true, 1.85, 3.9);
  farol(m, f, 0.45, 4.75);
  farol(m, f, f.p.L - 0.2, 4.6);
  bajante(m, f, 1.0, '#ecebe6');
}

function escalones(m: Malla, f: Lienzo, base: number) {
  for (let i = 0; i < 4; i++) f.caja(m, 2.6 + i * 0.34, 2.94 + i * 0.34, base, h(0.19 * (i + 1)), 0, 1.15, CAL);
  for (let i = 0; i < 4; i++)
    f.caja(m, 2.6 + i * 0.34, 2.96 + i * 0.34, h(0.19 * (i + 1) - 0.03), h(0.19 * (i + 1) + 0.005), 0, 1.17, '#b9774a');
  f.caja(m, 3.96, 6.0, base, h(0.76), 0, 1.15, CAL);
  f.caja(m, 3.96, 6.0, h(0.73), h(0.77), 0, 1.17, '#b9774a');
  // Rampa de bajada hacia el fondo.
  const p = (x: number, y: number, d: number) => f.p.en(f.s(x), y, d);
  m.quad(p(6, h(0.76), 0), p(10, h(0.15), 0), p(10, h(0.15), 1.15), p(6, h(0.76), 1.15), '#a9a59c', ARRIBA);
  m.quad(p(6, base, 1.15), p(10, base, 1.15), p(10, h(0.15), 1.15), p(6, h(0.76), 1.15), CAL, [f.p.nx, 0, f.p.nz]);
  const tramos: [number, number][] = [
    [2.65, 0.25],
    [3.95, 1.0],
    [6, 1.0],
    [10, 0.4],
  ];
  for (const alza of [0.55, 0.9]) {
    tramos
      .slice(1)
      .forEach(([x, y], i) =>
        barra(m, p(tramos[i][0], h(tramos[i][1] + alza - 0.25), 1.1), p(x, h(y + alza - 0.25), 1.1), 0.022, HIERRO),
      );
  }
  for (const [x, y] of [...tramos, [8, 0.7]]) barra(m, p(x, h(y - 0.25), 1.1), p(x, h(y + 0.65), 1.1), 0.022, HIERRO);
  return plantaEscalinata(p);
}

function lateral(m: Malla, f: Lienzo, base: number) {
  const rejas = [2.3, 9.3, 12.2, 14.9, 21.0, 23.2];
  const altas = [1.95, 4.2, 16.2, 18.8, 21.4];
  const balcones = [8.5, 10.9, 13.3];
  const vano = (x: number, ancho: number, pie: number, cima: number, cierre = CRISTAL): Vano => ({
    centro: f.s(x),
    ancho,
    pie: h(pie),
    cima: h(cima),
    fondo: 0.22,
    cierre,
  });
  fachada(
    m,
    f.p,
    base,
    [
      [0, ALERO],
      [f.p.L, ALERO],
    ],
    [
      ...rejas.map((x) => vano(x, 1.15, 1.45, 3.05)),
      ...altas.map((x) => vano(x, 0.95, 5.0, 6.3)),
      ...balcones.map((x) => vano(x, 1.0, medidas.alturaPisoBalcon.valor, 6.15)),
      vano(4.85, 1.2, 0.76, 3.15, MADERA),
      vano(18.2, 1.2, 0.7, 3.0, '#8b847a'),
    ],
    CAL,
    3,
  );
  for (const x of rejas) {
    ventana(m, f, x, 1.15, h(1.45), h(3.05), 0.35);
    reja(m, f, x, 1.2, h(1.42), h(3.1));
    f.caja(m, x - 0.7, x + 0.7, h(1.31), h(1.42), -0.02, 0.09, '#b8a78c');
  }
  for (const x of altas) {
    ventana(m, f, x, 0.95, h(5.0), h(6.3), 0.5);
    f.caja(m, x - 0.58, x + 0.58, h(4.9), h(5.0), -0.02, 0.08, '#b8a78c');
  }
  for (const x of balcones) {
    ventana(m, f, x, 1.0, h(medidas.alturaPisoBalcon.valor), h(6.15), 0.3);
    balcon(m, f, x - 0.65, x + 0.65, 0.42);
  }
  // Rótulo del consultorio.
  f.caja(m, 3.4, 4.12, h(2.3), h(3.27), 0, 0.04, '#f4f4f0');
  for (const y of [2.3, 3.11]) f.caja(m, 3.4, 4.12, h(y), h(y + 0.16), 0.03, 0.05, '#25346f');
  f.caja(m, 3.66, 3.98, h(2.6), h(3.0), 0.035, 0.05, '#3f9a78');
  f.caja(m, 5.8, 6.3, h(1.8), h(2.45), 0, 0.08, '#ecece8');
  f.caja(m, 6.4, 6.9, h(1.35), h(1.95), 0, 0.1, '#c5c7c6');
  f.caja(m, 7.0, 7.95, h(5.6), h(6.2), 0.05, 0.35, '#e4e3de');
  esquinal(m, f, false, 2.2, 4.0);
  farol(m, f, 14.3, 4.5);
  for (const x of [1.0, 10.0, f.p.L - 0.25]) bajante(m, f, x, CANALON);
  return escalones(m, f, base);
}

function liso(m: Malla, a: Punto, b: Punto, base: number) {
  const f = lienzo(a, b);
  fachada(
    m,
    f.p,
    base,
    [
      [0, ALERO],
      [f.p.L, ALERO],
    ],
    [],
    CAL,
    3,
  );
}

function cubiertaAguas(m: Malla, planta: Punto[]) {
  const [a, b, c, d, e] = planta;
  const medio = (p: Punto, q: Punto, t: number): Punto => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const testero = medio(b, c, 0.5),
    fondo = medio(a, d, 0.5);
  const largo = Math.hypot(fondo[0] - testero[0], fondo[1] - testero[1]);
  const retiro = medidas.retiroCumbrera.valor / largo,
    cumbrera = ALERO + medidas.alzaCumbrera.valor;
  const r1 = vertice(medio(testero, fondo, retiro), cumbrera),
    r2 = vertice(medio(testero, fondo, 1 - retiro), cumbrera);
  const centro: Punto = medio(testero, fondo, 0.5);
  // Alero volado sobre cada paño.
  const volado = ([x, z]: Punto): Punto => {
    const dx = x - centro[0],
      dz = z - centro[1],
      l = Math.hypot(dx, dz);
    return [x + (dx / l) * medidas.vueloAlero.valor, z + (dz / l) * medidas.vueloAlero.valor];
  };
  const v = [a, b, c, d, e].map(volado);
  const [va, vb, vc, vd, ve] = v.map((p) => vertice(p, ALERO));
  faldon(m, vb, vc, r1);
  faldon(m, vc, vd, r2);
  faldon(m, vc, r2, r1);
  faldon(m, va, vb, r1);
  faldon(m, va, r1, r2);
  faldon(m, vd, ve, r2);
  faldon(m, ve, va, r2);
  v.forEach((p, i) => {
    const q = v[(i + 1) % v.length],
      muro = [a, b, c, d, e];
    const ip = muro[i],
      iq = muro[(i + 1) % muro.length];
    m.quad(
      vertice(ip, ALERO - 0.04),
      vertice(iq, ALERO - 0.04),
      vertice(q, ALERO - 0.04),
      vertice(p, ALERO - 0.04),
      CAL,
      [0, -1, 0],
    );
    barra(m, vertice(p, ALERO - 0.07), vertice(q, ALERO - 0.07), 0.075, CANALON);
  });
}

export function ayuntamiento(m: Malla, planta: Punto[], suelo: Altura) {
  const [a, b, c, d, e] = planta;
  const base = (p: Punto, q: Punto) =>
    Math.min(...[0, 0.25, 0.5, 0.75, 1].map((t) => suelo([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]))) - 0.5;
  liso(m, a, b, base(a, b));
  frente(m, lienzo(b, c), base(b, c));
  const rampa = lateral(m, lienzo(c, d), base(c, d));
  liso(m, d, e, base(d, e));
  liso(m, e, a, base(e, a));
  cubiertaAguas(m, planta);
  return [rampa];
}
