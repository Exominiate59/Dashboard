export type Currency = 'EUR' | 'USD' | 'GBP';
export type HistoryRange = '1d' | '7d' | '30d' | '1y';

export type MarketAsset = {
  symbol: string;
  currency: string;
};

export type CryptoQuote = {
  symbol: string;
  currency: string;
  price: number;
  change_percent_24h: number;
  high_24h: number;
  low_24h: number;
  volume_24h: number;
  fetched_at: string;
};

export type PricePoint = {
  time: number;
  close: number;
};

export type PriceHistory = {
  symbol: string;
  currency: string;
  range: string;
  points: PricePoint[];
  last_price: number;
  change_percent: number;
  high: number;
  low: number;
  fetched_at: string;
};

export type ExchangeRate = {
  base: string;
  target: string;
  rate: number;
  previous_rate: number | null;
  change_percent: number | null;
  date: string;
  fetched_at: string;
};

async function read<T>(response: Response, notFound: string): Promise<T> {
  if (response.status === 404) throw new Error(notFound);
  if (response.status === 422) throw new Error('Paramètre invalide.');
  if (!response.ok) throw new Error('Les données de marché sont indisponibles.');
  return response.json() as Promise<T>;
}

export async function searchAssets(
  query: string,
  currency: Currency,
  signal: AbortSignal,
): Promise<MarketAsset[]> {
  const params = new URLSearchParams({ q: query, currency });
  const response = await fetch(`/api/market/assets?${params}`, { signal });
  if (!response.ok) throw new Error("La recherche d'actifs est indisponible.");
  return response.json();
}

export async function fetchQuote(
  symbol: string,
  currency: Currency,
): Promise<CryptoQuote> {
  const params = new URLSearchParams({ symbol, currency });
  return read(
    await fetch(`/api/market/quote?${params}`),
    'Actif introuvable pour cette devise.',
  );
}

export async function fetchHistory(
  symbol: string,
  currency: Currency,
  range: HistoryRange,
): Promise<PriceHistory> {
  const params = new URLSearchParams({ symbol, currency, range });
  return read(
    await fetch(`/api/market/history?${params}`),
    'Actif introuvable pour cette devise.',
  );
}

export async function fetchExchangeRate(
  base: string,
  target: string,
): Promise<ExchangeRate> {
  const params = new URLSearchParams({ base, target });
  return read(await fetch(`/api/market/exchange-rate?${params}`), 'Devise inconnue.');
}

export const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
};

export function formatPrice(value: number, currency: string) {
  const digits = value >= 100 ? 0 : value >= 1 ? 2 : 4;
  return `${value.toLocaleString('fr-FR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${CURRENCY_SYMBOLS[currency] ?? currency}`;
}

export function formatChange(value: number) {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)} %`;
}
