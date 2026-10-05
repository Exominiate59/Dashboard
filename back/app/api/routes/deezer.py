import re
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query

from app.api.routes.deezer_account import call_deezer
from app.core.security import CurrentUser
from app.models.deezer import DeezerArtist, DeezerChart, DeezerTrackList
from app.services.deezer.client import (
    DeezerNotFoundError,
    get_artist_top,
    get_chart,
    get_playlist,
    search_artists,
)

# Every route here uses the Deezer account the user linked through OAuth.
router = APIRouter(prefix="/api/deezer", tags=["Deezer"])

PLAYLIST_URL_PATTERN = re.compile(r"playlist/(\d+)")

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
async def artists(
    user: CurrentUser, q: Annotated[str, Query(min_length=2, max_length=100)]
):
    try:
        return await call_deezer(user, lambda token: search_artists(token, q.strip()))
    except DeezerNotFoundError:
        return []


@router.get("/playlist", response_model=DeezerTrackList)
async def playlist(
    user: CurrentUser,
    playlist_id: Annotated[str, Query(min_length=1, max_length=200)],
    limit: Limit = 10,
) -> DeezerTrackList:
    identifier = _playlist_id(playlist_id)
    try:
        return await call_deezer(
            user, lambda token: get_playlist(token, identifier, limit)
        )
    except DeezerNotFoundError as error:
        raise HTTPException(404, "Playlist introuvable.") from error


@router.get("/artist-top", response_model=DeezerTrackList)
async def artist_top(
    user: CurrentUser,
    artist: Annotated[str, Query(min_length=2, max_length=100)],
    limit: Limit = 10,
) -> DeezerTrackList:
    try:
        return await call_deezer(
            user, lambda token: get_artist_top(token, artist.strip(), limit)
        )
    except DeezerNotFoundError as error:
        raise HTTPException(404, "Artiste introuvable.") from error


@router.get("/chart", response_model=DeezerChart)
async def chart(
    user: CurrentUser,
    kind: Literal["tracks", "albums", "artists"] = "tracks",
    limit: Limit = 10,
) -> DeezerChart:
    try:
        return await call_deezer(user, lambda token: get_chart(token, kind, limit))
    except DeezerNotFoundError as error:
        raise HTTPException(
            502, "Le service Deezer est temporairement indisponible."
        ) from error
