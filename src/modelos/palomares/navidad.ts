// Decoración de Navidad: es de fantasía, no un dato del pueblo. Coordenadas sobre REFERENCIA, como los modelos,
// y cada pieza se omite si no encuentra dónde apoyarse.
import { christmasTree, dressTree, garland, hang, lightString, SNOW, star, wreath } from '../../christmas/pieces.ts';
import type { DecorateTown, Decor } from '../../christmas/contract.ts';
import { snowWriting } from '../../christmas/writing.ts';
import { alturaTerreno, azar, type Datos, pares } from '../../datos.ts';
import { transformarEscena } from '../../geografia.ts';
import { alero as aleroDe } from '../../mundo/edificios.ts';
import { Malla, type V3 } from '../../mundo/malla.ts';
import { prisma } from '../../mundo/piezas.ts';
import { HUELLA as AYUNTAMIENTO } from './ayuntamiento/geometria.ts';
import { ficha as fichaAyuntamiento } from './ayuntamiento/ficha.ts';
import { HUELLA as ERMITA } from './ermita/geometria.ts';
import { ficha as fichaErmita } from './ermita/ficha.ts';
import { fachada } from './fachada.ts';
import { ficha as fichaFuente } from './fuente/ficha.ts';
import { CUERPO } from './iglesia/geometria.ts';
import { ficha as fichaIglesia } from './iglesia/ficha.ts';
import { local, vertice as enIglesia } from './iglesia/piezas.ts';
import { CENTRO_PORTADA, fachadaSur } from './iglesia/portada.ts';
import { ARBOLES_JARDIN, CERCA, CRUZ, CRUZ_EJE } from './parques/geometria.ts';
import { perenne } from './parques/piezas.ts';
import { cara, contexto, type Contexto, huellaModelada, lerp, longitud, normales, type Punto } from './primitivas.ts';

/** Garland hanging in festoons between consecutive points. */
function festoons(d: Decor, points: V3[], sag: number, r = 0.09, bulbs = 0.3) {
  for (let i = 0; i + 1 < points.length; i++) garland(d, hang(points[i], points[i + 1], sag), { r, bulbs });
}

/** Distance from the axis to the foliage of a mesh, at height `y` and angle `angle`. */
function foliageRadius(mesh: Malla, [x, , z]: V3, y: number, angle: number) {
  const dir: V3 = [Math.cos(angle), 0, Math.sin(angle)];
  const p = mesh.pos;
  let far = 0;
  for (let i = 0; i < p.length; i += 9) {
    if (Math.min(p[i + 1], p[i + 4], p[i + 7]) > y || Math.max(p[i + 1], p[i + 4], p[i + 7]) < y) continue;
    const e = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]],
      f = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]],
      h = [dir[1] * f[2] - dir[2] * f[1], dir[2] * f[0] - dir[0] * f[2], dir[0] * f[1] - dir[1] * f[0]],
      det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
    if (Math.abs(det) < 1e-9) continue;
    const s = [x - p[i], y - p[i + 1], z - p[i + 2]],
      u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det,
      q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]],
      v = (dir[0] * q[0] + dir[1] * q[1] + dir[2] * q[2]) / det;
    if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    far = Math.max(far, (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det);
  }
  return far;
}

/** Snow on a canopy: the tip, above a ragged line, and loose flakes further down. A few centimeters out. */
function snowCap(d: Decor, mesh: Malla, [x, y, z]: V3, height: number) {
  const p = mesh.pos;
  const level = (v: V3) => v[1] - y - height * (0.78 + 0.12 * azar(v[0] * 9.1 + v[2] * 5.7));
  const out = (v: V3): V3 => {
    const l = Math.hypot(v[0] - x, v[2] - z);
    return l < 0.01
      ? [v[0], v[1] + 0.05, v[2]]
      : [v[0] + ((v[0] - x) / l) * 0.04, v[1], v[2] + ((v[2] - z) / l) * 0.04];
  };
  for (let i = 0; i < p.length; i += 9) {
    const t = [0, 3, 6].map((k): V3 => [p[i + k], p[i + k + 1], p[i + k + 2]]);
    const kept = t.flatMap((a, k) => {
      const b = t[(k + 1) % 3],
        la = level(a),
        lb = level(b);
      const cut: V3[] = la * lb < 0 ? [a.map((q, n) => q + ((b[n] - q) * la) / (la - lb)) as unknown as V3] : [];
      return la >= 0 ? [a, ...cut] : cut;
    });
    const middle: V3 = [(t[0][0] + t[1][0] + t[2][0]) / 3 - x, 0.3, (t[0][2] + t[1][2] + t[2][2]) / 3 - z];
    for (let k = 1; k + 1 < kept.length; k++) d.m.tri(out(kept[0]), out(kept[k]), out(kept[k + 1]), SNOW, middle);
    // Flakes: small triangles inside the facet, more of them higher up.
    for (let f = 0; f < 26; f++) {
      let u = azar(i + f * 3.7),
        v = azar(i * 1.3 + f * 7.1);
      if (u + v > 1) [u, v] = [1 - u, 1 - v];
      const at = t[0].map((q, n) => q + (t[1][n] - q) * u + (t[2][n] - q) * v) as unknown as V3;
      const share = (at[1] - y) / height;
      if (level(at) >= 0 || azar(i * 2.9 + f) > (share - 0.4) * 2.2) continue;
      const toward = (to: V3, by: number) => {
        const l = Math.hypot(to[0] - at[0], to[1] - at[1], to[2] - at[2]) || 1;
        return out(at.map((q, n) => q + ((to[n] - q) * Math.min(by, l)) / l) as unknown as V3);
      };
      const size = 0.07 + 0.12 * azar(i + f * 1.9);
      d.m.tri(toward(t[0], size), toward(t[1], size), toward(t[2], size), SNOW, middle);
    }
  }
}

function churchGarden(d: Decor, c: Contexto) {
  for (const [p, height, radius, color] of ARBOLES_JARDIN) {
    const canopy = new Malla();
    perenne({ m: canopy, c, segmentos: [], plantas: [] }, p, height, radius, color);
    const base = c.vertice(p, c.suelo(p));
    const at = (h: number, a: number) => foliageRadius(canopy, base, base[1] + h, a);
    // The baubles hang some 40 cm below the string, where the canopy is wider.
    dressTree(d, base, { from: 1.15, to: height * 0.9, turns: height * 0.43, every: 0.3 }, (h, a) =>
      Math.max(at(h, a), at(h - 0.45, a) + 0.04),
    );
    snowCap(d, canopy, base, height);
  }

  // Festoons outside the railing and snow on the wall, all around.
  const out = normales(CERCA);
  const corner = (i: number, away: number): Punto => {
    const a = out[(i + CERCA.length - 1) % CERCA.length],
      b = out[i % CERCA.length],
      k = away / (1 + a[0] * b[0] + a[1] * b[1]);
    const [x, z] = CERCA[i % CERCA.length];
    return [x + (a[0] + b[0]) * k, z + (a[1] + b[1]) * k];
  };
  CERCA.forEach((a, i) => {
    const b = CERCA[(i + 1) % CERCA.length];
    const p = corner(i, 0.13),
      q = corner(i + 1, 0.13);
    const spans = Math.max(1, Math.round(longitud(p, q) / 1.6));
    festoons(
      d,
      Array.from({ length: spans + 1 }, (_, k) => {
        const at = lerp(p, q, k / spans);
        return c.vertice(at, c.suelo(at) + 1.43);
      }),
      0.3,
    );
    // The gate has no wall. The wall follows the ground in the same stretches as `banda`.
    if (i === CERCA.length - 1) return;
    const n = Math.max(1, Math.ceil(longitud(a, b) / 3));
    for (let k = 0; k < n; k++) {
      const from = lerp(a, b, k / n),
        to = lerp(a, b, (k + 1) / n);
      const v = (at: Punto, side: number) =>
        c.vertice([at[0] + out[i][0] * side, at[1] + out[i][1] * side], c.suelo(at) + 0.775);
      d.m.quad(v(from, -0.18), v(to, -0.18), v(to, 0.18), v(from, 0.18), SNOW, [0, 1, 0]);
    }
  });

  // Snow on the cross and its steps.
  const [x, y, z] = c.vertice(CRUZ, c.suelo(CRUZ));
  const [ux, uz] = CRUZ_EJE;
  for (const [wide, deep, h] of [
    [1.2, 0.8, 0.7],
    [0.85, 0.8, 1.6],
    [1.07, 0.24, 3.14],
    [0.26, 0.26, 3.6],
  ])
    prisma(d.m, x, z, ux, uz, wide, deep, y + h, y + h + 0.05, SNOW);
}

function churchDoor(d: Decor, c: Contexto, datos: Datos) {
  const body = datos.edificios.find((e) => e.id === CUERPO);
  if (!body) return;
  const plan = pares(body.p).map((p) => local(...c.trasladar(p)));
  const front = fachadaSur(plan, CENTRO_PORTADA);
  if (!Number.isFinite(front)) return;
  const onScene = (u: number, v: number, y: number) => {
    const [x, , z] = enIglesia([u, v], 0);
    return c.vertice([x, z], y);
  };
  const [bx, , bz] = enIglesia([CENTRO_PORTADA, front - 1.1], 0);
  const base = c.suelo([bx, bz]),
    height = fichaIglesia.medidas.alero.valor - base;
  const cornice = base + height * 0.74;
  /** `s` from the axis of the doorway, `away` from its wall. */
  const at = (s: number, y: number, away: number) =>
    onScene(CENTRO_PORTADA + s, fachadaSur(plan, CENTRO_PORTADA + s) - away, y);
  const a = onScene(CENTRO_PORTADA, front, 0),
    b = onScene(CENTRO_PORTADA, front - 1, 0);
  const out: [number, number] = [b[0] - a[0], b[2] - a[2]];

  wreath(d, at(0, base + 0.14 + height * 0.19, 0.09), out, 0.55);
  // In front of the cornice and along the edge of its little roof, which are straight.
  const straight = (s: number, y: number, away: number) => onScene(CENTRO_PORTADA + s, front - away, y);
  festoons(
    d,
    [-3.75, -1.25, 1.25, 3.75].map((s) => straight(s, cornice - 0.08, 1.4)),
    0.4,
    0.12,
  );
  lightString(d, [straight(-3.85, cornice + 0.03, 1.5), straight(3.85, cornice + 0.03, 1.5)], 0.25);
  for (const side of [-1, 1]) {
    const post = (y: number, s: number) => onScene(CENTRO_PORTADA + side * 3.62 + s, front - 1.06, y);
    lightString(d, [post(10.53, -0.55), post(10.53, 0.55)], 0.22);
  }
}

function townHall(d: Decor, c: Contexto, datos: Datos) {
  const part = datos.edificios.find((e) => e.id === fichaAyuntamiento.partes[0]);
  const p = part && huellaModelada(c, part, AYUNTAMIENTO);
  if (!p) return;
  const m = fichaAyuntamiento.medidas;
  const west = p[8],
    corner = p[9],
    out = normales(p);
  const floor = c.suelo(lerp(west, corner, 13.5 / longitud(west, corner)));
  const south = fachada(d.m, c, west, corner, out[8], floor),
    east = fachada(d.m, c, corner, p[10], out[9], floor);

  const balcony = (f: typeof south, s: number) =>
    garland(d, hang(f.v(s - 0.72, 4.76, 0.3), f.v(s + 0.72, 4.76, 0.3), 0.24), { r: 0.07, bulbs: 0.2 });
  const towerMiddle = (m.torreInicio.valor + south.largo) / 2;
  for (const s of [3, 7.6, 9.45, 11.3, 19.1, 20.85, 22.6, towerMiddle]) balcony(south, s);
  for (const s of [2, 7.2]) balcony(east, s);
  // Under the slab of the central balcony, clear of the flags.
  const { centroInicio: from, centroFin: to } = m;
  festoons(
    d,
    [from.valor + 0.35, (from.valor + to.valor) / 2, to.valor - 0.3].map((s) => south.v(s, 3.36, 0.8)),
    0.22,
    0.08,
  );
  // On the gate, at the back of the passage.
  wreath(d, south.v(13.5, 1.75, -0.74), out[8] as [number, number], 0.45);
  lightString(
    d,
    [south.v(0, m.alero.valor - 0.24, 0.42), south.v(m.torreInicio.valor, m.alero.valor - 0.24, 0.42)],
    0.4,
  );
  star(d, south.v(towerMiddle, 7.4, 0.1), out[8] as [number, number], 0.42);
}

/** Top of the nearest wall to a point, if there is a building there tall enough to hold a string. */
function onWall(c: Contexto, datos: Datos, target: Punto): V3 | undefined {
  let best: { away: number; at: V3 } | undefined;
  for (const e of datos.edificios) {
    const p = pares(e.p);
    p.forEach(([ax, az], i) => {
      const [bx, bz] = p[(i + 1) % p.length];
      const [tx, , tz] = c.vertice(target, 0);
      const t = Math.max(
        0,
        Math.min(1, ((tx - ax) * (bx - ax) + (tz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)),
      );
      const x = ax + (bx - ax) * t,
        z = az + (bz - az) * t,
        away = Math.hypot(x - tx, z - tz);
      if (away > 1.2 || (best && away >= best.away)) return;
      const y = (e.rasgos?.alero ?? e.h1 + aleroDe(e)) - 0.3;
      if (y - alturaTerreno(datos, x, z) >= 5.4) best = { away, at: [x, y, z] };
    });
  }
  return best?.at;
}

/** Strings of lights across the square and its streets, from the town hall and between other walls. */
function strings(d: Decor, c: Contexto, datos: Datos) {
  const part = datos.edificios.find((e) => e.id === fichaAyuntamiento.partes[0]);
  const p = part && huellaModelada(c, part, AYUNTAMIENTO);
  const hall = (s: number) => {
    if (!p) return;
    const west = p[8],
      corner = p[9],
      out = normales(p)[8],
      long = longitud(west, corner);
    const [x, z] = lerp(west, corner, s / long);
    const at: Punto = [x + out[0] * 0.15, z + out[1] * 0.15];
    const floor = c.suelo(lerp(west, corner, 13.5 / long));
    return c.vertice(at, floor + fichaAyuntamiento.medidas.alero.valor - 0.35);
  };
  const wall = (target: Punto) => onWall(c, datos, target);
  for (const [a, b, sag] of [
    [hall(3.5), wall([-54, -38.5]), 0.6],
    [hall(21), wall([-12.5, -56.8]), 0.5],
    [wall([-8.5, -47.2]), wall([-23, -23]), 0.8],
    [wall([-49.2, -32.1]), wall([-23, -23]), 0.8],
  ] as const)
    if (a && b) lightString(d, hang(a, b, sag, 16), 0.45);
}

/** Tree of the square, clear of the fountain, the starting point and the roadway. */
function squareTree(d: Decor, datos: Datos) {
  const [x, z] = [-23, -40.5];
  christmasTree(d, [x, alturaTerreno(datos, x, z), z], 7.6, [-0.92, -0.39]);
}

function hermitage(d: Decor, c: Contexto, datos: Datos) {
  const part = datos.edificios.find((e) => e.id === fichaErmita.partes[0]);
  const p = part && huellaModelada(c, part, ERMITA);
  if (!p) return;
  const [p0, p1, ne, no, so, se, p6, p7] = p;
  const m = fichaErmita.medidas;
  const base = c.suelo([-355, 40]);
  const out = normales([ne, no, so, se])[3];
  const front = cara(d.m, c, se, ne, out);
  wreath(d, front.v(front.largo / 2, base + m.grada.valor + 1.5, 0.1), out, 0.42);
  // Along the three eaves of the porch.
  const side = normales([p1, p0, p7, p6]);
  const edge = ([x, z]: Punto, a: Punto, b: Punto) =>
    c.vertice([x + (a[0] + b[0]) * 0.38, z + (a[1] + b[1]) * 0.38], base + m.porcheAlero.valor - 0.22);
  const none: Punto = [0, 0];
  const eaves = [
    edge(p1, side[0], none),
    edge(p0, side[0], side[1]),
    edge(p7, side[1], side[2]),
    edge(p6, side[2], none),
  ];
  for (let i = 0; i + 1 < eaves.length; i++) lightString(d, hang(eaves[i], eaves[i + 1], 0.08), 0.25);
}

/** A lit garland around the basin of the fountain. */
function fountain(d: Decor, datos: Datos) {
  const [x, , z] = transformarEscena(fichaFuente.origen, datos.origen)([0, 0, 0]);
  const { radio, altoVaso } = fichaFuente.medidas;
  const y = alturaTerreno(datos, x, z) + 0.18 + altoVaso.valor + 0.06;
  const ring = Array.from({ length: 33 }, (_, i): V3 => {
    const a = (i / 32) * Math.PI * 2;
    return [x + Math.cos(a) * (radio.valor - 0.04), y, z + Math.sin(a) * (radio.valor - 0.04)];
  });
  garland(d, ring, { r: 0.08, bulbs: 0.25 });
}

const decorate: DecorateTown = (decor, datos) => {
  const c = contexto(datos);
  churchGarden(decor, c);
  churchDoor(decor, c, datos);
  townHall(decor, c, datos);
  strings(decor, c, datos);
  squareTree(decor, datos);
  hermitage(decor, c, datos);
  fountain(decor, datos);
  // Read from the square, looking at the garden and the church.
  snowWriting(
    decor,
    `feliz ${decor.year}`,
    [-20, -198.2],
    [0.77, -0.64],
    1.1,
    (x, z) => alturaTerreno(datos, x, z) + 0.09,
  );
};

export default decorate;
