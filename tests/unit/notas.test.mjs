import assert from 'node:assert/strict';
import test from 'node:test';
import { edificioEn, enlaceVista, guardarNotas, leerNotas } from '../../src/notas.ts';

test('las notas se guardan por municipio y resisten un almacén roto', () => {
  const m = new Map(),
    almacen = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const nota = { n: 1, texto: 'puerta verde', fecha: '', lugar: '', x: 1, z: 2, vista: '' };
  assert.equal(guardarNotas('uno', [nota], almacen), true);
  assert.deepEqual(leerNotas('uno', almacen), [nota]);
  assert.deepEqual(leerNotas('otro', almacen), []);
  assert.deepEqual(leerNotas('x', { getItem: () => '{mal' }), []);
  assert.deepEqual(leerNotas('x', { getItem: () => '{}' }), []);
  assert.equal(
    guardarNotas('uno', [nota], {
      setItem() {
        throw new Error('lleno');
      },
    }),
    false,
  );
});

test('el enlace de una nota reproduce la vista y conserva los demás parámetros', () => {
  const u = new URL(
    enlaceVista('https://pueblo.test/?notas&hora=21:30&pos=9,9', {
      x: 1.26,
      z: -4,
      altura: 0.1,
      yaw: Math.PI / 2,
      pitch: -0.1,
    }),
  );
  assert.equal(u.searchParams.get('pos'), '1.3,-4.0');
  assert.deepEqual(
    ['yaw', 'pitch', 'hora', 'go'].map((k) => u.searchParams.get(k)),
    ['90', '-6', '21:30', '1'],
  );
  assert.ok(u.searchParams.has('notas'));
  assert.match(
    enlaceVista('https://pueblo.test/', { x: 0, z: 0, altura: 85, yaw: 0, pitch: 0 }),
    /pos=0\.0%2C0\.0%2C85\.0/,
  );
});

test('atribuye la mirada al edificio que contiene el punto o al más cercano', () => {
  const cuadro = (x) => [x, 0, x + 10, 0, x + 10, 10, x, 10];
  const edificios = [
    { id: 'a', p: cuadro(0) },
    { id: 'b', p: cuadro(12) },
  ];
  assert.equal(edificioEn(edificios, 5, 5), 'a');
  assert.equal(edificioEn(edificios, 11.6, 5), 'b');
  assert.equal(edificioEn(edificios, 10.4, 5), 'a');
  assert.equal(edificioEn(edificios, 5, 20), undefined);
});
