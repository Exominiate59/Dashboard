from typing import Literal

from pydantic import BaseModel, Field


class WidgetInstanceCreate(BaseModel):
    service: str
    widget: str
    config: dict[str, str] = Field(default_factory=dict)
    refresh_rate: int = Field(default=300, ge=10, le=86400)


class WidgetInstanceUpdate(BaseModel):
    config: dict[str, str] | None = None
    refresh_rate: int | None = Field(default=None, ge=10, le=86400)


class WidgetInstanceMove(BaseModel):
    direction: Literal["up", "down"]


class WidgetInstanceResponse(BaseModel):
    id: str
    service: str
    widget: str
    config: dict[str, str]
    refresh_rate: int
    position: int
