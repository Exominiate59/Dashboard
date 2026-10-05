from typing import Literal

from pydantic import BaseModel


class DeezerArtist(BaseModel):
    id: int
    name: str
    picture: str | None = None
    nb_fan: int = 0


class DeezerTrack(BaseModel):
    id: int
    position: int
    title: str
    artist: str
    album: str | None = None
    cover: str | None = None
    duration: int
    link: str
    preview: str | None = None
    played_at: int | None = None


class DeezerTrackList(BaseModel):
    title: str
    link: str | None = None
    picture: str | None = None
    total: int | None = None
    tracks: list[DeezerTrack]
    fetched_at: str


class DeezerChartItem(BaseModel):
    id: int
    position: int
    name: str
    subtitle: str | None = None
    picture: str | None = None
    link: str | None = None


class DeezerChart(BaseModel):
    kind: Literal["tracks", "albums", "artists"]
    items: list[DeezerChartItem]
    fetched_at: str


class DeezerOAuthLogin(BaseModel):
    authorize_url: str


class DeezerConnection(BaseModel):
    connected: bool
    name: str | None = None
    picture: str | None = None
    connected_at: str | None = None
