import assert from 'node:assert/strict';
import test from 'node:test';
import { resumirFrames } from '../../src/rendimiento.ts';

test('resume percentiles, media y fotogramas lentos sin alterar la entrada', () => {
  const duraciones = [...Array(18).fill(10), 40, 180];
  const copia = [...duraciones];
  assert.deepEqual(resumirFrames(duraciones), { frames: 20, fps: 50, p50: 10, p95: 40, peor: 180, lentos: 10 });
  assert.deepEqual(duraciones, copia);
  assert.equal(resumirFrames([]), null);
});

test('30 FPS estables no cuentan como fotogramas lentos', () => {
  assert.equal(resumirFrames(Array(30).fill(33.4)).lentos, 0);
});
