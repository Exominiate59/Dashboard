from pydantic import BaseModel


class WeatherLocation(BaseModel):
    id: int
    name: str
    country: str | None = None
    admin1: str | None = None


class CurrentWeather(BaseModel):
    city: str
    country: str | None
    temperature: float
    unit: str
    weather_code: int
    observed_at: str
