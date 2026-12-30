import assert from 'node:assert/strict';
import test from 'node:test';
import { LARGO_NOMBRE, limpiarNombre, ordenarColaboradores, validarColaboradores } from '../../src/colaboradores.ts';

test('el nombre escrito queda en una línea, recortado y con un largo máximo', () => {
  assert.equal(limpiarNombre('  Vecina \n\t Inventada  '), 'Vecina Inventada');
  assert.equal(limpiarNombre('\u202eFulano <b>\u200b'), 'Fulano b');
  assert.equal(limpiarNombre('   '), '');
  assert.equal(limpiarNombre('a'.repeat(100)).length, LARGO_NOMBRE);
  // Ni un espacio al final ni medio emoji al recortar.
  assert.equal(limpiarNombre(`${'a'.repeat(LARGO_NOMBRE - 1)} b`), 'a'.repeat(LARGO_NOMBRE - 1));
  assert.equal(limpiarNombre(`${'a'.repeat(LARGO_NOMBRE - 1)}\u{1F600}`), 'a'.repeat(LARGO_NOMBRE - 1));
});

test('la lista de config.json solo admite nombres limpios y sin repetir', () => {
  const buena = ['Vecina Inventada', 'El de la Plaza', "O'Ficticio & Cía."];
  assert.deepEqual(validarColaboradores(buena), buena);
  assert.deepEqual(validarColaboradores([]), []);
  const malas = [
    null,
    'Vecina',
    {},
    [4],
    [null],
    [''],
    [' Vecina'],
    ['Vecina  Inventada'],
    ['Vecina\nInventada'],
    ['<b>Vecina</b>'],
    ['a'.repeat(LARGO_NOMBRE + 1)],
    ['Vecina', 'vecina'],
    Array.from({ length: 301 }, (_, i) => `Vecina ${i}`),
  ];
  for (const mala of malas)
    assert.throws(() => validarColaboradores(mala), /config\.json "colaboradores"/, JSON.stringify(mala));
});

test('se ordenan como en español, sin cambiar la lista', () => {
  const nombres = ['Zoe', 'Ñeca', 'nuria', 'Óscar', 'Álvaro', 'Nora'];
  assert.deepEqual(ordenarColaboradores(nombres), ['Álvaro', 'Nora', 'nuria', 'Ñeca', 'Óscar', 'Zoe']);
  assert.equal(nombres[0], 'Zoe');
  assert.deepEqual(ordenarColaboradores(undefined), []);
});
