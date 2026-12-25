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
export const interpolar = ([x, z]: Punto, [a, b]: Punto, t: number): Punto => [
  x + (a - x) * t, z + (b - z) * t,
];
export const vertice = ([x, z]: Punto, y: number): V3 => [x, y, z];
const vectores = (puntos: Punto[]) => puntos.map(([x, y]) => new Vector2(x, y));
export const triangulos = (planta: Punto[], huecos: Punto[][] = []) =>
  ShapeUtils.triangulateShape(vectores(planta), huecos.map(vectores));

export function cubierta(m: Malla, poligono: Punto[], altura: Altura) {
  const gx = altura([1, 0]) - altura([0, 0]);
  const gz = altura([0, 1]) - altura([0, 0]);
  marcoCubierta(m, -105, -70, gx, gz);
  for (let i = 1; i < poligono.length - 1; i++) {
    const [a, b, c] = [poligono[0], poligono[i], poligono[i + 1]];
    m.tri(vertice(a, altura(a)), vertice(b, altura(b)), vertice(c, altura(c)), TEJA, ARRIBA);
  }
  m.marco = null;
}

export function faldon(m: Malla, a: V3, b: V3, c: V3) {
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const [ex, ez] = [c[0] - a[0], c[2] - a[2]];
  const det = dx * ez - dz * ex;
  if (Math.abs(det) < 1e-6) return;
  const dy = b[1] - a[1], ey = c[1] - a[1];
  marcoCubierta(m, a[0], a[2], (dy * ez - dz * ey) / det, (dx * ey - dy * ex) / det);
  m.tri(a, b, c, TEJA, ARRIBA);
  m.marco = null;
}

// Las dos huellas de referencia se guardan en sentido horario en planta.
export function muro(a: Punto, b: Punto) {
  const dx = a[0] - b[0], dz = a[1] - b[1], largo = Math.hypot(dx, dz);
  return new Pared(b[0], b[1], dx / largo, dz / largo, largo);
}

export type Vano = {
  centro: number; ancho: number; pie: number; cima: number; arco?: boolean;
  fondo?: number; cierre?: string;
};

function perfil(v: Vano): Punto[] {
  const r = v.ancho / 2, izquierda = v.centro - r, derecha = v.centro + r;
  const arranque = v.cima - (v.arco ? r : 0);
  const techo: Punto[] = v.arco
    ? Array.from({ length: 9 }, (_, i) => {
        const a = i * Math.PI / 8;
        return [v.centro + r * Math.cos(a), arranque + r * Math.sin(a)];
      })
    : [[derecha, arranque], [izquierda, arranque]];
  return [[izquierda, v.pie], [derecha, v.pie], ...techo];
}

export function fachada(m: Malla, p: Pared, base: number, perfilSuperior: Punto[], vanos: Vano[] = [], color = PIEDRA, aparejo = 2) {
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
    const v = vanos[i], profundidad = -(v.fondo ?? .25);
    for (let j = 0; j < hueco.length; j++) {
      const [s, y] = hueco[j], [t, z] = hueco[(j + 1) % hueco.length];
      m.quad(p.en(t, z, 0), p.en(s, y, 0), p.en(s, y, profundidad), p.en(t, z, profundidad), SILLAR);
    }
    const cierre = v.cierre ?? OSCURO;
    if (v.arco) p.arco(m, v.centro, v.ancho, v.pie, v.cima, profundidad, cierre);
    else p.plano(m, v.centro - v.ancho / 2, v.centro + v.ancho / 2, v.pie, v.cima, profundidad, cierre);
  });
}
