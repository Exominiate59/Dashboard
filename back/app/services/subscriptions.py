from datetime import UTC, datetime

from bson import ObjectId

from app.db.mongo import get_database
from app.models.service_subscription import ServiceSubscription
from app.services.definitions import ServiceDefinition
from app.services.github import session as github_session
from app.services.registry import SERVICES

# Services linked through OAuth: how to remove the link.
UNLINKERS = {"github": github_session.unlink}


def find_service(name: str) -> ServiceDefinition | None:
    return next((service for service in SERVICES if service.name == name), None)


def _iso(moment: datetime) -> str:
    return moment.isoformat(timespec="seconds") + "Z"


def _linked_account(user_id: ObjectId, service: str):
    return get_database().service_accounts.find_one(
        {"user_id": user_id, "service": service}, {"tokens": 0}
    )


def _manual_subscription(user_id: ObjectId, service: str):
    return get_database().service_subscriptions.find_one(
        {"user_id": user_id, "service": service}
    )


async def is_subscribed(user_id: ObjectId, service: str) -> bool:
    definition = find_service(service)
    if definition is None:
        return False
    if definition.access == "free":
        return True
    if definition.access == "oauth":
        return await _linked_account(user_id, service) is not None
    return await _manual_subscription(user_id, service) is not None


async def describe(
    user_id: ObjectId, definition: ServiceDefinition
) -> ServiceSubscription:
    base = {"name": definition.name, "access": definition.access}

    if definition.access == "free":
        return ServiceSubscription(
            **base, subscribed=True, subscribe_method="none", subscribe_url=None
        )

    if definition.access == "oauth":
        account = await _linked_account(user_id, definition.name)
        return ServiceSubscription(
            **base,
            subscribed=account is not None,
            account=(account.get("login") or account.get("name")) if account else None,
            subscribed_at=_iso(account["connected_at"]) if account else None,
            subscribe_method="oauth",
            subscribe_url=f"/api/{definition.name}/oauth/login",
        )

    document = await _manual_subscription(user_id, definition.name)
    return ServiceSubscription(
        **base,
        subscribed=document is not None,
        account=f"{document['riot_id']} ({document['region']})" if document else None,
        subscribed_at=_iso(document["created_at"]) if document else None,
        subscribe_method="form",
        subscribe_url=None,
    )


async def list_subscriptions(user_id: ObjectId) -> list[ServiceSubscription]:
    return [await describe(user_id, service) for service in SERVICES]


async def save_manual_subscription(user_id: ObjectId, service: str, **account) -> None:
    await get_database().service_subscriptions.replace_one(
        {"user_id": user_id, "service": service},
        {
            "user_id": user_id,
            "service": service,
            "created_at": datetime.now(UTC),
            **account,
        },
        upsert=True,
    )


async def unsubscribe(user_id: ObjectId, definition: ServiceDefinition) -> int:
    """Remove the subscription and the widgets of that service; return their count."""
    if definition.access == "oauth":
        await UNLINKERS[definition.name](user_id)
    else:
        await get_database().service_subscriptions.delete_one(
            {"user_id": user_id, "service": definition.name}
        )
    result = await get_database().widget_instances.delete_many(
        {"user_id": user_id, "service": definition.name}
    )
    return result.deleted_count


async def backfill() -> None:
    """Subscribe the users who already had widgets of a service that now needs it."""
    database = get_database()
    for definition in SERVICES:
        if definition.access != "manual":
            continue
        async for widget in database.widget_instances.find(
            {"service": definition.name}
        ):
            if await _manual_subscription(widget["user_id"], definition.name):
                continue
            config = widget.get("config", {})
            if config.get("riot_id") and config.get("region"):
                await save_manual_subscription(
                    widget["user_id"],
                    definition.name,
                    riot_id=config["riot_id"],
                    region=str(config["region"]).lower(),
                )
