from pydantic import BaseModel, Field


class SocialProviders(BaseModel):
    providers: list[str]


class SocialExchange(BaseModel):
    code: str = Field(min_length=20, max_length=200)
