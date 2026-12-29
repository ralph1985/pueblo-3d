import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, ShaderLib } from 'three';
import { alumbrar, elegir, encendido, MAX_LUCES, prepararFarolas } from '../../src/mundo/luces.ts';

const fila = Array.from({ length: 20 }, (_, i) => [i * 10, 3, 0]);
const sombreador = () => ({ uniforms: {}, vertexShader: '', fragmentShader: ShaderLib.standard.fragmentShader });

test('se encienden tras la puesta de sol y siguen a la noche', () => {
  assert.equal(encendido(0), 0);
  assert.equal(encendido(1), 1);
  assert.ok(encendido(0.25) > 0 && encendido(0.25) < 0.5);
});

test('elige las más cercanas por orden, sin pasarse del máximo', () => {
  assert.deepEqual(
    elegir(fila, 52, 3, 0, 4, []).map((e) => e.i),
    [5, 6, 4, 7],
  );
  assert.deepEqual(
    elegir(fila.slice(0, 2), 0, 3, 0, 4, []).map((e) => e.i),
    [0, 1],
  );
  assert.deepEqual(elegir([], 0, 0, 0, 4, []), []);
});

test('la luz no salta al andar ni al relevarse las farolas', () => {
  const pesos = (x) => {
    const p = new Array(20).fill(0);
    for (const e of elegir(fila, x, 3, 0, 3, [])) p[e.i] = e.peso;
    return p;
  };
  let antes = pesos(0);
  for (let x = 0.1; x < 190; x += 0.1) {
    const ahora = pesos(x);
    ahora.forEach((p, i) => assert.ok(Math.abs(p - antes[i]) < 0.05, `farola ${i} en x=${x.toFixed(1)}`));
    antes = ahora;
  }
});

test('desde lejos no queda ninguna encendida a medias', () => {
  assert.ok(elegir(fila, 0, 200, 0, 4, []).every((e) => e.peso === 0));
});

test('al sombreador solo llegan las que alumbran, delante de la cámara, y de día ninguna', () => {
  const s = sombreador();
  alumbrar(s);
  const camara = new PerspectiveCamera();
  camara.position.set(51, 3, 20);
  camara.updateMatrixWorld();
  prepararFarolas(camara, fila, 4, 1);
  assert.equal(s.uniforms.farolas.value, 4);
  const { x, y, z, w } = s.uniforms.farolaPos.value[0];
  assert.deepEqual([x, y, z, w], [-1, 0, -20, 1]);
  prepararFarolas(camara, fila, 100, 1);
  assert.ok(s.uniforms.farolas.value <= MAX_LUCES);
  prepararFarolas(camara, fila, 4, 0);
  assert.equal(s.uniforms.farolas.value, 0);
});

test('el material estándar de Three conserva los puntos donde se inserta la luz', () => {
  const s = sombreador();
  alumbrar(s);
  assert.match(s.fragmentShader, /uniform vec4 farolaPos/);
  assert.match(s.fragmentShader, /reflectedLight\.directDiffuse \+= .*farolaPos/);
  assert.match(s.fragmentShader, /#include <lights_fragment_end>/);
});
