import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearForecastCache,
  FORECAST_TTL_MS,
  fetchForecast,
  forecastAt,
  parseForecast,
  readForecastCache,
} from '../../src/weather/source.ts';

const place = { id: 'muestra', lat: 40.1, lon: -2.2 };
const now = Date.parse('2026-06-01T10:35:00Z');

function payload(start = Math.floor(now / 3_600_000) * 3_600) {
  return {
    hourly: {
      time: Array.from({ length: 25 }, (_, i) => start + i * 3600),
      weather_code: Array.from({ length: 25 }, (_, i) => (i === 0 ? 61 : 3)),
      cloud_cover: Array(25).fill(80),
      visibility: Array(25).fill(9000),
      precipitation: Array(25).fill(2),
      snowfall: Array(25).fill(0),
      wind_speed_10m: Array(25).fill(12),
    },
  };
}

class MemoryStorage {
  values = new Map();
  get length() {
    return this.values.size;
  }
  key(index) {
    return [...this.values.keys()][index] ?? null;
  }
  getItem(key) {
    return this.values.get(key) ?? null;
  }
  setItem(key, value) {
    this.values.set(key, value);
  }
  removeItem(key) {
    this.values.delete(key);
  }
}

test('parsea una respuesta horaria y convierte códigos y magnitudes a Weather', () => {
  const parsed = parseForecast(payload(), now);
  assert.equal(parsed.hours.length, 25);
  assert.deepEqual(parsed.hours[0].weather, { clouds: 0.8, fog: 0, rain: 0.4, snow: 0, wind: 0.2, storm: false });
  assert.equal(parsed.hours[1].weather.clouds, 0.8);
});

test('rechaza JSON mal formado, listas incompletas y horas desordenadas', () => {
  assert.equal(parseForecast(null), null);
  const short = payload();
  short.hourly.snowfall.pop();
  assert.equal(parseForecast(short), null);
  const unsorted = payload();
  unsorted.hourly.time[3] = unsorted.hourly.time[2];
  assert.equal(parseForecast(unsorted), null);
  const badClouds = payload();
  badClouds.hourly.cloud_cover[0] = 101;
  assert.equal(parseForecast(badClouds), null);
  const unknownCode = payload();
  unknownCode.hourly.weather_code[0] = 100;
  assert.equal(parseForecast(unknownCode), null);
});

test('selecciona la hora UTC actual y comparte la misma referencia Weather', () => {
  const data = parseForecast(payload(), now);
  assert.ok(data);
  const current = forecastAt(data, now);
  assert.equal(current, forecastAt(data, now + 20 * 60_000));
  assert.notEqual(current, forecastAt(data, now + 60 * 60_000));
  assert.equal(forecastAt(data, now + 25 * 60 * 60_000), null);
});

test('valida la caché por coordenadas y expira a las 24 horas exactas', () => {
  const storage = new MemoryStorage();
  const data = parseForecast(payload(), now);
  storage.setItem('pueblo-prevision-v1:muestra:40.1:-2.2', JSON.stringify({ lat: place.lat, lon: place.lon, data }));
  assert.ok(readForecastCache(place, storage, now + FORECAST_TTL_MS - 1));
  assert.equal(readForecastCache(place, storage, now + FORECAST_TTL_MS), null);
  assert.equal(readForecastCache({ ...place, lat: 41 }, storage, now + 10), null);
  storage.setItem('pueblo-prevision-v1:muestra:40.1:-2.2', '{');
  assert.equal(readForecastCache(place, storage, now), null);
});

test('borrar caché elimina solo las previsiones locales', () => {
  const storage = new MemoryStorage();
  storage.setItem('pueblo-prevision-v1:muestra:40.1:-2.2', '{}');
  storage.setItem('pueblo-notas:muestra', 'conservar');
  clearForecastCache(storage);
  assert.equal(storage.getItem('pueblo-prevision-v1:muestra:40.1:-2.2'), null);
  assert.equal(storage.getItem('pueblo-notas:muestra'), 'conservar');
});

test('un fallo HTTP produce error y no necesita red real', async () => {
  const storage = new MemoryStorage();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('fallo', { status: 503 });
  try {
    await assert.rejects(fetchForecast(place, storage), /503/);
    assert.equal(storage.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
