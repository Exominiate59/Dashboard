from datetime import UTC, datetime, timedelta
from typing import Annotated

import jwt
from bson import ObjectId
from bson.errors import InvalidId
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash

from app.core.config import settings
from app.db.mongo import get_database

JWT_ALGORITHM = "HS256"

password_hasher = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)

def create_access_token(user_id: str) -> str:
    return jwt.encode(
        {
            "sub": user_id,
            "exp": datetime.now(UTC) + timedelta(hours=settings.jwt_expire_hours),
        },
        settings.jwt_secret,
        algorithm=JWT_ALGORITHM,
    )

async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> dict:
    unauthorized = HTTPException(
        status_code=401,
        detail="Session invalide ou expirée. Reconnectez-vous.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        raise unauthorized

    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.jwt_secret,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["exp", "sub"]},
        )
        user_id = ObjectId(payload["sub"])
    except (jwt.InvalidTokenError, InvalidId, TypeError):
        raise unauthorized from None

    user = await get_database().users.find_one(
        {"_id": user_id},
        {"password_hash": 0},
    )

    if user is None:
        raise unauthorized

    return user

CurrentUser = Annotated[dict, Depends(get_current_user)]

ADMIN_ROLE = "admin"

def is_admin(user: dict) -> bool:
    return user.get("role") == ADMIN_ROLE

async def get_current_admin(user: CurrentUser) -> dict:
    if not is_admin(user):
        raise HTTPException(
            status_code=403,
            detail="Réservé aux administrateurs.",
        )
    return user

CurrentAdmin = Annotated[dict, Depends(get_current_admin)]
