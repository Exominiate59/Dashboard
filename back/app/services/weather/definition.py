from app.services.definitions import ServiceDefinition, WidgetDefinition, WidgetParam

SERVICE = ServiceDefinition(
    name="weather",
    widgets=[
        WidgetDefinition(
            name="city_temperature",
            description="Display the current temperature for a city",
            params=[
                WidgetParam(name="city", type="string"),
                WidgetParam(name="units", type="string"),
            ],
        ),
        WidgetDefinition(
            name="forecast",
            description="Display the upcoming days forecast for a city",
            params=[
                WidgetParam(name="city", type="string"),
                WidgetParam(name="days", type="integer"),
                WidgetParam(name="units", type="string"),
            ],
        ),
    ],
)
