from collections.abc import Awaitable, Callable
from typing import Annotated

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import RedirectResponse

from app.core.config import settings
from app.core.security import CurrentUser
from app.models.deezer import DeezerConnection, DeezerOAuthLogin, DeezerTrackList
from app.services.deezer.accounts import (
    delete_connection,
    load_connection,
    save_connection,
)
from app.services.deezer.client import (
    DeezerAuthError,
    DeezerNotFoundError,
    DeezerPermissionError,
    DeezerProviderError,
    get_favorite_tracks,
    get_profile,
    get_recently_played,
)
from app.services.deezer.oauth import (
    DeezerOAuthExchangeError,
    DeezerOAuthNotConfiguredError,
    DeezerOAuthStateError,
    authorize_url,
    exchange_code,
    read_state,
)

router = APIRouter(prefix="/api/deezer", tags=["Deezer"])

UNAVAILABLE = "Le service Deezer est temporairement indisponible."
NOT_CONNECTED = "Compte Deezer non connecté."

Limit = Annotated[int, Query(ge=1, le=50)]


def _back_to_front(status: str) -> RedirectResponse:
    return RedirectResponse(f"{settings.frontend_url}/dashboard?deezer={status}", 302)


@router.get("/oauth/login", response_model=DeezerOAuthLogin)
async def oauth_login(user: CurrentUser) -> DeezerOAuthLogin:
    """Return the Deezer consent URL; the front then navigates to it."""
    try:
        return DeezerOAuthLogin(authorize_url=authorize_url(str(user["_id"])))
    except DeezerOAuthNotConfiguredError as error:
        raise HTTPException(
            503, "La connexion Deezer n'est pas configurée sur ce serveur."
        ) from error


@router.get("/oauth/callback", include_in_schema=False)
async def oauth_callback(
    code: str | None = None,
    state: str | None = None,
    error_reason: str | None = None,
) -> RedirectResponse:
    """Called by the browser when Deezer sends the user back."""
    if error_reason:
        return _back_to_front("denied")
    if not code or not state:
        return _back_to_front("error")

    try:
        user_id = ObjectId(read_state(state))
    except (DeezerOAuthStateError, InvalidId):
        return _back_to_front("error")

    try:
        access_token, expires_in = await exchange_code(code)
        profile = await get_profile(access_token)
    except (
        DeezerOAuthNotConfiguredError,
        DeezerOAuthExchangeError,
        DeezerAuthError,
        DeezerPermissionError,
        DeezerProviderError,
    ):
        return _back_to_front("error")

    await save_connection(user_id, access_token, expires_in, profile)
    return _back_to_front("connected")


@router.get("/connection", response_model=DeezerConnection)
async def connection(user: CurrentUser) -> DeezerConnection:
    loaded = await load_connection(user["_id"])
    if loaded is None:
        return DeezerConnection(connected=False)
    account, _ = loaded
    return DeezerConnection(
        connected=True,
        name=account.get("name"),
        picture=account.get("picture"),
        connected_at=account["connected_at"].isoformat(timespec="seconds") + "Z",
    )


@router.delete("/connection", status_code=204)
async def disconnect(user: CurrentUser) -> None:
    await delete_connection(user["_id"])


async def call_deezer[T](user: dict, fetch: Callable[[str], Awaitable[T]]) -> T:
    """Run a Deezer call with the token of the user's linked account.

    Raises 403 if no account is linked or the token is no longer valid.
    DeezerNotFoundError is left to the caller, which knows what was not found.
    """
    loaded = await load_connection(user["_id"])
    if loaded is None:
        raise HTTPException(403, NOT_CONNECTED)
    _, access_token = loaded

    try:
        return await fetch(access_token)
    except DeezerAuthError as error:
        await delete_connection(user["_id"])
        raise HTTPException(
            403, "La connexion Deezer a expiré, reconnectez votre compte."
        ) from error
    except DeezerPermissionError as error:
        raise HTTPException(
            403, "Permission Deezer manquante, reconnectez votre compte."
        ) from error
    except DeezerProviderError as error:
        raise HTTPException(502, UNAVAILABLE) from error


async def _tracks(
    user: dict, fetch: Callable[[str, int], Awaitable[DeezerTrackList]], limit: int
) -> DeezerTrackList:
    try:
        return await call_deezer(user, lambda token: fetch(token, limit))
    except DeezerNotFoundError as error:
        raise HTTPException(502, UNAVAILABLE) from error


@router.get("/recently-played", response_model=DeezerTrackList)
async def recently_played(user: CurrentUser, limit: Limit = 10) -> DeezerTrackList:
    return await _tracks(user, get_recently_played, limit)


@router.get("/favorites", response_model=DeezerTrackList)
async def favorites(user: CurrentUser, limit: Limit = 10) -> DeezerTrackList:
    return await _tracks(user, get_favorite_tracks, limit)
