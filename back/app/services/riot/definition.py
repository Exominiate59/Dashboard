from app.services.definitions import ServiceDefinition, WidgetDefinition, WidgetParam

SERVICE = ServiceDefinition(
    name="riot",
    access="manual",
    widgets=[
        WidgetDefinition(
            name="rank",
            description="Display the current ranked stats for a League of Legends account",
            params=[
                WidgetParam(name="riot_id", type="string"),
                WidgetParam(name="region", type="string"),
            ],
        ),
        WidgetDefinition(
            name="match_history",
            description="Display the last matches played by a League of Legends account",
            params=[
                WidgetParam(name="riot_id", type="string"),
                WidgetParam(name="region", type="string"),
                WidgetParam(name="count", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="champion_mastery",
            description="Display the top champions by mastery for a League of Legends account",
            params=[
                WidgetParam(name="riot_id", type="string"),
                WidgetParam(name="region", type="string"),
                WidgetParam(name="count", type="integer"),
            ],
        ),
    ],
)
