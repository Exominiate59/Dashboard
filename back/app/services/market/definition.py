from app.services.definitions import ServiceDefinition, WidgetDefinition, WidgetParam

SERVICE = ServiceDefinition(
    name="market",
    widgets=[
        WidgetDefinition(
            name="crypto_price",
            description="Display the live price and 24h change of a cryptocurrency",
            params=[
                WidgetParam(name="symbol", type="string"),
                WidgetParam(name="currency", type="string"),
            ],
        ),
        WidgetDefinition(
            name="price_history",
            description="Display the price history of a cryptocurrency over a period",
            params=[
                WidgetParam(name="symbol", type="string"),
                WidgetParam(name="currency", type="string"),
                WidgetParam(name="range", type="string"),
            ],
        ),
        WidgetDefinition(
            name="exchange_rate",
            description="Display the exchange rate of a currency pair",
            params=[
                WidgetParam(name="base", type="string"),
                WidgetParam(name="target", type="string"),
            ],
        ),
    ],
)
