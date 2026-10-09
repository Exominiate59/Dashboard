from fastapi import APIRouter, HTTPException
from pymongo.errors import DuplicateKeyError
from starlette.concurrency import run_in_threadpool

from app.core.security import CurrentUser, create_access_token, password_hasher
from app.db.mongo import get_database
from app.models.user import TokenResponse, UserCreate, UserLogin, UserResponse

router = APIRouter(prefix="/api/auth", tags=["Comptes"])


@router.post("/register", status_code=201, response_model=UserResponse)
async def register(user: UserCreate):
    password_hash = await run_in_threadpool(password_hasher.hash, user.password)

    document = {
        "username": user.username,
        "email": str(user.email),
        "password_hash": password_hash,
    }

    try:
        result = await get_database().users.insert_one(document)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail="Ce nom d’utilisateur ou cet email est déjà utilisé.",
        ) from None

    return {
        "id": str(result.inserted_id),
        "username": user.username,
        "email": str(user.email),
    }


@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await get_database().users.find_one({"email": str(credentials.email)})

    # Accounts created through a social login have no password.
    password_ok = (
        user is not None and user.get("password_hash") is not None
    ) and await run_in_threadpool(
        password_hasher.verify,
        credentials.password,
        user["password_hash"],
    )

    if not password_ok:
        raise HTTPException(
            status_code=401,
            detail="Email ou mot de passe incorrect.",
        )

    return {
        "access_token": create_access_token(str(user["_id"])),
        "token_type": "bearer",
        "username": user["username"],
        "role": user.get("role", "user"),
    }


@router.get("/me", response_model=UserResponse)
async def me(user: CurrentUser):
    return {
        "id": str(user["_id"]),
        "username": user["username"],
        "email": user.get("email"),
        "role": user.get("role", "user"),
    }
