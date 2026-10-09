from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.about import router as about_router
from app.api.routes.admin import router as admin_router
from app.api.routes.auth import router as auth_router
from app.api.routes.github import router as github_router
from app.api.routes.health import router as health_router
from app.api.routes.market import router as market_router
from app.api.routes.riot import router as riot_router
from app.api.routes.services import router as services_router
from app.api.routes.social_auth import router as social_auth_router
from app.api.routes.weather import router as weather_router
from app.api.routes.widget_instances import router as widget_instances_router
from app.db.mongo import close_client, get_client, get_database
from app.services import subscriptions
from app.services.admin import ensure_admin_account


@asynccontextmanager
async def lifespan(app: FastAPI):
    await get_client().admin.command("ping")

    users = get_database().users
    await users.create_index("username", unique=True)
    await users.create_index(
        "email",
        unique=True,
        partialFilterExpression={"email": {"$type": "string"}},
    )

    await get_database().widget_instances.create_index(
        [("user_id", 1), ("service", 1), ("position", 1)]
    )

    await get_database().service_accounts.create_index(
        [("user_id", 1), ("service", 1)], unique=True
    )

    await get_database().social_identities.create_index(
        [("provider", 1), ("provider_id", 1)], unique=True
    )

    login_codes = get_database().login_codes
    await login_codes.create_index("code_hash", unique=True)
    await login_codes.create_index("expires_at", expireAfterSeconds=0)

    await get_database().service_subscriptions.create_index(
        [("user_id", 1), ("service", 1)], unique=True
    )
    await subscriptions.backfill()

    await ensure_admin_account()

    yield
    await close_client()


app = FastAPI(title="Dashboard API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(about_router)
app.include_router(health_router)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(social_auth_router)
app.include_router(weather_router)
app.include_router(riot_router)
app.include_router(market_router)
app.include_router(github_router)
app.include_router(services_router)
app.include_router(widget_instances_router)
