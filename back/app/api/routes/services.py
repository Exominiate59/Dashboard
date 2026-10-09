from fastapi import APIRouter, HTTPException

from app.core.security import CurrentUser
from app.models.service_subscription import (
    ServiceSubscription,
    SubscribeRequest,
    UnsubscribeResult,
)
from app.services import subscriptions
from app.services.definitions import ServiceDefinition
from app.services.riot.client import (
    RiotAccountNotFoundError,
    RiotAuthError,
    RiotProviderError,
    RiotRegionError,
    get_account,
)

router = APIRouter(prefix="/api/services", tags=["Services"])


def _service(name: str) -> ServiceDefinition:
    definition = subscriptions.find_service(name)
    if definition is None:
        raise HTTPException(404, "Service inconnu.")
    return definition


@router.get("", response_model=list[ServiceSubscription])
async def list_services(user: CurrentUser) -> list[ServiceSubscription]:
    """Every service with the subscription state of the signed-in user."""
    return await subscriptions.list_subscriptions(user["_id"])


@router.post("/{name}/subscription", response_model=ServiceSubscription)
async def subscribe(
    name: str, user: CurrentUser, body: SubscribeRequest | None = None
) -> ServiceSubscription:
    definition = _service(name)

    if definition.access == "oauth":
        raise HTTPException(
            409,
            f"Ce service se lie avec votre compte : utilisez GET /api/{name}/oauth/login.",
        )

    if definition.access == "manual":
        if body is None or not body.riot_id or not body.region:
            raise HTTPException(422, "Indiquez le Riot ID (Pseudo#TAG) et la région.")
        try:
            account = await get_account(body.riot_id, body.region)
        except RiotAccountNotFoundError:
            raise HTTPException(404, "Compte Riot introuvable.") from None
        except RiotRegionError:
            raise HTTPException(422, "Région Riot inconnue.") from None
        except RiotAuthError:
            raise HTTPException(502, "Clé API Riot invalide ou expirée.") from None
        except RiotProviderError:
            raise HTTPException(
                502, "Le service Riot est temporairement indisponible."
            ) from None
        await subscriptions.save_manual_subscription(
            user["_id"],
            definition.name,
            riot_id=f"{account.game_name}#{account.tag_line}",
            region=body.region.lower(),
        )

    return await subscriptions.describe(user["_id"], definition)


@router.delete("/{name}/subscription", response_model=UnsubscribeResult)
async def unsubscribe(name: str, user: CurrentUser) -> UnsubscribeResult:
    """Leave a service: its widgets are removed from the dashboard."""
    definition = _service(name)
    if definition.access == "free":
        raise HTTPException(
            400, "Ce service est inclus d'office, on ne peut pas s'en désabonner."
        )
    removed = await subscriptions.unsubscribe(user["_id"], definition)
    return UnsubscribeResult(removed_widgets=removed)
