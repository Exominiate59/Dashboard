from datetime import UTC, datetime, timedelta

import jwt

from app.core.config import settings

STATE_LIFETIME = timedelta(minutes=10)


class InvalidOAuthStateError(Exception):
    pass


def _key(purpose: str) -> str:
    # Distinct key per purpose: a state can never be used as a login token
    # (or as the state of another provider), and the reverse.
    return f"{settings.jwt_secret}:oauth-state:{purpose}"


def create_state(user_id: str, purpose: str) -> str:
    return jwt.encode(
        {"sub": user_id, "purpose": purpose, "exp": datetime.now(UTC) + STATE_LIFETIME},
        _key(purpose),
        algorithm="HS256",
    )


def read_state(state: str, purpose: str) -> str:
    """Return the user id the state was issued for."""
    try:
        payload = jwt.decode(
            state,
            _key(purpose),
            algorithms=["HS256"],
            options={"require": ["exp", "sub"]},
        )
    except jwt.InvalidTokenError as error:
        raise InvalidOAuthStateError from error
    if payload.get("purpose") != purpose:
        raise InvalidOAuthStateError
    return payload["sub"]
