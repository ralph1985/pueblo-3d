import assert from 'node:assert/strict';
import test from 'node:test';
import { posicionEnEscena } from '../../src/geografia.ts';
import { situar } from '../../src/gps/posicion.ts';

const origen = { lat: 40, lon: -2, alt: 0 };
const limites = { x0: -200, x1: 200, z0: -200, z1: 200 };

test('proyecta al este como x positiva y al norte como z negativa', () => {
  const [x, z] = posicionEnEscena(origen, 40.001, -1.999);
  assert(Math.abs(x - 85.4) < 0.2, `x=${x}`);
  assert(Math.abs(z + 111) < 0.2, `z=${z}`);
});

test('una lectura precisa dentro del escenario sitúa al jugador', () => {
  const s = situar({ lat: 40, lon: -2, precision: 8 }, origen, limites);
  assert.equal(s.estado, 'activo');
  assert(Math.abs(s.x) < 1e-9 && Math.abs(s.z) < 1e-9);
});

test('una lectura imprecisa no mueve', () => {
  assert.equal(situar({ lat: 40, lon: -2, precision: 500 }, origen, limites).estado, 'debil');
});

test('lejos del escenario informa de la distancia', () => {
  const s = situar({ lat: 40.1, lon: -2, precision: 10 }, origen, limites);
  assert.equal(s.estado, 'fuera');
  assert(s.distancia > 10_000);
});
