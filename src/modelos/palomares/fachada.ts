// Piezas de fachada que comparten las casas modeladas a partir de fotografías.
import { ShapeUtils, Vector2 } from 'three';
import type { Malla, V3 } from '../../mundo/malla';
import { ARRIBA, cara, type Contexto, longitud, normales, type Punto } from './primitivas';

const ABAJO: V3 = [0, -1, 0];
const HIERRO = '#2c2b2c';

/**
 * Fachada de `a` a `b`, vista hacia `fuera`. `s` son metros desde `a`, las cotas `y` son metros sobre
 * `piso` y `d` lo que se separa del plano (negativo hacia dentro).
 */
export function fachada(m: Malla, c: Contexto, a: Punto, b: Punto, fuera: Punto, piso: number) {
  const base = cara(m, c, a, b, fuera);
  const { largo, punto } = base;
  const u: V3 = [(b[0] - a[0]) / largo, 0, (b[1] - a[1]) / largo];
  const n: V3 = [fuera[0], 0, fuera[1]];
  const v = (s: number, y: number, d = 0) => base.v(s, piso + y, d);
  const plano = (s0: number, s1: number, y0: number, y1: number, color: string, d = 0) =>
    m.quad(v(s0, y0, d), v(s1, y0, d), v(s1, y1, d), v(s0, y1, d), color, n);
  /** Cuadrilátero libre, con vértices [s, y, d]. */
  const libre = (p: V3[], color: string, hacia: V3 = n) =>
    m.quad(v(...p[0]), v(...p[1]), v(...p[2]), v(...p[3]), color, hacia);
  /** Pared hasta el terreno, desde `y1` hacia abajo. */
  const muro = (s0: number, s1: number, y1: number, color: string, d = 0) => {
    const pie = (s: number) => c.suelo(punto(s)) - 0.3 - piso;
    libre(
      [
        [s0, pie(s0), d],
        [s1, pie(s1), d],
        [s1, y1, d],
        [s0, y1, d],
      ],
      color,
    );
  };
  /** Cuerpo saliente entre `d0` y `d1`, sin cara trasera. */
  const caja = (s0: number, s1: number, y0: number, y1: number, d0: number, d1: number, color: string) => {
    plano(s0, s1, y0, y1, color, d1);
    for (const [s, k] of [
      [s0, -1],
      [s1, 1],
    ])
      libre(
        [
          [s, y0, d0],
          [s, y0, d1],
          [s, y1, d1],
          [s, y1, d0],
        ],
        color,
        [u[0] * k, 0, u[2] * k],
      );
    for (const [y, hacia] of [
      [y0, ABAJO],
      [y1, ARRIBA],
    ] as const)
      libre(
        [
          [s0, y, d0],
          [s1, y, d0],
          [s1, y, d1],
          [s0, y, d1],
        ],
        color,
        hacia,
      );
  };
  /** Hueco con marco, persiana de lamas y alféizar. */
  const ventana = (s0: number, s1: number, y0: number, y1: number, color: string, marco: string, lamas = 3, d = 0) => {
    plano(s0 - 0.09, s1 + 0.09, y0 - 0.09, y1 + 0.09, marco, d + 0.025);
    plano(s0, s1, y0, y1, color, d + 0.045);
    for (let i = 1; i <= lamas; i++) {
      const y = y0 + ((y1 - y0) * i) / (lamas + 1);
      plano(s0, s1, y, y + 0.025, marco, d + 0.06);
    }
    caja(s0 - 0.12, s1 + 0.12, y0 - 0.14, y0 - 0.07, d, d + 0.11, marco);
  };
  /** Barrotes verticales con dos o tres pletinas. */
  const reja = (s0: number, s1: number, y0: number, y1: number, d = 0.13, paso = 0.17, color = HIERRO) => {
    for (let s = s0; s <= s1 + 0.001; s += (s1 - s0) / Math.max(1, Math.round((s1 - s0) / paso)))
      plano(s - 0.014, s + 0.014, y0, y1, color, d);
    for (const y of [y0 + 0.04, y1 - 0.1]) plano(s0, s1, y, y + 0.045, color, d + 0.01);
  };
  /** Losa y barandilla de un balcón. */
  const balcon = (s0: number, s1: number, y: number, vuelo: number, losa: string, alto = 1) => {
    caja(s0, s1, y - 0.14, y, 0, vuelo, losa);
    reja(s0 + 0.04, s1 - 0.04, y, y + alto, vuelo - 0.04, 0.22);
    for (const s of [s0 + 0.04, s1 - 0.04])
      for (const h of [y + 0.45, y + alto - 0.09])
        for (const k of [-1, 1])
          libre(
            [
              [s, h, 0],
              [s, h, vuelo - 0.04],
              [s, h + 0.045, vuelo - 0.04],
              [s, h + 0.045, 0],
            ],
            HIERRO,
            [u[0] * k, 0, u[2] * k],
          );
  };
  /** Paño blanco sobre un arco de imposta `yi` y flecha `flecha`, hasta `y1`. */
  const enjuta = (s0: number, s1: number, yi: number, flecha: number, y1: number, color: string, d = 0) => {
    const en = (i: number): [number, number] => {
      const t = Math.PI * (1 - i / 8);
      return [(s0 + s1) / 2 + (Math.cos(t) * (s1 - s0)) / 2, yi + Math.sin(t) * flecha];
    };
    for (let i = 0; i < 8; i++) {
      const [p, q] = en(i),
        [r, t] = en(i + 1);
      libre(
        [
          [p, q, d],
          [r, t, d],
          [r, y1, d],
          [p, y1, d],
        ],
        color,
      );
    }
  };
  /** Relleno de un hueco rematado en arco. */
  const arco = (s0: number, s1: number, y0: number, yi: number, flecha: number, color: string, d: number) => {
    plano(s0, s1, y0, yi, color, d);
    const sm = (s0 + s1) / 2,
      r = (s1 - s0) / 2;
    for (let i = 0; i < 8; i++) {
      const p = (Math.PI * i) / 8,
        q = (Math.PI * (i + 1)) / 8;
      m.tri(
        v(sm, yi, d),
        v(sm + Math.cos(p) * r, yi + Math.sin(p) * flecha, d),
        v(sm + Math.cos(q) * r, yi + Math.sin(q) * flecha, d),
        color,
        n,
      );
    }
  };
  return { largo, punto, v, plano, libre, muro, caja, ventana, reja, balcon, enjuta, arco, u, n };
}

/** Los lados de una parte que no tienen detalle: una pared lisa hasta el alero. */
export function medianeras(
  m: Malla,
  c: Contexto,
  p: Punto[],
  alero: number,
  color: string,
  detalladas: number[],
  zocalo?: string,
) {
  const fuera = normales(p);
  p.forEach((a, i) => {
    if (detalladas.includes(i)) return;
    const b = p[(i + 1) % p.length];
    const f = fachada(m, c, a, b, fuera[i], c.suelo(a));
    const cima = alero - c.suelo(a);
    f.muro(0, f.largo, cima, color);
    if (zocalo && longitud(a, b) > 1) f.muro(0, f.largo, 0.8, zocalo, 0.02);
  });
}

/** Tapa horizontal de la huella, a la altura del alero. */
export function azotea(m: Malla, c: Contexto, p: Punto[], y: number, color: string) {
  for (const t of ShapeUtils.triangulateShape(
    p.map(([x, z]) => new Vector2(x, z)),
    [],
  ))
    m.tri(c.vertice(p[t[0]], y), c.vertice(p[t[1]], y), c.vertice(p[t[2]], y), color, ARRIBA);
}

/**
 * Faldón de teja sobre una línea de fachada (puntos consecutivos de la huella), con alero volado y
 * caballetes: sube `subida` en `fondo` metros y vuelve a bajar por detrás.
 */
export function faldon(
  m: Malla,
  c: Contexto,
  linea: Punto[],
  fuera: Punto[],
  alero: number,
  color: string,
  { vuelo = 0.35, fondo = 1.6, subida = 0.6, canto = '#d8d2c6', teja = '#7f4434', paso = 0.45 } = {},
) {
  const mover = (i: number, d: number): Punto => {
    const a = fuera[Math.max(0, i - 1)],
      b = fuera[Math.min(fuera.length - 1, i)];
    const k = d / (1 + a[0] * b[0] + a[1] * b[1]);
    return [linea[i][0] + (a[0] + b[0]) * k, linea[i][1] + (a[1] + b[1]) * k];
  };
  for (let i = 0; i + 1 < linea.length; i++) {
    const [p, q] = [mover(i, vuelo), mover(i + 1, vuelo)];
    const [r, s] = [mover(i, -fondo), mover(i + 1, -fondo)];
    const [t, w] = [mover(i, -fondo * 1.7), mover(i + 1, -fondo * 1.7)];
    const n: V3 = [fuera[i][0], 0, fuera[i][1]];
    m.quad(
      c.vertice(p, alero),
      c.vertice(q, alero),
      c.vertice(s, alero + subida),
      c.vertice(r, alero + subida),
      color,
      ARRIBA,
    );
    m.quad(
      c.vertice(r, alero + subida),
      c.vertice(s, alero + subida),
      c.vertice(w, alero),
      c.vertice(t, alero),
      color,
      ARRIBA,
    );
    m.quad(c.vertice(p, alero - 0.14), c.vertice(q, alero - 0.14), c.vertice(q, alero), c.vertice(p, alero), canto, n);
    m.quad(
      c.vertice(p, alero - 0.14),
      c.vertice(q, alero - 0.14),
      c.vertice(linea[i + 1], alero - 0.14),
      c.vertice(linea[i], alero - 0.14),
      canto,
      ABAJO,
    );
    // Remates: los hastiales del faldón en los dos extremos de la línea.
    for (const [fin, j, o, l] of [
      [i === 0, i, r, p],
      [i + 2 === linea.length, i + 1, s, q],
    ] as const)
      if (fin) {
        const u: V3 = [j ? q[0] - p[0] : p[0] - q[0], 0, j ? q[1] - p[1] : p[1] - q[1]];
        m.tri(c.vertice(l, alero), c.vertice(o, alero + subida), c.vertice(mover(j, -fondo), alero), canto, u);
      }
    // Bocas de teja a lo largo del borde.
    const largo = longitud(p, q);
    for (let d = 0.1; d + 0.18 < largo; d += paso) {
      const en = (x: number): Punto => [
        p[0] + ((q[0] - p[0]) * x) / largo + fuera[i][0] * 0.03,
        p[1] + ((q[1] - p[1]) * x) / largo + fuera[i][1] * 0.03,
      ];
      m.quad(
        c.vertice(en(d), alero - 0.05),
        c.vertice(en(d + 0.18), alero - 0.05),
        c.vertice(en(d + 0.18), alero + 0.045),
        c.vertice(en(d), alero + 0.045),
        teja,
        n,
      );
    }
  }
}
