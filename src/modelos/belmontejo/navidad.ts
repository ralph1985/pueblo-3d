// Decoración de Navidad: es de fantasía, no un dato del pueblo. Iglesia, casa consistorial y plaza; las piezas
// se apoyan en las huellas de los modelos y se omiten si el edificio no está o ha cambiado.
import { christmasTree, garland, hang, lightString, SNOW, star, wreath } from '../../christmas/pieces.ts';
import type { DecorateTown, Decor } from '../../christmas/contract.ts';
import { snowWriting } from '../../christmas/writing.ts';
import { alturaTerreno, type Datos, pares } from '../../datos.ts';
import { transformarEscena } from '../../geografia.ts';
import { alturaFirme } from '../../mundo/calles.ts';
import { alero as aleroDe } from '../../mundo/edificios.ts';
import type { V3 } from '../../mundo/malla.ts';
import type { Pared } from '../../mundo/pared.ts';
import { ficha as fichaConsistorio } from './casa-consistorial/ficha.ts';
import { consistorio } from './casa-consistorial/index.ts';
import { ficha as fichaIglesia } from './iglesia/ficha.ts';
import { iglesia } from './iglesia/index.ts';
import { muro } from './iglesia/muro.ts';
import { techo } from './iglesia/nave.ts';
import type { Inmueble } from './pieza.ts';
import { interpolar, lienzo, type Punto } from './primitivas.ts';
import { cota, REFERENCIA } from './referencia.ts';

/** The footprints of a building if all of them are still where its model expects them. */
function footprints(datos: Datos, building: Inmueble) {
  const toModel = transformarEscena(datos.origen, REFERENCIA);
  const [id] = Object.keys(building.partes);
  const plans = [building.partes[id]].flat().map(({ huella }) => pares(huella));
  const found = Object.keys(building.partes).flatMap((key) => {
    const e = datos.edificios.find((q) => q.id === key);
    return e
      ? [
          pares(e.p).map(([x, z]): Punto => {
            const [u, , v] = toModel([x, 0, z]);
            return [u, v];
          }),
        ]
      : [];
  });
  const same = (plan: Punto[]) =>
    found.some(
      (f) => f.length === plan.length && plan.every(([x, z]) => f.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.45)),
    );
  return plans.every(same) ? plans : undefined;
}

/** Model coordinates (over REFERENCIA) to the scene, and the ground under a model point. */
function frame(datos: Datos) {
  const toScene = transformarEscena(REFERENCIA, datos.origen);
  const ground = ([x, z]: Punto) => {
    const [sx, y, sz] = toScene([x, 0, z]);
    return alturaTerreno(datos, sx, sz) - y;
  };
  return { toScene, ground };
}
type Frame = ReturnType<typeof frame>;

const outward = (p: Pared): [number, number] => [p.nx, p.nz];

function church(d: Decor, { toScene, ground }: Frame, datos: Datos) {
  const plans = footprints(datos, iglesia);
  if (!plans) return;
  const [body, tower] = plans;
  // The doorway wall, as in `nave`: the door is at 70 % of it.
  const p = muro(body[9], body[10]);
  const on = (s: number, y: number, away: number) => toScene(p.en(s, y, away));
  const door = p.L * 0.7;
  const [dx, , dz] = p.en(door, 0, 0);
  const level = ground([dx, dz]);
  wreath(d, on(door, level + 1.7, -0.14), outward(p), 0.46);
  const top = level + fichaIglesia.medidas.altoCimaPortada.valor;
  const arch = [-1.9, 0, 1.9].map((s) => on(door + s, top + 1.6, 0.26));
  for (let i = 0; i + 1 < arch.length; i++) garland(d, hang(arch[i], arch[i + 1], 0.4), { r: 0.12 });
  lightString(d, [on(door - 2.1, top + 1.72, 0.2), on(door + 2.1, top + 1.72, 0.2)], 0.22);

  // Lights and snow along the cornice of the two walls that face the village.
  for (const i of [9, 11]) {
    const a = body[i],
      b = body[i + 1],
      wall = muro(a, b);
    const edge = (t: number, y: number, away: number) =>
      toScene(wall.en(t * wall.L, techo(interpolar(b, a, t)) + y, away));
    const line = Array.from({ length: 13 }, (_, k) => k / 12);
    lightString(
      d,
      line.map((t) => edge(t, -0.3, 0.17)),
      0.4,
    );
    for (let k = 0; k + 1 < line.length; k++)
      d.m.quad(
        edge(line[k], 0.03, 0),
        edge(line[k + 1], 0.03, 0),
        edge(line[k + 1], 0.01, 0.16),
        edge(line[k], 0.01, 0.16),
        SNOW,
        [0, 1, 0],
      );
  }
  // A star over the rod of the tower, facing the square.
  const middle = interpolar(interpolar(tower[0], tower[2], 0.5), interpolar(tower[1], tower[3], 0.5), 0.5);
  const y = cota(fichaIglesia.medidas.cotaCumbreraTorre.valor) + fichaIglesia.medidas.altoVarilla.valor + 0.5;
  star(d, toScene([middle[0], y, middle[1]]), [0.87, 0.49], 0.6);
}

function townHall(d: Decor, { toScene }: Frame, datos: Datos) {
  const plans = footprints(datos, consistorio);
  if (!plans) return;
  const [, b, c] = plans[0];
  const front = lienzo(b, c);
  const m = fichaConsistorio.medidas;
  const sidewalk = cota(m.cotaAcera.valor),
    eaves = cota(m.cotaAlero.valor);
  /** `x` from the left, as in the model; `y` over the sidewalk. */
  const on = (x: number, y: number, away: number) => toScene(front.p.en(front.s(x), sidewalk + y, away));
  const swag = (a: number, z: number, y: number, away: number, sag: number) =>
    garland(d, hang(on(a, y, away), on(z, y, away), sag), { r: 0.08, bulbs: 0.22 });

  wreath(d, on(4.37, 1.55, -0.22), outward(front.p), 0.42);
  // Under the balconies, clear of the flags.
  for (const [x0, x1] of [
    [3.5, 5.92],
    [7.55, 9.85],
  ]) {
    const half = (x0 + x1) / 2;
    swag(x0, half, 3.78, 0.54, 0.2);
    swag(half, x1, 3.78, 0.54, 0.2);
  }
  for (const x of [1.4, 7]) wreath(d, on(x, 4.9, 0.01), outward(front.p), 0.4);
  const under = (x: number) => toScene(front.p.en(front.s(x), eaves - 0.2, 0.1));
  lightString(d, [under(0.1), under(front.p.L - 0.1)], 0.3);

  // The side of the clinic: a swag under each of its three balconies.
  const side = lienzo(c, plans[0][3]);
  for (const x of [8.5, 10.9, 13.3]) {
    const at = (s: number) => toScene(side.p.en(side.s(s), sidewalk + 3.78, 0.46));
    garland(d, hang(at(x - 0.65), at(x + 0.65), 0.2), { r: 0.07, bulbs: 0.22 });
  }
}

/** Top of the nearest wall to a point, if there is a building there tall enough to hold a string. */
function onWall(datos: Datos, [tx, tz]: Punto): V3 | undefined {
  let best: { away: number; at: V3 } | undefined;
  for (const e of datos.edificios) {
    const p = pares(e.p);
    p.forEach(([ax, az], i) => {
      const [bx, bz] = p[(i + 1) % p.length];
      const t = Math.max(
        0,
        Math.min(1, ((tx - ax) * (bx - ax) + (tz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)),
      );
      const x = ax + (bx - ax) * t,
        z = az + (bz - az) * t,
        away = Math.hypot(x - tx, z - tz);
      if (away > 1.2 || (best && away >= best.away)) return;
      const y = (e.rasgos?.alero ?? e.h1 + aleroDe(e)) - 0.3;
      if (y - alturaTerreno(datos, x, z) >= 4.6) best = { away, at: [x, y, z] };
    });
  }
  return best?.at;
}

/** Height of the surface of the square: the terrain, or the paving of a street over it. */
function paving(datos: Datos, x: number, z: number) {
  let over = 0;
  for (const c of datos.calles)
    for (let k = 0; k + 5 < c.p.length; k += 3) {
      const ax = c.p[k],
        az = c.p[k + 2],
        bx = c.p[k + 3],
        bz = c.p[k + 5];
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)),
      );
      if (Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < c.ancho / 2)
        over = Math.max(over, alturaFirme(c));
    }
  return alturaTerreno(datos, x, z) + over;
}

function square(d: Decor, datos: Datos) {
  // Ahead of the starting point, which faces north-northwest.
  christmasTree(d, [46.2, paving(datos, 46.2, -27), -27], 7.4, [0.37, 0.93]);
  for (const [a, b, sag] of [
    [[38.8, -28.2], [59.2, -33.2], 0.4],
    [[35.6, -19.6], [70.8, -24.8], 0.9],
    [[33.2, -14.9], [51.8, 7.9], 0.9],
  ] as const) {
    const from = onWall(datos, [...a]),
      to = onWall(datos, [...b]);
    if (from && to) lightString(d, hang(from, to, sag, 20), 0.45);
  }
}

const decorate: DecorateTown = (decor, datos) => {
  const f = frame(datos);
  church(decor, f, datos);
  townHall(decor, f, datos);
  square(decor, datos);
  // On the ground ahead of the starting point, clear of the street, whose step would break the letters, and of the garden wall.
  snowWriting(decor, `feliz ${decor.year}`, [50, -19.4], [0.93, -0.37], 0.85, (x, z) => paving(datos, x, z));
};

export default decorate;
