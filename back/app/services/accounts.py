from datetime import UTC, datetime

from bson import ObjectId

from app.core.crypto import decrypt_secret, encrypt_secret
from app.db.mongo import get_database


def _collection():
    return get_database().service_accounts


async def save_account(
    user_id: ObjectId,
    service: str,
    *,
    provider_user_id: str | int | None,
    name: str | None,
    picture: str | None,
    tokens: dict[str, str],
    expires_at: datetime | None,
    scope: str | None = None,
    extra: dict | None = None,
) -> None:
    """Link a third-party account to a platform user (tokens stored encrypted)."""
    await _collection().replace_one(
        {"user_id": user_id, "service": service},
        {
            "user_id": user_id,
            "service": service,
            "provider_user_id": provider_user_id,
            "name": name,
            "picture": picture,
            "scope": scope,
            "tokens": {key: encrypt_secret(value) for key, value in tokens.items()},
            "expires_at": expires_at,
            "connected_at": datetime.now(UTC),
            **(extra or {}),
        },
        upsert=True,
    )


async def update_tokens(
    user_id: ObjectId, service: str, tokens: dict[str, str], expires_at: datetime | None
) -> None:
    await _collection().update_one(
        {"user_id": user_id, "service": service},
        {
            "$set": {
                "tokens": {key: encrypt_secret(value) for key, value in tokens.items()},
                "expires_at": expires_at,
            }
        },
    )


async def delete_account(user_id: ObjectId, service: str) -> None:
    await _collection().delete_one({"user_id": user_id, "service": service})


async def load_account(
    user_id: ObjectId, service: str
) -> tuple[dict, dict[str, str]] | None:
    """Return (stored account, decrypted tokens), or None if there is none usable."""
    document = await _collection().find_one({"user_id": user_id, "service": service})
    if document is None:
        return None

    tokens: dict[str, str] = {}
    for key, encrypted in document["tokens"].items():
        value = decrypt_secret(encrypted)
        if value is None:
            await delete_account(user_id, service)
            return None
        tokens[key] = value
    return document, tokens
