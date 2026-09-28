export type TemperatureUnit = 'celsius' | 'fahrenheit';

export type WeatherLocation = {
  id: number;
  name: string;
  country: string | null;
  admin1: string | null;
};

export async function searchLocations(
  query: string,
  signal: AbortSignal,
): Promise<WeatherLocation[]> {
  const response = await fetch(
    `/api/weather/locations?${new URLSearchParams({ q: query })}`,
    { signal },
  );
  if (!response.ok)
    throw new Error('La recherche de villes est indisponible. Réessayez.');
  return response.json();
}

export type CurrentWeather = {
  city: string;
  country: string | null;
  temperature: number;
  unit: string;
  weather_code: number;
  observed_at: string;
};

export async function fetchCurrentWeather(
  city: string,
  units: TemperatureUnit,
  locationId?: number,
): Promise<CurrentWeather> {
  const query = new URLSearchParams({ city, units });
  if (locationId !== undefined) query.set('location_id', String(locationId));
  const response = await fetch(`/api/weather/current?${query}`);

  if (response.status === 404) {
    throw new Error('Ville introuvable. Vérifiez son nom.');
  }

  if (!response.ok) {
    throw new Error('La météo est indisponible pour le moment.');
  }

  return (await response.json()) as CurrentWeather;
}

export type WeatherForecast = {
  city: string;
  country: string | null;
  unit: string;
  days: {
    date: string;
    temperature_min: number;
    temperature_max: number;
    weather_code: number;
  }[];
};

export async function fetchWeatherForecast(
  city: string,
  units: TemperatureUnit,
  days: number,
  locationId?: number,
): Promise<WeatherForecast> {
  const query = new URLSearchParams({ city, units, days: String(days) });
  if (locationId !== undefined) query.set('location_id', String(locationId));
  const response = await fetch(`/api/weather/forecast?${query}`);
  if (response.status === 404) throw new Error('Ville introuvable.');
  if (!response.ok) throw new Error('Les prévisions sont indisponibles pour le moment.');
  return response.json();
}
