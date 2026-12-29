import assert from 'node:assert/strict';
import test from 'node:test';
import { Euler, Vector3 } from 'three';
import { Obstaculos, expulsarCopa } from '../../src/dron/choques.ts';
import { crearDron, inclinar, paso } from '../../src/dron/fisica.ts';

const quieto = { gas: 0, guinada: 0, cabeceo: 0, alabeo: 0 };
const simular = (d, palancas, modo, segundos) => {
  for (let i = 0; i < segundos * 240; i++) paso(d, palancas, modo, 1 / 240);
};

test('con el gas centrado el dron se mantiene en el aire', () => {
  const d = crearDron(0, 10, 0, 0);
  simular(d, quieto, 'acro', 2);
  assert(Math.abs(d.pos.y - 10) < 1e-6);
});

test('en acro la inclinación se conserva y el dron avanza', () => {
  const d = crearDron(0, 100, 0, 0);
  inclinar(d, -0.5, 0);
  const actitud = d.q.clone();
  simular(d, quieto, 'acro', 1);
  assert(d.q.angleTo(actitud) < 1e-6);
  assert(d.pos.z < -1 && d.pos.y < 100);
});

test('en nivelado soltar las palancas endereza el dron', () => {
  const d = crearDron(0, 100, 0, 0);
  inclinar(d, -0.7, 0.4);
  simular(d, quieto, 'nivelado', 2);
  assert(new Vector3(0, 1, 0).applyQuaternion(d.q).y > 0.9999);
});

const GRADOS = 180 / Math.PI;
const actitud = (d) => new Euler().setFromQuaternion(d.q, 'YXZ');
/** Como en `vuelo.ts`: cada fotograma se reparte en subpasos iguales. */
const volar = (d, palancas, segundos, fps = 60, subpasos = 4, cadaFotograma = () => {}) => {
  for (let f = 0; f < segundos * fps; f++) {
    for (let i = 0; i < subpasos; i++) paso(d, palancas, 'nivelado', 1 / fps / subpasos);
    cadaFotograma();
  }
};
/** Grados girados sobre el plano, sumados fotograma a fotograma (positivo: a la derecha). */
const giro = (d, palancas, segundos, fps, subpasos) => {
  let antes = actitud(d).y,
    total = 0;
  volar(d, palancas, segundos, fps, subpasos, () => {
    const ahora = actitud(d).y;
    total -= Math.atan2(Math.sin(ahora - antes), Math.cos(ahora - antes));
    antes = ahora;
  });
  return total * GRADOS;
};

test('en nivelado la guiñada gira a la velocidad prevista, sea cual sea el paso', () => {
  const PREVISTO = 120;
  for (const fps of [30, 60, 120]) {
    for (const subpasos of [4, 7, 16]) {
      for (const sentido of [1, -1]) {
        const g = giro(crearDron(0, 100, 0, 0), { ...quieto, guinada: sentido }, 2, fps, subpasos);
        assert(Math.abs(g / 2 - sentido * PREVISTO) < 0.01, `${fps} fps, ${subpasos} subpasos: ${g / 2} °/s`);
      }
    }
  }
});

test('en nivelado girar no cambia la inclinación ni su autonivelado', () => {
  const palancas = { ...quieto, cabeceo: 0.6, alabeo: -0.4 };
  const recto = crearDron(0, 100, 0, 0),
    girando = crearDron(0, 100, 0, 0);
  const igual = () => {
    assert(Math.abs(actitud(recto).x - actitud(girando).x) < 1e-6);
    assert(Math.abs(actitud(recto).z - actitud(girando).z) < 1e-6);
  };
  volar(recto, palancas, 0.1);
  volar(girando, { ...palancas, guinada: 1 }, 0.1);
  igual();
  volar(recto, palancas, 2);
  volar(girando, { ...palancas, guinada: 1 }, 2);
  igual();
  assert(Math.abs(actitud(girando).x * GRADOS + 30) < 1e-3 && Math.abs(actitud(girando).z * GRADOS - 20) < 1e-3);
  volar(girando, { ...quieto, guinada: 1 }, 2);
  assert(new Vector3(0, 1, 0).applyQuaternion(girando.q).y > 0.9999);
});

test('en nivelado el rumbo no deriva al volar inclinado sin tocar la guiñada', () => {
  const d = crearDron(0, 100, 0, 1);
  // Mantener una inclinación no mueve el rumbo.
  volar(d, { ...quieto, cabeceo: 1, alabeo: -1 }, 12);
  assert(Math.abs(actitud(d).y - 1) < 1e-6);
  // Tampoco cambiar de golpe de una esquina a otra.
  for (const [cabeceo, alabeo] of [
    [1, 0],
    [0, 1],
    [-1, -1],
    [1, -1],
    [0, 0],
  ])
    volar(d, { ...quieto, cabeceo, alabeo }, 2);
  assert(Math.abs(actitud(d).y - 1) < 1e-6, `${actitud(d).y * GRADOS}`);
});

test('una fachada frena el dron a cualquier altura, pero se puede sobrevolar', () => {
  const muro = new Obstaculos([[0, 0, -5, 0, 8, -5, 0, 0, 5, 0, 8, -5, 0, 8, 5, 0, 0, 5]]);
  const centro = new Vector3(-0.1, 4, 0);
  const normal = muro.expulsar(centro, 0.18);
  assert(Math.abs(centro.x + 0.18) < 1e-6 && normal.x < -0.999);
  assert.equal(muro.expulsar(new Vector3(-0.1, 9, 0), 0.18), null);
});

test('la copa de un árbol expulsa al dron', () => {
  const centro = new Vector3(0.5, 3, 0);
  assert(expulsarCopa(centro, 0.18, { x: 0, y: 3, z: 0, rh: 1, rv: 2 }));
  assert(Math.abs(centro.x - 1.18) < 1e-6);
});
