import { CalendarDays, CloudSun, LoaderCircle, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { useEffect, useId, useRef, useState } from 'react';

import {
  fetchCurrentWeather,
  fetchWeatherForecast,
  type WeatherForecast,
  searchLocations,
  type CurrentWeather,
  type TemperatureUnit,
  type WeatherLocation,
} from '../api/weather';
import { useTimer } from '../lib/timer';
import type { WidgetInstanceProps } from './types';

function weatherSkin(code: number) {
  if (code === 0) return 'from-amber-400 via-orange-500 to-rose-600';
  if ([1, 2, 3].includes(code)) return 'from-sky-500 via-blue-600 to-indigo-800';
  if ([45, 48].includes(code)) return 'from-slate-400 via-slate-600 to-slate-800';
  if (code >= 51 && code <= 57) return 'from-sky-500 via-slate-600 to-slate-800';
  if (code >= 61 && code <= 67) return 'from-sky-600 via-blue-700 to-slate-900';
  if (code >= 71 && code <= 77) return 'from-sky-300 via-sky-500 to-indigo-700';
  if (code >= 80 && code <= 82) return 'from-blue-600 via-indigo-700 to-slate-900';
  if (code >= 85 && code <= 86) return 'from-cyan-300 via-sky-500 to-indigo-700';
  if (code >= 95) return 'from-violet-500 via-purple-700 to-slate-900';
  return 'from-slate-500 via-slate-600 to-slate-800';
}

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

export default function WeatherWidget({
  mode = 'current',
  instanceId,
  initialConfig,
  refreshRate,
  onSave,
}: {
  mode?: 'current' | 'forecast';
} & WidgetInstanceProps) {
  const titleId = useId();
  const helpId = useId();
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [days, setDays] = useState(Number(initialConfig.days) || 5);
  const isForecast = mode === 'forecast';
  const [weather, setWeather] = useState<CurrentWeather | null>(null);
  const [location, setLocation] = useState<WeatherLocation | null>(null);
  const [units, setUnits] = useState<TemperatureUnit>(
    (initialConfig.units as TemperatureUnit) || 'celsius',
  );
  const [editing, setEditing] = useState(!initialConfig.city);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<WeatherLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const widgetRef = useRef<HTMLButtonElement>(null);

  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (editing && location) inputRef.current?.focus({ preventScroll: true });
    else widgetRef.current?.focus({ preventScroll: true });
  }, [editing, location]);

  async function loadFromConfig(city: string, unit: TemperatureUnit, dayCount: number) {
    setError('');
    setIsLoading(true);
    try {
      if (isForecast) {
        setForecast(await fetchWeatherForecast(city, unit, dayCount));
      } else {
        setWeather(await fetchCurrentWeather(city, unit));
      }
      setLocation({ id: 0, name: city, country: null, admin1: null });
      setEditing(false);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Impossible de charger la météo.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    if (initialConfig.city) {
      void loadFromConfig(
        initialConfig.city,
        (initialConfig.units as TemperatureUnit) || 'celsius',
        Number(initialConfig.days) || 5,
      );
    }
  }, []);

  useTimer(instanceId, refreshRate, () => {
    if (location) void loadFromConfig(location.name, units, days);
  });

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
          setSearchError(
            requestError instanceof Error
              ? requestError.message
              : 'Recherche impossible.',
          );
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
      if (isForecast) {
        setForecast(await fetchWeatherForecast(selected.name, units, days, selected.id));
      } else {
        setWeather(await fetchCurrentWeather(selected.name, units, selected.id));
      }
      setLocation(selected);
      setEditing(false);
      setQuery('');
      setSuggestions([]);
      setSearched(false);
      onSave(
        isForecast
          ? { city: selected.name, units, days: String(days) }
          : { city: selected.name, units },
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Impossible de charger la météo.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  function openSettings() {
    setUnits(
      (isForecast ? forecast?.unit : weather?.unit) === '°F' ? 'fahrenheit' : 'celsius',
    );
    setDays(forecast?.days.length ?? 5);
    setError('');
    setSearchError('');
    setQuery('');
    setSuggestions([]);
    setSearched(false);
    setSearching(false);
    setEditing(true);
  }

  if (!editing && isForecast && forecast) {
    return (
      <Card className="w-full gap-0 rounded-[2rem] p-0 shadow-lg ring-0 overflow-visible">
        <button
          ref={widgetRef}
          type="button"
          onClick={openSettings}
          aria-label={`Modifier les prévisions météo de ${forecast.city}`}
          className={`flex w-full flex-col rounded-[2rem] bg-gradient-to-br ${weatherSkin(forecast.days[0]?.weather_code ?? 0)} p-6 text-left text-white shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
        >
          <Badge
            variant="secondary"
            className="mb-3 w-fit border-white/20 bg-white/15 text-white"
          >
            <CalendarDays aria-hidden="true" />
            Prévisions · {forecast.days.length} jours
          </Badge>
          <span className="mt-1 text-2xl font-semibold">{forecast.city}</span>
          <span className="mt-1 text-xs text-white/90">
            {[location?.admin1, forecast.country].filter(Boolean).join(', ')}
          </span>
          <span className="mt-4 text-xs text-white/90">
            Aujourd’hui compris · min. / max.
          </span>
          <span className="mt-2 w-full divide-y divide-border">
            {forecast.days.map((day) => (
              <span
                key={day.date}
                className="flex items-center justify-between gap-3 py-3"
              >
                <span>
                  <span className="block text-sm font-medium">
                    {new Date(`${day.date}T12:00:00`).toLocaleDateString('fr-FR', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                  <span className="block text-xs text-white/90">
                    {describeWeather(day.weather_code)}
                  </span>
                </span>
                <span className="shrink-0 text-sm">
                  {Math.round(day.temperature_min)} / {Math.round(day.temperature_max)}{' '}
                  {forecast.unit}
                </span>
              </span>
            ))}
          </span>
          <span className="mt-4 text-xs text-white/90">Touchez pour modifier</span>
        </button>
      </Card>
    );
  }

  if (!editing && weather) {
    return (
      <Card className="w-full gap-0 rounded-[2rem] p-0 shadow-lg ring-0 overflow-visible">
        <button
          ref={widgetRef}
          type="button"
          onClick={openSettings}
          aria-label={`Modifier les paramètres météo de ${weather.city}`}
          className={`relative flex min-h-72 w-full flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br ${weatherSkin(weather.weather_code)} p-7 text-left text-white shadow-xl shadow-blue-900/15 transition hover:-translate-y-1 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transform-none`}
        >
          <Badge className="mb-4 border-white/20 bg-white/15 text-white">
            <CloudSun aria-hidden="true" />
            Météo actuelle
          </Badge>
          <span className="flex w-full items-start justify-between gap-4">
            <span>
              <span className="block text-2xl font-semibold">{weather.city}</span>
              <span className="mt-1 block text-sm text-white/90">
                {[location?.admin1, weather.country].filter(Boolean).join(', ')}
              </span>
            </span>
          </span>
          <span className="my-5 block text-5xl font-light tracking-tight whitespace-nowrap">
            {weather.temperature.toLocaleString('fr-FR')} {weather.unit}
          </span>
          <span className="mt-auto block font-medium">
            {describeWeather(weather.weather_code)}
          </span>
          <span className="mt-3 block text-xs text-white/90">Touchez pour modifier</span>
        </button>
      </Card>
    );
  }

  return (
    <Card
      role="region"
      aria-labelledby={titleId}
      className="w-full rounded-3xl border border-border bg-card py-6 shadow-sm [--card-spacing:--spacing(6)]"
    >
      <CardHeader>
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="rounded-xl bg-accent p-3 text-primary">
            {isForecast ? (
              <CalendarDays aria-hidden="true" />
            ) : (
              <CloudSun aria-hidden="true" />
            )}
          </span>
          <Badge variant="secondary">{isForecast ? 'Prévisions' : 'En ce moment'}</Badge>
        </div>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>
            <h2
              id={titleId}
              className="text-xl font-semibold"
            >
              {isForecast ? 'Configurer les prévisions' : 'Configurer la météo'}
            </h2>
          </CardTitle>
          {(weather || forecast) && (
            <Button
              type="button"
              disabled={isLoading}
              onClick={() => setEditing(false)}
              variant="ghost"
              size="sm"
            >
              Annuler
            </Button>
          )}
        </div>
        <CardDescription>
          Choisissez un lieu pour personnaliser votre widget.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <label className="mb-4 grid gap-2 text-sm font-medium">
          Unité
          <NativeSelect
            className="w-full [&_select]:h-11"
            value={units}
            disabled={isLoading}
            onChange={(event) => setUnits(event.target.value as TemperatureUnit)}
          >
            <option value="celsius">Celsius (°C)</option>
            <option value="fahrenheit">Fahrenheit (°F)</option>
          </NativeSelect>
        </label>
        {isForecast && (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            Nombre de jours
            <NativeSelect
              className="w-full [&_select]:h-11"
              value={days}
              disabled={isLoading}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              <option value={3}>3 jours</option>
              <option value={5}>5 jours</option>
              <option value={7}>7 jours</option>
            </NativeSelect>
          </label>
        )}
        <label className="grid gap-2 text-sm font-medium">
          Rechercher une ville
          <Input
            ref={inputRef}
            type="search"
            className="h-11"
            placeholder="Exemple : Lille"
            value={query}
            disabled={isLoading}
            maxLength={100}
            autoComplete="off"
            aria-describedby={helpId}
            onChange={(event) => {
              setQuery(event.target.value);
              setSuggestions([]);
              setSearched(false);
              setSearching(false);
              setSearchError('');
            }}
          />
        </label>
        <p
          id={helpId}
          className="mt-2 text-xs leading-5 text-muted-foreground"
        >
          Saisissez au moins 2 caractères, puis choisissez une proposition.
        </p>
        <div
          aria-live="polite"
          className="mt-3 text-sm text-muted-foreground"
        >
          {searching && 'Recherche en cours…'}
          {!searching && searched && suggestions.length === 0 && 'Aucune ville trouvée.'}
          {isLoading && (
            <span className="flex items-center gap-2">
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
              Chargement de la météo…
            </span>
          )}
        </div>
        {suggestions.length > 0 && (
          <ul
            aria-label="Villes proposées"
            className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border"
          >
            {suggestions.map((suggestion) => (
              <li key={suggestion.id}>
                <Button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void selectLocation(suggestion)}
                  variant="ghost"
                  className="h-auto w-full justify-start gap-3 rounded-none px-4 py-3 text-left whitespace-normal hover:bg-accent"
                >
                  <MapPin
                    aria-hidden="true"
                    className="size-4 shrink-0 text-primary"
                  />
                  <span>
                    <span className="block text-sm font-semibold">{suggestion.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[suggestion.admin1, suggestion.country].filter(Boolean).join(', ')}
                    </span>
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        )}
        {(error || searchError) && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error || searchError}
          </p>
        )}
        {location && (
          <Button
            type="button"
            disabled={isLoading}
            onClick={() => void selectLocation(location)}
            className="mt-5 h-11 w-full"
          >
            Appliquer
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
