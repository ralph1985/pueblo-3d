import assert from 'node:assert/strict';
import test from 'node:test';
import { colocarRotulos } from '../../src/ui/rotulos.ts';

const caja = (p, r) => [r.x - p.ancho / 2, r.y - 11, r.x + p.ancho / 2, r.y + 4];
const cruzan = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const distancia = (p, r) => {
  const c = caja(p, r);
  return Math.hypot(Math.max(c[0] - p.x, 0, p.x - c[2]), Math.max(c[1] - p.y, 0, p.y - c[3]));
};

function comprobar(puntos, ancho, alto, maximo) {
  const rotulos = colocarRotulos(puntos, ancho, alto);
  const cajas = rotulos.map((r, i) => caja(puntos[i], r));
  cajas.forEach((c, i) => {
    assert.ok(c[0] >= 0 && c[1] >= 0 && c[2] <= ancho && c[3] <= alto, `el rótulo ${i} sale del plano`);
    puntos.forEach((p, j) =>
      assert.ok(!cruzan(c, [p.x - 3.5, p.y - 3.5, p.x + 3.5, p.y + 3.5]), `el rótulo ${i} tapa el punto ${j}`),
    );
    cajas.slice(i + 1).forEach((o, j) => assert.ok(!cruzan(c, o), `se solapan ${i} y ${i + 1 + j}`));
    assert.ok(
      distancia(puntos[i], rotulos[i]) <= maximo,
      `el rótulo ${i} queda a ${distancia(puntos[i], rotulos[i])} px`,
    );
  });
  return rotulos;
}

test('un punto aislado lleva el rótulo encima y centrado', () => {
  assert.deepEqual(colocarRotulos([{ x: 200, y: 100, ancho: 80 }], 400, 300), [{ x: 200, y: 92 }]);
});

test('cinco puntos juntos conservan cerca sus rótulos en cualquier orden', () => {
  // Disposición de una zona deportiva densa junto al borde derecho del plano.
  const puntos = [
    { x: 716, y: 480, ancho: 91 },
    { x: 687, y: 452, ancho: 123 },
    { x: 742, y: 494, ancho: 52 },
    { x: 732, y: 496, ancho: 91 },
    { x: 730, y: 458, ancho: 114 },
  ];
  for (let giro = 0; giro < puntos.length; giro++) {
    const orden = [...puntos.slice(giro), ...puntos.slice(0, giro)];
    comprobar(orden, 870, 646, 20);
    comprobar(orden.toReversed(), 870, 646, 20);
  }
});

test('los rótulos de las esquinas quedan dentro del plano', () => {
  comprobar(
    [
      { x: 2, y: 2, ancho: 120 },
      { x: 298, y: 2, ancho: 120 },
      { x: 2, y: 198, ancho: 120 },
      { x: 298, y: 198, ancho: 120 },
    ],
    300,
    200,
    20,
  );
});

test('sin hueco libre devuelve igualmente una posición finita para cada punto', () => {
  const rotulos = colocarRotulos(
    Array.from({ length: 30 }, () => ({ x: 20, y: 15, ancho: 32 })),
    40,
    30,
  );
  assert.equal(rotulos.length, 30);
  assert.ok(rotulos.every((r) => Number.isFinite(r.x) && Number.isFinite(r.y)));
});
