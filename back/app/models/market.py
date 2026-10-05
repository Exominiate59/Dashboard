from pydantic import BaseModel


class MarketAsset(BaseModel):
    symbol: str
    currency: str


class CryptoQuote(BaseModel):
    symbol: str
    currency: str
    price: float
    change_percent_24h: float
    high_24h: float
    low_24h: float
    volume_24h: float
    fetched_at: str


class PricePoint(BaseModel):
    time: int
    close: float


class PriceHistory(BaseModel):
    symbol: str
    currency: str
    range: str
    points: list[PricePoint]
    last_price: float
    change_percent: float
    high: float
    low: float
    fetched_at: str


class ExchangeRate(BaseModel):
    base: str
    target: str
    rate: float
    previous_rate: float | None
    change_percent: float | None
    date: str
    fetched_at: str
