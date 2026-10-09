import { useEffect, useState } from 'react';

const WMO = {
  0: 'Ciel dégagé',
  1: 'Peu nuageux',
  2: 'Partiellement nuageux',
  3: 'Couvert',
  45: 'Brouillard',
  48: 'Brouillard givrant',
  51: 'Bruine légère',
  61: 'Pluie faible',
  63: 'Pluie',
  65: 'Pluie forte',
  71: 'Neige faible',
  73: 'Neige',
  80: 'Averses',
  95: 'Orage',
};

const REFRESH_OPTIONS = [
  { value: 30, label: '30 secondes' },
  { value: 60, label: '1 minute' },
  { value: 300, label: '5 minutes' },
];

async function fetchWeather(city, units) {
  const query = new URLSearchParams({ city, units });
  const response = await fetch(`/api/weather?${query}`);

  if (response.status === 404) throw new Error(`Ville introuvable : ${city}`);
  if (response.status === 422) throw new Error('Saisissez au moins deux caractères.');
  if (!response.ok) throw new Error('Service météo indisponible.');
  return response.json();
}

export default function WeatherWidget() {
  const [config, setConfig] = useState({ city: 'Lille', units: 'celsius', refresh: 60 });
  const [draft, setDraft] = useState(config);
  const [weather, setWeather] = useState(null);
  const [updatedAt, setUpdatedAt] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const data = await fetchWeather(config.city, config.units);
        if (cancelled) return;
        setWeather(data);
        setUpdatedAt(new Date().toLocaleTimeString('fr-FR'));
        setError('');
      } catch (requestError) {
        if (!cancelled) setError(requestError.message);
      }
    }

    load();
    const timer = setInterval(load, config.refresh * 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [config]);

  function handleSubmit(event) {
    event.preventDefault();
    setConfig(draft);
  }

  return (
    <>
      <form onSubmit={handleSubmit}>
        <label>
          Ville
          <input
            type="text"
            value={draft.city}
            required
            minLength={2}
            onChange={(event) => setDraft({ ...draft, city: event.target.value })}
          />
        </label>

        <label>
          Unité
          <select
            value={draft.units}
            onChange={(event) => setDraft({ ...draft, units: event.target.value })}
          >
            <option value="celsius">Celsius (°C)</option>
            <option value="fahrenheit">Fahrenheit (°F)</option>
          </select>
        </label>

        <label>
          Rafraîchissement
          <select
            value={draft.refresh}
            onChange={(event) =>
              setDraft({ ...draft, refresh: Number(event.target.value) })
            }
          >
            {REFRESH_OPTIONS.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button type="submit">Appliquer</button>
      </form>

      <section
        className="widget"
        aria-live="polite"
      >
        <span className="city">
          {weather ? [weather.city, weather.country].filter(Boolean).join(', ') : '—'}
        </span>
        <span className="temperature">
          {weather ? `${weather.temperature} ${weather.unit}` : '—'}
        </span>
        <span className="conditions">
          {weather
            ? (WMO[weather.weather_code] ?? 'Conditions inconnues')
            : 'Chargement…'}
        </span>
        {updatedAt && (
          <span className="updated">
            Mis à jour à {updatedAt} · toutes les {config.refresh} s
          </span>
        )}
      </section>

      {error && (
        <p
          role="alert"
          className="error"
        >
          {error}
        </p>
      )}
    </>
  );
}
