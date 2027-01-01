import assert from 'node:assert/strict';
import test from 'node:test';
import { cieloDelDia } from '../../src/mundo/hora.ts';
import { conEfecto, EFECTOS, getAjustes, leerAjustes, recortar, recorteBase, setAjustes } from '../../src/ajustes.ts';

const leer = (texto) => leerAjustes(new URLSearchParams(texto));

test('la dirección fija los ajustes de partida e ignora lo que no conoce', () => {
  const todo = Object.fromEntries(EFECTOS.map((e) => [e, true]));
  assert.deepEqual(leer(''), { calidad: 'automatica', hora: null, tiempo: null, efectos: todo, navidad: 'automatica' });
  assert.equal(leer('tiempo=decorativo').tiempo, 'decorativo');
  assert.deepEqual(leer('calidad=normal&hora=21:30&tiempo=niebla&sin=nubes,relieve,inventado'), {
    calidad: 'normal',
    hora: 21.5,
    tiempo: 'niebla',
    efectos: { ...todo, nubes: false, relieve: false },
    navidad: 'automatica',
  });
  assert.deepEqual(leer('calidad=altisima&hora=99&tiempo=constructor&sin='), {
    calidad: 'automatica',
    hora: null,
    tiempo: null,
    efectos: todo,
    navidad: 'automatica',
  });
});

test('la calidad baja quita todos los efectos sin olvidar cuáles se querían', () => {
  const a = leer('calidad=baja&sin=hierba');
  assert.ok(EFECTOS.every((e) => !conEfecto(a, e)));
  assert.deepEqual(recorteBase(a, false), {
    dpr: 1,
    sombras: false,
    oclusion: false,
    hierba: false,
    precipitacion: false,
  });
  const normal = { ...a, calidad: 'normal' };
  assert.deepEqual(
    EFECTOS.filter((e) => !conEfecto(normal, e)),
    ['hierba'],
  );
  assert.deepEqual(
    [true, false].map((t) => recorteBase(normal, t).dpr),
    [1.5, 2],
  );
});

test('cambiar un ajuste descarta el recorte automático y parte de lo pedido', () => {
  const { base } = getAjustes();
  recortar({ ...base, dpr: 1, sombras: false });
  assert.equal(getAjustes().recorte.sombras, false);
  assert.equal(getAjustes().base, base, 'lo pedido no cambia al recortar');
  setAjustes({ efectos: { ...getAjustes().efectos, hierba: false } });
  assert.deepEqual(getAjustes().recorte, { ...base, hierba: false });
  assert.equal(getAjustes().recorte, getAjustes().base);
});

test('cambiar la hora o el tiempo no deshace los recortes de la calidad automática', () => {
  const recorte = { ...getAjustes().recorte, hierba: false };
  recortar(recorte);
  const { base } = getAjustes();
  setAjustes({ hora: 21, tiempo: 'nublado' });
  assert.equal(getAjustes().hora, 21);
  assert.equal(getAjustes().tiempo, 'nublado');
  assert.equal(getAjustes().recorte, recorte);
  assert.equal(getAjustes().base, base);
});

test('la barra de la hora sigue al sol del lugar y del día', () => {
  const brillo = (dia, hora) => {
    const c = cieloDelDia(Date.parse(`${dia}T12:00Z`), 40, -2)[hora * 2];
    return [1, 3, 5].reduce((s, i) => s + parseInt(c.slice(i, i + 2), 16), 0);
  };
  assert.ok(brillo('2026-12-21', 13) > 2 * brillo('2026-12-21', 2));
  assert.ok(
    brillo('2026-06-21', 20) > 1.5 * brillo('2026-12-21', 20),
    'a las ocho, en junio es de día y en diciembre no',
  );
});
