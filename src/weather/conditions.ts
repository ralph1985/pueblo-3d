export const WEATHER_OPTIONS = [
  { value: 'despejado', label: 'Despejado' },
  { value: 'nublado', label: 'Nublado' },
  { value: 'niebla', label: 'Niebla' },
  { value: 'lluvia', label: 'Lluvia' },
  { value: 'nieve', label: 'Nieve' },
] as const;

export type WeatherChoice = (typeof WEATHER_OPTIONS)[number]['value'];
export type WeatherSelection = WeatherChoice | 'decorativo' | null;

export type Weather = {
  clouds: number;
  fog: number;
  rain: number;
  snow: number;
  wind: number;
  storm: boolean;
};

export const WEATHER_PRESETS = {
  despejado: { clouds: 0, fog: 0, rain: 0, snow: 0, wind: 0, storm: false },
  nublado: { clouds: 1, fog: 0, rain: 0, snow: 0, wind: 0, storm: false },
  niebla: { clouds: 0.75, fog: 1, rain: 0, snow: 0, wind: 0, storm: false },
  lluvia: { clouds: 1, fog: 0.16, rain: 1, snow: 0, wind: 0.65, storm: false },
  nieve: { clouds: 0.9, fog: 0.24, rain: 0, snow: 1, wind: 0.24, storm: false },
} satisfies Record<WeatherChoice, Weather>;

export function weatherForChoice(selection: WeatherSelection, forecast: Weather | null): Weather | null {
  if (selection === null) return forecast;
  return selection === 'decorativo' ? null : WEATHER_PRESETS[selection];
}

export function hasPrecipitation(weather: Weather | null) {
  return weather !== null && (weather.rain > 0 || weather.snow > 0);
}

export function readWeather(value: string | null): WeatherSelection {
  if (value === 'decorativo') return value;
  return WEATHER_OPTIONS.find((option) => option.value === value)?.value ?? null;
}

/** Present-weather codes used by Open-Meteo. */
export function weatherFromCode(code: number) {
  switch (code) {
    case 0:
    case 1:
    case 2:
    case 3:
      return 'clouds';
    case 45:
    case 48:
      return 'fog';
    case 51:
    case 53:
    case 55:
    case 56:
    case 57:
    case 61:
    case 63:
    case 65:
    case 66:
    case 67:
    case 80:
    case 81:
    case 82:
      return 'rain';
    case 71:
    case 73:
    case 75:
    case 77:
    case 85:
    case 86:
      return 'snow';
    case 95:
    case 96:
    case 99:
      return 'storm';
    default:
      return null;
  }
}
