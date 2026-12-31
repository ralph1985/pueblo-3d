import type { Datos, Edificio } from '../../../datos';
import type { Malla } from '../../../mundo/malla';
import { bola } from '../../../mundo/piezas';
import { azotea, fachada, faldon, medianeras } from '../fachada';
import { ARRIBA, contexto, huellaModelada, longitud, normales, type Punto } from '../primitivas';
import { ficha } from './ficha';

const [CHAFLAN, SUR] = ficha.partes;
const HUELLAS: Record<string, Punto[]> = {
  [CHAFLAN]: [
    [85, -142.2],
    [81, -143.1],
    [78.7, -134.7],
    [82.1, -132],
    [82.8, -131.9],
  ],
  [SUR]: [
    [90.8, -137.5],
    [88, -138.1],
    [89.7, -145.6],
    [84.5, -146.8],
    [83.3, -142.6],
    [85, -142.2],
    [82.8, -131.9],
    [89.5, -131.2],
  ],
};

const BLANCO = '#e9e8e2',
  MARRON = '#5b3a30',
  TOLDO = '#63372b',
  PIEDRA = '#c2b59d',
  TEJA = '#a9533a',
  CANES = '#41302a';

/** Casa blanca en chaflán: huecos en arco rebajado, toldillos, balcón con balaustres de piedra y alero de canes. */
export function esquinaFarmacia(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const huella = HUELLAS[parte.id];
  const p = huella && huellaModelada(c, parte, huella);
  if (!p) return false as const;
  const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
    keyof typeof ficha.medidas,
    number
  >;
  const piso = c.suelo([80.4, -133.3]); // umbral de la puerta del chaflán
  const alero = piso + v.alero;
  const fuera = normales(p);
  const chaflan = parte.id === CHAFLAN;
  const calle = chaflan ? [1, 2, 3] : [6];
  medianeras(m, c, p, alero, BLANCO, calle);
  azotea(m, c, p, alero - 0.02, '#a8705a');
  const linea = chaflan ? [p[1], p[2], p[3], p[4]] : [p[6], p[7]];
  faldon(
    m,
    c,
    linea,
    calle.map((i) => fuera[i]),
    alero,
    TEJA,
    { vuelo: 0.55, canto: CANES },
  );

  const caraCalle = (i: number) => {
    const f = fachada(m, c, p[i], p[(i + 1) % p.length], fuera[i], piso);
    f.muro(0, f.largo, v.alero, BLANCO);
    f.muro(0, f.largo, 0.35, '#b4b1a6', 0.015);
    // Canes bajo el alero.
    for (let s = 0.2; s < f.largo - 0.1; s += 0.55) f.caja(s, s + 0.11, v.alero - 0.3, v.alero - 0.14, 0, 0.3, CANES);
    return f;
  };
  type Cara = ReturnType<typeof caraCalle>;
  const toldo = (f: Cara, a: number, b: number, y: number) => {
    f.libre(
      [
        [a, y, 0.04],
        [b, y, 0.04],
        [b, y - 0.35, 0.55],
        [a, y - 0.35, 0.55],
      ],
      TOLDO,
      ARRIBA,
    );
    f.plano(a, b, y - 0.5, y - 0.35, TOLDO, 0.55);
    for (const [s, k] of [
      [a, -1],
      [b, 1],
    ])
      f.libre(
        [
          [s, y - 0.8, 0.04],
          [s, y - 0.5, 0.55],
          [s, y - 0.35, 0.55],
          [s, y, 0.04],
        ],
        TOLDO,
        [f.u[0] * k, 0, f.u[2] * k],
      );
  };
  const hueco = (f: Cara, s: number) => {
    const [a, b] = [s - 0.62, s + 0.62];
    // Planta baja: arco rebajado con reja.
    f.arco(a, b, 0.95, 2.45, 0.3, MARRON, 0.03);
    f.caja(a - 0.08, b + 0.08, 0.83, 0.95, 0, 0.12, PIEDRA);
    f.reja(a - 0.06, b + 0.06, 0.92, 2.6, 0.16, 0.16);
    // Planta alta: arco y toldillo recogido.
    f.arco(a + 0.05, b - 0.05, 4.05, 5.55, 0.28, MARRON, 0.03);
    f.caja(a, b, 3.95, 4.05, 0, 0.12, PIEDRA);
    toldo(f, a - 0.12, b + 0.12, 5.95);
  };

  if (!chaflan) {
    const f = caraCalle(6);
    for (const s of [1.6, 4.8]) hueco(f, s);
    return;
  }
  const oeste = caraCalle(1);
  for (const s of [2.6, 6.4]) hueco(oeste, s);
  oeste.caja(3.9, 4.75, 2.9, 3.5, 0.02, 0.32, '#dedfdb');
  oeste.arco(4.3, 4.68, 3.18, 3.22, 0.2, '#85888a', 0.335);
  caraCalle(3);

  const f = caraCalle(2);
  const sm = f.largo / 2 + 0.25;
  // Puerta con persiana metálica.
  f.plano(sm - 1.05, sm + 1.05, 0.02, 2.95, PIEDRA, 0.03);
  f.plano(sm - 0.95, sm + 0.95, 0.05, 2.85, '#3d3f3e', 0.045);
  f.reja(sm - 0.9, sm + 0.9, 0.1, 2.8, 0.06, 0.22, '#8b8d89');
  // Balcón: losa de piedra, pilastras rematadas en bola y barandilla.
  const y = v.balcon;
  f.arco(sm - 1.05, sm + 1.05, y, 5.65, 0.4, MARRON, 0.035);
  toldo(f, sm - 1.4, sm + 1.4, 6.55);
  const [a, b] = [sm - 1.6, Math.min(sm + 1.6, longitud(p[2], p[3]) - 0.1)];
  f.balcon(a, b, y, 0.65, PIEDRA, 1);
  for (const s of [a + 0.12, b - 0.12]) {
    f.caja(s - 0.14, s + 0.14, y, y + 1.15, 0.45, 0.72, PIEDRA);
    const [x, alto, z] = f.v(s, y + 1.3, 0.585);
    bola(m, x, alto, z, 0.14, PIEDRA);
  }
  // Cruz verde sin texto.
  f.caja(0.22, 0.46, 2.75, 3.55, 0.05, 0.14, '#2f9b5d');
  f.caja(-0.06, 0.74, 3.03, 3.27, 0.06, 0.15, '#2f9b5d');
}
