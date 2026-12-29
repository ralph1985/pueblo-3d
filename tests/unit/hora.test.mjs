import assert from 'node:assert/strict';
import test from 'node:test';
import { Color } from 'three';
import {
  actualizarAmbiente,
  crearAmbiente,
  horaLocal,
  instante,
  leerHora,
  posicionSol,
  ventanasConLuz,
} from '../../src/mundo/hora.ts';

const RAD = Math.PI / 180;
const MADRID = [40.4168, -3.7038];
const grados = (utc, [lat, lon] = MADRID) => {
  const { elevacion, acimut } = posicionSol(Date.parse(utc), lat, lon);
  return { elevacion: elevacion / RAD, acimut: (acimut / RAD + 360) % 360 };
};
const cerca = (real, esperado, margen, que) =>
  assert.ok(Math.abs(real - esperado) <= margen, `${que}: ${real} frente a ${esperado}`);

test('el sol culmina al sur con la altura que da la latitud y la estación', () => {
  // 90° − latitud ± oblicuidad, en el mediodía solar de Madrid.
  for (const [utc, altura] of [
    ['2026-06-21T12:17Z', 73.0],
    ['2026-12-21T12:13Z', 26.1],
    ['2026-03-20T12:22Z', 49.5],
  ]) {
    const { elevacion, acimut } = grados(utc);
    cerca(elevacion, altura, 0.4, `altura ${utc}`);
    cerca(acimut, 180, 1.5, `acimut ${utc}`);
  }
});

test('sale por el este y se pone por el oeste a su hora', () => {
  // Ortos y ocasos oficiales de Madrid: el centro del sol está a −0,83°.
  for (const [utc, lado] of [
    ['2026-06-21T04:44Z', 58],
    ['2026-06-21T19:48Z', 302],
    ['2026-12-21T07:34Z', 121],
    ['2026-12-21T16:51Z', 239],
  ]) {
    const { elevacion, acimut } = grados(utc);
    cerca(elevacion, -0.83, 0.6, `altura ${utc}`);
    cerca(acimut, lado, 2, `acimut ${utc}`);
  }
});

test('la hora de la URL admite decimales y minutos y descarta lo demás', () => {
  assert.equal(leerHora('20.5'), 20.5);
  assert.equal(leerHora('20:30'), 20.5);
  assert.equal(leerHora('0'), 0);
  for (const mala of [null, '', '24', '12:60', '-3', 'noche', '8:5']) assert.equal(leerHora(mala), null, String(mala));
});

test('la hora fija es la peninsular del día, en invierno y en verano', () => {
  for (const utc of ['2026-01-15T23:30Z', '2026-07-15T09:10Z']) {
    const t = Date.parse(utc);
    cerca(horaLocal(instante(t, 21.25)), 21.25, 1e-6, utc);
    assert.equal(instante(t, null), t);
  }
  assert.equal(horaLocal(Date.parse('2026-01-15T12:00Z')), 13);
  assert.equal(horaLocal(Date.parse('2026-07-15T12:00Z')), 14);
});

test('con el sol alto se conserva el aspecto de siempre', () => {
  const a = actualizarAmbiente(crearAmbiente(), Date.parse('2026-06-21T12:17Z'), ...MADRID);
  const hex = (c) => `#${c.getHexString()}`;
  assert.deepEqual([a.cenit, a.medio, a.horizonte, a.niebla, a.luz, a.cielo, a.suelo].map(hex), [
    '#5f8fcf',
    '#a9c3df',
    '#e6d8c0',
    '#e6d8c0',
    '#fff0d6',
    '#dfe9f7',
    '#9c8466',
  ]);
  assert.deepEqual([a.intensidad, a.ambiente, a.noche], [2.4, 1.05, 0]);
});

test('el día avanza sin saltos y siempre deja ver el pueblo', () => {
  const previo = crearAmbiente(),
    a = crearAmbiente(),
    inicio = Date.parse('2026-12-21T00:00Z');
  actualizarAmbiente(previo, inicio, ...MADRID);
  for (let m = 1; m <= 1440; m++) {
    actualizarAmbiente(a, inicio + m * 60000, ...MADRID);
    for (const k of Object.keys(a)) {
      if (a[k] instanceof Color) {
        const salto = Math.max(...['r', 'g', 'b'].map((c) => Math.abs(a[k][c] - previo[k][c])));
        assert.ok(salto < 0.03, `${k} salta ${salto} en el minuto ${m}`);
        previo[k].copy(a[k]);
      } else if (typeof a[k] === 'number') {
        assert.ok(Math.abs(a[k] - previo[k]) < 0.05, `${k} salta en el minuto ${m}`);
        previo[k] = a[k];
      }
    }
    assert.ok(a.ambiente >= 1 && a.haciaLuz.y >= 0.09, `luz insuficiente en el minuto ${m}`);
    cerca(a.haciaLuz.length(), 1, 1e-9, 'dirección de la luz');
  }
});

test('por la mañana la luz viene del este y a mediodía del sur', () => {
  const manana = actualizarAmbiente(crearAmbiente(), Date.parse('2026-06-21T06:00Z'), ...MADRID).haciaSol;
  assert.ok(manana.x > 0.8 && manana.y > 0);
  const mediodia = actualizarAmbiente(crearAmbiente(), Date.parse('2026-12-21T12:13Z'), ...MADRID).haciaSol;
  assert.ok(mediodia.z > 0.8 && Math.abs(mediodia.x) < 0.05);
});

test('las ventanas se encienden al cenar, casi ninguna de madrugada y sin saltos', () => {
  assert.ok(ventanasConLuz(21) > 0.5 && ventanasConLuz(4) < 0.05);
  assert.equal(ventanasConLuz(0), ventanasConLuz(24));
  for (let k = 0; k < 240; k++)
    assert.ok(Math.abs(ventanasConLuz((k + 1) / 10) - ventanasConLuz(k / 10)) < 0.03, String(k / 10));
  const a = actualizarAmbiente(crearAmbiente(), Date.parse('2026-12-21T12:00Z'), ...MADRID);
  assert.equal(a.dentro.value.y, 0, 'de día no se notan');
  assert.ok(actualizarAmbiente(a, Date.parse('2026-12-21T20:00Z'), ...MADRID).dentro.value.y > 0.9);
});
