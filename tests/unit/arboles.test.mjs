import assert from 'node:assert/strict';
import test from 'node:test';
import { CERCA, copas, FORMAS, geometriaArbol, LEJOS, SIMPLE } from '../../src/mundo/arboles-geometria.ts';

const caras = (g) => g.getAttribute('position').count / 3;

test('cada nivel de detalle cuesta menos que el anterior y cabe en su presupuesto', () => {
  for (const [t, f] of FORMAS.entries())
    for (const v of [0, 1]) {
      const [cerca, lejos, simple] = [CERCA, LEJOS, SIMPLE].map((n) => caras(geometriaArbol(f, v, n)));
      assert.ok(cerca > lejos && lejos > simple, `tipo ${t}: ${cerca} ${lejos} ${simple}`);
      assert.ok(cerca <= 800 && lejos <= 70 && simple <= 26, `tipo ${t}: ${cerca} ${lejos} ${simple}`);
    }
});

test('la copa dibujada ocupa lo mismo que la que usan el dron y la oclusión', () => {
  for (const [t, f] of FORMAS.entries())
    for (const v of [0, 1])
      for (const nivel of [CERCA, LEJOS]) {
        const g = geometriaArbol(f, v, nivel);
        g.computeBoundingBox();
        const { min, max } = g.boundingBox,
          centro = f.alturaCopa + f.copa[1] * 0.4;
        assert.ok(
          Math.max(max.x, -min.x) <= f.copa[0] * 1.65 && Math.max(max.z, -min.z) <= f.copa[2] * 1.65,
          `tipo ${t} muy ancho`,
        );
        assert.ok(
          max.y <= centro + f.copa[1] * 1.45 && max.y >= centro + f.copa[1] * 0.75,
          `tipo ${t} de alto ${max.y}`,
        );
        assert.ok(min.y < 0, 'el tronco se hunde un poco en el suelo');
        const viento = g.getAttribute('viento');
        for (let i = 0; i < viento.count; i++) assert.ok(viento.getX(i) >= 0 && viento.getX(i) <= f.viento + 1e-6);
      }
  const [c] = copas([[0, 0, 1.6, 0]], () => 0);
  assert.equal(c.rh, 0.85);
});
