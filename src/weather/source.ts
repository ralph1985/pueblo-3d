import { weatherFromCode, type Weather } from './conditions.ts';

export type ForecastPlace = { id: string; lat: number; lon: number };
export type ForecastHour = { time: number; weather: Weather };
export type ForecastData = { fetchedAt: number; hours: ForecastHour[] };
export const FORECAST_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_PREFIX = 'pueblo-prevision-v1:';
const inFlight = new Map<string, Promise<ForecastData>>();
const memoryCache = new Map<string, ForecastData>();
let cacheGeneration = 0;

function availableStorage(storage?: Storage): Storage | null {
  try {
    return storage ?? (typeof localStorage === 'undefined' ? null : localStorage);
  } catch {
    return null;
  }
}

export function clearForecastCache(storage?: Storage) {
  cacheGeneration += 1;
  memoryCache.clear();
  const target = availableStorage(storage);
  if (!target) return;
  try {
    for (let index = target.length - 1; index >= 0; index -= 1) {
      const key = target.key(index);
      if (key?.startsWith(CACHE_PREFIX)) target.removeItem(key);
    }
  } catch {
    /* Storage puede estar deshabilitado. */
  }
}

function cacheKey(place: ForecastPlace) {
  return `${CACHE_PREFIX}${encodeURIComponent(place.id)}:${place.lat}:${place.lon}`;
}

function finiteArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === 25 && value.every(Number.isFinite);
}

export function parseForecast(value: unknown, fetchedAt = Date.now()): ForecastData | null {
  if (!value || typeof value !== 'object') return null;
  const hourly = (value as { hourly?: unknown }).hourly;
  if (!hourly || typeof hourly !== 'object') return null;
  const data = hourly as Record<string, unknown>;
  const keys = ['time', 'weather_code', 'cloud_cover', 'visibility', 'precipitation', 'snowfall', 'wind_speed_10m'];
  if (keys.some((key) => !finiteArray(data[key]))) return null;
  const arrays = data as Record<string, number[]>;
  const hours: ForecastHour[] = [];
  for (let index = 0; index < 25; index += 1) {
    const time = arrays.time[index];
    const code = arrays.weather_code[index];
    const cloudCover = arrays.cloud_cover[index];
    const visibility = arrays.visibility[index];
    const precipitation = arrays.precipitation[index];
    const snowfall = arrays.snowfall[index];
    const windSpeed = arrays.wind_speed_10m[index];
    if (![time, code, cloudCover, visibility, precipitation, snowfall, windSpeed].every(Number.isFinite)) return null;
    const kind = weatherFromCode(code);
    if (
      kind === null ||
      [visibility, precipitation, snowfall, windSpeed].some((n) => n < 0) ||
      cloudCover < 0 ||
      cloudCover > 100
    )
      return null;
    hours.push({
      time,
      weather: {
        clouds: cloudCover / 100,
        fog: kind === 'fog' ? Math.min(1, Math.max(0.15, 1 - visibility / 10_000)) : 0,
        rain: kind === 'rain' || kind === 'storm' ? Math.min(1, Math.max(0.2, precipitation / 5)) : 0,
        snow: kind === 'snow' ? Math.min(1, Math.max(0.2, snowfall / 3)) : 0,
        wind: Math.min(1, windSpeed / 60),
        storm: kind === 'storm',
      },
    });
  }
  if (
    hours.some(
      (hour, index) => !Number.isInteger(hour.time) || (index > 0 && hour.time !== hours[index - 1].time + 3600),
    )
  )
    return null;
  return { fetchedAt, hours };
}

export function readForecastCache(place: ForecastPlace, storage: Storage, now = Date.now()): ForecastData | null {
  try {
    const raw = storage.getItem(cacheKey(place));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const saved = parsed as { lat?: unknown; lon?: unknown; data?: unknown };
    if (saved.lat !== place.lat || saved.lon !== place.lon || !saved.data || typeof saved.data !== 'object')
      return null;
    const data = saved.data as ForecastData;
    if (!Number.isFinite(data.fetchedAt) || now < data.fetchedAt || now - data.fetchedAt >= FORECAST_TTL_MS)
      return null;
    if (
      !Array.isArray(data.hours) ||
      data.hours.length !== 25 ||
      data.hours.some(
        (h, index) =>
          !h ||
          !Number.isInteger(h.time) ||
          (index > 0 && h.time !== data.hours[index - 1].time + 3600) ||
          !isWeather(h.weather),
      )
    )
      return null;
    return data;
  } catch {
    return null;
  }
}

function isWeather(value: unknown): value is Weather {
  if (!value || typeof value !== 'object') return false;
  const weather = value as Record<string, unknown>;
  return (
    ['clouds', 'fog', 'rain', 'snow', 'wind'].every(
      (key) =>
        typeof weather[key] === 'number' && Number.isFinite(weather[key]) && weather[key] >= 0 && weather[key] <= 1,
    ) && typeof weather.storm === 'boolean'
  );
}

export function forecastAt(data: ForecastData, now = Date.now()): Weather | null {
  const hour = Math.floor(now / 3_600_000) * 3_600;
  const item = data.hours.find((entry) => entry.time === hour);
  return item?.weather ?? null;
}

export async function fetchForecast(place: ForecastPlace, storage?: Storage): Promise<ForecastData> {
  const target = availableStorage(storage);
  const key = cacheKey(place);
  const remembered = memoryCache.get(key);
  const now = Date.now();
  if (remembered && now >= remembered.fetchedAt && now - remembered.fetchedAt < FORECAST_TTL_MS) return remembered;
  const cached = target ? readForecastCache(place, target, now) : null;
  if (cached) {
    memoryCache.set(key, cached);
    return cached;
  }
  const active = inFlight.get(key);
  if (active) return active;
  const generation = cacheGeneration;
  const request = (async () => {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: String(place.lat),
      longitude: String(place.lon),
      hourly: 'weather_code,cloud_cover,visibility,precipitation,snowfall,wind_speed_10m',
      forecast_hours: '25',
      timeformat: 'unixtime',
      timezone: 'GMT',
    }).toString();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (!response.ok) throw new Error(`Open-Meteo respondió ${response.status}`);
      const parsed = parseForecast(await response.json());
      if (!parsed) throw new Error('Respuesta de Open-Meteo no válida');
      if (generation === cacheGeneration) {
        memoryCache.set(key, parsed);
        try {
          target?.setItem(key, JSON.stringify({ lat: place.lat, lon: place.lon, data: parsed }));
        } catch {
          /* Storage puede estar deshabilitado. */
        }
      }
      return parsed;
    } finally {
      clearTimeout(timer);
    }
  })();
  inFlight.set(key, request);
  try {
    return await request;
  } finally {
    if (inFlight.get(key) === request) inFlight.delete(key);
  }
}
