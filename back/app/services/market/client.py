import time
from datetime import UTC, datetime, timedelta
from typing import Literal

import httpx

from app.models.market import (
    CryptoQuote,
    ExchangeRate,
    MarketAsset,
    PriceHistory,
    PricePoint,
)

# Public market-data endpoints, no API key required.
BINANCE_URL = "https://data-api.binance.vision/api/v3"
FRANKFURTER_URL = "https://api.frankfurter.dev/v1"

INVALID_SYMBOL_CODE = -1121

# User-facing currency -> quote asset used by the exchange (USD is traded as USDT).
QUOTE_ASSETS = {"EUR": "EUR", "USD": "USDT", "GBP": "GBP"}

HistoryRange = Literal["1d", "7d", "30d", "1y"]
# range -> (candle interval, number of candles)
HISTORY_RANGES: dict[str, tuple[str, int]] = {
    "1d": ("15m", 96),
    "7d": ("1h", 168),
    "30d": ("4h", 180),
    "1y": ("1d", 365),
}

LEVERAGED_SUFFIXES = ("UP", "DOWN", "BULL", "BEAR")

ASSET_CACHE_SECONDS = 600
_all_pairs: list[str] = []
_all_pairs_loaded_at = 0.0


class MarketNotFoundError(Exception):
    pass


class MarketProviderError(Exception):
    pass


def _fetched_at() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def _pair(symbol: str, currency: str) -> str:
    return f"{symbol.upper()}{QUOTE_ASSETS[currency.upper()]}"


async def _binance_get(
    client: httpx.AsyncClient, path: str, params: dict | None = None
):
    response = await client.get(f"{BINANCE_URL}{path}", params=params)
    if (
        response.status_code == 400
        and response.json().get("code") == INVALID_SYMBOL_CODE
    ):
        raise MarketNotFoundError
    response.raise_for_status()
    return response.json()


async def get_crypto_quote(symbol: str, currency: str) -> CryptoQuote:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _binance_get(
                client, "/ticker/24hr", {"symbol": _pair(symbol, currency)}
            )
        return CryptoQuote(
            symbol=symbol.upper(),
            currency=currency.upper(),
            price=float(data["lastPrice"]),
            change_percent_24h=float(data["priceChangePercent"]),
            high_24h=float(data["highPrice"]),
            low_24h=float(data["lowPrice"]),
            volume_24h=float(data["volume"]),
            fetched_at=_fetched_at(),
        )
    except MarketNotFoundError:
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise MarketProviderError from error


async def get_price_history(
    symbol: str, currency: str, range_: HistoryRange
) -> PriceHistory:
    interval, candles = HISTORY_RANGES[range_]
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            klines = await _binance_get(
                client,
                "/klines",
                {
                    "symbol": _pair(symbol, currency),
                    "interval": interval,
                    "limit": candles,
                },
            )
        if not klines:
            raise MarketNotFoundError
        points = [
            PricePoint(time=candle[0] // 1000, close=float(candle[4]))
            for candle in klines
        ]
        first, last = points[0].close, points[-1].close
        return PriceHistory(
            symbol=symbol.upper(),
            currency=currency.upper(),
            range=range_,
            points=points,
            last_price=last,
            change_percent=round((last - first) / first * 100, 2),
            high=max(float(candle[2]) for candle in klines),
            low=min(float(candle[3]) for candle in klines),
            fetched_at=_fetched_at(),
        )
    except MarketNotFoundError:
        raise
    except (
        httpx.HTTPError,
        KeyError,
        TypeError,
        ValueError,
        ZeroDivisionError,
    ) as error:
        raise MarketProviderError from error


async def search_assets(query: str, currency: str, limit: int) -> list[MarketAsset]:
    global _all_pairs, _all_pairs_loaded_at
    quote = QUOTE_ASSETS[currency.upper()]
    try:
        if (
            not _all_pairs
            or time.monotonic() - _all_pairs_loaded_at > ASSET_CACHE_SECONDS
        ):
            async with httpx.AsyncClient(timeout=10.0) as client:
                prices = await _binance_get(client, "/ticker/price")
            _all_pairs = [item["symbol"] for item in prices]
            _all_pairs_loaded_at = time.monotonic()
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise MarketProviderError from error

    prefix = query.upper()
    bases = {
        pair[: -len(quote)]
        for pair in _all_pairs
        if pair.endswith(quote) and len(pair) > len(quote)
    }
    # Hide leveraged tokens (ETHUP, ETHBULL...) of an asset that is itself listed.
    bases = {
        base
        for base in bases
        if not any(
            base.endswith(suffix) and base[: -len(suffix)] in bases
            for suffix in LEVERAGED_SUFFIXES
        )
    }
    matches = sorted(
        (base for base in bases if base.startswith(prefix)),
        key=lambda base: (base != prefix, base),
    )
    return [
        MarketAsset(symbol=base, currency=currency.upper()) for base in matches[:limit]
    ]


async def get_exchange_rate(base: str, target: str) -> ExchangeRate:
    start = (datetime.now(UTC) - timedelta(days=10)).date().isoformat()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"{FRANKFURTER_URL}/{start}..",
                params={"base": base.upper(), "symbols": target.upper()},
            )
        if response.status_code in (404, 422):
            raise MarketNotFoundError
        response.raise_for_status()
        rates = response.json()["rates"]
        dates = sorted(rates)
        latest = rates[dates[-1]][target.upper()]
        previous = rates[dates[-2]][target.upper()] if len(dates) > 1 else None
        return ExchangeRate(
            base=base.upper(),
            target=target.upper(),
            rate=latest,
            previous_rate=previous,
            change_percent=(
                round((latest - previous) / previous * 100, 2) if previous else None
            ),
            date=dates[-1],
            fetched_at=_fetched_at(),
        )
    except MarketNotFoundError:
        raise
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as error:
        raise MarketProviderError from error
