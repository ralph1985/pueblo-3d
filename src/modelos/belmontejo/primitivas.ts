// Primitivas que comparten los inmuebles de Belmontejo. Ningún inmueble importa de otro.
import { ShapeUtils, Vector2 } from 'three';
import { marcoCubierta, marcoPared, type Malla, type V3 } from '../../mundo/malla';
import { Pared } from '../../mundo/pared';

export type Punto = [number, number];
export type Altura = (p: Punto) => number;
export const PIEDRA = '#b6a58c';
export const SILLAR = '#c9b698';
export const TEJA = '#a48a6d';
export const OSCURO = '#29231f';
export const ARRIBA: V3 = [0, 1, 0];

export const interpolar = ([x, z]: Punto, [a, b]: Punto, t: number): Punto => [x + (a - x) * t, z + (b - z) * t];
export const vertice = ([x, z]: Punto, y: number): V3 => [x, y, z];
const vectores = (puntos: Punto[]) => puntos.map(([x, y]) => new Vector2(x, y));
export const triangulos = (planta: Punto[], huecos: Punto[][] = []) =>
  ShapeUtils.triangulateShape(vectores(planta), huecos.map(vectores));

// Cubierta como mínimo de varios faldones planos.
export const envolvente =
  (planos: Altura[]): Altura =>
  (p) =>
    Math.min(...planos.map((f) => f(p)));

export function recorte(poligono: Punto[], diferencia: Altura) {
  const puntos: Punto[] = [];
  poligono.forEach((a, i) => {
    const b = poligono[(i + 1) % poligono.length],
      av = diferencia(a),
      bv = diferencia(b);
    if (av <= 0) puntos.push(a);
    if (av * bv < 0) puntos.push(interpolar(a, b, av / (av - bv)));
  });
  return puntos;
}

export function faldon(m: Malla, a: V3, b: V3, c: V3) {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const [ex, ez] = [c[0] - a[0], c[2] - a[2]];
  const det = dx * ez - dz * ex;
  if (Math.abs(det) < 1e-6) return;
  const dy = b[1] - a[1],
    ey = c[1] - a[1];
  marcoCubierta(m, a[0], a[2], (dy * ez - dz * ey) / det, (dx * ey - dy * ex) / det);
  m.tri(a, b, c, TEJA, ARRIBA);
  m.marco = null;
}
export type Vano = {
  centro: number;
  ancho: number;
  pie: number;
  cima: number;
  arco?: boolean;
  fondo?: number;
  cierre?: string;
};

function perfil(v: Vano): Punto[] {
  const r = v.ancho / 2,
    izquierda = v.centro - r,
    derecha = v.centro + r;
  const arranque = v.cima - (v.arco ? r : 0);
  const techo: Punto[] = v.arco
    ? Array.from({ length: 9 }, (_, i) => {
        const a = (i * Math.PI) / 8;
        return [v.centro + r * Math.cos(a), arranque + r * Math.sin(a)];
      })
    : [
        [derecha, arranque],
        [izquierda, arranque],
      ];
  return [[izquierda, v.pie], [derecha, v.pie], ...techo];
}

export function fachada(
  m: Malla,
  p: Pared,
  base: number,
  perfilSuperior: Punto[],
  vanos: Vano[] = [],
  color = PIEDRA,
  aparejo = 2,
) {
  const contorno: Punto[] = [[0, base], [p.L, base], ...perfilSuperior.toReversed()];
  const huecos = vanos.map(perfil);
  const puntos = contorno.concat(...huecos);
  const normal: V3 = [p.nx, 0, p.nz];
  marcoPared(m, p.en(0, base, 0), p.en(p.L, base, 0), aparejo);
  for (const [a, b, c] of triangulos(contorno, huecos)) {
    const en = ([s, y]: Punto) => p.en(s, y, 0);
    m.tri(en(puntos[a]), en(puntos[b]), en(puntos[c]), color, normal);
  }
  m.marco = null;
  huecos.forEach((hueco, i) => {
    const v = vanos[i],
      profundidad = -(v.fondo ?? 0.25);
    for (let j = 0; j < hueco.length; j++) {
      const [s, y] = hueco[j],
        [t, z] = hueco[(j + 1) % hueco.length];
      m.quad(p.en(t, z, 0), p.en(s, y, 0), p.en(s, y, profundidad), p.en(t, z, profundidad), SILLAR);
    }
    const cierre = v.cierre ?? OSCURO;
    if (v.arco) p.arco(m, v.centro, v.ancho, v.pie, v.cima, profundidad, cierre);
    else p.plano(m, v.centro - v.ancho / 2, v.centro + v.ancho / 2, v.pie, v.cima, profundidad, cierre);
  });
}
// Carpintería, rejas y barandillas.
const HIERRO = '#26262a';
const MADERA = '#6b4128';
const PERSIANA = '#c2a676';
// Pared vista desde fuera entre su esquina izquierda y derecha. Las medidas
// `x` se cuentan desde la izquierda, como en las fotografías.
export function lienzo(izquierda: Punto, derecha: Punto) {
  const dx = izquierda[0] - derecha[0],
    dz = izquierda[1] - derecha[1],
    L = Math.hypot(dx, dz);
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
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    l = Math.hypot(dx, dz);
  const lado: V3 = l > 0.001 ? [(-dz / l) * r, 0, (dx / l) * r] : [r, 0, 0];
  const otro: V3 = l > 0.001 ? [0, r, 0] : [0, 0, r];
  for (const [u, v] of [
    [lado, otro],
    [otro, lado],
  ] as [V3, V3][]) {
    for (const s of [1, -1]) {
      const en = (p: V3, t: number): V3 => [
        p[0] + s * u[0] + t * v[0],
        p[1] + s * u[1] + t * v[1],
        p[2] + s * u[2] + t * v[2],
      ];
      m.quad(en(a, -1), en(b, -1), en(b, 1), en(a, 1), c, [s * u[0], s * u[1], s * u[2]]);
    }
  }
}

export function ventana(m: Malla, f: Lienzo, x: number, ancho: number, pie: number, cima: number, persiana: number) {
  const x0 = x - ancho / 2,
    x1 = x + ancho / 2,
    bajo = cima - (cima - pie) * persiana;
  f.caja(m, x0 + 0.04, x1 - 0.04, bajo, cima - 0.03, -0.2, -0.14, PERSIANA);
  f.caja(m, x - 0.03, x + 0.03, pie, bajo, -0.21, -0.17, MADERA);
  for (const e of [x0 + 0.03, x1 - 0.03]) f.caja(m, e - 0.03, e + 0.03, pie, bajo, -0.21, -0.17, MADERA);
  f.caja(m, x0, x1, pie, pie + 0.06, -0.21, -0.16, MADERA);
}

export function reja(m: Malla, f: Lienzo, x: number, ancho: number, pie: number, cima: number) {
  const n = Math.round(ancho / 0.14);
  for (let i = 0; i <= n; i++) {
    const s = f.s(x - ancho / 2 + (i * ancho) / n);
    f.p.caja(m, s - 0.012, s + 0.012, pie, cima, 0.02, 0.045, HIERRO);
  }
  for (const y of [pie + 0.08, cima - 0.18, cima])
    f.caja(m, x - ancho / 2, x + ancho / 2, y - 0.015, y + 0.015, 0.02, 0.05, HIERRO);
}
