from datetime import UTC, datetime, timedelta

from bson import ObjectId

from app.core.crypto import decrypt_secret, encrypt_secret
from app.db.mongo import get_database

SERVICE = "deezer"


def _collection():
    return get_database().service_accounts


async def save_connection(
    user_id: ObjectId, access_token: str, expires_in: int, profile: dict
) -> None:
    now = datetime.now(UTC)
    await _collection().replace_one(
        {"user_id": user_id, "service": SERVICE},
        {
            "user_id": user_id,
            "service": SERVICE,
            "provider_user_id": profile.get("id"),
            "name": profile.get("name"),
            "picture": profile.get("picture_medium"),
            "access_token": encrypt_secret(access_token),
            "expires_at": now + timedelta(seconds=expires_in) if expires_in else None,
            "connected_at": now,
        },
        upsert=True,
    )


async def delete_connection(user_id: ObjectId) -> None:
    await _collection().delete_one({"user_id": user_id, "service": SERVICE})


async def load_connection(user_id: ObjectId) -> tuple[dict, str] | None:
    """Return (stored account, decrypted token), or None if not usable."""
    document = await _collection().find_one({"user_id": user_id, "service": SERVICE})
    if document is None:
        return None

    expires_at = document.get("expires_at")
    if expires_at is not None and expires_at.replace(tzinfo=UTC) <= datetime.now(UTC):
        await delete_connection(user_id)
        return None

    token = decrypt_secret(document["access_token"])
    if token is None:
        await delete_connection(user_id)
        return None
    return document, token
