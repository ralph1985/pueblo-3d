import assert from 'node:assert/strict';
import test from 'node:test';
import { AjusteCalidad, describirRecorte, pasosDeRecorte } from '../../src/calidad.ts';

const movil = { dpr: 1.5, sombras: true, oclusion: true, hierba: true, precipitacion: true };
const escritorio = { ...movil, dpr: 2 };

/** Simula una visita. `fps` dice a cuánto va el dispositivo con cada recorte. */
function visitar(inicial, tactil, segundos, fps) {
  const ajuste = new AjusteCalidad(inicial, pasosDeRecorte(tactil, inicial, false)),
    cambios = [];
  let actual = inicial;
  for (let t = 0; t < segundos;) {
    const dt = 1 / fps(actual, t);
    t += dt;
    const nuevo = ajuste.fotograma(dt);
    if (nuevo) cambios.push(describirRecorte(inicial, (actual = nuevo)).join(' + ') || 'nada');
  }
  return { actual, cambios };
}

test('un dispositivo que va bien no pierde nada', () => {
  assert.deepEqual(visitar(movil, true, 120, () => 57).cambios, []);
  assert.deepEqual(visitar(escritorio, false, 120, () => 41).cambios, []);
});

test('la precipitación es el primer recorte y se omite si la escena no tiene precipitación', () => {
  assert.deepEqual(pasosDeRecorte(true, movil)[0], { precipitacion: false });
  assert.deepEqual(pasosDeRecorte(true, movil, false)[0], { dpr: 1.15 });
  assert.deepEqual(pasosDeRecorte(true, { ...movil, precipitacion: false })[0], { dpr: 1.15 });
});

test('incorporar lluvia durante la visita conserva los recortes ya aplicados', () => {
  const ajuste = new AjusteCalidad(movil, pasosDeRecorte(true, movil, false));
  ajuste.considerarPrecipitacion(true);
  assert.deepEqual(ajuste.fotograma(3), null);
  // Tras el tramo de confirmación, prueba la precipitación sin reconstruir el estado.
  let cambio = null;
  for (let i = 0; i < 500 && !cambio; i++) cambio = ajuste.fotograma(1 / 30);
  assert.equal(cambio?.precipitacion, false);
  assert.equal(cambio?.hierba, true);
});

test('un recorte de precipitación pierde la muestra al despejarse y puede volver a probarse', () => {
  const ajuste = new AjusteCalidad(movil, pasosDeRecorte(true, movil));
  let recorte = null;
  for (let i = 0; i < 500 && !recorte; i++) recorte = ajuste.fotograma(1 / 30);
  assert.equal(recorte?.precipitacion, false);
  assert.deepEqual(ajuste.considerarPrecipitacion(false), movil);
  ajuste.considerarPrecipitacion(true);
  recorte = null;
  for (let i = 0; i < 500 && !recorte; i++) recorte = ajuste.fotograma(1 / 30);
  assert.equal(recorte?.precipitacion, false);
});

test('con los FPS limitados a 30 prueba, no gana nada y lo deja todo como estaba', () => {
  const { actual, cambios } = visitar(movil, true, 120, () => 30);
  assert.deepEqual(actual, movil);
  // Si bajar algo la resolución no sirve, no insiste con bajarla más.
  assert.deepEqual(cambios, ['resolución 1.15', 'sin hierba', 'sin sombras', 'sin oclusión', 'nada']);
});

test('los tirones del arranque no hacen que un recorte inútil parezca una mejora', () => {
  // Limitado a 30 FPS, con un fotograma largo de cada quince durante los primeros segundos.
  let k = 0;
  const { actual } = visitar(movil, true, 120, (_, t) => (t < 11 && ++k % 15 === 0 ? 4 : 30));
  assert.deepEqual(actual, movil);
});

test('una vista pesada pasajera no recorta nada', () => {
  assert.deepEqual(visitar(movil, true, 60, (_, t) => (t > 20 && t < 25 ? 20 : 57)).cambios, []);
});

test('conserva lo justo cuando el límite es la resolución', () => {
  const { actual, cambios } = visitar(movil, true, 120, ({ dpr }) => 30 * (1.5 / dpr) ** 2);
  assert.deepEqual(cambios, ['resolución 1.15']);
  assert.equal(actual.oclusion, true);
});

test('acumula recortes hasta agotarlos en un dispositivo muy lento', () => {
  const { actual } = visitar(
    escritorio,
    false,
    120,
    (r) => 10 * (2 / r.dpr) * (r.sombras ? 1 : 1.3) * (r.oclusion ? 1 : 1.1) * (r.hierba ? 1 : 1.2),
  );
  assert.deepEqual(actual, { ...escritorio, dpr: 1, sombras: false, oclusion: false, hierba: false });
});

test('deshace la resolución si lo que pesa son las sombras', () => {
  const { actual, cambios } = visitar(escritorio, false, 120, (r) => (r.sombras ? 25 : 55));
  assert.deepEqual(cambios, ['resolución 1.25', 'sin hierba', 'sin sombras']);
  assert.deepEqual(actual, { ...escritorio, sombras: false });
});

test('ignora la carga inicial, los tirones y la vuelta de segundo plano', () => {
  assert.deepEqual(visitar(movil, true, 60, (_, t) => (t < 2.9 ? 10 : 58)).cambios, []);
  const ajuste = new AjusteCalidad(movil, pasosDeRecorte(true, movil));
  for (let i = 0; i < 300; i++) assert.equal(ajuste.fotograma(1 / 55), null);
  // Cada vuelta empieza con un segundo largo de fotogramas lentos, que no cuenta.
  for (let k = 0; k < 40; k++) {
    assert.equal(ajuste.fotograma(30), null);
    for (let i = 0; i < 14; i++) assert.equal(ajuste.fotograma(0.1), null);
  }
});

test('omite lo que ya está quitado y las resoluciones que la pantalla no supera', () => {
  const paso = (tactil, inicial) =>
    pasosDeRecorte(tactil, { ...movil, ...inicial }, false).map((p) => Object.entries(p)[0].join(' '));
  assert.deepEqual(paso(false, { dpr: 1, hierba: false }), ['sombras false', 'oclusion false']);
  assert.deepEqual(paso(true, { dpr: 1.1, sombras: false }), ['hierba false', 'oclusion false', 'dpr 1']);
});
