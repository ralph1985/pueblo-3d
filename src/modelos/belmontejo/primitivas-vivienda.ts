// Primitivas que comparten las viviendas de calle: paramentos, huecos y remates.
import { dentro } from '../../datos';
import { marcoPared, type Malla, type V3 } from '../../mundo/malla';
import {
  barra,
  envolvente,
  fachada,
  faldon,
  interpolar,
  lienzo,
  recorte,
  reja,
  triangulos,
  ventana,
  vertice,
  type Altura,
  type Lienzo,
  type Punto,
  type Vano,
} from './primitivas';

const CANALON = '#e4e4df',
  CRISTAL = '#35424a';
export const REVOCADO = 3,
  MAMPUESTO = 2,
  FABRICA = 4;

export function faldones(m: Malla, planta: Punto[], planos: Altura[]) {
  for (const indices of triangulos(planta)) {
    for (const f of planos) {
      const zona = planos.reduce(
        (p, g) => (f === g ? p : recorte(p, (q) => f(q) - g(q))),
        indices.map((i) => planta[i]),
      );
      for (let i = 1; i < zona.length - 1; i++) {
        faldon(m, vertice(zona[0], f(zona[0])), vertice(zona[i], f(zona[i])), vertice(zona[i + 1], f(zona[i + 1])));
      }
    }
  }
}

// Paramento exterior del tramo i: `x` se mide desde la izquierda del espectador.
export function cara(planta: Punto[], i: number) {
  const a = planta[i],
    b = planta[(i + 1) % planta.length];
  const f = lienzo(a, b),
    medio = f.p.en(f.p.L / 2, 0, 0.1);
  const fuera = !dentro(medio[0], medio[2], planta.flat());
  return fuera ? { f, izquierda: a, derecha: b } : { f: lienzo(b, a), izquierda: b, derecha: a };
}

// Muro hasta la cubierta y alero volado, con canalón.
export function muro(
  m: Malla,
  planta: Punto[],
  i: number,
  suelo: Altura,
  planos: Altura[],
  color: string,
  tipo: number,
  vanos: (f: Lienzo) => Vano[] = () => [],
  vuelo = 0.35,
) {
  const c = cara(planta, i),
    alto = envolvente(planos),
    { p } = c.f;
  const en = (t: number) => interpolar(c.derecha, c.izquierda, t);
  const base = Math.min(...[0, 0.25, 0.5, 0.75, 1].map((t) => suelo(en(t)))) - 0.5;
  const cortes = Array.from({ length: 25 }, (_, k) => k / 24);
  fachada(
    m,
    p,
    base,
    cortes.map((t): Punto => [t * p.L, alto(en(t))]),
    vanos(c.f),
    color,
    tipo,
  );
  if (!vuelo) return c.f;
  const punto = (s: number, d: number, baja = 0): V3 => {
    const [x, , z] = p.en(s, 0, d);
    return [x, alto([x, z]) - baja, z];
  };
  cortes.slice(1).forEach((t, k) => {
    const s0 = k ? cortes[k] * p.L : -vuelo,
      s1 = t === 1 ? p.L + vuelo : t * p.L;
    faldon(m, punto(s0, 0), punto(s1, 0), punto(s1, vuelo));
    faldon(m, punto(s0, 0), punto(s1, vuelo), punto(s0, vuelo));
    m.quad(punto(s0, 0, 0.1), punto(s1, 0, 0.1), punto(s1, vuelo, 0.1), punto(s0, vuelo, 0.1), '#d8d2c6', [0, -1, 0]);
    barra(m, punto(s0, vuelo, 0.08), punto(s1, vuelo, 0.08), 0.07, CANALON);
  });
  return c.f;
}

export function chapado(
  m: Malla,
  f: Lienzo,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  color: string,
  tipo: number,
  d = 0.025,
) {
  marcoPared(m, f.p.en(0, y0, 0), f.p.en(f.p.L, y0, 0), tipo);
  f.p.plano(m, f.s(x1), f.s(x0), y0, y1, d, color);
  m.marco = null;
}

export const hueco = (f: Lienzo, x: number, ancho: number, pie: number, cima: number, cierre = CRISTAL): Vano => ({
  centro: f.s(x),
  ancho,
  pie,
  cima,
  fondo: 0.2,
  cierre,
});

export function marco(
  m: Malla,
  f: Lienzo,
  x: number,
  ancho: number,
  pie: number,
  cima: number,
  color: string,
  tipo: number,
  b = 0.18,
) {
  const x0 = x - ancho / 2,
    x1 = x + ancho / 2;
  chapado(m, f, x0 - b, x0, pie - b, cima + b, color, tipo, 0.035);
  chapado(m, f, x1, x1 + b, pie - b, cima + b, color, tipo, 0.035);
  chapado(m, f, x0, x1, pie - b, pie, color, tipo, 0.035);
  chapado(m, f, x0, x1, cima, cima + b, color, tipo, 0.035);
}

export function enrejada(m: Malla, f: Lienzo, x: number, ancho: number, pie: number, cima: number) {
  ventana(m, f, x, ancho, pie, cima, 0.3);
  reja(m, f, x, ancho, pie, cima);
}

export function chimenea(m: Malla, [x, z]: Punto, pie: number, color: string) {
  const f = lienzo([x - 0.35, z], [x + 0.35, z]);
  for (const [y0, y1, r, c] of [
    [0, 1.1, 0.7, color],
    [1.1, 1.3, 0.85, '#3b3430'],
  ] as [number, number, number, string][]) {
    f.p.caja(m, 0.35 - r / 2, 0.35 + r / 2, pie + y0, pie + y1, -r / 2, r / 2, c);
  }
}
