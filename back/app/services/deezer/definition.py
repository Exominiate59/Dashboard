from app.services.definitions import ServiceDefinition, WidgetDefinition, WidgetParam

SERVICE = ServiceDefinition(
    name="deezer",
    widgets=[
        WidgetDefinition(
            name="top_tracks",
            description="Display the top tracks of a Deezer playlist",
            params=[
                WidgetParam(name="playlist_id", type="string"),
                WidgetParam(name="limit", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="recently_played",
            description="Display the recently played tracks for the linked account",
            params=[
                WidgetParam(name="limit", type="integer"),
            ],
        ),
    ],
)
