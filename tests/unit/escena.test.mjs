import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Ray, Vector3 } from 'three';
import { alturaRejilla, decodificarTerreno, leerJsonEscena } from '../../src/datos.ts';
import { mallaCasco } from '../../src/mundo/terreno.ts';

const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));
const bin = Uint8Array.from(Buffer.from(terrenoHex, 'hex')).buffer;

test('el contrato conserva la versión 1 y los fixtures sin versión', () => {
  for (const version of [1, undefined]) {
    const json = leerJsonEscena({ ...escena, version });
    decodificarTerreno(json.terreno, bin);
  }
  for (const version of [999, null, true]) {
    assert.throws(() => leerJsonEscena({ ...escena, version }), /Versión/);
  }
});

test('la escena rechaza cotas, anillos y metadatos de terreno incompatibles', () => {
  const edificio = escena.edificios[0];
  for (const cambio of [{ h0: 'no numérica' }, { huecos: [[1, 2, 3]] }]) {
    assert.throws(() => leerJsonEscena({ ...escena, edificios: [{ ...edificio, ...cambio }] }), /edificios/);
  }
  for (const cambio of [{ nx: 2, nz: 2 }, { nx: 2 }, { nz: 2 }, { offset: 10 }]) {
    const terreno = { ...escena.terreno, entorno: { ...escena.terreno.entorno, ...cambio } };
    assert.throws(() => leerJsonEscena({ ...escena, terreno }), /entorno/);
  }
  assert.throws(() => leerJsonEscena({ ...escena, pois: [null] }), /interés/);
  assert.throws(
    () => leerJsonEscena({ ...escena, attribution: { ...escena.attribution, fuentes: [null] } }),
    /Atribuciones/,
  );
  assert.throws(() => decodificarTerreno(escena.terreno, bin.slice(0, -1)), /longitud/);
});

test('las cotas en decímetros siguen la diagonal de la malla y un entorno vacío devuelve null', () => {
  const terreno = decodificarTerreno(escena.terreno, bin);
  const pos = mallaCasco({ ...escena, ...terreno }).pos;
  const vertices = [0, 3, 6, 9, 12, 15].map((offset) => new Vector3().fromArray(pos, offset));
  for (const [x, z, esperada] of [
    [1.25, 1.25, 7.5],
    [3.75, 3.75, 37.5],
    [2.5, 2.5, 15],
    [5, 5, 60],
  ]) {
    const rayo = new Ray(new Vector3(x, 100, z), new Vector3(0, -1, 0));
    const punto =
      rayo.intersectTriangle(...vertices.slice(0, 3), false, new Vector3()) ??
      rayo.intersectTriangle(...vertices.slice(3), false, new Vector3());
    assert.equal(punto?.y, esperada);
    assert.equal(alturaRejilla(terreno.casco, x, z), punto.y);
  }
  assert.equal(alturaRejilla(terreno.casco, 5.01, 5), null);
  assert.equal(alturaRejilla(terreno.entorno, -25, -25, 2), -2);
  assert.equal(alturaRejilla(terreno.entorno, 25, 25, 2), 3276.7);
  assert.equal(alturaRejilla({ ...terreno.entorno, nx: 2 }, -25, -25, 2), null);
});
