from urllib.parse import urlencode

import httpx

from app.core.config import settings
from app.core.oauth_state import create_state
from app.services.github.errors import (
    GithubAuthError,
    GithubNotConfiguredError,
    GithubProviderError,
)

AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
TOKEN_URL = "https://github.com/login/oauth/access_token"
REVOKE_URL = "https://api.github.com/applications/{client_id}/grant"

STATE_PURPOSE = "github_oauth"
# Public data only: profile, public repositories and public contributions.
SCOPE = "read:user"


def is_configured() -> bool:
    return bool(settings.github_client_id and settings.github_client_secret)


def authorize_url(user_id: str) -> str:
    if not is_configured():
        raise GithubNotConfiguredError
    query = urlencode(
        {
            "client_id": settings.github_client_id,
            "redirect_uri": settings.github_redirect_uri,
            "scope": SCOPE,
            "state": create_state(user_id, STATE_PURPOSE),
        }
    )
    return f"{AUTHORIZE_URL}?{query}"


async def exchange_code(code: str) -> str:
    """Trade the authorization code for an access token."""
    if not is_configured():
        raise GithubNotConfiguredError
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                TOKEN_URL,
                headers={"Accept": "application/json"},
                data={
                    "client_id": settings.github_client_id,
                    "client_secret": settings.github_client_secret,
                    "code": code,
                    "redirect_uri": settings.github_redirect_uri,
                },
            )
        response.raise_for_status()
        body = response.json()
        # GitHub answers 200 with an "error" field when the code is wrong.
        if "error" in body:
            raise GithubAuthError
        return body["access_token"]
    except GithubAuthError:
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise GithubProviderError from error


async def revoke(token: str) -> None:
    """Best effort: the local link is removed whatever GitHub answers."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            await client.request(
                "DELETE",
                REVOKE_URL.format(client_id=settings.github_client_id),
                json={"access_token": token},
                headers={"Accept": "application/vnd.github+json"},
                auth=(settings.github_client_id, settings.github_client_secret),
            )
    except httpx.HTTPError:
        pass
