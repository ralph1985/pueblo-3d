import { MathUtils } from 'three';
import type { Ambiente } from '../mundo/hora.ts';
import type { Weather } from './conditions.ts';

export type SkyWeather = Omit<Weather, 'storm'>;

/** Apply the conditions after updating the sky and lighting for the current time. */
export function applyWeather(ambiente: Ambiente, weather: SkyWeather | null) {
  if (!weather) return;
  const { clouds, fog, rain, snow, wind } = weather;
  const overcast = MathUtils.smoothstep(clouds, 0.55, 1);
  ambiente.nubes = clouds;
  ambiente.densidadNiebla = fog;
  ambiente.lluvia = rain;
  ambiente.nieve = snow;
  ambiente.viento = wind;
  ambiente.niebla.lerp(ambiente.nubeLuz, fog * 0.72);
  ambiente.astros = (1 - overcast) * (1 - fog);
  ambiente.intensidad *= MathUtils.lerp(1, 0.24, Math.max(overcast, fog));
  ambiente.ambiente *= MathUtils.lerp(1, 0.84, Math.max(overcast, fog));
}
