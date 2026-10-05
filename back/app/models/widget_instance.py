from pydantic import BaseModel, Field

WIDTH = Field(default=4, ge=3, le=12)
HEIGHT = Field(default=4, ge=2, le=10)


class WidgetInstanceCreate(BaseModel):
    service: str
    widget: str
    config: dict[str, str] = Field(default_factory=dict)
    refresh_rate: int = Field(default=300, ge=10, le=86400)


class WidgetInstanceUpdate(BaseModel):
    config: dict[str, str] | None = None
    refresh_rate: int | None = Field(default=None, ge=10, le=86400)


class WidgetInstanceReorder(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=100)


class WidgetInstanceResponse(BaseModel):
    id: str
    service: str
    widget: str
    config: dict[str, str]
    refresh_rate: int
    position: int
