from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.db.mongo import get_database

router = APIRouter()


@router.get("/api/health")
async def health():
    try:
        await get_database().command("ping")
    except PyMongoError:
        return JSONResponse(
            status_code=503,
            content={"status": "error", "database": "unavailable"},
        )

    return {"status": "ok", "database": "connected"}
