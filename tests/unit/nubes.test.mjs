import assert from 'node:assert/strict';
import test from 'node:test';
import { coberturaDia, LADO, ruidoNubes } from '../../src/mundo/nubes.ts';

test('las nubes son moderadas, iguales todo el día y cambian sin saltos', () => {
  const inicio = Date.parse('2026-01-01T00:00Z'),
    valores = new Set();
  let previo = coberturaDia(inicio);
  for (let m = 1; m <= 30 * 1440; m++) {
    const c = coberturaDia(inicio + m * 60000);
    assert.ok(c >= 0.2 && c <= 0.55);
    assert.ok(Math.abs(c - previo) < 0.02, `salto en el minuto ${m}`);
    previo = c;
    if (m % 1440 === 720) valores.add(c);
  }
  assert.ok(valores.size > 25);
  assert.equal(coberturaDia(inicio + 8 * 3600000), coberturaDia(inicio + 23 * 3600000));
});

test('el ruido de las nubes tiene contraste y se repite sin costuras', () => {
  const px = ruidoNubes();
  assert.ok(Math.max(...px) - Math.min(...px) > 100);
  let dentro = 0,
    borde = 0;
  for (let y = 0; y < LADO; y++) {
    dentro = Math.max(dentro, Math.abs(px[y * LADO + 60] - px[y * LADO + 61]));
    borde = Math.max(borde, Math.abs(px[y * LADO + LADO - 1] - px[y * LADO]));
  }
  assert.ok(borde <= dentro * 1.6, `costura: ${borde} frente a ${dentro}`);
});
