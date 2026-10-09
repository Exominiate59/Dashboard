from app.services.definitions import ServiceDefinition, WidgetDefinition, WidgetParam

SERVICE = ServiceDefinition(
    name="github",
    access="oauth",
    widgets=[
        WidgetDefinition(
            name="repositories",
            description="Display the public repositories of the linked GitHub account",
            params=[
                WidgetParam(name="limit", type="integer"),
                WidgetParam(name="sort", type="string"),
            ],
        ),
        WidgetDefinition(
            name="repo_commits",
            description="Display the latest commits of a public repository",
            params=[
                WidgetParam(name="repo", type="string"),
                WidgetParam(name="limit", type="integer"),
            ],
        ),
        WidgetDefinition(
            name="contributions",
            description="Display the contributions made each week over the last weeks",
            params=[WidgetParam(name="weeks", type="integer")],
        ),
        WidgetDefinition(
            name="languages",
            description="Display the most used programming languages across repositories",
            params=[WidgetParam(name="limit", type="integer")],
        ),
        WidgetDefinition(
            name="pull_requests",
            description="Display the pull requests opened by the linked GitHub account",
            params=[
                WidgetParam(name="state", type="string"),
                WidgetParam(name="limit", type="integer"),
            ],
        ),
    ],
)
