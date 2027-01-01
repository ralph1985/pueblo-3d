// La decoración de Navidad de cada pueblo, con sus datos reales.
import assert from 'node:assert/strict';
import test from 'node:test';
import { abrirMotor, cargarMunicipio } from '../caracterizacion/modelos.mjs';

const raiz = new URL('../..', import.meta.url);

for (const pueblo of ['palomares', 'belmontejo']) {
  test(`${pueblo} decora en Navidad sin pasarse ni cerrar el inicio`, async (t) => {
    const { motor, cargar, cerrar } = await abrirMotor(raiz);
    t.after(cerrar);
    const { datos } = await cargarMunicipio(motor, raiz, pueblo);
    const { emptyDecor } = await cargar('/src/christmas/contract.ts');
    const { default: decorate } = await cargar(`/src/modelos/${pueblo}/navidad.ts`);
    const decor = emptyDecor(2027);
    decorate(decor, datos);

    assert.ok(decor.m.pos.length > 0 && decor.lights.length > 0);
    assert.ok(decor.m.pos.every(Number.isFinite) && decor.lights.every(Number.isFinite));
    assert.ok(decor.segments.flat().every(Number.isFinite));
    assert.ok(decor.m.pos.length / 9 < 45_000, `triángulos: ${decor.m.pos.length / 9}`);
    assert.ok(decor.lights.length / 4 < 1_800, `bombillas: ${decor.lights.length / 4}`);
    const { x, z } = datos.inicio;
    for (const [ax, az, bx, bz] of decor.segments) {
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)),
      );
      assert.ok(Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) >= 2);
    }

    // Sin los edificios donde se apoya, las piezas se omiten sin fallar.
    decorate(emptyDecor(2027), { ...datos, edificios: [] });
  });
}
