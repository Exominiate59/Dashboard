from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlencode

import httpx
import jwt

from app.core.config import settings

AUTH_URL = "https://connect.deezer.com/oauth/auth.php"
TOKEN_URL = "https://connect.deezer.com/oauth/access_token.php"
# offline_access: the token never expires, so widgets can keep refreshing.
PERMISSIONS = "basic_access,offline_access,listening_history"

STATE_PURPOSE = "deezer_oauth"
STATE_LIFETIME = timedelta(minutes=10)


class DeezerOAuthNotConfiguredError(Exception):
    pass


class DeezerOAuthStateError(Exception):
    pass


class DeezerOAuthExchangeError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.deezer_app_id and settings.deezer_app_secret)


def _state_key() -> str:
    # Distinct from the login token key so a state can never be used as a bearer
    # token (and a login token can never be used as a state).
    return f"{settings.jwt_secret}:deezer-oauth-state"


def create_state(user_id: str) -> str:
    return jwt.encode(
        {
            "sub": user_id,
            "purpose": STATE_PURPOSE,
            "exp": datetime.now(UTC) + STATE_LIFETIME,
        },
        _state_key(),
        algorithm="HS256",
    )


def read_state(state: str) -> str:
    try:
        payload = jwt.decode(
            state,
            _state_key(),
            algorithms=["HS256"],
            options={"require": ["exp", "sub"]},
        )
    except jwt.InvalidTokenError as error:
        raise DeezerOAuthStateError from error
    if payload.get("purpose") != STATE_PURPOSE:
        raise DeezerOAuthStateError
    return payload["sub"]


def authorize_url(user_id: str) -> str:
    if not is_configured():
        raise DeezerOAuthNotConfiguredError
    query = urlencode(
        {
            "app_id": settings.deezer_app_id,
            "redirect_uri": settings.deezer_redirect_uri,
            "perms": PERMISSIONS,
            "state": create_state(user_id),
        }
    )
    return f"{AUTH_URL}?{query}"


async def exchange_code(code: str) -> tuple[str, int]:
    """Trade the authorization code for (access_token, expires_in_seconds)."""
    if not is_configured():
        raise DeezerOAuthNotConfiguredError
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                TOKEN_URL,
                params={
                    "app_id": settings.deezer_app_id,
                    "secret": settings.deezer_app_secret,
                    "code": code,
                    "output": "json",
                },
            )
        response.raise_for_status()
        try:
            data = response.json()
        except ValueError:
            # Deezer may answer "access_token=...&expires=..." instead of JSON.
            data = {key: values[0] for key, values in parse_qs(response.text).items()}
        token = data.get("access_token") if isinstance(data, dict) else None
        if not token:
            raise DeezerOAuthExchangeError
        return str(token), int(data.get("expires") or 0)
    except DeezerOAuthExchangeError:
        raise
    except (httpx.HTTPError, TypeError, ValueError) as error:
        raise DeezerOAuthExchangeError from error
