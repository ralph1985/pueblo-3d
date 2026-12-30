import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centro, mailtoPeticion, peticion, vecina } from '../../src/exclusion.ts';

const origen = { lat: 40, lon: -2, alt: 0 };
const casa = { id: '1234567WK1234N0001AB_part2', p: [-5, -9, -5, -5, 5, -5, 5, -9] };
const visor = 'https://ejemplo.dev/?pos=900,900&notas&yaw=3#x';

test('el asunto y el cuerpo llevan la casa, con acentos, y nada de quien lo pide', () => {
  assert.deepEqual(centro(casa), [0, -7]);
  const p = peticion('Peñarroya del Río', origen, casa, visor);
  assert.equal(p.asunto, 'No quiero que salga mi casa: Peñarroya del Río');
  assert.match(
    p.cuerpo,
    /Referencia catastral: 1234567WK1234N0001AB\nParte: part2\nSituación de la casa: 40\.000\d+, -2\n/,
  );
  const enlace = new URL(p.cuerpo.match(/https:\S+/)[0]);
  // La vista es de la casa: los parámetros de la visita no viajan.
  assert.deepEqual([...enlace.searchParams.keys()], ['go', 'pos', 'yaw', 'pitch']);
  assert.equal(enlace.searchParams.get('pos'), '0.0,18.0,30.0');
  assert.ok(!p.cuerpo.includes('900') && !enlace.hash);
  const url = mailtoPeticion('a@b.dev', p);
  assert.ok(url.length < 2000, `${url.length}`);
  assert.equal(new URL(url).searchParams.get('subject'), p.asunto);
  assert.equal(new URL(url).searchParams.get('body').replace(/\r\n/g, '\n'), p.cuerpo);
});

test('sin casa señalada se pide explicar cuál es, sin situación ni enlace', () => {
  const p = peticion('Peñarroya', origen, undefined, visor);
  assert.match(p.cuerpo, /No la he encontrado/);
  assert.doesNotMatch(p.cuerpo, /Referencia|https|40\./);
});

test('las flechas pasan a la casa de al lado', () => {
  const en = (id, x, z) => ({ id, p: [x - 1, z - 1, x + 1, z - 1, x + 1, z + 1, x - 1, z + 1] });
  const a = en('a', 0, 0),
    casas = [a, en('e', 10, 1), en('lejos', 30, 0), en('n', 0, -8)];
  assert.equal(vecina(casas, a, 1, 0).id, 'e');
  assert.equal(vecina(casas, a, 0, -1).id, 'n');
  assert.equal(vecina(casas, a, 0, 1), undefined);
});
