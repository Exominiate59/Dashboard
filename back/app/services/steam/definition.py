from app.services.definitions import ServiceDefinition, WidgetDefinition, WidgetParam

SERVICE = ServiceDefinition(
    name="steam",
    widgets=[
        WidgetDefinition(
            name="most_played",
            description="Display the most played games over a period for a Steam account",
            params=[
                WidgetParam(name="steam_id", type="string"),
                WidgetParam(name="period_days", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="game_news",
            description="Display the latest news feed for a given game",
            params=[
                WidgetParam(name="app_id", type="integer"),
                WidgetParam(name="limit", type="integer"),
            ],
        ),
    ],
)
