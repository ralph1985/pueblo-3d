import assert from 'node:assert/strict';
import test from 'node:test';
import { leerAjustes } from '../../src/ajustes.ts';
import {
  borrarPreferencias,
  guardarColaborador,
  guardarPreferencias,
  leerColaborador,
  leerPreferencias,
  recordarRecorrido,
  recordarTutorial,
  recorridoVisto,
  tutorialVisto,
} from '../../src/preferencias.ts';

const memoria = (datos = {}) => ({
  datos,
  getItem: (k) => datos[k] ?? null,
  setItem(k, v) {
    datos[k] = v;
  },
  removeItem(k) {
    delete datos[k];
  },
});
const bloqueado = {
  getItem() {
    throw new Error('bloqueado');
  },
  setItem() {
    throw new Error('bloqueado');
  },
  removeItem() {
    throw new Error('bloqueado');
  },
};

test('se recuerda cada cambio sin perder los anteriores', () => {
  const a = memoria();
  guardarPreferencias({ calidad: 'normal' }, a);
  guardarPreferencias({ efectos: { hierba: false } }, a);
  guardarPreferencias({ efectos: { nubes: false } }, a);
  assert.deepEqual(leerPreferencias(a), { calidad: 'normal', efectos: { hierba: false, nubes: false } });
});

test('la dirección manda sobre lo recordado', () => {
  const guardado = { calidad: 'baja', efectos: { hierba: false } };
  const leer = (t) => leerAjustes(new URLSearchParams(t), guardado);
  assert.equal(leer('').calidad, 'baja');
  assert.equal(leer('').efectos.hierba, false);
  assert.equal(leer('').hora, null);
  assert.equal(leer('calidad=normal').calidad, 'normal');
  assert.deepEqual([leer('sin=nubes').efectos.hierba, leer('sin=nubes').efectos.nubes], [true, false]);
});

test('los datos corruptos o el almacenamiento bloqueado no rompen el visor', () => {
  for (const texto of ['{', 'null', '7', '{"calidad":"otra","efectos":{"hierba":"no"}}']) {
    const p = leerPreferencias(memoria({ 'pueblo-ajustes': texto }));
    assert.equal(p.calidad, undefined);
    assert.deepEqual(p.efectos ?? {}, {});
  }
  guardarPreferencias({ calidad: 'baja' }, bloqueado);
  recordarTutorial(bloqueado);
  assert.equal(tutorialVisto(bloqueado), false);
  recordarRecorrido('muros', bloqueado);
  assert.equal(recorridoVisto('muros', bloqueado), false);
  assert.deepEqual(leerPreferencias(bloqueado), {});
});

test('borrar olvida preferencias y tutorial, pero no las notas', () => {
  const a = memoria({ 'otra-clave': '[]', 'pueblo-mira': '1' });
  guardarPreferencias({ calidad: 'baja' }, a);
  recordarTutorial(a);
  recordarRecorrido('muros', a);
  assert.equal(tutorialVisto(a), true);
  borrarPreferencias(a);
  assert.deepEqual(a.datos, { 'otra-clave': '[]' });
});

test('cada tutorial del modo campo se recuerda por separado y sin tocar el general', () => {
  const a = memoria();
  recordarRecorrido('camara', a);
  assert.deepEqual([recorridoVisto('camara', a), recorridoVisto('muros', a), tutorialVisto(a)], [true, false, false]);
  recordarRecorrido('muros', a);
  recordarRecorrido('muros', a);
  assert.equal(a.datos['pueblo-campo-tutorial'], 'camara muros');
});

test('el nombre para los créditos se recuerda, se quita al desmarcar y se borra con lo demás', () => {
  const a = memoria();
  assert.equal(leerColaborador(a), null);
  // Marcada y todavía sin nombre.
  guardarColaborador('', a);
  assert.equal(leerColaborador(a), '');
  guardarColaborador('Vecina Inventada', a);
  assert.equal(leerColaborador(a), 'Vecina Inventada');
  guardarColaborador(null, a);
  assert.deepEqual(a.datos, {});
  guardarColaborador('Vecina Inventada', a);
  borrarPreferencias(a);
  assert.deepEqual(a.datos, {});
  guardarColaborador('x', bloqueado);
  assert.equal(leerColaborador(bloqueado), null);
});
