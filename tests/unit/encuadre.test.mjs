import assert from 'node:assert/strict';
import test from 'node:test';
import { cajaDeParte, dentroDe, encuadrar, obstaculosDe } from '../capturas/encuadre.mjs';
import { vistasDeEscena } from '../capturas/vistas.mjs';

const parte = (id, x, z, ancho, fondo, plantas = 2) => ({
  id,
  p: [x, z, x, z + fondo, x + ancho, z + fondo, x + ancho, z],
  plantas,
  h0: 0,
  h1: 0,
});
const suelo = () => 0;

test('la cámara queda fuera de las huellas y mira al centro de la caja', () => {
  const datos = { edificios: [parte('a', 0, 0, 10, 8)] };
  const caja = cajaDeParte(datos.edificios[0]);
  const {
    pos: [x, z, sobre],
    yaw,
    pitch,
    visible,
  } = encuadrar(caja, { suelo, obstaculos: obstaculosDe(datos, new Set(['a'])) });
  assert.equal(dentroDe(x, z, datos.edificios[0].p), false);
  assert.equal(visible, 1);
  const alCentro = [5 - x, (caja.min[1] + caja.max[1]) / 2 - sobre - 1.65, 4 - z];
  const largo = Math.hypot(...alCentro);
  const frente = [
    -Math.sin((yaw * Math.PI) / 180) * Math.cos((pitch * Math.PI) / 180),
    Math.sin((pitch * Math.PI) / 180),
    -Math.cos((yaw * Math.PI) / 180) * Math.cos((pitch * Math.PI) / 180),
  ];
  assert.ok(frente.reduce((s, v, i) => s + (v * alCentro[i]) / largo, 0) > 0.999);
});

test('rodea lo que tapa la vista', () => {
  // Una nave alta pegada al sur: desde ahí no se vería nada.
  const datos = { edificios: [parte('a', 0, 0, 10, 8), parte('tapa', -20, 12, 50, 6, 6)] };
  const [vista] = vistasDeEscena(datos, [{ id: 'a' }], new Map(), { suelo });
  assert.ok(vista.visible > 0.9, `despejado ${vista.visible}`);
  assert.ok(vista.pos[1] < 12, 'la cámara no se pone al otro lado de la nave');
});

test('respeta las cámaras dadas y avisa de un id desconocido', () => {
  const fija = { nombre: 'fija', pos: [1, 2, 3], yaw: 4, pitch: 5 };
  assert.deepEqual(vistasDeEscena({ edificios: [] }, [fija], new Map(), { suelo }), [fija]);
  assert.throws(() => vistasDeEscena({ edificios: [] }, [{ id: 'nada' }], new Map(), { suelo }), /no hay parte/);
});

test('sin lista toma las piezas y elementos del modelo', () => {
  const piezas = new Map([
    ['torre', { min: [0, 0, 0], max: [4, 20, 4] }],
    ['vacia', null],
  ]);
  assert.deepEqual(
    vistasDeEscena({ edificios: [] }, undefined, piezas, { suelo }).map((v) => v.nombre),
    ['torre'],
  );
});
