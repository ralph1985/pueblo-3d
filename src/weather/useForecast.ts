import { useEffect, useState } from 'react';
import { fetchForecast, forecastAt, FORECAST_TTL_MS, type ForecastPlace } from './source.ts';
import type { Weather } from './conditions.ts';

export type ForecastStatus = 'idle' | 'loading' | 'ready' | 'unavailable';
export type ForecastState = { weather: Weather | null; status: ForecastStatus };
type InternalForecastState = ForecastState & { key: string | null };

export function useForecast(place: ForecastPlace | null): ForecastState {
  const id = place?.id ?? null;
  const lat = place?.lat ?? null;
  const lon = place?.lon ?? null;
  const [state, setState] = useState<InternalForecastState>({ weather: null, status: 'idle', key: null });
  const placeKey =
    id && lat !== null && lon !== null && Number.isFinite(lat) && Number.isFinite(lon) ? `${id}:${lat}:${lon}` : null;

  useEffect(() => {
    if (id === null || lat === null || lon === null || !id || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      setState({ weather: null, status: 'idle', key: null });
      return;
    }
    let active = true;
    const selected = { id, lat, lon };
    const selectedKey = `${id}:${lat}:${lon}`;
    let data: Awaited<ReturnType<typeof fetchForecast>> | null = null;
    let hourTimer: ReturnType<typeof setTimeout> | undefined;
    let loading = false;
    setState({ weather: null, status: 'loading', key: selectedKey });

    const updateHour = () => {
      if (!active || document.visibilityState === 'hidden') return;
      clearTimeout(hourTimer);
      const now = Date.now();
      if (data && now - data.fetchedAt >= FORECAST_TTL_MS) {
        data = null;
        setState({ weather: null, status: 'loading', key: selectedKey });
        load();
        return;
      }
      const weather = data ? forecastAt(data, now) : null;
      setState(
        weather
          ? { weather, status: 'ready', key: selectedKey }
          : { weather: null, status: data ? 'unavailable' : 'loading', key: selectedKey },
      );
      const hourDelay = 3_600_000 - (now % 3_600_000) + 20;
      const expiryDelay = data ? Math.max(20, data.fetchedAt + FORECAST_TTL_MS - now) : hourDelay;
      const delay = Math.min(hourDelay, expiryDelay);
      hourTimer = setTimeout(updateHour, delay);
    };
    function load() {
      if (document.visibilityState === 'hidden' || loading) return;
      loading = true;
      void fetchForecast(selected).then(
        (result) => {
          loading = false;
          if (!active) return;
          data = result;
          updateHour();
        },
        () => {
          loading = false;
          if (active) setState({ weather: null, status: 'unavailable', key: selectedKey });
        },
      );
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (hourTimer) clearTimeout(hourTimer);
        load();
      } else if (hourTimer) clearTimeout(hourTimer);
    };
    load();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      if (hourTimer) clearTimeout(hourTimer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [id, lat, lon]);

  if (state.key !== placeKey) return { weather: null, status: placeKey ? 'loading' : 'idle' };
  return { weather: state.weather, status: state.status };
}
