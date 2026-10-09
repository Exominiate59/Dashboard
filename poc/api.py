from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Query

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
FORECAST_URL = "https://api.open-meteo.com/v1/forecast"

app = FastAPI(title="PoC Dashboard")


@app.get("/api/weather")
async def weather(
    city: str = Query(min_length=2, max_length=100),
    units: Literal["celsius", "fahrenheit"] = "celsius",
) -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            located = await client.get(
                GEOCODING_URL,
                params={"name": city, "count": 1, "language": "fr"},
            )
            located.raise_for_status()
            places = located.json().get("results", [])
            if not places:
                raise HTTPException(404, "Ville introuvable.")

            place = places[0]
            measured = await client.get(
                FORECAST_URL,
                params={
                    "latitude": place["latitude"],
                    "longitude": place["longitude"],
                    "current": "temperature_2m,weather_code",
                    "temperature_unit": units,
                    "timezone": "auto",
                },
            )
            measured.raise_for_status()
            current = measured.json()
    except httpx.HTTPError as error:
        raise HTTPException(502, "Service météo indisponible.") from error

    return {
        "city": place["name"],
        "country": place.get("country"),
        "temperature": current["current"]["temperature_2m"],
        "unit": current["current_units"]["temperature_2m"],
        "weather_code": current["current"]["weather_code"],
    }
