from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.about import router as about_router
from app.db.mongo import close_client, get_client


@asynccontextmanager
async def lifespan(app: FastAPI):
    await get_client().admin.command("ping")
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
