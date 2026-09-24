from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status

from app.models.weather import CurrentWeather, WeatherForecast, WeatherLocation
from app.services.weather.client import (
    CityNotFoundError,
    WeatherProviderError,
    get_current_weather,
    get_weather_forecast,
    search_locations,
)

router = APIRouter(prefix="/api/weather", tags=["Météo"])


@router.get("/locations", response_model=list[WeatherLocation])
async def locations(q: Annotated[str, Query(min_length=2, max_length=100)]):
    if len(q.strip()) < 2:
        return []
    try:
        return await search_locations(q.strip())
    except WeatherProviderError as error:
        raise HTTPException(502, "La recherche de villes est indisponible.") from error


@router.get("/current", response_model=CurrentWeather)
async def current_weather(
    city: Annotated[str, Query(min_length=2, max_length=100)],
    units: Literal["celsius", "fahrenheit"] = "celsius",
    location_id: Annotated[int | None, Query(gt=0)] = None,
) -> CurrentWeather:
    clean_city = city.strip()
    if len(clean_city) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La ville doit contenir au moins deux caractères.",
        )

    try:
        return await get_current_weather(clean_city, units, location_id)
    except CityNotFoundError as error:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ville introuvable.",
        ) from error
    except WeatherProviderError as error:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Le service météo est temporairement indisponible.",
        ) from error


@router.get("/forecast", response_model=WeatherForecast)
async def forecast(
    city: Annotated[str, Query(min_length=2, max_length=100)],
    units: Literal["celsius", "fahrenheit"] = "celsius",
    days: Annotated[int, Query(ge=1, le=7)] = 5,
    location_id: Annotated[int | None, Query(gt=0)] = None,
) -> WeatherForecast:
    if len(city.strip()) < 2:
        raise HTTPException(422, "La ville doit contenir au moins deux caractères.")
    try:
        return await get_weather_forecast(city.strip(), units, days, location_id)
    except CityNotFoundError as error:
        raise HTTPException(404, "Ville introuvable.") from error
    except WeatherProviderError as error:
        raise HTTPException(
            502, "Les prévisions sont temporairement indisponibles."
        ) from error
