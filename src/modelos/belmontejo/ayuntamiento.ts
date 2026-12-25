// Casa Consistorial y consultorio (6183022WK5068S). Medidas estimadas sobre
// fotografías propias rectificadas. Los paños sin fotografía quedan lisos.
import type { Malla, V3 } from '../../mundo/malla';
import { Pared } from '../../mundo/pared';
import { ARRIBA, faldon, fachada, vertice, type Altura, type Punto, type Vano } from './geometria';
import { cota } from './referencia';

const CAL = '#e9e6de';
const PIEDRAS = ['#a9705a', '#b89a74', '#a88c6c'];
const JUNTA = '#77746a';
const HIERRO = '#26262a';
const MADERA = '#6b4128';
const CANALON = '#b9bcbb';
const PERSIANA = '#c2a676';
const CRISTAL = '#35424a';

// Cota de la acera ante la portada y del alero (LiDAR, 855,6 m).
const ACERA = cota(848.9);
const ALERO = cota(855.6);
const h = (metros: number) => ACERA + metros;

// Pared vista desde fuera entre su esquina izquierda y derecha. Las medidas
// `x` se cuentan desde la izquierda, como en las fotografías.
export function lienzo(izquierda: Punto, derecha: Punto) {
  const dx = izquierda[0] - derecha[0], dz = izquierda[1] - derecha[1], L = Math.hypot(dx, dz);
  const p = new Pared(derecha[0], derecha[1], dx / L, dz / L, L);
  return {
    p,
    s: (x: number) => L - x,
    caja(m: Malla, x0: number, x1: number, y0: number, y1: number, d0: number, d1: number, c: string) {
      p.caja(m, L - x1, L - x0, y0, y1, d0, d1, c);
    },
  };
}
export type Lienzo = ReturnType<typeof lienzo>;

export function barra(m: Malla, a: V3, b: V3, r: number, c: string) {
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz);
  const lado: V3 = l > .001 ? [-dz / l * r, 0, dx / l * r] : [r, 0, 0];
  const otro: V3 = l > .001 ? [0, r, 0] : [0, 0, r];
  for (const [u, v] of [[lado, otro], [otro, lado]] as [V3, V3][]) {
    for (const s of [1, -1]) {
      const en = (p: V3, t: number): V3 => [p[0] + s * u[0] + t * v[0], p[1] + s * u[1] + t * v[1], p[2] + s * u[2] + t * v[2]];
      m.quad(en(a, -1), en(b, -1), en(b, 1), en(a, 1), c, [s * u[0], s * u[1], s * u[2]]);
    }
  }
}

export function ventana(m: Malla, f: Lienzo, x: number, ancho: number, pie: number, cima: number, persiana: number) {
  const x0 = x - ancho / 2, x1 = x + ancho / 2, bajo = cima - (cima - pie) * persiana;
  f.caja(m, x0 + .04, x1 - .04, bajo, cima - .03, -.2, -.14, PERSIANA);
  f.caja(m, x - .03, x + .03, pie, bajo, -.21, -.17, MADERA);
  for (const e of [x0 + .03, x1 - .03]) f.caja(m, e - .03, e + .03, pie, bajo, -.21, -.17, MADERA);
  f.caja(m, x0, x1, pie, pie + .06, -.21, -.16, MADERA);
}

export function reja(m: Malla, f: Lienzo, x: number, ancho: number, pie: number, cima: number) {
  const n = Math.round(ancho / .14);
  for (let i = 0; i <= n; i++) {
    const s = f.s(x - ancho / 2 + i * ancho / n);
    f.p.caja(m, s - .012, s + .012, pie, cima, .02, .045, HIERRO);
  }
  for (const y of [pie + .08, cima - .18, cima]) f.caja(m, x - ancho / 2, x + ancho / 2, y - .015, y + .015, .02, .05, HIERRO);
}

function balcon(m: Malla, f: Lienzo, x0: number, x1: number, vuelo: number) {
  const suelo = h(3.9), cima = h(4.98);
  f.caja(m, x0, x1, suelo - .1, suelo, 0, vuelo, '#8d877b');
  const poste = (x: number, d: number) => barra(m, f.p.en(f.s(x), suelo, d), f.p.en(f.s(x), cima, d), .014, HIERRO);
  const n = Math.round((x1 - x0) / .15);
  for (let i = 0; i <= n; i++) poste(x0 + i * (x1 - x0) / n, vuelo - .03);
  for (const x of [x0, x1]) {
    for (let d = .1; d < vuelo - .1; d += .14) poste(x, d);
    barra(m, f.p.en(f.s(x), cima, 0), f.p.en(f.s(x), cima, vuelo - .03), .022, HIERRO);
  }
  barra(m, f.p.en(f.s(x0), cima, vuelo - .03), f.p.en(f.s(x1), cima, vuelo - .03), .022, HIERRO);
}

function bandera(m: Malla, f: Lienzo, x: number, franjas: string[]) {
  const pie = f.p.en(f.s(x), h(3.95), .5), punta = f.p.en(f.s(x + .35), h(6.75), 1.05);
  barra(m, pie, punta, .022, '#c9c4b8');
  const s = f.s(x + .35), ancho = .2 / franjas.length * 2;
  franjas.forEach((c, i) => {
    const a = f.s(x + .3 + i * ancho), b = a - ancho;
    m.quad(f.p.en(a, h(5.25), .99), f.p.en(b, h(5.35), .99), f.p.en(b, h(6.55), 1.03), f.p.en(a, h(6.65), 1.03), c, [f.p.nx, 0, f.p.nz]);
  });
  f.p.caja(m, s - .02, s + .02, h(6.6), h(6.8), 1.03, 1.07, '#c9c4b8');
}

function farol(m: Malla, f: Lienzo, x: number, altura: number) {
  const s = f.s(x), y = h(altura);
  barra(m, f.p.en(s, y - .45, .02), f.p.en(s, y - .1, .5), .02, HIERRO);
  barra(m, f.p.en(s, y - .45, .02), f.p.en(s, y, .02), .025, HIERRO);
  f.p.caja(m, s - .15, s + .15, y, y + .42, .35, .65, '#e8dcb8');
  f.p.caja(m, s - .2, s + .2, y + .42, y + .5, .3, .7, HIERRO);
  f.p.caja(m, s - .11, s + .11, y - .08, y, .39, .61, HIERRO);
}

function esquinal(m: Malla, f: Lienzo, derecha: boolean, desde: number, hasta: number) {
  for (let i = 0, y = desde; y < hasta - .1; i++, y += .38) {
    const ancho = i % 2 ? .42 : .72;
    const x0 = derecha ? f.p.L - ancho : 0;
    f.caja(m, x0, x0 + ancho, h(y), h(Math.min(y + .34, hasta)), 0, .025, PIEDRAS[i % 3]);
  }
}

function bajante(m: Malla, f: Lienzo, x: number, c: string) {
  f.caja(m, x - .045, x + .045, h(.05), ALERO - .05, .03, .11, c);
}

function portada(m: Malla, f: Lienzo) {
  const jambas: [number, number][] = [[3.0, 3.62], [5.12, 5.85]];
  jambas.forEach(([x0, x1], lado) => {
    f.caja(m, x0, x1, h(.1), h(2.25), 0, .03, JUNTA);
    for (let i = 0; i < 6; i++) {
      f.caja(m, x0 + .02, x1 - .02, h(.12 + i * .355), h(.44 + i * .355), .02, .055, PIEDRAS[(i + lado) % 3]);
    }
  });
  // Dovelas del arco rebajado.
  const clave = (t: number, alto: number): [number, number] => [3.0 + t * 2.85, h(2.25 + alto + .2 * Math.sin(Math.PI * t))];
  for (let i = 0; i < 9; i++) {
    const [a, b] = [i / 9, (i + .9) / 9];
    const punto = ([x, y]: [number, number]) => f.p.en(f.s(x), y, .05);
    m.quad(punto(clave(a, 0)), punto(clave(b, 0)), punto(clave(b, .4)), punto(clave(a, .4)), PIEDRAS[i % 3], [f.p.nx, 0, f.p.nz]);
  }
  // Dos hojas con casetones.
  f.caja(m, 4.34, 4.39, h(.4), h(2.3), -.28, -.24, '#38220f');
  for (const x0 of [3.7, 4.0, 4.46, 4.76]) {
    for (let i = 0; i < 7; i++) f.caja(m, x0, x0 + .22, h(.52 + i * .25), h(.72 + i * .25), -.29, -.25, MADERA);
  }
  f.caja(m, 3.55, 5.2, h(0), h(.4), -.2, .28, '#8a7b6e');
}

function rotulos(m: Malla, f: Lienzo) {
  // Azulejo "Casa Consistorial" y número 5, sin texto.
  for (const [x0, x1, y] of [[1.65, 2.05, 2.58], [1.65, 2.73, 2.41], [4.39, 4.6, 2.93]]) {
    f.caja(m, x0, x1, h(y), h(y + .16), 0, .02, '#f4f3ee');
    for (let x = x0 + .04; x < x1 - .06; x += .09) f.caja(m, x, x + .045, h(y + .03), h(y + .13), .015, .024, '#2c3f73');
  }
  f.caja(m, 1.69, 2.77, h(1.32), h(2.16), 0, .08, '#f1f0ec');
  f.caja(m, 1.78, 2.68, h(1.4), h(2.08), .07, .085, '#8fa0a6');
  for (const x of [1.86, 2.13, 2.4]) f.caja(m, x, x + .2, h(1.55), h(1.95), .08, .09, '#e9e8e2');
  f.caja(m, 2.82, 3.14, h(1.68), h(2.0), 0, .1, HIERRO);
  f.caja(m, 6.06, 6.43, h(1.67), h(1.93), 0, .06, '#cfc6a8');
}

function frente(m: Malla, f: Lienzo, base: number) {
  const balcones = [4.3, 8.33];
  const puerta: Vano = { centro: f.s(4.37), ancho: 1.5, pie: h(.4), cima: h(2.42), fondo: .3, cierre: '#4a2c19' };
  const vanos = balcones.map((x): Vano => ({ centro: f.s(x), ancho: 1.25, pie: h(3.9), cima: h(6.3), fondo: .22, cierre: CRISTAL }));
  fachada(m, f.p, base, [[0, ALERO], [f.p.L, ALERO]], [puerta, ...vanos], CAL, 3);
  portada(m, f);
  f.caja(m, 3.7, 4.9, h(3.95), h(6.27), -.19, -.13, '#d6d2c8');
  f.caja(m, 7.73, 8.93, h(3.95), h(6.27), -.19, -.13, PERSIANA);
  balcon(m, f, 3.5, 5.92, .5);
  balcon(m, f, 7.55, 9.85, .5);
  bandera(m, f, 4.07, ['#a3173a', '#ece9e2']);
  bandera(m, f, 5.9, ['#b5202c', '#e8b52a', '#b5202c']);
  bandera(m, f, 8.45, ['#1f3a7a']);
  bandera(m, f, 9.85, ['#9d2a35']);
  rotulos(m, f);
  esquinal(m, f, false, .55, 3.35);
  esquinal(m, f, true, 1.85, 3.9);
  farol(m, f, .45, 4.75);
  farol(m, f, f.p.L - .2, 4.6);
  bajante(m, f, 1.0, '#ecebe6');
}

function escalones(m: Malla, f: Lienzo, base: number) {
  for (let i = 0; i < 4; i++) f.caja(m, 2.6 + i * .34, 2.94 + i * .34, base, h(.19 * (i + 1)), 0, 1.15, CAL);
  for (let i = 0; i < 4; i++) f.caja(m, 2.6 + i * .34, 2.96 + i * .34, h(.19 * (i + 1) - .03), h(.19 * (i + 1) + .005), 0, 1.17, '#b9774a');
  f.caja(m, 3.96, 6.0, base, h(.76), 0, 1.15, CAL);
  f.caja(m, 3.96, 6.0, h(.73), h(.77), 0, 1.17, '#b9774a');
  // Rampa de bajada hacia el fondo.
  const p = (x: number, y: number, d: number) => f.p.en(f.s(x), y, d);
  m.quad(p(6, h(.76), 0), p(10, h(.15), 0), p(10, h(.15), 1.15), p(6, h(.76), 1.15), '#a9a59c', ARRIBA);
  m.quad(p(6, base, 1.15), p(10, base, 1.15), p(10, h(.15), 1.15), p(6, h(.76), 1.15), CAL, [f.p.nx, 0, f.p.nz]);
  const tramos: [number, number][] = [[2.65, .25], [3.95, 1.0], [6, 1.0], [10, .4]];
  for (const alza of [.55, .9]) {
    tramos.slice(1).forEach(([x, y], i) => barra(m, p(tramos[i][0], h(tramos[i][1] + alza - .25), 1.1), p(x, h(y + alza - .25), 1.1), .022, HIERRO));
  }
  for (const [x, y] of [...tramos, [8, .7]]) barra(m, p(x, h(y - .25), 1.1), p(x, h(y + .65), 1.1), .022, HIERRO);
  return [p(2.6, 0, 0), p(10, 0, 0), p(10, 0, 1.2), p(2.6, 0, 1.2)].flatMap(([x, , z]) => [x, z]);
}

function lateral(m: Malla, f: Lienzo, base: number) {
  const rejas = [2.3, 9.3, 12.2, 14.9, 21.0, 23.2];
  const altas = [1.95, 4.2, 16.2, 18.8, 21.4];
  const balcones = [8.5, 10.9, 13.3];
  const vano = (x: number, ancho: number, pie: number, cima: number, cierre = CRISTAL): Vano =>
    ({ centro: f.s(x), ancho, pie: h(pie), cima: h(cima), fondo: .22, cierre });
  fachada(m, f.p, base, [[0, ALERO], [f.p.L, ALERO]], [
    ...rejas.map(x => vano(x, 1.15, 1.45, 3.05)),
    ...altas.map(x => vano(x, .95, 5.0, 6.3)),
    ...balcones.map(x => vano(x, 1.0, 3.9, 6.15)),
    vano(4.85, 1.2, .76, 3.15, MADERA), vano(18.2, 1.2, .7, 3.0, '#8b847a'),
  ], CAL, 3);
  for (const x of rejas) {
    ventana(m, f, x, 1.15, h(1.45), h(3.05), .35);
    reja(m, f, x, 1.2, h(1.42), h(3.1));
    f.caja(m, x - .7, x + .7, h(1.31), h(1.42), -.02, .09, '#b8a78c');
  }
  for (const x of altas) {
    ventana(m, f, x, .95, h(5.0), h(6.3), .5);
    f.caja(m, x - .58, x + .58, h(4.9), h(5.0), -.02, .08, '#b8a78c');
  }
  for (const x of balcones) {
    ventana(m, f, x, 1.0, h(3.9), h(6.15), .3);
    balcon(m, f, x - .65, x + .65, .42);
  }
  // Rótulo del consultorio.
  f.caja(m, 3.4, 4.12, h(2.3), h(3.27), 0, .04, '#f4f4f0');
  for (const y of [2.3, 3.11]) f.caja(m, 3.4, 4.12, h(y), h(y + .16), .03, .05, '#25346f');
  f.caja(m, 3.66, 3.98, h(2.6), h(3.0), .035, .05, '#3f9a78');
  f.caja(m, 5.8, 6.3, h(1.8), h(2.45), 0, .08, '#ecece8');
  f.caja(m, 6.4, 6.9, h(1.35), h(1.95), 0, .1, '#c5c7c6');
  f.caja(m, 7.0, 7.95, h(5.6), h(6.2), .05, .35, '#e4e3de');
  esquinal(m, f, false, 2.2, 4.0);
  farol(m, f, 14.3, 4.5);
  for (const x of [1.0, 10.0, f.p.L - .25]) bajante(m, f, x, CANALON);
  return escalones(m, f, base);
}

function liso(m: Malla, a: Punto, b: Punto, base: number) {
  const f = lienzo(a, b);
  fachada(m, f.p, base, [[0, ALERO], [f.p.L, ALERO]], [], CAL, 3);
}

function cubiertaAguas(m: Malla, planta: Punto[]) {
  const [a, b, c, d, e] = planta;
  const medio = (p: Punto, q: Punto, t: number): Punto => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const testero = medio(b, c, .5), fondo = medio(a, d, .5);
  const largo = Math.hypot(fondo[0] - testero[0], fondo[1] - testero[1]);
  const retiro = 5.2 / largo, cumbrera = ALERO + 1.95;
  const r1 = vertice(medio(testero, fondo, retiro), cumbrera), r2 = vertice(medio(testero, fondo, 1 - retiro), cumbrera);
  const centro: Punto = medio(testero, fondo, .5);
  // Alero volado 35 cm sobre cada paño.
  const volado = ([x, z]: Punto): Punto => {
    const dx = x - centro[0], dz = z - centro[1], l = Math.hypot(dx, dz);
    return [x + dx / l * .5, z + dz / l * .5];
  };
  const v = [a, b, c, d, e].map(volado);
  const [va, vb, vc, vd, ve] = v.map(p => vertice(p, ALERO));
  faldon(m, vb, vc, r1);
  faldon(m, vc, vd, r2);
  faldon(m, vc, r2, r1);
  faldon(m, va, vb, r1);
  faldon(m, va, r1, r2);
  faldon(m, vd, ve, r2);
  faldon(m, ve, va, r2);
  v.forEach((p, i) => {
    const q = v[(i + 1) % v.length], muro = [a, b, c, d, e];
    const ip = muro[i], iq = muro[(i + 1) % muro.length];
    m.quad(vertice(ip, ALERO - .04), vertice(iq, ALERO - .04), vertice(q, ALERO - .04), vertice(p, ALERO - .04), CAL, [0, -1, 0]);
    barra(m, vertice(p, ALERO - .07), vertice(q, ALERO - .07), .075, CANALON);
  });
}

export function ayuntamiento(m: Malla, planta: Punto[], suelo: Altura) {
  const [a, b, c, d, e] = planta;
  const base = (p: Punto, q: Punto) => Math.min(
    ...[0, .25, .5, .75, 1].map(t => suelo([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])),
  ) - .5;
  liso(m, a, b, base(a, b));
  frente(m, lienzo(b, c), base(b, c));
  const rampa = lateral(m, lienzo(c, d), base(c, d));
  liso(m, d, e, base(d, e));
  liso(m, e, a, base(e, a));
  cubiertaAguas(m, planta);
  return [rampa];
}
