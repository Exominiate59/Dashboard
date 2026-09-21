from typing import Literal

import httpx

from app.models.weather import CurrentWeather, WeatherLocation

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"


class CityNotFoundError(Exception):
    """Raised when Open-Meteo cannot find the requested city."""


class WeatherProviderError(Exception):
    """Raised when the weather provider cannot return usable data."""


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


async def get_current_weather(
    city: str,
    units: Literal["celsius", "fahrenheit"],
    location_id: int | None = None,
) -> CurrentWeather:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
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
                [data]
                if location_id is not None and "id" in data
                else data.get("results", [])
            )

            if not locations:
                raise CityNotFoundError

            location = locations[0]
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
