import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { decodificarTerreno } from '../../src/datos.ts';
import { mallaEdificios } from '../../src/mundo/edificios.ts';

const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));
const plano = decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2));

// Los `atributos` de la malla principal incluyen desde los materiales con relieve el aspecto de la teja
// de los tejados; posición, color, detalles y colisiones son los de antes.
function caracterizar(id, uso, fachada, plantas = 1) {
  const edificio = {
    ...escena.edificios[0],
    id,
    uso,
    plantas,
    h0: 0,
    h1: 2,
    p: [0, 0, 10, 0, 10, 8, 0, 8],
    huecos: [],
    fachada,
  };
  const montado = mallaEdificios({ ...escena, ...plano, edificios: [edificio] });
  // Float32, como llega a la GPU: el último decimal de un double cambia entre versiones de Node.
  const hash = (valor) => createHash('sha256').update(new Float32Array(valor.flat())).digest('hex');
  return {
    triangulos: montado.malla.triangulos,
    posicion: hash(montado.malla.pos),
    color: hash(montado.malla.col),
    atributos: hash(montado.malla.asp),
    detalle: montado.detalles.map(({ x, z, malla }) => ({
      x,
      z,
      triangulos: malla.triangulos,
      posicion: hash(malla.pos),
      color: hash(malla.col),
      atributos: hash(malla.asp),
    })),
    segmentos: hash(montado.segmentos),
    salas: montado.salas,
    suelo: montado.suelo(5, 4),
  };
}

test('caracterización de fachadas residenciales, de nave y entrada interior abierta', () => {
  assert.deepEqual(
    caracterizar(
      'residential',
      'residential',
      {
        m: 'r',
        c: '#eeeeee',
        k: '#222222',
        frente: [0, 0, 10, 0],
        h: 'P V',
      },
      2,
    ),
    {
      triangulos: 30,
      posicion: '0823b240813c8cb4df3a68b2f74397eb179db93f4ae39c31c3299eeac4600436',
      color: 'df8bc299dcb26eb4b81275ee79e24d15d91d2d6694bcd5ca45f7083c4022414d',
      atributos: 'cf8d2244c26dd89b2d7bbf616a5c351211dbc19a1bc2678aa38b977984451f52',
      detalle: [
        {
          x: 32,
          z: 32,
          triangulos: 726,
          posicion: 'fe9941d0f73ab70538e12fb15f3aaddbf7404deca8a6bf7a3000bbca90413539',
          color: 'c7511ae8079c8d50225b654ab394ac6e35ce67dc359b1512ca2a09b7a024cb4e',
          atributos: '12d4a1ea11da98e4d0d27607ce369d5701089956b0ed413487b321223ca74a3e',
        },
      ],
      segmentos: '9f7c49fa8c037ab004cd804676517a446771d82c15a92055a5f3041b21b0b0d3',
      salas: [],
      suelo: 0,
    },
  );

  assert.deepEqual(
    caracterizar('nave', 'industrial', {
      m: 'b',
      c: '#ddd8ce',
      k: '#222222',
      frente: [0, 0, 10, 0],
    }),
    {
      triangulos: 30,
      posicion: '9944c05ac509ca285296fbb96c7d7607156ec57e336a1fa09bf40ecd633c5956',
      color: '7ae66c27296f55aac4aa1f90fda0ce58e9eef9cb951c9a8a28607a430bd8d54b',
      atributos: '30d43ad00e409f3ba35fc7809de587677ca946f7061ada6af1ccc7e446d8d696',
      detalle: [
        {
          x: 32,
          z: 32,
          triangulos: 64,
          posicion: 'a99e9d8b334ef3c9910217670679c1320633ee8cf1778c1fe2fe3c3633671d22',
          color: 'd9c77d23a2b61c16831de12709976462798dd9eee6bfdced429db6af32c82b4f',
          atributos: 'e80232b4d18d0bb7e794be263ba937626f383f9917d4b8a737ba893a8f752293',
        },
      ],
      segmentos: '9f7c49fa8c037ab004cd804676517a446771d82c15a92055a5f3041b21b0b0d3',
      salas: [],
      suelo: 0,
    },
  );

  assert.deepEqual(
    caracterizar('open', 'residential', {
      m: 'r',
      c: '#eeeeee',
      k: '#222222',
      frente: [0, 0, 10, 0],
      h: 'O',
    }),
    {
      triangulos: 96,
      posicion: '48c27dd9676aa91ab3157632002614f6573a19c4ef274c608429800149ed26e5',
      color: '052c9c392c34139c36f33176fe25053ae24808c365e1d1d55ea51f959f0effc9',
      atributos: '354d052485162a172b76e08f13a12382486d046807385311ce3a07e99f8b18fd',
      detalle: [
        {
          x: 32,
          z: 32,
          triangulos: 216,
          posicion: '3438bd6b54c4850899996c4f06bf4c37b64bfb1f7b4193f721491a5dc3672584',
          color: '412ae1d292053e273381ab9558f4f7e7766bda4ee1a052b62b3418f3d0d7b3fb',
          atributos: '3b8b40b17f089bb594741d74ef45006e9f7bdbf1e4c59306cbaceeb5a29285c3',
        },
      ],
      segmentos: '40602f9d1939014016aebec32cc7b47d81e04ff5559a4a9b28dde8c4bbc0a18d',
      salas: [{ p: [0.35, 0.35, 9.65, 0.35, 9.65, 7.65, 0.35, 7.65], y: 0.04, puerta: [3.8, 0, 6.2, 0] }],
      suelo: 0.04,
    },
  );
});
