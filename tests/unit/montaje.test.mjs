import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { alturaSuelo, decodificarTerreno, dentro } from '../../src/datos.ts';
import { Paredes } from '../../src/mundo/colision.ts';
import { mallaEdificios } from '../../src/mundo/edificios.ts';

const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));
const plano = decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2));
const edificio = {
  ...escena.edificios[0],
  h0: 0,
  h1: 2,
  huecos: [],
  fachada: { m: 'r', c: '#eeeeee', k: '#222222', frente: [0, 0, 4, 0], h: 'O' },
};
const abierto = { ...escena, ...plano, edificios: [edificio] };

test('dos montajes de la misma escena abren la puerta y registran el mismo suelo por separado', () => {
  const uno = mallaEdificios(abierto);
  const dos = mallaEdificios(abierto);
  assert.equal(uno.salas.length, 1);
  assert.equal(dos.salas.length, 1);
  assert.notEqual(uno.salas, dos.salas);
  assert.deepEqual(uno.salas, dos.salas);
  assert.deepEqual(uno.segmentos, dos.segmentos);
  assert.deepEqual(uno.malla.pos, dos.malla.pos);
  assert.equal(uno.suelo(2, 2), 0.04);
  assert.equal(dos.suelo(2, 2), 0.04);
  assert.equal(alturaSuelo(abierto, 2, 2), 0);
  const paredes = new Paredes(uno.segmentos);
  assert.ok(paredes.mover(2, -1, 0, 2, 0.35)[1] > 0);
  assert.ok(paredes.mover(0.35, -1, 0, 2, 0.35)[1] < 0);
});

test('una puerta abierta conserva la sala interior, los cortes de pared y el suelo registrado', () => {
  const montado = mallaEdificios(abierto);
  assert.equal(montado.malla.triangulos, 72);
  assert.equal(montado.segmentos.length, 10);
  assert.deepEqual(montado.segmentos.slice(0, 2), [
    [0, 0, 0.8, 0],
    [3.2, 0, 4, 0],
  ]);
  assert.deepEqual(montado.segmentos.slice(-4), [
    [3.2000000000000006, 0.35, 3.65, 0.35],
    [3.65, 0.35, 3.65, 3.65],
    [3.65, 3.65, 0.35, 3.65],
    [0.35, 3.65, 0.35, 0.35],
  ]);
  assert.deepEqual(montado.salas, [
    {
      p: [0.35, 0.35, 3.65, 0.35, 3.65, 3.65, 0.35, 3.65],
      y: 0.04,
      puerta: [0.8, 0, 3.2, 0],
    },
  ]);
  assert.equal(montado.suelo(2, 2), 0.04);
});

test('una escena cerrada con la misma planta queda libre de salas anteriores', () => {
  const uno = mallaEdificios(abierto);
  const cerrada = { ...abierto, edificios: [{ ...edificio, fachada: { ...edificio.fachada, pu: 'ciega' } }] };
  const dos = mallaEdificios(cerrada);
  assert.ok(uno.salas.some((sala) => dentro(2, 2, sala.p)));
  assert.deepEqual(dos.salas, []);
  assert.equal(dos.suelo(2, 2), 0);
  assert.equal(uno.suelo(2, 2), 0.04);
});
