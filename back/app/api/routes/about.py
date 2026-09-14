import time

from fastapi import APIRouter, Request

from app.services.registry import serialize_services

router = APIRouter()


def _client_host(request: Request) -> str | None:
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    return request.client.host if request.client else None


@router.get("/about.json")
async def about(request: Request) -> dict:
    return {
        "client": {
            "host": _client_host(request),
        },
        "server": {
            "current_time": int(time.time()),
            "services": serialize_services(),
        },
    }
