import assert from 'node:assert/strict';
import test from 'node:test';
import { actualizarAmbiente, crearAmbiente, posicionSol } from '../../src/mundo/hora.ts';
import { posicionLuna } from '../../src/mundo/luna.ts';

const RAD = Math.PI / 180;
const CUENCA = [40.07, -2.13],
  MADRID = [40.4168, -3.7038];

function separacion(a, b) {
  return (
    Math.acos(
      Math.sin(a.elevacion) * Math.sin(b.elevacion) +
        Math.cos(a.elevacion) * Math.cos(b.elevacion) * Math.cos(a.acimut - b.acimut),
    ) / RAD
  );
}

test('la fase coincide con las lunas nuevas, llenas y cuartos conocidos', () => {
  for (const [utc, fraccion] of [
    ['2026-01-03T10:03Z', 1],
    ['2026-01-18T19:52Z', 0],
    ['2026-01-26T04:47Z', 0.5],
    ['2026-03-03T11:38Z', 1],
    ['2026-08-12T17:37Z', 0],
    ['2026-12-24T01:28Z', 1],
  ]) {
    const real = posicionLuna(Date.parse(utc), ...MADRID).fraccion;
    assert.ok(Math.abs(real - fraccion) < 0.03, `${utc}: ${real} frente a ${fraccion}`);
  }
});

test('en el eclipse de agosto de 2026 la luna tapa al sol visto desde Cuenca', () => {
  const t = Date.parse('2026-08-12T18:32Z');
  const d = separacion(posicionSol(t, ...CUENCA), posicionLuna(t, ...CUENCA));
  assert.ok(d < 0.8, `separadas ${d} grados`);
});

/** Primer instante de la noche del día en que se cumple la condición. */
function noche(dia, cumple) {
  for (let m = 0; m < 1440; m += 10) {
    const t = Date.parse(dia) + m * 60000;
    if (posicionSol(t, ...MADRID).elevacion / RAD < -12 && cumple(posicionLuna(t, ...MADRID))) return t;
  }
  assert.fail(`sin instante el ${dia}`);
}

test('de noche la luz viene de la luna y alumbra más cuanto más llena y alta', () => {
  const llena = actualizarAmbiente(
    crearAmbiente(),
    noche('2026-01-03T00:00Z', (l) => l.elevacion > 30 * RAD),
    ...MADRID,
  );
  const nueva = actualizarAmbiente(
    crearAmbiente(),
    noche('2026-01-18T00:00Z', () => true),
    ...MADRID,
  );
  assert.ok(llena.haciaLuz.dot(llena.haciaLuna) > 0.999, 'la luz no viene de la luna');
  assert.ok(llena.intensidad > 2 * nueva.intensidad);
  assert.ok(llena.ambiente > nueva.ambiente);
  assert.ok(nueva.ambiente >= 1 && nueva.intensidad > 0.25, 'sin luna hay que poder pasear');
});

test('con la luna bajo el horizonte la claridad viene de arriba', () => {
  const a = actualizarAmbiente(
    crearAmbiente(),
    noche('2026-01-18T00:00Z', (l) => l.elevacion < -5 * RAD),
    ...MADRID,
  );
  assert.ok(a.haciaLuz.y > 0.85);
  assert.equal(a.luna, 0);
});
