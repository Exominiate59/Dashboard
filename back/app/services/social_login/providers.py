from dataclasses import dataclass
from urllib.parse import urlencode

import httpx

from app.core.config import settings
from app.services.social_login.errors import (
    ProviderAuthError,
    ProviderUnavailableError,
)

PROVIDERS = ("github", "google")

GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize"
GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token"
GITHUB_API_URL = "https://api.github.com"
GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"

# The email scope lets us tell an existing Dashboard account from a new one.
GITHUB_SCOPE = "read:user user:email"
GOOGLE_SCOPE = "openid email profile"


@dataclass
class SocialProfile:
    provider: str
    provider_id: str
    username_hint: str
    # Only an email the provider has verified is ever kept.
    email: str | None


def _credentials(provider: str) -> tuple[str, str, str]:
    """Return (client id, client secret, redirect URI) of a provider."""
    if provider == "github":
        return (
            settings.github_client_id,
            settings.github_client_secret,
            settings.github_login_redirect_uri or settings.github_redirect_uri,
        )
    return (
        settings.google_client_id,
        settings.google_client_secret,
        settings.google_redirect_uri,
    )


def is_configured(provider: str) -> bool:
    client_id, client_secret, _ = _credentials(provider)
    return bool(client_id and client_secret)


def authorize_url(provider: str, state: str) -> str:
    client_id, _, redirect_uri = _credentials(provider)
    if provider == "github":
        return f"{GITHUB_AUTHORIZE_URL}?" + urlencode(
            {
                "client_id": client_id,
                "redirect_uri": redirect_uri,
                "scope": GITHUB_SCOPE,
                "state": state,
            }
        )
    return f"{GOOGLE_AUTHORIZE_URL}?" + urlencode(
        {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": GOOGLE_SCOPE,
            "state": state,
            "prompt": "select_account",
        }
    )


async def _github_profile(client: httpx.AsyncClient, code: str) -> SocialProfile:
    client_id, client_secret, redirect_uri = _credentials("github")
    response = await client.post(
        GITHUB_TOKEN_URL,
        headers={"Accept": "application/json"},
        data={
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
            "redirect_uri": redirect_uri,
        },
    )
    response.raise_for_status()
    body = response.json()
    # GitHub answers 200 with an "error" field when the code is wrong.
    if "error" in body:
        raise ProviderAuthError
    headers = {
        "Authorization": f"Bearer {body['access_token']}",
        "Accept": "application/vnd.github+json",
    }

    user = await client.get(f"{GITHUB_API_URL}/user", headers=headers)
    user.raise_for_status()
    data = user.json()

    email = None
    emails = await client.get(f"{GITHUB_API_URL}/user/emails", headers=headers)
    if emails.status_code == 200:
        verified = [item for item in emails.json() if item.get("verified")]
        chosen = next((item for item in verified if item.get("primary")), None) or (
            verified[0] if verified else None
        )
        email = chosen["email"] if chosen else None

    return SocialProfile("github", str(data["id"]), data["login"], email)


async def _google_profile(client: httpx.AsyncClient, code: str) -> SocialProfile:
    client_id, client_secret, redirect_uri = _credentials("google")
    response = await client.post(
        GOOGLE_TOKEN_URL,
        data={
            "client_id": client_id,
            "client_secret": client_secret,
            "code": code,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        },
    )
    if response.status_code in (400, 401):
        raise ProviderAuthError
    response.raise_for_status()

    info = await client.get(
        GOOGLE_USERINFO_URL,
        headers={"Authorization": f"Bearer {response.json()['access_token']}"},
    )
    info.raise_for_status()
    data = info.json()

    email = data["email"] if data.get("email_verified") and data.get("email") else None
    hint = (email or data.get("name") or "").split("@")[0]
    return SocialProfile("google", str(data["sub"]), hint, email)


async def fetch_profile(provider: str, code: str) -> SocialProfile:
    """Trade the authorization code for the profile of the person who signed in."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            if provider == "github":
                return await _github_profile(client, code)
            return await _google_profile(client, code)
    except ProviderAuthError:
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise ProviderUnavailableError from error
