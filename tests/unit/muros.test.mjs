import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  enEscena,
  largoDe,
  largoInicial,
  lineaDe,
  muroEn,
  puntoDe,
  respuestaEn,
  retoque,
  sinMuros,
  trozo,
  zonasSinTapias,
} from '../../src/campo/muros.ts';
import { geoDe, respuestasDelEnvio } from '../../src/campo/respuestas.ts';
import { documentoLote } from '../../src/campo/lote.ts';
import { despejarTapias } from '../../src/modelos/tapias.ts';

const origen = { nombre: 'Prueba', lat: 40, lon: -2, alt: 0 };
// Un muro largo en ángulo, otro paralelo a un metro y otro que lo cruza.
const largo = [0, 0, 20, 0, 20, 10],
  paralelo = [0, 1, 20, 1],
  cruzado = [10, -5, 10, 5];
const tapias = [largo, paralelo, cruzado];
const total = (ts) => ts.reduce((n, t) => n + largoDe(t), 0);

test('se elige el muro más cercano y a qué distancia de su principio', () => {
  assert.equal(muroEn(tapias, 5, 0.8).muro, 1);
  const m = muroEn(tapias, 20.2, 4);
  assert.deepEqual([m.muro, Math.round(m.s)], [0, 24]);
  assert.equal(muroEn(tapias, 5, 8), null);
});

test('el trozo se centra en el toque, dobla las esquinas y no se sale', () => {
  assert.deepEqual(trozo(largo, 10, 8), [6, 0, 14, 0]);
  assert.deepEqual(trozo(largo, 20, 3), [18.5, 0, 20, 0, 20, 1.5]);
  assert.deepEqual(trozo(largo, 0, 8), [0, 0, 8, 0]);
  assert.deepEqual(trozo(largo, 30, 8), [20, 2, 20, 10]);
  assert.deepEqual(trozo(largo, 5, null), largo);
  assert.deepEqual(trozo([0, 0, 2, 0], 1, 8), [0, 0, 2, 0]);
  // Al tocarlo se marca entero, salvo los cerramientos muy largos.
  assert.equal(largoInicial(largo), null);
  assert.equal(largoInicial([0, 0, 40, 0]), null);
  assert.equal(largoInicial([0, 0, 41, 0]), 8);
});

test('la zona de sinTapias quita ese trozo y nada más, aunque cambie el índice', () => {
  const m = muroEn(tapias, 5, 0);
  const linea = lineaDe(tapias, { clase: 'tapia', muro: m.muro, s: m.s, largo: 3, x: 5, z: 0 });
  // Se ha regenerado: los tramos cambian de orden y se desplazan unos centímetros.
  const nuevas = [paralelo, cruzado, largo.map((v) => v + 0.1)];
  const salida = despejarTapias({ tapias: nuevas, tapiaTipos: [] }, zonasSinTapias(linea)).tapias;
  assert.ok(Math.abs(total(nuevas) - total(salida) - 3) <= 1, `${total(nuevas) - total(salida)}`);
  for (const intacto of [paralelo, cruzado]) {
    assert.equal(
      salida.filter((t) => t[1] === intacto[1] && t[0] === intacto[0]).reduce((n, t) => n + largoDe(t), 0),
      largoDe(intacto),
    );
  }
  // Si el muro ya no está, no se borra ningún otro.
  assert.equal(
    total(despejarTapias({ tapias: [paralelo, cruzado] }, zonasSinTapias(linea)).tapias),
    total([paralelo, cruzado]),
  );
});

test('las coordenadas sobreviven a un cambio de origen', () => {
  const linea = [6, 0, 14, 0];
  const movida = enEscena({ ...origen, lon: -2.001 }, geoDe(origen, linea));
  assert.ok(movida[0] - 6 > 80 && movida[0] - 6 < 90);
  enEscena(origen, geoDe(origen, linea)).forEach((v, i) => assert.ok(Math.abs(v - linea[i]) <= 0.02));
});

test('el retoque apunta al centro del trozo', () => {
  assert.deepEqual(retoque([18.5, 0, 20, 0, 20, 1.5]), { en: [20, 0], r: 1.5, quitar: true });
  assert.deepEqual(retoque([3, 4], true), { en: [3, 4], r: 1.5, contencion: false });
});

test('solo se esconde lo marcado como «No existe»', () => {
  const muro = (respuesta, clase, linea) => ({ tipo: 'muro', respuesta, clase, linea });
  const s = sinMuros([
    muro('no-existe', 'tapia', [6, 0, 14, 0]),
    muro('no-existe', 'contencion', [3, 4]),
    muro('no-existe', null, [9, 9]),
    muro('distinto', 'tapia', [0, 1, 3, 1]),
    muro('falta', null, [1, 1]),
    { tipo: 'punto' },
  ]);
  assert.deepEqual(s, { zonas: zonasSinTapias([6, 0, 14, 0]), contencion: [[3, 4, 1.5]] });
  assert.deepEqual(puntoDe(largo, 10), [9.99, 0]);
});

test('una respuesta se vuelve a encontrar al tocar el mismo trozo', () => {
  const r = [{ tipo: 'muro', linea: [6, 0, 14, 0] }, { tipo: 'muro', linea: [30, 30] }, { tipo: 'punto' }];
  assert.equal(respuestaEn(r, 8, 0.2), r[0]);
  assert.equal(respuestaEn(r, 30.5, 30), r[1]);
  assert.equal(respuestaEn(r, 8, 1), undefined);
});

test('una respuesta con foto pendiente solo va con su foto', () => {
  const respuestas = [{ id: 'sola' }, { id: 'con' }, { id: 'vieja', compartida: 'x' }];
  const fotos = [
    { id: 'f1', respuesta: 'con' },
    { id: 'f2', respuesta: 'con' },
  ];
  const ids = (e, todas) => respuestasDelEnvio(respuestas, fotos, e, todas).map((r) => r.id);
  assert.deepEqual(ids([{ id: 'f1' }]), ['sola']);
  assert.deepEqual(ids(fotos), ['sola', 'con']);
  assert.deepEqual(ids([], true), ['sola', 'vieja']);
});

test('el lote lleva las respuestas con su versión, sin la marca local', () => {
  assert.equal('respuestas' in documentoLote('p', origen, []), false);
  const lote = documentoLote('p', origen, [], new Date(), false, [{ id: 'a', compartida: 'x' }]);
  assert.deepEqual([lote.version, lote.formatoRespuestas, lote.respuestas], [1, 1, [{ id: 'a' }]]);
});
