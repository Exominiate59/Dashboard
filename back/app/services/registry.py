from app.services.definitions import ServiceDefinition
from app.services.deezer.definition import SERVICE as DEEZER_SERVICE
from app.services.riot.definition import SERVICE as RIOT_SERVICE
from app.services.steam.definition import SERVICE as STEAM_SERVICE
from app.services.weather.definition import SERVICE as WEATHER_SERVICE

SERVICES: list[ServiceDefinition] = [
    WEATHER_SERVICE,
    STEAM_SERVICE,
    DEEZER_SERVICE,
    RIOT_SERVICE,
]


def serialize_services() -> list[dict]:
    return [service.to_dict() for service in SERVICES]
