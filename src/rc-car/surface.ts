/**
 * Altura sobre la que ruedan las ruedas. El firme de las calles se dibuja entre 9 y 19 cm por encima
 * del terreno y las aceras a 17: sin sumarlos, un coche a escala iría enterrado hasta el eje.
 *
 * Sale de los mismos triángulos que se dibujan, pasados a una rejilla de cuánto sobresalen del
 * terreno. Solo ocupa las teselas pisadas y consultarla cuesta lo mismo haya las calles que haya.
 */
const CELL = 0.25,
  /** Celdas por lado de tesela. */
  TILE = 32,
  /** Ancho de la rampa del borde, para que entrar en la calle no sea un bordillo. */
  EDGE = 0.3,
  /** Metros por unidad de la rejilla (un byte: hasta 63 cm). */
  UNIT = 0.0025;
const key = (i: number, j: number) => (i + 32768) * 65536 + (j + 32768);

/**
 * `meshes`: posiciones de triángulos sin índices (x, y, z por vértice). Aquí solo se reparten por
 * teselas; cada una se calcula la primera vez que se pisa, así que montar la superficie no se nota.
 */
export function createDriveSurface(meshes: Iterable<ArrayLike<number>>, ground: (x: number, z: number) => number) {
  const list = [...meshes];
  /** Por tesela, pares (malla, primer número del triángulo). */
  const bins = new Map<number, number[]>();
  const size = CELL * TILE;
  list.forEach((p, m) => {
    for (let t = 0; t + 8 < p.length; t += 9) {
      const x0 = Math.min(p[t], p[t + 3], p[t + 6]) - EDGE,
        x1 = Math.max(p[t], p[t + 3], p[t + 6]) + EDGE,
        z0 = Math.min(p[t + 2], p[t + 5], p[t + 8]) - EDGE,
        z1 = Math.max(p[t + 2], p[t + 5], p[t + 8]) + EDGE;
      for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++)
        for (let j = Math.floor(z0 / size); j <= Math.floor(z1 / size); j++) {
          const bin = bins.get(key(i, j));
          if (bin) bin.push(m, t);
          else bins.set(key(i, j), [m, t]);
        }
    }
  });

  const tiles = new Map<number, Uint8Array>();
  function build(ti: number, tj: number, bin: number[]) {
    const tile = new Uint8Array(TILE * TILE);
    for (let n = 0; n < bin.length; n += 2) {
      const p = list[bin[n]],
        t = bin[n + 1];
      const ax = p[t],
        az = p[t + 2],
        bx = p[t + 3] - ax,
        bz = p[t + 5] - az,
        cx = p[t + 6] - ax,
        cz = p[t + 8] - az;
      const area = bx * cz - bz * cx;
      // Los cantos verticales no tienen planta: no son piso.
      if (Math.abs(area) < 1e-4) continue;
      const i0 = Math.max(ti * TILE, Math.floor((ax + Math.min(0, bx, cx) - EDGE) / CELL)),
        i1 = Math.min(ti * TILE + TILE - 1, Math.floor((ax + Math.max(0, bx, cx) + EDGE) / CELL)),
        j0 = Math.max(tj * TILE, Math.floor((az + Math.min(0, bz, cz) - EDGE) / CELL)),
        j1 = Math.min(tj * TILE + TILE - 1, Math.floor((az + Math.max(0, bz, cz) + EDGE) / CELL));
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          // Las muestras van en los nudos de la rejilla.
          const x = i * CELL - ax,
            z = j * CELL - az;
          let u = (x * cz - z * cx) / area,
            v = (bx * z - bz * x) / area,
            distance = 0;
          if (u < 0 || v < 0 || u + v > 1) {
            // Fuera: el punto más cercano del borde.
            distance = Infinity;
            for (let e = 0; e < 3; e++) {
              const sx = e === 1 ? bx : 0,
                sz = e === 1 ? bz : 0,
                ex = (e === 0 ? bx : cx) - sx,
                ez = (e === 0 ? bz : cz) - sz;
              const s = Math.max(0, Math.min(1, ((x - sx) * ex + (z - sz) * ez) / (ex * ex + ez * ez || 1)));
              const d = Math.hypot(x - sx - ex * s, z - sz - ez * s);
              if (d >= distance) continue;
              distance = d;
              u = e === 0 ? s : e === 1 ? 1 - s : 0;
              v = e === 0 ? 0 : s;
            }
            if (distance >= EDGE) continue;
          }
          const y = p[t + 1] + (p[t + 4] - p[t + 1]) * u + (p[t + 7] - p[t + 1]) * v;
          const lift = (y - ground(ax + bx * u + cx * v, az + bz * u + cz * v)) * (1 - distance / EDGE);
          const value = Math.min(255, Math.round(lift / UNIT)),
            at = (j - tj * TILE) * TILE + (i - ti * TILE);
          if (value > tile[at]) tile[at] = value;
        }
    }
    return tile;
  }

  const sample = (i: number, j: number) => {
    const ti = Math.floor(i / TILE),
      tj = Math.floor(j / TILE),
      k = key(ti, tj);
    let tile = tiles.get(k);
    if (!tile) {
      const bin = bins.get(k);
      if (!bin) return 0;
      tiles.set(k, (tile = build(ti, tj, bin)));
    }
    return tile[(j - tj * TILE) * TILE + (i - ti * TILE)];
  };
  return (x: number, z: number) => {
    const u = x / CELL,
      w = z / CELL,
      i = Math.floor(u),
      j = Math.floor(w),
      fx = u - i,
      fz = w - j;
    const lift =
      (sample(i, j) * (1 - fx) + sample(i + 1, j) * fx) * (1 - fz) +
      (sample(i, j + 1) * (1 - fx) + sample(i + 1, j + 1) * fx) * fz;
    return ground(x, z) + lift * UNIT;
  };
}

/**
 * Fuera del casco el terreno sale de otra rejilla, más basta, y en la junta queda un escalón de hasta
 * unos 30 cm que a pie no se nota y al coche lo para. Aquí se convierte en una rampa de `2 * half`.
 */
export function smoothSeam(
  ground: (x: number, z: number) => number,
  { x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number },
  half = 1,
) {
  const near = (v: number, a: number, b: number) => (Math.abs(v - a) < half ? a : Math.abs(v - b) < half ? b : null);
  const blend = (v: number, edge: number, at: (v: number) => number) => {
    const t = (v - edge + half) / (2 * half);
    return at(edge - half) * (1 - t) + at(edge + half) * t;
  };
  return (x: number, z: number) => {
    const ex = near(x, x0, x1),
      ez = near(z, z0, z1);
    if (ex === null && ez === null) return ground(x, z);
    const alongX = (px: number, pz: number) => (ex === null ? ground(px, pz) : blend(px, ex, (v) => ground(v, pz)));
    return ez === null ? alongX(x, z) : blend(z, ez, (v) => alongX(x, v));
  };
}
