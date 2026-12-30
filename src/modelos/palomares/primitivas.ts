// Lo que comparten varios inmuebles de Palomares con el mismo significado.
import { alturaTerreno, type Datos, type Edificio, pares } from '../../datos';
import { transformarEscena } from '../../geografia';
import type { Malla, V3 } from '../../mundo/malla';

export type Punto = [number, number];
export type Cuatro = [Punto, Punto, Punto, Punto];

// Origen de las coordenadas premedidas de los modelos.
export const REFERENCIA = { lat: 39.945842, lon: -2.598374, alt: 884.5 };
export const ARRIBA: V3 = [0, 1, 0];
/** Cota absoluta a altura sobre REFERENCIA. */
export const cota = (y: number) => y - REFERENCIA.alt;

export function contexto(datos: Datos) {
  const aReferencia = transformarEscena(datos.origen, REFERENCIA);
  const aEscena = transformarEscena(REFERENCIA, datos.origen);
  const trasladar = (p: Punto): Punto => {
    const [x, , z] = aReferencia([p[0], 0, p[1]]);
    return [x, z];
  };
  const vertice = ([x, z]: Punto, y: number): V3 => aEscena([x, y, z]);
  const suelo = (p: Punto) => {
    const [x, y, z] = vertice(p, 0);
    return alturaTerreno(datos, x, z) - y;
  };
  return { trasladar, vertice, suelo };
}
export type Contexto = ReturnType<typeof contexto>;

export const lerp = ([x, z]: Punto, [a, b]: Punto, t: number): Punto => [x + (a - x) * t, z + (b - z) * t];
export const longitud = ([x, z]: Punto, [a, b]: Punto) => Math.hypot(a - x, b - z);
export const centro = (p: Cuatro) => lerp(lerp(p[0], p[2], 0.5), lerp(p[1], p[3], 0.5), 0.5);

/** Cuerpo de cuatro muros con cubierta a dos o a cuatro aguas. */
export function edificio(
  m: Malla,
  c: Contexto,
  p: Cuatro,
  alero: number,
  pico: number,
  pared: string,
  cubierta: string,
  hip = false,
) {
  const [a, b, d, e] = p;
  const n = lerp(a, b, 0.5),
    s = lerp(e, d, 0.5);
  const v = (p: Punto) => c.vertice(p, alero);
  const altoN = c.vertice(lerp(n, s, hip ? 0.29 : 0), pico);
  const altoS = c.vertice(lerp(s, n, hip ? 0.29 : 0), pico);
  const [cx, cz] = centro(p);
  for (let i = 0; i < 4; i++) {
    const a = p[i],
      b = p[(i + 1) % 4],
      [x, z] = lerp(a, b, 0.5);
    m.quad(c.vertice(a, c.suelo(a) - 0.3), c.vertice(b, c.suelo(b) - 0.3), v(b), v(a), pared, [x - cx, 0, z - cz]);
  }
  m.quad(v(a), v(e), altoS, altoN, cubierta, ARRIBA);
  m.quad(v(d), v(b), altoN, altoS, cubierta, ARRIBA);
  m.tri(v(a), v(b), altoN, hip ? cubierta : pared, hip ? ARRIBA : [n[0] - cx, 0, n[1] - cz]);
  m.tri(v(d), v(e), altoS, hip ? cubierta : pared, hip ? ARRIBA : [s[0] - cx, 0, s[1] - cz]);
}

/** Cubre una parte catastral de cuatro vértices si sigue junto a su anclaje. */
export function ajustarCubierta(
  m: Malla,
  datos: Datos,
  parte: Edificio,
  anclaje: Punto,
  alero: number,
  pico: number,
  pared: string,
  cubierta: string,
  hip = false,
) {
  const c = contexto(datos);
  const p = pares(parte.p).map(c.trasladar) as Cuatro;
  if (p.length !== 4 || parte.huecos?.length || longitud(centro(p), anclaje) > 2) return false as const;
  const [a, b, d, e] = p;
  edificio(m, c, longitud(a, b) < longitud(b, d) ? p : [b, d, e, a], cota(alero), cota(pico), pared, cubierta, hip);
}

/**
 * Cara vertical entre dos puntos, con la normal hacia `fuera`. `s` son metros desde `a`, `y` cota sobre
 * REFERENCIA y `saliente` lo que se separa del plano para superponer detalles sin que parpadeen.
 */
export function cara(m: Malla, c: Contexto, a: Punto, b: Punto, fuera: Punto) {
  const largo = longitud(a, b);
  const punto = (s: number, saliente = 0): Punto => {
    const [x, z] = lerp(a, b, s / largo);
    return [x + fuera[0] * saliente, z + fuera[1] * saliente];
  };
  const v = (s: number, y: number, saliente = 0) => c.vertice(punto(s, saliente), y);
  const hacia: V3 = [fuera[0], 0, fuera[1]];
  /** Paño de `s0` a `s1`; cada cota puede ser distinta en sus dos extremos. */
  const pano = (
    s0: number,
    s1: number,
    y0: number | [number, number],
    y1: number | [number, number],
    color: string,
    saliente = 0,
  ) => {
    const [b0, b1] = typeof y0 === 'number' ? [y0, y0] : y0;
    const [t0, t1] = typeof y1 === 'number' ? [y1, y1] : y1;
    m.quad(v(s0, b0, saliente), v(s1, b1, saliente), v(s1, t1, saliente), v(s0, t0, saliente), color, hacia);
  };
  return { largo, punto, v, pano };
}

/** Normal horizontal hacia fuera de cada lado de una huella, sea cual sea su sentido de giro. */
export function normales(p: Punto[]): Punto[] {
  const area = p.reduce((s, [x, z], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * z, 0);
  const giro = Math.sign(area);
  return p.map((a, i) => {
    const b = p[(i + 1) % p.length],
      l = longitud(a, b);
    return [((b[1] - a[1]) / l) * giro, ((a[0] - b[0]) / l) * giro];
  });
}

/** Los vértices de la parte, en coordenadas de referencia, si su huella sigue siendo la modelada. */
export function huellaModelada(c: Contexto, parte: Edificio, modelada: Punto[]): Punto[] | false {
  const p = pares(parte.p).map(c.trasladar);
  if (p.length !== modelada.length || parte.huecos?.length) return false;
  return p.every((q, i) => longitud(q, modelada[i]) <= 0.5) && p;
}
