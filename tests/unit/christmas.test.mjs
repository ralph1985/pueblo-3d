import assert from 'node:assert/strict';
import test from 'node:test';
import { leerAjustes } from '../../src/ajustes.ts';
import { emptyDecor } from '../../src/christmas/contract.ts';
import { dressLamps, MAX_LAMPS } from '../../src/christmas/lamps.ts';
import * as pieces from '../../src/christmas/pieces.ts';
import { christmasYear, isChristmas, wishedYear } from '../../src/christmas/season.ts';
import { obstacles, occupies, Standing } from '../../src/christmas/walls.ts';
import { layoutText, snowWriting } from '../../src/christmas/writing.ts';
import { despejarPlano, ERIAL, NADA, tipoSuelo } from '../../src/mundo/suelo-vegetal.ts';
import { Paredes } from '../../src/mundo/colision.ts';
import { guardarPreferencias, leerPreferencias } from '../../src/preferencias.ts';

const at = (iso) => Date.parse(iso);
const memory = (data = {}) => ({
  getItem: (k) => data[k] ?? null,
  setItem: (k, v) => {
    data[k] = v;
  },
  removeItem: (k) => {
    delete data[k];
  },
});
const finite = (d) => {
  assert.ok(d.m.pos.length > 0 || d.lights.length > 0);
  assert.ok([d.m.pos, d.m.col, d.lights, d.segments.flat()].every((v) => v.every(Number.isFinite)));
};

test('la temporada va del 8 de diciembre al 6 de enero con el calendario de Madrid', () => {
  assert.equal(isChristmas(at('2026-12-07T22:59:59Z')), false);
  assert.equal(isChristmas(at('2026-12-07T23:00:00Z')), true);
  assert.equal(isChristmas(at('2027-01-06T22:59:59Z')), true);
  assert.equal(isChristmas(at('2027-01-06T23:00:00Z')), false);
  assert.equal(isChristmas(at('2027-06-20T12:00:00Z')), false);
});

test('se felicita el año que empieza en esa Navidad', () => {
  assert.equal(wishedYear(at('2026-12-31T22:59:59Z')), 2027);
  assert.equal(wishedYear(at('2026-12-31T23:00:00Z')), 2027);
  assert.equal(wishedYear(at('2027-01-06T12:00:00Z')), 2027);
  assert.equal(wishedYear(at('2027-01-07T12:00:00Z')), 2028);
});

test('automática depende del día y no cuenta al medir', () => {
  const inside = at('2026-12-24T12:00Z'),
    outside = at('2026-05-15T12:00Z');
  assert.equal(christmasYear('automatica', inside, false), 2027);
  assert.equal(christmasYear('automatica', outside, false), null);
  assert.equal(christmasYear('automatica', inside, true), null);
  assert.equal(christmasYear('siempre', outside, true), 2027);
  assert.equal(christmasYear('nunca', inside, false), null);
});

test('la dirección manda sobre lo recordado y lo que no se conoce se descarta', () => {
  const a = memory();
  guardarPreferencias({ navidad: 'nunca' }, a);
  guardarPreferencias({ calidad: 'normal' }, a);
  const saved = leerPreferencias(a);
  assert.equal(saved.navidad, 'nunca');
  const read = (q, s) => leerAjustes(new URLSearchParams(q), s).navidad;
  assert.equal(read('', saved), 'nunca');
  assert.equal(read('navidad=siempre', saved), 'siempre');
  assert.equal(read('navidad=quizá', saved), 'nunca');
  assert.equal(leerPreferencias(memory({ 'pueblo-ajustes': '{"navidad":"quizá"}' })).navidad, undefined);
});

test('todas las piezas tienen geometría finita', () => {
  const line = pieces.hang([0, 3, 0], [2, 3, 0], 0.3);
  const all = [
    (d) =>
      pieces.tube(
        d.m,
        line,
        () => 0.1,
        () => pieces.FIR,
      ),
    (d) => pieces.bauble(d, [0, 2, 0]),
    (d) => pieces.pineCone(d, [0, 2, 0]),
    (d) => pieces.lightString(d, line),
    (d) => pieces.garland(d, line),
    (d) => pieces.wreath(d, [0, 2, 0], [0, 1]),
    (d) => pieces.star(d, [0, 2, 0], [1, 0]),
    (d) => pieces.dressTree(d, [0, 0, 0], { from: 1, to: 4, turns: 3 }, () => 1),
    (d) => pieces.christmasTree(d, [0, 0, 0], 5),
  ];
  for (const piece of all) {
    const d = emptyDecor(2027);
    piece(d);
    finite(d);
  }
});

test('hay trazo para «feliz» y las diez cifras, y el texto nevado es finito y ligero', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  for (const c of 'feliz0123456789') assert.ok(layoutText(c).strokes.length > 0, c);
  assert.equal(warn.mock.callCount(), 0);
  assert.equal(layoutText('ñ').strokes.length, 0);
  assert.equal(warn.mock.callCount(), 1);
  for (const year of [2027, 2034, 2068, 2095]) {
    const d = emptyDecor(year);
    snowWriting(d, `feliz ${year}`, [3, 4], [0.6, 0.8], 0.8, (x, z) => 0.05 * x - 0.03 * z);
    finite(d);
    assert.ok(d.m.triangulos < 6000, `${d.m.triangulos} triángulos`);
  }
});

test('las farolas se adornan con un tope de triángulos', () => {
  const d = emptyDecor(2027);
  const lamps = Array.from({ length: 900 }, (_, i) => [i * 10, 4, 0]);
  const mobiliario = lamps.slice(0, 450).map(([x]) => ({ t: 'farola_pie', x: x + 1.42, z: 0 }));
  dressLamps(d, lamps, { mobiliario });
  finite(d);
  assert.ok(d.m.triangulos < 60_000, `${d.m.triangulos} triángulos con ${MAX_LAMPS} farolas`);
});

test('los obstáculos se agrupan y esperan a que no haya nadie dentro', () => {
  const box = [
    [0, 0, 2, 0],
    [2, 2, 0, 2],
    [2, 0, 2, 2],
    [0, 2, 0, 0],
  ];
  const groups = obstacles([...box, [9, 9, 10, 9]]);
  assert.deepEqual(groups.map((g) => g.segments.length).sort(), [1, 4]);
  const square = groups.find((g) => g.segments.length === 4);
  assert.ok(occupies(square, 1, 1));
  assert.ok(!occupies(square, 4, 1));
});

test('bajo la nieve del texto no crece nada y el resto del plano no cambia', () => {
  const decor = emptyDecor(2027);
  snowWriting(decor, 'feliz 2027', [0, 0], [1, 0], 1, () => 0);
  const plano = { v: new Uint8Array(1600), nx: 40, nz: 40, x0: -10, z0: -10 };
  const limpio = despejarPlano(plano, decor.clear);
  assert.equal(tipoSuelo(limpio, 0, 0), NADA);
  assert.equal(tipoSuelo(limpio, 0, 5), ERIAL);
  assert.equal(tipoSuelo(plano, 0, 0), ERIAL);
  assert.equal(despejarPlano(plano, []), plano);
});

test('quien aterriza sobre el árbol puede salir, y al alejarse vuelve a cerrar el paso', () => {
  const decor = emptyDecor(2027),
    walls = new Paredes([]);
  pieces.christmasTree(decor, [0, 0, 0], 7);
  const standing = new Standing(walls, obstacles(decor.segments));
  const cross = () => walls.mover(-3, 0, 6, 0, 0.36)[0];
  standing.update(5, 5);
  assert.ok(cross() < 0);
  standing.update(0.2, 0.1);
  assert.ok(walls.mover(0.2, 0.1, 3, 0, 0.36)[0] > 3);
  standing.update(3.2, 0.1);
  assert.ok(cross() < 0);
  standing.clear();
  assert.ok(cross() > 2.9);
});
