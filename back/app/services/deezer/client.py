from datetime import UTC, datetime
from typing import Literal

import httpx

from app.models.deezer import (
    DeezerArtist,
    DeezerChart,
    DeezerChartItem,
    DeezerTrack,
    DeezerTrackList,
)

BASE_URL = "https://api.deezer.com"
NO_DATA_ERROR_CODE = 800


class DeezerNotFoundError(Exception):
    pass


class DeezerProviderError(Exception):
    pass


def _fetched_at() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


async def _get(
    client: httpx.AsyncClient, path: str, params: dict | None = None
) -> dict:
    response = await client.get(f"{BASE_URL}{path}", params=params)
    response.raise_for_status()
    data = response.json()
    # Deezer reports most errors with an HTTP 200 and an "error" object.
    error = data.get("error") if isinstance(data, dict) else None
    if error:
        if error.get("code") == NO_DATA_ERROR_CODE:
            raise DeezerNotFoundError
        raise DeezerProviderError(error.get("message"))
    return data


def _track(item: dict, position: int) -> DeezerTrack:
    album = item.get("album") or {}
    return DeezerTrack(
        id=item["id"],
        position=position,
        title=item["title"],
        artist=item["artist"]["name"],
        album=album.get("title"),
        cover=album.get("cover_medium"),
        duration=item["duration"],
        link=item["link"],
        preview=item.get("preview") or None,
    )


async def search_artists(query: str) -> list[DeezerArtist]:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _get(client, "/search/artist", {"q": query, "limit": 6})
        return [
            DeezerArtist(
                id=item["id"],
                name=item["name"],
                picture=item.get("picture_medium"),
                nb_fan=item.get("nb_fan", 0),
            )
            for item in data["data"]
        ]
    except DeezerProviderError:
        raise
    except DeezerNotFoundError:
        return []
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise DeezerProviderError from error


async def get_playlist(playlist_id: str, limit: int) -> DeezerTrackList:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _get(client, f"/playlist/{playlist_id}", {"limit": limit})
        return DeezerTrackList(
            title=data["title"],
            link=data.get("link"),
            picture=data.get("picture_medium"),
            total=data.get("nb_tracks"),
            tracks=[
                _track(item, position)
                for position, item in enumerate(data["tracks"]["data"][:limit], start=1)
            ],
            fetched_at=_fetched_at(),
        )
    except (DeezerNotFoundError, DeezerProviderError):
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise DeezerProviderError from error


async def get_artist_top(artist: str, limit: int) -> DeezerTrackList:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            found = await _get(client, "/search/artist", {"q": artist, "limit": 1})
            if not found["data"]:
                raise DeezerNotFoundError
            match = found["data"][0]
            top = await _get(client, f"/artist/{match['id']}/top", {"limit": limit})
        return DeezerTrackList(
            title=match["name"],
            link=match.get("link"),
            picture=match.get("picture_medium"),
            total=match.get("nb_fan"),
            tracks=[
                _track(item, position)
                for position, item in enumerate(top["data"][:limit], start=1)
            ],
            fetched_at=_fetched_at(),
        )
    except (DeezerNotFoundError, DeezerProviderError):
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise DeezerProviderError from error


def _chart_item(kind: str, item: dict, position: int) -> DeezerChartItem:
    if kind == "artists":
        return DeezerChartItem(
            id=item["id"],
            position=position,
            name=item["name"],
            picture=item.get("picture_medium"),
            link=item.get("link"),
        )
    cover_source = (item.get("album") or {}) if kind == "tracks" else item
    return DeezerChartItem(
        id=item["id"],
        position=position,
        name=item["title"],
        subtitle=item["artist"]["name"],
        picture=cover_source.get("cover_medium"),
        link=item.get("link"),
    )


async def get_chart(
    kind: Literal["tracks", "albums", "artists"], limit: int
) -> DeezerChart:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _get(client, f"/chart/0/{kind}", {"limit": limit})
        return DeezerChart(
            kind=kind,
            items=[
                _chart_item(kind, item, position)
                for position, item in enumerate(data["data"][:limit], start=1)
            ],
            fetched_at=_fetched_at(),
        )
    except (DeezerNotFoundError, DeezerProviderError):
        raise
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise DeezerProviderError from error
