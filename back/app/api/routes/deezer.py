import re
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query

from app.models.deezer import DeezerArtist, DeezerChart, DeezerTrackList
from app.services.deezer.client import (
    DeezerNotFoundError,
    DeezerProviderError,
    get_artist_top,
    get_chart,
    get_playlist,
    search_artists,
)

router = APIRouter(prefix="/api/deezer", tags=["Deezer"])

PLAYLIST_URL_PATTERN = re.compile(r"playlist/(\d+)")
UNAVAILABLE = "Le service Deezer est temporairement indisponible."

Limit = Annotated[int, Query(ge=1, le=50)]


def _playlist_id(value: str) -> str:
    """Accept a numeric id or a full Deezer playlist URL."""
    value = value.strip()
    if value.isdigit():
        return value
    match = PLAYLIST_URL_PATTERN.search(value)
    if match:
        return match.group(1)
    raise HTTPException(422, "Identifiant ou lien de playlist Deezer invalide.")


@router.get("/artists", response_model=list[DeezerArtist])
async def artists(q: Annotated[str, Query(min_length=2, max_length=100)]):
    try:
        return await search_artists(q.strip())
    except DeezerProviderError as error:
        raise HTTPException(502, "La recherche d'artistes est indisponible.") from error


@router.get("/playlist", response_model=DeezerTrackList)
async def playlist(
    playlist_id: Annotated[str, Query(min_length=1, max_length=200)],
    limit: Limit = 10,
) -> DeezerTrackList:
    try:
        return await get_playlist(_playlist_id(playlist_id), limit)
    except DeezerNotFoundError as error:
        raise HTTPException(404, "Playlist introuvable.") from error
    except DeezerProviderError as error:
        raise HTTPException(502, UNAVAILABLE) from error


@router.get("/artist-top", response_model=DeezerTrackList)
async def artist_top(
    artist: Annotated[str, Query(min_length=2, max_length=100)],
    limit: Limit = 10,
) -> DeezerTrackList:
    try:
        return await get_artist_top(artist.strip(), limit)
    except DeezerNotFoundError as error:
        raise HTTPException(404, "Artiste introuvable.") from error
    except DeezerProviderError as error:
        raise HTTPException(502, UNAVAILABLE) from error


@router.get("/chart", response_model=DeezerChart)
async def chart(
    kind: Literal["tracks", "albums", "artists"] = "tracks",
    limit: Limit = 10,
) -> DeezerChart:
    try:
        return await get_chart(kind, limit)
    except (DeezerNotFoundError, DeezerProviderError) as error:
        raise HTTPException(502, UNAVAILABLE) from error
