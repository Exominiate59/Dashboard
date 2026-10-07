from app.services.deezer.definition import SERVICE as DEEZER_SERVICE
from app.services.definitions import ServiceDefinition, WidgetDefinition
from app.services.github.definition import SERVICE as GITHUB_SERVICE
from app.services.market.definition import SERVICE as MARKET_SERVICE
from app.services.riot.definition import SERVICE as RIOT_SERVICE
from app.services.steam.definition import SERVICE as STEAM_SERVICE
from app.services.weather.definition import SERVICE as WEATHER_SERVICE

SERVICES: list[ServiceDefinition] = [
    WEATHER_SERVICE,
    STEAM_SERVICE,
    DEEZER_SERVICE,
    RIOT_SERVICE,
    MARKET_SERVICE,
    GITHUB_SERVICE,
]


def serialize_services() -> list[dict]:
    return [service.to_dict() for service in SERVICES]


def find_widget(service_name: str, widget_name: str) -> WidgetDefinition | None:
    for service in SERVICES:
        if service.name != service_name:
            continue
        for widget in service.widgets:
            if widget.name == widget_name:
                return widget
    return None


def validate_config(
    service_name: str, widget_name: str, config: dict[str, str]
) -> None:
    widget = find_widget(service_name, widget_name)
    if widget is None:
        raise ValueError(f"Unknown widget: {service_name}/{widget_name}")
    allowed = {param.name for param in widget.params}
    unknown = set(config) - allowed
    if unknown:
        raise ValueError(f"Unknown config keys for {widget_name}: {sorted(unknown)}")
