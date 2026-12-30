import { marcoCubierta, marcoPared, type Malla, type V3 } from '../../../mundo/malla';
import { prisma, revolucion as perfil } from '../../../mundo/piezas';

export type Planta = [number, number];
export type Plano = { u: number; v: number; y: number };
export const PIEDRA = '#b8a78d';
export const SILLAR = '#c9baa1';
export const MORTERO = '#978874';
export const TEJA = '#9b7d65';
const ORIGEN: Planta = [-59, -220];
const [a, b] = [0.8102042, -0.58614773];

export function local(x: number, z: number): Planta {
  return [(x - ORIGEN[0]) * a + (z - ORIGEN[1]) * b, (x - ORIGEN[0]) * b - (z - ORIGEN[1]) * a];
}

export function vertice([u, v]: Planta, y: number): V3 {
  return [ORIGEN[0] + a * u + b * v, y, ORIGEN[1] + b * u - a * v];
}

export function bloque(m: Malla, [u, v]: Planta, ancho: number, fondo: number, y0: number, y1: number, c: string) {
  const [x, , z] = vertice([u, v], 0);
  prisma(m, x, z, a, b, ancho, fondo, y0, y1, c);
}

export const aparejo = marcoPared;

export function pared(
  m: Malla,
  a: Planta,
  b: Planta,
  abajo: number,
  arribaA: number,
  arribaB: number,
  c: string,
  tipo = 2,
) {
  const p = vertice(a, abajo),
    q = vertice(b, abajo);
  aparejo(m, p, q, tipo);
  m.quad(p, q, vertice(b, arribaB), vertice(a, arribaA), c);
  m.marco = null;
}

export function revolucion(m: Malla, centro: Planta, perfilVertical: [number, number][], color: string, lados = 10) {
  const [x, , z] = vertice(centro, 0);
  perfil(m, x, z, perfilVertical, color, lados, centro[0]);
}

export function colorCubierta(m: Malla, plano: Plano) {
  const [x, , z] = vertice([0, 0], 0);
  const gx = a * plano.u + b * plano.v,
    gz = b * plano.u - a * plano.v;
  marcoCubierta(m, x, z, gx, gz, a, b);
}
