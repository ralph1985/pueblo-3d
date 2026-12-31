import type { Datos, Edificio } from '../../../datos';
import type { Malla } from '../../../mundo/malla';
import { azotea, fachada, faldon, medianeras } from '../fachada';
import { contexto, huellaModelada, lerp, normales, type Punto } from '../primitivas';
import { ficha } from './ficha';

const HUELLA: Punto[] = [
  [-17.3, -180.2],
  [-22.6, -178.9],
  [-20.9, -168.3],
  [-5.6, -170.1],
  [-9.4, -185.3],
  [-18.1, -183.2],
];

const BLANCO = '#eae7de',
  ZOCALO = '#c6c5bd',
  PERSIANA = '#dcdbd3',
  LAMA = '#b3b2aa',
  CANALON = '#d7d9d6';

/** Tres plantas con portón de garaje, dos puertas y persianas blancas. */
export function bloqueBlanco(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, HUELLA);
  if (!p) return false as const;
  const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
    keyof typeof ficha.medidas,
    number
  >;
  const fuera = normales(p);
  const piso = c.suelo(lerp(p[2], p[3], 0.35));
  const alero = piso + v.alero;
  medianeras(m, c, p, alero, BLANCO, [2], ZOCALO);
  azotea(m, c, p, alero - 0.02, '#a8765e');
  faldon(m, c, [p[2], p[3]], [fuera[2]], alero, '#ad6a4c', { canto: '#e4e1d8' });

  const f = fachada(m, c, p[2], p[3], fuera[2], piso);
  f.muro(0, f.largo, v.alero, BLANCO);
  f.muro(0, f.largo, v.zocalo, ZOCALO, 0.02);
  // Portón con sus lamas y la puerta peatonal.
  const pie = c.suelo(f.punto(2.3)) - piso - 0.05;
  f.plano(0.9, 3.7, pie, 2.75, '#dddcd5', 0.05);
  for (let s = 1.1; s < 3.7; s += 0.22) f.plano(s, s + 0.025, pie, 2.75, LAMA, 0.065);
  for (const s of [1.9, 2.8]) f.plano(s, s + 0.04, pie, 2.6, '#77766f', 0.08);
  for (const [s0, s1] of [
    [4.8, 5.9],
    [7.1, 8.1],
  ]) {
    const y = c.suelo(f.punto(s0)) - piso;
    f.plano(s0 - 0.1, s1 + 0.1, y, 2.3, ZOCALO, 0.035);
    f.plano(s0, s1, y, 2.25, '#8d8a7e', 0.05);
    f.reja(s0 + 0.08, s1 - 0.08, y + 0.1, 2.15, 0.065, 0.15, '#d9d8d0');
  }
  for (const [s0, s1] of [
    [7, 8.7],
    [10.2, 11.2],
    [12.4, 13.8],
  ])
    f.ventana(s0, s1, 2.45, 2.95, '#4c565c', CANALON, 0);
  for (const [s0, s1] of [
    [1.7, 3.2],
    [5, 5.6],
    [6.8, 7.7],
    [9.4, 10.3],
    [11.6, 13],
  ]) {
    f.ventana(s0, s1, 3.95, 5.35, PERSIANA, LAMA, 4);
    f.ventana(s0, s1, 6.6, 8, PERSIANA, LAMA, 4);
  }
  f.caja(4.3, 5.2, 4.55, 5.2, 0.05, 0.36, '#cfcfc9');
  // Canalón y bajantes.
  f.caja(0, f.largo, v.alero - 0.22, v.alero - 0.1, 0.28, 0.42, CANALON);
  for (const s of [0.15, f.largo - 0.15]) f.caja(s - 0.06, s + 0.06, 0, v.alero - 0.2, 0.02, 0.14, CANALON);
}
