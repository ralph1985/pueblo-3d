import assert from 'node:assert/strict';
import test from 'node:test';
import { actualizarAmbiente, crearAmbiente } from '../../src/mundo/hora.ts';
import { applyWeather } from '../../src/weather/apply.ts';
import { hasPrecipitation, readWeather, WEATHER_PRESETS, weatherFromCode } from '../../src/weather/conditions.ts';

const instant = Date.parse('2026-04-12T14:25Z');
const daylight = () => actualizarAmbiente(crearAmbiente(), instant, 40, -2);

test('el modo decorativo conserva el ambiente de la hora elegida', () => {
  const scene = daylight();
  applyWeather(scene, null);
  assert.deepEqual(scene, daylight());
});

test('los tres cielos cambian nubes, visibilidad y luz sin mover los astros', () => {
  const baseline = daylight();
  const scene = daylight();
  applyWeather(scene, WEATHER_PRESETS.despejado);
  assert.equal(scene.nubes, 0);
  assert.equal(scene.intensidad, baseline.intensidad);

  applyWeather(scene, WEATHER_PRESETS.nublado);
  assert.equal(scene.nubes, 1);
  assert.equal(scene.astros, 0);
  assert.ok(scene.intensidad < baseline.intensidad);

  applyWeather(actualizarAmbiente(scene, instant, 40, -2), WEATHER_PRESETS.niebla);
  assert.equal(scene.densidadNiebla, 1);
  assert.equal(scene.astros, 0);
  assert.deepEqual(scene.haciaSol, baseline.haciaSol);
  assert.deepEqual(actualizarAmbiente(scene, instant, 40, -2), baseline);
});

test('los códigos WMO distinguen nubes, niebla y los tipos de precipitación', () => {
  assert.deepEqual([0, 3, 45, 48, 57, 82, 77, 86, 95, 99, 100].map(weatherFromCode), [
    'clouds',
    'clouds',
    'fog',
    'fog',
    'rain',
    'rain',
    'snow',
    'snow',
    'storm',
    'storm',
    null,
  ]);
});

test('lluvia y nieve aplican sus partículas y su viento y volver al cielo decorativo lo restaura', () => {
  const scene = daylight();
  for (const [choice, rain, snow] of [
    ['lluvia', 1, 0],
    ['nieve', 0, 1],
  ]) {
    assert.equal(readWeather(choice), choice);
    assert.ok(hasPrecipitation(choice));
    applyWeather(actualizarAmbiente(scene, instant, 40, -2), WEATHER_PRESETS[choice]);
    assert.deepEqual([scene.lluvia, scene.nieve], [rain, snow]);
    assert.ok(scene.viento > 0);
  }
  assert.equal(hasPrecipitation('niebla'), false);
  assert.equal(hasPrecipitation(null), false);
  assert.deepEqual(actualizarAmbiente(scene, instant, 40, -2), daylight());
});
