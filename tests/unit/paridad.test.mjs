import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { alturaTerreno, decodificarTerreno } from '../../src/datos.ts';
import { posicionEnEscena, transformarEscena } from '../../src/geografia.ts';

// Los mismos casos se comprueban en test_paridad.py.
const casos = JSON.parse(readFileSync(new URL('../fixtures/paridad-gis.json', import.meta.url), 'utf8'));

function cerca(obtenido, esperado, tolerancia, caso) {
  assert.equal(obtenido.length, esperado.length, caso);
  obtenido.forEach((v, i) =>
    assert(Math.abs(v - esperado[i]) <= tolerancia, `${caso}: ${obtenido} frente a ${esperado}`),
  );
}

test('la proyección coincide con los casos compartidos con Python', () => {
  for (const { caso, origen, lat, lon, esperado } of casos.proyeccion) {
    cerca(posicionEnEscena(origen, lat, lon), esperado, 0.001, caso);
  }
});

test('el cambio de origen coincide con los casos compartidos con Python', () => {
  for (const { caso, desde, hacia, punto, esperado } of casos.cambioDeOrigen) {
    // La referencia usa los radios WGS84; la serie abreviada se aparta unos milímetros a esta distancia.
    cerca(transformarEscena(desde, hacia)(punto), esperado, 0.01, caso);
  }
});

test('la altura del visor coincide con los casos compartidos con Python', () => {
  const { casco, entorno, alturas } = casos.terreno;
  const cotas = [...casco.cotas, ...entorno.cotas];
  const bin = new DataView(new ArrayBuffer(cotas.length * 2));
  cotas.forEach((v, i) => bin.setInt16(i * 2, Math.round(v * 10), true));
  const terreno = decodificarTerreno(
    {
      casco: { ...casco, offset: 0 },
      entorno: { ...entorno, offset: casco.cotas.length * 2 },
    },
    bin.buffer,
  );
  for (const { caso, x, z, visor } of alturas) cerca([alturaTerreno(terreno, x, z)], [visor], 1e-9, caso);
});
