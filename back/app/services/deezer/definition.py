from app.services.definitions import ServiceDefinition, WidgetDefinition, WidgetParam

SERVICE = ServiceDefinition(
    name="deezer",
    widgets=[
        WidgetDefinition(
            name="top_tracks",
            description="Display the tracks of a Deezer playlist",
            params=[
                WidgetParam(name="playlist_id", type="string"),
                WidgetParam(name="limit", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="chart",
            description="Display the Deezer worldwide chart (tracks, albums or artists)",
            params=[
                WidgetParam(name="kind", type="string"),
                WidgetParam(name="limit", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="artist_top",
            description="Display the most popular tracks of an artist",
            params=[
                WidgetParam(name="artist", type="string"),
                WidgetParam(name="limit", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="recently_played",
            description="Display the tracks recently played on the linked Deezer account",
            params=[
                WidgetParam(name="limit", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="favorite_tracks",
            description="Display the favorite tracks of the linked Deezer account",
            params=[
                WidgetParam(name="limit", type="integer"),
            ],
        ),
    ],
)
