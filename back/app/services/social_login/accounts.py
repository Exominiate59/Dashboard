import hashlib
import re
import secrets
from datetime import UTC, datetime, timedelta

from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from app.db.mongo import get_database
from app.services.social_login.errors import EmailTakenError, SocialLoginError
from app.services.social_login.providers import SocialProfile

CODE_LIFETIME = timedelta(seconds=60)
USERNAME_ATTEMPTS = 5


def _username(hint: str, attempt: int) -> str:
    base = re.sub(r"[^A-Za-z0-9_-]", "", hint)[:30]
    if len(base) < 3:
        base = "user"
    if attempt == 0:
        return base
    return f"{base}-{secrets.randbelow(10000):04d}"


async def resolve_user(profile: SocialProfile) -> ObjectId:
    """Return the Dashboard user behind a social identity, creating it if new.

    A new identity is never attached to an existing account that has the same
    email: passwords are created without any email check, so merging would let
    someone who registered with a victim's email take over the victim's login.
    """
    database = get_database()
    identity = {"provider": profile.provider, "provider_id": profile.provider_id}

    found = await database.social_identities.find_one(identity)
    if found is not None:
        return found["user_id"]

    email = profile.email.lower() if profile.email else None
    if email and await database.users.find_one({"email": email}, {"_id": 1}):
        raise EmailTakenError

    for attempt in range(USERNAME_ATTEMPTS):
        document = {
            "username": _username(profile.username_hint, attempt),
            "created_via": profile.provider,
        }
        if email:
            document["email"] = email
        try:
            result = await database.users.insert_one(document)
            break
        except DuplicateKeyError:
            # Either the username is taken (retry with a suffix) or the email
            # was taken at the same moment.
            if email and await database.users.find_one({"email": email}, {"_id": 1}):
                raise EmailTakenError from None
    else:
        raise SocialLoginError

    try:
        await database.social_identities.insert_one(
            {**identity, "user_id": result.inserted_id, "created_at": datetime.now(UTC)}
        )
    except DuplicateKeyError:
        # Two first logins at once: keep the identity created first.
        await database.users.delete_one({"_id": result.inserted_id})
        found = await database.social_identities.find_one(identity)
        return found["user_id"]
    return result.inserted_id


def _hash(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


async def create_login_code(user_id: ObjectId) -> str:
    """One-time code the front trades for a token (keeps the token out of URLs)."""
    code = secrets.token_urlsafe(32)
    await get_database().login_codes.insert_one(
        {
            "code_hash": _hash(code),
            "user_id": user_id,
            "expires_at": datetime.now(UTC) + CODE_LIFETIME,
        }
    )
    return code


async def consume_login_code(code: str) -> ObjectId | None:
    document = await get_database().login_codes.find_one_and_delete(
        {"code_hash": _hash(code), "expires_at": {"$gt": datetime.now(UTC)}}
    )
    return document["user_id"] if document else None
