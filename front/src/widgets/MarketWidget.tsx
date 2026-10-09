import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ChartLine,
  Coins,
  LoaderCircle,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

import {
  CURRENCY_SYMBOLS,
  fetchExchangeRate,
  fetchHistory,
  fetchQuote,
  formatChange,
  formatPrice,
  type CryptoQuote,
  type Currency,
  type ExchangeRate,
  type HistoryRange,
  type PriceHistory,
} from '../api/market';
import { useTimer } from '../lib/timer';
import type { WidgetInstanceProps } from './types';

type Mode = 'price' | 'history' | 'rate';

const CURRENCIES: Currency[] = ['EUR', 'USD', 'GBP'];
const RANGES: { value: HistoryRange; label: string }[] = [
  { value: '1d', label: '1 jour' },
  { value: '7d', label: '7 jours' },
  { value: '30d', label: '30 jours' },
  { value: '1y', label: '1 an' },
];

const MODE_META: Record<Mode, { label: string; icon: typeof Coins }> = {
  price: { label: 'Cours', icon: Coins },
  history: { label: 'Historique', icon: ChartLine },
  rate: { label: 'Taux de change', icon: ArrowLeftRight },
};

function trendSkin(change: number | null) {
  if (change === null) return 'from-slate-600 via-slate-700 to-slate-900';
  return change >= 0
    ? 'from-emerald-500 via-teal-700 to-slate-900'
    : 'from-rose-500 via-red-700 to-slate-900';
}

function sparkline(points: { close: number }[]) {
  if (points.length < 2) return '';
  const values = points.map((point) => point.close);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 30 - ((value - min) / span) * 28;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(' ');
}

export default function MarketWidget({
  mode = 'price',
  instanceId,
  initialConfig,
  refreshRate,
  onSave,
}: { mode?: Mode } & WidgetInstanceProps) {
  const meta = MODE_META[mode];

  const [symbol, setSymbol] = useState(initialConfig.symbol ?? 'BTC');
  const [currency, setCurrency] = useState<Currency>(
    (initialConfig.currency as Currency) ?? 'EUR',
  );
  const [range, setRange] = useState<HistoryRange>(
    (initialConfig.range as HistoryRange) ?? '7d',
  );
  const [base, setBase] = useState(initialConfig.base ?? 'EUR');
  const [target, setTarget] = useState(initialConfig.target ?? 'USD');

  const [quote, setQuote] = useState<CryptoQuote | null>(null);
  const [history, setHistory] = useState<PriceHistory | null>(null);
  const [rate, setRate] = useState<ExchangeRate | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [editing, setEditing] = useState(
    mode === 'rate' ? !initialConfig.base : !initialConfig.symbol,
  );

  const firstRender = useRef(true);
  const widgetRef = useRef<HTMLButtonElement>(null);

  async function load(values: {
    symbol: string;
    currency: Currency;
    range: HistoryRange;
    base: string;
    target: string;
  }) {
    setError('');
    setIsLoading(true);
    try {
      if (mode === 'price') {
        setQuote(await fetchQuote(values.symbol, values.currency));
      } else if (mode === 'history') {
        setHistory(await fetchHistory(values.symbol, values.currency, values.range));
      } else {
        setRate(await fetchExchangeRate(values.base, values.target));
      }
      setEditing(false);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'Chargement impossible.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void load({ symbol, currency, range, base, target });
  }, []);

  useTimer(instanceId, refreshRate, () => {
    if (!editing) void load({ symbol, currency, range, base, target });
  });

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!editing) widgetRef.current?.focus({ preventScroll: true });
  }, [editing]);

  function applyAndSave() {
    void load({ symbol, currency, range, base, target }).then(() => {
      if (mode === 'price') onSave({ symbol: symbol.toUpperCase(), currency });
      else if (mode === 'history')
        onSave({ symbol: symbol.toUpperCase(), currency, range });
      else onSave({ base: base.toUpperCase(), target: target.toUpperCase() });
    });
  }

  const change =
    mode === 'price'
      ? (quote?.change_percent_24h ?? null)
      : mode === 'history'
        ? (history?.change_percent ?? null)
        : (rate?.change_percent ?? null);
  const hasData =
    (mode === 'price' && quote) || (mode === 'history' && history) || (mode === 'rate' && rate);
  const Icon = meta.icon;
  const TrendIcon = (change ?? 0) >= 0 ? TrendingUp : TrendingDown;

  if (!editing && hasData) {
    return (
      <Card className="w-full gap-0 rounded-[2rem] p-0 shadow-lg ring-0">
        <button
          ref={widgetRef}
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Modifier le widget ${meta.label}`}
          className={`flex w-full flex-col rounded-[2rem] bg-gradient-to-br ${trendSkin(change)} p-6 text-left text-white shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
        >
          <Badge
            variant="secondary"
            className="mb-3 w-fit border-white/20 bg-white/15 text-white"
          >
            <Icon aria-hidden="true" />
            {meta.label}
          </Badge>

          {mode === 'price' && quote && (
            <>
              <span className="text-2xl font-semibold">{quote.symbol}</span>
              <span className="mt-1 text-xs text-white/90">{quote.currency}</span>
              <span className="my-4 block text-4xl font-light tracking-tight whitespace-nowrap">
                {formatPrice(quote.price, quote.currency)}
              </span>
              <span className="flex items-center gap-2 text-sm font-medium">
                <TrendIcon
                  aria-hidden="true"
                  className="size-4"
                />
                {formatChange(quote.change_percent_24h)} sur 24 h
              </span>
              <span className="mt-3 flex gap-4 text-xs text-white/90">
                <span>Haut {formatPrice(quote.high_24h, quote.currency)}</span>
                <span>Bas {formatPrice(quote.low_24h, quote.currency)}</span>
              </span>
            </>
          )}

          {mode === 'history' && history && (
            <>
              <span className="text-2xl font-semibold">{history.symbol}</span>
              <span className="mt-1 text-xs text-white/90">
                {RANGES.find((option) => option.value === history.range)?.label ??
                  history.range}
              </span>
              <span className="my-3 block text-3xl font-light tracking-tight whitespace-nowrap">
                {formatPrice(history.last_price, history.currency)}
              </span>
              <svg
                viewBox="0 0 100 32"
                preserveAspectRatio="none"
                role="img"
                aria-label={`Évolution de ${history.symbol} : ${formatChange(history.change_percent)}`}
                className="h-16 w-full"
              >
                <polyline
                  points={sparkline(history.points)}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <span className="mt-3 flex items-center gap-2 text-sm font-medium">
                <TrendIcon
                  aria-hidden="true"
                  className="size-4"
                />
                {formatChange(history.change_percent)}
              </span>
              <span className="mt-2 flex gap-4 text-xs text-white/90">
                <span>Haut {formatPrice(history.high, history.currency)}</span>
                <span>Bas {formatPrice(history.low, history.currency)}</span>
              </span>
            </>
          )}

          {mode === 'rate' && rate && (
            <>
              <span className="text-2xl font-semibold">
                {rate.base} → {rate.target}
              </span>
              <span className="my-4 block text-4xl font-light tracking-tight whitespace-nowrap">
                {rate.rate.toLocaleString('fr-FR', { maximumFractionDigits: 4 })}{' '}
                {CURRENCY_SYMBOLS[rate.target] ?? rate.target}
              </span>
              <span className="text-xs text-white/90">
                1 {rate.base} au {rate.date}
              </span>
              {rate.change_percent !== null && (
                <span className="mt-3 flex items-center gap-2 text-sm font-medium">
                  <TrendIcon
                    aria-hidden="true"
                    className="size-4"
                  />
                  {formatChange(rate.change_percent)}
                </span>
              )}
            </>
          )}

          <span className="mt-4 text-xs text-white/90">Touchez pour modifier</span>
        </button>
      </Card>
    );
  }

  return (
    <Card className="w-full rounded-3xl py-6 [--card-spacing:--spacing(6)]">
      <CardHeader>
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="rounded-xl bg-accent p-3 text-accent-foreground">
            <Icon aria-hidden="true" />
          </span>
          <Badge variant="secondary">Marché</Badge>
        </div>
        <CardTitle>
          <h2 className="text-xl font-semibold">Configurer {meta.label.toLowerCase()}</h2>
        </CardTitle>
        <CardDescription>
          {mode === 'rate'
            ? 'Choisissez deux devises, par exemple EUR et USD.'
            : 'Indiquez le symbole d’une cryptomonnaie, par exemple BTC ou ETH.'}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {mode !== 'rate' ? (
          <>
            <label className="mb-4 grid gap-2 text-sm font-medium">
              Symbole
              <Input
                className="h-11 uppercase"
                placeholder="BTC"
                maxLength={10}
                value={symbol}
                disabled={isLoading}
                onChange={(event) => setSymbol(event.target.value.toUpperCase())}
              />
            </label>
            <label className="mb-4 grid gap-2 text-sm font-medium">
              Devise
              <NativeSelect
                className="w-full [&_select]:h-11"
                value={currency}
                disabled={isLoading}
                onChange={(event) => setCurrency(event.target.value as Currency)}
              >
                {CURRENCIES.map((value) => (
                  <option
                    key={value}
                    value={value}
                  >
                    {value}
                  </option>
                ))}
              </NativeSelect>
            </label>
          </>
        ) : (
          <div className="mb-4 grid grid-cols-2 gap-3">
            <label className="grid gap-2 text-sm font-medium">
              De
              <Input
                className="h-11 uppercase"
                placeholder="EUR"
                maxLength={3}
                value={base}
                disabled={isLoading}
                onChange={(event) => setBase(event.target.value.toUpperCase())}
              />
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Vers
              <Input
                className="h-11 uppercase"
                placeholder="USD"
                maxLength={3}
                value={target}
                disabled={isLoading}
                onChange={(event) => setTarget(event.target.value.toUpperCase())}
              />
            </label>
          </div>
        )}

        {mode === 'history' && (
          <label className="mb-4 grid gap-2 text-sm font-medium">
            Période
            <NativeSelect
              className="w-full [&_select]:h-11"
              value={range}
              disabled={isLoading}
              onChange={(event) => setRange(event.target.value as HistoryRange)}
            >
              {RANGES.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </label>
        )}

        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        <div className="flex gap-2">
          <Button
            type="button"
            disabled={isLoading}
            onClick={applyAndSave}
            className="h-11 flex-1"
          >
            {isLoading ? (
              <LoaderCircle
                className="size-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              'Appliquer'
            )}
          </Button>
          {hasData && (
            <Button
              type="button"
              variant="ghost"
              disabled={isLoading}
              onClick={() => setEditing(false)}
              className="h-11"
            >
              Annuler
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
