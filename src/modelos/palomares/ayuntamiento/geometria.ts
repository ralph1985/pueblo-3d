import { alturaTerreno } from '../../../datos';
import { transformarEscena } from '../../../geografia';
import type { Malla, V3 } from '../../../mundo/malla';
import { ficha } from './ficha';

// Alzado simplificado hacia la plaza, situado sobre la arista catastral.
export function fachadaAyuntamiento(m: Malla, datos: Parameters<typeof alturaTerreno>[0]) {
  const edificio = datos.edificios.find((e) => e.id === ficha.partes[0]);
  if (!edificio) return;
  const trasladar = transformarEscena(ficha.origen, datos.origen);
  const a = trasladar([-45.8, 0, -56.7]);
  const b = trasladar([-20.8, 0, -69.0]);
  const dx = b[0] - a[0],
    dz = b[2] - a[2],
    longitud = Math.hypot(dx, dz);
  const nx = -dz / longitud,
    nz = dx / longitud;
  const base = edificio.h1;
  const { alturaFachada, alturaTorre, alturaCumbreTorre, alturaMastil } = ficha.medidas;
  const alero = alturaTorre.valor,
    cumbre = alturaCumbreTorre.valor,
    fachada = alturaFachada.valor;
  const p = (t: number, y: number, profundidad = 0.08): V3 => [
    a[0] + dx * t + nx * profundidad,
    base + y,
    a[2] + dz * t + nz * profundidad,
  ];
  const plano = (t0: number, t1: number, y0: number, y1: number, color: string, profundidad = 0.08) =>
    m.quad(p(t0, y0, profundidad), p(t1, y0, profundidad), p(t1, y1, profundidad), p(t0, y1, profundidad), color, [
      nx,
      0,
      nz,
    ]);
  plano(0, 1, 0, fachada, '#eeeae1');
  plano(0, 1, 0, 0.7, '#c7b9a7', 0.1);
  for (const t of [0.09, 0.23, 0.37, 0.53, 0.68, 0.83, 0.94]) {
    plano(t - 0.022, t + 0.022, 1.05, 2.4, '#844d51', 0.12);
    plano(t - 0.022, t + 0.022, 3.8, 5.55, '#93545a', 0.12);
    plano(t - 0.025, t + 0.025, 3.8, 3.88, '#504b46', 0.14);
    plano(t - 0.025, t + 0.025, 4.55, 4.62, '#504b46', 0.14);
    for (const d of [-0.02, 0, 0.02]) plano(t + d - 0.002, t + d + 0.002, 3.8, 4.62, '#504b46', 0.15);
  }
  // Torre del reloj, proporciones aproximadas a partir de las vistas de calle.
  const t0 = 0.78,
    t1 = 0.99;
  const atras = -4.5;
  plano(t0, t1, fachada, alero, '#eeeae1', 0.1);
  m.quad(p(t0, fachada, atras), p(t0, fachada, 0.1), p(t0, alero, 0.1), p(t0, alero, atras), '#e2ded5', [-dx, 0, -dz]);
  m.quad(p(t1, fachada, 0.1), p(t1, fachada, atras), p(t1, alero, atras), p(t1, alero, 0.1), '#e2ded5', [dx, 0, dz]);
  m.quad(
    p(t0, alero, 0.1),
    p(t1, alero, 0.1),
    p((t0 + t1) / 2, cumbre, -2.2),
    p(t0, alero, atras),
    '#a77b60',
    [0, 1, 0],
  );
  m.tri(p(t1, alero, 0.1), p(t1, alero, atras), p((t0 + t1) / 2, cumbre, -2.2), '#a77b60', [0, 1, 0]);
  plano(0.84, 0.93, 7.8, 9.2, '#f8f6ef', 0.13);
  plano(0.883, 0.887, 8.05, 9.0, '#4e4b46', 0.15);
  plano(0.885, 0.914, 8.47, 8.52, '#4e4b46', 0.16);
  // Mástil y dos altavoces visibles sobre el tejado.
  const mastil = (t: number, y: number, profundidad: number) => p(t, y, profundidad);
  m.quad(
    mastil(0.883, 10.05, -2.2),
    mastil(0.887, 10.05, -2.2),
    mastil(0.887, alturaMastil.valor, -2.2),
    mastil(0.883, alturaMastil.valor, -2.2),
    '#575754',
    [nx, 0, nz],
  );
  m.quad(
    mastil(0.83, 10.8, -2.2),
    mastil(0.885, 10.8, -2.2),
    mastil(0.885, 11.12, -2.2),
    mastil(0.83, 11.12, -2.2),
    '#676966',
    [nx, 0, nz],
  );
  m.quad(
    mastil(0.885, 10.8, -2.2),
    mastil(0.94, 10.8, -2.2),
    mastil(0.94, 11.12, -2.2),
    mastil(0.885, 11.12, -2.2),
    '#676966',
    [nx, 0, nz],
  );
}
