import assert from 'node:assert/strict';
import test from 'node:test';
import { DataUtils, ShaderLib } from 'three';
import { aplicarOclusion, difuminar, ocluir, planoOclusion, rellenar } from '../../src/mundo/oclusion.ts';

const casco = { x0: -20, z0: -10, paso: 5, nx: 9, nz: 5, offset: 0, v: Int16Array.from({ length: 45 }, (_, i) => i) };
const cuadro = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
const nada = { plantas: [], salas: [], tapias: [], copas: [] };
/** Contacto y calle, de 0 a 1, en un punto del mundo. */
const leer = ({ plano: { image } }, x, z) => {
  const i = Math.floor(((x - casco.x0) / 40) * image.width),
    j = Math.floor(((z - casco.z0) / 20) * image.height),
    k = 2 * (j * image.width + i);
  return [image.data[k] / 255, image.data[k + 1] / 255];
};

test('una casa tapa más cuanto más cerca, y solo la calle ancha llega lejos', () => {
  const o = planoOclusion(casco, { ...nada, plantas: [[cuadro(-10, -5, 0, 5)]] });
  const dentro = leer(o, -5, 0),
    pie = leer(o, 0.5, 0),
    calle = leer(o, 4.5, 0),
    lejos = leer(o, 18, 0);
  assert.equal(dentro[0], 1);
  assert.ok(pie[0] > 0.1 && pie[0] < dentro[0], `pie ${pie}`);
  assert.ok(calle[0] === 0 && calle[1] > 0.05 && calle[1] < pie[1], `calle ${calle}`);
  assert.deepEqual(lejos, [0, 0]);
});

test('los patios quedan abiertos y las salas dejan entrar luz', () => {
  const plantas = [[cuadro(-15, -8, 5, 8), cuadro(-10, -5, 0, 5)]];
  assert.equal(leer(planoOclusion(casco, { ...nada, plantas }), -5, 0)[0], 0);
  const cerrada = [[cuadro(-15, -8, 5, 8)]];
  const conSala = leer(planoOclusion(casco, { ...nada, plantas: cerrada, salas: [cuadro(-10, -5, 0, 5)] }), -5, 0)[0];
  assert.ok(Math.abs(conSala - 0.4) < 0.01, `sala ${conSala}`);
});

test('las copas quitan cielo sin hacer contacto con el suelo, y las tapias sí lo hacen', () => {
  const arbol = leer(planoOclusion(casco, { ...nada, copas: [{ x: 0, z: 0, rh: 3 }] }), 0.5, 0.5);
  assert.ok(arbol[0] === 0 && arbol[1] > 0.05, `árbol ${arbol}`);
  const tapia = leer(planoOclusion(casco, { ...nada, tapias: [[-15, 0.5, 15, 0.5]] }), 0.5, 0.5);
  assert.ok(tapia[0] > 0.1, `tapia ${tapia}`);
});

test('difuminar conserva el total y lo que cae fuera del plano no se escribe', () => {
  const plano = { v: new Float32Array(400), nx: 20, nz: 20, x0: 0, z0: 0, celda: 1 };
  rellenar(plano, [cuadro(8, 8, 12, 12)], 1);
  const suma = (v) => v.reduce((a, b) => a + b, 0);
  assert.equal(suma(plano.v), 16);
  assert.ok(Math.abs(suma(difuminar(plano, 2)) - 16) < 1e-3);
  rellenar(plano, [cuadro(-30, -30, -5, 60)], 1);
  assert.equal(suma(plano.v), 16);
});

test('un casco enorme no pasa de 2048 celdas de lado', () => {
  const { plano } = planoOclusion({ ...casco, paso: 1000 }, nada);
  assert.deepEqual([plano.image.width, plano.image.height], [2048, 1024]);
  const alto = planoOclusion({ ...casco, paso: 1000, nx: 5, nz: 9 }, nada).plano.image;
  assert.deepEqual([alto.width, alto.height], [1024, 2048]);
});

test('las cotas llegan en metros y la oclusión se retira con la escena', () => {
  const o = planoOclusion(casco, nada);
  assert.equal(DataUtils.fromHalfFloat(o.cotas.image.data[40]), 4);
  const s = { uniforms: {}, fragmentShader: ShaderLib.standard.fragmentShader };
  ocluir(s);
  assert.match(s.fragmentShader, /uniform sampler2D oclPlano;/);
  assert.match(s.fragmentShader, /textureLod\(oclPlano/);
  const retirar = aplicarOclusion(o);
  assert.equal(s.uniforms.oclPlano.value, o.plano);
  assert.deepEqual(s.uniforms.oclCaja.value.toArray(), [-20, -10, 1 / 40, 1 / 20]);
  retirar();
  assert.equal(s.uniforms.oclPlano.value, null);
  assert.deepEqual(s.uniforms.oclCaja.value.toArray(), [0, 0, 0, 0]);
});
