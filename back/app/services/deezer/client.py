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
PERMISSION_ERROR_CODE = 200
INVALID_TOKEN_ERROR_CODE = 300


class DeezerNotFoundError(Exception):
    pass


class DeezerProviderError(Exception):
    pass


class DeezerAuthError(Exception):
    """The user's access token is invalid or expired."""


class DeezerPermissionError(Exception):
    """The token does not grant the permission this call needs."""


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
        code = error.get("code")
        if code == NO_DATA_ERROR_CODE:
            raise DeezerNotFoundError
        if code == INVALID_TOKEN_ERROR_CODE:
            raise DeezerAuthError
        if code == PERMISSION_ERROR_CODE:
            raise DeezerPermissionError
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
        played_at=item.get("timestamp") or item.get("time_add"),
    )


async def search_artists(access_token: str, query: str) -> list[DeezerArtist]:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _get(
                client,
                "/search/artist",
                {"q": query, "limit": 6, "access_token": access_token},
            )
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


async def get_playlist(
    access_token: str, playlist_id: str, limit: int
) -> DeezerTrackList:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _get(
                client,
                f"/playlist/{playlist_id}",
                {"limit": limit, "access_token": access_token},
            )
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


async def get_artist_top(access_token: str, artist: str, limit: int) -> DeezerTrackList:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            found = await _get(
                client,
                "/search/artist",
                {"q": artist, "limit": 1, "access_token": access_token},
            )
            if not found["data"]:
                raise DeezerNotFoundError
            match = found["data"][0]
            top = await _get(
                client,
                f"/artist/{match['id']}/top",
                {"limit": limit, "access_token": access_token},
            )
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
    access_token: str, kind: Literal["tracks", "albums", "artists"], limit: int
) -> DeezerChart:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _get(
                client,
                f"/chart/0/{kind}",
                {"limit": limit, "access_token": access_token},
            )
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


async def get_profile(access_token: str) -> dict:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            return await _get(client, "/user/me", {"access_token": access_token})
    except (DeezerAuthError, DeezerPermissionError, DeezerProviderError):
        raise
    except DeezerNotFoundError as error:
        raise DeezerProviderError from error
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise DeezerProviderError from error


async def _get_user_tracks(
    access_token: str, path: str, title: str, limit: int
) -> DeezerTrackList:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            data = await _get(
                client, path, {"access_token": access_token, "limit": limit}
            )
        return DeezerTrackList(
            title=title,
            total=data.get("total"),
            tracks=[
                _track(item, position)
                for position, item in enumerate(data["data"][:limit], start=1)
            ],
            fetched_at=_fetched_at(),
        )
    except (DeezerAuthError, DeezerPermissionError, DeezerProviderError):
        raise
    except DeezerNotFoundError:
        return DeezerTrackList(
            title=title, total=0, tracks=[], fetched_at=_fetched_at()
        )
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise DeezerProviderError from error


async def get_recently_played(access_token: str, limit: int) -> DeezerTrackList:
    return await _get_user_tracks(
        access_token, "/user/me/history", "Écoutés récemment", limit
    )


async def get_favorite_tracks(access_token: str, limit: int) -> DeezerTrackList:
    return await _get_user_tracks(
        access_token, "/user/me/tracks", "Titres favoris", limit
    )
