import { useEffect, useRef, useState } from 'react';

import {
  fetchCurrentWeather,
  searchLocations,
  type CurrentWeather,
  type TemperatureUnit,
  type WeatherLocation,
} from '../api/weather';

function describeWeather(code: number) {
  if (code === 0) return 'Ciel dégagé';
  if ([1, 2, 3].includes(code)) return 'Ciel partiellement nuageux';
  if ([45, 48].includes(code)) return 'Brouillard';
  if (code >= 51 && code <= 57) return 'Bruine';
  if (code >= 61 && code <= 67) return 'Pluie';
  if (code >= 71 && code <= 77) return 'Neige';
  if (code >= 80 && code <= 82) return 'Averses';
  if (code >= 85 && code <= 86) return 'Averses de neige';
  if (code >= 95) return 'Orage';
  return 'Conditions inconnues';
}

export default function WeatherWidget() {
  const [weather, setWeather] = useState<CurrentWeather | null>(null);
  const [location, setLocation] = useState<WeatherLocation | null>(null);
  const [units, setUnits] = useState<TemperatureUnit>('celsius');
  const [editing, setEditing] = useState(true);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<WeatherLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const widgetRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
    else widgetRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    const controller = new AbortController();
    if (!editing || query.trim().length < 2) return;

    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchLocations(query.trim(), controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setSearched(true);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setSearchError(requestError instanceof Error ? requestError.message : 'Recherche impossible.');
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, editing]);

  async function selectLocation(selected: WeatherLocation) {
    if (isLoading) return;
    setError('');
    setIsLoading(true);
    try {
      const result = await fetchCurrentWeather(selected.name, units, selected.id);
      setWeather(result);
      setLocation(selected);
      setEditing(false);
      setQuery('');
      setSuggestions([]);
      setSearched(false);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Impossible de charger la météo.');
    } finally {
      setIsLoading(false);
    }
  }

  function openSettings() {
    setUnits(weather?.unit === '°F' ? 'fahrenheit' : 'celsius');
    setError('');
    setSearchError('');
    setQuery('');
    setSuggestions([]);
    setSearched(false);
    setSearching(false);
    setEditing(true);
  }

  if (!editing && weather) {
    return (
      <button
        ref={widgetRef}
        type="button"
        onClick={openSettings}
        aria-label={`Modifier les paramètres météo de ${weather.city}`}
        className="relative flex min-h-72 w-full max-w-sm flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-800 p-7 text-left text-white shadow-xl shadow-blue-900/15 transition hover:-translate-y-1 hover:shadow-2xl focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-indigo-500 motion-reduce:transform-none"
      >
        <span className="flex w-full items-start justify-between gap-4">
          <span>
            <span className="block text-2xl font-semibold">{weather.city}</span>
            <span className="mt-1 block text-sm text-blue-100">{[location?.admin1, weather.country].filter(Boolean).join(', ')}</span>
          </span>
          <span aria-hidden="true" className="rounded-full bg-white/15 px-3 py-1 text-lg">⚙</span>
        </span>
        <span className="my-5 block text-6xl font-light tracking-tight">{weather.temperature.toLocaleString('fr-FR')} {weather.unit}</span>
        <span className="mt-auto block font-medium">{describeWeather(weather.weather_code)}</span>
        <span className="mt-3 block text-xs text-blue-100">Touchez pour modifier</span>
      </button>
    );
  }

  return (
    <section aria-labelledby="weather-title" className="w-full max-w-sm rounded-[2rem] border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/50">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 id="weather-title" className="text-xl font-semibold">Configurer la météo</h2>
        {weather && (
          <button type="button" disabled={isLoading} onClick={() => setEditing(false)} className="text-link text-sm">Annuler</button>
        )}
      </div>
      <label className="mb-4 grid gap-2 text-sm font-medium">
        Unité
        <select className="form-input" value={units} disabled={isLoading} onChange={(event) => setUnits(event.target.value as TemperatureUnit)}>
          <option value="celsius">Celsius (°C)</option>
          <option value="fahrenheit">Fahrenheit (°F)</option>
        </select>
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Rechercher une ville
        <input
          ref={inputRef}
          type="search"
          className="form-input"
          placeholder="Exemple : Lille"
          value={query}
          disabled={isLoading}
          maxLength={100}
          autoComplete="off"
          aria-describedby="weather-search-help"
          onChange={(event) => {
            setQuery(event.target.value);
            setSuggestions([]);
            setSearched(false);
            setSearching(false);
            setSearchError('');
          }}
        />
      </label>
      <p id="weather-search-help" className="mt-2 text-xs leading-5 text-slate-500">Saisissez au moins 2 caractères, puis choisissez une proposition.</p>
      <div aria-live="polite" className="mt-3 text-sm text-slate-500">
        {searching && 'Recherche en cours…'}
        {!searching && searched && suggestions.length === 0 && 'Aucune ville trouvée.'}
        {isLoading && 'Chargement de la météo…'}
      </div>
      {suggestions.length > 0 && (
        <ul aria-label="Villes proposées" className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {suggestions.map((suggestion) => (
            <li key={suggestion.id}>
              <button type="button" disabled={isLoading} onClick={() => void selectLocation(suggestion)} className="w-full px-4 py-3 text-left hover:bg-indigo-50 focus-visible:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:opacity-50">
                <span className="block text-sm font-semibold">{suggestion.name}</span>
                <span className="block text-xs text-slate-500">{[suggestion.admin1, suggestion.country].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {(error || searchError) && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error || searchError}</p>}
      {location && (
        <button type="button" disabled={isLoading} onClick={() => void selectLocation(location)} className="primary-button mt-5 disabled:opacity-50">Appliquer à {location.name}</button>
      )}
    </section>
  );
}
