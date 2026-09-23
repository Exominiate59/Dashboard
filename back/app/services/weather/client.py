from typing import Literal

import httpx

from app.models.weather import (
    CurrentWeather,
    ForecastDay,
    WeatherForecast,
    WeatherLocation,
)

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"


class CityNotFoundError(Exception):
    pass


class WeatherProviderError(Exception):
    pass


async def search_locations(query: str) -> list[WeatherLocation]:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                GEOCODING_URL,
                params={"name": query, "count": 6, "language": "fr"},
            )
            response.raise_for_status()
            return [
                WeatherLocation(**item) for item in response.json().get("results", [])
            ]
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise WeatherProviderError from error


async def resolve_location(
    client: httpx.AsyncClient, city: str, location_id: int | None
):
    location_response = await client.get(
        "https://geocoding-api.open-meteo.com/v1/get"
        if location_id is not None
        else GEOCODING_URL,
        params={"id": location_id, "language": "fr"}
        if location_id is not None
        else {"name": city, "count": 1, "language": "fr", "format": "json"},
    )
    if location_response.status_code == 404:
        raise CityNotFoundError
    location_response.raise_for_status()
    data = location_response.json()
    locations = (
        [data] if location_id is not None and "id" in data else data.get("results", [])
    )

    if not locations:
        raise CityNotFoundError

    location = locations[0]
    return location


async def get_current_weather(
    city: str,
    units: Literal["celsius", "fahrenheit"],
    location_id: int | None = None,
) -> CurrentWeather:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            location = await resolve_location(client, city, location_id)
            weather_response = await client.get(
                FORECAST_URL,
                params={
                    "latitude": location["latitude"],
                    "longitude": location["longitude"],
                    "current": "temperature_2m,weather_code",
                    "temperature_unit": units,
                    "timezone": "auto",
                },
            )
            weather_response.raise_for_status()
            weather = weather_response.json()

        current = weather["current"]
        current_units = weather["current_units"]

        return CurrentWeather(
            city=location["name"],
            country=location.get("country"),
            temperature=current["temperature_2m"],
            unit=current_units["temperature_2m"],
            weather_code=current["weather_code"],
            observed_at=current["time"],
        )
    except CityNotFoundError:
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise WeatherProviderError from error


async def get_weather_forecast(
    city: str,
    units: Literal["celsius", "fahrenheit"],
    days: int,
    location_id: int | None = None,
) -> WeatherForecast:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            location = await resolve_location(client, city, location_id)
            response = await client.get(
                FORECAST_URL,
                params={
                    "latitude": location["latitude"],
                    "longitude": location["longitude"],
                    "daily": "temperature_2m_min,temperature_2m_max,weather_code",
                    "temperature_unit": units,
                    "forecast_days": days,
                    "timezone": "auto",
                },
            )
            response.raise_for_status()
            data = response.json()
        daily = data["daily"]
        if len(daily["time"]) != days:
            raise ValueError("Incomplete forecast")
        return WeatherForecast(
            city=location["name"],
            country=location.get("country"),
            unit=data["daily_units"]["temperature_2m_max"],
            days=[
                ForecastDay(
                    date=date,
                    temperature_min=low,
                    temperature_max=high,
                    weather_code=code,
                )
                for date, low, high, code in zip(
                    daily["time"],
                    daily["temperature_2m_min"],
                    daily["temperature_2m_max"],
                    daily["weather_code"],
                    strict=True,
                )
            ],
        )
    except CityNotFoundError:
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise WeatherProviderError from error
