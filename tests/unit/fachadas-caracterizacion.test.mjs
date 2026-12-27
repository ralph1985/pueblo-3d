import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { decodificarTerreno } from '../../src/datos.ts';
import { mallaEdificios } from '../../src/mundo/edificios.ts';

const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));
const plano = decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2));

function caracterizar(id, uso, fachada, plantas = 1) {
  const edificio = {
    ...escena.edificios[0], id, uso, plantas, h0: 0, h1: 2,
    p: [0, 0, 10, 0, 10, 8, 0, 8], huecos: [], fachada,
  };
  const montado = mallaEdificios({ ...escena, ...plano, edificios: [edificio] });
  const hash = (valor) => createHash('sha256').update(JSON.stringify(valor)).digest('hex');
  return {
    triangulos: montado.malla.triangulos,
    posicion: hash(montado.malla.pos), color: hash(montado.malla.col), atributos: hash(montado.malla.asp),
    detalle: montado.detalles.map(({ x, z, malla }) => ({
      x, z, triangulos: malla.triangulos, posicion: hash(malla.pos), color: hash(malla.col), atributos: hash(malla.asp),
    })),
    segmentos: hash(montado.segmentos), salas: montado.salas, suelo: montado.suelo(5, 4),
  };
}

test('caracterización de fachadas residenciales, de nave y entrada interior abierta', () => {
  assert.deepEqual(caracterizar('residential', 'residential', {
    m: 'r', c: '#eeeeee', k: '#222222', frente: [0, 0, 10, 0], h: 'P V',
  }, 2), {
    triangulos: 30,
    posicion: '075e48efd01ebc79adcaf34d698051edea3dc6afd78fe671d89351439ab9df98',
    color: 'a5c3fd3d1b3bcd3f7f34773ff411e87dbefd9ab868d388fa19b4c68160bb79f9',
    atributos: '0db64b71889bc921163d2dbe408e10fb22b1785a75914c5375b4d1f5a9fc9b2b',
    detalle: [{ x: 32, z: 32, triangulos: 726, posicion: 'fc207031e0a3ccb2ffc78e2b3204fcaa9ca11543185bc83abff6827e516b981f', color: '331662ba9b607d3026e411a06527de3a9b3b66689956ae1064ca615825c63754', atributos: 'cfeafc99bfb146bd2a07868509d7cc23a8c99912016aa7f344c31ae6a6fa43fc' }],
    segmentos: '4cf48ac41f8eba4e3542e0e4f501e52ae498518c3077d19cfce8b0fae87e0ec2',
    salas: [], suelo: 0,
  });

  assert.deepEqual(caracterizar('nave', 'industrial', {
    m: 'b', c: '#ddd8ce', k: '#222222', frente: [0, 0, 10, 0],
  }), {
    triangulos: 30,
    posicion: 'db032268ba3d8346c246b42e9a7647e370f3fc02430ee5060acc1f8b97d22201',
    color: '51caeb7c5767655a954596e64f5e610149f929cbce25e019db4a21592bf8e4f2',
    atributos: 'd16c36dde4ec50a5b6ebd6c6a3e84f4d6e218503b3958906d46db87e0ec95682',
    detalle: [{ x: 32, z: 32, triangulos: 64, posicion: 'd749638e88401f7dff5619b080f76a838deab2a2c3542143a54be494559638f8', color: 'd796d1af22fd62c202ae4a69bff2ad4a449a500dbaf78bbe682da4e04fd6dab3', atributos: '3628a52a320a38dd309e6cbe86545502ec8ca8c93d2677d1f364de5f03d94e44' }],
    segmentos: '4cf48ac41f8eba4e3542e0e4f501e52ae498518c3077d19cfce8b0fae87e0ec2',
    salas: [], suelo: 0,
  });

  assert.deepEqual(caracterizar('open', 'residential', {
    m: 'r', c: '#eeeeee', k: '#222222', frente: [0, 0, 10, 0], h: 'O',
  }), {
    triangulos: 96,
    posicion: '9c2dc127a29976f4cd8d8b7a086129d42cc43859d1274d1d4a6bc9cc79a81f57',
    color: 'c7d45d0ca8a9420e73f940ae113391d7420be410bb273776b62c9afcd23749da',
    atributos: 'da06734158707d0bdb783a88c4d34bb1db7ad9efa46cc1c299b8879f44c67da1',
    detalle: [{ x: 32, z: 32, triangulos: 216, posicion: '7713c371f75b8f925759f6af3c87edc1a3ae9d5acf8a54a8882176bccc2e63ae', color: '73f89cc7716b6bbe8668a32b9b3e9102b43fa44b4944ff6c966307ea73c48e84', atributos: '6a518bd5f3ed20a16af2d268b4ffe3cde7068fad0fafdce425b97bf125162d69' }],
    segmentos: '0c22ef9804075a761d73daa4d6b0349ea05cd89a9d25bf8a8433e1fde531371d',
    salas: [{ p: [0.35, 0.35, 9.65, 0.35, 9.65, 7.65, 0.35, 7.65], y: 0.04, puerta: [3.8, 0, 6.2, 0] }],
    suelo: 0.04,
  });
});
