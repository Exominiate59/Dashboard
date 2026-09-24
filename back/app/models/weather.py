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


class ForecastDay(BaseModel):
    date: str
    temperature_min: float
    temperature_max: float
    weather_code: int


class WeatherForecast(BaseModel):
    city: str
    country: str | None
    unit: str
    days: list[ForecastDay]
