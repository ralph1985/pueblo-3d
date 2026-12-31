import type { Datos, Edificio } from '../../../datos';
import type { Malla } from '../../../mundo/malla';
import { azotea, fachada, medianeras } from '../fachada';
import { ARRIBA, contexto, huellaModelada, normales, type Punto } from '../primitivas';
import { ficha } from './ficha';

const HUELLAS: Record<string, Punto[]> = {
  '4421002VK3242S_part4': [
    [55.9, -76.5],
    [56.7, -84.7],
    [53.2, -84.5],
    [54.4, -76.3],
  ],
  '4421002VK3242S_part5': [
    [57.5, -92.2],
    [52.2, -91.8],
    [53.2, -84.5],
    [56.7, -84.7],
  ],
};

const VERDE = '#457540',
  VERDE_OSCURO = '#4f7d47',
  BLANCO = '#eeece6',
  INTERIOR = '#b9ad9b',
  PERSIANA = '#d9c79c',
  LAMA = '#bfa97c',
  LADRILLO = '#a8624c',
  PIEDRA = '#b3a084',
  HIERRO = '#2c2b2c';

/** Fachada a la calle en dos tramos, con dos vanos cada uno: soportal, planta saliente y terraza. */
export function edificioArcos(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const huella = HUELLAS[parte.id];
  const p = huella && huellaModelada(c, parte, huella);
  if (!p) return false as const;
  const norte = parte.id === ficha.partes[1];
  const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
    keyof typeof ficha.medidas,
    number
  >;
  // El mismo umbral para las dos partes, para que las líneas casen.
  const piso = c.suelo([56.7, -84.7]);
  const calle = norte ? 3 : 0;
  const a = p[calle],
    b = p[(calle + 1) % 4];
  const f = fachada(m, c, a, b, normales(p)[calle], piso);
  const fondo = -v.fondoSoportal;
  const { soportal, plantaMedia: media, alero } = v;

  medianeras(m, c, p, piso + alero, norte ? PIEDRA : BLANCO, [calle]);
  azotea(m, c, p, piso + alero - 0.02, '#a9a49b');

  // Soportal: fondo, suelo, techo, arcos sobre pilares verdes y verja.
  f.muro(0, f.largo, soportal, INTERIOR, fondo);
  for (const [y, color] of [
    [0.08, '#a58a72'],
    [soportal, '#d9d5cc'],
  ] as const)
    f.libre(
      [
        [0, y, fondo],
        [f.largo, y, fondo],
        [f.largo, y, 0],
        [0, y, 0],
      ],
      color,
      [0, y > 1 ? -1 : 1, 0],
    );
  f.muro(0, f.largo, 0.1, VERDE, 0.01);
  const vano = f.largo / 2;
  for (let i = 0; i < 2; i++) {
    const s0 = i * vano,
      s1 = s0 + vano;
    const [h0, h1] = [s0 + 0.3, s1 - 0.3];
    f.enjuta(h0, h1, 1.85, 1.05, soportal, BLANCO);
    f.plano(s0, h0, 1.85, soportal, BLANCO);
    f.plano(h1, s1, 1.85, soportal, BLANCO);
    f.reja(h0, h1, 0.1, 1.45, -0.04, 0.2, HIERRO);
    f.plano(s0 + 0.9, s0 + 1.9, 0.1, 2.2, '#4d423a', fondo + 0.03);

    // Planta media: cajón saliente con persiana doble.
    f.caja(s0 + 0.14, s1 - 0.14, soportal, media, 0, 0.45, VERDE);
    const [w0, w1] = [s0 + 0.75, s1 - 0.75];
    f.ventana(w0, w1, soportal + 0.95, media - 0.45, PERSIANA, LAMA, 6, 0.45);
    f.plano((w0 + w1) / 2 - 0.02, (w0 + w1) / 2 + 0.02, soportal + 0.95, media - 0.45, LAMA, 0.52);

    // Terraza: repisa verde, balaustrada blanca y arcos retranqueados.
    f.caja(s0 + 0.14, s1 - 0.14, media, media + 0.4, 0, 0.55, VERDE);
    for (let s = s0 + 0.35; s < s1 - 0.25; s += 0.32)
      f.plano(s - 0.05, s + 0.05, media + 0.4, media + 1.2, BLANCO, 0.44);
    f.caja(s0 + 0.14, s1 - 0.14, media + 1.2, media + 1.34, 0.32, 0.55, BLANCO);
    const atras = -0.55;
    f.arco(h0 + 0.25, h1 - 0.25, media, alero - 1.55, 0.95, '#6c5f52', atras + 0.02);
    f.enjuta(h0 + 0.25, h1 - 0.25, alero - 1.55, 0.95, alero, BLANCO, atras + 0.03);
    f.plano(s0, h0 + 0.25, media, alero, BLANCO, atras + 0.03);
    f.plano(h1 - 0.25, s1, media, alero, BLANCO, atras + 0.03);

    // Alero verde inclinado sobre cada vano.
    const [e0, e1] = [s0 + 0.12, s1 - 0.12];
    f.libre(
      [
        [e0, alero, atras],
        [e1, alero, atras],
        [e1, alero - 0.05, 0.75],
        [e0, alero - 0.05, 0.75],
      ],
      VERDE_OSCURO,
      ARRIBA,
    );
    f.plano(e0, e1, alero - 0.5, alero - 0.05, VERDE, 0.75);
    f.libre(
      [
        [e0, alero - 0.5, atras],
        [e1, alero - 0.5, atras],
        [e1, alero - 0.5, 0.75],
        [e0, alero - 0.5, 0.75],
      ],
      VERDE,
      [0, -1, 0],
    );
    for (const [s, k] of [
      [e0, -1],
      [e1, 1],
    ])
      f.libre(
        [
          [s, alero - 0.5, atras],
          [s, alero - 0.5, 0.75],
          [s, alero - 0.05, 0.75],
          [s, alero, atras],
        ],
        VERDE,
        [f.u[0] * k, 0, f.u[2] * k],
      );
  }
  // Pilares corridos en los bordes de vano.
  for (const s of [0.13, vano, f.largo - 0.13]) f.caja(s - 0.13, s + 0.13, -0.5, alero - 0.5, -0.1, 0.1, VERDE);

  if (!norte) return;
  // Rótulo en blanco, en banderola.
  for (const k of [-1, 1]) {
    const s = vano + 0.1 + k * 0.05;
    f.libre(
      [
        [s, soportal + 0.9, 0.62],
        [s, soportal + 0.9, 1.42],
        [s, soportal + 2.25, 1.42],
        [s, soportal + 2.25, 0.62],
      ],
      '#f4f3ee',
      [f.u[0] * k, 0, f.u[2] * k],
    );
  }
  // Medianera norte vista: mampostería abajo y ladrillo arriba, con el hastial hacia atrás.
  const lado = fachada(m, c, p[0], p[1], normales(p)[0], piso);
  lado.plano(0, lado.largo, alero - 1.6, alero, LADRILLO, 0.02);
  lado.libre(
    [
      [0.1, alero, 0.02],
      [lado.largo, alero, 0.02],
      [lado.largo, alero + 1.4, 0.02],
      [lado.largo * 0.55, alero + 1, 0.02],
    ],
    LADRILLO,
  );
}
