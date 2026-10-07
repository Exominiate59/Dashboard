from collections.abc import Awaitable, Callable
from typing import Annotated, Literal

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import RedirectResponse

from app.api.routes import social_auth
from app.core.cache import TTLCache
from app.core.config import settings
from app.core.oauth_state import InvalidOAuthStateError, read_state
from app.core.security import CurrentUser
from app.models.github import (
    GithubCommitList,
    GithubConnection,
    GithubContributions,
    GithubLanguages,
    GithubOAuthLogin,
    GithubPullRequestList,
    GithubRepoList,
)
from app.services import accounts
from app.services.github import client, oauth, session
from app.services.github.errors import (
    GithubAuthError,
    GithubNotConfiguredError,
    GithubNotConnectedError,
    GithubNotFoundError,
    GithubProviderError,
    GithubRateLimitError,
)

router = APIRouter(prefix="/api/github", tags=["GitHub"])

NOT_CONNECTED = "Compte GitHub non connecté."
UNAVAILABLE = "Le service GitHub est temporairement indisponible."

# Identical requests made by widgets refreshing every few seconds are answered
# from this cache, which protects the 5000 requests / hour of the user's token.
_cache = TTLCache(ttl=60)

Repo = Annotated[str, Query(pattern=r"^[A-Za-z0-9_.-]{1,100}/[A-Za-z0-9_.-]{1,100}$")]


def _back_to_front(status: str) -> RedirectResponse:
    return RedirectResponse(f"{settings.frontend_url}/dashboard?github={status}", 302)


@router.get("/oauth/login", response_model=GithubOAuthLogin)
async def oauth_login(user: CurrentUser) -> GithubOAuthLogin:
    """Return the GitHub consent URL; the front then navigates to it."""
    try:
        return GithubOAuthLogin(authorize_url=oauth.authorize_url(str(user["_id"])))
    except GithubNotConfiguredError as error:
        raise HTTPException(
            503, "La connexion GitHub n'est pas configurée sur ce serveur."
        ) from error


@router.get("/oauth/callback", include_in_schema=False)
async def oauth_callback(
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> RedirectResponse:
    """Called by the browser when GitHub sends the user back.

    The same URL serves the account linking (widgets) and the sign-in to the
    Dashboard: the state tells them apart.
    """
    if state and social_auth.is_login_state("github", state):
        return await social_auth.handle_callback("github", request, code, state, error)
    if error:
        return _back_to_front("denied")
    if not code or not state:
        return _back_to_front("error")

    try:
        user_id = ObjectId(read_state(state, oauth.STATE_PURPOSE))
    except (InvalidOAuthStateError, InvalidId):
        return _back_to_front("error")

    try:
        token = await oauth.exchange_code(code)
        profile = await client.get_profile(token)
    except (
        GithubNotConfiguredError,
        GithubAuthError,
        GithubProviderError,
        GithubRateLimitError,
        GithubNotFoundError,
    ):
        return _back_to_front("error")

    await session.link(user_id, token, profile)
    return _back_to_front("connected")


@router.get("/connection", response_model=GithubConnection)
async def connection(user: CurrentUser) -> GithubConnection:
    loaded = await accounts.load_account(user["_id"], session.SERVICE)
    if loaded is None:
        return GithubConnection(connected=False)
    account, _ = loaded
    return GithubConnection(
        connected=True,
        login=account.get("login"),
        name=account.get("name"),
        picture=account.get("picture"),
        connected_at=account["connected_at"].isoformat(timespec="seconds") + "Z",
    )


@router.delete("/connection", status_code=204)
async def disconnect(user: CurrentUser) -> None:
    await session.unlink(user["_id"])


async def call_github[T](
    user: dict, key: tuple, fetch: Callable[[str], Awaitable[T]]
) -> T:
    """Run a GitHub call with the token of the user's linked account."""
    try:
        _, token = await session.get_connection(user["_id"])
        cache_key = (str(user["_id"]), *key)
        cached = _cache.get(cache_key)
        if cached is not None:
            return cached
        result = await fetch(token)
    except GithubNotConnectedError as error:
        raise HTTPException(403, NOT_CONNECTED) from error
    except GithubAuthError as error:
        await accounts.delete_account(user["_id"], session.SERVICE)
        raise HTTPException(
            403, "La connexion GitHub a expiré, reconnectez votre compte."
        ) from error
    except GithubNotFoundError as error:
        raise HTTPException(404, "Dépôt introuvable ou privé.") from error
    except GithubRateLimitError as error:
        raise HTTPException(
            429, "Limite de requêtes GitHub atteinte, réessayez dans quelques minutes."
        ) from error
    except (GithubNotConfiguredError, GithubProviderError) as error:
        raise HTTPException(502, UNAVAILABLE) from error

    _cache.set(cache_key, result)
    return result


@router.get("/repositories", response_model=GithubRepoList)
async def repositories(
    user: CurrentUser,
    limit: Annotated[int, Query(ge=1, le=30)] = 5,
    sort: Literal["pushed", "stars"] = "pushed",
) -> GithubRepoList:
    return await call_github(
        user,
        ("repositories", limit, sort),
        lambda token: client.get_repositories(token, limit, sort),
    )


@router.get("/commits", response_model=GithubCommitList)
async def commits(
    user: CurrentUser,
    repo: Repo,
    limit: Annotated[int, Query(ge=1, le=20)] = 5,
) -> GithubCommitList:
    return await call_github(
        user,
        ("commits", repo.lower(), limit),
        lambda token: client.get_commits(token, repo, limit),
    )


@router.get("/contributions", response_model=GithubContributions)
async def contributions(
    user: CurrentUser,
    weeks: Annotated[int, Query(ge=1, le=52)] = 12,
) -> GithubContributions:
    return await call_github(
        user,
        ("contributions", weeks),
        lambda token: client.get_contributions(token, weeks),
    )


@router.get("/languages", response_model=GithubLanguages)
async def languages(
    user: CurrentUser,
    limit: Annotated[int, Query(ge=1, le=10)] = 5,
) -> GithubLanguages:
    return await call_github(
        user, ("languages", limit), lambda token: client.get_languages(token, limit)
    )


@router.get("/pull-requests", response_model=GithubPullRequestList)
async def pull_requests(
    user: CurrentUser,
    state: Literal["open", "closed", "merged"] = "open",
    limit: Annotated[int, Query(ge=1, le=20)] = 5,
) -> GithubPullRequestList:
    return await call_github(
        user,
        ("pull_requests", state, limit),
        lambda token: client.get_pull_requests(token, state, limit),
    )
