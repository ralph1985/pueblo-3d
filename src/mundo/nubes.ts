// Nubes: la idea y sus colores, adaptados de la versión 2 de Pueblo 3D, © noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0). Aquí el ruido va en
// una textura pequeña, para que cada píxel del cielo cueste solo dos lecturas.

/** Lado de la textura de ruido. */
export const LADO = 128;

const azarDia = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Cuánto cielo tapan las nubes (de 0,2 a 0,55): siempre lo mismo para el mismo día, sin relación
 * con el tiempo que haga. De un día al siguiente cambia poco a poco, de madrugada.
 */
export function coberturaDia(t: number) {
  const d = t / 86400000 - 1 / 8,
    dia = Math.floor(d),
    paso = Math.min(1, (d - dia) * 24);
  const hoy = azarDia(dia),
    ayer = azarDia(dia - 1);
  return 0.2 + 0.35 * (ayer + (hoy - ayer) * paso);
}

/** Ruido de varias octavas que se repite sin costuras, en bytes. */
export function ruidoNubes() {
  const px = new Uint8Array(LADO * LADO);
  const nudo = (i: number, j: number, n: number) =>
    azarDia((((i % n) + n) % n) * 131.7 + (((j % n) + n) % n) * 17.3 + n);
  const suave = (v: number) => v * v * (3 - 2 * v);
  for (let y = 0; y < LADO; y++)
    for (let x = 0; x < LADO; x++) {
      let v = 0,
        a = 0.5;
      for (let n = 4; n <= 32; n *= 2, a *= 0.5) {
        const u = (x / LADO) * n,
          w = (y / LADO) * n,
          i = Math.floor(u),
          j = Math.floor(w),
          fx = suave(u - i),
          fz = suave(w - j);
        const arriba = nudo(i, j, n) + (nudo(i + 1, j, n) - nudo(i, j, n)) * fx;
        const abajo = nudo(i, j + 1, n) + (nudo(i + 1, j + 1, n) - nudo(i, j + 1, n)) * fx;
        v += a * (arriba + (abajo - arriba) * fz);
      }
      px[y * LADO + x] = Math.round((v / 0.9375) * 255);
    }
  return px;
}
