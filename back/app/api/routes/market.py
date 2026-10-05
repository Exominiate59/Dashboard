from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query

from app.models.market import (
    CryptoQuote,
    ExchangeRate,
    MarketAsset,
    PriceHistory,
)
from app.services.market.client import (
    HistoryRange,
    MarketNotFoundError,
    MarketProviderError,
    get_crypto_quote,
    get_exchange_rate,
    get_price_history,
    search_assets,
)

router = APIRouter(prefix="/api/market", tags=["Marché"])

UNAVAILABLE = "Les données de marché sont temporairement indisponibles."

Symbol = Annotated[str, Query(min_length=2, max_length=10, pattern=r"^[A-Za-z0-9]+$")]
Currency = Literal["EUR", "USD", "GBP"]
CurrencyCode = Annotated[
    str, Query(min_length=3, max_length=3, pattern=r"^[A-Za-z]{3}$")
]


@router.get("/assets", response_model=list[MarketAsset])
async def assets(
    q: Annotated[str, Query(min_length=1, max_length=10, pattern=r"^[A-Za-z0-9]+$")],
    currency: Currency = "EUR",
    limit: Annotated[int, Query(ge=1, le=20)] = 8,
) -> list[MarketAsset]:
    try:
        return await search_assets(q, currency, limit)
    except MarketProviderError as error:
        raise HTTPException(502, "La recherche d'actifs est indisponible.") from error


@router.get("/quote", response_model=CryptoQuote)
async def quote(symbol: Symbol, currency: Currency = "EUR") -> CryptoQuote:
    try:
        return await get_crypto_quote(symbol, currency)
    except MarketNotFoundError as error:
        raise HTTPException(404, "Actif introuvable pour cette devise.") from error
    except MarketProviderError as error:
        raise HTTPException(502, UNAVAILABLE) from error


@router.get("/history", response_model=PriceHistory)
async def history(
    symbol: Symbol,
    currency: Currency = "EUR",
    range: HistoryRange = "7d",
) -> PriceHistory:
    try:
        return await get_price_history(symbol, currency, range)
    except MarketNotFoundError as error:
        raise HTTPException(404, "Actif introuvable pour cette devise.") from error
    except MarketProviderError as error:
        raise HTTPException(502, UNAVAILABLE) from error


@router.get("/exchange-rate", response_model=ExchangeRate)
async def exchange_rate(base: CurrencyCode, target: CurrencyCode) -> ExchangeRate:
    if base.upper() == target.upper():
        raise HTTPException(422, "Choisissez deux devises différentes.")
    try:
        return await get_exchange_rate(base, target)
    except MarketNotFoundError as error:
        raise HTTPException(404, "Devise inconnue.") from error
    except MarketProviderError as error:
        raise HTTPException(502, UNAVAILABLE) from error
